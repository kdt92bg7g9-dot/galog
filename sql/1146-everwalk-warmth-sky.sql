-- ============================================================
-- [1146] Everwalk 「온기」 · 모두의 하늘(함께 모으는 온기 → 별빛 무지개) · 마음 등불 · Everwalk 알림 (재실행 안전)
--   실행 위치: Supabase SQL Editor (전체 실행) / 선행: 1141·1143·1145(Everwalk), 알림 표(datasmith_notifications·datasmith_notif_events)
--   대표 지시(2026-11-14): 레벨·랭킹 없이, 행동마다 쌓이는 부드러운 지수 + 모든 보호자가 하나가 되는 콘텐츠 + 알림.
--   새 표 (모두 RLS 켬, 직접 읽기·쓰기 없음 — 아래 함수로만)
--     everwalk_warmth        : 내가 쌓은 온기(합계·아이별·오늘 몫). 순위·비교 화면은 만들지 않습니다.
--     everwalk_sky           : 날마다 모든 보호자의 온기 합계와 함께한 사람 수(개인 구분 없음)
--     everwalk_lanterns      : 마음 등불(아이 이름 + 40자 한마디). 7일 동안 하늘에 떠 있음
--     everwalk_lantern_marks : 등불에 마음 보태기(하트)·신고. 신고 3건이면 자동으로 내림
--   새 함수: everwalk_warm_add · everwalk_warm_get · everwalk_sky_today(로그인 없이도 봄) · everwalk_lantern_add ·
--            everwalk_lanterns_recent(로그인 없이도 봄) · everwalk_lantern_mark · everwalk_due_notifications(서비스 키 전용)
--   알림(Pet · 「무지개 산책」 분류): everwalk.friend(친구 요청·수락) · everwalk.gift(선물 도착) — 서비스 알림
--                                   everwalk.sky(별빛 무지개) · everwalk.miss(오랜만 안내) — 광고성: 보내는 서버(notify-run)에서
--                                   마케팅 수신 동의자에게만, 오후 9시~오전 8시에는 보내지 않음, 제목 앞 (광고)·수신 거부 방법 붙임
--   이용자 데이터(everwalk_profiles 등)는 바꾸지 않습니다. 하루 온기 300까지(한 번에 30까지, 5초에 한 번).
--   되돌리기: 1146-everwalk-warmth-sky-rollback.sql
-- ============================================================

create table if not exists public.everwalk_warmth (
  user_id uuid primary key references auth.users(id) on delete cascade,
  total integer not null default 0 check (total >= 0),
  pets jsonb not null default '{}'::jsonb,
  day date,
  day_n integer not null default 0,
  updated_at timestamptz not null default now()
);
create table if not exists public.everwalk_sky (
  day date primary key,
  total bigint not null default 0,
  people integer not null default 0,
  lit_at timestamptz,
  notified_at timestamptz
);
create table if not exists public.everwalk_lanterns (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  pet text not null default '' check (char_length(pet) <= 10),
  msg text not null check (char_length(msg) between 1 and 40),
  hearts integer not null default 0,
  reports integer not null default 0,
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists everwalk_lanterns_recent on public.everwalk_lanterns (created_at desc);
create index if not exists everwalk_lanterns_user on public.everwalk_lanterns (user_id, created_at);
create table if not exists public.everwalk_lantern_marks (
  lantern_id uuid not null references public.everwalk_lanterns(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('heart','report')),
  created_at timestamptz not null default now(),
  primary key (lantern_id, user_id, kind)
);
alter table public.everwalk_warmth enable row level security;
alter table public.everwalk_sky enable row level security;
alter table public.everwalk_lanterns enable row level security;
alter table public.everwalk_lantern_marks enable row level security;
revoke all on public.everwalk_warmth, public.everwalk_sky, public.everwalk_lanterns, public.everwalk_lantern_marks from anon, authenticated;

-- 통합 백업: everwalk_sky(날짜별 모두의 합계, 개인 정보 없음)는 담지 않는 표 목록에 넣습니다(1142 와 같은 방식)
do $$
declare d text;
begin
  if to_regprocedure('public.ds_export_complete()') is null then return; end if;
  select pg_get_functiondef('public.ds_export_complete()'::regprocedure) into d;
  if position('everwalk_sky' in d) > 0 then return; end if;
  if position('''public.community_categories'',' in d) = 0 then raise notice '백업 목록 위치를 찾지 못해 건너뜀'; return; end if;
  execute replace(d, '''public.community_categories'',', '''public.community_categories'',''public.everwalk_sky'',');
end $$;

create or replace function public._ew_today() returns date language sql stable as $$ select (now() at time zone 'Asia/Seoul')::date $$;
create or replace function public._ew_sky_goal() returns integer language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((select case when jsonb_typeof(value) = 'number' then (value #>> '{}')::int end from public.everwalk_settings where key = 'sky_goal'), 3000)
$$;
create or replace function public._ew_sky_json(d date) returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('day', d, 'total', coalesce(s.total, 0), 'people', coalesce(s.people, 0), 'goal', public._ew_sky_goal(), 'lit', s.lit_at is not null)
    from (select 1) one left join public.everwalk_sky s on s.day = d
$$;
revoke all on function public._ew_sky_goal(), public._ew_sky_json(date) from public, anon, authenticated;

-- 온기 쌓기 ------------------------------------------------------------------------------------
create or replace function public.everwalk_warm_add(p_n integer, p_pet integer default 0) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); td date := public._ew_today(); w public.everwalk_warmth%rowtype; n int := least(greatest(coalesce(p_n, 0), 0), 30);
        pk text := least(greatest(coalesce(p_pet, 0), 0), 4)::text; newday boolean := false; s public.everwalk_sky%rowtype; goal int := public._ew_sky_goal();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not exists (select 1 from public.everwalk_profiles where user_id = me and not hidden) then return null; end if;
  insert into public.everwalk_warmth(user_id, day, updated_at) values (me, null, now() - interval '1 minute') on conflict (user_id) do nothing;
  select * into w from public.everwalk_warmth where user_id = me for update;
  if w.day is distinct from td then newday := true; w.day_n := 0; end if;
  if w.updated_at > now() - interval '5 seconds' and not newday then n := 0; end if;
  n := least(n, greatest(300 - w.day_n, 0));
  update public.everwalk_warmth
     set total = total + n, day = td, day_n = w.day_n + n, updated_at = case when n > 0 then now() else updated_at end,
         pets = jsonb_set(pets, array[pk], to_jsonb(coalesce((pets ->> pk)::int, 0) + n))
   where user_id = me returning * into w;
  if n > 0 or newday then
    insert into public.everwalk_sky(day, total, people) values (td, n, 1)
    on conflict (day) do update set total = public.everwalk_sky.total + n, people = public.everwalk_sky.people + case when newday then 1 else 0 end
    returning * into s;
    if s.lit_at is null and s.total >= goal then update public.everwalk_sky set lit_at = now() where day = td; end if;
  end if;
  return jsonb_build_object('added', n, 'total', w.total, 'pets', w.pets, 'today', w.day_n, 'sky', public._ew_sky_json(td));
end $$;

create or replace function public.everwalk_warm_get() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); w public.everwalk_warmth%rowtype;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into w from public.everwalk_warmth where user_id = me;
  return jsonb_build_object('total', coalesce(w.total, 0), 'pets', coalesce(w.pets, '{}'::jsonb), 'today', case when w.day = public._ew_today() then w.day_n else 0 end);
end $$;

create or replace function public.everwalk_sky_today() returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select public._ew_sky_json(public._ew_today()) || jsonb_build_object('lanterns', (select count(*) from public.everwalk_lanterns where created_at > now() - interval '7 days' and not hidden and reports < 3))
$$;

-- 마음 등불 ------------------------------------------------------------------------------------
create or replace function public.everwalk_lantern_add(p_pet text, p_msg text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); pt text := left(btrim(coalesce(p_pet, '')), 10); m text := btrim(coalesce(p_msg, '')); nid uuid;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not exists (select 1 from public.everwalk_profiles where user_id = me and not hidden) then return jsonb_build_object('ok', false, 'why', 'need_save'); end if;
  if char_length(m) < 1 or char_length(m) > 40 then return jsonb_build_object('ok', false, 'why', 'msg'); end if;
  if (select count(*) from public.everwalk_lanterns where user_id = me and created_at > now() - interval '1 day') >= 3 then return jsonb_build_object('ok', false, 'why', 'limit'); end if;
  insert into public.everwalk_lanterns(user_id, pet, msg) values (me, pt, m) returning id into nid;
  return jsonb_build_object('ok', true, 'id', nid);
end $$;

create or replace function public.everwalk_lanterns_recent(p_limit integer default 40) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'pet', l.pet, 'msg', l.msg, 'hearts', l.hearts, 'at', l.created_at,
           'mine', l.user_id = auth.uid(),
           'hearted', exists (select 1 from public.everwalk_lantern_marks m where m.lantern_id = l.id and m.user_id = auth.uid() and m.kind = 'heart')) order by l.created_at desc), '[]'::jsonb)
    from (select * from public.everwalk_lanterns
           where created_at > now() - interval '7 days' and not hidden and reports < 3
           order by created_at desc limit least(greatest(coalesce(p_limit, 40), 1), 60)) l
$$;

create or replace function public.everwalk_lantern_mark(p_id uuid, p_kind text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); l public.everwalk_lanterns%rowtype; had boolean; cnt int;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into l from public.everwalk_lanterns where id = p_id and not hidden;
  if not found then return jsonb_build_object('ok', false); end if;
  if p_kind = 'heart' then
    delete from public.everwalk_lantern_marks where lantern_id = p_id and user_id = me and kind = 'heart';
    get diagnostics cnt = row_count; had := cnt > 0;
    if had then update public.everwalk_lanterns set hearts = greatest(hearts - 1, 0) where id = p_id returning * into l;
    else insert into public.everwalk_lantern_marks(lantern_id, user_id, kind) values (p_id, me, 'heart');
         update public.everwalk_lanterns set hearts = hearts + 1 where id = p_id returning * into l; end if;
    return jsonb_build_object('ok', true, 'hearts', l.hearts, 'hearted', not had);
  elsif p_kind = 'report' then
    if l.user_id = me then return jsonb_build_object('ok', false, 'why', 'mine'); end if;
    insert into public.everwalk_lantern_marks(lantern_id, user_id, kind) values (p_id, me, 'report') on conflict do nothing;
    if found then update public.everwalk_lanterns set reports = reports + 1 where id = p_id; end if;
    return jsonb_build_object('ok', true);
  end if;
  return jsonb_build_object('ok', false);
end $$;

-- 알림 ----------------------------------------------------------------------------------------
insert into public.datasmith_notif_events (service, category, event_key, label)
select v.s, v.c, v.k, v.l from (values
  ('pet', '무지개 산책', 'everwalk.friend', 'Everwalk 친구 요청·수락'),
  ('pet', '무지개 산책', 'everwalk.gift', 'Everwalk 선물 도착'),
  ('pet', '무지개 산책', 'everwalk.sky', 'Everwalk 별빛 무지개 소식(광고)'),
  ('pet', '무지개 산책', 'everwalk.miss', 'Everwalk 오랜만 안내(광고)')) v(s, c, k, l)
where not exists (select 1 from public.datasmith_notif_events e where e.service = v.s and e.event_key = v.k);

create or replace function public._ew_notify(p_uid uuid, p_evt text, p_title text, p_body text, p_dkey text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if p_uid is null then return; end if;
  if not public.datasmith_notif_channel_ok(p_uid, 'pet', '무지개 산책', p_evt, 'in_app') then return; end if;
  insert into public.datasmith_notifications(user_id, svc, notification_type, title, body, href, important, category, event_id, dedupe_key)
  values (p_uid, 'pet', 'event', left(p_title, 80), left(p_body, 300), '/pet/everwalk/', false, '무지개 산책', p_dkey, p_dkey)   -- event_id 는 사람마다 하나여야 해서 「서비스:종류:대상」 전체를 씀
  on conflict do nothing;
exception when others then null;   -- 알림을 못 만들어도 친구·선물 자체는 막지 않습니다
end $$;
revoke all on function public._ew_notify(uuid, text, text, text, text) from public, anon, authenticated;

create or replace function public._ew_trg_friend() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare nk text;
begin
  if tg_op = 'INSERT' and new.status = 'pending' then
    select nickname into nk from public.everwalk_profiles where user_id = new.requester_id;
    perform public._ew_notify(new.target_user, 'everwalk.friend', coalesce(nk, '누군가') || '님이 친구 요청을 보냈습니다',
      '무지개 들판의 친구 단추에서 수락하거나 거절할 수 있습니다.', 'pet:everwalk.friend:' || new.requester_id || ':' || new.target_user || ':req');
  elsif tg_op = 'UPDATE' and new.status = 'accepted' and old.status is distinct from 'accepted' then
    select nickname into nk from public.everwalk_profiles where user_id = new.target_user;
    perform public._ew_notify(new.requester_id, 'everwalk.friend', coalesce(nk, '상대') || '님과 친구가 되었습니다',
      '이제 서로의 아이에게 간식이나 장난감을 선물할 수 있습니다.', 'pet:everwalk.friend:' || new.requester_id || ':' || new.target_user || ':ok');
  end if;
  return new;
end $$;
drop trigger if exists everwalk_friends_notify on public.everwalk_friends;
create trigger everwalk_friends_notify after insert or update of status on public.everwalk_friends for each row execute function public._ew_trg_friend();

create or replace function public._ew_trg_gift() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare nk text; pn text; pp jsonb;
begin
  select nickname, pet into nk, pp from public.everwalk_profiles where user_id = new.from_user;
  select x->>'name' into pn from public.everwalk_profiles p,
         jsonb_array_elements(jsonb_build_array(p.pet - 'more') || coalesce(case when jsonb_typeof(p.pet->'more') = 'array' then p.pet->'more' end, '[]'::jsonb)) with ordinality t(x, o)
   where p.user_id = new.to_user and o = new.pet_idx + 1;
  perform public._ew_notify(new.to_user, 'everwalk.gift', coalesce(nk, '친구') || '님이 ' || coalesce(nullif(pn, ''), '우리 아이') || '에게 선물을 보냈습니다',
    '「' || new.item || '」 선물이 도착했습니다. 들판에 들어오면 아이에게 전해집니다.', 'pet:everwalk.gift:' || new.id);
  return new;
end $$;
drop trigger if exists everwalk_gifts_notify on public.everwalk_gifts;
create trigger everwalk_gifts_notify after insert on public.everwalk_gifts for each row execute function public._ew_trg_gift();

-- 매시 알림 서버(notify-run)가 부름: 별빛 무지개(그날 한 번) · 오랜만 안내(7~30일 안 온 사람, 7일에 한 번) — 둘 다 광고성
create or replace function public.everwalk_due_notifications() returns integer
language plpgsql security definer set search_path = public, pg_temp as $$
declare td date := public._ew_today(); s public.everwalk_sky%rowtype; c int := 0; r record; k int;
begin
  select * into s from public.everwalk_sky where day = td;
  if found and s.lit_at is not null and s.notified_at is null then
    update public.everwalk_sky set notified_at = now() where day = td;
    for r in select se.user_id from public.everwalk_seen se join public.everwalk_profiles p on p.user_id = se.user_id and not p.hidden
              where se.at > now() - interval '30 days' and se.at < now() - interval '2 hours' loop
      perform public._ew_notify(r.user_id, 'everwalk.sky', '오늘 모두의 온기로 별빛 무지개가 떴습니다',
        to_char(s.people, 'FM999,999') || '명의 보호자가 함께 모은 온기입니다. 오늘 하루 들판 하늘에서 볼 수 있습니다.', 'pet:everwalk.sky:' || td || ':' || r.user_id);
      c := c + 1;
    end loop;
  end if;
  for r in select se.user_id, coalesce(nullif(p.pet->>'name', ''), '우리 아이') pn from public.everwalk_seen se
             join public.everwalk_profiles p on p.user_id = se.user_id and not p.hidden
            where se.at between now() - interval '30 days' and now() - interval '7 days' loop
    if exists (select 1 from public.datasmith_notifications n where n.user_id = r.user_id and n.event_id like 'pet:everwalk.miss:%' and n.created_at > now() - interval '7 days') then continue; end if;
    perform public._ew_notify(r.user_id, 'everwalk.miss', r.pn || '의 무지개 들판',
      '오랜만에 ' || r.pn || ' 곁을 걸어 보시길 바랍니다. 그동안 다른 보호자들이 띄운 마음 등불도 하늘에 떠 있습니다.', 'pet:everwalk.miss:' || r.user_id || ':' || to_char(td, 'IYYYIW'));
    c := c + 1;
  end loop;
  return c;
end $$;
revoke all on function public.everwalk_due_notifications() from public, anon, authenticated;
grant execute on function public.everwalk_due_notifications() to service_role;

revoke all on function public.everwalk_warm_add(integer, integer), public.everwalk_warm_get(), public.everwalk_lantern_add(text, text),
  public.everwalk_lantern_mark(uuid, text) from public, anon;
grant execute on function public.everwalk_warm_add(integer, integer), public.everwalk_warm_get(), public.everwalk_lantern_add(text, text),
  public.everwalk_lantern_mark(uuid, text) to authenticated;
revoke all on function public.everwalk_sky_today(), public.everwalk_lanterns_recent(integer) from public;
grant execute on function public.everwalk_sky_today(), public.everwalk_lanterns_recent(integer) to anon, authenticated;
