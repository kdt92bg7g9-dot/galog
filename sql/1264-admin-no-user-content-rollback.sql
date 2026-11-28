-- 1264 되돌리기: 이력서 표 · 전문가 인증 사진 · 관리용 함수 8개의 관리자 예외를 1264 전으로 돌립니다. 이용자 기록은 건드리지 않습니다.
begin;
alter policy codes_owner on datasmith_cv.access_codes using ((owner_id = auth.uid()) or datasmith_cv.is_admin()) with check ((owner_id = auth.uid()) or datasmith_cv.is_admin());
alter policy items_owner on datasmith_cv.items using ((owner_id = auth.uid()) or datasmith_cv.is_admin()) with check ((owner_id = auth.uid()) or datasmith_cv.is_admin());
alter policy profile_owner on datasmith_cv.profile using ((owner_id = auth.uid()) or datasmith_cv.is_admin()) with check ((owner_id = auth.uid()) or datasmith_cv.is_admin());
alter policy sections_owner on datasmith_cv.sections using ((owner_id = auth.uid()) or datasmith_cv.is_admin()) with check ((owner_id = auth.uid()) or datasmith_cv.is_admin());
alter policy logs_owner on datasmith_cv.access_logs using ((owner_id = auth.uid()) or datasmith_cv.is_admin());
alter policy wk_proofs_select on storage.objects using ((bucket_id = 'wk-proofs') and (((storage.foldername(name))[1] = (auth.uid())::text) or datasmith_is_super_admin()));
alter policy wk_proofs_delete on storage.objects using ((bucket_id = 'wk-proofs') and (((storage.foldername(name))[1] = (auth.uid())::text) or datasmith_is_super_admin()));
grant execute on function public.admin_pet_list(text, integer, integer) to authenticated;
grant execute on function public.admin_pet_copies() to authenticated;
grant execute on function public.admin_profile_list(text, text, integer, integer) to authenticated;
grant execute on function public.community_admin_list(text) to authenticated;
grant execute on function public.community_admin_audit(integer) to authenticated;
grant execute on function public.community_hub_admin_reports(text) to authenticated;
grant execute on function public.wk_admin_expert_list() to authenticated;
grant execute on function public.wk_admin_reports() to authenticated;
commit;
select '1264 rollback ok' as ok;
