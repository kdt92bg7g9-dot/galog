-- [1027 롤백] 트리거·함수만 삭제 — 데이터(자산·반려동물·연결)는 그대로
drop trigger if exists ds_share_sync on public.ds_link_shares;
drop trigger if exists ds_link_del_sync on public.ds_links;
drop function if exists public._ds_trg_share();
drop function if exists public._ds_trg_link_del();
drop function if exists public._ds_sync_service(uuid, text);
