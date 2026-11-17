-- 1199 되돌리기: 순위표 함수와 표를 지웁니다(순위표에 올린 이름 · 거리만 사라지고, 게임 진행 · 다른 기록은 그대로).
begin;
drop function if exists public.everwalk_rank_submit(integer, text, text);
drop function if exists public.everwalk_rank_remove();
drop function if exists public.everwalk_rank_top();
drop table if exists public.everwalk_rank;
commit;
notify pgrst, 'reload schema';
