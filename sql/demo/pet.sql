-- ============================================================
-- Pet 체험(데모) 가짜 데이터 — 삽입
--   · 선행: demo/00-header.sql (임시 테이블 _demo_target 에 대상 계정 1건)
--   · 화면(앱)은 user_state.payload(JSON)에서 읽습니다 → 반려동물 3마리의 기록 전부를 payload 에 "병합"으로 추가합니다.
--     (기존 pets·기록·설정은 그대로 두고, id 가 'demo-' 로 시작하는 항목만 추가)
--   · 같은 내용을 moapet 관계 테이블(pets·weights·walks·feed_logs·activities·vaccinations·ingredient_scans·care_checks)에도 넣습니다.
--   · 표식: 이름 접두 '[데모] ' / JSON id 접두 'demo-' / 관계 테이블은 id 를 (계정+데모키)로 고정한 uuid.
--   · 멱등: 이미 있는 데모 반려동물은 건너뜁니다(두 번 실행해도 중복 없음). 정리는 demo/pet-cleanup.sql.
--   · 위치(GPS) 좌표·경로 없음. 산책은 시간·거리 숫자와 장소 "이름"만 담습니다.
--   · ⚠ 앱을 열어 둔 채 실행하면 앱이 이전 상태를 다시 저장할 수 있어요. 실행 후 앱을 새로고침하세요.
-- ============================================================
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
