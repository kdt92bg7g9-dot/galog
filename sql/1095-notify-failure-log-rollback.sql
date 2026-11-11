-- 1095 되돌리기: 기록 표와 조회 함수를 지워요(알림 실패 기록만 사라져요). 알림 함수 15개의 기록 한 줄은
-- 기록 도우미가 없어지면 호출이 실패하므로, 먼저 아래의 도우미를 「아무것도 안 하는 함수」로 바꿔 두고 표만 지워요.
begin;
drop function if exists public.admin_notify_failures(int);
create or replace function public._ds_notify_fail(p_src text, p_msg text) returns void language plpgsql as $f$ begin return; end $f$;
drop table if exists public.ds_notify_failures;
commit;
select '1095 되돌림: 기록 표 제거(도우미는 빈 함수로 남김)' as result;
