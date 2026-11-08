-- 998-signup-guard 되돌리기
drop trigger if exists site_controls_signup_guard on auth.users;
drop function if exists public.site_controls_signup_guard();
