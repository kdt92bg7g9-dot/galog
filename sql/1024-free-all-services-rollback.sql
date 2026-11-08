-- 1024 되돌리기: Free 무료 이용을 "서비스 1개 선택" 방식(1020 버전)으로 되돌립니다. 이미 부여된 7일 권한은 그대로 두며 만료되면 사라집니다.
drop function if exists public.start_free_trial(text);
create or replace function public.start_free_trial(p_service text)
returns json language plpgsql security invoker set search_path = public as $$
declare
  uid uuid := auth.uid();
  exp timestamptz;
begin
  if uid is null then raise exception 'LOGIN_REQUIRED'; end if;
  if not (p_service = any(public.counted_services())) then
    raise exception 'INVALID_SERVICE';
  end if;
  if exists (select 1 from public.livera_memberships m
             where m.user_id = uid and m.tier in ('plus','premium','elite','master')
               and m.status in ('active','grandfathered')) then
    raise exception 'MEMBERSHIP_EXISTS';
  end if;
  if exists (select 1 from public.livera_free_used f where f.user_id = uid) then
    raise exception 'FREE_ALREADY_USED';
  end if;
  insert into public.livera_free_used(user_id) values (uid);
  insert into public.livera_entitlements(user_id, service_key, source, expires_at)
  values (uid, p_service, 'free7', now() + interval '7 days')
  on conflict (user_id, service_key) do update
    set source = 'free7', expires_at = now() + interval '7 days'
    where public.livera_entitlements.source = 'free7';
  insert into public.livera_memberships(user_id, tier, status)
  values (uid, 'free', 'active')
  on conflict (user_id) do update set tier = 'free', updated_at = now()
    where public.livera_memberships.tier = 'free';
  select expires_at into exp from public.livera_entitlements
  where user_id = uid and service_key = p_service;
  return json_build_object('service_key', p_service, 'expires_at', exp);
end $$;
revoke all on function public.start_free_trial(text) from public;
grant execute on function public.start_free_trial(text) to authenticated;
