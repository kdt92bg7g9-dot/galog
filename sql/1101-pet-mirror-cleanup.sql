-- 1101 이용자가 앱에서 지운 반려동물이 서버의 가족 연결용 표(datasmith_pet.pets)에 남는 문제 정리 (되돌리기: 1101-pet-mirror-cleanup-rollback.sql)
-- · 원인: 그 표는 가족 연결 때 앱 저장값을 한 번 복사해 둔 표라, 앱에서 지워도 따라서 지워지지 않았어요.
-- · 앞으로: 앱 저장값이 저장될 때 그 계정 표에서 앱에는 없는 아이를 지워요. 지우지 않는 경우: (1) 함께 돌보는 보호자가 연결돼 있을 때 (2) 앱 저장값에 아이가 하나도 없거나 형식이 이상할 때. 실패해도 저장은 막지 않고 알림 실패 기록에 남겨요.
-- · 지금 쌓여 있는 것은 한 번 정리하지 않아요(현재 운영·스테이징에 해당하는 행 없음). 이용자가 지운 정보를 지우는 것이라 백업 표 bk_20261111 에 복사본이 있어요.
begin;
do $chk$ begin
  if to_regclass('datasmith_pet.pets') is null or to_regclass('datasmith_pet.user_state') is null then raise exception '먼저 Pet 표가 필요합니다.'; end if;
  if to_regclass('datasmith_pet.pet_members') is null then raise exception '먼저 pet_members 가 필요합니다.'; end if;
end $chk$;

create or replace function datasmith_pet.trg_pet_mirror_cleanup()
returns trigger language plpgsql security definer set search_path = datasmith_pet, public, pg_temp as $f$
begin
  begin
    if jsonb_typeof(new.payload -> 'pets') = 'array' and jsonb_array_length(new.payload -> 'pets') > 0 then
      delete from datasmith_pet.pets p
       where p.owner_id = new.user_id
         and not exists (select 1 from jsonb_array_elements(new.payload -> 'pets') e(v) where lower(btrim(coalesce(e.v ->> 'name', ''))) = lower(btrim(p.name)))
         and not exists (select 1 from datasmith_pet.pet_members m where m.pet_id = p.id and m.user_id <> p.owner_id);
    end if;
  exception when others then
    begin perform public._ds_notify_fail('pet_mirror_cleanup', sqlerrm); exception when others then null; end;
  end;
  return null;
end $f$;
revoke all on function datasmith_pet.trg_pet_mirror_cleanup() from public, anon, authenticated;

drop trigger if exists trg_pet_mirror_cleanup on datasmith_pet.user_state;
create trigger trg_pet_mirror_cleanup after update of payload on datasmith_pet.user_state
  for each row when (old.payload is distinct from new.payload) execute function datasmith_pet.trg_pet_mirror_cleanup();
commit;
select '완료: 1101 Pet 삭제 반영(가족 연결 표 정리)' as result;
