-- 1270 되돌리기: 권한 세분화 전 상태로. 저장해 둔 세부 권한 값(entry_add/edit/del, ds_fam_members.perms)은 사라지고 모두 「막지 않음」으로 돌아감. 이용자 기록은 건드리지 않음.
drop function if exists public.ds_fam_perm_set(uuid, uuid, boolean, boolean, boolean, boolean);
drop function if exists public.ds_fam_perms(uuid);
drop trigger if exists ds_fam_posts_write_guard on public.ds_fam_posts;
drop trigger if exists ds_fam_comments_write_guard on public.ds_fam_comments;
drop function if exists public._ds_fam_write_guard();

create or replace function public.ds_fam_comment_del(p_comment uuid) returns void
language plpgsql security definer set search_path to 'public' as $function$
declare me uuid := auth.uid();
begin
  update public.ds_fam_comments c set deleted_at = now(), body = '-' where c.id = p_comment and c.deleted_at is null
    and (c.author_id = me or exists (select 1 from public.ds_fam_rooms r where r.id = c.room_id and r.owner_id = me));
  if not found then raise exception 'NOT_ALLOWED'; end if;
end $function$;
create or replace function public.ds_fam_post_del(p_post uuid) returns text[]
language plpgsql security definer set search_path to 'public' as $function$
declare me uuid := auth.uid(); ph text[];
begin
  select photos into ph from public.ds_fam_posts p where p.id = p_post and p.deleted_at is null
    and (p.author_id = me or exists (select 1 from public.ds_fam_rooms r where r.id = p.room_id and r.owner_id = me));
  if ph is null then raise exception 'NOT_ALLOWED'; end if;
  update public.ds_fam_posts set deleted_at = now(), body = '', photos = '{}', card = null where id = p_post;
  update public.ds_fam_comments set deleted_at = now(), body = '-' where post_id = p_post and deleted_at is null;
  return ph;
end $function$;
create or replace function public.ds_fam_post_edit(p_post uuid, p_body text) returns void
language plpgsql security definer set search_path to 'public' as $function$
declare me uuid := auth.uid();
begin
  p_body := btrim(coalesce(p_body, '')); if char_length(p_body) > 2000 then raise exception 'TOO_LONG'; end if;
  update public.ds_fam_posts set body = p_body, updated_at = now() where id = p_post and author_id = me and deleted_at is null and public._ds_fam_active(room_id, me);
  if not found then raise exception 'NOT_ALLOWED'; end if;
end $function$;
create or replace function public._ds_fam_active(p_room uuid, p_user uuid) returns boolean
language sql stable security definer set search_path to 'public' as $function$
  select exists (select 1 from public.ds_fam_members where room_id = p_room and user_id = p_user and status = 'active')
$function$;
create or replace function public._ds_fam_active_t(p_room text, p_user uuid) returns boolean
language sql stable security definer set search_path to 'public' as $function$
  select exists (select 1 from public.ds_fam_members where room_id::text = p_room and user_id = p_user and status = 'active')
$function$;
drop function if exists public._ds_fam_perm(uuid, uuid, text);
alter table public.ds_fam_members drop column if exists perms;

drop policy if exists biz_entries_upd on public.biz_entries;
create policy biz_entries_upd on public.biz_entries for update to authenticated
  using (public.biz_can(profile_id, 'entry', 'delete') and public.biz_can(profile_id, 'entry', 'view'))
  with check (public.biz_can(profile_id, 'entry', 'write') and (user_id = public.biz_owner_of(profile_id))
    and exists (select 1 from public.biz_categories c where c.id = biz_entries.category_id and c.profile_id = biz_entries.profile_id));
create or replace function public.biz_can(p_profile uuid, p_module text, p_mode text) returns boolean
language plpgsql stable security definer set search_path to 'public' as $function$
declare me uuid := auth.uid(); own uuid; lvl int;
begin
  if me is null then return false; end if;
  select user_id into own from public.biz_profiles where id = p_profile;
  if own is null then return false; end if;
  if own = me then
    if p_mode = 'write' then return public.has_service_access('business'); end if;
    return true;
  end if;
  select case when p_module = '*' then 1 else case perms->>p_module when 'edit' then 2 when 'view' then 1 else 0 end end
    into lvl from public.biz_members where profile_id = p_profile and user_id = me;
  if lvl is null then return false; end if;
  if p_mode = 'view' then return lvl >= 1; end if;
  return lvl >= 2 and public.biz_owner_active(p_profile);
end $function$;
create or replace function public.biz_clean_perms(p jsonb) returns jsonb
language plpgsql immutable set search_path to 'public', 'pg_temp' as $function$
declare k text; out jsonb := '{}'::jsonb;
begin
  foreach k in array array['report','entry','inv','fix','asset','tax','cats','ar','goal'] loop
    if p ? k and (p->>k) in ('view','edit') then out := out || jsonb_build_object(k, p->>k); end if;
  end loop;
  return out;
end $function$;
