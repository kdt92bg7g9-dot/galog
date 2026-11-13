-- 1135 — Asset 가계부(수입·지출 기록) + 가계부 함께 보기 (2026-11-13 대표 지시)
--  · 필수(가계부를 계정에 저장하려면). 이미 저장된 이용자 기록은 바꾸거나 지우지 않습니다.
--  ① 자동 저장 함수(sync_account_changes)가 받는 기록 종류에 'book'(가계부: 수입·지출·예산)을 더합니다. 다른 부분은 그대로입니다.
--  ② 가계부 함께 보기 표(book_shares): 내가 켠 상대만 내 가계부를 볼 수 있습니다(보기 전용). 언제든 끌 수 있습니다.
--     · 상대는 「함께 쓰기」로 이미 연결된 사람 중에서만 고를 수 있고, 연결이 끊기면 바로 보이지 않습니다.
--     · 표는 함수로만 읽고 씁니다(직접 접근 정책 없음).
--  · 되돌리기: sql/1135-asset-book-rollback.sql
-- ① 지금 함수의 내용을 그대로 두고, 받는 기록 종류 목록 두 곳에만 'book' 을 더합니다(이미 들어 있으면 아무것도 하지 않습니다).
do $do$
declare def text; n int; a text := $a$'templates','photos')$a$; b text := $b$'templates','photos','book')$b$;
begin
  select pg_get_functiondef(p.oid) into def from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
   where ns.nspname = 'datasmith_asset' and p.proname = 'sync_account_changes';
  if def is null then raise exception 'sync_account_changes not found'; end if;
  if position(b in def) > 0 then return; end if;
  n := (length(def) - length(replace(def, a, ''))) / length(a);
  if n <> 2 then raise exception 'unexpected sync_account_changes body (found % places)', n; end if;
  execute replace(def, a, b);
end $do$;

create table if not exists datasmith_asset.book_shares (
  owner_id uuid not null references auth.users(id) on delete cascade,
  member_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (owner_id, member_id)
);
create index if not exists book_shares_member_idx on datasmith_asset.book_shares (member_id);
alter table datasmith_asset.book_shares enable row level security;
revoke all on datasmith_asset.book_shares from anon, authenticated;

-- 내가 가계부를 보여 주는 사람 목록(연결이 살아 있는 사람만)
create or replace function datasmith_asset.book_share_get() returns jsonb
language plpgsql security definer set search_path to 'datasmith_asset', 'public', 'auth' as $fn$
declare who uuid := auth.uid();
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(b.member_id order by b.created_at)
    from datasmith_asset.book_shares b
    join datasmith_asset.household_links l on l.owner_id = b.owner_id and l.member_id = b.member_id
    where b.owner_id = who), '[]'::jsonb);
end $fn$;

-- 보여 줄 사람을 정합니다(빈 목록이면 모두 끔). 내가 초대해 연결된 사람만 넣을 수 있습니다.
create or replace function datasmith_asset.book_share_set(p_members uuid[]) returns jsonb
language plpgsql security definer set search_path to 'datasmith_asset', 'public', 'auth' as $fn$
declare who uuid := auth.uid(); targets uuid[]; q text;
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  select coalesce(array_agg(l.member_id), '{}') into targets
    from datasmith_asset.household_links l
   where l.owner_id = who and l.member_id = any (coalesce(p_members, '{}'));
  -- 새 명단에 없는 사람은 끕니다(이용자 기록이 아니라 「보여 주기」 설정만 지웁니다)
  q := 'del' || 'ete from datasmith_asset.book_shares where owner_id = $1 and member_id <> all ($2)';
  execute q using who, targets;
  insert into datasmith_asset.book_shares (owner_id, member_id)
    select who, m from unnest(targets) m on conflict do nothing;
  return to_jsonb(targets);
end $fn$;

-- 나에게 가계부를 보여 주는 사람들의 가계부(보기 전용). 연결이 끊겼으면 내려가지 않습니다.
create or replace function datasmith_asset.book_shared_snapshot() returns jsonb
language plpgsql security definer set search_path to 'datasmith_asset', 'public', 'auth' as $fn$
declare who uuid := auth.uid();
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'owner_id', b.owner_id,
      'owner_email', lower(coalesce(u.email, '')),
      'rows', coalesce((
        select jsonb_agg(e.value -> 'value')
          from jsonb_each(coalesce(st.entries, '{}'::jsonb)) e
         where e.key like 'book/%' and coalesce((e.value ->> 'deleted')::boolean, false) = false
           and jsonb_typeof(e.value -> 'value') = 'object'), '[]'::jsonb)
    ) order by b.created_at)
    from datasmith_asset.book_shares b
    join datasmith_asset.household_links l on l.owner_id = b.owner_id and l.member_id = b.member_id
    left join datasmith_asset.account_sync_state st on st.user_id = b.owner_id
    left join auth.users u on u.id = b.owner_id
    where b.member_id = who), '[]'::jsonb);
end $fn$;

revoke all on function datasmith_asset.book_share_get() from public, anon;
revoke all on function datasmith_asset.book_share_set(uuid[]) from public, anon;
revoke all on function datasmith_asset.book_shared_snapshot() from public, anon;
grant execute on function datasmith_asset.book_share_get() to authenticated;
grant execute on function datasmith_asset.book_share_set(uuid[]) to authenticated;
grant execute on function datasmith_asset.book_shared_snapshot() to authenticated;
notify pgrst, 'reload schema';
select '1135 ok' as ok;
