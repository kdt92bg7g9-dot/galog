-- 1133 되돌리기 — 요청 표와 함수를 없앱니다. 이미 수락해서 켜진 공유(ds_link_shares)는 그대로 둡니다(각자 스위치로 끌 수 있음).
drop function if exists public.ds_share_request(uuid, text);
drop function if exists public.ds_share_respond(uuid, boolean);
drop function if exists public.ds_share_requests_list();
drop function if exists public._ds_share_label(text);
drop table if exists public.ds_share_requests;
notify pgrst, 'reload schema';
select '1133 rollback ok' as ok;
