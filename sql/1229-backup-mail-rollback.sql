-- 1229 되돌리기: 백업 메일 보내기 기록 표와 함수를 지웁니다(이용자 기록 아님 — 보낸 시각만 있던 표)
drop function if exists public.ds_backup_mail_undo();
drop function if exists public.ds_backup_mail_claim();
drop table if exists public.ds_backup_mail_log;
