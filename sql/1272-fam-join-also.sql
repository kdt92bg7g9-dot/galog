-- 1272 가족 초대 링크로 함께 쓰는 것까지 한 번에 (2026-11-29 대표 「다 같이 연결과 동시에 켜지게 · 차라리 연결할 때 연결하고자 하는 걸 물어보던지」)
-- 가족 초대 링크(sql/1268)는 가계부 구성원만 만들었음 → 초대받은 분 화면에 반려동물 프로필이 안 보임(반려동물 기록은 「함께 쓰기」로 따로 연결해야 했음).
-- 이제 초대하는 사람이 링크를 만들 때 「반려동물 기록도 함께」를 고르면, 링크로 참여하는 순간 두 사람이 연결되고(ds_links) 반려동물 함께 쓰기(ds_link_shares 'pet')가 양쪽 모두 켜짐
--   → 기존 장치(ds_share_sync → _ds_sync_service)가 서로의 반려동물에 공동 보호자로 넣음. 반려동물 함께 쓰기는 원래 서로 주고받는 구조(양쪽이 켜야 이어짐).
-- 이용자 기록은 바꾸지 않음. 끄는 곳은 지금처럼 내 계정 「함께 쓰기」. 영유아 · 부모님 기록(건강 정보 · 따로 동의)은 넣지 않음.
begin;

alter table public.biz_join_links add column if not exists also jsonb not null default '{}'::jsonb;

create or replace function public._biz_join_also_pet(p_owner uuid, p_me uuid) returns void language plpgsql security definer set search_path to 'public' as $$
declare a uuid := least(p_owner, p_me); b uuid := greatest(p_owner, p_me); lid uuid; st text;
begin
  if p_owner is null or p_me is null or p_owner = p_me then return; end if;
  select id, status into lid, st from public.ds_links where user_a = a and user_b = b for update;
  if lid is null then
    insert into public.ds_links(user_a, user_b, requested_by, status, accepted_at) values (a, b, p_owner, 'accepted', now()) returning id into lid;
  elsif st = 'pending' then
    update public.ds_links set status = 'accepted', accepted_at = now() where id = lid;
  end if;
  insert into public.ds_link_shares(link_id, owner_id, service_key, enabled, scope) values (lid, p_owner, 'pet', true, '{}'::jsonb), (lid, p_me, 'pet', true, '{}'::jsonb)
  on conflict (link_id, owner_id, service_key) do update set enabled = true, updated_at = now();
end $$;
revoke all on function public._biz_join_also_pet(uuid, uuid) from public, anon, authenticated;

-- 링크 만들기(함께 쓰는 것 고르기 포함). 예전 biz_join_link_create 는 그대로 둠(가계부만)
create or replace function public.biz_join_link_make(p_profile uuid, p_perms jsonb, p_also jsonb) returns text language plpgsql security definer set search_path to 'public' as $$
declare me uuid := auth.uid(); tok text; n int;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if public.biz_owner_of(p_profile) is distinct from me then raise exception 'NOT_MASTER'; end if;
  if not exists (select 1 from public.biz_profiles p where p.id = p_profile and p.template_key = 'family') then raise exception 'NOT_FAMILY'; end if;
  select count(*) into n from public.biz_join_links where created_by = me and created_at > now() - interval '1 day';
  if n >= 20 then raise exception 'TOO_MANY_REQUESTS'; end if;
  select count(*) into n from public.biz_members where profile_id = p_profile;
  if n >= 30 then raise exception 'TOO_MANY_MEMBERS'; end if;
  tok := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  insert into public.biz_join_links(profile_id, token_hash, perms, created_by, expires_at, also)
  values (p_profile, encode(sha256(convert_to(tok, 'UTF8')), 'hex'), public.biz_clean_perms(coalesce(p_perms, '{}'::jsonb)), me, now() + interval '7 days',
          case when (p_also->>'pet') = 'true' then jsonb_build_object('pet', true) else '{}'::jsonb end);
  return tok;
end $$;
revoke all on function public.biz_join_link_make(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.biz_join_link_make(uuid, jsonb, jsonb) to authenticated;

create or replace function public.biz_join_link_info(p_token text) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare me uuid := auth.uid(); l public.biz_join_links%rowtype; pn text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if coalesce(p_token, '') !~ '^[A-Za-z0-9]{32,64}$' then return jsonb_build_object('ok', false, 'why', 'INVALID'); end if;
  if (select count(*) from public.biz_invite_attempts where user_id = me and at > now() - interval '10 minutes') >= 10 then return jsonb_build_object('ok', false, 'why', 'TOO_MANY'); end if;
  select * into l from public.biz_join_links where token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex');
  if not found then insert into public.biz_invite_attempts(user_id) values (me); return jsonb_build_object('ok', false, 'why', 'INVALID'); end if;
  if l.revoked_at is not null then return jsonb_build_object('ok', false, 'why', 'REVOKED'); end if;
  if l.expires_at <= now() then return jsonb_build_object('ok', false, 'why', 'EXPIRED'); end if;
  select name into pn from public.biz_profiles where id = l.profile_id;
  if public.biz_owner_of(l.profile_id) = me then return jsonb_build_object('ok', false, 'why', 'SELF', 'name', pn); end if;
  if exists (select 1 from public.biz_members m where m.profile_id = l.profile_id and m.user_id = me) then return jsonb_build_object('ok', false, 'why', 'MEMBER', 'name', pn, 'profile', l.profile_id); end if;
  return jsonb_build_object('ok', true, 'name', pn, 'by', left(public._ds_disp(l.created_by), 30), 'edit', (l.perms->>'entry') = 'edit', 'pet', (l.also->>'pet') = 'true');
end $$;

create or replace function public.biz_join_link_accept(p_token text) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare me uuid := auth.uid(); l public.biz_join_links%rowtype; pn text; nm text; n int;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if coalesce(p_token, '') !~ '^[A-Za-z0-9]{32,64}$' then return jsonb_build_object('ok', false, 'why', 'INVALID'); end if;
  if (select count(*) from public.biz_invite_attempts where user_id = me and at > now() - interval '10 minutes') >= 10 then return jsonb_build_object('ok', false, 'why', 'TOO_MANY'); end if;
  select * into l from public.biz_join_links where token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex') for update;
  if not found then insert into public.biz_invite_attempts(user_id) values (me); return jsonb_build_object('ok', false, 'why', 'INVALID'); end if;
  if l.revoked_at is not null then return jsonb_build_object('ok', false, 'why', 'REVOKED'); end if;
  if l.expires_at <= now() then return jsonb_build_object('ok', false, 'why', 'EXPIRED'); end if;
  select name into pn from public.biz_profiles where id = l.profile_id;
  if public.biz_owner_of(l.profile_id) = me then return jsonb_build_object('ok', false, 'why', 'SELF', 'name', pn); end if;
  if exists (select 1 from public.biz_members m where m.profile_id = l.profile_id and m.user_id = me) then
    if (l.also->>'pet') = 'true' then perform public._biz_join_also_pet(l.created_by, me); end if;   -- 이미 구성원이어도 「함께 쓰는 것」은 이어 줌
    return jsonb_build_object('ok', true, 'already', true, 'name', pn, 'profile', l.profile_id, 'pet', (l.also->>'pet') = 'true');   -- 가계부 권한은 그대로
  end if;
  select count(*) into n from public.biz_members where profile_id = l.profile_id;
  if n >= 30 then return jsonb_build_object('ok', false, 'why', 'FULL', 'name', pn); end if;
  select nullif(left(trim(coalesce(u.raw_user_meta_data->>'display_name', '')), 20), '') into nm from auth.users u where u.id = me;
  insert into public.biz_members(profile_id, user_id, display_name, perms, invited_by)
  values (l.profile_id, me, coalesce(nm, left(public._ds_disp(me), 20), '구성원'), l.perms, l.created_by)
  on conflict (profile_id, user_id) do nothing;
  update public.biz_join_links set uses = uses + 1 where id = l.id;
  perform public._ds_notif_put(l.created_by, 'asset', left(public._ds_disp(me), 30) || ' 님이 초대 링크로 「' || left(coalesce(pn, '가족'), 30) || '」에 참여했습니다',
    '가족 수정에서 구성원과 권한을 확인하실 수 있습니다.', '/ledger/', 'asset:famjoin:' || l.id || ':' || me, me);
  if (l.also->>'pet') = 'true' then perform public._biz_join_also_pet(l.created_by, me); end if;
  return jsonb_build_object('ok', true, 'name', pn, 'profile', l.profile_id, 'pet', (l.also->>'pet') = 'true');
end $$;

commit;
notify pgrst, 'reload schema';
