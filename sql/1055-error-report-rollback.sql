-- 1055 되돌리기: 오류 보고 기능 제거 (접수 기록도 함께 삭제됩니다)
drop function if exists public.ds_error_report_list(int);
drop function if exists public.ds_error_report(text,text,text,text,text,text,text);
drop function if exists public.ds_report_notify(uuid,text,text,text,text);
drop table if exists public.ds_error_reports;
delete from public.livera_notif_events where service = 'os' and category = '오류 보고' and event_key = 'report.error';
