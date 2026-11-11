-- 1106 되돌리기: admin_search_members 를 last_seen 없는 이전 모양으로
create or replace function public.admin_search_members(p_query text default null, p_reveal boolean default false)
returns json language plpgsql volatile security definer set search_path = public as $$
declare r json;
begin
  if not public.datasmith_is_admin() then raise exception 'FORBIDDEN'; end if; -- DS_GUARD
  perform public.datasmith_audit_write(case when p_reveal then 'member.search.reveal_email' else 'member.search' end,
                                    null, jsonb_build_object('query', left(coalesce(p_query,''), 100)));
  select coalesce(json_agg(x order by x.email), '[]'::json) into r
  from (
    select au.id,
           case when p_reveal then au.email else public.datasmith_mask_email(au.email) end as email,
           au.created_at, m.tier, m.status, m.source, m.started_at,
           (select coalesce(json_agg(json_build_object('service_key', e.service_key, 'source', e.source,
                      'expires_at', e.expires_at) order by e.service_key), '[]'::json)
              from public.datasmith_entitlements e
             where e.user_id = au.id and (e.expires_at is null or e.expires_at > now())) as services
      from auth.users au
      left join public.datasmith_memberships m on m.user_id = au.id
     where p_query is null or btrim(p_query) = ''
        or au.email ilike '%' || btrim(p_query) || '%'
        or au.id::text ilike '%' || btrim(p_query) || '%'
     limit 25
  ) x;
  return r;
end $$;
revoke all on function public.admin_search_members(text, boolean) from public, anon;
grant execute on function public.admin_search_members(text, boolean) to authenticated;
