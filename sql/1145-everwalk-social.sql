-- ============================================================
-- [1145] Everwalk 함께하기 — 친구 · 마지막 접속 · 선물 · 공동 보호자(내 계정 「함께 쓰기」에 Everwalk) (재실행 안전)
--   실행 위치: Supabase SQL Editor (전체 실행) / 선행: 1025·1027(함께 쓰기), 1141·1143(Everwalk)
--   변경 내용
--   · 새 표 3개 (모두 RLS 켬, 직접 읽기·쓰기 없음 — 아래 함수로만)
--       everwalk_seen     : 내가 Everwalk 에 마지막으로 들어온 시각(친구에게만 보임)
--       everwalk_friends  : 친구 요청·친구 (requester_id → target_user, pending/accepted)
--       everwalk_gifts    : 친구의 아이에게 보낸 간식·장난감·좋아하던 것 선물(받은 사람이 보면 seen_at)
--   · 「함께 쓰기」 서비스에 'everwalk' 추가: ds_link_shares 허용 목록, ds_link_set_share·ds_share_request 의 허용 목록, _ds_share_label
--       (서버에 있는 함수 정의를 그대로 읽어 목록에 한 단어만 더해 다시 만듭니다 — 이미 있으면 건너뜀)
--   · 새 함수(로그인 필요, 본인 관련 행만): everwalk_touch · everwalk_friend_request · everwalk_friend_respond · everwalk_friend_remove ·
--       everwalk_friend_list · everwalk_gift_send · everwalk_gift_inbox · everwalk_gift_seen · everwalk_coguard_pets
--   · 이용자 데이터(everwalk_profiles 등)는 바꾸지 않습니다. 친구·선물 대상은 공개 번호(pub_id)로만 찾고 계정 번호·이메일은 내보내지 않습니다.
--   · 한도: 친구 요청 하루 40건·보류 30건, 선물 하루 30건
--   · 되돌리기: 1145-everwalk-social-rollback.sql
-- ============================================================

create table if not exists public.everwalk_seen (
  user_id uuid primary key references auth.users(id) on delete cascade,
  at timestamptz not null default now()
);
create table if not exists public.everwalk_friends (
  requester_id uuid not null references auth.users(id) on delete cascade,
  target_user uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted')),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  primary key (requester_id, target_user),
  check (requester_id <> target_user)
);
create unique index if not exists everwalk_friends_pair on public.everwalk_friends (least(requester_id, target_user), greatest(requester_id, target_user));
create index if not exists everwalk_friends_target on public.everwalk_friends (target_user);
create table if not exists public.everwalk_gifts (
  id uuid primary key default gen_random_uuid(),
  from_user uuid not null references auth.users(id) on delete cascade,
  to_user uuid not null references auth.users(id) on delete cascade,
  pet_idx smallint not null default 0 check (pet_idx between 0 and 4),
  item text not null check (char_length(item) between 1 and 30),
  kind text not null default 'snack' check (kind in ('snack','toy','like')),
  created_at timestamptz not null default now(),
  seen_at timestamptz
);
create index if not exists everwalk_gifts_to on public.everwalk_gifts (to_user, seen_at);
create index if not exists everwalk_gifts_from on public.everwalk_gifts (from_user, created_at);

alter table public.everwalk_seen enable row level security;
alter table public.everwalk_friends enable row level security;
alter table public.everwalk_gifts enable row level security;
revoke all on public.everwalk_seen, public.everwalk_friends, public.everwalk_gifts from anon, authenticated;

-- 「함께 쓰기」에 everwalk 추가 ------------------------------------------------
alter table public.ds_link_shares drop constraint if exists ds_link_shares_service_key_check;
alter table public.ds_link_shares add constraint ds_link_shares_service_key_check
  check (service_key in ('asset','pet','cv','business','workout','calendar','everwalk'));
do $$
declare d text;
begin
  d := pg_get_functiondef('public.ds_link_set_share(uuid,text,boolean,jsonb)'::regprocedure);
  if position('''everwalk''' in d) = 0 then
    if position('''workout'',''calendar'')' in d) = 0 then raise exception 'ds_link_set_share 목록 위치를 찾지 못했습니다'; end if;
    execute replace(d, '''workout'',''calendar'')', '''workout'',''calendar'',''everwalk'')');
  end if;
  if to_regprocedure('public.ds_share_request(uuid,text)') is not null then
    d := pg_get_functiondef('public.ds_share_request(uuid,text)'::regprocedure);
    if position('''everwalk''' in d) = 0 and position('''workout'',''calendar'')' in d) > 0 then
      execute replace(d, '''workout'',''calendar'')', '''workout'',''calendar'',''everwalk'')');
    end if;
  end if;
  if to_regprocedure('public._ds_share_label(text)') is not null then
    d := pg_get_functiondef('public._ds_share_label(text)'::regprocedure);
    if position('''everwalk''' in d) = 0 and position('when ''calendar'' then' in d) > 0 then
      execute replace(d, 'when ''calendar'' then', 'when ''everwalk'' then ''Pet Everwalk'' when ''calendar'' then');
    end if;
  end if;
end $$;

-- 내부 도우미 ------------------------------------------------------------------
create or replace function public._ew_uid(p_pub uuid) returns uuid
language sql stable security definer set search_path = public, pg_temp as $$
  select user_id from public.everwalk_profiles where pub_id = p_pub and not hidden
$$;
create or replace function public._ew_pets(p jsonb) returns jsonb
language sql immutable set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('name', left(coalesce(x->>'name',''), 20), 'sp', left(coalesce(x->>'sp','dog'), 12), 'lk', left(coalesce(x#>>'{card,lk}',''), 40)) order by o), '[]'::jsonb)
    from jsonb_array_elements(case when p is null or jsonb_typeof(p) <> 'object' then '[]'::jsonb
                                   else jsonb_build_array(p - 'more') || case when jsonb_typeof(p->'more') = 'array' then p->'more' else '[]'::jsonb end end)
         with ordinality as t(x, o)
   where o <= 5
$$;
revoke all on function public._ew_uid(uuid), public._ew_pets(jsonb) from public, anon, authenticated;

-- 마지막 접속 -----------------------------------------------------------------
create or replace function public.everwalk_touch() returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not exists (select 1 from public.everwalk_profiles where user_id = me) then return; end if;
  insert into public.everwalk_seen(user_id, at) values (me, now())
  on conflict (user_id) do update set at = now() where public.everwalk_seen.at < now() - interval '1 minute';
end $$;

-- 친구 -------------------------------------------------------------------------
create or replace function public.everwalk_friend_request(p_pub uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); t uuid; f public.everwalk_friends%rowtype;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not exists (select 1 from public.everwalk_profiles where user_id = me and not hidden) then return jsonb_build_object('ok', false, 'why', 'need_save'); end if;
  t := public._ew_uid(p_pub);
  if t is null then return jsonb_build_object('ok', false, 'why', 'none'); end if;
  if t = me then return jsonb_build_object('ok', false, 'why', 'self'); end if;
  select * into f from public.everwalk_friends where least(requester_id, target_user) = least(me, t) and greatest(requester_id, target_user) = greatest(me, t);
  if found then
    if f.status = 'accepted' then return jsonb_build_object('ok', true, 'why', 'already'); end if;
    if f.requester_id = t then
      update public.everwalk_friends set status = 'accepted', accepted_at = now() where requester_id = t and target_user = me;
      return jsonb_build_object('ok', true, 'why', 'accepted');
    end if;
    return jsonb_build_object('ok', true, 'why', 'pending');
  end if;
  if (select count(*) from public.everwalk_friends where requester_id = me and created_at > now() - interval '1 day') >= 40 then return jsonb_build_object('ok', false, 'why', 'limit'); end if;
  if (select count(*) from public.everwalk_friends where requester_id = me and status = 'pending') >= 30 then return jsonb_build_object('ok', false, 'why', 'limit'); end if;
  insert into public.everwalk_friends(requester_id, target_user) values (me, t) on conflict do nothing;
  return jsonb_build_object('ok', true, 'why', 'sent');
end $$;

create or replace function public.everwalk_friend_respond(p_pub uuid, p_accept boolean) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); t uuid;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  t := public._ew_uid(p_pub);
  if t is null then return jsonb_build_object('ok', false, 'why', 'none'); end if;
  if coalesce(p_accept, false) then
    update public.everwalk_friends set status = 'accepted', accepted_at = now() where requester_id = t and target_user = me and status = 'pending';
  else
    delete from public.everwalk_friends where requester_id = t and target_user = me and status = 'pending';
  end if;
  return jsonb_build_object('ok', found);
end $$;

create or replace function public.everwalk_friend_remove(p_pub uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); t uuid;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select user_id into t from public.everwalk_profiles where pub_id = p_pub;
  if t is null then return jsonb_build_object('ok', false); end if;
  delete from public.everwalk_friends where (requester_id = me and target_user = t) or (requester_id = t and target_user = me);
  return jsonb_build_object('ok', found);
end $$;

create or replace function public.everwalk_friend_list() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); r jsonb;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
           'pub', p.pub_id, 'nick', p.nickname, 'pets', public._ew_pets(p.pet),
           'status', f.status, 'mine', f.requester_id = me, 'since', coalesce(f.accepted_at, f.created_at),
           'seen', case when f.status = 'accepted' then (select s.at from public.everwalk_seen s where s.user_id = p.user_id) end
         ) order by (f.status = 'accepted'), coalesce(f.accepted_at, f.created_at) desc), '[]'::jsonb)
    into r
    from public.everwalk_friends f
    join public.everwalk_profiles p on p.user_id = case when f.requester_id = me then f.target_user else f.requester_id end
   where me in (f.requester_id, f.target_user) and not p.hidden;
  return r;
end $$;

-- 선물 -------------------------------------------------------------------------
create or replace function public.everwalk_gift_send(p_pub uuid, p_pet integer, p_item text, p_kind text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); t uuid; it text := btrim(coalesce(p_item, ''));
begin
  if me is null then raise exception 'not_authenticated'; end if;
  t := public._ew_uid(p_pub);
  if t is null or t = me then return jsonb_build_object('ok', false, 'why', 'none'); end if;
  if not exists (select 1 from public.everwalk_friends where status = 'accepted' and ((requester_id = me and target_user = t) or (requester_id = t and target_user = me))) then
    return jsonb_build_object('ok', false, 'why', 'not_friend');
  end if;
  if char_length(it) < 1 or char_length(it) > 30 then return jsonb_build_object('ok', false, 'why', 'item'); end if;
  if coalesce(p_kind, '') not in ('snack','toy','like') then return jsonb_build_object('ok', false, 'why', 'item'); end if;
  if (select count(*) from public.everwalk_gifts where from_user = me and created_at > now() - interval '1 day') >= 30 then return jsonb_build_object('ok', false, 'why', 'limit'); end if;
  insert into public.everwalk_gifts(from_user, to_user, pet_idx, item, kind) values (me, t, least(greatest(coalesce(p_pet, 0), 0), 4), it, p_kind);
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.everwalk_gift_inbox() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); r jsonb;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'from', coalesce(p.nickname, '친구'), 'pi', g.pet_idx, 'item', g.item, 'kind', g.kind, 'at', g.created_at) order by g.created_at), '[]'::jsonb)
    into r
    from (select * from public.everwalk_gifts where to_user = me and seen_at is null and created_at > now() - interval '30 days' order by created_at limit 20) g
    left join public.everwalk_profiles p on p.user_id = g.from_user;
  return r;
end $$;

create or replace function public.everwalk_gift_seen(p_ids uuid[]) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  update public.everwalk_gifts set seen_at = now() where to_user = me and seen_at is null and id = any(coalesce(p_ids, '{}'::uuid[]));
end $$;

-- 공동 보호자: 내 계정 「함께 쓰기」에서 두 사람이 모두 Everwalk 공유를 켠 경우, 상대의 Everwalk 아이들을 내 들판에서 함께 걷게 함 --
create or replace function public.everwalk_coguard_pets() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); r jsonb;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('pub', p.pub_id, 'nick', p.nickname, 'pet', p.pet - 'cur')), '[]'::jsonb)
    into r
    from public.ds_links l
    cross join lateral (select case when l.user_a = me then l.user_b else l.user_a end oid) o
    join public.everwalk_profiles p on p.user_id = o.oid and not p.hidden
   where l.status = 'accepted' and me in (l.user_a, l.user_b)
     and exists (select 1 from public.ds_link_shares s where s.link_id = l.id and s.owner_id = me and s.service_key = 'everwalk' and s.enabled)
     and exists (select 1 from public.ds_link_shares s where s.link_id = l.id and s.owner_id = o.oid and s.service_key = 'everwalk' and s.enabled);
  return r;
end $$;

revoke all on function public.everwalk_touch(), public.everwalk_friend_request(uuid), public.everwalk_friend_respond(uuid, boolean),
  public.everwalk_friend_remove(uuid), public.everwalk_friend_list(), public.everwalk_gift_send(uuid, integer, text, text),
  public.everwalk_gift_inbox(), public.everwalk_gift_seen(uuid[]), public.everwalk_coguard_pets() from public, anon;
grant execute on function public.everwalk_touch(), public.everwalk_friend_request(uuid), public.everwalk_friend_respond(uuid, boolean),
  public.everwalk_friend_remove(uuid), public.everwalk_friend_list(), public.everwalk_gift_send(uuid, integer, text, text),
  public.everwalk_gift_inbox(), public.everwalk_gift_seen(uuid[]), public.everwalk_coguard_pets() to authenticated;
