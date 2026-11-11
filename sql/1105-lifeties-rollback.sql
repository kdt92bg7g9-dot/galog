-- 1105 되돌리기: Lifeties 표·함수 삭제 (Lifeties 에 쌓인 기록도 함께 사라져요 — 필요하면 먼저 내보내기)
begin;
drop function if exists public.lifeties_access_list(), public.lifeties_access_grant(text, text), public.lifeties_access_revoke(uuid), public.lifeties_import(jsonb);
drop table if exists public.lifeties_entries, public.lifeties_contacts, public.lifeties_access;
drop function if exists public.lifeties_entries_guard(), public.lifeties_contacts_guard(), public.lifeties_has_access();
commit;
