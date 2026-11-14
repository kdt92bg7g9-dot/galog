-- [1151] 되돌리기 — 기록 보상 함수를 없애고, 센 횟수 표는 _bk_ 표로 옮겨 둔 뒤 지웁니다.
--   이미 지급된 크레딧(장부 earn_record·earn_combo·earn_breadth)은 이용자 기록이라 지우지 않으므로 장부 종류 조건도 그대로 둡니다.
create table if not exists public._bk_1151_rec_progress as select * from public.ds_rec_progress;
create table if not exists public._bk_1151_rec_days as select * from public.ds_rec_days;
drop function if exists public.ds_rec_add(text);
drop function if exists public.ds_rec_state();
drop function if exists public.admin_rec_settings_set(jsonb);
drop function if exists public.admin_rec_settings_get();
drop function if exists public._ds_rec_name(text);
drop table if exists public.ds_rec_progress;
drop table if exists public.ds_rec_days;
notify pgrst, 'reload schema';
