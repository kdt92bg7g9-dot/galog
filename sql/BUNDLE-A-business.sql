-- ============================================================
-- [묶음] Business 저장소 전체(1010→1016)
--   Business 화면의 「데이터 저장소를 준비하고 있습니다」를 해결합니다. 실행 순서가 중요해서 아래 순서대로 이어 붙였습니다.
--   실행 위치: Supabase SQL Editor → 전체 붙여넣기 → Run (이미 실행된 부분이 있어도 안전한 파일들만 이어 붙였습니다)
--   포함: 1010-business-service.sql, 1011-business-core.sql, 1012-service-labels-final.sql, 1013-business-inventory.sql, 1014-business-ops.sql, 1015-business-members.sql, 1016-business-bills.sql
--   자동 생성: scripts/build-sql-bundles.py (개별 파일을 고치면 다시 생성)
-- ============================================================


-- >>>>>>>>>> 1010-business-service.sql <<<<<<<<<<
-- =====================================================================
-- DATASMITH v2.39.0 — 1010-business-service.sql  (Business 서비스 추가 · 선택하지만 Business 가입·코드 발급에는 필수)
-- 4번째 서비스 DATASMITH Business(내부 키 'business')와 별도 등급 'business'를 멤버십 체계에 추가합니다.
--
-- ■ 하는 일
--   1) 제약 3개 확장: 멤버십 등급에 'business', 이용 권한 서비스에 'business', Redeem 코드 등급에 'business' 허용
--   2) 함수 7개 교체(기존 로직 유지 + business 추가): has_service_access, redeem_code, admin_create_code,
--      admin_set_membership, redeem_code_check, my_service_access, site_control_set
-- ■ 정책
--   · Business 등급 = Business 서비스 전용. 기존 Plus·Premium·Elite 는 Business 를 쓸 수 없음(Elite 도 제외).
--   · Business 는 7일 무료 체험 대상이 아님(start_free_trial 은 그대로 → 'business' 는 INVALID_SERVICE).
--   · 기존 Free·Plus·Premium·Elite 회원의 권한·데이터는 바뀌지 않습니다. 기존 테이블 데이터는 수정하지 않습니다.
-- ■ 실행: Supabase SQL Editor 에서 전체 실행(재실행 안전). 997(홈페이지 조건 설정)을 이미 실행했다면 함께 반영됩니다.
-- ■ 되돌리기: sql/1010-business-service-rollback.sql  (business 권한·코드가 이미 있으면 그 행을 먼저 지우라는 안내가 나옵니다)
-- =====================================================================

-- 1) 제약 확장 (이름을 몰라도 찾아서 교체) ------------------------------
do $$
declare r record;
begin
  for r in
    select c.conrelid::regclass::text as t, c.conname, pg_get_constraintdef(c.oid) as d
    from pg_constraint c
    where c.contype = 'c'
      and c.conrelid in ('public.livera_memberships'::regclass,'public.livera_entitlements'::regclass,'public.livera_redeem_codes'::regclass)
  loop
    if r.t like '%livera_memberships'  and r.d ilike '%''free''%''elite''%' and r.d not ilike '%business%' then
      execute format('alter table public.livera_memberships drop constraint %I', r.conname);
    elsif r.t like '%livera_entitlements' and r.d ilike '%livfolio%' and r.d not ilike '%business%' then
      execute format('alter table public.livera_entitlements drop constraint %I', r.conname);
    elsif r.t like '%livera_redeem_codes' and r.d ilike '%premium%' and r.d not ilike '%business%' then
      execute format('alter table public.livera_redeem_codes drop constraint %I', r.conname);
    end if;
  end loop;
  if not exists (select 1 from pg_constraint where conname='livera_memberships_tier_chk') then
    alter table public.livera_memberships add constraint livera_memberships_tier_chk
      check (tier in ('free','plus','premium','elite','business'));
  end if;
  if not exists (select 1 from pg_constraint where conname='livera_entitlements_service_chk') then
    alter table public.livera_entitlements add constraint livera_entitlements_service_chk
      check (service_key in ('livfolio','moapet','resume','business','workout')) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname='livera_redeem_codes_tier_chk') then
    alter table public.livera_redeem_codes add constraint livera_redeem_codes_tier_chk
      check (tier in ('plus','premium','elite','business'));
  end if;
end $$;

-- 2) 접근 권한 · Redeem · 관리자 함수 ------------------------------------
create or replace function public.has_service_access(p_service text)
returns boolean language plpgsql stable security invoker set search_path = public as $$
declare m public.livera_memberships%rowtype;
begin
  if p_service not in ('livfolio','moapet','resume','business') then return false; end if;
  select * into m from public.livera_memberships where user_id = auth.uid();
  if found and m.tier = 'elite' and m.status in ('active','grandfathered') and p_service <> 'business' then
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
  elsif c.tier = 'business' then
    svc := array['business'];   -- Business 등급: Business 서비스 전용(서비스 선택 불필요)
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
          when excluded.tier = 'business' then
               case when public.livera_memberships.tier = 'free' then 'business' else public.livera_memberships.tier end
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
  if p_tier not in ('plus','premium','elite','business') then raise exception 'INVALID_TIER'; end if;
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
  if p_tier not in ('free','plus','premium','elite','business') then raise exception 'INVALID_TIER'; end if;
  if p_reason is null or length(btrim(p_reason)) < 2 then raise exception 'REASON_REQUIRED'; end if;

  if p_services is not null then
    foreach s in array p_services loop
      if s not in ('livfolio','moapet','resume','business') then raise exception 'INVALID_SERVICE'; end if;
      if not (s = any(svc)) then svc := array_append(svc, s); end if;
    end loop;
  end if;
  if p_tier = 'elite' then
    -- Elite는 기존 3개 서비스 전체. Business는 별도 등급이라 지정한 경우에만 함께 유지
    svc := array['livfolio','moapet','resume'] || case when 'business' = any(svc) then array['business'] else '{}'::text[] end;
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

-- 3) Redeem Code 사전 확인 (가입 화면용, 코드를 소진하지 않음) -----------
create or replace function public.redeem_code_check(p_code text, p_tier text)
returns json language plpgsql stable security definer set search_path = public as $$
declare c public.livera_redeem_codes%rowtype;
begin
  if p_tier is null or p_tier not in ('plus','premium','elite','business') then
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

-- 4) 홈 위젯용 서비스 접근 목록 ------------------------------------------
create or replace function public.my_service_access() returns table(service_key text, allowed boolean)
language sql stable security invoker set search_path = public as $$
  select s.sk, public.has_service_access(s.sk)
  from (values ('livfolio'),('moapet'),('resume'),('business')) as s(sk);
$$;

-- 5) 홈페이지 조건 설정(997)이 있으면 Business 차단 키도 허용 -----------
do $$
begin
  if to_regclass('public.site_controls') is not null then
    create or replace function public.site_control_set(p_key text, p_blocked boolean, p_reason text)
    returns void language plpgsql security definer set search_path = public as $f$
    begin
      if not public.livera_is_super_admin() then raise exception 'SUPER_ADMIN_ONLY'; end if;
      if p_key not in ('svc:livfolio','svc:moapet','svc:resume','svc:business','signup') then raise exception 'UNKNOWN_KEY'; end if;
      if p_blocked and length(trim(coalesce(p_reason,''))) = 0 then raise exception 'REASON_REQUIRED'; end if;
      insert into public.site_controls(key, blocked, reason, updated_at, updated_by)
      values (p_key, p_blocked, left(trim(coalesce(p_reason,'')), 500), now(), auth.uid())
      on conflict (key) do update
        set blocked = excluded.blocked, reason = excluded.reason, updated_at = now(), updated_by = auth.uid();
    end $f$;
  end if;
end $$;

-- >>>>>>>>>> 1011-business-core.sql <<<<<<<<<<
-- ============================================================
-- [1011] DATASMITH Business 2단계 — 사업장·항목·매출/비용 기록 테이블 (선택 SQL · 재실행 안전)
--   실행 위치: Supabase SQL Editor (전체 실행)
--   실행 순서: 1010 → 1011   (1010 을 먼저 실행해야 Business 이용 권한이 생깁니다)
--   필요 여부: Business 서비스 화면을 실제로 쓰려면 필요 / 안 쓰면 실행하지 않아도 됩니다
--
--   변경 내용 (모두 "새로 추가" — 기존 테이블·함수·데이터·권한은 변경 없음)
--   · 새 테이블 3개: biz_profiles(사업장) · biz_categories(매출/원가/비용 항목) · biz_entries(기록)
--   · 새 함수 3개: biz_monthly_summary(월별 집계) · biz_export(백업) · biz_import(복원)
--   · 보안(RLS): 본인 데이터만 조회·수정. 기록 추가·수정은 Business 이용 권한이 있을 때만,
--     조회·삭제는 권한이 끝난 뒤에도 본인 데이터에 한해 가능(내려받기·정리 보장)
--   · 계정을 삭제하면 본인의 Business 데이터도 함께 삭제됩니다 (auth.users 연쇄 삭제)
--   · 롤백: 1011-business-core-rollback.sql (※ 저장된 Business 데이터가 모두 삭제됩니다)
-- ============================================================

create table if not exists public.biz_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  template_key text,
  currency text not null default 'KRW',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists biz_profiles_user_idx on public.biz_profiles(user_id);

create table if not exists public.biz_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  profile_id uuid not null references public.biz_profiles(id) on delete cascade,
  kind text not null check (kind in ('revenue','cogs','expense')),
  name text not null check (char_length(name) between 1 and 40),
  behavior text not null default 'variable' check (behavior in ('variable','fixed')),
  sort int not null default 0,
  archived boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists biz_categories_profile_idx on public.biz_categories(profile_id);

create table if not exists public.biz_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  profile_id uuid not null references public.biz_profiles(id) on delete cascade,
  category_id uuid not null references public.biz_categories(id) on delete restrict,
  entry_date date not null,
  amount numeric(18,2) not null check (amount >= 0 and amount < 1000000000000),
  memo text check (memo is null or char_length(memo) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists biz_entries_profile_date_idx on public.biz_entries(profile_id, entry_date);
create index if not exists biz_entries_category_idx on public.biz_entries(category_id);

alter table public.biz_profiles enable row level security;
alter table public.biz_categories enable row level security;
alter table public.biz_entries enable row level security;

drop policy if exists biz_profiles_sel on public.biz_profiles;
drop policy if exists biz_profiles_ins on public.biz_profiles;
drop policy if exists biz_profiles_upd on public.biz_profiles;
drop policy if exists biz_profiles_del on public.biz_profiles;
create policy biz_profiles_sel on public.biz_profiles for select to authenticated using (user_id = auth.uid());
create policy biz_profiles_ins on public.biz_profiles for insert to authenticated
  with check (user_id = auth.uid() and public.has_service_access('business'));
create policy biz_profiles_upd on public.biz_profiles for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and public.has_service_access('business'));
create policy biz_profiles_del on public.biz_profiles for delete to authenticated using (user_id = auth.uid());

drop policy if exists biz_categories_sel on public.biz_categories;
drop policy if exists biz_categories_ins on public.biz_categories;
drop policy if exists biz_categories_upd on public.biz_categories;
drop policy if exists biz_categories_del on public.biz_categories;
create policy biz_categories_sel on public.biz_categories for select to authenticated using (user_id = auth.uid());
create policy biz_categories_ins on public.biz_categories for insert to authenticated
  with check (user_id = auth.uid() and public.has_service_access('business')
    and exists (select 1 from public.biz_profiles p where p.id = profile_id and p.user_id = auth.uid()));
create policy biz_categories_upd on public.biz_categories for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.has_service_access('business')
    and exists (select 1 from public.biz_profiles p where p.id = profile_id and p.user_id = auth.uid()));
create policy biz_categories_del on public.biz_categories for delete to authenticated using (user_id = auth.uid());

drop policy if exists biz_entries_sel on public.biz_entries;
drop policy if exists biz_entries_ins on public.biz_entries;
drop policy if exists biz_entries_upd on public.biz_entries;
drop policy if exists biz_entries_del on public.biz_entries;
create policy biz_entries_sel on public.biz_entries for select to authenticated using (user_id = auth.uid());
create policy biz_entries_ins on public.biz_entries for insert to authenticated
  with check (user_id = auth.uid() and public.has_service_access('business')
    and exists (select 1 from public.biz_categories c where c.id = category_id and c.profile_id = biz_entries.profile_id and c.user_id = auth.uid()));
create policy biz_entries_upd on public.biz_entries for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.has_service_access('business')
    and exists (select 1 from public.biz_categories c where c.id = category_id and c.profile_id = biz_entries.profile_id and c.user_id = auth.uid()));
create policy biz_entries_del on public.biz_entries for delete to authenticated using (user_id = auth.uid());

revoke all on public.biz_profiles, public.biz_categories, public.biz_entries from anon, public;
grant select, insert, update, delete on public.biz_profiles, public.biz_categories, public.biz_entries to authenticated;

-- 월별·항목별 합계 (손익 대시보드용) — RLS 적용(security invoker): 본인 데이터만 집계
create or replace function public.biz_monthly_summary(p_profile uuid, p_from date, p_to date)
returns table(month date, category_id uuid, total numeric, cnt bigint)
language sql stable security invoker set search_path = public as $$
  select date_trunc('month', e.entry_date)::date, e.category_id, sum(e.amount), count(*)
    from public.biz_entries e
   where e.profile_id = p_profile and e.user_id = auth.uid()
     and e.entry_date >= p_from and e.entry_date < p_to
   group by 1, 2
$$;

-- 백업: 본인의 Business 데이터 전체(JSON). 통합 백업 파일의 "business" 섹션에 들어갑니다.
create or replace function public.biz_export()
returns jsonb language plpgsql stable security invoker set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  return jsonb_build_object(
    'app', 'datasmith-business', 'version', 1,
    'exported_at', to_char(now(), 'YYYY-MM-DD"T"HH24:MI:SS'),
    'profiles',   (select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at), '[]'::jsonb) from public.biz_profiles t where t.user_id = me),
    'categories', (select coalesce(jsonb_agg(to_jsonb(t) order by t.sort, t.created_at), '[]'::jsonb) from public.biz_categories t where t.user_id = me),
    'entries',    (select coalesce(jsonb_agg(to_jsonb(t) order by t.entry_date, t.created_at), '[]'::jsonb) from public.biz_entries t where t.user_id = me)
  );
end $$;

-- 복원: 현재 Business 데이터를 백업 시점의 내용으로 교체(한 트랜잭션 — 중간에 실패하면 전부 취소되어 기존 데이터 유지)
create or replace function public.biz_import(p_json jsonb)
returns jsonb language plpgsql security invoker set search_path = public as $$
declare me uuid := auth.uid(); n_p int := 0; n_c int := 0; n_e int := 0; r jsonb;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not public.has_service_access('business') then raise exception 'NO_ACCESS'; end if;
  if p_json is null or p_json->>'app' <> 'datasmith-business' then raise exception 'INVALID_BACKUP'; end if;

  delete from public.biz_entries where user_id = me;
  delete from public.biz_categories where user_id = me;
  delete from public.biz_profiles where user_id = me;

  for r in select * from jsonb_array_elements(coalesce(p_json->'profiles','[]'::jsonb)) loop
    insert into public.biz_profiles(id, user_id, name, template_key, currency, created_at, updated_at)
    values ((r->>'id')::uuid, me, r->>'name', r->>'template_key', coalesce(r->>'currency','KRW'),
            coalesce((r->>'created_at')::timestamptz, now()), coalesce((r->>'updated_at')::timestamptz, now()));
    n_p := n_p + 1;
  end loop;
  for r in select * from jsonb_array_elements(coalesce(p_json->'categories','[]'::jsonb)) loop
    insert into public.biz_categories(id, user_id, profile_id, kind, name, behavior, sort, archived, created_at)
    values ((r->>'id')::uuid, me, (r->>'profile_id')::uuid, r->>'kind', r->>'name', coalesce(r->>'behavior','variable'),
            coalesce((r->>'sort')::int, 0), coalesce((r->>'archived')::boolean, false), coalesce((r->>'created_at')::timestamptz, now()));
    n_c := n_c + 1;
  end loop;
  for r in select * from jsonb_array_elements(coalesce(p_json->'entries','[]'::jsonb)) loop
    insert into public.biz_entries(id, user_id, profile_id, category_id, entry_date, amount, memo, created_at, updated_at)
    values ((r->>'id')::uuid, me, (r->>'profile_id')::uuid, (r->>'category_id')::uuid, (r->>'entry_date')::date,
            (r->>'amount')::numeric, r->>'memo', coalesce((r->>'created_at')::timestamptz, now()), coalesce((r->>'updated_at')::timestamptz, now()));
    n_e := n_e + 1;
  end loop;
  return jsonb_build_object('profiles', n_p, 'categories', n_c, 'entries', n_e);
end $$;

revoke all on function public.biz_monthly_summary(uuid, date, date) from public, anon;
revoke all on function public.biz_export() from public, anon;
revoke all on function public.biz_import(jsonb) from public, anon;
grant execute on function public.biz_monthly_summary(uuid, date, date) to authenticated;
grant execute on function public.biz_export() to authenticated;
grant execute on function public.biz_import(jsonb) to authenticated;

-- >>>>>>>>>> 1012-service-labels-final.sql <<<<<<<<<<
-- ============================================================
-- [1012] 서비스 표시명 최종 정리 — 이용 권한 알림 문구 (선택 SQL · 재실행 안전)
--   실행 위치: Supabase SQL Editor (전체 실행)  ·  실행 순서: 1010 이후(언제든 가능)
--   필요 여부: 선택 — 실행하지 않아도 화면에서는 과거 명칭이 자동으로 현재 명칭으로 표시됩니다.
--              실행하면 앞으로 새로 만들어지는 알림 문구 자체가 처음부터 올바르게 저장됩니다.
--
--   변경 내용: 함수 1개(os_notify_entitlement)의 "표시 문자열"만 교체
--     livfolio→DATASMITH Asset · moapet→DATASMITH Pet · resume→DATASMITH CV · business→DATASMITH Business
--   · 테이블·컬럼·RLS·기존 알림 데이터·서비스 내부 키는 변경 없음
--   · 롤백: 1012-service-labels-final-rollback.sql (973 의 이전 문구로 되돌림)
-- ============================================================
create or replace function public.os_notify_entitlement() returns trigger
language plpgsql security definer set search_path = public as $$
declare lbl text;
begin
  select case new.service_key when 'livfolio' then 'DATASMITH Asset' when 'moapet' then 'DATASMITH Pet'
         when 'resume' then 'DATASMITH CV' when 'business' then 'DATASMITH Business' else new.service_key end into lbl;
  insert into public.livera_notifications(user_id, svc, notification_type, title, body, href, important, dedupe_key)
  values (new.user_id, new.service_key, 'entitlement',
    lbl || ' 이용 권한이 추가되었습니다.',
    case new.source when 'free7' then '7일 무료 체험이 시작되었습니다.'
                    when 'admin' then '운영자가 이용 권한을 부여했습니다.'
                    else '이용 권한이 활성화되었습니다.' end
    || case when new.expires_at is null then '' else ' · 만료: ' || to_char(new.expires_at, 'YYYY-MM-DD HH24:MI') end,
    '/', new.source = 'admin',
    'svc:' || new.user_id || ':' || new.service_key || ':' || coalesce(new.source, 'x'))
  on conflict do nothing;
  return new;
end $$;

-- >>>>>>>>>> 1013-business-inventory.sql <<<<<<<<<<
-- ============================================================
-- [1013] DATASMITH Business 3단계 — 재고·유통기한 관리 (선택 SQL · 재실행 안전)
--   실행 위치: Supabase SQL Editor (전체 실행)
--   실행 순서: 1010 → 1011 → 1013   (1011 을 먼저 실행해야 합니다)
--   필요 여부: Business 의 「재고」 탭을 쓰려면 필요 / 안 쓰면 실행하지 않아도 됩니다
--
--   변경 내용
--   · 새 테이블 2개: biz_items(재고 품목) · biz_stock_moves(입고·사용·폐기·실사조정 내역)
--   · 보안(RLS): 1011 과 동일 — 본인 데이터만, 기록 추가·수정은 Business 이용 권한이 있을 때만
--   · 기존 함수 2개 확장: biz_export / biz_import 에 재고 데이터를 포함
--     (기존 백업 파일에 재고 항목이 없으면 현재 재고 데이터는 건드리지 않습니다)
--   · 1011 의 테이블·기존 데이터는 변경 없음
--   · 롤백: 1013-business-inventory-rollback.sql (※ 저장된 재고 데이터가 삭제됩니다)
-- ============================================================

create table if not exists public.biz_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  profile_id uuid not null references public.biz_profiles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  unit text not null default '개' check (char_length(unit) between 1 and 10),
  min_qty numeric(18,3) check (min_qty is null or min_qty >= 0),
  shelf_days int check (shelf_days is null or (shelf_days between 1 and 3650)),
  archived boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists biz_items_profile_idx on public.biz_items(profile_id);

create table if not exists public.biz_stock_moves (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  profile_id uuid not null references public.biz_profiles(id) on delete cascade,
  item_id uuid not null references public.biz_items(id) on delete cascade,
  move_date date not null,
  kind text not null check (kind in ('in','use','waste','adjust')),
  qty numeric(18,3) not null check ((kind = 'adjust' and qty <> 0) or (kind <> 'adjust' and qty > 0)),
  unit_cost numeric(18,2) check (unit_cost is null or unit_cost >= 0),
  expiry_date date,
  memo text check (memo is null or char_length(memo) <= 200),
  created_at timestamptz not null default now()
);
create index if not exists biz_stock_moves_item_idx on public.biz_stock_moves(item_id, move_date);
create index if not exists biz_stock_moves_profile_idx on public.biz_stock_moves(profile_id, move_date);

alter table public.biz_items enable row level security;
alter table public.biz_stock_moves enable row level security;

drop policy if exists biz_items_sel on public.biz_items;
drop policy if exists biz_items_ins on public.biz_items;
drop policy if exists biz_items_upd on public.biz_items;
drop policy if exists biz_items_del on public.biz_items;
create policy biz_items_sel on public.biz_items for select to authenticated using (user_id = auth.uid());
create policy biz_items_ins on public.biz_items for insert to authenticated
  with check (user_id = auth.uid() and public.has_service_access('business')
    and exists (select 1 from public.biz_profiles p where p.id = profile_id and p.user_id = auth.uid()));
create policy biz_items_upd on public.biz_items for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.has_service_access('business')
    and exists (select 1 from public.biz_profiles p where p.id = profile_id and p.user_id = auth.uid()));
create policy biz_items_del on public.biz_items for delete to authenticated using (user_id = auth.uid());

drop policy if exists biz_moves_sel on public.biz_stock_moves;
drop policy if exists biz_moves_ins on public.biz_stock_moves;
drop policy if exists biz_moves_upd on public.biz_stock_moves;
drop policy if exists biz_moves_del on public.biz_stock_moves;
create policy biz_moves_sel on public.biz_stock_moves for select to authenticated using (user_id = auth.uid());
create policy biz_moves_ins on public.biz_stock_moves for insert to authenticated
  with check (user_id = auth.uid() and public.has_service_access('business')
    and exists (select 1 from public.biz_items i where i.id = item_id and i.profile_id = biz_stock_moves.profile_id and i.user_id = auth.uid()));
create policy biz_moves_upd on public.biz_stock_moves for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.has_service_access('business')
    and exists (select 1 from public.biz_items i where i.id = item_id and i.profile_id = biz_stock_moves.profile_id and i.user_id = auth.uid()));
create policy biz_moves_del on public.biz_stock_moves for delete to authenticated using (user_id = auth.uid());

revoke all on public.biz_items, public.biz_stock_moves from anon, public;
grant select, insert, update, delete on public.biz_items, public.biz_stock_moves to authenticated;

-- 백업(재고 포함) — 1011 버전을 대체합니다
create or replace function public.biz_export()
returns jsonb language plpgsql stable security invoker set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  return jsonb_build_object(
    'app', 'datasmith-business', 'version', 2,
    'exported_at', to_char(now(), 'YYYY-MM-DD"T"HH24:MI:SS'),
    'profiles',   (select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at), '[]'::jsonb) from public.biz_profiles t where t.user_id = me),
    'categories', (select coalesce(jsonb_agg(to_jsonb(t) order by t.sort, t.created_at), '[]'::jsonb) from public.biz_categories t where t.user_id = me),
    'entries',    (select coalesce(jsonb_agg(to_jsonb(t) order by t.entry_date, t.created_at), '[]'::jsonb) from public.biz_entries t where t.user_id = me),
    'items',      (select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at), '[]'::jsonb) from public.biz_items t where t.user_id = me),
    'stock_moves',(select coalesce(jsonb_agg(to_jsonb(t) order by t.move_date, t.created_at), '[]'::jsonb) from public.biz_stock_moves t where t.user_id = me)
  );
end $$;

-- 복원(재고 포함) — 한 트랜잭션. 백업에 재고 키(items)가 없으면(1011 시절 백업) 현재 재고는 그대로 둡니다
create or replace function public.biz_import(p_json jsonb)
returns jsonb language plpgsql security invoker set search_path = public as $$
declare me uuid := auth.uid(); n_p int := 0; n_c int := 0; n_e int := 0; n_i int := 0; n_m int := 0; r jsonb; has_inv boolean;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not public.has_service_access('business') then raise exception 'NO_ACCESS'; end if;
  if p_json is null or p_json->>'app' <> 'datasmith-business' then raise exception 'INVALID_BACKUP'; end if;
  has_inv := p_json ? 'items';

  if has_inv then
    delete from public.biz_stock_moves where user_id = me;
    delete from public.biz_items where user_id = me;
  else   -- 1011 시절 백업: 현재 재고를 임시 보관했다가, 같은 사업장이 복원되면 그대로 되돌려 놓습니다
    create temp table _bz_items on commit drop as select * from public.biz_items where user_id = me;
    create temp table _bz_moves on commit drop as select * from public.biz_stock_moves where user_id = me;
  end if;
  delete from public.biz_entries where user_id = me;
  delete from public.biz_categories where user_id = me;
  delete from public.biz_profiles where user_id = me;

  for r in select * from jsonb_array_elements(coalesce(p_json->'profiles','[]'::jsonb)) loop
    insert into public.biz_profiles(id, user_id, name, template_key, currency, created_at, updated_at)
    values ((r->>'id')::uuid, me, r->>'name', r->>'template_key', coalesce(r->>'currency','KRW'),
            coalesce((r->>'created_at')::timestamptz, now()), coalesce((r->>'updated_at')::timestamptz, now()));
    n_p := n_p + 1;
  end loop;
  for r in select * from jsonb_array_elements(coalesce(p_json->'categories','[]'::jsonb)) loop
    insert into public.biz_categories(id, user_id, profile_id, kind, name, behavior, sort, archived, created_at)
    values ((r->>'id')::uuid, me, (r->>'profile_id')::uuid, r->>'kind', r->>'name', coalesce(r->>'behavior','variable'),
            coalesce((r->>'sort')::int, 0), coalesce((r->>'archived')::boolean, false), coalesce((r->>'created_at')::timestamptz, now()));
    n_c := n_c + 1;
  end loop;
  for r in select * from jsonb_array_elements(coalesce(p_json->'entries','[]'::jsonb)) loop
    insert into public.biz_entries(id, user_id, profile_id, category_id, entry_date, amount, memo, created_at, updated_at)
    values ((r->>'id')::uuid, me, (r->>'profile_id')::uuid, (r->>'category_id')::uuid, (r->>'entry_date')::date,
            (r->>'amount')::numeric, r->>'memo', coalesce((r->>'created_at')::timestamptz, now()), coalesce((r->>'updated_at')::timestamptz, now()));
    n_e := n_e + 1;
  end loop;
  if has_inv then
    for r in select * from jsonb_array_elements(coalesce(p_json->'items','[]'::jsonb)) loop
      insert into public.biz_items(id, user_id, profile_id, name, unit, min_qty, shelf_days, archived, created_at)
      values ((r->>'id')::uuid, me, (r->>'profile_id')::uuid, r->>'name', coalesce(r->>'unit','개'), (r->>'min_qty')::numeric,
              (r->>'shelf_days')::int, coalesce((r->>'archived')::boolean, false), coalesce((r->>'created_at')::timestamptz, now()));
      n_i := n_i + 1;
    end loop;
    for r in select * from jsonb_array_elements(coalesce(p_json->'stock_moves','[]'::jsonb)) loop
      insert into public.biz_stock_moves(id, user_id, profile_id, item_id, move_date, kind, qty, unit_cost, expiry_date, memo, created_at)
      values ((r->>'id')::uuid, me, (r->>'profile_id')::uuid, (r->>'item_id')::uuid, (r->>'move_date')::date, r->>'kind',
              (r->>'qty')::numeric, (r->>'unit_cost')::numeric, (r->>'expiry_date')::date, r->>'memo', coalesce((r->>'created_at')::timestamptz, now()));
      n_m := n_m + 1;
    end loop;
  else
    insert into public.biz_items select * from _bz_items i where exists (select 1 from public.biz_profiles p where p.id = i.profile_id and p.user_id = me);
    get diagnostics n_i = row_count;
    insert into public.biz_stock_moves select * from _bz_moves m where exists (select 1 from public.biz_items i where i.id = m.item_id);
    get diagnostics n_m = row_count;
  end if;
  return jsonb_build_object('profiles', n_p, 'categories', n_c, 'entries', n_e, 'items', n_i, 'stock_moves', n_m);
end $$;

revoke all on function public.biz_export() from public, anon;
revoke all on function public.biz_import(jsonb) from public, anon;
grant execute on function public.biz_export() to authenticated;
grant execute on function public.biz_import(jsonb) to authenticated;

-- >>>>>>>>>> 1014-business-ops.sql <<<<<<<<<<
-- ============================================================
-- [1014] DATASMITH Business 4단계 — 고정비 관리 · 감가상각 자산 · 세금 계산 저장 (선택 SQL · 재실행 안전)
--   실행 위치: Supabase SQL Editor (전체 실행)
--   실행 순서: 1010 → 1011 → 1013 → 1014   (앞의 SQL 이 먼저 실행되어 있어야 합니다)
--   필요 여부: Business 의 「고정비」「자산(감가상각)」「세금 계산 저장」 기능을 쓰려면 필요 / 안 쓰면 실행하지 않아도 됩니다
--
--   변경 내용
--   · 새 테이블 3개: biz_fixed_costs(고정비 등록) · biz_assets(감가상각 자산) · biz_tax_calcs(세금 계산 저장)
--   · 보안(RLS): 1011 과 동일 — 본인 데이터만, 추가·수정은 Business 이용 권한이 있을 때만
--   · 기존 함수 2개 확장: biz_export / biz_import (백업 version 3). 백업 파일에 새 항목이 없으면 현재 데이터는 건드리지 않습니다
--   · 기존 테이블·데이터는 변경 없음
--   · 롤백: 1014-business-ops-rollback.sql (※ 저장된 고정비·자산·세금 계산 데이터가 삭제됩니다)
-- ============================================================

create table if not exists public.biz_fixed_costs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  profile_id uuid not null references public.biz_profiles(id) on delete cascade,
  category_id uuid not null references public.biz_categories(id) on delete restrict,
  name text not null check (char_length(name) between 1 and 40),
  amount numeric(18,2) not null check (amount > 0 and amount < 1000000000000),
  day_of_month int not null default 1 check (day_of_month between 1 and 31),
  start_date date not null,
  end_date date,
  active boolean not null default true,
  memo text check (memo is null or char_length(memo) <= 200),
  created_at timestamptz not null default now(),
  check (end_date is null or end_date >= start_date)
);
create index if not exists biz_fixed_costs_profile_idx on public.biz_fixed_costs(profile_id);

create table if not exists public.biz_assets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  profile_id uuid not null references public.biz_profiles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  group_key text not null default 'furniture' check (group_key in ('furniture','machine','vehicle','interior','software','other')),
  purchase_date date not null,
  cost numeric(18,2) not null check (cost > 0 and cost < 1000000000000),
  life_years int not null check (life_years between 1 and 60),
  residual numeric(18,2) not null default 0 check (residual >= 0),
  disposed_date date,
  memo text check (memo is null or char_length(memo) <= 200),
  created_at timestamptz not null default now(),
  check (residual <= cost),
  check (disposed_date is null or disposed_date >= purchase_date)
);
create index if not exists biz_assets_profile_idx on public.biz_assets(profile_id);

create table if not exists public.biz_tax_calcs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  profile_id uuid not null references public.biz_profiles(id) on delete cascade,
  kind text not null check (kind in ('withhold','vat_general','vat_simple','income','corp')),
  label text not null default '' check (char_length(label) <= 60),
  inputs jsonb not null default '{}'::jsonb,
  result jsonb not null default '{}'::jsonb,
  basis text check (basis is null or char_length(basis) <= 80),
  created_at timestamptz not null default now()
);
create index if not exists biz_tax_calcs_profile_idx on public.biz_tax_calcs(profile_id, created_at desc);

alter table public.biz_fixed_costs enable row level security;
drop policy if exists fx_sel on public.biz_fixed_costs;
drop policy if exists fx_ins on public.biz_fixed_costs;
drop policy if exists fx_upd on public.biz_fixed_costs;
drop policy if exists fx_del on public.biz_fixed_costs;
create policy fx_sel on public.biz_fixed_costs for select to authenticated using (user_id = auth.uid());
create policy fx_ins on public.biz_fixed_costs for insert to authenticated
  with check (user_id = auth.uid() and public.has_service_access('business')
    and exists (select 1 from public.biz_profiles p where p.id = profile_id and p.user_id = auth.uid()));
create policy fx_upd on public.biz_fixed_costs for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.has_service_access('business')
    and exists (select 1 from public.biz_profiles p where p.id = profile_id and p.user_id = auth.uid()));
create policy fx_del on public.biz_fixed_costs for delete to authenticated using (user_id = auth.uid());
alter table public.biz_assets enable row level security;
drop policy if exists as_sel on public.biz_assets;
drop policy if exists as_ins on public.biz_assets;
drop policy if exists as_upd on public.biz_assets;
drop policy if exists as_del on public.biz_assets;
create policy as_sel on public.biz_assets for select to authenticated using (user_id = auth.uid());
create policy as_ins on public.biz_assets for insert to authenticated
  with check (user_id = auth.uid() and public.has_service_access('business')
    and exists (select 1 from public.biz_profiles p where p.id = profile_id and p.user_id = auth.uid()));
create policy as_upd on public.biz_assets for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.has_service_access('business')
    and exists (select 1 from public.biz_profiles p where p.id = profile_id and p.user_id = auth.uid()));
create policy as_del on public.biz_assets for delete to authenticated using (user_id = auth.uid());
alter table public.biz_tax_calcs enable row level security;
drop policy if exists tx_sel on public.biz_tax_calcs;
drop policy if exists tx_ins on public.biz_tax_calcs;
drop policy if exists tx_upd on public.biz_tax_calcs;
drop policy if exists tx_del on public.biz_tax_calcs;
create policy tx_sel on public.biz_tax_calcs for select to authenticated using (user_id = auth.uid());
create policy tx_ins on public.biz_tax_calcs for insert to authenticated
  with check (user_id = auth.uid() and public.has_service_access('business')
    and exists (select 1 from public.biz_profiles p where p.id = profile_id and p.user_id = auth.uid()));
create policy tx_upd on public.biz_tax_calcs for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.has_service_access('business')
    and exists (select 1 from public.biz_profiles p where p.id = profile_id and p.user_id = auth.uid()));
create policy tx_del on public.biz_tax_calcs for delete to authenticated using (user_id = auth.uid());
revoke all on public.biz_fixed_costs, public.biz_assets, public.biz_tax_calcs from anon, public;
grant select, insert, update, delete on public.biz_fixed_costs, public.biz_assets, public.biz_tax_calcs to authenticated;

-- 백업(version 3: 고정비·자산·세금 계산 포함) — 1013 버전을 대체합니다
create or replace function public.biz_export()
returns jsonb language plpgsql stable security invoker set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  return jsonb_build_object(
    'app', 'datasmith-business', 'version', 3,
    'exported_at', to_char(now(), 'YYYY-MM-DD"T"HH24:MI:SS'),
    'profiles',   (select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at), '[]'::jsonb) from public.biz_profiles t where t.user_id = me),
    'categories', (select coalesce(jsonb_agg(to_jsonb(t) order by t.sort, t.created_at), '[]'::jsonb) from public.biz_categories t where t.user_id = me),
    'entries',    (select coalesce(jsonb_agg(to_jsonb(t) order by t.entry_date, t.created_at), '[]'::jsonb) from public.biz_entries t where t.user_id = me),
    'items',      (select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at), '[]'::jsonb) from public.biz_items t where t.user_id = me),
    'stock_moves',(select coalesce(jsonb_agg(to_jsonb(t) order by t.move_date, t.created_at), '[]'::jsonb) from public.biz_stock_moves t where t.user_id = me),
    'fixed_costs',(select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at), '[]'::jsonb) from public.biz_fixed_costs t where t.user_id = me),
    'assets',     (select coalesce(jsonb_agg(to_jsonb(t) order by t.purchase_date, t.created_at), '[]'::jsonb) from public.biz_assets t where t.user_id = me),
    'tax_calcs',  (select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at), '[]'::jsonb) from public.biz_tax_calcs t where t.user_id = me)
  );
end $$;

-- 복원(version 1~3 모두 가능) — 한 트랜잭션. 백업에 해당 키가 없으면 그 데이터는 현재 것을 그대로 둡니다
create or replace function public.biz_import(p_json jsonb)
returns jsonb language plpgsql security invoker set search_path = public as $$
declare me uuid := auth.uid(); n_p int := 0; n_c int := 0; n_e int := 0; n_i int := 0; n_m int := 0; n_f int := 0; n_a int := 0; n_t int := 0;
        r jsonb; has_inv boolean; has_fx boolean; has_as boolean; has_tx boolean;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not public.has_service_access('business') then raise exception 'NO_ACCESS'; end if;
  if p_json is null or p_json->>'app' <> 'datasmith-business' then raise exception 'INVALID_BACKUP'; end if;
  has_inv := p_json ? 'items'; has_fx := p_json ? 'fixed_costs'; has_as := p_json ? 'assets'; has_tx := p_json ? 'tax_calcs';

  if has_inv then
    delete from public.biz_stock_moves where user_id = me;
    delete from public.biz_items where user_id = me;
  else
    create temp table _bz_items on commit drop as select * from public.biz_items where user_id = me;
    create temp table _bz_moves on commit drop as select * from public.biz_stock_moves where user_id = me;
  end if;
  if has_fx then delete from public.biz_fixed_costs where user_id = me;
  else
    create temp table _bz_fx on commit drop as select * from public.biz_fixed_costs where user_id = me;
    delete from public.biz_fixed_costs where user_id = me;   -- 항목(categories)을 교체하려면 먼저 비워야 합니다(복원 후 되돌려 놓음)
  end if;
  if has_as then delete from public.biz_assets where user_id = me;
  else create temp table _bz_as on commit drop as select * from public.biz_assets where user_id = me; end if;
  if has_tx then delete from public.biz_tax_calcs where user_id = me;
  else create temp table _bz_tx on commit drop as select * from public.biz_tax_calcs where user_id = me; end if;

  delete from public.biz_entries where user_id = me;
  delete from public.biz_categories where user_id = me;
  delete from public.biz_profiles where user_id = me;

  for r in select * from jsonb_array_elements(coalesce(p_json->'profiles','[]'::jsonb)) loop
    insert into public.biz_profiles(id, user_id, name, template_key, currency, created_at, updated_at)
    values ((r->>'id')::uuid, me, r->>'name', r->>'template_key', coalesce(r->>'currency','KRW'),
            coalesce((r->>'created_at')::timestamptz, now()), coalesce((r->>'updated_at')::timestamptz, now()));
    n_p := n_p + 1;
  end loop;
  for r in select * from jsonb_array_elements(coalesce(p_json->'categories','[]'::jsonb)) loop
    insert into public.biz_categories(id, user_id, profile_id, kind, name, behavior, sort, archived, created_at)
    values ((r->>'id')::uuid, me, (r->>'profile_id')::uuid, r->>'kind', r->>'name', coalesce(r->>'behavior','variable'),
            coalesce((r->>'sort')::int, 0), coalesce((r->>'archived')::boolean, false), coalesce((r->>'created_at')::timestamptz, now()));
    n_c := n_c + 1;
  end loop;
  for r in select * from jsonb_array_elements(coalesce(p_json->'entries','[]'::jsonb)) loop
    insert into public.biz_entries(id, user_id, profile_id, category_id, entry_date, amount, memo, created_at, updated_at)
    values ((r->>'id')::uuid, me, (r->>'profile_id')::uuid, (r->>'category_id')::uuid, (r->>'entry_date')::date,
            (r->>'amount')::numeric, r->>'memo', coalesce((r->>'created_at')::timestamptz, now()), coalesce((r->>'updated_at')::timestamptz, now()));
    n_e := n_e + 1;
  end loop;

  if has_inv then
    for r in select * from jsonb_array_elements(coalesce(p_json->'items','[]'::jsonb)) loop
      insert into public.biz_items(id, user_id, profile_id, name, unit, min_qty, shelf_days, archived, created_at)
      values ((r->>'id')::uuid, me, (r->>'profile_id')::uuid, r->>'name', coalesce(r->>'unit','개'), (r->>'min_qty')::numeric,
              (r->>'shelf_days')::int, coalesce((r->>'archived')::boolean, false), coalesce((r->>'created_at')::timestamptz, now()));
      n_i := n_i + 1;
    end loop;
    for r in select * from jsonb_array_elements(coalesce(p_json->'stock_moves','[]'::jsonb)) loop
      insert into public.biz_stock_moves(id, user_id, profile_id, item_id, move_date, kind, qty, unit_cost, expiry_date, memo, created_at)
      values ((r->>'id')::uuid, me, (r->>'profile_id')::uuid, (r->>'item_id')::uuid, (r->>'move_date')::date, r->>'kind',
              (r->>'qty')::numeric, (r->>'unit_cost')::numeric, (r->>'expiry_date')::date, r->>'memo', coalesce((r->>'created_at')::timestamptz, now()));
      n_m := n_m + 1;
    end loop;
  else
    insert into public.biz_items select * from _bz_items i where exists (select 1 from public.biz_profiles p where p.id = i.profile_id and p.user_id = me);
    get diagnostics n_i = row_count;
    insert into public.biz_stock_moves select * from _bz_moves m where exists (select 1 from public.biz_items i where i.id = m.item_id);
    get diagnostics n_m = row_count;
  end if;

  if has_fx then
    for r in select * from jsonb_array_elements(coalesce(p_json->'fixed_costs','[]'::jsonb)) loop
      insert into public.biz_fixed_costs(id, user_id, profile_id, category_id, name, amount, day_of_month, start_date, end_date, active, memo, created_at)
      values ((r->>'id')::uuid, me, (r->>'profile_id')::uuid, (r->>'category_id')::uuid, r->>'name', (r->>'amount')::numeric,
              coalesce((r->>'day_of_month')::int, 1), (r->>'start_date')::date, (r->>'end_date')::date, coalesce((r->>'active')::boolean, true),
              r->>'memo', coalesce((r->>'created_at')::timestamptz, now()));
      n_f := n_f + 1;
    end loop;
  else
    insert into public.biz_fixed_costs select * from _bz_fx f where exists (select 1 from public.biz_categories c where c.id = f.category_id and c.user_id = me);
    get diagnostics n_f = row_count;
  end if;
  if has_as then
    for r in select * from jsonb_array_elements(coalesce(p_json->'assets','[]'::jsonb)) loop
      insert into public.biz_assets(id, user_id, profile_id, name, group_key, purchase_date, cost, life_years, residual, disposed_date, memo, created_at)
      values ((r->>'id')::uuid, me, (r->>'profile_id')::uuid, r->>'name', coalesce(r->>'group_key','furniture'), (r->>'purchase_date')::date,
              (r->>'cost')::numeric, (r->>'life_years')::int, coalesce((r->>'residual')::numeric, 0), (r->>'disposed_date')::date,
              r->>'memo', coalesce((r->>'created_at')::timestamptz, now()));
      n_a := n_a + 1;
    end loop;
  else
    insert into public.biz_assets select * from _bz_as a where exists (select 1 from public.biz_profiles p where p.id = a.profile_id and p.user_id = me);
    get diagnostics n_a = row_count;
  end if;
  if has_tx then
    for r in select * from jsonb_array_elements(coalesce(p_json->'tax_calcs','[]'::jsonb)) loop
      insert into public.biz_tax_calcs(id, user_id, profile_id, kind, label, inputs, result, basis, created_at)
      values ((r->>'id')::uuid, me, (r->>'profile_id')::uuid, r->>'kind', coalesce(r->>'label',''), coalesce(r->'inputs','{}'::jsonb),
              coalesce(r->'result','{}'::jsonb), r->>'basis', coalesce((r->>'created_at')::timestamptz, now()));
      n_t := n_t + 1;
    end loop;
  else
    insert into public.biz_tax_calcs select * from _bz_tx x where exists (select 1 from public.biz_profiles p where p.id = x.profile_id and p.user_id = me);
    get diagnostics n_t = row_count;
  end if;
  return jsonb_build_object('profiles', n_p, 'categories', n_c, 'entries', n_e, 'items', n_i, 'stock_moves', n_m, 'fixed_costs', n_f, 'assets', n_a, 'tax_calcs', n_t);
end $$;

revoke all on function public.biz_export() from public, anon;
revoke all on function public.biz_import(jsonb) from public, anon;
grant execute on function public.biz_export() to authenticated;
grant execute on function public.biz_import(jsonb) to authenticated;

-- >>>>>>>>>> 1015-business-members.sql <<<<<<<<<<
-- ============================================================
-- [1015] DATASMITH Business 5단계 — 사업장 멤버 공유·권한 (선택 SQL · 재실행 안전)
--   실행 위치: Supabase SQL Editor (전체 실행)
--   실행 순서: 1010 → 1011 → 1013 → 1014 → 1015   (앞의 SQL 이 먼저 실행되어 있어야 합니다)
--   필요 여부: 「멤버 공유」 기능을 쓰려면 필요 / 안 쓰면 실행하지 않아도 됩니다 (실행하지 않으면 지금과 똑같이 본인만 사용)
--
--   변경 내용
--   · 새 테이블 3개: biz_members(사업장 멤버·권한) · biz_invites(초대 코드, 코드는 암호화(해시)해서만 저장) · biz_invite_attempts(초대 코드 무차별 입력 방지)
--   · 새 함수: 권한 판정(biz_can 등) · 초대 코드 발급/수락 · 멤버 권한 변경 · 멤버 이름 조회 · biz_is_member
--   · 기존 Business 테이블 8개의 보안 규칙(RLS) 교체: 「본인 것만」 → 「사업장 마스터 또는 마스터가 초대·허용한 멤버」
--       - 마스터(= 사업장을 만든 사람)는 지금과 똑같이 모든 권한을 가집니다
--       - 멤버는 해당 사업장에 한해, 마스터가 정한 메뉴별 권한(없음/보기/편집)만 가집니다
--       - 멤버가 입력한 기록의 소유자는 항상 마스터이며, 멤버가 탈퇴·제거돼도 기록은 마스터에게 남습니다
--       - 쓰기(추가·수정)는 마스터의 Business 이용 권한이 유효할 때만 가능합니다(조회·삭제 보장은 기존과 동일)
--   · biz_monthly_summary 교체(권한 확인 포함) · biz_entries 에 입력자(created_by) 열 추가
--   · 기존 데이터는 수정·삭제하지 않습니다
--   · 롤백: 1015-business-members-rollback.sql (※ 멤버 연결·초대 코드가 삭제되고 기존(본인 전용) 규칙으로 돌아갑니다)
-- ============================================================

alter table public.biz_entries add column if not exists created_by uuid default auth.uid();

create table if not exists public.biz_members (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.biz_profiles(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null default '멤버' check (char_length(display_name) between 1 and 20),
  perms jsonb not null default '{}'::jsonb,
  invited_by uuid,
  created_at timestamptz not null default now(),
  unique (profile_id, user_id)
);
create index if not exists biz_members_user_idx on public.biz_members(user_id);

create table if not exists public.biz_invites (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.biz_profiles(id) on delete cascade,
  code_hash text not null unique,
  label text check (label is null or char_length(label) <= 30),
  perms jsonb not null default '{}'::jsonb,
  created_by uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null,
  used_at timestamptz,
  used_by uuid,
  created_at timestamptz not null default now()
);
create index if not exists biz_invites_profile_idx on public.biz_invites(profile_id);

create table if not exists public.biz_invite_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  at timestamptz not null default now()
);
create index if not exists biz_invite_attempts_idx on public.biz_invite_attempts(user_id, at);

-- ---------- 권한 판정 함수 (security definer: RLS 안에서 안전하게 다른 표를 조회) ----------
create or replace function public.biz_owner_of(p_profile uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select user_id from public.biz_profiles where id = p_profile
$$;

create or replace function public.biz_owner_active(p_profile uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.biz_profiles p
    join public.livera_entitlements e on e.user_id = p.user_id and e.service_key = 'business'
     and (e.expires_at is null or e.expires_at > now())
    where p.id = p_profile)
$$;

-- p_mode: view(조회) / write(추가·수정) / delete(삭제). p_module '*' = 사업장 구성원이면 조회 가능(항목 목록 등)
create or replace function public.biz_can(p_profile uuid, p_module text, p_mode text)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); own uuid; lvl int;
begin
  if me is null then return false; end if;
  select user_id into own from public.biz_profiles where id = p_profile;
  if own is null then return false; end if;
  if own = me then
    if p_mode = 'write' then return public.has_service_access('business'); end if;
    return true;
  end if;
  select case when p_module = '*' then 1 else case perms->>p_module when 'edit' then 2 when 'view' then 1 else 0 end end
    into lvl from public.biz_members where profile_id = p_profile and user_id = me;
  if lvl is null then return false; end if;
  if p_mode = 'view' then return lvl >= 1; end if;
  return lvl >= 2 and public.biz_owner_active(p_profile);
end $$;

create or replace function public.biz_is_member()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.biz_members m where m.user_id = auth.uid() and public.biz_owner_active(m.profile_id))
$$;

create or replace function public.biz_clean_perms(p jsonb)
returns jsonb language plpgsql immutable as $$
declare k text; out jsonb := '{}'::jsonb;
begin
  foreach k in array array['report','entry','inv','fix','asset','tax','cats'] loop
    if p ? k and (p->>k) in ('view','edit') then out := out || jsonb_build_object(k, p->>k); end if;
  end loop;
  return out;
end $$;

-- ---------- 보안 규칙(RLS) 교체 ----------
-- 사업장
drop policy if exists biz_profiles_sel on public.biz_profiles;
drop policy if exists biz_profiles_ins on public.biz_profiles;
drop policy if exists biz_profiles_upd on public.biz_profiles;
drop policy if exists biz_profiles_del on public.biz_profiles;
create policy biz_profiles_sel on public.biz_profiles for select to authenticated using (user_id = auth.uid() or public.biz_can(id, '*', 'view'));
create policy biz_profiles_ins on public.biz_profiles for insert to authenticated with check (user_id = auth.uid() and public.has_service_access('business'));
create policy biz_profiles_upd on public.biz_profiles for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid() and public.has_service_access('business'));
create policy biz_profiles_del on public.biz_profiles for delete to authenticated using (user_id = auth.uid());

-- biz_categories
drop policy if exists biz_categories_sel on public.biz_categories;
drop policy if exists biz_categories_ins on public.biz_categories;
drop policy if exists biz_categories_upd on public.biz_categories;
drop policy if exists biz_categories_del on public.biz_categories;
create policy biz_categories_sel on public.biz_categories for select to authenticated using (public.biz_can(profile_id, '*', 'view'));
create policy biz_categories_ins on public.biz_categories for insert to authenticated
  with check (public.biz_can(profile_id, 'cats', 'write') and user_id = public.biz_owner_of(profile_id));
create policy biz_categories_upd on public.biz_categories for update to authenticated
  using (public.biz_can(profile_id, 'cats', 'delete') and (public.biz_can(profile_id, 'cats', 'view')))
  with check (public.biz_can(profile_id, 'cats', 'write') and user_id = public.biz_owner_of(profile_id));
create policy biz_categories_del on public.biz_categories for delete to authenticated using (public.biz_can(profile_id, 'cats', 'delete'));

-- biz_entries
drop policy if exists biz_entries_sel on public.biz_entries;
drop policy if exists biz_entries_ins on public.biz_entries;
drop policy if exists biz_entries_upd on public.biz_entries;
drop policy if exists biz_entries_del on public.biz_entries;
create policy biz_entries_sel on public.biz_entries for select to authenticated using (public.biz_can(profile_id, 'entry', 'view') or public.biz_can(profile_id, 'report', 'view'));
create policy biz_entries_ins on public.biz_entries for insert to authenticated
  with check (public.biz_can(profile_id, 'entry', 'write') and user_id = public.biz_owner_of(profile_id) and exists (select 1 from public.biz_categories c where c.id = category_id and c.profile_id = biz_entries.profile_id));
create policy biz_entries_upd on public.biz_entries for update to authenticated
  using (public.biz_can(profile_id, 'entry', 'delete') and (public.biz_can(profile_id, 'entry', 'view')))
  with check (public.biz_can(profile_id, 'entry', 'write') and user_id = public.biz_owner_of(profile_id) and exists (select 1 from public.biz_categories c where c.id = category_id and c.profile_id = biz_entries.profile_id));
create policy biz_entries_del on public.biz_entries for delete to authenticated using (public.biz_can(profile_id, 'entry', 'delete'));

-- biz_items
drop policy if exists biz_items_sel on public.biz_items;
drop policy if exists biz_items_ins on public.biz_items;
drop policy if exists biz_items_upd on public.biz_items;
drop policy if exists biz_items_del on public.biz_items;
create policy biz_items_sel on public.biz_items for select to authenticated using (public.biz_can(profile_id, 'inv', 'view'));
create policy biz_items_ins on public.biz_items for insert to authenticated
  with check (public.biz_can(profile_id, 'inv', 'write') and user_id = public.biz_owner_of(profile_id));
create policy biz_items_upd on public.biz_items for update to authenticated
  using (public.biz_can(profile_id, 'inv', 'delete') and (public.biz_can(profile_id, 'inv', 'view')))
  with check (public.biz_can(profile_id, 'inv', 'write') and user_id = public.biz_owner_of(profile_id));
create policy biz_items_del on public.biz_items for delete to authenticated using (public.biz_can(profile_id, 'inv', 'delete'));

-- biz_stock_moves
drop policy if exists biz_moves_sel on public.biz_stock_moves;
drop policy if exists biz_moves_ins on public.biz_stock_moves;
drop policy if exists biz_moves_upd on public.biz_stock_moves;
drop policy if exists biz_moves_del on public.biz_stock_moves;
create policy biz_moves_sel on public.biz_stock_moves for select to authenticated using (public.biz_can(profile_id, 'inv', 'view'));
create policy biz_moves_ins on public.biz_stock_moves for insert to authenticated
  with check (public.biz_can(profile_id, 'inv', 'write') and user_id = public.biz_owner_of(profile_id) and exists (select 1 from public.biz_items i where i.id = item_id and i.profile_id = biz_stock_moves.profile_id));
create policy biz_moves_upd on public.biz_stock_moves for update to authenticated
  using (public.biz_can(profile_id, 'inv', 'delete') and (public.biz_can(profile_id, 'inv', 'view')))
  with check (public.biz_can(profile_id, 'inv', 'write') and user_id = public.biz_owner_of(profile_id) and exists (select 1 from public.biz_items i where i.id = item_id and i.profile_id = biz_stock_moves.profile_id));
create policy biz_moves_del on public.biz_stock_moves for delete to authenticated using (public.biz_can(profile_id, 'inv', 'delete'));

-- biz_fixed_costs
drop policy if exists fx_sel on public.biz_fixed_costs;
drop policy if exists fx_ins on public.biz_fixed_costs;
drop policy if exists fx_upd on public.biz_fixed_costs;
drop policy if exists fx_del on public.biz_fixed_costs;
create policy fx_sel on public.biz_fixed_costs for select to authenticated using (public.biz_can(profile_id, 'fix', 'view'));
create policy fx_ins on public.biz_fixed_costs for insert to authenticated
  with check (public.biz_can(profile_id, 'fix', 'write') and user_id = public.biz_owner_of(profile_id) and exists (select 1 from public.biz_categories c where c.id = category_id and c.profile_id = biz_fixed_costs.profile_id));
create policy fx_upd on public.biz_fixed_costs for update to authenticated
  using (public.biz_can(profile_id, 'fix', 'delete') and (public.biz_can(profile_id, 'fix', 'view')))
  with check (public.biz_can(profile_id, 'fix', 'write') and user_id = public.biz_owner_of(profile_id) and exists (select 1 from public.biz_categories c where c.id = category_id and c.profile_id = biz_fixed_costs.profile_id));
create policy fx_del on public.biz_fixed_costs for delete to authenticated using (public.biz_can(profile_id, 'fix', 'delete'));

-- biz_assets
drop policy if exists as_sel on public.biz_assets;
drop policy if exists as_ins on public.biz_assets;
drop policy if exists as_upd on public.biz_assets;
drop policy if exists as_del on public.biz_assets;
create policy as_sel on public.biz_assets for select to authenticated using (public.biz_can(profile_id, 'asset', 'view'));
create policy as_ins on public.biz_assets for insert to authenticated
  with check (public.biz_can(profile_id, 'asset', 'write') and user_id = public.biz_owner_of(profile_id));
create policy as_upd on public.biz_assets for update to authenticated
  using (public.biz_can(profile_id, 'asset', 'delete') and (public.biz_can(profile_id, 'asset', 'view')))
  with check (public.biz_can(profile_id, 'asset', 'write') and user_id = public.biz_owner_of(profile_id));
create policy as_del on public.biz_assets for delete to authenticated using (public.biz_can(profile_id, 'asset', 'delete'));

-- biz_tax_calcs
drop policy if exists tx_sel on public.biz_tax_calcs;
drop policy if exists tx_ins on public.biz_tax_calcs;
drop policy if exists tx_upd on public.biz_tax_calcs;
drop policy if exists tx_del on public.biz_tax_calcs;
create policy tx_sel on public.biz_tax_calcs for select to authenticated using (public.biz_can(profile_id, 'tax', 'view'));
create policy tx_ins on public.biz_tax_calcs for insert to authenticated
  with check (public.biz_can(profile_id, 'tax', 'write') and user_id = public.biz_owner_of(profile_id));
create policy tx_upd on public.biz_tax_calcs for update to authenticated
  using (public.biz_can(profile_id, 'tax', 'delete') and (public.biz_can(profile_id, 'tax', 'view')))
  with check (public.biz_can(profile_id, 'tax', 'write') and user_id = public.biz_owner_of(profile_id));
create policy tx_del on public.biz_tax_calcs for delete to authenticated using (public.biz_can(profile_id, 'tax', 'delete'));

-- 'delete' 모드: 마스터는 항상 가능(권한이 끝나도 정리 보장), 멤버는 편집 권한 + 마스터 권한 유효 시 — biz_can 에서 처리
-- (위 biz_can 은 delete 를 write 와 같은 멤버 조건으로 보되 마스터는 무조건 허용합니다)

-- 멤버·초대 표
alter table public.biz_members enable row level security;
alter table public.biz_invites enable row level security;
alter table public.biz_invite_attempts enable row level security;
drop policy if exists biz_members_sel on public.biz_members;
drop policy if exists biz_members_del on public.biz_members;
create policy biz_members_sel on public.biz_members for select to authenticated using (user_id = auth.uid() or public.biz_owner_of(profile_id) = auth.uid());
create policy biz_members_del on public.biz_members for delete to authenticated using (user_id = auth.uid() or public.biz_owner_of(profile_id) = auth.uid());
drop policy if exists biz_invites_sel on public.biz_invites;
drop policy if exists biz_invites_del on public.biz_invites;
create policy biz_invites_sel on public.biz_invites for select to authenticated using (public.biz_owner_of(profile_id) = auth.uid());
create policy biz_invites_del on public.biz_invites for delete to authenticated using (public.biz_owner_of(profile_id) = auth.uid());
revoke all on public.biz_members, public.biz_invites, public.biz_invite_attempts from anon, public;
revoke all on public.biz_invite_attempts from authenticated;
revoke insert, update on public.biz_members, public.biz_invites from authenticated;
grant select, delete on public.biz_members, public.biz_invites to authenticated;
revoke all on public.biz_profiles, public.biz_categories, public.biz_entries, public.biz_items, public.biz_stock_moves, public.biz_fixed_costs, public.biz_assets, public.biz_tax_calcs from anon, public;
grant select, insert, update, delete on public.biz_profiles, public.biz_categories, public.biz_entries, public.biz_items, public.biz_stock_moves, public.biz_fixed_costs, public.biz_assets, public.biz_tax_calcs to authenticated;

-- ---------- 월별 집계: 리포트 보기 권한 확인 포함 ----------
create or replace function public.biz_monthly_summary(p_profile uuid, p_from date, p_to date)
returns table(month date, category_id uuid, total numeric, cnt bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not (public.biz_can(p_profile, 'report', 'view') or public.biz_can(p_profile, 'entry', 'view')) then
    raise exception 'NO_PERMISSION';
  end if;
  return query
  select date_trunc('month', e.entry_date)::date, e.category_id, sum(e.amount), count(*)
    from public.biz_entries e
   where e.profile_id = p_profile and e.entry_date >= p_from and e.entry_date < p_to
   group by 1, 2;
end $$;

-- ---------- 초대 · 멤버 ----------
create or replace function public.biz_invite_create(p_profile uuid, p_perms jsonb, p_label text)
returns text language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); raw text; code text; n int;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if public.biz_owner_of(p_profile) is distinct from me then raise exception 'NOT_MASTER'; end if;
  if not public.has_service_access('business') then raise exception 'NO_ACCESS'; end if;
  select count(*) into n from public.biz_invites where profile_id = p_profile and used_at is null and expires_at > now();
  if n >= 20 then raise exception 'TOO_MANY_INVITES'; end if;
  select count(*) into n from public.biz_members where profile_id = p_profile;
  if n >= 30 then raise exception 'TOO_MANY_MEMBERS'; end if;
  raw := upper(substr(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 1, 16));
  insert into public.biz_invites(profile_id, code_hash, label, perms, created_by, expires_at)
  values (p_profile, encode(sha256(convert_to(raw, 'UTF8')), 'hex'), nullif(left(trim(coalesce(p_label, '')), 30), ''), public.biz_clean_perms(p_perms), me, now() + interval '7 days');
  return substr(raw,1,4) || '-' || substr(raw,5,4) || '-' || substr(raw,9,4) || '-' || substr(raw,13,4);
end $$;

-- 성공: {profile_id, name} / 실패(코드 오류·만료·사용됨): {error:'INVALID_CODE'} / 그 밖: 오류(TOO_MANY_ATTEMPTS, ALREADY_MASTER)
create or replace function public.biz_invite_accept(p_code text, p_name text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); norm text; inv public.biz_invites%rowtype; nm text; pn text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if (select count(*) from public.biz_invite_attempts where user_id = me and at > now() - interval '10 minutes') >= 10 then raise exception 'TOO_MANY_ATTEMPTS'; end if;
  norm := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  select * into inv from public.biz_invites where code_hash = encode(sha256(convert_to(norm, 'UTF8')), 'hex') and used_at is null and expires_at > now() for update;
  if not found or not public.biz_owner_active(inv.profile_id) then
    insert into public.biz_invite_attempts(user_id) values (me);   -- 실패 기록을 남기려고 오류 대신 결과값으로 돌려줍니다
    return jsonb_build_object('error', 'INVALID_CODE');
  end if;
  if public.biz_owner_of(inv.profile_id) = me then raise exception 'ALREADY_MASTER'; end if;
  nm := coalesce(nullif(left(trim(coalesce(p_name, '')), 20), ''), '멤버');
  insert into public.biz_members(profile_id, user_id, display_name, perms, invited_by)
  values (inv.profile_id, me, nm, inv.perms, inv.created_by)
  on conflict (profile_id, user_id) do update set perms = excluded.perms, display_name = excluded.display_name;
  update public.biz_invites set used_at = now(), used_by = me where id = inv.id;
  select name into pn from public.biz_profiles where id = inv.profile_id;
  return jsonb_build_object('profile_id', inv.profile_id, 'name', pn);
end $$;

create or replace function public.biz_member_set_perms(p_member uuid, p_perms jsonb, p_name text)
returns void language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); pid uuid;
begin
  select profile_id into pid from public.biz_members where id = p_member;
  if pid is null or public.biz_owner_of(pid) is distinct from me then raise exception 'NOT_MASTER'; end if;
  update public.biz_members set perms = public.biz_clean_perms(p_perms),
    display_name = coalesce(nullif(left(trim(coalesce(p_name, '')), 20), ''), display_name) where id = p_member;
end $$;

-- 입력자 표시용 이름 (마스터와 멤버만 조회): 마스터는 is_master=true
create or replace function public.biz_member_names(p_profile uuid)
returns table(user_id uuid, display_name text, is_master boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.biz_can(p_profile, '*', 'view') then raise exception 'NO_PERMISSION'; end if;
  return query
    select public.biz_owner_of(p_profile), '마스터'::text, true
    union all
    select m.user_id, m.display_name, false from public.biz_members m where m.profile_id = p_profile;
end $$;

revoke all on function public.biz_invite_create(uuid, jsonb, text) from public, anon;
revoke all on function public.biz_invite_accept(text, text) from public, anon;
revoke all on function public.biz_member_set_perms(uuid, jsonb, text) from public, anon;
revoke all on function public.biz_member_names(uuid) from public, anon;
revoke all on function public.biz_is_member() from public, anon;
revoke all on function public.biz_monthly_summary(uuid, date, date) from public, anon;
grant execute on function public.biz_invite_create(uuid, jsonb, text) to authenticated;
grant execute on function public.biz_invite_accept(text, text) to authenticated;
grant execute on function public.biz_member_set_perms(uuid, jsonb, text) to authenticated;
grant execute on function public.biz_member_names(uuid) to authenticated;
grant execute on function public.biz_is_member() to authenticated;
grant execute on function public.biz_monthly_summary(uuid, date, date) to authenticated;

-- >>>>>>>>>> 1016-business-bills.sql <<<<<<<<<<
-- ============================================================
-- [1016] DATASMITH Business 6단계 — 거래처 · 미수금/미지급금 · 월 목표 (선택 SQL · 재실행 안전)
--   실행 위치: Supabase SQL Editor (전체 실행)
--   실행 순서: 1010 → 1011 → 1013 → 1014 → 1015 → 1016   (앞의 SQL 이 먼저 실행되어 있어야 합니다)
--   필요 여부: Business 의 「거래처」「미수금·미지급금」「월 목표」 기능을 쓰려면 필요 / 안 쓰면 실행하지 않아도 됩니다
--
--   변경 내용
--   · 새 테이블 3개: biz_partners(거래처: 이름·구분·메모만, 연락처 등 개인정보 칸 없음) · biz_bills(미수금/미지급금) · biz_goals(월 목표)
--   · 보안(RLS): 1015 의 멤버 권한 체계 사용 — 새 권한 항목 ar(거래·미수/미지급) · goal(목표). 기존 멤버는 새 항목이 「없음」으로 시작
--   · 기존 함수 확장: biz_clean_perms(새 권한 항목 허용) · biz_export / biz_import (백업 version 4)
--   · 기존 테이블·데이터는 변경 없음
--   · 롤백: 1016-business-bills-rollback.sql (※ 거래처·미수/미지급·목표 데이터가 삭제됩니다)
-- ============================================================

create table if not exists public.biz_partners (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  profile_id uuid not null references public.biz_profiles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  kind text not null default 'customer' check (kind in ('customer','vendor','both')),
  memo text check (memo is null or char_length(memo) <= 200),
  archived boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists biz_partners_profile_idx on public.biz_partners(profile_id);

create table if not exists public.biz_bills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  profile_id uuid not null references public.biz_profiles(id) on delete cascade,
  partner_id uuid references public.biz_partners(id) on delete set null,
  direction text not null check (direction in ('receivable','payable')),
  title text not null check (char_length(title) between 1 and 60),
  amount numeric(18,2) not null check (amount > 0 and amount < 1000000000000),
  paid_amount numeric(18,2) not null default 0 check (paid_amount >= 0),
  issue_date date not null,
  due_date date not null,
  last_paid_date date,
  memo text check (memo is null or char_length(memo) <= 200),
  created_at timestamptz not null default now(),
  check (paid_amount <= amount),
  check (due_date >= issue_date)
);
create index if not exists biz_bills_profile_idx on public.biz_bills(profile_id, due_date);

create table if not exists public.biz_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  profile_id uuid not null references public.biz_profiles(id) on delete cascade,
  period text not null check (period ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  metric text not null check (metric in ('revenue','profit','cost_cap')),
  target numeric(18,2) not null check (target > 0 and target < 1000000000000),
  created_at timestamptz not null default now(),
  unique (profile_id, period, metric)
);

create or replace function public.biz_clean_perms(p jsonb)
returns jsonb language plpgsql immutable as $$
declare k text; out jsonb := '{}'::jsonb;
begin
  foreach k in array array['report','entry','inv','fix','asset','tax','cats','ar','goal'] loop
    if p ? k and (p->>k) in ('view','edit') then out := out || jsonb_build_object(k, p->>k); end if;
  end loop;
  return out;
end $$;

alter table public.biz_partners enable row level security;
alter table public.biz_bills enable row level security;
alter table public.biz_goals enable row level security;
drop policy if exists pt_sel on public.biz_partners;
drop policy if exists pt_ins on public.biz_partners;
drop policy if exists pt_upd on public.biz_partners;
drop policy if exists pt_del on public.biz_partners;
create policy pt_sel on public.biz_partners for select to authenticated using (public.biz_can(profile_id, 'ar', 'view'));
create policy pt_ins on public.biz_partners for insert to authenticated
  with check (public.biz_can(profile_id, 'ar', 'write') and user_id = public.biz_owner_of(profile_id));
create policy pt_upd on public.biz_partners for update to authenticated
  using (public.biz_can(profile_id, 'ar', 'delete') and public.biz_can(profile_id, 'ar', 'view'))
  with check (public.biz_can(profile_id, 'ar', 'write') and user_id = public.biz_owner_of(profile_id));
create policy pt_del on public.biz_partners for delete to authenticated using (public.biz_can(profile_id, 'ar', 'delete'));

drop policy if exists bl_sel on public.biz_bills;
drop policy if exists bl_ins on public.biz_bills;
drop policy if exists bl_upd on public.biz_bills;
drop policy if exists bl_del on public.biz_bills;
create policy bl_sel on public.biz_bills for select to authenticated using (public.biz_can(profile_id, 'ar', 'view'));
create policy bl_ins on public.biz_bills for insert to authenticated
  with check (public.biz_can(profile_id, 'ar', 'write') and user_id = public.biz_owner_of(profile_id)
    and (partner_id is null or exists (select 1 from public.biz_partners x where x.id = partner_id and x.profile_id = biz_bills.profile_id)));
create policy bl_upd on public.biz_bills for update to authenticated
  using (public.biz_can(profile_id, 'ar', 'delete') and public.biz_can(profile_id, 'ar', 'view'))
  with check (public.biz_can(profile_id, 'ar', 'write') and user_id = public.biz_owner_of(profile_id)
    and (partner_id is null or exists (select 1 from public.biz_partners x where x.id = partner_id and x.profile_id = biz_bills.profile_id)));
create policy bl_del on public.biz_bills for delete to authenticated using (public.biz_can(profile_id, 'ar', 'delete'));

drop policy if exists gl_sel on public.biz_goals;
drop policy if exists gl_ins on public.biz_goals;
drop policy if exists gl_upd on public.biz_goals;
drop policy if exists gl_del on public.biz_goals;
create policy gl_sel on public.biz_goals for select to authenticated using (public.biz_can(profile_id, 'goal', 'view') or public.biz_can(profile_id, 'report', 'view'));
create policy gl_ins on public.biz_goals for insert to authenticated
  with check (public.biz_can(profile_id, 'goal', 'write') and user_id = public.biz_owner_of(profile_id));
create policy gl_upd on public.biz_goals for update to authenticated
  using (public.biz_can(profile_id, 'goal', 'delete') and public.biz_can(profile_id, 'goal', 'view'))
  with check (public.biz_can(profile_id, 'goal', 'write') and user_id = public.biz_owner_of(profile_id));
create policy gl_del on public.biz_goals for delete to authenticated using (public.biz_can(profile_id, 'goal', 'delete'));

revoke all on public.biz_partners, public.biz_bills, public.biz_goals from anon, public;
grant select, insert, update, delete on public.biz_partners, public.biz_bills, public.biz_goals to authenticated;

-- 백업(version 4: 거래처·미수/미지급·목표 포함) — 1013 버전을 대체합니다
create or replace function public.biz_export()
returns jsonb language plpgsql stable security invoker set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  return jsonb_build_object(
    'app', 'datasmith-business', 'version', 4,
    'exported_at', to_char(now(), 'YYYY-MM-DD"T"HH24:MI:SS'),
    'profiles',   (select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at), '[]'::jsonb) from public.biz_profiles t where t.user_id = me),
    'categories', (select coalesce(jsonb_agg(to_jsonb(t) order by t.sort, t.created_at), '[]'::jsonb) from public.biz_categories t where t.user_id = me),
    'entries',    (select coalesce(jsonb_agg(to_jsonb(t) order by t.entry_date, t.created_at), '[]'::jsonb) from public.biz_entries t where t.user_id = me),
    'items',      (select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at), '[]'::jsonb) from public.biz_items t where t.user_id = me),
    'stock_moves',(select coalesce(jsonb_agg(to_jsonb(t) order by t.move_date, t.created_at), '[]'::jsonb) from public.biz_stock_moves t where t.user_id = me),
    'fixed_costs',(select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at), '[]'::jsonb) from public.biz_fixed_costs t where t.user_id = me),
    'assets',     (select coalesce(jsonb_agg(to_jsonb(t) order by t.purchase_date, t.created_at), '[]'::jsonb) from public.biz_assets t where t.user_id = me),
    'tax_calcs',  (select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at), '[]'::jsonb) from public.biz_tax_calcs t where t.user_id = me),
    'partners',   (select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at), '[]'::jsonb) from public.biz_partners t where t.user_id = me),
    'bills',      (select coalesce(jsonb_agg(to_jsonb(t) order by t.due_date, t.created_at), '[]'::jsonb) from public.biz_bills t where t.user_id = me),
    'goals',      (select coalesce(jsonb_agg(to_jsonb(t) order by t.period, t.created_at), '[]'::jsonb) from public.biz_goals t where t.user_id = me)
  );
end $$;

-- 복원(version 1~4 모두 가능) — 한 트랜잭션. 백업에 해당 키가 없으면 그 데이터는 현재 것을 그대로 둡니다
create or replace function public.biz_import(p_json jsonb)
returns jsonb language plpgsql security invoker set search_path = public as $$
declare me uuid := auth.uid(); n_p int := 0; n_c int := 0; n_e int := 0; n_i int := 0; n_m int := 0; n_f int := 0; n_a int := 0; n_t int := 0; n_pt int := 0; n_b int := 0; n_g int := 0;
        r jsonb; has_inv boolean; has_fx boolean; has_as boolean; has_tx boolean; has_ar boolean; has_gl boolean;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not public.has_service_access('business') then raise exception 'NO_ACCESS'; end if;
  if p_json is null or p_json->>'app' <> 'datasmith-business' then raise exception 'INVALID_BACKUP'; end if;
  has_inv := p_json ? 'items'; has_fx := p_json ? 'fixed_costs'; has_as := p_json ? 'assets'; has_tx := p_json ? 'tax_calcs'; has_ar := p_json ? 'partners'; has_gl := p_json ? 'goals';

  if has_inv then
    delete from public.biz_stock_moves where user_id = me;
    delete from public.biz_items where user_id = me;
  else
    create temp table _bz_items on commit drop as select * from public.biz_items where user_id = me;
    create temp table _bz_moves on commit drop as select * from public.biz_stock_moves where user_id = me;
  end if;
  if has_fx then delete from public.biz_fixed_costs where user_id = me;
  else
    create temp table _bz_fx on commit drop as select * from public.biz_fixed_costs where user_id = me;
    delete from public.biz_fixed_costs where user_id = me;   -- 항목(categories)을 교체하려면 먼저 비워야 합니다(복원 후 되돌려 놓음)
  end if;
  if has_as then delete from public.biz_assets where user_id = me;
  else create temp table _bz_as on commit drop as select * from public.biz_assets where user_id = me; end if;
  if has_tx then delete from public.biz_tax_calcs where user_id = me;
  else create temp table _bz_tx on commit drop as select * from public.biz_tax_calcs where user_id = me; end if;

  if not has_ar then
    create temp table _bz_pt on commit drop as select * from public.biz_partners where user_id = me;
    create temp table _bz_bl on commit drop as select * from public.biz_bills where user_id = me;
  end if;
  if not has_gl then create temp table _bz_gl on commit drop as select * from public.biz_goals where user_id = me; end if;

  delete from public.biz_entries where user_id = me;
  delete from public.biz_categories where user_id = me;
  delete from public.biz_profiles where user_id = me;

  for r in select * from jsonb_array_elements(coalesce(p_json->'profiles','[]'::jsonb)) loop
    insert into public.biz_profiles(id, user_id, name, template_key, currency, created_at, updated_at)
    values ((r->>'id')::uuid, me, r->>'name', r->>'template_key', coalesce(r->>'currency','KRW'),
            coalesce((r->>'created_at')::timestamptz, now()), coalesce((r->>'updated_at')::timestamptz, now()));
    n_p := n_p + 1;
  end loop;
  for r in select * from jsonb_array_elements(coalesce(p_json->'categories','[]'::jsonb)) loop
    insert into public.biz_categories(id, user_id, profile_id, kind, name, behavior, sort, archived, created_at)
    values ((r->>'id')::uuid, me, (r->>'profile_id')::uuid, r->>'kind', r->>'name', coalesce(r->>'behavior','variable'),
            coalesce((r->>'sort')::int, 0), coalesce((r->>'archived')::boolean, false), coalesce((r->>'created_at')::timestamptz, now()));
    n_c := n_c + 1;
  end loop;
  for r in select * from jsonb_array_elements(coalesce(p_json->'entries','[]'::jsonb)) loop
    insert into public.biz_entries(id, user_id, profile_id, category_id, entry_date, amount, memo, created_at, updated_at)
    values ((r->>'id')::uuid, me, (r->>'profile_id')::uuid, (r->>'category_id')::uuid, (r->>'entry_date')::date,
            (r->>'amount')::numeric, r->>'memo', coalesce((r->>'created_at')::timestamptz, now()), coalesce((r->>'updated_at')::timestamptz, now()));
    n_e := n_e + 1;
  end loop;

  if has_inv then
    for r in select * from jsonb_array_elements(coalesce(p_json->'items','[]'::jsonb)) loop
      insert into public.biz_items(id, user_id, profile_id, name, unit, min_qty, shelf_days, archived, created_at)
      values ((r->>'id')::uuid, me, (r->>'profile_id')::uuid, r->>'name', coalesce(r->>'unit','개'), (r->>'min_qty')::numeric,
              (r->>'shelf_days')::int, coalesce((r->>'archived')::boolean, false), coalesce((r->>'created_at')::timestamptz, now()));
      n_i := n_i + 1;
    end loop;
    for r in select * from jsonb_array_elements(coalesce(p_json->'stock_moves','[]'::jsonb)) loop
      insert into public.biz_stock_moves(id, user_id, profile_id, item_id, move_date, kind, qty, unit_cost, expiry_date, memo, created_at)
      values ((r->>'id')::uuid, me, (r->>'profile_id')::uuid, (r->>'item_id')::uuid, (r->>'move_date')::date, r->>'kind',
              (r->>'qty')::numeric, (r->>'unit_cost')::numeric, (r->>'expiry_date')::date, r->>'memo', coalesce((r->>'created_at')::timestamptz, now()));
      n_m := n_m + 1;
    end loop;
  else
    insert into public.biz_items select * from _bz_items i where exists (select 1 from public.biz_profiles p where p.id = i.profile_id and p.user_id = me);
    get diagnostics n_i = row_count;
    insert into public.biz_stock_moves select * from _bz_moves m where exists (select 1 from public.biz_items i where i.id = m.item_id);
    get diagnostics n_m = row_count;
  end if;

  if has_fx then
    for r in select * from jsonb_array_elements(coalesce(p_json->'fixed_costs','[]'::jsonb)) loop
      insert into public.biz_fixed_costs(id, user_id, profile_id, category_id, name, amount, day_of_month, start_date, end_date, active, memo, created_at)
      values ((r->>'id')::uuid, me, (r->>'profile_id')::uuid, (r->>'category_id')::uuid, r->>'name', (r->>'amount')::numeric,
              coalesce((r->>'day_of_month')::int, 1), (r->>'start_date')::date, (r->>'end_date')::date, coalesce((r->>'active')::boolean, true),
              r->>'memo', coalesce((r->>'created_at')::timestamptz, now()));
      n_f := n_f + 1;
    end loop;
  else
    insert into public.biz_fixed_costs select * from _bz_fx f where exists (select 1 from public.biz_categories c where c.id = f.category_id and c.user_id = me);
    get diagnostics n_f = row_count;
  end if;
  if has_as then
    for r in select * from jsonb_array_elements(coalesce(p_json->'assets','[]'::jsonb)) loop
      insert into public.biz_assets(id, user_id, profile_id, name, group_key, purchase_date, cost, life_years, residual, disposed_date, memo, created_at)
      values ((r->>'id')::uuid, me, (r->>'profile_id')::uuid, r->>'name', coalesce(r->>'group_key','furniture'), (r->>'purchase_date')::date,
              (r->>'cost')::numeric, (r->>'life_years')::int, coalesce((r->>'residual')::numeric, 0), (r->>'disposed_date')::date,
              r->>'memo', coalesce((r->>'created_at')::timestamptz, now()));
      n_a := n_a + 1;
    end loop;
  else
    insert into public.biz_assets select * from _bz_as a where exists (select 1 from public.biz_profiles p where p.id = a.profile_id and p.user_id = me);
    get diagnostics n_a = row_count;
  end if;
  if has_tx then
    for r in select * from jsonb_array_elements(coalesce(p_json->'tax_calcs','[]'::jsonb)) loop
      insert into public.biz_tax_calcs(id, user_id, profile_id, kind, label, inputs, result, basis, created_at)
      values ((r->>'id')::uuid, me, (r->>'profile_id')::uuid, r->>'kind', coalesce(r->>'label',''), coalesce(r->'inputs','{}'::jsonb),
              coalesce(r->'result','{}'::jsonb), r->>'basis', coalesce((r->>'created_at')::timestamptz, now()));
      n_t := n_t + 1;
    end loop;
  else
    insert into public.biz_tax_calcs select * from _bz_tx x where exists (select 1 from public.biz_profiles p where p.id = x.profile_id and p.user_id = me);
    get diagnostics n_t = row_count;
  end if;
  if has_ar then
    for r in select * from jsonb_array_elements(coalesce(p_json->'partners','[]'::jsonb)) loop
      insert into public.biz_partners(id, user_id, profile_id, name, kind, memo, archived, created_at)
      values ((r->>'id')::uuid, me, (r->>'profile_id')::uuid, r->>'name', coalesce(r->>'kind','customer'), r->>'memo',
              coalesce((r->>'archived')::boolean, false), coalesce((r->>'created_at')::timestamptz, now()));
      n_pt := n_pt + 1;
    end loop;
    for r in select * from jsonb_array_elements(coalesce(p_json->'bills','[]'::jsonb)) loop
      insert into public.biz_bills(id, user_id, profile_id, partner_id, direction, title, amount, paid_amount, issue_date, due_date, last_paid_date, memo, created_at)
      values ((r->>'id')::uuid, me, (r->>'profile_id')::uuid, (r->>'partner_id')::uuid, r->>'direction', r->>'title', (r->>'amount')::numeric,
              coalesce((r->>'paid_amount')::numeric, 0), (r->>'issue_date')::date, (r->>'due_date')::date, (r->>'last_paid_date')::date,
              r->>'memo', coalesce((r->>'created_at')::timestamptz, now()));
      n_b := n_b + 1;
    end loop;
  else
    insert into public.biz_partners select * from _bz_pt x where exists (select 1 from public.biz_profiles p where p.id = x.profile_id and p.user_id = me);
    get diagnostics n_pt = row_count;
    insert into public.biz_bills select * from _bz_bl x where exists (select 1 from public.biz_profiles p where p.id = x.profile_id and p.user_id = me);
    get diagnostics n_b = row_count;
  end if;
  if has_gl then
    for r in select * from jsonb_array_elements(coalesce(p_json->'goals','[]'::jsonb)) loop
      insert into public.biz_goals(id, user_id, profile_id, period, metric, target, created_at)
      values ((r->>'id')::uuid, me, (r->>'profile_id')::uuid, r->>'period', r->>'metric', (r->>'target')::numeric, coalesce((r->>'created_at')::timestamptz, now()));
      n_g := n_g + 1;
    end loop;
  else
    insert into public.biz_goals select * from _bz_gl x where exists (select 1 from public.biz_profiles p where p.id = x.profile_id and p.user_id = me);
    get diagnostics n_g = row_count;
  end if;
  return jsonb_build_object('profiles', n_p, 'categories', n_c, 'entries', n_e, 'items', n_i, 'stock_moves', n_m, 'fixed_costs', n_f, 'assets', n_a, 'tax_calcs', n_t, 'partners', n_pt, 'bills', n_b, 'goals', n_g);
end $$;

revoke all on function public.biz_export() from public, anon;
revoke all on function public.biz_import(jsonb) from public, anon;
grant execute on function public.biz_export() to authenticated;
grant execute on function public.biz_import(jsonb) to authenticated;
