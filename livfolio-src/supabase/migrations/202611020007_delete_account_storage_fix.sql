-- ASSETLY v2.2.4 — 회원 탈퇴 수정
--
-- 변경 이유
--   이전 버전(202611020006)의 delete_my_account 함수가 storage.objects를 SQL로 직접
--   삭제하려다 Supabase 가드("Direct deletion from storage tables is not allowed.
--   Use the Storage API instead.")에 막아 탈퇴 전체가 실패했습니다.
--   이 버전은 저장소 삭제를 함수에서 제거합니다. 저장소 파일(사진·백업)은
--   앱(v2.2.4)이 Storage API(list → remove)로 먼저 지운 뒤 이 함수를 호출합니다.
--
-- 동작
--   1) 로그인한 본인(auth.uid())만 실행할 수 있습니다.
--   2) 확인 문구가 정확히 '계정 영구 삭제'일 때만 삭제합니다.
--   3) 감사 기록(audit_logs) → 계정(auth.users) 순서로 지웁니다.
--      나머지 표는 auth.users 삭제 시 함께 지워집니다(on delete cascade).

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

  -- 내가 남긴 감사 기록 (소유 공간의 기록도 함께)
  delete from public.audit_logs
    where actor_id = who
       or workspace_id in (select w.id from public.workspaces w where w.owner_id = who);
  get diagnostics audits = row_count;

  -- 계정 본체 (나머지 표는 연쇄 삭제)
  delete from auth.users where id = who;
  if not found then
    raise exception 'account not found';
  end if;

  return jsonb_build_object('ok', true, 'audits', audits);
end $$;

revoke all on function public.delete_my_account(text) from public;
grant execute on function public.delete_my_account(text) to authenticated;

commit;
