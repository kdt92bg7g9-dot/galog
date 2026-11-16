-- [1185] 되돌리기 — 12월 16일판 미리 알림 공지를 내립니다(지우지 않음).
update public.announcements set is_active = false, updated_at = now() where title like '이용약관·개인정보 처리방침이 12월 16일에 바뀝니다%';
