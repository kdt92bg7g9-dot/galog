-- 1022 되돌리기: 내가 만든 기록 방식·구간 기록·신고 기록이 모두 삭제됩니다. 먼저 백업(JSON)을 내려받으세요.
drop trigger if exists wk_flows_guard on public.wk_flows;
drop function if exists public.wk_flows_guard();
drop function if exists public.wk_flow_report(uuid, text);
drop function if exists public.wk_flow_import(uuid);
drop function if exists public.wk_flow_public(text, text);
drop function if exists public.wk_flow_publish(uuid, boolean);
drop table if exists public.wk_flow_reports;
drop table if exists public.wk_session_metrics;
drop table if exists public.wk_laps;
alter table public.wk_plans drop constraint if exists wk_plans_report_defs_chk;
alter table public.wk_plans drop column if exists report_defs;
drop table if exists public.wk_flows;
