-- ============================================================
-- DATASMITH 체험용 가짜 데이터(데모) — Workout (운동 기록 · 인바디 · 식단 · 루틴 · 기록 방식)
-- ⚠ 테스트(스테이징) 전용. 00-header.sql 이 _demo_target 에 대상 계정 1건을 넣은 뒤 실행합니다.
-- · "추가"만 합니다. 기존 데이터는 지우거나 덮어쓰지 않습니다(같은 키가 이미 있으면 건너뜀).
-- · 다시 실행해도 중복이 생기지 않습니다(행 id 가 계정+번호로 고정 · on conflict do nothing).
-- · 데모 표식: 행 id 가 'de3000NN' 으로 시작(NN: 01 운동 · 02 세트 · 03 구간 · 04 기록방식 · 05 직접 종목 · 06 인바디 · 07 식단).
--   프로필·루틴은 id 가 없어 값으로 표시(프로필 consent_at=2000-01-01 / 루틴 split 항목에 "demo":true).
-- · 지우기: sql/demo/workout-cleanup.sql
-- · 가짜 수치입니다(실제 사람의 건강정보 아님 · 의학적 판단 용도 아님). 위치(GPS) 값은 넣지 않습니다.
-- ============================================================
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
