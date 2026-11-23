-- 되돌리기: 심사용 계정의 예시 기록만 지웁니다(다른 계정은 건드리지 않음).
delete from datasmith_asset.account_sync_state where user_id='785ef37d-5e6c-4d04-873b-ad058c9ffa34';
delete from datasmith_pet.user_state where user_id='785ef37d-5e6c-4d04-873b-ad058c9ffa34';
