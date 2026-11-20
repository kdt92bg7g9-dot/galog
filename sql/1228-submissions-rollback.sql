-- 1228 되돌리기: 접수 내역 표와 함수를 지웁니다. 받은 신청(메일 주소)도 함께 지워지므로, 필요하면 먼저 관리 화면에서 CSV 로 내려받아 두시길 바랍니다(대표 승인 뒤에만).
begin;
drop function if exists public.admin_submissions_clear(text);
drop function if exists public.admin_submissions_counts();
drop function if exists public.admin_submissions_list(text);
drop function if exists public.ds_submission_cancel(text);
drop function if exists public.ds_submission_mine(text);
drop function if exists public.ds_submission_add(text, text);
drop table if exists public.ds_submissions;
commit;
