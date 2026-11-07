-- =====================================================================
-- ASSETLY 서버 준비 04단계 — 가정 공유
-- 실행 순서: 04 / 8   (202611010001_household_share.sql 원본)
-- 무엇을 하나: 초대·연결·공유 항목 표와 공유 함수들. 아내·가족과 나누는 기능의 토대.
-- 안전: 여러 번 실행해도 됩니다. 기존 기록을 지우지 않습니다.
-- =====================================================================

-- =====================================================================
-- ASSETLY v2.1.0 · 함께 쓰기(가족 공유)
-- 실행 위치: Supabase 대시보드 → SQL Editor → New query → 붙여넣기 → Run
--
-- 이 SQL이 하는 일
--   1) 가정 연결표(household_links), 초대표(household_invites), 공유 항목표(shared_items) 추가
--   2) 초대·수락·공유·해제·조회·수정을 모두 "함수(RPC)"로만 하게 제한
--   3) 행 단위 보안(RLS)으로 남의 기록은 애초에 읽히지 않게 차단
--
-- 지우는 것은 없습니다. 기존 자산·처분·거래·사진 기록은 그대로 남습니다.
-- 여러 번 실행해도 안전합니다(if not exists / or replace).
-- =====================================================================
begin;

create table if not exists public.household_invites (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  email text not null,
  token text not null unique,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'revoked', 'expired')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_by uuid references auth.users(id) on delete set null,
  accepted_at timestamptz
);
create index if not exists household_invites_owner_idx on public.household_invites (owner_id, status);

create table if not exists public.household_links (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  member_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (owner_id, member_id),
  check (owner_id <> member_id)
);
create index if not exists household_links_member_idx on public.household_links (member_id);

-- 공유는 "항목 하나" 단위입니다. 자산으로 공유할지, 고정비로 공유할지 따로 켤 수 있습니다.
create table if not exists public.shared_items (
  owner_id uuid not null references auth.users(id) on delete cascade,
  member_id uuid not null references auth.users(id) on delete cascade,
  record_id text not null check (length(record_id) between 1 and 180),
  share_asset boolean not null default true,
  share_fixed_cost boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (member_id, record_id)
);

alter table public.household_invites enable row level security;
alter table public.household_links   enable row level security;
alter table public.shared_items      enable row level security;

drop policy if exists household_invite_select on public.household_invites;
create policy household_invite_select on public.household_invites for select to authenticated
  using (owner_id = auth.uid() or lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));

drop policy if exists household_link_select on public.household_links;
create policy household_link_select on public.household_links for select to authenticated
  using (owner_id = auth.uid() or member_id = auth.uid());

drop policy if exists shared_item_select on public.shared_items;
create policy shared_item_select on public.shared_items for select to authenticated
  using (owner_id = auth.uid() or member_id = auth.uid());

-- 쓰기는 전부 아래 함수로만 합니다(직접 insert/update/delete 금지).
revoke insert, update, delete on public.household_invites from anon, authenticated;
revoke insert, update, delete on public.household_links   from anon, authenticated;
revoke insert, update, delete on public.shared_items      from anon, authenticated;
grant select on public.household_invites to authenticated;
grant select on public.household_links   to authenticated;
grant select on public.shared_items      to authenticated;

-- ── 1. 초대 만들기 ───────────────────────────────────────────────
create or replace function public.household_invite(p_email text)
returns jsonb language plpgsql security definer set search_path = public, auth as $$
declare
  who uuid := auth.uid();
  target text := lower(btrim(coalesce(p_email, '')));
  tok text;
  new_id uuid;
  members int;
  my_mail text;
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  if target !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then raise exception 'invalid email'; end if;
  select lower(coalesce(email, '')) into my_mail from auth.users where id = who;
  if target = my_mail then raise exception 'you cannot invite yourself'; end if;
  select count(*) into members from public.household_links where owner_id = who;
  if members >= 3 then raise exception 'household member limit reached'; end if;
  if exists (
    select 1 from public.household_links l join auth.users u on u.id = l.member_id
    where l.owner_id = who and lower(u.email) = target
  ) then raise exception 'already a member'; end if;

  update public.household_invites set status = 'revoked'
    where owner_id = who and lower(email) = target and status = 'pending';

  tok := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  insert into public.household_invites (owner_id, email, token) values (who, target, tok)
    returning id into new_id;
  return jsonb_build_object(
    'id', new_id, 'token', tok, 'email', target,
    'expires_at', (select expires_at from public.household_invites where id = new_id));
end $$;

-- ── 2. 초대 받기(상대 계정으로 로그인한 상태에서 코드 입력) ──────────
create or replace function public.household_accept(p_token text)
returns jsonb language plpgsql security definer set search_path = public, auth as $$
declare
  who uuid := auth.uid();
  me text;
  inv public.household_invites;
  owner_mail text;
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  select lower(coalesce(email, '')) into me from auth.users where id = who;
  select * into inv from public.household_invites
    where token = btrim(coalesce(p_token, '')) for update;
  if inv.id is null then raise exception 'invite not found'; end if;
  if inv.owner_id = who then raise exception 'you cannot join your own household'; end if;

  if inv.status = 'accepted' then
    if inv.accepted_by = who then
      select lower(coalesce(u.email, '')) into owner_mail from auth.users u where u.id = inv.owner_id;
      return jsonb_build_object('owner_id', inv.owner_id, 'owner_email', owner_mail, 'already', true);
    end if;
    raise exception 'invite is not usable';
  end if;
  if inv.status <> 'pending' then raise exception 'invite is not usable'; end if;
  if inv.expires_at < now() then
    update public.household_invites set status = 'expired' where id = inv.id;
    raise exception 'invite expired';
  end if;
  if lower(inv.email) <> me then raise exception 'invite email does not match this account'; end if;

  insert into public.household_links (owner_id, member_id) values (inv.owner_id, who)
    on conflict do nothing;
  update public.household_invites
    set status = 'accepted', accepted_by = who, accepted_at = now() where id = inv.id;
  select lower(coalesce(u.email, '')) into owner_mail from auth.users u where u.id = inv.owner_id;
  return jsonb_build_object('owner_id', inv.owner_id, 'owner_email', owner_mail, 'already', false);
end $$;

-- ── 3. 우리 집 현황(함께 쓰는 사람 · 내가 참여한 집 · 초대 목록) ──────
create or replace function public.household_list()
returns jsonb language plpgsql security definer set search_path = public, auth as $$
declare
  who uuid := auth.uid();
  result jsonb;
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  select jsonb_build_object(
    'members', coalesce((
      select jsonb_agg(jsonb_build_object(
        'member_id', l.member_id, 'email', lower(coalesce(u.email, '')), 'since', l.created_at)
        order by l.created_at)
      from public.household_links l left join auth.users u on u.id = l.member_id
      where l.owner_id = who), '[]'::jsonb),
    'joined', coalesce((
      select jsonb_agg(jsonb_build_object(
        'owner_id', l.owner_id, 'email', lower(coalesce(u.email, '')), 'since', l.created_at)
        order by l.created_at)
      from public.household_links l left join auth.users u on u.id = l.owner_id
      where l.member_id = who), '[]'::jsonb),
    'invites', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', i.id, 'email', i.email, 'token', i.token, 'status', i.status, 'expires_at', i.expires_at)
        order by i.created_at desc)
      from public.household_invites i
      where i.owner_id = who and i.status in ('pending', 'accepted')), '[]'::jsonb)
  ) into result;
  return result;
end $$;

-- ── 4. 항목 공유 켜기 (자산 / 고정비 각각) ──────────────────────────
create or replace function public.household_share(p_record_id text, p_asset boolean, p_fixed_cost boolean)
returns jsonb language plpgsql security definer set search_path = public, auth as $$
declare
  who uuid := auth.uid();
  m uuid;
  n int := 0;
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  if length(btrim(coalesce(p_record_id, ''))) not between 1 and 180 then
    raise exception 'invalid record'; end if;
  for m in select member_id from public.household_links where owner_id = who loop
    insert into public.shared_items (owner_id, member_id, record_id, share_asset, share_fixed_cost, updated_at)
    values (who, m, btrim(p_record_id), coalesce(p_asset, true), coalesce(p_fixed_cost, false), now())
    on conflict (member_id, record_id) do update
      set owner_id = excluded.owner_id,
          share_asset = excluded.share_asset,
          share_fixed_cost = excluded.share_fixed_cost,
          updated_at = now();
    n := n + 1;
  end loop;
  if n = 0 then raise exception 'no household member yet'; end if;
  return jsonb_build_object('members', n);
end $$;

create or replace function public.household_unshare(p_record_id text)
returns jsonb language plpgsql security definer set search_path = public, auth as $$
declare who uuid := auth.uid(); n int;
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  delete from public.shared_items where owner_id = who and record_id = btrim(coalesce(p_record_id, ''));
  get diagnostics n = row_count;
  return jsonb_build_object('deleted', n);
end $$;

-- ── 5. 내가 공유 중인 항목 지도(체크박스 상태 표시용) ────────────────
create or replace function public.household_share_map()
returns jsonb language sql security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(record_id, jsonb_build_object('asset', share_asset, 'fixedCost', share_fixed_cost)), '{}'::jsonb)
  from (
    select record_id, bool_or(share_asset) as share_asset, bool_or(share_fixed_cost) as share_fixed_cost
    from public.shared_items where owner_id = auth.uid() group by record_id
  ) t;
$$;

-- ── 6. 나에게 공유된 항목(상대 계정의 실제 값) ──────────────────────
create or replace function public.household_shared_snapshot()
returns jsonb language plpgsql security definer set search_path = public, auth as $$
declare
  who uuid := auth.uid();
  result jsonb;
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
      'owner_id', s.owner_id,
      'owner_email', lower(coalesce(u.email, '')),
      'record_id', s.record_id,
      'asset', s.share_asset,
      'fixed_cost', s.share_fixed_cost,
      'value', st.entries -> ('assets/' || s.record_id) -> 'value',
      'updated_at', s.updated_at) order by s.updated_at desc), '[]'::jsonb)
    into result
  from public.shared_items s
  left join public.account_sync_state st on st.user_id = s.owner_id
  left join auth.users u on u.id = s.owner_id
  where s.member_id = who and (s.share_asset or s.share_fixed_cost);
  return result;
end $$;

-- ── 7. 공유받은 항목 고치기 (공유된 항목만 · 번호/소유자는 못 바꿈) ────
create or replace function public.household_update_shared(p_record_id text, p_patch jsonb)
returns jsonb language plpgsql security definer set search_path = public, auth as $$
declare
  who uuid := auth.uid();
  own uuid;
  st public.account_sync_state;
  k text;
  cur jsonb;
  nxt jsonb;
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  if jsonb_typeof(p_patch) is distinct from 'object' then raise exception 'invalid record'; end if;
  if octet_length(p_patch::text) > 20000 then raise exception 'invalid record'; end if;
  select s.owner_id into own from public.shared_items s
    where s.member_id = who and s.record_id = p_record_id
      and (s.share_asset or s.share_fixed_cost);
  if own is null then raise exception 'this item is not shared with you'; end if;

  insert into public.account_sync_state (user_id) values (own) on conflict do nothing;
  select * into st from public.account_sync_state where user_id = own for update;
  k := 'assets/' || p_record_id;
  cur := st.entries -> k -> 'value';
  if cur is null or jsonb_typeof(cur) is distinct from 'object' then
    raise exception 'shared item not found'; end if;

  nxt := cur || (p_patch - 'id' - 'workspaceId' - 'createdBy' - 'createdAt');
  if jsonb_typeof(nxt -> 'name') is distinct from 'string' or length(btrim(nxt ->> 'name')) = 0 then
    raise exception 'invalid record'; end if;
  if length(nxt ->> 'name') > 120 then raise exception 'invalid record'; end if;

  update public.account_sync_state
    set entries = jsonb_set(entries, array[k],
        (entries -> k) || jsonb_build_object(
          'value', nxt,
          'revision', st.revision + 1,
          'change_id', replace(gen_random_uuid()::text, '-', '')), true),
        revision = st.revision + 1,
        updated_at = now()
    where user_id = own;
  return jsonb_build_object('revision', st.revision + 1);
end $$;

-- ── 권한: 로그인한 사람만, 함수 이름으로만 호출 ──────────────────────
revoke all on function public.household_invite(text)                          from public;
revoke all on function public.household_accept(text)                          from public;
revoke all on function public.household_list()                                from public;
revoke all on function public.household_share(text, boolean, boolean)         from public;
revoke all on function public.household_unshare(text)                         from public;
revoke all on function public.household_share_map()                            from public;
revoke all on function public.household_shared_snapshot()                      from public;
revoke all on function public.household_update_shared(text, jsonb)             from public;

grant execute on function public.household_invite(text)                        to authenticated;
grant execute on function public.household_accept(text)                        to authenticated;
grant execute on function public.household_list()                              to authenticated;
grant execute on function public.household_share(text, boolean, boolean)       to authenticated;
grant execute on function public.household_unshare(text)                       to authenticated;
grant execute on function public.household_share_map()                         to authenticated;
grant execute on function public.household_shared_snapshot()                   to authenticated;
grant execute on function public.household_update_shared(text, jsonb)           to authenticated;

commit;
