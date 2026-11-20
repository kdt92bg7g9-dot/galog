-- 1226 사진 · 산책 코스 함께 보기(선택) — 육아 사진 — 2026-12-20 부터. 실행은 대표 「실행해」 뒤에만(아직 실행하지 않음). 1224 · 1225 다음에 실행.
-- 산책 코스 「공동 보호자와 함께 보기」(sql/1071 · 1136)와 같은 방식: 사진마다 이용자가 직접 켠 것만 계정에 올리고,
-- 그 아이를 함께 쓰는 사람만 볼 수 있다. 끄면 계정에서 지운다. 사진 저장 동의(선택)를 받은 사람만 올릴 수 있다.
-- 처리방침 12월 16일판 제2조 3-2. 되돌리기: sql/1226-baby-photos-rollback.sql
begin;
alter table public.ds_baby_state add column if not exists consent_photo_at timestamptz;

create table if not exists public.ds_baby_photos (
  owner_id uuid not null references auth.users(id) on delete cascade,
  photo_id text not null check (length(photo_id) between 1 and 90),
  kid_id text not null check (length(kid_id) between 1 and 80),
  img text not null check (length(img) <= 400000 and img ~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$'),
  updated_at timestamptz not null default now(),
  primary key (owner_id, photo_id)
);
alter table public.ds_baby_photos enable row level security;

-- 본인만 확인(다른 회원의 동의 여부를 물어볼 수 없게 인자 없이 auth.uid() 로만 — 2026-11-20 보안 점검)
create or replace function public._ds_baby_photo_ok() returns boolean
 language sql stable security definer set search_path to 'public' as $f$
  select auth.uid() is not null and now() >= '2026-12-20 00:00:00+09'
     and exists (select 1 from public.ds_baby_state b where b.user_id = auth.uid() and b.consent_photo_at is not null)
     and (select count(*) from public.ds_baby_photos p where p.owner_id = auth.uid()) < 100
$f$;
revoke all on function public._ds_baby_photo_ok() from public, anon;
grant execute on function public._ds_baby_photo_ok() to authenticated;

drop policy if exists bph_own_select on public.ds_baby_photos;
create policy bph_own_select on public.ds_baby_photos for select using (owner_id = auth.uid());
drop policy if exists bph_own_insert on public.ds_baby_photos;
create policy bph_own_insert on public.ds_baby_photos for insert with check (owner_id = auth.uid() and public._ds_baby_photo_ok());
drop policy if exists bph_own_update on public.ds_baby_photos;
create policy bph_own_update on public.ds_baby_photos for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists bph_own_delete on public.ds_baby_photos;
create policy bph_own_delete on public.ds_baby_photos for delete using (owner_id = auth.uid());
revoke all on public.ds_baby_photos from anon;
grant select, insert, update, delete on public.ds_baby_photos to authenticated;

-- 함께 쓰는 사람의 사진 받기: ds_baby_partner_states 와 같은 조건으로 볼 수 있는 아이의 사진만.
create or replace function public.ds_baby_shared_photos(p_owner uuid, p_ids text[])
 returns table(photo_id text, img text) language plpgsql stable security definer set search_path to 'public' as $function$
declare me uuid := auth.uid(); lk uuid; their text; mine text; kids jsonb;
begin
  if me is null or p_owner is null or p_owner = me or coalesce(array_length(p_ids, 1), 0) = 0 then return; end if;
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
-- 함께 쓰기 「자동으로 함께 보기」(2026-11-20 대표 지시 「제어 센터에서 켜 두면 자동으로」): 계정 하나에 한 번.
--   pet_route : 내 산책 코스 그림을 모두 함께 보기(같은 아이를 함께 돌보는 보호자 — sql/1136 과 같은 범위). 끄면 모두 나만 봄.
--   baby_photo: 내 육아 사진을 모두 함께 보기(12월 20일부터 · 육아 기록 저장을 켠 사람만 · 사진 저장 동의 시각을 남김). 끄면 올린 사진을 계정에서 지움.
create table if not exists public.ds_share_auto (
  user_id uuid not null references auth.users(id) on delete cascade,
  key text not null check (key in ('pet_route', 'baby_photo')),
  on_at timestamptz not null default now(),
  primary key (user_id, key)
);
alter table public.ds_share_auto enable row level security;
drop policy if exists sauto_own_select on public.ds_share_auto;
create policy sauto_own_select on public.ds_share_auto for select using (user_id = auth.uid());
revoke all on public.ds_share_auto from anon;
grant select on public.ds_share_auto to authenticated;

create or replace function public.ds_share_auto_get() returns jsonb
 language sql stable security definer set search_path to 'public' as $f$
  select jsonb_build_object(
    'pet_route', exists (select 1 from public.ds_share_auto a where a.user_id = auth.uid() and a.key = 'pet_route'),
    'baby_photo', exists (select 1 from public.ds_share_auto a where a.user_id = auth.uid() and a.key = 'baby_photo'),
    'baby_ready', exists (select 1 from public.ds_baby_state b where b.user_id = auth.uid()),
    'baby_open', now() >= '2026-12-20 00:00:00+09')
$f$;
revoke all on function public.ds_share_auto_get() from public, anon;
grant execute on function public.ds_share_auto_get() to authenticated;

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
  return jsonb_build_object('ok', true, 'changed', n);
end $function$;
revoke all on function public.ds_share_auto_set(text, boolean) from public, anon;
grant execute on function public.ds_share_auto_set(text, boolean) to authenticated;
commit;
