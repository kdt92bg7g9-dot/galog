-- 1124 되돌리기: 「@이름」 알림 기능을 끕니다. 이미 만들어진 알림과 일정은 건드리지 않습니다.
drop function if exists public.ds_calendar_mention(uuid);
drop function if exists public.ds_calendar_mention_names();
delete from public.datasmith_notif_events where service = 'os' and event_key = 'cal.mention';
select '1124 rollback ok' as ok;
