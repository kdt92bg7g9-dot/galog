-- 1046 되돌리기 — 주문 기록(livera_orders)이 하나라도 있으면 데이터 보호를 위해 중단합니다.
do $$ begin
  if to_regclass('public.livera_orders') is not null and exists (select 1 from public.livera_orders) then
    raise exception '주문 기록이 있어 되돌리지 않습니다. 먼저 기록을 백업·정리하세요.';
  end if;
end $$;
drop function if exists public.payment_apply_event(text, text, uuid, text, int, text, jsonb);
drop function if exists public.livera_grant_paid(uuid, text, text[], text);
drop function if exists public.create_order(text, text, text[]);
drop function if exists public.my_orders();
drop function if exists public.plan_prices_get();
drop function if exists public.payments_enabled();
drop function if exists public.admin_payments_set_enabled(boolean);
drop function if exists public.admin_payment_provider_set(text);
drop function if exists public.admin_price_set(text, text, int, boolean);
drop function if exists public.admin_payment_overview();
drop function if exists public.livera_mask_email_safe(text);
drop table if exists public.livera_payment_events;
drop table if exists public.livera_orders;
drop table if exists public.livera_plan_prices;
drop table if exists public.livera_payment_config;
