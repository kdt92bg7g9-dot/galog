-- ============================================================
-- [1171] 홈 다이어리 표지(테두리) — 상점에서 받는 다이어리 표지 12가지, 고른 표지 저장 (v3.41.0, 2026-11-15 대표 지시)
--   · 값표(_ds_ws_cat)에 표지 12가지(dk_cover_*, 무료 2)를 더합니다(1148-workshop-catalog.sql 전체 재실행과 결과가 같음).
--   · ds_diary_prefs: 이용자가 고른 표지 하나. 고르기는 ds_diary_cover() 로만(표지이고, 무료이거나 산 것만).
--   · ds_diary_deco(): 표지는 스티커 자리에 붙지 않게 막습니다(나머지는 1170 과 같음).
--   · 이용자 데이터를 바꾸거나 지우지 않습니다. 재실행 안전. 되돌리기: 1171-diary-cover-rollback.sql
-- ============================================================
do $do$ declare j jsonb := public._ds_ws_cat() || '{"dk_cover_basic":[0,0,"dk",0,0],"dk_cover_kraft":[0,0,"dk",0,0],"dk_cover_navy":[300,0,"dk",0,0],"dk_cover_wine":[300,0,"dk",0,0],"dk_cover_dot":[400,0,"dk",0,0],"dk_cover_check":[400,0,"dk",0,0],"dk_cover_stripe":[400,0,"dk",0,0],"dk_cover_mint":[400,0,"dk",0,0],"dk_cover_night":[500,0,"dk",0,0],"dk_cover_flower":[500,0,"dk",0,0],"dk_cover_denim":[500,0,"dk",0,0],"dk_cover_violet":[600,0,"dk",0,0]}'::jsonb; begin
  execute format('create or replace function public._ds_ws_cat() returns jsonb language sql immutable set search_path = public, pg_temp as %L', 'select ' || quote_literal(j::text) || '::jsonb');
end $do$;
revoke all on function public._ds_ws_cat() from public, anon, authenticated;

create table if not exists public.ds_diary_prefs (
  user_id uuid primary key references auth.users(id) on delete cascade,
  cover text check (cover is null or cover like 'dk_cover_%'),
  updated_at timestamptz not null default now()
);
alter table public.ds_diary_prefs enable row level security;
drop policy if exists ds_diary_prefs_own on public.ds_diary_prefs;
create policy ds_diary_prefs_own on public.ds_diary_prefs for select to authenticated using (user_id = auth.uid());
revoke all on public.ds_diary_prefs from anon, authenticated;
grant select on public.ds_diary_prefs to authenticated;

create or replace function public.ds_diary_cover(p_key text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); it jsonb;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_key is not null then
    it := public._ds_ws_it(p_key);
    if it is null or p_key not like 'dk_cover_%' then return jsonb_build_object('ok', false, 'why', 'item'); end if;
    if (it->>0)::int > 0 and not exists (select 1 from public.ds_ws_owned where user_id = me and item = p_key and qty > 0) then return jsonb_build_object('ok', false, 'why', 'own'); end if;
  end if;
  insert into public.ds_diary_prefs(user_id, cover, updated_at) values (me, p_key, now())
  on conflict (user_id) do update set cover = excluded.cover, updated_at = now();
  return jsonb_build_object('ok', true, 'cover', p_key);
end $$;
revoke all on function public.ds_diary_cover(text) from public, anon;
grant execute on function public.ds_diary_cover(text) to authenticated;

create or replace function public.ds_diary_deco(p_day date, p_keys text[]) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); k text; it jsonb; ks text[] := '{}';
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_day is null or p_day < '2000-01-01' or p_day > current_date + 366 then return jsonb_build_object('ok', false, 'why', 'day'); end if;
  if coalesce(cardinality(p_keys), 0) > 4 then return jsonb_build_object('ok', false, 'why', 'max'); end if;
  foreach k in array coalesce(p_keys, '{}'::text[]) loop
    it := public._ds_ws_it(k);
    if it is null or it->>2 <> 'dk' or k like 'dk_cover_%' then return jsonb_build_object('ok', false, 'why', 'item', 'item', k); end if;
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
