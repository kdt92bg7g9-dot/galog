-- 1240 되돌리기 · 비공개 테스트 공지 다시 보이기
update public.announcements set is_active = true
 where id::text like '0bca924e%' and title like 'Android 앱 비공개 테스트%';
