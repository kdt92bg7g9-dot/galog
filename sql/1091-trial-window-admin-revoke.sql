-- 1091 체험 종료 판정 보강 — 관리자가 무료 체험 권한(free7)을 회수·삭제한 계정도 「체험 종료」로 봅니다 (함수 1개 교체, 데이터·표·권한 변경 없음)
-- · 기존: free7 권한 행이 없으면 「처음 시작일 + 7일」로 계산 → 관리자가 권한을 회수해도 7일이 지나기 전에는 종료 안내(설문·Redeem Code 자동 발급)가 뜨지 않았음
-- · 변경: free7 권한 행이 하나도 없으면 체험이 이미 끝난 것으로 계산(종료 시각 = 시작 시각). 권한 행이 있으면 기존과 동일(가장 늦은 만료 시각)
-- 되돌리기: sql/1091-trial-window-admin-revoke-rollback.sql
create or replace function public._ds_trial_window(p_uid uuid, out started timestamptz, out ended timestamptz)
language sql stable security definer set search_path = public, pg_temp as $f$
  select f.used_at,
         coalesce((select max(e.expires_at) from public.datasmith_entitlements e
                   where e.user_id = p_uid and e.source = 'free7'), f.used_at)
  from public.datasmith_free_used f where f.user_id = p_uid;
$f$;
revoke all on function public._ds_trial_window(uuid) from public, anon, authenticated;
select '완료: 체험 종료 판정 보강' as result;
