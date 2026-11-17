-- 1192 · 계획서(Project) 서버 잠금 (2026-11-17 대표 지시 「project는 무료 체험 이후에 사용 불가」)
--   · 지금까지는 화면에서만 막았습니다(v3.53.81). 이 파일은 서버에서도 막습니다.
--   · 기준: 다른 서비스 가운데 하나라도 쓸 수 있는 회원(7일 무료 체험 중 · 플랜 이용 중)만 계획서 기록을 읽고 씁니다.
--     서버 권한 표(datasmith_services)에 project 가 없어, 「쓸 수 있는 서비스가 하나라도 있는가」로 판정합니다.
--   · 기록은 지우거나 바꾸지 않습니다. 체험이 끝난 회원의 계획은 그대로 보관되고, 플랜을 이용하면 다시 보입니다.
--   · 방식: 기존 규칙은 그대로 두고, 「제한(restrictive)」 규칙을 한 겹 더합니다 — 기존 규칙을 통과해도 이 조건이 거짓이면 막힙니다.
--   · 함께 계획하기 멤버 표(ds_proj_members)는 규칙 없이 서버 함수로만 다루므로 손대지 않습니다(계획 본문·항목이 막히면 내용은 볼 수 없음).
--   · 되돌리기: 1192-project-plan-lock-rollback.sql
create or replace function public.ds_proj_allowed() returns boolean
language sql stable set search_path = public as $$
  select exists (select 1 from public.datasmith_services s where s.active and public.has_service_access(s.key));
$$;
revoke all on function public.ds_proj_allowed() from public;
grant execute on function public.ds_proj_allowed() to authenticated;

drop policy if exists ds_proj_plan_lock on public.ds_proj;
create policy ds_proj_plan_lock on public.ds_proj as restrictive for all to authenticated
  using (public.ds_proj_allowed()) with check (public.ds_proj_allowed());
drop policy if exists ds_proj_items_plan_lock on public.ds_proj_items;
create policy ds_proj_items_plan_lock on public.ds_proj_items as restrictive for all to authenticated
  using (public.ds_proj_allowed()) with check (public.ds_proj_allowed());
