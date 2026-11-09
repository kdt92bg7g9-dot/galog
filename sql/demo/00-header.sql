-- ============================================================
-- DATASMITH 체험용 가짜 데이터(데모) — 머리말
-- ⚠ 테스트(스테이징) 프로젝트 전용입니다. 실서비스(운영) 프로젝트에서는 절대 실행하지 않습니다.
-- 아래 두 값만 고친 뒤, 이 머리말 + 서비스별 블록을 한 번에 실행합니다(통합 파일: sql/demo/DEMO-ALL.sql).
-- · 내 계정에 "추가"만 합니다(기존 데이터는 지우거나 덮어쓰지 않음). 가짜 데이터는 표시가 있어 나중에 깔끔히 지울 수 있습니다(DEMO-CLEANUP.sql).
-- ============================================================
create temp table if not exists _demo_target(id uuid, email text);
truncate _demo_target;
do $demo_head$
declare
  v_email   text    := 'CHANGE_ME@example.com';   -- ← 스테이징에 가입한 내 이메일로 바꾸세요
  v_confirm boolean := false;                      -- ← 테스트(스테이징) 프로젝트인 것을 확인했으면 true 로 바꾸세요
  v_n int; v_id uuid;
begin
  if not v_confirm then raise exception '안전장치: v_confirm 을 true 로 바꾸기 전에는 실행되지 않습니다. 반드시 테스트(스테이징) 프로젝트에서만 실행하세요.'; end if;
  select count(*), min(id::text)::uuid into v_n, v_id from auth.users where lower(email) = lower(v_email);
  if v_n <> 1 then raise exception '이메일 % 계정을 찾지 못했습니다(또는 여러 개). 스테이징에 가입한 이메일을 정확히 입력하세요.', v_email; end if;
  insert into _demo_target values (v_id, v_email);
  raise notice '데모 데이터 대상 계정: %', v_email;
end
$demo_head$;
