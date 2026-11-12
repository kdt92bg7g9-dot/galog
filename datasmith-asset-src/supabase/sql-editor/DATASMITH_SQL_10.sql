-- [v2.2.4 알림] 이 파일 대신 ASSETLY_SQL_11_회원탈퇴_수정.sql을 실행하시길 바랍니다.
-- 이 파일의 함수는 저장소 파일을 SQL로 직접 지우다가 서버에서 막혀
-- 탈퇴가 실패합니다(오류: Direct deletion from storage tables is not allowed).
-- =====================================================================
-- ASSETLY 서버 준비 10단계 · 회원 탈퇴
--
-- Supabase 대시보드 → SQL Editor → New query → 이 파일 전체 붙여넣기 → Run
-- 성공하면 "Success. No rows returned"가 표시됩니다.
-- 여러 번 실행해도 되며, 기존 자산 기록은 삭제되지 않습니다.
-- =====================================================================

-- =====================================================================
-- ASSETLY v2.2.3 — 회원 탈퇴 (서버 준비)
--
-- 왜 필요한가
--   화면이 Edge Function(delete-account)을 호출하고 있었습니다. 그 함수는 별도 배포와
--   SERVICE_ROLE_KEY 설정이 필요해서, 배포되지 않은 상태에서는 탈퇴가 실패했습니다.
--   이 파일은 화면이 부르는 함수(delete_my_account)를 데이터베이스에 직접 만듭니다.
--   → Edge Function 배포 없이 탈퇴가 동작합니다.
--
-- 동작
--   1) 로그인한 본인(auth.uid())만 실행할 수 있습니다.
--   2) 확인 문구가 정확히 '계정 영구 삭제'일 때만 삭제합니다.
--   3) 내 사진 목록(storage.objects) → 감사 기록(audit_logs) → 계정(auth.users) 순서로 지웁니다.
--      profiles·workspaces·assets·disposals·transactions·evidence·xp·market_samples·
--      user_prefs·shared_items·household_links·asset_comments·comment_notifications·
--      asset_transfers 는 auth.users 삭제 시 함께 지워집니다(on delete cascade).
--   4) 남의 자료는 건드리지 않습니다(모든 조건이 auth.uid() 기준).
--
-- 안전
--   · 여러 번 실행해도 됩니다(create or replace).
--   · 이미 삭제된 계정이면 'account not found'로 실패를 돌려줍니다(완료로 꾸미지 않음).
--   · storage.objects 행을 지우면 목록에서는 사라지지만, 저장소 실제 파일 조각은
--     Supabase 저장소 정리 주기에 따라 지연 삭제될 수 있습니다.
-- =====================================================================
begin;

create or replace function public.delete_my_account(p_confirm text)
returns jsonb
language plpgsql
security definer
set search_path = public, auth, storage
as $$
declare
  who uuid := auth.uid();
  photos int := 0;
  audits int := 0;
begin
  if who is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  if btrim(coalesce(p_confirm, '')) <> '계정 영구 삭제' then
    raise exception 'confirmation text does not match';
  end if;

  -- ① 내 사진 목록 (경로는 '<내 계정 번호>/...' 형태입니다)
  delete from storage.objects
    where bucket_id in ('evidence', 'assetly-backups')
      and (name like who::text || '/%' or owner = who);
  get diagnostics photos = row_count;

  -- ② 내가 남긴 감사 기록 (소유 공간의 기록도 함께)
  delete from public.audit_logs
    where actor_id = who
       or workspace_id in (select w.id from public.workspaces w where w.owner_id = who);
  get diagnostics audits = row_count;

  -- ③ 계정 본체 (나머지 표는 연쇄 삭제)
  delete from auth.users where id = who;
  if not found then
    raise exception 'account not found';
  end if;

  return jsonb_build_object('ok', true, 'photos', photos, 'audits', audits);
end $$;

revoke all on function public.delete_my_account(text) from public;
grant execute on function public.delete_my_account(text) to authenticated;

commit;
