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
