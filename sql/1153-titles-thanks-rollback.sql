-- [1153] 되돌리기 — 칭호·고마움 함수를 없애고, 얻은 칭호·고마움 기록은 _bk_ 표로 옮겨 둔 뒤 지웁니다. 대표 칭호 칸(title)은 남깁니다.
-- _ds_ws_social 은 sql/1152-workshop-social.sql 의 판으로 다시 실행해 되돌립니다.
create table if not exists public._bk_1153_titles_owned as select * from public.ds_titles_owned;
create table if not exists public._bk_1153_ws_thanks as select * from public.ds_ws_thanks;
drop function if exists public.ds_titles_sync();
drop function if exists public.ds_titles_pick(text);
drop function if exists public.ds_titles_of(uuid);
drop function if exists public.ds_ws_visitors();
drop function if exists public.ds_ws_thank(text, text);
drop function if exists public._ds_title_stats(uuid);
drop function if exists public._ds_title_cat();
drop table if exists public.ds_titles_owned;
drop table if exists public.ds_ws_thanks;
notify pgrst, 'reload schema';
