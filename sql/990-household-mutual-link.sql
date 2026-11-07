-- ============================================================
-- [990] DATASMITH Pet 함께 쓰기 — 양방향 연결 + 연결된 보호자의 기록 자동 동기화용 서버 함수
--   실행 위치: Supabase SQL Editor (전체 실행, 재실행 안전)
--   배경: 지금은 A 가 B 의 코드를 입력하면 A 만 B 의 반려동물에 연결되고(편도),
--         B 는 따로 A 의 코드를 입력해야 했습니다.
--   내용 (테이블·컬럼·RLS 정책 변경 없음, 함수 추가/교체만)
--     1) moapet._partners(uuid)                 연결된 상대 목록(양쪽 방향) 도우미
--     2) moapet.join_household_by_code(...)     연결 시 상대도 내 반려동물에 자동 연결(양방향)
--     3) moapet.leave_household()               연결 해제 시 양쪽 연결을 함께 해제
--     4) 트리거 moapet.trg_share_new_pet        연결된 사이에서 새 반려동물을 만들면 상대에게도 자동 공유
--     5) moapet.household_partner_states(jsonb) 연결된 보호자들의 최신 기록(앱이 주기적으로 병합)
--   기존 한쪽 연결의 양방향 전환은 [991] 을 따로 실행합니다(선택).
--   롤백: 파일 맨 아래 [ROLLBACK] 블록
-- ============================================================

-- 1) 연결된 상대 (내 반려동물에 연결된 사람 ∪ 내가 연결한 반려동물의 주인)
create or replace function moapet._partners(_u uuid)
returns table(uid uuid)
language sql stable security definer set search_path = moapet as $$
  select m.user_id from moapet.pet_members m
    join moapet.pets p on p.id = m.pet_id
   where p.owner_id = _u and m.user_id <> _u
  union
  select p.owner_id from moapet.pet_members m
    join moapet.pets p on p.id = m.pet_id
   where m.user_id = _u and p.owner_id <> _u;
$$;
revoke all on function moapet._partners(uuid) from public, anon, authenticated;

-- 2) 연결 — 상대의 선택한 반려동물에 내가 연결 + 내 모든 반려동물에 상대도 연결
create or replace function moapet.join_household_by_code(_code text, _pet_ids uuid[] default null)
returns jsonb
language plpgsql security definer set search_path = moapet as $$
declare _owner uuid; _name text; _n int := 0;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select id, coalesce(display_name, '공동 보호자') into _owner, _name
    from moapet.profiles where invite_code = upper(trim(_code));
  if _owner is null then raise exception 'invalid_code'; end if;
  if _owner = auth.uid() then raise exception 'own_code'; end if;
  perform moapet.ensure_owner_pets(_owner);
  if not exists (select 1 from moapet.pets p where p.owner_id = _owner) then raise exception 'no_pet'; end if;
  insert into moapet.pet_members (pet_id, user_id, role)
  select p.id, auth.uid(), 'co-guardian' from moapet.pets p
   where p.owner_id = _owner
     and (_pet_ids is null or array_length(_pet_ids, 1) is null or p.id = any(_pet_ids))
  on conflict (pet_id, user_id) do nothing;
  get diagnostics _n = row_count;
  if _n = 0 then raise exception 'no_selection'; end if;
  -- 양방향: 상대도 내 반려동물에 공동 보호자로 연결
  perform moapet.ensure_owner_pets(auth.uid());
  insert into moapet.pet_members (pet_id, user_id, role)
  select p.id, _owner, 'co-guardian' from moapet.pets p where p.owner_id = auth.uid()
  on conflict (pet_id, user_id) do nothing;
  return jsonb_build_object('owner_id', _owner, 'owner_name', _name,
    'pets', (select coalesce(jsonb_agg(jsonb_build_object('pet_id', p.id, 'name', p.name) order by p.created_at), '[]'::jsonb)
               from moapet.pets p
              where p.owner_id = _owner and (_pet_ids is null or array_length(_pet_ids, 1) is null or p.id = any(_pet_ids))));
end $$;
grant execute on function moapet.join_household_by_code(text, uuid[]) to authenticated;

-- 3) 해제 — 내가 연결된 곳에서 나가고, 그 상대들이 내 반려동물에 가진 연결도 함께 해제
create or replace function moapet.leave_household()
returns void
language plpgsql security definer set search_path = moapet as $$
declare _owners uuid[];
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select coalesce(array_agg(distinct p.owner_id), '{}') into _owners
    from moapet.pet_members m join moapet.pets p on p.id = m.pet_id
   where m.user_id = auth.uid() and p.owner_id <> auth.uid();
  delete from moapet.pet_members m using moapet.pets p
   where m.pet_id = p.id and m.user_id = auth.uid() and p.owner_id <> auth.uid();
  delete from moapet.pet_members m using moapet.pets p
   where m.pet_id = p.id and p.owner_id = auth.uid() and m.user_id = any(_owners);
end $$;
grant execute on function moapet.leave_household() to authenticated;

-- 4) 새 반려동물 자동 공유 (이미 연결된 상대에게만)
create or replace function moapet.trg_share_new_pet()
returns trigger
language plpgsql security definer set search_path = moapet as $$
begin
  insert into moapet.pet_members (pet_id, user_id, role)
  select new.id, x.uid, 'co-guardian' from moapet._partners(new.owner_id) x where x.uid <> new.owner_id
  on conflict (pet_id, user_id) do nothing;
  return new;
end $$;
revoke all on function moapet.trg_share_new_pet() from public, anon, authenticated;
drop trigger if exists share_new_pet on moapet.pets;
create trigger share_new_pet after insert on moapet.pets
  for each row execute function moapet.trg_share_new_pet();

-- 5) 연결된 보호자들의 최신 기록
--    _seen: {"<상대 uuid>": "<마지막으로 받은 updated_at>"} — 바뀐 것만 payload 를 내려줍니다(요청량 절약)
create or replace function moapet.household_partner_states(_seen jsonb default '{}'::jsonb)
returns jsonb
language plpgsql stable security definer set search_path = moapet as $$
declare _me uuid := auth.uid(); _res jsonb;
begin
  if _me is null then return '[]'::jsonb; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
           'owner_id', x.uid,
           'owner_name', coalesce(pr.display_name, '공동 보호자'),
           'updated_at', us.updated_at,
           'payload', case when coalesce(_seen->>(x.uid::text), '') = coalesce(to_jsonb(us.updated_at) #>> '{}', 'none')
                           then null else us.payload end)), '[]'::jsonb)
    into _res
    from moapet._partners(_me) x
    left join moapet.profiles pr on pr.id = x.uid
    left join lateral (select u.payload, u.updated_at from moapet.user_state u
                        where u.user_id = x.uid order by u.updated_at desc limit 1) us on true;
  return _res;
end $$;
revoke all on function moapet.household_partner_states(jsonb) from public, anon;
grant execute on function moapet.household_partner_states(jsonb) to authenticated;

notify pgrst, 'reload schema';

-- ============================================================
-- [ROLLBACK] 필요할 때만 실행 (주석 해제). 기존 한쪽 연결 방식으로 되돌립니다.
--   drop trigger if exists share_new_pet on moapet.pets;
--   drop function if exists moapet.trg_share_new_pet();
--   drop function if exists moapet.household_partner_states(jsonb);
--   drop function if exists moapet._partners(uuid);
--   -- join_household_by_code / leave_household 는 sql/984-household-join-real-pets.sql 및
--   -- sql/datasmith-pet-schema.sql 의 원래 정의를 다시 실행하면 이전 동작으로 돌아갑니다.
-- ============================================================
