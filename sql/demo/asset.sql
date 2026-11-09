-- ============================================================
-- [데모] Asset 서비스 체험용 가짜 데이터 (자산 27 · 처분 7 · 거래 6 · 경험치 6)
-- 전제: 00-header.sql 이 임시 테이블 _demo_target(id, email) 에 대상 계정 1건을 넣어 둔 상태.
-- · 추가만 합니다. 기존 데이터는 지우거나 덮어쓰지 않습니다(on conflict do nothing / 없는 키만 추가).
-- · 표식: 이름 "[데모] ", 메모 끝 "(체험용 가짜 데이터)", id 접두사 demo_<계정앞12자리>_ .
--   정리는 asset-cleanup.sql 이 이 id 접두사만 정확히 골라 지웁니다.
-- · 멱등: 같은 계정에 이미 데모(a01)가 있으면 아무것도 하지 않고 건너뜁니다.
--
-- 화면이 읽는 곳(코드 확인 결과)
--  1) 앱 본체는 account_sync_state.entries(JSON, 키 'assets/<id>' 등)를 읽어 기기에 내려받습니다(자동 저장).
--  2) 예전 수동 저장용 표(assets·disposals·transactions)는 "계정 기록이 비어 있을 때 1회 가져오기"와 설정의
--     '내려받기/개수 확인'에서 읽습니다. → 두 곳에 같은 내용을 넣습니다.
--  3) 이미 예전 표에 내 실제 기록이 있는데 entries 가 비어 있으면, entries 를 만들면 그 가져오기가
--     건너뛰어져 실제 기록이 화면에서 빠질 수 있으므로, 이 경우에만 표에만 넣습니다(앱이 처음 열 때 함께 가져옴).
-- · 증빙 사진은 파일(Storage)이 필요해 넣지 않습니다. 위치(GPS)·비밀번호·키·실제 개인정보 없음.
-- ============================================================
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
