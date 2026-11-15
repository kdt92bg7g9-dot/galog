-- ============================================================
-- [1174] 챌린지가 끊기기 전 저녁 알림 (v3.49.0, 2026-11-16 대표 지시)
--   · 진행 중인 기록 챌린지가 있고, 오늘 기록하지 않으면 더는 완주할 수 없게 되는 날 — 저녁 8시대에 앱 안 알림 1건.
--     (예: 7일 연속은 매일, 「2주 동안 6번」은 남은 날을 모두 채워야 할 때만)
--   · 한 사람에게 하루 1건만(챌린지가 여러 개여도 한 건으로 묶음). 알림 설정 「목표·리마인드 → 챌린지 이어 가기 알림」에서 끌 수 있음.
--     푸시·이메일은 알림 설정에서 켠 경우에만 갑니다(기존 규칙 그대로).
--   · 기존 예약 실행(ds-notify-run, 매시 17분 → engage_due_notifications)에 C) 단계를 더합니다. 새 예약 작업 없음.
--   · 덤: A)·B) 알림의 바로가기 주소를 옛 주소(/datasmith-asset/)에서 지금 주소(/asset/)로 고침.
--   · 이용자 데이터를 바꾸거나 지우지 않습니다(함수 교체 + 알림 종류 1줄 추가). 재실행 안전. 되돌리기: 1174-chal-evening-rollback.sql
-- ============================================================
insert into public.datasmith_notif_events(service, category, event_key, label) values
  ('os', '목표·리마인드', 'chal.evening', '챌린지 이어 가기 알림(저녁)')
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
  return n;
end $function$;
revoke all on function public.engage_due_notifications(timestamptz) from public, anon, authenticated;
