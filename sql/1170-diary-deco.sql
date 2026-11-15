-- ============================================================
-- [1170] 홈 다이어리 꾸미기(다꾸) — 그날에 붙인 스티커·테이프·도장 (v3.40.0, 2026-11-15 대표 지시)
--   · ds_diary 에 deco(붙인 다꾸 아이템 이름 목록, 최대 4개) 칸을 더합니다. 이미 있는 기분·한 줄은 건드리지 않습니다.
--   · 붙이기는 ds_diary_deco() 로만: 다꾸 분류(dk)이고, 무료이거나 산 아이템만 붙습니다.
--   · 아이템 값표(_ds_ws_cat)는 1148-workshop-catalog.sql(자동 생성, 다꾸 32개 추가)을 먼저 실행합니다.
--   · 이용자 데이터를 바꾸거나 지우지 않습니다(칸 추가 + 함수). 재실행 안전. 되돌리기: 1170-diary-deco-rollback.sql
-- ============================================================
alter table public.ds_diary add column if not exists deco text[];
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'ds_diary_deco_len') then
    alter table public.ds_diary add constraint ds_diary_deco_len check (deco is null or cardinality(deco) <= 4);
  end if;
end $$;

create or replace function public.ds_diary_deco(p_day date, p_keys text[]) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); k text; it jsonb; ks text[] := '{}';
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_day is null or p_day < '2000-01-01' or p_day > current_date + 366 then return jsonb_build_object('ok', false, 'why', 'day'); end if;
  if coalesce(cardinality(p_keys), 0) > 4 then return jsonb_build_object('ok', false, 'why', 'max'); end if;
  foreach k in array coalesce(p_keys, '{}'::text[]) loop
    it := public._ds_ws_it(k);
    if it is null or it->>2 <> 'dk' then return jsonb_build_object('ok', false, 'why', 'item', 'item', k); end if;
    if (it->>0)::int > 0 and not exists (select 1 from public.ds_ws_owned where user_id = me and item = k and qty > 0) then
      return jsonb_build_object('ok', false, 'why', 'own', 'item', k);
    end if;
    ks := ks || k;
  end loop;
  insert into public.ds_diary(user_id, day, deco, updated_at) values (me, p_day, case when cardinality(ks) = 0 then null else ks end, now())
  on conflict (user_id, day) do update set deco = excluded.deco, updated_at = now();
  return jsonb_build_object('ok', true, 'deco', ks);
end $$;
revoke all on function public.ds_diary_deco(date, text[]) from public, anon;
grant execute on function public.ds_diary_deco(date, text[]) to authenticated;
