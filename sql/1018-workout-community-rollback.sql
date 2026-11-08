-- DATASMITH v2.54.0 — 1018-workout-community-rollback.sql
-- Workout 2단계(1018)를 되돌립니다. ※ 커뮤니티 설정·좋아요·조언·신고·전문가 승인/신청 기록이 모두 삭제되며 복원할 수 없습니다. (운동 기록 1017 은 유지, 공개 표시만 해제)
drop policy if exists wk_proofs_insert on storage.objects;
drop policy if exists wk_proofs_select on storage.objects;
drop policy if exists wk_proofs_delete on storage.objects;
-- 인증 자료 파일이 남아 있으면 버킷 삭제가 실패합니다. 대시보드 Storage 에서 wk-proofs 를 비운 뒤 아래 줄의 주석을 풀어 실행하세요.
-- delete from storage.buckets where id = 'wk-proofs';
drop function if exists public.wk_admin_report_handle(uuid, boolean);
drop function if exists public.wk_admin_reports();
drop function if exists public.wk_admin_expert_revoke(uuid);
drop function if exists public.wk_admin_expert_decide(uuid, boolean, text);
drop function if exists public.wk_admin_expert_list();
drop function if exists public.wk_expert_status();
drop function if exists public.wk_expert_apply(text, text, text);
drop function if exists public.wk_report(text, uuid, text);
drop function if exists public.wk_advice_delete(uuid);
drop function if exists public.wk_advice_add(uuid, text);
drop function if exists public.wk_like_toggle(uuid);
drop function if exists public.wk_feed_detail(uuid);
drop function if exists public.wk_feed(int);
drop function if exists public.wk_set_public(uuid, boolean);
drop function if exists public.wk_community_set(boolean, text);
drop trigger if exists wk_sessions_public_guard on public.wk_sessions;
drop function if exists public.wk_sessions_public_guard();
drop function if exists public.wk_me_enabled();
drop table if exists public.wk_expert_requests;
drop table if exists public.wk_experts;
drop table if exists public.wk_reports;
drop table if exists public.wk_advice;
drop table if exists public.wk_likes;
drop table if exists public.wk_community;
alter table public.wk_sessions drop column if exists is_public;
