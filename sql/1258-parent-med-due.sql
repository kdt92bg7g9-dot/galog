-- 1258 부모님 복약 시각 · 병원 일정 알림(2026-11-27 대표 「부모님 투약 시간 알림 잘 가게」)
-- ✔ 운영 적용 2026-11-27(대표 「실행해」) — 함수 · 예약 작업 ds-parent-med-due(5분마다) 확인
-- · 대상: 부모님 기록을 계정에 저장(동의 3개 — senior/sync.js, 2026-12-28 부터 · 시험 계정 먼저)한 분의 ds_parent_state 본인 줄만.
--   동의하지 않은 분(기기에만 저장)은 서버에 기록이 없으므로 이 알림을 받지 않습니다 — 그분들은 앱 휴대폰 알림(datasmith-native.js, 기기 안 예약) · 화면 안 알림을 씁니다.
-- · 복약: 이용자가 「설정 › 복용 약」에 적은 약 · 시각만. 그 시각이 「지났고 30분 안」이며 그 시각 복약 체크가 없을 때만, 같은 약 · 날 · 시각은 한 번만(dedupe_key).
-- · 병원 일정: 마치지 않은 일정이 내일이면 오늘 19:00~19:30(이용자 시간대)에 한 번.
-- · 읽기만 합니다. 이용자 기록은 바꾸지 않습니다. 알림 끄기는 내 계정 알림 설정(돌봄 · 건강 및 생활)을 따릅니다.
-- · 되돌리기: sql/1258-parent-med-due-rollback.sql
create or replace function public.ds_parent_med_due_notifications(p_now timestamptz default now())
returns integer language plpgsql security definer set search_path to 'public' as $function$
declare
  v_tz text; v_local timestamp; v_today text; v_tmr text;
  n int := 0; c int; u record; p jsonb; m jsonb; e jsonb; t text; slot timestamp; hh int; ttl text; dkey text; pn text;
begin
  for u in select user_id, payload from public.ds_parent_state where jsonb_typeof(payload->'ps') = 'array' loop
    v_tz := public.ds_user_tz(u.user_id); v_local := p_now at time zone v_tz;
    v_today := to_char(v_local, 'YYYY-MM-DD'); v_tmr := to_char(v_local + interval '1 day', 'YYYY-MM-DD');
    for p in select * from jsonb_array_elements(u.payload->'ps') loop
      pn := left(coalesce(nullif(p->>'name', ''), '부모님'), 20);
      /* 복약 */
      if jsonb_typeof(p->'meds') = 'array' then
        for m in select * from jsonb_array_elements(p->'meds') loop
          if coalesce(m->>'name', '') = '' or jsonb_typeof(m->'times') is distinct from 'array' then continue; end if;
          for t in select jsonb_array_elements_text(m->'times') loop
            if t !~ '^\d\d:\d\d$' then continue; end if;
            slot := (v_today || ' ' || t)::timestamp;
            if slot > v_local or slot < v_local - interval '30 minutes' then continue; end if;
            if jsonb_typeof(u.payload->'ev') = 'array' and exists (
              select 1 from jsonb_array_elements(u.payload->'ev') x(v)
               where x.v->>'type' = 'med' and x.v->>'p' = p->>'id' and x.v->>'medId' = m->>'id' and coalesce(x.v->>'slot', '') = t
                 and to_char(to_timestamp((x.v->>'t')::numeric / 1000) at time zone v_tz, 'YYYY-MM-DD') = v_today) then continue; end if;
            if not public.datasmith_notif_channel_ok(u.user_id, 'pet', '건강 및 생활', 'parent.med.due', 'in_app') then continue; end if;
            hh := split_part(t, ':', 1)::int;
            ttl := case when hh < 12 then '오전 ' else '오후 ' end || (case when hh % 12 = 0 then 12 else hh % 12 end)
                   || case when split_part(t, ':', 2) = '00' then '시' else ':' || split_part(t, ':', 2) end || ' 복약: ' || left(m->>'name', 40);
            dkey := 'parent:med.due:' || coalesce(p->>'id', '') || ':' || coalesce(m->>'id', '') || ':' || v_today || ':' || t;
            insert into public.datasmith_notifications(user_id, svc, notification_type, title, body, href, important, category, dedupe_key)
            values (u.user_id, 'pet', 'event', ttl, pn || ' · 드셨으면 부모님 화면에서 그 시각을 눌러 체크하시길 바랍니다.', '/senior/?p=' || coalesce(p->>'id', ''), true, '건강 및 생활', dkey)
            on conflict do nothing;
            get diagnostics c = row_count; n := n + c;
          end loop;
        end loop;
      end if;
      /* 병원 일정 — 하루 전 저녁 */
      if v_local::time >= time '19:00' and v_local::time < time '19:30' and jsonb_typeof(u.payload->'ev') = 'array' then
        for e in select x.v from jsonb_array_elements(u.payload->'ev') x(v)
                  where x.v->>'type' = 'clinic' and x.v->>'p' = p->>'id' and coalesce((x.v->>'done')::boolean, false) = false
                    and to_char(to_timestamp((x.v->>'t')::numeric / 1000) at time zone v_tz, 'YYYY-MM-DD') = v_tmr loop
          if not public.datasmith_notif_channel_ok(u.user_id, 'pet', '건강 및 생활', 'parent.clinic.soon', 'in_app') then continue; end if;
          dkey := 'parent:clinic.soon:' || coalesce(e->>'id', '') || ':' || v_tmr;
          insert into public.datasmith_notifications(user_id, svc, notification_type, title, body, href, important, category, dedupe_key)
          values (u.user_id, 'pet', 'event', '내일 ' || to_char(to_timestamp((e->>'t')::numeric / 1000) at time zone v_tz, 'HH24:MI') || ' 병원 일정',
                  pn || ' · ' || left(coalesce(nullif(concat_ws(' · ', nullif(e->>'place', ''), nullif(e->>'dept', '')), ''), '병원 일정'), 60), '/senior/?p=' || coalesce(p->>'id', ''), true, '건강 및 생활', dkey)
          on conflict do nothing;
          get diagnostics c = row_count; n := n + c;
        end loop;
      end if;
    end loop;
  end loop;
  return n;
end $function$;
revoke all on function public.ds_parent_med_due_notifications(timestamptz) from public, anon, authenticated;
grant execute on function public.ds_parent_med_due_notifications(timestamptz) to service_role;

select cron.unschedule('ds-parent-med-due') where exists (select 1 from cron.job where jobname = 'ds-parent-med-due');
select cron.schedule('ds-parent-med-due', '*/5 * * * *', $c$select case when public.ds_parent_med_due_notifications() > 0 then net.http_post(url := 'https://rnyfvhttbqkuaixotloc.supabase.co/functions/v1/notify-run', headers := jsonb_build_object('Content-Type','application/json','x-cron-secret',(select decrypted_secret from vault.decrypted_secrets where name='ds_cron_secret')), body := '{}'::jsonb, timeout_milliseconds := 120000) end$c$);
select '1258 ok' as ok;
