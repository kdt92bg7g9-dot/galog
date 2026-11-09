-- [1032 롤백] 본인 확인 줄(DS_GUARD)을 제거합니다. 보안상 롤백하지 않는 것을 권장합니다.
do $$
declare d text; f text;
begin
  foreach f in array array['public.purge_account_services(uuid)', 'public.hard_delete_auth_user(uuid)'] loop
    if to_regprocedure(f) is null then continue; end if;
    d := pg_get_functiondef(to_regprocedure(f));
    if position('DS_GUARD' in d) = 0 then continue; end if;
    d := regexp_replace(d, E'\n  if coalesce\\(auth.role\\(\\), ''''\\) <> ''service_role'' and auth.uid\\(\\) is distinct from p_uid then raise exception ''FORBIDDEN''; end if; -- DS_GUARD', '');
    execute d;
  end loop;
end $$;

-- admin_member_detail 의 관리자 확인은 롤백하지 않습니다(보안 유지).
