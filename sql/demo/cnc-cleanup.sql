-- ============================================================
-- C/C 데모 정리 — 메모가 '[데모]' 로 시작하는 경조사·주소록 행만 삭제합니다(대상 계정 한정).
-- 먼저 00-header.sql 로 _demo_target 을 채운 뒤 실행하세요. 직접 입력한 실제 기록은 건드리지 않습니다.
-- ============================================================
do $demo_cnc_clean$
declare v_uid uuid := (select id from _demo_target); a int := 0; b int := 0;
begin
  if v_uid is null then raise exception '대상 계정이 없습니다. 00-header.sql 을 먼저 실행하세요.'; end if;
  if to_regclass('public.cnc_entries') is not null then
    delete from public.cnc_entries where user_id = v_uid and memo like '[데모]%'; get diagnostics a = row_count; end if;
  if to_regclass('public.cnc_contacts') is not null then
    delete from public.cnc_contacts where user_id = v_uid and memo like '[데모]%'; get diagnostics b = row_count; end if;
  raise notice 'C/C 데모 정리: 경조사 % 건, 주소록 % 명 삭제', a, b;
end
$demo_cnc_clean$;
