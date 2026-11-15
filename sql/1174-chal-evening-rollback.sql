-- [1174] 되돌리기: 저녁 챌린지 알림(C 단계)을 빼고 engage_due_notifications 를 1174 이전(운영·스테이징 md5 892c814d…)으로 되돌립니다.
-- 알림 종류 줄은 지웁니다(이미 받은 알림 기록은 그대로 둡니다). 이용자 데이터 변경 없음.
do $$ begin delete from public.datasmith_notif_events where service = 'os' and category = '목표·리마인드' and event_key = 'chal.evening'; exception when others then null; end $$;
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
      if not public.datasmith_notif_channel_ok(r.user_id, 'os', '목표·리마인드', 'engage.comeback', 'in_app') then continue; end if;
      nm := case r.service when 'asset' then 'Asset' when 'pet' then 'Pet' when 'cv' then 'CV' when 'business' then 'Business' when 'workout' then 'Workout' else 'Envelope' end;
      ttl := nm || ' 마지막 기록이 ' || (v_today - r.lastd) || '일 전입니다';
      bdy := '천천히 다시 시작해 보시겠습니까? 오늘은 한 줄만 남겨도 괜찮습니다.';
      eid := 'os:engage.comeback:' || r.service || ':' || r.lastd || ':' || r.user_id;
      insert into public.datasmith_notifications(user_id, svc, notification_type, title, body, href, important, category, event_id, dedupe_key)
      values (r.user_id, 'os', 'event', ttl, bdy, '/datasmith-' || r.service || '/', false, '목표·리마인드', eid, eid)
      on conflict do nothing;
      get diagnostics c = row_count; n := n + c;
    end loop;
  end if;

  return n;
end $function$;
revoke all on function public.engage_due_notifications(timestamptz) from public, anon, authenticated;
