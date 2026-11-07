-- =====================================================================
-- ASSETLY 서버 준비 05단계 — 코멘트
-- 실행 순서: 05 / 8   (202611020001_asset_comments.sql 원본)
-- 무엇을 하나: 물건별 덧글 표와 덧글 함수(작성·수정·삭제·대표 지정).
-- 안전: 여러 번 실행해도 됩니다. 기존 기록을 지우지 않습니다.
-- =====================================================================

-- =====================================================================
-- ASSETLY v2.1.12 · 함께 쓰기 코멘트 (대표 코멘트 포함)
--
-- 실행 위치: Supabase → SQL Editor → New query → 아래 전체 붙여넣기 → Run
--
-- 안전한 이유
--   - 기존 표를 지우지 않습니다. 새 표 asset_comments 하나만 더 만듭니다.
--   - 기존 자산·처분·거래·공유 설정은 그대로입니다.
--   - 이 표는 RLS 로 잠그고, 아래 함수(security definer)로만 읽고 씁니다.
--     → 남의 항목 코멘트를 직접 조회할 수 없습니다.
--
-- 한 번만 실행하면 됩니다. 여러 번 실행해도 오류가 나지 않습니다.
-- =====================================================================

begin;

-- ── 0. 표 ────────────────────────────────────────────────────────────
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

commit;

-- 확인용 (선택): 아래 한 줄을 따로 실행하면 표가 만들어졌는지 볼 수 있습니다.
-- select count(*) from public.asset_comments;
