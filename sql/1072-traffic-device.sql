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
