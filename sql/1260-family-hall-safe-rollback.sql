-- 1260 되돌리기 — 새 함수만 지우고 글 쓰기 · 목록 · 지우기를 1259 모양으로 되돌립니다.
-- 더한 칸(card · flags · hidden_* · sens_*)은 이용자 기록이 들어 있을 수 있어 지우지 않습니다(남아도 1259 함수와 함께 문제없이 동작).
-- 1259 모양 함수는 sql/1259-family-hall.sql 의 ds_fam_posts · ds_fam_post_add · ds_fam_post_del 부분을 다시 실행해 되돌립니다.
begin;
drop function if exists public.ds_fam_me(uuid), public.ds_fam_sens_set(uuid, boolean, text), public.ds_fam_post_hide(uuid, text), public.ds_fam_post_unhide(uuid), public.ds_fam_purge_mine(uuid);
drop function if exists public.ds_fam_post_add(uuid, text, text, text[]);
drop function if exists public.ds_fam_post_add2(uuid, text, text, text[], jsonb, text[]);
commit;
-- 이어서: sql/1259-family-hall.sql 의 「글 목록」 · 「글 쓰기」 · 「글 지우기」 함수와 그 grant 줄을 실행합니다.
select '1260 rollback ok' as ok;
