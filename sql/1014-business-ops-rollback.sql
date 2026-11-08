-- [1014 롤백] 고정비·자산·세금 계산 테이블 제거 + 백업/복원 함수를 1013 버전으로 되돌림
-- ※ 주의: biz_fixed_costs / biz_assets / biz_tax_calcs 에 저장된 데이터가 모두 삭제됩니다. (사업장·항목·기록·재고는 그대로)
--   삭제 전에 Business 설정의 「백업 JSON 다운로드」로 먼저 내려받아 두세요.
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

drop table if exists public.biz_tax_calcs;
drop table if exists public.biz_assets;
drop table if exists public.biz_fixed_costs;
