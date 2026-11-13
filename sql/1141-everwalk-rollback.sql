-- 1141 되돌리기 · Everwalk 표·함수 삭제
-- 주의: everwalk_profiles 에 이용자가 저장한 프로필이 있으면 함께 지워집니다(복원할 수 없습니다).
-- 지우기 전에 필요하면 관리자 화면 「Everwalk 관리」에서 목록을 확인하고, 아래 백업 줄을 먼저 실행하시길 바랍니다.
--   create table public.everwalk_profiles_bk_1141 as table public.everwalk_profiles;
begin;
drop function if exists public.everwalk_admin_list(), public.everwalk_admin_set_hidden(uuid, boolean, text), public.everwalk_admin_setting(text, jsonb);
drop trigger if exists everwalk_profiles_guard on public.everwalk_profiles;
drop function if exists public.everwalk_profiles_guard();
drop table if exists public.everwalk_profiles, public.everwalk_settings;
commit;
