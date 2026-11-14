-- [1147 되돌리기] Everwalk 별조각 주머니 — 주의: 모은 별조각·산 꾸미기 기록이 함께 지워집니다.
drop function if exists public.everwalk_wallet_equip(jsonb);
drop function if exists public.everwalk_wallet_buy(text, integer);
drop function if exists public.everwalk_wallet_earn(integer);
drop function if exists public.everwalk_wallet_get(jsonb);
drop function if exists public._ew_wallet_json(public.everwalk_wallet);
drop table if exists public.everwalk_wallet;
