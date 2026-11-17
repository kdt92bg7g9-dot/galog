-- 1197 되돌리기: 홈 화면 추가 · 즐겨찾기 이름을 다시 세지 않게 하고, Everwalk 평가만 따로 보는 함수를 없앱니다(DATASMITH 집계에서 Everwalk 가 빠져 보이는 것은 그대로). 쌓인 숫자와 평가는 그대로 둡니다.
begin;
create or replace function public.ds_event_hit(p_service text, p_event text)
returns void language plpgsql volatile security definer set search_path = public, pg_temp as $fn$
declare d date := (now() at time zone 'Asia/Seoul')::date;
begin
  if auth.uid() is not null and public.ds_is_excluded_uid(auth.uid()) then return; end if;
  p_service := public.ds_svc_norm(p_service);
  if p_service is null or p_service not in ('asset','pet','cv','business','workout','envelope','community','platform','home','project') then return; end if;
  if p_event is null or p_event not in ('save_ok','save_fail','try_open','try_line','signup_start','first_record','chal7_start','nextday_tap') then return; end if;
  insert into public.ds_event_daily(day, service, event, n) values (d, p_service, p_event, 1)
  on conflict (day, service, event) do update set n = ds_event_daily.n + 1;
  if random() < 0.01 then delete from public.ds_event_daily where day < d - 400; end if;
end $fn$;
drop function if exists public.admin_install_summary(int);
drop function if exists public.everwalk_feedback_summary();
create or replace function public.ds_feedback_summary() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $fn$
declare r jsonb;
begin
  if not public.datasmith_is_super_admin() then raise exception 'NO_PERMISSION'; end if;
  r := public._ds_feedback_summary_scope(false);   -- 되돌린 뒤에도 화면이 열리게 같은 모양으로 둠(Everwalk 평가만 빠져 보임)
  return r;
end $fn$;
commit;
notify pgrst, 'reload schema';
select '1197 rollback ok' as ok;
