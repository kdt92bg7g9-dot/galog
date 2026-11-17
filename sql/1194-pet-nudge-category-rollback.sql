-- 1194 되돌리기: 함수를 예전 모양으로, 더한 목록 3줄을 지움(이용자 설정·이미 온 알림은 그대로)
create or replace function public.push_service_notification(p_svc text, p_type text, p_title text, p_body text, p_href text, p_dedupe text, p_important boolean default false)
 returns void
 language plpgsql
 set search_path to 'public'
as $function$
begin
  p_svc := public.ds_svc_norm(p_svc);
  if p_title is null or p_title = '' then raise exception 'INVALID_NOTIFICATION'; end if;
  insert into public.datasmith_notifications(user_id, svc, notification_type, title, body, href, important, dedupe_key)
  values (auth.uid(), coalesce(nullif(p_svc,''), 'os'), coalesce(nullif(p_type,''), 'event'),
          p_title, coalesce(p_body,''), coalesce(nullif(p_href,''), '/'), coalesce(p_important, false), nullif(p_dedupe, ''))
  on conflict do nothing;
end $function$;
delete from public.datasmith_notif_events where service = 'pet' and category = '챙김 알림' and event_key in ('nudge.walk', 'nudge.intake', 'nudge.vax');
