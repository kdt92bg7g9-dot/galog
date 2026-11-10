begin;
drop function if exists public.admin_usage_summary(int);
drop function if exists public.ds_dwell_add(text, int);
drop table if exists public.ds_dwell_days;
commit;
