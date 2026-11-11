-- 1082 되돌리기: 새 기기 로그인 알림 제거 (이미 만들어진 알림은 보존)
begin;
drop trigger if exists ds_login_device_alert on auth.sessions;
drop function if exists public.ds_login_device_alert();
drop table if exists public.datasmith_login_devices;
do $$ begin if to_regclass('public.datasmith_notif_events') is not null then delete from public.datasmith_notif_events where service = 'os' and category = '보안' and event_key = 'login.newdevice'; end if; end $$;
commit;
