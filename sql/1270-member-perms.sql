-- 1270 구성원 권한 세분화 (2026-11-29 대표 「구성원은 권한 세분화 — 기록 입력 · 수정 · 삭제 · 보기, 가족 이야기 보기 · 작성 · 수정 · 삭제」)
-- 이용자 기록은 바꾸지 않음. 권한 설정 값만 새로 받음(기본은 지금과 같음 — 아무것도 막지 않음).
-- A. 가계부 가족 공간(biz_members.perms): entry 가 'edit' 인 구성원에게 추가 · 수정 · 삭제를 따로 막을 수 있게(entry_add · entry_edit · entry_del = 'no')
-- B. 가족 이야기(ds_fam_members.perms): 보기 · 작성 · 수정 · 삭제(view · write · edit · del = false 면 막음). 만든 사람은 늘 모두 가능.

-- ---------- A ----------
create or replace function public.biz_clean_perms(p jsonb) returns jsonb
language plpgsql immutable set search_path to 'public', 'pg_temp' as $function$
declare k text; out jsonb := '{}'::jsonb;
begin
  foreach k in array array['report','entry','inv','fix','asset','tax','cats','ar','goal'] loop
    if p ? k and (p->>k) in ('view','edit') then out := out || jsonb_build_object(k, p->>k); end if;
  end loop;
  foreach k in array array['entry_add','entry_edit','entry_del'] loop
    if (p->>k) = 'no' then out := out || jsonb_build_object(k, 'no'); end if;
  end loop;
  return out;
end $function$;

create or replace function public.biz_can(p_profile uuid, p_module text, p_mode text) returns boolean
language plpgsql stable security definer set search_path to 'public' as $function$
declare me uuid := auth.uid(); own uuid; lvl int; pm jsonb;
begin
  if me is null then return false; end if;
  select user_id into own from public.biz_profiles where id = p_profile;
  if own is null then return false; end if;
  if own = me then
    if p_mode in ('write', 'update') then return public.has_service_access('business'); end if;
    return true;
  end if;
  select case when p_module = '*' then 1 else case perms->>p_module when 'edit' then 2 when 'view' then 1 else 0 end end, perms
    into lvl, pm from public.biz_members where profile_id = p_profile and user_id = me;
  if lvl is null then return false; end if;
  if p_mode = 'view' then return lvl >= 1; end if;
  if lvl < 2 or not public.biz_owner_active(p_profile) then return false; end if;
  if p_mode = 'write'  and (pm->>(p_module || '_add'))  = 'no' then return false; end if;
  if p_mode = 'update' and (pm->>(p_module || '_edit')) = 'no' then return false; end if;
  if p_mode = 'delete' and (pm->>(p_module || '_del'))  = 'no' then return false; end if;
  return true;
end $function$;

-- 기록 고치기는 「수정」 권한으로(예전: 삭제 + 추가 권한이 둘 다 있어야 했음)
drop policy if exists biz_entries_upd on public.biz_entries;
create policy biz_entries_upd on public.biz_entries for update to authenticated
  using (public.biz_can(profile_id, 'entry', 'update') and public.biz_can(profile_id, 'entry', 'view'))
  with check (public.biz_can(profile_id, 'entry', 'update') and (user_id = public.biz_owner_of(profile_id))
    and exists (select 1 from public.biz_categories c where c.id = biz_entries.category_id and c.profile_id = biz_entries.profile_id));

-- ---------- B ----------
alter table public.ds_fam_members add column if not exists perms jsonb not null default '{}'::jsonb;

create or replace function public._ds_fam_perm(p_room uuid, p_user uuid, p_key text) returns boolean
language sql stable security definer set search_path to 'public' as $function$
  select case when exists (select 1 from public.ds_fam_rooms r where r.id = p_room and r.owner_id = p_user) then true
    else coalesce((select coalesce((m.perms->>p_key)::boolean, true) from public.ds_fam_members m where m.room_id = p_room and m.user_id = p_user and m.status = 'active'), false) end
$function$;

-- 보기를 막은 구성원은 글 · 말풍선을 읽거나 쓰지 못함(초대 · 나가기 · 내 글 지우고 나가기는 그대로)
create or replace function public._ds_fam_active(p_room uuid, p_user uuid) returns boolean
language sql stable security definer set search_path to 'public' as $function$
  select exists (select 1 from public.ds_fam_members where room_id = p_room and user_id = p_user and status = 'active' and coalesce((perms->>'view')::boolean, true))
$function$;
create or replace function public._ds_fam_active_t(p_room text, p_user uuid) returns boolean
language sql stable security definer set search_path to 'public' as $function$
  select exists (select 1 from public.ds_fam_members where room_id::text = p_room and user_id = p_user and status = 'active' and coalesce((perms->>'view')::boolean, true))
$function$;

-- 작성: 글 · 말풍선을 새로 남길 때
create or replace function public._ds_fam_write_guard() returns trigger
language plpgsql security definer set search_path to 'public' as $function$
begin
  if new.author_id is not null and not public._ds_fam_perm(new.room_id, new.author_id, 'write') then raise exception 'NO_PERM'; end if;
  return new;
end $function$;
drop trigger if exists ds_fam_posts_write_guard on public.ds_fam_posts;
create trigger ds_fam_posts_write_guard before insert on public.ds_fam_posts for each row execute function public._ds_fam_write_guard();
drop trigger if exists ds_fam_comments_write_guard on public.ds_fam_comments;
create trigger ds_fam_comments_write_guard before insert on public.ds_fam_comments for each row execute function public._ds_fam_write_guard();

-- 수정 · 삭제: 내 글 · 내 말풍선(만든 사람이 남의 글을 지우는 것은 그대로)
create or replace function public.ds_fam_post_edit(p_post uuid, p_body text) returns void
language plpgsql security definer set search_path to 'public' as $function$
declare me uuid := auth.uid();
begin
  p_body := btrim(coalesce(p_body, '')); if char_length(p_body) > 2000 then raise exception 'TOO_LONG'; end if;
  if exists (select 1 from public.ds_fam_posts p where p.id = p_post and p.author_id = me and not public._ds_fam_perm(p.room_id, me, 'edit')) then raise exception 'NO_PERM'; end if;
  update public.ds_fam_posts set body = p_body, updated_at = now() where id = p_post and author_id = me and deleted_at is null and public._ds_fam_active(room_id, me);
  if not found then raise exception 'NOT_ALLOWED'; end if;
end $function$;

create or replace function public.ds_fam_post_del(p_post uuid) returns text[]
language plpgsql security definer set search_path to 'public' as $function$
declare me uuid := auth.uid(); ph text[];
begin
  if exists (select 1 from public.ds_fam_posts p where p.id = p_post and p.author_id = me and not public._ds_fam_perm(p.room_id, me, 'del')) then raise exception 'NO_PERM'; end if;
  select photos into ph from public.ds_fam_posts p where p.id = p_post and p.deleted_at is null
    and (p.author_id = me or exists (select 1 from public.ds_fam_rooms r where r.id = p.room_id and r.owner_id = me));
  if ph is null then raise exception 'NOT_ALLOWED'; end if;
  update public.ds_fam_posts set deleted_at = now(), body = '', photos = '{}', card = null where id = p_post;
  update public.ds_fam_comments set deleted_at = now(), body = '-' where post_id = p_post and deleted_at is null;
  return ph;
end $function$;

create or replace function public.ds_fam_comment_del(p_comment uuid) returns void
language plpgsql security definer set search_path to 'public' as $function$
declare me uuid := auth.uid();
begin
  if exists (select 1 from public.ds_fam_comments c where c.id = p_comment and c.author_id = me and not public._ds_fam_perm(c.room_id, me, 'del')) then raise exception 'NO_PERM'; end if;
  update public.ds_fam_comments c set deleted_at = now(), body = '-' where c.id = p_comment and c.deleted_at is null
    and (c.author_id = me or exists (select 1 from public.ds_fam_rooms r where r.id = c.room_id and r.owner_id = me));
  if not found then raise exception 'NOT_ALLOWED'; end if;
end $function$;

-- 권한 보기 · 바꾸기(바꾸기는 만든 사람만)
create or replace function public.ds_fam_perms(p_room uuid) returns jsonb
language plpgsql stable security definer set search_path to 'public', 'auth' as $function$
declare me uuid := auth.uid(); own boolean;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not exists (select 1 from public.ds_fam_members where room_id = p_room and user_id = me and status = 'active') then raise exception 'NOT_MEMBER'; end if;
  own := exists (select 1 from public.ds_fam_rooms r where r.id = p_room and r.owner_id = me);
  return jsonb_build_object('owner', own,
    'mine', jsonb_build_object('view', public._ds_fam_perm(p_room, me, 'view'), 'write', public._ds_fam_perm(p_room, me, 'write'), 'edit', public._ds_fam_perm(p_room, me, 'edit'), 'del', public._ds_fam_perm(p_room, me, 'del')),
    'list', case when own then coalesce((select jsonb_agg(jsonb_build_object('id', m.user_id, 'name', public._ds_disp(m.user_id),
        'view', coalesce((m.perms->>'view')::boolean, true), 'write', coalesce((m.perms->>'write')::boolean, true),
        'edit', coalesce((m.perms->>'edit')::boolean, true), 'del', coalesce((m.perms->>'del')::boolean, true)) order by m.created_at)
      from public.ds_fam_members m where m.room_id = p_room and m.status = 'active' and m.user_id <> me), '[]'::jsonb) else '[]'::jsonb end);
end $function$;

create or replace function public.ds_fam_perm_set(p_room uuid, p_user uuid, p_view boolean, p_write boolean, p_edit boolean, p_del boolean) returns void
language plpgsql security definer set search_path to 'public' as $function$
declare me uuid := auth.uid(); v jsonb := '{}'::jsonb;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not exists (select 1 from public.ds_fam_rooms r where r.id = p_room and r.owner_id = me) then raise exception 'NOT_ALLOWED'; end if;
  if p_user = me then raise exception 'NOT_ALLOWED'; end if;
  if not coalesce(p_view, true)  then v := v || '{"view":false,"write":false}'::jsonb; end if;   -- 보기를 막으면 작성도 함께 막음
  if not coalesce(p_write, true) then v := v || '{"write":false}'::jsonb; end if;
  if not coalesce(p_edit, true)  then v := v || '{"edit":false}'::jsonb; end if;
  if not coalesce(p_del, true)   then v := v || '{"del":false}'::jsonb; end if;
  update public.ds_fam_members set perms = v where room_id = p_room and user_id = p_user;
  if not found then raise exception 'NOT_MEMBER'; end if;
end $function$;

revoke all on function public._ds_fam_perm(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public._ds_fam_write_guard() from public, anon, authenticated;
revoke all on function public.ds_fam_perms(uuid) from public, anon;
revoke all on function public.ds_fam_perm_set(uuid, uuid, boolean, boolean, boolean, boolean) from public, anon;
grant execute on function public.ds_fam_perms(uuid) to authenticated;
grant execute on function public.ds_fam_perm_set(uuid, uuid, boolean, boolean, boolean, boolean) to authenticated;
