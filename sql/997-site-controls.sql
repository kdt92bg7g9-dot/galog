-- =====================================================================
-- DATASMITH v2.35.0 — 997-site-controls.sql  (선택 · 홈페이지 조건 설정)
-- 최고관리자가 서비스(Asset·Pet·CV) 이용 / 신규 회원가입을 막고 풀 수 있게 하는 설정 저장소.
-- · 실행 위치: Supabase SQL Editor (전체 실행, 재실행 안전)
-- · 새 테이블 1개 + 함수 2개만 추가합니다. 기존 테이블·데이터·RLS·인증은 건드리지 않습니다.
-- · 이 SQL 을 실행하지 않으면 화면의 「홈페이지 조건 설정」이 저장되지 않고, 아무도 차단되지 않습니다(기존과 동일).
-- · 되돌리기: 맨 아래 [ROLLBACK] 블록 또는 sql/997-site-controls-rollback.sql
-- =====================================================================

create table if not exists public.site_controls(
  key        text primary key,
  blocked    boolean not null default false,
  reason     text not null default '',
  updated_at timestamptz not null default now(),
  updated_by uuid
);
alter table public.site_controls enable row level security;
-- 정책을 일부러 두지 않음 → 테이블 직접 읽기·쓰기는 모두 막히고 아래 함수로만 접근

-- 읽기: 누구나(가입 화면은 로그인 전이므로 anon 허용). 차단 여부와 사유만 반환
create or replace function public.site_controls_get()
returns jsonb language sql stable security definer set search_path = public as
$$ select coalesce(jsonb_agg(jsonb_build_object('key', key, 'blocked', blocked, 'reason', reason)), '[]'::jsonb) from public.site_controls $$;
grant execute on function public.site_controls_get() to anon, authenticated;

-- 쓰기: 최고관리자(super_admin)만
create or replace function public.site_control_set(p_key text, p_blocked boolean, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.livera_is_super_admin() then raise exception 'SUPER_ADMIN_ONLY'; end if;
  if p_key not in ('svc:livfolio','svc:moapet','svc:resume','signup') then raise exception 'UNKNOWN_KEY'; end if;
  if p_blocked and length(trim(coalesce(p_reason,''))) = 0 then raise exception 'REASON_REQUIRED'; end if;
  insert into public.site_controls(key, blocked, reason, updated_at, updated_by)
  values (p_key, p_blocked, left(trim(coalesce(p_reason,'')), 500), now(), auth.uid())
  on conflict (key) do update
    set blocked = excluded.blocked, reason = excluded.reason, updated_at = now(), updated_by = auth.uid();
end $$;
revoke all on function public.site_control_set(text, boolean, text) from public, anon;
grant execute on function public.site_control_set(text, boolean, text) to authenticated;

-- ---------------------------------------------------------------------
-- [ROLLBACK] 되돌릴 때만 실행 (설정 데이터도 함께 삭제됩니다)
-- drop function if exists public.site_control_set(text, boolean, text);
-- drop function if exists public.site_controls_get();
-- drop table if exists public.site_controls;
-- ---------------------------------------------------------------------
