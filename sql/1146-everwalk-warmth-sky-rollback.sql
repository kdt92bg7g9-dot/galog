-- [1146 되돌리기] Everwalk 온기 · 모두의 하늘 · 마음 등불 · Everwalk 알림
-- 주의: 쌓인 온기·하늘 기록·등불·하트가 함께 지워집니다. 이미 만들어진 알림(datasmith_notifications)은 그대로 둡니다.
drop trigger if exists everwalk_gifts_notify on public.everwalk_gifts;
drop trigger if exists everwalk_friends_notify on public.everwalk_friends;
drop function if exists public._ew_trg_gift();
drop function if exists public._ew_trg_friend();
drop function if exists public.everwalk_due_notifications();
drop function if exists public._ew_notify(uuid, text, text, text, text);
drop function if exists public.everwalk_lantern_mark(uuid, text);
drop function if exists public.everwalk_lanterns_recent(integer);
drop function if exists public.everwalk_lantern_add(text, text);
drop function if exists public.everwalk_sky_today();
drop function if exists public.everwalk_warm_get();
drop function if exists public.everwalk_warm_add(integer, integer);
drop function if exists public._ew_sky_json(date);
drop function if exists public._ew_sky_goal();
drop function if exists public._ew_today();
drop table if exists public.everwalk_lantern_marks;
drop table if exists public.everwalk_lanterns;
drop table if exists public.everwalk_sky;
drop table if exists public.everwalk_warmth;
delete from public.datasmith_notif_events where service = 'pet' and event_key in ('everwalk.friend', 'everwalk.gift', 'everwalk.sky', 'everwalk.miss');
do $$
declare d text;
begin
  if to_regprocedure('public.ds_export_complete()') is null then return; end if;
  select pg_get_functiondef('public.ds_export_complete()'::regprocedure) into d;
  if position('''public.everwalk_sky'',' in d) > 0 then execute replace(d, '''public.everwalk_sky'',', ''); end if;
end $$;
