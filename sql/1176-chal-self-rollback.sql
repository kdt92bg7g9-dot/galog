-- [1176] 되돌리기 — 「나를 넘기」 함수를 없애고, 그 도전 줄(metric 이 있는 줄)은 그대로 둔 채 칸만 남깁니다.
-- 칸까지 지우려면 아래 주석을 풀되, 먼저 백업합니다(select * into backup_YYYYMMDD.ds_chal_self from public.ds_chal where metric is not null;).
drop function if exists public.ds_chal_self_join(text, text);
drop function if exists public.ds_chal_self();
drop function if exists public._ds_chal_self_val(uuid, text, text, date, date);
drop function if exists public._ds_chal_self_suggest(uuid);
-- delete from public.ds_chal where metric is not null;
-- alter table public.ds_chal drop column if exists metric, drop column if exists svc, drop column if exists target, drop column if exists win, drop column if exists base;
