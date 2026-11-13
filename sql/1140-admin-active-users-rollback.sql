-- 1140 되돌리기: 함수만 없앱니다(기록은 그대로).
drop function if exists public.admin_active_users();
select '1140 rollback ok' as ok;
