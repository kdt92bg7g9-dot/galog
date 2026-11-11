-- 1106 회원 관리: 마지막 접속일 표시 (최고관리자 전용) — 2026-11-12 대표 지시
-- 무엇이 바뀌나: admin_search_members 결과에 last_seen(마지막 접속 시각) 한 칸 추가. 최고관리자가 부를 때만 값이 나오고, 일반 관리자는 null.
--   값 = 휴면 관리용으로 이미 모으는 ds_account_state.last_seen_at 과 로그인 시각(auth.users.last_sign_in_at) 중 더 최근 것.
-- 이용자 데이터: 바꾸거나 지우지 않음(읽기만). 새로 모으는 정보 없음. 되돌리기: sql/1106-admin-last-seen-rollback.sql
create or replace function public.admin_search_members(p_query text default null, p_reveal boolean default false)
returns json language plpgsql volatile security definer set search_path = public as $$
declare r json; sup boolean := public.datasmith_is_super_admin();
begin
  if not public.datasmith_is_admin() then raise exception 'FORBIDDEN'; end if; -- DS_GUARD
  perform public.datasmith_audit_write(case when p_reveal then 'member.search.reveal_email' else 'member.search' end,
                                    null, jsonb_build_object('query', left(coalesce(p_query,''), 100)));
  select coalesce(json_agg(x order by x.email), '[]'::json) into r
  from (
    select au.id,
           case when p_reveal then au.email else public.datasmith_mask_email(au.email) end as email,
           au.created_at, m.tier, m.status, m.source, m.started_at,
           case when sup then greatest(s.last_seen_at, au.last_sign_in_at) else null end as last_seen,
           (select coalesce(json_agg(json_build_object('service_key', e.service_key, 'source', e.source,
                      'expires_at', e.expires_at) order by e.service_key), '[]'::json)
              from public.datasmith_entitlements e
             where e.user_id = au.id and (e.expires_at is null or e.expires_at > now())) as services
      from auth.users au
      left join public.datasmith_memberships m on m.user_id = au.id
      left join public.ds_account_state s on s.user_id = au.id
     where p_query is null or btrim(p_query) = ''
        or au.email ilike '%' || btrim(p_query) || '%'
        or au.id::text ilike '%' || btrim(p_query) || '%'
     limit 25
  ) x;
  return r;
end $$;
revoke all on function public.admin_search_members(text, boolean) from public, anon;
grant execute on function public.admin_search_members(text, boolean) to authenticated;
