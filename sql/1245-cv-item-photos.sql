-- 1245 · 이력서 항목 본문 사진(2026-11-23 대표 지시 「주요 성과 아래에 사진 · 정사각형 말고」)
-- 하는 일: datasmith_cv.items 에 photos(사진 목록) 칸을 더합니다. 기존 기록은 바꾸지 않습니다(빈 목록으로 시작).
-- 공유 보기(get_resume)는 항목 줄 전체를 내보내므로 따로 고칠 것이 없습니다.
-- 되돌리기: 1245-cv-item-photos-rollback.sql
alter table datasmith_cv.items add column if not exists photos text[] not null default '{}';
notify pgrst, 'reload schema';
