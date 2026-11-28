-- [1267 되돌리기] 가족 이야기 @부르기 함수를 지웁니다. 표 · 기록 · 이미 간 알림은 그대로입니다.
-- 화면은 새 함수가 없으면 예전 함수(ds_fam_post_add2 · ds_fam_comment_add)로 저절로 돌아갑니다.
begin;
drop function if exists public.ds_fam_post_add3(uuid, text, text, text[], jsonb, text[], uuid[]);
drop function if exists public.ds_fam_comment_add2(uuid, text, uuid[]);
drop function if exists public._ds_fam_mention_ok(uuid, uuid[]);
commit;
notify pgrst, 'reload schema';
