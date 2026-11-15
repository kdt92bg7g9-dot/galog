-- [1169] 되돌리기: 팩스 보고서 기능을 없앱니다(쌓인 보고서·설정 표도 지웁니다 — 이용자가 만든 기록이 아니라 서비스가 만든 요약입니다).
do $c$ begin if exists (select 1 from cron.job where jobname = 'ds-fax-tick') then perform cron.unschedule('ds-fax-tick'); end if; end $c$;
drop function if exists public.ds_fax_now(text);
drop function if exists public.ds_fax_set_prefs(jsonb);
drop function if exists public.ds_fax_read(bigint);
drop function if exists public.ds_fax_list(int);
drop function if exists public.ds_fax_tick();
drop function if exists public.ds_fax_due(date, date);
drop function if exists public.ds_fax_make(uuid, text, date, date);
drop function if exists public.ds_fax_nums(uuid, date, date);
drop table if exists public.ds_fax_prefs;
drop table if exists public.ds_fax;
select '1169 rollback ok' as ok;
