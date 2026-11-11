-- 1102 되돌리기: 1102 이전처럼 화면(anon·authenticated)에서 다시 부를 수 있게, 검색 경로 고정 해제
do $$
declare r record;
  names text[] := array['datasmith_notif_insert','datasmith_notify','datasmith_notif_channel_ok','comments_owner_of','biz_owner_active',
    'ds_chat_admin_list','ds_chat_close','ds_chat_read','ds_chat_send','ds_chat_start','ds_chat_stats','ds_export_complete','start_free_trial',
    'wk_admin_expert_decide','wk_admin_expert_list','wk_admin_expert_revoke','wk_admin_report_handle','wk_admin_reports',
    'wk_advice_add','wk_advice_delete','wk_community_set','wk_expert_apply','wk_expert_status','wk_feed','wk_feed_detail',
    'wk_like_toggle','wk_me_enabled','wk_rank_today','wk_report','wk_set_public','wk_title_set','wk_titles_sync'];
begin
  for r in select p.oid::regprocedure f, p.proname, pg_get_function_result(p.oid) res
           from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.prosecdef and (p.proname = any(names) or pg_get_function_result(p.oid) = 'trigger') loop
    execute format('grant execute on function %s to public, anon, authenticated', r.f);
  end loop;
end $$;
alter function public.envelope_has_school() reset search_path;
alter function public.datasmith_mask_email_safe(text) reset search_path;
alter function public.datasmith_mask_email(text) reset search_path;
alter function public.datasmith_scrub(text, integer) reset search_path;
alter function public._ds_trial_rank(text) reset search_path;
alter function public.biz_clean_perms(jsonb) reset search_path;
alter function public.datasmith_audit_immutable() reset search_path;
alter function datasmith_asset.touch_updated_at() reset search_path;
alter function datasmith_cv.is_admin() reset search_path;
alter function datasmith_cv.touch_profile() reset search_path;
alter function datasmith_pet.gen_invite_code() reset search_path;
alter function datasmith_pet.touch_updated_at() reset search_path;
alter function datasmith_pet.touch_user_state() reset search_path;
alter function datasmith_pet._unique_ds_code(text) reset search_path;
alter function datasmith_pet._force_ds_invite_prefix() reset search_path;
