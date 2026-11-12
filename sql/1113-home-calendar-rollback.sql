-- 1113 되돌리기 · 홈 캘린더 표 2개를 지웁니다. 이용자가 적은 내 일정·메모가 함께 지워지므로, 먼저 백업 표로 복사합니다.
begin;
create table if not exists public.ds_calendar_items_backup as select * from public.ds_calendar_items with no data;
insert into public.ds_calendar_items_backup select * from public.ds_calendar_items;
revoke all on public.ds_calendar_items_backup from anon, authenticated;
drop table if exists public.ds_calendar_items;
drop table if exists public.ds_calendar_prefs;
drop function if exists public.ds_calendar_items_guard();
commit;
