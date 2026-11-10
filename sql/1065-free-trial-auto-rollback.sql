-- 1065 되돌리기: 자동 시작 장치만 제거(이미 시작된 무료 이용 기록은 그대로 둬요)
begin;
drop trigger if exists trg_free_trial_on_signup on auth.users;
drop function if exists public.trg_free_trial_on_signup();
drop function if exists public.livera_grant_free_trial(uuid);
commit;
