-- =====================================================================
-- DATASMITH v2.35.0 — 998-signup-guard.sql  (선택 · 서버에서도 신규 가입 차단)
-- 선행: 997-site-controls.sql 실행 후 사용
-- · 화면(가입 탭·구글 가입 버튼)은 997 만으로도 막힙니다. 이 SQL 은 화면을 거치지 않는 가입 시도까지 서버에서 막는 보조 장치입니다.
-- · 「신규 가입 차단」이 켜져 있을 때만 새 계정 생성을 거절합니다. 기존 계정의 로그인·사용에는 영향이 없습니다.
-- · 설정을 읽지 못하는 등 오류가 나면 가입을 막지 않고 통과시킵니다(안전 우선).
-- · 되돌리기: 맨 아래 [ROLLBACK] 또는 sql/998-signup-guard-rollback.sql
-- =====================================================================
create or replace function public.site_controls_signup_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare b boolean;
begin
  begin
    select blocked into b from public.site_controls where key = 'signup';
  exception when others then
    return new;
  end;
  if coalesce(b, false) then raise exception 'SIGNUP_CLOSED'; end if;
  return new;
end $$;

drop trigger if exists site_controls_signup_guard on auth.users;
create trigger site_controls_signup_guard
  before insert on auth.users
  for each row execute function public.site_controls_signup_guard();

-- ---------------------------------------------------------------------
-- [ROLLBACK]
-- drop trigger if exists site_controls_signup_guard on auth.users;
-- drop function if exists public.site_controls_signup_guard();
-- ---------------------------------------------------------------------
