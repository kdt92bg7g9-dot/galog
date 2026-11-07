-- =====================================================================
-- ASSETLY_SQL_13 — 커뮤니티 자산 첨부 + 새 글 알림      v2.5.0 · 2026-11-02
-- 실행하는 곳: Supabase 대시보드 → SQL Editor (ASSETLY_SQL_12 다음)
--
-- 하는 일
--   1) 게시글에 「첨부 자산 정보」 칸(asset_card)을 추가합니다.
--      조언을 받고 싶은 자산 한 건의 기본 정보(이름·분류·구매가·보유 기간 등).
--   2) 알림 테이블(notifications)을 만듭니다.
--   3) 새 글이 올라오면 글쓴이를 제외한 모든 사용자의 알림함에 알림을 만듭니다.
--
-- 안전 규칙
--   · 알림은 본인 것만 볼 수 있고, 읽음·삭제도 본인만 할 수 있습니다.
--   · 알림 생성은 서버(트리거)가 하므로, 앱이 다른 사람의 알림을 만들 수 없습니다.
-- =====================================================================

create extension if not exists pgcrypto;

-- 1) 첨부 자산 정보 칸 ---------------------------------------------------
alter table public.community_posts add column if not exists asset_card jsonb;

-- 2) 알림 테이블 ---------------------------------------------------------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null default 'community_post',
  post_id uuid references public.community_posts(id) on delete cascade,
  title text not null,
  body text not null default '',
  read boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.notifications enable row level security;

-- 읽기 = 본인 알림만
drop policy if exists notifications_read on public.notifications;
create policy notifications_read on public.notifications
  for select to authenticated using (auth.uid() = user_id);

-- 읽음 표시 = 본인만
drop policy if exists notifications_update on public.notifications;
create policy notifications_update on public.notifications
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 삭제 = 본인만
drop policy if exists notifications_delete on public.notifications;
create policy notifications_delete on public.notifications
  for delete to authenticated using (auth.uid() = user_id);

create index if not exists notifications_user_idx
  on public.notifications (user_id, created_at desc);

-- 3) 새 글 알림 트리거 ----------------------------------------------------
-- community_posts에 새 행이 들어오면, 글쓴이를 제외한 모든 사용자에게 알림을 만듭니다.
create or replace function public.assetly_notify_new_post()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.notifications (user_id, type, post_id, title, body)
  select u.id, 'community_post', new.id,
         new.nickname || '님이 토론장에 새 글을 올렸습니다.',
         left(new.body, 60)
  from auth.users u
  where u.id <> new.user_id;
  return new;
end;
$$;

drop trigger if exists trg_assetly_notify_new_post on public.community_posts;
create trigger trg_assetly_notify_new_post
  after insert on public.community_posts
  for each row execute function public.assetly_notify_new_post();

-- 4) 확인 ---------------------------------------------------------------
-- 아래 쿼리가 0(또는 알림 수)을 돌려 주면 준비가 끝났습니다.
select count(*) as notifications from public.notifications;
