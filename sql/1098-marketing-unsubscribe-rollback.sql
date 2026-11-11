-- 1098 되돌리기: 수신 거부 링크가 더 이상 작동하지 않아요(이미 꺼진 동의 표시는 그대로).
begin;
drop function if exists public.ds_marketing_unsubscribe(uuid, text);
drop function if exists public.ds_marketing_token(uuid);
drop table if exists public.ds_marketing_secret;
commit;
select '1098 되돌리기 완료' as result;
