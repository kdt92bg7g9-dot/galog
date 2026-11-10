-- AUDIT-admin-functions.sql — 읽기 전용 보안 점검(자동 취소). 관리자용 함수가 일반·익명 계정에게 열려 있는지 정적 점검.
-- 「인자가 있는 함수」까지 포함해, 이름에 admin 이 들어간 모든 함수를 검사합니다. 배포 때마다 VERIFY 와 함께 실행하세요.
do $a$
declare r record; out text := ''; bad int := 0; tot int := 0; guard boolean;
begin
  for r in
    select n.nspname, p.proname, pg_get_function_identity_arguments(p.oid) args, p.prosecdef, p.prosrc,
           has_function_privilege('anon', p.oid, 'execute') anon_x, has_function_privilege('authenticated', p.oid, 'execute') auth_x
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname in ('public','datasmith_asset','datasmith_pet','datasmith_cv') and p.prokind = 'f'
       and p.proname !~ '^is_' and (p.proname ~ 'admin' or p.proname ~ '^(ds_dormancy_overview|ds_feedback_summary)$')
     order by 1, 2
  loop
    tot := tot + 1;
    guard := r.prosrc ~* '(is_admin|is_super_admin|user_roles|mfa_pass|FORBIDDEN|NO_PERMISSION)';
    if not guard then
      bad := bad + 1; out := out || format(E'\n❌ 관리자 확인 문구가 본문에 없음(%s%s): %s.%s(%s)', case when r.prosecdef then '높은 권한 방식 — 위험' else '호출자 권한 방식 — RLS 에 의존' end, case when r.anon_x then ', 익명도 실행 가능' else '' end, r.nspname, r.proname, r.args);
    end if;
  end loop;
  raise exception E'점검 끝(읽기 전용, 자동 취소) — 빨간 표시는 정상입니다.\n관리자 함수 %개 점검 · 문제 %건%\n(문제 0건이면 정상. ❌ 가 있으면 그대로 보내 주세요)', tot, bad, out;
end $a$;
