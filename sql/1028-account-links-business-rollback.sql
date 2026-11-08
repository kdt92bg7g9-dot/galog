-- [1028 롤백] Business 연동 트리거·함수 삭제 — 데이터 그대로. (1027 의 동기화 함수는 Business 분기가 없는 버전으로 되돌리려면 1027 을 다시 실행)
drop trigger if exists ds_new_biz_sync on public.biz_profiles;
drop function if exists public._ds_trg_new_biz();
drop function if exists public._ds_sync_biz(uuid, uuid, boolean, jsonb);
-- 동기화 트리거가 Business 를 더 이상 처리하지 않도록 되돌림(1027 상태)
create or replace function public._ds_trg_share() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(current_setting('ds.nosync', true), '') = '1' then return new; end if;
  if new.service_key in ('livfolio','moapet') then perform public._ds_sync_service(new.link_id, new.service_key); end if;
  return new;
end $$;
