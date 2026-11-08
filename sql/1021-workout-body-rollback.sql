-- 1021 되돌리기: 신체 정보·인바디 누적 데이터가 모두 삭제됩니다. 필요하면 먼저 Workout > 설정에서 백업(JSON)을 내려받으세요.
drop table if exists public.wk_body_logs;
drop table if exists public.wk_profile;
alter table public.wk_sets drop constraint if exists wk_sets_active_sec_chk;
alter table public.wk_sets drop column if exists active_sec;
