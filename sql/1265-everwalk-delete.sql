-- 1265 Everwalk 에 저장돼 있던 이용자 정보 삭제 (2026-11-29 대표 「실행해」 — Everwalk 는 제공하지 않음, 처리방침 3-1 에서 줄을 뺌)
-- ① 백업(bk_20261129 — 30일 뒤 사본째 삭제) ② 지움. 되돌리기: 1265-everwalk-delete-rollback.sql
-- 지우는 것: 계정에 딸린 Everwalk 기록(프로필 · 등불 · 등불 표시 · 순위표 · 본 기록 · 달리기 게임 진행 · 별조각 · 온기 · 친구 · 선물 · 하루 확인)과 Everwalk 평가 응답.
-- 남기는 것: 누구인지 알 수 없는 합계(everwalk_sky · ew_* 방문 수)와 설정값(everwalk_settings). 표 · 함수는 그대로 둠.
create schema if not exists bk_20261129;
create table if not exists bk_20261129.everwalk_lantern_marks as select * from public.everwalk_lantern_marks;
create table if not exists bk_20261129.everwalk_lanterns      as select * from public.everwalk_lanterns;
create table if not exists bk_20261129.everwalk_profiles      as select * from public.everwalk_profiles;
create table if not exists bk_20261129.everwalk_rank          as select * from public.everwalk_rank;
create table if not exists bk_20261129.everwalk_seen          as select * from public.everwalk_seen;
create table if not exists bk_20261129.everwalk_tailstar      as select * from public.everwalk_tailstar;
create table if not exists bk_20261129.everwalk_wallet        as select * from public.everwalk_wallet;
create table if not exists bk_20261129.everwalk_warmth        as select * from public.everwalk_warmth;
create table if not exists bk_20261129.everwalk_friends       as select * from public.everwalk_friends;
create table if not exists bk_20261129.everwalk_gifts         as select * from public.everwalk_gifts;
create table if not exists bk_20261129.everwalk_ts_daily      as select * from public.everwalk_ts_daily;
create table if not exists bk_20261129.everwalk_ts_guard      as select * from public.everwalk_ts_guard;
create table if not exists bk_20261129.ds_feedback_everwalk   as select * from public.ds_feedback where service = 'everwalk';
revoke all on schema bk_20261129 from anon, authenticated;
revoke all on all tables in schema bk_20261129 from anon, authenticated;
delete from public.everwalk_lantern_marks;
delete from public.everwalk_lanterns;
delete from public.everwalk_gifts;
delete from public.everwalk_friends;
delete from public.everwalk_rank;
delete from public.everwalk_seen;
delete from public.everwalk_tailstar;
delete from public.everwalk_wallet;
delete from public.everwalk_warmth;
delete from public.everwalk_ts_daily;
delete from public.everwalk_ts_guard;
delete from public.everwalk_profiles;
delete from public.ds_feedback where service = 'everwalk';
