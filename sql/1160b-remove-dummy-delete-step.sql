-- 1160 의 지우기 단계만(복사본 bk_20261115 은 2026-11-15 이미 만들어 둠: 탈퇴 통계 8줄·이메일 3줄·이력서 요청 6줄).
-- 운영에서 자동 실행 확인 창이 막혀 대표가 SQL 편집기에 붙여 넣어 실행. 되돌리기: 1160-remove-dummy-account-records-rollback.sql
delete from public.ds_withdrawals w using bk_20261115.ds_withdrawals b where w.id = b.id;
delete from datasmith_asset.account_deletions a using bk_20261115.account_deletions b where lower(a.email) = lower(b.email) and a.deleted_at = b.deleted_at;
delete from datasmith_cv.info_requests r using bk_20261115.cv_info_requests b where r.id = b.id;
select (select count(*) from public.ds_withdrawals w join bk_20261115.ds_withdrawals b on b.id = w.id) "남은 탈퇴 통계(0이어야 함)",
       (select count(*) from datasmith_asset.account_deletions where lower(email) in ('gibhyn@gmail.com', 'gibum.hyun@glion.ch', 'admin@datasmith.co.kr')) "남은 이메일(0이어야 함)",
       (select count(*) from datasmith_cv.info_requests where lower(requester_email) in ('gibhyn@gmail.com', 'gibum.hyun@glion.ch', 'admin@datasmith.co.kr')) "남은 이력서 요청(0이어야 함)";
