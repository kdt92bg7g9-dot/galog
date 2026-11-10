-- PROBE-redeem-codes.sql — 읽기 전용 점검(아무것도 바꾸지 않음, 끝에 자동 취소). 일반 계정이 Redeem Code 를 볼 수 있는지 원인 확인.
do $p$
declare r record; out text := ''; v text; n int; fake uuid := 'eeeeeeee-0000-4000-8000-0000000000e1';
begin
  out := out || E'\n[1] 코드 표 정책(policy) 목록' ;
  for r in select schemaname, tablename, policyname, cmd, roles::text ro, qual, with_check from pg_policies
            where tablename in ('datasmith_redeem_codes','datasmith_redeem_uses','livera_redeem_codes','livera_redeem_uses') loop
    out := out || format(E'\n  %s.%s | %s | %s | roles=%s | using=%s', r.schemaname, r.tablename, r.policyname, r.cmd, r.ro, coalesce(r.qual,'-'));
  end loop;
  out := out || E'\n[2] 표 권한(authenticated/anon)';
  for r in select table_name, grantee, string_agg(privilege_type, ',') p from information_schema.role_table_grants
            where table_schema='public' and table_name in ('datasmith_redeem_codes','datasmith_redeem_uses') and grantee in ('authenticated','anon','public') group by 1,2 loop
    out := out || format(E'\n  %s → %s: %s', r.table_name, r.grantee, r.p);
  end loop;
  out := out || E'\n[3] RLS 켜짐 여부';
  for r in select relname, relrowsecurity rls, relforcerowsecurity f from pg_class where oid in (to_regclass('public.datasmith_redeem_codes'), to_regclass('public.datasmith_redeem_uses')) loop
    out := out || format(E'\n  %s: rls=%s force=%s', r.relname, r.rls, r.f);
  end loop;
  out := out || E'\n[4] 관리자 판별 함수 정의(앞부분)\n' || coalesce((select left(pg_get_functiondef(p.oid), 900) from pg_proc p where p.proname = 'datasmith_is_admin' and p.pronamespace='public'::regnamespace limit 1), '(없음)');
  -- 일반 가짜 계정으로 시험
  insert into auth.users(id, email) values (fake, 'probe-nobody@example.invalid');
  perform set_config('request.jwt.claims', json_build_object('sub', fake, 'role', 'authenticated', 'email', 'probe-nobody@example.invalid')::text, true);
  perform set_config('request.jwt.claim.sub', fake::text, true);
  set local role authenticated;
  select public.datasmith_is_admin()::text into v;
  out := out || E'\n[5] 일반 가짜 계정: datasmith_is_admin() = ' || coalesce(v,'null');
  begin select count(*) into n from public.datasmith_redeem_codes; out := out || E'\n[6] 일반 가짜 계정이 코드 표를 직접 조회한 건수 = ' || n; exception when others then out := out || E'\n[6] 직접 조회 거절: ' || sqlerrm; end;
  begin select json_array_length(public.admin_list_codes()) into n; out := out || E'\n[7] admin_list_codes() 가 일반 계정에 돌려준 건수 = ' || n; exception when others then out := out || E'\n[7] 거절: ' || sqlerrm; end;
  reset role;
  raise exception E'점검 끝(읽기 전용, 자동 취소) — 이 빨간 표시는 정상입니다.%', out;
end $p$;
