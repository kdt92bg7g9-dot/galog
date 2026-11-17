-- 1197 홈 화면 추가 · 즐겨찾기 횟수 + Everwalk 서비스 평가를 따로 보기 (2026-11-17 대표 지시)
-- 1) ds_event_hit: 셀 수 있는 이름에 홈 화면 추가 · 즐겨찾기 다섯 가지를 더합니다(이름별 횟수만 — 계정 · 이메일 · IP 없음, 최고관리자와 분석 제외 계정은 세지 않음).
--    a2hs_show(안내가 보임) · a2hs_add(「추가 방법 보기」 누름 또는 설치 창에서 수락) · a2hs_installed(브라우저가 설치됐다고 알림) · a2hs_open(홈 화면 아이콘으로 엶) · bookmark(즐겨찾기 단축키 누름)
-- 2) admin_install_summary: 최고관리자 「성장 분석」에서 서비스별로 보고, everwalk.app(sql/1195 의 ew_event_daily)도 한 줄로 함께 봅니다.
-- 3) 서비스 평가: ds_feedback_summary() 는 Everwalk 평가를 빼고(DATASMITH 만), everwalk_feedback_summary() 가 Everwalk 평가만 따로 돌려줍니다.
--    평가 저장은 지금 있는 ds_feedback_submit 그대로(서비스 이름 everwalk). 저장된 평가는 바꾸거나 지우지 않습니다.
-- 다시 실행해도 안전합니다. 되돌리기: sql/1197-install-counts-everwalk-feedback-rollback.sql
begin;
create or replace function public.ds_event_hit(p_service text, p_event text)
returns void language plpgsql volatile security definer set search_path = public, pg_temp as $fn$
declare d date := (now() at time zone 'Asia/Seoul')::date;
begin
  if auth.uid() is not null and public.ds_is_excluded_uid(auth.uid()) then return; end if;
  p_service := public.ds_svc_norm(p_service);
  if p_service is null or p_service not in ('asset','pet','cv','business','workout','envelope','community','platform','home','project') then return; end if;
  if p_event is null or p_event not in ('save_ok','save_fail','try_open','try_line','signup_start','first_record','chal7_start','nextday_tap',
       'a2hs_show','a2hs_add','a2hs_installed','a2hs_open','bookmark') then return; end if;
  insert into public.ds_event_daily(day, service, event, n) values (d, p_service, p_event, 1)
  on conflict (day, service, event) do update set n = ds_event_daily.n + 1;
  if random() < 0.01 then delete from public.ds_event_daily where day < d - 400; end if;
end $fn$;

create or replace function public.admin_install_summary(p_days int default 30) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $fn$
declare nn int := greatest(1, least(coalesce(p_days, 30), 90)); d0 date := (now() at time zone 'Asia/Seoul')::date - (nn - 1); r jsonb; ew jsonb := null;
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  select coalesce(jsonb_agg(x order by x.service), '[]'::jsonb) into r from (
    select service,
           coalesce(sum(n) filter (where event = 'a2hs_show'), 0) shown, coalesce(sum(n) filter (where event = 'a2hs_add'), 0) added,
           coalesce(sum(n) filter (where event = 'a2hs_installed'), 0) installed, coalesce(sum(n) filter (where event = 'a2hs_open'), 0) opened,
           coalesce(sum(n) filter (where event = 'bookmark'), 0) bookmark
    from public.ds_event_daily where day >= d0 and event in ('a2hs_show','a2hs_add','a2hs_installed','a2hs_open','bookmark') group by service) x;
  if to_regclass('public.ew_event_daily') is not null then
    execute $q$select jsonb_build_object('service', 'everwalk',
        'shown', coalesce(sum(n) filter (where event = 'a2hs_show'), 0), 'added', coalesce(sum(n) filter (where event = 'a2hs_add'), 0),
        'installed', coalesce(sum(n) filter (where event = 'a2hs_installed'), 0), 'opened', coalesce(sum(n) filter (where event = 'a2hs_open'), 0),
        'bookmark', coalesce(sum(n) filter (where event = 'bookmark'), 0))
      from public.ew_event_daily where day >= $1 and event in ('a2hs_show','a2hs_add','a2hs_installed','a2hs_open','bookmark')$q$ into ew using d0;
  end if;
  return jsonb_build_object('days', nn, 'rows', r, 'everwalk', ew,
    'first', (select min(day)::text from public.ds_event_daily where event in ('a2hs_show','a2hs_add','a2hs_installed','a2hs_open','bookmark')));
end $fn$;
revoke all on function public.admin_install_summary(int) from public, anon;
grant execute on function public.admin_install_summary(int) to authenticated;

-- 서비스 평가 집계(안쪽 함수): p_ew = true 면 Everwalk 만, false 면 Everwalk 를 뺀 나머지
create or replace function public._ds_feedback_summary_scope(p_ew boolean) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $fn$
declare r jsonb;
begin
  with f as (select * from public.ds_feedback where (service in ('everwalk', 'ewcare')) = p_ew)
  select jsonb_build_object(
    'phase', (select phase from public.ds_feedback_config where id = 1),
    'config', (select to_jsonb(c) - 'id' from public.ds_feedback_config c where id = 1),
    'prompts', (select jsonb_build_object('submit', count(*) filter (where action='submit'), 'later', count(*) filter (where action='later'), 'never', count(*) filter (where action='never')) from f),
    'raters', (select count(distinct user_id) from f where action='submit'),
    'avg_stars', (select round(avg(stars)::numeric, 2) from f where action='submit'),
    'stars', (select coalesce(jsonb_object_agg(s::text, c), '{}'::jsonb) from (select g s, (select count(*) from f where f.action='submit' and f.stars=g) c from generate_series(1,5) g) x),
    'intent', (select coalesce(jsonb_object_agg(intent, c), '{}'::jsonb) from (select intent, count(*) c from f where action='submit' and intent is not null group by intent) x),
    'bands', (select coalesce(jsonb_object_agg(price_band, c), '{}'::jsonb) from (select price_band, count(*) c from f where action='submit' and price_band is not null group by price_band) x),
    'price_median', (select round(percentile_cont(0.5) within group (order by price_krw))::int from f where action='submit' and price_krw is not null),
    'price_avg', (select round(avg(price_krw))::int from f where action='submit' and price_krw is not null),
    'by_service', (select coalesce(jsonb_agg(row_to_json(x) order by x.service), '[]'::jsonb) from (
        select service, count(*) filter (where action='submit') as n, round(avg(stars) filter (where action='submit')::numeric, 2) as avg_stars,
               round((percentile_cont(0.5) within group (order by price_krw) filter (where action='submit' and price_krw is not null))::numeric)::int as price_median,
               count(*) filter (where action='later') as later, count(*) filter (where action='never') as never
        from f group by service) x),
    'recent', case when p_ew then (select coalesce(jsonb_agg(row_to_json(x) order by x.day desc), '[]'::jsonb) from (
        select to_char(created_at at time zone 'Asia/Seoul', 'YYYY-MM-DD') as day, stars, comment from f where action='submit' order by created_at desc limit 100) x) else null end
  ) into r;
  return r;
end $fn$;
revoke all on function public._ds_feedback_summary_scope(boolean) from public, anon, authenticated;

create or replace function public.ds_feedback_summary() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $fn$
begin
  if not public.datasmith_is_super_admin() then raise exception 'NO_PERMISSION'; end if;
  return public._ds_feedback_summary_scope(false);
end $fn$;

create or replace function public.everwalk_feedback_summary() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $fn$
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  return public._ds_feedback_summary_scope(true);
end $fn$;
revoke all on function public.everwalk_feedback_summary() from public, anon;
grant execute on function public.everwalk_feedback_summary() to authenticated;
commit;
notify pgrst, 'reload schema';
select '1197 ok' as ok;
