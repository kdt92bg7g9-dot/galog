-- 1108 되돌리기 — ds_export_complete 를 옛 스키마 이름(1040 원래 모양)으로 되돌립니다. 읽기 전용 함수라 데이터에는 영향이 없습니다.
-- (되돌리면 Pet 산책 친구·산책 파티, Asset 자산 넘겨주기가 다시 통합 백업에서 빠집니다.)
do $$ declare d text; begin
  d := pg_get_functiondef('public.ds_export_complete()'::regprocedure);
  d := replace(d, '''datasmith_asset.account_deletions_backup'',', '');
  d := replace(d, '(''public'',''datasmith_asset'',''datasmith_pet'',''datasmith_cv'')', '(''public'',''livfolio'',''moapet'',''resume_archive'')');
  d := replace(d, 'datasmith_asset.', 'livfolio.');
  d := replace(d, 'datasmith_pet.', 'moapet.');
  execute d;
end $$;
