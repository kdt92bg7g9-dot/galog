-- 1222 되돌리기: 공간에 올린 일정 · 물건 사본 표를 지움(원래 일정 · 물건 기록은 그대로). 지우기 전에 필요하면 백업:
--   create table public.ds_space_share_bak_1222 as select * from public.ds_space_share;
drop table if exists public.ds_space_share;
select '1222 rollback ok' as ok;
