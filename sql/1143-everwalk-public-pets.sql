-- 1143 · Everwalk: 아이 사진·프로필 카드, 「들판에 늘 보이기」(이용자가 직접 켠 경우만)
-- 칸 추가(is_public · pub_id · photos)와 크기 제한 완화, 공개 목록·사진 함수 2개. 기존 값은 바꾸지 않습니다.
-- 여러 번 실행해도 안전합니다. 순서: 1141 다음. 되돌리기: 1143-everwalk-public-pets-rollback.sql
begin;
do $chk$ begin
  if to_regclass('public.everwalk_profiles') is null then raise exception '먼저 1141 이 필요합니다.'; end if;
end $chk$;

alter table public.everwalk_profiles add column if not exists is_public boolean not null default false;   -- 들판에 늘 보이기(기본 꺼짐)
alter table public.everwalk_profiles add column if not exists pub_id uuid not null default gen_random_uuid(); -- 공개용 번호(계정 번호를 내보내지 않기 위함)
alter table public.everwalk_profiles add column if not exists photos jsonb not null default '[]'::jsonb;      -- 아이별 사진(기기에서 줄인 JPEG)
do $u$ begin
  if not exists (select 1 from pg_constraint where conname = 'everwalk_pub_id_key') then
    alter table public.everwalk_profiles add constraint everwalk_pub_id_key unique (pub_id); end if;
end $u$;
-- 여러 마리·프로필 카드를 담도록 크기 제한만 넓힘
alter table public.everwalk_profiles drop constraint if exists everwalk_json_size;
alter table public.everwalk_profiles add constraint everwalk_json_size check (pg_column_size(pet) < 24000 and pg_column_size(memory) < 2000 and pg_column_size(look) < 1000);
alter table public.everwalk_profiles drop constraint if exists everwalk_photos_size;
alter table public.everwalk_profiles add constraint everwalk_photos_size check (jsonb_typeof(photos) = 'array' and jsonb_array_length(photos) <= 5 and pg_column_size(photos) < 400000);

-- 이용자는 숨김·관리자 메모·공개 번호를 바꿀 수 없습니다.
create or replace function public.everwalk_profiles_guard() returns trigger language plpgsql set search_path = public, pg_temp as $f$
begin
  new.nickname := btrim(new.nickname);
  new.updated_at := now();
  if tg_op = 'INSERT' then new.pub_id := gen_random_uuid(); else new.pub_id := old.pub_id; end if;
  if not coalesce(public.datasmith_is_super_admin(), false) then
    if tg_op = 'INSERT' then new.hidden := false; new.admin_note := null;
    else new.hidden := old.hidden; new.admin_note := old.admin_note; end if;
  end if;
  return new;
end $f$;

-- 공개 목록: 이용자가 켠 프로필만, 숨김 제외. 계정 번호·이메일·사진은 담지 않음.
create or replace function public.everwalk_public_pets(p_limit int default 30) returns table(pid uuid, nickname text, pet jsonb, photo_n int, updated_at timestamptz)
language sql stable security definer set search_path = public, pg_temp as $f$
  select p.pub_id, p.nickname, p.pet, coalesce(jsonb_array_length(p.photos), 0), p.updated_at
    from public.everwalk_profiles p
   where p.is_public and not p.hidden
   order by p.updated_at desc
   limit least(greatest(coalesce(p_limit, 30), 1), 40)
$f$;
-- 공개 사진 한 장: 공개로 켠 프로필만
create or replace function public.everwalk_public_photo(p_pid uuid, p_idx int) returns text
language sql stable security definer set search_path = public, pg_temp as $f$
  select p.photos ->> greatest(coalesce(p_idx, 0), 0)
    from public.everwalk_profiles p
   where p.pub_id = p_pid and p.is_public and not p.hidden
$f$;
revoke all on function public.everwalk_public_pets(int), public.everwalk_public_photo(uuid, int) from public;
grant execute on function public.everwalk_public_pets(int), public.everwalk_public_photo(uuid, int) to anon, authenticated;

-- 관리자 목록에 공개 여부 추가
drop function if exists public.everwalk_admin_list();
create function public.everwalk_admin_list() returns table(
  user_id uuid, email text, nickname text, owner_call text, pet_name text, species text, breed text,
  hidden boolean, admin_note text, created_at timestamptz, updated_at timestamptz, is_public boolean, pet_count int, photo_count int)
language plpgsql stable security definer set search_path = public, pg_temp as $f$
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  perform public.datasmith_audit_write('everwalk_list', null, '{}'::jsonb);
  return query select p.user_id, u.email::text, p.nickname, p.owner_call,
    left(p.pet->>'name', 20), left(p.pet->>'sp', 20), left(p.pet->>'br', 40),
    p.hidden, p.admin_note, p.created_at, p.updated_at, p.is_public,
    1 + coalesce(jsonb_array_length(case when jsonb_typeof(p.pet->'more') = 'array' then p.pet->'more' end), 0),
    coalesce(jsonb_array_length(p.photos), 0)
  from public.everwalk_profiles p left join auth.users u on u.id = p.user_id
  order by p.updated_at desc;
end $f$;
revoke all on function public.everwalk_admin_list() from public, anon;
grant execute on function public.everwalk_admin_list() to authenticated;
commit;
