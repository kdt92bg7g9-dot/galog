-- =====================================================================
-- ASSETLY 서버 준비 11단계 · 회원 탈퇴 수정 (v2.2.4)
--
-- Supabase 대시보드 → SQL Editor → New query → 이 파일 전체 붙여넣기 → Run
-- 성공하면 "Success. No rows returned"가 표시됩니다.
-- 여러 번 실행해도 되며, 기존 자산 기록은 삭제되지 않습니다.
--
-- 왜 고쳤는가
--   10단계에서 만든 delete_my_account 함수가 저장소 파일(storage.objects)을 SQL로
--   직접 지우려고 했습니다. Supabase는 이를 금지하고
--   "Direct deletion from storage tables is not allowed. Use the Storage API instead."
--   오류를 돌려서 탈퇴 전체가 실패하고 계정이 그대로 남았습니다.
--   이 파일은 그 부분을 빼고 함수를 새로 만듭니다(create or replace).
--   사진·백업 파일은 앱(v2.2.4)이 Storage API 방식으로 먼저 지웁니다.
--
-- 동작
--   1) 로그인한 본인(auth.uid())만 실행할 수 있습니다.
--   2) 확인 문구가 정확히 '계정 영구 삭제'일 때만 삭제합니다.
--   3) 감사 기록(audit_logs) → 계정(auth.users) 순서로 지웁니다.
--      profiles·workspaces·assets·disposals·transactions·evidence·xp·market_samples·
--      user_prefs·shared_items·household_links·asset_comments·comment_notifications·
--      asset_transfers 는 auth.users 삭제 시 함께 지워집니다(on delete cascade).
--   4) 남의 자료는 건드리지 않습니다(모든 조건이 auth.uid() 기준).
--
-- 안전
--   · 여러 번 실행해도 됩니다(create or replace).
--   · 이미 삭제된 계정이면 'account not found'로 실패를 돌려줍니다(완료로 꾸미지 않음).
-- =====================================================================

begin;

create or replace function public.delete_my_account(p_confirm text)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  who uuid := auth.uid();
  audits int := 0;
begin
  if who is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  if btrim(coalesce(p_confirm, '')) <> '계정 영구 삭제' then
    raise exception 'confirmation text does not match';
  end if;

  -- ① 내가 남긴 감사 기록 (소유 공간의 기록도 함께)
  --    저장소 파일(storage.objects)은 여기서 지우지 않습니다. SQL 직접 삭제가
  --    서버에서 금지되어 있으므로, 앱이 Storage API로 먼저 지웁니다.
  delete from public.audit_logs
    where actor_id = who
       or workspace_id in (select w.id from public.workspaces w where w.owner_id = who);
  get diagnostics audits = row_count;

  -- ② 계정 본체 (나머지 표는 연쇄 삭제)
  delete from auth.users where id = who;
  if not found then
    raise exception 'account not found';
  end if;

  return jsonb_build_object('ok', true, 'audits', audits);
end $$;

revoke all on function public.delete_my_account(text) from public;
grant execute on function public.delete_my_account(text) to authenticated;

commit;
