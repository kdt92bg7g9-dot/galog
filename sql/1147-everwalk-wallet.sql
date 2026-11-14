-- ============================================================
-- [1147] Everwalk 별조각 주머니 — 미니게임으로 모은 별조각 · 산 꾸미기 · 쓰는 중인 꾸미기 (재실행 안전)
--   실행 위치: Supabase SQL Editor (전체 실행) / 선행: 1141(Everwalk 프로필)
--   · 별조각은 놀이로만 모읍니다. 돈으로 사거나 돈으로 바꾸는 기능은 없습니다(결제 없음).
--   · 새 표 everwalk_wallet (RLS 켬, 직접 읽기·쓰기 없음 — 아래 함수로만): 별조각 수, 산 꾸미기 목록, 쓰는 중인 꾸미기, 그날 모은 수
--   · 새 함수(로그인 필요, 본인 줄만): everwalk_wallet_get(p_init) · everwalk_wallet_earn(p_n) · everwalk_wallet_buy(p_item, p_price) · everwalk_wallet_equip(p_equip)
--     - 처음 부를 때 이 기기에 모아 둔 것(p_init)을 한 번 옮겨 받습니다(별조각 5000·꾸미기 80개까지)
--     - 한 번에 40개, 하루 400개까지 모을 수 있습니다
--   · 이용자 데이터(everwalk_profiles 등)는 바꾸지 않습니다. 되돌리기: 1147-everwalk-wallet-rollback.sql
-- ============================================================
create table if not exists public.everwalk_wallet (
  user_id uuid primary key references auth.users(id) on delete cascade,
  stars integer not null default 0 check (stars >= 0),
  items jsonb not null default '[]'::jsonb,
  equip jsonb not null default '{}'::jsonb,
  day date,
  day_n integer not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.everwalk_wallet enable row level security;
revoke all on public.everwalk_wallet from anon, authenticated;

create or replace function public._ew_wallet_json(w public.everwalk_wallet) returns jsonb language sql immutable as $$
  select jsonb_build_object('stars', w.stars, 'items', w.items, 'equip', w.equip)
$$;

create or replace function public.everwalk_wallet_get(p_init jsonb default null) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); w public.everwalk_wallet%rowtype; its jsonb := '[]'::jsonb; st int := 0;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not exists (select 1 from public.everwalk_profiles where user_id = me) then return null; end if;
  select * into w from public.everwalk_wallet where user_id = me;
  if not found then
    if p_init is not null and jsonb_typeof(p_init) = 'object' then
      begin st := least(greatest(coalesce((p_init->>'stars')::int, 0), 0), 5000); exception when others then st := 0; end;
      if jsonb_typeof(p_init->'items') = 'array' then
        select coalesce(jsonb_agg(distinct x), '[]'::jsonb) into its from (select x from jsonb_array_elements_text(p_init->'items') x where x ~ '^[a-z0-9_]{2,24}$' limit 80) q;
      end if;
    end if;
    insert into public.everwalk_wallet(user_id, stars, items) values (me, st, its) on conflict (user_id) do nothing;
    select * into w from public.everwalk_wallet where user_id = me;
  end if;
  return public._ew_wallet_json(w);
end $$;

create or replace function public.everwalk_wallet_earn(p_n integer) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); w public.everwalk_wallet%rowtype; td date := (now() at time zone 'Asia/Seoul')::date; n int := least(greatest(coalesce(p_n, 0), 0), 40);
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into w from public.everwalk_wallet where user_id = me for update;
  if not found then return null; end if;
  if w.day is distinct from td then w.day_n := 0; end if;
  n := least(n, greatest(400 - w.day_n, 0));
  update public.everwalk_wallet set stars = stars + n, day = td, day_n = w.day_n + n, updated_at = now() where user_id = me returning * into w;
  return public._ew_wallet_json(w) || jsonb_build_object('added', n);
end $$;

create or replace function public.everwalk_wallet_buy(p_item text, p_price integer) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); w public.everwalk_wallet%rowtype;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_item is null or p_item !~ '^[a-z0-9_]{2,24}$' or p_price is null or p_price < 10 or p_price > 5000 then return jsonb_build_object('ok', false, 'why', 'item'); end if;
  select * into w from public.everwalk_wallet where user_id = me for update;
  if not found then return jsonb_build_object('ok', false, 'why', 'none'); end if;
  if w.items ? p_item then return public._ew_wallet_json(w) || jsonb_build_object('ok', true); end if;
  if w.stars < p_price then return jsonb_build_object('ok', false, 'why', 'stars'); end if;
  if jsonb_array_length(w.items) >= 200 then return jsonb_build_object('ok', false, 'why', 'item'); end if;
  update public.everwalk_wallet set stars = stars - p_price, items = items || to_jsonb(p_item), updated_at = now() where user_id = me returning * into w;
  return public._ew_wallet_json(w) || jsonb_build_object('ok', true);
end $$;

create or replace function public.everwalk_wallet_equip(p_equip jsonb) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_equip is null or jsonb_typeof(p_equip) <> 'object' or length(p_equip::text) > 400 then return; end if;
  update public.everwalk_wallet set equip = p_equip, updated_at = now() where user_id = me;
end $$;

revoke all on function public._ew_wallet_json(public.everwalk_wallet) from public, anon, authenticated;
revoke all on function public.everwalk_wallet_get(jsonb), public.everwalk_wallet_earn(integer), public.everwalk_wallet_buy(text, integer), public.everwalk_wallet_equip(jsonb) from public, anon;
grant execute on function public.everwalk_wallet_get(jsonb), public.everwalk_wallet_earn(integer), public.everwalk_wallet_buy(text, integer), public.everwalk_wallet_equip(jsonb) to authenticated;
