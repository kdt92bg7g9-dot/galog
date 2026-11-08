-- [1015 롤백] 멤버 공유 기능 제거 — 기존(본인 전용) 보안 규칙으로 되돌림
-- ※ 주의: 멤버 연결(biz_members)과 초대 코드(biz_invites)가 모두 삭제됩니다. 사업장·항목·기록 등 Business 데이터는 그대로입니다.
--   (멤버가 입력한 기록의 소유자는 원래부터 마스터이므로 기록은 남습니다)

drop policy if exists biz_profiles_sel on public.biz_profiles;
drop policy if exists biz_profiles_ins on public.biz_profiles;
drop policy if exists biz_profiles_upd on public.biz_profiles;
drop policy if exists biz_profiles_del on public.biz_profiles;
create policy biz_profiles_sel on public.biz_profiles for select to authenticated using (user_id = auth.uid());
create policy biz_profiles_ins on public.biz_profiles for insert to authenticated
  with check (user_id = auth.uid() and public.has_service_access('business'));
create policy biz_profiles_upd on public.biz_profiles for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and public.has_service_access('business'));
create policy biz_profiles_del on public.biz_profiles for delete to authenticated using (user_id = auth.uid());
drop policy if exists biz_categories_sel on public.biz_categories;
drop policy if exists biz_categories_ins on public.biz_categories;
drop policy if exists biz_categories_upd on public.biz_categories;
drop policy if exists biz_categories_del on public.biz_categories;
create policy biz_categories_sel on public.biz_categories for select to authenticated using (user_id = auth.uid());
create policy biz_categories_ins on public.biz_categories for insert to authenticated
  with check (user_id = auth.uid() and public.has_service_access('business')
    and exists (select 1 from public.biz_profiles p where p.id = profile_id and p.user_id = auth.uid()));
create policy biz_categories_upd on public.biz_categories for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.has_service_access('business')
    and exists (select 1 from public.biz_profiles p where p.id = profile_id and p.user_id = auth.uid()));
create policy biz_categories_del on public.biz_categories for delete to authenticated using (user_id = auth.uid());
drop policy if exists biz_entries_sel on public.biz_entries;
drop policy if exists biz_entries_ins on public.biz_entries;
drop policy if exists biz_entries_upd on public.biz_entries;
drop policy if exists biz_entries_del on public.biz_entries;
create policy biz_entries_sel on public.biz_entries for select to authenticated using (user_id = auth.uid());
create policy biz_entries_ins on public.biz_entries for insert to authenticated
  with check (user_id = auth.uid() and public.has_service_access('business')
    and exists (select 1 from public.biz_categories c where c.id = category_id and c.profile_id = biz_entries.profile_id and c.user_id = auth.uid()));
create policy biz_entries_upd on public.biz_entries for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.has_service_access('business')
    and exists (select 1 from public.biz_categories c where c.id = category_id and c.profile_id = biz_entries.profile_id and c.user_id = auth.uid()));
create policy biz_entries_del on public.biz_entries for delete to authenticated using (user_id = auth.uid());
drop policy if exists biz_items_sel on public.biz_items;
drop policy if exists biz_items_ins on public.biz_items;
drop policy if exists biz_items_upd on public.biz_items;
drop policy if exists biz_items_del on public.biz_items;
create policy biz_items_sel on public.biz_items for select to authenticated using (user_id = auth.uid());
create policy biz_items_ins on public.biz_items for insert to authenticated
  with check (user_id = auth.uid() and public.has_service_access('business')
    and exists (select 1 from public.biz_profiles p where p.id = profile_id and p.user_id = auth.uid()));
create policy biz_items_upd on public.biz_items for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.has_service_access('business')
    and exists (select 1 from public.biz_profiles p where p.id = profile_id and p.user_id = auth.uid()));
create policy biz_items_del on public.biz_items for delete to authenticated using (user_id = auth.uid());
drop policy if exists biz_moves_sel on public.biz_stock_moves;
drop policy if exists biz_moves_ins on public.biz_stock_moves;
drop policy if exists biz_moves_upd on public.biz_stock_moves;
drop policy if exists biz_moves_del on public.biz_stock_moves;
create policy biz_moves_sel on public.biz_stock_moves for select to authenticated using (user_id = auth.uid());
create policy biz_moves_ins on public.biz_stock_moves for insert to authenticated
  with check (user_id = auth.uid() and public.has_service_access('business')
    and exists (select 1 from public.biz_items i where i.id = item_id and i.profile_id = biz_stock_moves.profile_id and i.user_id = auth.uid()));
create policy biz_moves_upd on public.biz_stock_moves for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.has_service_access('business')
    and exists (select 1 from public.biz_items i where i.id = item_id and i.profile_id = biz_stock_moves.profile_id and i.user_id = auth.uid()));
create policy biz_moves_del on public.biz_stock_moves for delete to authenticated using (user_id = auth.uid());
drop policy if exists fx_sel on public.biz_fixed_costs;
drop policy if exists fx_ins on public.biz_fixed_costs;
drop policy if exists fx_upd on public.biz_fixed_costs;
drop policy if exists fx_del on public.biz_fixed_costs;
create policy fx_sel on public.biz_fixed_costs for select to authenticated using (user_id = auth.uid());
create policy fx_ins on public.biz_fixed_costs for insert to authenticated
  with check (user_id = auth.uid() and public.has_service_access('business')
    and exists (select 1 from public.biz_profiles p where p.id = profile_id and p.user_id = auth.uid()));
create policy fx_upd on public.biz_fixed_costs for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.has_service_access('business')
    and exists (select 1 from public.biz_profiles p where p.id = profile_id and p.user_id = auth.uid()));
create policy fx_del on public.biz_fixed_costs for delete to authenticated using (user_id = auth.uid());
drop policy if exists as_sel on public.biz_assets;
drop policy if exists as_ins on public.biz_assets;
drop policy if exists as_upd on public.biz_assets;
drop policy if exists as_del on public.biz_assets;
create policy as_sel on public.biz_assets for select to authenticated using (user_id = auth.uid());
create policy as_ins on public.biz_assets for insert to authenticated
  with check (user_id = auth.uid() and public.has_service_access('business')
    and exists (select 1 from public.biz_profiles p where p.id = profile_id and p.user_id = auth.uid()));
create policy as_upd on public.biz_assets for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.has_service_access('business')
    and exists (select 1 from public.biz_profiles p where p.id = profile_id and p.user_id = auth.uid()));
create policy as_del on public.biz_assets for delete to authenticated using (user_id = auth.uid());
drop policy if exists tx_sel on public.biz_tax_calcs;
drop policy if exists tx_ins on public.biz_tax_calcs;
drop policy if exists tx_upd on public.biz_tax_calcs;
drop policy if exists tx_del on public.biz_tax_calcs;
create policy tx_sel on public.biz_tax_calcs for select to authenticated using (user_id = auth.uid());
create policy tx_ins on public.biz_tax_calcs for insert to authenticated
  with check (user_id = auth.uid() and public.has_service_access('business')
    and exists (select 1 from public.biz_profiles p where p.id = profile_id and p.user_id = auth.uid()));
create policy tx_upd on public.biz_tax_calcs for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.has_service_access('business')
    and exists (select 1 from public.biz_profiles p where p.id = profile_id and p.user_id = auth.uid()));
create policy tx_del on public.biz_tax_calcs for delete to authenticated using (user_id = auth.uid());

-- 월별 집계: 1011 버전으로 복원
create or replace function public.biz_monthly_summary(p_profile uuid, p_from date, p_to date)
returns table(month date, category_id uuid, total numeric, cnt bigint)
language sql stable security invoker set search_path = public as $$
  select date_trunc('month', e.entry_date)::date, e.category_id, sum(e.amount), count(*)
    from public.biz_entries e
   where e.profile_id = p_profile and e.user_id = auth.uid()
     and e.entry_date >= p_from and e.entry_date < p_to
   group by 1, 2
$$;

drop table if exists public.biz_invite_attempts;
drop table if exists public.biz_invites;
drop table if exists public.biz_members;
drop function if exists public.biz_member_names(uuid);
drop function if exists public.biz_member_set_perms(uuid, jsonb, text);
drop function if exists public.biz_invite_accept(text, text);
drop function if exists public.biz_invite_create(uuid, jsonb, text);
drop function if exists public.biz_is_member();
drop function if exists public.biz_can(uuid, text, text);
drop function if exists public.biz_clean_perms(jsonb);
drop function if exists public.biz_owner_active(uuid);
drop function if exists public.biz_owner_of(uuid);
alter table public.biz_entries drop column if exists created_by;
