-- =====================================================================
-- ASSETLY_SQL_12 — 커뮤니티(토론장) 서버 준비          v2.4.0 · 2026-11-02
-- 실행하는 곳: Supabase 대시보드 → SQL Editor (ASSETLY_SQL_11 다음)
--
-- 만드는 것
--   community_posts   게시글 (나의 목표·지표 스냅샷 + 본문)
--   community_replies 답글   (게시글별 조언)
--
-- 안전 규칙
--   · 읽기: 로그인한 사용자라면 누구나 볼 수 있습니다(토론장).
--   · 쓰기: 로그인한 본인(user_id = auth.uid())만 올릴 수 있습니다.
--   · 삭제: 본인 글·답글만 삭제할 수 있습니다.
--   · 이메일·자산 이름·사진은 저장하지 않습니다(앱이 아예 보내지 않습니다).
--
-- 앱 연결: 서버 준비 전에는 화면에 「커뮤니티 서버 준비가 아직 없습니다」 안내가
--          표시됩니다. 이 스크립트를 실행하면 바로 풀립니다(재배포 불필요).
-- =====================================================================

create extension if not exists pgcrypto;

-- 1) 게시글 -------------------------------------------------------------
create table if not exists public.community_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  nickname text not null default '익명',
  body text not null,
  snapshot jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- 2) 답글 ---------------------------------------------------------------
create table if not exists public.community_replies (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  nickname text not null default '익명',
  body text not null,
  created_at timestamptz not null default now()
);

-- 3) 행 수준 보안(RLS) ---------------------------------------------------
alter table public.community_posts enable row level security;
alter table public.community_replies enable row level security;

-- 게시글: 읽기 = 로그인한 모두
drop policy if exists community_posts_read on public.community_posts;
create policy community_posts_read on public.community_posts
  for select to authenticated using (true);

-- 게시글: 쓰기 = 본인
drop policy if exists community_posts_insert on public.community_posts;
create policy community_posts_insert on public.community_posts
  for insert to authenticated with check (auth.uid() = user_id);

-- 게시글: 삭제 = 본인
drop policy if exists community_posts_delete on public.community_posts;
create policy community_posts_delete on public.community_posts
  for delete to authenticated using (auth.uid() = user_id);

-- 답글: 읽기 = 로그인한 모두
drop policy if exists community_replies_read on public.community_replies;
create policy community_replies_read on public.community_replies
  for select to authenticated using (true);

-- 답글: 쓰기 = 본인
drop policy if exists community_replies_insert on public.community_replies;
create policy community_replies_insert on public.community_replies
  for insert to authenticated with check (auth.uid() = user_id);

-- 답글: 삭제 = 본인
drop policy if exists community_replies_delete on public.community_replies;
create policy community_replies_delete on public.community_replies
  for delete to authenticated using (auth.uid() = user_id);

-- 4) 정렬 속도 -----------------------------------------------------------
create index if not exists community_posts_created_idx
  on public.community_posts (created_at desc);
create index if not exists community_replies_post_idx
  on public.community_replies (post_id, created_at);

-- 5) 확인 ---------------------------------------------------------------
-- 아래 두 쿼리가 각각 0(또는 글 수)을 돌려 주면 준비가 끝났습니다.
select count(*) as posts from public.community_posts;
select count(*) as replies from public.community_replies;
