-- DATASMITH 1036 되돌리기 — C&C 서비스와 경조사 기록을 제거합니다. ⚠ cnc_entries 의 기록이 모두 삭제되므로 필요한 기록은 먼저 C&C 설정에서 백업하세요.
drop function if exists public.cnc_import(jsonb);
drop function if exists public.cnc_export();
drop table if exists public.cnc_entries;
drop function if exists public.cnc_entries_guard();
delete from public.livera_entitlements where service_key = 'cnc';
delete from public.livera_services where key = 'cnc';
alter table public.livera_entitlements drop constraint if exists livera_entitlements_service_chk;
alter table public.livera_entitlements add constraint livera_entitlements_service_chk
  check (service_key in ('livfolio','moapet','resume','business','workout')) not valid;
notify pgrst, 'reload schema';
