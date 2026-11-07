-- ============================================================
-- DATASMITH v2.29.2 — 공지사항 7일 숨기기: 기기 간 동기화용 테이블
-- (P0-1) 사용자별·공지 ID별 독립 저장, 7일 만료는 클라이언트가
--        hidden_until 비교로 처리. 로그인 전(익명)은 기기별
--        localStorage 폴백으로 동작합니다.
-- 실행: Supabase SQL Editor 에 전체 붙여넣고 Run.
-- ============================================================

create table if not exists public.notice_dismissals (
  user_id      uuid        not null references auth.users(id) on delete cascade,
  notice_id    text        not null,
  hidden_until timestamptz not null,
  updated_at   timestamptz not null default now(),
  primary key (user_id, notice_id)
);

alter table public.notice_dismissals enable row level security;

drop policy if exists "notice_dismissals_select_own" on public.notice_dismissals;
create policy "notice_dismissals_select_own" on public.notice_dismissals
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "notice_dismissals_insert_own" on public.notice_dismissals;
create policy "notice_dismissals_insert_own" on public.notice_dismissals
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "notice_dismissals_update_own" on public.notice_dismissals;
create policy "notice_dismissals_update_own" on public.notice_dismissals
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "notice_dismissals_delete_own" on public.notice_dismissals;
create policy "notice_dismissals_delete_own" on public.notice_dismissals
  for delete to authenticated using (auth.uid() = user_id);

-- 만료된 숨김은 주기적으로 정리 (선택: 며칠에 한 번 실행해도 무방)
-- delete from public.notice_dismissals where hidden_until < now();
