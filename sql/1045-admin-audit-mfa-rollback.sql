-- 1045 되돌리기 — 관리자 판별을 2단계 인증 없는 권한표 기준으로 복원하고, 기록 장치를 제거합니다.
-- (감사 로그 테이블 livera_admin_audit 은 증거 보존을 위해 삭제하지 않습니다. 필요하면 직접 drop 하세요.)
do $$ declare t text; begin
  foreach t in array array['user_roles','livera_memberships','livera_entitlements','livera_redeem_codes','livera_storage_extra','livera_storage_plans','livera_storage_requests','site_controls','announcements','community_sanctions','community_reports','ds_dormancy_config','ds_feedback_config']
  loop if to_regclass('public.'||t) is not null then execute format('drop trigger if exists ds_audit on public.%I', t); end if; end loop;
end $$;
create or replace function public.livera_is_super_admin() returns boolean language sql stable security definer set search_path = public as
$$ select exists(select 1 from public.user_roles ur where ur.user_id = auth.uid() and ur.role = 'super_admin') $$;
create or replace function public.livera_is_admin() returns boolean language sql stable security definer set search_path = public as
$$ select exists(select 1 from public.user_roles ur where ur.user_id = auth.uid() and ur.role in ('admin','super_admin')) $$;
drop function if exists public.admin_search_members(text, boolean);
create or replace function public.admin_search_members(p_query text default null)
returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(x order by x.email), '[]'::json)
  from (
    select au.id, au.email, au.created_at, m.tier, m.status, m.source, m.started_at,
           (select coalesce(json_agg(json_build_object('service_key', e.service_key, 'source', e.source, 'expires_at', e.expires_at) order by e.service_key), '[]'::json)
              from public.livera_entitlements e where e.user_id = au.id and (e.expires_at is null or e.expires_at > now())) as services
      from auth.users au left join public.livera_memberships m on m.user_id = au.id
     where public.livera_is_admin() and (p_query is null or btrim(p_query) = '' or au.email ilike '%' || btrim(p_query) || '%' or au.id::text ilike '%' || btrim(p_query) || '%')
     limit 25) x;
$$;
create or replace function public.admin_member_detail(p_user uuid)
returns json language plpgsql stable security definer set search_path = public as $$
begin
  if not public.livera_is_admin() then raise exception 'FORBIDDEN'; end if; -- DS_GUARD
  return json_build_object(
    'membership', (select to_json(m) from public.livera_memberships m where m.user_id = p_user),
    'services',   (select coalesce(json_agg(json_build_object('service_key', e.service_key, 'source', e.source, 'expires_at', e.expires_at, 'admin_email', e.admin_email) order by e.service_key), '[]'::json) from public.livera_entitlements e where e.user_id = p_user),
    'history',    (select coalesce(json_agg(g order by g.created_at desc), '[]'::json) from public.livera_admin_grants g where g.target_user = p_user));
end $$;
drop function if exists public.admin_audit_list(int, bigint, text);
drop function if exists public.admin_audit_reveal(text);
