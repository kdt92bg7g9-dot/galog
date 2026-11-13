-- 1129 되돌리기 — 예약·함수·통계 표를 없앱니다. 이미 파기된 탈퇴자 이메일은 되돌리지 않습니다(파기 의무).
select cron.unschedule(jobid) from cron.job where jobname = 'ds-withdrawal-purge';
drop trigger if exists ds_withdrawal_log on auth.users;
drop function if exists public.ds_withdrawal_log();
drop function if exists public.ds_withdrawal_purge();
drop function if exists public.admin_withdrawals(integer);
drop table if exists public.ds_withdrawals;
notify pgrst, 'reload schema';
select '1129 rollback ok' as ok;
