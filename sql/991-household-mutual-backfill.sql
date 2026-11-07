-- ============================================================
-- [991] (선택) 기존에 한쪽만 연결된 보호자를 양방향으로 전환
--   먼저 [990] 을 실행한 뒤 실행하세요. 재실행 안전(이미 연결된 것은 건너뜀). 데이터 삭제 없음.
--   내용: A 가 B 의 반려동물에 연결되어 있으면, B 도 A 의 모든 반려동물에 공동 보호자로 연결합니다.
--   확인: select count(*) from moapet.pet_members;  (실행 전후로 늘어난 수만큼 연결 추가)
--   롤백: 이 파일로 추가된 연결만 골라 지울 수 없으므로, 실행 전에 아래로 백업해 두세요.
--         create table if not exists public._bk_pet_members_991 as select * from moapet.pet_members;
--         (되돌릴 때: delete from moapet.pet_members m where not exists
--            (select 1 from public._bk_pet_members_991 b where b.pet_id=m.pet_id and b.user_id=m.user_id);)
-- ============================================================
do $$
declare r record;
begin
  -- 상대가 아직 서버에 반려동물 행이 없으면 스냅샷 기준으로 먼저 만들어 둡니다
  for r in select distinct p.owner_id as o, m.user_id as a
             from moapet.pet_members m join moapet.pets p on p.id = m.pet_id
            where p.owner_id <> m.user_id
  loop
    perform moapet.ensure_owner_pets(r.a);
  end loop;
  insert into moapet.pet_members (pet_id, user_id, role)
  select pa.id, l.o, 'co-guardian'
    from (select distinct p.owner_id as o, m.user_id as a
            from moapet.pet_members m join moapet.pets p on p.id = m.pet_id
           where p.owner_id <> m.user_id) l
    join moapet.pets pa on pa.owner_id = l.a
  on conflict (pet_id, user_id) do nothing;
end $$;
