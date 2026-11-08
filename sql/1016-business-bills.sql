-- ============================================================
-- [1016] DATASMITH Business 6단계 — 거래처 · 미수금/미지급금 · 월 목표 (선택 SQL · 재실행 안전)
--   실행 위치: Supabase SQL Editor (전체 실행)
--   실행 순서: 1010 → 1011 → 1013 → 1014 → 1015 → 1016   (앞의 SQL 이 먼저 실행되어 있어야 합니다)
--   필요 여부: Business 의 「거래처」「미수금·미지급금」「월 목표」 기능을 쓰려면 필요 / 안 쓰면 실행하지 않아도 됩니다
--
--   변경 내용
--   · 새 테이블 3개: biz_partners(거래처: 이름·구분·메모만, 연락처 등 개인정보 칸 없음) · biz_bills(미수금/미지급금) · biz_goals(월 목표)
--   · 보안(RLS): 1015 의 멤버 권한 체계 사용 — 새 권한 항목 ar(거래·미수/미지급) · goal(목표). 기존 멤버는 새 항목이 「없음」으로 시작
--   · 기존 함수 확장: biz_clean_perms(새 권한 항목 허용) · biz_export / biz_import (백업 version 4)
--   · 기존 테이블·데이터는 변경 없음
--   · 롤백: 1016-business-bills-rollback.sql (※ 거래처·미수/미지급·목표 데이터가 삭제됩니다)
-- ============================================================

create table if not exists public.biz_partners (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  profile_id uuid not null references public.biz_profiles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  kind text not null default 'customer' check (kind in ('customer','vendor','both')),
  memo text check (memo is null or char_length(memo) <= 200),
  archived boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists biz_partners_profile_idx on public.biz_partners(profile_id);

create table if not exists public.biz_bills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  profile_id uuid not null references public.biz_profiles(id) on delete cascade,
  partner_id uuid references public.biz_partners(id) on delete set null,
  direction text not null check (direction in ('receivable','payable')),
  title text not null check (char_length(title) between 1 and 60),
  amount numeric(18,2) not null check (amount > 0 and amount < 1000000000000),
  paid_amount numeric(18,2) not null default 0 check (paid_amount >= 0),
  issue_date date not null,
  due_date date not null,
  last_paid_date date,
  memo text check (memo is null or char_length(memo) <= 200),
  created_at timestamptz not null default now(),
  check (paid_amount <= amount),
  check (due_date >= issue_date)
);
create index if not exists biz_bills_profile_idx on public.biz_bills(profile_id, due_date);

create table if not exists public.biz_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  profile_id uuid not null references public.biz_profiles(id) on delete cascade,
  period text not null check (period ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  metric text not null check (metric in ('revenue','profit','cost_cap')),
  target numeric(18,2) not null check (target > 0 and target < 1000000000000),
  created_at timestamptz not null default now(),
  unique (profile_id, period, metric)
);

create or replace function public.biz_clean_perms(p jsonb)
returns jsonb language plpgsql immutable as $$
declare k text; out jsonb := '{}'::jsonb;
begin
  foreach k in array array['report','entry','inv','fix','asset','tax','cats','ar','goal'] loop
    if p ? k and (p->>k) in ('view','edit') then out := out || jsonb_build_object(k, p->>k); end if;
  end loop;
  return out;
end $$;

alter table public.biz_partners enable row level security;
alter table public.biz_bills enable row level security;
alter table public.biz_goals enable row level security;
drop policy if exists pt_sel on public.biz_partners;
drop policy if exists pt_ins on public.biz_partners;
drop policy if exists pt_upd on public.biz_partners;
drop policy if exists pt_del on public.biz_partners;
create policy pt_sel on public.biz_partners for select to authenticated using (public.biz_can(profile_id, 'ar', 'view'));
create policy pt_ins on public.biz_partners for insert to authenticated
  with check (public.biz_can(profile_id, 'ar', 'write') and user_id = public.biz_owner_of(profile_id));
create policy pt_upd on public.biz_partners for update to authenticated
  using (public.biz_can(profile_id, 'ar', 'delete') and public.biz_can(profile_id, 'ar', 'view'))
  with check (public.biz_can(profile_id, 'ar', 'write') and user_id = public.biz_owner_of(profile_id));
create policy pt_del on public.biz_partners for delete to authenticated using (public.biz_can(profile_id, 'ar', 'delete'));

drop policy if exists bl_sel on public.biz_bills;
drop policy if exists bl_ins on public.biz_bills;
drop policy if exists bl_upd on public.biz_bills;
drop policy if exists bl_del on public.biz_bills;
create policy bl_sel on public.biz_bills for select to authenticated using (public.biz_can(profile_id, 'ar', 'view'));
create policy bl_ins on public.biz_bills for insert to authenticated
  with check (public.biz_can(profile_id, 'ar', 'write') and user_id = public.biz_owner_of(profile_id)
    and (partner_id is null or exists (select 1 from public.biz_partners x where x.id = partner_id and x.profile_id = biz_bills.profile_id)));
create policy bl_upd on public.biz_bills for update to authenticated
  using (public.biz_can(profile_id, 'ar', 'delete') and public.biz_can(profile_id, 'ar', 'view'))
  with check (public.biz_can(profile_id, 'ar', 'write') and user_id = public.biz_owner_of(profile_id)
    and (partner_id is null or exists (select 1 from public.biz_partners x where x.id = partner_id and x.profile_id = biz_bills.profile_id)));
create policy bl_del on public.biz_bills for delete to authenticated using (public.biz_can(profile_id, 'ar', 'delete'));

drop policy if exists gl_sel on public.biz_goals;
drop policy if exists gl_ins on public.biz_goals;
drop policy if exists gl_upd on public.biz_goals;
drop policy if exists gl_del on public.biz_goals;
create policy gl_sel on public.biz_goals for select to authenticated using (public.biz_can(profile_id, 'goal', 'view') or public.biz_can(profile_id, 'report', 'view'));
create policy gl_ins on public.biz_goals for insert to authenticated
  with check (public.biz_can(profile_id, 'goal', 'write') and user_id = public.biz_owner_of(profile_id));
create policy gl_upd on public.biz_goals for update to authenticated
  using (public.biz_can(profile_id, 'goal', 'delete') and public.biz_can(profile_id, 'goal', 'view'))
  with check (public.biz_can(profile_id, 'goal', 'write') and user_id = public.biz_owner_of(profile_id));
create policy gl_del on public.biz_goals for delete to authenticated using (public.biz_can(profile_id, 'goal', 'delete'));

revoke all on public.biz_partners, public.biz_bills, public.biz_goals from anon, public;
grant select, insert, update, delete on public.biz_partners, public.biz_bills, public.biz_goals to authenticated;

-- 백업(version 4: 거래처·미수/미지급·목표 포함) — 1013 버전을 대체합니다
create or replace function public.biz_export()
returns jsonb language plpgsql stable security invoker set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  return jsonb_build_object(
    'app', 'datasmith-business', 'version', 4,
    'exported_at', to_char(now(), 'YYYY-MM-DD"T"HH24:MI:SS'),
    'profiles',   (select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at), '[]'::jsonb) from public.biz_profiles t where t.user_id = me),
    'categories', (select coalesce(jsonb_agg(to_jsonb(t) order by t.sort, t.created_at), '[]'::jsonb) from public.biz_categories t where t.user_id = me),
    'entries',    (select coalesce(jsonb_agg(to_jsonb(t) order by t.entry_date, t.created_at), '[]'::jsonb) from public.biz_entries t where t.user_id = me),
    'items',      (select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at), '[]'::jsonb) from public.biz_items t where t.user_id = me),
    'stock_moves',(select coalesce(jsonb_agg(to_jsonb(t) order by t.move_date, t.created_at), '[]'::jsonb) from public.biz_stock_moves t where t.user_id = me),
    'fixed_costs',(select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at), '[]'::jsonb) from public.biz_fixed_costs t where t.user_id = me),
    'assets',     (select coalesce(jsonb_agg(to_jsonb(t) order by t.purchase_date, t.created_at), '[]'::jsonb) from public.biz_assets t where t.user_id = me),
    'tax_calcs',  (select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at), '[]'::jsonb) from public.biz_tax_calcs t where t.user_id = me),
    'partners',   (select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at), '[]'::jsonb) from public.biz_partners t where t.user_id = me),
    'bills',      (select coalesce(jsonb_agg(to_jsonb(t) order by t.due_date, t.created_at), '[]'::jsonb) from public.biz_bills t where t.user_id = me),
    'goals',      (select coalesce(jsonb_agg(to_jsonb(t) order by t.period, t.created_at), '[]'::jsonb) from public.biz_goals t where t.user_id = me)
  );
end $$;

-- 복원(version 1~4 모두 가능) — 한 트랜잭션. 백업에 해당 키가 없으면 그 데이터는 현재 것을 그대로 둡니다
create or replace function public.biz_import(p_json jsonb)
returns jsonb language plpgsql security invoker set search_path = public as $$
declare me uuid := auth.uid(); n_p int := 0; n_c int := 0; n_e int := 0; n_i int := 0; n_m int := 0; n_f int := 0; n_a int := 0; n_t int := 0; n_pt int := 0; n_b int := 0; n_g int := 0;
        r jsonb; has_inv boolean; has_fx boolean; has_as boolean; has_tx boolean; has_ar boolean; has_gl boolean;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not public.has_service_access('business') then raise exception 'NO_ACCESS'; end if;
  if p_json is null or p_json->>'app' <> 'datasmith-business' then raise exception 'INVALID_BACKUP'; end if;
  has_inv := p_json ? 'items'; has_fx := p_json ? 'fixed_costs'; has_as := p_json ? 'assets'; has_tx := p_json ? 'tax_calcs'; has_ar := p_json ? 'partners'; has_gl := p_json ? 'goals';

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

  if not has_ar then
    create temp table _bz_pt on commit drop as select * from public.biz_partners where user_id = me;
    create temp table _bz_bl on commit drop as select * from public.biz_bills where user_id = me;
  end if;
  if not has_gl then create temp table _bz_gl on commit drop as select * from public.biz_goals where user_id = me; end if;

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
  if has_ar then
    for r in select * from jsonb_array_elements(coalesce(p_json->'partners','[]'::jsonb)) loop
      insert into public.biz_partners(id, user_id, profile_id, name, kind, memo, archived, created_at)
      values ((r->>'id')::uuid, me, (r->>'profile_id')::uuid, r->>'name', coalesce(r->>'kind','customer'), r->>'memo',
              coalesce((r->>'archived')::boolean, false), coalesce((r->>'created_at')::timestamptz, now()));
      n_pt := n_pt + 1;
    end loop;
    for r in select * from jsonb_array_elements(coalesce(p_json->'bills','[]'::jsonb)) loop
      insert into public.biz_bills(id, user_id, profile_id, partner_id, direction, title, amount, paid_amount, issue_date, due_date, last_paid_date, memo, created_at)
      values ((r->>'id')::uuid, me, (r->>'profile_id')::uuid, (r->>'partner_id')::uuid, r->>'direction', r->>'title', (r->>'amount')::numeric,
              coalesce((r->>'paid_amount')::numeric, 0), (r->>'issue_date')::date, (r->>'due_date')::date, (r->>'last_paid_date')::date,
              r->>'memo', coalesce((r->>'created_at')::timestamptz, now()));
      n_b := n_b + 1;
    end loop;
  else
    insert into public.biz_partners select * from _bz_pt x where exists (select 1 from public.biz_profiles p where p.id = x.profile_id and p.user_id = me);
    get diagnostics n_pt = row_count;
    insert into public.biz_bills select * from _bz_bl x where exists (select 1 from public.biz_profiles p where p.id = x.profile_id and p.user_id = me);
    get diagnostics n_b = row_count;
  end if;
  if has_gl then
    for r in select * from jsonb_array_elements(coalesce(p_json->'goals','[]'::jsonb)) loop
      insert into public.biz_goals(id, user_id, profile_id, period, metric, target, created_at)
      values ((r->>'id')::uuid, me, (r->>'profile_id')::uuid, r->>'period', r->>'metric', (r->>'target')::numeric, coalesce((r->>'created_at')::timestamptz, now()));
      n_g := n_g + 1;
    end loop;
  else
    insert into public.biz_goals select * from _bz_gl x where exists (select 1 from public.biz_profiles p where p.id = x.profile_id and p.user_id = me);
    get diagnostics n_g = row_count;
  end if;
  return jsonb_build_object('profiles', n_p, 'categories', n_c, 'entries', n_e, 'items', n_i, 'stock_moves', n_m, 'fixed_costs', n_f, 'assets', n_a, 'tax_calcs', n_t, 'partners', n_pt, 'bills', n_b, 'goals', n_g);
end $$;

revoke all on function public.biz_export() from public, anon;
revoke all on function public.biz_import(jsonb) from public, anon;
grant execute on function public.biz_export() to authenticated;
grant execute on function public.biz_import(jsonb) to authenticated;
