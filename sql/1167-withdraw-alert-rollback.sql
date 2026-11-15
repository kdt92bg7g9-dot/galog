-- [1167 되돌리기] 탈퇴 알림 끄기(이미 만들어진 알림은 그대로)
drop trigger if exists ds_withdraw_alert on public.ds_withdrawals;
drop function if exists public.ds_withdraw_alert();
select '1167 rollback ok' as ok;
