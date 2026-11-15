-- [1163] 되돌리기 — 보상 트리거·함수를 걷어 냅니다. 이미 지급된 크레딧과 추천 기록(ds_referrals)은 이용자 자료라 남깁니다.
drop trigger if exists ds_referral_pay on public.ds_engage_days;
drop function if exists public.ds_referral_pay();
drop function if exists public.ds_referral_claim(text);
drop function if exists public.ds_referral_me();
notify pgrst, 'reload schema';
select '1163 rollback ok' as ok;
