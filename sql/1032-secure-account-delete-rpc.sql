-- ============================================================
-- [1032] 보안 보강(중요 · 가능한 한 빨리 실행) — 계정 삭제 함수에 「본인만」 확인 추가 (재실행 안전)
--   배경: purge_account_services(p_uid) · hard_delete_auth_user(p_uid) 는 로그인한 누구나 호출할 수 있고,
--         호출자와 p_uid 가 같은지 서버가 확인하지 않았습니다. 다른 회원의 계정 번호(UUID)를 알면 그 회원의 기록·계정을 삭제할 수 있는 구조였습니다.
--   변경: 두 함수 맨 앞에 「호출자 본인(auth.uid() = p_uid)이거나 서버 관리 키(service_role)일 때만」 실행되는 확인을 추가합니다.
--         기존 본문은 그대로 두고, 이미 적용된 정의를 읽어 앞부분만 덧붙이므로 어느 버전이 적용돼 있어도 안전합니다(이미 적용돼 있으면 건너뜀).
--   영향: 탈퇴(내 계정 화면·Asset·Pet)와 휴면 정리 작업은 그대로 동작합니다(본인 또는 서버 키).
--   롤백: 1032-secure-account-delete-rpc-rollback.sql
-- ============================================================
do $$
declare d text; f text;
begin
  foreach f in array array['public.purge_account_services(uuid)', 'public.hard_delete_auth_user(uuid)'] loop
    if to_regprocedure(f) is null then continue; end if;
    d := pg_get_functiondef(to_regprocedure(f));
    if position('DS_GUARD' in d) > 0 then continue; end if;
    d := regexp_replace(d, '\mbegin\M', E'begin\n  if coalesce(auth.role(), '''') <> ''service_role'' and auth.uid() is distinct from p_uid then raise exception ''FORBIDDEN''; end if; -- DS_GUARD');
    execute d;
  end loop;
end $$;

-- 회원 상세 조회(admin_member_detail): 관리자만 조회 가능하도록 확인 추가 (재실행 안전)
do $$
begin
  if to_regprocedure('public.admin_member_detail(uuid)') is not null
     and position('DS_GUARD' in pg_get_functiondef(to_regprocedure('public.admin_member_detail(uuid)'))) = 0 then
    execute $f$
      create or replace function public.admin_member_detail(p_user uuid)
      returns json language plpgsql stable security definer set search_path = public as $b$
      begin
        if not public.livera_is_admin() then raise exception 'FORBIDDEN'; end if; -- DS_GUARD
        return json_build_object(
          'membership', (select to_json(m) from public.livera_memberships m where m.user_id = p_user),
          'services',   (select coalesce(json_agg(json_build_object('service_key', e.service_key, 'source', e.source, 'expires_at', e.expires_at, 'admin_email', e.admin_email) order by e.service_key), '[]'::json) from public.livera_entitlements e where e.user_id = p_user),
          'history',    (select coalesce(json_agg(g order by g.created_at desc), '[]'::json) from public.livera_admin_grants g where g.target_user = p_user));
      end $b$
    $f$;
  end if;
end $$;
