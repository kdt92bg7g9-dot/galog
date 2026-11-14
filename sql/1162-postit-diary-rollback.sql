-- [1162] 되돌리기 — 예약 작업·함수를 걷어 냅니다. 다이어리 표와 캘린더의 새 칸(color·remind_at·reminded_at)은 이용자 기록이라 남깁니다(지우려면 백업 후 따로).
select cron.unschedule(jobid) from cron.job where jobname = 'ds-postit-due';
drop function if exists public.ds_postit_due_notifications(timestamptz);
drop function if exists public.ds_diary_range(date, date);
notify pgrst, 'reload schema';
select '1162 rollback ok' as ok;
