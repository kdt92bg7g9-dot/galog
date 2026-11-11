-- =====================================================================
-- 1085 되돌리기 — 체험 종료 설문·자동 발급 기능 제거
-- · 함수와 표 2개(ds_trial_survey · ds_trial_config)를 지웁니다. 설문 응답도 함께 지워지니, 필요하면 먼저
--   관리자 화면(서비스 평가 집계 ▸ 체험 종료 설문 ▸ 응답 CSV)으로 내려받아 두세요.
-- · 이미 발급된 Redeem Code(datasmith_redeem_codes)와 그 사용 기록·멤버십은 지우지 않습니다(관리자 코드 목록에서 중지 가능).
-- · 1086(부정 이용 감시)을 실행했다면 먼저 1086 되돌리기를 실행하세요.
-- · 화면(datasmith-trial-end.js)은 이 함수가 없으면 아무것도 표시하지 않습니다.
-- =====================================================================
begin;
drop function if exists public.ds_trial_set_config(boolean, int, int, int);
drop function if exists public.ds_trial_set_config(boolean, int, int, int, text, int, int);
drop function if exists public.ds_trial_apply(text[]);
drop function if exists public._ds_trial_issued_json(public.ds_trial_survey, uuid);
drop function if exists public._ds_trial_notify_admins(text, text);
drop function if exists public._ds_trial_rank(text);
drop function if exists public._ds_trial_guard(text, numeric);
drop function if exists public.ds_trial_survey_list(int);
drop function if exists public.ds_trial_survey_summary();
drop function if exists public.ds_trial_issue_code(text, text[]);
drop function if exists public.ds_trial_survey_submit(int, text, int, text, text, text);
drop function if exists public.ds_trial_state();
drop function if exists public._ds_trial_rec(text[]);
drop function if exists public._ds_trial_tier_for(int);
drop function if exists public._ds_trial_used(uuid);
drop function if exists public._ds_trial_expired(uuid);
drop function if exists public._ds_trial_window(uuid);
drop trigger if exists ds_redeem_bound_guard on public.datasmith_redeem_uses;
drop function if exists public._ds_redeem_bound_guard();
drop function if exists public._ds_trial_email_hash(uuid);
drop function if exists public.ds_trial_set_config(boolean, int, int, int, text, int, int, boolean);
drop table if exists public.ds_trial_survey;
drop table if exists public.ds_trial_issue_ledger;
-- 발급 계정 묶음 칸(bound_user)은 남깁니다(되돌린 뒤에는 검사하지 않음 · 칸을 지우려면: alter table public.datasmith_redeem_codes drop column if exists bound_user;)
drop table if exists public.ds_trial_config;
commit;
select '되돌리기 완료: 1085 제거(발급된 코드는 유지)' as result;
