-- 1257 되돌리기: 케어센터 전용관(준비 중)의 표 · 함수를 거둡니다.
-- 주의: 표를 지우면 시험 계정이 넣은 센터 기록도 함께 지워집니다. 실행 전 백업(대표 승인 뒤에만).
begin;
drop function if exists public.admin_care_staff_set(uuid, text, text, boolean, boolean, boolean);
drop function if exists public.admin_care_center_delete(uuid);
drop function if exists public.admin_care_center_save(uuid, text, text[], text);
drop function if exists public.admin_care_centers();
drop function if exists public.ds_care_log_delete(uuid, uuid);
drop function if exists public.ds_care_log_save(uuid, uuid, uuid, date, text, text);
drop function if exists public.ds_care_logs(uuid, text, date);
drop function if exists public.ds_care_person_save(uuid, text, uuid, text, text);
drop function if exists public.ds_care_people(uuid, text);
drop function if exists public.ds_care_me();
drop function if exists public._ds_care_ok(uuid, text, text);
drop table if exists public.ds_care_center_logs;
drop table if exists public.ds_care_center_people;
drop table if exists public.ds_care_center_staff;
drop table if exists public.ds_care_centers;
commit;
