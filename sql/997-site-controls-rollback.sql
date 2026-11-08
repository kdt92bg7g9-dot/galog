-- 997-site-controls 되돌리기 (설정 데이터도 함께 삭제됨). 998 을 실행했다면 998 롤백을 먼저 실행하세요.
drop function if exists public.site_control_set(text, boolean, text);
drop function if exists public.site_controls_get();
drop table if exists public.site_controls;
