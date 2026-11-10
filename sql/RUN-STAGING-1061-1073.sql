-- ============================================================
-- RUN-STAGING-1061-1073.sql — 스테이징에 빠져 있던 SQL 11개를 한 번에 (1061·1062·1065·1066~1073)
-- · 대상: 이미 1048(내부 이름 변경)이 적용된 DB (datasmith_pet 등). 옛 이름 DB 에서는 실행되지 않고 멈춥니다.
-- · 각 파일 원본에서 「옛스키마.개체」 표기만 새 이름으로 바꿨습니다(서비스 구분값 'moapet' 은 그대로).
-- · 여러 번 실행해도 안전(create or replace / if not exists). 기존 데이터는 지우거나 바꾸지 않습니다.
-- · 순서: 1061 → 1062 → 1065 → 1066 → 1067 → 1068 → 1069 → 1070 → 1071 → 1072 → 1073
-- · 끝나면 CHECK-applied.sql 을 다시 실행해 모두 「적용됨」인지 확인하세요.
-- ============================================================
do $guard$ begin
  if to_regnamespace('datasmith_pet') is null then
    raise exception '이 DB 는 아직 옛 이름(moapet)입니다. 이 파일은 이름 변경(1048) 적용 후 DB 용입니다. 실행하지 않고 중단합니다.';
  end if;
end $guard$;

-- ======== 1061-traffic.sql ========
-- 1061 서비스별 트래픽 분석 (최고관리자 전용 화면 「트래픽 분석」)
-- · 화면을 열 때 「서비스 · 화면 주소(주소 뒤 값 제외) · 화면 안 탭 이름 · 시간대 · 기기 종류 · 로그인 여부」를 숫자로만 세요. 계정·이메일·IP·쿠키·기기 식별값은 저장하지 않아요.
-- · 시간 단위로 합산된 숫자만 남기고, 400일이 지나면 자동 삭제해요. 최고관리자만 집계 함수로 볼 수 있어요.
-- · 「기록한 이용자 수」는 새로 모으는 게 아니라 이미 있는 ds_engage_days(sql/1060)를 서비스별로 세어 보여 줘요(1060 미실행이면 이 칸만 비어요).
-- 되돌리기: sql/1061-traffic-rollback.sql
begin;

do $$ begin
  if to_regprocedure('public.livera_is_super_admin()') is null then raise exception '먼저 최고관리자 함수(livera_is_super_admin)가 필요합니다.'; end if;
end $$;

create table if not exists public.ds_traffic_hourly (
  hour    timestamptz not null,
  service text not null,
  path    text not null,
  device  text not null check (device in ('mobile','desktop')),
  authed  boolean not null,
  views   int not null default 0,
  visits  int not null default 0,
  primary key (hour, service, path, device, authed)
);
create index if not exists ds_traffic_hourly_service_hour on public.ds_traffic_hourly (service, hour);
alter table public.ds_traffic_hourly enable row level security;
revoke all on public.ds_traffic_hourly from anon, authenticated;

-- 화면 열림 1건 세기 (익명 허용 · 시간당 새 줄 수 제한 · 이용자 식별값 없음)
create or replace function public.ds_traffic_hit(p_service text, p_path text, p_device text, p_authed boolean, p_new boolean)
returns void language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare h timestamptz := date_trunc('hour', now()); pg text; dv text;
begin
  if p_service is null or p_service not in ('home','asset','pet','cv','business','workout','cnc','community','platform') then return; end if;
  pg := public.livera_scrub(split_part(split_part(coalesce(p_path,'/'), '?', 1), '#', 1), 80);
  if pg = '' then pg := '/'; end if;
  dv := case when p_device = 'mobile' then 'mobile' else 'desktop' end;
  if not exists (select 1 from public.ds_traffic_hourly where hour = h and service = p_service and path = pg and device = dv and authed = coalesce(p_authed,false))
     and (select count(*) from public.ds_traffic_hourly where hour = h) > 1500 then return; end if;
  insert into public.ds_traffic_hourly(hour, service, path, device, authed, views, visits)
  values (h, p_service, pg, dv, coalesce(p_authed,false), 1, case when p_new then 1 else 0 end)
  on conflict (hour, service, path, device, authed)
  do update set views = ds_traffic_hourly.views + 1, visits = ds_traffic_hourly.visits + case when p_new then 1 else 0 end;
  if random() < 0.01 then delete from public.ds_traffic_hourly where hour < now() - interval '400 days'; end if;
end $$;
revoke all on function public.ds_traffic_hit(text,text,text,boolean,boolean) from public;
grant execute on function public.ds_traffic_hit(text,text,text,boolean,boolean) to anon, authenticated;

-- 최고관리자 집계 (p_service 가 비어 있으면 전체)
create or replace function public.admin_traffic_summary(p_days int default 7, p_service text default null)
returns json language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  d int := greatest(1, least(coalesce(p_days, 7), 90));
  sv text := nullif(p_service, '');
  t0 timestamptz := now() - make_interval(days => d);
  tp timestamptz := now() - make_interval(days => d * 2);
  act json := '[]'::json;
begin
  if not public.livera_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  if to_regclass('public.ds_engage_days') is not null then
    execute $q$select coalesce(json_agg(x order by x.day), '[]'::json) from (
        select day::text as day, service, count(distinct user_id) as users
          from public.ds_engage_days where day >= (now() at time zone 'Asia/Seoul')::date - $1 group by day, service) x$q$
      into act using d;
  end if;
  return json_build_object(
    'days', d, 'service', sv,
    'first_at', (select min(hour) from public.ds_traffic_hourly),
    'by_service', (select coalesce(json_agg(x order by x.views desc), '[]'::json) from (
        select service, sum(views)::int as views, sum(visits)::int as visits,
               sum(views) filter (where authed)::int as authed_views, sum(views) filter (where device = 'mobile')::int as mobile_views,
               count(distinct path)::int as pages,
               coalesce((select sum(views)::int from public.ds_traffic_hourly q where q.service = t.service and q.hour >= tp and q.hour < t0), 0) as prev_views
          from public.ds_traffic_hourly t where hour >= t0 group by service) x),
    'daily', (select coalesce(json_agg(x order by x.day, x.service), '[]'::json) from (
        select ((hour at time zone 'Asia/Seoul')::date)::text as day, service, sum(views)::int as views, sum(visits)::int as visits
          from public.ds_traffic_hourly where hour >= t0 and (sv is null or service = sv) group by 1, 2) x),
    'heat', (select coalesce(json_agg(x), '[]'::json) from (
        select extract(dow from hour at time zone 'Asia/Seoul')::int as dow, extract(hour from hour at time zone 'Asia/Seoul')::int as hr, sum(views)::int as views
          from public.ds_traffic_hourly where hour >= t0 and (sv is null or service = sv) group by 1, 2) x),
    'recent', (select coalesce(json_agg(x order by x.hour), '[]'::json) from (
        select to_char(hour at time zone 'Asia/Seoul', 'MM-DD HH24"시"') as hour, sum(views)::int as views, sum(visits)::int as visits
          from public.ds_traffic_hourly where hour >= now() - interval '48 hours' and (sv is null or service = sv) group by hour) x),
    'pages', (select coalesce(json_agg(x order by x.views desc), '[]'::json) from (
        select service, path, sum(views)::int as views, sum(visits)::int as visits
          from public.ds_traffic_hourly where hour >= t0 and (sv is null or service = sv) group by service, path order by sum(views) desc limit 60) x),
    'device', (select coalesce(json_agg(x), '[]'::json) from (
        select device, sum(views)::int as views from public.ds_traffic_hourly where hour >= t0 and (sv is null or service = sv) group by device) x),
    'authed', (select coalesce(json_agg(x), '[]'::json) from (
        select authed, sum(views)::int as views from public.ds_traffic_hourly where hour >= t0 and (sv is null or service = sv) group by authed) x),
    'active', act
  );
end $$;
revoke all on function public.admin_traffic_summary(int, text) from public, anon;
grant execute on function public.admin_traffic_summary(int, text) to authenticated;

commit;

-- ======== 1062-signup-alert.sql ========
-- 1062 신규 가입 알림 — 새 회원이 가입하면 최고관리자(super_admin)에게만 알림 센터 알림 1건
-- · 받는 사람: user_roles 의 role = 'super_admin' 인 계정만(일반 관리자·회원에게는 가지 않아요).
-- · 내용: 가입 시각 · 가입 방식 · 이메일(앞 글자만 보이게 가림) · 현재 전체 회원 수. 비밀번호 등은 다루지 않아요.
-- · 가입 처리에는 영향을 주지 않아요(알림 단계에서 오류가 나도 가입은 그대로 됩니다).
-- · 알림 센터가 바로 보이도록 알림 표를 실시간 전달 목록(supabase_realtime)에 넣어요(이미 있으면 건너뜀).
-- 되돌리기: sql/1062-signup-alert-rollback.sql
begin;

do $$ begin
  if to_regclass('public.livera_notifications') is null then raise exception '먼저 통합 알림 표(livera_notifications, sql/930)가 필요합니다.'; end if;
  if to_regclass('public.user_roles') is null then raise exception '먼저 권한 표(user_roles, sql/970)가 필요합니다.'; end if;
end $$;

do $$ begin
  if to_regclass('public.livera_notif_events') is not null then
    insert into public.livera_notif_events(service, category, event_key, label) values ('os', '신규 가입', 'signup.new', '신규 가입(최고관리자)')
    on conflict (service, category, event_key) do update set label = excluded.label;
  end if;
end $$;

create or replace function public.ds_signup_alert() returns trigger
language plpgsql security definer set search_path = public, auth, pg_temp as $fn$
declare a record; em text; mk text; prov text; total bigint; ttl text; bd text;
begin
  begin
    em := coalesce(new.email, '');
    mk := case when position('@' in em) > 1 then left(em, 1) || '***' || substr(em, position('@' in em)) else '(이메일 없음)' end;
    prov := case coalesce(new.raw_app_meta_data->>'provider', 'email') when 'email' then '이메일' when 'google' then 'Google' when 'kakao' then '카카오' when 'apple' then 'Apple' else coalesce(new.raw_app_meta_data->>'provider', '이메일') end;
    select count(*) into total from auth.users;
    ttl := '[신규 가입] ' || mk;
    bd := E'새 회원이 가입했어요.\n가입 방식: ' || prov || E'\n가입 시각: ' || to_char(now() at time zone 'Asia/Seoul', 'YYYY-MM-DD HH24:MI') || E' (한국 시간)\n전체 회원: ' || total || '명';
    for a in select ur.user_id from public.user_roles ur where ur.role = 'super_admin' and ur.user_id <> new.id loop
      begin
        if to_regprocedure('public.livera_notif_insert(uuid,text,text,text,text,text,text,uuid)') is not null then
          perform public.livera_notif_insert(a.user_id, 'os', ttl, bd, '/admin-members.html', '신규 가입', 'os:signup.new:' || new.id::text, null);
        else
          insert into public.livera_notifications(user_id, svc, title, body, href) values (a.user_id, 'os', ttl, bd, '/admin-members.html');
        end if;
      exception when others then null; end;
    end loop;
  exception when others then null;   -- 알림이 실패해도 가입은 막지 않아요
  end;
  return new;
end $fn$;
revoke all on function public.ds_signup_alert() from public, anon, authenticated;

drop trigger if exists ds_signup_alert on auth.users;
create trigger ds_signup_alert after insert on auth.users for each row execute function public.ds_signup_alert();

do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'livera_notifications') then
    alter publication supabase_realtime add table public.livera_notifications;
  end if;
end $$;

commit;

-- ======== 1065-free-trial-auto.sql ========
-- 1065 신규 가입자 7일 무료 이용 자동 시작 (서버에서 가입 즉시 · 되돌리기: 1065-free-trial-auto-rollback.sql)
-- 문제: 가입 메일 확인을 인스타그램 등 앱 안 브라우저나 다른 기기에서 하면, 브라우저에 임시로 적어 둔 「free 선택」이 사라져
--       7일 무료 이용이 시작되지 않고 「이용 불가」가 나왔어요. 이제 가입(계정 생성) 순간 서버가 직접 시작해요.
-- 안전: 이미 쓴 계정(livera_free_used)·유료 계정은 건드리지 않아요. 가입 자체는 어떤 오류가 나도 실패하지 않아요.
begin;

create or replace function public.livera_grant_free_trial(p_uid uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  exp timestamptz := now() + interval '7 days';
  svcs text[] := public.counted_services();
  s text;
begin
  if p_uid is null or svcs is null or array_length(svcs, 1) is null then return false; end if;
  if exists (select 1 from public.livera_memberships m
             where m.user_id = p_uid and (m.tier in ('plus','premium','elite','master','super','business') or m.status = 'revoked')) then return false; end if;
  if exists (select 1 from public.livera_free_used f where f.user_id = p_uid) then return false; end if;
  insert into public.livera_free_used(user_id) values (p_uid);
  foreach s in array svcs loop
    insert into public.livera_entitlements(user_id, service_key, source, expires_at)
    values (p_uid, s, 'free7', exp)
    on conflict (user_id, service_key) do nothing;
  end loop;
  insert into public.livera_memberships(user_id, tier, status)
  values (p_uid, 'free', 'active')
  on conflict (user_id) do nothing;
  return true;
end $$;
revoke all on function public.livera_grant_free_trial(uuid) from public, anon, authenticated;

create or replace function public.trg_free_trial_on_signup()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  begin perform public.livera_grant_free_trial(new.id); exception when others then null; end;
  return new;
end $$;
revoke all on function public.trg_free_trial_on_signup() from public, anon, authenticated;

drop trigger if exists trg_free_trial_on_signup on auth.users;
create trigger trg_free_trial_on_signup after insert on auth.users
  for each row execute function public.trg_free_trial_on_signup();

-- 이미 가입했는데 무료 이용이 시작되지 못한 계정 복구(유료·이미 쓴 계정·이용 권한이 하나라도 있던 계정은 제외)
with fixed as (
  select u.id from auth.users u
  where not exists (select 1 from public.livera_free_used f where f.user_id = u.id)
    and not exists (select 1 from public.livera_entitlements e where e.user_id = u.id)
    and not exists (select 1 from public.livera_memberships m where m.user_id = u.id and m.tier <> 'free')
)
select count(*) as 복구_대상, count(*) filter (where public.livera_grant_free_trial(id)) as 복구_완료 from fixed;

commit;

-- ======== 1066-admin-pet-profiles.sql ========
-- 1066 최고관리자 전용 Pet 반려동물 프로필 조회 (되돌리기: 1066-admin-pet-profiles-rollback.sql)
-- · 누가: 최고관리자(super_admin)만. 일반 관리자·회원은 서버에서 거절돼요.
-- · 무엇을: 반려동물 프로필(이름·종·품종·생일·성별·중성화·체중·알러지·건강 상태)과 보호자(이름·이메일은 일부 가림).
-- · 한 가족(공동 보호자)이 같은 아이를 각자 계정에 가지고 있으면 한 줄로 묶고, 보호자를 함께 보여줘요.
-- · 프로필은 앱이 저장한 값(datasmith_pet.user_state)을 읽어요. 없으면 datasmith_pet.pets 값을 써요.
-- · 무엇을 안 보나: 급여·산책·방문 기록, 사진, 메모, 위치, 커뮤니티 글 등 기록 내용은 돌려주지 않아요.
-- · 기록: 조회할 때마다 관리자 감사 기록에 남아요(sql/1045 가 있으면).
-- · 개인정보 처리방침·이용약관에 반영돼 있어요. (다시 실행해도 안전해요)
begin;

do $$ begin
  if to_regclass('datasmith_pet.pets') is null then raise exception '먼저 Pet 표(datasmith_pet.pets)가 필요합니다.'; end if;
  if to_regprocedure('public.livera_is_super_admin()') is null then raise exception '먼저 sql/1033 의 최고관리자 판별 함수가 필요합니다.'; end if;
end $$;

drop function if exists public.admin_pet_detail(uuid);

create or replace function public.admin_pet_list(p_q text default null, p_limit int default 50, p_offset int default 0)
returns json language plpgsql volatile security definer set search_path = public, datasmith_pet, auth, pg_temp as $fn$
declare lim int := greatest(1, least(coalesce(p_limit, 50), 100)); off int := greatest(0, coalesce(p_offset, 0));
        q text := nullif(btrim(coalesce(p_q, '')), ''); total bigint := 0; rows json;
begin
  if not public.livera_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  with pu as (  -- 아이별 관련 계정(소유자 + 공동 보호자)
    select id as pet_id, owner_id as user_id from datasmith_pet.pets
    union select pet_id, user_id from datasmith_pet.pet_members
  ), hh as (    -- 계정별 가족 대표(같은 아이를 같이 돌보는 계정끼리 묶음)
    select a.user_id, min(b.user_id::text) as hid
      from pu a join pu b on b.pet_id = a.pet_id group by a.user_id
  ), usr as (
    select u.id as user_id, coalesce(h.hid, u.id::text) as hid, u.email,
           (select f.display_name from datasmith_pet.profiles f where f.id = u.id) as dname
      from auth.users u left join hh h on h.user_id = u.id
  ), jp as (    -- 앱에 저장된 프로필
    select s.user_id, e.v->>'name' as name, coalesce(nullif(e.v->>'species',''), 'dog') as species,
           e.v->>'breed' as breed, e.v->>'birth' as birth, e.v->>'sex' as sex,
           case when e.v->>'neutered' in ('true','false') then (e.v->>'neutered')::boolean end as neutered,
           case when e.v->>'weight' ~ '^[0-9]+(\.[0-9]+)?$' then (e.v->>'weight')::numeric end as weight,
           case when e.v->>'targetWeight' ~ '^[0-9]+(\.[0-9]+)?$' then (e.v->>'targetWeight')::numeric end as tw,
           (select coalesce(array_agg(x), '{}') from jsonb_array_elements_text(case when jsonb_typeof(e.v->'allergies') = 'array' then e.v->'allergies' else '[]'::jsonb end) x)
             || (select coalesce(array_agg(x), '{}') from jsonb_array_elements_text(case when jsonb_typeof(e.v->'custom') = 'array' then e.v->'custom' else '[]'::jsonb end) x) as allergies,
           (select coalesce(array_agg(x), '{}') from jsonb_array_elements_text(case when jsonb_typeof(e.v->'conditions') = 'array' then e.v->'conditions' else '[]'::jsonb end) x) as conditions,
           s.updated_at as at
      from datasmith_pet.user_state s
      cross join lateral jsonb_array_elements(case when jsonb_typeof(s.payload->'pets') = 'array' then s.payload->'pets' else '[]'::jsonb end) e(v)
     where coalesce(e.v->>'name', '') <> ''
  ), tp as (    -- 표에만 있는 아이(앱 저장값이 없는 경우)
    select p.owner_id as user_id, p.name, coalesce(p.species, 'dog') as species, p.breed, p.birth::text as birth, p.sex, p.neutered,
           p.weight::numeric as weight, p.target_weight::numeric as tw,
           coalesce(p.allergies, '{}') || coalesce(p.custom_allergies, '{}') as allergies, coalesce(p.conditions, '{}') as conditions, p.updated_at as at
      from datasmith_pet.pets p
     where not exists (select 1 from jp where jp.user_id = p.owner_id and lower(jp.name) = lower(p.name))
  ), raw as (
    select * from jp union all select * from tp
  ), g as (     -- 가족 + 이름 + 종으로 한 줄
    select distinct on (usr.hid, lower(r.name), r.species)
           usr.hid, r.name, r.species, r.breed, r.birth, r.sex, r.neutered, r.weight, r.tw, r.allergies, r.conditions, r.at
      from raw r join usr on usr.user_id = r.user_id
     order by usr.hid, lower(r.name), r.species,
              ((coalesce(r.breed, '') <> '')::int + (coalesce(r.birth, '') <> '')::int + (r.weight is not null)::int) desc, r.at desc nulls last
  ), gg as (
    select g.*, (select json_agg(json_build_object(
                    'name', coalesce(nullif(u.dname, ''), '(이름 없음)'),
                    'email', left(u.email, 2) || '***@' || split_part(u.email, '@', 2),
                    'role', case when u.user_id::text = g.hid then '대표 보호자' else '공동 보호자' end)
                  order by (u.user_id::text = g.hid) desc, u.email)
                  from usr u where u.hid = g.hid) as guardians,
           (select string_agg(lower(u.email), ' ') from usr u where u.hid = g.hid) as emails
      from g
  ), f as (
    select * from gg
     where q is null or name ilike '%' || q || '%' or coalesce(breed, '') ilike '%' || q || '%' or coalesce(emails, '') ilike '%' || q || '%'
  )
  select (select count(*) from f),
         coalesce((select json_agg(x) from (
           select name, species, breed, birth, sex, neutered, weight, tw as target_weight, allergies, conditions, guardians
             from f order by name, hid limit lim offset off) x), '[]'::json)
    into total, rows;
  if to_regprocedure('public.livera_audit_write(text,text,jsonb)') is not null then
    perform public.livera_audit_write('pet_profile_list', left(coalesce(q, ''), 60), jsonb_build_object('limit', lim, 'offset', off, 'total', total));
  end if;
  return json_build_object('total', total, 'rows', rows);
end $fn$;
revoke all on function public.admin_pet_list(text, int, int) from public, anon;
grant execute on function public.admin_pet_list(text, int, int) to authenticated;

commit;

-- ======== 1067-growth.sql ========
-- 1067 성장 분석 (최고관리자) — 가입 이후 흐름 · 유입 경로 · 브라우저 · 재방문 · 무료 7일 · Pet 기록량 · 오류 · 알림 효과
-- 되돌리기: sql/1067-growth-rollback.sql
-- · 새로 세는 것: 방문 1건당 「유입 경로(이전 사이트 도메인 또는 주소의 utm_source 값)」와 「브라우저 종류」를 날짜별 숫자로만 합산합니다.
--   계정·이메일·IP·쿠키·기기 식별값·전체 주소는 저장하지 않아요. 400일 뒤 자동 삭제.
-- · 나머지는 이미 있는 자료(가입 시각, 무료 7일 기록, 활동일, 알림, 오류 기록)를 합산해서 보여 주기만 해요.
begin;

create table if not exists public.ds_traffic_visit (
  day date not null,
  src text not null,
  browser text not null,
  device text not null,
  visits int not null default 0,
  primary key (day, src, browser, device)
);
alter table public.ds_traffic_visit enable row level security;
revoke all on public.ds_traffic_visit from anon, authenticated;

-- 방문 1건 세기 (익명 허용 · 하루 새 줄 수 제한)
create or replace function public.ds_visit_hit(p_src text, p_browser text, p_device text)
returns void language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare d date := (now() at time zone 'Asia/Seoul')::date; s text; b text; dv text;
begin
  s := lower(left(regexp_replace(coalesce(p_src, ''), '[^A-Za-z0-9._-]', '', 'g'), 30));
  if s = '' then s := 'direct'; end if;
  b := case when p_browser in ('instagram','kakaotalk','facebook','naver','line','samsung','chrome','safari','edge','firefox','other') then p_browser else 'other' end;
  dv := case when p_device = 'mobile' then 'mobile' else 'desktop' end;
  if not exists (select 1 from public.ds_traffic_visit where day = d and src = s and browser = b and device = dv)
     and (select count(*) from public.ds_traffic_visit where day = d) > 600 then return; end if;
  insert into public.ds_traffic_visit(day, src, browser, device, visits) values (d, s, b, dv, 1)
  on conflict (day, src, browser, device) do update set visits = ds_traffic_visit.visits + 1;
  if random() < 0.01 then delete from public.ds_traffic_visit where day < d - 400; end if;
end $$;
revoke all on function public.ds_visit_hit(text, text, text) from public;
grant execute on function public.ds_visit_hit(text, text, text) to anon, authenticated;

-- 최고관리자 집계
create or replace function public.admin_growth_summary(p_days int default 14)
returns json language plpgsql stable security definer set search_path = public, auth, pg_temp as $fn$
declare
  n int := greatest(1, least(coalesce(p_days, 14), 90));
  t0 date := (now() at time zone 'Asia/Seoul')::date - (greatest(1, least(coalesce(p_days, 14), 90)) - 1);
  signups json; funnel json; retention json; trial json; srcs json; brs json; devs json; petn json; errs json; notif json;
begin
  if not public.livera_is_super_admin() then raise exception 'FORBIDDEN'; end if;

  select coalesce(json_agg(x order by x.day), '[]'::json) into signups from (
    select ((created_at at time zone 'Asia/Seoul')::date)::text as day, count(*)::int as n
      from auth.users where (created_at at time zone 'Asia/Seoul')::date >= t0 group by 1) x;

  -- 가입 이후 흐름(선택 기간에 가입한 계정 기준)
  select json_build_object(
    'signed', count(*),
    'with_access', count(*) filter (where exists (select 1 from public.livera_entitlements e where e.user_id = u.id)
                                       or exists (select 1 from public.livera_memberships m where m.user_id = u.id and m.tier <> 'free')),
    'recorded', count(*) filter (where exists (select 1 from public.ds_engage_days g where g.user_id = u.id)),
    'recorded_pet', count(*) filter (where exists (select 1 from public.ds_engage_days g where g.user_id = u.id and g.service = 'pet'))
  ) into funnel from auth.users u where (u.created_at at time zone 'Asia/Seoul')::date >= t0;

  -- 재방문: 첫 기록일 기준 다음 날 · 7일 안에 다시 기록한 비율
  with f as (select user_id, min(day) as d0 from public.ds_engage_days group by user_id)
  select json_build_object(
    'd1_base', count(*) filter (where d0 <= (now() at time zone 'Asia/Seoul')::date - 1),
    'd1_back', count(*) filter (where d0 <= (now() at time zone 'Asia/Seoul')::date - 1
                                  and exists (select 1 from public.ds_engage_days g where g.user_id = f.user_id and g.day = f.d0 + 1)),
    'd7_base', count(*) filter (where d0 <= (now() at time zone 'Asia/Seoul')::date - 7),
    'd7_back', count(*) filter (where d0 <= (now() at time zone 'Asia/Seoul')::date - 7
                                  and exists (select 1 from public.ds_engage_days g where g.user_id = f.user_id and g.day > f.d0 and g.day <= f.d0 + 7))
  ) into retention from f;

  -- 무료 7일
  select json_build_object(
    'started', count(distinct user_id),
    'active', count(distinct user_id) filter (where expires_at > now()),
    'expiring_48h', count(distinct user_id) filter (where expires_at > now() and expires_at <= now() + interval '48 hours'),
    'expired', count(distinct user_id) filter (where expires_at <= now()),
    'converted', count(distinct e.user_id) filter (where exists (select 1 from public.livera_memberships m where m.user_id = e.user_id and m.tier <> 'free' and m.status in ('active','grandfathered')))
  ) into trial from public.livera_entitlements e where e.source = 'free7';

  select coalesce(json_agg(x order by x.visits desc), '[]'::json) into srcs from (
    select src, sum(visits)::int as visits from public.ds_traffic_visit where day >= t0 group by src order by 2 desc limit 20) x;
  select coalesce(json_agg(x order by x.visits desc), '[]'::json) into brs from (
    select browser, sum(visits)::int as visits from public.ds_traffic_visit where day >= t0 group by browser) x;
  select coalesce(json_agg(x), '[]'::json) into devs from (
    select device, sum(visits)::int as visits from public.ds_traffic_visit where day >= t0 group by device) x;

  -- Pet 기록량(전체 합계·개인 식별 없음)
  petn := '{}'::json;
  if to_regclass('datasmith_pet.user_state') is not null then
    select json_build_object(
      'accounts', count(*),
      'feed', coalesce(sum(case when jsonb_typeof(payload->'logs') = 'array' then jsonb_array_length(payload->'logs') end), 0),
      'walks', coalesce(sum(case when jsonb_typeof(payload->'walks') = 'array' then jsonb_array_length(payload->'walks') end), 0),
      'waters', coalesce(sum(case when jsonb_typeof(payload->'waters') = 'array' then jsonb_array_length(payload->'waters') end), 0),
      'poops', coalesce(sum(case when jsonb_typeof(payload->'poops') = 'array' then jsonb_array_length(payload->'poops') end), 0),
      'vax', coalesce(sum(case when jsonb_typeof(payload->'vax') = 'array' then jsonb_array_length(payload->'vax') end), 0),
      'behaviors', coalesce(sum(case when jsonb_typeof(payload->'behaviors') = 'array' then jsonb_array_length(payload->'behaviors') end), 0)
    ) into petn from datasmith_pet.user_state;
  end if;

  errs := '[]'::json;
  if to_regclass('public.livera_client_errors') is not null then
    select coalesce(json_agg(x order by x.n desc), '[]'::json) into errs from (
      select case when page like '%datasmith-pet%' or page like '%moapet%' then 'pet' when page like '%datasmith-cv%' then 'cv'
                  when page like '%datasmith-asset%' then 'asset' when page like '%datasmith-workout%' then 'workout'
                  when page like '%datasmith-business%' then 'business' when page like '%datasmith-envelope%' or page like '%datasmith-cnc%' then 'cnc'
                  else 'platform' end as service, count(*)::int as n
        from public.livera_client_errors where at >= now() - make_interval(days => n) group by 1) x;
  end if;

  select coalesce(json_agg(x order by x.sent desc), '[]'::json) into notif from (
    select svc, count(*)::int as sent, count(*) filter (where read_at is not null)::int as read
      from public.livera_notifications where created_at >= now() - make_interval(days => n) group by svc) x;

  return json_build_object('days', n, 'signups', signups, 'funnel', funnel, 'retention', retention, 'trial', trial,
    'sources', srcs, 'browsers', brs, 'devices', devs, 'pet', petn, 'errors', errs, 'notif', notif,
    'visit_first', (select min(day) from public.ds_traffic_visit));
end $fn$;
revoke all on function public.admin_growth_summary(int) from public, anon;
grant execute on function public.admin_growth_summary(int) to authenticated;

-- 월별 추이(MoM · QoQ · YoY 계산용) — 최근 15개월, 한국 시간 기준 합계
create or replace function public.admin_growth_trend()
returns json language plpgsql stable security definer set search_path = public, auth, pg_temp as $fn$
declare r json;
begin
  if not public.livera_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  select coalesce(json_agg(x order by x.m), '[]'::json) into r from (
    select to_char(g.m, 'YYYY-MM') as m,
      (select count(*)::int from auth.users u where date_trunc('month', u.created_at at time zone 'Asia/Seoul') = g.m) as signups,
      (select count(distinct e.user_id)::int from public.ds_engage_days e where date_trunc('month', e.day::timestamp) = g.m) as active,
      coalesce((select sum(t.views)::bigint from public.ds_traffic_hourly t where date_trunc('month', t.hour at time zone 'Asia/Seoul') = g.m), 0) as views,
      coalesce((select sum(t.visits)::bigint from public.ds_traffic_hourly t where date_trunc('month', t.hour at time zone 'Asia/Seoul') = g.m), 0) as visits
    from generate_series(date_trunc('month', (now() at time zone 'Asia/Seoul')) - interval '14 months',
                         date_trunc('month', (now() at time zone 'Asia/Seoul')), interval '1 month') as g(m)) x;
  return r;
end $fn$;
revoke all on function public.admin_growth_trend() from public, anon;
grant execute on function public.admin_growth_trend() to authenticated;

commit;

-- ======== 1068-usage-time.sql ========
-- 1068 계정당 재방문·체류 시간 (되돌리기: 1068-usage-time-rollback.sql)
-- · 무엇을: 로그인한 이용자가 서비스 화면을 「실제로 보고 있던 시간」을 (계정·서비스·날짜)별 초 단위 합계로만 저장해요.
--   화면을 보고 있고 최근 1분 안에 터치·클릭·스크롤·입력이 있을 때만 재요. 입력 내용·화면 내용은 저장하지 않아요.
-- · 누가 보나: 본인 데이터로 자동 삭제(계정 삭제 시)되고, 통계는 최고관리자만 합계·평균으로 봐요(개인별 목록 없음).
-- · 보관: 180일. 통합 백업 JSON 에는 본인 행이 함께 들어가요.
-- · 다시 실행해도 안전해요.
begin;
create table if not exists public.ds_dwell_days (
  user_id uuid not null references auth.users(id) on delete cascade,
  service text not null check (service in ('asset','pet','cv','business','workout','cnc')),
  day date not null,
  secs int not null default 0,
  primary key (user_id, service, day)
);
create index if not exists ds_dwell_days_service_day on public.ds_dwell_days (service, day);
alter table public.ds_dwell_days enable row level security;
drop policy if exists ds_dwell_own on public.ds_dwell_days;
create policy ds_dwell_own on public.ds_dwell_days for select to authenticated using (user_id = auth.uid());

create or replace function public.ds_dwell_add(p_service text, p_secs int)
returns void language plpgsql volatile security definer set search_path = public, pg_temp as $fn$
declare me uuid := auth.uid(); today date := (now() at time zone 'Asia/Seoul')::date; s int := greatest(0, least(coalesce(p_secs, 0), 180));
begin
  if me is null then return; end if;
  if p_service not in ('asset','pet','cv','business','workout','cnc') then return; end if;
  insert into public.ds_dwell_days(user_id, service, day, secs) values (me, p_service, today, s)
  on conflict (user_id, service, day) do update set secs = least(public.ds_dwell_days.secs + s, 14400);
  if random() < 0.02 then delete from public.ds_dwell_days where user_id = me and day < today - 180; end if;
end $fn$;
revoke all on function public.ds_dwell_add(text, int) from public, anon;
grant execute on function public.ds_dwell_add(text, int) to authenticated;

-- 최고관리자: 계정당 재방문·체류 시간 요약 (합계·평균만, 개인 목록 없음)
create or replace function public.admin_usage_summary(p_days int default 30)
returns json language plpgsql stable security definer set search_path = public, auth, pg_temp as $fn$
declare n int := greatest(7, least(coalesce(p_days, 30), 90)); t0 date := (now() at time zone 'Asia/Seoul')::date - (greatest(7, least(coalesce(p_days, 30), 90)) - 1);
        res json;
begin
  if not public.livera_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  with d as (   -- 이용한 날: 기록을 남긴 날 + 화면을 본 날
    select user_id, service, day from public.ds_engage_days where day >= t0
    union select user_id, service, day from public.ds_dwell_days where day >= t0
  ), dw as (select user_id, service, day, secs from public.ds_dwell_days where day >= t0),
  per as (      -- 서비스별 계정 단위
    select service, user_id, count(*) as days from d group by service, user_id
  ), per_all as (
    select 'all'::text as service, user_id, count(distinct day) as days from d group by user_id
  ), u as (select * from per union all select * from per_all),
  s as (
    select service, count(*)::int as accounts, count(*) filter (where days >= 2)::int as back2, count(*) filter (where days >= 4)::int as back4,
           round(avg(days)::numeric, 2) as avg_days from u group by service
  ), t as (
    select service, count(distinct user_id)::int as t_accounts, count(*)::int as t_days, coalesce(sum(secs), 0)::bigint as t_secs,
           count(*) filter (where secs < 60)::int as b0, count(*) filter (where secs >= 60 and secs < 300)::int as b1,
           count(*) filter (where secs >= 300 and secs < 900)::int as b2, count(*) filter (where secs >= 900)::int as b3
      from dw group by service
  ), ta as (
    select 'all'::text as service, count(distinct user_id)::int as t_accounts, count(*)::int as t_days, coalesce(sum(secs), 0)::bigint as t_secs,
           count(*) filter (where secs < 60)::int as b0, count(*) filter (where secs >= 60 and secs < 300)::int as b1,
           count(*) filter (where secs >= 300 and secs < 900)::int as b2, count(*) filter (where secs >= 900)::int as b3
      from (select user_id, day, sum(secs) as secs from dw group by user_id, day) z
  ), tt as (select * from t union all select * from ta),
  dly as (
    select day, count(distinct user_id)::int as accounts, round(coalesce(sum(secs), 0)::numeric / 60 / nullif(count(distinct user_id), 0), 1) as avg_min
      from dw group by day
  )
  select json_build_object('days', n, 'since', t0::text,
    'services', coalesce((select json_agg(json_build_object('service', s.service, 'accounts', s.accounts, 'back2', s.back2, 'back4', s.back4, 'avg_days', s.avg_days,
        't_accounts', coalesce(tt.t_accounts, 0), 't_days', coalesce(tt.t_days, 0), 't_secs', coalesce(tt.t_secs, 0),
        'b0', coalesce(tt.b0, 0), 'b1', coalesce(tt.b1, 0), 'b2', coalesce(tt.b2, 0), 'b3', coalesce(tt.b3, 0))
        order by (s.service = 'all') desc, s.accounts desc) from s left join tt on tt.service = s.service), '[]'::json),
    'daily', coalesce((select json_agg(json_build_object('day', day::text, 'accounts', accounts, 'avg_min', avg_min) order by day) from dly), '[]'::json),
    'dwell_first', (select min(day)::text from public.ds_dwell_days))
  into res;
  return res;
end $fn$;
revoke all on function public.admin_usage_summary(int) from public, anon;
grant execute on function public.admin_usage_summary(int) to authenticated;
commit;

-- ======== 1069-exit-tracking.sql ========
-- 1069 이탈 구간 트래킹 (되돌리기: 1069-exit-tracking-rollback.sql)
-- · 무엇을: 방문 중 「마지막으로 본 화면(서비스·화면 주소·탭 이름)」을 날짜별 숫자로만 세요. 이 화면에서 나간 횟수 · 그 화면만 보고 나간 횟수 · 머문 시간 합계(초).
-- · 계정·이메일·IP·쿠키·기기 식별값은 저장하지 않아요. 400일 보관. 최고관리자만 집계로 봐요(ADMIN CONSOLE ▸ 성장 분석 ▸ 이탈 구간).
-- · 다시 실행해도 안전해요.
begin;
do $$ begin
  if to_regprocedure('public.livera_is_super_admin()') is null then raise exception '먼저 최고관리자 함수(livera_is_super_admin)가 필요합니다.'; end if;
  if to_regprocedure('public.livera_scrub(text,integer)') is null then raise exception '먼저 sql/1061 이 필요합니다.'; end if;
end $$;

create table if not exists public.ds_traffic_exit (
  day     date not null,
  service text not null,
  path    text not null,
  device  text not null check (device in ('mobile','desktop')),
  exits   int not null default 0,
  bounces int not null default 0,
  secs    bigint not null default 0,
  primary key (day, service, path, device)
);
alter table public.ds_traffic_exit enable row level security;
revoke all on public.ds_traffic_exit from anon, authenticated;

-- 나감 1건 세기 (익명 허용). p_undo = 나갔다고 셌지만 곧 다시 돌아온 경우 되돌림
create or replace function public.ds_exit_hit(p_service text, p_path text, p_device text, p_screens int, p_secs int, p_undo boolean default false)
returns void language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare d date := (now() at time zone 'Asia/Seoul')::date; pg text; dv text; sg int := case when coalesce(p_undo, false) then -1 else 1 end;
        sc int := greatest(0, least(coalesce(p_secs, 0), 1800)); b int := case when coalesce(p_screens, 0) <= 1 then 1 else 0 end;
begin
  if p_service is null or p_service not in ('home','asset','pet','cv','business','workout','cnc','community','platform') then return; end if;
  pg := public.livera_scrub(split_part(split_part(coalesce(p_path,'/'), '?', 1), '#', 1), 80);
  if pg = '' then pg := '/'; end if;
  dv := case when p_device = 'mobile' then 'mobile' else 'desktop' end;
  if not exists (select 1 from public.ds_traffic_exit where day = d and service = p_service and path = pg and device = dv)
     and (select count(*) from public.ds_traffic_exit where day = d) > 1500 then return; end if;
  insert into public.ds_traffic_exit(day, service, path, device, exits, bounces, secs)
  values (d, p_service, pg, dv, greatest(sg, 0), greatest(sg * b, 0), sc * greatest(sg, 0))
  on conflict (day, service, path, device) do update
    set exits = greatest(ds_traffic_exit.exits + sg, 0), bounces = greatest(ds_traffic_exit.bounces + sg * b, 0), secs = greatest(ds_traffic_exit.secs + sg * sc, 0);
  if random() < 0.01 then delete from public.ds_traffic_exit where day < d - 400; end if;
end $$;
revoke all on function public.ds_exit_hit(text,text,text,int,int,boolean) from public;
grant execute on function public.ds_exit_hit(text,text,text,int,int,boolean) to anon, authenticated;

-- 최고관리자: 이탈이 많은 화면 (열림 대비 마지막으로 본 비율)
create or replace function public.admin_exit_summary(p_days int default 7, p_service text default null)
returns json language plpgsql stable security definer set search_path = public, pg_temp as $$
declare d int := greatest(1, least(coalesce(p_days, 7), 90)); sv text := nullif(p_service, ''); res json;
begin
  if not public.livera_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  with v as (
    select service, path, sum(views)::int as views from public.ds_traffic_hourly
     where hour >= now() - make_interval(days => d) and (sv is null or service = sv) group by service, path
  ), e as (
    select service, path, sum(exits)::int as exits, sum(bounces)::int as bounces, sum(secs)::bigint as secs from public.ds_traffic_exit
     where day >= (now() at time zone 'Asia/Seoul')::date - (d - 1) and (sv is null or service = sv) group by service, path
  ), j as (
    select coalesce(e.service, v.service) as service, coalesce(e.path, v.path) as path, coalesce(v.views, 0) as views,
           coalesce(e.exits, 0) as exits, coalesce(e.bounces, 0) as bounces, coalesce(e.secs, 0) as secs
      from e full join v on v.service = e.service and v.path = e.path
  )
  select json_build_object('days', d,
    'first', (select min(day)::text from public.ds_traffic_exit),
    'total', (select json_build_object('exits', coalesce(sum(exits), 0), 'bounces', coalesce(sum(bounces), 0), 'secs', coalesce(sum(secs), 0)) from e),
    'rows', coalesce((select json_agg(x) from (
        select service, path, views, exits, bounces, secs from j where exits > 0 order by exits desc limit 40) x), '[]'::json))
  into res;
  return res;
end $$;
revoke all on function public.admin_exit_summary(int, text) from public, anon;
grant execute on function public.admin_exit_summary(int, text) to authenticated;
commit;

-- ======== 1070-ops-insights.sql ========
-- 1070 운영 인사이트 (되돌리기: 1070-ops-insights-rollback.sql)
-- 1) 저장 성공·실패 횟수(서비스·날짜별 숫자만) — 「입력은 했는데 저장 못 한」 구간 찾기
-- 2) 오류 급증 알림 — 최근 15분 오류가 10건 이상이면 최고관리자에게 앱 알림(+푸시는 기존 30분 예약 발송이 처리), 1시간에 한 번만
-- 3) 오류가 난 화면 ↔ 이탈 비교 (sql/1069 가 있으면 이탈도 함께)
-- 4) 알림 시간대별 읽음 효과 (보낸 시각 기준 시간대별 발송·읽음 수)
-- 계정·이메일·IP 는 저장하지 않아요. 다시 실행해도 안전해요.
begin;
do $$ begin
  if to_regprocedure('public.livera_is_super_admin()') is null then raise exception '먼저 최고관리자 함수가 필요합니다.'; end if;
end $$;

-- 1) 저장 성공·실패 -----------------------------------------------------------
create table if not exists public.ds_event_daily (
  day date not null, service text not null, event text not null, n int not null default 0,
  primary key (day, service, event)
);
alter table public.ds_event_daily enable row level security;
revoke all on public.ds_event_daily from anon, authenticated;

create or replace function public.ds_event_hit(p_service text, p_event text)
returns void language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare d date := (now() at time zone 'Asia/Seoul')::date;
begin
  if p_service is null or p_service not in ('asset','pet','cv','business','workout','cnc','community','platform','home') then return; end if;
  if p_event is null or p_event not in ('save_ok','save_fail') then return; end if;
  insert into public.ds_event_daily(day, service, event, n) values (d, p_service, p_event, 1)
  on conflict (day, service, event) do update set n = ds_event_daily.n + 1;
  if random() < 0.01 then delete from public.ds_event_daily where day < d - 400; end if;
end $$;
revoke all on function public.ds_event_hit(text, text) from public;
grant execute on function public.ds_event_hit(text, text) to anon, authenticated;

create or replace function public.admin_event_summary(p_days int default 7)
returns json language plpgsql stable security definer set search_path = public, pg_temp as $$
declare d int := greatest(1, least(coalesce(p_days, 7), 90));
begin
  if not public.livera_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  return json_build_object('first', (select min(day)::text from public.ds_event_daily),
    'rows', coalesce((select json_agg(x order by x.ok + x.fail desc) from (
      select e.service, coalesce(sum(n) filter (where event = 'save_ok'), 0)::int as ok, coalesce(sum(n) filter (where event = 'save_fail'), 0)::int as fail,
             coalesce((select sum(visits) from public.ds_traffic_hourly h where h.service = e.service and h.hour >= now() - make_interval(days => d)), 0)::int as visits
        from public.ds_event_daily e where e.day >= (now() at time zone 'Asia/Seoul')::date - (d - 1) group by e.service) x), '[]'::json));
end $$;
revoke all on function public.admin_event_summary(int) from public, anon;
grant execute on function public.admin_event_summary(int) to authenticated;

-- 2) 오류 급증 알림 -------------------------------------------------------------
create or replace function public.livera_err_spike() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $fn$
declare n int; a record;
begin
  begin
    if mod(new.id, 3) <> 0 then return null; end if;                       -- 검사 횟수 줄이기
    select count(*) into n from public.livera_client_errors where at >= now() - interval '15 minutes';
    if n < 10 then return null; end if;
    if to_regprocedure('public.livera_notif_insert(uuid,text,text,text,text,text,text,uuid)') is null then return null; end if;
    for a in select distinct ur.user_id from public.user_roles ur where ur.role = 'super_admin' loop
      if not exists (select 1 from public.livera_notifications x where x.user_id = a.user_id and x.title = '오류가 늘고 있어요' and x.created_at >= now() - interval '60 minutes') then
        perform public.livera_notif_insert(a.user_id, 'os', '오류가 늘고 있어요', '최근 15분 동안 화면 오류가 ' || n || '건 기록됐어요. 성장 분석에서 어느 화면인지 확인해 주세요.', '/admin-growth.html', '관리', 'err-spike:' || to_char(now(), 'YYYYMMDDHH24'), null);
      end if;
    end loop;
  exception when others then null;
  end;
  return null;
end $fn$;
drop trigger if exists trg_err_spike on public.livera_client_errors;
create trigger trg_err_spike after insert on public.livera_client_errors for each row execute function public.livera_err_spike();

-- 3) 오류가 난 화면 ↔ 이탈 --------------------------------------------------------
create or replace function public.admin_error_screens(p_days int default 7)
returns json language plpgsql stable security definer set search_path = public, pg_temp as $$
declare d int := greatest(1, least(coalesce(p_days, 7), 90)); res json; has_exit boolean := to_regclass('public.ds_traffic_exit') is not null;
begin
  if not public.livera_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  if has_exit then
    execute $q$select coalesce(json_agg(x), '[]'::json) from (
      select e.pg as page, e.errors, e.devices, e.last_msg,
             coalesce((select sum(t.exits) from public.ds_traffic_exit t where t.day >= (now() at time zone 'Asia/Seoul')::date - ($1 - 1) and split_part(t.path, ' › ', 1) = e.pg), 0)::int as exits,
             coalesce((select sum(h.views) from public.ds_traffic_hourly h where h.hour >= now() - make_interval(days => $1) and split_part(h.path, ' › ', 1) = e.pg), 0)::int as views
        from (select split_part(split_part(page, '?', 1), '#', 1) as pg, count(*)::int as errors, count(distinct fp)::int as devices, (array_agg(left(msg, 90) order by at desc))[1] as last_msg
                from public.livera_client_errors where at >= now() - make_interval(days => $1) group by 1) e
       order by e.errors desc limit 20) x$q$ into res using d;
  else
    select coalesce(json_agg(x), '[]'::json) into res from (
      select split_part(split_part(page, '?', 1), '#', 1) as page, count(*)::int as errors, count(distinct fp)::int as devices, (array_agg(left(msg, 90) order by at desc))[1] as last_msg, 0 as exits, 0 as views
        from public.livera_client_errors where at >= now() - make_interval(days => d) group by 1 order by 2 desc limit 20) x;
  end if;
  return res;
end $$;
revoke all on function public.admin_error_screens(int) from public, anon;
grant execute on function public.admin_error_screens(int) to authenticated;

-- 4) 알림 시간대별 읽음 효과 -------------------------------------------------------
create or replace function public.admin_notif_hours(p_days int default 30)
returns json language plpgsql stable security definer set search_path = public, pg_temp as $$
declare d int := greatest(1, least(coalesce(p_days, 30), 90));
begin
  if not public.livera_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  return coalesce((select json_agg(x order by x.h) from (
    select extract(hour from created_at at time zone 'Asia/Seoul')::int as h, count(*)::int as sent, count(read_at)::int as read
      from public.livera_notifications where created_at >= now() - make_interval(days => d) group by 1) x), '[]'::json);
end $$;
revoke all on function public.admin_notif_hours(int) from public, anon;
grant execute on function public.admin_notif_hours(int) to authenticated;
commit;

-- ======== 1071-pet-care-sync.sql ========
-- 1071 Pet 첫 기록 안내 · 산책 코스 이미지 계정 저장 · 공동 보호자 기록 알림 (되돌리기: 1071-pet-care-sync-rollback.sql)
-- A) livera_pet_nudge(): 가입 3일 뒤에도 Pet 기록이 하나도 없는 분께 첫 기록 안내 알림을 딱 1번만(예약 실행은 GitHub Actions 가 호출, 서비스 키 전용).
--    알림 설정에서 「목표·리마인드」를 끄면 보내지 않아요.
-- B) ds_walk_images: 산책 코스 이미지(지도 위 색칠한 코스)를 내 계정에 저장해 다른 기기에서도 보이게 해요. 본인만 읽고 쓸 수 있어요(RLS). 이미지 1장 400KB 이하, 계정당 300장.
-- C) 공동 보호자 기록 알림: 같은 아이를 함께 돌보는 보호자가 급여·산책·배변·물을 새로 기록하면 다른 보호자에게 앱 알림 1건(15분에 한 번). 동기화로 복사된 기록은 알리지 않아요. 알림 설정에서 끌 수 있어요.
-- 다시 실행해도 안전해요.
begin;
do $$ begin
  if to_regclass('datasmith_pet.user_state') is null then raise exception '먼저 Pet 표(datasmith_pet.user_state)가 필요합니다.'; end if;
  if to_regprocedure('public.livera_notif_insert(uuid,text,text,text,text,text,text,uuid)') is null then raise exception '먼저 sql/980 의 알림 함수가 필요합니다.'; end if;
end $$;

-- A) 첫 기록 안내 ---------------------------------------------------------------
create or replace function public.livera_pet_nudge()
returns int language plpgsql volatile security definer set search_path = public, datasmith_pet, auth, pg_temp as $fn$
declare r record; n int := 0; eid text;
begin
  for r in
    select u.id as uid from auth.users u
     where u.created_at <= now() - interval '3 days' and u.created_at >= now() - interval '21 days'
       and exists (select 1 from public.livera_entitlements e where e.user_id = u.id and e.service_key = 'pet')
       and not exists (
         select 1 from datasmith_pet.user_state s
          where s.user_id = u.id
            and (coalesce(jsonb_array_length(case when jsonb_typeof(s.payload->'logs') = 'array' then s.payload->'logs' end), 0)
               + coalesce(jsonb_array_length(case when jsonb_typeof(s.payload->'walks') = 'array' then s.payload->'walks' end), 0)
               + coalesce(jsonb_array_length(case when jsonb_typeof(s.payload->'poops') = 'array' then s.payload->'poops' end), 0)
               + coalesce(jsonb_array_length(case when jsonb_typeof(s.payload->'waters') = 'array' then s.payload->'waters' end), 0)) > 0)
     limit 200
  loop
    eid := 'pet:nudge.first:' || r.uid;
    if exists (select 1 from public.livera_notifications x where x.event_id = eid) then continue; end if;
    if not public.livera_notif_channel_ok(r.uid, 'os', '목표·리마인드', 'pet.nudge', 'in_app') then continue; end if;
    perform public.livera_notif_insert(r.uid, 'os', '첫 기록, 가볍게 남겨 볼까요',
      'Pet에서 밥이나 산책을 딱 한 번만 기록해 보세요. 기록이 쌓일수록 알러지·물·산책 분석이 정확해져요.', '/datasmith-pet/', '목표·리마인드', eid, null);
    n := n + 1;
  end loop;
  return n;
end $fn$;
revoke all on function public.livera_pet_nudge() from public, anon, authenticated;
do $$ begin if exists (select 1 from pg_roles where rolname = 'service_role') then grant execute on function public.livera_pet_nudge() to service_role; end if; end $$;

-- B) 산책 코스 이미지 계정 저장 ------------------------------------------------------
create table if not exists public.ds_walk_images (
  user_id uuid not null references auth.users(id) on delete cascade,
  walk_id text not null check (char_length(walk_id) between 1 and 80),
  img text not null check (img ~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$' and char_length(img) < 400000),
  updated_at timestamptz not null default now(),
  primary key (user_id, walk_id)
);
alter table public.ds_walk_images enable row level security;
drop policy if exists ds_walk_images_own on public.ds_walk_images;
create policy ds_walk_images_own on public.ds_walk_images for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create or replace function public.ds_walk_images_cap() returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if (select count(*) from public.ds_walk_images where user_id = new.user_id) >= 300 then
    delete from public.ds_walk_images where (user_id, walk_id) in (select user_id, walk_id from public.ds_walk_images where user_id = new.user_id order by updated_at asc limit 1);
  end if;
  return new;
end $$;
drop trigger if exists trg_ds_walk_images_cap on public.ds_walk_images;
create trigger trg_ds_walk_images_cap before insert on public.ds_walk_images for each row execute function public.ds_walk_images_cap();

-- C) 공동 보호자 기록 알림 -----------------------------------------------------------
create or replace function datasmith_pet.pet_activity_notify() returns trigger
language plpgsql security definer set search_path = public, datasmith_pet, auth, pg_temp as $fn$
declare k text; lab text; dn int; arr jsonb; lastid text; petn text; actor text; r record; eid text; bucket text;
begin
  begin
    if old.payload is not distinct from new.payload then return null; end if;
    for k, lab in select * from (values ('logs','급여 기록'),('walks','산책 기록'),('poops','배변 기록'),('pees','배변 기록'),('waters','물 기록')) v(k, lab) loop
      dn := coalesce(jsonb_array_length(case when jsonb_typeof(new.payload->k) = 'array' then new.payload->k end), 0)
          - coalesce(jsonb_array_length(case when jsonb_typeof(old.payload->k) = 'array' then old.payload->k end), 0);
      if dn >= 1 and dn <= 3 then exit; end if;
      lab := null;
    end loop;
    if lab is null then return null; end if;
    arr := new.payload->k; lastid := arr->(jsonb_array_length(arr) - 1)->>'id';
    if lastid is null then return null; end if;
    select e.value->>'name' into petn from jsonb_array_elements(case when jsonb_typeof(new.payload->'pets') = 'array' then new.payload->'pets' else '[]'::jsonb end) e(value)
      where e.value->>'id' = new.payload->>'activePetId' limit 1;
    select coalesce(nullif(p.display_name, ''), '공동 보호자') into actor from datasmith_pet.profiles p where p.id = new.user_id;
    actor := coalesce(actor, '공동 보호자');
    bucket := to_char(now() at time zone 'Asia/Seoul', 'YYYYMMDDHH24') || (extract(minute from now())::int / 15)::text;
    for r in
      select distinct b.user_id from (select id as pet_id, owner_id as user_id from datasmith_pet.pets union select pet_id, user_id from datasmith_pet.pet_members) a
        join (select id as pet_id, owner_id as user_id from datasmith_pet.pets union select pet_id, user_id from datasmith_pet.pet_members) b on b.pet_id = a.pet_id
       where a.user_id = new.user_id and b.user_id <> new.user_id
    loop
      -- 동기화로 복사된 기록(이미 다른 보호자 기록에 있는 것)은 알리지 않음
      if exists (select 1 from datasmith_pet.user_state s where s.user_id = r.user_id and s.payload->k @> jsonb_build_array(jsonb_build_object('id', lastid))) then continue; end if;
      if not public.livera_notif_channel_ok(r.user_id, 'moapet', '공동 보호자', 'pet.coactivity', 'in_app') then continue; end if;
      eid := 'pet:coact:' || new.user_id || ':' || r.user_id || ':' || bucket;
      perform public.livera_notif_insert(r.user_id, 'moapet', coalesce(petn, '아이') || ' ' || lab || '이 올라왔어요',
        actor || '님이 ' || coalesce(petn, '아이') || '의 ' || lab || '을 남겼어요.', '/datasmith-pet/', '공동 보호자', eid, new.user_id);
    end loop;
  exception when others then null;
  end;
  return null;
end $fn$;
drop trigger if exists trg_pet_activity_notify on datasmith_pet.user_state;
create trigger trg_pet_activity_notify after update on datasmith_pet.user_state for each row when (old.payload is distinct from new.payload) execute function datasmith_pet.pet_activity_notify();
commit;

-- ======== 1072-traffic-device.sql ========
-- 1072 트래픽 분석 기기 필터 (되돌리기: 1072-traffic-device-rollback.sql)
-- · 「트래픽 분석」에서 휴대폰/컴퓨터만 따로 볼 수 있게 집계 함수에 기기 조건(p_device)을 더해요. 기존 2개 인자 함수는 그대로 둬요.
-- · 새로 모으는 정보는 없어요(이미 있는 기기 종류 숫자를 나눠 볼 뿐).
begin;
do $$ begin
  if to_regclass('public.ds_traffic_hourly') is null then raise exception '먼저 sql/1061 이 필요합니다.'; end if;
end $$;

create or replace function public.admin_traffic_summary(p_days int default 7, p_service text default null, p_device text default null)
returns json language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  d int := greatest(1, least(coalesce(p_days, 7), 90));
  sv text := nullif(p_service, '');
  dvf text := case when p_device in ('mobile','desktop') then p_device end;
  t0 timestamptz := now() - make_interval(days => d);
  tp timestamptz := now() - make_interval(days => d * 2);
  act json := '[]'::json;
begin
  if not public.livera_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  if to_regclass('public.ds_engage_days') is not null then
    execute $q$select coalesce(json_agg(x order by x.day), '[]'::json) from (
        select day::text as day, service, count(distinct user_id) as users
          from public.ds_engage_days where day >= (now() at time zone 'Asia/Seoul')::date - $1 group by day, service) x$q$
      into act using d;
  end if;
  return json_build_object(
    'days', d, 'service', sv,
    'first_at', (select min(hour) from public.ds_traffic_hourly),
    'by_service', (select coalesce(json_agg(x order by x.views desc), '[]'::json) from (
        select service, sum(views)::int as views, sum(visits)::int as visits,
               sum(views) filter (where authed)::int as authed_views, sum(views) filter (where device = 'mobile')::int as mobile_views,
               count(distinct path)::int as pages,
               coalesce((select sum(views)::int from public.ds_traffic_hourly q where q.service = t.service and q.hour >= tp and q.hour < t0 and (dvf is null or q.device = dvf)), 0) as prev_views
          from public.ds_traffic_hourly t where hour >= t0 and (dvf is null or device = dvf) group by service) x),
    'daily', (select coalesce(json_agg(x order by x.day, x.service), '[]'::json) from (
        select ((hour at time zone 'Asia/Seoul')::date)::text as day, service, sum(views)::int as views, sum(visits)::int as visits
          from public.ds_traffic_hourly where hour >= t0 and (sv is null or service = sv) and (dvf is null or device = dvf) group by 1, 2) x),
    'heat', (select coalesce(json_agg(x), '[]'::json) from (
        select extract(dow from hour at time zone 'Asia/Seoul')::int as dow, extract(hour from hour at time zone 'Asia/Seoul')::int as hr, sum(views)::int as views
          from public.ds_traffic_hourly where hour >= t0 and (sv is null or service = sv) and (dvf is null or device = dvf) group by 1, 2) x),
    'recent', (select coalesce(json_agg(x order by x.hour), '[]'::json) from (
        select to_char(hour at time zone 'Asia/Seoul', 'MM-DD HH24"시"') as hour, sum(views)::int as views, sum(visits)::int as visits
          from public.ds_traffic_hourly where hour >= now() - interval '48 hours' and (sv is null or service = sv) and (dvf is null or device = dvf) group by hour) x),
    'pages', (select coalesce(json_agg(x order by x.views desc), '[]'::json) from (
        select service, path, sum(views)::int as views, sum(visits)::int as visits
          from public.ds_traffic_hourly where hour >= t0 and (sv is null or service = sv) and (dvf is null or device = dvf) group by service, path order by sum(views) desc limit 60) x),
    'device', (select coalesce(json_agg(x), '[]'::json) from (
        select device, sum(views)::int as views from public.ds_traffic_hourly where hour >= t0 and (sv is null or service = sv) and (dvf is null or device = dvf) group by device) x),
    'authed', (select coalesce(json_agg(x), '[]'::json) from (
        select authed, sum(views)::int as views from public.ds_traffic_hourly where hour >= t0 and (sv is null or service = sv) and (dvf is null or device = dvf) group by authed) x),
    'active', act
  );
end $$;
revoke all on function public.admin_traffic_summary(int, text, text) from public, anon;
grant execute on function public.admin_traffic_summary(int, text, text) to authenticated;
commit;

-- ======== 1073-pet-link-audit.sql ========
-- 1073 Pet 공동 보호자 연결 점검·복구 (되돌리기: 1073-pet-link-audit-rollback.sql)
-- · 「함께 쓰기」로 서로 연결했는데 Pet 공동 보호자 연결(datasmith_pet.pet_members)이 비어 있는 가족을 찾아, 기존 연결 함수로 다시 맞춰요(데이터 삭제 없음).
-- · 누가: 최고관리자만(admin_pet_link_audit = 점검, admin_pet_link_repair = 다시 맞추기). 조회·복구 모두 관리자 감사 기록에 남아요(sql/1045 가 있으면).
-- · 이 SQL 을 실행하면 지금 한 번 자동으로 다시 맞춰요. 이후는 ADMIN CONSOLE ▸ Pet 프로필 조회 ▸ 「가족 연결 점검」에서 확인해요.
-- · 다시 실행해도 안전해요.
begin;
do $$ begin
  if to_regclass('public.ds_links') is null or to_regprocedure('public._ds_sync_service(uuid,text)') is null then raise exception '먼저 sql/1025·1027(함께 쓰기)이 필요합니다.'; end if;
  if to_regclass('datasmith_pet.pet_members') is null then raise exception '먼저 Pet 표가 필요합니다.'; end if;
end $$;

-- 연결(양쪽 Pet 공유 켬)인데 공동 보호자 연결이 없는 쌍
create or replace function public._ds_pet_link_missing()
returns table(link_id uuid, user_a uuid, user_b uuid)
language sql stable security definer set search_path = public, datasmith_pet, auth, pg_temp as $$
  select l.id, l.user_a, l.user_b from public.ds_links l
   where l.status = 'accepted'
     and exists (select 1 from public.ds_link_shares s where s.link_id = l.id and s.owner_id = l.user_a and s.service_key = 'moapet' and s.enabled)
     and exists (select 1 from public.ds_link_shares s where s.link_id = l.id and s.owner_id = l.user_b and s.service_key = 'moapet' and s.enabled)
     and not exists (select 1 from datasmith_pet.pet_members m join datasmith_pet.pets p on p.id = m.pet_id
                      where (p.owner_id = l.user_a and m.user_id = l.user_b) or (p.owner_id = l.user_b and m.user_id = l.user_a))
$$;
revoke all on function public._ds_pet_link_missing() from public, anon, authenticated;

create or replace function public.admin_pet_link_audit()
returns json language plpgsql volatile security definer set search_path = public, datasmith_pet, auth, pg_temp as $fn$
declare res json;
begin
  if not public.livera_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  select json_build_object(
    'links', (select count(*) from public.ds_links where status = 'accepted'),
    'pet_on', (select count(*) from public.ds_links l where l.status = 'accepted'
                 and exists (select 1 from public.ds_link_shares s where s.link_id = l.id and s.owner_id = l.user_a and s.service_key = 'moapet' and s.enabled)
                 and exists (select 1 from public.ds_link_shares s where s.link_id = l.id and s.owner_id = l.user_b and s.service_key = 'moapet' and s.enabled)),
    'missing', (select count(*) from public._ds_pet_link_missing()),
    'sample', coalesce((select json_agg(x) from (
        select left(ua.email, 2) || '***@' || split_part(ua.email, '@', 2) as a, left(ub.email, 2) || '***@' || split_part(ub.email, '@', 2) as b
          from public._ds_pet_link_missing() m join auth.users ua on ua.id = m.user_a join auth.users ub on ub.id = m.user_b limit 20) x), '[]'::json)
  ) into res;
  if to_regprocedure('public.livera_audit_write(text,text,jsonb)') is not null then perform public.livera_audit_write('pet_link_audit', '', null); end if;
  return res;
end $fn$;
revoke all on function public.admin_pet_link_audit() from public, anon;
grant execute on function public.admin_pet_link_audit() to authenticated;

create or replace function public.admin_pet_link_repair()
returns json language plpgsql volatile security definer set search_path = public, datasmith_pet, auth, pg_temp as $fn$
declare r record; fixed int := 0; before_n int; after_n int;
begin
  if not public.livera_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  select count(*) into before_n from public._ds_pet_link_missing();
  for r in select link_id from public._ds_pet_link_missing() loop
    begin perform public._ds_sync_service(r.link_id, 'moapet'); exception when others then null; end;
  end loop;
  select count(*) into after_n from public._ds_pet_link_missing();
  fixed := before_n - after_n;
  if to_regprocedure('public.livera_audit_write(text,text,jsonb)') is not null then
    perform public.livera_audit_write('pet_link_repair', '', jsonb_build_object('before', before_n, 'after', after_n));
  end if;
  return json_build_object('before', before_n, 'fixed', fixed, 'remaining', after_n);
end $fn$;
revoke all on function public.admin_pet_link_repair() from public, anon;
grant execute on function public.admin_pet_link_repair() to authenticated;

-- 지금 한 번 다시 맞추기(실패해도 계속)
do $$ declare r record; begin
  for r in select link_id from public._ds_pet_link_missing() loop
    begin perform public._ds_sync_service(r.link_id, 'moapet'); exception when others then null; end;
  end loop;
end $$;
commit;
