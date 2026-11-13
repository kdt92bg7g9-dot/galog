-- 1128 되돌리기 — 새 함수 2개를 없앱니다. 칸(field_key, mentions)과 코멘트는 그대로 둡니다(이용자 데이터 보존).
-- comment_fanout / comments_list / comments_unread 는 datasmith-asset-src/supabase/migrations/202611020001·202611020002 의 예전 정의를
-- (스키마 이름을 datasmith_asset 으로 바꿔) 다시 실행하면 돌아갑니다. 새 정의는 예전 화면과도 호환되어 그대로 두어도 됩니다.
drop function if exists datasmith_asset.comments_add_field(text, text, text, uuid[]);
drop function if exists datasmith_asset.comments_people(text);
notify pgrst, 'reload schema';
select '1128 rollback ok' as ok;
