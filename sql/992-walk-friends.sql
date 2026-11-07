-- ============================================================
-- [992] DATASMITH Pet 산책 친구 — 공개 프로필 검색 · 친구 요청 · 쪽지 (신규 기능, 선택 실행)
--   실행 위치: Supabase SQL Editor (전체 실행, 재실행 안전)
--   실행하지 않으면: 산책 기록의 「다른 강아지」 직접 입력은 그대로 동작하고,
--                    「산책 친구」 메뉴는 "아직 준비 중" 안내만 보입니다. 기존 기능·데이터 영향 없음.
--
--   개인정보 원칙
--     · 기본값은 비공개. 본인이 「산책 친구 프로필」을 켜야만 검색에 나옵니다(언제든 끄기·삭제).
--     · 검색에 보이는 정보는 본인이 직접 적은 별명·반려동물 이름·종류·크기·한 줄 소개뿐입니다.
--       보호자 이름·이메일·초대코드·위치·보호자 계정 식별자는 어떤 경우에도 노출되지 않습니다.
--     · 별명은 2자 이상 입력해야 검색되고(전체 목록 열람 불가), 최대 20건만 보입니다.
--     · 친구는 양쪽이 수락해야 성립합니다. 쪽지는 수락된 친구끼리만 보낼 수 있고 300자·분당 제한이 있습니다.
--     · 차단하면 상대의 검색·요청·쪽지가 모두 막히고 기존 대화는 삭제됩니다. 신고는 운영 확인용으로만 저장됩니다.
--     · 회원 탈퇴 시 계정(auth.users) 삭제에 연결되어 프로필·친구·쪽지가 함께 삭제됩니다.
--   내용: 새 테이블 4개 + 전용 함수. 기존 테이블·컬럼·RLS·함수는 변경하지 않습니다.
--         테이블은 RLS 를 켜고 정책을 두지 않아 직접 조회가 불가능하고, 아래 함수로만 접근됩니다.
--   롤백: 파일 맨 아래 [ROLLBACK] 블록
-- ============================================================

create table if not exists moapet.walk_profiles (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  handle     text not null,
  pet_name   text not null,
  species    text not null default 'dog',
  size       text,
  bio        text,
  listed     boolean not null default true,
  updated_at timestamptz not null default now()
);
create unique index if not exists walk_profiles_handle_uq on moapet.walk_profiles (lower(handle));

create table if not exists moapet.walk_links (
  id         uuid primary key default gen_random_uuid(),
  requester  uuid not null references auth.users(id) on delete cascade,
  addressee  uuid not null references auth.users(id) on delete cascade,
  status     text not null default 'pending' check (status in ('pending','accepted','blocked')),
  blocked_by uuid references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (requester <> addressee)
);
create unique index if not exists walk_links_pair_uq
  on moapet.walk_links (least(requester, addressee), greatest(requester, addressee));

create table if not exists moapet.walk_messages (
  id         bigint generated always as identity primary key,
  link_id    uuid not null references moapet.walk_links(id) on delete cascade,
  sender     uuid not null references auth.users(id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 300),
  created_at timestamptz not null default now(),
  read_at    timestamptz
);
create index if not exists walk_messages_link_idx on moapet.walk_messages (link_id, id);

create table if not exists moapet.walk_reports (
  id         bigint generated always as identity primary key,
  reporter   uuid not null references auth.users(id) on delete cascade,
  target     uuid not null references auth.users(id) on delete cascade,
  reason     text,
  created_at timestamptz not null default now()
);

alter table moapet.walk_profiles enable row level security;
alter table moapet.walk_links    enable row level security;
alter table moapet.walk_messages enable row level security;
alter table moapet.walk_reports  enable row level security;
revoke all on moapet.walk_profiles, moapet.walk_links, moapet.walk_messages, moapet.walk_reports from public, anon, authenticated;

-- 도우미: 별명 → 사용자 (내부 전용)
create or replace function moapet._walk_uid(_handle text)
returns uuid language sql stable security definer set search_path = moapet as $$
  select user_id from moapet.walk_profiles where lower(handle) = lower(trim(_handle));
$$;
revoke all on function moapet._walk_uid(text) from public, anon, authenticated;

-- 1) 내 프로필 조회
create or replace function moapet.walk_profile_get()
returns jsonb language plpgsql stable security definer set search_path = moapet as $$
declare r moapet.walk_profiles;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select * into r from moapet.walk_profiles where user_id = auth.uid();
  if not found then return null; end if;
  return jsonb_build_object('handle', r.handle, 'pet_name', r.pet_name, 'species', r.species,
                            'size', r.size, 'bio', r.bio, 'listed', r.listed);
end $$;
revoke all on function moapet.walk_profile_get() from public, anon;
grant execute on function moapet.walk_profile_get() to authenticated;

-- 2) 내 프로필 저장(만들기·수정·검색 노출 켜고 끄기)
create or replace function moapet.walk_profile_save(_handle text, _pet_name text, _species text, _size text, _bio text, _listed boolean)
returns jsonb language plpgsql security definer set search_path = moapet as $$
declare h text := trim(coalesce(_handle, '')); p text := trim(coalesce(_pet_name, ''));
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if h !~ '^[가-힣A-Za-z0-9_]{2,20}$' then raise exception 'bad_handle'; end if;
  if char_length(p) not between 1 and 20 then raise exception 'bad_pet_name'; end if;
  if exists (select 1 from moapet.walk_profiles where lower(handle) = lower(h) and user_id <> auth.uid()) then
    raise exception 'handle_taken';
  end if;
  insert into moapet.walk_profiles (user_id, handle, pet_name, species, size, bio, listed, updated_at)
  values (auth.uid(), h, p, case when _species in ('dog','cat','other') then _species else 'dog' end,
          nullif(trim(coalesce(_size, '')), ''), left(nullif(trim(coalesce(_bio, '')), ''), 80), coalesce(_listed, true), now())
  on conflict (user_id) do update set handle = excluded.handle, pet_name = excluded.pet_name, species = excluded.species,
    size = excluded.size, bio = excluded.bio, listed = excluded.listed, updated_at = now();
  return moapet.walk_profile_get();
end $$;
revoke all on function moapet.walk_profile_save(text, text, text, text, text, boolean) from public, anon;
grant execute on function moapet.walk_profile_save(text, text, text, text, text, boolean) to authenticated;

-- 3) 프로필 삭제(친구·쪽지도 함께 삭제)
create or replace function moapet.walk_profile_delete()
returns void language plpgsql security definer set search_path = moapet as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  delete from moapet.walk_links where requester = auth.uid() or addressee = auth.uid();
  delete from moapet.walk_profiles where user_id = auth.uid();
end $$;
revoke all on function moapet.walk_profile_delete() from public, anon;
grant execute on function moapet.walk_profile_delete() to authenticated;

-- 4) 검색 — 공개로 켠 프로필만, 별명 앞부분 2자 이상, 최대 20건
create or replace function moapet.walk_search(_q text)
returns jsonb language plpgsql stable security definer set search_path = moapet as $$
declare q text := lower(trim(coalesce(_q, '')));
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if char_length(q) < 2 then return '[]'::jsonb; end if;
  q := replace(replace(replace(q, '\', ''), '%', ''), '_', '');
  if char_length(q) < 2 then return '[]'::jsonb; end if;
  return coalesce((
    select jsonb_agg(x order by x->>'handle') from (
      select jsonb_build_object('handle', w.handle, 'pet_name', w.pet_name, 'species', w.species, 'size', w.size, 'bio', w.bio,
               'state', case when l.id is null then 'none'
                             when l.status = 'accepted' then 'friend'
                             when l.requester = auth.uid() then 'sent' else 'received' end) as x
        from moapet.walk_profiles w
        left join moapet.walk_links l
          on least(l.requester, l.addressee) = least(auth.uid(), w.user_id)
         and greatest(l.requester, l.addressee) = greatest(auth.uid(), w.user_id)
       where w.listed and w.user_id <> auth.uid()
         and lower(w.handle) like q || '%'
         and coalesce(l.status, '') <> 'blocked'
       order by w.handle limit 20) s), '[]'::jsonb);
end $$;
revoke all on function moapet.walk_search(text) from public, anon;
grant execute on function moapet.walk_search(text) to authenticated;

-- 5) 친구 요청 — 상대가 이미 나에게 요청했다면 바로 친구 성립
create or replace function moapet.walk_request(_handle text)
returns text language plpgsql security definer set search_path = moapet as $$
declare _t uuid := moapet._walk_uid(_handle); l moapet.walk_links;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if not exists (select 1 from moapet.walk_profiles where user_id = auth.uid()) then raise exception 'need_profile'; end if;
  if _t is null or not exists (select 1 from moapet.walk_profiles where user_id = _t and listed) then raise exception 'not_found'; end if;
  if _t = auth.uid() then raise exception 'self'; end if;
  select * into l from moapet.walk_links
   where least(requester, addressee) = least(auth.uid(), _t) and greatest(requester, addressee) = greatest(auth.uid(), _t);
  if found then
    if l.status = 'blocked' then raise exception 'not_found'; end if;
    if l.status = 'accepted' then return 'friend'; end if;
    if l.requester = _t then
      update moapet.walk_links set status = 'accepted', updated_at = now() where id = l.id;
      return 'friend';
    end if;
    return 'sent';
  end if;
  if (select count(*) from moapet.walk_links where requester = auth.uid() and status = 'pending') >= 30 then raise exception 'too_many'; end if;
  insert into moapet.walk_links (requester, addressee) values (auth.uid(), _t);
  return 'sent';
end $$;
revoke all on function moapet.walk_request(text) from public, anon;
grant execute on function moapet.walk_request(text) to authenticated;

-- 6) 받은 요청 수락/거절
create or replace function moapet.walk_respond(_handle text, _accept boolean)
returns void language plpgsql security definer set search_path = moapet as $$
declare _t uuid := moapet._walk_uid(_handle);
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if _t is null then raise exception 'not_found'; end if;
  if _accept then
    update moapet.walk_links set status = 'accepted', updated_at = now()
     where requester = _t and addressee = auth.uid() and status = 'pending';
  else
    delete from moapet.walk_links where requester = _t and addressee = auth.uid() and status = 'pending';
  end if;
end $$;
revoke all on function moapet.walk_respond(text, boolean) from public, anon;
grant execute on function moapet.walk_respond(text, boolean) to authenticated;

-- 7) 친구·요청 목록
create or replace function moapet.walk_friends()
returns jsonb language plpgsql stable security definer set search_path = moapet as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  return coalesce((
    select jsonb_agg(x order by (x->>'last_at') desc nulls last, x->>'handle') from (
      select jsonb_build_object(
               'handle', w.handle, 'pet_name', w.pet_name, 'species', w.species, 'size', w.size, 'bio', w.bio,
               'state', case when l.status = 'accepted' then 'friend'
                             when l.status = 'blocked' then 'blocked'
                             when l.requester = auth.uid() then 'sent' else 'received' end,
               'unread', (select count(*) from moapet.walk_messages m where m.link_id = l.id and m.sender <> auth.uid() and m.read_at is null),
               'last_at', (select max(m.created_at) from moapet.walk_messages m where m.link_id = l.id)) as x
        from moapet.walk_links l
        join moapet.walk_profiles w
          on w.user_id = case when l.requester = auth.uid() then l.addressee else l.requester end
       where (l.requester = auth.uid() or l.addressee = auth.uid())
         and (l.status <> 'blocked' or l.blocked_by = auth.uid())) s), '[]'::jsonb);
end $$;
revoke all on function moapet.walk_friends() from public, anon;
grant execute on function moapet.walk_friends() to authenticated;

-- 8) 친구 끊기(대화 삭제)
create or replace function moapet.walk_unfriend(_handle text)
returns void language plpgsql security definer set search_path = moapet as $$
declare _t uuid := moapet._walk_uid(_handle);
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  delete from moapet.walk_links
   where least(requester, addressee) = least(auth.uid(), _t) and greatest(requester, addressee) = greatest(auth.uid(), _t)
     and status <> 'blocked';
end $$;
revoke all on function moapet.walk_unfriend(text) from public, anon;
grant execute on function moapet.walk_unfriend(text) to authenticated;

-- 9) 차단 / 차단 해제
create or replace function moapet.walk_block(_handle text)
returns void language plpgsql security definer set search_path = moapet as $$
declare _t uuid := moapet._walk_uid(_handle); l moapet.walk_links;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if _t is null or _t = auth.uid() then raise exception 'not_found'; end if;
  select * into l from moapet.walk_links
   where least(requester, addressee) = least(auth.uid(), _t) and greatest(requester, addressee) = greatest(auth.uid(), _t);
  if found then
    delete from moapet.walk_messages where link_id = l.id;
    update moapet.walk_links set status = 'blocked', blocked_by = auth.uid(), updated_at = now() where id = l.id;
  else
    insert into moapet.walk_links (requester, addressee, status, blocked_by) values (auth.uid(), _t, 'blocked', auth.uid());
  end if;
end $$;
revoke all on function moapet.walk_block(text) from public, anon;
grant execute on function moapet.walk_block(text) to authenticated;

create or replace function moapet.walk_unblock(_handle text)
returns void language plpgsql security definer set search_path = moapet as $$
declare _t uuid := moapet._walk_uid(_handle);
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  delete from moapet.walk_links
   where least(requester, addressee) = least(auth.uid(), _t) and greatest(requester, addressee) = greatest(auth.uid(), _t)
     and status = 'blocked' and blocked_by = auth.uid();
end $$;
revoke all on function moapet.walk_unblock(text) from public, anon;
grant execute on function moapet.walk_unblock(text) to authenticated;

-- 10) 신고(자동 차단 포함)
create or replace function moapet.walk_report(_handle text, _reason text)
returns void language plpgsql security definer set search_path = moapet as $$
declare _t uuid := moapet._walk_uid(_handle);
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if _t is null or _t = auth.uid() then raise exception 'not_found'; end if;
  insert into moapet.walk_reports (reporter, target, reason) values (auth.uid(), _t, left(coalesce(_reason, ''), 200));
  perform moapet.walk_block(_handle);
end $$;
revoke all on function moapet.walk_report(text, text) from public, anon;
grant execute on function moapet.walk_report(text, text) to authenticated;

-- 11) 쪽지 보내기 — 수락된 친구에게만, 300자, 10분에 20건까지
create or replace function moapet.walk_msg_send(_handle text, _body text)
returns jsonb language plpgsql security definer set search_path = moapet as $$
declare _t uuid := moapet._walk_uid(_handle); l moapet.walk_links; b text := trim(coalesce(_body, '')); r moapet.walk_messages;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if char_length(b) not between 1 and 300 then raise exception 'bad_body'; end if;
  select * into l from moapet.walk_links
   where least(requester, addressee) = least(auth.uid(), _t) and greatest(requester, addressee) = greatest(auth.uid(), _t)
     and status = 'accepted';
  if not found then raise exception 'not_friend'; end if;
  if (select count(*) from moapet.walk_messages where sender = auth.uid() and created_at > now() - interval '10 minutes') >= 20 then
    raise exception 'rate_limited';
  end if;
  insert into moapet.walk_messages (link_id, sender, body) values (l.id, auth.uid(), b) returning * into r;
  return jsonb_build_object('id', r.id, 'mine', true, 'body', r.body, 'at', r.created_at);
end $$;
revoke all on function moapet.walk_msg_send(text, text) from public, anon;
grant execute on function moapet.walk_msg_send(text, text) to authenticated;

-- 12) 대화 읽기 — 최근 60건, 받은 쪽지는 읽음 처리
create or replace function moapet.walk_msg_list(_handle text)
returns jsonb language plpgsql security definer set search_path = moapet as $$
declare _t uuid := moapet._walk_uid(_handle); l moapet.walk_links;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select * into l from moapet.walk_links
   where least(requester, addressee) = least(auth.uid(), _t) and greatest(requester, addressee) = greatest(auth.uid(), _t)
     and status = 'accepted';
  if not found then return '[]'::jsonb; end if;
  update moapet.walk_messages set read_at = now() where link_id = l.id and sender <> auth.uid() and read_at is null;
  return coalesce((select jsonb_agg(x order by (x->>'id')::bigint) from (
    select jsonb_build_object('id', m.id, 'mine', m.sender = auth.uid(), 'body', m.body, 'at', m.created_at) as x
      from moapet.walk_messages m where m.link_id = l.id order by m.id desc limit 60) s), '[]'::jsonb);
end $$;
revoke all on function moapet.walk_msg_list(text) from public, anon;
grant execute on function moapet.walk_msg_list(text) to authenticated;

notify pgrst, 'reload schema';

-- ============================================================
-- [ROLLBACK] 필요할 때만 실행(주석 해제). 산책 친구 데이터가 모두 삭제됩니다.
--   drop function if exists moapet.walk_msg_list(text), moapet.walk_msg_send(text, text), moapet.walk_report(text, text),
--     moapet.walk_unblock(text), moapet.walk_block(text), moapet.walk_unfriend(text), moapet.walk_friends(),
--     moapet.walk_respond(text, boolean), moapet.walk_request(text), moapet.walk_search(text),
--     moapet.walk_profile_delete(), moapet.walk_profile_save(text, text, text, text, text, boolean),
--     moapet.walk_profile_get(), moapet._walk_uid(text);
--   drop table if exists moapet.walk_reports, moapet.walk_messages, moapet.walk_links, moapet.walk_profiles;
-- ============================================================
