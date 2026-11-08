-- [1030 롤백] Workout 함께 운동 — 새 표·함수만 삭제(기존 운동 기록 영향 없음). 파티 기록은 삭제됩니다.
drop trigger if exists wk_share_break on public.ds_link_shares;
drop trigger if exists wk_link_del_break on public.ds_links;
drop function if exists public._wk_trg_share();
drop function if exists public._wk_trg_link_del();
drop function if exists public._wk_break(uuid, uuid);
drop function if exists public.wk_party_cheer(uuid, uuid);
drop function if exists public.wk_party_list();
drop function if exists public.wk_party_get(uuid);
drop function if exists public.wk_party_update(uuid, jsonb);
drop function if exists public.wk_party_end(uuid);
drop function if exists public.wk_party_leave(uuid);
drop function if exists public.wk_party_respond(uuid, boolean);
drop function if exists public.wk_party_create(text, text, uuid[]);
drop function if exists public._wk_party_live(uuid);
drop function if exists public._wk_mutual(uuid, uuid);
drop table if exists public.wk_party_cheers;
drop table if exists public.wk_party_members;
drop table if exists public.wk_parties;
