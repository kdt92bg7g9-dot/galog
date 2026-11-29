-- 1280 되돌리기: 지운 계정의 기록 묶음을 되살림. 먼저 같은 주소로 다시 가입한 뒤, 아래 :new 자리에 새 계정 번호를 넣어 실행.
-- 로그인 정보 · 알림 · 가족 가계부 구성원 자리(초대 링크로 다시 참여) · 함께 쓰기 연결은 되살리지 않음. 사본은 2026-12-29 에 지워지므로 그 전에만 가능.
begin;
insert into datasmith_pet.user_state (user_id, payload, updated_at)
  select :'new'::uuid, payload, now() from bk_20261129.del1280_pet_state
  on conflict (user_id) do update set payload = excluded.payload, updated_at = now();
insert into datasmith_asset.account_sync_state select (jsonb_populate_record(null::datasmith_asset.account_sync_state, to_jsonb(b) || jsonb_build_object('user_id', :'new'))).* from bk_20261129.del1280_asset_sync b
  on conflict do nothing;
commit;
