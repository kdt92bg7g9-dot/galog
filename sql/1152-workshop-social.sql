-- ============================================================
-- [1152] 공방 넓히기 — 오늘의 한마디·방문 수·하트·이웃·출석  (v3.21.0, 2026-11-14 대표 지시, 재실행 안전)
--   · ds_ws_profile 에 status(오늘의 한마디, 40자)·visits(전체 방문 수) 칸.
--   · ds_ws_visits(누가 어느 공방에 어느 날 들렀는지 — 하루 한 번만 세기 위함), ds_ws_hearts(하트), ds_ws_neighbors(이웃), ds_ws_attend(출석한 날).
--   · 출석: 하루 한 번 +att(기본 5), 7일 연속마다 +att7(기본 30) 크레딧(장부 earn_attend). 값은 ds_credit_settings.rec.
--   · 이용자 데이터를 바꾸거나 지우지 않습니다(칸·표·함수 추가와 함수 교체). 되돌리기: sql/1152-workshop-social-rollback.sql
-- ============================================================
alter table public.ds_ws_profile add column if not exists status text check (status is null or char_length(status) <= 40);
alter table public.ds_ws_profile add column if not exists status_at timestamptz;
alter table public.ds_ws_profile add column if not exists visits integer not null default 0;

create table if not exists public.ds_ws_visits (
  owner_id uuid not null references auth.users(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,   -- 들른 사람
  day date not null,
  primary key (owner_id, user_id, day)
);
create index if not exists ds_ws_visits_owner_day on public.ds_ws_visits (owner_id, day);
create table if not exists public.ds_ws_hearts (
  owner_id uuid not null references auth.users(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,   -- 하트를 누른 사람
  created_at timestamptz not null default now(),
  primary key (owner_id, user_id)
);
create table if not exists public.ds_ws_neighbors (
  user_id uuid not null references auth.users(id) on delete cascade,
  target_user uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, target_user)
);
create table if not exists public.ds_ws_attend (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  primary key (user_id, day)
);
alter table public.ds_ws_visits enable row level security;
alter table public.ds_ws_hearts enable row level security;
alter table public.ds_ws_neighbors enable row level security;
alter table public.ds_ws_attend enable row level security;
revoke all on public.ds_ws_visits, public.ds_ws_hearts, public.ds_ws_neighbors, public.ds_ws_attend from anon, authenticated;

alter table public.ds_credit_ledger drop constraint if exists ds_credit_ledger_kind_check;
alter table public.ds_credit_ledger add constraint ds_credit_ledger_kind_check check (kind in ('earn_streak','admin_grant','admin_revoke','admin_adjust','spend_cv_mail','spend_ws','spend_ws_gift','earn_record','earn_combo','earn_breadth','earn_attend'));
update public.ds_credit_settings set rec = rec || '{"att":5,"att7":30}'::jsonb where id = 1 and not (rec ? 'att');

/* 공방 하나의 사회적 숫자 */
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
    'guest_n', (select count(*) from public.ds_ws_guestbook where user_id = p_owner and not deleted))
$$;

/* 오늘의 한마디 */
create or replace function public.ds_ws_status(p_text text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); t text := nullif(btrim(regexp_replace(coalesce(p_text, ''), '[[:cntrl:]<>]', ' ', 'g')), '');
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if t is not null and char_length(t) > 40 then return jsonb_build_object('ok', false, 'why', 'length'); end if;
  update public.ds_ws_profile set status = t, status_at = now() where user_id = me;
  if not found then return jsonb_build_object('ok', false, 'why', 'need_setup'); end if;
  return jsonb_build_object('ok', true, 'status', t);
end $$;

/* 들르기(하루 한 번 셈, 내 공방은 안 셈) */
create or replace function public.ds_ws_visit(p_pub uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); o public.ds_ws_profile%rowtype; td date := (now() at time zone 'Asia/Seoul')::date;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into o from public.ds_ws_profile where pub_id = p_pub and layout is not null;
  if o.user_id is null or (not o.is_public and o.user_id <> me) then return jsonb_build_object('ok', false); end if;
  if o.user_id <> me then
    insert into public.ds_ws_visits(owner_id, user_id, day) values (o.user_id, me, td) on conflict do nothing;
    if found then update public.ds_ws_profile set visits = visits + 1 where user_id = o.user_id; end if;
  end if;
  return jsonb_build_object('ok', true) || public._ds_ws_social(o.user_id, me);
end $$;

/* 하트(누르면 켜고, 다시 누르면 끔) */
create or replace function public.ds_ws_heart(p_pub uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); o public.ds_ws_profile%rowtype; on_ boolean;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into o from public.ds_ws_profile where pub_id = p_pub and layout is not null;
  if o.user_id is null or not o.is_public or o.user_id = me then return jsonb_build_object('ok', false, 'why', case when o.user_id = me then 'self' else 'private' end); end if;
  delete from public.ds_ws_hearts where owner_id = o.user_id and user_id = me;
  if found then on_ := false;
  else
    if (select count(*) from public.ds_ws_hearts where user_id = me and created_at > now() - interval '1 day') >= 50 then return jsonb_build_object('ok', false, 'why', 'limit'); end if;
    insert into public.ds_ws_hearts(owner_id, user_id) values (o.user_id, me); on_ := true;
    perform public._ds_ws_notify(o.user_id, 'ws.heart', public._ds_ws_who(me) || '님이 내 공방에 하트를 눌렀습니다', coalesce(o.name, '나의 공방'), 'os:ws.heart:' || o.user_id || ':' || me);
  end if;
  return jsonb_build_object('ok', true, 'on', on_, 'hearts', (select count(*) from public.ds_ws_hearts where owner_id = o.user_id));
end $$;

/* 이웃 맺기/끊기 */
create or replace function public.ds_ws_neighbor(p_pub uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); o public.ds_ws_profile%rowtype; on_ boolean;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into o from public.ds_ws_profile where pub_id = p_pub and layout is not null;
  if o.user_id is null or not o.is_public or o.user_id = me then return jsonb_build_object('ok', false); end if;
  delete from public.ds_ws_neighbors where user_id = me and target_user = o.user_id;
  if found then on_ := false;
  else
    if (select count(*) from public.ds_ws_neighbors where user_id = me) >= 200 then return jsonb_build_object('ok', false, 'why', 'max'); end if;
    insert into public.ds_ws_neighbors(user_id, target_user) values (me, o.user_id); on_ := true;
    perform public._ds_ws_notify(o.user_id, 'ws.neighbor', public._ds_ws_who(me) || '님이 내 공방을 이웃으로 맺었습니다', coalesce(o.name, '나의 공방'), 'os:ws.neighbor:' || o.user_id || ':' || me);
  end if;
  return jsonb_build_object('ok', true, 'on', on_);
end $$;

/* 출석(하루 한 번) */
create or replace function public.ds_ws_attend() returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); td date := (now() at time zone 'Asia/Seoul')::date; s public.ds_credit_settings; r jsonb; a int; a7 int; st int := 0; d date; give boolean; exp timestamptz; earned jsonb := '[]'::jsonb;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  insert into public.ds_ws_attend(user_id, day) values (me, td) on conflict do nothing;
  if not found then
    d := td; while exists (select 1 from public.ds_ws_attend where user_id = me and day = d) and st < 400 loop st := st + 1; d := d - 1; end loop;
    return jsonb_build_object('ok', true, 'already', true, 'streak', st, 'earned', earned);
  end if;
  d := td; while exists (select 1 from public.ds_ws_attend where user_id = me and day = d) and st < 400 loop st := st + 1; d := d - 1; end loop;
  select * into s from public.ds_credit_settings where id = 1; r := coalesce(s.rec, '{}'::jsonb);
  a := greatest(0, coalesce((r->>'att')::int, 5)); a7 := greatest(0, coalesce((r->>'att7')::int, 30));
  give := coalesce(s.enabled, false) and coalesce((r->>'on')::boolean, true);
  exp := case when s.expire_days is null then null else now() + make_interval(days => s.expire_days) end;
  if give and a > 0 then
    insert into public.ds_credit_ledger(user_id, amount, kind, note, expires_at) values (me, a, 'earn_attend', to_char(td, 'FMMM"월" FMDD"일"') || ' 공방 출석', exp);
    earned := earned || jsonb_build_object('amount', a, 'why', '오늘 출석');
  end if;
  if give and a7 > 0 and st % 7 = 0 then
    insert into public.ds_credit_ledger(user_id, amount, kind, note, expires_at) values (me, a7, 'earn_attend', st || '일 연속 출석', exp);
    earned := earned || jsonb_build_object('amount', a7, 'why', st || '일 연속 출석');
  end if;
  return jsonb_build_object('ok', true, 'already', false, 'streak', st, 'earned', earned, 'balance', public.ds_credit_bal(me));
end $$;

/* 내 이웃 공방 목록 */
create or replace function public.ds_ws_neighbors() returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('pub', p.pub_id, 'name', p.name, 'theme', p.theme, 'owner', public._ds_ws_who(p.user_id), 'layout', p.layout, 'avatar', p.avatar, 'status', p.status,
      'hearts', (select count(*) from public.ds_ws_hearts h where h.owner_id = p.user_id), 'at', p.updated_at) order by n.created_at desc), '[]'::jsonb)
    from public.ds_ws_neighbors n join public.ds_ws_profile p on p.user_id = n.target_user
   where n.user_id = auth.uid() and p.is_public and p.layout is not null
$$;

/* 둘러보기: 새로 꾸민 / 인기(하트) */
drop function if exists public.ds_ws_explore(integer);
create or replace function public.ds_ws_explore(p_limit integer default 24, p_sort text default 'new') returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg(x.j order by x.k1 desc, x.k2 desc), '[]'::jsonb) from (
    select jsonb_build_object('pub', t.pub_id, 'name', t.name, 'theme', t.theme, 'owner', public._ds_ws_who(t.user_id), 'layout', t.layout, 'avatar', t.avatar, 'at', t.updated_at, 'status', t.status, 'hearts', t.h, 'visits', t.visits) j,
           case when p_sort = 'hot' then t.h else 0 end k1, extract(epoch from t.updated_at) k2
      from (select w.*, (select count(*) from public.ds_ws_hearts h where h.owner_id = w.user_id) h from public.ds_ws_profile w
             where w.is_public and w.layout is not null and w.mode = 'ws' and auth.uid() is not null) t
     order by case when p_sort = 'hot' then t.h else 0 end desc, t.updated_at desc
     limit greatest(1, least(coalesce(p_limit, 24), 48))) x
$$;

/* 공방 보기: 사회적 숫자 더함 */
create or replace function public.ds_ws_view(p_pub uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); p public.ds_ws_profile%rowtype; gb jsonb;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into p from public.ds_ws_profile where pub_id = p_pub and layout is not null;
  if p.user_id is null or (not p.is_public and p.user_id <> me) then return jsonb_build_object('ok', false, 'why', 'private'); end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'who', public._ds_ws_who(g.author_id), 'body', g.body, 'at', g.created_at,
      'mine', g.author_id = me, 'pub', (select case when x.is_public then x.pub_id end from public.ds_ws_profile x where x.user_id = g.author_id and x.layout is not null)) order by g.id desc), '[]'::jsonb)
    into gb from (select * from public.ds_ws_guestbook where user_id = p.user_id and not deleted order by id desc limit 50) g;
  return jsonb_build_object('ok', true, 'pub', p.pub_id, 'name', p.name, 'theme', p.theme, 'layout', p.layout, 'avatar', p.avatar, 'guest_on', p.guest_on,
    'owner', public._ds_ws_who(p.user_id), 'mine', p.user_id = me, 'guest', gb) || public._ds_ws_social(p.user_id, me);
end $$;

/* 내 공방 불러오기: 사회적 숫자·출석 더함 */
create or replace function public.ds_ws_me() returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); adm boolean; p public.ds_ws_profile%rowtype; owned jsonb; gifts jsonb; gb int; st int := 0; d date := (now() at time zone 'Asia/Seoul')::date;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  adm := coalesce(public.datasmith_is_super_admin(), false);
  select * into p from public.ds_ws_profile where user_id = me;
  select coalesce(jsonb_object_agg(item, qty), '{}'::jsonb) into owned from public.ds_ws_owned where user_id = me and qty > 0;
  select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'item', g.item, 'msg', g.msg, 'from', public._ds_ws_who(g.from_user), 'at', g.created_at) order by g.id), '[]'::jsonb)
    into gifts from (select * from public.ds_ws_gifts where to_user = me and seen_at is null order by id limit 20) g;
  select count(*) into gb from public.ds_ws_guestbook where user_id = me and not deleted;
  if not exists (select 1 from public.ds_ws_attend where user_id = me and day = d) then d := d - 1; end if;
  while exists (select 1 from public.ds_ws_attend where user_id = me and day = d) and st < 400 loop st := st + 1; d := d - 1; end loop;
  return jsonb_build_object('exists', p.user_id is not null, 'admin', adm, 'credits', public.ds_credit_bal(me), 'owned', owned, 'gifts', gifts, 'guest_n', gb,
    'nick', (select nickname from public.community_profiles where user_id = me),
    'attended', exists (select 1 from public.ds_ws_attend where user_id = me and day = (now() at time zone 'Asia/Seoul')::date), 'att_streak', st,
    'social', case when p.user_id is null then null else public._ds_ws_social(me, me) end,
    'profile', case when p.user_id is null then null else jsonb_build_object('pub', p.pub_id, 'name', p.name, 'theme', p.theme, 'mode', p.mode, 'is_public', p.is_public,
      'guest_on', p.guest_on, 'layout', p.layout, 'avatar', p.avatar, 'consent_ver', p.consent_ver, 'starter', p.starter, 'status', p.status) end);
end $$;

/* 최고관리자: 기록 보상 값(출석 값 더함) */
create or replace function public.admin_rec_settings_set(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare k text; v int; out jsonb := '{}'::jsonb;
begin
  if not public.datasmith_is_super_admin() then raise exception 'forbidden'; end if;
  out := jsonb_build_object('on', coalesce((p->>'on')::boolean, true));
  foreach k in array array['step','reward','daily','gap','combo_n','combo','b3','b6','att','att7'] loop
    v := (p->>k)::int; if v is null or v < 0 or v > 1000000 then raise exception 'invalid_%', k; end if;
    if k in ('step','daily') and v < 1 then raise exception 'invalid_%', k; end if;
    if k = 'combo_n' and (v < 2 or v > 6) then raise exception 'invalid_combo_n'; end if;
    out := out || jsonb_build_object(k, v);
  end loop;
  update public.ds_credit_settings set rec = out, updated_at = now(), updated_by = auth.uid() where id = 1;
  return out;
end $$;

revoke all on function public._ds_ws_social(uuid, uuid) from public, anon, authenticated;
revoke all on function public.ds_ws_status(text), public.ds_ws_visit(uuid), public.ds_ws_heart(uuid), public.ds_ws_neighbor(uuid), public.ds_ws_attend(), public.ds_ws_neighbors(), public.ds_ws_explore(integer, text) from public, anon;
grant execute on function public.ds_ws_status(text), public.ds_ws_visit(uuid), public.ds_ws_heart(uuid), public.ds_ws_neighbor(uuid), public.ds_ws_attend(), public.ds_ws_neighbors(), public.ds_ws_explore(integer, text) to authenticated;
notify pgrst, 'reload schema';
select '1152 ok' as ok;
