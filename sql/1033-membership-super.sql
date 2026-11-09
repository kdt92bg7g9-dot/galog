-- =====================================================================
-- DATASMITH v2.71.0 — 1033-membership-super.sql  (선택 · 관리자 권한 설정에서만 쓰는 비공개 등급 'Super')
-- Super = 현재와 앞으로 추가되는 모든 서비스(Business 포함)를 이용. 가입 화면·Redeem Code 에는 나오지 않고,
-- 「회원 권한 관리」에서 관리자가 직접 지정할 때만 쓸 수 있습니다.
-- ■ 선행: 1020(멤버십 개편)이 먼저 실행되어 있어야 합니다. (Master 저장 시 INVALID_TIER 가 나는 것도 1020 미적용이 원인)
-- ■ 하는 일: 등급 값에 'super' 허용 · 접근 권한 함수에 Super 전체 허용 · admin_set_membership 에 'super' 허용(전체 서비스 권한 행 생성)
--           · Redeem/무료 체험이 Super 등급을 낮추지 않도록 보호. 기존 회원 데이터는 바꾸지 않습니다. 재실행 안전.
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

-- 4) 기존 함수 일부 수정(정의를 읽어 필요한 부분만 바꿈. 이미 적용돼 있으면 건너뜀)
do $$
declare d text; n text;
begin
  -- 4-1) admin_set_membership: 'super' 허용 + 전체 서비스(Business 포함)
  d := pg_get_functiondef('public.admin_set_membership(uuid,text,text[],timestamptz,text,text)'::regprocedure);
  if position('DS_SUPER' in d) = 0 then
    n := replace(d, '''business'',''master'')', '''business'',''master'',''super'')');
    if n = d then raise exception 'ANCHOR_MISSING: admin_set_membership tier list'; end if; d := n;
    n := replace(d, 'if p_tier = ''master'' then', E'if p_tier = ''super'' then -- DS_SUPER\n    svc := allsvc || array[''business''];\n  elsif p_tier = ''master'' then');
    if n = d then raise exception 'ANCHOR_MISSING: admin_set_membership master branch'; end if;
    execute n;
  end if;
  -- 4-2) redeem_code: Super 회원은 Redeem 으로 등급이 내려가지 않음
  d := pg_get_functiondef('public.redeem_code(text,text[])'::regprocedure);
  if position('DS_SUPER' in d) = 0 then
    n := replace(d, 'set tier = case', E'set tier = case when public.livera_memberships.tier = ''super'' then ''super'' -- DS_SUPER');
    if n = d then raise exception 'ANCHOR_MISSING: redeem_code'; end if;
    execute n;
  end if;
  -- 4-3) start_free_trial: Super 는 무료 체험 대상 아님
  d := pg_get_functiondef('public.start_free_trial(text)'::regprocedure);
  if position('DS_SUPER' in d) = 0 then
    n := replace(d, '''elite'',''master'')', '''elite'',''master'',''super'') -- DS_SUPER' || E'\n');
    if n = d then raise exception 'ANCHOR_MISSING: start_free_trial'; end if;
    execute n;
  end if;
end $$;
