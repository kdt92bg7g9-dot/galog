-- =====================================================================
-- DATASMITH v2.98.0 — 1045-admin-audit-mfa.sql  (권장 · 관리자 보안 강화)
-- ■ 하는 일 (모두 추가만 하며 이용자 데이터는 건드리지 않습니다. 여러 번 실행해도 안전)
--   1) 관리자 감사 로그: 관리자가 회원 정보를 조회·변경하거나 권한·코드·용량·사이트 설정·공지·제재를 바꾸면
--      「누가·언제·무엇을」 기록합니다. 기록은 추가만 가능(수정·삭제 불가)하고 최고관리자만 읽습니다.
--   2) 회원 검색 이메일 가림: 관리자 회원 목록에서 이메일을 ab****@gmail.com 형태로 보여 주고,
--      「원본 보기」를 누르면 그 사실이 감사 로그에 남습니다.
--   3) 최고관리자 2단계 인증(TOTP): 최고관리자가 인증 앱을 등록(검증 완료)하면, 그 뒤로는 2단계 인증을 통과한
--      로그인에서만 최고관리자 권한이 작동합니다. 등록 전에는 지금과 똑같이 동작합니다.
--   ※ 관리자 판별 함수(livera_is_admin / livera_is_super_admin)를 권한표(user_roles) 기준으로 다시 정의합니다.
-- ■ 되돌리기: 1045-admin-audit-mfa-rollback.sql
-- =====================================================================

-- [1] 감사 로그 테이블 --------------------------------------------------
create table if not exists public.livera_admin_audit (
  id          bigserial primary key,
  at          timestamptz not null default now(),
  actor       uuid,
  actor_email text,
  action      text not null,
  target      text,
  detail      jsonb
);
create index if not exists livera_admin_audit_at on public.livera_admin_audit (at desc);
create index if not exists livera_admin_audit_actor on public.livera_admin_audit (actor, at desc);
alter table public.livera_admin_audit enable row level security;
revoke all on public.livera_admin_audit from anon, authenticated;
-- 정책을 두지 않음 → 화면에서 직접 읽기·쓰기 불가. 아래 함수로만 접근.

-- 추가만 가능(수정·삭제 차단)
create or replace function public.livera_audit_immutable() returns trigger
language plpgsql as $$ begin raise exception 'AUDIT_IMMUTABLE'; end $$;
drop trigger if exists livera_audit_immutable on public.livera_admin_audit;
create trigger livera_audit_immutable before update or delete on public.livera_admin_audit
  for each row execute function public.livera_audit_immutable();

-- 내부용 기록 함수 (화면에서 직접 호출 불가)
create or replace function public.livera_audit_write(p_action text, p_target text, p_detail jsonb default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.livera_admin_audit(actor, actor_email, action, target, detail)
  values (auth.uid(), nullif(auth.jwt()->>'email',''), p_action, left(p_target, 200),
          case when p_detail is null then null when length(p_detail::text) > 4000
               then jsonb_build_object('truncated', true, 'keys', (select coalesce(jsonb_agg(k), '[]'::jsonb) from jsonb_object_keys(p_detail) k))
               else p_detail end);
end $$;
revoke all on function public.livera_audit_write(text, text, jsonb) from public, anon, authenticated;

-- [2] 2단계 인증 판별 -----------------------------------------------------
-- 등록(검증 완료)된 TOTP 가 없으면 통과(현행 유지). 있으면 2단계 인증을 거친 로그인(aal2)이어야 통과.
create or replace function public.livera_mfa_pass() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(auth.jwt()->>'aal','') = 'aal2'
      or not exists (select 1 from auth.mfa_factors f
                      where f.user_id = auth.uid() and f.status = 'verified' and f.factor_type = 'totp')
$$;
revoke all on function public.livera_mfa_pass() from public, anon;
grant execute on function public.livera_mfa_pass() to authenticated;

create or replace function public.livera_is_super_admin()
returns boolean language sql stable security definer set search_path = public as
$$ select exists(select 1 from public.user_roles ur where ur.user_id = auth.uid() and ur.role = 'super_admin')
          and public.livera_mfa_pass() $$;

create or replace function public.livera_is_admin()
returns boolean language sql stable security definer set search_path = public as
$$ select exists(select 1 from public.user_roles ur where ur.user_id = auth.uid() and ur.role = 'admin')
       or (exists(select 1 from public.user_roles ur where ur.user_id = auth.uid() and ur.role = 'super_admin')
           and public.livera_mfa_pass()) $$;

-- 화면용: 내 2단계 인증 상태
create or replace function public.livera_mfa_status() returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'role',     (select ur.role from public.user_roles ur where ur.user_id = auth.uid()),
    'enrolled', exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified' and f.factor_type = 'totp'),
    'aal2',     coalesce(auth.jwt()->>'aal','') = 'aal2')
$$;
revoke all on function public.livera_mfa_status() from public, anon;
grant execute on function public.livera_mfa_status() to authenticated;

-- [3] 변경 자동 기록(트리거) — 관리자가 바꾼 경우에만 기록 ----------------------
create or replace function public.livera_audit_trg() returns trigger
language plpgsql security definer set search_path = public as $$
declare o jsonb; n jsonb; d jsonb; k text; tgt text;
  skip text[] := array['code','code_hash','stripe_customer_id','updated_at','created_at'];
begin
  if not public.livera_is_admin() then return coalesce(new, old); end if;
  o := case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) end;
  n := case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) end;
  tgt := coalesce(n->>'user_id', n->>'id', n->>'tier', n->>'key', o->>'user_id', o->>'id', o->>'tier', o->>'key');
  if tg_op = 'UPDATE' then
    d := '{}'::jsonb;
    for k in select jsonb_object_keys(n) loop
      if k = any(skip) then continue; end if;
      if n->k is distinct from o->k then d := d || jsonb_build_object(k, jsonb_build_object('from', o->k, 'to', n->k)); end if;
    end loop;
    if d = '{}'::jsonb then return new; end if;
  else
    d := coalesce(n, o) - skip;
  end if;
  perform public.livera_audit_write(lower(tg_op) || ' ' || tg_table_name, tgt, d);
  return coalesce(new, old);
end $$;
revoke all on function public.livera_audit_trg() from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['user_roles','livera_memberships','livera_entitlements','livera_redeem_codes',
      'livera_storage_extra','livera_storage_plans','livera_storage_requests','site_controls','announcements',
      'community_sanctions','community_reports','ds_dormancy_config','ds_feedback_config']
  loop
    if to_regclass('public.' || t) is not null then
      execute format('drop trigger if exists ds_audit on public.%I', t);
      execute format('create trigger ds_audit after insert or update or delete on public.%I for each row execute function public.livera_audit_trg()', t);
    end if;
  end loop;
end $$;

-- [4] 조회 기록 + 이메일 가림 ------------------------------------------------
create or replace function public.livera_mask_email(p_email text) returns text
language sql immutable as $$
  select case when p_email is null then null
              when position('@' in p_email) < 2 then '****'
              else left(split_part(p_email,'@',1), least(2, length(split_part(p_email,'@',1)))) || '****@' || split_part(p_email,'@',2) end
$$;

drop function if exists public.admin_search_members(text);
create or replace function public.admin_search_members(p_query text default null, p_reveal boolean default false)
returns json language plpgsql volatile security definer set search_path = public as $$
declare r json;
begin
  if not public.livera_is_admin() then raise exception 'FORBIDDEN'; end if; -- DS_GUARD
  perform public.livera_audit_write(case when p_reveal then 'member.search.reveal_email' else 'member.search' end,
                                    null, jsonb_build_object('query', left(coalesce(p_query,''), 100)));
  select coalesce(json_agg(x order by x.email), '[]'::json) into r
  from (
    select au.id,
           case when p_reveal then au.email else public.livera_mask_email(au.email) end as email,
           au.created_at, m.tier, m.status, m.source, m.started_at,
           (select coalesce(json_agg(json_build_object('service_key', e.service_key, 'source', e.source,
                      'expires_at', e.expires_at) order by e.service_key), '[]'::json)
              from public.livera_entitlements e
             where e.user_id = au.id and (e.expires_at is null or e.expires_at > now())) as services
      from auth.users au
      left join public.livera_memberships m on m.user_id = au.id
     where p_query is null or btrim(p_query) = ''
        or au.email ilike '%' || btrim(p_query) || '%'
        or au.id::text ilike '%' || btrim(p_query) || '%'
     limit 25
  ) x;
  return r;
end $$;
revoke all on function public.admin_search_members(text, boolean) from public, anon;
grant execute on function public.admin_search_members(text, boolean) to authenticated;

create or replace function public.admin_member_detail(p_user uuid)
returns json language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.livera_is_admin() then raise exception 'FORBIDDEN'; end if; -- DS_GUARD
  perform public.livera_audit_write('member.view', p_user::text, null);
  return json_build_object(
    'membership', (select to_json(m) from public.livera_memberships m where m.user_id = p_user),
    'services',   (select coalesce(json_agg(json_build_object('service_key', e.service_key, 'source', e.source, 'expires_at', e.expires_at, 'admin_email', e.admin_email) order by e.service_key), '[]'::json) from public.livera_entitlements e where e.user_id = p_user),
    'history',    (select coalesce(json_agg(g order by g.created_at desc), '[]'::json) from public.livera_admin_grants g where g.target_user = p_user));
end $$;

-- 다른 관리자 화면에서 이메일 원본을 펼칠 때 남기는 기록
create or replace function public.admin_audit_reveal(p_page text) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.livera_is_admin() then raise exception 'FORBIDDEN'; end if;
  perform public.livera_audit_write('reveal_email', left(coalesce(p_page,''), 60), null);
end $$;
revoke all on function public.admin_audit_reveal(text) from public, anon;
grant execute on function public.admin_audit_reveal(text) to authenticated;

-- [5] 감사 로그 읽기 (최고관리자 전용) ----------------------------------------
create or replace function public.admin_audit_list(p_limit int default 100, p_before bigint default null, p_q text default '')
returns json language plpgsql stable security definer set search_path = public as $$
begin
  if not public.livera_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  return (select coalesce(json_agg(x order by x.id desc), '[]'::json) from (
    select a.id, a.at, a.actor_email, a.action, a.target, a.detail
      from public.livera_admin_audit a
     where (p_before is null or a.id < p_before)
       and (coalesce(btrim(p_q),'') = '' or a.action ilike '%'||btrim(p_q)||'%'
            or coalesce(a.actor_email,'') ilike '%'||btrim(p_q)||'%' or coalesce(a.target,'') ilike '%'||btrim(p_q)||'%')
     order by a.id desc limit greatest(1, least(coalesce(p_limit,100), 300))) x);
end $$;
revoke all on function public.admin_audit_list(int, bigint, text) from public, anon;
grant execute on function public.admin_audit_list(int, bigint, text) to authenticated;
