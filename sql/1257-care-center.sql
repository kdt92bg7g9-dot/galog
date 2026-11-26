-- 1257 케어센터 전용관(준비 중) — 2026-11-27 대표 지시 「기능은 만들어 두되 이용자에게는 접근 권한 없음 · 등록은 팀에 문의 · 최고관리자가 권한 설정」.
-- 실행은 대표 「실행해」 뒤에만(아직 실행하지 않음). 되돌리기: sql/1257-care-center-rollback.sql
--   · 케어센터는 아이 · 반려동물 · 부모님 가운데 하나 이상을 돌보는 전문 기관(kinds). 사람마다 · 종류마다 보기 · 등록 · 수정 권한.
--   · 센터 상태는 'ready'(준비 중)만 둡니다 — 이용자에게 열지 않습니다. 열려면 처리방침 · 약관(기관용 조건 · 위탁) 먼저, 그다음 새 SQL 로 'open' 을 더합니다.
--   · 준비 중인 동안 실제로 쓸 수 있는 사람은 권한을 받은 시험 계정(ds_early_tester())뿐입니다 — 내부 시험용.
--   · 표는 직접 읽고 쓰지 못하고(권한 없음) 아래 함수로만. 권한 설정은 최고관리자(datasmith_is_super_admin)만.
--   · 기록이 있는 센터는 지우지 못합니다(HAS_DATA) — 이용자 기록을 지우지 않기 위해.
begin;

create table if not exists public.ds_care_centers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 60),
  kinds text[] not null check (cardinality(kinds) > 0 and kinds <@ array['baby','pet','parent']),
  status text not null default 'ready' check (status in ('ready')),
  memo text check (memo is null or length(memo) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.ds_care_center_staff (
  center_id uuid not null references public.ds_care_centers(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('baby','pet','parent')),
  can_view boolean not null default true,
  can_add boolean not null default false,
  can_edit boolean not null default false,
  granted_by uuid,
  updated_at timestamptz not null default now(),
  primary key (center_id, user_id, kind)
);
create table if not exists public.ds_care_center_people (
  id uuid primary key default gen_random_uuid(),
  center_id uuid not null references public.ds_care_centers(id) on delete cascade,
  kind text not null check (kind in ('baby','pet','parent')),
  name text not null check (length(name) between 1 and 40),
  note text check (note is null or length(note) <= 200),
  created_by uuid, updated_by uuid,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.ds_care_center_logs (
  id uuid primary key default gen_random_uuid(),
  center_id uuid not null references public.ds_care_centers(id) on delete cascade,
  person_id uuid not null references public.ds_care_center_people(id) on delete cascade,
  d date not null,
  k text not null check (k in ('meal','play','med','health','note')),
  body text check (body is null or length(body) <= 500),
  created_by uuid, updated_by uuid,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists ds_care_center_logs_cd on public.ds_care_center_logs(center_id, d);
alter table public.ds_care_centers enable row level security;
alter table public.ds_care_center_staff enable row level security;
alter table public.ds_care_center_people enable row level security;
alter table public.ds_care_center_logs enable row level security;
revoke all on public.ds_care_centers, public.ds_care_center_staff, public.ds_care_center_people, public.ds_care_center_logs from anon, authenticated;

-- 권한 확인: need = 'v'(보기) · 'a'(등록) · 'e'(수정)
create or replace function public._ds_care_ok(p_center uuid, p_kind text, p_need text)
 returns boolean language sql stable security definer set search_path to 'public' as $$
  select exists (select 1 from public.ds_care_center_staff s join public.ds_care_centers c on c.id = s.center_id
    where s.center_id = p_center and s.user_id = auth.uid() and s.kind = p_kind and p_kind = any (c.kinds)
      and public.ds_early_tester()   -- 준비 중: 시험 계정만. 열 때 「c.status = 'open' or」 를 더합니다(새 SQL)
      and case p_need when 'v' then s.can_view when 'a' then s.can_add when 'e' then s.can_edit else false end);
$$;
revoke all on function public._ds_care_ok(uuid, text, text) from public, anon;

-- 내 케어센터 권한(화면 문지기). 권한이 없으면 빈 목록.
create or replace function public.ds_care_me()
 returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'kinds', c.kinds, 'status', c.status, 'usable', public.ds_early_tester(),
           'perms', (select jsonb_object_agg(s.kind, jsonb_build_object('v', s.can_view, 'a', s.can_add, 'e', s.can_edit))
                       from public.ds_care_center_staff s where s.center_id = c.id and s.user_id = auth.uid() and s.kind = any (c.kinds)))
         order by c.name), '[]'::jsonb)
    from public.ds_care_centers c
   where auth.uid() is not null and exists (select 1 from public.ds_care_center_staff s where s.center_id = c.id and s.user_id = auth.uid());
$$;

create or replace function public.ds_care_people(p_center uuid, p_kind text)
 returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public._ds_care_ok(p_center, p_kind, 'v') then raise exception 'FORBIDDEN'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'note', note) order by name) from public.ds_care_center_people where center_id = p_center and kind = p_kind), '[]'::jsonb);
end $$;

create or replace function public.ds_care_person_save(p_center uuid, p_kind text, p_id uuid, p_name text, p_note text)
 returns uuid language plpgsql security definer set search_path to 'public' as $$
declare rid uuid;
begin
  p_name := btrim(coalesce(p_name, '')); if length(p_name) < 1 or length(p_name) > 40 then raise exception 'INVALID_NAME'; end if;
  if p_id is null then
    if not public._ds_care_ok(p_center, p_kind, 'a') then raise exception 'FORBIDDEN'; end if;
    insert into public.ds_care_center_people(center_id, kind, name, note, created_by, updated_by) values (p_center, p_kind, p_name, nullif(left(p_note, 200), ''), auth.uid(), auth.uid()) returning id into rid;
  else
    if not public._ds_care_ok(p_center, p_kind, 'e') then raise exception 'FORBIDDEN'; end if;
    update public.ds_care_center_people set name = p_name, note = nullif(left(p_note, 200), ''), updated_by = auth.uid(), updated_at = now()
     where id = p_id and center_id = p_center and kind = p_kind returning id into rid;
    if rid is null then raise exception 'NOT_FOUND'; end if;
  end if;
  return rid;
end $$;

create or replace function public.ds_care_logs(p_center uuid, p_kind text, p_day date)
 returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public._ds_care_ok(p_center, p_kind, 'v') then raise exception 'FORBIDDEN'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'person_id', l.person_id, 'd', l.d, 'k', l.k, 'body', l.body, 'at', l.created_at) order by l.created_at)
    from public.ds_care_center_logs l join public.ds_care_center_people p on p.id = l.person_id
   where l.center_id = p_center and p.kind = p_kind and l.d = p_day), '[]'::jsonb);
end $$;

create or replace function public.ds_care_log_save(p_center uuid, p_id uuid, p_person uuid, p_d date, p_k text, p_body text)
 returns uuid language plpgsql security definer set search_path to 'public' as $$
declare pk text; rid uuid;
begin
  select kind into pk from public.ds_care_center_people where id = p_person and center_id = p_center;
  if pk is null then raise exception 'NOT_FOUND'; end if;
  if p_k not in ('meal','play','med','health','note') then raise exception 'INVALID_KIND'; end if;
  if p_id is null then
    if not public._ds_care_ok(p_center, pk, 'a') then raise exception 'FORBIDDEN'; end if;
    insert into public.ds_care_center_logs(center_id, person_id, d, k, body, created_by, updated_by) values (p_center, p_person, p_d, p_k, nullif(left(p_body, 500), ''), auth.uid(), auth.uid()) returning id into rid;
  else
    if not public._ds_care_ok(p_center, pk, 'e') then raise exception 'FORBIDDEN'; end if;
    update public.ds_care_center_logs set d = p_d, k = p_k, body = nullif(left(p_body, 500), ''), updated_by = auth.uid(), updated_at = now()
     where id = p_id and center_id = p_center and person_id = p_person returning id into rid;
    if rid is null then raise exception 'NOT_FOUND'; end if;
  end if;
  return rid;
end $$;

create or replace function public.ds_care_log_delete(p_center uuid, p_id uuid)
 returns void language plpgsql security definer set search_path to 'public' as $$
declare pk text;
begin
  select p.kind into pk from public.ds_care_center_logs l join public.ds_care_center_people p on p.id = l.person_id where l.id = p_id and l.center_id = p_center;
  if pk is null then raise exception 'NOT_FOUND'; end if;
  if not public._ds_care_ok(p_center, pk, 'e') then raise exception 'FORBIDDEN'; end if;
  delete from public.ds_care_center_logs where id = p_id and center_id = p_center;
end $$;

-- ---------- 최고관리자: 센터 · 권한 설정 ----------
create or replace function public.admin_care_centers()
 returns jsonb language plpgsql stable security definer set search_path to 'public', 'auth' as $$
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'kinds', c.kinds, 'status', c.status, 'memo', c.memo, 'created_at', c.created_at,
      'people', (select count(*) from public.ds_care_center_people p where p.center_id = c.id),
      'staff', coalesce((select jsonb_agg(jsonb_build_object('user_id', s.user_id, 'email', u.email, 'kind', s.kind, 'v', s.can_view, 'a', s.can_add, 'e', s.can_edit, 'updated_at', s.updated_at) order by u.email, s.kind)
                 from public.ds_care_center_staff s join auth.users u on u.id = s.user_id where s.center_id = c.id), '[]'::jsonb)) order by c.created_at desc)
    from public.ds_care_centers c), '[]'::jsonb);
end $$;

create or replace function public.admin_care_center_save(p_id uuid, p_name text, p_kinds text[], p_memo text)
 returns uuid language plpgsql security definer set search_path to 'public' as $$
declare rid uuid;
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  p_name := btrim(coalesce(p_name, '')); if length(p_name) < 1 or length(p_name) > 60 then raise exception 'INVALID_NAME'; end if;
  if p_kinds is null or cardinality(p_kinds) = 0 or not (p_kinds <@ array['baby','pet','parent']) then raise exception 'INVALID_KINDS'; end if;
  if p_id is null then
    insert into public.ds_care_centers(name, kinds, memo) values (p_name, p_kinds, nullif(left(p_memo, 300), '')) returning id into rid;
  else
    update public.ds_care_centers set name = p_name, kinds = p_kinds, memo = nullif(left(p_memo, 300), ''), updated_at = now() where id = p_id returning id into rid;
    if rid is null then raise exception 'NOT_FOUND'; end if;
    delete from public.ds_care_center_staff where center_id = p_id and not (kind = any (p_kinds));   -- 빠진 종류의 권한만 거둠(기록은 그대로)
  end if;
  return rid;
end $$;

create or replace function public.admin_care_center_delete(p_id uuid)
 returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  if exists (select 1 from public.ds_care_center_people where center_id = p_id) then raise exception 'HAS_DATA'; end if;
  delete from public.ds_care_centers where id = p_id;
end $$;

-- 권한 주기 · 바꾸기 · 거두기(세 칸 모두 끄면 거둠). 대상은 가입한 회원의 이메일.
create or replace function public.admin_care_staff_set(p_center uuid, p_email text, p_kind text, p_view boolean, p_add boolean, p_edit boolean)
 returns jsonb language plpgsql security definer set search_path to 'public', 'auth' as $$
declare uid uuid; ks text[];
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  select kinds into ks from public.ds_care_centers where id = p_center; if ks is null then raise exception 'NOT_FOUND'; end if;
  if not (p_kind = any (ks)) then raise exception 'INVALID_KIND'; end if;
  select id into uid from auth.users where lower(email) = lower(btrim(coalesce(p_email, ''))) limit 1;
  if uid is null then raise exception 'NO_USER'; end if;
  if not (coalesce(p_view, false) or coalesce(p_add, false) or coalesce(p_edit, false)) then
    delete from public.ds_care_center_staff where center_id = p_center and user_id = uid and kind = p_kind;
    return jsonb_build_object('ok', true, 'removed', true);
  end if;
  insert into public.ds_care_center_staff(center_id, user_id, kind, can_view, can_add, can_edit, granted_by)
  values (p_center, uid, p_kind, coalesce(p_view, false) or coalesce(p_add, false) or coalesce(p_edit, false), coalesce(p_add, false), coalesce(p_edit, false), auth.uid())
  on conflict (center_id, user_id, kind) do update set can_view = excluded.can_view, can_add = excluded.can_add, can_edit = excluded.can_edit, granted_by = auth.uid(), updated_at = now();
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.ds_care_me(), public.ds_care_people(uuid, text), public.ds_care_person_save(uuid, text, uuid, text, text), public.ds_care_logs(uuid, text, date),
  public.ds_care_log_save(uuid, uuid, uuid, date, text, text), public.ds_care_log_delete(uuid, uuid), public.admin_care_centers(), public.admin_care_center_save(uuid, text, text[], text),
  public.admin_care_center_delete(uuid), public.admin_care_staff_set(uuid, text, text, boolean, boolean, boolean) from public, anon;
grant execute on function public.ds_care_me(), public.ds_care_people(uuid, text), public.ds_care_person_save(uuid, text, uuid, text, text), public.ds_care_logs(uuid, text, date),
  public.ds_care_log_save(uuid, uuid, uuid, date, text, text), public.ds_care_log_delete(uuid, uuid), public.admin_care_centers(), public.admin_care_center_save(uuid, text, text[], text),
  public.admin_care_center_delete(uuid), public.admin_care_staff_set(uuid, text, text, boolean, boolean, boolean) to authenticated;

commit;
