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
  if to_regclass('moapet.user_state') is not null then
    select json_build_object(
      'accounts', count(*),
      'feed', coalesce(sum(case when jsonb_typeof(payload->'logs') = 'array' then jsonb_array_length(payload->'logs') end), 0),
      'walks', coalesce(sum(case when jsonb_typeof(payload->'walks') = 'array' then jsonb_array_length(payload->'walks') end), 0),
      'waters', coalesce(sum(case when jsonb_typeof(payload->'waters') = 'array' then jsonb_array_length(payload->'waters') end), 0),
      'poops', coalesce(sum(case when jsonb_typeof(payload->'poops') = 'array' then jsonb_array_length(payload->'poops') end), 0),
      'vax', coalesce(sum(case when jsonb_typeof(payload->'vax') = 'array' then jsonb_array_length(payload->'vax') end), 0),
      'behaviors', coalesce(sum(case when jsonb_typeof(payload->'behaviors') = 'array' then jsonb_array_length(payload->'behaviors') end), 0)
    ) into petn from moapet.user_state;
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
