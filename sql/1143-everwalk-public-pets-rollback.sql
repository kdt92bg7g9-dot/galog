-- 1143 되돌리기 · 공개 함수 삭제, 칸 삭제(사진이 함께 지워집니다 — 복원할 수 없습니다), 크기 제한·관리자 목록을 1141 상태로
-- 지우기 전에 필요하면 먼저: create table public.everwalk_profiles_bk_1143 as table public.everwalk_profiles;
begin;
drop function if exists public.everwalk_public_pets(int), public.everwalk_public_photo(uuid, int);
drop function if exists public.everwalk_admin_list();
create function public.everwalk_admin_list() returns table(
  user_id uuid, email text, nickname text, owner_call text, pet_name text, species text, breed text,
  hidden boolean, admin_note text, created_at timestamptz, updated_at timestamptz)
language plpgsql stable security definer set search_path = public, pg_temp as $f$
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  perform public.datasmith_audit_write('everwalk_list', null, '{}'::jsonb);
  return query select p.user_id, u.email::text, p.nickname, p.owner_call,
    left(p.pet->>'name', 20), left(p.pet->>'sp', 20), left(p.pet->>'br', 40),
    p.hidden, p.admin_note, p.created_at, p.updated_at
  from public.everwalk_profiles p left join auth.users u on u.id = p.user_id
  order by p.updated_at desc;
end $f$;
revoke all on function public.everwalk_admin_list() from public, anon;
grant execute on function public.everwalk_admin_list() to authenticated;
create or replace function public.everwalk_profiles_guard() returns trigger language plpgsql set search_path = public, pg_temp as $f$
begin
  new.nickname := btrim(new.nickname);
  new.updated_at := now();
  if not coalesce(public.datasmith_is_super_admin(), false) then
    if tg_op = 'INSERT' then new.hidden := false; new.admin_note := null;
    else new.hidden := old.hidden; new.admin_note := old.admin_note; end if;
  end if;
  return new;
end $f$;
alter table public.everwalk_profiles drop constraint if exists everwalk_photos_size;
alter table public.everwalk_profiles drop constraint if exists everwalk_pub_id_key;
alter table public.everwalk_profiles drop column if exists photos, drop column if exists pub_id, drop column if exists is_public;
commit;
