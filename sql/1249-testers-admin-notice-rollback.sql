-- 1249 되돌리기: 테스터 공지 · 테스터 지정 함수를 없애고 예전 규칙으로. 테스터 공지가 있었다면 먼저 끄고(is_active=false) 실행하시길 바랍니다(아니면 모두에게 보임).
drop function if exists public.admin_tester_set(uuid, boolean, text);
drop function if exists public.admin_testers_list();
do $$ declare d text; begin
  d := pg_get_functiondef('public.datasmith_trig_announcements()'::regprocedure);
  d := replace(d, 'where (NEW.audience is distinct from ''testers'' or public._ds_is_tester(u.id)) and public.datasmith_notif_channel_ok(u.id', 'where public.datasmith_notif_channel_ok(u.id');
  execute d;
end $$;
drop policy if exists "announcements read" on public.announcements;
create policy "announcements read" on public.announcements for select using ((is_active = true) or public.datasmith_is_super_admin());
create or replace function public.ds_early_tester() returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (
    exists (select 1 from public.ds_early_testers t where t.user_id = auth.uid())
    or exists (select 1 from public.ds_submissions s where s.user_id = auth.uid() and s.category = 'closed_test')
    or exists (select 1 from public.user_roles r where r.user_id = auth.uid() and r.role = 'super_admin'))
$$;
drop function if exists public._ds_is_tester(uuid);
alter table public.announcements drop constraint if exists announcements_audience_chk;
alter table public.announcements drop column if exists audience;
