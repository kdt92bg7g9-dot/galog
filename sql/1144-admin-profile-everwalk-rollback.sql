-- 1144 되돌리기 · 「프로필 관리」에서 Everwalk 를 뺍니다 (데이터 변경 없음)
do $$
declare d text; a int; b int;
begin
  if to_regprocedure('public.admin_profile_list(text,text,int,int)') is null then return; end if;
  select pg_get_functiondef('public.admin_profile_list(text,text,int,int)'::regprocedure) into d;
  if position('everwalk' in d) = 0 then return; end if;
  d := replace(d, '''community'',''walk'',''everwalk'')', '''community'',''walk'')');
  a := position('  if to_regclass(''public.everwalk_profiles'')' in d); b := position('  update _pf set email =' in d);
  if a > 0 and b > a then d := left(d, a - 1) || substr(d, b); end if;
  execute d;
end $$;
