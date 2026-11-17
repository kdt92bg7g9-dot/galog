-- 1195 되돌리기: everwalk.app 트래픽 집계 함수와 표를 없앱니다(익명 숫자뿐이라 이용자 데이터는 없음). 표의 숫자는 함께 사라집니다.
begin;
drop function if exists public.everwalk_admin_traffic(int);
drop function if exists public.ew_track(text,text,text,text,boolean,boolean,text,text,int,int,boolean,text);
drop table if exists public.ew_event_daily, public.ew_traffic_exit, public.ew_traffic_visit, public.ew_traffic_hourly;
commit;
notify pgrst, 'reload schema';
select '1195 rollback ok' as ok;
