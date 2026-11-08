-- =====================================================================
-- DATASMITH 1002-clear-reentry-lock.sql  (선택 · 특정 이메일 1개의 「탈퇴 후 7일 재가입 제한」만 해제)
-- 사용 전: 아래 [1단계]의 이메일(예: 'test@example.com')을 해제할 이메일로 바꿔서 [3개 구간]을 위에서부터 순서대로 실행합니다.
-- · 지우는 것은 livfolio.account_deletions 의 해당 이메일 기록 1건뿐입니다. 사용자 데이터·계정·다른 사람의 제한에는 영향이 없습니다.
-- · 지우기 전에 같은 기록을 livfolio.account_deletions_backup 에 복사해 두므로 언제든 되돌릴 수 있습니다.
-- · 되돌리기: 맨 아래 [ROLLBACK] 또는 sql/1002-clear-reentry-lock-rollback.sql
-- =====================================================================

-- [1단계] 현재 기록 확인 (조회만)
select email, user_id, deleted_at, deleted_at + interval '7 days' as locked_until
from livfolio.account_deletions where email = lower('여기에이메일');

-- [2단계] 백업 후 해제 (이메일을 아래 두 곳 모두 바꿔 주세요)
create table if not exists livfolio.account_deletions_backup (like livfolio.account_deletions);
alter table livfolio.account_deletions_backup enable row level security;
insert into livfolio.account_deletions_backup
  select * from livfolio.account_deletions where email = lower('여기에이메일');
delete from livfolio.account_deletions where email = lower('여기에이메일');

-- [3단계] 확인: 0건이 나오면 해제 완료
select count(*) as remaining from livfolio.account_deletions where email = lower('여기에이메일');

-- ---------------------------------------------------------------------
-- [ROLLBACK] 해제한 제한을 되살립니다
-- insert into livfolio.account_deletions select * from livfolio.account_deletions_backup
--   where email = lower('여기에이메일') on conflict (email) do nothing;
-- ---------------------------------------------------------------------
