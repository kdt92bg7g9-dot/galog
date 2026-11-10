-- 1063 되돌리기 — 백업해 둔 탈퇴 이메일 제한 기록을 모두 다시 넣어요(7일이 지난 기록은 자동으로 효력이 없어요).
insert into livfolio.account_deletions select * from livfolio.account_deletions_backup on conflict (email) do nothing;
