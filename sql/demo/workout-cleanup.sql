-- ============================================================
-- DATASMITH 체험용 가짜 데이터(데모) 지우기 — Workout
-- ⚠ 00-header.sql 을 먼저 실행해 _demo_target 에 대상 계정이 있어야 합니다.
-- · workout.sql 이 넣은 행만 지웁니다: 행 id 가 'de3000' 으로 시작하는 것 + 데모 표시가 남아 있는 프로필·루틴.
-- · 실제로 기록한 운동·식단·인바디·종목·기록 방식은 건드리지 않습니다.
-- · 데모 운동에 이용자가 덧붙인 세트·구간은 운동과 함께 지워집니다(세트·구간·요약값은 운동에 딸려 삭제).
-- · 프로필은 이용자가 저장 버튼으로 고친 적이 없을 때만 지웁니다(고쳤다면 실제 값이므로 남김).
-- · 루틴은 데모 표시("demo": true)가 남은 경우에만 지웁니다(이용자가 요일을 해제해 다시 저장하면 표시가 사라질 수 있음 → 그때는 남김).
-- ============================================================
do $wk_demo_clean$
declare
  v_uid uuid := (select id from _demo_target);
  a int; b int; c int; d int; e int; f int; g int;
begin
  if v_uid is null then raise exception '_demo_target 이 비어 있습니다. 00-header.sql 을 먼저 실행하세요.'; end if;
  delete from public.wk_sessions         where user_id = v_uid and id::text like 'de300001%'; get diagnostics a = row_count;  -- 세트·구간·요약값 함께
  delete from public.wk_flows            where user_id = v_uid and id::text like 'de300004%'; get diagnostics b = row_count;
  delete from public.wk_custom_exercises where user_id = v_uid and id::text like 'de300005%'; get diagnostics c = row_count;
  delete from public.wk_body_logs        where user_id = v_uid and id::text like 'de300006%'; get diagnostics d = row_count;
  delete from public.wk_meals            where user_id = v_uid and id::text like 'de300007%'; get diagnostics e = row_count;
  delete from public.wk_plans            where user_id = v_uid and split @> '[{"demo":true}]'::jsonb; get diagnostics f = row_count;
  delete from public.wk_profile          where user_id = v_uid and consent_at = timestamptz '2000-01-01 00:00:00+00' and updated_at = timestamptz '2000-01-01 00:00:00+00'; get diagnostics g = row_count;
  raise notice 'Workout 데모 삭제: 운동 % · 기록방식 % · 직접종목 % · 인바디 % · 식단 % · 루틴 % · 프로필 %', a, b, c, d, e, f, g;
end
$wk_demo_clean$;
