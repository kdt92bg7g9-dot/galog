-- ============================================================
-- DATASMITH v2.31.0 — 함께 쓰기: "상대 계정에 반려동물이 없다" 오류 근본 수정
--   원인: join_household_by_code 가 moapet.pets 테이블에서만 반려동물을 찾는데,
--         이 테이블에는 "가입할 때 적은 반려동물 이름" 한 줄만 들어감.
--         앱에서 나중에 등록한 반려동물은 user_state 스냅샷에만 존재하므로
--         pets 테이블이 비어 no_pet("상대 계정에 등록된 반려동물이 없습니다") 발생.
--   수정: 1) ensure_owner_pets — pets 테이블이 비어 있으면 스냅샷의 반려동물을
--            자동으로 실제 행으로 등록(기존 데이터 자동 복구).
--         2) household_preview_by_code — 코드 입력 후 연결 전 상대의 반려동물 목록 조회.
--         3) join_household_by_code — 선택한 반려동물만 연결(미선택 시 전체).
--         4) household_owner_state — v2.30.2(983) 수정본 포함.
--   실행: Supabase SQL Editor 에 전체 붙여넣고 Run. (재실행 안전)
--         983을 아직 실행하지 않았어도 이 파일 하나만 실행하면 됩니다.
-- ============================================================

-- (1) 스냅샷 → 실제 반려동물 행 자동 등록 (pets 테이블이 빈 경우에만)
create or replace function moapet.ensure_owner_pets(_owner uuid)
returns integer
language plpgsql
security definer
set search_path = moapet
as $$
declare
  _payload jsonb;
  _item jsonb;
  _nm text;
  _created int := 0;
begin
  if _owner is null then return 0; end if;
  if exists (select 1 from moapet.pets p where p.owner_id = _owner) then
    return 0;
  end if;
  select payload into _payload
    from moapet.user_state
   where user_id = _owner
   order by updated_at desc
   limit 1;
  if _payload is null or jsonb_typeof(_payload->'pets') <> 'array' then
    return 0;
  end if;
  for _item in select * from jsonb_array_elements(_payload->'pets') loop
    _nm := nullif(trim(coalesce(_item->>'name', '')), '');
    if _nm is not null then
      insert into moapet.pets (owner_id, name, species)
      values (_owner, _nm, coalesce(nullif(_item->>'species', ''), 'dog'));
      _created := _created + 1;
    end if;
  end loop;
  return _created;
end $$;

-- (2) 코드로 상대 반려동물 미리보기 (연결 전 선택 화면용)
create or replace function moapet.household_preview_by_code(_code text)
returns jsonb
language plpgsql
security definer
set search_path = moapet
as $$
declare
  _owner uuid;
  _name text;
  _pets jsonb;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select id, coalesce(display_name, '공동 보호자') into _owner, _name
    from moapet.profiles where invite_code = upper(trim(_code));
  if _owner is null then raise exception 'invalid_code'; end if;
  if _owner = auth.uid() then raise exception 'own_code'; end if;
  perform moapet.ensure_owner_pets(_owner);
  select coalesce(jsonb_agg(jsonb_build_object('pet_id', p.id, 'name', p.name) order by p.created_at), '[]'::jsonb)
    into _pets
    from moapet.pets p
   where p.owner_id = _owner;
  return jsonb_build_object('owner_id', _owner, 'owner_name', _name, 'pets', _pets);
end $$;

-- (3) 연결 — 선택한 반려동물만 연결 (_pet_ids null 또는 빈 배열 = 전체)
drop function if exists moapet.join_household_by_code(text);
create or replace function moapet.join_household_by_code(_code text, _pet_ids uuid[] default null)
returns jsonb
language plpgsql
security definer
set search_path = moapet
as $$
declare
  _owner uuid;
  _name text;
  _n int := 0;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select id, coalesce(display_name, '공동 보호자') into _owner, _name
    from moapet.profiles where invite_code = upper(trim(_code));
  if _owner is null then raise exception 'invalid_code'; end if;
  if _owner = auth.uid() then raise exception 'own_code'; end if;
  perform moapet.ensure_owner_pets(_owner);
  if not exists (select 1 from moapet.pets p where p.owner_id = _owner) then
    raise exception 'no_pet';
  end if;
  insert into moapet.pet_members (pet_id, user_id, role)
  select p.id, auth.uid(), 'co-guardian'
    from moapet.pets p
   where p.owner_id = _owner
     and (_pet_ids is null or array_length(_pet_ids, 1) is null or p.id = any(_pet_ids))
  on conflict (pet_id, user_id) do nothing;
  get diagnostics _n = row_count;
  if _n = 0 then raise exception 'no_selection'; end if;
  return jsonb_build_object(
    'owner_id', _owner,
    'owner_name', _name,
    'pets', (select coalesce(jsonb_agg(jsonb_build_object('pet_id', p.id, 'name', p.name) order by p.created_at), '[]'::jsonb)
               from moapet.pets p
              where p.owner_id = _owner
                and (_pet_ids is null or array_length(_pet_ids, 1) is null or p.id = any(_pet_ids)))
  );
end $$;

-- (4) 조회 — v2.30.2(983) 수정본 (실제 pets 테이블 기준)
create or replace function moapet.household_owner_state()
returns jsonb
language plpgsql
security definer
set search_path = moapet
as $$
declare
  _owner uuid;
  _name text;
  _payload jsonb;
  _updated timestamptz;
  _pets jsonb;
begin
  if auth.uid() is null then
    return null;
  end if;
  select p.owner_id, coalesce(pr.display_name, '공동 보호자')
    into _owner, _name
    from moapet.pet_members m
    join moapet.pets p on p.id = m.pet_id
    left join moapet.profiles pr on pr.id = p.owner_id
   where m.user_id = auth.uid()
   order by p.created_at asc
   limit 1;
  if _owner is null then
    return null;
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('pet_id', p.id, 'name', p.name) order by p.created_at), '[]'::jsonb)
    into _pets
    from moapet.pets p
   where p.owner_id = _owner;
  select payload, updated_at into _payload, _updated
    from moapet.user_state
   where user_id = _owner
   order by updated_at desc
   limit 1;
  return jsonb_build_object(
    'owner_id', _owner,
    'owner_name', _name,
    'pets', _pets,
    'updated_at', _updated,
    'payload', _payload
  );
end $$;

grant execute on function moapet.household_preview_by_code(text) to authenticated;
grant execute on function moapet.join_household_by_code(text, uuid[]) to authenticated;
grant execute on function moapet.household_owner_state() to authenticated;
