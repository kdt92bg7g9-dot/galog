-- =====================================================================
-- ASSETLY 서버 준비 06단계 — 코멘트 알림
-- 실행 순서: 06 / 8   (202611020002_comment_notifications.sql 원본)
-- 무엇을 하나: 덧글이 달리면 상대에게 알림을 쌓아 두는 표와 규칙.
-- 안전: 여러 번 실행해도 됩니다. 기존 기록을 지우지 않습니다.
-- =====================================================================

-- =====================================================================
-- ASSETLY v2.1.12 · 코멘트 알림 (덧글 알림)
--
-- 실행 순서
--   ① 202611020001_asset_comments.sql  (코멘트 표·함수)
--   ② 이 파일 (알림 표·자동 생성 규칙)
--
-- 안전한 이유
--   - 기존 표를 지우지 않습니다. 새 표 comment_notifications 하나만 만듭니다.
--   - 자산·처분·거래·공유 설정은 그대로입니다.
--
-- 동작
--   누군가 코멘트를 남기면 → 그 항목을 함께 보는 사람들에게 알림이 자동으로 쌓입니다.
--   코멘트를 쓴 사람에게는 알림이 가지 않습니다(자기 덧글에 자기가 알림 받지 않음).
--
-- 여러 번 실행해도 오류가 나지 않습니다.
-- =====================================================================

begin;

-- ── 0. 알림 표 ───────────────────────────────────────────────────────
create table if not exists public.comment_notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references auth.users(id) on delete cascade,
  comment_id uuid not null references public.asset_comments(id) on delete cascade,
  owner_id uuid not null,
  record_id text not null,
  author_id uuid not null,
  author_email text,
  body_preview text not null,
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create index if not exists comment_notifications_unread_idx
  on public.comment_notifications (recipient_id, created_at desc)
  where read_at is null;

-- 같은 사람에게 같은 코멘트 알림이 두 번 쌓이지 않게
create unique index if not exists comment_notifications_once_idx
  on public.comment_notifications (recipient_id, comment_id);

alter table public.comment_notifications enable row level security;

-- 표를 직접 열어도 '내 알림'만 보이고, '내 알림'만 확인 처리할 수 있습니다.
--   (남의 알림은 select 결과에 아예 나오지 않습니다)
drop policy if exists comment_notifications_select_own on public.comment_notifications;
create policy comment_notifications_select_own on public.comment_notifications
  for select to authenticated
  using (recipient_id = (select auth.uid()));

drop policy if exists comment_notifications_update_own on public.comment_notifications;
create policy comment_notifications_update_own on public.comment_notifications
  for update to authenticated
  using (recipient_id = (select auth.uid()))
  with check (recipient_id = (select auth.uid()));

-- 새 알림을 직접 만들거나(insert) 지우는(delete) 길은 열지 않습니다. (트리거·함수만)
revoke insert, delete on public.comment_notifications from anon;
revoke insert, delete on public.comment_notifications from authenticated;
grant select, update on public.comment_notifications to authenticated;

-- ── 1. 코멘트가 달리면 알림 만들기 (자동 실행) ───────────────────────
create or replace function public.comment_fanout() returns trigger
language plpgsql security definer set search_path = public, auth as $$
declare
  mail text;
begin
  select lower(coalesce(email, '')) into mail from auth.users where id = NEW.author_id;

  insert into public.comment_notifications
    (recipient_id, comment_id, owner_id, record_id, author_id, author_email, body_preview)
  select r.uid, NEW.id, NEW.owner_id, NEW.record_id, NEW.author_id, mail, left(NEW.body, 120)
  from (
    -- ① 항목 주인
    select NEW.owner_id as uid
    union
    -- ② 이 항목을 함께 보기로 한 사람
    select s.member_id
      from public.shared_items s
     where s.owner_id = NEW.owner_id
       and s.record_id = NEW.record_id
       and (s.share_asset or s.share_fixed_cost)
  ) r
  where r.uid is not null
    and r.uid <> NEW.author_id          -- 쓴 사람에게는 보내지 않습니다
  on conflict (recipient_id, comment_id) do nothing;

  return NEW;
end $$;

drop trigger if exists asset_comments_notify on public.asset_comments;
create trigger asset_comments_notify
  after insert on public.asset_comments
  for each row execute function public.comment_fanout();

-- ── 2. 내 미확인 알림 목록 ───────────────────────────────────────────
create or replace function public.comments_unread()
returns jsonb language plpgsql security definer set search_path = public, auth as $$
declare
  who uuid := auth.uid();
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', n.id,
      'comment_id', n.comment_id,
      'record_id', n.record_id,
      'author_id', n.author_id,
      'author_email', n.author_email,
      'body_preview', n.body_preview,
      'created_at', n.created_at) order by n.created_at desc)
    from public.comment_notifications n
    where n.recipient_id = who and n.read_at is null
  ), '[]'::jsonb);
end $$;

-- ── 3. 확인 표시 (내 알림만) ─────────────────────────────────────────
create or replace function public.comments_mark_read(p_id uuid)
returns jsonb language plpgsql security definer set search_path = public, auth as $$
declare
  who uuid := auth.uid();
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  update public.comment_notifications
     set read_at = now()
   where id = p_id and recipient_id = who and read_at is null;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.comments_mark_all_read()
returns jsonb language plpgsql security definer set search_path = public, auth as $$
declare
  who uuid := auth.uid();
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  update public.comment_notifications
     set read_at = now()
   where recipient_id = who and read_at is null;
  return jsonb_build_object('ok', true);
end $$;

-- ── 4. 권한: 로그인한 사람만, 자기 알림만 ────────────────────────────
revoke all on function public.comments_unread()        from public;
revoke all on function public.comments_mark_read(uuid) from public;
revoke all on function public.comments_mark_all_read() from public;

grant execute on function public.comments_unread()        to authenticated;
grant execute on function public.comments_mark_read(uuid) to authenticated;
grant execute on function public.comments_mark_all_read() to authenticated;

commit;

-- 확인용 (선택)
-- select count(*) from public.comment_notifications;
