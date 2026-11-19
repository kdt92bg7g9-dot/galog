-- 1222 공간에 올린 일정 · 물건을 그 공간 사람과 함께 보기(2026-11-20 대표 「ㅇㅋㅇㅋ」)
-- 지금: 일정 · 물건을 가족 · 사업 공간으로 옮기면 내 화면에서만 그 공간에 보임(prefs/ledger-calspace · asset.ledgerSpace).
-- 바꿈: 장부가 있는 공간으로 옮기면 그 일정 · 물건의 사본(제목 · 날짜 · 시각 / 이름 · 분류 · 구매일 · 구매 가격)을 이 표에 한 줄 두고,
--       그 공간 사람(만든 사람 + 참여한 사람)만 읽음. 쓰기 · 고치기 · 지우기는 올린 사람 본인만. 원래 기록(캘린더 · 내 장부)은 그대로.
-- 다른 공간으로 옮기거나 「나」로 되돌리면 이 표의 줄을 지움(올린 사람이 직접 눌렀을 때만). 탈퇴하면 함께 삭제(on delete cascade).
-- 되돌리기: 1222-space-share-rollback.sql
create table if not exists public.ds_space_share (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.biz_profiles(id) on delete cascade,
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('event', 'asset')),
  ref_id text not null check (char_length(ref_id) between 1 and 100),
  data jsonb not null default '{}'::jsonb check (pg_column_size(data) <= 4000),
  updated_at timestamptz not null default now(),
  unique (profile_id, owner_id, kind, ref_id)
);
create index if not exists ds_space_share_profile_idx on public.ds_space_share(profile_id);
create index if not exists ds_space_share_owner_idx on public.ds_space_share(owner_id);
alter table public.ds_space_share enable row level security;

drop policy if exists ds_space_share_sel on public.ds_space_share;
create policy ds_space_share_sel on public.ds_space_share for select to authenticated
  using (owner_id = auth.uid() or public.biz_can(profile_id, '*', 'view'));
drop policy if exists ds_space_share_ins on public.ds_space_share;
create policy ds_space_share_ins on public.ds_space_share for insert to authenticated
  with check (owner_id = auth.uid() and public.biz_can(profile_id, '*', 'view'));
drop policy if exists ds_space_share_upd on public.ds_space_share;
create policy ds_space_share_upd on public.ds_space_share for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid() and public.biz_can(profile_id, '*', 'view'));
drop policy if exists ds_space_share_del on public.ds_space_share;
create policy ds_space_share_del on public.ds_space_share for delete to authenticated
  using (owner_id = auth.uid());

revoke all on public.ds_space_share from anon;
grant select, insert, update, delete on public.ds_space_share to authenticated;

select '1222 space share ok' as ok;
