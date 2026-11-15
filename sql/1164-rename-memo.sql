-- [1164] 「포스트잇」 → 「메모지」 이름 바꾸기 (2026-11-15 대표 지시: 다른 회사 상표라 쓰지 않음, 재실행 안전)
--   · 바꾸는 것: 알림 설정 목록의 이름 한 줄(datasmith_notif_events.label) + 정한 때 알림의 제목·본문 문구(함수).
--   · 이용자 데이터는 바꾸지 않음: 이미 받은 알림·메모 내용은 그대로. 키(postit.remind)·표 이름도 그대로.
--   · 되돌리기: 1164-rename-memo-rollback.sql
update public.datasmith_notif_events set label = '메모지 알림(정한 때)' where service = 'os' and event_key = 'postit.remind' and label <> '메모지 알림(정한 때)';

create or replace function public.ds_postit_due_notifications(p_now timestamptz default now()) returns integer
language plpgsql security definer set search_path to 'public' as $fn$
declare n int := 0; c int; r record;
begin
  for r in select i.id, i.user_id, i.body, i.remind_at from public.ds_calendar_items i
            where i.kind = 'memo' and i.remind_at is not null and i.reminded_at is null and i.done = false
              and i.remind_at <= p_now and i.remind_at > p_now - interval '1 day'
            order by i.remind_at limit 500
  loop
    update public.ds_calendar_items set reminded_at = p_now where id = r.id;
    if not public.datasmith_notif_channel_ok(r.user_id, 'os', '캘린더', 'postit.remind', 'in_app') then continue; end if;
    insert into public.datasmith_notifications(user_id, svc, notification_type, title, body, href, important, category, event_id, dedupe_key)
    values (r.user_id, 'os', 'event', '메모지: ' || left(regexp_replace(coalesce(r.body, ''), '\s+', ' ', 'g'), 60),
            to_char(r.remind_at at time zone 'Asia/Seoul', 'MM"월 "DD"일 "HH24":"MI') || '에 알려 달라고 하신 메모지입니다.',
            '/diary/?tab=memo', false, '캘린더', 'os:postit.remind:' || r.id, 'os:postit.remind:' || r.id || ':' || extract(epoch from r.remind_at)::bigint)
    on conflict do nothing;
    get diagnostics c = row_count; n := n + c;
  end loop;
  return n;
end $fn$;
revoke all on function public.ds_postit_due_notifications(timestamptz) from public, anon, authenticated;
