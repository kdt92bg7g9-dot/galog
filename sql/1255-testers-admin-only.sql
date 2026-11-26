-- 1255 · 시험 계정은 관리자가 「회원 관리」에서 지정한 사람만(2026-11-26 대표 「실행해. 관리자가 슈퍼어드민에서 지정한 테스터여야만 해」)
-- 바뀌는 것: 안드로이드 비공개 테스트 신청(ds_submissions closed_test)만으로 시험 계정이 되던 규칙을 뺌.
--   남는 것: ds_early_testers(관리자가 체크한 사람) · 최고관리자(대표 본인 확인용).
-- 이용자 기록은 바꾸거나 지우지 않음(신청 기록 그대로). 되돌리기: 1255-testers-admin-only-rollback.sql
create or replace function public._ds_is_tester(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select p is not null and (
    exists (select 1 from public.ds_early_testers t where t.user_id = p)
    or exists (select 1 from public.user_roles r where r.user_id = p and r.role = 'super_admin'))
$$;
revoke all on function public._ds_is_tester(uuid) from public, anon, authenticated;

-- 관리자 「시험 계정」 목록도 지정한 사람만(신청자는 접수 내역 관리 화면에서 보고, 필요하면 회원 관리에서 체크)
create or replace function public.admin_testers_list()
returns table(user_id uuid, email text, note text, added_at timestamptz, source text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  return query
    select t.user_id, left(u.email, 2) || '***@' || split_part(u.email, '@', 2), t.note, t.added_at, 'manual'::text
      from public.ds_early_testers t join auth.users u on u.id = t.user_id
    order by t.added_at desc;
end $$;
