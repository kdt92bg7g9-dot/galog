-- 1111 되돌리기 (색 이름 칸만 지웁니다. 운동 기록·닉네임은 그대로)
drop function if exists public.wk_colors(text[]);
drop function if exists public.wk_color_set(text);
alter table public.wk_community drop constraint if exists wk_community_name_color_chk;
alter table public.wk_community drop column if exists name_color;
select '1111 rollback ok' as ok;
