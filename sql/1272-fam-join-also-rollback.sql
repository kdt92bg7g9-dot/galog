-- [1272 되돌리기] 초대 링크의 「함께 쓰는 것」을 걷어 냄. 이미 이어진 연결 · 함께 쓰기 설정 · 기록은 그대로(끄려면 내 계정 「함께 쓰기」).
begin;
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
  return jsonb_build_object('ok', true, 'name', pn, 'by', left(public._ds_disp(l.created_by), 30), 'edit', (l.perms->>'entry') = 'edit');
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
    return jsonb_build_object('ok', true, 'already', true, 'name', pn, 'profile', l.profile_id);   -- 이미 구성원: 권한은 그대로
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
  return jsonb_build_object('ok', true, 'name', pn, 'profile', l.profile_id);
end $$;
drop function if exists public.biz_join_link_make(uuid, jsonb, jsonb);
drop function if exists public._biz_join_also_pet(uuid, uuid);
alter table public.biz_join_links drop column if exists also;
commit;
notify pgrst, 'reload schema';
