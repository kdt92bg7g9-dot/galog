-- 1263 되돌리기: 백업에서 다시 넣음
insert into public.ds_parent_state select * from bk_20261128.ds_parent_state on conflict do nothing;
