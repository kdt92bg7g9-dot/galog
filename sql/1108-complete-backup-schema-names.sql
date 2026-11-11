-- =====================================================================
-- DATASMITH v3.14.33 — 1108-complete-backup-schema-names.sql  (통합 백업의 「빠짐없이 보강」이 옛 스키마 이름을 보고 있던 문제)
-- ■ 문제: ds_export_complete(1040)는 public·livfolio·moapet·resume_archive 를 훑도록 돼 있는데, 스키마 이름을
--   datasmith_asset·datasmith_pet·datasmith_cv 로 바꾼 뒤로는 public 만 훑고 있었습니다.
--   그래서 기본 목록(export_all_my_data)에 없는 표 — Pet 산책 친구·산책 파티(walk_*), Asset 자산 넘겨주기(asset_transfers) — 가 통합 백업에서 빠졌습니다.
-- ■ 하는 일: 함수 본문에서 옛 스키마 이름만 새 이름으로 바꿉니다(본문 나머지는 그대로). 읽기 전용 함수이며 데이터는 한 줄도 바꾸지 않습니다.
-- ■ 재실행 안전(이미 바뀌어 있으면 아무것도 하지 않음). ■ 되돌리기: sql/1108-complete-backup-schema-names-rollback.sql
-- =====================================================================
do $$ declare d text; begin
  if to_regprocedure('public.ds_export_complete()') is null then raise exception '먼저 1040-complete-backup.sql 을 실행해 주세요.'; end if;
  d := pg_get_functiondef('public.ds_export_complete()'::regprocedure);
  if position('''livfolio''' in d) > 0 or position('moapet.' in d) > 0 then
    d := replace(d, '(''public'',''livfolio'',''moapet'',''resume_archive'')', '(''public'',''datasmith_asset'',''datasmith_pet'',''datasmith_cv'')');
    d := replace(d, 'livfolio.', 'datasmith_asset.');
    d := replace(d, 'moapet.', 'datasmith_pet.');
    d := replace(d, '''datasmith_asset.account_deletions'',', '''datasmith_asset.account_deletions'',''datasmith_asset.account_deletions_backup'',');
    execute d;
  end if;
end $$;

-- 확인: old_names 는 false, new_names 는 true 여야 합니다.
select position('livfolio' in pg_get_functiondef('public.ds_export_complete()'::regprocedure)) > 0 as old_names,
       position('datasmith_pet.walk_links' in pg_get_functiondef('public.ds_export_complete()'::regprocedure)) > 0 as new_names;
