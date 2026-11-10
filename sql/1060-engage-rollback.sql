-- 1060 되돌리기: 목표·연속 기록·리마인드 기능 제거 (이미 만들어진 알림은 보존)
begin;
drop function if exists public.engage_due_notifications(timestamptz);
drop function if exists public.ds_engage_state(text);
drop function if exists public.ds_engage_set(text, int);
drop function if exists public.ds_engage_mark(text);
delete from public.livera_notif_events where service = 'os' and category = '목표·리마인드';
drop table if exists public.ds_engage_days;
drop table if exists public.ds_engage_goals;
commit;
