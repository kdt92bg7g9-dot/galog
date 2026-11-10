-- 1068 계정당 재방문·체류 시간 (되돌리기: 1068-usage-time-rollback.sql)
-- · 무엇을: 로그인한 이용자가 서비스 화면을 「실제로 보고 있던 시간」을 (계정·서비스·날짜)별 초 단위 합계로만 저장해요.
--   화면을 보고 있고 최근 1분 안에 터치·클릭·스크롤·입력이 있을 때만 재요. 입력 내용·화면 내용은 저장하지 않아요.
-- · 누가 보나: 본인 데이터로 자동 삭제(계정 삭제 시)되고, 통계는 최고관리자만 합계·평균으로 봐요(개인별 목록 없음).
-- · 보관: 180일. 통합 백업 JSON 에는 본인 행이 함께 들어가요.
-- · 다시 실행해도 안전해요.
begin;
create table if not exists public.ds_dwell_days (
  user_id uuid not null references auth.users(id) on delete cascade,
  service text not null check (service in ('asset','pet','cv','business','workout','cnc')),
  day date not null,
  secs int not null default 0,
  primary key (user_id, service, day)
);
create index if not exists ds_dwell_days_service_day on public.ds_dwell_days (service, day);
alter table public.ds_dwell_days enable row level security;
drop policy if exists ds_dwell_own on public.ds_dwell_days;
create policy ds_dwell_own on public.ds_dwell_days for select to authenticated using (user_id = auth.uid());

create or replace function public.ds_dwell_add(p_service text, p_secs int)
returns void language plpgsql volatile security definer set search_path = public, pg_temp as $fn$
declare me uuid := auth.uid(); today date := (now() at time zone 'Asia/Seoul')::date; s int := greatest(0, least(coalesce(p_secs, 0), 180));
begin
  if me is null then return; end if;
  if p_service not in ('asset','pet','cv','business','workout','cnc') then return; end if;
  insert into public.ds_dwell_days(user_id, service, day, secs) values (me, p_service, today, s)
  on conflict (user_id, service, day) do update set secs = least(public.ds_dwell_days.secs + s, 14400);
  if random() < 0.02 then delete from public.ds_dwell_days where user_id = me and day < today - 180; end if;
end $fn$;
revoke all on function public.ds_dwell_add(text, int) from public, anon;
grant execute on function public.ds_dwell_add(text, int) to authenticated;

-- 최고관리자: 계정당 재방문·체류 시간 요약 (합계·평균만, 개인 목록 없음)
create or replace function public.admin_usage_summary(p_days int default 30)
returns json language plpgsql stable security definer set search_path = public, auth, pg_temp as $fn$
declare n int := greatest(7, least(coalesce(p_days, 30), 90)); t0 date := (now() at time zone 'Asia/Seoul')::date - (greatest(7, least(coalesce(p_days, 30), 90)) - 1);
        res json;
begin
  if not public.livera_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  with d as (   -- 이용한 날: 기록을 남긴 날 + 화면을 본 날
    select user_id, service, day from public.ds_engage_days where day >= t0
    union select user_id, service, day from public.ds_dwell_days where day >= t0
  ), dw as (select user_id, service, day, secs from public.ds_dwell_days where day >= t0),
  per as (      -- 서비스별 계정 단위
    select service, user_id, count(*) as days from d group by service, user_id
  ), per_all as (
    select 'all'::text as service, user_id, count(distinct day) as days from d group by user_id
  ), u as (select * from per union all select * from per_all),
  s as (
    select service, count(*)::int as accounts, count(*) filter (where days >= 2)::int as back2, count(*) filter (where days >= 4)::int as back4,
           round(avg(days)::numeric, 2) as avg_days from u group by service
  ), t as (
    select service, count(distinct user_id)::int as t_accounts, count(*)::int as t_days, coalesce(sum(secs), 0)::bigint as t_secs,
           count(*) filter (where secs < 60)::int as b0, count(*) filter (where secs >= 60 and secs < 300)::int as b1,
           count(*) filter (where secs >= 300 and secs < 900)::int as b2, count(*) filter (where secs >= 900)::int as b3
      from dw group by service
  ), ta as (
    select 'all'::text as service, count(distinct user_id)::int as t_accounts, count(*)::int as t_days, coalesce(sum(secs), 0)::bigint as t_secs,
           count(*) filter (where secs < 60)::int as b0, count(*) filter (where secs >= 60 and secs < 300)::int as b1,
           count(*) filter (where secs >= 300 and secs < 900)::int as b2, count(*) filter (where secs >= 900)::int as b3
      from (select user_id, day, sum(secs) as secs from dw group by user_id, day) z
  ), tt as (select * from t union all select * from ta),
  dly as (
    select day, count(distinct user_id)::int as accounts, round(coalesce(sum(secs), 0)::numeric / 60 / nullif(count(distinct user_id), 0), 1) as avg_min
      from dw group by day
  )
  select json_build_object('days', n, 'since', t0::text,
    'services', coalesce((select json_agg(json_build_object('service', s.service, 'accounts', s.accounts, 'back2', s.back2, 'back4', s.back4, 'avg_days', s.avg_days,
        't_accounts', coalesce(tt.t_accounts, 0), 't_days', coalesce(tt.t_days, 0), 't_secs', coalesce(tt.t_secs, 0),
        'b0', coalesce(tt.b0, 0), 'b1', coalesce(tt.b1, 0), 'b2', coalesce(tt.b2, 0), 'b3', coalesce(tt.b3, 0))
        order by (s.service = 'all') desc, s.accounts desc) from s left join tt on tt.service = s.service), '[]'::json),
    'daily', coalesce((select json_agg(json_build_object('day', day::text, 'accounts', accounts, 'avg_min', avg_min) order by day) from dly), '[]'::json),
    'dwell_first', (select min(day)::text from public.ds_dwell_days))
  into res;
  return res;
end $fn$;
revoke all on function public.admin_usage_summary(int) from public, anon;
grant execute on function public.admin_usage_summary(int) to authenticated;
commit;
