-- 1002-clear-reentry-lock 되돌리기 — 백업해 둔 제한 기록을 다시 넣습니다. 이메일을 바꿔 실행하세요.
insert into livfolio.account_deletions
  select * from livfolio.account_deletions_backup
  where email = lower('여기에이메일')
on conflict (email) do nothing;
