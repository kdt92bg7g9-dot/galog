-- 1190 되돌리기: 관리 화면용 읽기 함수만 지웁니다. 탈퇴 기록(ds_withdrawals)은 그대로입니다.
drop function if exists public.everwalk_admin_exits(integer);
select '1190 rollback ok' as ok;
