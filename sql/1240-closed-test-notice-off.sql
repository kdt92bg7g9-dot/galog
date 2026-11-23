-- 1240 · Android 비공개 테스트 공지 내리기(2026-11-23 대표 「이거 이제 없애야겠다」)
-- 공지 한 줄만 is_active=false. 지우지 않음. 받은 신청(ds_submissions closed_test)은 그대로.
-- 되돌리기: sql/1240-closed-test-notice-off-rollback.sql
update public.announcements set is_active = false
 where id::text like '0bca924e%' and title like 'Android 앱 비공개 테스트%';
