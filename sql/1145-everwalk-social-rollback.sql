-- [1145 되돌리기] Everwalk 친구·마지막 접속·선물·공동 보호자 공유
-- 주의: 친구 관계·선물 기록·마지막 접속 시각이 함께 지워집니다(Everwalk 프로필 자체는 그대로).
--       「함께 쓰기」의 everwalk 공유 스위치 값(ds_link_shares 의 everwalk 줄)도 지워야 허용 목록을 되돌릴 수 있어 함께 지웁니다.
drop function if exists public.everwalk_coguard_pets();
drop function if exists public.everwalk_gift_seen(uuid[]);
drop function if exists public.everwalk_gift_inbox();
drop function if exists public.everwalk_gift_send(uuid, integer, text, text);
drop function if exists public.everwalk_friend_list();
drop function if exists public.everwalk_friend_remove(uuid);
drop function if exists public.everwalk_friend_respond(uuid, boolean);
drop function if exists public.everwalk_friend_request(uuid);
drop function if exists public.everwalk_touch();
drop function if exists public._ew_pets(jsonb);
drop function if exists public._ew_uid(uuid);
drop table if exists public.everwalk_gifts;
drop table if exists public.everwalk_friends;
drop table if exists public.everwalk_seen;

delete from public.ds_link_shares where service_key = 'everwalk';
alter table public.ds_link_shares drop constraint if exists ds_link_shares_service_key_check;
alter table public.ds_link_shares add constraint ds_link_shares_service_key_check
  check (service_key in ('asset','pet','cv','business','workout','calendar'));
do $$
declare d text;
begin
  d := pg_get_functiondef('public.ds_link_set_share(uuid,text,boolean,jsonb)'::regprocedure);
  if position(',''everwalk'')' in d) > 0 then execute replace(d, ',''everwalk'')', ')'); end if;
  if to_regprocedure('public.ds_share_request(uuid,text)') is not null then
    d := pg_get_functiondef('public.ds_share_request(uuid,text)'::regprocedure);
    if position(',''everwalk'')' in d) > 0 then execute replace(d, ',''everwalk'')', ')'); end if;
  end if;
  if to_regprocedure('public._ds_share_label(text)') is not null then
    d := pg_get_functiondef('public._ds_share_label(text)'::regprocedure);
    if position('when ''everwalk'' then ''Pet Everwalk'' ' in d) > 0 then execute replace(d, 'when ''everwalk'' then ''Pet Everwalk'' ', ''); end if;
  end if;
end $$;
