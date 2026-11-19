-- 1217 되돌리기 · 주고받은 돈 함께 보기 이전으로
-- 원래 기록(envelope_entries)은 건드리지 않습니다. 함께 보기 연결(ds_give_links)은 지우기 전에 백업 표로 옮겨 둡니다.
begin;
create table if not exists public.ds_give_links_bak_1217 as select * from public.ds_give_links;
drop function if exists public.ds_give_people();
drop function if exists public.ds_give_share(uuid, uuid);
drop function if exists public.ds_give_requests();
drop function if exists public.ds_give_respond(uuid, boolean);
drop function if exists public.ds_give_shared();
drop function if exists public.ds_give_my_links();
drop table if exists public.ds_give_links;
commit;
