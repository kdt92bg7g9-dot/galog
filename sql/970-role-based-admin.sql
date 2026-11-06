-- =====================================================================
-- DATASMITH v2.16.0 — 970-role-based-admin.sql
-- 관리자 판별 이메일 하드코딩 제거 → DB 권한(role) 기반 전환 + 홈페이지 공지 시스템
-- · 실행 위치: Supabase SQL Editor (전체 실행, 재실행 안전/idempotent)
-- · 기존 테이블·데이터·인증 구조는 변경하지 않습니다 (추가만 함).
-- · 이메일('itsgibum@gmail.com')은 [6] 초기 시드에서 딱 한 번만 사용됩니다.
--   실행 로직은 전부 role 기반이며, 이메일로 권한을 판단하지 않습니다.
-- =====================================================================

-- [1] 사용자 권한 테이블 -------------------------------------------------
-- role: user(일반) / admin(관리자) / super_admin(최고관리자)
create table if not exists public.user_roles(
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null unique references auth.users(id) on delete cascade,
  role       text not null default 'user' check (role in ('user','admin','super_admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.user_roles enable row level security;
grant select on public.user_roles to anon, authenticated;
-- 쓰기 정책은 의도적으로 두지 않음 — 권한 변경은 [5] RPC(livera_grant_role)로만 가능

-- [2] 권한 헬퍼 (security definer — RLS 재귀 방지) ------------------------
create or replace function public.livera_is_super_admin()
returns boolean language sql stable security definer set search_path = public as
$$ select exists(select 1 from public.user_roles ur where ur.user_id = auth.uid() and ur.role = 'super_admin') $$;

create or replace function public.livera_is_admin()
returns boolean language sql stable security definer set search_path = public as
$$ select exists(select 1 from public.user_roles ur where ur.user_id = auth.uid() and ur.role in ('admin','super_admin')) $$;

create or replace function public.livera_my_role()
returns text language sql stable security definer set search_path = public as
$$ select (select ur.role from public.user_roles ur where ur.user_id = auth.uid()) $$;
grant execute on function public.livera_my_role() to anon, authenticated;

-- user_roles 읽기 정책 (헬퍼 함수가 필요하므로 [2] 이후 생성)
drop policy if exists "user_roles read" on public.user_roles;
create policy "user_roles read" on public.user_roles
  for select using (user_id = auth.uid() or public.livera_is_super_admin());

-- [3] 기존 이메일 기반 관리자 함수 전환 -----------------------------------
-- · public.livera_is_admin() : Redeem Code·멤버십 RLS/RPC 전반이 호출 — 본문만 교체하면 전체가 자동 전환
-- · resume_archive.is_admin() : 이력서 스키마 RLS가 호출
create or replace function resume_archive.is_admin()
returns boolean language sql stable security definer set search_path = public as
$$ select exists(select 1 from public.user_roles ur where ur.user_id = auth.uid() and ur.role in ('admin','super_admin')) $$;

-- 이메일 직접 비교 정책/함수 → role 기반으로 교체
drop policy if exists sr_admin on resume_archive.signup_requests;
create policy sr_admin on resume_archive.signup_requests for all to authenticated
  using (resume_archive.is_admin())
  with check (resume_archive.is_admin());

create or replace function resume_archive.revoke_invite(p_id uuid)
returns void language plpgsql security definer set search_path = resume_archive, public as $$
begin
  if not resume_archive.is_admin() then raise exception 'ADMIN_ONLY'; end if;
  update resume_archive.signup_requests
     set status = 'rejected', invite_token = null, used_at = coalesce(used_at, now())
   where id = p_id;
end $$;
grant execute on function resume_archive.revoke_invite(uuid) to authenticated;

-- [4] 홈페이지 공지 (announcements) --------------------------------------
-- · 익명/회원 누구나 "활성" 공지를 읽을 수 있고, 쓰기는 super_admin만 가능(서버 RLS 강제)
create table if not exists public.announcements(
  id           uuid primary key default gen_random_uuid(),
  title        text not null,
  message      text not null,
  is_active    boolean not null default true,
  published_at timestamptz,
  created_by   uuid references auth.users(id),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists announcements_pub_idx on public.announcements (published_at desc);
alter table public.announcements enable row level security;
grant select on public.announcements to anon, authenticated;
grant insert, update, delete on public.announcements to authenticated;

drop policy if exists "announcements read" on public.announcements;
create policy "announcements read" on public.announcements
  for select using (is_active = true or public.livera_is_super_admin());
drop policy if exists "announcements write" on public.announcements;
create policy "announcements write" on public.announcements
  for insert to authenticated with check (public.livera_is_super_admin());
drop policy if exists "announcements update" on public.announcements;
create policy "announcements update" on public.announcements
  for update to authenticated using (public.livera_is_super_admin()) with check (public.livera_is_super_admin());
drop policy if exists "announcements delete" on public.announcements
;
create policy "announcements delete" on public.announcements
  for delete to authenticated using (public.livera_is_super_admin());

-- [5] 권한 관리 RPC (최고관리자 전용) -------------------------------------
create or replace function public.admin_list_roles()
returns json language plpgsql stable security definer set search_path = public as $$
begin
  if not public.livera_is_super_admin() then raise exception 'SUPER_ADMIN_ONLY'; end if;
  return (select coalesce(json_agg(json_build_object('user_id', r.user_id, 'role', r.role, 'email', u.email) order by u.email), '[]'::json)
            from public.user_roles r left join auth.users u on u.id = r.user_id);
end $$;
grant execute on function public.admin_list_roles() to authenticated;

create or replace function public.livera_grant_role(p_user_id uuid, p_role text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.livera_is_super_admin() then raise exception 'SUPER_ADMIN_ONLY'; end if;
  if p_role not in ('user','admin','super_admin') then raise exception 'INVALID_ROLE'; end if;
  if p_user_id = auth.uid() and p_role <> 'super_admin' then
    raise exception 'CANNOT_DEMOTE_SELF';   -- 자기 자신의 최고관리자 권한 실수 제거 방지
  end if;
  insert into public.user_roles(user_id, role) values (p_user_id, p_role)
    on conflict (user_id) do update set role = excluded.role, updated_at = now();
end $$;
grant execute on function public.livera_grant_role(uuid, text) to authenticated;

-- [6] 초기 시드 — 기존 관리자 계정에 super_admin 부여 (이메일은 여기 한 번만) ----
-- · 재실행해도 기존 권한을 덮어쓰지 않습니다(on conflict do nothing).
-- · 이후 권한 변경은 [회원 권한 관리]의 시스템 권한 UI 또는 livera_grant_role RPC로 수행합니다.
insert into public.user_roles(user_id, role)
select id, 'super_admin' from auth.users where lower(email) = 'itsgibum@gmail.com'
on conflict (user_id) do nothing;
