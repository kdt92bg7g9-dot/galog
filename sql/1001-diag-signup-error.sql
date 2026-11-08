-- =====================================================================
-- DATASMITH v2.37.7 — 1001-diag-signup-error.sql  (진단용 · 읽기 전용 · 데이터 변경 없음)
-- 목적: 구글 가입 때 「Database error saving new user」 가 나는 원인을 찾습니다.
-- 아래 ① ② ③ 을 각각 따로 실행해 결과를 알려 주세요. (조회만 하므로 되돌릴 것이 없습니다.)
-- =====================================================================

-- ① (997 을 실행한 경우에만) 신규 가입 차단 설정 — 997 이 없으면 오류가 나는 것이 정상입니다. 그 경우 ② 만 실행하세요.
select key, blocked, reason, updated_at from public.site_controls order by key;

-- ② auth.users 에 걸린 트리거 목록 (가입 때 실행되는 함수)
select t.tgname as trigger_name, p.proname as function_name, pg_get_triggerdef(t.oid) as definition
from pg_trigger t join pg_proc p on p.oid = t.tgfoid
where t.tgrelid = 'auth.users'::regclass and not t.tgisinternal;

-- ②-2 탈퇴 후 7일 재가입 제한 기록 (가장 의심되는 원인) — 최근 탈퇴 기록. email 이 가입하려던 계정이고 deleted_at 이 7일 이내이면 그것이 원인입니다.
select email, user_id, deleted_at, deleted_at + interval '7 days' as locked_until from livfolio.account_deletions order by deleted_at desc limit 20;

-- ③ (선택) 가입 직후 오류 기록: Supabase 대시보드 > Logs > Postgres Logs 에서 "SIGNUP_CLOSED" 또는 "error" 검색
