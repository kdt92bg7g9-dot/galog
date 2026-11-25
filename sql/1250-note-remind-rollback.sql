-- [1250] 되돌리기: 다시 알림 예약과 함수를 지웁니다(이미 보낸 알림은 그대로 둡니다).
begin;
do $$ begin perform cron.unschedule('ds-note-remind') where exists (select 1 from cron.job where jobname = 'ds-note-remind'); end $$;
drop function if exists public.ds_note_remind_tick();
commit;
