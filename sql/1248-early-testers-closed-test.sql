-- 1248 12월 기능 시험 계정에 안드로이드 비공개 테스트 신청자도 포함(2026-11-24 대표 「안드로이드 비공개 신청자도 포함시켜야지」)
-- ✔ 운영 적용 2026-11-24(대표 지시). 되돌리기: sql/1248-early-testers-closed-test-rollback.sql
-- · 비공개 테스트 신청(ds_submissions 묶음 closed_test, sql/1228)을 한 회원은 저절로 시험 계정이 됩니다. 신청을 취소하면 저절로 빠집니다.
-- · 이용자 기록은 바꾸지 않습니다(함수 하나만 바뀜).
create or replace function public.ds_early_tester() returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (
    exists (select 1 from public.ds_early_testers t where t.user_id = auth.uid())
    or exists (select 1 from public.ds_submissions s where s.user_id = auth.uid() and s.category = 'closed_test')
    or exists (select 1 from public.user_roles r where r.user_id = auth.uid() and r.role = 'super_admin'))
$$;
revoke all on function public.ds_early_tester() from public, anon;
grant execute on function public.ds_early_tester() to authenticated;
