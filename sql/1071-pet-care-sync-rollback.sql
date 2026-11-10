begin;
drop trigger if exists trg_pet_activity_notify on moapet.user_state;
drop function if exists moapet.pet_activity_notify();
drop table if exists public.ds_walk_images;
drop function if exists public.ds_walk_images_cap();
drop function if exists public.livera_pet_nudge();
commit;
