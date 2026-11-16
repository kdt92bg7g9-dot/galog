/* Workout · 기록 조합 분석(2026-11-16 대표 지시) — 공통 엔진 /kr/datasmith-insight.js 를 씁니다.
   운동·세트·구간·종목 기록·식단·체성분 기록을 하루 단위로 묶어, 하나·둘·셋 조합과 결과(기록 향상·통증 메모·체지방 감소·골격근 증가)를 비교합니다.
   FIELDS: 서버 표의 칸마다 어디에 쓰는지('-' 로 시작하면 쓰지 않는 이유). 새 칸을 만들면 여기와 분석에 함께 넣습니다(scripts/check-insight-coverage.js). */
(function () {
  var FIELDS = {
    wk_sessions: { id: '-', user_id: '-', sport: '종목', title: '-:이름표(종목·부위로 셈)', parts: '부위', started_at: '날짜·시각대', ended_at: '-:끝난 시각(운동 시간으로 셈)', duration_sec: '운동 시간', note: '메모 낱말(통증·피곤·음주)', created_at: '-', is_public: '함께 보기 공개' },
    wk_sets: { id: '-', session_id: '-', user_id: '-', exercise_key: '운동 종류·기록 향상', exercise_name: '-:이름(종류로 셈)', part: '부위', set_no: '세트 수', reps: '반복·기록 향상', weight_kg: '무게·운동량', rest_sec: '쉬는 시간', done_at: '날짜', active_sec: '움직인 시간' },
    wk_laps: { id: '-', session_id: '-', user_id: '-', lap_no: '구간 수', label: '-:구간 이름', duration_sec: '구간 시간', vals: '-:종목별 값(종목 기록으로 셈)', note: '메모 낱말', done_at: '날짜' },
    wk_session_metrics: { session_id: '-', user_id: '-', sport: '-:종목(운동 기록에서 셈)', mkey: '종목 기록 종류', label: '-:이름', unit: '-:단위', value: '종목 기록 값', started_at: '날짜' },
    wk_meals: { id: '-', user_id: '-', eaten_on: '날짜', meal_type: '야식', name: '-:음식 이름', kcal: '열량', carb_g: '탄수화물', protein_g: '단백질', fat_g: '지방', sugar_g: '당', sodium_mg: '나트륨', source: '-:입력 방법', estimated: '-:어림값 표시', memo: '메모 낱말', created_at: '-' },
    wk_body_logs: { id: '-', user_id: '-', measured_at: '날짜', data: '체지방·골격근 변화(결과)', created_at: '-' },
    wk_plans: { user_id: '-', days_per_week: '계획보다 많이 운동한 주', split: '-:요일별 계획(화면 안내용)', updated_at: '-', report_defs: '-:보고서 설정' },
    wk_profile: { user_id: '-', sex: '-:개인 정보(분석에 쓰지 않음)', height_cm: '-:개인 정보', weight_kg: '-:개인 정보(체성분 기록으로 셈)', birth_year: '-:개인 정보', consent_at: '-', updated_at: '-' },
    wk_custom_exercises: { '*': '-:직접 만든 운동 이름(세트 기록으로 셈)' },
    wk_flows: { '*': '-:운동 순서 모음(실제 운동 기록으로 셈)' },
    wk_party_members: { party_id: '-', user_id: '-', status: '-:참여 상태', state: '-', state_at: '-', created_at: '함께 운동에 참여한 날' },
    wk_party_cheers: { id: '-', party_id: '-', from_id: '-', to_id: '-', at: '응원을 받은 날' },
    wk_advice: { id: '-', session_id: '-', user_id: '-', body: '-:조언 글', created_at: '전문가 조언을 받은 날' },
    wk_likes: { session_id: '-', user_id: '-', created_at: '-:다른 분의 좋아요(내 기록이 아님)' },
    wk_parties: { '*': '-:함께 운동 방(참여 기록으로 셈)' }, wk_community: { '*': '-:커뮤니티 설정' }, wk_titles: { '*': '-:칭호' }, wk_reports: { '*': '-:신고(관리자)' }, wk_flow_reports: { '*': '-:신고(관리자)' },
    wk_experts: { '*': '-:전문가 심사(관리자)' }, wk_expert_requests: { '*': '-:전문가 신청(관리자)' }
  };
  var SPAN = 150, DAY = 864e5;
  function sb() { return window.__dsGateSb; }
  function all(q) { return Promise.resolve(q).then(function (r) { return (r && r.data) || []; }).catch(function () { return []; }); }
  function load() {
    var c = sb(), I = window.DSInsight; if (!c || !I) return null;
    var since = new Date(Date.now() - SPAN * DAY).toISOString(), sinceD = since.slice(0, 10);
    return Promise.all([
      all(c.from('wk_sessions').select('id,sport,parts,started_at,duration_sec,note,is_public').gte('started_at', since).limit(2000)),
      all(c.from('wk_sets').select('exercise_key,part,set_no,reps,weight_kg,rest_sec,done_at,active_sec').order('done_at', { ascending: true }).limit(20000)),
      all(c.from('wk_meals').select('eaten_on,meal_type,kcal,carb_g,protein_g,fat_g,sugar_g,sodium_mg,memo').gte('eaten_on', sinceD).limit(5000)),
      all(c.from('wk_body_logs').select('measured_at,data').order('measured_at', { ascending: true }).limit(500)),
      all(c.from('wk_laps').select('duration_sec,note,done_at,lap_no').gte('done_at', since).limit(5000)),
      all(c.from('wk_session_metrics').select('mkey,label,unit,value,started_at').gte('started_at', since).limit(5000)),
      all(c.from('wk_plans').select('days_per_week').limit(1)),
      all(c.from('wk_party_members').select('created_at').gte('created_at', since).limit(1000)),
      all(c.from('wk_party_cheers').select('at').gte('at', since).limit(3000)),
      all(c.from('wk_advice').select('created_at').gte('created_at', since).limit(1000))
    ]).then(function (R) {
      var ses = R[0], sets = R[1], meals = R[2], body = R[3], laps = R[4], mets = R[5], plan = R[6][0];
      var days = {}, from = Date.now() - SPAN * DAY;
      if (!ses.length) return { days: {}, meta: {}, outcomes: {}, empty: '운동 기록이 쌓이면 여러 기록이 겹친 날과 기록 향상·통증 메모를 비교해 보여 드립니다.' };
      var first = ses.reduce(function (m, s) { var t = new Date(s.started_at).getTime(); return Math.min(m, t); }, Date.now());
      for (var t = Math.max(first, from); t <= Date.now(); t += DAY) days[I.dk(t)] = { f: {}, o: {} };   /* 쉰 날도 「운동 안 한 날」로 셉니다 */
      function D(t) { var k = I.dk(t); return days[k] || null; }
      function add(t, k, v) { var d = D(t); if (d) d.f[k] = (d.f[k] || 0) + v; }
      function flag(t, k) { var d = D(t); if (d) d.f[k] = true; }
      var meta = { trained: { label: '운동한 날', streak: true }, dur: { label: '운동 시간', kind: 'num', unit: '분', sum: true }, vol: { label: '운동량(무게×횟수)', kind: 'num', unit: 'kg', sum: true },
        setn: { label: '세트 수', kind: 'num', unit: '세트' }, rest: { label: '세트 사이 쉬는 시간', kind: 'num', unit: '초' }, act: { label: '움직인 시간', kind: 'num', unit: '초' }, morning: { label: '아침 운동' }, night: { label: '저녁·밤 운동' },
        rest2: { label: '이틀 이상 쉰 뒤 운동' }, pub: { label: '함께 보기에 공개한 운동' }, kcal: { label: '먹은 열량', kind: 'num', unit: 'kcal' }, prot: { label: '단백질', kind: 'num', unit: 'g' }, carb: { label: '탄수화물', kind: 'num', unit: 'g' },
        fat: { label: '지방', kind: 'num', unit: 'g' }, sugar: { label: '당', kind: 'num', unit: 'g' }, sod: { label: '나트륨', kind: 'num', unit: 'mg' }, late: { label: '야식 먹은 날' }, tired: { label: '피곤·잠 부족 메모' }, drink: { label: '음주 메모' },
        lapMin: { label: '구간 운동 시간', kind: 'num', unit: '분' }, laps: { label: '구간 수', kind: 'num', unit: '개' }, overPlan: { label: '계획보다 많이 운동한 주' }, party: { label: '함께 운동에 참여한 날' }, cheer: { label: '응원을 받은 날' }, advice: { label: '전문가 조언을 받은 날' } };
      var lastTrain = 0;
      ses.slice().sort(function (a, b) { return new Date(a.started_at) - new Date(b.started_at); }).forEach(function (s) {
        var t = new Date(s.started_at).getTime(), h = new Date(t).getHours(); if (!D(t)) return;
        flag(t, 'trained'); add(t, 'dur', Math.round((s.duration_sec || 0) / 60));
        if (h >= 5 && h < 11) flag(t, 'morning'); else if (h >= 18 || h < 4) flag(t, 'night');
        if (lastTrain && t - lastTrain >= 2 * DAY + 12 * 36e5) flag(t, 'rest2'); lastTrain = t;
        if (s.is_public) flag(t, 'pub');
        if (s.sport) { var k = 'sp:' + s.sport; meta[k] = meta[k] || { label: s.sport + ' 한 날' }; flag(t, k); }
        (s.parts || []).forEach(function (p) { var k = 'pt:' + p; meta[k] = meta[k] || { label: p + ' 운동한 날', streak: true }; flag(t, k); });
        var n = s.note || ''; if (/피곤|잠\s*(부족|못)|수면\s*부족|졸/.test(n)) flag(t, 'tired'); if (/술|음주|숙취/.test(n)) flag(t, 'drink');
        if (/통증|아프|아팠|결림|부상|삐|저림/.test(n)) { var d0 = D(t); if (d0) d0.o.pain = true; }
      });
      /* 기록 향상: 운동 종류마다 지금까지의 가장 높은 추정 1회 최대 무게를 넘은 날 */
      var best = {};
      sets.forEach(function (x) {
        var t = new Date(x.done_at).getTime(), w = +x.weight_kg || 0, r = +x.reps || 0; if (!isFinite(t)) return;
        var e = w * (1 + r / 30), k = x.exercise_key || '';
        if (t >= from && D(t)) {
          add(t, 'vol', w * r); add(t, 'setn', 1); if (x.rest_sec) add(t, 'rest', +x.rest_sec); if (x.active_sec) add(t, 'act', +x.active_sec);
          if (x.part) { var pk = 'pt:' + x.part; meta[pk] = meta[pk] || { label: x.part + ' 운동한 날', streak: true }; flag(t, pk); }
          if (k && best[k] && e > best[k] * 1.005 && w > 0) D(t).o.pr = true;
        }
        if (k && e > (best[k] || 0)) best[k] = e;
      });
      Object.keys(days).forEach(function (k) { var d = days[k]; if (d.f.setn && d.f.rest) d.f.rest = Math.round(d.f.rest / d.f.setn); });
      meals.forEach(function (m) {
        var t = new Date(m.eaten_on + 'T12:00:00').getTime(); add(t, 'kcal', +m.kcal || 0); add(t, 'prot', +m.protein_g || 0); add(t, 'carb', +m.carb_g || 0); add(t, 'fat', +m.fat_g || 0); add(t, 'sugar', +m.sugar_g || 0); add(t, 'sod', +m.sodium_mg || 0);
        if (/야식/.test(m.meal_type || '')) flag(t, 'late'); if (/술|음주/.test(m.memo || '')) flag(t, 'drink');
      });
      laps.forEach(function (l) { var t = new Date(l.done_at).getTime(); add(t, 'lapMin', Math.round((l.duration_sec || 0) / 60)); add(t, 'laps', 1); if (/통증|아프|결림/.test(l.note || '')) { var d1 = D(t); if (d1) d1.o.pain = true; } });
      mets.forEach(function (m) { var t = new Date(m.started_at).getTime(), k = 'm:' + m.mkey; meta[k] = meta[k] || { label: (m.label || m.mkey) + (m.unit ? '(' + m.unit + ')' : ''), kind: 'num', unit: m.unit || '' }; add(t, k, +m.value || 0); });
      R[7].forEach(function (x) { flag(new Date(x.created_at).getTime(), 'party'); }); R[8].forEach(function (x) { flag(new Date(x.at).getTime(), 'cheer'); }); R[9].forEach(function (x) { flag(new Date(x.created_at).getTime(), 'advice'); });
      /* 체성분: 바로 앞 측정보다 체지방이 줄었거나 골격근이 늘었으면 그날 결과로 표시 */
      for (var i = 1; i < body.length; i++) {
        var a = body[i - 1].data || {}, b = body[i].data || {}, t2 = new Date(body[i].measured_at + 'T12:00:00').getTime(), d2 = D(t2); if (!d2) continue;
        if (a.body_fat_kg != null && b.body_fat_kg != null && +b.body_fat_kg < +a.body_fat_kg) d2.o.fatDown = true;
        if (a.skeletal_muscle_kg != null && b.skeletal_muscle_kg != null && +b.skeletal_muscle_kg > +a.skeletal_muscle_kg) d2.o.muscleUp = true;
      }
      if (plan && plan.days_per_week) {   /* 그 주(월~일)에 계획보다 많이 운동했으면 그 주의 날들에 표시 */
        var wk = {}; Object.keys(days).forEach(function (k) { var dt = new Date(k + 'T12:00:00'), m0 = new Date(dt); m0.setDate(dt.getDate() - ((dt.getDay() + 6) % 7)); var w = I.dk(m0.getTime()); (wk[w] = wk[w] || []).push(k); });
        Object.keys(wk).forEach(function (w) { var n = wk[w].filter(function (k) { return days[k].f.trained; }).length; if (n > plan.days_per_week) wk[w].forEach(function (k) { days[k].f.overPlan = true; }); });
      }
      /* 규칙: 같은 부위를 3일 넘게 이어서 했는데 통증 메모가 있으면 */
      var rules = [], today = I.dk(Date.now()), run = 0, dd = today;
      while (days[dd] && days[dd].f.trained) { run++; dd = I.addDay(dd, -1); }
      if (run >= 6) rules.push({ title: run + '일 연속 운동했습니다', body: '쉬는 날 없이 이어 가면 회복이 늦어질 수 있습니다. 하루 이틀 가볍게 쉬거나 다른 부위를 해 보시길 바랍니다.' });
      return { days: days, meta: meta, rules: rules,
        outcomes: { pr: { label: '기록 향상', lag: 0 }, pain: { label: '통증 메모', lag: 1 }, fatDown: { label: '체지방이 줄어든 측정', lag: 14 }, muscleUp: { label: '골격근이 늘어난 측정', lag: 14 } },
        empty: '운동·식단·체성분 기록이 더 쌓이면, 여러 기록이 겹친 날과 기록 향상·통증 메모를 비교해 보여 드립니다.', note: '참고용 비교이며 의학적 판단이 아닙니다. 기기에서만 계산하고 기록을 바꾸지 않습니다.' };
    });
  }
  window.DSInsightSvc = window.DSInsightSvc || {};
  window.DSInsightSvc.workout = { load: load, FIELDS: FIELDS };
})();
