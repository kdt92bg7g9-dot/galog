begin;
drop function if exists public.admin_exit_summary(int, text);
drop function if exists public.ds_exit_hit(text,text,text,int,int,boolean);
drop table if exists public.ds_traffic_exit;
commit;
