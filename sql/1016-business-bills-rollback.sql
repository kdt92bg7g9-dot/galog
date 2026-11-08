-- [1016 롤백] 거래처·미수/미지급·목표 테이블 제거 + 백업/복원 함수를 1014 버전으로, 권한 항목을 1015 버전으로 되돌림
-- ※ 주의: biz_partners / biz_bills / biz_goals 에 저장된 데이터가 모두 삭제됩니다. 먼저 백업 JSON 을 내려받아 두세요.
--   멤버 권한(perms)에 저장된 ar/goal 값은 무시됩니다(다음 권한 저장 시 정리).
drop table if exists public.biz_bills;
drop table if exists public.biz_goals;
drop table if exists public.biz_partners;

create or replace function public.biz_clean_perms(p jsonb)
returns jsonb language plpgsql immutable as $$
declare k text; out jsonb := '{}'::jsonb;
begin
  foreach k in array array['report','entry','inv','fix','asset','tax','cats'] loop
    if p ? k and (p->>k) in ('view','edit') then out := out || jsonb_build_object(k, p->>k); end if;
  end loop;
  return out;
end $$;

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
