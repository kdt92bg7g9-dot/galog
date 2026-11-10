begin;
drop function if exists public.admin_growth_summary(int);
drop function if exists public.admin_growth_trend();
drop function if exists public.ds_visit_hit(text, text, text);
drop table if exists public.ds_traffic_visit;
commit;
