-- ============================================================
-- [1208 되돌리기] 묶은 「서비스 개편 공지」를 내리고, 새 이름 공지를 다시 켭니다.
--   · 종료 안내를 따로 다시 띄우려면 sql/1207 ① 의 글로 제목 · 글을 되돌립니다.
-- ============================================================
update public.announcements set is_active = false, updated_at = now() where title like '서비스 개편 공지%';
update public.announcements set is_active = true, updated_at = now()
where title like '가계부는 「장부」로, 반려동물은 「돌봄」으로 이름이 바뀌었습니다%';
