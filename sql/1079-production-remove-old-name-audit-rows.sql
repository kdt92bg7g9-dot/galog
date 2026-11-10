-- ============================================================
-- 1079-production-remove-old-name-audit-rows.sql — [운영 전용] 관리자 활동 기록 중 옛 서비스 이름이 든 8건 삭제
-- 대상 id 17·18·19·21·23·24·25·26 (모두 대표님 계정이 2026-11-10 에 한 이용권 지급/회수 기록, 내용에 livfolio·moapet·resume·cnc)
-- 안전 장치: ① 삭제 전 같은 내용을 보관 표(public._ds_audit_removed_1079p)에 복사 ② 지정한 id 8건만 삭제(조건이 다르면 아무것도 안 함)
--           ③ 수정 금지 잠금은 삭제 직전에만 풀고 바로 다시 잠금 ④ 한 번에 전부 성공하거나 전부 취소 ⑤ 여러 번 실행해도 안전
-- 실행 시점: 1077+1078 적용 후 (순서 무관하지만 마지막에 하면 INVENTORY 가 0 이 됩니다)
-- ============================================================
begin;
do $a$
declare n int; trg text;
begin
  if to_regclass('public._ds_audit_removed_1079p') is not null then raise notice '이미 처리됨(보관 표 존재). 아무것도 하지 않습니다.'; return; end if;
  select count(*) into n from public.datasmith_admin_audit
   where id in (17,18,19,21,23,24,25,26) and actor_email = 'itsgibum@gmail.com'
     and action in ('insert livera_entitlements','delete livera_entitlements','insert datasmith_entitlements','delete datasmith_entitlements');
  if n <> 8 then raise exception '대상 기록이 8건이 아니라 %건입니다(대표님 계정·id 조건). 아무것도 바꾸지 않고 중단합니다.', n; end if;
  create table public._ds_audit_removed_1079p as select * from public.datasmith_admin_audit where id in (17,18,19,21,23,24,25,26);
  alter table public._ds_audit_removed_1079p enable row level security;
  revoke all on public._ds_audit_removed_1079p from anon, authenticated;
  select tgname into trg from pg_trigger where tgrelid = 'public.datasmith_admin_audit'::regclass and not tgisinternal and tgname like '%immutable%';
  if trg is null then raise exception '수정 금지 잠금 이름을 찾지 못해 중단합니다.'; end if;
  execute format('alter table public.datasmith_admin_audit disable trigger %I', trg);
  delete from public.datasmith_admin_audit where id in (17,18,19,21,23,24,25,26);
  execute format('alter table public.datasmith_admin_audit enable trigger %I', trg);
  if (select tgenabled from pg_trigger where tgrelid = 'public.datasmith_admin_audit'::regclass and tgname = trg) <> 'O' then
    raise exception '잠금을 다시 걸지 못해 전체 취소합니다.'; end if;
  raise notice '완료: 기록 8건 삭제(보관 표 public._ds_audit_removed_1079p 에 복사본 보존), 잠금 복구 확인';
end
$a$;
commit;
