-- 1192 되돌리기: 계획서 서버 잠금을 풉니다(기록은 처음부터 바뀌지 않았으므로 되돌릴 데이터 없음)
drop policy if exists ds_proj_plan_lock on public.ds_proj;
drop policy if exists ds_proj_items_plan_lock on public.ds_proj_items;
drop function if exists public.ds_proj_allowed();
