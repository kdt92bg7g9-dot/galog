-- ============================================================
-- [1149] 캘린더 「내 일정 / 공동 일정」 고르기 + 공동 일정 알림 (2026-11-14 대표 지시, 재실행 안전)
--   · ds_calendar_items 에 share 칸 추가: null(예전에 넣은 일정 — 지금처럼 캘린더 공유를 켠 상대에게 보임), 'mine'(나만), 'shared'(공동 일정).
--   · ds_calendar_shared: 상대에게 보여 줄 때 'mine' 으로 고른 일정은 빼고 보여 줌(예전 일정은 그대로 보임 — 이용자 데이터·지금 보이는 것을 바꾸지 않음).
--   · 새 함수 ds_calendar_share_notify(p_item): 공동 일정을 넣거나 공동으로 바꾸면, 내가 「함께 쓰기」에서 캘린더를 켠 연결 계정에 알림(같은 일정·같은 사람에게는 한 번만).
--     연결된 분이 없으면 -1 을 돌려줍니다(화면에서 「함께 쓰기에서 캘린더를 켜 주시길 바랍니다」 안내).
--   · 이용자 데이터를 바꾸거나 지우지 않습니다. 되돌리기: 1149-calendar-scope-rollback.sql
-- ============================================================
alter table public.ds_calendar_items add column if not exists share text;
alter table public.ds_calendar_items drop constraint if exists ds_cal_share_chk;
alter table public.ds_calendar_items add constraint ds_cal_share_chk check (share is null or share in ('mine','shared'));

create or replace function public.ds_calendar_shared(p_from date, p_to date)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $fn$
declare me uuid := auth.uid(); r jsonb;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 400 then raise exception 'INVALID_RANGE'; end if;
  select coalesce(jsonb_agg(x), '[]'::jsonb) into r from (
    select jsonb_build_object('id', c.id, 'day', c.day, 'at_time', c.at_time, 'end_time', c.end_time, 'place', c.place, 'title', c.title, 'body', c.body, 'done', c.done,
                              'owner', public._ds_disp(c.user_id), 'shared', c.share = 'shared') x
      from public.ds_calendar_items c
     where c.kind = 'event' and c.day between p_from and p_to
       and c.share is distinct from 'mine'
       and c.user_id in (select public.ds_shared_with_me('calendar'))
     order by c.day, c.at_time nulls first
     limit 1000
  ) q;
  return r;
end $fn$;

create or replace function public.ds_calendar_share_notify(p_item uuid)
returns integer language plpgsql security definer set search_path to 'public' as $fn$
declare me uuid := auth.uid(); it record; r record; n int := 0; c int; any_p boolean := false; eid text; ttl text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select id, day, at_time, title into it from public.ds_calendar_items where id = p_item and user_id = me and kind = 'event' and share = 'shared';
  if not found then return 0; end if;
  ttl := left(public._ds_disp(me), 30) || ' 님이 공동 일정을 넣었습니다';
  for r in
    select distinct case when l.user_a = me then l.user_b else l.user_a end oid
      from public.ds_links l join public.ds_link_shares s on s.link_id = l.id
     where l.status = 'accepted' and me in (l.user_a, l.user_b) and s.owner_id = me and s.service_key = 'calendar' and s.enabled
  loop
    any_p := true;
    if to_regprocedure('public.datasmith_notif_channel_ok(uuid,text,text,text,text)') is not null
       and not public.datasmith_notif_channel_ok(r.oid, 'os', '캘린더', 'cal.shared', 'in_app') then continue; end if;
    eid := 'cal.shared:' || it.id || ':' || r.oid;
    insert into public.datasmith_notifications(user_id, svc, notification_type, title, body, href, important, category, event_id, dedupe_key)
    values (r.oid, 'os', 'event', ttl, to_char(it.day, 'FMMM"월" FMDD"일"') || coalesce(' ' || it.at_time, '') || ' · ' || left(coalesce(it.title, ''), 80), '/', false, '캘린더', eid, eid)
    on conflict do nothing;
    get diagnostics c = row_count; n := n + c;
  end loop;
  if not any_p then return -1; end if;
  return n;
end $fn$;
revoke all on function public.ds_calendar_share_notify(uuid) from public, anon;
grant execute on function public.ds_calendar_share_notify(uuid) to authenticated;
notify pgrst, 'reload schema';
select '1149 ok' as ok;
