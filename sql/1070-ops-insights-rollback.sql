begin;
drop trigger if exists trg_err_spike on public.livera_client_errors;
drop function if exists public.livera_err_spike();
drop function if exists public.admin_notif_hours(int);
drop function if exists public.admin_error_screens(int);
drop function if exists public.admin_event_summary(int);
drop function if exists public.ds_event_hit(text, text);
drop table if exists public.ds_event_daily;
commit;
