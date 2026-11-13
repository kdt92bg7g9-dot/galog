-- 1130 되돌리기 — 기록 표·함수·트리거·예약을 없앱니다(이용자 기록에는 영향 없음).
select cron.unschedule(jobid) from cron.job where jobname = 'ds-link-log-trim';
drop trigger if exists zz_ds_link_log on public.ds_links;
drop trigger if exists zz_ds_link_log on public.ds_link_shares;
drop function if exists public.ds_link_log_links();
drop function if exists public.ds_link_log_shares();
drop function if exists public.ds_link_log_trim();
drop function if exists public.admin_link_log(text, integer);
drop function if exists public.admin_pet_copies();
drop table if exists public.ds_link_log;
notify pgrst, 'reload schema';
select '1130 rollback ok' as ok;
