-- 1135 되돌리기 — 가계부 함께 보기 함수·표를 없앱니다.
--  · 주의: 자동 저장 함수의 'book' 허용은 그대로 둡니다. 빼면 이미 가계부를 적은 계정의 자동 저장이 모두 멈추기 때문입니다.
--  · 이미 저장된 가계부 기록(account_sync_state 안)은 지우지 않습니다. book_shares 는 「보여 주기」 설정만 담고 있습니다.
drop function if exists datasmith_asset.book_shared_snapshot();
drop function if exists datasmith_asset.book_share_set(uuid[]);
drop function if exists datasmith_asset.book_share_get();
drop table if exists datasmith_asset.book_shares;
notify pgrst, 'reload schema';
