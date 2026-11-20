-- 1224 육아 기록 계정 저장(선택) — 2026-12-20 부터. 실행은 대표 「실행해」 뒤에만(아직 실행하지 않음).
-- 처리방침 12월 16일판 제2조 3-2 · 2026-11-20 공지. 이용자가 켜고 별도 동의(일반 · 민감정보)한 경우에만 저장.
-- 본인만 읽고 쓴다(운영자 예외 없음 — sql/checks/privacy-guard.sql 에 걸리지 않게). 함께 쓰기는 다음 단계(ds_share_people 권한과 함께).
-- 되돌리기: sql/1224-baby-sync-rollback.sql
begin;
create table if not exists public.ds_baby_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null default '{}'::jsonb check (pg_column_size(payload) < 20000000),
  consent_basic_at timestamptz not null,
  consent_health_at timestamptz not null,
  consent_version text not null,
  updated_at timestamptz not null default now()
);
alter table public.ds_baby_state enable row level security;
drop policy if exists baby_own_select on public.ds_baby_state;
create policy baby_own_select on public.ds_baby_state for select using (user_id = auth.uid());
drop policy if exists baby_own_insert on public.ds_baby_state;
create policy baby_own_insert on public.ds_baby_state for insert with check (user_id = auth.uid() and now() >= '2026-12-20 00:00:00+09');
drop policy if exists baby_own_update on public.ds_baby_state;
create policy baby_own_update on public.ds_baby_state for update using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists baby_own_delete on public.ds_baby_state;
create policy baby_own_delete on public.ds_baby_state for delete using (user_id = auth.uid());
revoke all on public.ds_baby_state from anon;
grant select, insert, update, delete on public.ds_baby_state to authenticated;
commit;
