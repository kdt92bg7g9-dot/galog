-- ============================================================
-- DATASMITH v2.34.38 — (선택) 보안 경고 정리: 로그인 없이 호출될 이유가 없는 함수의 익명(anon) 실행 권한 제거
-- Supabase Security Advisor: anon_security_definer_function_executable
--
-- 효과: 로그인하지 않은 사람이 이 함수들을 직접 호출할 수 없게 됩니다.
--       로그인한 사용자(authenticated)와 서버(service_role) 권한은 그대로 유지합니다.
-- 대상: 관리자(admin_*), 댓글, 가구 공유, 이전(transfer), 계정 삭제·백업, 알림 설정 등
--       모두 로그인 후에만 쓰는 기능.
-- 유지(손대지 않음): 로그인 전 화면에서 쓰는 account_reentry_state, check_invite,
--       consume_invite, get_resume, request_info, request_signup, withdraw_signup,
--       revoke_invite, 그리고 RLS 정책 보조 함수(is_*, can_write_workspace, comments_owner_of).
-- 데이터 변경 없음. 여러 번 실행해도 안전. 없는 함수는 건너뜀.
--
-- 되돌리기: 맨 아래 주석의 [ROLLBACK] 블록 실행
-- ============================================================
do $$
declare r record;
begin
  for r in
    select n.nspname, p.proname, pg_get_function_identity_arguments(p.oid) as args
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname in ('public','livfolio','moapet','resume_archive')
       and p.prosecdef
       and p.proname ~ '^(admin_.*|comments_(add|delete|edit|list|mark_all_read|mark_read|pin|unread)|household_.*|transfer_.*|delete_my_account|delete_me|hard_delete_auth_user|purge_account_services|import_all_my_data|export_all_my_data|import_os_data|record_my_deletion|sync_account_changes|consume_research_quota|livera_grant_role|livera_my_role|redeem_code|ensure_(my_profile|owner_pets|profile)|my_invite_code|rotate_invite_code|join_household_by_code|leave_household|resolve_info_request|start_free_trial|my_(entitlements|membership|notifications|service_access|unread_count)|mark_(all_notifications_read|notification_read)|push_service_notification)$'
  loop
    execute format('revoke execute on function %I.%I(%s) from public, anon', r.nspname, r.proname, r.args);
    execute format('grant execute on function %I.%I(%s) to authenticated, service_role', r.nspname, r.proname, r.args);
  end loop;
end $$;

-- 확인: 아래가 비어 있으면(대상 함수에 anon 권한 없음) 정상
-- select n.nspname, p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace
--  where n.nspname in ('public','livfolio','moapet','resume_archive') and p.prosecdef
--    and has_function_privilege('anon', p.oid, 'execute') and p.proname ~ '^(admin_|household_|transfer_)';

-- [ROLLBACK] 위와 같은 대상에 anon 실행 권한을 다시 부여
-- do $$ declare r record; begin
--   for r in select n.nspname, p.proname, pg_get_function_identity_arguments(p.oid) as args
--       from pg_proc p join pg_namespace n on n.oid=p.pronamespace
--      where n.nspname in ('public','livfolio','moapet','resume_archive') and p.prosecdef
--        and p.proname ~ '^(admin_.*|comments_(add|delete|edit|list|mark_all_read|mark_read|pin|unread)|household_.*|transfer_.*|delete_my_account|delete_me|hard_delete_auth_user|purge_account_services|import_all_my_data|export_all_my_data|import_os_data|record_my_deletion|sync_account_changes|consume_research_quota|livera_grant_role|livera_my_role|redeem_code|ensure_(my_profile|owner_pets|profile)|my_invite_code|rotate_invite_code|join_household_by_code|leave_household|resolve_info_request|start_free_trial|my_(entitlements|membership|notifications|service_access|unread_count)|mark_(all_notifications_read|notification_read)|push_service_notification)$'
--   loop execute format('grant execute on function %I.%I(%s) to anon', r.nspname, r.proname, r.args); end loop;
-- end $$;
