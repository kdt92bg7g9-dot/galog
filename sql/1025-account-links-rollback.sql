-- 1025 되돌리기: 통합 함께 쓰기 새 표·함수만 삭제합니다. 각 서비스의 기존 함께 쓰기 데이터·기록은 영향 없습니다.
-- (계정 간 연결 요청·공유 설정·고유 ID 가 삭제됩니다)
drop function if exists public.ds_shared_with_me(text);
drop function if exists public.ds_can_view(uuid, text);
drop function if exists public.ds_link_set_share(uuid, text, boolean, jsonb);
drop function if exists public.ds_link_list();
drop function if exists public.ds_link_remove(uuid);
drop function if exists public.ds_link_respond(uuid, boolean);
drop function if exists public.ds_link_request(text);
drop function if exists public._ds_mig_link(uuid, uuid, uuid, text);
drop function if exists public._ds_disp(uuid);
drop function if exists public.ds_my_code();
drop table if exists public.ds_link_attempts;
drop table if exists public.ds_link_shares;
drop table if exists public.ds_links;
drop table if exists public.ds_profiles;
