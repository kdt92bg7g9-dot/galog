-- 1126 되돌리기: 데이터 서버의 매시간 알림 예약을 끕니다. 그다음 .github/workflows/scheduled.yml 의 '17 * * * *' 예약을 다시 켜야 알림이 이어집니다
-- (GitHub 쪽은 예전 브라우저 알림 키를 쓰므로, 화면의 공개 키(datasmith-webpush.js)도 예전 값으로 되돌려야 합니다).
select cron.unschedule('ds-notify-run');
select '1126 rollback ok' as ok;
