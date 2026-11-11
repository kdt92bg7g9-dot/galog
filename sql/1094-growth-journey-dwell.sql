-- 1094 성장 분석: ① 화면별 체류 시간(최소·평균·최대) ② 무료 체험 → Redeem Code → 유료 전환 여정 (집계 전용)
-- · ① 이탈 집계(ds_traffic_exit)에 최소·최대 칸 추가. 계정·이메일·IP·기기 식별값은 여전히 저장하지 않아요(익명 숫자만).
--   최소·최대는 이 SQL 실행 이후 쌓인 값부터 계산돼요(그 전 값은 평균만 있어요).
-- · ② 이미 있는 계정 단위 기록(체험 시작·기록 저장일·서비스별 이용 시간·설문·코드·멤버십)을 묶어 단계별 숫자로만 보여 줘요. 개인별 목록은 없어요.
-- 이용자 기록은 바꾸거나 지우지 않아요. 되돌리기: 1094-growth-journey-dwell-rollback.sql
begin;
do $chk$ begin
  if to_regclass('public.ds_traffic_exit') is null then raise exception '먼저 1069 가 필요합니다.'; end if;
  if to_regclass('public.ds_trial_survey') is null then raise exception '먼저 1085 가 필요합니다.'; end if;
  if to_regprocedure('public.datasmith_is_super_admin()') is null then raise exception '먼저 최고관리자 함수가 필요합니다.'; end if;
end $chk$;

-- 1) 최소·최대 칸 ---------------------------------------------------------------
alter table public.ds_traffic_exit add column if not exists min_secs int;
alter table public.ds_traffic_exit add column if not exists max_secs int;

-- 2) 나감 1건 세기: 지금 쓰고 있는 함수 본문에서 세 줄만 바꿔 최소·최대를 추가(자리를 못 찾으면 중단). 되돌림 p_undo 일 때는 최소·최대를 건드리지 않음
do $p$
declare d text; n text;
begin
  d := pg_get_functiondef('public.ds_exit_hit(text,text,text,integer,integer,boolean)'::regprocedure);
  if position('min_secs' in d) = 0 then
    n := replace(d, 'insert into public.ds_traffic_exit(day, service, path, device, exits, bounces, secs)', 'insert into public.ds_traffic_exit(day, service, path, device, exits, bounces, secs, min_secs, max_secs)');
    if n = d then raise exception 'ANCHOR_1_NOT_FOUND'; end if; d := n;
    n := replace(d, 'values (d, p_service, pg, dv, greatest(sg, 0), greatest(sg * b, 0), sc * greatest(sg, 0))', 'values (d, p_service, pg, dv, greatest(sg, 0), greatest(sg * b, 0), sc * greatest(sg, 0), case when sg > 0 then sc end, case when sg > 0 then sc end)');
    if n = d then raise exception 'ANCHOR_2_NOT_FOUND'; end if; d := n;
    n := replace(d, 'secs = greatest(ds_traffic_exit.secs + sg * sc, 0);', 'secs = greatest(ds_traffic_exit.secs + sg * sc, 0),
        min_secs = case when sg > 0 then least(coalesce(ds_traffic_exit.min_secs, sc), sc) else ds_traffic_exit.min_secs end,
        max_secs = case when sg > 0 then greatest(coalesce(ds_traffic_exit.max_secs, sc), sc) else ds_traffic_exit.max_secs end;');
    if n = d then raise exception 'ANCHOR_3_NOT_FOUND'; end if;
    execute n;
  end if;
end $p$;

-- 3) 최고관리자: 화면별 체류 시간(최소·평균·최대) -----------------------------------
-- 체류 시간 = 그 화면에서 나갈 때까지 머문 시간(나간 횟수가 있는 화면만). p_sort: avg | min | max | exits
create or replace function public.admin_dwell_summary(p_days int default 7, p_service text default null, p_device text default null, p_sort text default 'avg', p_min_exits int default 1)
returns json language plpgsql stable security definer set search_path = public, pg_temp as $$
declare d int := greatest(1, least(coalesce(p_days, 7), 90)); sv text := nullif(p_service, ''); dv text := nullif(p_device, ''); res json;
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  with e as (
    select service, path, sum(exits)::int as exits, sum(secs)::bigint as secs,
           min(min_secs) as min_s, max(max_secs) as max_s,
           sum(exits) filter (where min_secs is not null)::int as exits_mm
      from public.ds_traffic_exit
     where day >= (now() at time zone 'Asia/Seoul')::date - (d - 1) and (sv is null or service = sv) and (dv is null or device = dv)
     group by service, path having sum(exits) >= greatest(1, coalesce(p_min_exits, 1))
  )
  select json_build_object('days', d,
    'minmax_since', (select min(day)::text from public.ds_traffic_exit where min_secs is not null),
    'total', (select json_build_object('exits', coalesce(sum(exits), 0), 'avg', case when coalesce(sum(exits), 0) = 0 then null else round(sum(secs)::numeric / sum(exits), 1) end, 'min', min(min_s), 'max', max(max_s)) from e),
    'rows', coalesce((select json_agg(x) from (
      select service, path, exits, round(secs::numeric / nullif(exits, 0), 1) as avg, min_s as min, max_s as max, exits_mm as exits_mm
        from e
       order by case coalesce(p_sort, 'avg') when 'min' then min_s when 'max' then max_s when 'exits' then exits else round(secs::numeric / nullif(exits, 0), 1) end desc nulls last, exits desc
       limit 80) x), '[]'::json))
  into res;
  return res;
end $$;
revoke all on function public.admin_dwell_summary(int, text, text, text, int) from public, anon;
grant execute on function public.admin_dwell_summary(int, text, text, text, int) to authenticated;

-- 4) 최고관리자: 무료 체험 → Redeem Code → 유료 전환 여정(선택 기간에 체험을 시작한 계정 기준, 집계만) ----
-- 유료 전환 = 지금 free 가 아닌 멤버십이면서 관리자 부여·코드·체험이 아닌 경로(결제)로 시작한 계정. 결제 연동 전에는 0으로 보여요.
create or replace function public.admin_journey_summary(p_days int default 90)
returns json language plpgsql stable security definer set search_path = public, pg_temp as $$
declare d int := greatest(7, least(coalesce(p_days, 90), 365)); t0 timestamptz := now() - make_interval(days => greatest(7, least(coalesce(p_days, 90), 365))); res json;
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  with c as (            -- 코호트: 체험 시작 계정(최고관리자 제외)
    select f.user_id, f.used_at as started, w.ended,
           (w.ended <= now()) as ended_flag
      from public.datasmith_free_used f
      cross join lateral public._ds_trial_window(f.user_id) w
     where f.used_at >= t0 and not public.ds_is_super_uid(f.user_id)
  ), s as (
    select c.*, v.id as sid, v.created_at as survey_at, v.choice, v.review_reason, v.review_status, v.issued_at, v.code_id, v.issued_tier, v.price_band, v.ease,
           v.used_services, v.fav_service, v.recommended_tier,
           (select min(u.used_at) from public.datasmith_redeem_uses u where u.code_id = v.code_id and u.user_id = c.user_id) as applied_at,
           (select count(distinct g.day) from public.ds_engage_days g where g.user_id = c.user_id
              and g.day between (c.started at time zone 'Asia/Seoul')::date and (c.ended at time zone 'Asia/Seoul')::date) as rec_days,
           (select coalesce(sum(x.secs), 0) from public.ds_dwell_days x where x.user_id = c.user_id
              and x.day between (c.started at time zone 'Asia/Seoul')::date and (c.ended at time zone 'Asia/Seoul')::date) as dwell_secs,
           (select count(distinct x.service) from public.ds_dwell_days x where x.user_id = c.user_id
              and x.day between (c.started at time zone 'Asia/Seoul')::date and (c.ended at time zone 'Asia/Seoul')::date and x.secs >= 60) as svc_n,
           exists (select 1 from public.datasmith_memberships m where m.user_id = c.user_id and m.tier <> 'free' and m.status = 'active'
                     and coalesce(m.source, '') not in ('admin_grant', 'redeem', 'free7', 'trial', '')) as paid
      from c left join public.ds_trial_survey v on v.user_id = c.user_id
  ), g as (select *, (applied_at is not null) as applied from s)
  select json_build_object(
    'days', d,
    'steps', json_build_object(
      'started', (select count(*) from g),
      'recorded', (select count(*) from g where rec_days >= 1),
      'ended', (select count(*) from g where ended_flag),
      'surveyed', (select count(*) from g where sid is not null),
      'issued', (select count(*) from g where code_id is not null),
      'issued_auto', (select count(*) from g where code_id is not null and coalesce(review_status, '') <> 'approved'),
      'issued_team', (select count(*) from g where code_id is not null and review_status = 'approved'),
      'team_wait', (select count(*) from g where choice = 'review' and code_id is null and coalesce(review_status, 'pending') = 'pending'),
      'team_rejected', (select count(*) from g where review_status = 'rejected'),
      'applied', (select count(*) from g where applied),
      'paid', (select count(*) from g where paid)),
    'days_to', json_build_object(
      'end_to_survey', (select json_build_object('median', round((percentile_cont(0.5) within group (order by extract(epoch from (survey_at - ended)) / 86400))::numeric, 1), 'n', count(*)) from g where sid is not null and ended_flag),
      'survey_to_code', (select json_build_object('median', round((percentile_cont(0.5) within group (order by extract(epoch from (issued_at - survey_at)) / 86400))::numeric, 2), 'n', count(*)) from g where issued_at is not null),
      'code_to_apply', (select json_build_object('median', round((percentile_cont(0.5) within group (order by extract(epoch from (applied_at - issued_at)) / 86400))::numeric, 2), 'n', count(*)) from g where applied and issued_at is not null)),
    'usage', json_build_object(
      'applied', (select json_build_object('n', count(*), 'rec_days', round(avg(rec_days)::numeric, 1), 'dwell_min', round((avg(dwell_secs) / 60)::numeric, 1), 'svc', round(avg(svc_n)::numeric, 1)) from g where applied),
      'not_applied', (select json_build_object('n', count(*), 'rec_days', round(avg(rec_days)::numeric, 1), 'dwell_min', round((avg(dwell_secs) / 60)::numeric, 1), 'svc', round(avg(svc_n)::numeric, 1)) from g where ended_flag and not applied),
      'paid', (select json_build_object('n', count(*), 'rec_days', round(avg(rec_days)::numeric, 1), 'dwell_min', round((avg(dwell_secs) / 60)::numeric, 1), 'svc', round(avg(svc_n)::numeric, 1)) from g where paid)),
    'by_service', (select coalesce(json_agg(x), '[]'::json) from (
      select v as service, count(*) filter (where applied) as applied, count(*) filter (where ended_flag and not applied) as not_applied
        from g, unnest(coalesce(used_services, '{}')) v group by v order by 2 desc) x),
    'by_band', (select coalesce(json_agg(x), '[]'::json) from (
      select price_band as band, count(*)::int as n, count(*) filter (where applied)::int as applied from g where sid is not null group by price_band order by 2 desc) x),
    'choice', (select coalesce(json_object_agg(coalesce(choice, 'none'), n), '{}'::json) from (select choice, count(*)::int n from g where sid is not null group by choice) z),
    'review_reason', (select coalesce(json_object_agg(review_reason, n), '{}'::json) from (select review_reason, count(*)::int n from g where review_reason is not null group by review_reason) z)
  ) into res;
  return res;
end $$;
revoke all on function public.admin_journey_summary(int) from public, anon;
grant execute on function public.admin_journey_summary(int) to authenticated;

commit;
select '완료: 1094 화면별 체류 시간(최소·평균·최대) + 체험→코드→유료 여정 집계' as result;
