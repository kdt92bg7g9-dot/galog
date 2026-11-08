-- DATASMITH v2.53.0 — 1017-workout-core-rollback.sql
-- Workout 1단계(1017)를 되돌립니다. ※ 저장된 운동 기록이 모두 삭제되며 복원할 수 없습니다. 먼저 앱의 「백업」으로 내려받아 두세요.
drop function if exists public.wk_import(jsonb);
drop function if exists public.wk_export();
drop table if exists public.wk_sets;
drop table if exists public.wk_custom_exercises;
drop table if exists public.wk_plans;
drop table if exists public.wk_sessions;
