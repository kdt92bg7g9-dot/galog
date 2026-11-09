-- 1042 되돌리기: 신청 기능 제거(이미 승인돼 반영된 추가 용량 livera_storage_extra 는 그대로 남습니다)
drop function if exists public.request_storage_extra(int, text);
drop function if exists public.my_storage_requests();
drop function if exists public.admin_storage_requests();
drop function if exists public.admin_storage_resolve(bigint, boolean, int, text);
drop function if exists public.admin_storage_list(text, int);
drop function if exists public.admin_storage_summary();
drop table if exists public.livera_storage_requests;
