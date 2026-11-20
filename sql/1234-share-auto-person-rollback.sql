-- 1234 되돌리기: 함수를 sql/1226 · 1136 때로 되돌리고 사람별 설정 표를 지운다(산책 그림 · 사진 · 계정 설정은 그대로).
begin;
drop function if exists public.ds_share_auto_person_set(text, uuid, boolean);
create or replace function public.ds_share_auto_get() returns jsonb
 language sql stable security definer set search_path to 'public' as $f$
  select jsonb_build_object(
    'pet_route', exists (select 1 from public.ds_share_auto a where a.user_id = auth.uid() and a.key = 'pet_route'),
    'baby_photo', exists (select 1 from public.ds_share_auto a where a.user_id = auth.uid() and a.key = 'baby_photo'),
    'baby_ready', exists (select 1 from public.ds_baby_state b where b.user_id = auth.uid()),
    'baby_open', now() >= '2026-12-20 00:00:00+09')
$f$;
revoke all on function public.ds_share_auto_get() from public, anon;
grant execute on function public.ds_share_auto_get() to authenticated;
create or replace function public.ds_share_auto_set(p_key text, p_on boolean) returns jsonb
 language plpgsql security definer set search_path to 'public' as $function$
declare me uuid := auth.uid(); n int := 0;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_key = 'pet_route' then
    if to_regclass('public.ds_walk_images') is not null then
      execute 'update public.ds_walk_images set shared = $1, updated_at = now() where user_id = $2 and shared is distinct from $1' using coalesce(p_on, false), me;
      get diagnostics n = row_count;
    end if;
  elsif p_key = 'baby_photo' then
    if coalesce(p_on, false) then
      if now() < '2026-12-20 00:00:00+09' then raise exception 'NOT_YET'; end if;
      if not exists (select 1 from public.ds_baby_state where user_id = me) then raise exception 'NEED_CONSENT'; end if;
      update public.ds_baby_state set consent_photo_at = coalesce(consent_photo_at, now()) where user_id = me;
    else
      delete from public.ds_baby_photos where owner_id = me; get diagnostics n = row_count;
    end if;
  else raise exception 'INVALID_KEY'; end if;
  if coalesce(p_on, false) then insert into public.ds_share_auto(user_id, key) values (me, p_key) on conflict do nothing;
  else delete from public.ds_share_auto where user_id = me and key = p_key; end if;
  return jsonb_build_object('ok', true, 'changed', n);
end $function$;
revoke all on function public.ds_share_auto_set(text, boolean) from public, anon;
grant execute on function public.ds_share_auto_set(text, boolean) to authenticated;
create or replace function public.ds_baby_shared_photos(p_owner uuid, p_ids text[])
 returns table(photo_id text, img text) language plpgsql stable security definer set search_path to 'public' as $function$
declare me uuid := auth.uid(); lk uuid; their text; mine text; kids jsonb;
begin
  if me is null or p_owner is null or p_owner = me or coalesce(array_length(p_ids, 1), 0) = 0 then return; end if;
  if not exists (select 1 from public.ds_baby_state where user_id = me) then return; end if;
  select l.id into lk from public.ds_links l where l.status = 'accepted' and ((l.user_a = me and l.user_b = p_owner) or (l.user_b = me and l.user_a = p_owner)) limit 1;
  if lk is null then return; end if;
  select s.scope->>'mode' into their from public.ds_link_shares s where s.link_id = lk and s.owner_id = p_owner and s.service_key = 'baby' and s.enabled;
  select s.scope->>'mode' into mine from public.ds_link_shares s where s.link_id = lk and s.owner_id = me and s.service_key = 'baby' and s.enabled;
  if not (coalesce(their, '') in ('view', 'edit') or coalesce(mine, '') = 'edit') then return; end if;
  select coalesce(jsonb_agg(k->>'id'), '[]'::jsonb) into kids
    from public.ds_baby_state b, jsonb_array_elements(coalesce(b.payload->'kids', '[]'::jsonb)) k
   where b.user_id = p_owner
     and ((coalesce(their, '') in ('view', 'edit') and coalesce(k->>'own', '') in ('', p_owner::text)) or coalesce(k->>'own', '') = me::text);
  return query select p.photo_id, p.img from public.ds_baby_photos p
   where p.owner_id = p_owner and p.photo_id = any(p_ids[1:40]) and kids ? p.kid_id;
end $function$;
revoke all on function public.ds_baby_shared_photos(uuid, text[]) from public, anon;
grant execute on function public.ds_baby_shared_photos(uuid, text[]) to authenticated;
create or replace function public.ds_walk_images_shared(p_walk_ids text[]) returns table (walk_id text, img text)
 language sql stable security definer set search_path to 'public', 'datasmith_pet', 'auth' as $function$
  select i.walk_id, i.img
    from public.ds_walk_images i
   where auth.uid() is not null
     and i.shared
     and i.user_id <> auth.uid()
     and i.walk_id = any ((coalesce(p_walk_ids, '{}'::text[]))[1:60])
     and exists (
       select 1 from datasmith_pet.pets p
        where (p.owner_id = auth.uid() or exists (select 1 from datasmith_pet.pet_members m where m.pet_id = p.id and m.user_id = auth.uid()))
          and (p.owner_id = i.user_id or exists (select 1 from datasmith_pet.pet_members m2 where m2.pet_id = p.id and m2.user_id = i.user_id)))
   limit 60;
$function$;
revoke all on function public.ds_walk_images_shared(text[]) from public, anon;
grant execute on function public.ds_walk_images_shared(text[]) to authenticated;
drop table if exists public.ds_share_auto_person;
commit;
