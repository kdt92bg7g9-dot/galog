-- 1144 · 최고관리자 「프로필 관리」(admin_profile_list)에 Everwalk 프로필을 함께 보여 줍니다 (선택)
-- 지금 서버에 있는 함수 정의를 읽어 ① 허용 서비스 목록에 'everwalk' ② Everwalk 줄을 모으는 부분만 더합니다(1142 와 같은 방식).
-- 데이터·표는 바꾸지 않습니다. 이메일은 기존처럼 가려서 보입니다. 여러 번 실행 안전. 되돌리기: 1144-admin-profile-everwalk-rollback.sql
do $$
declare d text;
begin
  if to_regprocedure('public.admin_profile_list(text,text,int,int)') is null then raise notice '함수 없음 — 건너뜀'; return; end if;
  select pg_get_functiondef('public.admin_profile_list(text,text,int,int)'::regprocedure) into d;
  if position('everwalk' in d) > 0 then raise notice '이미 들어 있음'; return; end if;
  d := replace(d, '''community'',''walk'')', '''community'',''walk'',''everwalk'')');
  d := replace(d, '  update _pf set email =', $ins$  if to_regclass('public.everwalk_profiles') is not null then
    insert into _pf select 'everwalk', coalesce(nullif(e.nickname, ''), '(이름 없음)'),
      nullif(coalesce(e.pet->>'name', '') || coalesce(' 외 ' || nullif(jsonb_array_length(case when jsonb_typeof(e.pet->'more') = 'array' then e.pet->'more' end), 0)::text || '마리', ''), ''), u.email,
      jsonb_build_object('종류', e.pet->>'sp', '품종', e.pet->>'br', '들판에 늘 보이기', e.is_public, '숨김', e.hidden, '사진', coalesce(jsonb_array_length(e.photos), 0)), e.created_at, e.updated_at
      from public.everwalk_profiles e left join auth.users u on u.id = e.user_id;
  end if;
  update _pf set email =$ins$);
  if position('everwalk_profiles' in d) = 0 or position('''everwalk'')' in d) = 0 then raise exception '고칠 자리를 찾지 못했습니다 — 손으로 확인이 필요합니다'; end if;
  execute d;
end $$;
