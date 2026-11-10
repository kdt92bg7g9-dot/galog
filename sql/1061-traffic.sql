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
