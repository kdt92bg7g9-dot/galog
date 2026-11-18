-- ============================================================
-- [1205 되돌리기] has_service_access 를 1205 실행 전 내용으로 (플랜 등급 · 이용 권한으로 판정)
-- ============================================================
create or replace function public.has_service_access(p_service text)
 returns boolean
 language plpgsql
 stable
 set search_path to 'public'
as $function$
declare m public.datasmith_memberships%rowtype;
begin
  p_service := public.ds_svc_norm(p_service);
  if not exists (select 1 from public.datasmith_services where key = p_service and active) then return false; end if;
  select * into m from public.datasmith_memberships where user_id = auth.uid();
  if found and m.status in ('active','grandfathered') then
    if m.tier = 'super' then return true; end if;
    if m.tier = 'master' and p_service <> 'business' then return true; end if;
  end if;
  return exists (
    select 1 from public.datasmith_entitlements e
    where e.user_id = auth.uid()
      and e.service_key = p_service
      and (e.expires_at is null or e.expires_at > now())
  );
end $function$;
