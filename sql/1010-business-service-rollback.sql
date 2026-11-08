-- =====================================================================
-- DATASMITH v2.39.0 — 1010-business-service-rollback.sql
-- Business 서비스 추가(1010)를 되돌립니다. 함수를 이전 버전으로 되돌리고 제약을 원래 범위로 복원합니다.
-- ※ 이미 business 등급·권한·코드 행이 있으면 제약 복원이 실패합니다. 그 경우 아래 3줄의 delete 주석을 풀어 먼저 실행하세요(되돌릴 수 없음).
-- =====================================================================
-- delete from public.livera_entitlements where service_key = 'business';
-- update public.livera_memberships set tier = 'free' where tier = 'business';
-- delete from public.livera_redeem_codes where tier = 'business';

create or replace function public.has_service_access(p_service text)
returns boolean language plpgsql stable security invoker set search_path = public as $$
declare m public.livera_memberships%rowtype;
begin
  if p_service not in ('livfolio','moapet','resume') then return false; end if;
  select * into m from public.livera_memberships where user_id = auth.uid();
  if found and m.tier = 'elite' and m.status in ('active','grandfathered') then
    return true;
  end if;
  return exists (
    select 1 from public.livera_entitlements e
    where e.user_id = auth.uid()
      and e.service_key = p_service
      and (e.expires_at is null or e.expires_at > now())
  );
end $$;

create or replace function public.redeem_code(p_code text, p_services text[])
returns json language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  c   public.livera_redeem_codes%rowtype;
  svc text[] := '{}';
  s   text;
  exp timestamptz;
  need int;
  have int;
begin
  if uid is null then raise exception 'LOGIN_REQUIRED'; end if;
  if p_code is null or length(btrim(p_code)) < 8 then raise exception 'CODE_INVALID'; end if;

  -- 원자성: 행 잠금 후 모든 조건 판정 → 동시 사용 초과 방지
  select * into c from public.livera_redeem_codes
  where code = upper(btrim(p_code)) for update;
  if not found then raise exception 'CODE_INVALID'; end if;
  if c.status <> 'active' then raise exception 'CODE_INVALID'; end if;
  if c.expires_at is not null and c.expires_at < now() then raise exception 'CODE_EXPIRED'; end if;
  if c.used_count >= c.max_uses then raise exception 'CODE_USED_UP'; end if;
  if exists (select 1 from public.livera_redeem_uses u
             where u.code_id = c.id and u.user_id = uid) then
    raise exception 'CODE_ALREADY_USED';
  end if;

  if c.tier = 'elite' then
    svc := array['livfolio','moapet','resume'];
  else
    need := case when c.tier = 'plus' then 1 else 2 end;
    if p_services is null then raise exception 'SERVICE_SELECT_REQUIRED'; end if;
    foreach s in array p_services loop
      if s not in ('livfolio','moapet','resume') then raise exception 'INVALID_SERVICE'; end if;
      if not (s = any(svc)) then svc := array_append(svc, s); end if;
    end loop;
    have := coalesce(array_length(svc, 1), 0);
    if have <> need then raise exception 'SERVICE_COUNT_%', upper(c.tier); end if;
  end if;

  update public.livera_redeem_codes set used_count = used_count + 1 where id = c.id;
  insert into public.livera_redeem_uses(code_id, user_id, tier, services)
  values (c.id, uid, c.tier, to_json(svc));

  exp := case when c.duration_days is null then null
              else now() + make_interval(days => c.duration_days) end;

  foreach s in array svc loop
    insert into public.livera_entitlements(user_id, service_key, source, expires_at)
    values (uid, s, 'membership', exp)
    on conflict (user_id, service_key) do update
      set source = 'membership',
          expires_at = case
            when public.livera_entitlements.expires_at is null then null
            when exp is null then null
            else greatest(public.livera_entitlements.expires_at, exp) end;
  end loop;

  insert into public.livera_memberships(user_id, tier, status)
  values (uid, c.tier, 'active')
  on conflict (user_id) do update
    set tier = case
          when public.livera_memberships.status = 'grandfathered' then public.livera_memberships.tier
          when public.livera_memberships.tier = 'elite' then 'elite'
          else excluded.tier end,
        status = 'active',
        updated_at = now();

  return json_build_object('tier', c.tier, 'services', to_json(svc), 'expires_at', exp);
end $$;

create or replace function public.admin_create_code(
  p_code text, p_tier text, p_max_uses int default 1,
  p_duration_days int default null, p_expires_at timestamptz default null,
  p_note text default null)
returns json language plpgsql security definer set search_path = public as $$
declare newid uuid;
begin
  if not public.livera_is_admin() then raise exception 'ADMIN_ONLY'; end if;
  if p_tier not in ('plus','premium','elite') then raise exception 'INVALID_TIER'; end if;
  if p_code is null or length(btrim(p_code)) < 12 then raise exception 'INVALID_CODE_FORMAT'; end if;
  if p_max_uses is null or p_max_uses < 1 then raise exception 'INVALID_MAX_USES'; end if;
  begin
    insert into public.livera_redeem_codes(code, tier, max_uses, duration_days, expires_at, note, created_by)
    values (upper(btrim(p_code)), p_tier, p_max_uses, p_duration_days, p_expires_at, p_note, auth.uid())
    returning id into newid;
  exception when unique_violation then
    raise exception 'DUPLICATE_CODE';
  end;
  return json_build_object('id', newid, 'code', upper(btrim(p_code)));
end $$;

create or replace function public.admin_set_membership(
  p_user uuid, p_tier text, p_services text[] default '{}',
  p_expires timestamptz default null, p_reason text default null, p_note text default null)
returns json language plpgsql security definer set search_path = public as $$
declare
  b_tier text; b_status text; b_exp timestamptz;
  b_svc text[] := '{}'; svc text[] := '{}'; s text; act text; had boolean;
begin
  if not public.livera_is_admin() then raise exception 'ADMIN_ONLY'; end if;
  if not exists (select 1 from auth.users u where u.id = p_user) then raise exception 'USER_NOT_FOUND'; end if;
  if p_tier not in ('free','plus','premium','elite') then raise exception 'INVALID_TIER'; end if;
  if p_reason is null or length(btrim(p_reason)) < 2 then raise exception 'REASON_REQUIRED'; end if;

  if p_services is not null then
    foreach s in array p_services loop
      if s not in ('livfolio','moapet','resume') then raise exception 'INVALID_SERVICE'; end if;
      if not (s = any(svc)) then svc := array_append(svc, s); end if;
    end loop;
  end if;
  if p_tier = 'elite' then svc := array['livfolio','moapet','resume']; end if;
  if p_tier = 'free'  then svc := '{}'::text[]; end if;
  select coalesce(array_agg(x order by x), '{}'::text[]) into svc from unnest(svc) x;

  select m.tier, m.status, m.current_period_end into b_tier, b_status, b_exp
    from public.livera_memberships m where m.user_id = p_user;
  had := found;
  select coalesce(array_agg(e.service_key order by e.service_key), '{}'::text[]) into b_svc
    from public.livera_entitlements e
   where e.user_id = p_user and (e.expires_at is null or e.expires_at > now());

  insert into public.livera_memberships(user_id, tier, status, source, admin_email, note, started_at)
  values (p_user, p_tier, 'active', 'admin_grant', auth.jwt()->>'email', p_note, now())
  on conflict (user_id) do update
    set tier = excluded.tier, status = 'active', source = 'admin_grant',
        admin_email = auth.jwt()->>'email', note = p_note,
        started_at = coalesce(public.livera_memberships.started_at, now()),
        updated_at = now();

  delete from public.livera_entitlements where user_id = p_user;
  foreach s in array svc loop
    insert into public.livera_entitlements(user_id, service_key, source, expires_at, admin_email, note)
    values (p_user, s, 'admin_grant', p_expires, auth.jwt()->>'email', p_note);
  end loop;

  act := case when not had then 'grant'
              when b_tier = p_tier and b_svc = svc
                   and (p_expires is null or b_exp is null or p_expires > b_exp) then 'extend'
              else 'change' end;

  insert into public.livera_admin_grants(target_user, action, before_tier, before_services, before_expires, before_status,
    after_tier, after_services, after_expires, after_status, reason, note, admin_email)
  values (p_user, act, b_tier, b_svc, b_exp, b_status, p_tier, svc, p_expires, 'active',
          btrim(p_reason), p_note, auth.jwt()->>'email');

  return json_build_object('tier', p_tier, 'services', to_json(svc), 'expires_at', p_expires, 'action', act);
end $$;

create or replace function public.redeem_code_check(p_code text, p_tier text)
returns json language plpgsql stable security definer set search_path = public as $$
declare c public.livera_redeem_codes%rowtype;
begin
  if p_tier is null or p_tier not in ('plus','premium','elite') then
    return json_build_object('ok', false, 'reason', 'TIER_MISMATCH');
  end if;
  if p_code is null or length(btrim(p_code)) < 8 then
    return json_build_object('ok', false, 'reason', 'CODE_INVALID');
  end if;
  select * into c from public.livera_redeem_codes where code = upper(btrim(p_code));
  if not found or c.status <> 'active' then
    return json_build_object('ok', false, 'reason', 'CODE_INVALID');
  end if;
  if c.expires_at is not null and c.expires_at < now() then
    return json_build_object('ok', false, 'reason', 'CODE_EXPIRED');
  end if;
  if c.used_count >= c.max_uses then
    return json_build_object('ok', false, 'reason', 'CODE_USED_UP');
  end if;
  if c.tier <> p_tier then
    return json_build_object('ok', false, 'reason', 'TIER_MISMATCH');
  end if;
  return json_build_object('ok', true);
end $$;
revoke all on function public.redeem_code_check(text, text) from public;
grant execute on function public.redeem_code_check(text, text) to anon, authenticated;

create or replace function public.my_service_access() returns table(service_key text, allowed boolean)
language sql stable security invoker set search_path = public as $$
  select s.sk, public.has_service_access(s.sk) from (values ('livfolio'),('moapet'),('resume')) as s(sk);
$$;

do $$
begin
  if to_regclass('public.site_controls') is not null then
    create or replace function public.site_control_set(p_key text, p_blocked boolean, p_reason text)
    returns void language plpgsql security definer set search_path = public as $f$
    begin
      if not public.livera_is_super_admin() then raise exception 'SUPER_ADMIN_ONLY'; end if;
      if p_key not in ('svc:livfolio','svc:moapet','svc:resume','signup') then raise exception 'UNKNOWN_KEY'; end if;
      if p_blocked and length(trim(coalesce(p_reason,''))) = 0 then raise exception 'REASON_REQUIRED'; end if;
      insert into public.site_controls(key, blocked, reason, updated_at, updated_by)
      values (p_key, p_blocked, left(trim(coalesce(p_reason,'')), 500), now(), auth.uid())
      on conflict (key) do update
        set blocked = excluded.blocked, reason = excluded.reason, updated_at = now(), updated_by = auth.uid();
    end $f$;
  end if;
end $$;

alter table public.livera_memberships  drop constraint if exists livera_memberships_tier_chk;
alter table public.livera_entitlements drop constraint if exists livera_entitlements_service_chk;
alter table public.livera_redeem_codes drop constraint if exists livera_redeem_codes_tier_chk;
alter table public.livera_memberships  add constraint livera_memberships_tier_chk  check (tier in ('free','plus','premium','elite'));
alter table public.livera_entitlements add constraint livera_entitlements_service_chk check (service_key in ('livfolio','moapet','resume'));
alter table public.livera_redeem_codes add constraint livera_redeem_codes_tier_chk check (tier in ('plus','premium','elite'));
