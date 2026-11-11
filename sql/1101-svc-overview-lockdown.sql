-- 1101 · 서비스별 가입자 수 통계 뷰(public.svc_overview) 잠그기 — 핫픽스
-- 문제: 로그인하지 않은 사람(anon)도 /rest/v1/svc_overview 로 서비스별 가입자 수를 볼 수 있었음.
--       뷰가 만든 사람 권한(SECURITY DEFINER)으로 돌아서 svc_users 의 행 보호(RLS)도 건너뜀.
-- 조치: ① 조회하는 사람 권한으로 돌게 바꿈(security_invoker) ② anon·authenticated 권한 회수.
--       화면·함수에서 쓰지 않는 뷰라 서비스 영향 없음. 이용자 데이터 변경 없음.
-- 되돌리기: sql/1101-svc-overview-lockdown-rollback.sql
alter view public.svc_overview set (security_invoker = true);
revoke all on public.svc_overview from anon;
revoke all on public.svc_overview from authenticated;
