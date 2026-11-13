-- 1138 — Pet 그루밍 주기 알림에 빗질·발톱 정리 추가 (2026-11-13 대표 지시)
--  · 선택. 1127(목욕·양치 주기 알림)의 함수를 바꿔, 프로필에 정해 둔 빗질·발톱 정리 주기(brushDays·nailDays)도 같은 방식으로 알립니다.
--  · 받침 있는 이름은 「탄이 빗질할 때가 되었습니다」처럼(1137 의 ds_ko_name_i 사용). 안내 문구의 메뉴 이름을 「그루밍」으로.
--  · 알림 설정 이름을 「그루밍 주기 알림」으로(켜고 끈 설정 값은 그대로). 이용자 기록은 바꾸지 않습니다. 재실행 안전.
--  · 되돌리기: sql/1127-pet-groom-due.sql 의 함수 부분을 다시 실행
update public.datasmith_notif_events set label = '그루밍 주기 알림' where service = 'pet' and event_key = 'groom.due';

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
      petn := public.ds_ko_name_i(coalesce(nullif(left(p->>'name', 30), ''), '반려동물'));
      foreach kind in array array['bath', 'teeth', 'brush', 'nail'] loop
        begin days := (p->'groom'->>(case kind when 'bath' then 'bathDays' when 'teeth' then 'teethDays' when 'brush' then 'brushDays' else 'nailDays' end))::int; exception when others then days := 0; end;
        if days is null or days < 1 or days > 365 then continue; end if;
        begin
          select max((g->>'ts')::timestamptz) into last_ts from jsonb_array_elements(bucket->'grooms') g where g->>'kind' = kind and coalesce(g->>'ts', '') <> '';
        exception when others then last_ts := null; end;
        if last_ts is null then continue; end if;
        last_day := (last_ts at time zone 'Asia/Seoul')::date; gap := v_today - last_day;
        if gap < days then continue; end if;
        if not public.datasmith_notif_channel_ok(u.user_id, 'pet', '건강 및 생활', 'groom.due', 'in_app') then continue; end if;
        lab := case kind when 'bath' then '목욕' when 'teeth' then '양치' when 'brush' then '빗질' else '발톱 정리' end;
        dkey := 'pet:groom.due:' || (p->>'id') || ':' || kind || ':' || to_char(last_day, 'YYYYMMDD') || ':' || days;
        insert into public.datasmith_notifications(user_id, svc, notification_type, title, body, href, important, category, event_id, dedupe_key)
        values (u.user_id, 'pet', 'event', petn || ' ' || lab || '할 때가 되었습니다',
                '마지막 ' || lab || ' 후 ' || gap || '일이 지났습니다(정해 둔 주기 ' || days || '일). 했다면 Pet의 「그루밍」에 기록해 주시길 바랍니다.',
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

select '1138 ok' as ok;
