-- [1154] 되돌리기 — 함수를 1150(저장·cap)·1148(구매)·1152(me) 판으로 되돌립니다. 바닥 값은 1148-workshop-catalog.sql 의 예전 판(git 이력)으로.
-- ds_ws_floor_legacy 는 _bk_ 로 옮겨 둔 뒤 지웁니다. 산 바닥 칸 수(이용자 기록)는 그대로 둡니다.
create table if not exists public._bk_1154_floor_legacy as select * from public.ds_ws_floor_legacy;
-- 이어서: sql/1150-workshop-starter.sql 의 _ds_ws_cap·ds_ws_save, sql/1148-workshop.sql 의 ds_ws_buy, sql/1152-workshop-social.sql 의 ds_ws_me 를 다시 실행한 뒤
-- drop table public.ds_ws_floor_legacy;
