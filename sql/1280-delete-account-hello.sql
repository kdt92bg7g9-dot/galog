-- 1280 · 계정 한 개 삭제 (2026-11-29 대표 「hello@galog.kr 이랑 콩이 프로필 내역 안 남게 삭제 · 심사용 아님, 가계부 기록도 같이 지워」)
-- 대상: 표시 이름 「가록」 계정 1개(번호 bd388a3d-…fe376). 실행 전 건수: 가계부에 남긴 기록 0 · 반려동물 기록 묶음 1(콩이) · 개인 가계부 묶음 1 · 받은 알림 17 · 가족 가계부 구성원 자리 1 · 함께 쓰기 연결 1.
-- 하는 일: ① 되돌릴 수 있게 그 계정의 기록 묶음을 bk_20261129 에 복사(2026-12-29 에 사본째 지움 — 로그인 정보는 복사하지 않음)
--          ② 그 계정이 다른 사람에게 남긴 알림(「○○님이 콩이의 … 기록을 남겼습니다」) 삭제 ③ 계정 삭제(딸린 기록 · 구성원 자리 · 연결 · 설정은 함께 지워짐)
-- 되돌리기: 1280-rollback.sql (같은 주소로 다시 가입한 뒤 기록 묶음을 되살림 — 로그인 정보 · 알림은 되살리지 않음)
begin;
create schema if not exists bk_20261129;
create table bk_20261129.del1280_pet_state as select * from datasmith_pet.user_state where user_id = 'bd388a3d-cb87-4678-97f4-2cc4149fe376';
create table bk_20261129.del1280_pets as select * from datasmith_pet.pets where owner_id = 'bd388a3d-cb87-4678-97f4-2cc4149fe376';
create table bk_20261129.del1280_asset_sync as select * from datasmith_asset.account_sync_state where user_id = 'bd388a3d-cb87-4678-97f4-2cc4149fe376';
create table bk_20261129.del1280_biz_members as select * from public.biz_members where user_id = 'bd388a3d-cb87-4678-97f4-2cc4149fe376';
revoke all on all tables in schema bk_20261129 from public, anon, authenticated;
delete from public.datasmith_notifications where actor_id = 'bd388a3d-cb87-4678-97f4-2cc4149fe376';
delete from auth.users where id = 'bd388a3d-cb87-4678-97f4-2cc4149fe376';
commit;
