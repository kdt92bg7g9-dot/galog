-- 1223 돌봄 투약 알림을 정한 시각에 맞게 (2026-11-20 대표 승인)
-- ✔ 운영 적용 2026-11-20(대표 승인)
-- · 예전: 1시간에 한 번(ds-notify-run, 매시 17분) 확인 → 정한 시각보다 최대 약 45분 먼저 알림이 갈 수 있었음.
-- · 이제: 5분마다 확인(ds-pet-med-due). 정한 시각이 「지났고 30분 안」이며 아직 투약 완료 기록이 없을 때만 알림을 만듭니다.
--   → 알림은 정한 시각부터 5분 안쪽에 갑니다(먼저 가지 않음). 새 알림이 생겼을 때만 보내기(notify-run)를 부릅니다.
-- · 알림 글: 「먹였습니다」 → 화면 단추 이름 「투약 완료」, 「Pet」 → 「돌봄」.
-- · 읽기만 합니다. 이용자 데이터는 바꾸지 않습니다. 같은 약 · 같은 날 · 같은 시각은 한 번만(dedupe_key, 예전과 같음).
-- · 되돌리기: sql/1223-pet-med-due-5min-rollback.sql
create or replace function public.ds_pet_med_due_notifications(p_now timestamp with time zone default now())
returns integer language plpgsql security definer set search_path to 'public' as $function$
declare
  v_local timestamp; v_ew boolean;
  v_today text;
  n int := 0; c int; u record; b record; m jsonb; t text; slot timestamp; hh int; ttl text; bdy text; dkey text; petn text; ts jsonb;
begin
  for u in select user_id, payload from datasmith_pet.user_state where payload ? 'store' and jsonb_typeof(payload->'store') = 'object' loop
    v_local := p_now at time zone public.ds_user_tz(u.user_id); v_today := to_char(v_local, 'YYYY-MM-DD'); v_ew := public.ds_is_everwalk(u.user_id);
    for b in select e.key pid, e.value bucket from jsonb_each(u.payload->'store') e loop
      if jsonb_typeof(b.bucket->'meds') is distinct from 'array' then continue; end if;
      if coalesce((u.payload->'petOff'->>b.pid)::boolean, false) then continue; end if;
      select x->>'name' into petn from jsonb_array_elements(case when jsonb_typeof(u.payload->'pets') = 'array' then u.payload->'pets' else '[]'::jsonb end) x where x->>'id' = b.pid limit 1;
      for m in select * from jsonb_array_elements(b.bucket->'meds') loop
        if coalesce(m->>'name', '') = '' or jsonb_typeof(m->'times') is distinct from 'array' then continue; end if;
        if coalesce(m->>'start', '') > v_today then continue; end if;
        if coalesce(m->>'end', '') <> '' and m->>'end' < v_today then continue; end if;
        ts := m->'times';
        for t in select jsonb_array_elements_text(ts) loop
          if t !~ '^\d\d:\d\d$' then continue; end if;
          slot := (v_today || ' ' || t)::timestamp;
          if slot > v_local or slot < v_local - interval '30 minutes' then continue; end if;
          if jsonb_typeof(b.bucket->'medLogs') = 'array' and exists (
            select 1 from jsonb_array_elements(b.bucket->'medLogs') l where l->>'medId' = m->>'id' and l->>'day' = v_today and l->>'slot' = t) then continue; end if;
          if not public.datasmith_notif_channel_ok(u.user_id, 'pet', '건강 및 생활', 'med.due', 'in_app') then continue; end if;
          hh := split_part(t, ':', 1)::int;
          ttl := case when hh < 12 then '오전 ' else '오후 ' end || (case when hh % 12 = 0 then 12 else hh % 12 end)
                 || case when split_part(t, ':', 2) = '00' then '시' else ':' || split_part(t, ':', 2) end
                 || ' 투약: ' || left(m->>'name', 40) || case when coalesce(m->>'dose', '') <> '' then ' ' || left(m->>'dose', 30) else '' end;
          bdy := coalesce(nullif(petn, '') || ' · ', '') || '먹였으면 돌봄에서 「투약 완료」를 눌러 주시길 바랍니다.';
          dkey := 'pet:med.due:' || b.pid || ':' || coalesce(m->>'id', '') || ':' || v_today || ':' || t;
          insert into public.datasmith_notifications(user_id, svc, notification_type, title, body, href, important, category, dedupe_key)
          values (u.user_id, 'pet', 'event', ttl, bdy, case when v_ew then '/care/' else '/pet/' end, true, '건강 및 생활', dkey)
          on conflict do nothing;
          get diagnostics c = row_count; n := n + c;
        end loop;
      end loop;
    end loop;
  end loop;
  return n;
end $function$;
revoke all on function public.ds_pet_med_due_notifications(timestamptz) from public, anon, authenticated;
grant execute on function public.ds_pet_med_due_notifications(timestamptz) to service_role;

select cron.unschedule('ds-pet-med-due') where exists (select 1 from cron.job where jobname = 'ds-pet-med-due');
select cron.schedule('ds-pet-med-due', '*/5 * * * *', $c$select case when public.ds_pet_med_due_notifications() > 0 then net.http_post(url := 'https://rnyfvhttbqkuaixotloc.supabase.co/functions/v1/notify-run', headers := jsonb_build_object('Content-Type','application/json','x-cron-secret',(select decrypted_secret from vault.decrypted_secrets where name='ds_cron_secret')), body := '{}'::jsonb, timeout_milliseconds := 120000) end$c$);
select '1223 ok' as ok;
