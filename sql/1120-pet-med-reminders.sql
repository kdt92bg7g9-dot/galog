-- 1120 Pet 투약 시각 알림 (2026-11-12 대표 지시: 약을 처음 적을 때 정한 시각마다 「먹일 때가 됐다」고 알림)
-- · Pet 기록(datasmith_pet.user_state.payload)의 약·먹이는 시각을 읽어, 곧 다가오는 시각(지금부터 60분 안)이나 방금 지난 시각(30분 안)인데
--   아직 「먹였습니다」 기록이 없으면 알림을 하나 만듭니다. 같은 약·같은 날·같은 시각은 한 번만(dedupe_key).
-- · 예약 실행기(1시간마다, 서비스 키)가 부릅니다. 그래서 알림은 정한 시각보다 최대 약 45분 먼저 갈 수 있고, 제목에 시각을 적습니다.
-- · 읽기만 합니다. 이용자 데이터는 바꾸지 않습니다. 「내 화면에 보일 프로필」에서 끈 아이의 약은 알리지 않습니다.
-- · 알림 종류(pet · 건강 및 생활 · med.due)를 등록해 내 계정 ▸ 알림 설정에서 끌 수 있습니다. 재실행 안전.
-- · 되돌리기: sql/1120-pet-med-reminders-rollback.sql
insert into public.datasmith_notif_events (service, category, event_key, label)
select 'pet', '건강 및 생활', 'med.due', '투약 시각 알림'
where not exists (select 1 from public.datasmith_notif_events e where e.service = 'pet' and e.event_key = 'med.due');

create or replace function public.ds_pet_med_due_notifications(p_now timestamptz default now())
returns integer language plpgsql security definer set search_path to 'public' as $fn$
declare
  v_local timestamp := p_now at time zone 'Asia/Seoul';
  v_today text := to_char(v_local, 'YYYY-MM-DD');
  n int := 0; c int; u record; b record; m jsonb; t text; slot timestamp; hh int; ttl text; bdy text; dkey text; petn text; ts jsonb;
begin
  for u in select user_id, payload from datasmith_pet.user_state where payload ? 'store' and jsonb_typeof(payload->'store') = 'object' loop
    for b in select e.key pid, e.value bucket from jsonb_each(u.payload->'store') e loop
      if jsonb_typeof(b.bucket->'meds') is distinct from 'array' then continue; end if;
      if coalesce((u.payload->'petOff'->>b.pid)::boolean, false) then continue; end if;
      select x->>'name' into petn from jsonb_array_elements(case when jsonb_typeof(u.payload->'pets') = 'array' then u.payload->'pets' else '[]'::jsonb end) x where x->>'id' = b.pid limit 1;
      for m in select * from jsonb_array_elements(b.bucket->'meds') loop
        if coalesce(m->>'name', '') = '' or jsonb_typeof(m->'times') is distinct from 'array' then continue; end if;
        if coalesce(m->>'start', '') > v_today then continue; end if;
        if coalesce(m->>'end', '') <> '' and m->>'end' < v_today then continue; end if;
        -- 그날 기준의 시각: 바뀐 내역 중 「오늘보다 뒤에 바뀐 것」이 있으면 바뀌기 전 시각(보통은 지금 시각표)
        ts := m->'times';
        for t in select jsonb_array_elements_text(ts) loop
          if t !~ '^\d\d:\d\d$' then continue; end if;
          slot := (v_today || ' ' || t)::timestamp;
          if slot > v_local + interval '60 minutes' or slot < v_local - interval '30 minutes' then continue; end if;
          if jsonb_typeof(b.bucket->'medLogs') = 'array' and exists (
            select 1 from jsonb_array_elements(b.bucket->'medLogs') l where l->>'medId' = m->>'id' and l->>'day' = v_today and l->>'slot' = t) then continue; end if;
          if not public.datasmith_notif_channel_ok(u.user_id, 'pet', '건강 및 생활', 'med.due', 'in_app') then continue; end if;
          hh := split_part(t, ':', 1)::int;
          ttl := case when hh < 12 then '오전 ' else '오후 ' end || (case when hh % 12 = 0 then 12 else hh % 12 end)
                 || case when split_part(t, ':', 2) = '00' then '시' else ':' || split_part(t, ':', 2) end
                 || ' 투약: ' || left(m->>'name', 40) || case when coalesce(m->>'dose', '') <> '' then ' ' || left(m->>'dose', 30) else '' end;
          bdy := coalesce(nullif(petn, '') || ' · ', '') || '먹였으면 Pet에서 「먹였습니다」를 눌러 주십시오.';
          dkey := 'pet:med.due:' || b.pid || ':' || coalesce(m->>'id', '') || ':' || v_today || ':' || t;
          insert into public.datasmith_notifications(user_id, svc, notification_type, title, body, href, important, category, dedupe_key)
          values (u.user_id, 'pet', 'event', ttl, bdy, '/pet/', true, '건강 및 생활', dkey)
          on conflict do nothing;
          get diagnostics c = row_count; n := n + c;
        end loop;
      end loop;
    end loop;
  end loop;
  return n;
end $fn$;
revoke all on function public.ds_pet_med_due_notifications(timestamptz) from public, anon, authenticated;
grant execute on function public.ds_pet_med_due_notifications(timestamptz) to service_role;
select '1120 ok' as ok;
