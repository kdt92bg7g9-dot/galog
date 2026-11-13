-- 1127 되돌리기: 목욕·양치 주기 알림을 끕니다. 이미 만들어진 알림과 기록은 건드리지 않습니다.
select cron.unschedule('ds-pet-groom-due');
drop function if exists public.ds_pet_groom_due_notifications(timestamptz);
select '1127 rollback ok' as ok;
