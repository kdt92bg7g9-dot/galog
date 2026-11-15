-- [1170] 되돌리기: 다꾸 붙이기 함수만 지웁니다.
-- deco 칸은 이용자가 붙인 기록이 들어 있을 수 있으므로 지우지 않습니다(OPERATING_RULES 18). 꼭 지워야 하면 먼저 백업:
--   create table public.ds_diary_deco_bak_1170 as select user_id, day, deco from public.ds_diary where deco is not null;
drop function if exists public.ds_diary_deco(date, text[]);
