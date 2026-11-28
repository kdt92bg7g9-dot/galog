-- 1269 되돌리기: 함수와 표를 없앰. 표에 올라온 프로필 사진도 함께 사라지므로, 실행 전 건수를 확인하고
-- 사진이 있으면 bk_YYYYMMDD 사본을 먼저 만든다(create schema bk_…; create table bk_….ds_me_avatar as select * from public.ds_me_avatar;).
drop function if exists public.ds_me_avatar_del();
drop function if exists public.ds_me_avatar_set(text);
drop function if exists public.ds_me_avatars();
drop function if exists public._ds_me_avatar_open();
drop table if exists public.ds_me_avatar;
