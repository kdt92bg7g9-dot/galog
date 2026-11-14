-- ============================================================
-- [1148] Everwalk 선물·목표로 받는 꾸미기 — 함수 1개 추가 (재실행 안전)
--   실행 위치: Supabase SQL Editor (전체 실행) / 선행: 1147(별조각 주머니)
--   · 새 함수 everwalk_wallet_grant(p_item): 로그인한 본인 주머니의 꾸미기 목록에, 아래 「받을 수 있는 것」 목록에 있는 것만 별조각 없이 더합니다.
--     (첫 선물 3가지 중 하나 · 목표를 이루면 받는 10가지). 목록 밖의 것은 더하지 않습니다.
--   · 표·기존 함수·이용자 데이터는 바꾸지 않습니다(목록에 한 줄 더하기만). 되돌리기: 1148-everwalk-wallet-grant-rollback.sql
-- ============================================================
create or replace function public.everwalk_wallet_grant(p_item text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); w public.everwalk_wallet%rowtype;
  ok_items text[] := array['trail_heart','ball_pink','lan_pink',
    'ball_star','trail_duo','trail_leaf','trail_bone','lan_star','lan_dawn','tag_aurora','glow_heart','glow_warm','glow_sun'];
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_item is null or not (p_item = any(ok_items)) then return jsonb_build_object('ok', false, 'why', 'item'); end if;
  select * into w from public.everwalk_wallet where user_id = me for update;
  if not found then return jsonb_build_object('ok', false, 'why', 'none'); end if;
  if not (w.items ? p_item) then
    update public.everwalk_wallet set items = items || to_jsonb(p_item), updated_at = now() where user_id = me returning * into w;
  end if;
  return public._ew_wallet_json(w) || jsonb_build_object('ok', true);
end $$;
revoke all on function public.everwalk_wallet_grant(text) from public, anon;
grant execute on function public.everwalk_wallet_grant(text) to authenticated;
