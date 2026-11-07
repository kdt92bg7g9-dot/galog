-- =====================================================================
-- ASSETLY 서버 준비 09단계 · 함께 보는 사람 삭제(연결 해제)
--
-- Supabase 대시보드 → SQL Editor → New query → 이 파일 전체 붙여넣기 → Run
-- 성공하면 "Success. No rows returned" 가 나옵니다.
-- 여러 번 실행해도 되고, 기존 자산 기록은 지우지 않습니다.
-- =====================================================================

-- =====================================================================
-- ASSETLY v2.2.2 — 함께 보는 사람 삭제(연결 해제) · 서버 준비
--
-- 왜 필요한가
--   지금은 한 번 연결하면 화면에서 지울 방법이 없었습니다.
--   "누가 내 물건을 보고 있는지"를 내가 정리할 수 있어야 합니다.
--
-- 이 파일이 하는 일
--   1) household_remove_member(uuid)
--      → 집주인(공유해 준 사람)이 함께 보는 사람을 내보냅니다.
--        연결(household_links)과 공유 기록(shared_items)을 함께 지웁니다.
--        공유 기록을 지우지 않으면 그 사람이 계속 내 물건을 볼 수 있습니다.
--   2) household_leave(uuid)
--      → 함께 보던 사람이 스스로 나갑니다. 나간 사람의 공유 기록도 함께 지웁니다.
--
-- 안전
--   · 여러 번 실행해도 됩니다(create or replace).
--   · 지우는 범위는 (내가 집주인인 연결) 또는 (내가 구성원인 연결) 뿐입니다.
--     남의 집 연결은 건드릴 수 없습니다.
--   · 자산 데이터(assets) 자체는 지우지 않습니다. 공유만 끊깁니다.
-- =====================================================================
begin;

-- ── 1. 집주인이 구성원을 내보내기 ────────────────────────────────────
create or replace function public.household_remove_member(p_member uuid)
returns jsonb language plpgsql security definer set search_path = public, auth as $$
declare
  who uuid := auth.uid();
  links int := 0;
  shares int := 0;
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  if p_member is null then raise exception 'invalid member'; end if;
  if p_member = who then raise exception 'use household_leave to leave your own seat'; end if;

  -- ① 공유 기록부터 지웁니다(이것을 남기면 그 사람이 계속 내 물건을 봅니다).
  delete from public.shared_items
    where owner_id = who and member_id = p_member;
  get diagnostics shares = row_count;

  -- ② 연결을 끊습니다.
  delete from public.household_links
    where owner_id = who and member_id = p_member;
  get diagnostics links = row_count;

  if links = 0 and shares = 0 then
    raise exception 'member not found';
  end if;

  return jsonb_build_object('removed', links, 'unshared', shares);
end $$;

-- ── 2. 구성원이 스스로 나가기 ───────────────────────────────────────
create or replace function public.household_leave(p_owner uuid)
returns jsonb language plpgsql security definer set search_path = public, auth as $$
declare
  who uuid := auth.uid();
  links int := 0;
  shares int := 0;
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  if p_owner is null then raise exception 'invalid member'; end if;

  delete from public.shared_items
    where member_id = who and owner_id = p_owner;
  get diagnostics shares = row_count;

  delete from public.household_links
    where member_id = who and owner_id = p_owner;
  get diagnostics links = row_count;

  if links = 0 and shares = 0 then
    raise exception 'member not found';
  end if;

  return jsonb_build_object('removed', links, 'unshared', shares);
end $$;

-- ── 3. 권한: 로그인한 사람만 ─────────────────────────────────────────
revoke all on function public.household_remove_member(uuid) from public;
revoke all on function public.household_leave(uuid)         from public;
grant execute on function public.household_remove_member(uuid) to authenticated;
grant execute on function public.household_leave(uuid)         to authenticated;

commit;
