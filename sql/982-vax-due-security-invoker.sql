-- ============================================================
-- DATASMITH v2.29.1 — 보안 수정: moapet.vax_due 뷰 SECURITY DEFINER 해제
-- (Supabase Security Advisor CRITICAL)
--
-- 문제: moapet.vax_due 뷰가 소유자 권한(SECURITY DEFINER)으로 정의되어,
--       조회하는 사용자의 RLS 대신 뷰 만든 사람의 권한으로 동작합니다.
--
-- 수정: security_invoker = true 로 전환해 조회하는 사용자의 RLS를 적용합니다.
--       moapet.vaccinations · moapet.pets 에는 이미 가구(함께 쓰기) 기반
--       RLS(moapet.is_member)가 있으므로, 소유자와 공동 보호자 모두
--       지금과 똑같이 조회됩니다. 기능 변화 없음.
--
-- 실행: Supabase SQL Editor 에 아래 한 줄을 붙여넣고 Run.
-- ============================================================

alter view moapet.vax_due set (security_invoker = true);

-- 참고: public.svc_overview 뷰도 같은 경고가 예상됩니다. 관리자 통계용 뷰라
-- 조회자 RLS로 전환하면 관리자 화면의 데이터 범위가 달라질 수 있어 기본은
-- 주석으로 남겨 둡니다. 관리자 화면을 확인한 뒤 필요하면 주석을 해제해 실행하세요.
-- alter view public.svc_overview set (security_invoker = true);
