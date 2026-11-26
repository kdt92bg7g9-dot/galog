-- 1258 되돌리기: 부모님 복약 · 병원 일정 알림 끄기(이미 만든 알림은 그대로 둠)
select cron.unschedule('ds-parent-med-due') where exists (select 1 from cron.job where jobname = 'ds-parent-med-due');
drop function if exists public.ds_parent_med_due_notifications(timestamptz);
select '1258 rollback ok' as ok;
