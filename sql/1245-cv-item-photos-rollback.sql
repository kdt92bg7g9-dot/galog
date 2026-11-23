-- 1245 되돌리기 — 주의: 넣어 둔 본문 사진이 함께 사라집니다. 먼저 백업하시길 바랍니다:
--   create table datasmith_cv.items_photos_bak_1245 as select id, photos from datasmith_cv.items where cardinality(photos) > 0;
alter table datasmith_cv.items drop column if exists photos;
notify pgrst, 'reload schema';
