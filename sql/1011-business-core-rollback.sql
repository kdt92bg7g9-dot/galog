-- [1011 롤백] Business 2단계 테이블·함수 제거
-- ※ 주의: biz_profiles / biz_categories / biz_entries 에 저장된 Business 데이터가 모두 삭제됩니다.
--   삭제 전에 Business 화면의 「백업 내려받기」 또는 계정 > 통합 백업으로 먼저 내려받아 두세요.
--   (1010 과 기존 서비스 데이터에는 영향이 없습니다)
drop function if exists public.biz_import(jsonb);
drop function if exists public.biz_export();
drop function if exists public.biz_monthly_summary(uuid, date, date);
drop table if exists public.biz_entries;
drop table if exists public.biz_categories;
drop table if exists public.biz_profiles;
