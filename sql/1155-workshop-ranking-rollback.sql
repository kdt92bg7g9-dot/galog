-- [1155] 되돌리기 — 공방 랭킹 함수만 지웁니다(표·이용자 데이터는 건드리지 않음). 재실행 안전.
drop function if exists public.ds_ws_rank(text, int);
drop function if exists public._ds_ws_rank_v(uuid, text, jsonb, jsonb, int);
notify pgrst, 'reload schema';
select '1155 rollback ok' as ok;
