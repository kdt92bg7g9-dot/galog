-- 1062 되돌리기: 신규 가입 알림 제거 (이미 만들어진 알림은 보존)
begin;
drop trigger if exists ds_signup_alert on auth.users;
drop function if exists public.ds_signup_alert();
do $$ begin if to_regclass('public.livera_notif_events') is not null then delete from public.livera_notif_events where service = 'os' and category = '신규 가입'; end if; end $$;
commit;
