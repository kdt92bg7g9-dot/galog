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
