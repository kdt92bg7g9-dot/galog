-- =====================================================================
-- DATASMITH 1063-clear-reentry-all.sql  (선택 · 「탈퇴 후 7일 재가입 제한」을 지금 걸려 있는 전부 해제)
-- · 지우는 것은 livfolio.account_deletions 의 탈퇴 이메일 기록뿐이에요. 회원 데이터·계정·다른 설정에는 영향이 없어요.
-- · 지우기 전에 모든 기록을 livfolio.account_deletions_backup 에 복사해 두므로 언제든 되돌릴 수 있어요.
-- · 이 파일은 「지금 걸린 제한」만 풀어요. 앞으로 탈퇴하는 이메일에는 기존처럼 7일 제한이 다시 걸려요(약관·처리방침 그대로).
-- · 한 이메일만 풀려면 sql/1002-clear-reentry-lock.sql 을 쓰세요.
-- · 운영·스테이징 각각 실행합니다. 되돌리기: sql/1063-clear-reentry-all-rollback.sql
-- =====================================================================

-- [1단계] 현재 걸려 있는 제한 확인 (조회만)
select count(*) as locked_now from livfolio.account_deletions where deleted_at > now() - interval '7 days';

-- [2단계] 백업 후 전부 해제
begin;
create table if not exists livfolio.account_deletions_backup (like livfolio.account_deletions);
alter table livfolio.account_deletions_backup enable row level security;
insert into livfolio.account_deletions_backup select * from livfolio.account_deletions;
delete from livfolio.account_deletions;
commit;

-- [3단계] 확인: 0 이 나오면 해제 완료
select count(*) as remaining from livfolio.account_deletions;
