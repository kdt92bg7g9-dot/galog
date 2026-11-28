-- [1268 되돌리기] 가족 초대 링크 함수와 표를 지웁니다. 이미 참여한 구성원(biz_members)과 가계부 기록은 그대로입니다.
-- 화면은 ledger/parts/01-load.js 의 FAMLINK_ON 을 false 로 돌리면 「구성원 초대하기」 단추가 사라집니다.
begin;
drop function if exists public.biz_join_link_create(uuid, jsonb);
drop function if exists public.biz_join_link_info(text);
drop function if exists public.biz_join_link_accept(text);
drop function if exists public.biz_join_link_revoke(uuid);
drop table if exists public.biz_join_links;
commit;
notify pgrst, 'reload schema';
