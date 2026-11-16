-- 1187 Everwalk 관리 화면의 「저장된 프로필」 목록이 열리지 않던 것 고침 (2026-11-16)
-- · everwalk_admin_list 가 읽기 전용(stable)으로 표시돼 있는데 안에서 관리자 활동 기록을 남겨(쓰기) 「cannot execute INSERT in a read-only transaction」으로 멈췄습니다.
-- · 함수의 표시만 volatile 로 바꿉니다. 내용·권한·데이터는 그대로입니다. 재실행 안전.
-- · 되돌리기: sql/1187-everwalk-admin-list-volatile-rollback.sql
alter function public.everwalk_admin_list() volatile;
select '1187 ok' as ok;
