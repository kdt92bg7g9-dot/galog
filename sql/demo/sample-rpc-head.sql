-- ============================================================
-- DATASMITH 「샘플로 둘러보기」 — 내 계정에 체험용 샘플을 한 번에 넣고 한 번에 지우는 함수 2개
--   public.ds_sample_seed()  : 로그인한 나(auth.uid())에게만 샘플 넣기 — 멱등(두 번 눌러도 중복 없음)
--   public.ds_sample_clear() : 샘플 표식이 붙은 행만 지우기 — 내 실제 기록은 건드리지 않음
-- 반환: 서비스별 건수 JSON {ok, services:{asset|pet|cv|workout|business|cnc:{count,detail,...}}, total, skipped, errors, notes, message}
--
-- 데이터 구성은 sql/demo/*.sql(기존 체험 데이터)과 같습니다. 이 파일은 scripts/build-demo-sql.py 가 그 원본을 그대로
-- 끼워 넣어 만든 것이라 직접 고치지 마세요(원본 sql/demo/*.sql 을 고친 뒤 스크립트를 다시 실행).
-- 표식(= 지울 때의 기준)
--   C/C      memo 가 '[데모]' 로 시작
--   Workout  행 id 가 'de3000NN…' 로 시작(+ 프로필 consent_at=2000-01-01, 루틴 split 의 "demo":true)
--   CV       섹션·항목·열람코드·정보요청 id 가 'de30de30-…' 로 시작
--   Business 사업장 이름이 정확히 「[데모] 달빛골목 커피」
--   Pet      JSON id 'demo-…' + 계정별 고정 uuid 의 관계 표 3마리
--   Asset    id 접두사 demo_<계정앞12자리>_ (account_sync_state.entries 와 예전 표 둘 다)
-- 스키마 이름: 1048(이름 변경) 전/후 모두 동작 — datasmith_asset·datasmith_pet·datasmith_cv 가 있으면 그것을, 없으면
--   livfolio·moapet·resume_archive 를 씁니다. 설치되지 않은 서비스(표가 없는 서비스)는 건너뜁니다.
-- Pet 주의: 앱이 열려 있으면 앱이 예전 상태를 다시 저장해 샘플이 덮일 수 있어요 → 「Pet 은 앱을 새로고침해야 보여요」.
-- 보안: SECURITY DEFINER · search_path 고정 · anon 실행 금지 · authenticated 만 실행. 안쪽 도우미 함수(_ds_sample_*)는 아무에게도 열지 않습니다.
-- 여러 번 실행해도 안전(create or replace). 되돌리기: 1052-sample-data-rpc-rollback.sql
-- ============================================================

-- 설치된 스키마 이름 고르기(새 이름 우선)
create or replace function public._ds_sample_schema(p_new text, p_old text) returns text
language sql stable set search_path = public, pg_catalog as $f$
  select case when to_regnamespace(p_new) is not null then p_new
              when to_regnamespace(p_old) is not null then p_old end
$f$;

-- 서비스별 표가 갖춰져 있는지
create or replace function public._ds_sample_installed(p_svc text) returns boolean
language plpgsql stable set search_path = public, pg_catalog as $f$
declare sa text := public._ds_sample_schema('datasmith_asset','livfolio');
        sp text := public._ds_sample_schema('datasmith_pet','moapet');
        sc text := public._ds_sample_schema('datasmith_cv','resume_archive');
begin
  return case p_svc
    when 'asset' then sa is not null and to_regclass(sa||'.assets') is not null and to_regclass(sa||'.disposals') is not null
                      and to_regclass(sa||'.transactions') is not null and to_regclass(sa||'.account_sync_state') is not null
                      and to_regclass(sa||'.workspaces') is not null and to_regclass(sa||'.profiles') is not null
    when 'pet' then sp is not null and to_regclass(sp||'.pets') is not null and to_regclass(sp||'.user_state') is not null
    when 'cv' then sc is not null and to_regclass(sc||'.profile') is not null and to_regclass(sc||'.sections') is not null and to_regclass(sc||'.items') is not null
    when 'workout' then to_regclass('public.wk_sessions') is not null and to_regclass('public.wk_profile') is not null
    when 'business' then to_regclass('public.biz_profiles') is not null and to_regclass('public.biz_entries') is not null
                         and to_regclass('public.biz_items') is not null and to_regclass('public.biz_bills') is not null
    when 'cnc' then to_regclass('public.cnc_entries') is not null and to_regclass('public.cnc_contacts') is not null
    else false end;
end $f$;

-- 한 줄 질의로 건수 세기(표·열이 없으면 0). ⚠ 임의 SQL 을 실행하므로 반드시 아무에게도 열지 않습니다(아래 revoke).
create or replace function public._ds_sample_n(p_sql text) returns bigint
language plpgsql set search_path = public, pg_catalog as $f$
declare n bigint;
begin
  execute p_sql into n;
  return coalesce(n, 0);
exception when undefined_table or undefined_column or invalid_schema_name then
  return 0;
end $f$;

-- 지금 내 계정에 들어 있는 샘플 건수(표식 기준)
create or replace function public._ds_sample_counts(p_uid uuid) returns jsonb
language plpgsql set search_path = public, pg_catalog as $f$
declare
  sa text := public._ds_sample_schema('datasmith_asset','livfolio');
  sp text := public._ds_sample_schema('datasmith_pet','moapet');
  sc text := public._ds_sample_schema('datasmith_cv','resume_archive');
  r jsonb := '{}'::jsonb;
  pre text := 'demo_' || left(replace(p_uid::text, '-', ''), 12) || '_';
  pids text := format('array(select md5(%L || k)::uuid from unnest(array[''demo-p1'',''demo-p2'',''demo-p3'']) k)', 'demo-pet:' || p_uid::text || ':');
  a int; d int; t int; e int; n1 int; n2 int; n3 int; n4 int; n5 int; n6 int; n7 int; n8 int; pp int; rows int;
  wp text;
begin
  -- Asset
  if public._ds_sample_installed('asset') then
    a := public._ds_sample_n(format('select count(*) from %I.assets where owner_id=%L and left(id,%s)=%L', sa, p_uid, length(pre), pre));
    d := public._ds_sample_n(format('select count(*) from %I.disposals where owner_id=%L and left(id,%s)=%L', sa, p_uid, length(pre), pre));
    t := public._ds_sample_n(format('select count(*) from %I.transactions where owner_id=%L and left(id,%s)=%L', sa, p_uid, length('tx_'||pre), 'tx_'||pre));
    e := public._ds_sample_n(format($q$select count(*) from %I.account_sync_state s, jsonb_each(s.entries) x
        where s.user_id=%L and coalesce((x.value->>'deleted')::boolean,false)=false
          and x.value->>'collection' in ('assets','disposals','tx','xp','market','photos')
          and (left(x.value->>'id',%s)=%L or left(x.value->>'id',%s)=%L)$q$, sa, p_uid, length(pre), pre, length('tx_'||pre), 'tx_'||pre));
    r := r || jsonb_build_object('asset', jsonb_build_object('installed', true, 'count', greatest(a+d+t, e),
           'detail', jsonb_build_object('assets', a, 'disposals', d, 'transactions', t, 'synced', e)));
  else r := r || jsonb_build_object('asset', jsonb_build_object('installed', false, 'count', 0)); end if;

  -- Pet
  if public._ds_sample_installed('pet') then
    n1 := public._ds_sample_n(format('select count(*) from %I.pets where owner_id=%L and id = any(%s)', sp, p_uid, pids));
    rows := 0;
    foreach wp in array array['weights','walks','feed_logs','activities','vaccinations','ingredient_scans','care_checks'] loop
      rows := rows + public._ds_sample_n(format('select count(*) from %I.%I where pet_id = any(%s)', sp, wp, pids));
    end loop;
    pp := public._ds_sample_n(format($q$select count(*) from %I.user_state s, jsonb_array_elements(case when jsonb_typeof(s.payload->'pets')='array' then s.payload->'pets' else '[]'::jsonb end) x
        where s.user_id=%L and coalesce(x->>'id','') like 'demo-%%'$q$, sp, p_uid));
    r := r || jsonb_build_object('pet', jsonb_build_object('installed', true, 'count', n1 + rows + pp,
           'detail', jsonb_build_object('pets', greatest(n1, pp), 'records', rows)));
  else r := r || jsonb_build_object('pet', jsonb_build_object('installed', false, 'count', 0)); end if;

  -- CV
  if public._ds_sample_installed('cv') then
    n1 := public._ds_sample_n(format('select count(*) from %I.sections where owner_id=%L and id::text like ''de30de30-%%''', sc, p_uid));
    n2 := public._ds_sample_n(format('select count(*) from %I.items where owner_id=%L and id::text like ''de30de30-%%''', sc, p_uid));
    n3 := public._ds_sample_n(format('select count(*) from %I.access_codes where owner_id=%L and id::text like ''de30de30-%%''', sc, p_uid));
    n4 := public._ds_sample_n(format('select count(*) from %I.info_requests where owner_id=%L and id::text like ''de30de30-%%''', sc, p_uid));
    r := r || jsonb_build_object('cv', jsonb_build_object('installed', true, 'count', n1+n2+n3+n4,
           'detail', jsonb_build_object('sections', n1, 'items', n2, 'codes', n3, 'requests', n4)));
  else r := r || jsonb_build_object('cv', jsonb_build_object('installed', false, 'count', 0)); end if;

  -- Workout
  if public._ds_sample_installed('workout') then
    n1 := public._ds_sample_n(format('select count(*) from public.wk_sessions where user_id=%L and id::text like ''de300001%%''', p_uid));
    n2 := public._ds_sample_n(format('select count(*) from public.wk_body_logs where user_id=%L and id::text like ''de300006%%''', p_uid));
    n3 := public._ds_sample_n(format('select count(*) from public.wk_meals where user_id=%L and id::text like ''de300007%%''', p_uid));
    n4 := public._ds_sample_n(format('select count(*) from public.wk_flows where user_id=%L and id::text like ''de300004%%''', p_uid))
        + public._ds_sample_n(format('select count(*) from public.wk_custom_exercises where user_id=%L and id::text like ''de300005%%''', p_uid));
    r := r || jsonb_build_object('workout', jsonb_build_object('installed', true, 'count', n1+n2+n3+n4,
           'detail', jsonb_build_object('sessions', n1, 'body', n2, 'meals', n3, 'custom', n4)));
  else r := r || jsonb_build_object('workout', jsonb_build_object('installed', false, 'count', 0)); end if;

  -- Business (이름이 정확히 「[데모] 달빛골목 커피」 인 내 사업장과 그 하위)
  if public._ds_sample_installed('business') then
    wp := format('(select id from public.biz_profiles where user_id=%L and name=%L)', p_uid, '[데모] 달빛골목 커피');
    n1 := public._ds_sample_n(format('select count(*) from public.biz_profiles where user_id=%L and name=%L', p_uid, '[데모] 달빛골목 커피'));
    n2 := public._ds_sample_n('select count(*) from public.biz_entries where profile_id in ' || wp);
    n3 := public._ds_sample_n('select count(*) from public.biz_items where profile_id in ' || wp);
    n4 := public._ds_sample_n('select count(*) from public.biz_stock_moves where profile_id in ' || wp);
    n5 := public._ds_sample_n('select count(*) from public.biz_partners where profile_id in ' || wp)
        + public._ds_sample_n('select count(*) from public.biz_bills where profile_id in ' || wp)
        + public._ds_sample_n('select count(*) from public.biz_fixed_costs where profile_id in ' || wp)
        + public._ds_sample_n('select count(*) from public.biz_assets where profile_id in ' || wp)
        + public._ds_sample_n('select count(*) from public.biz_goals where profile_id in ' || wp)
        + public._ds_sample_n('select count(*) from public.biz_tax_calcs where profile_id in ' || wp)
        + public._ds_sample_n('select count(*) from public.biz_categories where profile_id in ' || wp);
    r := r || jsonb_build_object('business', jsonb_build_object('installed', true, 'count', n1+n2+n3+n4+n5,
           'detail', jsonb_build_object('workplaces', n1, 'entries', n2, 'items', n3, 'moves', n4, 'others', n5)));
  else r := r || jsonb_build_object('business', jsonb_build_object('installed', false, 'count', 0)); end if;

  -- C/C
  if public._ds_sample_installed('cnc') then
    n1 := public._ds_sample_n(format('select count(*) from public.cnc_entries where user_id=%L and memo like ''[데모]%%''', p_uid));
    n2 := public._ds_sample_n(format('select count(*) from public.cnc_contacts where user_id=%L and memo like ''[데모]%%''', p_uid));
    r := r || jsonb_build_object('cnc', jsonb_build_object('installed', true, 'count', n1+n2,
           'detail', jsonb_build_object('entries', n1, 'contacts', n2)));
  else r := r || jsonb_build_object('cnc', jsonb_build_object('installed', false, 'count', 0)); end if;
  return r;
end $f$;

-- 서비스 하나의 원본 SQL 을 현재 스키마 이름으로 바꿔 실행(_demo_target 임시 표가 먼저 준비되어 있어야 함)
create or replace function public._ds_sample_run(p_name text) returns void
language plpgsql set search_path = public, pg_catalog as $f$
declare
  s text := public._ds_sample_src(p_name);
  sa text := public._ds_sample_schema('datasmith_asset','livfolio');
  sp text := public._ds_sample_schema('datasmith_pet','moapet');
  sc text := public._ds_sample_schema('datasmith_cv','resume_archive');
begin
  if s is null then raise exception 'unknown sample source %', p_name; end if;
  -- 스키마 이름이 점(.)으로 이어지는 자리만 바꿈(1048 이름 변경 스크립트·build-demo-sql.py 와 같은 규칙)
  if sa is not null then s := regexp_replace(s, '\mlivfolio(?=\s*\.\s*[a-z_"])', sa, 'g'); end if;
  if sp is not null then s := regexp_replace(s, '\mmoapet(?=\s*\.\s*[a-z_"])', sp, 'g'); end if;
  if sc is not null then s := regexp_replace(s, '\mresume_archive(?=\s*\.\s*[a-z_"])', sc, 'g'); end if;
  execute s;
end $f$;

-- 임시 표 _demo_target(나 1명) 준비. 같은 이름의 임시 표를 미리 만들어 둔 세션이 있어도 먼저 지우고 새로 만듭니다.
create or replace function public._ds_sample_prepare(p_uid uuid) returns void
language plpgsql set search_path = public, pg_catalog as $f$
begin
  drop table if exists pg_temp._demo_target;
  drop table if exists pg_temp._demo_recs;
  create temp table _demo_target(id uuid, email text) on commit drop;
  insert into _demo_target select u.id, u.email from auth.users u where u.id = p_uid;
  if not found then raise exception 'USER_NOT_FOUND'; end if;
end $f$;

-- 샘플 넣기 -------------------------------------------------------------
create or replace function public.ds_sample_seed() returns jsonb
language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  v_uid uuid := auth.uid();
  v_svc text;
  v_before jsonb; v_after jsonb; v_out jsonb := '{}'::jsonb;
  v_skip text[] := '{}'; v_err jsonb := '{}'::jsonb; v_notes text[] := '{}';
  v_total int := 0; v_added int := 0; v_n int; v_b int; v_acc boolean := false;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  v_before := public._ds_sample_counts(v_uid);
  perform public._ds_sample_prepare(v_uid);
  foreach v_svc in array array['asset','pet','cv','workout','business','cnc'] loop
    if not public._ds_sample_installed(v_svc) then v_skip := v_skip || v_svc; continue; end if;
    begin
      perform public._ds_sample_run('seed_' || v_svc);
    exception when others then
      v_err := v_err || jsonb_build_object(v_svc, left(sqlerrm, 200));
    end;
  end loop;
  v_after := public._ds_sample_counts(v_uid);
  foreach v_svc in array array['asset','pet','cv','workout','business','cnc'] loop
    v_n := coalesce((v_after->v_svc->>'count')::int, 0);
    v_b := coalesce((v_before->v_svc->>'count')::int, 0);
    v_total := v_total + v_n; v_added := v_added + greatest(v_n - v_b, 0);
    v_out := v_out || jsonb_build_object(v_svc, (v_after->v_svc) || jsonb_build_object('added', greatest(v_n - v_b, 0)));
  end loop;
  if (v_after->'pet'->>'count')::int > 0 then
    v_notes := v_notes || 'Pet 은 앱을 새로고침해야 보여요. (앱이 열려 있으면 예전 상태를 다시 저장해 샘플이 사라질 수 있어요.)'::text;
  end if;
  if (v_after->'business'->>'count')::int > 0 then
    if to_regclass('public.livera_entitlements') is not null then
      select exists (select 1 from public.livera_entitlements e where e.user_id = v_uid and e.service_key = 'business' and (e.expires_at is null or e.expires_at > now())) into v_acc;
    end if;
    if not v_acc and to_regclass('public.livera_memberships') is not null then
      select exists (select 1 from public.livera_memberships m where m.user_id = v_uid and m.tier = 'super' and m.status in ('active','grandfathered')) into v_acc;
    end if;
    if not v_acc then v_notes := v_notes || 'Business 는 이용 권한이 있어야 화면에서 볼 수 있어요.'::text; end if;
  end if;
  return jsonb_build_object('ok', true, 'action', 'seed', 'services', v_out, 'total', v_total, 'added', v_added,
    'skipped', to_jsonb(v_skip), 'errors', v_err, 'notes', to_jsonb(v_notes),
    'message', case when v_total = 0 then '샘플을 넣지 못했어요.' else '샘플 ' || v_total || '건이 들어 있어요.' end);
end $fn$;

-- 샘플 지우기 -----------------------------------------------------------
create or replace function public.ds_sample_clear() returns jsonb
language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  v_uid uuid := auth.uid();
  v_svc text;
  v_before jsonb; v_after jsonb; v_out jsonb := '{}'::jsonb;
  v_skip text[] := '{}'; v_err jsonb := '{}'::jsonb; v_notes text[] := '{}';
  v_total int := 0; v_left int := 0; v_n int; v_b int;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  v_before := public._ds_sample_counts(v_uid);
  perform public._ds_sample_prepare(v_uid);
  foreach v_svc in array array['asset','pet','cv','workout','business','cnc'] loop
    if not public._ds_sample_installed(v_svc) then v_skip := v_skip || v_svc; continue; end if;
    begin
      perform public._ds_sample_run('clear_' || v_svc);
    exception when others then
      v_err := v_err || jsonb_build_object(v_svc, left(sqlerrm, 200));
    end;
  end loop;
  v_after := public._ds_sample_counts(v_uid);
  foreach v_svc in array array['asset','pet','cv','workout','business','cnc'] loop
    v_b := coalesce((v_before->v_svc->>'count')::int, 0);
    v_n := coalesce((v_after->v_svc->>'count')::int, 0);
    v_total := v_total + greatest(v_b - v_n, 0); v_left := v_left + v_n;
    v_out := v_out || jsonb_build_object(v_svc, (v_after->v_svc) || jsonb_build_object('removed', greatest(v_b - v_n, 0)));
  end loop;
  if (v_before->'pet'->>'count')::int > 0 then
    v_notes := v_notes || 'Pet 은 앱을 새로고침해야 반영돼요. (앱이 열려 있으면 예전 상태를 다시 저장해 샘플이 다시 보일 수 있어요.)'::text;
  end if;
  return jsonb_build_object('ok', true, 'action', 'clear', 'services', v_out, 'total', v_total, 'remaining', v_left,
    'skipped', to_jsonb(v_skip), 'errors', v_err, 'notes', to_jsonb(v_notes),
    'message', case when v_total = 0 and v_left = 0 then '지울 샘플이 없어요.' else '샘플 ' || v_total || '건을 지웠어요.' end);
end $fn$;

-- 권한: 도우미는 아무에게도(소유자만), 공개 함수 2개는 로그인한 사용자(authenticated)만. anon 금지.
do $acl$
declare f text;
begin
  foreach f in array array[
    'public._ds_sample_src(text)', 'public._ds_sample_schema(text,text)', 'public._ds_sample_installed(text)',
    'public._ds_sample_n(text)', 'public._ds_sample_counts(uuid)', 'public._ds_sample_run(text)',
    'public._ds_sample_prepare(uuid)', 'public.ds_sample_seed()', 'public.ds_sample_clear()'] loop
    execute format('revoke all on function %s from public', f);
    begin execute format('revoke all on function %s from anon', f); exception when undefined_object then null; end;
    begin execute format('revoke all on function %s from authenticated', f); exception when undefined_object then null; end;
    begin execute format('revoke all on function %s from service_role', f); exception when undefined_object then null; end;
  end loop;
  begin
    grant execute on function public.ds_sample_seed() to authenticated;
    grant execute on function public.ds_sample_clear() to authenticated;
  exception when undefined_object then null;
  end;
end $acl$;
