-- 1134 되돌리기 — 서버의 2단계 인증 확인을 끄고(화면 잠금은 그대로), 백업 사본 자동 삭제 예약을 없앱니다. 이미 지워진 사본은 되돌릴 수 없습니다.
alter role authenticator reset pgrst.db_pre_request;
notify pgrst, 'reload config';
select cron.unschedule(jobid) from cron.job where jobname = 'ds-backup-schema-purge';
drop function if exists public.ds_backup_schema_purge();
-- 함수 ds_request_gate 는 설정을 지운 뒤에만 지웁니다(먼저 지우면 모든 요청이 실패합니다).
drop function if exists public.ds_request_gate();
select '1134 rollback ok' as ok;
