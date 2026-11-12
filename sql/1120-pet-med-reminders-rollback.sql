-- 1120 되돌리기: 투약 시각 알림 함수와 알림 종류를 지웁니다. 이용자 데이터와 이미 만들어진 알림은 건드리지 않습니다.
drop function if exists public.ds_pet_med_due_notifications(timestamptz);
delete from public.datasmith_notif_events where service = 'pet' and event_key = 'med.due';
select '1120 rollback ok' as ok;
