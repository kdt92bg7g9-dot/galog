-- [1033 롤백] Super 지정 회원을 Master 로 바꾸고 Super 허용을 제거합니다(서비스 권한 행은 그대로 유지).
update public.livera_memberships set tier = 'master' where tier = 'super';
alter table public.livera_memberships drop constraint if exists livera_memberships_tier_chk;
alter table public.livera_memberships add constraint livera_memberships_tier_chk
  check (tier in ('free','plus','premium','elite','business','master'));
do $$
declare d text;
begin
  d := pg_get_functiondef('public.admin_set_membership(uuid,text,text[],timestamptz,text,text)'::regprocedure);
  if position('DS_SUPER' in d) > 0 then
    d := replace(d, '''business'',''master'',''super'')', '''business'',''master'')');
    d := replace(d, E'if p_tier = ''super'' then -- DS_SUPER\n    svc := allsvc || array[''business''];\n  elsif p_tier = ''master'' then', 'if p_tier = ''master'' then');
    execute d;
  end if;
  d := pg_get_functiondef('public.redeem_code(text,text[])'::regprocedure);
  if position('DS_SUPER' in d) > 0 then
    d := replace(d, E'set tier = case when public.livera_memberships.tier = ''super'' then ''super'' -- DS_SUPER', 'set tier = case');
    execute d;
  end if;
  d := pg_get_functiondef('public.start_free_trial(text)'::regprocedure);
  if position('DS_SUPER' in d) > 0 then
    d := replace(d, '''elite'',''master'',''super'') -- DS_SUPER' || E'\n', '''elite'',''master'')');
    execute d;
  end if;
end $$;
create or replace function public.has_service_access(p_service text)
returns boolean language plpgsql stable security invoker set search_path = public as $$
declare m public.livera_memberships%rowtype;
begin
  if not exists (select 1 from public.livera_services where key = p_service and active) then return false; end if;
  select * into m from public.livera_memberships where user_id = auth.uid();
  if found and m.tier = 'master' and m.status in ('active','grandfathered') and p_service <> 'business' then return true; end if;
  return exists (select 1 from public.livera_entitlements e where e.user_id = auth.uid() and e.service_key = p_service and (e.expires_at is null or e.expires_at > now()));
end $$;
