-- [1152] 되돌리기 — 새 함수를 없애고 ds_ws_view·ds_ws_me·ds_ws_explore·admin_rec_settings_set 은 1148·1150·1151 판을 다시 실행해 되돌립니다.
--   방문·하트·이웃·출석 표는 _bk_ 표로 옮겨 둔 뒤 지웁니다. 한마디·방문 수 칸과 이미 지급된 출석 크레딧(장부)은 이용자 기록이라 남깁니다.
create table if not exists public._bk_1152_ws_visits as select * from public.ds_ws_visits;
create table if not exists public._bk_1152_ws_hearts as select * from public.ds_ws_hearts;
create table if not exists public._bk_1152_ws_neighbors as select * from public.ds_ws_neighbors;
create table if not exists public._bk_1152_ws_attend as select * from public.ds_ws_attend;
drop function if exists public.ds_ws_status(text);
drop function if exists public.ds_ws_visit(uuid);
drop function if exists public.ds_ws_heart(uuid);
drop function if exists public.ds_ws_neighbor(uuid);
drop function if exists public.ds_ws_attend();
drop function if exists public.ds_ws_neighbors();
drop function if exists public.ds_ws_explore(integer, text);
drop table if exists public.ds_ws_visits;
drop table if exists public.ds_ws_hearts;
drop table if exists public.ds_ws_neighbors;
drop table if exists public.ds_ws_attend;
-- 이어서 실행: sql/1148-workshop.sql 의 ds_ws_view·ds_ws_explore(integer) 부분, sql/1150-workshop-starter.sql 의 ds_ws_me, sql/1151-record-rewards.sql 의 admin_rec_settings_set
-- (_ds_ws_social 은 그 뒤에 drop function public._ds_ws_social(uuid, uuid);)
notify pgrst, 'reload schema';
