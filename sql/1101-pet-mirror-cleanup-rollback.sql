-- 1101 되돌리기: 앞으로의 자동 정리만 멈춰요(이미 지워진 행은 bk_20261111 백업에서 확인).
begin;
drop trigger if exists trg_pet_mirror_cleanup on datasmith_pet.user_state;
drop function if exists datasmith_pet.trg_pet_mirror_cleanup();
commit;
select '1101 되돌리기 완료' as result;
