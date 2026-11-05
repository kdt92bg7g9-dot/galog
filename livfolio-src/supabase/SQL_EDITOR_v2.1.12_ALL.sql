-- =====================================================================
-- ASSETLY v2.1.12 · 코멘트 + 코멘트 알림  (합본)
--
-- 실행 위치: Supabase → SQL Editor → New query → 전체 붙여넣기 → Run
-- 이 파일 하나만 실행하면 됩니다. (아래 1부·2부가 순서대로 들어 있습니다)
-- 여러 번 실행해도 오류가 나지 않습니다. 기존 표는 지우지 않습니다.
-- =====================================================================

-- ============ 1부: 코멘트 표·함수 ============
create table if not exists public.asset_comments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  record_id text not null,
  body text not null,
  author_id uuid not null references auth.users(id) on delete cascade,
  pinned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists asset_comments_lookup_idx
  on public.asset_comments (owner_id, record_id, created_at desc);

alter table public.asset_comments enable row level security;

-- 표에 직접 접근하는 길을 막습니다(함수로만).
revoke all on public.asset_comments from anon;
revoke all on public.asset_comments from authenticated;
revoke all on public.asset_comments from public;

-- ── 1. 이 항목의 주인 찾기 ───────────────────────────────────────────
--   내 자산이면 나, 공유받은 항목이면 그 항목의 주인.
--   둘 다 아니면 null → 코멘트를 쓸 수 없습니다.
create or replace function public.comments_owner_of(p_record_id text)
returns uuid language plpgsql security definer set search_path = public, auth as $$
declare
  who uuid := auth.uid();
  own uuid;
  rid text := btrim(coalesce(p_record_id, ''));
begin
  if who is null then return null; end if;
  if rid = '' or length(rid) > 180 then return null; end if;

  -- 내 기록인가 (동기화 저장소에 assets/<번호> 가 있는지)
  perform 1 from public.account_sync_state st
    where st.user_id = who and st.entries ? ('assets/' || rid);
  if found then return who; end if;

  -- 나에게 공유된 항목인가
  select s.owner_id into own from public.shared_items s
    where s.member_id = who and s.record_id = rid
      and (s.share_asset or s.share_fixed_cost)
    limit 1;
  return own;
end $$;

-- ── 2. 코멘트 목록 (대표 먼저, 그다음 최근) ──────────────────────────
create or replace function public.comments_list(p_record_id text)
returns jsonb language plpgsql security definer set search_path = public, auth as $$
declare
  who uuid := auth.uid();
  own uuid;
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  own := public.comments_owner_of(p_record_id);
  if own is null then return '[]'::jsonb; end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', c.id,
      'record_id', c.record_id,
      'body', c.body,
      'author_id', c.author_id,
      'author_email', lower(coalesce(u.email, '')),
      'pinned', c.pinned,
      'created_at', c.created_at,
      'updated_at', c.updated_at) order by c.pinned desc, c.created_at desc)
    from public.asset_comments c
    left join auth.users u on u.id = c.author_id
    where c.owner_id = own and c.record_id = btrim(p_record_id)
  ), '[]'::jsonb);
end $$;

-- ── 3. 코멘트 남기기 ─────────────────────────────────────────────────
create or replace function public.comments_add(p_record_id text, p_body text)
returns jsonb language plpgsql security definer set search_path = public, auth as $$
declare
  who uuid := auth.uid();
  own uuid;
  txt text := btrim(coalesce(p_body, ''));
  new_id uuid;
  n int;
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  own := public.comments_owner_of(p_record_id);
  if own is null then raise exception 'this item is not shared with you' using errcode = '42501'; end if;
  if txt = '' then raise exception 'comment body required'; end if;
  if length(txt) > 500 then raise exception 'comment too long'; end if;

  select count(*) into n from public.asset_comments
    where owner_id = own and record_id = btrim(p_record_id);
  if n >= 60 then raise exception 'too many comments'; end if;

  insert into public.asset_comments (owner_id, record_id, body, author_id)
    values (own, btrim(p_record_id), txt, who)
    returning id into new_id;
  return jsonb_build_object('id', new_id);
end $$;

-- ── 4. 고치기 (쓴 사람만) ────────────────────────────────────────────
create or replace function public.comments_edit(p_id uuid, p_body text)
returns jsonb language plpgsql security definer set search_path = public, auth as $$
declare
  who uuid := auth.uid();
  row_author uuid;
  txt text := btrim(coalesce(p_body, ''));
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  select author_id into row_author from public.asset_comments where id = p_id;
  if row_author is null then raise exception 'comment not found'; end if;
  if row_author <> who then raise exception 'only the author can edit' using errcode = '42501'; end if;
  if txt = '' then raise exception 'comment body required'; end if;
  if length(txt) > 500 then raise exception 'comment too long'; end if;

  update public.asset_comments
    set body = txt, updated_at = now() where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

-- ── 5. 지우기 (쓴 사람 또는 항목 주인) ───────────────────────────────
create or replace function public.comments_delete(p_id uuid)
returns jsonb language plpgsql security definer set search_path = public, auth as $$
declare
  who uuid := auth.uid();
  row_author uuid;
  row_owner uuid;
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  select author_id, owner_id into row_author, row_owner
    from public.asset_comments where id = p_id;
  if row_owner is null then raise exception 'comment not found'; end if;
  if who <> row_author and who <> row_owner then
    raise exception 'only the author can delete' using errcode = '42501';
  end if;

  delete from public.asset_comments where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

-- ── 6. 대표 코멘트 (한 항목에 하나만) ────────────────────────────────
create or replace function public.comments_pin(p_id uuid, p_pinned boolean)
returns jsonb language plpgsql security definer set search_path = public, auth as $$
declare
  who uuid := auth.uid();
  row_author uuid;
  row_owner uuid;
  row_record text;
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  select author_id, owner_id, record_id into row_author, row_owner, row_record
    from public.asset_comments where id = p_id;
  if row_owner is null then raise exception 'comment not found'; end if;
  if who <> row_author and who <> row_owner then
    raise exception 'this item is not shared with you' using errcode = '42501';
  end if;

  if coalesce(p_pinned, false) then
    -- 같은 항목의 다른 대표 코멘트는 먼저 내립니다.
    update public.asset_comments
      set pinned = false, updated_at = now()
      where owner_id = row_owner and record_id = row_record and pinned and id <> p_id;
  end if;

  update public.asset_comments
    set pinned = coalesce(p_pinned, false), updated_at = now() where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

-- ── 7. 권한: 로그인한 사람만, 함수 이름으로만 호출 ───────────────────
revoke all on function public.comments_owner_of(text)        from public;
revoke all on function public.comments_list(text)            from public;
revoke all on function public.comments_add(text, text)       from public;
revoke all on function public.comments_edit(uuid, text)      from public;
revoke all on function public.comments_delete(uuid)          from public;
revoke all on function public.comments_pin(uuid, boolean)    from public;

grant execute on function public.comments_list(text)         to authenticated;
grant execute on function public.comments_add(text, text)    to authenticated;
grant execute on function public.comments_edit(uuid, text)   to authenticated;
grant execute on function public.comments_delete(uuid)       to authenticated;
grant execute on function public.comments_pin(uuid, boolean) to authenticated;

-- (1부 끝)

-- 확인용 (선택): 아래 한 줄을 따로 실행하면 표가 만들어졌는지 볼 수 있습니다.
-- select count(*) from public.asset_comments;

-- ============ 2부: 알림 표·자동 생성 규칙 ============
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

-- (2부 끝)

-- 확인용 (선택)
-- select count(*) from public.comment_notifications;
