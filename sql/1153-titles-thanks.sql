-- ============================================================
-- [1153] 기록 칭호 100가지 + 방문해 준 이웃에게 고마움 전하기  (v3.22.0, 2026-11-14 대표 지시, 재실행 안전)
--   · 먼저 sql/1153-titles-catalog.sql(_ds_title_cat)을 실행합니다.
--   · ds_titles_owned(얻은 칭호·시각), ds_ws_profile.title(대표 칭호). 칭호 판정은 서버가 통계로 합니다(ds_titles_sync).
--   · 얻은 칭호와 대표 칭호는 공개한 공방에서 다른 회원도 볼 수 있습니다(ds_titles_of).
--   · 고마움 전하기: 공방 주인이 최근 30일 안에 들른 이웃에게 커피·차·쿠키·꽃 중 하나로 고마움을 전하면 그 이웃에게 알림이 갑니다(같은 이웃에게 하루 한 번).
--   · 이용자 데이터를 바꾸거나 지우지 않습니다. 되돌리기: sql/1153-titles-thanks-rollback.sql
-- ============================================================
create table if not exists public.ds_titles_owned (
  user_id uuid not null references auth.users(id) on delete cascade,
  k text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, k)
);
create table if not exists public.ds_ws_thanks (
  owner_id uuid not null references auth.users(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  kind text not null check (kind in ('coffee','tea','cookie','flower')),
  created_at timestamptz not null default now(),
  primary key (owner_id, user_id, day)
);
alter table public.ds_titles_owned enable row level security;
alter table public.ds_ws_thanks enable row level security;
revoke all on public.ds_titles_owned, public.ds_ws_thanks from anon, authenticated;
alter table public.ds_ws_profile add column if not exists title text;

/* 한 사람의 기록·공방 통계 */
create or replace function public._ds_title_stats(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare o jsonb := '{}'::jsonb; k text; n int; td date := (now() at time zone 'Asia/Seoul')::date; d date; st int;
begin
  foreach k in array array['asset','pet','cv','workout','envelope','business'] loop
    o := o || jsonb_build_object('svc_' || k, coalesce((select total from public.ds_rec_progress where user_id = p_user and svc = k), 0));
  end loop;
  o := o || jsonb_build_object(
    'total', coalesce((select sum(total) from public.ds_rec_progress where user_id = p_user), 0),
    'svc1', (select count(*) from public.ds_rec_progress where user_id = p_user and total >= 1),
    'svc10', (select count(*) from public.ds_rec_progress where user_id = p_user and total >= 10),
    'svc100', (select count(*) from public.ds_rec_progress where user_id = p_user and total >= 100),
    'rec_days', (select count(*) from public.ds_rec_days where user_id = p_user),
    'combo_days', (select count(*) from public.ds_rec_days where user_id = p_user and combo),
    'all6', (select count(*) from public.ds_rec_days where user_id = p_user and coalesce(array_length(svcs, 1), 0) >= 6),
    'att_days', (select count(*) from public.ds_ws_attend where user_id = p_user),
    'owned', (select count(*) from public.ds_ws_owned where user_id = p_user and qty > 0),
    'hearts', (select count(*) from public.ds_ws_hearts where owner_id = p_user),
    'visits', coalesce((select visits from public.ds_ws_profile where user_id = p_user), 0),
    'followers', (select count(*) from public.ds_ws_neighbors where target_user = p_user),
    'guest', (select count(*) from public.ds_ws_guestbook where user_id = p_user and not deleted),
    'hearts_given', (select count(*) from public.ds_ws_hearts where user_id = p_user),
    'neighbors_given', (select count(*) from public.ds_ws_neighbors where user_id = p_user),
    'visited', (select count(distinct owner_id) from public.ds_ws_visits where user_id = p_user),
    'ws_open', (select count(*) from public.ds_ws_profile where user_id = p_user and layout is not null),
    'status', (select count(*) from public.ds_ws_profile where user_id = p_user and (status is not null or status_at is not null)));
  /* 연속 기록 일수(오늘 또는 어제까지) */
  st := 0; d := td; if not exists (select 1 from public.ds_rec_days where user_id = p_user and day = d) then d := d - 1; end if;
  while exists (select 1 from public.ds_rec_days where user_id = p_user and day = d) and st < 1000 loop st := st + 1; d := d - 1; end loop;
  o := o || jsonb_build_object('rec_streak', st);
  st := 0; d := td; if not exists (select 1 from public.ds_ws_attend where user_id = p_user and day = d) then d := d - 1; end if;
  while exists (select 1 from public.ds_ws_attend where user_id = p_user and day = d) and st < 1000 loop st := st + 1; d := d - 1; end loop;
  return o || jsonb_build_object('att_streak', st);
end $$;

/* 칭호 맞추기: 새로 얻은 것을 넣고 돌려줌 */
create or replace function public.ds_titles_sync() returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); s jsonb; c jsonb := public._ds_title_cat(); tk text; v jsonb; nw jsonb := '[]'::jsonb;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  s := public._ds_title_stats(me);
  for tk, v in select key, value from jsonb_each(c) loop
    if coalesce((s->>(v->>0))::int, 0) >= (v->>1)::int then
      insert into public.ds_titles_owned(user_id, k) values (me, tk) on conflict do nothing;
      if found then nw := nw || jsonb_build_object('k', tk, 'n', v->>2, 'tier', (v->>3)::int); end if;
    end if;
  end loop;
  if jsonb_array_length(nw) > 0 then
    perform public._ds_ws_notify(me, 'ws.title', '새 칭호를 얻었습니다', (select string_agg(x->>'n', ', ') from jsonb_array_elements(nw) x), 'os:ws.title:' || me || ':' || md5(nw::text));
  end if;
  return jsonb_build_object('stats', s, 'new', nw, 'pick', (select title from public.ds_ws_profile where user_id = me),
    'owned', coalesce((select jsonb_object_agg(o.k, o.created_at) from public.ds_titles_owned o where o.user_id = me), '{}'::jsonb));
end $$;

/* 대표 칭호 고르기(가진 것만, 비우면 내림) */
create or replace function public.ds_titles_pick(p_key text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_key is not null and not exists (select 1 from public.ds_titles_owned where user_id = me and k = p_key) then return jsonb_build_object('ok', false, 'why', 'not_owned'); end if;
  update public.ds_ws_profile set title = p_key where user_id = me;
  if not found then return jsonb_build_object('ok', false, 'why', 'need_setup'); end if;
  return jsonb_build_object('ok', true, 'pick', p_key);
end $$;

/* 다른 사람(공개 공방)의 칭호 보기 */
create or replace function public.ds_titles_of(p_pub uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); o public.ds_ws_profile%rowtype;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into o from public.ds_ws_profile where pub_id = p_pub and layout is not null;
  if o.user_id is null or (not o.is_public and o.user_id <> me) then return jsonb_build_object('ok', false); end if;
  return jsonb_build_object('ok', true, 'owner', public._ds_ws_who(o.user_id), 'pick', o.title,
    'owned', coalesce((select jsonb_object_agg(k, created_at) from public.ds_titles_owned where user_id = o.user_id), '{}'::jsonb));
end $$;

/* 공방 숫자에 대표 칭호·칭호 수 더함 */
create or replace function public._ds_ws_social(p_owner uuid, p_me uuid) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'status', (select status from public.ds_ws_profile where user_id = p_owner),
    'visits', coalesce((select visits from public.ds_ws_profile where user_id = p_owner), 0),
    'today', (select count(*) from public.ds_ws_visits where owner_id = p_owner and day = (now() at time zone 'Asia/Seoul')::date),
    'hearts', (select count(*) from public.ds_ws_hearts where owner_id = p_owner),
    'hearted', exists (select 1 from public.ds_ws_hearts where owner_id = p_owner and user_id = p_me),
    'neighbor', exists (select 1 from public.ds_ws_neighbors where user_id = p_me and target_user = p_owner),
    'owned_n', (select count(*) from public.ds_ws_owned where user_id = p_owner and qty > 0),
    'guest_n', (select count(*) from public.ds_ws_guestbook where user_id = p_owner and not deleted),
    'title', (select title from public.ds_ws_profile where user_id = p_owner),
    'titles_n', (select count(*) from public.ds_titles_owned where user_id = p_owner))
$$;

/* 내 공방에 들른 이웃(최근 30일) — 주인에게만 별명과 날짜를 보여 줌 */
create or replace function public.ds_ws_visitors() returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', substr(md5(v.owner_id::text || ':' || v.user_id::text), 1, 16), 'who', public._ds_ws_who(v.user_id), 'day', v.d,
      'pub', (select case when x.is_public and x.layout is not null then x.pub_id end from public.ds_ws_profile x where x.user_id = v.user_id),
      'thanked', exists (select 1 from public.ds_ws_thanks t where t.owner_id = v.owner_id and t.user_id = v.user_id and t.day = (now() at time zone 'Asia/Seoul')::date)) order by v.d desc), '[]'::jsonb)
    from (select owner_id, user_id, max(day) d from public.ds_ws_visits where owner_id = auth.uid() and day > (now() at time zone 'Asia/Seoul')::date - 30 group by owner_id, user_id order by max(day) desc limit 50) v
$$;

/* 고마움 전하기 */
create or replace function public.ds_ws_thank(p_id text, p_kind text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); vis uuid; td date := (now() at time zone 'Asia/Seoul')::date; item text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_kind not in ('coffee','tea','cookie','flower') then return jsonb_build_object('ok', false, 'why', 'item'); end if;
  select user_id into vis from public.ds_ws_visits where owner_id = me and day > td - 30 and substr(md5(owner_id::text || ':' || user_id::text), 1, 16) = p_id limit 1;
  if vis is null then return jsonb_build_object('ok', false, 'why', 'private'); end if;
  insert into public.ds_ws_thanks(owner_id, user_id, day, kind) values (me, vis, td, p_kind) on conflict do nothing;
  if not found then return jsonb_build_object('ok', false, 'why', 'already'); end if;
  item := case p_kind when 'coffee' then '따뜻한 커피 한 잔' when 'tea' then '향긋한 차 한 잔' when 'cookie' then '갓 구운 쿠키' else '꽃 한 송이' end;
  perform public._ds_ws_notify(vis, 'ws.thank', public._ds_ws_who(me) || '님이 ' || item || '을(를) 건넸습니다', '공방에 들러 준 마음이 고맙다고 합니다', 'os:ws.thank:' || me || ':' || vis || ':' || td);
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public._ds_title_stats(uuid) from public, anon, authenticated;
revoke all on function public.ds_titles_sync(), public.ds_titles_pick(text), public.ds_titles_of(uuid), public.ds_ws_visitors(), public.ds_ws_thank(text, text) from public, anon;
grant execute on function public.ds_titles_sync(), public.ds_titles_pick(text), public.ds_titles_of(uuid), public.ds_ws_visitors(), public.ds_ws_thank(text, text) to authenticated;
notify pgrst, 'reload schema';
select '1153 ok' as ok;
