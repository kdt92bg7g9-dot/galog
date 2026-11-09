-- =====================================================================
-- DATASMITH v2.71.0 — 1033-membership-super.sql  (선택 · 관리자 권한 설정에서만 쓰는 비공개 등급 'Super')
-- Super = 현재와 앞으로 추가되는 모든 서비스(Business 포함)를 이용. 가입 화면·Redeem Code 에는 나오지 않고,
-- 「회원 권한 관리」에서 관리자가 직접 지정할 때만 쓸 수 있습니다.
-- ■ 선행: 1020(멤버십 개편)이 먼저 실행되어 있어야 합니다. (Master 저장 시 INVALID_TIER 가 나는 것도 1020 미적용이 원인)
-- ■ 하는 일: 등급 값에 'super' 허용 · 접근 권한 함수에 Super 전체 허용 · admin_set_membership/redeem_code/start_free_trial 을 Super 포함 버전으로 통째로 교체
--           (현재 서버에 어떤 버전이 있어도 동작하도록 함수 전체를 다시 정의합니다). 기존 회원 데이터는 바꾸지 않습니다. 재실행 안전.
-- ■ 되돌리기: sql/1033-membership-super-rollback.sql (Super 지정 회원은 Master 로 바뀜)
-- =====================================================================
do $$
begin
  if to_regclass('public.livera_services') is null then raise exception '먼저 1020-membership-scaling.sql 을 실행해 주세요.'; end if;
end $$;

-- 1) 등급 값 허용
alter table public.livera_memberships drop constraint if exists livera_memberships_tier_chk;
alter table public.livera_memberships add constraint livera_memberships_tier_chk
  check (tier in ('free','plus','premium','elite','business','master','super'));

-- 2) 개수 계산(내부용·공개 목록 tier_info 에는 넣지 않음)
create or replace function public.tier_slots(p_tier text)
returns int language sql stable set search_path = public as $$
  with n as (select count(*)::int c from public.livera_services where counted and active)
  select case p_tier
    when 'plus'    then greatest(1, floor(c / 3.0 + 0.5)::int)
    when 'premium' then greatest(2, floor(c / 2.0 + 0.5)::int)
    when 'elite'   then greatest(3, c - 1)
    when 'master'  then c
    when 'super'   then c
    else 0 end from n;
$$;
grant execute on function public.tier_slots(text) to anon, authenticated;

-- 3) 접근 권한: Super 는 활성 서비스 전체(Business 포함)
create or replace function public.has_service_access(p_service text)
returns boolean language plpgsql stable security invoker set search_path = public as $$
declare m public.livera_memberships%rowtype;
begin
  if not exists (select 1 from public.livera_services where key = p_service and active) then return false; end if;
  select * into m from public.livera_memberships where user_id = auth.uid();
  if found and m.status in ('active','grandfathered') then
    if m.tier = 'super' then return true; end if;
    if m.tier = 'master' and p_service <> 'business' then return true; end if;
  end if;
  return exists (
    select 1 from public.livera_entitlements e
    where e.user_id = auth.uid()
      and e.service_key = p_service
      and (e.expires_at is null or e.expires_at > now())
  );
end $$;

-- 4) 함수 교체 (1020·1024 의 정의 + Super 허용)
drop function if exists public.start_free_trial(text);
create or replace function public.admin_set_membership(
  p_user uuid, p_tier text, p_services text[] default '{}',
  p_expires timestamptz default null, p_reason text default null, p_note text default null)
returns json language plpgsql security definer set search_path = public as $$
declare
  b_tier text; b_status text; b_exp timestamptz;
  b_svc text[] := '{}'; svc text[] := '{}'; s text; act text; had boolean;
  allsvc text[] := public.counted_services();
begin
  if not public.livera_is_admin() then raise exception 'ADMIN_ONLY'; end if;
  if not exists (select 1 from auth.users u where u.id = p_user) then raise exception 'USER_NOT_FOUND'; end if;
  if p_tier not in ('free','plus','premium','elite','business','master','super') then raise exception 'INVALID_TIER'; end if;
  if p_reason is null or length(btrim(p_reason)) < 2 then raise exception 'REASON_REQUIRED'; end if;

  if p_services is not null then
    foreach s in array p_services loop
      if not (s = any(allsvc) or s = 'business') then raise exception 'INVALID_SERVICE'; end if;
      if not (s = any(svc)) then svc := array_append(svc, s); end if;
    end loop;
  end if;
  if p_tier = 'super' then
    svc := allsvc || array['business'];
  elsif p_tier = 'master' then
    svc := allsvc || case when 'business' = any(svc) then array['business'] else '{}'::text[] end;
  elsif p_tier = 'elite' then
    -- Elite: 지정한 서비스(Elite 개수까지). 지정이 없으면 서비스 목록 앞에서부터 채움. Business 는 지정한 경우에만 유지
    declare pick text[] := '{}'; k int := public.tier_slots('elite');
    begin
      foreach s in array svc loop if s = any(allsvc) and coalesce(array_length(pick,1),0) < k then pick := array_append(pick, s); end if; end loop;
      foreach s in array allsvc loop if not (s = any(pick)) and coalesce(array_length(pick,1),0) < k then pick := array_append(pick, s); end if; end loop;
      svc := pick || case when 'business' = any(svc) then array['business'] else '{}'::text[] end;
    end;
  end if;
  if p_tier = 'business' and not ('business' = any(svc)) then svc := array_append(svc, 'business'); end if;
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
  allsvc text[] := public.counted_services();
begin
  if uid is null then raise exception 'LOGIN_REQUIRED'; end if;
  if p_code is null or length(btrim(p_code)) < 8 then raise exception 'CODE_INVALID'; end if;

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

  if c.tier = 'master' then
    svc := allsvc;                      -- Master: 전체 서비스(Business 제외)
  elsif c.tier = 'business' then
    svc := array['business'];
  else
    need := public.tier_slots(c.tier);
    if p_services is null then raise exception 'SERVICE_SELECT_REQUIRED'; end if;
    foreach s in array p_services loop
      if not (s = any(allsvc)) then raise exception 'INVALID_SERVICE'; end if;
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
          when public.livera_memberships.tier = 'super' then 'super'
          when public.livera_memberships.status = 'grandfathered' and public.livera_memberships.tier <> 'master' and excluded.tier = 'master' then 'master'
          when public.livera_memberships.status = 'grandfathered' then public.livera_memberships.tier
          when excluded.tier = 'master' then 'master'
          when public.livera_memberships.tier = 'master' then 'master'
          when excluded.tier = 'business' then
               case when public.livera_memberships.tier = 'free' then 'business' else public.livera_memberships.tier end
          when public.livera_memberships.tier = 'elite' then 'elite'
          else excluded.tier end,
        status = 'active',
        updated_at = now();

  return json_build_object('tier', c.tier, 'services', to_json(svc), 'expires_at', exp);
end $$;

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
             where m.user_id = uid and m.tier in ('plus','premium','elite','master','super')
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
