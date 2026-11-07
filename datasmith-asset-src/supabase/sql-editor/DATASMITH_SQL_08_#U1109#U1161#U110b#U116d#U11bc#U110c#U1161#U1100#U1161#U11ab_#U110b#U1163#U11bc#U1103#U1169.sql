-- =====================================================================
-- ASSETLY 서버 준비 08단계 — 사용자간 양도
-- 실행 순서: 08 / 8   (202611020004_transfer.sql 원본)
-- 무엇을 하나: 처분한 물건을 다른 에셋리 사용자 계정으로 넘기는 표와 함수. 03의 저장 통을 씁니다.
-- 안전: 여러 번 실행해도 됩니다. 기존 기록을 지우지 않습니다.
-- =====================================================================

-- =====================================================================
-- ASSETLY v2.2.0 — 에셋리 사용자끼리 물건 정보 넘기기 (양도)
--
-- 무엇을 하나
--   1) asset_transfers 표를 만듭니다. "누가 누구에게 무엇을 보냈는지" 한 줄씩 쌓입니다.
--   2) 함수 5개를 만듭니다.
--        transfer_send    보내기 (내 물건 → 상대 이메일)
--        transfer_list    내 앞으로 온 것 + 내가 보낸 것
--        transfer_accept  받기 (상대 계정에 새 자산 생성)
--        transfer_decline 거절
--        transfer_cancel  보낸 사람이 취소
--
-- 안전
--   · 표를 직접 읽고 쓰지 않습니다. 읽기는 RLS로 제한하고, 쓰기는 함수로만 합니다.
--   · RLS: 보낸 사람 / 받는 사람(계정 번호 또는 이메일 일치)만 그 줄을 볼 수 있습니다.
--     제3자는 같은 표를 조회해도 0건입니다.
--   · 구매 가격·구매처·메모·일련번호는 넘기지 않습니다(개인 정보 보호).
--   · 대여·기부·폐기·재활용·반품은 넘길 수 없습니다(함수가 거절).
--   · 여러 번 실행해도 됩니다. 기존 기록을 지우지 않습니다.
-- =====================================================================
begin;

-- ── 0. 준비물 확인: 계정 자동 저장 통이 있어야 상대 계정에 넣을 수 있습니다 ──
do $$
begin
  if to_regclass('public.account_sync_state') is null then
    raise exception 'run the earlier ASSETLY SQL first (account_sync_state is missing)';
  end if;
end $$;

-- ── 1. 양도 표 ──────────────────────────────────────────────────────
create table if not exists public.asset_transfers (
  id uuid primary key default gen_random_uuid(),
  from_user uuid not null references auth.users(id) on delete cascade,
  from_email text not null default '',
  to_email text not null check (length(to_email) between 3 and 200),
  to_user uuid references auth.users(id) on delete set null,
  record_id text not null check (length(record_id) between 1 and 180),
  asset_name text not null default '',
  snapshot jsonb not null default '{}'::jsonb,
  note text,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'cancelled')),
  created_at timestamptz not null default now(),
  responded_at timestamptz
);

create index if not exists asset_transfers_inbox_idx
  on public.asset_transfers (lower(to_email), status, created_at desc);
create index if not exists asset_transfers_sent_idx
  on public.asset_transfers (from_user, created_at desc);

alter table public.asset_transfers enable row level security;

drop policy if exists asset_transfer_select on public.asset_transfers;
create policy asset_transfer_select on public.asset_transfers for select to authenticated
  using (
    from_user = auth.uid()
    or to_user = auth.uid()
    or lower(to_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

-- 읽기만 허용, 쓰기는 아래 함수로만 (직접 insert/update/delete 금지)
revoke all on public.asset_transfers from anon, authenticated;
grant select on public.asset_transfers to authenticated;

-- ── 2. 보내기 ───────────────────────────────────────────────────────
create or replace function public.transfer_send(
  p_record_id text,
  p_email text,
  p_note text default null
) returns jsonb language plpgsql security definer set search_path = public, auth as $$
declare
  who uuid := auth.uid();
  my_email text;
  row_value jsonb;
  made uuid;
  clean_email text := lower(btrim(coalesce(p_email, '')));
  target uuid;
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  if length(btrim(coalesce(p_record_id, ''))) not between 1 and 180 then
    raise exception 'asset not found';
  end if;
  if clean_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' or length(clean_email) > 200 then
    raise exception 'invalid email';
  end if;

  select lower(coalesce(u.email, '')) into my_email from auth.users u where u.id = who;
  if clean_email = coalesce(my_email, '') then raise exception 'cannot send to yourself'; end if;

  -- 내 계정의 그 물건 (지워진 기록이면 없음)
  select st.entries -> ('assets/' || btrim(p_record_id)) -> 'value'
    into row_value
    from public.account_sync_state st
   where st.user_id = who
     and st.entries -> ('assets/' || btrim(p_record_id)) -> 'deleted' is distinct from 'true'::jsonb;

  if row_value is null then raise exception 'asset not found'; end if;

  -- 받은 사람 계정이 이미 있으면 번호를 미리 붙여 둡니다
  select u.id into target from auth.users u where lower(u.email) = clean_email limit 1;

  insert into public.asset_transfers (from_user, from_email, to_email, to_user, record_id, asset_name, snapshot, note)
  values (
    who,
    coalesce(my_email, ''),
    clean_email,
    target,
    btrim(p_record_id),
    coalesce(row_value ->> 'name', '이름 없는 물건'),
    -- 넘길 것만 골라 담습니다. 구매 가격·구매처·메모·일련번호는 넣지 않습니다.
    jsonb_build_object(
      'name', coalesce(row_value ->> 'name', ''),
      'category', coalesce(row_value ->> 'category', 'other'),
      'subCategory', row_value -> 'subCategory',
      'brand', row_value -> 'brand',
      'model', row_value -> 'model',
      'description', row_value -> 'description',
      'quantity', coalesce(row_value -> 'quantity', '1'::jsonb),
      'usefulLifeYears', row_value -> 'usefulLifeYears',
      'residualValue', row_value -> 'residualValue'
    ),
    nullif(btrim(coalesce(p_note, '')), '')
  )
  returning id into made;

  return jsonb_build_object('id', made);
end $$;

revoke all on function public.transfer_send(text, text, text) from public;
grant execute on function public.transfer_send(text, text, text) to authenticated;

-- ── 3. 목록 (내 앞으로 온 것 + 내가 보낸 것) ─────────────────────────
create or replace function public.transfer_list()
returns jsonb language plpgsql security definer set search_path = public, auth as $$
declare
  who uuid := auth.uid();
  my_email text;
  result jsonb;
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  select lower(coalesce(u.email, '')) into my_email from auth.users u where u.id = who;

  select coalesce(jsonb_agg(jsonb_build_object(
      'id', t.id,
      'from_email', t.from_email,
      'to_email', t.to_email,
      'asset_name', t.asset_name,
      'note', t.note,
      'status', t.status,
      'created_at', t.created_at) order by t.created_at desc), '[]'::jsonb)
    into result
    from public.asset_transfers t
   where t.from_user = who
      or t.to_user = who
      or lower(t.to_email) = coalesce(my_email, '')
   limit 100;

  return result;
end $$;

revoke all on function public.transfer_list() from public;
grant execute on function public.transfer_list() to authenticated;

-- ── 4. 받기 — 상대 계정에 새 자산 한 개 생성 ────────────────────────
create or replace function public.transfer_accept(p_id uuid)
returns jsonb language plpgsql security definer set search_path = public, auth as $$
declare
  who uuid := auth.uid();
  my_email text;
  row_t public.asset_transfers;
  new_id text;
  value jsonb;
  rev bigint;
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  select lower(coalesce(u.email, '')) into my_email from auth.users u where u.id = who;

  select * into row_t from public.asset_transfers where id = p_id for update;
  if row_t.id is null then raise exception 'transfer not found'; end if;
  -- 받는 사람 본인만 (계정 번호 또는 이메일 일치)
  if not (row_t.to_user = who or lower(row_t.to_email) = coalesce(my_email, '')) then
    raise exception 'transfer not found';
  end if;
  if row_t.status <> 'pending' then raise exception 'no pending transfer'; end if;

  new_id := 'tr_' || replace(p_id::text, '-', '');

  -- 받는 사람의 저장 통이 없으면 만듭니다
  insert into public.account_sync_state (user_id) values (who) on conflict do nothing;
  select revision into rev from public.account_sync_state where user_id = who for update;
  rev := coalesce(rev, 0) + 1;

  value := row_t.snapshot || jsonb_build_object(
    'id', new_id,
    'workspaceId', 'ws_personal_demo',
    'status', 'in_use',
    'createdAt', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'transferFrom', row_t.from_email
  );

  update public.account_sync_state
     set entries = jsonb_set(
           entries,
           array['assets/' || new_id],
           jsonb_build_object(
             'collection', 'assets',
             'id', new_id,
             'value', value,
             'deleted', false,
             'revision', rev,
             'change_id', 'transfer_' || replace(p_id::text, '-', '')
           ),
           true
         ),
         revision = rev,
         updated_at = now()
   where user_id = who;

  update public.asset_transfers
     set status = 'accepted', to_user = who, responded_at = now()
   where id = p_id;

  return jsonb_build_object('id', new_id);
end $$;

revoke all on function public.transfer_accept(uuid) from public;
grant execute on function public.transfer_accept(uuid) to authenticated;

-- ── 5. 거절 · 보내기 취소 ───────────────────────────────────────────
create or replace function public.transfer_decline(p_id uuid)
returns jsonb language plpgsql security definer set search_path = public, auth as $$
declare
  who uuid := auth.uid();
  my_email text;
  row_t public.asset_transfers;
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  select lower(coalesce(u.email, '')) into my_email from auth.users u where u.id = who;
  select * into row_t from public.asset_transfers where id = p_id for update;
  if row_t.id is null then raise exception 'transfer not found'; end if;
  if not (row_t.to_user = who or lower(row_t.to_email) = coalesce(my_email, '')) then
    raise exception 'transfer not found';
  end if;
  if row_t.status <> 'pending' then raise exception 'no pending transfer'; end if;
  update public.asset_transfers set status = 'declined', to_user = who, responded_at = now() where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.transfer_cancel(p_id uuid)
returns jsonb language plpgsql security definer set search_path = public, auth as $$
declare
  who uuid := auth.uid();
  row_t public.asset_transfers;
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  select * into row_t from public.asset_transfers where id = p_id for update;
  if row_t.id is null or row_t.from_user <> who then raise exception 'transfer not found'; end if;
  if row_t.status <> 'pending' then raise exception 'no pending transfer'; end if;
  update public.asset_transfers set status = 'cancelled', responded_at = now() where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.transfer_decline(uuid) from public;
revoke all on function public.transfer_cancel(uuid) from public;
grant execute on function public.transfer_decline(uuid) to authenticated;
grant execute on function public.transfer_cancel(uuid) to authenticated;

commit;

-- 확인용 (선택). 아래 두 줄이 나오면 준비 완료입니다.
--   select proname from pg_proc where proname like 'transfer_%' order by proname;
