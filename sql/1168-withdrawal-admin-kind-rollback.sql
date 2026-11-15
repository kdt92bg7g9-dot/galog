-- [1168 되돌리기] 운영자 정리(admin) 구분을 없애고 예전처럼 모두 self 로 셉니다
update public.ds_withdrawals set kind = 'self' where id in (3, 4, 5, 6) and kind = 'admin';
do $d$ declare f text;
begin
  f := pg_get_functiondef('public.admin_withdrawals'::regproc); f := replace(replace(replace(f, ' and kind <> ''admin''', ''), ' and d.kind <> ''admin''', ''), 'd.kind <> ''admin'' and ', ''); f := replace(f, ' where kind <> ''admin'')', ')'); execute f;
  f := pg_get_functiondef('public.admin_withdrawal_reasons'::regproc); f := replace(replace(f, ' and d.kind <> ''admin''', ''), ' and kind <> ''admin''', ''); execute f;
end $d$;
-- 트리거 함수는 sql/1159-withdrawal-reasons.sql 의 ds_withdrawal_log 를 다시 실행
