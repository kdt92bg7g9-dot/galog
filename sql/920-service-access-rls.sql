-- DATASMITH 서비스별 접근 권한 RLS 강화 (920) ======================================
-- 관리자가 허용한 서비스의 데이터만 읽고 쓸 수 있도록 기존 RLS 정책을 교체합니다.
-- · 먼저 sql/999-membership.sql 을 실행해야 합니다 (has_service_access 함수 사용).
-- · 멱등: 몇 번을 다시 실행해도 동일한 결과입니다. 서비스 해제 시 데이터 접근이 즉시 차단됩니다.

-- ========== MOAPET (반려동물 라이프 · 케어 기록) ==========
drop policy if exists profiles_self on moapet.profiles;
create policy profiles_self on moapet.profiles for all to authenticated using ((id = auth.uid()) and public.has_service_access('moapet')) with check ((id = auth.uid()) and public.has_service_access('moapet'));
drop policy if exists pets_select on moapet.pets;
create policy pets_select on moapet.pets for select to authenticated using ((moapet.is_member(id)) and public.has_service_access('moapet'));
drop policy if exists pets_insert on moapet.pets;
create policy pets_insert on moapet.pets for insert to authenticated with check ((owner_id = auth.uid()) and public.has_service_access('moapet'));
drop policy if exists pets_update on moapet.pets;
create policy pets_update on moapet.pets for update to authenticated using ((moapet.is_member(id)) and public.has_service_access('moapet'));
drop policy if exists pets_delete on moapet.pets;
create policy pets_delete on moapet.pets for delete to authenticated using ((owner_id = auth.uid()) and public.has_service_access('moapet'));
drop policy if exists state_all on moapet.pet_state;
create policy state_all on moapet.pet_state for all to authenticated using ((moapet.is_member(pet_id)) and public.has_service_access('moapet')) with check ((moapet.is_member(pet_id)) and public.has_service_access('moapet'));
do $$ declare t text; begin
  foreach t in array array['feed_logs','walks','activities','vaccinations','weights','ingredient_scans','care_checks'] loop
    execute format('drop policy if exists %I_select on moapet.%I', t, t);
    execute format('create policy %I_select on moapet.%I for select to authenticated using (public.has_service_access(''moapet'') and moapet.is_member(pet_id))', t, t);
    execute format('drop policy if exists %I_insert on moapet.%I', t, t);
    execute format('create policy %I_insert on moapet.%I for insert to authenticated with check (public.has_service_access(''moapet'') and moapet.is_member(pet_id))', t, t);
    execute format('drop policy if exists %I_update on moapet.%I', t, t);
    execute format('create policy %I_update on moapet.%I for update to authenticated using (public.has_service_access(''moapet'') and moapet.is_member(pet_id))', t, t);
    execute format('drop policy if exists %I_delete on moapet.%I', t, t);
    execute format('create policy %I_delete on moapet.%I for delete to authenticated using (public.has_service_access(''moapet'') and moapet.is_member(pet_id))', t, t);
  end loop;
end $$;

-- ========== DATASMITH CV (경력 · 전문성 아카이브) ==========
drop policy if exists profile_owner on resume_archive.profile;
create policy profile_owner on resume_archive.profile for all to authenticated
  using (owner_id = auth.uid() and public.has_service_access('resume') or resume_archive.is_admin())
  with check (owner_id = auth.uid() and public.has_service_access('resume') or resume_archive.is_admin());
drop policy if exists sections_owner on resume_archive.sections;
create policy sections_owner on resume_archive.sections for all to authenticated
  using (owner_id = auth.uid() and public.has_service_access('resume') or resume_archive.is_admin())
  with check (owner_id = auth.uid() and public.has_service_access('resume') or resume_archive.is_admin());
drop policy if exists items_owner on resume_archive.items;
create policy items_owner on resume_archive.items for all to authenticated
  using (owner_id = auth.uid() and public.has_service_access('resume') or resume_archive.is_admin())
  with check (owner_id = auth.uid() and public.has_service_access('resume') or resume_archive.is_admin());
drop policy if exists codes_owner on resume_archive.access_codes;
create policy codes_owner on resume_archive.access_codes for all to authenticated
  using (owner_id = auth.uid() and public.has_service_access('resume') or resume_archive.is_admin())
  with check (owner_id = auth.uid() and public.has_service_access('resume') or resume_archive.is_admin());
drop policy if exists logs_owner on resume_archive.access_logs;
create policy logs_owner on resume_archive.access_logs for select to authenticated
  using (owner_id = auth.uid() and public.has_service_access('resume') or resume_archive.is_admin());

-- ========== DATASMITH Asset (개인 자산 · 가치 관리) ==========
drop policy if exists profiles_select_own on livfolio.profiles;
create policy profiles_select_own on livfolio.profiles for select using ((id = auth.uid()) and public.has_service_access('livfolio'));
drop policy if exists profiles_update_own on livfolio.profiles;
create policy profiles_update_own on livfolio.profiles for update using ((id = auth.uid()) and public.has_service_access('livfolio')) with check ((id = auth.uid()) and public.has_service_access('livfolio'));
drop policy if exists profiles_insert_own on livfolio.profiles;
create policy profiles_insert_own on livfolio.profiles for insert with check ((id = auth.uid()) and public.has_service_access('livfolio'));
drop policy if exists workspaces_select on livfolio.workspaces;
create policy workspaces_select on livfolio.workspaces for select using ((owner_id = auth.uid() or livfolio.is_workspace_member(id)) and public.has_service_access('livfolio'));
drop policy if exists workspaces_insert on livfolio.workspaces;
create policy workspaces_insert on livfolio.workspaces for insert with check ((owner_id = auth.uid()) and public.has_service_access('livfolio'));
drop policy if exists prefs_all on livfolio.user_prefs;
create policy prefs_all on livfolio.user_prefs for all using ((user_id = auth.uid()) and public.has_service_access('livfolio')) with check ((user_id = auth.uid()) and public.has_service_access('livfolio'));
drop policy if exists xp_all on livfolio.xp_entries;
create policy xp_all on livfolio.xp_entries for all using ((owner_id = auth.uid()) and public.has_service_access('livfolio')) with check ((owner_id = auth.uid()) and public.has_service_access('livfolio'));
drop policy if exists audit_select_own on livfolio.audit_logs;
create policy audit_select_own on livfolio.audit_logs for select using ((actor_id = auth.uid()) and public.has_service_access('livfolio'));
do $$ declare t text; begin
  foreach t in array array['assets', 'disposals', 'transactions', 'evidence'] loop
    continue when to_regclass('public.'||t) is null; -- 빈 프로젝트(새 설치)에는 옛 public 테이블이 없으므로 건너뜀
    execute format('drop policy if exists %I_select on public.%I', t, t);
    execute format('create policy %I_select on public.%I for select using (public.has_service_access(''livfolio'') and livfolio.is_workspace_member(workspace_id))', t, t);
    execute format('drop policy if exists %I_insert on public.%I', t, t);
    execute format('create policy %I_insert on public.%I for insert with check (public.has_service_access(''livfolio'') and livfolio.can_write_workspace(workspace_id))', t, t);
    execute format('drop policy if exists %I_update on public.%I', t, t);
    execute format('create policy %I_update on public.%I for update using (public.has_service_access(''livfolio'') and livfolio.can_write_workspace(workspace_id)) with check (public.has_service_access(''livfolio'') and livfolio.can_write_workspace(workspace_id))', t, t);
    execute format('drop policy if exists %I_delete on public.%I', t, t);
    execute format('create policy %I_delete on public.%I for delete using (public.has_service_access(''livfolio'') and livfolio.is_workspace_admin(workspace_id))', t, t);
  end loop;
end $$;
