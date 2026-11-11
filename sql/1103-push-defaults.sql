-- 1103 · 브라우저(푸시) 알림이 오지 않던 문제
-- 원인 ① 알림 설정 표가 서비스 이름을 5개(envelope·asset·pet·os·cv)만 받아서, 「알림 켜기」를 누를 때
--        7개 서비스(+business·workout)를 한꺼번에 저장하는 요청이 통째로 실패 → 「푸시 켬」 기본값이 저장되지 않음.
-- 원인 ② 설정이 없으면 푸시는 「끔」으로 판단 → 푸시 구독은 있어도 아무것도 보내지 않음.
-- 조치 ① 설정 표가 business·workout 도 받도록 허용 범위만 넓힘(기존 값 변경 없음).
--      ② 설정이 하나도 없을 때의 기본값: 앱 안 알림 + 푸시 = 켬(이메일은 그대로 끔).
--         푸시는 이용자가 직접 「알림 켜기」로 구독한 기기에만 가고, 이용자가 끈 설정(행)은 그대로 존중.
--         광고성 알림(팀 공지·사용 목표)은 발송 쪽에서 마케팅 동의·야간 제한을 따로 확인(notify-channels.js).
-- 이용자 데이터 변경 없음(새 행 추가·기존 값 변경 모두 없음).
-- 되돌리기: sql/1103-push-defaults-rollback.sql

alter table public.datasmith_notif_prefs drop constraint if exists datasmith_notif_prefs_service_check;
alter table public.datasmith_notif_prefs add constraint datasmith_notif_prefs_service_check
  check (service = any (array['envelope','asset','pet','os','cv','business','workout']));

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
    p_channel in ('in_app', 'push'))
$function$;
