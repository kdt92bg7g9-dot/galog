-- ============================================================
-- [1148 되돌리기] 공방 — 함수를 지우고, 공방 표 4개는 먼저 _bk_ 표로 복사해 둔 뒤 지웁니다.
--   · 크레딧 장부에 이미 쓰인 「spend_ws」「spend_ws_gift」 줄은 지우지 않습니다(장부는 고치지 않는 원칙). 그래서 장부 종류 목록도 그대로 둡니다.
--   · 다시 살리려면 1148-workshop-catalog.sql → 1148-workshop.sql 을 다시 실행하고, _bk_ 표에서 되옮깁니다.
-- ============================================================
do $$ declare s text := to_char(now(), 'YYYYMMDD_HH24MI'); begin
  if to_regclass('public.ds_ws_profile') is not null then execute format('create table public._bk_ds_ws_profile_%s as table public.ds_ws_profile', s); end if;
  if to_regclass('public.ds_ws_owned') is not null then execute format('create table public._bk_ds_ws_owned_%s as table public.ds_ws_owned', s); end if;
  if to_regclass('public.ds_ws_guestbook') is not null then execute format('create table public._bk_ds_ws_guestbook_%s as table public.ds_ws_guestbook', s); end if;
  if to_regclass('public.ds_ws_gifts') is not null then execute format('create table public._bk_ds_ws_gifts_%s as table public.ds_ws_gifts', s); end if;
end $$;
drop function if exists public.ds_ws_me(), public.ds_ws_mode(text), public.ds_ws_save(jsonb, jsonb, jsonb), public.ds_ws_buy(text, integer), public.ds_ws_view(uuid),
  public.ds_ws_explore(integer), public.ds_ws_by_nicks(text[]), public.ds_ws_guest_add(uuid, text), public.ds_ws_guest_del(bigint), public.ds_ws_gift(uuid, text, text),
  public.ds_ws_gift_seen(bigint[]), public.ds_ws_admin_claim(), public._ds_ws_it(text), public._ds_ws_avkey(text, text), public._ds_ws_cap(uuid, text, boolean),
  public._ds_ws_notify(uuid, text, text, text, text), public._ds_ws_who(uuid), public._ds_ws_cat();
drop table if exists public.ds_ws_gifts, public.ds_ws_guestbook, public.ds_ws_owned, public.ds_ws_profile;
