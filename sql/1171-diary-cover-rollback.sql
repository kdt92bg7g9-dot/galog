-- [1171] 되돌리기: 표지 고르기 함수만 지웁니다. 고른 표지 표(ds_diary_prefs)는 이용자 설정이 들어 있을 수 있어 남깁니다(OPERATING_RULES 18).
--   꼭 지워야 하면 먼저 백업: create table public.ds_diary_prefs_bak_1171 as select * from public.ds_diary_prefs;
drop function if exists public.ds_diary_cover(text);
