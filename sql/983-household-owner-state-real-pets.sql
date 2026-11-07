-- ============================================================
-- DATASMITH v2.30.2 — 함께 쓰기: 반려동물 인식을 스냅샷이 아닌 실제 DB 기준으로
--   문제: household_owner_state() 가 주 보호자의 user_state 스냅샷만 읽어서,
--         주인이 앱을 저장한 적이 없으면 연동돼 있어도 "반려동물 없음"으로 나옴.
--   수정: 실제 moapet.pets 테이블(고유값 pet_id)을 직접 조회해 pets 배열로 반환.
--         MOA-XXXX 코드 → join_household_by_code 가 이미 pet_members 에
--         주인의 '모든' 반려동물을 매핑하므로, 기존 사용자도 그대로 연동됩니다.
--   실행: Supabase SQL Editor 에 전체 붙여넣고 Run. (재실행 안전)
-- ============================================================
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

grant execute on function moapet.household_owner_state() to authenticated;
