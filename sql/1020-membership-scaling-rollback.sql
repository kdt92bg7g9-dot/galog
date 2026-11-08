-- 1020 되돌리기: master 등급 데이터가 없을 때만 진행합니다. 이어서 sql/1010-business-service.sql 를 다시 실행하면 함수가 이전 규칙으로 돌아갑니다.
do $$
begin
  if exists (select 1 from public.livera_memberships where tier = 'master') or exists (select 1 from public.livera_redeem_codes where tier = 'master') then
    raise exception 'master 등급 회원 또는 코드가 있습니다. 먼저 다른 등급으로 바꾸거나 코드를 삭제한 뒤 다시 실행하세요.';
  end if;
  delete from public.livera_entitlements where service_key = 'workout';
  alter table public.livera_memberships drop constraint if exists livera_memberships_tier_chk;
  alter table public.livera_memberships add constraint livera_memberships_tier_chk check (tier in ('free','plus','premium','elite','business'));
  alter table public.livera_redeem_codes drop constraint if exists livera_redeem_codes_tier_chk;
  alter table public.livera_redeem_codes add constraint livera_redeem_codes_tier_chk check (tier in ('plus','premium','elite','business'));
  alter table public.livera_entitlements drop constraint if exists livera_entitlements_service_chk;
  alter table public.livera_entitlements add constraint livera_entitlements_service_chk check (service_key in ('livfolio','moapet','resume','business'));
end $$;
drop function if exists public.tier_info();
drop function if exists public.tier_slots(text);
drop function if exists public.counted_services();
drop table if exists public.livera_services;
-- ↑ 실행 후 반드시 sql/1010-business-service.sql 를 다시 실행하세요(함수 복원).
