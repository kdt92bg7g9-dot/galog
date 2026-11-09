-- =====================================================================
-- DATASMITH v3.00.0 — 1046-payments-skeleton.sql  (선택 · 결제 기능 뼈대 — 기본값은 「꺼짐」)
-- ■ 하는 일
--   결제를 받을 수 있는 서버 쪽 뼈대(가격표·주문·결제 사건 기록·결제 완료 시 등급 부여)를 만듭니다.
--   스위치(livera_payment_config.enabled)는 기본 「꺼짐」이라 이용자 화면에는 아무것도 나타나지 않습니다.
--   결제 대행사(PG)는 아직 정하지 않았으므로 외부 호출은 전혀 없습니다. 대행사가 정해지면 결제 완료 신호 검증만 연결하면 됩니다.
-- ■ 안전장치
--   · 금액은 서버 가격표에서만 계산합니다(화면에서 보낸 금액은 쓰지 않음).
--   · 결제 완료 처리 함수는 서버 전용(service_role)이며, 같은 사건이 두 번 와도 한 번만 처리합니다(멱등).
--   · 켜는 함수는 대행사 이름과 활성 가격이 있어야 켜집니다.
-- ■ 되돌리기: 1046-payments-skeleton-rollback.sql (주문 기록이 있으면 삭제하지 않고 중단)
-- =====================================================================

-- [1] 설정(한 줄) ------------------------------------------------------
create table if not exists public.livera_payment_config (
  id         int primary key default 1 check (id = 1),
  enabled    boolean not null default false,
  provider   text,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
insert into public.livera_payment_config(id) values (1) on conflict do nothing;
alter table public.livera_payment_config enable row level security;
revoke all on public.livera_payment_config from anon, authenticated;

-- [2] 가격표 -------------------------------------------------------------
create table if not exists public.livera_plan_prices (
  tier       text not null check (tier in ('plus','premium','elite')),
  cycle      text not null check (cycle in ('month','year')),
  amount_krw int  not null check (amount_krw >= 0),
  active     boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (tier, cycle)
);
alter table public.livera_plan_prices enable row level security;
revoke all on public.livera_plan_prices from anon, authenticated;

-- [3] 주문 ---------------------------------------------------------------
create table if not exists public.livera_orders (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references auth.users(id) on delete cascade,
  tier              text not null check (tier in ('plus','premium','elite')),
  cycle             text not null check (cycle in ('month','year')),
  services          text[] not null default '{}',
  amount_krw        int  not null check (amount_krw >= 0),
  status            text not null default 'pending' check (status in ('pending','paid','failed','canceled','refunded')),
  provider          text,
  provider_ref      text,
  failure           text,
  created_at        timestamptz not null default now(),
  paid_at           timestamptz,
  closed_at         timestamptz
);
create index if not exists livera_orders_user on public.livera_orders (user_id, created_at desc);
create index if not exists livera_orders_status on public.livera_orders (status, created_at desc);
alter table public.livera_orders enable row level security;
revoke all on public.livera_orders from anon, authenticated;
drop policy if exists "orders own read" on public.livera_orders;
create policy "orders own read" on public.livera_orders for select to authenticated using (user_id = auth.uid());
grant select on public.livera_orders to authenticated;

-- [4] 결제 사건 기록(웹훅 등) — 서버 전용 ------------------------------------
create table if not exists public.livera_payment_events (
  id          bigserial primary key,
  provider    text not null,
  event_id    text not null,
  order_id    uuid,
  kind        text not null,
  payload     jsonb,
  result      text,
  received_at timestamptz not null default now(),
  unique (provider, event_id)
);
alter table public.livera_payment_events enable row level security;
revoke all on public.livera_payment_events from anon, authenticated;

-- [5] 화면용 조회 -------------------------------------------------------------
-- 이용자 화면이 「구독하기」를 보여줄지 판단: 켜짐 + 대행사 지정일 때만 true
create or replace function public.payments_enabled() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select c.enabled and c.provider is not null from public.livera_payment_config c where c.id = 1), false)
$$;
grant execute on function public.payments_enabled() to anon, authenticated;

create or replace function public.plan_prices_get() returns json
language sql stable security definer set search_path = public as $$
  select case when public.payments_enabled()
    then coalesce((select json_agg(json_build_object('tier', p.tier, 'cycle', p.cycle, 'amount_krw', p.amount_krw) order by p.tier, p.cycle)
                     from public.livera_plan_prices p where p.active), '[]'::json)
    else '[]'::json end
$$;
grant execute on function public.plan_prices_get() to anon, authenticated;

create or replace function public.my_orders() returns json
language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object('id', o.id, 'tier', o.tier, 'cycle', o.cycle, 'amount_krw', o.amount_krw,
           'status', o.status, 'created_at', o.created_at, 'paid_at', o.paid_at) order by o.created_at desc), '[]'::json)
    from public.livera_orders o where o.user_id = auth.uid()
$$;
revoke all on function public.my_orders() from public, anon;
grant execute on function public.my_orders() to authenticated;

-- [6] 주문 만들기(이용자) — 금액은 서버 가격표 기준 ------------------------------
create or replace function public.create_order(p_tier text, p_cycle text, p_services text[] default '{}')
returns json language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid(); amt int; svc text[] := '{}'; s text; need int; allsvc text[] := public.counted_services(); oid uuid; prov text;
begin
  if uid is null then raise exception 'LOGIN_REQUIRED'; end if;
  if not public.payments_enabled() then raise exception 'PAYMENTS_OFF'; end if;
  select p.amount_krw into amt from public.livera_plan_prices p where p.tier = p_tier and p.cycle = p_cycle and p.active;
  if amt is null then raise exception 'PRICE_NOT_FOUND'; end if;
  need := public.tier_slots(p_tier);
  if p_services is not null then
    foreach s in array p_services loop
      if not (s = any(allsvc)) then raise exception 'INVALID_SERVICE'; end if;
      if not (s = any(svc)) then svc := array_append(svc, s); end if;
    end loop;
  end if;
  if coalesce(array_length(svc, 1), 0) <> need then raise exception 'SERVICE_COUNT_%', upper(p_tier); end if;
  -- 같은 사람이 열어 둔 미결제 주문은 정리(최근 것만 유효)
  update public.livera_orders set status = 'canceled', closed_at = now() where user_id = uid and status = 'pending';
  select c.provider into prov from public.livera_payment_config c where c.id = 1;
  insert into public.livera_orders(user_id, tier, cycle, services, amount_krw, provider)
  values (uid, p_tier, p_cycle, svc, amt, prov) returning id into oid;
  return json_build_object('order_id', oid, 'amount_krw', amt, 'tier', p_tier, 'cycle', p_cycle, 'provider', prov);
end $$;
revoke all on function public.create_order(text, text, text[]) from public, anon;
grant execute on function public.create_order(text, text, text[]) to authenticated;

-- [7] 결제 완료 시 등급 부여(내부) — 코드 사용(redeem_code)과 같은 규칙 ---------------
create or replace function public.livera_grant_paid(p_user uuid, p_tier text, p_services text[], p_cycle text)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare exp timestamptz := now() + case when p_cycle = 'year' then interval '1 year' else interval '1 month' end; s text;
begin
  foreach s in array p_services loop
    insert into public.livera_entitlements(user_id, service_key, source, expires_at)
    values (p_user, s, 'membership', exp)
    on conflict (user_id, service_key) do update
      set source = 'membership',
          expires_at = case when public.livera_entitlements.expires_at is null then null
                            else greatest(public.livera_entitlements.expires_at, exp) end;
  end loop;
  insert into public.livera_memberships(user_id, tier, status, billing_cycle, current_period_end)
  values (p_user, p_tier, 'active', p_cycle, exp)
  on conflict (user_id) do update
    set tier = case
          when public.livera_memberships.tier in ('super','master') then public.livera_memberships.tier
          when public.livera_memberships.status = 'grandfathered' then public.livera_memberships.tier
          when public.livera_memberships.tier = 'elite' then 'elite'
          else excluded.tier end,
        status = case when public.livera_memberships.status = 'grandfathered' then 'grandfathered' else 'active' end,
        billing_cycle = excluded.billing_cycle,
        current_period_end = greatest(coalesce(public.livera_memberships.current_period_end, exp), exp),
        updated_at = now();
  return exp;
end $$;
revoke all on function public.livera_grant_paid(uuid, text, text[], text) from public, anon, authenticated;

-- [8] 결제 사건 처리 — 서버 전용(service_role). 결제 대행사 신호를 검증한 뒤 호출합니다 ---------
create or replace function public.payment_apply_event(
  p_provider text, p_event_id text, p_order uuid, p_kind text, p_amount int, p_ref text, p_payload jsonb default null)
returns json language plpgsql volatile security definer set search_path = public as $$
declare o public.livera_orders%rowtype; res text; exp timestamptz; ins int;
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'SERVER_ONLY'; end if;
  if p_kind not in ('paid','failed','canceled','refunded') then raise exception 'KIND_INVALID'; end if;
  insert into public.livera_payment_events(provider, event_id, order_id, kind, payload)
  values (p_provider, p_event_id, p_order, p_kind, p_payload) on conflict (provider, event_id) do nothing;
  get diagnostics ins = row_count;
  if ins = 0 then return json_build_object('result', 'duplicate'); end if;       -- 같은 사건은 한 번만
  select * into o from public.livera_orders where id = p_order for update;
  if not found then res := 'order_not_found';
  elsif p_kind = 'paid' then
    if o.status <> 'pending' then res := 'ignored_' || o.status;
    elsif p_amount is distinct from o.amount_krw then
      update public.livera_orders set status = 'failed', failure = 'AMOUNT_MISMATCH', closed_at = now() where id = o.id;
      res := 'amount_mismatch';                                                    -- 금액이 다르면 부여하지 않음
    else
      exp := public.livera_grant_paid(o.user_id, o.tier, o.services, o.cycle);
      update public.livera_orders set status = 'paid', paid_at = now(), provider = p_provider, provider_ref = p_ref where id = o.id;
      res := 'granted';
    end if;
  elsif p_kind = 'failed' then
    update public.livera_orders set status = 'failed', failure = left(coalesce(p_ref,''), 200), closed_at = now() where id = o.id and status = 'pending';
    res := 'failed';
  elsif p_kind = 'canceled' then
    update public.livera_orders set status = 'canceled', closed_at = now() where id = o.id and status = 'pending';
    res := 'canceled';
  else  -- refunded: 기록만 하고 등급 회수는 관리자가 확인 후 처리(자동 회수는 오작동 위험이 큼)
    update public.livera_orders set status = 'refunded', closed_at = now() where id = o.id and status = 'paid';
    res := 'refunded_manual_revoke_needed';
  end if;
  update public.livera_payment_events set result = res where provider = p_provider and event_id = p_event_id;
  return json_build_object('result', res, 'expires_at', exp);
end $$;
revoke all on function public.payment_apply_event(text, text, uuid, text, int, text, jsonb) from public, anon, authenticated;
grant execute on function public.payment_apply_event(text, text, uuid, text, int, text, jsonb) to service_role;

-- [9] 관리자(최고관리자) --------------------------------------------------------
create or replace function public.admin_payment_overview() returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.livera_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  return json_build_object(
    'config', (select to_json(c) from public.livera_payment_config c where c.id = 1),
    'prices', (select coalesce(json_agg(p order by p.tier, p.cycle), '[]'::json) from public.livera_plan_prices p),
    'orders', (select coalesce(json_agg(x), '[]'::json) from (
        select o.id, o.created_at, o.paid_at, o.tier, o.cycle, o.amount_krw, o.status, o.provider, o.failure,
               public.livera_mask_email_safe(u.email) as email
          from public.livera_orders o left join auth.users u on u.id = o.user_id
         order by o.created_at desc limit 100) x));
end $$;
revoke all on function public.admin_payment_overview() from public, anon;
grant execute on function public.admin_payment_overview() to authenticated;

-- 1045 이전 환경에서도 동작하도록 이메일 가림 함수를 안전하게 준비
create or replace function public.livera_mask_email_safe(p_email text) returns text
language sql immutable as $$
  select case when p_email is null then null when position('@' in p_email) < 2 then '****'
              else left(split_part(p_email,'@',1), least(2, length(split_part(p_email,'@',1)))) || '****@' || split_part(p_email,'@',2) end
$$;

create or replace function public.admin_price_set(p_tier text, p_cycle text, p_amount int, p_active boolean) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.livera_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  if p_tier not in ('plus','premium','elite') or p_cycle not in ('month','year') then raise exception 'INVALID'; end if;
  if p_amount is null or p_amount < 0 or p_amount > 10000000 then raise exception 'AMOUNT_INVALID'; end if;
  insert into public.livera_plan_prices(tier, cycle, amount_krw, active) values (p_tier, p_cycle, p_amount, coalesce(p_active, false))
  on conflict (tier, cycle) do update set amount_krw = excluded.amount_krw, active = excluded.active, updated_at = now();
end $$;
revoke all on function public.admin_price_set(text, text, int, boolean) from public, anon;
grant execute on function public.admin_price_set(text, text, int, boolean) to authenticated;

create or replace function public.admin_payment_provider_set(p_provider text) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.livera_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  update public.livera_payment_config set provider = nullif(btrim(left(coalesce(p_provider,''), 40)), ''),
         enabled = case when nullif(btrim(coalesce(p_provider,'')), '') is null then false else enabled end,
         updated_at = now(), updated_by = auth.uid() where id = 1;
end $$;
revoke all on function public.admin_payment_provider_set(text) from public, anon;
grant execute on function public.admin_payment_provider_set(text) to authenticated;

create or replace function public.admin_payments_set_enabled(p_on boolean) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.livera_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  if p_on then
    if (select c.provider from public.livera_payment_config c where c.id = 1) is null then raise exception 'PROVIDER_REQUIRED'; end if;
    if not exists (select 1 from public.livera_plan_prices where active) then raise exception 'PRICE_REQUIRED'; end if;
  end if;
  update public.livera_payment_config set enabled = coalesce(p_on, false), updated_at = now(), updated_by = auth.uid() where id = 1;
end $$;
revoke all on function public.admin_payments_set_enabled(boolean) from public, anon;
grant execute on function public.admin_payments_set_enabled(boolean) to authenticated;

-- [10] 1045(감사 로그)가 있으면 설정·가격 변경도 기록 ----------------------------------
do $$
declare t text;
begin
  if to_regprocedure('public.livera_audit_trg()') is not null then
    foreach t in array array['livera_payment_config','livera_plan_prices'] loop
      execute format('drop trigger if exists ds_audit on public.%I', t);
      execute format('create trigger ds_audit after insert or update or delete on public.%I for each row execute function public.livera_audit_trg()', t);
    end loop;
  end if;
end $$;
