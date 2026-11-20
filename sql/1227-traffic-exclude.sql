-- 1227 트래픽 분석의 「하루 이용자 수」에서 최고관리자 · 분석 제외 계정을 뺍니다(2026-11-20 대표 질문 「최고관리자는 트래킹 안 하는 거 맞지?」 점검).
-- 다른 집계(방문 · 체류 · 성장 분석)는 이미 빼고 있었고, 이 함수의 engage 부분만 빠져 있었습니다. 기록은 바꾸지 않습니다. 되돌리기: 1227-traffic-exclude-rollback.sql
CREATE OR REPLACE FUNCTION public.admin_traffic_summary(p_days integer DEFAULT 7, p_service text DEFAULT NULL::text, p_device text DEFAULT NULL::text)
 RETURNS json
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  d int := greatest(1, least(coalesce(p_days, 7), 90));
  sv text := nullif(p_service, '');
  dvf text := case when p_device in ('mobile','desktop') then p_device end;
  t0 timestamptz := now() - make_interval(days => d);
  tp timestamptz := now() - make_interval(days => d * 2);
  act json := '[]'::json;
begin
  p_service := public.ds_svc_norm(p_service);
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  if to_regclass('public.ds_engage_days') is not null then
    execute $q$select coalesce(json_agg(x order by x.day), '[]'::json) from (
        select day::text as day, service, count(distinct user_id) as users
          from public.ds_engage_days where day >= (now() at time zone 'Asia/Seoul')::date - $1 and not public.ds_is_excluded_uid(user_id) group by day, service) x$q$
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
end $function$;
