-- 1116 되돌리기: 캘린더 알림 함수·알림 종류·설정 칸을 없앱니다(내 일정·메모는 건드리지 않음. 이미 보낸 알림 기록은 그대로 둡니다).
begin;
drop function if exists public.ds_calendar_due_notifications(timestamptz);
delete from public.datasmith_notif_events where service = 'os' and event_key in ('cal.d1', 'cal.d0');
alter table public.ds_calendar_prefs drop constraint if exists ds_cal_prefs_hours_chk;
alter table public.ds_calendar_prefs drop column if exists remind, drop column if exists remind_hour, drop column if exists day_hour;
commit;
