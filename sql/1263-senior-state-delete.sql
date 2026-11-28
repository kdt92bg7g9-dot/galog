-- 1263 어르신(부모님) 서버 기록 정리 (2026-11-28 대표 「실행해」 — 어르신 돌봄 종료)
-- ① 백업 ② 지움. 되돌리기: 1263-senior-state-delete-rollback.sql
create schema if not exists bk_20261128;
create table if not exists bk_20261128.ds_parent_state as select * from public.ds_parent_state;
delete from public.ds_parent_state where user_id in (select user_id from bk_20261128.ds_parent_state);
