-- [1251] 사업 공간 생활비 인출을 그 공간 사람에게도 보이기 (2026-11-25 대표 「진행해」)
--   · ds_space_share(sql/1222) 의 kind 에 'draw' 를 더합니다. 표 · 권한(RLS)은 그대로 — 올린 사람만 쓰고 지우며, 그 사업 공간 사람만 봅니다.
--   · 인출 기록 원본은 지금처럼 인출한 사람의 내 장부에 있고, 이 표에는 이용자가 「함께 보기」를 고른 인출의 날짜 · 금액 사본만 올라갑니다.
--   · 기존 기록은 바꾸지 않습니다. 재실행 안전. 되돌리기: 1251-space-share-draw-rollback.sql
begin;
alter table public.ds_space_share drop constraint if exists ds_space_share_kind_check;
alter table public.ds_space_share add constraint ds_space_share_kind_check check (kind = any (array['event', 'asset', 'draw']));
commit;
