-- =====================================================================
-- ASSETLY 서버 준비 07단계 — 사람별 공유
-- 실행 순서: 07 / 8   (202611020003_share_to.sql 원본)
-- 무엇을 하나: 물건마다 볼 사람을 골라 공유. 04의 공유 함수를 확장해 대신함.
-- 안전: 여러 번 실행해도 됩니다. 기존 기록을 지우지 않습니다.
-- =====================================================================

-- =====================================================================
-- ASSETLY v2.1.5 — 물건마다 '함께 볼 사람'을 골라 공유 (서버 준비)
--
-- 왜 필요한가
--   화면(lib/household.ts)은 예전부터 household_share_to 라는 함수를 부르고 있었습니다.
--   그런데 그 함수를 만드는 SQL이 migrations 폴더에 없어서, 실제 서버에는
--   함수가 생기지 않았습니다. 그래서 화면에는
--   "사람을 골라 공유하려면 서버 준비(SQL v2.1.5)가 필요합니다"라는 안내가 떴습니다.
--
-- 이 파일이 하는 일
--   1) household_share_to 함수를 만듭니다. 고른 사람에게만 공유 행을 남깁니다.
--   2) household_share_map 함수를 새로 만듭니다. 이제 '누구에게 보냈는지'까지 돌려줍니다.
--      (예전에는 참/거짓만 돌려줘서, 새로고침하면 누구에게 보냈는지 화면이 잊었습니다.)
--
-- 안전
--   · 여러 번 실행해도 됩니다(create or replace).
--   · 기존 데이터를 지우지 않습니다. 예전에 전원에게 공유한 기록은 그대로 남고,
--     '전원'으로 읽히므로 화면에서 사라지지 않습니다.
--   · 표 구조 변경이 없습니다. shared_items 는 v2.1 가정 공유 SQL에서 이미 만들어졌습니다.
-- =====================================================================
begin;

-- ── 1. 고른 사람에게만 공유 ──────────────────────────────────────────
create or replace function public.household_share_to(
  p_record_id text,
  p_asset boolean,
  p_fixed_cost boolean,
  p_members uuid[] default null
) returns jsonb language plpgsql security definer set search_path = public, auth as $$
declare
  who uuid := auth.uid();
  m uuid;
  targets uuid[];
  n int := 0;
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  if length(btrim(coalesce(p_record_id, ''))) not between 1 and 180 then
    raise exception 'invalid record';
  end if;

  -- p_members 가 비어 있으면 '함께 쓰는 사람 전원'
  if p_members is null or coalesce(array_length(p_members, 1), 0) = 0 then
    select array_agg(member_id) into targets
      from public.household_links where owner_id = who;
  else
    -- 내가 초대한 사람 중에서만 고를 수 있습니다(남의 계정 번호를 넣어도 걸러집니다).
    select array_agg(l.member_id) into targets
      from public.household_links l
     where l.owner_id = who and l.member_id = any (p_members);
  end if;

  if targets is null then raise exception 'no household member yet'; end if;

  -- 이 물건을 보던 사람 중 새 명단에 없는 사람은 공유를 끕니다(상대 화면에서 사라짐).
  delete from public.shared_items
   where owner_id = who
     and record_id = btrim(p_record_id)
     and member_id <> all (targets);

  foreach m in array targets loop
    insert into public.shared_items (owner_id, member_id, record_id, share_asset, share_fixed_cost, updated_at)
    values (who, m, btrim(p_record_id), coalesce(p_asset, true), coalesce(p_fixed_cost, false), now())
    on conflict (member_id, record_id) do update
      set owner_id = excluded.owner_id,
          share_asset = excluded.share_asset,
          share_fixed_cost = excluded.share_fixed_cost,
          updated_at = now();
    n := n + 1;
  end loop;

  return jsonb_build_object('members', n);
end $$;

revoke all on function public.household_share_to(text, boolean, boolean, uuid[]) from public;
grant execute on function public.household_share_to(text, boolean, boolean, uuid[]) to authenticated;

-- ── 2. 공유 지도에 '받는 사람'까지 담기 ─────────────────────────────
-- 예전 함수는 {"asset":true,"fixedCost":false} 만 돌려줬습니다.
-- 이제 {"asset":true,"fixedCost":false,"members":["uuid",...]} 형태로 돌려줍니다.
create or replace function public.household_share_map()
returns jsonb language sql security definer set search_path = public, auth as $$
  select coalesce(jsonb_object_agg(record_id, jsonb_build_object(
      'asset', share_asset,
      'fixedCost', share_fixed_cost,
      'members', members)), '{}'::jsonb)
  from (
    select record_id,
           bool_or(share_asset)      as share_asset,
           bool_or(share_fixed_cost) as share_fixed_cost,
           jsonb_agg(member_id::text order by member_id::text) as members
      from public.shared_items
     where owner_id = auth.uid()
     group by record_id
  ) t;
$$;

revoke all on function public.household_share_map() from public;
grant execute on function public.household_share_map() to authenticated;

commit;

-- 확인용 (선택). 두 줄 모두 ok 가 나오면 준비 완료입니다.
--   select proname from pg_proc
--    where proname in ('household_share_to','household_share_map') order by proname;
