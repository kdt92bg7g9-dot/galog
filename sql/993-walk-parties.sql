-- ============================================================
-- [993] DATASMITH Pet 산책 파티 — 파티 만들기·가입 요청·추가 자리 요청·파티 게시판/산책 기록 공유 (신규 기능, 선택 실행)
--   선행: [992] 산책 친구(공개 프로필)를 먼저 실행해야 합니다(파티 이용자는 산책 친구 프로필의 별명·반려동물 이름으로 표시).
--   실행 위치: Supabase SQL Editor (전체 실행, 재실행 안전)
--   실행하지 않으면: 「산책 파티」 메뉴가 "곧 열립니다" 안내만 표시하고 기존 기능·데이터는 영향이 없습니다.
--
--   운영 규칙
--     · 파티장은 이름·소개·정원(2~30명)·공개/비공개를 정합니다. 파티장은 최대 5개 파티를 열 수 있습니다.
--     · 공개 파티: 목록·검색에 보이고 누구나 가입을 요청할 수 있습니다. 비공개 파티: 목록에 나오지 않고 초대 코드를 아는 사람만 요청할 수 있습니다.
--     · 가입은 항상 파티장이 수락해야 성립합니다.
--     · 정원이 가득 찬 파티에 요청하면 「추가 자리 요청」으로 접수되고, 파티장이 수락하면 정원이 1명 늘면서 동시에 가입됩니다.
--     · 파티원은 파티 게시판에 글과 산책 기록(날짜·거리·시간·장소·함께한 아이 이름)을 올리고 함께 볼 수 있습니다.
--     · 보이는 정보는 산책 친구 프로필의 별명·반려동물 이름뿐입니다. 보호자 이름·이메일·위치는 노출되지 않습니다.
--     · 탈퇴 시 계정(auth.users) 삭제에 연결되어 가입·요청·게시물이 함께 삭제됩니다.
--   내용: 새 테이블 4개 + 전용 함수. 기존 테이블·컬럼·RLS·함수는 변경하지 않습니다. 테이블은 RLS 를 켜고 정책을 두지 않아
--         직접 조회가 불가능하고 아래 함수로만 접근됩니다.
--   롤백: 파일 맨 아래 [ROLLBACK] 블록
-- ============================================================

create table if not exists moapet.walk_parties (
  id         uuid primary key default gen_random_uuid(),
  leader     uuid not null references auth.users(id) on delete cascade,
  title      text not null check (char_length(title) between 2 and 30),
  descr      text check (char_length(descr) <= 200),
  capacity   int  not null default 4 check (capacity between 2 and 60),
  visibility text not null default 'public' check (visibility in ('public','private')),
  code       text not null unique,
  closed     boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists moapet.walk_party_members (
  party_id  uuid not null references moapet.walk_parties(id) on delete cascade,
  user_id   uuid not null references auth.users(id) on delete cascade,
  role      text not null default 'member' check (role in ('leader','member')),
  joined_at timestamptz not null default now(),
  primary key (party_id, user_id)
);
create table if not exists moapet.walk_party_requests (
  id         bigint generated always as identity primary key,
  party_id   uuid not null references moapet.walk_parties(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  kind       text not null default 'join' check (kind in ('join','extra')),
  msg        text check (char_length(msg) <= 100),
  created_at timestamptz not null default now(),
  unique (party_id, user_id)
);
create table if not exists moapet.walk_party_posts (
  id         bigint generated always as identity primary key,
  party_id   uuid not null references moapet.walk_parties(id) on delete cascade,
  author     uuid not null references auth.users(id) on delete cascade,
  kind       text not null default 'post' check (kind in ('post','walk')),
  body       text check (char_length(body) <= 500),
  data       jsonb,
  created_at timestamptz not null default now()
);
create index if not exists walk_party_posts_idx on moapet.walk_party_posts (party_id, id desc);
create index if not exists walk_party_members_user_idx on moapet.walk_party_members (user_id);

alter table moapet.walk_parties        enable row level security;
alter table moapet.walk_party_members  enable row level security;
alter table moapet.walk_party_requests enable row level security;
alter table moapet.walk_party_posts    enable row level security;
revoke all on moapet.walk_parties, moapet.walk_party_members, moapet.walk_party_requests, moapet.walk_party_posts from public, anon, authenticated;

-- 도우미(내부 전용)
create or replace function moapet._wp_is_member(_p uuid, _u uuid)
returns boolean language sql stable security definer set search_path = moapet as $$
  select exists (select 1 from moapet.walk_party_members where party_id = _p and user_id = _u);
$$;
revoke all on function moapet._wp_is_member(uuid, uuid) from public, anon, authenticated;

create or replace function moapet._wp_is_leader(_p uuid, _u uuid)
returns boolean language sql stable security definer set search_path = moapet as $$
  select exists (select 1 from moapet.walk_parties where id = _p and leader = _u);
$$;
revoke all on function moapet._wp_is_leader(uuid, uuid) from public, anon, authenticated;

create or replace function moapet._wp_count(_p uuid)
returns int language sql stable security definer set search_path = moapet as $$
  select count(*)::int from moapet.walk_party_members where party_id = _p;
$$;
revoke all on function moapet._wp_count(uuid) from public, anon, authenticated;

-- 1) 파티 만들기
create or replace function moapet.walk_party_create(_title text, _descr text, _capacity int, _visibility text)
returns jsonb language plpgsql security definer set search_path = moapet as $$
declare _id uuid; _code text;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if not exists (select 1 from moapet.walk_profiles where user_id = auth.uid()) then raise exception 'need_profile'; end if;
  if char_length(trim(coalesce(_title, ''))) not between 2 and 30 then raise exception 'bad_title'; end if;
  if (select count(*) from moapet.walk_parties where leader = auth.uid()) >= 5 then raise exception 'too_many_parties'; end if;
  loop
    _code := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
    exit when not exists (select 1 from moapet.walk_parties where code = _code);
  end loop;
  insert into moapet.walk_parties (leader, title, descr, capacity, visibility, code)
  values (auth.uid(), trim(_title), left(nullif(trim(coalesce(_descr, '')), ''), 200), greatest(2, least(coalesce(_capacity, 4), 60)),
          case when _visibility = 'private' then 'private' else 'public' end, _code)
  returning id into _id;
  insert into moapet.walk_party_members (party_id, user_id, role) values (_id, auth.uid(), 'leader');
  return jsonb_build_object('id', _id, 'code', _code);
end $$;
revoke all on function moapet.walk_party_create(text, text, int, text) from public, anon;
grant execute on function moapet.walk_party_create(text, text, int, text) to authenticated;

-- 2) 공개 파티 찾기(최대 30개) — 비공개·종료된 파티는 나오지 않음
create or replace function moapet.walk_party_browse(_q text default '')
returns jsonb language plpgsql stable security definer set search_path = moapet as $$
declare q text := lower(trim(coalesce(_q, '')));
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  q := replace(replace(replace(q, '\', ''), '%', ''), '_', '');
  return coalesce((select jsonb_agg(x) from (
    select jsonb_build_object(
      'id', p.id, 'title', p.title, 'descr', p.descr, 'capacity', p.capacity, 'count', moapet._wp_count(p.id),
      'leader', lw.handle,
      'state', case when moapet._wp_is_member(p.id, auth.uid()) then 'member'
                    when exists (select 1 from moapet.walk_party_requests r where r.party_id = p.id and r.user_id = auth.uid()) then 'requested'
                    else 'none' end) as x
      from moapet.walk_parties p
      join moapet.walk_profiles lw on lw.user_id = p.leader
     where p.visibility = 'public' and not p.closed
       and (q = '' or lower(p.title) like '%' || q || '%' or lower(coalesce(p.descr, '')) like '%' || q || '%')
     order by p.created_at desc limit 30) s), '[]'::jsonb);
end $$;
revoke all on function moapet.walk_party_browse(text) from public, anon;
grant execute on function moapet.walk_party_browse(text) to authenticated;

-- 3) 내 파티 목록
create or replace function moapet.walk_party_my()
returns jsonb language plpgsql stable security definer set search_path = moapet as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  return coalesce((select jsonb_agg(x order by (x->>'created')) from (
    select jsonb_build_object(
      'id', p.id, 'title', p.title, 'descr', p.descr, 'capacity', p.capacity, 'count', moapet._wp_count(p.id),
      'visibility', p.visibility, 'closed', p.closed, 'role', m.role, 'created', p.created_at,
      'code', case when m.role = 'leader' then p.code end,
      'pending', case when m.role = 'leader' then (select count(*) from moapet.walk_party_requests r where r.party_id = p.id) else 0 end) as x
      from moapet.walk_party_members m join moapet.walk_parties p on p.id = m.party_id
     where m.user_id = auth.uid()) s), '[]'::jsonb);
end $$;
revoke all on function moapet.walk_party_my() from public, anon;
grant execute on function moapet.walk_party_my() to authenticated;

-- 4) 파티 상세(파티원 전용): 파티원·요청(파티장만)·최근 게시물 60건
create or replace function moapet.walk_party_get(_id uuid)
returns jsonb language plpgsql stable security definer set search_path = moapet as $$
declare p moapet.walk_parties; lead boolean;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if not moapet._wp_is_member(_id, auth.uid()) then raise exception 'not_member'; end if;
  select * into p from moapet.walk_parties where id = _id;
  lead := (p.leader = auth.uid());
  return jsonb_build_object(
    'id', p.id, 'title', p.title, 'descr', p.descr, 'capacity', p.capacity, 'visibility', p.visibility, 'closed', p.closed,
    'code', case when lead then p.code end, 'leader_me', lead,
    'members', (select coalesce(jsonb_agg(jsonb_build_object('handle', w.handle, 'pet_name', w.pet_name, 'species', w.species, 'role', m.role, 'me', m.user_id = auth.uid()) order by (m.role = 'leader') desc, m.joined_at), '[]'::jsonb)
                  from moapet.walk_party_members m join moapet.walk_profiles w on w.user_id = m.user_id where m.party_id = _id),
    'requests', case when lead then (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'kind', r.kind, 'msg', r.msg, 'handle', w.handle, 'pet_name', w.pet_name, 'species', w.species) order by r.id), '[]'::jsonb)
                  from moapet.walk_party_requests r join moapet.walk_profiles w on w.user_id = r.user_id where r.party_id = _id) else '[]'::jsonb end,
    'posts', (select coalesce(jsonb_agg(y order by (y->>'id')::bigint desc), '[]'::jsonb) from (
                select jsonb_build_object('id', po.id, 'kind', po.kind, 'body', po.body, 'data', po.data, 'at', po.created_at,
                         'handle', w.handle, 'pet_name', w.pet_name, 'mine', po.author = auth.uid()) as y
                  from moapet.walk_party_posts po join moapet.walk_profiles w on w.user_id = po.author
                 where po.party_id = _id order by po.id desc limit 60) q));
end $$;
revoke all on function moapet.walk_party_get(uuid) from public, anon;
grant execute on function moapet.walk_party_get(uuid) to authenticated;

-- 5) 가입 요청 — 공개 파티는 id, 비공개 파티는 초대 코드. 정원이 가득이면 「추가 자리 요청」으로 접수
create or replace function moapet._wp_request(_p moapet.walk_parties, _msg text)
returns text language plpgsql security definer set search_path = moapet as $$
begin
  if not exists (select 1 from moapet.walk_profiles where user_id = auth.uid()) then raise exception 'need_profile'; end if;
  if _p.id is null or _p.closed then raise exception 'not_found'; end if;
  if moapet._wp_is_member(_p.id, auth.uid()) then raise exception 'already_member'; end if;
  if exists (select 1 from moapet.walk_party_requests where party_id = _p.id and user_id = auth.uid()) then raise exception 'already_requested'; end if;
  if (select count(*) from moapet.walk_party_requests where user_id = auth.uid()) >= 20 then raise exception 'too_many'; end if;
  insert into moapet.walk_party_requests (party_id, user_id, kind, msg)
  values (_p.id, auth.uid(), case when moapet._wp_count(_p.id) >= _p.capacity then 'extra' else 'join' end, left(nullif(trim(coalesce(_msg, '')), ''), 100));
  return case when moapet._wp_count(_p.id) >= _p.capacity then 'extra' else 'join' end;
end $$;
revoke all on function moapet._wp_request(moapet.walk_parties, text) from public, anon, authenticated;

create or replace function moapet.walk_party_request(_id uuid, _msg text default null)
returns text language plpgsql security definer set search_path = moapet as $$
declare p moapet.walk_parties;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select * into p from moapet.walk_parties where id = _id and visibility = 'public';
  if not found then raise exception 'not_found'; end if;
  return moapet._wp_request(p, _msg);
end $$;
revoke all on function moapet.walk_party_request(uuid, text) from public, anon;
grant execute on function moapet.walk_party_request(uuid, text) to authenticated;

create or replace function moapet.walk_party_request_by_code(_code text, _msg text default null)
returns jsonb language plpgsql security definer set search_path = moapet as $$
declare p moapet.walk_parties; k text;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select * into p from moapet.walk_parties where code = upper(trim(coalesce(_code, '')));
  if not found then raise exception 'not_found'; end if;
  k := moapet._wp_request(p, _msg);
  return jsonb_build_object('kind', k, 'title', p.title);
end $$;
revoke all on function moapet.walk_party_request_by_code(text, text) from public, anon;
grant execute on function moapet.walk_party_request_by_code(text, text) to authenticated;

-- 6) 요청 수락/거절(파티장) — 「추가 자리 요청」을 수락하면 정원이 1명 늘면서 가입됩니다
create or replace function moapet.walk_party_respond(_request_id bigint, _accept boolean)
returns void language plpgsql security definer set search_path = moapet as $$
declare r moapet.walk_party_requests; p moapet.walk_parties;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select * into r from moapet.walk_party_requests where id = _request_id;
  if not found then raise exception 'not_found'; end if;
  select * into p from moapet.walk_parties where id = r.party_id;
  if p.leader <> auth.uid() then raise exception 'not_leader'; end if;
  if _accept then
    if moapet._wp_count(p.id) >= p.capacity then
      if p.capacity >= 60 then raise exception 'capacity_max'; end if;
      update moapet.walk_parties set capacity = capacity + 1 where id = p.id;
    end if;
    insert into moapet.walk_party_members (party_id, user_id, role) values (p.id, r.user_id, 'member') on conflict do nothing;
  end if;
  delete from moapet.walk_party_requests where id = _request_id;
end $$;
revoke all on function moapet.walk_party_respond(bigint, boolean) from public, anon;
grant execute on function moapet.walk_party_respond(bigint, boolean) to authenticated;

-- 7) 파티 설정 변경(파티장): 이름·소개·정원·공개 여부·모집 종료
create or replace function moapet.walk_party_set(_id uuid, _title text, _descr text, _capacity int, _visibility text, _closed boolean)
returns void language plpgsql security definer set search_path = moapet as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if not moapet._wp_is_leader(_id, auth.uid()) then raise exception 'not_leader'; end if;
  if char_length(trim(coalesce(_title, ''))) not between 2 and 30 then raise exception 'bad_title'; end if;
  if coalesce(_capacity, 0) < moapet._wp_count(_id) then raise exception 'capacity_low'; end if;
  update moapet.walk_parties set title = trim(_title), descr = left(nullif(trim(coalesce(_descr, '')), ''), 200),
         capacity = least(_capacity, 60), visibility = case when _visibility = 'private' then 'private' else 'public' end,
         closed = coalesce(_closed, false)
   where id = _id;
end $$;
revoke all on function moapet.walk_party_set(uuid, text, text, int, text, boolean) from public, anon;
grant execute on function moapet.walk_party_set(uuid, text, text, int, text, boolean) to authenticated;

-- 8) 탈퇴 / 내보내기 / 파티 삭제
create or replace function moapet.walk_party_leave(_id uuid)
returns void language plpgsql security definer set search_path = moapet as $$
declare _next uuid;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if not moapet._wp_is_member(_id, auth.uid()) then return; end if;
  if moapet._wp_is_leader(_id, auth.uid()) then
    select user_id into _next from moapet.walk_party_members where party_id = _id and user_id <> auth.uid() order by joined_at limit 1;
    if _next is null then
      delete from moapet.walk_parties where id = _id; return;
    end if;
    update moapet.walk_parties set leader = _next where id = _id;
    update moapet.walk_party_members set role = 'leader' where party_id = _id and user_id = _next;
  end if;
  delete from moapet.walk_party_members where party_id = _id and user_id = auth.uid();
end $$;
revoke all on function moapet.walk_party_leave(uuid) from public, anon;
grant execute on function moapet.walk_party_leave(uuid) to authenticated;

create or replace function moapet.walk_party_kick(_id uuid, _handle text)
returns void language plpgsql security definer set search_path = moapet as $$
declare _t uuid := moapet._walk_uid(_handle);
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if not moapet._wp_is_leader(_id, auth.uid()) then raise exception 'not_leader'; end if;
  if _t is null or _t = auth.uid() then raise exception 'not_found'; end if;
  delete from moapet.walk_party_members where party_id = _id and user_id = _t;
end $$;
revoke all on function moapet.walk_party_kick(uuid, text) from public, anon;
grant execute on function moapet.walk_party_kick(uuid, text) to authenticated;

create or replace function moapet.walk_party_delete(_id uuid)
returns void language plpgsql security definer set search_path = moapet as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if not moapet._wp_is_leader(_id, auth.uid()) then raise exception 'not_leader'; end if;
  delete from moapet.walk_parties where id = _id;
end $$;
revoke all on function moapet.walk_party_delete(uuid) from public, anon;
grant execute on function moapet.walk_party_delete(uuid) to authenticated;

-- 9) 게시판 글 / 산책 기록 공유 / 삭제 (파티원만, 10분에 20건까지)
create or replace function moapet.walk_party_post(_id uuid, _kind text, _body text, _data jsonb default null)
returns void language plpgsql security definer set search_path = moapet as $$
declare b text := left(trim(coalesce(_body, '')), 500); k text := case when _kind = 'walk' then 'walk' else 'post' end;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if not moapet._wp_is_member(_id, auth.uid()) then raise exception 'not_member'; end if;
  if k = 'post' and char_length(b) = 0 then raise exception 'bad_body'; end if;
  if k = 'walk' and (_data is null or jsonb_typeof(_data) <> 'object' or length(_data::text) > 1500) then raise exception 'bad_body'; end if;
  if (select count(*) from moapet.walk_party_posts where author = auth.uid() and created_at > now() - interval '10 minutes') >= 20 then raise exception 'rate_limited'; end if;
  insert into moapet.walk_party_posts (party_id, author, kind, body, data) values (_id, auth.uid(), k, nullif(b, ''), case when k = 'walk' then _data end);
end $$;
revoke all on function moapet.walk_party_post(uuid, text, text, jsonb) from public, anon;
grant execute on function moapet.walk_party_post(uuid, text, text, jsonb) to authenticated;

create or replace function moapet.walk_party_post_delete(_post_id bigint)
returns void language plpgsql security definer set search_path = moapet as $$
declare po moapet.walk_party_posts;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select * into po from moapet.walk_party_posts where id = _post_id;
  if not found then return; end if;
  if po.author = auth.uid() or moapet._wp_is_leader(po.party_id, auth.uid()) then
    delete from moapet.walk_party_posts where id = _post_id;
  end if;
end $$;
revoke all on function moapet.walk_party_post_delete(bigint) from public, anon;
grant execute on function moapet.walk_party_post_delete(bigint) to authenticated;

notify pgrst, 'reload schema';

-- ============================================================
-- [ROLLBACK] 필요할 때만 실행(주석 해제). 산책 파티 데이터가 모두 삭제됩니다.
--   drop function if exists moapet.walk_party_post_delete(bigint), moapet.walk_party_post(uuid, text, text, jsonb),
--     moapet.walk_party_delete(uuid), moapet.walk_party_kick(uuid, text), moapet.walk_party_leave(uuid),
--     moapet.walk_party_set(uuid, text, text, int, text, boolean), moapet.walk_party_respond(bigint, boolean),
--     moapet.walk_party_request_by_code(text, text), moapet.walk_party_request(uuid, text),
--     moapet._wp_request(moapet.walk_parties, text), moapet.walk_party_get(uuid), moapet.walk_party_my(),
--     moapet.walk_party_browse(text), moapet.walk_party_create(text, text, int, text),
--     moapet._wp_count(uuid), moapet._wp_is_leader(uuid, uuid), moapet._wp_is_member(uuid, uuid);
--   drop table if exists moapet.walk_party_posts, moapet.walk_party_requests, moapet.walk_party_members, moapet.walk_parties;
-- ============================================================
