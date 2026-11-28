-- 1265 되돌리기: 백업(bk_20261129)에서 다시 넣음. 백업은 2026-12-29 에 사본째 지움 — 그 뒤에는 되돌릴 수 없음.
insert into public.everwalk_profiles      select * from bk_20261129.everwalk_profiles      on conflict do nothing;
insert into public.everwalk_lanterns      select * from bk_20261129.everwalk_lanterns      on conflict do nothing;
insert into public.everwalk_lantern_marks select * from bk_20261129.everwalk_lantern_marks on conflict do nothing;
insert into public.everwalk_rank          select * from bk_20261129.everwalk_rank          on conflict do nothing;
insert into public.everwalk_seen          select * from bk_20261129.everwalk_seen          on conflict do nothing;
insert into public.everwalk_tailstar      select * from bk_20261129.everwalk_tailstar      on conflict do nothing;
insert into public.everwalk_wallet        select * from bk_20261129.everwalk_wallet        on conflict do nothing;
insert into public.everwalk_warmth        select * from bk_20261129.everwalk_warmth        on conflict do nothing;
insert into public.everwalk_friends       select * from bk_20261129.everwalk_friends       on conflict do nothing;
insert into public.everwalk_gifts         select * from bk_20261129.everwalk_gifts         on conflict do nothing;
insert into public.everwalk_ts_daily      select * from bk_20261129.everwalk_ts_daily      on conflict do nothing;
insert into public.everwalk_ts_guard      select * from bk_20261129.everwalk_ts_guard      on conflict do nothing;
insert into public.ds_feedback            select * from bk_20261129.ds_feedback_everwalk   on conflict do nothing;
