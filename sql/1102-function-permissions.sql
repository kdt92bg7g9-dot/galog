-- 1102 · 서버 함수 권한 정리 (Supabase 보안 점검 경고 줄이기)
-- 이용자 데이터 변경 없음. 함수 내용(동작)도 그대로이고, "누가 직접 부를 수 있는지"만 좁힘.
-- ① 알림 만들기 등 내부 전용 함수: 화면(로그인 전·후 모두)에서 직접 부르지 못하게 함.
--    (지금은 로그인 없이도 아무에게나 알림을 넣을 수 있는 상태였음 — 실제 사용 흔적은 없음)
--    이 함수들을 부르는 곳은 모두 서버 안의 높은 권한 함수·트리거라 영향 없음(실행 전 확인).
-- ② 트리거 전용 함수: 직접 부를 일이 없으므로 화면 권한 회수(트리거는 그대로 작동).
-- ③ 로그인해야 쓰는 기능: 로그인 전(anon) 권한만 회수. 로그인 후에는 그대로.
-- ④ 내부 계산 함수 15개: 검색 경로(search_path) 고정.
-- 그대로 두는 것: 로그인 화면·가격·사이트 설정·접속 통계·오류 기록·수신 거부·행 보호(RLS) 보조 함수.
-- 되돌리기: sql/1102-function-permissions-rollback.sql

do $$
declare r record;
  internal text[] := array['datasmith_notif_insert','datasmith_notify','datasmith_notif_channel_ok','comments_owner_of','biz_owner_active'];
  login_only text[] := array['ds_chat_admin_list','ds_chat_close','ds_chat_read','ds_chat_send','ds_chat_start','ds_chat_stats',
    'ds_export_complete','start_free_trial',
    'wk_admin_expert_decide','wk_admin_expert_list','wk_admin_expert_revoke','wk_admin_report_handle','wk_admin_reports',
    'wk_advice_add','wk_advice_delete','wk_community_set','wk_expert_apply','wk_expert_status','wk_feed','wk_feed_detail',
    'wk_like_toggle','wk_me_enabled','wk_rank_today','wk_report','wk_set_public','wk_title_set','wk_titles_sync'];
begin
  for r in select p.oid::regprocedure f, p.proname, pg_get_function_result(p.oid) res
           from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.prosecdef loop
    if r.proname = any(internal) or r.res = 'trigger' then
      execute format('revoke execute on function %s from public, anon, authenticated', r.f);
      execute format('grant execute on function %s to service_role', r.f);
    elsif r.proname = any(login_only) then
      execute format('revoke execute on function %s from public, anon', r.f);
      execute format('grant execute on function %s to authenticated, service_role', r.f);
    end if;
  end loop;
end $$;

alter function public.envelope_has_school() set search_path = public, pg_temp;
alter function public.datasmith_mask_email_safe(text) set search_path = public, pg_temp;
alter function public.datasmith_mask_email(text) set search_path = public, pg_temp;
alter function public.datasmith_scrub(text, integer) set search_path = public, pg_temp;
alter function public._ds_trial_rank(text) set search_path = public, pg_temp;
alter function public.biz_clean_perms(jsonb) set search_path = public, pg_temp;
alter function public.datasmith_audit_immutable() set search_path = public, pg_temp;
alter function datasmith_asset.touch_updated_at() set search_path = public, pg_temp;
alter function datasmith_cv.is_admin() set search_path = public, pg_temp;
alter function datasmith_cv.touch_profile() set search_path = public, pg_temp;
alter function datasmith_pet.gen_invite_code() set search_path = public, pg_temp;
alter function datasmith_pet.touch_updated_at() set search_path = public, pg_temp;
alter function datasmith_pet.touch_user_state() set search_path = public, pg_temp;
alter function datasmith_pet._unique_ds_code(text) set search_path = public, pg_temp;
alter function datasmith_pet._force_ds_invite_prefix() set search_path = public, pg_temp;
