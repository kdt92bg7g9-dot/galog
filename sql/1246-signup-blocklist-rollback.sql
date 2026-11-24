-- 1246 되돌리기 — 가입 막기를 풉니다(막아 둔 이메일 목록도 함께 지웁니다).
drop trigger if exists ds_signup_blocklist_guard on auth.users;
drop function if exists public.ds_signup_blocklist_guard();
drop table if exists public.ds_signup_blocklist;
