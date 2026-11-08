-- ============================================================
-- [1013] DATASMITH Business 3단계 — 재고·유통기한 관리 (선택 SQL · 재실행 안전)
--   실행 위치: Supabase SQL Editor (전체 실행)
--   실행 순서: 1010 → 1011 → 1013   (1011 을 먼저 실행해야 합니다)
--   필요 여부: Business 의 「재고」 탭을 쓰려면 필요 / 안 쓰면 실행하지 않아도 됩니다
--
--   변경 내용
--   · 새 테이블 2개: biz_items(재고 품목) · biz_stock_moves(입고·사용·폐기·실사조정 내역)
--   · 보안(RLS): 1011 과 동일 — 본인 데이터만, 기록 추가·수정은 Business 이용 권한이 있을 때만
--   · 기존 함수 2개 확장: biz_export / biz_import 에 재고 데이터를 포함
--     (기존 백업 파일에 재고 항목이 없으면 현재 재고 데이터는 건드리지 않습니다)
--   · 1011 의 테이블·기존 데이터는 변경 없음
--   · 롤백: 1013-business-inventory-rollback.sql (※ 저장된 재고 데이터가 삭제됩니다)
-- ============================================================

create table if not exists public.biz_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  profile_id uuid not null references public.biz_profiles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  unit text not null default '개' check (char_length(unit) between 1 and 10),
  min_qty numeric(18,3) check (min_qty is null or min_qty >= 0),
  shelf_days int check (shelf_days is null or (shelf_days between 1 and 3650)),
  archived boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists biz_items_profile_idx on public.biz_items(profile_id);

create table if not exists public.biz_stock_moves (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  profile_id uuid not null references public.biz_profiles(id) on delete cascade,
  item_id uuid not null references public.biz_items(id) on delete cascade,
  move_date date not null,
  kind text not null check (kind in ('in','use','waste','adjust')),
  qty numeric(18,3) not null check ((kind = 'adjust' and qty <> 0) or (kind <> 'adjust' and qty > 0)),
  unit_cost numeric(18,2) check (unit_cost is null or unit_cost >= 0),
  expiry_date date,
  memo text check (memo is null or char_length(memo) <= 200),
  created_at timestamptz not null default now()
);
create index if not exists biz_stock_moves_item_idx on public.biz_stock_moves(item_id, move_date);
create index if not exists biz_stock_moves_profile_idx on public.biz_stock_moves(profile_id, move_date);

alter table public.biz_items enable row level security;
alter table public.biz_stock_moves enable row level security;

drop policy if exists biz_items_sel on public.biz_items;
drop policy if exists biz_items_ins on public.biz_items;
drop policy if exists biz_items_upd on public.biz_items;
drop policy if exists biz_items_del on public.biz_items;
create policy biz_items_sel on public.biz_items for select to authenticated using (user_id = auth.uid());
create policy biz_items_ins on public.biz_items for insert to authenticated
  with check (user_id = auth.uid() and public.has_service_access('business')
    and exists (select 1 from public.biz_profiles p where p.id = profile_id and p.user_id = auth.uid()));
create policy biz_items_upd on public.biz_items for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.has_service_access('business')
    and exists (select 1 from public.biz_profiles p where p.id = profile_id and p.user_id = auth.uid()));
create policy biz_items_del on public.biz_items for delete to authenticated using (user_id = auth.uid());

drop policy if exists biz_moves_sel on public.biz_stock_moves;
drop policy if exists biz_moves_ins on public.biz_stock_moves;
drop policy if exists biz_moves_upd on public.biz_stock_moves;
drop policy if exists biz_moves_del on public.biz_stock_moves;
create policy biz_moves_sel on public.biz_stock_moves for select to authenticated using (user_id = auth.uid());
create policy biz_moves_ins on public.biz_stock_moves for insert to authenticated
  with check (user_id = auth.uid() and public.has_service_access('business')
    and exists (select 1 from public.biz_items i where i.id = item_id and i.profile_id = biz_stock_moves.profile_id and i.user_id = auth.uid()));
create policy biz_moves_upd on public.biz_stock_moves for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.has_service_access('business')
    and exists (select 1 from public.biz_items i where i.id = item_id and i.profile_id = biz_stock_moves.profile_id and i.user_id = auth.uid()));
create policy biz_moves_del on public.biz_stock_moves for delete to authenticated using (user_id = auth.uid());

revoke all on public.biz_items, public.biz_stock_moves from anon, public;
grant select, insert, update, delete on public.biz_items, public.biz_stock_moves to authenticated;

-- 백업(재고 포함) — 1011 버전을 대체합니다
create or replace function public.biz_export()
returns jsonb language plpgsql stable security invoker set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  return jsonb_build_object(
    'app', 'datasmith-business', 'version', 2,
    'exported_at', to_char(now(), 'YYYY-MM-DD"T"HH24:MI:SS'),
    'profiles',   (select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at), '[]'::jsonb) from public.biz_profiles t where t.user_id = me),
    'categories', (select coalesce(jsonb_agg(to_jsonb(t) order by t.sort, t.created_at), '[]'::jsonb) from public.biz_categories t where t.user_id = me),
    'entries',    (select coalesce(jsonb_agg(to_jsonb(t) order by t.entry_date, t.created_at), '[]'::jsonb) from public.biz_entries t where t.user_id = me),
    'items',      (select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at), '[]'::jsonb) from public.biz_items t where t.user_id = me),
    'stock_moves',(select coalesce(jsonb_agg(to_jsonb(t) order by t.move_date, t.created_at), '[]'::jsonb) from public.biz_stock_moves t where t.user_id = me)
  );
end $$;

-- 복원(재고 포함) — 한 트랜잭션. 백업에 재고 키(items)가 없으면(1011 시절 백업) 현재 재고는 그대로 둡니다
create or replace function public.biz_import(p_json jsonb)
returns jsonb language plpgsql security invoker set search_path = public as $$
declare me uuid := auth.uid(); n_p int := 0; n_c int := 0; n_e int := 0; n_i int := 0; n_m int := 0; r jsonb; has_inv boolean;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not public.has_service_access('business') then raise exception 'NO_ACCESS'; end if;
  if p_json is null or p_json->>'app' <> 'datasmith-business' then raise exception 'INVALID_BACKUP'; end if;
  has_inv := p_json ? 'items';

  if has_inv then
    delete from public.biz_stock_moves where user_id = me;
    delete from public.biz_items where user_id = me;
  else   -- 1011 시절 백업: 현재 재고를 임시 보관했다가, 같은 사업장이 복원되면 그대로 되돌려 놓습니다
    create temp table _bz_items on commit drop as select * from public.biz_items where user_id = me;
    create temp table _bz_moves on commit drop as select * from public.biz_stock_moves where user_id = me;
  end if;
  delete from public.biz_entries where user_id = me;
  delete from public.biz_categories where user_id = me;
  delete from public.biz_profiles where user_id = me;

  for r in select * from jsonb_array_elements(coalesce(p_json->'profiles','[]'::jsonb)) loop
    insert into public.biz_profiles(id, user_id, name, template_key, currency, created_at, updated_at)
    values ((r->>'id')::uuid, me, r->>'name', r->>'template_key', coalesce(r->>'currency','KRW'),
            coalesce((r->>'created_at')::timestamptz, now()), coalesce((r->>'updated_at')::timestamptz, now()));
    n_p := n_p + 1;
  end loop;
  for r in select * from jsonb_array_elements(coalesce(p_json->'categories','[]'::jsonb)) loop
    insert into public.biz_categories(id, user_id, profile_id, kind, name, behavior, sort, archived, created_at)
    values ((r->>'id')::uuid, me, (r->>'profile_id')::uuid, r->>'kind', r->>'name', coalesce(r->>'behavior','variable'),
            coalesce((r->>'sort')::int, 0), coalesce((r->>'archived')::boolean, false), coalesce((r->>'created_at')::timestamptz, now()));
    n_c := n_c + 1;
  end loop;
  for r in select * from jsonb_array_elements(coalesce(p_json->'entries','[]'::jsonb)) loop
    insert into public.biz_entries(id, user_id, profile_id, category_id, entry_date, amount, memo, created_at, updated_at)
    values ((r->>'id')::uuid, me, (r->>'profile_id')::uuid, (r->>'category_id')::uuid, (r->>'entry_date')::date,
            (r->>'amount')::numeric, r->>'memo', coalesce((r->>'created_at')::timestamptz, now()), coalesce((r->>'updated_at')::timestamptz, now()));
    n_e := n_e + 1;
  end loop;
  if has_inv then
    for r in select * from jsonb_array_elements(coalesce(p_json->'items','[]'::jsonb)) loop
      insert into public.biz_items(id, user_id, profile_id, name, unit, min_qty, shelf_days, archived, created_at)
      values ((r->>'id')::uuid, me, (r->>'profile_id')::uuid, r->>'name', coalesce(r->>'unit','개'), (r->>'min_qty')::numeric,
              (r->>'shelf_days')::int, coalesce((r->>'archived')::boolean, false), coalesce((r->>'created_at')::timestamptz, now()));
      n_i := n_i + 1;
    end loop;
    for r in select * from jsonb_array_elements(coalesce(p_json->'stock_moves','[]'::jsonb)) loop
      insert into public.biz_stock_moves(id, user_id, profile_id, item_id, move_date, kind, qty, unit_cost, expiry_date, memo, created_at)
      values ((r->>'id')::uuid, me, (r->>'profile_id')::uuid, (r->>'item_id')::uuid, (r->>'move_date')::date, r->>'kind',
              (r->>'qty')::numeric, (r->>'unit_cost')::numeric, (r->>'expiry_date')::date, r->>'memo', coalesce((r->>'created_at')::timestamptz, now()));
      n_m := n_m + 1;
    end loop;
  else
    insert into public.biz_items select * from _bz_items i where exists (select 1 from public.biz_profiles p where p.id = i.profile_id and p.user_id = me);
    get diagnostics n_i = row_count;
    insert into public.biz_stock_moves select * from _bz_moves m where exists (select 1 from public.biz_items i where i.id = m.item_id);
    get diagnostics n_m = row_count;
  end if;
  return jsonb_build_object('profiles', n_p, 'categories', n_c, 'entries', n_e, 'items', n_i, 'stock_moves', n_m);
end $$;

revoke all on function public.biz_export() from public, anon;
revoke all on function public.biz_import(jsonb) from public, anon;
grant execute on function public.biz_export() to authenticated;
grant execute on function public.biz_import(jsonb) to authenticated;
