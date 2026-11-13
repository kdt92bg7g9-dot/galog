-- 1141 · Everwalk (별개 프로젝트, /everwalk/) — 산책 프로필 저장 + 관리자 관리
-- 새 표 2개(everwalk_profiles · everwalk_settings)와 함수만 추가합니다. 기존 표·데이터는 건드리지 않습니다.
-- 여러 번 실행해도 안전합니다. 되돌리기: 1141-everwalk-rollback.sql
-- 순서: 최고관리자 함수(datasmith_is_super_admin) · 감사 기록 함수(datasmith_audit_write, 1045) 이후.
begin;
do $chk$ begin
  if to_regprocedure('public.datasmith_is_super_admin()') is null then raise exception '먼저 최고관리자 함수가 필요합니다.'; end if;
  if to_regprocedure('public.datasmith_audit_write(text,text,jsonb)') is null then raise exception '먼저 1045(관리자 감사 기록)가 필요합니다.'; end if;
end $chk$;

-- 1) 이용자 프로필: 계정 하나에 하나. 화면에서 「저장하기」를 눌렀을 때만 쓰입니다.
create table if not exists public.everwalk_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null,
  owner_call text,
  look jsonb not null default '{}'::jsonb,     -- 보호자 캐릭터(옷 색 등)
  pet jsonb not null default '{}'::jsonb,      -- 반려동물 모습(종류·품종·색·무늬·체형·이름)
  memory jsonb not null default '{}'::jsonb,   -- 좋아하던 간식·놀이(대화에 쓰임)
  hidden boolean not null default false,       -- 관리자: 함께 걷기에서 숨김(이용자 값은 바꾸지 않음)
  admin_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint everwalk_nickname_len check (char_length(btrim(nickname)) between 1 and 14),
  constraint everwalk_call_len check (owner_call is null or char_length(owner_call) <= 10),
  constraint everwalk_json_size check (pg_column_size(pet) < 8000 and pg_column_size(memory) < 2000 and pg_column_size(look) < 1000)
);
alter table public.everwalk_profiles enable row level security;
revoke all on public.everwalk_profiles from public, anon;
grant select, insert, update, delete on public.everwalk_profiles to authenticated;
drop policy if exists everwalk_profiles_own on public.everwalk_profiles;
create policy everwalk_profiles_own on public.everwalk_profiles for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 이용자는 숨김·관리자 메모를 바꿀 수 없습니다.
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
drop trigger if exists everwalk_profiles_guard on public.everwalk_profiles;
create trigger everwalk_profiles_guard before insert or update on public.everwalk_profiles
  for each row execute function public.everwalk_profiles_guard();

-- 2) 서비스 설정(공개 여부·안내 문구). 누구나 읽고, 최고관리자만 씁니다.
create table if not exists public.everwalk_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
alter table public.everwalk_settings enable row level security;
revoke all on public.everwalk_settings from public, anon, authenticated;
grant select on public.everwalk_settings to anon, authenticated;
drop policy if exists everwalk_settings_read on public.everwalk_settings;
create policy everwalk_settings_read on public.everwalk_settings for select to anon, authenticated using (key in ('open', 'notice', 'together'));
insert into public.everwalk_settings(key, value) values
  ('open', 'true'::jsonb), ('notice', '""'::jsonb), ('together', 'true'::jsonb)
  on conflict (key) do nothing;

-- 3) 관리자 함수 (최고관리자만, 조회·변경은 감사 기록에 남음)
create or replace function public.everwalk_admin_list() returns table(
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

create or replace function public.everwalk_admin_set_hidden(p_user_id uuid, p_hidden boolean, p_note text default null) returns text
language plpgsql security definer set search_path = public, pg_temp as $f$
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  update public.everwalk_profiles set hidden = coalesce(p_hidden, false), admin_note = left(nullif(btrim(coalesce(p_note, '')), ''), 200)
    where user_id = p_user_id;
  if not found then raise exception 'NO_SUCH_PROFILE'; end if;
  perform public.datasmith_audit_write('everwalk_hidden', p_user_id::text, jsonb_build_object('hidden', p_hidden));
  return 'ok';
end $f$;

create or replace function public.everwalk_admin_setting(p_key text, p_value jsonb) returns text
language plpgsql security definer set search_path = public, pg_temp as $f$
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  if p_key not in ('open', 'notice', 'together') then raise exception 'BAD_KEY'; end if;
  if p_key = 'notice' and char_length(coalesce(p_value #>> '{}', '')) > 200 then raise exception 'TOO_LONG'; end if;
  insert into public.everwalk_settings(key, value, updated_at, updated_by) values (p_key, p_value, now(), auth.uid())
    on conflict (key) do update set value = excluded.value, updated_at = now(), updated_by = auth.uid();
  perform public.datasmith_audit_write('everwalk_setting', p_key, jsonb_build_object('value', p_value));
  return 'ok';
end $f$;

revoke all on function public.everwalk_admin_list(), public.everwalk_admin_set_hidden(uuid, boolean, text), public.everwalk_admin_setting(text, jsonb) from public, anon;
grant execute on function public.everwalk_admin_list(), public.everwalk_admin_set_hidden(uuid, boolean, text), public.everwalk_admin_setting(text, jsonb) to authenticated;
commit;
