
-- ============================================================
-- [950] MOAPET 함께 쓰기 — 연결된 공동 보호자가 반려동물 기록을 조회하도록 수정
--   · 데이터(테이블·행)는 전혀 변경하지 않습니다 — 함수 생성만 포함되어 즉시 실행·재실행 안전.
--   · 기존 RLS 정책을 바꾸지 않습니다 — user_state 는 본인 것만, 나머지 테이블은 기존 is_member 기준 유지.
--   · household_owner_state(): 내가 공동 보호자(pet_members)로 연결된 반려동물의
--     주 보호자가 저장한 최신 상태 스냅샷(payload)을 반환합니다. 연결이 없으면 null.
--   · 롤백: drop function moapet.household_owner_state();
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
  select payload, updated_at into _payload, _updated
    from moapet.user_state
   where user_id = _owner
   order by updated_at desc
   limit 1;
  return jsonb_build_object(
    'owner_id', _owner,
    'owner_name', _name,
    'updated_at', _updated,
    'payload', _payload
  );
end $$;

grant execute on function moapet.household_owner_state() to authenticated;
