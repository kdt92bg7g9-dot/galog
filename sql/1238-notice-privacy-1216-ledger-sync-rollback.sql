-- [1238] 되돌리기: 위 공지를 끕니다(지우지 않음).
update public.announcements set is_active = false, updated_at = now()
where title like '장부 설정을 다른 기기에서도 볼 수 있게 됩니다%';
