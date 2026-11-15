-- [1173] 되돌리기: 챌린지 함수만 지웁니다. ds_chal 표와 받은 크레딧·칭호는 이용자 기록이라 남깁니다(OPERATING_RULES 18).
--   표를 꼭 지워야 하면 먼저 백업: create table public.ds_chal_bak_1173 as select * from public.ds_chal;
drop function if exists public.ds_chal_list();
drop function if exists public.ds_chal_join(text);
drop function if exists public.ds_chal_quit(text);
-- 크레딧 종류 'earn_chal' 은 이미 지급된 기록이 있을 수 있어 그대로 둡니다.
