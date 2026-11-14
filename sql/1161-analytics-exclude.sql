-- 1161 — 시험·지인 계정을 분석에서 빼기 (2026-11-15 대표 지시). 이용자 데이터는 바꾸거나 지우지 않습니다. 재실행 안전.
--  · public.ds_analytics_exclude: 관리자가 「분석에서 빼기」로 고른 계정(계정 번호·메모·때). 계정이 지워지면 함께 사라짐.
--  · public.ds_is_excluded_uid(): 최고관리자 이거나 위 표에 있으면 참.
--  · 성장·탈퇴 분석 함수(admin_*)와 익명 집계 기록 함수(ds_*_hit·ds_dwell_add)·탈퇴 통계 트리거가 최고관리자 대신 이 함수로 빼도록 바꿈.
--    (보안 함수 _ds_guard_*·ds_input_strike 는 그대로 — 최고관리자 판단만 씀)
--  · 익명 집계(방문·이탈·이벤트)는 계정 번호 없이 쌓여 지난 기록에서 뺄 수 없습니다. 고른 뒤부터 빠집니다.
--  · 되돌리기: sql/1161-analytics-exclude-rollback.sql
create table if not exists public.ds_analytics_exclude (
  user_id uuid primary key references auth.users(id) on delete cascade,
  note text, at timestamptz not null default now()
);
alter table public.ds_analytics_exclude enable row level security;
revoke all on public.ds_analytics_exclude from anon, authenticated;

create or replace function public.ds_is_excluded_uid(p uuid) returns boolean
language sql stable security definer set search_path to 'public', 'pg_temp' as $fn$
  select p is not null and (public.ds_is_super_uid(p) or exists (select 1 from public.ds_analytics_exclude e where e.user_id = p))
$fn$;
revoke all on function public.ds_is_excluded_uid(uuid) from public, anon, authenticated;

create or replace function public.admin_analytics_exclude_set(p_user uuid, p_on boolean, p_note text default null) returns json
language plpgsql security definer set search_path to 'public' as $fn$
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  if p_on then insert into public.ds_analytics_exclude (user_id, note) values (p_user, left(p_note, 200)) on conflict (user_id) do nothing;
  else delete from public.ds_analytics_exclude where user_id = p_user; end if;
  return json_build_object('ok', true, 'on', p_on);
end $fn$;
revoke all on function public.admin_analytics_exclude_set(uuid, boolean, text) from public, anon;
grant execute on function public.admin_analytics_exclude_set(uuid, boolean, text) to authenticated;

create or replace function public.admin_analytics_exclude_list() returns setof public.ds_analytics_exclude
language plpgsql stable security definer set search_path to 'public' as $fn$
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  return query select * from public.ds_analytics_exclude order by at desc;
end $fn$;
revoke all on function public.admin_analytics_exclude_list() from public, anon;
grant execute on function public.admin_analytics_exclude_list() to authenticated;

-- 분석 함수들: ds_is_super_uid( → ds_is_excluded_uid( (정의는 그대로, 이 부분만)
do $re$
declare f record; d text;
begin
  for f in select p.oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname in ('admin_active_users', 'admin_growth_summary', 'admin_growth_trend', 'admin_journey_summary', 'admin_usage_summary',
                  'admin_withdrawal_reasons', 'admin_withdrawals', 'ds_dwell_add', 'ds_event_hit', 'ds_exit_hit', 'ds_traffic_hit', 'ds_visit_hit', 'ds_withdrawal_log')
              and p.prosrc like '%ds_is_super_uid(%'
  loop
    d := replace(pg_get_functiondef(f.oid), 'ds_is_super_uid(', 'ds_is_excluded_uid(');
    execute d;
  end loop;
end $re$;
notify pgrst, 'reload schema';
select '1161 ok' as ok, (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prosrc like '%ds_is_excluded_uid(%') as switched;
