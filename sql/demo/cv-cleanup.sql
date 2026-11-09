-- ============================================================
-- [DEMO] CV 체험용 가짜 데이터 — 정리 블록 (demo/cv.sql 이 넣은 것만 삭제)
-- 전제: demo/00-header.sql 로 _demo_target 이 채워져 있어야 합니다.
-- · 대상: 대상 계정 소유 + id 가 'de30de30' 로 시작하는 섹션·항목·열람코드·정보요청,
--         user_agent='DEMO-DATA' 열람기록, 이메일이 hong.demo@example.com 인 프로필(내용만 비움; 행은 유지).
-- · 사용자가 직접 만든 데이터는 건드리지 않습니다.
-- · 참고: 삽입 시 생긴 알림(notifications)은 지우지 않습니다.
-- ============================================================
do $demo_cv_clean$
declare u uuid := (select id from _demo_target);
begin
  if u is null then raise exception '_demo_target 이 비어 있습니다. demo/00-header.sql 을 먼저 실행하세요.'; end if;
  delete from resume_archive.info_requests where owner_id = u and id::text like 'de30de30-%';
  delete from resume_archive.access_logs   where owner_id = u and user_agent = 'DEMO-DATA';
  delete from resume_archive.access_codes  where owner_id = u and id::text like 'de30de30-%';
  delete from resume_archive.items         where owner_id = u and id::text like 'de30de30-%';
  delete from resume_archive.sections      where owner_id = u and id::text like 'de30de30-%';
  update resume_archive.profile set full_name='', role='', summary='', email='', phone='', location='',
         links='[]'::jsonb, en='{}'::jsonb
   where owner_id = u and email = 'hong.demo@example.com' and full_name = '홍길동';
  raise notice '[DEMO CV] 정리 완료';
end
$demo_cv_clean$;
