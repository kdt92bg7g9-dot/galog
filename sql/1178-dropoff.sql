-- ============================================================
-- [1178] 이탈 줄이기 1차 (v3.51.0, 2026-11-16 대표 지시 「1~5 다 해 보자」)
--   ① engage_due_notifications 에 D) 단계 — 가입 14일 안, 어제 기록했고 오늘 아직이면 아침 9시대에 앱 안 알림 1건(알림 종류 engage.next, 끌 수 있음).
--      나머지(A·B·C)는 1174 와 같습니다.
--   ② ds_event_hit 가 이탈 구간 단계 이름도 셉니다(숫자만): try_open·try_line(둘러보기), signup_start(가입 시작), first_record(첫 기록), chal7_start(첫 7일 도전), nextday_tap.
--   ③ admin_funnel_summary(p_days) — 최고관리자 「성장 분석」용: 방문 → 둘러보기 → 가입 시작 → 가입 → 첫 기록 → 다음날 다시 기록 → 7일 도전 (숫자만).
--   · 이용자 데이터를 바꾸거나 지우지 않습니다(함수 교체·추가 + 알림 종류 1줄). 재실행 안전. 되돌리기: 1178-dropoff-rollback.sql
-- ============================================================
insert into public.datasmith_notif_events(service, category, event_key, label) values
  ('os', '목표·리마인드', 'engage.next', '어제 기록 이어 가기 알림(아침, 가입 14일 안)')
on conflict (service, category, event_key) do update set label = excluded.label;

create or replace function public.engage_due_notifications(p_now timestamptz default now())
returns integer language plpgsql security definer set search_path = public, pg_temp as $function$
declare
  v_today date := (p_now at time zone 'Asia/Seoul')::date;
  v_hour int := extract(hour from (p_now at time zone 'Asia/Seoul'))::int;
  v_dow int := extract(isodow from (p_now at time zone 'Asia/Seoul'))::int;
  ws date := v_today - (extract(isodow from (p_now at time zone 'Asia/Seoul'))::int - 1);
  n int := 0; c int; r record; nm text; ttl text; bdy text; eid text;
begin
  if to_regclass('public.datasmith_notifications') is null or to_regclass('public.datasmith_notif_events') is null then return 0; end if;

  -- A) 금요일 17~21시: 이번 주 목표가 남은 서비스
  if v_dow = 5 and v_hour between 17 and 20 then
    for r in
      select g.user_id, g.service, g.weekly_goal,
             (select count(*) from public.ds_engage_days d where d.user_id = g.user_id and d.service = g.service and d.day between ws and v_today)::int cnt
        from public.ds_engage_goals g
    loop
      if r.cnt >= r.weekly_goal then continue; end if;
      if not public.datasmith_notif_channel_ok(r.user_id, 'os', '목표·리마인드', 'engage.goal', 'in_app') then continue; end if;
      nm := case r.service when 'asset' then 'Asset' when 'pet' then 'Pet' when 'cv' then 'CV' when 'business' then 'Business' when 'workout' then 'Workout' else 'Envelope' end;
      ttl := '이번 주 ' || nm || ' 목표까지 ' || (r.weekly_goal - r.cnt) || '일 남았습니다';
      bdy := '목표 ' || r.weekly_goal || '일 중 ' || r.cnt || '일을 했습니다. 오늘 한 줄만 남겨 보시겠습니까?';
      eid := 'os:engage.goal:' || r.service || ':' || ws || ':' || r.user_id;
      insert into public.datasmith_notifications(user_id, svc, notification_type, title, body, href, important, category, event_id, dedupe_key)
      values (r.user_id, 'os', 'event', ttl, bdy, '/' || case when r.service = 'cnc' then 'envelope' else r.service end || '/', false, '목표·리마인드', eid, eid)
      on conflict do nothing;
      get diagnostics c = row_count; n := n + c;
    end loop;
  end if;

  -- B) 마지막 기록이 7~60일 전인 서비스 (쉬는 기간마다 1번)
  if v_hour between 9 and 20 then
    for r in
      select g.user_id, g.service, max(d.day) lastd
        from public.ds_engage_goals g join public.ds_engage_days d on d.user_id = g.user_id and d.service = g.service
       group by g.user_id, g.service
      having max(d.day) <= v_today - 7 and max(d.day) >= v_today - 60
    loop
      if not public.datasmith_notif_channel_ok(r.user_id, 'os', '목표·리마인드', 'engage.comeback', 'in_app') then continue; end if;
      nm := case r.service when 'asset' then 'Asset' when 'pet' then 'Pet' when 'cv' then 'CV' when 'business' then 'Business' when 'workout' then 'Workout' else 'Envelope' end;
      ttl := nm || ' 마지막 기록이 ' || (v_today - r.lastd) || '일 전입니다';
      bdy := '천천히 다시 시작해 보시겠습니까? 오늘은 한 줄만 남겨도 괜찮습니다.';
      eid := 'os:engage.comeback:' || r.service || ':' || r.lastd || ':' || r.user_id;
      insert into public.datasmith_notifications(user_id, svc, notification_type, title, body, href, important, category, event_id, dedupe_key)
      values (r.user_id, 'os', 'event', ttl, bdy, '/' || case when r.service = 'cnc' then 'envelope' else r.service end || '/', false, '목표·리마인드', eid, eid)
      on conflict do nothing;
      get diagnostics c = row_count; n := n + c;
    end loop;
  end if;

  -- C) 저녁 8시대: 오늘 기록하지 않으면 완주할 수 없게 되는 챌린지 (한 사람에게 하루 1건)
  if v_hour = 20 and to_regclass('public.ds_chal') is not null then
    for r in
      select x.user_id, (array_agg(x.nm order by x.need desc))[1] nm1, count(*)::int k
        from (
          select ch.user_id, d->>'n' nm, (d->>'r')::int - cnt.n need
            from public.ds_chal ch
            cross join lateral (select public._ds_chal_cat() -> ch.key) dd(d)
            cross join lateral (
              select count(distinct e.day)::int n from public.ds_engage_days e
               where e.user_id = ch.user_id and (d->>'svc' = 'any' or e.service = d->>'svc')
                 and e.day between ch.started_on and v_today) cnt
           where ch.status = 'on' and d is not null
             and v_today between ch.started_on and ch.started_on + (d->>'w')::int - 1
             and not exists (select 1 from public.ds_engage_days t where t.user_id = ch.user_id and (d->>'svc' = 'any' or t.service = d->>'svc') and t.day = v_today)
             and cnt.n < (d->>'r')::int
             and (d->>'r')::int - cnt.n = (ch.started_on + (d->>'w')::int - 1) - v_today + 1
        ) x
       group by x.user_id
    loop
      if not public.datasmith_notif_channel_ok(r.user_id, 'os', '목표·리마인드', 'chal.evening', 'in_app') then continue; end if;
      ttl := '오늘 기록하면 챌린지가 이어집니다';
      bdy := '「' || r.nm1 || '」' || case when r.k > 1 then ' 외 ' || (r.k - 1) || '개' else '' end || ' — 오늘 한 줄만 남겨도 이어집니다.';
      eid := 'os:chal.evening:' || v_today || ':' || r.user_id;
      insert into public.datasmith_notifications(user_id, svc, notification_type, title, body, href, important, category, event_id, dedupe_key)
      values (r.user_id, 'os', 'event', ttl, bdy, '/', false, '목표·리마인드', eid, eid)
      on conflict do nothing;
      get diagnostics c = row_count; n := n + c;
    end loop;
  end if;
  -- D) 아침 9시대: 가입 14일 안의 이용자가 어제 기록했고 오늘은 아직이면 「어제 기록 이어 가기」 1건 (v3.51.0)
  if v_hour = 9 then
    for r in
      select y.user_id from (select distinct user_id from public.ds_engage_days where day = v_today - 1) y
        join auth.users au on au.id = y.user_id and au.created_at > p_now - interval '14 days'
       where not exists (select 1 from public.ds_engage_days t where t.user_id = y.user_id and t.day = v_today)
    loop
      if not public.datasmith_notif_channel_ok(r.user_id, 'os', '목표·리마인드', 'engage.next', 'in_app') then continue; end if;
      ttl := '어제 기록을 이어 가 보시겠습니까?';
      bdy := '오늘 한 줄만 더 남기면 이틀 연속입니다. 홈의 「한 줄로 바로 적기」에 적으면 됩니다.';
      eid := 'os:engage.next:' || v_today || ':' || r.user_id;
      insert into public.datasmith_notifications(user_id, svc, notification_type, title, body, href, important, category, event_id, dedupe_key)
      values (r.user_id, 'os', 'event', ttl, bdy, '/', false, '목표·리마인드', eid, eid)
      on conflict do nothing;
      get diagnostics c = row_count; n := n + c;
    end loop;
  end if;
  return n;
end $function$;
revoke all on function public.engage_due_notifications(timestamptz) from public, anon, authenticated;

create or replace function public.ds_event_hit(p_service text, p_event text)
returns void language plpgsql security definer set search_path to 'public', 'pg_temp' as $function$
declare d date := (now() at time zone 'Asia/Seoul')::date;
begin
  if auth.uid() is not null and public.ds_is_excluded_uid(auth.uid()) then return; end if;
  p_service := public.ds_svc_norm(p_service);
  if p_service is null or p_service not in ('asset','pet','cv','business','workout','envelope','community','platform','home','project') then return; end if;
  if p_event is null or p_event not in ('save_ok','save_fail','try_open','try_line','signup_start','first_record','chal7_start','nextday_tap') then return; end if;
  insert into public.ds_event_daily(day, service, event, n) values (d, p_service, p_event, 1)
  on conflict (day, service, event) do update set n = ds_event_daily.n + 1;
  if random() < 0.01 then delete from public.ds_event_daily where day < d - 400; end if;
end $function$;
revoke all on function public.ds_event_hit(text, text) from public;
grant execute on function public.ds_event_hit(text, text) to anon, authenticated;

create or replace function public.admin_funnel_summary(p_days int default 30)
returns json language plpgsql stable security definer set search_path = public, pg_temp as $$
declare d int := greatest(1, least(coalesce(p_days, 30), 180)); since date := (now() at time zone 'Asia/Seoul')::date - (greatest(1, least(coalesce(p_days, 30), 180)) - 1);
begin
  if not public.livera_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  return (with u as (select id, (created_at at time zone 'Asia/Seoul')::date c from auth.users where (created_at at time zone 'Asia/Seoul')::date >= since and not public.ds_is_excluded_uid(id)),
    f as (select e.user_id, min(e.day) first_day from public.ds_engage_days e join u on u.id = e.user_id group by e.user_id),
    ev as (select event, sum(n)::int n from public.ds_event_daily where day >= since group by event)
  select json_build_object('days', d, 'since', since,
    'visits', coalesce((select sum(visits) from public.ds_traffic_visit where day >= since), 0),
    'try_open', coalesce((select n from ev where event = 'try_open'), 0),
    'try_line', coalesce((select n from ev where event = 'try_line'), 0),
    'signup_start', coalesce((select n from ev where event = 'signup_start'), 0),
    'signups', (select count(*) from u),
    'first_record', (select count(*) from f),
    'first_day0', (select count(*) from f join u on u.id = f.user_id where f.first_day = u.c),
    'next_day', (select count(*) from f where exists (select 1 from public.ds_engage_days x where x.user_id = f.user_id and x.day = f.first_day + 1)),
    'days2', (select count(*) from f where (select count(distinct day) from public.ds_engage_days x where x.user_id = f.user_id) >= 2),
    'days7', (select count(*) from f where (select count(distinct day) from public.ds_engage_days x where x.user_id = f.user_id) >= 7),
    'chal7_start', coalesce((select n from ev where event = 'chal7_start'), 0),
    'withdrawn', (select count(*) from public.ds_withdrawals where kind = 'self' and (withdrawn_at at time zone 'Asia/Seoul')::date >= since)));
end $$;
revoke all on function public.admin_funnel_summary(int) from public, anon;
grant execute on function public.admin_funnel_summary(int) to authenticated;
