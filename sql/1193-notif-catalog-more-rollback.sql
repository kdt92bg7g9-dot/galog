-- 1193 되돌리기: 더한 목록 줄만 지웁니다(이용자 설정은 그대로 두며, 목록에 없는 설정은 화면에 보이지 않을 뿐 영향이 없습니다).
delete from public.datasmith_notif_events
where (service, category, event_key) in (
  ('os','크레딧','credit.earn'), ('os','공방','ws.title'), ('os','분석 보고서','fax'),
  ('pet','공동 보호자','coact'));
