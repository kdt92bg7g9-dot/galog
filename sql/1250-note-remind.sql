-- [1250] 해결되지 않은 장부 말풍선 다시 알림 (2026-11-25 대표 지시 「해결되지 않은 말풍선은 한 번씩 당사자와 불린 사람에게 알림」)
--   · 대상: 해결되지 않은 첫 글(건) 가운데, 마지막 글이 3일 넘게 없는 건.
--   · 받는 사람: 건을 연 사람 + 그 건에서 @불린 사람(답글 포함). 그 기록을 지금도 볼 수 있는 사람만.
--   · 간격: 3일마다 한 번, 건을 연 지 30일이 지나면 더 알리지 않습니다(알림 센터에만, 메일 없음).
--   · 매일 오전 10시 7분(한국 시간)에 돕니다. 표 · 기록은 바꾸지 않고 알림(datasmith_notifications)만 더합니다.
--   · 재실행 안전. 되돌리기: 1250-note-remind-rollback.sql
begin;
create or replace function public.ds_note_remind_tick() returns integer
language plpgsql security definer set search_path to 'public', 'pg_temp' as $fn$
declare r record; u uuid; n int := 0; eid text; slot int;
begin
  for r in
    select root.id, root.scope, root.owner_id, root.profile_id, root.author_id, root.body, root.created_at,
           (select max(x.created_at) from public.ds_rec_notes x where x.id = root.id or x.parent_id = root.id) last_at,
           (select coalesce(array_agg(distinct m), '{}') from public.ds_rec_notes x, unnest(x.mentions) m where x.id = root.id or x.parent_id = root.id) ments
      from public.ds_rec_notes root
     where root.parent_id is null and root.resolved_at is null
       and root.created_at > now() - interval '30 days'
  loop
    continue when r.last_at > now() - interval '3 days';
    slot := floor(extract(epoch from (now() - r.last_at)) / 86400 / 3)::int;   -- 3일 묶음마다 한 번
    for u in select distinct z from unnest(array_append(r.ments, r.author_id)) z where z is not null loop
      continue when not exists (select 1 from public._rn_people(r.scope, r.owner_id, r.profile_id) p where p.uid = u);
      eid := 'recnote-remind:' || r.id || ':' || u || ':' || slot;
      continue when exists (select 1 from public.datasmith_notifications where dedupe_key = eid);
      begin
        insert into public.datasmith_notifications (user_id, svc, notification_type, title, body, href, important, category, event_id, dedupe_key)
        values (u, 'asset', 'event', '해결되지 않은 말풍선이 있습니다', left(r.body, 80), '/ledger/', false, '공유 및 협업', eid, eid)
        on conflict do nothing;
        n := n + 1;
      exception when others then null;
      end;
    end loop;
  end loop;
  return n;
end $fn$;
revoke all on function public.ds_note_remind_tick() from public, anon, authenticated;
do $$ begin
  perform cron.unschedule('ds-note-remind') where exists (select 1 from cron.job where jobname = 'ds-note-remind');
  perform cron.schedule('ds-note-remind', '7 1 * * *', 'select public.ds_note_remind_tick()');
end $$;
commit;
