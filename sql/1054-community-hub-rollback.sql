-- 1054 되돌리기 — 공용 커뮤니티의 함수·트리거·정책·표 삭제
-- ※ 프로필·글·댓글·좋아요·신고 기록이 모두 삭제되고 복원할 수 없어요. 필요한 기록은 먼저 백업하세요.
-- 1034(제재·처리 이력)와 1018(wk_community)은 그대로 둬요. 처리 이력(community_audit)의 hub_ 기록도 남아요.
drop trigger if exists community_hub_wk_nick on public.wk_community;
drop function if exists public.community_hub_trg_wk_nick();

drop policy if exists community_avatars_select on storage.objects;
drop policy if exists community_avatars_insert on storage.objects;
drop policy if exists community_avatars_update on storage.objects;
drop policy if exists community_avatars_delete on storage.objects;
-- 프로필 사진 파일이 남아 있으면 버킷 삭제가 실패해요. 대시보드 Storage 에서 community-avatars 를 비운 뒤 아래 줄의 주석을 풀어 실행하세요.
-- delete from storage.buckets where id = 'community-avatars';

drop function if exists public.community_hub_admin_act(uuid, text, text);
drop function if exists public.community_hub_admin_reports(text);
drop function if exists public.community_report(text, uuid, text, text);
drop function if exists public.community_like_toggle(uuid);
drop function if exists public.community_comment_delete(uuid);
drop function if exists public.community_comment_add(uuid, text);
drop function if exists public.community_thread_delete(uuid);
drop function if exists public.community_thread_add(uuid, text);
drop function if exists public.community_thread(uuid);
drop function if exists public.community_feed(uuid, timestamptz, int);
drop function if exists public.community_admin_category_delete(uuid);
drop function if exists public.community_admin_category_save(uuid, text, int, boolean);
drop function if exists public.community_admin_categories();
drop function if exists public.community_categories();
drop function if exists public.community_profile_save(text, text, text, text);
drop function if exists public.community_my_profile();
drop function if exists public.community_hub_thread_json(public.community_threads, uuid);
drop function if exists public.community_hub_nick_taken(text, uuid);
drop function if exists public.community_hub_clean(text, int);
drop function if exists public.community_hub_uid(boolean);

drop table if exists public.community_hub_reports;
drop table if exists public.community_likes;
drop table if exists public.community_comments;
drop table if exists public.community_threads;
drop table if exists public.community_categories;
drop table if exists public.community_profiles;

notify pgrst, 'reload schema';
