-- 1234 「자동으로 함께 보기」를 사람마다 — 2026-11-20 대표 지적 「특정한 사람은 켜고 다른 사람은 끄고 싶은데 같이 꺼지고 켜져」.
-- sql/1226 의 산책 코스 그림 · 육아 사진 자동으로 함께 보기는 계정 하나에 한 번이라, 함께 쓰는 사람 아무 줄에서 바꿔도 모두에게 적용됐다.
-- 이제 사람마다 따로 정한다(ds_share_auto_person). 따로 정한 적이 없는 사람은 지금까지와 같다(산책: 산책마다 켠 것 · 계정 설정 / 사진: 계정 설정).
-- 이용자 기록(산책 그림 · 사진 · 기존 설정)은 바꾸거나 지우지 않는다 — 새 표에 사람별 설정을 더할 뿐. 되돌리기: sql/1234-share-auto-person-rollback.sql
begin;
create table if not exists public.ds_share_auto_person (
  user_id uuid not null references auth.users(id) on delete cascade,
  member_id uuid not null references auth.users(id) on delete cascade,
  key text not null check (key in ('pet_route', 'baby_photo')),
  on_ boolean not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, member_id, key)
);
alter table public.ds_share_auto_person enable row level security;
drop policy if exists sap_own_select on public.ds_share_auto_person;
create policy sap_own_select on public.ds_share_auto_person for select using (user_id = auth.uid());
revoke all on public.ds_share_auto_person from anon;
grant select on public.ds_share_auto_person to authenticated;

-- 사람마다 정한 값(people: {상대 번호: {pet_route, baby_photo}})을 함께 돌려준다. 예전 칸은 그대로.
create or replace function public.ds_share_auto_get() returns jsonb
 language sql stable security definer set search_path to 'public' as $f$
  select jsonb_build_object(
    'pet_route', exists (select 1 from public.ds_share_auto a where a.user_id = auth.uid() and a.key = 'pet_route'),
    'baby_photo', exists (select 1 from public.ds_share_auto a where a.user_id = auth.uid() and a.key = 'baby_photo'),
    'baby_ready', exists (select 1 from public.ds_baby_state b where b.user_id = auth.uid()),
    'baby_open', now() >= '2026-12-20 00:00:00+09',
    'people', coalesce((select jsonb_object_agg(m, o) from (
        select p.member_id::text m, jsonb_object_agg(p.key, p.on_) o from public.ds_share_auto_person p
         where p.user_id = auth.uid() group by p.member_id) z), '{}'::jsonb))
$f$;
revoke all on function public.ds_share_auto_get() from public, anon;
grant execute on function public.ds_share_auto_get() to authenticated;

-- 한 사람만 켜고 끄기. 산책 코스: 그 사람이 내 코스 그림을 모두 보게/못 보게. 육아 사진: 처음 켤 때 사진 저장 동의와 계정 설정을 켜고,
-- 그때 따로 정한 적 없는 다른 사람들은 「끔」으로 적어 두어 이 사람에게만 보이게 한다(한 사람을 켰는데 모두에게 켜지지 않게).
create or replace function public.ds_share_auto_person_set(p_key text, p_member uuid, p_on boolean) returns jsonb
 language plpgsql security definer set search_path to 'public', 'datasmith_pet' as $function$
declare me uuid := auth.uid(); v boolean := coalesce(p_on, false);
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_member is null or p_member = me then raise exception 'INVALID_TARGET'; end if;
  if p_key = 'pet_route' then
    if not exists (select 1 from datasmith_pet._partners(me) x where x.uid = p_member) then raise exception 'not_a_partner'; end if;
  elsif p_key = 'baby_photo' then
    if not exists (select 1 from public.ds_links l where l.status = 'accepted' and ((l.user_a = me and l.user_b = p_member) or (l.user_b = me and l.user_a = p_member))) then raise exception 'NOT_LINKED'; end if;
    if v then
      if now() < '2026-12-20 00:00:00+09' then raise exception 'NOT_YET'; end if;
      if not exists (select 1 from public.ds_baby_state where user_id = me) then raise exception 'NEED_CONSENT'; end if;
      if not exists (select 1 from public.ds_share_auto where user_id = me and key = 'baby_photo') then
        update public.ds_baby_state set consent_photo_at = coalesce(consent_photo_at, now()) where user_id = me;
        insert into public.ds_share_auto(user_id, key) values (me, 'baby_photo') on conflict do nothing;
        insert into public.ds_share_auto_person(user_id, member_id, key, on_)
          select me, case when l.user_a = me then l.user_b else l.user_a end, 'baby_photo', false
            from public.ds_links l where l.status = 'accepted' and me in (l.user_a, l.user_b)
             and (case when l.user_a = me then l.user_b else l.user_a end) <> p_member
          on conflict do nothing;
      end if;
    end if;
  else raise exception 'INVALID_KEY'; end if;
  insert into public.ds_share_auto_person(user_id, member_id, key, on_, updated_at) values (me, p_member, p_key, v, now())
  on conflict (user_id, member_id, key) do update set on_ = excluded.on_, updated_at = now();
  -- 육아 사진: 마지막 한 사람까지 끄면 아무에게도 보이지 않으므로 계정에 올린 사진을 지운다(처리방침 12월 16일판 3-2 「끄면 지체 없이 삭제」, 이 기기의 사진은 그대로)
  if p_key = 'baby_photo' and not v and not exists (
      select 1 from public.ds_links l
       where l.status = 'accepted' and me in (l.user_a, l.user_b)
         and coalesce((select a.on_ from public.ds_share_auto_person a where a.user_id = me and a.member_id = (case when l.user_a = me then l.user_b else l.user_a end) and a.key = 'baby_photo'),
                      exists (select 1 from public.ds_share_auto s where s.user_id = me and s.key = 'baby_photo'))) then
    delete from public.ds_baby_photos where owner_id = me;
    delete from public.ds_share_auto where user_id = me and key = 'baby_photo';
    delete from public.ds_share_auto_person where user_id = me and key = 'baby_photo';
    return jsonb_build_object('ok', true, 'on', false, 'all_off', true);
  end if;
  return jsonb_build_object('ok', true, 'on', v);
end $function$;
revoke all on function public.ds_share_auto_person_set(text, uuid, boolean) from public, anon;
grant execute on function public.ds_share_auto_person_set(text, uuid, boolean) to authenticated;

-- 계정 설정(모두)을 바꾸면 사람마다 정한 값은 지운다 — 「모두 켜기/끄기」를 누른 뜻대로. (지금 화면에는 사람마다 스위치만 있음)
create or replace function public.ds_share_auto_set(p_key text, p_on boolean) returns jsonb
 language plpgsql security definer set search_path to 'public' as $function$
declare me uuid := auth.uid(); n int := 0;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_key = 'pet_route' then
    if to_regclass('public.ds_walk_images') is not null then
      execute 'update public.ds_walk_images set shared = $1, updated_at = now() where user_id = $2 and shared is distinct from $1' using coalesce(p_on, false), me;
      get diagnostics n = row_count;
    end if;
  elsif p_key = 'baby_photo' then
    if coalesce(p_on, false) then
      if now() < '2026-12-20 00:00:00+09' then raise exception 'NOT_YET'; end if;
      if not exists (select 1 from public.ds_baby_state where user_id = me) then raise exception 'NEED_CONSENT'; end if;
      update public.ds_baby_state set consent_photo_at = coalesce(consent_photo_at, now()) where user_id = me;
    else
      delete from public.ds_baby_photos where owner_id = me; get diagnostics n = row_count;
    end if;
  else raise exception 'INVALID_KEY'; end if;
  if coalesce(p_on, false) then insert into public.ds_share_auto(user_id, key) values (me, p_key) on conflict do nothing;
  else delete from public.ds_share_auto where user_id = me and key = p_key; end if;
  delete from public.ds_share_auto_person where user_id = me and key = p_key;
  return jsonb_build_object('ok', true, 'changed', n);
end $function$;
revoke all on function public.ds_share_auto_set(text, boolean) from public, anon;
grant execute on function public.ds_share_auto_set(text, boolean) to authenticated;

-- 산책 코스 그림 받기: 그 사람에게 따로 정한 값이 있으면 그것을, 없으면 산책마다 켠 값(shared)을 본다.
create or replace function public.ds_walk_images_shared(p_walk_ids text[]) returns table (walk_id text, img text)
 language sql stable security definer set search_path to 'public', 'datasmith_pet', 'auth' as $function$
  select i.walk_id, i.img
    from public.ds_walk_images i
   where auth.uid() is not null
     and i.user_id <> auth.uid()
     and coalesce((select p.on_ from public.ds_share_auto_person p where p.user_id = i.user_id and p.member_id = auth.uid() and p.key = 'pet_route'), i.shared)
     and i.walk_id = any ((coalesce(p_walk_ids, '{}'::text[]))[1:60])
     and exists (
       select 1 from datasmith_pet.pets p
        where (p.owner_id = auth.uid() or exists (select 1 from datasmith_pet.pet_members m where m.pet_id = p.id and m.user_id = auth.uid()))
          and (p.owner_id = i.user_id or exists (select 1 from datasmith_pet.pet_members m2 where m2.pet_id = p.id and m2.user_id = i.user_id)))
   limit 60;
$function$;
revoke all on function public.ds_walk_images_shared(text[]) from public, anon;
grant execute on function public.ds_walk_images_shared(text[]) to authenticated;

-- 육아 사진 받기: 나에게 「끔」으로 정해 두었으면 주지 않는다. 나머지 조건은 sql/1226 그대로.
create or replace function public.ds_baby_shared_photos(p_owner uuid, p_ids text[])
 returns table(photo_id text, img text) language plpgsql stable security definer set search_path to 'public' as $function$
declare me uuid := auth.uid(); lk uuid; their text; mine text; kids jsonb;
begin
  if me is null or p_owner is null or p_owner = me or coalesce(array_length(p_ids, 1), 0) = 0 then return; end if;
  if exists (select 1 from public.ds_share_auto_person a where a.user_id = p_owner and a.member_id = me and a.key = 'baby_photo' and not a.on_) then return; end if;
  if not exists (select 1 from public.ds_baby_state where user_id = me) then return; end if;
  select l.id into lk from public.ds_links l where l.status = 'accepted' and ((l.user_a = me and l.user_b = p_owner) or (l.user_b = me and l.user_a = p_owner)) limit 1;
  if lk is null then return; end if;
  select s.scope->>'mode' into their from public.ds_link_shares s where s.link_id = lk and s.owner_id = p_owner and s.service_key = 'baby' and s.enabled;
  select s.scope->>'mode' into mine from public.ds_link_shares s where s.link_id = lk and s.owner_id = me and s.service_key = 'baby' and s.enabled;
  if not (coalesce(their, '') in ('view', 'edit') or coalesce(mine, '') = 'edit') then return; end if;
  select coalesce(jsonb_agg(k->>'id'), '[]'::jsonb) into kids
    from public.ds_baby_state b, jsonb_array_elements(coalesce(b.payload->'kids', '[]'::jsonb)) k
   where b.user_id = p_owner
     and ((coalesce(their, '') in ('view', 'edit') and coalesce(k->>'own', '') in ('', p_owner::text)) or coalesce(k->>'own', '') = me::text);
  return query select p.photo_id, p.img from public.ds_baby_photos p
   where p.owner_id = p_owner and p.photo_id = any(p_ids[1:40]) and kids ? p.kid_id;
end $function$;
revoke all on function public.ds_baby_shared_photos(uuid, text[]) from public, anon;
grant execute on function public.ds_baby_shared_photos(uuid, text[]) to authenticated;
commit;
