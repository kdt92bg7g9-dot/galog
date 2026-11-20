-- 1230 서비스 알림(push_service_notification)이 막혀 있던 것 고침(2026-11-20 대표 테스트 보고에서 발견: 장부 예산 알림 → 403 permission denied for function datasmith_notif_channel_ok).
-- 원인: 보안 정리(1219)로 datasmith_notif_channel_ok 실행 권한을 거뒀는데, 이를 부르는 이 함수가 호출자 권한(INVOKER)이라 모든 호출이 실패. 이 함수를 SECURITY DEFINER 로 바꾸고, 로그인한 본인에게만 알림을 남기도록 맨 위에서 확인합니다(내용은 그대로).
-- 되돌리기: 1230-push-notif-fix-rollback.sql
CREATE OR REPLACE FUNCTION public.push_service_notification(p_svc text, p_type text, p_title text, p_body text, p_href text, p_dedupe text, p_important boolean DEFAULT false)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_cat text; v_evt text;
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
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
revoke all on function public.push_service_notification(text,text,text,text,text,text,boolean) from public, anon;
grant execute on function public.push_service_notification(text,text,text,text,text,text,boolean) to authenticated;
