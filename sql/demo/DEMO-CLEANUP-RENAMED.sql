-- (스키마 이름 변경 1048 적용 후 환경용)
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


-- ===== asset =====
-- ============================================================
-- [데모] Asset 체험용 가짜 데이터 정리 — asset.sql 이 넣은 것만 지웁니다.
-- 전제: 00-header.sql 이 _demo_target 에 대상 계정을 넣어 둔 상태.
-- · 기준: id 접두사 demo_<계정앞12자리>_ (asset.sql 이 붙인 것) + 소유자 일치. 내 실제 기록은 건드리지 않습니다.
-- · 표(transactions → disposals → assets)는 실제로 삭제.
-- · account_sync_state.entries 는 앱의 삭제 방식과 같게 "삭제 표시(deleted=true, 새 revision)"로 바꿉니다.
--   (다른 기기·브라우저에 이미 내려간 데모도 다음 동기화 때 함께 사라집니다.)
-- · 개인 공간(workspace)·프로필은 데모 전용이 아니므로 남깁니다. 여러 번 실행해도 안전합니다.
-- ============================================================
do $demo_asset_cleanup$
declare
  v_uid uuid := (select id from _demo_target);
  v_pre text;
  v_entries jsonb;
  v_rev bigint;
  r record;
  n_tx int; n_d int; n_a int; n_e int := 0;
begin
  if v_uid is null then raise exception '대상 계정이 없습니다(00-header.sql 을 먼저 실행하세요).'; end if;
  v_pre := 'demo_' || left(replace(v_uid::text, '-', ''), 12) || '_';

  delete from datasmith_asset.transactions
   where owner_id = v_uid and (left(id, length('tx_' || v_pre)) = 'tx_' || v_pre or left(disposal_id, length(v_pre)) = v_pre or left(asset_id, length(v_pre)) = v_pre);
  get diagnostics n_tx = row_count;
  delete from datasmith_asset.evidence where owner_id = v_uid and (left(id, length(v_pre)) = v_pre or left(disposal_id, length(v_pre)) = v_pre or left(asset_id, length(v_pre)) = v_pre);
  delete from datasmith_asset.disposals where owner_id = v_uid and left(id, length(v_pre)) = v_pre;
  get diagnostics n_d = row_count;
  delete from datasmith_asset.assets where owner_id = v_uid and left(id, length(v_pre)) = v_pre;
  get diagnostics n_a = row_count;

  select entries, revision into v_entries, v_rev from datasmith_asset.account_sync_state where user_id = v_uid for update;
  if found then
    for r in
      select key, e.value as ent from jsonb_each(v_entries) e(key, value)
       where coalesce((e.value->>'deleted')::boolean, false) = false
         and e.value->>'collection' in ('assets', 'disposals', 'tx', 'xp', 'market', 'photos')
         and (left(e.value->>'id', length(v_pre)) = v_pre or left(e.value->>'id', length('tx_' || v_pre)) = 'tx_' || v_pre)
    loop
      v_rev := v_rev + 1; n_e := n_e + 1;
      v_entries := jsonb_set(v_entries, array[r.key], jsonb_build_object('collection', r.ent->>'collection', 'id', r.ent->>'id',
        'value', null, 'deleted', true, 'revision', v_rev, 'change_id', 'demo-del-' || v_rev::text));
    end loop;
    if n_e > 0 then
      update datasmith_asset.account_sync_state set entries = v_entries, revision = v_rev, updated_at = now() where user_id = v_uid;
    end if;
  end if;
  raise notice '[데모] Asset 정리 완료: 거래 % · 처분 % · 자산 % · 동기화 항목 %', n_tx, n_d, n_a, n_e;
end
$demo_asset_cleanup$;


-- ===== pet =====
-- ============================================================
-- Pet 체험(데모) 가짜 데이터 — 정리(데모로 넣은 것만 삭제)
--   · 선행: demo/00-header.sql (임시 테이블 _demo_target)
--   · 삭제 대상: JSON 의 id 가 'demo-' 로 시작하는 반려동물/기록(user_state.payload),
--     그리고 pet.sql 이 만든 고정 id 의 datasmith_pet.pets(자식 기록은 CASCADE) 3건.
--   · 사용자의 실제 반려동물·기록·설정은 건드리지 않습니다. 여러 번 실행해도 안전합니다.
-- ============================================================
do $demo_pet_clean$
declare
  v_uid uuid := (select id from _demo_target);
  v_keys text[] := array['logs','walks','acts','poops','pees','utests','vax','weights','posts','members','checks','care','scans','visits','waters','behaviors'];
  v_dkeys text[] := array['demo-p1','demo-p2','demo-p3'];
  v_pids uuid[];
  v_p jsonb; v_pets jsonb; v_store jsonb; v_first jsonb; v_fid text; v_k text; v_b jsonb;
begin
  if v_uid is null then raise exception '대상 계정이 없습니다. 먼저 00-header.sql 을 실행하세요.'; end if;
  v_pids := array(select md5('demo-pet:' || v_uid::text || ':' || k)::uuid from unnest(v_dkeys) k);

  -- (1) 데모 행이 남아 있는 동안 INSERT 때 생긴 자동 알림 제거
  begin
    delete from public.livera_notifications n
     where n.user_id = v_uid and n.event_id like 'moapet:%' and right(n.event_id, 36) ~ '^[0-9a-f-]{36}$'
       and right(n.event_id, 36)::uuid in (
         select id from datasmith_pet.pets where id = any(v_pids)
         union all select id from datasmith_pet.walks where pet_id = any(v_pids)
         union all select id from datasmith_pet.feed_logs where pet_id = any(v_pids)
         union all select id from datasmith_pet.weights where pet_id = any(v_pids)
         union all select id from datasmith_pet.vaccinations where pet_id = any(v_pids));
  exception when others then null;
  end;

  -- (2) 화면 데이터(user_state.payload)에서 demo- 항목만 제거
  select payload into v_p from datasmith_pet.user_state where user_id = v_uid;
  if v_p is not null and jsonb_typeof(v_p) = 'object' then
    v_pets  := case when jsonb_typeof(v_p->'pets')  = 'array'  then v_p->'pets'  else '[]'::jsonb end;
    v_store := case when jsonb_typeof(v_p->'store') = 'object' then v_p->'store' else '{}'::jsonb end;
    v_pets  := coalesce((select jsonb_agg(pe) from jsonb_array_elements(v_pets) pe where coalesce(pe->>'id', '') not like 'demo-%'), '[]'::jsonb);
    v_store := coalesce((select jsonb_object_agg(key, value) from jsonb_each(v_store) where key not like 'demo-%'), '{}'::jsonb);
    v_p := jsonb_set(jsonb_set(v_p, '{pets}', v_pets), '{store}', v_store);
    if jsonb_typeof(v_p->'tomb') = 'object' then
      v_p := jsonb_set(v_p, '{tomb}', coalesce((select jsonb_object_agg(key, value) from jsonb_each(v_p->'tomb')
                where key !~ '^[a-z]+:demo-' and key !~ '^petk:\[데모\]'), '{}'::jsonb));
    end if;
    -- 현재 프로필이 데모 동물이었다면 남은 첫 동물(없으면 빈 상태)로 되돌림
    if coalesce(v_p->>'activePetId', '') like 'demo-%' then
      if jsonb_array_length(v_pets) > 0 then
        v_first := v_pets->0; v_fid := v_first->>'id';
        v_b := coalesce(v_store->v_fid, '{}'::jsonb);
        v_p := v_p || jsonb_build_object('activePetId', v_fid, 'pet', v_first);
        foreach v_k in array v_keys loop
          v_p := jsonb_set(v_p, array[v_k], coalesce(v_b->v_k, case when v_k in ('care','checks') then '{}'::jsonb else '[]'::jsonb end));
        end loop;
      else
        v_p := v_p || jsonb_build_object('activePetId', null, 'onboarded', false,
                 'pet', jsonb_build_object('name', '', 'species', 'dog', 'breed', '', 'birth', '', 'weight', null, 'targetWeight', null,
                                           'allergies', '[]'::jsonb, 'custom', '[]'::jsonb, 'conditions', '[]'::jsonb, 'careOff', '[]'::jsonb, 'walkSpeed', 4.2));
        foreach v_k in array v_keys loop
          v_p := jsonb_set(v_p, array[v_k], case when v_k in ('care','checks') then '{}'::jsonb else '[]'::jsonb end);
        end loop;
      end if;
    end if;
    update datasmith_pet.user_state set payload = v_p, updated_at = now() where user_id = v_uid;
  end if;

  -- (3) 관계 테이블: 고정 id 의 데모 반려동물만 삭제(자식 기록은 ON DELETE CASCADE)
  delete from datasmith_pet.pets where owner_id = v_uid and id = any(v_pids);

  -- (4) 삭제로 생긴 자동 알림 제거
  begin
    delete from public.livera_notifications n
     where n.user_id = v_uid and n.event_id like 'moapet:%' and right(n.event_id, 36) ~ '^[0-9a-f-]{36}$'
       and right(n.event_id, 36)::uuid = any(v_pids);
  exception when others then null;
  end;
  raise notice '[Pet 데모] 데모 반려동물과 기록을 정리했습니다.';
end
$demo_pet_clean$;


-- ===== cv =====
-- ============================================================
-- [DEMO] CV 체험용 가짜 데이터 — 정리 블록 (demo/cv.sql 이 넣은 것만 삭제)
-- 전제: demo/00-header.sql 로 _demo_target 이 채워져 있어야 합니다.
-- · 대상: 대상 계정 소유 + id 가 'de30de30' 로 시작하는 섹션·항목·열람코드·정보요청,
--         user_agent='DEMO-DATA' 열람기록, 이메일이 hong.demo@example.com 인 프로필(내용만 비움; 행은 유지).
-- · 사용자가 직접 만든 데이터는 건드리지 않습니다.
-- · 참고: 삽입 시 생긴 알림(notifications)은 지우지 않습니다.
-- ============================================================
do $demo_cv_clean$
declare u uuid := (select id from _demo_target);
begin
  if u is null then raise exception '_demo_target 이 비어 있습니다. demo/00-header.sql 을 먼저 실행하세요.'; end if;
  delete from datasmith_cv.info_requests where owner_id = u and id::text like 'de30de30-%';
  delete from datasmith_cv.access_logs   where owner_id = u and user_agent = 'DEMO-DATA';
  delete from datasmith_cv.access_codes  where owner_id = u and id::text like 'de30de30-%';
  delete from datasmith_cv.items         where owner_id = u and id::text like 'de30de30-%';
  delete from datasmith_cv.sections      where owner_id = u and id::text like 'de30de30-%';
  update datasmith_cv.profile set full_name='', role='', summary='', email='', phone='', location='',
         links='[]'::jsonb, en='{}'::jsonb
   where owner_id = u and email = 'hong.demo@example.com' and full_name = '홍길동';
  raise notice '[DEMO CV] 정리 완료';
end
$demo_cv_clean$;


-- ===== workout =====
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


-- ===== business =====
-- ============================================================
-- DATASMITH 체험용 가짜 데이터 정리 — Business
-- 대상: 대상 계정(_demo_target)의 사업장 중 이름이 정확히 「[데모] 달빛골목 커피」인 것과 그 하위 데이터만 삭제합니다.
-- 다른 사업장·다른 계정의 데이터, 이름이 다른 사업장은 건드리지 않습니다. (sql/demo/00-header.sql 을 먼저 실행해 대상 계정을 지정)
-- 하위 데이터는 사업장 id 로 연결되므로 사업장 단위로 지웁니다(기록→항목 순서 제약 때문에 자식 표부터 차례로).
-- ============================================================
do $demo_biz_clean$
declare
  uid uuid := (select id from _demo_target);
  r record; n int := 0;
begin
  if uid is null then raise exception '_demo_target 이 비어 있습니다. 먼저 00-header.sql 을 실행하세요.'; end if;
  if to_regclass('public.biz_profiles') is null then raise notice 'Business 테이블이 없어 건너뜁니다.'; return; end if;
  for r in select id from public.biz_profiles where user_id = uid and name = '[데모] 달빛골목 커피' loop
    delete from public.biz_bills        where profile_id = r.id;
    delete from public.biz_partners     where profile_id = r.id;
    delete from public.biz_goals        where profile_id = r.id;
    delete from public.biz_tax_calcs    where profile_id = r.id;
    delete from public.biz_assets       where profile_id = r.id;
    delete from public.biz_fixed_costs  where profile_id = r.id;
    delete from public.biz_stock_moves  where profile_id = r.id;
    delete from public.biz_items        where profile_id = r.id;
    delete from public.biz_entries      where profile_id = r.id;
    delete from public.biz_categories   where profile_id = r.id;
    delete from public.biz_profiles     where id = r.id;   -- 멤버·초대(있다면)는 사업장 삭제 때 함께 정리됨
    n := n + 1;
  end loop;
  raise notice 'Business 데모 정리: 사업장 %개와 하위 데이터를 삭제했습니다.', n;
end
$demo_biz_clean$;


-- ===== cnc =====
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
