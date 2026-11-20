-- ============================================================
-- [1232] 로그인 없이 부를 수 있던 서버 함수 2개 막기 (2026-11-20 대표 「실행해」, 전체 QA 후속)
--  1) account_reentry_state(p_email): 누구나 아무 메일이나 넣어 「최근 7일 안에 탈퇴했는지」를 알 수 있었음
--     → 로그인 안 한 사람(anon)은 못 부르고, 로그인한 사람은 「자기 메일」만 확인(다른 메일은 늘 locked=false)
--     · 재가입 막기 자체는 서버 트리거(trg_block_reentry)가 그대로 함 — 이 함수는 안내 문구용
--  2) redeem_code_check: 이용 코드 확인(플랜 2026-11-19 종료) — 로그인 안 한 사람의 코드 추측을 막음
--  · 이용자 데이터는 바꾸지 않음. 되돌리기: 1232-anon-fn-lockdown-rollback.sql
-- ============================================================
begin;

create or replace function public.account_reentry_state(p_email text)
 returns jsonb
 language sql
 stable security definer
 set search_path to 'datasmith_asset', 'public'
as $function$
  select case
    when auth.uid() is null
      or lower(coalesce(p_email,'')) <> lower(coalesce(auth.jwt() ->> 'email',''))
    then jsonb_build_object('locked', false, 'until', null)
    else jsonb_build_object(
      'locked', exists(
        select 1 from datasmith_asset.account_deletions d
        where d.email = lower(p_email) and d.deleted_at > now() - interval '7 days'),
      'until', (
        select d.deleted_at + interval '7 days'
        from datasmith_asset.account_deletions d
        where d.email = lower(p_email) and d.deleted_at > now() - interval '7 days'
        limit 1))
  end;
$function$;

revoke execute on function public.account_reentry_state(text) from public, anon;
grant execute on function public.account_reentry_state(text) to authenticated, service_role;

revoke execute on function public.redeem_code_check(text, text) from public, anon;
grant execute on function public.redeem_code_check(text, text) to authenticated, service_role;

commit;
