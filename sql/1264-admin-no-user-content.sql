-- 1264 운영자도 관리 화면에서 회원의 기록 내용을 볼 수 없게(2026-11-29 대표 「실행해」 — 11월 20일에 준비했던 1223-admin-no-user-content 를 다시 만든 것).
-- 바꾸는 것: 「누가 읽을 수 있는지」만. 이용자 기록은 하나도 바꾸거나 지우지 않습니다. 1:1 문의 대화(ds_chat_*)는 답변을 위해 그대로 둡니다.
begin;
alter policy codes_owner on datasmith_cv.access_codes using (owner_id = auth.uid()) with check (owner_id = auth.uid());
alter policy items_owner on datasmith_cv.items using (owner_id = auth.uid()) with check (owner_id = auth.uid());
alter policy profile_owner on datasmith_cv.profile using (owner_id = auth.uid()) with check (owner_id = auth.uid());
alter policy sections_owner on datasmith_cv.sections using (owner_id = auth.uid()) with check (owner_id = auth.uid());
alter policy logs_owner on datasmith_cv.access_logs using (owner_id = auth.uid());
alter policy wk_proofs_select on storage.objects using ((bucket_id = 'wk-proofs') and ((storage.foldername(name))[1] = (auth.uid())::text));
alter policy wk_proofs_delete on storage.objects using ((bucket_id = 'wk-proofs') and ((storage.foldername(name))[1] = (auth.uid())::text));
revoke execute on function public.admin_pet_list(text, integer, integer) from public, anon, authenticated;
revoke execute on function public.admin_pet_copies() from public, anon, authenticated;
revoke execute on function public.admin_profile_list(text, text, integer, integer) from public, anon, authenticated;
revoke execute on function public.community_admin_list(text) from public, anon, authenticated;
revoke execute on function public.community_admin_audit(integer) from public, anon, authenticated;
revoke execute on function public.community_hub_admin_reports(text) from public, anon, authenticated;
revoke execute on function public.wk_admin_expert_list() from public, anon, authenticated;
revoke execute on function public.wk_admin_reports() from public, anon, authenticated;
commit;
select '1264 ok' as ok;
