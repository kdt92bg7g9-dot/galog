-- 1193 알림 받기 설정: 이미 보내고 있지만 목록에 없어 끌 수 없던 알림 분류를 목록에 더함 (2026-11-17 대표 지시 「알림 세분화」)
-- · 목록(datasmith_notif_events)에 줄만 더합니다. 이용자 기록·설정(datasmith_notif_prefs)은 바꾸지 않습니다.
-- · 분류 이름은 지금 실제로 보내는 알림의 분류와 같습니다(분류 단위 켜기·끄기는 datasmith_notif_channel_ok 가 그대로 처리).
-- · 필수 아님(화면은 이 SQL 이 없어도 작동). 되돌리기: 1193-notif-catalog-more-rollback.sql
insert into public.datasmith_notif_events (service, category, event_key, label)
select v.service, v.category, v.event_key, v.label
from (values
  ('os',      '크레딧',      'credit.earn',  '크레딧 받음'),
  ('os',      '공방',        'ws.title',     '공방 칭호·소식'),
  ('os',      '분석 보고서', 'fax',          '주간 보고서 도착'),
  ('pet',     '공동 보호자', 'coact',        '함께 돌보는 사람이 올린 기록')
) as v(service, category, event_key, label)
where not exists (
  select 1 from public.datasmith_notif_events e
  where e.service = v.service and e.category = v.category and e.event_key = v.event_key
);
