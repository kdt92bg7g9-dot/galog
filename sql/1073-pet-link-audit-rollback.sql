begin;
drop function if exists public.admin_pet_link_repair();
drop function if exists public.admin_pet_link_audit();
drop function if exists public._ds_pet_link_missing();
commit;
