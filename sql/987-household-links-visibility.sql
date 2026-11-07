-- ============================================================
-- [987] DATASMITH Pet 함께 관리 — 「누가 나와 연결되어 있는지」 양쪽에서 보이게
--   실행 위치: Supabase SQL Editor (전체 실행, 재실행 안전)
--   배경: A 가 B 의 코드를 입력해 연결하면 A 화면에는 B 가 보이지만,
--         B 화면에는 A 가 연결되었다는 정보가 없었습니다 (서버에는 pet_members 로 저장되어 있음).
--   내용: 읽기 전용 함수 1개 추가 (테이블·컬럼·RLS·기존 함수 변경 없음)
--     moapet.household_links() →
--       incoming: 내 반려동물에 공동 보호자로 연결된 사람 (이름·연결된 반려동물·연결일)
--       outgoing: 내가 공동 보호자로 연결한 상대 (이름·반려동물·연결일)
--   확인: 실행 후 Pet 「함께 관리」 화면의 「연결된 보호자」에 상대가 표시되는지 확인
--   롤백: drop function moapet.household_links();
-- ============================================================
create or replace function moapet.household_links()
returns jsonb
language plpgsql
stable
security definer
set search_path = moapet
as $$
declare
  _me uuid := auth.uid();
  _in jsonb;
  _out jsonb;
begin
  if _me is null then raise exception 'not_authenticated'; end if;

  select coalesce(jsonb_agg(x order by x->>'joined_at'), '[]'::jsonb) into _in from (
    select jsonb_build_object(
             'name', coalesce(pr.display_name, '공동 보호자'),
             'pets', jsonb_agg(p.name order by p.created_at),
             'joined_at', min(m.joined_at)) as x
      from moapet.pets p
      join moapet.pet_members m on m.pet_id = p.id and m.user_id <> _me
      left join moapet.profiles pr on pr.id = m.user_id
     where p.owner_id = _me
     group by m.user_id, pr.display_name
  ) q;

  select coalesce(jsonb_agg(x order by x->>'joined_at'), '[]'::jsonb) into _out from (
    select jsonb_build_object(
             'name', coalesce(pr.display_name, '공동 보호자'),
             'pets', jsonb_agg(p.name order by p.created_at),
             'joined_at', min(m.joined_at)) as x
      from moapet.pet_members m
      join moapet.pets p on p.id = m.pet_id and p.owner_id <> _me
      left join moapet.profiles pr on pr.id = p.owner_id
     where m.user_id = _me
     group by p.owner_id, pr.display_name
  ) q;

  return jsonb_build_object('incoming', _in, 'outgoing', _out);
end $$;

revoke all on function moapet.household_links() from public;
grant execute on function moapet.household_links() to authenticated;
