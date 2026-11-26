-- 1259 되돌리기: 가족관 끄기. 주의 — 표를 지우면 가족관 글 · 댓글이 사라집니다. 실행 전 백업(아래 select 결과 저장) 필수.
-- 백업: select * from public.ds_fam_rooms; select * from public.ds_fam_members; select * from public.ds_fam_posts; select * from public.ds_fam_comments;
-- 사진(fam-board) 파일은 Supabase 저장소 화면에서 내려받은 뒤 지우시길 바랍니다(SQL 로 저장소 파일을 지우지 않음).
begin;
drop policy if exists fam_board_read on storage.objects;
drop policy if exists fam_board_insert on storage.objects;
drop policy if exists fam_board_delete on storage.objects;
drop function if exists public.ds_fam_my_rooms(), public.ds_fam_room_create(text, text), public.ds_fam_room_rename(uuid, text), public.ds_fam_invite(uuid, uuid), public.ds_fam_join(uuid, text),
  public.ds_fam_leave(uuid, uuid), public.ds_fam_room_delete(uuid), public.ds_fam_room_photos(uuid), public.ds_fam_posts(uuid, timestamptz, text), public.ds_fam_post_add(uuid, text, text, text[]), public.ds_fam_post_edit(uuid, text),
  public.ds_fam_post_del(uuid), public.ds_fam_comments(uuid), public.ds_fam_comment_add(uuid, text), public.ds_fam_comment_del(uuid);
drop table if exists public.ds_fam_comments, public.ds_fam_posts, public.ds_fam_members, public.ds_fam_rooms;
drop function if exists public._ds_fam_active(uuid, uuid), public._ds_fam_active_t(text, uuid), public._ds_fam_open();
commit;
select '1259 rollback ok' as ok;
