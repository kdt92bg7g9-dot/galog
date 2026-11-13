-- 1131 되돌리기 — sql/1128-asset-field-comments.sql 을 다시 실행하면 함수가 예전 모양으로 돌아갑니다(먼저 아래 한 줄).
-- audience 칸과 코멘트는 그대로 둡니다(이용자 데이터 보존). 주의: 되돌리면 「지정한 사람만」 코멘트가 함께 보는 모두에게 보이게 됩니다 — 되돌리기 전에 대표 확인.
drop function if exists datasmith_asset.comments_add_field(text, text, text, uuid[], boolean);
select '1131 rollback step ok — 이어서 1128 실행' as ok;
