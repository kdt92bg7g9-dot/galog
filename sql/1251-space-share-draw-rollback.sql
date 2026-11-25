-- [1251] 되돌리기: 'draw' 사본(인출 날짜 · 금액 사본 — 원본은 각자 내 장부에 그대로)을 지우고 kind 를 예전대로.
--   실행 전 백업: create table public.bak_1251_draw as select * from public.ds_space_share where kind = 'draw';
begin;
delete from public.ds_space_share where kind = 'draw';
alter table public.ds_space_share drop constraint if exists ds_space_share_kind_check;
alter table public.ds_space_share add constraint ds_space_share_kind_check check (kind = any (array['event', 'asset']));
commit;
