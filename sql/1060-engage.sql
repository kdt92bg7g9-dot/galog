-- 1060 사용 목표 · 연속 기록 · 알림 리마인드 (전 서비스 공통)
-- · 이용자가 서비스별로 「주 N일 기록하기」 목표를 정하고, 기록한 날(서비스 이름 + 날짜만)을 남겨 이번 주 달성·연속 기록을 보여 줘요.
-- · 목표를 정한 이용자에게만: 금요일 저녁(이번 주 목표가 남았을 때) · 7일 이상 쉬었을 때 앱 안 알림 1건. 푸시·이메일은 알림 설정에서 켠 경우에만 가요.
-- · 기록한 내용은 저장하지 않아요(날짜·서비스만). 본인에게만 보이고 계정을 지우면 함께 지워져요.
-- 되돌리기: sql/1060-engage-rollback.sql
begin;

create table if not exists public.ds_engage_goals (
  user_id uuid not null references auth.users(id) on delete cascade,
  service text not null check (service in ('asset','pet','cv','business','workout','cnc')),
  weekly_goal int not null check (weekly_goal between 1 and 7),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, service)
);
create table if not exists public.ds_engage_days (
  user_id uuid not null references auth.users(id) on delete cascade,
  service text not null check (service in ('asset','pet','cv','business','workout','cnc')),
  day date not null,
  primary key (user_id, service, day)
);
create index if not exists ds_engage_days_service_day on public.ds_engage_days (service, day);

alter table public.ds_engage_goals enable row level security;
alter table public.ds_engage_days  enable row level security;
revoke all on public.ds_engage_goals, public.ds_engage_days from anon, authenticated;
grant select on public.ds_engage_goals, public.ds_engage_days to authenticated;
drop policy if exists ds_engage_goals_own on public.ds_engage_goals;
create policy ds_engage_goals_own on public.ds_engage_goals for select to authenticated using (user_id = auth.uid());
drop policy if exists ds_engage_days_own on public.ds_engage_days;
create policy ds_engage_days_own on public.ds_engage_days for select to authenticated using (user_id = auth.uid());

-- 오늘(한국 시간) 기록한 날 남기기 — 하루에 한 번만 저장돼요
create or replace function public.ds_engage_mark(p_service text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); today date := (now() at time zone 'Asia/Seoul')::date;
begin
  if me is null then raise exception 'NEED_LOGIN'; end if;
  if p_service not in ('asset','pet','cv','business','workout','cnc') then raise exception 'BAD_SERVICE'; end if;
  insert into public.ds_engage_days(user_id, service, day) values (me, p_service, today) on conflict do nothing;
  delete from public.ds_engage_days where user_id = me and service = p_service and day < today - 180;
end $$;

-- 주간 목표 정하기(1~7일)
create or replace function public.ds_engage_set(p_service text, p_goal int)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'NEED_LOGIN'; end if;
  if p_service not in ('asset','pet','cv','business','workout','cnc') then raise exception 'BAD_SERVICE'; end if;
  if p_goal is null or p_goal < 1 or p_goal > 7 then raise exception 'BAD_GOAL'; end if;
  insert into public.ds_engage_goals(user_id, service, weekly_goal) values (me, p_service, p_goal)
  on conflict (user_id, service) do update set weekly_goal = excluded.weekly_goal, updated_at = now();
end $$;

-- 이번 주 상태 (월~일 기록 여부 · 목표 · 연속 일수 · 목표를 채운 연속 주 수)
create or replace function public.ds_engage_state(p_service text)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  me uuid := auth.uid(); today date := (now() at time zone 'Asia/Seoul')::date;
  ws date; g int; wk jsonb; n int; streak int := 0; d date; wm int := 0; lastd date; firstd date; tot int;
begin
  if me is null then raise exception 'NEED_LOGIN'; end if;
  if p_service not in ('asset','pet','cv','business','workout','cnc') then raise exception 'BAD_SERVICE'; end if;
  ws := today - (extract(isodow from today)::int - 1);
  select weekly_goal into g from public.ds_engage_goals where user_id = me and service = p_service;
  select jsonb_agg(exists (select 1 from public.ds_engage_days x where x.user_id = me and x.service = p_service and x.day = ws + i) order by i)
    into wk from generate_series(0, 6) i;
  select count(*) into n from public.ds_engage_days where user_id = me and service = p_service and day between ws and today;
  select max(day), min(day), count(*) into lastd, firstd, tot from public.ds_engage_days where user_id = me and service = p_service;
  d := case when exists (select 1 from public.ds_engage_days where user_id = me and service = p_service and day = today) then today else today - 1 end;
  while streak < 180 and exists (select 1 from public.ds_engage_days where user_id = me and service = p_service and day = d) loop
    streak := streak + 1; d := d - 1;
  end loop;
  if g is not null then
    d := case when n >= g then ws else ws - 7 end;
    while wm < 26 and (select count(*) from public.ds_engage_days where user_id = me and service = p_service and day between d and d + 6) >= g loop
      wm := wm + 1; d := d - 7;
    end loop;
  end if;
  return jsonb_build_object('goal', g, 'week', wk, 'week_n', n, 'today_idx', today - ws, 'streak', streak, 'weeks_met', wm,
                            'last_day', lastd, 'first_day', firstd, 'days_total', tot, 'today', today);
end $$;

revoke all on function public.ds_engage_mark(text), public.ds_engage_set(text, int), public.ds_engage_state(text) from public, anon;
grant execute on function public.ds_engage_mark(text), public.ds_engage_set(text, int), public.ds_engage_state(text) to authenticated;

-- 알림 종류 카탈로그 (알림 설정 화면에 「목표·리마인드」로 나와요 · 푸시·이메일은 기본 꺼짐)
do $$ begin
  if to_regclass('public.livera_notif_events') is not null then
    insert into public.livera_notif_events(service, category, event_key, label) values
      ('os', '목표·리마인드', 'engage.goal',     '이번 주 목표 알림'),
      ('os', '목표·리마인드', 'engage.comeback', '오랜만에 다시 시작 알림')
    on conflict (service, category, event_key) do update set label = excluded.label;
  end if;
end $$;

-- 알림 만들기 (예약 실행기 전용 · 여러 번 불러도 같은 알림은 1번만)
create or replace function public.engage_due_notifications(p_now timestamptz default now())
returns integer language plpgsql security definer set search_path = public, pg_temp as $fn$
declare
  v_today date := (p_now at time zone 'Asia/Seoul')::date;
  v_hour int := extract(hour from (p_now at time zone 'Asia/Seoul'))::int;
  v_dow int := extract(isodow from (p_now at time zone 'Asia/Seoul'))::int;
  ws date := v_today - (extract(isodow from (p_now at time zone 'Asia/Seoul'))::int - 1);
  n int := 0; c int; r record; nm text; ttl text; bdy text; eid text;
begin
  if to_regclass('public.livera_notifications') is null or to_regclass('public.livera_notif_events') is null then return 0; end if;

  -- A) 금요일 17~21시: 이번 주 목표가 남은 서비스
  if v_dow = 5 and v_hour between 17 and 20 then
    for r in
      select g.user_id, g.service, g.weekly_goal,
             (select count(*) from public.ds_engage_days d where d.user_id = g.user_id and d.service = g.service and d.day between ws and v_today)::int cnt
        from public.ds_engage_goals g
    loop
      if r.cnt >= r.weekly_goal then continue; end if;
      if not public.livera_notif_channel_ok(r.user_id, 'os', '목표·리마인드', 'engage.goal', 'in_app') then continue; end if;
      nm := case r.service when 'asset' then 'Asset' when 'pet' then 'Pet' when 'cv' then 'CV' when 'business' then 'Business' when 'workout' then 'Workout' else 'Envelope' end;
      ttl := '이번 주 ' || nm || ' 목표까지 ' || (r.weekly_goal - r.cnt) || '일 남았어요';
      bdy := '목표 ' || r.weekly_goal || '일 중 ' || r.cnt || '일을 했어요. 오늘 한 줄만 남겨 볼까요?';
      eid := 'os:engage.goal:' || r.service || ':' || ws || ':' || r.user_id;
      insert into public.livera_notifications(user_id, svc, notification_type, title, body, href, important, category, event_id, dedupe_key)
      values (r.user_id, 'os', 'event', ttl, bdy, '/datasmith-' || r.service || '/', false, '목표·리마인드', eid, eid)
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
      if not public.livera_notif_channel_ok(r.user_id, 'os', '목표·리마인드', 'engage.comeback', 'in_app') then continue; end if;
      nm := case r.service when 'asset' then 'Asset' when 'pet' then 'Pet' when 'cv' then 'CV' when 'business' then 'Business' when 'workout' then 'Workout' else 'Envelope' end;
      ttl := nm || ' 마지막 기록이 ' || (v_today - r.lastd) || '일 전이에요';
      bdy := '천천히 다시 시작해 볼까요? 오늘은 한 줄만 남겨도 괜찮아요.';
      eid := 'os:engage.comeback:' || r.service || ':' || r.lastd || ':' || r.user_id;
      insert into public.livera_notifications(user_id, svc, notification_type, title, body, href, important, category, event_id, dedupe_key)
      values (r.user_id, 'os', 'event', ttl, bdy, '/datasmith-' || r.service || '/', false, '목표·리마인드', eid, eid)
      on conflict do nothing;
      get diagnostics c = row_count; n := n + c;
    end loop;
  end if;
  return n;
end $fn$;
revoke all on function public.engage_due_notifications(timestamptz) from public, anon, authenticated;
commit;
