-- ============================================================
-- [994] DATASMITH Pet 산책 파티 확장 — 내 반려동물 참여(인원 채우기) · 파티 게시판 사진 첨부 (신규 기능, 선택 실행)
--   선행: [992] → [993] 을 먼저 실행해야 합니다. 재실행 안전.
--   실행하지 않으면: 파티는 지금처럼 동작하며(반려동물 참여·사진 첨부만 "곧 열립니다"), 기존 기능·데이터는 영향이 없습니다.
--
--   운영 규칙
--     · 파티원은 자기 반려동물 프로필(이름·종류, 최대 6마리)을 파티에 참여시킬 수 있고, 참여한 마리 수만큼 자리를 차지합니다
--       (반려동물 참여를 정하지 않으면 보호자 1명 = 1자리, 기존과 동일). 정원을 넘으면 참여가 거절됩니다.
--     · 게시판 글·산책 기록에 사진을 최대 2장 첨부할 수 있습니다(기기에서 줄여 보내며 장당 약 45KB 이하). 사진은 파티원만 볼 수 있고,
--       글 삭제·파티 삭제·탈퇴 시 함께 삭제됩니다. 외부 저장소는 사용하지 않고 이 데이터베이스 안에만 저장됩니다.
--   내용: 새 테이블 1개(walk_party_pets) + 새 함수 2개 + 기존 함수 3개 교체(_wp_count, walk_party_get, walk_party_post — 시그니처 동일).
--         기존 테이블·컬럼·데이터는 변경하지 않습니다. 테이블은 RLS 를 켜고 정책을 두지 않아 함수로만 접근됩니다.
--   롤백: 파일 맨 아래 [ROLLBACK] 블록 (993 파일을 다시 실행하면 교체된 함수가 원래대로 돌아갑니다)
-- ============================================================

create table if not exists moapet.walk_party_pets (
  party_id uuid not null references moapet.walk_parties(id) on delete cascade,
  user_id  uuid not null references auth.users(id) on delete cascade,
  pos      int  not null,
  name     text not null check (char_length(name) between 1 and 20),
  species  text not null default 'dog' check (species in ('dog','cat','other')),
  primary key (party_id, user_id, pos)
);
alter table moapet.walk_party_pets enable row level security;
revoke all on moapet.walk_party_pets from public, anon, authenticated;

-- 파티원이 나가거나 내보내지면 그 사람의 참여 반려동물도 함께 삭제
create or replace function moapet._wp_member_gone() returns trigger language plpgsql security definer set search_path = moapet as $$
begin
  delete from moapet.walk_party_pets where party_id = old.party_id and user_id = old.user_id;
  return old;
end $$;
revoke all on function moapet._wp_member_gone() from public, anon, authenticated;
drop trigger if exists wp_member_gone on moapet.walk_party_members;
create trigger wp_member_gone after delete on moapet.walk_party_members for each row execute function moapet._wp_member_gone();

-- 자리 수 = 파티원별 max(1, 참여한 반려동물 수) 의 합
create or replace function moapet._wp_count(_p uuid)
returns int language sql stable security definer set search_path = moapet as $$
  select coalesce(sum(greatest(1, (select count(*) from moapet.walk_party_pets x where x.party_id = m.party_id and x.user_id = m.user_id))), 0)::int
    from moapet.walk_party_members m where m.party_id = _p;
$$;
revoke all on function moapet._wp_count(uuid) from public, anon, authenticated;

-- 1) 내 참여 반려동물 설정(전체 교체). 예: [{"name":"초코","species":"dog"},{"name":"보리","species":"dog"}]
create or replace function moapet.walk_party_pet_set(_id uuid, _pets jsonb)
returns void language plpgsql security definer set search_path = moapet as $$
declare n int; cur int; e jsonb; i int := 0;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if not moapet._wp_is_member(_id, auth.uid()) then raise exception 'not_member'; end if;
  if _pets is null or jsonb_typeof(_pets) <> 'array' then raise exception 'bad_pets'; end if;
  n := jsonb_array_length(_pets);
  if n > 6 then raise exception 'too_many_pets'; end if;
  cur := greatest(1, (select count(*) from moapet.walk_party_pets where party_id = _id and user_id = auth.uid()));
  if moapet._wp_count(_id) - cur + greatest(1, n) > (select capacity from moapet.walk_parties where id = _id) then raise exception 'party_full'; end if;
  delete from moapet.walk_party_pets where party_id = _id and user_id = auth.uid();
  for e in select * from jsonb_array_elements(_pets) loop
    if char_length(trim(coalesce(e->>'name', ''))) not between 1 and 20 then raise exception 'bad_pets'; end if;
    i := i + 1;
    insert into moapet.walk_party_pets (party_id, user_id, pos, name, species)
    values (_id, auth.uid(), i, trim(e->>'name'), case when e->>'species' in ('cat','other') then e->>'species' else 'dog' end);
  end loop;
end $$;
revoke all on function moapet.walk_party_pet_set(uuid, jsonb) from public, anon;
grant execute on function moapet.walk_party_pet_set(uuid, jsonb) to authenticated;

-- 2) 파티 상세 — 파티원별 참여 반려동물, 게시물 사진은 개수만(사진 본문은 walk_party_photo 로 필요할 때 가져옴)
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
    'seats', moapet._wp_count(_id),
    'code', case when lead then p.code end, 'leader_me', lead,
    'members', (select coalesce(jsonb_agg(jsonb_build_object('handle', w.handle, 'pet_name', w.pet_name, 'species', w.species, 'role', m.role, 'me', m.user_id = auth.uid(),
                  'pets', (select coalesce(jsonb_agg(jsonb_build_object('name', x.name, 'species', x.species) order by x.pos), '[]'::jsonb)
                             from moapet.walk_party_pets x where x.party_id = m.party_id and x.user_id = m.user_id)) order by (m.role = 'leader') desc, m.joined_at), '[]'::jsonb)
                  from moapet.walk_party_members m join moapet.walk_profiles w on w.user_id = m.user_id where m.party_id = _id),
    'requests', case when lead then (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'kind', r.kind, 'msg', r.msg, 'handle', w.handle, 'pet_name', w.pet_name, 'species', w.species) order by r.id), '[]'::jsonb)
                  from moapet.walk_party_requests r join moapet.walk_profiles w on w.user_id = r.user_id where r.party_id = _id) else '[]'::jsonb end,
    'posts', (select coalesce(jsonb_agg(y order by (y->>'id')::bigint desc), '[]'::jsonb) from (
                select jsonb_build_object('id', po.id, 'kind', po.kind, 'body', po.body,
                         'data', case when po.data is null then null else po.data - 'ph' end,
                         'ph_n', coalesce(jsonb_array_length(po.data->'ph'), 0), 'at', po.created_at,
                         'handle', w.handle, 'pet_name', w.pet_name, 'mine', po.author = auth.uid()) as y
                  from moapet.walk_party_posts po join moapet.walk_profiles w on w.user_id = po.author
                 where po.party_id = _id order by po.id desc limit 40) q));
end $$;
revoke all on function moapet.walk_party_get(uuid) from public, anon;
grant execute on function moapet.walk_party_get(uuid) to authenticated;

-- 3) 게시물 사진 1장 가져오기(파티원만)
create or replace function moapet.walk_party_photo(_post_id bigint, _i int)
returns text language plpgsql stable security definer set search_path = moapet as $$
declare po moapet.walk_party_posts;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select * into po from moapet.walk_party_posts where id = _post_id;
  if not found or not moapet._wp_is_member(po.party_id, auth.uid()) then raise exception 'not_member'; end if;
  return po.data->'ph'->>(greatest(_i, 0));
end $$;
revoke all on function moapet.walk_party_photo(bigint, int) from public, anon;
grant execute on function moapet.walk_party_photo(bigint, int) to authenticated;

-- 4) 게시 — 글·산책 기록 모두 사진(data.ph: 이미지 문자열 최대 2개, 각 45,000자 이하) 첨부 가능
create or replace function moapet.walk_party_post(_id uuid, _kind text, _body text, _data jsonb default null)
returns void language plpgsql security definer set search_path = moapet as $$
declare b text := left(trim(coalesce(_body, '')), 500); k text := case when _kind = 'walk' then 'walk' else 'post' end; ph jsonb; x jsonb;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if not moapet._wp_is_member(_id, auth.uid()) then raise exception 'not_member'; end if;
  if _data is not null and jsonb_typeof(_data) <> 'object' then raise exception 'bad_body'; end if;
  ph := _data->'ph';
  if ph is not null then
    if jsonb_typeof(ph) <> 'array' or jsonb_array_length(ph) > 2 then raise exception 'bad_photo'; end if;
    for x in select * from jsonb_array_elements(ph) loop
      if jsonb_typeof(x) <> 'string' or char_length(x #>> '{}') > 45000 or (x #>> '{}') not like 'data:image/%' then raise exception 'bad_photo'; end if;
    end loop;
  end if;
  if k = 'post' and char_length(b) = 0 and coalesce(jsonb_array_length(ph), 0) = 0 then raise exception 'bad_body'; end if;
  if k = 'walk' and _data is null then raise exception 'bad_body'; end if;
  if length((_data - 'ph')::text) > 1500 then raise exception 'bad_body'; end if;
  if (select count(*) from moapet.walk_party_posts where author = auth.uid() and created_at > now() - interval '10 minutes') >= 20 then raise exception 'rate_limited'; end if;
  insert into moapet.walk_party_posts (party_id, author, kind, body, data) values (_id, auth.uid(), k, nullif(b, ''), _data);
end $$;
revoke all on function moapet.walk_party_post(uuid, text, text, jsonb) from public, anon;
grant execute on function moapet.walk_party_post(uuid, text, text, jsonb) to authenticated;

notify pgrst, 'reload schema';

-- ============================================================
-- [ROLLBACK] 필요할 때만 실행(주석 해제). 참여 반려동물 정보와 사진이 삭제됩니다(사진이 붙은 게시물은 남지만 사진은 보이지 않게 됩니다).
--   1) 아래 실행   drop trigger if exists wp_member_gone on moapet.walk_party_members;
--                   drop function if exists moapet.walk_party_photo(bigint, int), moapet.walk_party_pet_set(uuid, jsonb), moapet._wp_member_gone();
--                   drop table if exists moapet.walk_party_pets;
--   2) 그리고 sql/993-walk-parties.sql 을 다시 실행(교체된 함수 3개가 원래대로 돌아감)
-- ============================================================
