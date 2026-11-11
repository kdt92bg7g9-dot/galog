-- 1093 되돌리기: 승인/철회 함수와 알림 연결만 되돌려요. 이미 승인·철회로 처리된 기록(상태 칸)과 발급된 코드는 이용자 기록이라 지우지 않아요.
-- 발급 함수 · 상태 함수 · 집계 함수는 1085(+1091·1092)를 다시 실행하면 원래 문장으로 돌아가요.
begin;
drop function if exists public.ds_trial_review_list();
drop function if exists public.ds_trial_review_decide(uuid, text, text, text);
drop function if exists public._ds_trial_notify_admins(text, text, text);
create or replace function public._ds_trial_notify_admins(p_title text, p_body text)
returns void language plpgsql volatile security definer set search_path = public, pg_temp as $f$
begin return; end $f$;
revoke all on function public._ds_trial_notify_admins(text, text) from public, anon, authenticated;
commit;
select '1093 함수 되돌림(상태 칸·처리 기록은 보존). 1085 를 다시 실행해 발급·상태·집계 함수를 원문으로 되돌리세요.' as result;
