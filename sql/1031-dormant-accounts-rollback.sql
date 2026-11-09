-- [1031 롤백] 휴면 계정 관리 — 표·함수 삭제(서비스 데이터·계정에는 영향 없음)
drop function if exists public.ds_dormancy_set(boolean, boolean, int, int, int);
drop function if exists public.ds_dormancy_overview();
drop function if exists public.ds_dormancy_mail_done(bigint, boolean, text);
drop function if exists public.ds_dormancy_mail_pending();
drop function if exists public.ds_dormancy_sweep();
drop function if exists public.ds_dormant_release();
drop function if exists public.ds_touch();
drop function if exists public._ds_dormancy_exempt(uuid);
drop table if exists public.ds_dormancy_mail;
drop table if exists public.ds_account_state;
drop table if exists public.ds_dormancy_config;
