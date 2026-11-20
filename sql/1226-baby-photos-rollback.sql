-- 1226 되돌리기: 육아 사진 함께 보기를 없앤다(올린 사진 표째 지움 — 이용자 기기의 사진은 그대로).
begin;
drop function if exists public.ds_share_auto_set(text, boolean);
drop function if exists public.ds_share_auto_get();
drop table if exists public.ds_share_auto;   -- 산책 코스 그림의 함께 보기 표시(shared)는 그대로 둠
drop function if exists public.ds_baby_shared_photos(uuid, text[]);
drop table if exists public.ds_baby_photos;
drop function if exists public._ds_baby_photo_ok();
drop function if exists public._ds_baby_photo_ok(uuid);
alter table public.ds_baby_state drop column if exists consent_photo_at;
commit;
