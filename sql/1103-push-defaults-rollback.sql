-- 1103 되돌리기: 설정이 없을 때 푸시 기본값을 다시 「끔」으로. (허용 범위 확장은 되돌리지 않음 — business·workout 행이 생겼으면 되돌릴 때 실패하므로)
create or replace function public.datasmith_notif_channel_ok(p_user uuid, p_service text, p_category text, p_event text, p_channel text)
 returns boolean language sql stable security definer set search_path to 'public'
as $function$
  select coalesce(
    (select case p_channel when 'in_app' then in_app_enabled when 'push' then push_enabled else email_enabled end
       from public.datasmith_notif_prefs
      where user_id = p_user and service = public.ds_svc_norm(p_service) and event_key = p_event limit 1),
    (select case p_channel when 'in_app' then in_app_enabled when 'push' then push_enabled else email_enabled end
       from public.datasmith_notif_prefs
      where user_id = p_user and service = public.ds_svc_norm(p_service) and category = p_category and event_key = '*' limit 1),
    (select case p_channel when 'in_app' then in_app_enabled when 'push' then push_enabled else email_enabled end
       from public.datasmith_notif_prefs
      where user_id = p_user and service = public.ds_svc_norm(p_service) and category = '*' and event_key = '*' limit 1),
    p_channel = 'in_app')
$function$;
