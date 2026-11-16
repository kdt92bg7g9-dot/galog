-- [1181] 되돌리기 — 계획 함께 관리하기를 없애고 1175 의 「본인만」 정책으로 돌립니다.
-- 주의: 함께하는 사람 목록(ds_proj_members)이 사라집니다. 운영에 적용한 뒤라면 먼저 백업(create table backup_YYYYMMDD_ds_proj_members as select * from public.ds_proj_members)을 만들고 실행합니다(OPERATING_RULES 18).
--       계획·할 일 기록 자체는 지우지 않습니다. 함께하는 사람이 적은 할 일은 그 사람 계정 기록으로 남고, 주인 화면에서는 더 보이지 않습니다.
drop function if exists public.ds_proj_shared_ids();
drop function if exists public.ds_proj_invite(uuid, text, text);
drop function if exists public.ds_proj_invites_mine();
drop function if exists public.ds_proj_invite_answer(uuid, boolean);
drop function if exists public.ds_proj_members_list(uuid);
drop function if exists public.ds_proj_member_set(uuid, text);
drop policy if exists ds_proj_sel on public.ds_proj;
drop policy if exists ds_proj_ins on public.ds_proj;
drop policy if exists ds_proj_upd on public.ds_proj;
drop policy if exists ds_proj_del on public.ds_proj;
drop policy if exists ds_proj_own on public.ds_proj;
create policy ds_proj_own on public.ds_proj for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists ds_proj_items_sel on public.ds_proj_items;
drop policy if exists ds_proj_items_ins on public.ds_proj_items;
drop policy if exists ds_proj_items_upd on public.ds_proj_items;
drop policy if exists ds_proj_items_del on public.ds_proj_items;
drop policy if exists ds_proj_items_own on public.ds_proj_items;
create policy ds_proj_items_own on public.ds_proj_items for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from public.ds_proj p where p.id = proj_id and p.user_id = auth.uid()));
drop table if exists public.ds_proj_members;
drop function if exists public._ds_proj_role(uuid);
delete from public.datasmith_notif_events where service = 'os' and event_key = 'proj.invite';
