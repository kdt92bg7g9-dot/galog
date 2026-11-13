-- 1136 되돌리기 — 코스 그림 함께 보기 함수와 칸을 없앱니다. 코스 그림 자체는 지우지 않습니다(「함께 보기」 표시만 사라집니다).
drop function if exists public.ds_walk_images_shared(text[]);
alter table public.ds_walk_images drop column if exists shared;
notify pgrst, 'reload schema';
