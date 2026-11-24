-- 1248 되돌리기: 비공개 테스트 신청자를 시험 계정에서 뺌(1247 판으로)
create or replace function public.ds_early_tester() returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (
    exists (select 1 from public.ds_early_testers t where t.user_id = auth.uid())
    or exists (select 1 from public.user_roles r where r.user_id = auth.uid() and r.role = 'super_admin'))
$$;
revoke all on function public.ds_early_tester() from public, anon;
grant execute on function public.ds_early_tester() to authenticated;
