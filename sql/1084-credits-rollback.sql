-- 1084 되돌리기 — 크레딧 장부와 함수를 모두 지워요(적립 내역도 사라지니 꼭 필요할 때만).
drop function if exists public.admin_credit_apply(text, text, int, text, int);
drop function if exists public.admin_credit_ledger(uuid, int);
drop function if exists public.admin_credit_users(text, int);
drop function if exists public.admin_credit_settings_set(boolean, int, int, int, text, int);
drop function if exists public.admin_credit_settings_get();
drop function if exists public.ds_credit_state();
drop function if exists public.ds_credit_bal(uuid);
drop function if exists public.ds_credit_day_ok(uuid, date, text);
drop table if exists public.ds_credit_ledger;
drop table if exists public.ds_credit_settings;
