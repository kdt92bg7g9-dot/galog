-- 1061 되돌리기: 트래픽 분석 제거
begin;
drop function if exists public.admin_traffic_summary(int, text);
drop function if exists public.ds_traffic_hit(text, text, text, boolean, boolean);
drop table if exists public.ds_traffic_hourly;
commit;
