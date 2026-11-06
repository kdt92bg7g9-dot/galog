-- =====================================================================
-- DATASMITH 통합 멤버십 v3 — Redeem Code + 관리자 직접 권한 부여  (999-membership.sql)
-- · 실행 위치: Supabase SQL Editor (전체 실행, 재실행 안전/idempotent)
-- · 주의: 900-migrate는 실행하지 않습니다. 이 파일만 실행하면 됩니다.
-- · 결제 연동 없음 — 유료 멤버십은 Redeem Code 검증으로만 활성화됩니다.
-- · 기존 테이블·RLS·인증 구조는 변경하지 않습니다 (추가만 함).
-- =====================================================================

-- 0) 관리자 판별 (서버·RLS에서 사용 — 프론트 이메일 비교만으로는 부족) --
create or replace function public.livera_is_admin()
returns boolean language sql stable security definer set search_path = public as
$$ select coalesce(auth.jwt()->>'email','') = 'itsgibum@gmail.com' $$;

-- 1) 멤버십 (계정당 1행) -------------------------------------------------
create table if not exists public.livera_memberships(
  user_id                uuid primary key references auth.users(id) on delete cascade,
  tier                   text not null default 'free'
                         check (tier in ('free','plus','premium','elite')),
  status                 text not null default 'active'
                         check (status in ('active','grandfathered','canceled','past_due')),
  billing_cycle          text check (billing_cycle in ('month','year')),
  stripe_customer_id     text,
  current_period_end     timestamptz,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);

-- 2) 서비스 이용 권한 (계정×서비스당 1행) --------------------------------
--    source: 'membership'(코드 활성화) | 'free7'(7일 무료 체험)
--    expires_at: null이면 멤버십이 유지되는 동안 무기한
create table if not exists public.livera_entitlements(
  user_id     uuid not null references auth.users(id) on delete cascade,
  service_key text not null check (service_key in ('livfolio','moapet','resume')),
  source      text not null default 'membership',
  expires_at  timestamptz,
  created_at  timestamptz not null default now(),
  primary key (user_id, service_key)
);

-- 3) 7일 무료 혜택 사용 이력 (계정당 1회 보장) ---------------------------
create table if not exists public.livera_free_used(
  user_id  uuid primary key references auth.users(id) on delete cascade,
  used_at  timestamptz not null default now()
);

-- 4) Redeem Code --------------------------------------------------------
create table if not exists public.livera_redeem_codes(
  id            uuid primary key default gen_random_uuid(),
  code          text unique not null,
  tier          text not null check (tier in ('plus','premium','elite')),
  max_uses      int  not null default 1 check (max_uses >= 1),
  used_count    int  not null default 0,
  duration_days int  check (duration_days is null or duration_days >= 1), -- null = 기간 무제한
  expires_at    timestamptz,                                              -- 코드 사용 가능 기한
  status        text not null default 'active' check (status in ('active','revoked')),
  note          text,
  created_by    uuid,
  created_at    timestamptz not null default now()
);

-- 5) 코드 사용 내역 ------------------------------------------------------
create table if not exists public.livera_redeem_uses(
  id        uuid primary key default gen_random_uuid(),
  code_id   uuid not null references public.livera_redeem_codes(id) on delete cascade,
  user_id   uuid not null references auth.users(id) on delete cascade,
  tier      text not null,
  services  jsonb not null default '[]'::jsonb,
  used_at   timestamptz not null default now()
);

-- 6) RLS ----------------------------------------------------------------
alter table public.livera_memberships   enable row level security;
alter table public.livera_entitlements  enable row level security;
alter table public.livera_free_used     enable row level security;
alter table public.livera_redeem_codes  enable row level security;
alter table public.livera_redeem_uses   enable row level security;

do $$ begin
  drop policy if exists "mship_read_own" on public.livera_memberships;
  create policy "mship_read_own" on public.livera_memberships
    for select using (auth.uid() = user_id);

  drop policy if exists "ent_read_own" on public.livera_entitlements;
  create policy "ent_read_own" on public.livera_entitlements
    for select using (auth.uid() = user_id);

  drop policy if exists "freeu_read_own" on public.livera_free_used;
  create policy "freeu_read_own" on public.livera_free_used
    for select using (auth.uid() = user_id);

  -- 코드·사용내역: 관리자 계정(itsgibum@gmail.com)만 서버에서 접근 허용
  drop policy if exists "codes_admin_all" on public.livera_redeem_codes;
  create policy "codes_admin_all" on public.livera_redeem_codes
    for all using (public.livera_is_admin()) with check (public.livera_is_admin());

  drop policy if exists "uses_admin_read" on public.livera_redeem_uses;
  create policy "uses_admin_read" on public.livera_redeem_uses
    for select using (public.livera_is_admin());
end $$;

-- 7) 기존 계정 그랜드파더 (전체 이용) -----------------------------------
--    ※ 원하시면 이 블록을 빼고 실행한 뒤 각 계정 등급을 직접 지정하세요.
insert into public.livera_memberships(user_id, tier, status)
select id, 'elite', 'grandfathered' from auth.users
where not exists (select 1 from public.livera_memberships m where m.user_id = auth.users.id)
on conflict (user_id) do nothing;

-- 8) RPC : 내 멤버십 / 내 권한 / 접근 가능 여부 -------------------------
create or replace function public.my_membership()
returns json language sql stable security invoker set search_path = public as $$
  select to_json(m) from public.livera_memberships m where m.user_id = auth.uid();
$$;

create or replace function public.my_entitlements()
returns table(service_key text, source text, expires_at timestamptz)
language sql stable security invoker set search_path = public as $$
  select e.service_key, e.source, e.expires_at
  from public.livera_entitlements e
  where e.user_id = auth.uid()
    and (e.expires_at is null or e.expires_at > now());
$$;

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

-- 9) RPC : 7일 무료 체험 시작 (계정당 1회, 168시간 정확히 저장) ---------
create or replace function public.start_free_trial(p_service text)
returns json language plpgsql security invoker set search_path = public as $$
declare
  uid uuid := auth.uid();
  exp timestamptz;
begin
  if uid is null then raise exception 'LOGIN_REQUIRED'; end if;
  if p_service not in ('livfolio','moapet','resume') then
    raise exception 'INVALID_SERVICE';
  end if;
  if exists (select 1 from public.livera_memberships m
             where m.user_id = uid and m.tier in ('plus','premium','elite')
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

-- 10) RPC : Redeem Code 검증·활성화 (서버 전용, 원자적 처리) ------------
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

-- 11) RPC : 관리자 — 코드 생성 (관리자 계정 전용, 서버 검증) ------------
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

-- 12) RPC : 관리자 — 코드 상태 변경 / 삭제 ------------------------------
create or replace function public.admin_set_code_status(p_id uuid, p_status text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.livera_is_admin() then raise exception 'ADMIN_ONLY'; end if;
  if p_status not in ('active','revoked') then raise exception 'INVALID_STATUS'; end if;
  update public.livera_redeem_codes set status = p_status where id = p_id;
end $$;

create or replace function public.admin_delete_code(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.livera_is_admin() then raise exception 'ADMIN_ONLY'; end if;
  delete from public.livera_redeem_codes where id = p_id;
end $$;

-- 13) RPC : 관리자 — 코드 목록 + 사용 내역 + 통계 -----------------------
create or replace function public.admin_list_codes()
returns json language sql stable security invoker set search_path = public as $$
  select coalesce(json_agg(x order by x.created_at desc), '[]'::json)
  from (
    select c.id, c.code, c.tier, c.max_uses, c.used_count, c.duration_days,
           c.expires_at, c.status, c.note, c.created_at,
           (select count(*) from public.livera_redeem_uses u where u.code_id = c.id) as use_records,
           (select coalesce(json_agg(json_build_object(
                     'email', au.email, 'used_at', u.used_at, 'services', u.services)
                     order by u.used_at desc), '[]'::json)
              from public.livera_redeem_uses u
              join auth.users au on au.id = u.user_id
             where u.code_id = c.id) as users
    from public.livera_redeem_codes c
  ) x;
$$;

-- =====================================================================
-- 14) v3 : 관리자 직접 권한 부여 — Redeem Code와 동일한 멤버십 체계 사용
--     · 출처 구분: entitlements.source = 'membership'(코드) | 'admin_grant'(직접) | 'free7'
--     · 모든 변경은 RPC(서버)에서만 가능 — 관리자 이메일을 서버에서 재검증
--     · 기존 계정·데이터는 삭제하지 않음 (권한 회수 시 멤버십 상태만 변경)
-- =====================================================================

-- 14-1) 기존 테이블에 컬럼 추가 (기존 데이터 유지)
alter table public.livera_memberships  add column if not exists source      text;
alter table public.livera_memberships  add column if not exists admin_email text;
alter table public.livera_memberships  add column if not exists note        text;
alter table public.livera_memberships  add column if not exists started_at  timestamptz;
alter table public.livera_entitlements add column if not exists admin_email text;
alter table public.livera_entitlements add column if not exists note        text;

-- 기존 행 출처 표기 (그랜드파더 / 코드 활성화)
update public.livera_memberships
   set source = case when status = 'grandfathered' then 'grandfathered' else 'redeem_code' end
 where source is null;
update public.livera_memberships set started_at = created_at where started_at is null;

-- 멤버십 상태에 'revoked'(관리자 회수) 허용
alter table public.livera_memberships drop constraint if exists livera_memberships_status_check;
alter table public.livera_memberships add constraint livera_memberships_status_check
  check (status in ('active','grandfathered','canceled','past_due','revoked'));

-- 14-2) 권한 변경 이력 (감사 로그) — 관리자만 조회 가능, 기록은 RPC에서만 발생
create table if not exists public.livera_admin_grants(
  id             uuid primary key default gen_random_uuid(),
  target_user    uuid not null references auth.users(id) on delete cascade,
  action         text not null check (action in ('grant','change','extend','revoke')),
  before_tier    text, before_services text[], before_expires timestamptz, before_status text,
  after_tier     text, after_services  text[], after_expires  timestamptz, after_status  text,
  reason         text,
  note           text,
  admin_email    text not null,
  created_at     timestamptz not null default now()
);
alter table public.livera_admin_grants enable row level security;
do $$ begin
  drop policy if exists "grants_admin_read" on public.livera_admin_grants;
  create policy "grants_admin_read" on public.livera_admin_grants
    for select using (public.livera_is_admin());
end $$;

-- 14-3) my_membership 응답에서 관리자 메모·이메일 제외 (개인 정보 최소 노출)
create or replace function public.my_membership()
returns json language sql stable security invoker set search_path = public as $$
  select json_build_object(
    'tier', m.tier, 'status', m.status, 'source', m.source,
    'started_at', m.started_at, 'current_period_end', m.current_period_end,
    'created_at', m.created_at)
    from public.livera_memberships m where m.user_id = auth.uid();
$$;

-- 14-4) admin_list_codes 를 security definer 로 보정 (auth.users 조회 권한 문제 예방)
create or replace function public.admin_list_codes()
returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(x order by x.created_at desc), '[]'::json)
  from (
    select c.id, c.code, c.tier, c.max_uses, c.used_count, c.duration_days,
           c.expires_at, c.status, c.note, c.created_at,
           (select count(*) from public.livera_redeem_uses u where u.code_id = c.id) as use_records,
           (select coalesce(json_agg(json_build_object(
                     'email', au.email, 'used_at', u.used_at, 'services', u.services)
                     order by u.used_at desc), '[]'::json)
              from public.livera_redeem_uses u
              join auth.users au on au.id = u.user_id
             where u.code_id = c.id) as users
    from public.livera_redeem_codes c
  ) x;
$$;

-- 14-5) RPC : 관리자 — 회원 검색 (이메일/회원 ID, 보안 정의자로 auth.users 조회)
create or replace function public.admin_search_members(p_query text default null)
returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(x order by x.email), '[]'::json)
  from (
    select au.id, au.email, au.created_at,
           m.tier, m.status, m.source, m.started_at,
           (select coalesce(json_agg(json_build_object(
                      'service_key', e.service_key, 'source', e.source,
                      'expires_at', e.expires_at) order by e.service_key), '[]'::json)
               from public.livera_entitlements e
              where e.user_id = au.id
                and (e.expires_at is null or e.expires_at > now())) as services
      from auth.users au
      left join public.livera_memberships m on m.user_id = au.id
     where p_query is null or btrim(p_query) = ''
        or au.email ilike '%' || btrim(p_query) || '%'
        or au.id::text ilike '%' || btrim(p_query) || '%'
     limit 25
  ) x;
$$;

-- 14-6) RPC : 관리자 — 회원 상세 (현재 권한 + 변경 이력)
create or replace function public.admin_member_detail(p_user uuid)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'membership', (select to_json(m) from public.livera_memberships m where m.user_id = p_user),
    'services',   (select coalesce(json_agg(json_build_object(
                       'service_key', e.service_key, 'source', e.source,
                       'expires_at', e.expires_at, 'admin_email', e.admin_email)
                       order by e.service_key), '[]'::json)
                     from public.livera_entitlements e where e.user_id = p_user),
    'history',    (select coalesce(json_agg(g order by g.created_at desc), '[]'::json)
                     from public.livera_admin_grants g where g.target_user = p_user));
$$;

-- 14-7) RPC : 관리자 — 권한 직접 부여/변경/연장 (Redeem Code 없이 즉시 반영)
--      · 저장 시점 상태로 교체(관리자 지정이 최종 상태) — 등급과 별개 서비스 조정 가능
--      · Elite는 전체 3개, Free는 없음으로 강제 (Plus/Premium은 지정한 서비스 그대로)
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

-- 14-8) RPC : 관리자 — 권한 회수 (계정·기존 데이터는 유지, 멤버십 상태만 해지)
create or replace function public.admin_revoke_membership(
  p_user uuid, p_reason text default null, p_note text default null)
returns json language plpgsql security definer set search_path = public as $$
declare
  b_tier text; b_status text; b_exp timestamptz; b_svc text[] := '{}';
begin
  if not public.livera_is_admin() then raise exception 'ADMIN_ONLY'; end if;
  if p_reason is null or length(btrim(p_reason)) < 2 then raise exception 'REASON_REQUIRED'; end if;
  if not exists (select 1 from public.livera_memberships where user_id = p_user)
     and not exists (select 1 from public.livera_entitlements where user_id = p_user) then
    raise exception 'MEMBERSHIP_NOT_FOUND';
  end if;
  select m.tier, m.status, m.current_period_end into b_tier, b_status, b_exp
    from public.livera_memberships m where m.user_id = p_user;
  select coalesce(array_agg(e.service_key order by e.service_key), '{}'::text[]) into b_svc
    from public.livera_entitlements e where e.user_id = p_user;

  update public.livera_memberships
     set status = 'revoked', admin_email = auth.jwt()->>'email', updated_at = now()
   where user_id = p_user;
  delete from public.livera_entitlements where user_id = p_user;

  insert into public.livera_admin_grants(target_user, action, before_tier, before_services, before_expires, before_status,
    after_tier, after_services, after_expires, after_status, reason, note, admin_email)
  values (p_user, 'revoke', b_tier, b_svc, b_exp, b_status, b_tier, '{}'::text[], null, 'revoked',
          btrim(p_reason), p_note, auth.jwt()->>'email');

  return json_build_object('status', 'revoked');
end $$;
