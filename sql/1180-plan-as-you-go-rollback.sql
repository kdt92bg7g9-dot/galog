-- [1180] 되돌리기 — 서비스 골라 쓰기를 이전 등급 방식으로 돌립니다.
--   · 1180 을 실행할 때 표 backup_1180_fn 에 보관한 함수 원본을 다시 만듭니다(그 DB 에서 1180 을 실행한 적이 있어야 합니다).
--   · Business 를 고르는 목록에서 다시 빼고, 코드의 서비스 개수 칸·자동 발급 개수 설정을 지웁니다(관리 설정 값이며 이용자 기록이 아님).
--   · 이미 받은 이용 권한(datasmith_entitlements)은 지우지 않습니다.
drop function if exists public.admin_create_code(text, text, integer, integer, timestamptz, text, integer);
drop function if exists public.redeem_code_info(text);
do $do$ declare r record; begin
  if to_regclass('public.backup_1180_fn') is null then raise exception '1180 되돌리기: backup_1180_fn 이 없습니다'; end if;
  for r in select def from public.backup_1180_fn loop execute r.def; end loop;
end $do$;
revoke all on function public.admin_create_code(text, text, integer, integer, timestamptz, text) from public, anon;
grant execute on function public.admin_create_code(text, text, integer, integer, timestamptz, text) to authenticated;
drop function if exists public._ds_pick_tier(int);
drop function if exists public.ds_trial_set_max_pick(int);
update public.datasmith_services set counted = false, sort = 900 where key = 'business';
alter table public.datasmith_redeem_codes drop column if exists svc_count;
alter table public.ds_trial_config drop column if exists max_pick;
