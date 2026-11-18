-- ============================================================
-- [1205] 플랜 · 7일 체험 · 이용 코드 종료 — 로그인한 회원은 제공 중인 모든 서비스를 이용 (2026-11-19 대표 결정 「전부 없앰 · 지금 바로」)
--   · 권한을 판정하는 함수 has_service_access 하나만 바꿉니다. 표 · 이용자 기록 · 저장된 플랜/코드 기록은 건드리지 않습니다.
--   · 바뀌는 점: 로그인한 회원이면, 켜져 있는(active) 서비스는 모두 이용할 수 있다고 답합니다.
--     (예전: 최고 등급이거나, 그 서비스의 이용 권한이 남아 있을 때만)
--   · my_service_access 는 이 함수를 그대로 쓰므로 따로 고치지 않습니다.
--   · 되돌리기: 1205-open-all-services-rollback.sql
-- ============================================================
create or replace function public.has_service_access(p_service text)
 returns boolean
 language plpgsql
 stable
 set search_path to 'public'
as $function$
begin
  p_service := public.ds_svc_norm(p_service);
  if not exists (select 1 from public.datasmith_services where key = p_service and active) then return false; end if;
  return auth.uid() is not null;
end $function$;
