-- [1175] 되돌리기 — PROJECT 표·함수를 없앱니다.
-- 주의: 프로젝트 기록도 함께 사라집니다. 운영에 적용한 뒤라면 먼저 백업(select * into backup_YYYYMMDD.ds_proj ...)을 만들고 실행합니다(OPERATING_RULES 18).
drop trigger if exists ds_proj_items_guard on public.ds_proj_items;
drop trigger if exists ds_proj_guard on public.ds_proj;
drop table if exists public.ds_proj_items;
drop table if exists public.ds_proj;
drop function if exists public._ds_proj_guard();
drop function if exists public._ds_proj_item_guard();
