-- 1124 홈 캘린더 「@이름」 알림 (2026-11-12 대표 지시)
-- · 내가 「홈 캘린더」 공유를 켠 연결 계정의 이름을 일정 제목에 「@이름」으로 적으면, 그 계정에 알림을 만듭니다(알림 센터 + 브라우저 알림은 매시간 자동 작업이 보냄).
-- · 알림을 받을 수 있는 사람: 내가 캘린더 공유를 켠 연결 계정뿐(그 일정을 이미 볼 수 있는 사람). 같은 일정으로 같은 사람에게는 한 번만.
-- · 이용자 데이터를 바꾸거나 지우지 않습니다. 재실행 안전. 되돌리기: sql/1124-calendar-mention-rollback.sql
insert into public.datasmith_notif_events (service, category, event_key, label)
select v.* from (values ('os', '캘린더', 'cal.mention', '공유 일정에서 나를 부름(@이름)')) v(service, category, event_key, label)
where not exists (select 1 from public.datasmith_notif_events e where e.service = v.service and e.event_key = v.event_key);

-- 내가 캘린더 공유를 켠 연결 계정의 표시 이름 목록(@이름 도움말용)
create or replace function public.ds_calendar_mention_names()
returns jsonb language sql stable security definer set search_path to 'public' as $fn$
  select coalesce(jsonb_agg(distinct public._ds_disp(case when l.user_a = auth.uid() then l.user_b else l.user_a end)), '[]'::jsonb)
    from public.ds_links l join public.ds_link_shares s on s.link_id = l.id
   where auth.uid() is not null and l.status = 'accepted' and auth.uid() in (l.user_a, l.user_b)
     and s.owner_id = auth.uid() and s.service_key = 'calendar' and s.enabled
$fn$;

create or replace function public.ds_calendar_mention(p_item uuid)
returns integer language plpgsql security definer set search_path to 'public' as $fn$
declare me uuid := auth.uid(); it record; r record; nm text; ttl text; hay text; n int := 0; c int; eid text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select id, day, at_time, title into it from public.ds_calendar_items where id = p_item and user_id = me and kind = 'event';
  if not found or position('@' in coalesce(it.title, '')) = 0 then return 0; end if;
  hay := lower(replace(it.title, ' ', ''));
  ttl := left(public._ds_disp(me), 30) || ' 님이 일정에서 회원님을 불렀습니다';
  for r in
    select distinct case when l.user_a = me then l.user_b else l.user_a end oid
      from public.ds_links l join public.ds_link_shares s on s.link_id = l.id
     where l.status = 'accepted' and me in (l.user_a, l.user_b) and s.owner_id = me and s.service_key = 'calendar' and s.enabled
  loop
    nm := lower(replace(public._ds_disp(r.oid), ' ', ''));
    if nm = '' or position('@' || nm in hay) = 0 then continue; end if;
    eid := 'cal.mention:' || it.id || ':' || r.oid;
    insert into public.datasmith_notifications(user_id, svc, notification_type, title, body, href, important, category, event_id, dedupe_key)
    values (r.oid, 'os', 'event', ttl, to_char(it.day, 'FMMM"월" FMDD"일"') || coalesce(' ' || it.at_time, '') || ' · ' || left(it.title, 80), '/', false, '캘린더', eid, eid)
    on conflict do nothing;
    get diagnostics c = row_count; n := n + c;
  end loop;
  return n;
end $fn$;
revoke all on function public.ds_calendar_mention(uuid) from public, anon;
revoke all on function public.ds_calendar_mention_names() from public, anon;
grant execute on function public.ds_calendar_mention(uuid) to authenticated;
grant execute on function public.ds_calendar_mention_names() to authenticated;
select '1124 ok' as ok;
