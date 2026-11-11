-- =====================================================================
-- 1086 되돌리기 — 부정 이용 감시·계정 이용 제한·이용 시간 서버 시계 제거
-- · ds_dwell_add / ds_credit_day_ok 를 _ds_fn_1086 에 보관한 원래 정의로 복원합니다.
-- · 제한·차단·감시 기록 표를 지웁니다(제한된 계정은 모두 풀립니다). 중지된 자동 발급 코드는 그대로 둡니다.
-- =====================================================================
begin;
do $r$ declare r record; begin
  if to_regclass('public._ds_fn_1086') is not null then
    for r in select def from public._ds_fn_1086 loop execute r.def; end loop;
  end if;
end $r$;
drop trigger if exists ds_redeem_restrict_guard on public.datasmith_redeem_uses;
drop function if exists public._ds_redeem_restrict_guard();
drop function if exists public.ds_guard_admin_config(boolean, int, int, int);
drop function if exists public.ds_guard_admin_restrict(text, text);
drop function if exists public.ds_guard_admin_lift(uuid, text, text);
drop function if exists public.ds_guard_admin_list();
drop function if exists public.ds_my_restriction();
drop function if exists public._ds_guard_hit(text, numeric);
drop function if exists public._ds_guard_restrict(uuid, text, text, text);
drop function if exists public._ds_guard_mask(uuid);
drop function if exists public._ds_req_ip_hash();
-- ds_is_restricted 는 복원된 ds_credit_day_ok 가 더 이상 쓰지 않으므로 마지막에 지움
drop function if exists public.ds_is_restricted(uuid);
drop table if exists public.ds_dwell_clock;
drop table if exists public.ds_account_restrictions;
drop table if exists public.ds_ip_blocks;
drop table if exists public.ds_guard_events;
drop table if exists public.ds_guard_config;
drop table if exists public._ds_fn_1086;
commit;
select '되돌리기 완료: 1086 제거(이용 시간·크레딧 판정 원래대로)' as result;
