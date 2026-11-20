-- 1230 되돌리기: 예전 그대로(INVOKER, anon 실행 가능)
CREATE OR REPLACE FUNCTION public.push_service_notification(p_svc text, p_type text, p_title text, p_body text, p_href text, p_dedupe text, p_important boolean DEFAULT false)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare v_cat text; v_evt text;
begin
  p_svc := public.ds_svc_norm(p_svc);
  if p_title is null or p_title = '' then raise exception 'INVALID_NOTIFICATION'; end if;
  if p_svc = 'pet' then
    if p_type = 'walk_nudge' then v_cat := '챙김 알림'; v_evt := 'nudge.walk';
    elsif p_type in ('water_drop', 'water_spike', 'water_missing', 'kcal_shift') then v_cat := '챙김 알림'; v_evt := 'nudge.intake';
    elsif p_type in ('vax_soon', 'vax_overdue') then v_cat := '챙김 알림'; v_evt := 'nudge.vax';
    end if;
  end if;
  if v_cat is not null and not public.datasmith_notif_channel_ok(auth.uid(), p_svc, v_cat, v_evt, 'in_app') then return; end if;
  insert into public.datasmith_notifications(user_id, svc, notification_type, title, body, href, important, dedupe_key, category)
  values (auth.uid(), coalesce(nullif(p_svc,''), 'os'), coalesce(nullif(p_type,''), 'event'),
          p_title, coalesce(p_body,''), coalesce(nullif(p_href,''), '/'), coalesce(p_important, false), nullif(p_dedupe, ''), v_cat)
  on conflict do nothing;
end $function$;
grant execute on function public.push_service_notification(text,text,text,text,text,text,boolean) to anon, authenticated;
