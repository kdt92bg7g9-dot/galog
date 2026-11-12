-- 1116 홈 캘린더 알림 — 내 일정을 「전날 정한 시각에 한 번, 당일에 한 번」 알려 줍니다 (2026-11-12 대표 지시)
-- · ds_calendar_prefs 에 알림 설정 칸 3개 추가(알림 켬/끔, 전날 알림 시각, 당일 알림 시각 — 한국 시간 기준)
-- · 알림 종류 2개 등록(os · 캘린더 · cal.d1 / cal.d0) — 내 계정 ▸ 알림 설정에서 끌 수 있습니다
-- · ds_calendar_due_notifications(): 예약 실행기(1시간마다, 서비스 키)가 불러 알림을 만듭니다. 같은 일정은 한 번씩만(중복 방지).
-- · 이용자 데이터는 바꾸지 않습니다(새 칸은 기본값만 가짐). 재실행 안전. 되돌리기: 1116-calendar-reminders-rollback.sql
begin;
alter table public.ds_calendar_prefs add column if not exists remind boolean not null default true;
alter table public.ds_calendar_prefs add column if not exists remind_hour smallint not null default 20;
alter table public.ds_calendar_prefs add column if not exists day_hour smallint not null default 8;
do $c$ begin
  if not exists (select 1 from pg_constraint where conname = 'ds_cal_prefs_hours_chk') then
    alter table public.ds_calendar_prefs add constraint ds_cal_prefs_hours_chk check (remind_hour between 0 and 23 and day_hour between 0 and 23);
  end if;
end $c$;

insert into public.datasmith_notif_events (service, category, event_key, label)
select v.* from (values ('os', '캘린더', 'cal.d1', '내 일정 하루 전 알림'), ('os', '캘린더', 'cal.d0', '내 일정 당일 알림')) v(service, category, event_key, label)
where not exists (select 1 from public.datasmith_notif_events e where e.service = v.service and e.event_key = v.event_key);

create or replace function public.ds_calendar_due_notifications(p_now timestamptz default now())
returns integer language plpgsql security definer set search_path to 'public' as $fn$
declare
  v_today date := (p_now at time zone 'Asia/Seoul')::date;
  v_hour int := extract(hour from (p_now at time zone 'Asia/Seoul'))::int;
  n int := 0; c int; r record; evt text; ttl text; bdy text; eid text;
  dows text[] := array['일','월','화','수','목','금','토'];
begin
  for r in
    select i.id, i.user_id, i.day, i.at_time, i.title,
           coalesce(p.remind, true) remind, coalesce(p.remind_hour, 20) rh, coalesce(p.day_hour, 8) dh
      from public.ds_calendar_items i
      left join public.ds_calendar_prefs p on p.user_id = i.user_id
     where i.kind = 'event' and i.done = false and btrim(i.title) <> ''
       and i.day in (v_today, v_today + 1)
       and i.created_at < p_now - interval '20 minutes'          -- 방금 적은 일정을 바로 알리지 않음
       and not ('mine' = any (coalesce(p.hidden, '{}')))          -- 캘린더에서 「내 일정」을 숨긴 분은 제외
  loop
    if not r.remind then continue; end if;
    if r.day = v_today + 1 and v_hour >= r.rh then evt := 'cal.d1';
    elsif r.day = v_today and v_hour >= r.dh then evt := 'cal.d0';
    else continue; end if;
    if not public.datasmith_notif_channel_ok(r.user_id, 'os', '캘린더', evt, 'in_app') then continue; end if;
    ttl := case evt when 'cal.d1' then '내일 일정: ' else '오늘 일정: ' end || left(r.title, 60);
    bdy := extract(month from r.day)::int || '월 ' || extract(day from r.day)::int || '일(' || dows[extract(dow from r.day)::int + 1] || ') · '
           || coalesce(r.at_time, '하루 종일');
    eid := 'os:' || evt || ':' || r.id || ':' || r.day;
    insert into public.datasmith_notifications(user_id, svc, notification_type, title, body, href, important, category, event_id, dedupe_key)
    values (r.user_id, 'os', 'event', ttl, bdy, '/', false, '캘린더', eid, eid)
    on conflict do nothing;
    get diagnostics c = row_count; n := n + c;
  end loop;
  return n;
end $fn$;
revoke all on function public.ds_calendar_due_notifications(timestamptz) from public, anon, authenticated;
grant execute on function public.ds_calendar_due_notifications(timestamptz) to service_role;
commit;
