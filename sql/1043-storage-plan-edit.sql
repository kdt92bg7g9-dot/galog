-- =====================================================================
-- DATASMITH v2.95.0 — 1043-storage-plan-edit.sql  (선택 · ADMIN CONSOLE 에서 등급별 기본 용량 직접 수정)
-- ■ 하는 일: admin_storage_plan_set(등급, 파일 칸 bytes, 데이터 칸 bytes) — 최고관리자만. livera_storage_plans 표의 숫자를 화면에서 바꿉니다.
--   (이용자별 추가 용량은 1035 의 admin_storage_set_extra 를 그대로 씁니다.)
-- ■ 건드리지 않는 것: 기존 데이터·함수. 함수 1개 추가.  ■ 선행: 1035.  ■ 재실행 안전.  ■ 되돌리기: sql/1043-storage-plan-edit-rollback.sql
-- =====================================================================
create or replace function public.admin_storage_plan_set(p_tier text, p_file_bytes bigint, p_db_bytes bigint)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.livera_is_super_admin() then raise exception 'forbidden'; end if;
  if p_file_bytes is null or p_db_bytes is null or p_file_bytes < 0 or p_db_bytes < 0 or p_file_bytes > 1099511627776 or p_db_bytes > 1099511627776 then raise exception 'invalid_bytes'; end if;
  update public.livera_storage_plans set quota_bytes = p_file_bytes, db_quota_bytes = p_db_bytes where tier = p_tier;
  if not found then raise exception 'unknown_tier'; end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.admin_storage_plan_set(text, bigint, bigint) from public, anon;
grant execute on function public.admin_storage_plan_set(text, bigint, bigint) to authenticated;
