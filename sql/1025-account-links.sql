-- ============================================================
-- [1025] DATASMITH 통합 「함께 쓰기」 1단계 — 계정 연결 · 서비스별 공유 on/off (선택 SQL · 재실행 안전)
--   실행 위치: Supabase SQL Editor (전체 실행)  /  순서: 1020 이후 아무 때나(1021~1024 와 무관)
--   변경 내용
--   · 새 표 3개: ds_profiles(계정 고유 ID) · ds_links(계정 간 연결·요청) · ds_link_shares(서비스별 「내 데이터 공유」 on/off)
--   · 새 함수(전부 로그인 필요, 본인 관련 행만 접근): ds_my_code · ds_link_request · ds_link_respond · ds_link_remove ·
--       ds_link_list · ds_link_set_share · ds_shared_with_me (2·3단계에서 각 서비스가 사용)
--   · 연결 요청이 오면 상대 알림 센터에 알림이 생깁니다(알림 센터에서 수락/거절).
--   · 기존 함께 쓰기 데이터(Asset 가정 연결, Pet 공동 보호자, Business 멤버)는 삭제·수정하지 않고,
--     「연결 + 서비스별 공유 상태」로 복사(이관)만 합니다 — 기존 표는 그대로 남고 계속 동작합니다.
--   · 요청 한도: 보류 중 요청 20건, 하루 30건. 이메일 존재 여부는 응답으로 알 수 없게 합니다(항상 같은 응답).
--   · 롤백: 1025-account-links-rollback.sql (새 표·함수만 삭제, 기존 데이터 영향 없음)
-- ============================================================

create table if not exists public.ds_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  ds_code text not null unique,
  created_at timestamptz not null default now()
);
create table if not exists public.ds_links (
  id uuid primary key default gen_random_uuid(),
  user_a uuid not null references auth.users(id) on delete cascade,
  user_b uuid not null references auth.users(id) on delete cascade,
  requested_by uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted')),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  check (user_a < user_b),
  check (requested_by in (user_a, user_b)),
  unique (user_a, user_b)
);
create index if not exists ds_links_b_idx on public.ds_links(user_b);
-- 「owner 가 상대에게 service 데이터를 공유한다」 — 한 방향씩 따로 켭니다(서로 켜야 「함께」)
create table if not exists public.ds_link_shares (
  link_id uuid not null references public.ds_links(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  service_key text not null check (service_key in ('livfolio','moapet','resume','business','workout')),
  enabled boolean not null default false,
  scope jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (link_id, owner_id, service_key)
);
create table if not exists public.ds_link_attempts (user_id uuid not null, at timestamptz not null default now());
create index if not exists ds_link_attempts_idx on public.ds_link_attempts(user_id, at);

alter table public.ds_profiles enable row level security;
alter table public.ds_links enable row level security;
alter table public.ds_link_shares enable row level security;
alter table public.ds_link_attempts enable row level security;
drop policy if exists dsp_sel on public.ds_profiles;
create policy dsp_sel on public.ds_profiles for select to authenticated using (user_id = auth.uid());
drop policy if exists dsl_sel on public.ds_links;
create policy dsl_sel on public.ds_links for select to authenticated using (auth.uid() in (user_a, user_b));
drop policy if exists dss_sel on public.ds_link_shares;
create policy dss_sel on public.ds_link_shares for select to authenticated using (exists (select 1 from public.ds_links l where l.id = link_id and auth.uid() in (l.user_a, l.user_b)));
revoke all on public.ds_profiles, public.ds_links, public.ds_link_shares, public.ds_link_attempts from anon, authenticated;
grant select on public.ds_profiles, public.ds_links, public.ds_link_shares to authenticated;

-- 내 고유 ID (없으면 만들어 줌) — DS-XXXX-XXXX
create or replace function public.ds_my_code() returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); c text; i int := 0;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select ds_code into c from public.ds_profiles where user_id = me;
  if c is not null then return c; end if;
  loop
    c := 'DS-' || substr(upper(replace(gen_random_uuid()::text, '-', '')), 1, 4) || '-' || substr(upper(replace(gen_random_uuid()::text, '-', '')), 1, 4);
    begin
      insert into public.ds_profiles(user_id, ds_code) values (me, c) on conflict (user_id) do nothing;
      select ds_code into c from public.ds_profiles where user_id = me;
      return c;
    exception when unique_violation then i := i + 1; if i > 8 then raise; end if;
    end;
  end loop;
end $$;

create or replace function public._ds_disp(p_uid uuid) returns text
language sql stable security definer set search_path = public, auth as $$
  select coalesce(nullif(trim(coalesce(u.raw_user_meta_data->>'display_name', u.raw_user_meta_data->>'name', u.raw_user_meta_data->>'full_name', '')), ''),
    case when u.email is null then '회원' else substr(split_part(u.email, '@', 1), 1, 2) || '***@' || split_part(u.email, '@', 2) end)
  from auth.users u where u.id = p_uid
$$;

-- 요청 보내기: p_target = 이메일 또는 DS 고유 ID. 결과는 항상 {ok:true}(존재 여부 비공개). 이미 연결/요청 중이면 {ok:true, state}
create or replace function public.ds_link_request(p_target text) returns jsonb
language plpgsql security definer set search_path = public, auth as $$
declare me uuid := auth.uid(); t text := lower(trim(coalesce(p_target, ''))); other uuid; a uuid; b uuid; lid uuid; st text; who text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if length(t) < 4 or length(t) > 120 then raise exception 'INVALID_TARGET'; end if;
  if (select count(*) from public.ds_link_attempts where user_id = me and at > now() - interval '1 day') >= 30 then raise exception 'TOO_MANY_REQUESTS'; end if;
  insert into public.ds_link_attempts(user_id) values (me);
  if (select count(*) from public.ds_links where requested_by = me and status = 'pending') >= 20 then raise exception 'TOO_MANY_PENDING'; end if;
  if position('@' in t) > 0 then
    select id into other from auth.users where lower(email) = t limit 1;
  else
    select user_id into other from public.ds_profiles where lower(ds_code) = t limit 1;
  end if;
  if other is null or other = me then return jsonb_build_object('ok', true); end if;
  a := least(me, other); b := greatest(me, other);
  select id, status into lid, st from public.ds_links where user_a = a and user_b = b;
  if lid is not null then return jsonb_build_object('ok', true, 'state', st); end if;
  insert into public.ds_links(user_a, user_b, requested_by) values (a, b, me) returning id into lid;
  who := public._ds_disp(me);
  insert into public.livera_notifications(user_id, svc, title, body, href, important)
  values (other, 'os', '함께 쓰기 요청이 왔어요', who || '님이 함께 쓰기를 요청했습니다. 수락하면 서로 선택한 서비스만 함께 쓸 수 있어요.', 'ds-link:' || lid::text, true);
  return jsonb_build_object('ok', true, 'state', 'pending');
end $$;

create or replace function public.ds_link_respond(p_link uuid, p_accept boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); l public.ds_links%rowtype;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into l from public.ds_links where id = p_link and status = 'pending' and requested_by <> me and me in (user_a, user_b) for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'NOT_FOUND'); end if;
  if p_accept then
    update public.ds_links set status = 'accepted', accepted_at = now() where id = l.id;
    insert into public.livera_notifications(user_id, svc, title, body, href)
    values (l.requested_by, 'os', '함께 쓰기가 연결됐어요', public._ds_disp(me) || '님이 요청을 수락했습니다. 내 계정에서 함께 쓸 서비스를 골라 보세요.', '/account.html#share');
  else
    delete from public.ds_links where id = l.id;
  end if;
  -- 이 요청 알림은 처리 완료로 정리
  update public.livera_notifications set read_at = coalesce(read_at, now()), href = '/account.html#share' where user_id = me and href = 'ds-link:' || p_link::text;
  return jsonb_build_object('ok', true, 'accepted', p_accept);
end $$;

-- 연결 끊기 / 요청 취소 (양쪽 모두 가능) — 공유 설정도 함께 사라집니다(각 서비스의 데이터는 삭제되지 않습니다)
create or replace function public.ds_link_remove(p_link uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  delete from public.ds_links where id = p_link and me in (user_a, user_b);
end $$;

create or replace function public.ds_link_list() returns jsonb
language plpgsql stable security definer set search_path = public, auth as $$
declare me uuid := auth.uid(); r jsonb;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select coalesce(jsonb_agg(x order by x->>'created_at' desc), '[]'::jsonb) into r from (
    select jsonb_build_object(
      'id', l.id, 'status', l.status, 'mine', l.requested_by = me, 'created_at', l.created_at,
      'other_id', o.oid, 'name', public._ds_disp(o.oid),
      'my', coalesce((select jsonb_object_agg(s.service_key, s.enabled) from public.ds_link_shares s where s.link_id = l.id and s.owner_id = me), '{}'::jsonb),
      'their', coalesce((select jsonb_object_agg(s.service_key, s.enabled) from public.ds_link_shares s where s.link_id = l.id and s.owner_id = o.oid), '{}'::jsonb)
    ) x
    from public.ds_links l
    cross join lateral (select case when l.user_a = me then l.user_b else l.user_a end oid) o
    where me in (l.user_a, l.user_b)
  ) q;
  return r;
end $$;

-- 내 데이터를 이 사람과 공유할지(서비스별). scope 는 2·3단계(자산별·반려동물별·메뉴별 권한)에서 사용
create or replace function public.ds_link_set_share(p_link uuid, p_service text, p_enabled boolean, p_scope jsonb default null) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not exists (select 1 from public.ds_links where id = p_link and status = 'accepted' and me in (user_a, user_b)) then raise exception 'NOT_LINKED'; end if;
  if p_service not in ('livfolio','moapet','resume','business','workout') then raise exception 'INVALID_SERVICE'; end if;
  insert into public.ds_link_shares(link_id, owner_id, service_key, enabled, scope)
  values (p_link, me, p_service, coalesce(p_enabled, false), coalesce(p_scope, '{}'::jsonb))
  on conflict (link_id, owner_id, service_key) do update
    set enabled = excluded.enabled, scope = case when p_scope is null then public.ds_link_shares.scope else excluded.scope end, updated_at = now();
end $$;

-- 서비스가 쓰는 판정: 「owner 가 나(viewer)에게 service 를 공유 중인가」
create or replace function public.ds_can_view(p_owner uuid, p_service text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.ds_links l join public.ds_link_shares s on s.link_id = l.id
    where l.status = 'accepted' and s.owner_id = p_owner and s.service_key = p_service and s.enabled
      and auth.uid() in (l.user_a, l.user_b) and auth.uid() <> p_owner)
$$;
create or replace function public.ds_shared_with_me(p_service text) returns setof uuid
language sql stable security definer set search_path = public as $$
  select s.owner_id from public.ds_links l join public.ds_link_shares s on s.link_id = l.id
   where l.status = 'accepted' and s.service_key = p_service and s.enabled and auth.uid() in (l.user_a, l.user_b) and s.owner_id <> auth.uid()
$$;

revoke all on function public.ds_my_code() from public, anon;
revoke all on function public._ds_disp(uuid) from public, anon, authenticated;
revoke all on function public.ds_link_request(text) from public, anon;
revoke all on function public.ds_link_respond(uuid, boolean) from public, anon;
revoke all on function public.ds_link_remove(uuid) from public, anon;
revoke all on function public.ds_link_list() from public, anon;
revoke all on function public.ds_link_set_share(uuid, text, boolean, jsonb) from public, anon;
revoke all on function public.ds_can_view(uuid, text) from public, anon;
revoke all on function public.ds_shared_with_me(text) from public, anon;
grant execute on function public.ds_my_code() to authenticated;
grant execute on function public.ds_link_request(text) to authenticated;
grant execute on function public.ds_link_respond(uuid, boolean) to authenticated;
grant execute on function public.ds_link_remove(uuid) to authenticated;
grant execute on function public.ds_link_list() to authenticated;
grant execute on function public.ds_link_set_share(uuid, text, boolean, jsonb) to authenticated;
grant execute on function public.ds_can_view(uuid, text) to authenticated;
grant execute on function public.ds_shared_with_me(text) to authenticated;

-- 새 연결 도우미(이관 전용, 외부 호출 불가)
create or replace function public._ds_mig_link(p_x uuid, p_y uuid, p_owner uuid, p_service text) returns void
language plpgsql security definer set search_path = public as $$
declare a uuid := least(p_x, p_y); b uuid := greatest(p_x, p_y); lid uuid;
begin
  if p_x is null or p_y is null or p_x = p_y then return; end if;
  insert into public.ds_links(user_a, user_b, requested_by, status, accepted_at) values (a, b, p_x, 'accepted', now())
    on conflict (user_a, user_b) do update set status = 'accepted', accepted_at = coalesce(public.ds_links.accepted_at, now())
    returning id into lid;
  insert into public.ds_link_shares(link_id, owner_id, service_key, enabled) values (lid, p_owner, p_service, true)
    on conflict (link_id, owner_id, service_key) do update set enabled = true;
end $$;
revoke all on function public._ds_mig_link(uuid, uuid, uuid, text) from public, anon, authenticated;

-- ============ 기존 함께 쓰기 → 새 구조로 이관(복사) — 기존 표는 건드리지 않습니다 ============
do $mig$
declare r record;
begin
  -- Asset(livfolio): 소유자가 가정 구성원에게 공유 → 소유자 쪽 공유 on
  if to_regclass('public.household_links') is not null then
    for r in execute 'select owner_id, member_id from public.household_links' loop
      perform public._ds_mig_link(r.owner_id, r.member_id, r.owner_id, 'livfolio');
    end loop;
  end if;
  -- Pet(moapet): 공동 보호자(pet_members) — 반려동물 주인이 상대에게 공유 → 주인 쪽 공유 on
  if to_regclass('moapet.pet_members') is not null and to_regclass('moapet.pets') is not null then
    for r in execute 'select distinct p.owner_id as o, m.user_id as u from moapet.pet_members m join moapet.pets p on p.id = m.pet_id where m.user_id <> p.owner_id' loop
      perform public._ds_mig_link(r.o, r.u, r.o, 'moapet');
    end loop;
  end if;
  -- Business: 마스터가 멤버에게 공유(세부 권한은 기존 biz_members 에 그대로 유지)
  if to_regclass('public.biz_members') is not null and to_regclass('public.biz_profiles') is not null then
    for r in execute 'select distinct p.user_id as o, m.user_id as u from public.biz_members m join public.biz_profiles p on p.id = m.profile_id where m.user_id <> p.user_id' loop
      perform public._ds_mig_link(r.o, r.u, r.o, 'business');
    end loop;
  end if;
end $mig$;

-- 기존 계정 모두에게 고유 ID 부여(없는 사람만)
insert into public.ds_profiles(user_id, ds_code)
select u.id, 'DS-' || substr(upper(replace(gen_random_uuid()::text, '-', '')), 1, 4) || '-' || substr(upper(replace(gen_random_uuid()::text, '-', '')), 1, 4)
from auth.users u where not exists (select 1 from public.ds_profiles p where p.user_id = u.id)
on conflict do nothing;
