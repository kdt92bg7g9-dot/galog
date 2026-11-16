-- [1178] 되돌리기: 1174 의 engage_due_notifications 로(sql/1174-chal-evening.sql 의 함수 부분 다시 실행),
-- ds_event_hit 는 아래로, admin_funnel_summary 는 지웁니다. 이미 센 숫자(ds_event_daily)·보낸 알림은 그대로 둡니다.
create or replace function public.ds_event_hit(p_service text, p_event text)
returns void language plpgsql security definer set search_path to 'public', 'pg_temp' as $function$
declare d date := (now() at time zone 'Asia/Seoul')::date;
begin
  if auth.uid() is not null and public.ds_is_excluded_uid(auth.uid()) then return; end if;
  p_service := public.ds_svc_norm(p_service);
  if p_service is null or p_service not in ('asset','pet','cv','business','workout','envelope','community','platform','home') then return; end if;
  if p_event is null or p_event not in ('save_ok','save_fail') then return; end if;
  insert into public.ds_event_daily(day, service, event, n) values (d, p_service, p_event, 1)
  on conflict (day, service, event) do update set n = ds_event_daily.n + 1;
  if random() < 0.01 then delete from public.ds_event_daily where day < d - 400; end if;
end $function$;
drop function if exists public.admin_funnel_summary(int);
do $$ begin delete from public.datasmith_notif_events where service = 'os' and event_key = 'engage.next'; exception when others then null; end $$;
