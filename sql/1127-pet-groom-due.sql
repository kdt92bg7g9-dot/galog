-- 1127 Pet 목욕·양치 주기 알림 (2026-11-13 대표 지시: 정해 둔 주기가 되면 알림)
-- · 반려동물 프로필에 정해 둔 주기(며칠마다)와 마지막 목욕·양치 기록을 보고, 주기가 된 날 낮(오전 9시~오후 8시)에 한 번 알림을 만듭니다.
-- · 같은 주기에는 한 번만(마지막 기록 날짜 기준). 기록하면 다음 주기로 넘어갑니다. 알림 설정에서 끌 수 있습니다.
-- · 데이터베이스 예약(pg_cron)이 매시 12분에 부르고, 17분에 도는 알림 발송기가 브라우저 알림·메일로 보냅니다.
-- · 이용자 데이터를 바꾸지 않습니다. 재실행 안전. 되돌리기: sql/1127-pet-groom-due-rollback.sql
insert into public.datasmith_notif_events (service, category, event_key, label)
select 'pet', '건강 및 생활', 'groom.due', '목욕·양치 주기 알림'
where not exists (select 1 from public.datasmith_notif_events e where e.service = 'pet' and e.event_key = 'groom.due');

create or replace function public.ds_pet_groom_due_notifications(p_now timestamptz default now())
returns integer language plpgsql security definer set search_path to 'public' as $fn$
declare
  v_local timestamp := p_now at time zone 'Asia/Seoul'; v_today date := v_local::date;
  n int := 0; c int; u record; p jsonb; bucket jsonb; kind text; days int; last_ts timestamptz; last_day date; gap int; lab text; dkey text; petn text;
begin
  if extract(hour from v_local) < 9 or extract(hour from v_local) >= 20 then return 0; end if;
  for u in select user_id, payload from datasmith_pet.user_state where jsonb_typeof(payload->'pets') = 'array' loop
    for p in select * from jsonb_array_elements(u.payload->'pets') loop
      if jsonb_typeof(p->'groom') is distinct from 'object' or coalesce(p->>'id', '') = '' then continue; end if;
      if coalesce((u.payload->'petOff'->>(p->>'id'))::boolean, false) then continue; end if;
      bucket := case when jsonb_typeof(u.payload->'store'->(p->>'id')) = 'object' then u.payload->'store'->(p->>'id')
                     when u.payload->>'activePetId' = p->>'id' then u.payload else null end;
      if bucket is null or jsonb_typeof(bucket->'grooms') is distinct from 'array' then continue; end if;
      petn := coalesce(nullif(left(p->>'name', 30), ''), '반려동물');
      foreach kind in array array['bath', 'teeth'] loop
        begin days := (p->'groom'->>(case when kind = 'bath' then 'bathDays' else 'teethDays' end))::int; exception when others then days := 0; end;
        if days is null or days < 1 or days > 365 then continue; end if;
        begin
          select max((g->>'ts')::timestamptz) into last_ts from jsonb_array_elements(bucket->'grooms') g where g->>'kind' = kind and coalesce(g->>'ts', '') <> '';
        exception when others then last_ts := null; end;
        if last_ts is null then continue; end if;
        last_day := (last_ts at time zone 'Asia/Seoul')::date; gap := v_today - last_day;
        if gap < days then continue; end if;
        if not public.datasmith_notif_channel_ok(u.user_id, 'pet', '건강 및 생활', 'groom.due', 'in_app') then continue; end if;
        lab := case when kind = 'bath' then '목욕' else '양치' end;
        dkey := 'pet:groom.due:' || (p->>'id') || ':' || kind || ':' || to_char(last_day, 'YYYYMMDD') || ':' || days;
        insert into public.datasmith_notifications(user_id, svc, notification_type, title, body, href, important, category, event_id, dedupe_key)
        values (u.user_id, 'pet', 'event', petn || ' ' || lab || '할 때가 되었습니다',
                '마지막 ' || lab || ' 후 ' || gap || '일이 지났습니다(정해 둔 주기 ' || days || '일). 했다면 Pet의 「목욕·양치」에 기록해 주시길 바랍니다.',
                '/pet/', false, '건강 및 생활', 'pet:groom.due:' || kind, dkey)
        on conflict do nothing;
        get diagnostics c = row_count; n := n + c;
      end loop;
    end loop;
  end loop;
  return n;
end $fn$;
revoke all on function public.ds_pet_groom_due_notifications(timestamptz) from public, anon, authenticated;
grant execute on function public.ds_pet_groom_due_notifications(timestamptz) to service_role;

select cron.schedule('ds-pet-groom-due', '12 * * * *', $cron$select public.ds_pet_groom_due_notifications()$cron$);
select '1127 ok' as ok;
