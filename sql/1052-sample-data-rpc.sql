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

-- 서비스별 원본 SQL(자동 생성 — sql/demo/<서비스>.sql, <서비스>-cleanup.sql 의 본문. 직접 고치지 마세요)
create or replace function public._ds_sample_src(p_name text) returns text
language sql immutable set search_path = pg_catalog as $ds_fn$
  select case p_name
    when 'seed_asset' then $ds_src$
do $demo_asset$
declare
  v_uid uuid := (select id from _demo_target);
  v_pre text;
  v_ws text;
  v_today date := current_date;
  v_now timestamptz := now();
  v_use_entries boolean;
  v_rev bigint;
  v_entries jsonb;
  r record;
  k text;
  fmt constant text := 'YYYY-MM-DD"T"HH24:MI:SS".000Z"';
begin
  if v_uid is null then raise exception '대상 계정이 없습니다(00-header.sql 을 먼저 실행하세요).'; end if;
  v_pre := 'demo_' || left(replace(v_uid::text, '-', ''), 12) || '_';

  -- 멱등: 이미 넣었으면 건너뜀
  if exists (select 1 from livfolio.assets where id = v_pre || 'a01')
     or exists (select 1 from livfolio.account_sync_state where user_id = v_uid and coalesce((entries->('assets/' || v_pre || 'a01')->>'deleted')::boolean, true) = false) then
    raise notice '[데모] Asset 데이터가 이미 있어 건너뜁니다.';
    return;
  end if;

  -- 프로필(가입 트리거가 보통 만들어 둠 · 없을 때만)
  insert into livfolio.profiles (id, email, display_name)
  select id, email, split_part(coalesce(email, ''), '@', 1) from _demo_target
  on conflict (id) do nothing;

  -- 워크스페이스: 내 것이 있으면 재사용(앱 기본값 ws_<uid> 우선), 없으면 앱과 같은 방식(ws_<uid>, personal)으로 생성
  select id into v_ws from livfolio.workspaces
   where owner_id = v_uid and deleted_at is null
   order by (id = 'ws_' || v_uid::text) desc, created_at limit 1;
  if v_ws is null then
    v_ws := 'ws_' || v_uid::text;
    insert into livfolio.workspaces (id, owner_id, type, name) values (v_ws, v_uid, 'personal', '내 개인 공간')
    on conflict (id) do nothing;
  end if;
  insert into livfolio.workspace_members (workspace_id, user_id, role) values (v_ws, v_uid, 'owner')
  on conflict (workspace_id, user_id) do nothing;

  -- ---------------------------------------------------------
  -- 1) 레코드를 앱 JSON 모양(camelCase)으로 한 번만 만든다
  -- ---------------------------------------------------------
  create temp table if not exists _demo_recs (ord serial, coll text, rid text, val jsonb);
  truncate _demo_recs;

  -- 자산 (d = 구매 후 경과일, p 구매가, w 보증 년수, l 내용연수, r 잔존가)
  insert into _demo_recs (coll, rid, val)
  select 'assets', v_pre || (a->>'k'),
    jsonb_strip_nulls(jsonb_build_object(
      'id', v_pre || (a->>'k'),
      'workspaceId', v_ws,
      'name', '[데모] ' || (a->>'n'),
      'category', a->>'c',
      'subCategory', a->>'s',
      'brand', a->>'b',
      'model', a->>'m',
      'serialNumber', 'DEMO-' || upper(a->>'k') || '-' || lpad(((a->>'d')::int * 7 % 10000)::text, 4, '0'),
      'purchaseDate', to_char(v_today - (a->>'d')::int, 'YYYY-MM-DD'),
      'purchasePrice', (a->>'p')::numeric,
      'purchaseVendor', a->>'v',
      'warrantyEndDate', case when a ? 'w' then to_char(v_today - (a->>'d')::int + ((a->>'w')::int * 365), 'YYYY-MM-DD') end,
      'useStartDate', to_char(v_today - (a->>'d')::int + 1, 'YYYY-MM-DD'),
      'quantity', coalesce((a->>'q')::int, 1),
      'location', a->>'loc',
      'status', a->>'st',
      'usefulLifeYears', (a->>'l')::numeric,
      'residualValue', (a->>'r')::numeric,
      'isPackage', false,
      'memo', (a->>'memo') || ' (체험용 가짜 데이터)',
      'favorite', case when a ? 'fav' then true end,
      'createdAt', to_char((v_today - (a->>'d')::int + 2)::timestamp + interval '10 hours', fmt),
      'updatedAt', to_char((v_today - (a->>'d')::int + 2)::timestamp + interval '10 hours', fmt),
      'createdBy', v_uid::text,
      'updatedBy', v_uid::text
    ))
  from jsonb_array_elements($j$[
   {"k":"a01","n":"업무용 노트북 14인치","c":"electronics","s":"노트북","b":"누리텍","m":"NT-Book 14","d":95,"p":1890000,"v":"누리몰 공식스토어","w":1,"l":5,"r":200000,"loc":"서재","st":"in_use","fav":1,"memo":"재택근무 메인 노트북. 보증 연장 가입"},
   {"k":"a02","n":"태블릿 11인치 + 펜슬","c":"electronics","s":"태블릿","b":"소리울","m":"SU-Tab 11","d":300,"p":790000,"v":"온라인 쇼핑몰","w":1,"l":4,"r":100000,"loc":"거실","st":"in_use","memo":"영상 시청과 필기용"},
   {"k":"a03","n":"무선 청소기","c":"appliance","s":"청소기","b":"한울가전","m":"HC-V9","d":410,"p":650000,"v":"가전 양판점","w":2,"l":7,"r":50000,"loc":"현관 수납장","st":"in_use","memo":"배터리 교체 시기 점검 필요"},
   {"k":"a04","n":"드럼세탁기 21kg","c":"appliance","s":"세탁기","b":"한울가전","m":"HW-D21","d":880,"p":1350000,"v":"가전 양판점","w":3,"l":10,"r":100000,"loc":"다용도실","st":"in_use","memo":"설치 기사 방문 후 수평 조정 완료"},
   {"k":"a05","n":"구형 김치냉장고","c":"appliance","s":"냉장고","b":"누리전자","m":"NK-220","d":1300,"p":890000,"v":"가전 양판점","w":2,"l":10,"r":50000,"loc":"베란다","st":"disposed","memo":"컴프레서 소음으로 교체하며 폐기"},
   {"k":"a06","n":"4K 스마트 TV 65인치","c":"electronics","s":"TV","b":"소리울","m":"SU-TV65","d":1100,"p":1590000,"v":"온라인 쇼핑몰","w":2,"l":7,"r":100000,"loc":"거실","st":"in_use","memo":"벽걸이 설치, 리모컨 여분 서랍에 보관"},
   {"k":"a07","n":"에어프라이어 5L","c":"appliance","s":"주방가전","b":"모던키친","m":"MK-AF5","d":220,"p":129000,"v":"온라인 쇼핑몰","w":1,"l":5,"r":0,"loc":"주방","st":"in_use","memo":"주 3회 사용"},
   {"k":"a08","n":"로봇청소기","c":"appliance","s":"청소기","b":"한울가전","m":"HR-S7","d":600,"p":799000,"v":"가전 양판점","w":2,"l":6,"r":50000,"loc":"거실","st":"in_use","memo":"먼지통 필터 3개월마다 교체"},
   {"k":"a09","n":"3인용 패브릭 소파","c":"furniture","s":"소파","b":"한울가구","m":"HS-300","d":1050,"p":1290000,"v":"가구 전시장","l":10,"r":100000,"loc":"거실","st":"in_use","memo":"커버 분리 세탁 가능"},
   {"k":"a10","n":"원목 식탁 4인 세트","c":"furniture","s":"식탁","b":"한울가구","m":"HT-400","d":1400,"p":980000,"v":"가구 전시장","l":12,"r":100000,"loc":"주방","st":"in_use","memo":"의자 4개 포함"},
   {"k":"a11","n":"높이조절 책상","c":"furniture","s":"책상","b":"모던리빙","m":"ML-Desk120","d":700,"p":420000,"v":"온라인 쇼핑몰","w":1,"l":8,"r":30000,"loc":"작은방","st":"gifted","memo":"이사하며 후배에게 무상 양도"},
   {"k":"a12","n":"인체공학 의자","c":"furniture","s":"의자","b":"모던리빙","m":"ML-Chair5","d":520,"p":389000,"v":"온라인 쇼핑몰","w":2,"l":8,"r":30000,"loc":"서재","st":"in_use","memo":"허리 지지대 높이 조정"},
   {"k":"a13","n":"퀸 사이즈 매트리스","c":"furniture","s":"침대","b":"모던리빙","m":"ML-Q25","d":1200,"p":780000,"v":"가구 전시장","w":5,"l":10,"r":50000,"loc":"안방","st":"in_use","memo":"10년 품질보증"},
   {"k":"a14","n":"소형 승용차(경차)","c":"other","s":"차량","b":"누리모터스","m":"NM-Spark 1.0","d":1300,"p":14500000,"v":"자동차 대리점","w":3,"l":10,"r":4000000,"loc":"아파트 주차장","st":"in_use","fav":1,"memo":"자동차보험 갱신 11월. 엔진오일 교환 5천km 단위"},
   {"k":"a15","n":"전기자전거","c":"other","s":"자전거","b":"바람길","m":"BG-E700","d":640,"p":1650000,"v":"자전거 전문점","w":2,"l":6,"r":200000,"loc":"현관","st":"in_use","memo":"배터리 완충 후 보관"},
   {"k":"a16","n":"빈티지 통기타","c":"other","s":"악기","b":"소리울 악기","m":"SG-D28 빈티지","d":1250,"p":850000,"v":"악기 상가","l":15,"r":300000,"loc":"작은방","st":"sold","memo":"취미 연습용으로 쓰다가 시세 상승 시점에 판매"},
   {"k":"a17","n":"디지털 피아노 88건반","c":"other","s":"악기","b":"소리울 악기","m":"SP-88X","d":900,"p":1280000,"v":"악기 상가","w":2,"l":12,"r":200000,"loc":"거실","st":"in_use","memo":"헤드폰 단자 있음, 의자 포함"},
   {"k":"a18","n":"가정용 러닝머신","c":"other","s":"운동기구","b":"튼튼핏","m":"TF-R300","d":780,"p":790000,"v":"온라인 쇼핑몰","w":1,"l":8,"r":50000,"loc":"작은방","st":"donated","memo":"사용 빈도가 낮아 복지관에 기부"},
   {"k":"a19","n":"덤벨 세트와 벤치","c":"other","s":"운동기구","b":"튼튼핏","m":"TF-DB20","d":350,"p":240000,"v":"스포츠 매장","l":10,"r":20000,"loc":"베란다","st":"in_use","memo":"2kg~20kg 가변식"},
   {"k":"a20","n":"스마트워치","c":"fashion","s":"시계","b":"소리울","m":"SU-Watch 5","d":260,"p":429000,"v":"온라인 쇼핑몰","w":1,"l":4,"r":30000,"loc":"서랍","st":"in_use","memo":"운동 기록 연동"},
   {"k":"a21","n":"기계식 손목시계","c":"fashion","s":"시계","b":"벨로체","m":"VL-Auto 40","d":1180,"p":2350000,"v":"백화점 매장","w":3,"l":15,"r":800000,"loc":"시계함","st":"in_use","fav":1,"memo":"3년마다 오버홀 권장"},
   {"k":"a22","n":"명품 숄더백","c":"fashion","s":"가방","b":"아르페","m":"AP-Classic M","d":960,"p":3200000,"v":"백화점 매장","l":10,"r":1000000,"loc":"옷방","st":"in_use","memo":"더스트백과 보증카드 보관 중"},
   {"k":"a23","n":"한정판 스니커즈","c":"fashion","s":"신발","b":"런웨이","m":"RW-Edition 7","d":540,"p":280000,"v":"한정판 발매 사이트","l":5,"r":0,"loc":"신발장","st":"sold","memo":"발매가보다 시세가 올라 되팔기"},
   {"k":"a24","n":"구형 게이밍 노트북","c":"electronics","s":"노트북","b":"누리텍","m":"NT-Game 15","d":1350,"p":1800000,"v":"온라인 쇼핑몰","w":1,"l":5,"r":100000,"loc":"서재","st":"sold","memo":"신형으로 바꾸며 중고 판매"},
   {"k":"a25","n":"미러리스 카메라 + 렌즈","c":"electronics","s":"카메라","b":"빛그림","m":"BG-M5 + 35mm","d":800,"p":1720000,"v":"카메라 전문점","w":1,"l":6,"r":300000,"loc":"방습함","st":"stored","memo":"여행 때만 사용. 방습함 습도 40% 유지"},
   {"k":"a26","n":"4인용 캠핑 텐트 세트","c":"other","s":"레저","b":"바람길","m":"BG-Tent4","d":420,"p":560000,"v":"캠핑 용품점","l":8,"r":50000,"loc":"창고","st":"selling","memo":"캠핑 횟수가 줄어 판매 진행 중"},
   {"k":"a27","n":"만년필 선물 세트","c":"stationery","s":"필기구","b":"잉크가든","m":"IG-Fountain","d":150,"p":185000,"v":"문구 전문점","l":10,"r":50000,"loc":"책상 서랍","st":"in_use","memo":"잉크 카트리지 여분 포함"}
  ]$j$::jsonb) a;

  -- 처분 (cd = 완료 후 경과일, inc/cost 금액, stg 단계). d07 은 진행 중(완료일·거래 없음)
  insert into _demo_recs (coll, rid, val)
  select 'disposals', v_pre || (x->>'k'),
    jsonb_strip_nulls(jsonb_build_object(
      'id', v_pre || (x->>'k'),
      'assetId', v_pre || (x->>'a'),
      'workspaceId', v_ws,
      'method', x->>'m',
      'stage', x->>'stg',
      'reason', x->>'rs',
      'reasonNote', x->>'rn',
      'transferKind', x->>'tk',
      'money', case when x ? 'exp' then jsonb_build_object('incomeExpected', (x->>'exp')::int)
                    else jsonb_build_object('incomeActual', (x->>'inc')::int, 'costActual', (x->>'cost')::int) end,
      'recipientName', x->>'rcp',
      'recipientType', x->>'rt',
      'channel', x->>'ch',
      'pickupMethod', x->>'pk',
      'scheduledAt', case when x ? 'cd' then to_char(v_today - (x->>'cd')::int, 'YYYY-MM-DD') end,
      'proofType', x->>'pf',
      'proofNote', x->>'pn',
      'conditionScore', (x->>'cs')::int,
      'conditionNotes', x->>'cn',
      'listingDraft', x->>'ls',
      'purchaseChannel', x->>'pc',
      'ownerStage', x->>'os',
      'includes', x->>'inl',
      'place', x->>'pl',
      'tradeMethod', x->>'tm',
      'keepInstead', false,
      'approvedByUser', (x ? 'cd'),
      'approvedAt', case when x ? 'cd' then to_char((v_today - (x->>'cd')::int)::timestamp + interval '9 hours', fmt) end,
      'completedAt', case when x ? 'cd' then to_char((v_today - (x->>'cd')::int)::timestamp + interval '9 hours', fmt) end,
      'memo', (x->>'memo') || ' (체험용 가짜 데이터)',
      'editHistory', '[]'::jsonb,
      'editCount', 0,
      'createdAt', to_char((v_today - coalesce((x->>'cd')::int + 7, (x->>'cr')::int))::timestamp + interval '20 hours', fmt),
      'updatedAt', to_char((v_today - coalesce((x->>'cd')::int, (x->>'cr')::int))::timestamp + interval '9 hours', fmt)
    ))
  from jsonb_array_elements($j$[
   {"k":"d01","a":"a23","m":"sell","stg":"complete","rs":"unused","rn":"신어보니 사이즈가 맞지 않았어요.","inc":410000,"cost":12000,"cd":70,"rcp":"구매자(닉네임 하늘)","rt":"individual","ch":"번개장터","pk":"delivery","pf":"receipt","pn":"정산 내역 캡처 보관","cs":9,"cn":"착화 2회, 박스·더스트백 포함","ls":"[데모] 한정판 스니커즈 270, 착화 2회, 풀박스. 택배 거래 가능합니다.","pc":"한정판 발매 사이트","os":"1","inl":"박스, 여분 끈","tm":"delivery","memo":"발매가보다 높게 팔아 이익"},
   {"k":"d02","a":"a16","m":"sell","stg":"complete","rs":"declutter","rn":"연습 시간이 줄어 정리했어요.","inc":1100000,"cost":0,"cd":150,"rcp":"구매자(직거래)","rt":"individual","ch":"당근","pk":"direct","pf":"message","pn":"거래 약속 메시지 보관","cs":8,"cn":"잔흠집 약간, 연주 상태 양호","ls":"[데모] 빈티지 통기타, 하드케이스 포함. 직거래만 가능합니다.","pc":"악기 상가","os":"1","inl":"하드케이스, 스트랩","pl":"지하철역 근처 카페","tm":"direct","memo":"시세가 올라 구매가보다 높게 판매"},
   {"k":"d03","a":"a24","m":"sell","stg":"complete","rs":"upgrade","rn":"신형 노트북으로 교체했어요.","inc":620000,"cost":15000,"cd":210,"rcp":"구매자(대학생)","rt":"individual","ch":"중고나라","pk":"delivery","pf":"receipt","pn":"안전결제 내역","cs":6,"cn":"배터리 효율 저하, 외관 잔흠집","ls":"[데모] 게이밍 노트북, 초기화 완료, 충전기 포함. 배터리 소모 있음.","pc":"온라인 쇼핑몰","os":"1","inl":"충전기","tm":"delivery","memo":"4년 가까이 사용해 구매가 대비 큰 손실"},
   {"k":"d04","a":"a05","m":"discard","stg":"complete","rs":"broken","rn":"컴프레서 소음이 심해 수리 대신 교체했어요.","inc":0,"cost":30000,"cd":45,"rcp":"구청 대형폐기물","rt":"waste_office","ch":"구청 대형폐기물 접수","pk":"curbside","pf":"waste_report","pn":"배출 스티커 영수증","cs":3,"cn":"소음·냉기 약화","memo":"대형폐기물 스티커 비용만 지출"},
   {"k":"d05","a":"a18","m":"donation","stg":"complete","rs":"unused","rn":"거의 쓰지 않아 필요한 곳에 보냈어요.","inc":0,"cost":15000,"cd":100,"rcp":"행복나눔 복지관","rt":"institution","ch":"지역 복지관","pk":"visitor_dropoff","pf":"donation_receipt","pn":"기부금영수증 발급","cs":8,"cn":"작동 정상, 벨트 상태 양호","memo":"방문 수거 운송비만 지출"},
   {"k":"d06","a":"a11","m":"private_transfer","stg":"complete","rs":"moving","rn":"이사로 둘 곳이 없어 후배에게 넘겼어요.","tk":"free","inc":0,"cost":0,"cd":25,"rcp":"직장 후배","rt":"friend_family","ch":"직장 동료","pk":"direct","pf":"message","pn":"인수 확인 메시지","cs":9,"cn":"상판 미세 스크래치","memo":"무상 양도, 비용 없음"},
   {"k":"d07","a":"a26","m":"sell","stg":"terms","rs":"declutter","rn":"캠핑 횟수가 줄었어요.","exp":350000,"cr":6,"ch":"당근","pk":"direct","pf":"none","cs":8,"cn":"1회 설치 후 세척 완료, 팩·폴대 모두 있음","ls":"[데모] 4인용 텐트 세트, 사용감 적음. 직거래 선호합니다.","pc":"캠핑 용품점","os":"1","inl":"텐트, 폴대, 팩, 수납가방","pl":"집 근처 공원 주차장","tm":"direct","memo":"판매 글 올리고 문의 대기 중"}
  ]$j$::jsonb) x;

  -- 거래 기록: 완료된 처분마다 1건 (income - cost = net, 판매는 구매가 대비 손익, 그 외는 든 비용만)
  insert into _demo_recs (coll, rid, val)
  select 'tx', 'tx_' || d.rid,
    jsonb_strip_nulls(jsonb_build_object(
      'id', 'tx_' || d.rid,
      'disposalId', d.rid,
      'assetId', d.val->>'assetId',
      'workspaceId', v_ws,
      'method', d.val->>'method',
      'transferKind', d.val->>'transferKind',
      'occurredAt', d.val->>'completedAt',
      'purchaseDate', a.val->>'purchaseDate',
      'income', (d.val#>>'{money,incomeActual}')::numeric,
      'cost', (d.val#>>'{money,costActual}')::numeric,
      'deposit', 0,
      'refund', 0,
      'net', (d.val#>>'{money,incomeActual}')::numeric - (d.val#>>'{money,costActual}')::numeric,
      'purchasePrice', (a.val->>'purchasePrice')::numeric,
      'realizedAmount', case when d.val->>'method' = 'sell'
                             then (d.val#>>'{money,incomeActual}')::numeric - (d.val#>>'{money,costActual}')::numeric - (a.val->>'purchasePrice')::numeric
                             else -(d.val#>>'{money,costActual}')::numeric end,
      'realizedKind', case when d.val->>'method' = 'sell'
                           then case when (d.val#>>'{money,incomeActual}')::numeric - (d.val#>>'{money,costActual}')::numeric - (a.val->>'purchasePrice')::numeric > 0 then 'gain'
                                     when (d.val#>>'{money,incomeActual}')::numeric - (d.val#>>'{money,costActual}')::numeric - (a.val->>'purchasePrice')::numeric < 0 then 'loss'
                                     else 'break_even' end
                           else 'expense_only' end
    ))
  from _demo_recs d join _demo_recs a on a.coll = 'assets' and a.rid = d.val->>'assetId'
  where d.coll = 'disposals' and d.val->>'stage' = 'complete'
  order by d.ord;

  -- 경험치(레벨·미션 화면용)
  insert into _demo_recs (coll, rid, val)
  select 'xp', v_pre || (x->>'k'),
    jsonb_build_object('id', v_pre || (x->>'k'), 'workspaceId', v_ws, 'reason', x->>'rs', 'amount', (x->>'amt')::int,
      'idempotencyKey', 'demo|' || v_pre || (x->>'k'),
      'createdAt', to_char((v_today - (x->>'d')::int)::timestamp + interval '12 hours', fmt))
  from jsonb_array_elements($j$[
   {"k":"xp1","rs":"asset_created","amt":20,"d":300},
   {"k":"xp2","rs":"purchase_filled","amt":10,"d":300},
   {"k":"xp3","rs":"asset_created","amt":20,"d":95},
   {"k":"xp4","rs":"condition_check","amt":15,"d":70},
   {"k":"xp5","rs":"recycle_choice","amt":15,"d":100},
   {"k":"xp6","rs":"maintenance_logged","amt":15,"d":40}
  ]$j$::jsonb) x;

  -- ---------------------------------------------------------
  -- 2) 예전 표(assets · disposals · transactions)에 넣기 — 기존 행은 건드리지 않음
  -- ---------------------------------------------------------
  insert into livfolio.assets (id, workspace_id, owner_id, name, category, sub_category, brand, model, serial_number,
    purchase_date, purchase_price, purchase_vendor, warranty_end_date, use_start_date, quantity, location, status,
    useful_life_years, residual_value, is_package, memo, created_at, updated_at, created_by, updated_by)
  select val->>'id', v_ws, v_uid, val->>'name', val->>'category', val->>'subCategory', val->>'brand', val->>'model', val->>'serialNumber',
    (val->>'purchaseDate')::date, (val->>'purchasePrice')::numeric, val->>'purchaseVendor', (val->>'warrantyEndDate')::date, (val->>'useStartDate')::date,
    (val->>'quantity')::int, val->>'location', val->>'status',
    (val->>'usefulLifeYears')::numeric, (val->>'residualValue')::numeric, false, val->>'memo',
    (val->>'createdAt')::timestamptz, (val->>'updatedAt')::timestamptz, v_uid, v_uid
  from _demo_recs where coll = 'assets' order by ord
  on conflict (id) do nothing;

  insert into livfolio.disposals (id, workspace_id, asset_id, owner_id, method, stage, reason, reason_note, transfer_kind, money,
    recipient_name, recipient_type, channel, pickup_method, scheduled_at, proof_type, proof_note, condition_score, condition_notes,
    listing_draft, purchase_channel, owner_stage, includes, place, trade_method, keep_instead, approved_by_user, approved_at,
    completed_at, memo, edit_history, edit_count, created_at, updated_at)
  select val->>'id', v_ws, val->>'assetId', v_uid, val->>'method', val->>'stage', val->>'reason', val->>'reasonNote', val->>'transferKind', val->'money',
    val->>'recipientName', val->>'recipientType', val->>'channel', val->>'pickupMethod', (val->>'scheduledAt')::date, val->>'proofType', val->>'proofNote',
    (val->>'conditionScore')::int, val->>'conditionNotes',
    val->>'listingDraft', val->>'purchaseChannel', val->>'ownerStage', val->>'includes', val->>'place', val->>'tradeMethod', false,
    (val->>'approvedByUser')::boolean, (val->>'approvedAt')::timestamptz,
    (val->>'completedAt')::timestamptz, val->>'memo', '[]'::jsonb, 0, (val->>'createdAt')::timestamptz, (val->>'updatedAt')::timestamptz
  from _demo_recs where coll = 'disposals' order by ord
  on conflict (id) do nothing;

  insert into livfolio.transactions (id, disposal_id, asset_id, workspace_id, owner_id, method, transfer_kind, occurred_at,
    income, cost, deposit, refund, net, purchase_price, realized_amount, realized_kind)
  select val->>'id', val->>'disposalId', val->>'assetId', v_ws, v_uid, val->>'method', val->>'transferKind', (val->>'occurredAt')::timestamptz,
    (val->>'income')::numeric, (val->>'cost')::numeric, 0, 0, (val->>'net')::numeric, (val->>'purchasePrice')::numeric,
    (val->>'realizedAmount')::numeric, val->>'realizedKind'
  from _demo_recs where coll = 'tx' order by ord
  on conflict (id) do nothing;

  -- ---------------------------------------------------------
  -- 3) 앱 본체가 읽는 account_sync_state.entries 에 "없는 키만" 추가
  -- ---------------------------------------------------------
  insert into livfolio.account_sync_state (user_id) values (v_uid) on conflict do nothing;
  select entries, revision into v_entries, v_rev from livfolio.account_sync_state where user_id = v_uid for update;

  v_use_entries := v_entries <> '{}'::jsonb
    or not (exists (select 1 from livfolio.assets where owner_id = v_uid and id not like replace(v_pre,'_','\_') || '%')
         or exists (select 1 from livfolio.disposals where owner_id = v_uid and id not like replace(v_pre,'_','\_') || '%')
         or exists (select 1 from livfolio.transactions where owner_id = v_uid and id not like 'tx\_' || replace(v_pre,'_','\_') || '%'));

  if v_use_entries then
    for r in select coll, rid, val from _demo_recs order by ord loop
      k := r.coll || '/' || r.rid;
      -- 이미 살아 있는 키는 건드리지 않음(정리로 삭제 표시된 데모 키는 새 revision 으로 되살림)
      if coalesce((v_entries->k->>'deleted')::boolean, true) = false then continue; end if;
      v_rev := v_rev + 1;
      v_entries := jsonb_set(v_entries, array[k], jsonb_build_object('collection', r.coll, 'id', r.rid, 'value', r.val,
        'deleted', false, 'revision', v_rev, 'change_id', 'demo-' || v_rev::text || '-' || r.rid));
    end loop;
    -- 개인 공간 설정이 없을 때만 앱 기본 형태로 추가(있으면 그대로 둠)
    if not v_entries ? 'workspace/main' then
      v_rev := v_rev + 1;
      v_entries := jsonb_set(v_entries, array['workspace/main'], jsonb_build_object('collection', 'workspace', 'id', 'main',
        'value', jsonb_build_object('id', v_ws, 'type', 'personal', 'name', '내 개인 공간', 'createdAt', to_char(v_now at time zone 'UTC', fmt)),
        'deleted', false, 'revision', v_rev, 'change_id', 'demo-' || v_rev::text || '-workspace'));
    end if;
    update livfolio.account_sync_state set entries = v_entries, revision = v_rev, updated_at = now() where user_id = v_uid;
  else
    raise notice '[데모] 예전 표에 기존 기록이 있어 표에만 추가했습니다(앱이 처음 열 때 함께 가져옵니다).';
  end if;

  drop table if exists _demo_recs;
  raise notice '[데모] Asset 데이터 추가 완료: 자산 27 · 처분 7 · 거래 6 · 경험치 6';
end
$demo_asset$;
$ds_src$
    when 'seed_pet' then $ds_src$
create or replace function pg_temp.dm_iso(t timestamptz) returns text language sql immutable as
$$ select to_char(t at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') $$;
create or replace function pg_temp.dm_h(s text) returns int language sql immutable as
$$ select ('x' || substr(md5(s), 1, 7))::bit(28)::int $$;
create or replace function pg_temp.dm_id(u uuid, s text) returns uuid language sql immutable as
$$ select md5('demo-pet:' || u::text || ':' || s)::uuid $$;

do $demo_pet$
declare
  v_uid   uuid := (select id from _demo_target);
  v_today date := (now() at time zone 'Asia/Seoul')::date;
  v_keys  text[] := array['logs','walks','acts','poops','pees','utests','vax','weights','posts','members','checks','care','scans','visits','waters','behaviors'];
  v_defs  jsonb;
  v_d     jsonb;
  v_k     text;
  v_pid   uuid;
  v_n     int;
  v_birth date;
  v_speed numeric;
  v_care_keys jsonb;
  v_pet jsonb; v_bucket jsonb;
  v_logs jsonb; v_walks jsonb; v_acts jsonb; v_poops jsonb; v_pees jsonb; v_utests jsonb;
  v_vax jsonb; v_w jsonb; v_scans jsonb; v_visits jsonb; v_waters jsonb; v_beh jsonb; v_care jsonb;
  v_p jsonb; v_pets jsonb; v_store jsonb; v_legacy jsonb; v_fresh boolean; v_has boolean;
begin
  if v_uid is null then raise exception '대상 계정이 없습니다. 먼저 00-header.sql 을 실행하세요.'; end if;

  v_defs := $defs$[
  {"key":"demo-p1","name":"[데모] 보리","species":"dog","breed":"말티즈","age_d":1520,"sex":"남아","neutered_off":900,
   "weight":4.15,"target":4.0,"allergies":["닭고기","밀"],"pct":{"닭고기":80,"밀":45},"conditions":["피부 민감"],"speed":4.0,
   "w0":4.55,"w1":4.15,"b0":6,"b1":5,"nwalk":28,"water":70,"wmethod":"물그릇","hosp":"한결 동물병원",
   "care":["walk","water","stool","skin"],
   "places":["동네 공원","하천 산책로","아파트 단지 주변","근린공원 둘레길","학교 앞 산책길","숲길 산책로"],
   "main":{"type":"사료","name":"연어 고구마 소형견 사료","brand":"데모푸드","ing":"연어, 고구마, 완두, 아마씨, 비타민, 미네랄","amt":45,"risk":4},
   "treat":{"type":"간식","name":"고구마 말랭이","brand":"데모푸드","ing":"고구마","amt":8,"risk":0},
   "sus":{"name":"닭가슴살 져키","brand":"데모푸드","ing":"닭가슴살, 글리세린, 소금","react":["가려움"],"risk":82,"offs":[9,41],"note":"먹고 난 뒤 귀와 목을 자주 긁었어요"},
   "vax":[["dhpp","종합백신 (DHPPL)",330,12,3,"연 1회 부스터"],["dhpp","종합백신 (DHPPL)",695,12,2,"2차 접종"],
          ["rabies","광견병",400,12,1,"접종 완료"],["rabies","광견병",765,12,1,""],
          ["kennel","기관지염 (켄넬코프)",170,12,1,""],
          ["heartworm","심장사상충 예방",20,1,1,"월 1회 투약"],["heartworm","심장사상충 예방",50,1,1,""],["heartworm","심장사상충 예방",80,1,1,""]],
   "acts":[[6,"미용","전체 미용","동네 미용실",90,"털 길이 짧게"],[75,"미용","목욕·부분 미용","동네 미용실",70,""],
           [19,"놀이터","반려견 놀이터","시립 반려견 놀이터",60,"다른 강아지와 잘 놀았어요"],[52,"놀이터","반려견 놀이터","시립 반려견 놀이터",45,""],
           [33,"카페","애견 동반 카페","동네 카페",50,""],[100,"병원","정기 검진","한결 동물병원",40,"체중·피부 상태 확인"],
           [140,"훈련","기본 훈련 수업","훈련 교실",50,"앉아·기다려"]],
   "visits":[[100,"정기 검진","이상 없음 · 체중 관리 권장",45000,"피부 상태 양호"],[41,"귀 가려움","외이염 의심 · 귀 세정 처방",62000,"7일 뒤 재확인"],[150,"스케일링 상담","치석 경미",20000,""]],
   "scans":[[9,91,4,"닭고기 외 3개","닭고기 40%, 밀가루 20%, 옥수수전분, 닭지방, 효모"],[30,0,0,"일치 없음","연어, 고구마, 완두, 아마씨"]],
   "beh":[[8,9,"긁기",["귀"],"보통","닭 간식 먹은 다음날"],[8,21,"핥기",["앞발"],"가벼움",""],[40,10,"긁기",["귀","목"],"보통",""]],
   "bad_poop":[[8,6,"갈색(정상)",false,"닭 간식 먹은 다음날 무른 변"]],"bad_pee":[],"utests":[]},
  {"key":"demo-p2","name":"[데모] 두부","species":"dog","breed":"웰시코기","age_d":940,"sex":"여아","neutered_off":520,
   "weight":11.4,"target":11.0,"allergies":["소고기"],"pct":{"소고기":60},"conditions":[],"speed":3.6,
   "w0":12.1,"w1":11.4,"b0":7,"b1":6,"nwalk":24,"water":200,"wmethod":"급수기","hosp":"한결 동물병원",
   "care":["walk","water","stool","skin"],
   "places":["동네 공원","하천 산책로","큰 공원 잔디밭","아파트 단지 주변","강변 산책로","근린공원 둘레길"],
   "main":{"type":"사료","name":"양고기 현미 중형견 사료","brand":"데모푸드","ing":"양고기, 현미, 귀리, 호박, 유산균, 비타민","amt":110,"risk":3},
   "treat":{"type":"간식","name":"북어 트릿","brand":"데모푸드","ing":"북어","amt":15,"risk":2},
   "sus":{"name":"소고기 육포","brand":"데모푸드","ing":"소고기, 설탕, 보존료","react":["설사"],"risk":78,"offs":[20,55],"note":"다음날 대변이 무르고 물설사가 있었어요"},
   "vax":[["dhpp","종합백신 (DHPPL)",200,12,3,"연 1회 부스터"],["dhpp","종합백신 (DHPPL)",565,12,2,""],
          ["rabies","광견병",200,12,1,"접종 완료"],["kennel","기관지염 (켄넬코프)",350,12,1,""],
          ["lepto","렙토스피라",340,12,2,"야외 활동이 많아 접종"],
          ["heartworm","심장사상충 예방",50,1,1,"월 1회 투약"],["heartworm","심장사상충 예방",80,1,1,""]],
   "acts":[[12,"훈련","사회화 훈련","훈련 교실",60,""],[26,"훈련","기본 훈련 수업","훈련 교실",60,"기다려 연습"],
           [8,"놀이터","반려견 놀이터","시립 반려견 놀이터",60,""],[44,"이동","주말 근교 나들이","근교 반려견 공원",180,"차로 이동"],
           [90,"미용","목욕·위생 미용","동네 미용실",80,""],[120,"병원","관절 검진","한결 동물병원",40,"체중 관리 상담"]],
   "visits":[[120,"관절 검진","슬개골 1기 의심 · 체중 관리",68000,"미끄럼 방지 매트 권장"],[60,"정기 검진","이상 없음",40000,""]],
   "scans":[[20,70,1,"소고기 성분","소고기, 설탕, 보존료"]],
   "beh":[[19,11,"핥기",["앞발"],"가벼움","소고기 육포 먹은 뒤"]],
   "bad_poop":[[19,6,"갈색(정상)",true,"소고기 육포 이후 설사"]],"bad_pee":[],"utests":[]},
  {"key":"demo-p3","name":"[데모] 나비","species":"cat","breed":"코리안 숏헤어","age_d":1130,"sex":"여아","neutered_off":850,
   "weight":4.2,"target":4.2,"allergies":["생선"],"pct":{"생선":85},"conditions":["요로 주의"],"speed":4.0,
   "w0":3.9,"w1":4.2,"b0":4,"b1":5,"nwalk":0,"water":65,"wmethod":"급수기","hosp":"한결 동물병원",
   "care":["litter","water","play","groom"],
   "places":["집"],
   "main":{"type":"사료","name":"건사료 오리&완두","brand":"데모푸드","ing":"오리, 완두, 타우린, 비타민","amt":38,"risk":2},
   "treat":{"type":"습식","name":"습식 파우치 닭가슴살","brand":"데모푸드","ing":"닭가슴살, 육수, 타우린","amt":40,"risk":4},
   "sus":{"name":"참치 파우치","brand":"데모푸드","ing":"참치, 가다랑어 엑기스, 타우린","react":["구토"],"risk":88,"offs":[15,70],"note":"먹고 나서 몇 시간 뒤 한 번 토했어요"},
   "vax":[["fvrcp","종합백신 (FVRCP)",400,36,3,"3년 주기"],["fvrcp","종합백신 (FVRCP)",765,36,2,""],
          ["rabies","광견병",150,12,1,"접종 완료"],
          ["heartworm","심장사상충 예방",25,1,1,"월 1회 투약"],["heartworm","심장사상충 예방",55,1,1,""]],
   "acts":[[30,"병원","정기 건강검진","한결 동물병원",45,"혈액·소변 검사"],[14,"기타","발톱 정리","집",10,""],
           [60,"미용","빗질·털 관리","집",20,""],[5,"기타","낚싯대 장난감 놀이","집",20,"활발하게 뛰었어요"]],
   "visits":[[30,"정기 건강검진","이상 없음 · 신장 수치 정상 범위",88000,"소변 pH 확인"],[95,"구토","경미한 위염 의심 · 처방식 안내",55000,""]],
   "scans":[[15,88,2,"생선·어류 외 1개","참치, 가다랑어 엑기스, 타우린"]],
   "beh":[[14,8,"구토",[],"보통","참치 파우치 먹은 다음날"],[69,9,"구토",[],"가벼움",""]],
   "bad_poop":[[14,5,"갈색(정상)",false,""]],
   "bad_pee":[[11,"진한 노란색","평소보다 자주 배뇨",false,"물을 적게 마신 날"]],
   "utests":[[20,6.5,"시험지"],[6,6.8,"시험지"]]}
  ]$defs$::jsonb;

  -- ---------- 현재 저장된 payload 읽기(없으면 빈 객체) ----------
  select payload into v_p from moapet.user_state where user_id = v_uid;
  v_p := coalesce(v_p, '{}'::jsonb);
  if jsonb_typeof(v_p) <> 'object' then v_p := '{}'::jsonb; end if;
  v_pets  := case when jsonb_typeof(v_p->'pets')  = 'array'  then v_p->'pets'  else '[]'::jsonb end;
  v_store := case when jsonb_typeof(v_p->'store') = 'object' then v_p->'store' else '{}'::jsonb end;

  -- 옛 형식(pet 단일 + 최상위 기록)이면 앱(ensurePets)과 같은 방식으로 pets[0] 로 승격
  if jsonb_array_length(v_pets) = 0 then
    select coalesce(bool_or((jsonb_typeof(v_p->x) = 'array' and jsonb_array_length(v_p->x) > 0)
                         or (jsonb_typeof(v_p->x) = 'object' and v_p->x <> '{}'::jsonb)), false)
      into v_has from unnest(v_keys) x;
    if coalesce(v_p#>>'{pet,name}', '') <> '' or v_has then
      v_legacy := case when jsonb_typeof(v_p->'pet') = 'object' then v_p->'pet' else '{}'::jsonb end;
      if coalesce(v_legacy->>'id', '') = '' then v_legacy := v_legacy || jsonb_build_object('id', 'p1'); end if;
      v_pets := jsonb_build_array(v_legacy);
      v_p := v_p || jsonb_build_object('activePetId', v_legacy->>'id', 'pet', v_legacy);
    end if;
  end if;
  v_fresh := (jsonb_array_length(v_pets) = 0);

  -- 이전에 앱에서 데모 항목을 지운 흔적(tomb)이 있으면 되살리기 위해 제거
  if jsonb_typeof(v_p->'tomb') = 'object' then
    v_p := jsonb_set(v_p, '{tomb}', coalesce((select jsonb_object_agg(key, value) from jsonb_each(v_p->'tomb')
              where key !~ '^[a-z]+:demo-' and key !~ '^petk:\[데모\]'), '{}'::jsonb));
  end if;

  -- ---------- 반려동물별 데이터 생성 ----------
  for v_d in select value from jsonb_array_elements(v_defs) loop
    v_k     := v_d->>'key';
    v_pid   := pg_temp.dm_id(v_uid, v_k);
    v_n     := (v_d->>'nwalk')::int;
    v_birth := v_today - (v_d->>'age_d')::int;
    v_speed := (v_d->>'speed')::numeric;
    v_care_keys := v_d->'care';

    -- 체중: 6개월, 약 2주 간격 13회, 점진 변화
    select coalesce(jsonb_agg(jsonb_build_object('id', v_k||'-w'||q.i, 'date', (v_today - q.dd)::text, 'kg', q.kg,
             'bcs', case when q.i >= 6 then (v_d->>'b1')::int else (v_d->>'b0')::int end,
             'memo', case when q.i = 0 then '6개월 전 첫 기록' when q.i = 12 then '최근 측정'
                          when q.i = 4 and v_k = 'demo-p1' then '사료량 조정 시작' else '' end, 'by', '나') order by q.dd desc), '[]'::jsonb)
      into v_w
      from (select i, greatest(1, round(178 - i*14.7)::int - pg_temp.dm_h(v_k||'wd'||i)%3) dd,
                   round(((v_d->>'w0')::numeric + ((v_d->>'w1')::numeric - (v_d->>'w0')::numeric) * i / 12.0
                          + ((pg_temp.dm_h(v_k||'wn'||i)%9) - 4) * 0.01)::numeric, 2) kg
              from generate_series(0, 12) i) q;

    -- 산책(거리·시간 숫자와 장소 이름만. GPS 좌표·경로 없음)
    select coalesce(jsonb_agg(jsonb_build_object('id', v_k||'-k'||c.i, 'start', pg_temp.dm_iso(c.st),
             'end', pg_temp.dm_iso(c.st + c.mins * interval '1 minute'), 'durationMin', c.mins,
             'distanceKm', round(c.mins / 60.0 * (v_speed - 0.6 + ((c.h/11)%13) / 10.0), 2), 'distSrc', 'manual',
             'place', v_d->'places'->>(c.h%6), 'intensity', '보통',
             'met', case when c.h%17 = 0 then '이웃 강아지 친구' else '' end,
             'note', case when c.h%9 = 0 then '배변 2회' when c.h%13 = 0 then '다른 강아지 친구와 인사했어요' else '' end,
             'by', '나') order by c.st), '[]'::jsonb)
      into v_walks
      from (select b.i, b.h, b.mins,
                   ((v_today - b.dd)::timestamp + make_interval(hours => 7 + (b.h%2)*11 + (b.h/2)%2, mins => ((b.h/7)%12)*5)) at time zone 'Asia/Seoul' st
              from (select a.i, a.h, a.dd, 20 + (a.h/3)%36 mins
                      from (select i, pg_temp.dm_h(v_k||'wm'||i) h,
                                   1 + (i*172/v_n) + pg_temp.dm_h(v_k||'wo'||i)%4 dd
                              from generate_series(0, v_n - 1) i) a) b) c;

    -- 급여(사료·간식): 최근 3주 하루 2끼 + 간식, 그 이전은 4일 간격, 알러지 의심 2건
    select coalesce(jsonb_agg(jsonb_build_object('id', v_k||'-f-'||m.tag, 'ts', pg_temp.dm_iso(m.ts),
             'type', case when m.kind = 'treat' then v_d->'treat'->>'type' else v_d->'main'->>'type' end,
             'name', case when m.kind = 'treat' then v_d->'treat'->>'name' else v_d->'main'->>'name' end,
             'brand', case when m.kind = 'treat' then v_d->'treat'->>'brand' else v_d->'main'->>'brand' end,
             'amount', case when m.kind = 'treat' then (v_d->'treat'->>'amt')::numeric else (v_d->'main'->>'amt')::numeric end,
             'unit', 'g',
             'ingredients', case when m.kind = 'treat' then v_d->'treat'->>'ing' else v_d->'main'->>'ing' end,
             'note', '', 'reaction', '[]'::jsonb,
             'risk', case when m.kind = 'treat' then (v_d->'treat'->>'risk')::int else (v_d->'main'->>'risk')::int end) order by m.ts), '[]'::jsonb)
      into v_logs
      from (
        select 'm'||d||'-'||s tag, 'main' kind,
               ((v_today - d)::timestamp + make_interval(hours => case when s = 0 then 8 else 19 end, mins => pg_temp.dm_h(v_k||'m'||d||s)%25)) at time zone 'Asia/Seoul' ts
          from generate_series(0, 20) d, generate_series(0, 1) s
        union all
        select 'o'||d, 'main', ((v_today - d)::timestamp + make_interval(hours => 19, mins => pg_temp.dm_h(v_k||'o'||d)%25)) at time zone 'Asia/Seoul'
          from generate_series(24, 176, 4) d
        union all
        select 't'||d, 'treat', ((v_today - d)::timestamp + make_interval(hours => 15, mins => 30)) at time zone 'Asia/Seoul'
          from generate_series(0, 20) d where d%3 = 1
      ) m;
    -- 알러지 의심(반응 기록) 2건
    v_logs := v_logs || (
      select coalesce(jsonb_agg(jsonb_build_object('id', v_k||'-fs'||o, 'ts', pg_temp.dm_iso(((v_today - (e::text)::int)::timestamp + make_interval(hours => 15, mins => 10)) at time zone 'Asia/Seoul'),
             'type', '간식', 'name', v_d->'sus'->>'name', 'brand', v_d->'sus'->>'brand', 'amount', 12, 'unit', 'g',
             'ingredients', v_d->'sus'->>'ing', 'note', v_d->'sus'->>'note', 'reaction', v_d->'sus'->'react',
             'risk', (v_d->'sus'->>'risk')::int)), '[]'::jsonb)
        from jsonb_array_elements(v_d->'sus'->'offs') with ordinality t(e, o));

    -- 외부 활동
    select coalesce(jsonb_agg(jsonb_build_object('id', v_k||'-a'||o, 'ts', pg_temp.dm_iso(((v_today - (e->>0)::int)::timestamp + make_interval(hours => 11)) at time zone 'Asia/Seoul'),
             'type', e->>1, 'title', e->>2, 'place', e->>3, 'durationMin', (e->>4)::int, 'note', e->>5, 'by', '나') order by (e->>0)::int desc), '[]'::jsonb)
      into v_acts from jsonb_array_elements(v_d->'acts') with ordinality t(e, o);

    -- 대변(최근 2주 하루 2회 + 눈에 띄는 변화)
    select coalesce(jsonb_agg(jsonb_build_object('id', v_k||'-s'||x.tag, 'ts', pg_temp.dm_iso(x.ts), 'shape', x.shape, 'color', x.color,
             'mucus', false, 'blood', false, 'straining', false, 'diarrhea', x.dia, 'photo', '', 'memo', x.memo, 'walkId', '', 'by', '나') order by x.ts), '[]'::jsonb)
      into v_poops
      from (
        select d||'-'||s tag, case when pg_temp.dm_h(v_k||'p'||d||s)%7 = 0 then 3 when pg_temp.dm_h(v_k||'p'||d||s)%11 = 0 then 5 else 4 end shape,
               '갈색(정상)' color, false dia, '' memo,
               ((v_today - d)::timestamp + make_interval(hours => case when s = 0 then 8 else 19 end, mins => 30 + pg_temp.dm_h(v_k||'pm'||d||s)%20)) at time zone 'Asia/Seoul' ts
          from generate_series(0, 13) d, generate_series(0, 1) s
        union all
        select 'b'||o, (e->>1)::int, e->>2, (e->>3)::boolean, e->>4,
               ((v_today - (e->>0)::int)::timestamp + make_interval(hours => 21)) at time zone 'Asia/Seoul'
          from jsonb_array_elements(v_d->'bad_poop') with ordinality t(e, o)
      ) x;

    -- 소변(최근 10일 하루 3회 + 눈에 띄는 변화)
    select coalesce(jsonb_agg(jsonb_build_object('id', v_k||'-u'||x.tag, 'ts', pg_temp.dm_iso(x.ts), 'color', x.color, 'status', x.status,
             'amount', '', 'discomfort', x.dis, 'memo', x.memo, 'walkId', '', 'by', '나') order by x.ts), '[]'::jsonb)
      into v_pees
      from (
        select d||'-'||s tag, case when pg_temp.dm_h(v_k||'u'||d||s)%3 = 0 then '옅은 노란색' else '일반적인 노란색' end color,
               '정상적으로 배뇨' status, false dis, '' memo,
               ((v_today - d)::timestamp + make_interval(hours => case s when 0 then 7 when 1 then 13 else 20 end, mins => 10 + pg_temp.dm_h(v_k||'um'||d||s)%40)) at time zone 'Asia/Seoul' ts
          from generate_series(0, 9) d, generate_series(0, 2) s
        union all
        select 'b'||o, e->>1, e->>2, (e->>3)::boolean, e->>4,
               ((v_today - (e->>0)::int)::timestamp + make_interval(hours => 10)) at time zone 'Asia/Seoul'
          from jsonb_array_elements(v_d->'bad_pee') with ordinality t(e, o)
      ) x;

    -- pH 검사(고양이만)
    select coalesce(jsonb_agg(jsonb_build_object('id', v_k||'-t'||o, 'ts', pg_temp.dm_iso(((v_today - (e->>0)::int)::timestamp + make_interval(hours => 9)) at time zone 'Asia/Seoul'),
             'ph', (e->>1)::numeric, 'method', e->>2, 'kit', '', 'memo', '', 'by', '나')), '[]'::jsonb)
      into v_utests from jsonb_array_elements(v_d->'utests') with ordinality t(e, o);

    -- 예방접종(이력 + 다가오는 일정 + 일부는 지남)
    select coalesce(jsonb_agg(jsonb_build_object('id', v_k||'-v'||o, 'key', e->>0, 'name', e->>1, 'date', (v_today - (e->>2)::int)::text,
             'months', (e->>3)::int, 'nextDue', (((v_today - (e->>2)::int) + ((e->>3)::int * interval '1 month'))::date)::text,
             'hospital', v_d->>'hosp', 'vet', '', 'dose', (e->>4)::int, 'note', e->>5, 'by', '나', 'photo', '') order by (e->>2)::int desc), '[]'::jsonb)
      into v_vax from jsonb_array_elements(v_d->'vax') with ordinality t(e, o);

    -- 내원 기록
    select coalesce(jsonb_agg(jsonb_build_object('id', v_k||'-h'||o, 'date', (v_today - (e->>0)::int)::text, 'hospital', v_d->>'hosp',
             'reason', e->>1, 'diagnosis', e->>2, 'cost', (e->>3)::int, 'note', e->>4) order by (e->>0)::int desc), '[]'::jsonb)
      into v_visits from jsonb_array_elements(v_d->'visits') with ordinality t(e, o);

    -- 성분 스캔 기록
    select coalesce(jsonb_agg(jsonb_build_object('id', v_k||'-c'||o, 'ts', pg_temp.dm_iso(((v_today - (e->>0)::int)::timestamp + make_interval(hours => 14)) at time zone 'Asia/Seoul'),
             'pct', (e->>1)::int, 'hits', (e->>2)::int, 'title', e->>3, 'text', e->>4)), '[]'::jsonb)
      into v_scans from jsonb_array_elements(v_d->'scans') with ordinality t(e, o);

    -- 행동(가려움·구토 등) 기록
    select coalesce(jsonb_agg(jsonb_build_object('id', v_k||'-b'||o, 'ts', pg_temp.dm_iso(((v_today - (e->>0)::int)::timestamp + make_interval(hours => (e->>1)::int)) at time zone 'Asia/Seoul'),
             'kind', e->>2, 'parts', e->3, 'level', e->>4, 'note', e->>5, 'by', '나')), '[]'::jsonb)
      into v_beh from jsonb_array_elements(v_d->'beh') with ordinality t(e, o);

    -- 음수량(최근 10일 하루 3회)
    select coalesce(jsonb_agg(jsonb_build_object('id', v_k||'-d'||x.d||'-'||x.s,
             'ts', pg_temp.dm_iso(((v_today - x.d)::timestamp + make_interval(hours => case x.s when 0 then 9 when 1 then 15 else 21 end, mins => 5)) at time zone 'Asia/Seoul'),
             'ml', (v_d->>'water')::int + (pg_temp.dm_h(v_k||'wt'||x.d||x.s)%7 - 3) * ((v_d->>'water')::int / 14),
             'method', v_d->>'wmethod', 'memo', '')), '[]'::jsonb)
      into v_waters from (select d, s from generate_series(0, 9) d, generate_series(0, 2) s) x;

    -- 오늘의 케어 체크(최근 14일)
    select coalesce(jsonb_object_agg(q.dk, q.items), '{}'::jsonb)
      into v_care
      from (select (v_today - d)::text dk,
                   (select jsonb_object_agg(ck, pg_temp.dm_h(v_k||(v_today - d)::text||ck)%100 < case when d = 0 then 50 else 80 end)
                      from jsonb_array_elements_text(v_care_keys) ck) items
              from generate_series(0, 13) d) q;

    -- ---------- (A) 화면이 읽는 곳: user_state.payload 에 병합(이미 있는 데모 동물은 건너뜀) ----------
    if not exists (select 1 from jsonb_array_elements(v_pets) pe where pe->>'id' = v_k) then
      v_pet := jsonb_build_object('id', v_k, 'name', v_d->>'name', 'species', v_d->>'species', 'breed', v_d->>'breed',
                 'birth', v_birth::text, 'weight', (v_d->>'weight')::numeric, 'targetWeight', (v_d->>'target')::numeric,
                 'sex', v_d->>'sex', 'neutered', true, 'neuteredAt', (v_today - (v_d->>'neutered_off')::int)::text,
                 'allergies', v_d->'allergies', 'custom', '[]'::jsonb, 'conditions', v_d->'conditions', 'careOff', '[]'::jsonb,
                 'walkSpeed', v_speed, 'allergyPct', v_d->'pct');
      v_bucket := jsonb_build_object('logs', v_logs, 'walks', v_walks, 'acts', v_acts, 'poops', v_poops, 'pees', v_pees, 'utests', v_utests,
                 'vax', v_vax, 'weights', v_w, 'posts', '[]'::jsonb, 'members', '[]'::jsonb, 'checks', '{}'::jsonb, 'care', v_care,
                 'scans', v_scans, 'visits', v_visits, 'waters', v_waters, 'behaviors', v_beh);
      v_pets  := v_pets || jsonb_build_array(v_pet);
      v_store := jsonb_set(v_store, array[v_k], v_bucket || jsonb_build_object('onboarded', true));
      if v_fresh then
        -- 저장된 동물이 하나도 없던 계정: 첫 데모 동물을 현재 프로필로(최상위 배열 = 현재 프로필의 기록)
        v_p := v_p || v_bucket || jsonb_build_object('activePetId', v_k, 'pet', v_pet, 'onboarded', true);
        if jsonb_typeof(v_p->'user') <> 'object' or v_p->'user' is null then v_p := v_p || jsonb_build_object('user', jsonb_build_object('name', '나')); end if;
        if jsonb_typeof(v_p->'prefs') <> 'object' or v_p->'prefs' is null then
          v_p := v_p || jsonb_build_object('prefs', jsonb_build_object('shareLive', true, 'shareAlert', true, 'alertOn', true, 'weeklyReport', true, 'communityPublic', true));
        end if;
        v_fresh := false;
      end if;
    end if;

    -- ---------- (B) 관계 테이블(같은 내용, 고정 id·충돌 시 건너뜀) ----------
    insert into moapet.pets (id, owner_id, name, species, breed, birth, sex, neutered, weight, target_weight, allergies, custom_allergies, conditions, care_off)
    values (v_pid, v_uid, v_d->>'name', v_d->>'species', v_d->>'breed', v_birth, v_d->>'sex', true,
            (v_d->>'weight')::numeric, (v_d->>'target')::numeric,
            array(select jsonb_array_elements_text(v_d->'allergies')), '{}', array(select jsonb_array_elements_text(v_d->'conditions')), '{}')
    on conflict (id) do nothing;

    insert into moapet.weights (id, pet_id, user_id, measured_on, kg, bcs, memo)
    select pg_temp.dm_id(v_uid, e->>'id'), v_pid, v_uid, (e->>'date')::date, (e->>'kg')::numeric, (e->>'bcs')::int, nullif(e->>'memo', '')
      from jsonb_array_elements(v_w) t(e) on conflict (id) do nothing;

    insert into moapet.walks (id, pet_id, user_id, start_at, end_at, duration_min, distance_km, place, intensity, note)
    select pg_temp.dm_id(v_uid, e->>'id'), v_pid, v_uid, (e->>'start')::timestamptz, (e->>'end')::timestamptz,
           (e->>'durationMin')::int, (e->>'distanceKm')::numeric, e->>'place', e->>'intensity', nullif(e->>'note', '')
      from jsonb_array_elements(v_walks) t(e) on conflict (id) do nothing;

    insert into moapet.feed_logs (id, pet_id, user_id, ts, type, name, brand, amount, unit, ingredients, reaction, note, risk)
    select pg_temp.dm_id(v_uid, e->>'id'), v_pid, v_uid, (e->>'ts')::timestamptz, e->>'type', e->>'name', e->>'brand',
           (e->>'amount')::numeric, e->>'unit', e->>'ingredients', array(select jsonb_array_elements_text(e->'reaction')),
           nullif(e->>'note', ''), (e->>'risk')::int
      from jsonb_array_elements(v_logs) t(e) on conflict (id) do nothing;

    insert into moapet.activities (id, pet_id, user_id, ts, type, title, place, duration_min, note)
    select pg_temp.dm_id(v_uid, e->>'id'), v_pid, v_uid, (e->>'ts')::timestamptz, e->>'type', e->>'title', e->>'place',
           (e->>'durationMin')::int, nullif(e->>'note', '')
      from jsonb_array_elements(v_acts) t(e) on conflict (id) do nothing;

    insert into moapet.vaccinations (id, pet_id, user_id, vaccine_key, name, vaccinated_on, next_due, months, dose, hospital, vet, note)
    select pg_temp.dm_id(v_uid, e->>'id'), v_pid, v_uid, e->>'key', e->>'name', (e->>'date')::date, (e->>'nextDue')::date,
           (e->>'months')::int, (e->>'dose')::int, e->>'hospital', '', nullif(e->>'note', '')
      from jsonb_array_elements(v_vax) t(e) on conflict (id) do nothing;

    insert into moapet.ingredient_scans (id, pet_id, user_id, input_text, risk_pct, hits, created_at)
    select pg_temp.dm_id(v_uid, e->>'id'), v_pid, v_uid, e->>'text', (e->>'pct')::int,
           jsonb_build_array(jsonb_build_object('label', e->>'title', 'count', (e->>'hits')::int)), (e->>'ts')::timestamptz
      from jsonb_array_elements(v_scans) t(e) on conflict (id) do nothing;

    insert into moapet.care_checks (pet_id, check_date, item_key, done, user_id)
    select v_pid, dk.key::date, ik.key, ik.value::boolean, v_uid
      from jsonb_each(v_care) dk, jsonb_each_text(dk.value) ik
    on conflict (pet_id, check_date, item_key) do nothing;
  end loop;

  -- ---------- payload 저장(upsert) ----------
  v_p := jsonb_set(v_p, '{pets}', v_pets);
  v_p := jsonb_set(v_p, '{store}', v_store);
  insert into moapet.user_state (user_id, payload, updated_at) values (v_uid, v_p, now())
  on conflict (user_id) do update set payload = excluded.payload, updated_at = now();

  -- ---------- 위 삽입이 만든 "자동 알림"(산책·급여·체중 등) 제거: 데모가 알림함을 어지럽히지 않게 ----------
  begin
    delete from public.livera_notifications n
     where n.user_id = v_uid and n.event_id like 'moapet:%'
       and right(n.event_id, 36) ~ '^[0-9a-f-]{36}$'
       and right(n.event_id, 36)::uuid in (
         select id from moapet.pets where owner_id = v_uid and id = any(array(select pg_temp.dm_id(v_uid, x->>'key') from jsonb_array_elements(v_defs) x))
         union all select w.id from moapet.walks w where w.user_id = v_uid and w.pet_id = any(array(select pg_temp.dm_id(v_uid, x->>'key') from jsonb_array_elements(v_defs) x))
         union all select f.id from moapet.feed_logs f where f.user_id = v_uid and f.pet_id = any(array(select pg_temp.dm_id(v_uid, x->>'key') from jsonb_array_elements(v_defs) x))
         union all select g.id from moapet.weights g where g.user_id = v_uid and g.pet_id = any(array(select pg_temp.dm_id(v_uid, x->>'key') from jsonb_array_elements(v_defs) x))
         union all select v.id from moapet.vaccinations v where v.user_id = v_uid and v.pet_id = any(array(select pg_temp.dm_id(v_uid, x->>'key') from jsonb_array_elements(v_defs) x)));
  exception when others then null;
  end;
  raise notice '[Pet 데모] 반려동물 3마리 + 기록을 추가했습니다(이미 있던 데모 동물은 건너뜀). 앱을 새로고침하세요.';
end
$demo_pet$;
$ds_src$
    when 'seed_cv' then $ds_src$
do $demo_cv$
declare
  u   uuid := (select id from _demo_target);
  base_pos int;
  n_sec int; n_item int;
begin
  if u is null then raise exception '_demo_target 이 비어 있습니다. demo/00-header.sql 을 먼저 실행하세요.'; end if;
  if to_regclass('resume_archive.profile') is null then raise exception 'resume_archive 스키마(CV)가 없습니다.'; end if;

  -- 1) 프로필: 없으면 앱(ensure_profile)과 같은 방식으로 생성. 이미 내용이 있으면 건드리지 않음(비어 있을 때만 채움)
  insert into resume_archive.profile (owner_id, full_name) values (u, '') on conflict (owner_id) do nothing;
  update resume_archive.profile set
    full_name = '홍길동',
    role      = '백엔드·데이터 엔지니어 (체험용 가짜 프로필)',
    summary   = '7년차 백엔드·데이터 엔지니어 홍길동입니다. 결제·물류 도메인에서 일일 1,200만 건 규모의 이벤트 파이프라인을 설계·운영했고, 조회 지연을 평균 38% 줄였습니다. 작게 쪼개 빠르게 배포하고, 숫자로 검증하는 방식을 좋아합니다.' || E'\n' || '※ 이 화면의 모든 내용은 체험용 가짜 데이터입니다.',
    email     = 'hong.demo@example.com',
    phone     = '010-0000-0000',
    location  = '서울 (체험용)',
    links     = '[{"label":"GitHub","url":"https://example.com/hong-gildong"},{"label":"기술 블로그","url":"https://example.com/blog/hong"},{"label":"LinkedIn","url":"https://example.com/in/hong-gildong"}]'::jsonb,
    en        = '{"role":"Backend & Data Engineer (demo profile)","summary":"Backend and data engineer with 7 years of experience. Designed and operated an event pipeline handling 12M events/day in payments and logistics, cutting average query latency by 38%. I ship in small increments and validate with numbers. All content here is fake demo data.","location":"Seoul (demo)","full_name":"Gildong Hong"}'::jsonb
  where owner_id = u and coalesce(full_name,'') = '' and coalesce(role,'') = '' and coalesce(summary,'') = '';
  if not found then raise notice '프로필에 이미 내용이 있어 그대로 둡니다(섹션·항목만 추가).'; end if;

  select coalesce(max(position) + 1, 0) into base_pos from resume_archive.sections where owner_id = u;

  -- 2) 섹션 (id = de30de30 + md5(계정+키) → 결정적·계정별 유일)
  insert into resume_archive.sections (id, owner_id, title, kind, description, position, visible, en)
  select ('de30de30' || substr(md5(u::text || 'sec:' || k), 9, 24))::uuid, u, t, kd, ds, base_pos + p, true, e::jsonb
  from (values
    ('career','경력', 'timeline', '최근 경력부터 표시합니다.', 0, '{"title":"Experience","description":"Most recent first."}'),
    ('proj',  '프로젝트', 'grid', '성과 수치가 있는 대표 프로젝트입니다.', 1, '{"title":"Projects","description":"Selected projects with measurable results."}'),
    ('edu',   '학력', 'timeline', '', 2, '{"title":"Education"}'),
    ('cert',  '자격증', 'timeline', '', 3, '{"title":"Certifications"}'),
    ('award', '수상', 'timeline', '', 4, '{"title":"Awards"}'),
    ('skill', '기술 스택', 'grid', '', 5, '{"title":"Skills"}'),
    ('act',   '대외 활동', 'timeline', '', 6, '{"title":"Activities"}')
  ) as s(k, t, kd, ds, p, e)
  on conflict (id) do nothing;
  get diagnostics n_sec = row_count;

  -- 3) 항목
  with d(sk, ik, pos, title, org, role, period, descr, tags, link, link_label, hl, rel, en) as (values
    -- 경력
    ('career','c1',0,'시니어 백엔드 엔지니어','가나다페이 (가상)','결제플랫폼팀 리드','2023.03 ~ 현재',
     '결제 승인·정산 플랫폼을 리드하며 이벤트 기반 구조로 전환했습니다.',
     '{Kotlin,Kafka,PostgreSQL,AWS}','https://example.com/company/ganadapay','회사 소개',
     '{"일일 결제 이벤트 1,200만 건 처리 파이프라인 설계·운영","정산 배치 소요 시간 4시간 → 55분 (-77%)","팀 6명 리드, 온콜 인수인계 문서화로 야간 호출 월 9건 → 3건"}','{p1,p2}',
     '{"title":"Senior Backend Engineer","org":"GanadaPay (fictional)","role":"Payments Platform Lead","description":"Led the payment authorization and settlement platform, migrating it to an event-driven architecture.","link_label":"Company","highlights":["Designed and operated a pipeline for 12M payment events/day","Cut settlement batch time from 4h to 55min (-77%)","Led a team of 6; reduced night-time pages from 9 to 3 per month"]}'),
    ('career','c2',1,'백엔드 엔지니어','라마물류 (가상)','주문·배송 도메인','2020.07 ~ 2023.02',
     '주문·배송 추적 API와 재고 동기화 서비스를 개발했습니다.',
     '{Java,Spring,Redis,MySQL}','','',
     '{"배송 조회 API p95 응답 820ms → 210ms (-74%)","재고 불일치 건수 월 340건 → 12건","MSA 전환 시 무중단 이관 3회 수행"}','{p3}',
     '{"title":"Backend Engineer","org":"RamaLogistics (fictional)","role":"Order & Delivery domain","description":"Built order/delivery tracking APIs and an inventory sync service.","highlights":["Delivery tracking API p95 latency 820ms -> 210ms (-74%)","Inventory mismatches 340 -> 12 per month","Performed 3 zero-downtime migrations during microservice split"]}'),
    ('career','c3',2,'주니어 개발자','바사소프트 (가상)','SI 사업부','2018.09 ~ 2020.06',
     '공공·금융 SI 프로젝트에서 업무 시스템 화면과 API를 개발했습니다.',
     '{Java,Oracle,JSP}','','',
     '{"고객사 3곳 시스템 구축 참여, 무사고 오픈","월말 정산 쿼리 튜닝으로 실행 시간 18분 → 2분"}','{}',
     '{"title":"Junior Developer","org":"BasaSoft (fictional)","role":"SI Division","description":"Developed business system screens and APIs for public-sector and finance SI projects.","highlights":["Joined 3 client system builds, all launched incident-free","Tuned month-end settlement query from 18min to 2min"]}'),
    ('career','c4',3,'개발 인턴','사아테크 (가상)','플랫폼팀','2018.01 ~ 2018.06',
     '사내 관리자 도구의 통계 화면을 개발했습니다.','{JavaScript,Node.js}','','',
     '{"통계 대시보드 6종 구현, 운영팀 주간 리포트 작업 시간 -60%"}','{}',
     '{"title":"Development Intern","org":"SaaTech (fictional)","role":"Platform team","description":"Built statistics screens for an internal admin tool.","highlights":["Delivered 6 dashboards; cut ops weekly report effort by 60%"]}'),
    ('career','c5',4,'프리랜서 개발 (사이드)','개인 사업 (가상)','1인 개발','2021.01 ~ 2022.12',
     '소상공인 예약·재고 관리 웹앱을 퇴근 후 개발·운영했습니다.','{React,Supabase}','https://example.com/sideproject','데모 보기',
     '{"유료 매장 14곳 확보, 월 반복 매출 98만 원","이탈률 월 6.2% → 3.1%"}','{}',
     '{"title":"Freelance (side)","org":"Personal business (fictional)","role":"Solo developer","description":"Built and ran a reservation/inventory web app for small shops after work.","link_label":"View demo","highlights":["14 paying shops, MRR KRW 980K","Monthly churn 6.2% -> 3.1%"]}'),
    -- 프로젝트
    ('proj','p1',0,'실시간 결제 이벤트 파이프라인','가나다페이 (가상)','설계·구현','2023.05 ~ 2024.02',
     'Kafka 기반 이벤트 소싱 구조로 결제 상태 변화를 실시간 집계하고, 장애 시 재처리를 자동화했습니다.',
     '{Kafka,Kotlin,Flink}','https://example.com/projects/pipeline','사례 읽기',
     '{"처리량 일 1,200만 건, 지연 p99 1.8초","재처리 자동화로 수동 복구 월 14시간 → 0"}','{c1}',
     '{"title":"Real-time Payment Event Pipeline","org":"GanadaPay (fictional)","role":"Design & implementation","description":"Aggregated payment state changes in real time with Kafka-based event sourcing and automated reprocessing on failure.","link_label":"Read case","highlights":["12M events/day, p99 latency 1.8s","Manual recovery 14h/month -> 0 via automated reprocessing"]}'),
    ('proj','p2',1,'정산 배치 고도화','가나다페이 (가상)','리드','2024.03 ~ 2024.08',
     '단일 배치를 파티션 병렬 구조로 바꿔 정산 시간을 대폭 줄였습니다.','{Spring Batch,PostgreSQL}','','',
     '{"소요 시간 4시간 → 55분","정산 오류 건수 -92%"}','{c1}',
     '{"title":"Settlement Batch Overhaul","org":"GanadaPay (fictional)","role":"Lead","description":"Replaced a monolithic batch with a partitioned parallel design, drastically reducing run time.","highlights":["Run time 4h -> 55min","Settlement errors -92%"]}'),
    ('proj','p3',2,'배송 추적 API 재설계','라마물류 (가상)','백엔드 담당','2021.06 ~ 2021.11',
     '캐시 계층과 읽기 전용 모델을 도입해 조회 성능을 개선했습니다.','{Java,Redis,Elasticsearch}','','',
     '{"p95 820ms → 210ms","피크 시간 서버 비용 -31%"}','{c2}',
     '{"title":"Delivery Tracking API Redesign","org":"RamaLogistics (fictional)","role":"Backend","description":"Improved read performance with a cache layer and read-only models.","highlights":["p95 820ms -> 210ms","Peak-hour server cost -31%"]}'),
    ('proj','p4',3,'소상공인 예약·재고 앱','개인 사업 (가상)','기획·개발·운영','2021.01 ~ 2022.12',
     '예약 캘린더, 재고 알림, 월간 매출 리포트를 제공하는 웹앱입니다.','{React,Supabase,Stripe}','https://example.com/sideproject','서비스 보기',
     '{"유료 매장 14곳","주간 활성 사용자 210명"}','{c5}',
     '{"title":"Reservation & Inventory App for Small Shops","org":"Personal business (fictional)","role":"Planning, development, operations","description":"A web app offering a booking calendar, stock alerts, and monthly sales reports.","link_label":"View service","highlights":["14 paying shops","210 weekly active users"]}'),
    ('proj','p5',4,'사내 데이터 카탈로그','가나다페이 (가상)','공동 개발','2024.09 ~ 2025.03',
     '테이블·컬럼 설명과 소유자를 검색할 수 있는 카탈로그를 만들었습니다.','{Python,OpenSearch,dbt}','','',
     '{"데이터 문의 슬랙 건수 주 60건 → 22건","핵심 테이블 설명 커버리지 31% → 88%"}','{}',
     '{"title":"Internal Data Catalog","org":"GanadaPay (fictional)","role":"Co-developer","description":"Built a searchable catalog of tables, columns, and owners.","highlights":["Data questions in Slack 60 -> 22 per week","Core table documentation coverage 31% -> 88%"]}'),
    ('proj','p6',5,'오픈소스 CSV 검증 도구','개인 (가상)','메인테이너','2022.04 ~ 현재',
     '대용량 CSV를 스키마 규칙으로 검증하는 CLI 도구입니다.','{Go,CLI,OSS}','https://example.com/hong-gildong/csvcheck','저장소',
     '{"GitHub 스타 1,400개(가상)","1GB 파일 검증 9초"}','{}',
     '{"title":"Open-source CSV Validator","org":"Personal (fictional)","role":"Maintainer","description":"A CLI that validates large CSV files against schema rules.","link_label":"Repository","highlights":["1,400 GitHub stars (fictional)","Validates a 1GB file in 9s"]}'),
    -- 학력
    ('edu','e1',0,'컴퓨터공학 전공','가상대학교','학사 · 졸업','2012.03 ~ 2018.02',
     '컴퓨터공학 전공. 학점 3.8 / 4.5. 데이터베이스 연구실 학부 연구생.','{컴퓨터공학,데이터베이스}','','',
     '{"졸업 프로젝트 최우수상","학부 연구생 2년(DB 인덱스 연구)"}','{}',
     '{"title":"B.S. in Computer Science","org":"Gasang University (fictional)","role":"Bachelor''s · Graduated","description":"Computer Science. GPA 3.8 / 4.5. Undergraduate researcher in a database lab.","highlights":["Best capstone project award","2 years as undergraduate researcher (DB indexing)"]}'),
    ('edu','e2',1,'데이터 엔지니어링 부트캠프','가상 아카데미','수료','2018.03 ~ 2018.08',
     '데이터 파이프라인·SQL 집중 과정 (총 480시간).','{SQL,Airflow,Spark}','','',
     '{"최종 프로젝트 팀 1위 / 18팀"}','{}',
     '{"title":"Data Engineering Bootcamp","org":"Gasang Academy (fictional)","role":"Completed","description":"Intensive data pipeline and SQL course (480 hours total).","highlights":["1st place in final project among 18 teams"]}'),
    -- 자격증
    ('cert','q1',0,'정보처리기사','한국산업인력공단 (가상 표기)','','2017.11',
     '국가기술자격 (체험용 가짜 표기).','{국가기술자격}','','','{}','{}',
     '{"title":"Engineer Information Processing","org":"HRD Korea (fictional)","description":"National technical qualification (fake demo entry)."}'),
    ('cert','q2',1,'AWS Certified Solutions Architect – Associate','Amazon Web Services (가상 표기)','','2022.05',
     '클라우드 아키텍처 설계 자격 (체험용 가짜 표기).','{AWS,Cloud}','https://example.com/cert/aws','인증 확인',
     '{}','{}',
     '{"title":"AWS Certified Solutions Architect – Associate","org":"Amazon Web Services (fictional entry)","description":"Cloud architecture certification (fake demo entry).","link_label":"Verify"}'),
    ('cert','q3',2,'SQLD (SQL 개발자)','한국데이터산업진흥원 (가상 표기)','','2018.06',
     '데이터 모델링·SQL 활용 자격 (체험용 가짜 표기).','{SQL}','','','{}','{}',
     '{"title":"SQL Developer (SQLD)","org":"KDATA (fictional entry)","description":"Data modeling and SQL qualification (fake demo entry)."}'),
    ('cert','q4',3,'OPIc IH · TOEIC 930','가상평가원','','2019.10',
     '영어 회화 IH, 토익 930점 (체험용 가짜 점수).','{English}','','','{}','{}',
     '{"title":"OPIc IH · TOEIC 930","org":"Gasang Testing Org (fictional)","description":"English speaking IH and TOEIC 930 (fake demo scores)."}'),
    -- 수상
    ('award','a1',0,'사내 올해의 엔지니어','가나다페이 (가상)','대상','2024.12',
     '결제 파이프라인 안정화 기여로 전사 1명 선정.','{수상}','','',
     '{"전사 인원 320명 중 1명"}','{c1,p1}',
     '{"title":"Engineer of the Year","org":"GanadaPay (fictional)","role":"Grand prize","description":"Selected as 1 of the company for stabilizing the payment pipeline.","highlights":["1 out of 320 employees"]}'),
    ('award','a2',1,'가상 해커톤 데이터 부문 최우수상','가상 개발자협회','최우수상','2021.10',
     '48시간 해커톤에서 물류 경로 최적화 서비스로 수상.','{해커톤,최적화}','','',
     '{"참가 64팀 중 1위","상금 300만 원(가상)"}','{}',
     '{"title":"Fictional Hackathon – Data Track Grand Prize","org":"Gasang Developers Association","role":"Grand prize","description":"Won with a delivery route optimization service in a 48-hour hackathon.","highlights":["1st among 64 teams","Prize KRW 3M (fictional)"]}'),
    ('award','a3',2,'졸업 프로젝트 최우수상','가상대학교','최우수상','2017.12',
     '학과 졸업 프로젝트 발표 최우수상.','{수상}','','','{}','{}',
     '{"title":"Best Capstone Project","org":"Gasang University (fictional)","role":"Best award","description":"Top award at the department capstone showcase."}'),
    -- 기술 스택 (grid)
    ('skill','s1',0,'언어','','주력','',
     'Kotlin · Java · Go · SQL · Python','{Kotlin,Java,Go,SQL,Python}','','','{"Kotlin·Java 6년차","Go는 CLI·도구 위주"}','{}',
     '{"title":"Languages","role":"Primary","description":"Kotlin, Java, Go, SQL, Python","highlights":["6 years of Kotlin/Java","Go mainly for CLI and tooling"]}'),
    ('skill','s2',1,'데이터 · 메시징','','주력','',
     'PostgreSQL · MySQL · Kafka · Redis · OpenSearch','{PostgreSQL,Kafka,Redis,OpenSearch}','','','{"일 1,200만 건 이벤트 운영 경험"}','{p1}',
     '{"title":"Data & Messaging","role":"Primary","description":"PostgreSQL, MySQL, Kafka, Redis, OpenSearch","highlights":["Operated 12M events/day"]}'),
    ('skill','s3',2,'클라우드 · 인프라','','실무','',
     'AWS (ECS, RDS, MSK) · Terraform · GitHub Actions','{AWS,Terraform,CI/CD}','','','{"배포 소요 40분 → 9분"}','{}',
     '{"title":"Cloud & Infrastructure","role":"Working","description":"AWS (ECS, RDS, MSK), Terraform, GitHub Actions","highlights":["Deploy time 40min -> 9min"]}'),
    ('skill','s4',3,'프론트엔드','','보조','',
     'React · TypeScript · 간단한 대시보드 제작','{React,TypeScript}','','','{}','{}',
     '{"title":"Frontend","role":"Supporting","description":"React, TypeScript, building simple dashboards"}'),
    -- 대외 활동
    ('act','x1',0,'데이터 엔지니어링 밋업 발표','가상 개발자 커뮤니티','발표자','2024.06',
     '"이벤트 재처리 설계" 주제로 발표 (참석 180명, 만족도 4.7/5).','{발표,Kafka}','https://example.com/talk/reprocessing','발표 자료',
     '{"참석 180명","만족도 4.7 / 5"}','{p1}',
     '{"title":"Data Engineering Meetup Talk","org":"Gasang Dev Community","role":"Speaker","description":"Talked about event reprocessing design (180 attendees, 4.7/5 satisfaction).","link_label":"Slides","highlights":["180 attendees","Satisfaction 4.7 / 5"]}'),
    ('act','x2',1,'신입 개발자 멘토링','가나다페이 (가상)','멘토','2023.04 ~ 현재',
     '신입 4명 온보딩 멘토링, 코드리뷰 가이드 문서 작성.','{멘토링,코드리뷰}','','',
     '{"멘티 4명 전원 3개월 내 단독 배포"}','{c1}',
     '{"title":"Junior Developer Mentoring","org":"GanadaPay (fictional)","role":"Mentor","description":"Mentored 4 new hires and wrote a code review guide.","highlights":["All 4 mentees shipped independently within 3 months"]}'),
    ('act','x3',2,'기술 블로그 운영','개인 (가상)','운영자','2019.03 ~ 현재',
     '데이터·백엔드 글 64편 게시, 누적 조회 18만 회(가상).','{블로그,글쓰기}','https://example.com/blog/hong','블로그 가기',
     '{"게시글 64편","누적 조회 18만 회(가상)"}','{}',
     '{"title":"Tech Blog","org":"Personal (fictional)","role":"Author","description":"64 posts on data and backend topics; 180K total views (fictional).","link_label":"Visit blog","highlights":["64 posts","180K views (fictional)"]}')
  )
  insert into resume_archive.items
    (id, owner_id, section_id, title, org, role, period, description, tags, link, link_label, highlights, related, en, position)
  select ('de30de30' || substr(md5(u::text || 'item:' || d.ik), 9, 24))::uuid, u,
         ('de30de30' || substr(md5(u::text || 'sec:' || d.sk), 9, 24))::uuid,
         d.title, d.org, d.role, d.period, d.descr, d.tags::text[], d.link, d.link_label, d.hl::text[],
         coalesce((select array_agg(('de30de30' || substr(md5(u::text || 'item:' || r), 9, 24))::uuid::text)
                     from unnest(d.rel::text[]) r), '{}'),
         d.en::jsonb, d.pos
  from d
  where exists (select 1 from resume_archive.sections s
                 where s.id = ('de30de30' || substr(md5(u::text || 'sec:' || d.sk), 9, 24))::uuid and s.owner_id = u)
  on conflict (id) do nothing;
  get diagnostics n_item = row_count;

  -- 4) 열람 코드 2개 (코드는 전역 유일 → 계정별 접미사)
  insert into resume_archive.access_codes (id, owner_id, code, label, expires_at, revoked, uses, last_used_at, created_at)
  select ('de30de30' || substr(md5(u::text || 'code:' || k), 9, 24))::uuid, u,
         'DEMO-' || upper(substr(md5(u::text), 1, 4)) || '-' || k, l, ex, rv, us, lu, now() - ago
  from (values
    ('A1', '체험 · 채용 담당자용 (30일)', now() + interval '30 days', false, 4, now() - interval '1 day',  interval '6 days'),
    ('B2', '체험 · 지난 헤드헌터용 (만료)', now() - interval '3 days',  false, 2, now() - interval '9 days', interval '20 days')
  ) as c(k, l, ex, rv, us, lu, ago)
  on conflict do nothing;

  -- 5) 열람 기록 (표식: user_agent = 'DEMO-DATA'; 이미 있으면 추가하지 않음)
  if not exists (select 1 from resume_archive.access_logs where owner_id = u and user_agent = 'DEMO-DATA')
     and exists (select 1 from resume_archive.access_codes where id = ('de30de30' || substr(md5(u::text || 'code:A1'), 9, 24))::uuid) then
    insert into resume_archive.access_logs (code, owner_id, user_agent, created_at)
    select 'DEMO-' || upper(substr(md5(u::text), 1, 4)) || '-' || k, u, 'DEMO-DATA', now() - ago
    from (values ('A1', interval '1 day'), ('A1', interval '2 days 3 hours'), ('A1', interval '4 days'), ('A1', interval '5 days 6 hours'),
                 ('B2', interval '9 days'), ('B2', interval '12 days 2 hours')) as l(k, ago);
  end if;

  -- 6) 추가 정보 요청 (대기 2 · 처리 1)
  insert into resume_archive.info_requests (id, owner_id, access_code, item_id, item_title, requester_email, message, status, created_at, resolved_at)
  select ('de30de30' || substr(md5(u::text || 'req:' || k), 9, 24))::uuid, u,
         'DEMO-' || upper(substr(md5(u::text), 1, 4)) || '-' || cd,
         ('de30de30' || substr(md5(u::text || 'item:' || ik), 9, 24))::uuid,
         it, em, msg, st, now() - ago, case when st = 'resolved' then now() - ago + interval '5 hours' end
  from (values
    ('r1', 'A1', 'p1', '실시간 결제 이벤트 파이프라인', 'recruiter.demo@example.com', '파이프라인에서 본인이 직접 담당한 범위와 팀 규모를 더 알고 싶습니다.', 'pending',  interval '1 day'),
    ('r2', 'A1', 'c2', '백엔드 엔지니어', 'hr.demo@example.com', '라마물류 재직 기간 중 재고 동기화 개선의 구체적 지표가 궁금합니다.', 'pending', interval '3 days'),
    ('r3', 'B2', 'a2', '가상 해커톤 데이터 부문 최우수상', 'headhunter.demo@example.com', '수상 당시 팀 구성과 사용 기술을 알려주실 수 있을까요?', 'resolved', interval '10 days')
  ) as q(k, cd, ik, it, em, msg, st, ago)
  on conflict (id) do nothing;

  raise notice '[DEMO CV] 새로 넣은 섹션 % · 항목 % (이미 있던 것은 건너뜀)', n_sec, n_item;
end
$demo_cv$;
$ds_src$
    when 'seed_workout' then $ds_src$
create or replace function pg_temp.wk_demo_id(p_kind int, p_n int, p_uid uuid) returns uuid
language sql immutable as $f$
  select ('de3000' || lpad(p_kind::text, 2, '0') || substr(md5(p_uid::text || ':' || p_kind || ':' || p_n), 1, 24))::uuid
$f$;

do $wk_demo$
declare
  v_uid   uuid := (select id from _demo_target);
  v_today date := (now() at time zone 'Asia/Seoul')::date;
  v_mon0  date;
  -- 종목: [부위, 종목명, 세트수, 시작 무게, 주당 증가, 무게 단위, 횟수(세트별), 쉬는 초]
  v_cat   jsonb := '{
    "A": [["가슴","벤치프레스",4,60,1.25,2.5,"10,9,8,8",90],["가슴","인클라인 덤벨 프레스",3,18,0.4,1,"12,10,10",75],["가슴","케이블 크로스오버",3,12,0.25,1,"15,13,12",60],["팔","트라이셉스 푸시다운",3,22.5,0.4,2.5,"12,12,10",60],["팔","덤벨 컬",3,10,0.2,1,"12,10,10",60]],
    "B": [["등","랫풀다운",4,45,0.9,2.5,"12,10,10,8",75],["등","바벨 로우",4,40,0.9,2.5,"10,10,8,8",90],["등","시티드 케이블 로우",3,40,0.7,2.5,"12,12,10",75],["어깨","덤벨 숄더 프레스",3,14,0.4,1,"10,10,8",75],["어깨","사이드 레터럴 레이즈",3,6,0.15,1,"15,14,12",45],["어깨","밴드 풀 어파트",3,0,0,1,"15,15,15",45]],
    "C": [["다리","스쿼트",4,70,1.5,2.5,"10,8,8,6",120],["다리","레그 프레스",3,120,2.5,5,"12,12,10",90],["다리","루마니안 데드리프트(다리)",3,60,1,2.5,"10,10,8",90],["다리","레그 익스텐션",3,40,0.7,2.5,"15,12,12",60],["복근","행잉 레그 레이즈",3,0,0,1,"12,12,10",45],["복근","짐볼 크런치",3,0,0,1,"20,18,15",45]]
  }'::jsonb;
  v_parts jsonb := '{"A":["가슴","팔"],"B":["등","어깨"],"C":["다리","복근"]}'::jsonb;
  v_notes text[] := array['컨디션이 좋아서 마지막 세트까지 깔끔하게 끝냄','펌핑이 잘 되는 날','오랜만에 무게를 올려 봄','자세에 집중해서 천천히 진행','운동 후 스트레칭 10분','퇴근하고 바로 와서 가볍게'];
  v_par   int[] := array[4,4,3,5,4,4,3,4,5, 4,3,4,5,4,4,3,5,4];
  v_ord   int[] := array[3,8,12,1,17,5,10,14,6,18,2,9,15,4,11,16,7,13];
  v_bf jsonb := '[["그릭요거트와 바나나",320,42,20,7,28,90,"manual",null],["계란 2개와 통밀 토스트",340,28,19,16,4,420,"manual",null],["오트밀과 블루베리",300,48,11,7,12,80,"manual",null],["닭가슴살 샐러드",280,14,34,9,6,520,"photo","드레싱 1스푼 기준으로 추정"]]';
  v_lu jsonb := '[["닭가슴살 현미 도시락",620,78,45,14,5,780,"manual",null],["제육볶음 백반",780,95,34,28,12,1650,"photo","밥 1공기와 반찬 3가지 기준으로 추정"],["비빔밥",640,102,22,16,9,1100,"photo","고추장 1스푼 기준으로 추정"],["연어 포케",560,58,32,22,10,900,"photo","1인분 기준으로 추정"],["소고기 샤브샤브(칼국수 포함)",690,72,42,20,6,1300,"manual",null]]';
  v_di jsonb := '[["닭가슴살 스테이크와 고구마",520,52,46,12,11,640,"manual",null],["두부 샐러드와 현미밥",480,60,28,13,7,560,"manual",null],["삼겹살 구이와 쌈 채소",820,18,38,64,3,980,"photo","삼겹살 200g 기준으로 추정"],["소고기 미역국과 밥",560,70,30,16,3,1250,"manual",null],["연어 스테이크와 구운 채소",540,22,42,30,8,520,"manual",null]]';
  v_sn jsonb := '[["사과 1개",95,25,0.5,0.3,19,2,"manual",null],["아몬드 한 줌",165,6,6,14,1,0,"manual",null],["바나나 1개",105,27,1.3,0.4,14,1,"manual",null],["단백질바",200,22,20,7,3,150,"label",null]]';
  v_dl jsonb := '[["치킨 반 마리(배달)",900,45,70,48,4,2100,"receipt","배달 주문 내역으로 예상"],["페퍼로니 피자 2조각(배달)",620,70,26,26,6,1300,"receipt","배달 주문 내역으로 예상"],["마라탕(배달)",850,65,38,46,8,3200,"receipt","배달 주문 내역으로 예상"]]';
  v_e jsonb; v_m jsonb; v_arr text[]; v_key text;
  w int; g int; k int; i int; hh int; h int; sn int; pn int; ln int;
  d date; v_start timestamptz; v_t timestamptz; v_dur int;
  v_wt numeric; v_step numeric; v_r int; v_act int; v_rest int; v_n int;
  v_km numeric; v_sec int; v_over int; v_score int; v_putt int; v_tot int; v_ptot int; v_lsec int; v_lsum int;
  v_w numeric; v_pct numeric; v_mus numeric; v_fat numeric; v_noise numeric;
  v_flow uuid := pg_temp.wk_demo_id(4, 1, (select id from _demo_target));
  c_sess int := 0; c_set int := 0; c_body int := 0; c_meal int := 0;
begin
  if v_uid is null then raise exception '_demo_target 이 비어 있습니다. 00-header.sql 을 먼저 실행하세요.'; end if;
  v_mon0 := v_today - (extract(isodow from v_today)::int - 1) - 7 * 15;

  -- 1) 프로필(이미 있으면 건너뜀 — 실제 입력값을 덮어쓰지 않음) · 가짜 값 / 표시: consent_at = 2000-01-01
  insert into public.wk_profile(user_id, sex, height_cm, weight_kg, birth_year, consent_at, updated_at)
  values (v_uid, 'male', 175.0, 76.0, 1992, timestamptz '2000-01-01 00:00:00+00', timestamptz '2000-01-01 00:00:00+00')
  on conflict do nothing;

  -- 2) 요일별 루틴(이미 있으면 건너뜀) · 표시: split 항목의 "demo": true
  insert into public.wk_plans(user_id, days_per_week, split)
  values (v_uid, 4, '[{"day":"mon","parts":["가슴","팔"],"on":true,"demo":true},{"day":"wed","parts":["등","어깨"],"on":true,"demo":true},{"day":"fri","parts":["다리","복근"],"on":true,"demo":true},{"day":"sat","parts":["유산소"],"on":true,"demo":true}]'::jsonb)
  on conflict do nothing;

  -- 3) 직접 추가한 종목 2개 · 내가 만든 기록 방식 1개(골프 18홀)
  insert into public.wk_custom_exercises(id, user_id, name, part) values
    (pg_temp.wk_demo_id(5, 1, v_uid), v_uid, '밴드 풀 어파트', '어깨'),
    (pg_temp.wk_demo_id(5, 2, v_uid), v_uid, '짐볼 크런치', '복근')
  on conflict do nothing;
  insert into public.wk_flows(id, user_id, name, sport, steps)
  values (v_flow, v_uid, '골프 18홀', 'golf',
    (select jsonb_agg(jsonb_build_object('n', s || '홀', 'f', '[{"l":"타수","u":"타","g":"sum"},{"l":"퍼팅","u":"타","g":"sum"}]'::jsonb) order by s) from generate_series(1, 18) s))
  on conflict do nothing;

  -- 4) 헬스 세션: 16주 · 주 3회 루틴(월 가슴·팔 / 수 등·어깨 / 금 다리·복근) 중 일부 거름 · 주차별로 무게 점진 상승(9주차는 디로드)
  for w in 0..15 loop
    for g in 0..2 loop
      if (w + g) % 3 = 2 then continue; end if;
      d := v_mon0 + w * 7 + (array[0, 2, 4])[g + 1];
      if d >= v_today then continue; end if;
      v_key := (array['A', 'B', 'C'])[g + 1];
      sn := w * 10 + g + 1;
      h := abs(hashtext('s' || w || '-' || g));
      v_start := (d + make_time(18 + h % 3, (h / 3 % 4) * 15, 0)) at time zone 'Asia/Seoul';
      insert into public.wk_sessions(id, user_id, sport, title, parts, started_at, note)
      values (pg_temp.wk_demo_id(1, sn, v_uid), v_uid, 'gym', null, array(select jsonb_array_elements_text(v_parts -> v_key)), v_start,
              case when w = 8 then '디로드 주간 — 무게를 낮추고 자세 위주로 진행' when h % 5 = 0 then v_notes[1 + h % 6] else null end)
      on conflict do nothing;
      if not found then continue; end if;
      c_sess := c_sess + 1;
      v_t := v_start + interval '6 minutes'; k := 0;
      for v_e in select x from jsonb_array_elements(v_cat -> v_key) x loop
        v_step := (v_e ->> 5)::numeric;
        v_wt := (v_e ->> 3)::numeric + (v_e ->> 4)::numeric * w;
        if w = 8 then v_wt := v_wt * 0.9; end if;
        v_wt := greatest(0, round(v_wt / v_step) * v_step);
        v_arr := string_to_array(v_e ->> 6, ','); v_rest := (v_e ->> 7)::int;
        for i in 1..(v_e ->> 2)::int loop
          v_r := v_arr[i]::int + case when v_step <= 1 and w >= 8 then 1 else 0 end;
          hh := abs(hashtext('r' || w || '-' || g || '-' || (v_e ->> 1) || '-' || i));
          if hh % 4 = 0 then v_r := greatest(1, v_r - 1); end if;
          v_act := v_r * 3 + 18 + hh % 8;
          k := k + 1;
          insert into public.wk_sets(id, session_id, user_id, exercise_key, exercise_name, part, set_no, reps, weight_kg, rest_sec, active_sec, done_at)
          values (pg_temp.wk_demo_id(2, sn * 100 + k, v_uid), pg_temp.wk_demo_id(1, sn, v_uid), v_uid,
                  (v_e ->> 0) || ':' || (v_e ->> 1), v_e ->> 1, v_e ->> 0, i, v_r, v_wt, v_rest, v_act, v_t + make_interval(secs => v_act))
          on conflict do nothing;
          c_set := c_set + 1;
          v_t := v_t + make_interval(secs => v_act + v_rest);
        end loop;
        v_t := v_t + interval '90 seconds';
      end loop;
      v_dur := extract(epoch from (v_t - v_start))::int + 240;
      update public.wk_sessions set ended_at = v_start + make_interval(secs => v_dur), duration_sec = v_dur
       where id = pg_temp.wk_demo_id(1, sn, v_uid);
    end loop;

    -- 5) 러닝(토요일 아침, 3주 간격) · 거리는 요약값(wk_session_metrics '거리')으로만 저장 — 위치 좌표 없음
    if w % 3 = 1 then
      d := v_mon0 + w * 7 + 5;
      if d < v_today then
        sn := w * 10 + 4;
        h := abs(hashtext('run' || w));
        v_km := round((4.0 + 0.15 * w)::numeric, 1);
        v_dur := round(v_km * (390 - 4 * w))::int;
        v_start := (d + make_time(7, 20 + h % 4 * 5, 0)) at time zone 'Asia/Seoul';
        insert into public.wk_sessions(id, user_id, sport, title, parts, started_at, ended_at, duration_sec, note)
        values (pg_temp.wk_demo_id(1, sn, v_uid), v_uid, 'running', to_char(v_km, 'FM0.0') || 'km 러닝', '{}', v_start,
                v_start + make_interval(secs => v_dur), v_dur, case when w = 13 then '날씨가 선선해서 페이스가 잘 나옴' else null end)
        on conflict do nothing;
        if found then
          c_sess := c_sess + 1;
          insert into public.wk_session_metrics(session_id, user_id, sport, mkey, label, unit, value, started_at)
          values (pg_temp.wk_demo_id(1, sn, v_uid), v_uid, 'running', '거리', '거리', 'km', v_km, v_start) on conflict do nothing;
        end if;
      end if;
    end if;

    -- 6) 골프 18홀(내 기록 방식 사용) — 일요일, 5주 간격 3회 · 타수가 조금씩 줄어드는 흐름
    if w in (3, 8, 13) then
      d := v_mon0 + w * 7 + 6;
      if d < v_today then
        <<n_golf>>
        begin
          sn := w * 10 + 5; i := (w - 3) / 5;
          v_start := (d + time '07:40') at time zone 'Asia/Seoul';
          insert into public.wk_sessions(id, user_id, sport, title, parts, started_at, note)
          values (pg_temp.wk_demo_id(1, sn, v_uid), v_uid, 'golf', '골프 18홀', '{}', v_start,
                  case i when 0 then '바람이 강해서 후반에 타수가 늘었음' when 1 then '퍼팅이 좀 안정됨' else '드라이버가 잘 맞은 날' end)
          on conflict do nothing;
          if not found then exit n_golf; end if;
          c_sess := c_sess + 1;
          v_over := 20 - 2 * i; v_t := v_start; v_tot := 0; v_ptot := 0; v_lsum := 0;
          for ln in 1..18 loop
            v_score := v_par[ln] + v_over / 18 + case when array_position(v_ord, ln) <= v_over % 18 then 1 else 0 end;
            v_putt := greatest(1, least(v_score, 2 + case when (ln + i) % 5 = 0 then -1 when (ln * 3 + i) % 7 = 0 then 1 else 0 end));
            v_lsec := 780 + abs(hashtext('lap' || w || '-' || ln)) % 300;
            v_t := v_t + make_interval(secs => v_lsec);
            insert into public.wk_laps(id, session_id, user_id, lap_no, label, duration_sec, vals, done_at)
            values (pg_temp.wk_demo_id(3, sn * 100 + ln, v_uid), pg_temp.wk_demo_id(1, sn, v_uid), v_uid, ln, ln || '홀', v_lsec,
                    jsonb_build_object('타수', v_score, '퍼팅', v_putt), v_t)
            on conflict do nothing;
            v_tot := v_tot + v_score; v_ptot := v_ptot + v_putt; v_lsum := v_lsum + v_lsec;
          end loop;
          v_dur := v_lsum + 600;
          update public.wk_sessions set ended_at = v_start + make_interval(secs => v_dur), duration_sec = v_dur
           where id = pg_temp.wk_demo_id(1, sn, v_uid);
          insert into public.wk_session_metrics(session_id, user_id, sport, mkey, label, unit, value, started_at) values
            (pg_temp.wk_demo_id(1, sn, v_uid), v_uid, 'golf', '타수', '타수', '타', v_tot, v_start),
            (pg_temp.wk_demo_id(1, sn, v_uid), v_uid, 'golf', '퍼팅', '퍼팅', '타', v_ptot, v_start),
            (pg_temp.wk_demo_id(1, sn, v_uid), v_uid, 'golf', '구간 수', '구간 수', '구간', 18, v_start),
            (pg_temp.wk_demo_id(1, sn, v_uid), v_uid, 'golf', '구간 평균 시간', '구간 평균 시간', '분', round(v_lsum::numeric / 18 / 6) / 10, v_start)
          on conflict do nothing;
        end n_golf;
      end if;
    end if;
  end loop;

  -- 7) 인바디 12건(약 9일 간격 · 체중·체지방률 서서히 감소, 골격근 서서히 증가) — 같은 날짜 기록이 이미 있으면 건너뜀
  for i in 0..11 loop
    v_noise := (abs(hashtext('b' || i)) % 5 - 2) * 0.1;
    v_w   := round(78.6 - 0.24 * i + v_noise, 1);
    v_mus := round(33.6 + 0.12 * i + v_noise / 2, 1);
    v_pct := round(22.8 - 0.35 * i + v_noise * 0.6, 1);
    v_fat := round(v_w * v_pct / 100, 1);
    insert into public.wk_body_logs(id, user_id, measured_at, data)
    values (pg_temp.wk_demo_id(6, i + 1, v_uid), v_uid, v_today - (107 - 9 * i),
            jsonb_build_object('weight_kg', v_w, 'skeletal_muscle_kg', v_mus, 'body_fat_kg', v_fat, 'body_fat_pct', v_pct,
              'bmi', round(v_w / (1.75 * 1.75), 1), 'bmr_kcal', round(370 + 21.6 * (v_w - v_fat)),
              'visceral_fat_level', case when i < 4 then 8 when i < 8 then 7 else 6 end,
              'total_body_water_l', round(0.73 * (v_w - v_fat), 1), 'inbody_score', round(74 + 0.55 * i)))
    on conflict do nothing;
    if found then c_body := c_body + 1; end if;
  end loop;

  -- 8) 식단 2주치(오늘 포함 14일) · 아침/점심/저녁(5일에 한 번은 배달) + 간식 · 운동 요일엔 프로틴 쉐이크
  for i in 0..13 loop
    d := v_today - (13 - i);
    for g in 1..6 loop
      v_m := null;
      if g = 1 then v_m := (v_bf -> (i % 4)) || '["breakfast"]'::jsonb;
      elsif g = 2 then v_m := (v_lu -> ((i * 2 + 1) % 5)) || '["lunch"]'::jsonb;
      elsif g = 3 and d < v_today then
        if i % 5 = 3 then v_m := (v_dl -> ((i / 5) % 3)) || '["delivery"]'::jsonb;
        else v_m := (v_di -> ((i * 3) % 5)) || '["dinner"]'::jsonb; end if;
      elsif g = 4 and d < v_today and i % 3 <> 1 then v_m := (v_sn -> (i % 4)) || '["snack"]'::jsonb;
      elsif g = 5 and d < v_today and extract(isodow from d)::int in (1, 3, 5) then
        v_m := '["프로틴 쉐이크",150,5,24,3,2,160,"label","운동 후","snack"]'::jsonb;
      end if;
      if v_m is null then continue; end if;
      insert into public.wk_meals(id, user_id, eaten_on, meal_type, name, kcal, carb_g, protein_g, fat_g, sugar_g, sodium_mg, source, estimated, memo)
      values (pg_temp.wk_demo_id(7, i * 10 + g, v_uid), v_uid, d, v_m ->> 9, v_m ->> 0, (v_m ->> 1)::int, (v_m ->> 2)::numeric, (v_m ->> 3)::numeric,
              (v_m ->> 4)::numeric, (v_m ->> 5)::numeric, (v_m ->> 6)::numeric, v_m ->> 7, (v_m ->> 7) in ('photo', 'receipt'), v_m ->> 8)
      on conflict do nothing;
      if found then c_meal := c_meal + 1; end if;
    end loop;
  end loop;

  raise notice 'Workout 데모 추가: 세션 % · 세트 % · 인바디 % · 식단 %', c_sess, c_set, c_body, c_meal;
end
$wk_demo$;
$ds_src$
    when 'seed_business' then $ds_src$
create or replace function pg_temp._demo_rnd(seed text) returns numeric
language sql immutable as $f$ select (abs(hashtext(seed)) % 1000) / 1000.0 $f$;

do $demo_biz$
declare
  c_name  constant text := '[데모] 달빛골목 커피';
  uid     uuid := (select id from _demo_target);
  pid     uuid;
  iid     uuid;
  cid     uuid;
  v_start date := (date_trunc('month', current_date) - interval '11 months')::date;
  v_season numeric[] := array[0.92,0.90,0.97,1.03,1.06,1.04,1.12,1.15,1.02,1.00,0.98,1.08];
  mi int; m0 date; dim int; dt date; mo int; k int;
  season numeric; grow numeric;
  store numeric; deliv numeric; md numeric; ideal numeric;
  r record; it record;
  prevd int; amt numeric; q numeric; oq numeric; uq numeric; f numeric; take numeric;
  d int; dmax int; off int;
  t_rev numeric; t_cost numeric; t_prev_rev numeric; t_prev_cost numeric;
  n_ent int; n_mv int;
  cov_c numeric; cov_f numeric; kl int[];
  v_sales numeric; v_purch numeric; v_ss numeric; v_st numeric; v_ps numeric; v_pt numeric;
  i_rev numeric; i_exp numeric; i_ded numeric := 4500000; i_gain numeric; i_base numeric; i_rate numeric; i_dd numeric; i_tax numeric; i_dec numeric; i_loc numeric; i_tot numeric;
  w_gross numeric := 600000; w_inc numeric; w_loc numeric;
  has_access boolean := false;
begin
  -- 0) 사전 점검 ------------------------------------------------------------
  if uid is null then raise exception '_demo_target 이 비어 있습니다. 먼저 00-header.sql 을 실행하세요.'; end if;
  if to_regclass('public.biz_profiles') is null or to_regclass('public.biz_categories') is null or to_regclass('public.biz_entries') is null then
    raise exception 'Business 테이블이 없습니다. 먼저 sql/BUNDLE-A-business.sql 을 실행하세요.'; end if;
  if to_regclass('public.biz_items') is null or to_regclass('public.biz_stock_moves') is null
     or to_regclass('public.biz_fixed_costs') is null or to_regclass('public.biz_assets') is null or to_regclass('public.biz_tax_calcs') is null
     or to_regclass('public.biz_partners') is null or to_regclass('public.biz_bills') is null or to_regclass('public.biz_goals') is null then
    raise exception 'Business 1013~1016 테이블이 일부 없습니다. sql/BUNDLE-A-business.sql 전체를 먼저 실행하세요.'; end if;

  -- 이름이 같은 데모 사업장이 있으면 건너뜀(멱등)
  if exists (select 1 from public.biz_profiles where user_id = uid and name = c_name) then
    raise notice 'Business 데모: 이미 있어 건너뜁니다(%).', c_name; return;
  end if;

  -- Business 이용 권한 확인(앱은 사업장 생성·기록 추가에 has_service_access('business') 를 요구) — 권한은 건드리지 않고 안내만
  if to_regclass('public.livera_entitlements') is not null then
    select exists (select 1 from public.livera_entitlements e where e.user_id = uid and e.service_key = 'business' and (e.expires_at is null or e.expires_at > now())) into has_access;
  end if;
  if not has_access and to_regclass('public.livera_memberships') is not null then
    select exists (select 1 from public.livera_memberships m where m.user_id = uid and m.tier = 'super' and m.status in ('active','grandfathered')) into has_access;
  end if;
  if not has_access then
    raise notice 'Business 데모: 이 계정에는 Business 이용 권한이 없습니다. 데이터는 만들어지지만 화면에서 보려면/수정하려면 Business 코드 활성화 또는 관리자 권한 부여가 필요합니다(이 SQL 은 권한을 바꾸지 않습니다).';
  end if;

  -- 1) 사업장 + 항목(카페 업종 템플릿과 동일) ---------------------------------------
  insert into public.biz_profiles(user_id, name, template_key, currency) values (uid, c_name, 'cafe', 'KRW') returning id into pid;

  insert into public.biz_categories(user_id, profile_id, kind, name, behavior, sort)
  select uid, pid, v.kind, v.name, v.beh, v.ord - 1
  from (values
    (1,'revenue','매장 매출','variable'),(2,'revenue','배달·포장 매출','variable'),(3,'revenue','원두·MD 판매','variable'),
    (4,'cogs','원두·커피 재료','variable'),(5,'cogs','우유·유제품','variable'),(6,'cogs','시럽·파우더·토핑','variable'),(7,'cogs','디저트·베이커리 원가','variable'),(8,'cogs','컵·포장재','variable'),
    (9,'expense','임대료','fixed'),(10,'expense','인건비','fixed'),(11,'expense','공과금(전기·수도·가스)','fixed'),(12,'expense','장비 리스·감가','fixed'),
    (13,'expense','배달 수수료','variable'),(14,'expense','카드 수수료','variable'),(15,'expense','보험료','fixed'),(16,'expense','세금·사회보험','fixed'),
    (17,'expense','수리·유지보수','variable'),(18,'expense','소모품·비품','variable'),(19,'expense','마케팅','variable'),(20,'expense','기타 운영비','variable')
  ) v(ord, kind, name, beh);

  -- 2) 12개월 매출·원가·운영비 기록 ---------------------------------------------
  for mi in 0..11 loop
    m0 := (v_start + make_interval(months => mi))::date;
    dim := extract(day from (m0 + interval '1 month' - interval '1 day'))::int;
    mo := extract(month from m0)::int;
    season := v_season[mo];
    grow := 1 + 0.011 * mi;                                           -- 완만한 성장 추세
    store := 21000000 * season * grow;                                -- 매장
    deliv := 3600000 * (1 + 0.025 * mi) * (1 + (1 - season) * 0.6);   -- 배달은 더 빠르게 성장
    md    := 850000 * grow * season * case when mo in (11,12) then 1.6 else 1 end;   -- 연말 선물세트
    ideal := store + deliv + md;
    -- 이번 달(마지막 달)은 아직 지나지 않았으므로 비용성 기록을 경과 일수만큼만 반영(대시보드가 어색한 적자로 보이지 않게)
    cov_c := case when mi = 11 then least(1, 2.0 * extract(day from current_date) / dim) else 1 end;
    cov_f := case when mi = 11 then extract(day from current_date)::numeric / dim else 1 end;

    -- 매장 매출: 5일 단위 합계 6건
    prevd := 0;
    kl := case when mi = 11 then (select array_agg(g) from generate_series(1, dim) g) else array[5,10,15,20,25,dim] end;   -- 이번 달은 하루 단위
    foreach k in array kl loop
      dt := m0 + (k - 1);
      if dt <= current_date then
        amt := store * (k - prevd) / dim * (0.92 + 0.16 * pg_temp._demo_rnd('s' || dt::text));
        insert into public.biz_entries(user_id, profile_id, category_id, entry_date, amount, memo, created_at, updated_at)
        select uid, pid, c.id, dt, round(amt, -3), case when k - prevd = 1 then k || '일 매장 매출' else (prevd + 1) || '~' || k || '일 매장 매출 합계' end,
               least(now(), dt::timestamp + interval '21 hours'), least(now(), dt::timestamp + interval '21 hours')
        from public.biz_categories c where c.profile_id = pid and c.name = '매장 매출';
      end if;
      prevd := k;
    end loop;
    -- 배달·포장: 10일 단위 3건
    prevd := 0;
    kl := case when mi = 11 then (select array_agg(g) from generate_series(3, dim, 3) g) || case when dim % 3 = 0 then '{}'::int[] else array[dim] end else array[10,20,dim] end;   -- 이번 달은 3일 단위
    foreach k in array kl loop
      dt := m0 + (k - 1);
      if dt <= current_date then
        amt := deliv * (k - prevd) / dim * (0.9 + 0.2 * pg_temp._demo_rnd('d' || dt::text));
        insert into public.biz_entries(user_id, profile_id, category_id, entry_date, amount, memo, created_at, updated_at)
        select uid, pid, c.id, dt, round(amt, -3), (prevd + 1) || '~' || k || '일 배달앱·포장 정산',
               least(now(), dt::timestamp + interval '21 hours'), least(now(), dt::timestamp + interval '21 hours')
        from public.biz_categories c where c.profile_id = pid and c.name = '배달·포장 매출';
      end if;
      prevd := k;
    end loop;
    -- 원두·MD 판매: 매월 15일
    dt := m0 + 14;
    if dt <= current_date then
      insert into public.biz_entries(user_id, profile_id, category_id, entry_date, amount, memo, created_at, updated_at)
      select uid, pid, c.id, dt, round(md * (0.95 + 0.1 * pg_temp._demo_rnd('m' || dt::text)), -3),
             case when mo in (11,12) then '연말 선물세트·드립백 판매' else '원두·드립백·텀블러 판매' end,
             least(now(), dt::timestamp + interval '20 hours'), least(now(), dt::timestamp + interval '20 hours')
      from public.biz_categories c where c.profile_id = pid and c.name = '원두·MD 판매';
    end if;

    -- 원가: 그 달 매출 규모 대비 비율로 8건
    for r in select * from (values
      ('원두·커피 재료', 0.055, 3, '원두 정기 발주(상반)'), ('원두·커피 재료', 0.055, 17, '원두 정기 발주(하반)'),
      ('우유·유제품', 0.045, 4, '우유·유제품 납품(상반)'), ('우유·유제품', 0.045, 18, '우유·유제품 납품(하반)'),
      ('시럽·파우더·토핑', 0.025, 9, '시럽·파우더 보충'),
      ('디저트·베이커리 원가', 0.033, 8, '베이킹 재료·생지(상반)'), ('디저트·베이커리 원가', 0.032, 22, '베이킹 재료·생지(하반)'),
      ('컵·포장재', 0.035, 12, '컵·뚜껑·포장재 발주')
    ) t(cat, share, dd, memo) loop
      dt := m0 + (r.dd - 1);
      if dt <= current_date then
        insert into public.biz_entries(user_id, profile_id, category_id, entry_date, amount, memo, created_at, updated_at)
        select uid, pid, c.id, dt, round(ideal * r.share * cov_c * (0.95 + 0.10 * pg_temp._demo_rnd('c' || r.cat || dt::text)), -3), r.memo,
               least(now(), dt::timestamp + interval '15 hours'), least(now(), dt::timestamp + interval '15 hours')
        from public.biz_categories c where c.profile_id = pid and c.name = r.cat;
      end if;
    end loop;

    -- 변동 운영비
    for r in select * from (values
      ('카드 수수료', 8,  cov_f * store * 0.0095 * (0.95 + 0.1 * pg_temp._demo_rnd('cf' || mi)), '카드 결제 수수료(월 정산)'),
      ('배달 수수료', 9,  cov_f * deliv * 0.12 * (0.95 + 0.1 * pg_temp._demo_rnd('df' || mi)),   '배달앱 중개·결제 수수료'),
      ('마케팅', 14,      180000 + 220000 * pg_temp._demo_rnd('mk' || mi),
         (array['인스타그램 광고','쿠폰·전단 제작','신메뉴 시음 행사 재료'])[1 + mi % 3]),
      ('소모품·비품', 6,  90000 + 120000 * pg_temp._demo_rnd('sp1' || mi), '청소용품·영수증 용지'),
      ('소모품·비품', 21, 80000 + 110000 * pg_temp._demo_rnd('sp2' || mi), '냅킨·위생장갑·세제'),
      ('기타 운영비', 25, 55000::numeric, 'POS·키오스크 월 이용료')
    ) t(cat, dd, amt, memo) loop
      dt := m0 + (least(r.dd, dim) - 1);
      if dt <= current_date then
        insert into public.biz_entries(user_id, profile_id, category_id, entry_date, amount, memo, created_at, updated_at)
        select uid, pid, c.id, dt, round(r.amt, -3), r.memo, least(now(), dt::timestamp + interval '18 hours'), least(now(), dt::timestamp + interval '18 hours')
        from public.biz_categories c where c.profile_id = pid and c.name = r.cat;
      end if;
    end loop;
    if mi in (2,6,9) then      -- 가끔 생기는 수리비
      dt := m0 + 18;
      if dt <= current_date then
        insert into public.biz_entries(user_id, profile_id, category_id, entry_date, amount, memo, created_at, updated_at)
        select uid, pid, c.id, dt, round(150000 + 230000 * pg_temp._demo_rnd('rp' || mi), -3),
               (array['그라인더 날 교체','제빙기 필터·점검','에스프레소 머신 가스켓 교체'])[1 + (mi / 3) % 3],
               least(now(), dt::timestamp + interval '17 hours'), least(now(), dt::timestamp + interval '17 hours')
        from public.biz_categories c where c.profile_id = pid and c.name = '수리·유지보수';
      end if;
    end if;
  end loop;

  -- 3) 고정비 6개 + 매월 기록(앱의 「[고정비] 이름」 메모 규칙과 동일 → 기록된 달은 「미기록」으로 안 뜸) ----
  for r in select * from (values
    ('월세', '임대료', 3200000::numeric, 1, '상가 임대(관리비 포함)'),
    ('직원 인건비(파트 포함)', '인건비', 7800000::numeric, 10, '정직원 1 · 파트타이머 3'),
    ('전기·수도·가스', '공과금(전기·수도·가스)', 700000::numeric, 20, '계절별로 금액이 달라져요'),
    ('화재·배상책임 보험', '보험료', 185000::numeric, 15, '매장 화재·배상책임 월 납입'),
    ('에스프레소 머신 리스', '장비 리스·감가', 450000::numeric, 5, '머신 렌털(월)'),
    ('4대보험·세금 납부', '세금·사회보험', 640000::numeric, 10, '사업장 4대보험 사업주분 등')
  ) t(nm, cat, amount, dd, memo) loop
    select id into cid from public.biz_categories where profile_id = pid and name = r.cat;
    insert into public.biz_fixed_costs(user_id, profile_id, category_id, name, amount, day_of_month, start_date, active, memo, created_at)
    values (uid, pid, cid, r.nm, r.amount, r.dd, v_start, true, r.memo, v_start::timestamp + interval '10 hours');
    for mi in 0..11 loop
      m0 := (v_start + make_interval(months => mi))::date;
      dim := extract(day from (m0 + interval '1 month' - interval '1 day'))::int;
      mo := extract(month from m0)::int;
      dt := m0 + (least(r.dd, dim) - 1);
      if dt <= current_date then
        amt := r.amount;
        if r.cat = '인건비' and mi < 6 then amt := 7200000; end if;               -- 중간에 파트타이머 1명 충원
        if r.cat = '공과금(전기·수도·가스)' then
          amt := case when mo in (7,8) then 980000 when mo in (6,9) then 780000 when mo in (12,1,2) then 820000 else 640000 end
                 + 30000 * pg_temp._demo_rnd('ut' || mi);
        end if;
        insert into public.biz_entries(user_id, profile_id, category_id, entry_date, amount, memo, created_at, updated_at)
        values (uid, pid, cid, dt, round(amt, -3), '[고정비] ' || r.nm, least(now(), dt::timestamp + interval '9 hours'), least(now(), dt::timestamp + interval '9 hours'));
      end if;
    end loop;
  end loop;

  -- 4) 재고 품목 18종 + 입출고(발주→사용·폐기·실사조정을 하루 단위로 시뮬레이션: 재고는 음수가 되지 않음) ----
  dmax := current_date - v_start;
  for it in select row_number() over ()::int as idx, * from (values
    ('원두 하우스 블렌드','kg',6,45,26.0,7,7,1.0,0.5,19500,0),
    ('원두 디카페인','kg',2,45,2.5,28,14,1.0,0.5,26000,0),
    ('우유','L',20,10,110.0,4,4,1.0,1.0,2350,0),
    ('오트음료','L',10,120,12.0,14,14,1.0,1.0,3900,0),
    ('바닐라 시럽','병',3,365,1.5,28,14,1.0,0.5,9800,0),
    ('캐러멜 시럽','병',3,365,1.2,28,14,1.0,0.5,9800,45),
    ('초코 파우더','kg',2,180,1.2,28,14,1.0,0.5,12500,0),
    ('말차 파우더','kg',1,180,0.6,28,14,0.5,0.25,38000,30),
    ('아이스컵 16oz','개',500,0,700.0,14,14,50.0,10.0,62,0),
    ('핫컵 12oz','개',500,0,520.0,14,14,50.0,10.0,55,0),
    ('컵 뚜껑·빨대','개',500,0,700.0,14,14,50.0,10.0,38,0),
    ('설탕·감미료','kg',5,730,4.0,28,14,1.0,0.5,1900,0),
    ('버터(무염)','kg',2,40,3.0,14,14,1.0,0.5,14500,0),
    ('밀가루·베이킹 믹스','kg',10,180,10.0,14,14,5.0,1.0,2400,0),
    ('생크림','L',3,14,6.0,7,7,1.0,0.5,7800,0),
    ('딸기·생과일','kg',2,5,8.0,4,4,1.0,0.5,9500,0),
    ('레몬·자몽','kg',3,14,6.0,7,7,1.0,0.5,6500,0),
    ('포장 박스·종이백','개',200,0,120.0,28,14,50.0,10.0,320,0)
  ) v(name, unit, min_qty, shelf, wk, ord_every, use_every, ostep, ustep, cost, skip_last) loop
    insert into public.biz_items(user_id, profile_id, name, unit, min_qty, shelf_days, created_at)
    values (uid, pid, it.name, it.unit, it.min_qty, nullif(it.shelf, 0), v_start::timestamp + interval '11 hours') returning id into iid;
    q := 0; off := it.idx % it.ord_every;
    for d in 0..dmax loop
      dt := v_start + d;
      mi := (extract(year from dt)::int - extract(year from v_start)::int) * 12 + extract(month from dt)::int - extract(month from v_start)::int;
      f := v_season[extract(month from dt)::int] * (1 + 0.011 * mi);
      -- 입고(발주)
      if d >= off and (d - off) % it.ord_every = 0 and dt <= current_date - it.skip_last then
        oq := it.wk * f * it.ord_every / 7.0 * 1.8 - q;
        oq := greatest(it.ostep, round(oq / it.ostep) * it.ostep);
        insert into public.biz_stock_moves(user_id, profile_id, item_id, move_date, kind, qty, unit_cost, expiry_date, memo, created_at)
        values (uid, pid, iid, dt, 'in', oq, round(it.cost * (1 + 0.004 * mi) * (0.98 + 0.04 * pg_temp._demo_rnd(it.name || dt::text)) / 10) * 10,
                case when it.shelf > 0 then dt + it.shelf end, '정기 발주 입고', least(now(), dt::timestamp + interval '9 hours'));
        q := q + oq;
      end if;
      -- 사용(발주 2일 뒤부터 일정 주기)
      if d >= off + 2 and (d - off - 2) % it.use_every = 0 then
        uq := it.wk * f * it.use_every / 7.0 * (0.9 + 0.2 * pg_temp._demo_rnd('u' || it.name || dt::text));
        uq := round(uq / it.ustep) * it.ustep;
        take := least(uq, q);
        if take > 0 then
          insert into public.biz_stock_moves(user_id, profile_id, item_id, move_date, kind, qty, memo, created_at)
          values (uid, pid, iid, dt, 'use', take, '매장 사용(기간 합계)', least(now(), dt::timestamp + interval '18 hours'));
          q := q - take;
        end if;
      end if;
      -- 폐기: 유통기한 짧은 품목은 4주마다 소량
      if it.shelf between 1 and 14 and d > 20 and (d - it.idx * 3) % 28 = 0 then
        take := least(greatest(it.ustep, round(it.wk * f * 0.03 / it.ustep) * it.ustep), q * 0.5);
        take := round(take / it.ustep) * it.ustep;
        if take > 0 then
          insert into public.biz_stock_moves(user_id, profile_id, item_id, move_date, kind, qty, memo, created_at)
          values (uid, pid, iid, dt, 'waste', take, case when it.idx % 2 = 0 then '유통기한 임박분 폐기' else '품질 저하분 폐기' end, least(now(), dt::timestamp + interval '19 hours'));
          q := q - take;
        end if;
      end if;
      -- 실사 조정: 3분의 1 품목, 분기마다 +/- 소량
      if it.idx % 3 = 0 and d > 30 and (d - it.idx * 5) % 90 = 0 and q > it.ustep * 6 then
        take := it.ustep * case when pg_temp._demo_rnd('a' || it.name || dt::text) > 0.5 then 1 else -1 end;
        insert into public.biz_stock_moves(user_id, profile_id, item_id, move_date, kind, qty, memo, created_at)
        values (uid, pid, iid, dt, 'adjust', take, '분기 실사 후 수량 맞춤', least(now(), dt::timestamp + interval '22 hours'));
        q := q + take;
      end if;
    end loop;
  end loop;

  -- 5) 비품/자산 5개(감가상각: 정액법) ------------------------------------------
  insert into public.biz_assets(user_id, profile_id, name, group_key, purchase_date, cost, life_years, residual, memo, created_at)
  select uid, pid, v.name, v.grp, current_date - v.ago_d, v.cost, v.life, v.res, v.memo, now()
  from (values
    ('에스프레소 머신(2그룹)', 'machine',   780, 9800000::numeric,  5, 500000::numeric, '개업 때 구입 · 월 1회 점검'),
    ('그라인더 2대',           'machine',   780, 2400000::numeric,  5, 0::numeric,      '메인·디카페인 전용'),
    ('제빙기·쇼케이스 냉장고', 'machine',   750, 4200000::numeric,  5, 200000::numeric, '디저트 쇼케이스 포함'),
    ('매장 인테리어 공사',     'interior',  810, 28000000::numeric, 5, 0::numeric,      '철거·조명·바닥·목공'),
    ('테이블·의자 세트',       'furniture', 800, 3600000::numeric,  5, 0::numeric,      '2인석 6 · 4인석 3')
  ) v(name, grp, ago_d, cost, life, res, memo);

  -- 6) 거래처 8곳(가상 상호) ---------------------------------------------------
  insert into public.biz_partners(user_id, profile_id, name, kind, memo, created_at)
  select uid, pid, v.name, v.kind, v.memo, now()
  from (values
    ('별빛원두상회',         'vendor',   '원두 납품(가상 상호 · 데모)'),
    ('초원우유유통',         'vendor',   '우유·생크림 납품(가상 상호 · 데모)'),
    ('푸른들 청과',          'vendor',   '과일·레몬 납품(가상 상호 · 데모)'),
    ('한결 포장자재',        'vendor',   '컵·포장재(가상 상호 · 데모)'),
    ('든든 설비서비스',      'vendor',   '머신·제빙기 점검(가상 상호 · 데모)'),
    ('가온 사무실 단체주문', 'customer', '인근 사무실 정기 커피 납품(가상 상호 · 데모)'),
    ('다온 공방 클래스',     'customer', '클래스 음료·디저트 케이터링(가상 상호 · 데모)'),
    ('소담 디저트 공방',     'both',     '디저트 매입 · 원두 납품(가상 상호 · 데모)')
  ) v(name, kind, memo);

  -- 7) 청구서(미수/미지급) 9건: 연체·임박·진행·완료가 골고루 보이게 -----------------
  insert into public.biz_bills(user_id, profile_id, partner_id, direction, title, amount, paid_amount, issue_date, due_date, last_paid_date, memo, created_at)
  select uid, pid, (select p.id from public.biz_partners p where p.profile_id = pid and p.name = v.partner), v.dir, v.title, v.amount, v.paid,
         current_date + v.i_off, current_date + v.d_off, case when v.paid > 0 then current_date + v.p_off end, v.memo, now()
  from (values
    ('가온 사무실 단체주문', 'receivable', '10월 사무실 정기 커피 납품',        1320000::numeric,       0::numeric, -26,  -5, null::int, '월말 일괄 청구 · 결제 확인 필요'),
    ('다온 공방 클래스',     'receivable', '공방 클래스 음료·디저트 케이터링',   480000::numeric,       0::numeric,  -6,   9, null::int, '행사 후 청구'),
    ('소담 디저트 공방',     'receivable', '원두 납품(11월 1차)',                360000::numeric,  100000::numeric, -10,   4,  -3,       '일부 입금'),
    ('가온 사무실 단체주문', 'receivable', '9월 사무실 정기 커피 납품',         1260000::numeric, 1260000::numeric, -58, -35, -35,       '입금 완료'),
    ('별빛원두상회',         'payable',    '원두 대금(10월 말분)',              1140000::numeric,       0::numeric,  -3,   5, null::int, '월말 결제'),
    ('초원우유유통',         'payable',    '우유·생크림 대금',                   920000::numeric,  400000::numeric, -24,  -3,  -8,       '잔액 결제 예정'),
    ('한결 포장자재',        'payable',    '컵·포장재 대금',                     640000::numeric,       0::numeric,  -4,  21, null::int, '30일 후 결제 조건'),
    ('든든 설비서비스',      'payable',    '제빙기 수리비',                      280000::numeric,  280000::numeric, -20, -10, -12,       '결제 완료'),
    ('푸른들 청과',          'payable',    '과일·레몬 대금',                     410000::numeric,       0::numeric,  -2,  12, null::int, '2주 후 결제')
  ) v(partner, dir, title, amount, paid, i_off, d_off, p_off, memo);

  -- 8) 월 목표: 최근 6개월 + 이번 달(매출·영업이익·지출 한도). 지난 달은 실적 대비 ±몇 % 로 달성/미달이 섞이게 ----
  for mi in 5..11 loop
    m0 := (v_start + make_interval(months => mi))::date;
    select coalesce(sum(e.amount) filter (where c.kind = 'revenue'), 0), coalesce(sum(e.amount) filter (where c.kind <> 'revenue'), 0)
      into t_rev, t_cost
    from public.biz_entries e join public.biz_categories c on c.id = e.category_id
    where e.profile_id = pid and e.entry_date >= m0 and e.entry_date < (m0 + interval '1 month')::date;
    if mi = 11 then      -- 이번 달: 지난달 실적 기준 목표
      t_rev := t_prev_rev * 1.04; t_cost := t_prev_cost * 1.01;
      insert into public.biz_goals(user_id, profile_id, period, metric, target) values
        (uid, pid, to_char(m0, 'YYYY-MM'), 'revenue',  greatest(100000, round(t_rev, -5))),
        (uid, pid, to_char(m0, 'YYYY-MM'), 'profit',   greatest(100000, round(t_rev - t_cost, -5))),
        (uid, pid, to_char(m0, 'YYYY-MM'), 'cost_cap', greatest(100000, round(t_cost, -5)));
    else
      insert into public.biz_goals(user_id, profile_id, period, metric, target) values
        (uid, pid, to_char(m0, 'YYYY-MM'), 'revenue',  greatest(100000, round(t_rev * (0.97 + 0.11 * pg_temp._demo_rnd('gr' || mi)), -5))),
        (uid, pid, to_char(m0, 'YYYY-MM'), 'profit',   greatest(100000, round((t_rev - t_cost) * (0.85 + 0.30 * pg_temp._demo_rnd('gp' || mi)), -5))),
        (uid, pid, to_char(m0, 'YYYY-MM'), 'cost_cap', greatest(100000, round(t_cost * (0.97 + 0.08 * pg_temp._demo_rnd('gc' || mi)), -5)));
      t_prev_rev := t_rev; t_prev_cost := t_cost;
    end if;
  end loop;

  -- 9) 세금 계산 저장 3건 — 앱 계산기(ops.js)와 같은 식으로 계산한 "참고용 숫자"입니다. 세무 판단이 아닙니다. ----
  -- (a) 부가세(일반과세·부가세 포함 금액): 직전 6개월 완료월 합계
  select coalesce(sum(e.amount) filter (where c.kind = 'revenue'), 0),
         coalesce(sum(e.amount) filter (where c.kind = 'cogs' or c.name in ('임대료','공과금(전기·수도·가스)','마케팅','소모품·비품','수리·유지보수','기타 운영비')), 0)
    into v_sales, v_purch
  from public.biz_entries e join public.biz_categories c on c.id = e.category_id
  where e.profile_id = pid and e.entry_date >= (v_start + interval '5 months')::date and e.entry_date < (v_start + interval '11 months')::date;
  v_sales := round(v_sales); v_purch := round(v_purch);
  v_ss := round(v_sales / 1.1); v_st := round(v_sales - v_sales / 1.1);
  v_ps := round(v_purch / 1.1); v_pt := round(v_purch - v_purch / 1.1);
  insert into public.biz_tax_calcs(user_id, profile_id, kind, label, inputs, result, basis, created_at)
  values (uid, pid, 'vat_general', '부가세(일반과세) · 직전 6개월 기록 기준 예상',
    jsonb_build_object('incl', '1', 'sales', v_sales, 'purchases', v_purch),
    jsonb_build_object('salesSupply', v_ss, 'salesTax', v_st, 'purchSupply', v_ps, 'purchTax', v_pt, 'payable', v_st - v_pt),
    '부가가치세법 제30조(세율 10%) · 점검 2026-11-08', now() - interval '12 days');
  -- (b) 종합소득세(올해 기록 기준)
  select coalesce(sum(e.amount) filter (where c.kind = 'revenue'), 0), coalesce(sum(e.amount) filter (where c.kind <> 'revenue'), 0)
    into i_rev, i_exp
  from public.biz_entries e join public.biz_categories c on c.id = e.category_id
  where e.profile_id = pid and e.entry_date >= date_trunc('year', current_date)::date and e.entry_date <= current_date;
  i_rev := round(i_rev); i_exp := round(i_exp);
  i_gain := i_rev - i_exp; i_base := greatest(0, i_gain - i_ded);
  if i_base <= 0 then i_rate := 0; i_dd := 0;
  elsif i_base <= 14000000 then i_rate := 0.06; i_dd := 0;
  elsif i_base <= 50000000 then i_rate := 0.15; i_dd := 1260000;
  elsif i_base <= 88000000 then i_rate := 0.24; i_dd := 5760000;
  elsif i_base <= 150000000 then i_rate := 0.35; i_dd := 15440000;
  elsif i_base <= 300000000 then i_rate := 0.38; i_dd := 19940000;
  elsif i_base <= 500000000 then i_rate := 0.40; i_dd := 25940000;
  elsif i_base <= 1000000000 then i_rate := 0.42; i_dd := 35940000;
  else i_rate := 0.45; i_dd := 65940000; end if;
  i_tax := case when i_base > 0 then greatest(0, floor(i_base * i_rate - i_dd)) else 0 end;
  i_dec := i_tax; i_loc := floor(i_dec * 0.1 / 10) * 10; i_tot := i_dec + i_loc;
  insert into public.biz_tax_calcs(user_id, profile_id, kind, label, inputs, result, basis, created_at)
  values (uid, pid, 'income', '종합소득세 · 올해 기록 기준 예상(소득공제 450만 원 가정)',
    jsonb_build_object('revenue', i_rev, 'expense', i_exp, 'deduct', i_ded, 'credit', 0, 'prepaid', 0),
    jsonb_build_object('gain', i_gain, 'base', i_base, 'calc', i_tax, 'rate', i_rate, 'credit', 0, 'decided', i_dec, 'local', i_loc, 'total', i_tot,
                       'prepaid', 0, 'due', i_dec, 'effective', case when i_gain > 0 then round(i_tot / i_gain, 6) else 0 end),
    '소득세법 제55조(종합소득세 세율) · 점검 2026-11-08', now() - interval '5 days');
  -- (c) 3.3% 원천징수(바리스타 클래스 강사료 60만 원)
  w_inc := floor(w_gross * 0.03); w_loc := floor(w_inc * 0.1 / 10) * 10;
  insert into public.biz_tax_calcs(user_id, profile_id, kind, label, inputs, result, basis, created_at)
  values (uid, pid, 'withhold', '3.3% · 바리스타 클래스 강사료',
    jsonb_build_object('type', 'biz', 'mode', 'gross', 'amount', w_gross),
    jsonb_build_object('type', 'biz', 'gross', w_gross, 'income', w_inc, 'local', w_loc, 'tax', w_inc + w_loc, 'net', w_gross - w_inc - w_loc, 'rate', 0.033),
    '소득세법 제129조(원천징수세율) · 점검 2026-11-08', now() - interval '20 days');

  select count(*) into n_ent from public.biz_entries where profile_id = pid;
  select count(*) into n_mv from public.biz_stock_moves where profile_id = pid;
  raise notice 'Business 데모 완료: 사업장 「%」 · 기록 %건 · 입출고 %건', c_name, n_ent, n_mv;
end
$demo_biz$;
$ds_src$
    when 'seed_cnc' then $ds_src$
do $demo_cnc$
declare
  v_uid uuid := (select id from _demo_target);
  v_has_label boolean := exists (select 1 from information_schema.columns where table_schema='public' and table_name='cnc_entries' and column_name='kind_label');
  v_has_inv   boolean := exists (select 1 from information_schema.columns where table_schema='public' and table_name='cnc_entries' and column_name='invited');
  v_has_school boolean := exists (select 1 from pg_constraint where conrelid='public.cnc_entries'::regclass and contype='c' and pg_get_constraintdef(oid) like '%school%');
  v_n int := 0; v_c int := 0; r record;
begin
  if v_uid is null then raise exception '대상 계정이 없습니다. 00-header.sql 을 먼저 실행하세요.'; end if;
  if to_regclass('public.cnc_entries') is null or to_regclass('public.cnc_contacts') is null then
    raise exception 'C/C 표가 없습니다. 1036-cnc-service.sql / 1038-cnc-contacts.sql 을 먼저 실행하세요.'; end if;

  -- 경조사 기록 (n, 며칠 전, 방향, 종류, 직접입력 이름, 이름, 관계, 금액, 형태, 참석, 초대, 메모)
  for r in select * from (values
  (1,1010,'out','wedding',null,'김도윤','friend',100000,'cash',true,true,'[데모] 대학 시절 룸메이트'),
  (2,700,'in','baby',null,'김도윤','friend',50000,'cash',true,true,'[데모] 아들 돌잔치'),
  (3,380,'out','housewarm',null,'김도윤','friend',50000,'gift',true,true,'[데모] 집들이 선물 휴지 세트'),
  (4,120,'in','wedding',null,'김도윤','friend',100000,'cash',true,true,'[데모] 내 결혼식'),
  (5,940,'in','wedding',null,'이서준','work',100000,'cash',true,true,'[데모] 내 결혼식 팀장님'),
  (6,520,'out','funeral',null,'이서준','work',50000,'cash',false,false,'[데모] 모친상 소식 늦게 들음, 계좌 이체'),
  (7,260,'in','baby',null,'이서준','work',50000,'cash',true,true,'[데모] 첫째 돌잔치'),
  (8,40,'in','housewarm',null,'이서준','work',50000,'gift',false,true,'[데모] 집들이 선물 도착'),
  (9,1050,'in','wedding',null,'박지우','relative',300000,'cash',true,true,'[데모] 내 결혼식 외삼촌댁'),
  (10,600,'in','baby',null,'박지우','relative',100000,'cash',true,true,'[데모] 아들 돌잔치'),
  (11,330,'out','funeral',null,'박지우','relative',100000,'cash',true,true,'[데모] 조부상'),
  (12,90,'in','birthday',null,'박지우','relative',50000,'cash',true,true,'[데모] 어머니 환갑 때'),
  (13,980,'out','wedding',null,'최하은','family',500000,'cash',true,true,'[데모] 동생 결혼식'),
  (14,640,'out','baby',null,'최하은','family',200000,'cash',true,true,'[데모] 조카 돌잔치'),
  (15,300,'out','birthday',null,'최하은','family',200000,'cash',true,true,'[데모] 아버지 칠순 같이 준비'),
  (16,60,'in','birthday',null,'최하은','family',100000,'cash',true,true,'[데모] 내 생일 용돈'),
  (17,900,'out','wedding',null,'정민호','school',100000,'cash',true,true,'[데모] 동문 모임 친구'),
  (18,560,'out','funeral',null,'정민호','school',100000,'cash',true,true,'[데모] 부친상 동문 조문'),
  (19,210,'in','funeral',null,'정민호','school',100000,'cash',true,true,'[데모] 장인상 조의금'),
  (20,25,'out','baby',null,'정민호','school',50000,'cash',false,true,'[데모] 출장으로 불참 계좌 이체'),
  (21,820,'out','wedding',null,'강예린','friend',100000,'cash',true,true,'[데모] 고등학교 친구'),
  (22,450,'in','wedding',null,'강예린','friend',100000,'cash',true,true,'[데모] 내 신혼 집들이 겸'),
  (23,180,'out','baby',null,'강예린','friend',100000,'cash',true,true,'[데모] 딸 돌잔치'),
  (24,870,'out','wedding',null,'윤태양','work',50000,'cash',true,true,'[데모] 같은 팀 동료'),
  (25,480,'out','baby',null,'윤태양','work',50000,'cash',false,true,'[데모] 출산 축하'),
  (26,150,'out','funeral',null,'윤태양','work',50000,'cash',true,true,'[데모] 부친상'),
  (27,780,'in','wedding',null,'한소율','acquaint',50000,'cash',true,false,'[데모] 청첩장 안 보냈는데 와 주심'),
  (28,350,'out','funeral',null,'한소율','acquaint',50000,'cash',false,false,'[데모] 소식만 듣고 송금'),
  (29,110,'out','housewarm',null,'한소율','acquaint',30000,'gift',true,true,'[데모] 집들이 화분'),
  (30,1000,'out','wedding',null,'오세훈','relative',200000,'cash',true,true,'[데모] 사촌 형 결혼식'),
  (31,560,'out','funeral',null,'오세훈','relative',100000,'cash',true,true,'[데모] 큰아버지 상'),
  (32,240,'in','funeral',null,'오세훈','relative',100000,'cash',true,true,'[데모] 외할머니 장례'),
  (33,50,'in','baby',null,'오세훈','relative',100000,'cash',true,true,'[데모] 딸 백일'),
  (34,750,'in','wedding',null,'서지안','friend',200000,'cash',true,true,'[데모] 내 결혼식 절친'),
  (35,410,'in','baby',null,'서지안','friend',100000,'cash',true,true,'[데모] 아들 돌잔치'),
  (36,140,'out','wedding',null,'서지안','friend',100000,'cash',true,true,'[데모] 서지안 결혼식'),
  (37,690,'out','wedding',null,'임나연','work',100000,'cash',true,true,'[데모] 입사 동기'),
  (38,310,'out','birthday',null,'임나연','work',30000,'gift',true,true,'[데모] 팀 점심 후 케이크'),
  (39,35,'in','wedding',null,'임나연','work',100000,'cash',true,true,'[데모] 내 결혼식 하객'),
  (40,850,'out','funeral',null,'송진우','acquaint',50000,'cash',true,true,'[데모] 이웃 어르신 상'),
  (41,430,'in','housewarm',null,'송진우','acquaint',50000,'gift',true,true,'[데모] 집들이 이웃'),
  (42,75,'out','birthday',null,'송진우','acquaint',50000,'cash',true,true,'[데모] 아버님 팔순'),
  (43,920,'in','wedding',null,'배수아','family',500000,'cash',true,true,'[데모] 내 결혼식 이모'),
  (44,570,'out','birthday',null,'배수아','family',100000,'cash',true,true,'[데모] 이모 환갑'),
  (45,220,'out','funeral',null,'배수아','family',200000,'cash',true,true,'[데모] 외삼촌 상'),
  (46,15,'out','housewarm',null,'배수아','family',100000,'cash',true,true,'[데모] 이사 축하'),
  (47,790,'out','wedding',null,'문지호','school',50000,'cash',true,true,'[데모] 학과 동기'),
  (48,260,'out','baby',null,'문지호','school',50000,'cash',false,true,'[데모] 송금만'),
  (49,100,'in','funeral',null,'문지호','school',100000,'cash',true,true,'[데모] 조문 와 줌'),
  (50,1060,'out','wedding',null,'노은서','friend',100000,'cash',true,true,'[데모] 모임 친구'),
  (51,500,'out','baby',null,'노은서','friend',50000,'cash',true,true,'[데모] 아들 돌'),
  (52,200,'out','funeral',null,'노은서','friend',100000,'cash',true,true,'[데모] 아버님 상'),
  (53,670,'in','birthday',null,'장현우','relative',100000,'cash',true,true,'[데모] 어머니 칠순'),
  (54,280,'out','wedding',null,'장현우','relative',100000,'cash',true,true,'[데모] 사촌 결혼'),
  (55,55,'in','housewarm',null,'장현우','relative',100000,'cash',true,true,'[데모] 집들이 선물 현금'),
  (56,960,'out','wedding',null,'홍길동 부장','work',100000,'cash',true,true,'[데모] 거래처 부장'),
  (57,830,'out','funeral',null,'신영수','work',100000,'cash',true,true,'[데모] 거래처 대표 부친상'),
  (58,720,'out','wedding',null,'권나래','friend',50000,'cash',false,true,'[데모] 해외 출장 중 계좌 이체'),
  (59,590,'out','baby',null,'마재원','acquaint',30000,'gift',true,true,'[데모] 아기 옷'),
  (60,470,'out','housewarm',null,'도하준','friend',50000,'gift',true,true,'[데모] 공기청정기 공동 선물'),
  (61,390,'out','wedding',null,'조아라','work',100000,'wreath',false,true,'[데모] 화환만 보냄'),
  (62,340,'out','funeral',null,'류성민','work',100000,'wreath',false,true,'[데모] 근조화환'),
  (63,270,'out','birthday',null,'남궁혁','relative',100000,'cash',true,true,'[데모] 고모부 칠순'),
  (64,230,'out','housewarm',null,'탁재민','friend',30000,'gift',true,true,'[데모] 세제 세트'),
  (65,190,'in','wedding',null,'구예준','school',100000,'cash',true,true,'[데모] 동문 선배 와 줌'),
  (66,170,'in','funeral',null,'채수빈','friend',50000,'cash',true,true,'[데모] 조의금'),
  (67,130,'out','wedding',null,'엄지원','acquaint',50000,'cash',true,false,'[데모] 청첩장 없이 소식만 듣고 참석'),
  (68,95,'out','baby',null,'변도현','work',50000,'cash',true,true,'[데모] 돌잔치 참석'),
  (69,80,'out','etc','퇴임식','안유진','friend',50000,'cash',true,true,'[데모] 친구 퇴임 축하 모임'),
  (70,45,'out','etc','입학 축하','하준서','relative',100000,'cash',true,true,'[데모] 조카 입학 축하'),
  (71,30,'in','etc','상견례','국민재','family',200000,'cash',true,true,'[데모] 상견례 후 어른들이 챙겨 주심'),
  (72,20,'out','funeral',null,'방수현','school',50000,'cash',false,false,'[데모] 동창 모친상 부고 문자만'),
  (73,10,'out','wedding',null,'피선우','friend',100000,'cash',true,true,'[데모] 다음 달 결혼 예정 지인'),
  (74,5,'in','birthday',null,'제갈민','relative',50000,'gift',true,true,'[데모] 생신 선물 받음'),
  (75,690,'in','baby',null,'모하나','friend',50000,'cash',true,true,'[데모] 아기 백일'),
  (76,540,'in','wedding',null,'석도영','work',100000,'cash',true,true,'[데모] 내 결혼식 대표님'),
  (77,160,'out','funeral',null,'유하린','friend',100000,'cash',true,true,'[데모] 어머님 상 부의'),
  (78,65,'out','baby',null,'천지후','relative',100000,'cash',true,true,'[데모] 조카 돌잔치'),
  (79,1085,'out','birthday',null,'탁은서','family',100000,'cash',true,true,'[데모] 할머니 팔순'),
  (80,560,'in','baby',null,'도소연','friend',50000,'cash',true,true,'[데모] 딸 돌잔치 와 줌'),
  (81,100,'in','birthday',null,'황보람','acquaint',30000,'gift',false,true,'[데모] 생일 선물 택배')
  ) as t(n,ago,dir,kind,lbl,person,rel,amount,gift,att,inv,memo)
  loop
    if exists (select 1 from public.cnc_entries where id = md5('demo-cnc-entry-' || v_uid::text || '-' || r.n)::uuid) then continue; end if;
    insert into public.cnc_entries(id,user_id,direction,kind,event_date,person,relation,amount,gift,attended,memo)
    values (md5('demo-cnc-entry-' || v_uid::text || '-' || r.n)::uuid, v_uid, r.dir, r.kind, current_date - r.ago, r.person,
            case when r.rel = 'school' and not v_has_school then 'friend' else r.rel end, r.amount, r.gift, r.att, r.memo);
    if v_has_inv then update public.cnc_entries set invited = r.inv where id = md5('demo-cnc-entry-' || v_uid::text || '-' || r.n)::uuid; end if;
    if v_has_label and r.lbl is not null then update public.cnc_entries set kind_label = r.lbl where id = md5('demo-cnc-entry-' || v_uid::text || '-' || r.n)::uuid; end if;
    v_n := v_n + 1;
  end loop;

  -- 주소록 (n, 이름, 전화, 관계, 은행, 계좌, 예금주, 메모)
  for r in select * from (values
  (1,'김도윤','010-0000-1001','friend','국민','000-000-000000','김도윤','[데모] 체험용 가짜 연락처'),
  (2,'이서준','010-0000-1002','work','신한','000-000-000000','이서준','[데모] 체험용 가짜 연락처'),
  (3,'박지우','010-0000-1003','relative','농협','000-000-000000','박지우','[데모] 체험용 가짜 연락처'),
  (4,'최하은','010-0000-1004','family','우리','000-000-000000','최하은','[데모] 체험용 가짜 연락처'),
  (5,'정민호','010-0000-1005','school','하나','000-000-000000','정민호','[데모] 체험용 가짜 연락처'),
  (6,'강예린','010-0000-1006','friend','카카오뱅크','000-000-000000','강예린','[데모] 체험용 가짜 연락처'),
  (7,'윤태양','010-0000-1007','work',null,null,null,'[데모] 체험용 가짜 연락처'),
  (8,'한소율','010-0000-1008','acquaint',null,null,null,'[데모] 체험용 가짜 연락처'),
  (9,'오세훈','010-0000-1009','relative','농협','000-000-000000','오세훈','[데모] 체험용 가짜 연락처'),
  (10,'서지안','010-0000-1010','friend','토스뱅크','000-000-000000','서지안','[데모] 체험용 가짜 연락처'),
  (11,'임나연','010-0000-1011','work',null,null,null,'[데모] 체험용 가짜 연락처'),
  (12,'송진우','010-0000-1012','acquaint',null,null,null,'[데모] 체험용 가짜 연락처'),
  (13,'배수아','010-0000-1013','family','국민','000-000-000000','배수아','[데모] 체험용 가짜 연락처'),
  (14,'문지호','010-0000-1014','school',null,null,null,'[데모] 체험용 가짜 연락처'),
  (15,'장현우','010-0000-1015','relative','신한','000-000-000000','장현우','[데모] 체험용 가짜 연락처')
  ) as t(n,name,phone,rel,bank,acct,holder,memo)
  loop
    if exists (select 1 from public.cnc_contacts where id = md5('demo-cnc-contact-' || v_uid::text || '-' || r.n)::uuid) then continue; end if;
    insert into public.cnc_contacts(id,user_id,name,phone,relation,bank,account_no,holder,memo)
    values (md5('demo-cnc-contact-' || v_uid::text || '-' || r.n)::uuid, v_uid, r.name, r.phone,
            case when r.rel = 'school' and not v_has_school then 'friend' else r.rel end, r.bank, r.acct, r.holder, r.memo);
    v_c := v_c + 1;
  end loop;
  raise notice 'C/C 데모: 경조사 % 건, 주소록 % 명 추가(이미 있던 데모 행은 건너뜀)', v_n, v_c;
end
$demo_cnc$;
$ds_src$
    when 'clear_asset' then $ds_src$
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

  delete from livfolio.transactions
   where owner_id = v_uid and (left(id, length('tx_' || v_pre)) = 'tx_' || v_pre or left(disposal_id, length(v_pre)) = v_pre or left(asset_id, length(v_pre)) = v_pre);
  get diagnostics n_tx = row_count;
  delete from livfolio.evidence where owner_id = v_uid and (left(id, length(v_pre)) = v_pre or left(disposal_id, length(v_pre)) = v_pre or left(asset_id, length(v_pre)) = v_pre);
  delete from livfolio.disposals where owner_id = v_uid and left(id, length(v_pre)) = v_pre;
  get diagnostics n_d = row_count;
  delete from livfolio.assets where owner_id = v_uid and left(id, length(v_pre)) = v_pre;
  get diagnostics n_a = row_count;

  select entries, revision into v_entries, v_rev from livfolio.account_sync_state where user_id = v_uid for update;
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
      update livfolio.account_sync_state set entries = v_entries, revision = v_rev, updated_at = now() where user_id = v_uid;
    end if;
  end if;
  raise notice '[데모] Asset 정리 완료: 거래 % · 처분 % · 자산 % · 동기화 항목 %', n_tx, n_d, n_a, n_e;
end
$demo_asset_cleanup$;
$ds_src$
    when 'clear_pet' then $ds_src$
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
         select id from moapet.pets where id = any(v_pids)
         union all select id from moapet.walks where pet_id = any(v_pids)
         union all select id from moapet.feed_logs where pet_id = any(v_pids)
         union all select id from moapet.weights where pet_id = any(v_pids)
         union all select id from moapet.vaccinations where pet_id = any(v_pids));
  exception when others then null;
  end;

  -- (2) 화면 데이터(user_state.payload)에서 demo- 항목만 제거
  select payload into v_p from moapet.user_state where user_id = v_uid;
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
    update moapet.user_state set payload = v_p, updated_at = now() where user_id = v_uid;
  end if;

  -- (3) 관계 테이블: 고정 id 의 데모 반려동물만 삭제(자식 기록은 ON DELETE CASCADE)
  delete from moapet.pets where owner_id = v_uid and id = any(v_pids);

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
$ds_src$
    when 'clear_cv' then $ds_src$
do $demo_cv_clean$
declare u uuid := (select id from _demo_target);
begin
  if u is null then raise exception '_demo_target 이 비어 있습니다. demo/00-header.sql 을 먼저 실행하세요.'; end if;
  delete from resume_archive.info_requests where owner_id = u and id::text like 'de30de30-%';
  delete from resume_archive.access_logs   where owner_id = u and user_agent = 'DEMO-DATA';
  delete from resume_archive.access_codes  where owner_id = u and id::text like 'de30de30-%';
  delete from resume_archive.items         where owner_id = u and id::text like 'de30de30-%';
  delete from resume_archive.sections      where owner_id = u and id::text like 'de30de30-%';
  update resume_archive.profile set full_name='', role='', summary='', email='', phone='', location='',
         links='[]'::jsonb, en='{}'::jsonb
   where owner_id = u and email = 'hong.demo@example.com' and full_name = '홍길동';
  raise notice '[DEMO CV] 정리 완료';
end
$demo_cv_clean$;
$ds_src$
    when 'clear_workout' then $ds_src$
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
$ds_src$
    when 'clear_business' then $ds_src$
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
$ds_src$
    when 'clear_cnc' then $ds_src$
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
$ds_src$
    end
$ds_fn$;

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
