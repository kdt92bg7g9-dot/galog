-- =====================================================================
-- 1085 되돌리기 — 체험 종료 설문·자동 발급 기능 제거
-- · 함수 11개와 표 2개(ds_trial_survey · ds_trial_config)를 지웁니다. 설문 응답도 함께 지워지니, 필요하면 먼저
--   관리자 화면(서비스 평가 집계 ▸ 체험 종료 설문 ▸ 응답 CSV)으로 내려받아 두세요.
-- · 이미 발급된 Redeem Code(datasmith_redeem_codes)와 그 사용 기록·멤버십은 지우지 않습니다(관리자 코드 목록에서 중지 가능).
-- · 화면(datasmith-trial-end.js)은 이 함수가 없으면 아무것도 표시하지 않습니다.
-- =====================================================================
begin;
drop function if exists public.ds_trial_set_config(boolean, int, int, int);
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
drop table if exists public.ds_trial_survey;
drop table if exists public.ds_trial_config;
commit;
select '되돌리기 완료: 1085 제거(발급된 코드는 유지)' as result;
