-- 1282 지운 계정(sql/1280)의 백업 사본을 지금 지움 (2026-11-29 대표 「hello 계정 백업을 지금 지울지 — ㄱㄱㄱ」 — 원래 2026-12-29 예정)
-- · 지우면 sql/1280-delete-account-hello-rollback.sql 로 되돌릴 수 없습니다(되돌리기 파일 없음 — 사본 자체를 없애는 일).
drop table if exists bk_20261129.del1280_pet_state;
drop table if exists bk_20261129.del1280_pets;
drop table if exists bk_20261129.del1280_asset_sync;
drop table if exists bk_20261129.del1280_biz_members;
