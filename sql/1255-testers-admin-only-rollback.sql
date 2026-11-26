-- 1255 되돌리기: 비공개 테스트 신청자도 다시 시험 계정으로(sql/1249 와 같음)
create or replace function public._ds_is_tester(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select p is not null and (
    exists (select 1 from public.ds_early_testers t where t.user_id = p)
    or exists (select 1 from public.ds_submissions s where s.user_id = p and s.category = 'closed_test')
    or exists (select 1 from public.user_roles r where r.user_id = p and r.role = 'super_admin'))
$$;
revoke all on function public._ds_is_tester(uuid) from public, anon, authenticated;

create or replace function public.admin_testers_list()
returns table(user_id uuid, email text, note text, added_at timestamptz, source text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  return query
    select x.user_id, x.em, x.note, x.at, x.src from (
      select t.user_id, left(u.email, 2) || '***@' || split_part(u.email, '@', 2) em, t.note, t.added_at at, 'manual'::text src
        from public.ds_early_testers t join auth.users u on u.id = t.user_id
      union all
      select s.user_id, left(u.email, 2) || '***@' || split_part(u.email, '@', 2), null::text, s.created_at, 'closed_test'::text
        from public.ds_submissions s join auth.users u on u.id = s.user_id
       where s.category = 'closed_test' and not exists (select 1 from public.ds_early_testers t2 where t2.user_id = s.user_id)) x
    order by x.at desc;
end $$;
