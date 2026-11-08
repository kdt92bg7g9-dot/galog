-- ============================================================
-- [1014] DATASMITH Business 4단계 — 고정비 관리 · 감가상각 자산 · 세금 계산 저장 (선택 SQL · 재실행 안전)
--   실행 위치: Supabase SQL Editor (전체 실행)
--   실행 순서: 1010 → 1011 → 1013 → 1014   (앞의 SQL 이 먼저 실행되어 있어야 합니다)
--   필요 여부: Business 의 「고정비」「자산(감가상각)」「세금 계산 저장」 기능을 쓰려면 필요 / 안 쓰면 실행하지 않아도 됩니다
--
--   변경 내용
--   · 새 테이블 3개: biz_fixed_costs(고정비 등록) · biz_assets(감가상각 자산) · biz_tax_calcs(세금 계산 저장)
--   · 보안(RLS): 1011 과 동일 — 본인 데이터만, 추가·수정은 Business 이용 권한이 있을 때만
--   · 기존 함수 2개 확장: biz_export / biz_import (백업 version 3). 백업 파일에 새 항목이 없으면 현재 데이터는 건드리지 않습니다
--   · 기존 테이블·데이터는 변경 없음
--   · 롤백: 1014-business-ops-rollback.sql (※ 저장된 고정비·자산·세금 계산 데이터가 삭제됩니다)
-- ============================================================

create table if not exists public.biz_fixed_costs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  profile_id uuid not null references public.biz_profiles(id) on delete cascade,
  category_id uuid not null references public.biz_categories(id) on delete restrict,
  name text not null check (char_length(name) between 1 and 40),
  amount numeric(18,2) not null check (amount > 0 and amount < 1000000000000),
  day_of_month int not null default 1 check (day_of_month between 1 and 31),
  start_date date not null,
  end_date date,
  active boolean not null default true,
  memo text check (memo is null or char_length(memo) <= 200),
  created_at timestamptz not null default now(),
  check (end_date is null or end_date >= start_date)
);
create index if not exists biz_fixed_costs_profile_idx on public.biz_fixed_costs(profile_id);

create table if not exists public.biz_assets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  profile_id uuid not null references public.biz_profiles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  group_key text not null default 'furniture' check (group_key in ('furniture','machine','vehicle','interior','software','other')),
  purchase_date date not null,
  cost numeric(18,2) not null check (cost > 0 and cost < 1000000000000),
  life_years int not null check (life_years between 1 and 60),
  residual numeric(18,2) not null default 0 check (residual >= 0),
  disposed_date date,
  memo text check (memo is null or char_length(memo) <= 200),
  created_at timestamptz not null default now(),
  check (residual <= cost),
  check (disposed_date is null or disposed_date >= purchase_date)
);
create index if not exists biz_assets_profile_idx on public.biz_assets(profile_id);

create table if not exists public.biz_tax_calcs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  profile_id uuid not null references public.biz_profiles(id) on delete cascade,
  kind text not null check (kind in ('withhold','vat_general','vat_simple','income','corp')),
  label text not null default '' check (char_length(label) <= 60),
  inputs jsonb not null default '{}'::jsonb,
  result jsonb not null default '{}'::jsonb,
  basis text check (basis is null or char_length(basis) <= 80),
  created_at timestamptz not null default now()
);
create index if not exists biz_tax_calcs_profile_idx on public.biz_tax_calcs(profile_id, created_at desc);

alter table public.biz_fixed_costs enable row level security;
drop policy if exists fx_sel on public.biz_fixed_costs;
drop policy if exists fx_ins on public.biz_fixed_costs;
drop policy if exists fx_upd on public.biz_fixed_costs;
drop policy if exists fx_del on public.biz_fixed_costs;
create policy fx_sel on public.biz_fixed_costs for select to authenticated using (user_id = auth.uid());
create policy fx_ins on public.biz_fixed_costs for insert to authenticated
  with check (user_id = auth.uid() and public.has_service_access('business')
    and exists (select 1 from public.biz_profiles p where p.id = profile_id and p.user_id = auth.uid()));
create policy fx_upd on public.biz_fixed_costs for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.has_service_access('business')
    and exists (select 1 from public.biz_profiles p where p.id = profile_id and p.user_id = auth.uid()));
create policy fx_del on public.biz_fixed_costs for delete to authenticated using (user_id = auth.uid());
alter table public.biz_assets enable row level security;
drop policy if exists as_sel on public.biz_assets;
drop policy if exists as_ins on public.biz_assets;
drop policy if exists as_upd on public.biz_assets;
drop policy if exists as_del on public.biz_assets;
create policy as_sel on public.biz_assets for select to authenticated using (user_id = auth.uid());
create policy as_ins on public.biz_assets for insert to authenticated
  with check (user_id = auth.uid() and public.has_service_access('business')
    and exists (select 1 from public.biz_profiles p where p.id = profile_id and p.user_id = auth.uid()));
create policy as_upd on public.biz_assets for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.has_service_access('business')
    and exists (select 1 from public.biz_profiles p where p.id = profile_id and p.user_id = auth.uid()));
create policy as_del on public.biz_assets for delete to authenticated using (user_id = auth.uid());
alter table public.biz_tax_calcs enable row level security;
drop policy if exists tx_sel on public.biz_tax_calcs;
drop policy if exists tx_ins on public.biz_tax_calcs;
drop policy if exists tx_upd on public.biz_tax_calcs;
drop policy if exists tx_del on public.biz_tax_calcs;
create policy tx_sel on public.biz_tax_calcs for select to authenticated using (user_id = auth.uid());
create policy tx_ins on public.biz_tax_calcs for insert to authenticated
  with check (user_id = auth.uid() and public.has_service_access('business')
    and exists (select 1 from public.biz_profiles p where p.id = profile_id and p.user_id = auth.uid()));
create policy tx_upd on public.biz_tax_calcs for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.has_service_access('business')
    and exists (select 1 from public.biz_profiles p where p.id = profile_id and p.user_id = auth.uid()));
create policy tx_del on public.biz_tax_calcs for delete to authenticated using (user_id = auth.uid());
revoke all on public.biz_fixed_costs, public.biz_assets, public.biz_tax_calcs from anon, public;
grant select, insert, update, delete on public.biz_fixed_costs, public.biz_assets, public.biz_tax_calcs to authenticated;

-- 백업(version 3: 고정비·자산·세금 계산 포함) — 1013 버전을 대체합니다
create or replace function public.biz_export()
returns jsonb language plpgsql stable security invoker set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  return jsonb_build_object(
    'app', 'datasmith-business', 'version', 3,
    'exported_at', to_char(now(), 'YYYY-MM-DD"T"HH24:MI:SS'),
    'profiles',   (select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at), '[]'::jsonb) from public.biz_profiles t where t.user_id = me),
    'categories', (select coalesce(jsonb_agg(to_jsonb(t) order by t.sort, t.created_at), '[]'::jsonb) from public.biz_categories t where t.user_id = me),
    'entries',    (select coalesce(jsonb_agg(to_jsonb(t) order by t.entry_date, t.created_at), '[]'::jsonb) from public.biz_entries t where t.user_id = me),
    'items',      (select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at), '[]'::jsonb) from public.biz_items t where t.user_id = me),
    'stock_moves',(select coalesce(jsonb_agg(to_jsonb(t) order by t.move_date, t.created_at), '[]'::jsonb) from public.biz_stock_moves t where t.user_id = me),
    'fixed_costs',(select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at), '[]'::jsonb) from public.biz_fixed_costs t where t.user_id = me),
    'assets',     (select coalesce(jsonb_agg(to_jsonb(t) order by t.purchase_date, t.created_at), '[]'::jsonb) from public.biz_assets t where t.user_id = me),
    'tax_calcs',  (select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at), '[]'::jsonb) from public.biz_tax_calcs t where t.user_id = me)
  );
end $$;

-- 복원(version 1~3 모두 가능) — 한 트랜잭션. 백업에 해당 키가 없으면 그 데이터는 현재 것을 그대로 둡니다
create or replace function public.biz_import(p_json jsonb)
returns jsonb language plpgsql security invoker set search_path = public as $$
declare me uuid := auth.uid(); n_p int := 0; n_c int := 0; n_e int := 0; n_i int := 0; n_m int := 0; n_f int := 0; n_a int := 0; n_t int := 0;
        r jsonb; has_inv boolean; has_fx boolean; has_as boolean; has_tx boolean;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not public.has_service_access('business') then raise exception 'NO_ACCESS'; end if;
  if p_json is null or p_json->>'app' <> 'datasmith-business' then raise exception 'INVALID_BACKUP'; end if;
  has_inv := p_json ? 'items'; has_fx := p_json ? 'fixed_costs'; has_as := p_json ? 'assets'; has_tx := p_json ? 'tax_calcs';

  if has_inv then
    delete from public.biz_stock_moves where user_id = me;
    delete from public.biz_items where user_id = me;
  else
    create temp table _bz_items on commit drop as select * from public.biz_items where user_id = me;
    create temp table _bz_moves on commit drop as select * from public.biz_stock_moves where user_id = me;
  end if;
  if has_fx then delete from public.biz_fixed_costs where user_id = me;
  else
    create temp table _bz_fx on commit drop as select * from public.biz_fixed_costs where user_id = me;
    delete from public.biz_fixed_costs where user_id = me;   -- 항목(categories)을 교체하려면 먼저 비워야 합니다(복원 후 되돌려 놓음)
  end if;
  if has_as then delete from public.biz_assets where user_id = me;
  else create temp table _bz_as on commit drop as select * from public.biz_assets where user_id = me; end if;
  if has_tx then delete from public.biz_tax_calcs where user_id = me;
  else create temp table _bz_tx on commit drop as select * from public.biz_tax_calcs where user_id = me; end if;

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

  if has_fx then
    for r in select * from jsonb_array_elements(coalesce(p_json->'fixed_costs','[]'::jsonb)) loop
      insert into public.biz_fixed_costs(id, user_id, profile_id, category_id, name, amount, day_of_month, start_date, end_date, active, memo, created_at)
      values ((r->>'id')::uuid, me, (r->>'profile_id')::uuid, (r->>'category_id')::uuid, r->>'name', (r->>'amount')::numeric,
              coalesce((r->>'day_of_month')::int, 1), (r->>'start_date')::date, (r->>'end_date')::date, coalesce((r->>'active')::boolean, true),
              r->>'memo', coalesce((r->>'created_at')::timestamptz, now()));
      n_f := n_f + 1;
    end loop;
  else
    insert into public.biz_fixed_costs select * from _bz_fx f where exists (select 1 from public.biz_categories c where c.id = f.category_id and c.user_id = me);
    get diagnostics n_f = row_count;
  end if;
  if has_as then
    for r in select * from jsonb_array_elements(coalesce(p_json->'assets','[]'::jsonb)) loop
      insert into public.biz_assets(id, user_id, profile_id, name, group_key, purchase_date, cost, life_years, residual, disposed_date, memo, created_at)
      values ((r->>'id')::uuid, me, (r->>'profile_id')::uuid, r->>'name', coalesce(r->>'group_key','furniture'), (r->>'purchase_date')::date,
              (r->>'cost')::numeric, (r->>'life_years')::int, coalesce((r->>'residual')::numeric, 0), (r->>'disposed_date')::date,
              r->>'memo', coalesce((r->>'created_at')::timestamptz, now()));
      n_a := n_a + 1;
    end loop;
  else
    insert into public.biz_assets select * from _bz_as a where exists (select 1 from public.biz_profiles p where p.id = a.profile_id and p.user_id = me);
    get diagnostics n_a = row_count;
  end if;
  if has_tx then
    for r in select * from jsonb_array_elements(coalesce(p_json->'tax_calcs','[]'::jsonb)) loop
      insert into public.biz_tax_calcs(id, user_id, profile_id, kind, label, inputs, result, basis, created_at)
      values ((r->>'id')::uuid, me, (r->>'profile_id')::uuid, r->>'kind', coalesce(r->>'label',''), coalesce(r->'inputs','{}'::jsonb),
              coalesce(r->'result','{}'::jsonb), r->>'basis', coalesce((r->>'created_at')::timestamptz, now()));
      n_t := n_t + 1;
    end loop;
  else
    insert into public.biz_tax_calcs select * from _bz_tx x where exists (select 1 from public.biz_profiles p where p.id = x.profile_id and p.user_id = me);
    get diagnostics n_t = row_count;
  end if;
  return jsonb_build_object('profiles', n_p, 'categories', n_c, 'entries', n_e, 'items', n_i, 'stock_moves', n_m, 'fixed_costs', n_f, 'assets', n_a, 'tax_calcs', n_t);
end $$;

revoke all on function public.biz_export() from public, anon;
revoke all on function public.biz_import(jsonb) from public, anon;
grant execute on function public.biz_export() to authenticated;
grant execute on function public.biz_import(jsonb) to authenticated;
