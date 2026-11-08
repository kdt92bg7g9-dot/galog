-- =====================================================================
-- DATASMITH v2.63.0 — 1024-free-all-services.sql  (선택 · 실행해야 새 Free 규칙이 적용됩니다)
-- Free 무료 이용: "서비스 1개 선택"이 아니라 Business 를 제외한 모든 서비스를 7일 동안 이용하도록 바꿉니다.
--  · 대상 서비스 = counted_services() (Asset·Pet·CV·Workout… 앞으로 추가되는 서비스도 자동 포함, Business 제외)
--  · 계정당 1회·유료 멤버십 보유 시 불가 등 기존 규칙은 그대로
--  · 이미 무료 이용을 쓴 계정은 바뀌지 않습니다(계정당 1회)
--  · 프런트 호환: p_service 는 이제 무시됩니다(없어도 됨)
-- 실행: Supabase SQL Editor 에서 전체 실행(재실행 안전). 되돌리기: sql/1024-free-all-services-rollback.sql
-- 선행: 1020 이 먼저 실행되어 있어야 합니다.
-- =====================================================================
drop function if exists public.start_free_trial(text);
create or replace function public.start_free_trial(p_service text default null)
returns json language plpgsql security invoker set search_path = public as $$
declare
  uid uuid := auth.uid();
  exp timestamptz := now() + interval '7 days';
  svcs text[] := public.counted_services();
  s text;
begin
  if uid is null then raise exception 'LOGIN_REQUIRED'; end if;
  if svcs is null or array_length(svcs, 1) is null then raise exception 'INVALID_SERVICE'; end if;
  if exists (select 1 from public.livera_memberships m
             where m.user_id = uid and m.tier in ('plus','premium','elite','master')
               and m.status in ('active','grandfathered')) then
    raise exception 'MEMBERSHIP_EXISTS';
  end if;
  if exists (select 1 from public.livera_free_used f where f.user_id = uid) then
    raise exception 'FREE_ALREADY_USED';
  end if;
  insert into public.livera_free_used(user_id) values (uid);
  foreach s in array svcs loop
    insert into public.livera_entitlements(user_id, service_key, source, expires_at)
    values (uid, s, 'free7', exp)
    on conflict (user_id, service_key) do update
      set source = 'free7', expires_at = exp
      where public.livera_entitlements.source = 'free7';
  end loop;
  insert into public.livera_memberships(user_id, tier, status)
  values (uid, 'free', 'active')
  on conflict (user_id) do update set tier = 'free', updated_at = now()
    where public.livera_memberships.tier = 'free';
  return json_build_object('services', to_json(svcs), 'expires_at', exp);
end $$;
revoke all on function public.start_free_trial(text) from public;
grant execute on function public.start_free_trial(text) to authenticated;
