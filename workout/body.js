/* Workout — 내 신체 정보 · 체성분 누적 · 예상 소모 칼로리 · 참고용 분석
   · 신체 정보는 건강 관련 정보이므로 별도 동의를 받고, 본인에게만 보이며(RLS) 커뮤니티·다른 이용자에게 절대 공개되지 않습니다. 동의 철회 시 삭제됩니다.
   · 체성분 사진은 DATASMITH 로 보내지 않습니다. 이용자가 쓰는 외부 AI 도구로 JSON 으로 바꾼 값만 올립니다. DATASMITH 는 AI·외부 API 를 호출하지 않습니다.
   · 칼로리와 분석은 일반적인 공개 기준으로 계산한 "추정·참고" 값이며 의학적 진단·처방이 아닙니다. */
(function () {
  'use strict';
  var C = window.WK_CORE; if (!C) return;
  var S = C.S, esc = C.esc, ACT = C.ACT, toast = C.toast, MAIL = '<a href="mailto:admin@datasmith.co.kr">관리팀</a>';
  var REF_DATE = '2026-11-09';
  var LIM = { weight_kg: [20, 400, '체중', 'kg'], skeletal_muscle_kg: [5, 100, '골격근량', 'kg'], body_fat_kg: [1, 200, '체지방량', 'kg'], body_fat_pct: [1, 70, '체지방률', '%'], bmi: [8, 70, 'BMI', ''], bmr_kcal: [500, 5000, '기초대사량', 'kcal'], visceral_fat_level: [1, 30, '내장지방 레벨', ''], total_body_water_l: [10, 100, '체수분', 'L'], inbody_score: [0, 150, '결과지 종합 점수(기기 제공 값)', '점'],
    /* 부위별 근육량(결과지의 「부위별 근육분석」) — 좌우 균형을 보는 데만 씁니다(v3.15.16) */
    seg_right_arm_kg: [0.3, 20, '오른팔 근육량', 'kg'], seg_left_arm_kg: [0.3, 20, '왼팔 근육량', 'kg'], seg_trunk_kg: [5, 60, '몸통 근육량', 'kg'], seg_right_leg_kg: [1, 30, '오른다리 근육량', 'kg'], seg_left_leg_kg: [1, 30, '왼다리 근육량', 'kg'] };
  var PROMPT = '첨부한 "체성분 분석 결과지" 사진을 읽고, 아래 JSON 형식으로만 답해 주시길 바랍니다.\n'
    + '- 설명, 마크다운, 코드블록 없이 JSON 하나만 출력합니다.\n- 결과지에 없거나 읽기 어려운 값은 null 로 두고, 절대 추측하지 마시길 바랍니다.\n- 숫자만 쓰고 단위는 쓰지 마시길 바랍니다.\n- 이름·ID·전화번호 등 개인 식별 정보는 절대 포함하지 마시길 바랍니다.\n- 측정일은 YYYY-MM-DD 형식입니다.\n\n'
    + '{\n  "schema": "datasmith-inbody-v1",\n  "measured_at": "YYYY-MM-DD",\n  "weight_kg": null,\n  "skeletal_muscle_kg": null,\n  "body_fat_kg": null,\n  "body_fat_pct": null,\n  "bmi": null,\n  "bmr_kcal": null,\n  "visceral_fat_level": null,\n  "total_body_water_l": null,\n  "inbody_score": null,\n  "seg_right_arm_kg": null,\n  "seg_left_arm_kg": null,\n  "seg_trunk_kg": null,\n  "seg_right_leg_kg": null,\n  "seg_left_leg_kg": null\n}';
  var BODYMISS = '<div class="card"><h2>신체·체성분 기능을 준비하고 있습니다</h2><p class="sub">아직 준비 중입니다. 준비되면 바로 쓸 수 있습니다. 문의: ' + MAIL + '</p></div>';

  function fmt(v, d) { if (v == null || !isFinite(v)) return '-'; var m = Math.pow(10, d == null ? 1 : d); return (Math.round(v * m) / m).toLocaleString('ko-KR'); }
  function load() {
    var sb = S.sb;
    return Promise.all([sb.from('wk_profile').select('*').maybeSingle(), sb.from('wk_body_logs').select('*').order('measured_at', { ascending: false }).limit(500)]).then(function (r) {
      S.ext.body = !r[0].error && !r[1].error;
      S.profile = r[0].error ? null : (r[0].data || null); S.body = r[1].error ? [] : (r[1].data || []);
    });
  }

  /* ---------- 몸무게 · 칼로리 ---------- */
  function weightKg() {
    var p = S.profile && +S.profile.weight_kg, b = S.body[0] && +S.body[0].data.weight_kg;
    if (p && b) return new Date(S.body[0].measured_at) > new Date(S.profile.updated_at) ? b : p;
    return p || b || 0;
  }
  var RUN = [[6.4, 6.0], [8.0, 8.3], [9.7, 9.8], [11.3, 11.0], [12.9, 11.8], [14.5, 12.8], [16.1, 14.5]];
  function runMet(kmh) { if (kmh <= RUN[0][0]) return RUN[0][1]; for (var i = 1; i < RUN.length; i++) if (kmh <= RUN[i][0]) { var a = RUN[i - 1], b = RUN[i]; return a[1] + (b[1] - a[1]) * (kmh - a[0]) / (b[0] - a[0]); } return RUN[RUN.length - 1][1]; }
  var MET = { golf: 4.3, baseball: 5, soccer: 7, tennis: 7.3, etc: 4 };
  function distKm(s) {
    var d = 0; S.metrics.forEach(function (m) { if (m.session_id === s.id && /거리/.test(m.mkey)) d += m.unit === 'm' ? +m.value / 1000 : m.unit === 'km' ? +m.value : 0; }); return d;
  }
  function kcalOf(s, sets) {
    var w = weightKg(), dur = s.duration_sec || 0; if (!w || !dur) return null;
    var hrs = dur / 3600, met;
    if (s.sport === 'gym') {
      var act = 0; sets.forEach(function (x) { act += x.active_sec != null ? x.active_sec : Math.min(120, x.reps * 3); });
      act = Math.min(act, dur); return Math.round(w * (6 * act / 3600 + 2 * (dur - act) / 3600));
    }
    if (s.sport === 'running') { var km = distKm(s); met = km > 0 ? runMet(km / hrs) : 8; }
    else met = MET[s.sport] || 4;
    return Math.round(met * w * hrs);
  }
  function sessKcal(s) { return kcalOf(s, S.sets.filter(function (x) { return x.session_id === s.id; })); }
  var NOTEK = '<span class="sub">운동 종목·시간·체중으로 계산한 추정치입니다. 실제와 차이가 클 수 있습니다.</span>';
  function doneKpi(s, sets) {
    var k = kcalOf(s, sets); if (k == null) return weightKg() ? '' : '<div class="kpi"><div class="l">예상 소모 칼로리</div><div class="v" style="font-size:13px">설정에서 몸무게를 적으면 보여 드립니다</div><button type="button" class="btn sm" data-act="tab" data-v="set" style="margin-top:6px" data-ds-new="2026-11-16">정보 입력하러 가기</button></div>';
    return '<div class="kpi"><div class="l">예상 소모 칼로리</div><div class="v num">약 ' + k.toLocaleString('ko-KR') + 'kcal</div><div class="s">추정치</div></div>';
  }
  function sessLine(s, st) { var k = kcalOf(s, st); return k == null ? '' : '<p class="sub" style="margin-top:8px">예상 소모 칼로리 약 <b>' + k.toLocaleString('ko-KR') + 'kcal</b> (추정)</p>'; }
  function repKpi(ss) {
    if (!weightKg()) return ''; var t = 0, n = 0; ss.forEach(function (s) { var k = sessKcal(s); if (k != null) { t += k; n++; } });
    return n ? '<div class="kpi"><div class="l">예상 소모 칼로리</div><div class="v num">약 ' + t.toLocaleString('ko-KR') + 'kcal</div><div class="s">추정 · ' + n + '회 합계</div></div>' : '';
  }

  /* ---------- 대시보드 분석(참고용, 규칙 기반) ---------- */
  function age() { var b = S.profile && S.profile.birth_year; return b ? new Date().getFullYear() - b : 0; }
  function bmrEst() {
    var L = S.body[0] && +S.body[0].data.bmr_kcal; if (L) return { v: L, src: '체성분 값' };
    var p = S.profile, w = weightKg(); if (!p || !p.height_cm || !w || !p.sex || !age()) return null;
    var base = 10 * w + 6.25 * p.height_cm - 5 * age(); return { v: Math.round(base + (p.sex === 'male' ? 5 : p.sex === 'female' ? -161 : -78)), src: '추정식(Mifflin-St Jeor)' };
  }
  function analysis() {
    var p = S.profile, w = weightKg(), L = S.body[0] && S.body[0].data, P = S.body[1], out = { st: [], ex: [], di: [] }, now = Date.now();
    var h = p && +p.height_cm, bmi = L && L.bmi ? +L.bmi : (h && w ? w / Math.pow(h / 100, 2) : 0);
    if (bmi) {
      var cat = bmi < 18.5 ? '기준보다 낮음' : bmi < 23 ? '기준 범위' : bmi < 25 ? '기준보다 조금 높음' : '기준보다 높음';   /* 2026-11-13: 「비만」 같은 낙인처럼 느껴질 말 대신 기준과의 차이로(구간 값은 대한비만학회 기준 그대로) */
      out.st.push('BMI ' + fmt(bmi) + ' — 대한비만학회 기준과 비교하면 <b>' + cat + '</b>입니다. 키와 체중만으로 본 값이라 근육량이 많으면 실제와 다를 수 있습니다.');
    }
    if (h) out.st.push('BMI 22 기준 표준 체중은 약 <b>' + fmt(22 * Math.pow(h / 100, 2)) + 'kg</b>입니다 (참고용 숫자일 뿐 목표 체중은 아닙니다).');
    if (L && L.body_fat_pct && p && (p.sex === 'male' || p.sex === 'female')) {
      var rg = p.sex === 'male' ? [10, 20] : [18, 28], f = +L.body_fat_pct;
      out.st.push('체지방률 ' + fmt(f) + '% — 일반적으로 참고하는 범위(' + (p.sex === 'male' ? '남' : '여') + ' ' + rg[0] + '~' + rg[1] + '%)보다 ' + (f > rg[1] ? '<b>높은</b>' : f < rg[0] ? '<b>낮은</b>' : '<b>안</b>') + (f >= rg[0] && f <= rg[1] ? ' 범위입니다.' : ' 편입니다.'));
    }
    if (S.body[0] && P) {
      var a = S.body[0].data, b = P.data, days = Math.round((new Date(S.body[0].measured_at) - new Date(P.measured_at)) / 864e5), parts = [];
      [['weight_kg', '체중', 'kg'], ['skeletal_muscle_kg', '골격근량', 'kg'], ['body_fat_kg', '체지방량', 'kg']].forEach(function (k) { if (a[k[0]] != null && b[k[0]] != null) { var d = +a[k[0]] - +b[k[0]]; parts.push(k[1] + ' ' + (d > 0 ? '+' : '') + fmt(d) + k[2]); } });
      if (parts.length && days > 0) out.st.push('직전 측정(' + days + '일 전) 대비: ' + parts.join(' · ') + '. 측정 시간·수분 상태에 따라 체성분 값은 흔들릴 수 있습니다.');
    }
    var d7 = C.done().filter(function (s) { return now - new Date(s.started_at) <= 7 * 864e5; }), min7 = d7.reduce(function (a, s) { return a + (s.duration_sec || 0); }, 0) / 60, gym7 = {};
    d7.forEach(function (s) { if (s.sport === 'gym') gym7[C.dstr(s.started_at)] = 1; });
    var gd = Object.keys(gym7).length, kc7 = 0; d7.forEach(function (s) { var k = sessKcal(s); if (k) kc7 += k; });
    out.ex.push('최근 7일: 운동 ' + d7.length + '회 · 약 ' + Math.round(min7) + '분' + (kc7 ? ' · 소모 추정 약 ' + kc7.toLocaleString('ko-KR') + 'kcal' : '') + '.');
    out.ex.push('WHO(2020) 성인 신체활동 지침은 <b>주 150~300분의 중강도 유산소</b>(또는 그 절반의 고강도)와 <b>주 2일 이상 근력운동</b>을 권장합니다. 이번 주 근력운동은 ' + gd + '일입니다' + (gd < 2 ? ' — 무리하지 않게 조금씩 늘려 보시길 바랍니다.' : '.'));
    if (L && L.body_fat_pct && p && (p.sex === 'male' || p.sex === 'female') && +L.body_fat_pct > (p.sex === 'male' ? 20 : 28)) out.ex.push('체지방을 줄이고 싶다면 유산소와 근력운동을 함께, 강도는 천천히 올리는 방식이 일반적으로 안내됩니다.');
    if (L && L.skeletal_muscle_kg && S.body[1] && S.body[1].data.skeletal_muscle_kg != null && +L.skeletal_muscle_kg < +S.body[1].data.skeletal_muscle_kg) out.ex.push('골격근량이 직전보다 줄었습니다. 수면·식사량·운동 강도를 함께 점검해 보세요(측정 오차도 있을 수 있습니다).');
    var bm = bmrEst();
    if (bm) out.di.push('기초대사량 약 ' + bm.v.toLocaleString('ko-KR') + 'kcal (' + bm.src + '). 하루 필요 에너지는 활동량에 따라 이보다 큽니다.');
    if (w) out.di.push('근력운동을 하는 성인은 체중 1kg당 단백질 약 <b>1.2~2.0g</b>(체중 ' + fmt(w, 0) + 'kg 기준 ' + fmt(w * 1.2, 0) + '~' + fmt(w * 2, 0) + 'g)을 안내하는 경우가 많습니다. 신장 질환 등이 있으면 맞지 않을 수 있습니다.');
    out.di.push('식사는 채소·과일·통곡물·단백질을 고르게, 체중 조절은 급격하지 않게(주당 체중의 약 0.5~1% 이내) 하는 것이 일반적인 원칙입니다.');
    return out;
  }
  /* ---------- 나이·체성분에 맞춘 참고 (v3.15.16, 2026-11-13 대표 지시) ----------
     설정의 출생연도·키·몸무게·성별과 최근 체성분 값으로, 운동량 분석·회복·신체 분석에 함께 쓰는 「신경 쓸 점」을 만듭니다.
     · 나이대 기준: WHO 신체활동 지침(2020) — 청소년 매일 60분, 성인 주 150~300분 + 근력 주 2일, 65세 이상은 균형·근력 운동 주 3일 이상.
     · 회복 시간 보정(ageMul): 나이가 들수록 회복이 느려지는 경향을 반영한 추정값(50세 이상 1.15배, 65세 이상 1.3배). 개인차가 큽니다.
     · 좌우 근육량 차이는 10% 이상일 때만 알립니다(측정 오차를 고려한 보수적 기준). 의학적 판단이 아닙니다. */
  function ageMul() { var a = age(); return a >= 65 ? 1.3 : a >= 50 ? 1.15 : 1; }
  /* 자동 추천이 올리는 속도를 조절할 때 쓰는 값(2026-11-18 대표 지시). 이용자가 「내 나이 · 체성분 반영」을 켠 경우에만 불립니다.
     need: 몇 번 이어서 채워야 올리는지 · cap: 무게를 한 번에 올리는 최대 폭(kg) · noW: 무게 올리기를 권하지 않음 · why: 화면에 보일 이유.
     표준 중량 같은 수치는 만들지 않습니다 — 속도만 늦춥니다(추정, 개인차 큼). */
  function pace() {
    var p = S.profile; if (!p) return null;
    var a = age(), w = weightKg(), L = S.body[0] && S.body[0].data, P = S.body[1] && S.body[1].data, h = +p.height_cm, o = { need: 1, cap: 0, noW: false, why: '' }, why = [];
    var bmi = L && L.bmi ? +L.bmi : (h && w ? w / Math.pow(h / 100, 2) : 0);
    if (a && a < 18) { o.noW = true; o.need = 2; why.push('나이'); }
    else if (a >= 50) { o.need = 2; o.cap = 2.5; why.push('나이'); }
    else if (a >= 40) o.cap = 2.5;
    var slow = false;
    if (L && P && L.skeletal_muscle_kg != null && P.skeletal_muscle_kg != null && +L.skeletal_muscle_kg < +P.skeletal_muscle_kg - 0.3) slow = true;   /* 골격근량이 직전보다 줄었음 → 회복 먼저 */
    if (bmi && bmi < 18.5) slow = true;
    if (L && L.body_fat_pct != null && (p.sex === 'male' || p.sex === 'female') && +L.body_fat_pct < (p.sex === 'male' ? 10 : 18)) slow = true;
    if (slow) { o.need = 2; o.cap = 2.5; why.push('체성분'); }
    o.why = why.join(' · ');
    return o;
  }
  function tips() {
    var out = [], a = age(), p = S.profile, w = weightKg(), L = S.body[0] && S.body[0].data, P = S.body[1] && S.body[1].data, h = p && +p.height_cm;
    if (!p) return out;
    var bmi = L && L.bmi ? +L.bmi : (h && w ? w / Math.pow(h / 100, 2) : 0);
    if (a) {
      if (a < 18) out.push({ k: '나이', part: '', t: a + '세 — 청소년은 매일 60분 이상 몸을 움직이는 것이 권장됩니다. 무거운 최대 중량보다 바른 자세와 가벼운 무게로 횟수를 채우는 방식이 안전합니다.' });
      else if (a >= 65) out.push({ k: '나이', part: '다리', t: a + '세 — 근력운동과 함께 균형 잡기 운동(한 발 서기, 의자에서 일어서기 등)을 주 3일 이상 넣는 것이 권장됩니다. 회복 시간은 30% 길게 잡았습니다. 다리 운동은 낙상 예방에 특히 도움이 됩니다.' });
      else if (a >= 50) out.push({ k: '나이', part: '다리', t: a + '세 — 근육이 줄기 쉬운 때라 근력운동을 주 2일 이상 꾸준히 하는 것이 중요합니다. 준비운동을 넉넉히 하고, 회복 시간은 15% 길게 잡았습니다.' });
      else if (a >= 40) out.push({ k: '나이', part: '', t: a + '세 — 준비운동과 마무리 스트레칭을 넉넉히 하고, 무게는 한 번에 크게 올리기보다 조금씩 올리는 방식이 부상 예방에 도움이 됩니다.' });
    }
    if (bmi >= 30) out.push({ k: '체중', part: '다리', t: 'BMI ' + fmt(bmi) + ' — 무릎·발목 부담이 큰 달리기·점프보다 걷기·자전거·수영처럼 충격이 적은 운동으로 시간을 채우는 것부터 권합니다.' });
    else if (bmi >= 25) out.push({ k: '체중', part: '', t: 'BMI ' + fmt(bmi) + ' — 달리기처럼 충격이 큰 운동은 시간을 천천히 늘리고, 걷기·자전거를 섞으면 관절 부담이 줄어듭니다.' });
    else if (bmi && bmi < 18.5) out.push({ k: '체중', part: '', t: 'BMI ' + fmt(bmi) + ' — 유산소를 길게 하기보다 근력운동과 충분한 식사를 먼저 챙기는 것이 일반적으로 안내됩니다.' });
    if (L && L.body_fat_pct != null && (p.sex === 'male' || p.sex === 'female')) {
      var hi = p.sex === 'male' ? 20 : 28, lo = p.sex === 'male' ? 10 : 18, f = +L.body_fat_pct;
      if (f > hi) out.push({ k: '체지방', part: '', t: '체지방률 ' + fmt(f) + '% — 참고 범위(' + lo + '~' + hi + '%)보다 높습니다. 주 150분 유산소를 먼저 채우고 근력운동을 함께 하면 근육을 지키면서 줄이는 데 도움이 됩니다.' });
      else if (f < lo) out.push({ k: '체지방', part: '', t: '체지방률 ' + fmt(f) + '% — 참고 범위보다 낮습니다. 운동량을 더 늘리기보다 식사와 회복을 먼저 챙기시길 바랍니다.' });
    }
    if (L && L.visceral_fat_level != null && +L.visceral_fat_level >= 10) out.push({ k: '내장지방', part: '복근', t: '내장지방 레벨 ' + fmt(L.visceral_fat_level, 0) + ' — 높은 편으로 안내되는 구간입니다. 복근 운동만으로는 줄지 않으니 걷기·자전거 같은 유산소 시간을 꾸준히 채우는 것이 도움이 됩니다.' });
    if (L && P && L.skeletal_muscle_kg != null && P.skeletal_muscle_kg != null && +L.skeletal_muscle_kg < +P.skeletal_muscle_kg - 0.3) out.push({ k: '골격근', part: '', t: '골격근량이 직전보다 ' + fmt(+P.skeletal_muscle_kg - +L.skeletal_muscle_kg) + 'kg 줄었습니다. 부위별 주간 세트 수가 범위(10세트)에 못 미치는 곳부터 채우고, 단백질과 수면을 함께 점검해 보시길 바랍니다.' });
    if (L) {
      [['seg_right_arm_kg', 'seg_left_arm_kg', '팔', '한 팔씩 하는 운동(덤벨 컬, 한 팔 로우 등)'], ['seg_right_leg_kg', 'seg_left_leg_kg', '다리', '한 다리씩 하는 운동(런지, 스플릿 스쿼트 등)']].forEach(function (x) {
        var r = +L[x[0]], l = +L[x[1]]; if (!(r > 0 && l > 0)) return;
        var d = Math.abs(r - l) / Math.max(r, l) * 100; if (d < 10) return;
        out.push({ k: '좌우 균형', part: x[2], t: (r < l ? '오른' : '왼') + x[2] + ' 근육량이 반대쪽보다 ' + Math.round(d) + '% 적습니다(체성분 ' + (S.body[0].measured_at || '') + '). ' + x[3] + '을 넣고 약한 쪽부터 시작해 같은 횟수를 맞추면 균형에 도움이 됩니다.' });
      });
    }
    return out;
  }
  /* ---------- 하루 목표 칼로리 · 영양소 계산 (공식은 ref.js · 카드에서 그대로 보여 줍니다) ---------- */
  var ACTK = 'ds.wk.act.v1', GOALK = 'ds.wk.goal.v1';
  function autoAct() {
    var R = window.WK_REF, now = Date.now(), days = {};
    C.done().forEach(function (s) { if (now - new Date(s.started_at) <= 28 * 864e5) days[C.dstr(s.started_at)] = 1; });
    var pw = Object.keys(days).length / 4;
    return R.activity[pw >= 6 ? 3 : pw >= 3 ? 2 : pw >= 1 ? 1 : 0];
  }
  function goalCalc() {
    var R = window.WK_REF, p = S.profile, w = weightKg(), bm = bmrEst(); if (!R || !p || !w || !bm) return null;
    var a = age(); if (a && a < R.minAge) return { young: true };
    var ak = C.lsGet(ACTK) || 'auto', act = ak === 'auto' ? autoAct() : (R.activity.filter(function (x) { return x.k === ak; })[0] || autoAct());
    var gk = C.lsGet(GOALK) || 'keep', g = R.goals.filter(function (x) { return x.k === gk; })[0] || R.goals[1];
    var tdee = Math.round(bm.v * act.f), raw = Math.round(tdee * (1 + g.adj)), tgt = Math.max(raw, bm.v), floored = tgt > raw;
    var pLo = Math.round(w * g.protein[0]), pHi = Math.round(w * g.protein[1]), pMid = Math.round((pLo + pHi) / 2);
    var fat = Math.round(tgt * R.fatShare / R.kcalPerG.f), carb = Math.max(0, Math.round((tgt - pMid * R.kcalPerG.p - fat * R.kcalPerG.f) / R.kcalPerG.c));
    return { bmr: bm, w: w, act: act, auto: ak === 'auto', g: g, tdee: tdee, tgt: tgt, floored: floored, pLo: pLo, pHi: pHi, pMid: pMid, fat: fat, carb: carb, delta: tgt - tdee };
  }
  /* 내 나이·체성분으로 본 목표 참고(자동으로 바꾸지 않고 안내만 합니다 — 선택은 이용자가 직접) (v3.15.19) */
  function goalHint(cur) {
    var p = S.profile, w = weightKg(), L = S.body[0] && S.body[0].data, P = S.body[1] && S.body[1].data, a = age(), h = p && +p.height_cm, out = [];
    if (!p) return '';
    var bmi = L && L.bmi ? +L.bmi : (h && w ? w / Math.pow(h / 100, 2) : 0), sug = '';
    var fatHi = L && L.body_fat_pct != null && (p.sex === 'male' || p.sex === 'female') && +L.body_fat_pct > (p.sex === 'male' ? 20 : 28);
    var smDown = L && P && L.skeletal_muscle_kg != null && P.skeletal_muscle_kg != null && +L.skeletal_muscle_kg < +P.skeletal_muscle_kg - 0.3;
    if (bmi && bmi < 18.5) { sug = 'gain'; out.push('BMI ' + fmt(bmi) + '(기준보다 낮은 범위)라 「근육 늘리기」가 일반적으로 안내됩니다.'); }
    else if (fatHi && bmi >= 23) { sug = 'cut'; out.push('체지방률이 참고 범위보다 높고 BMI ' + fmt(bmi) + '라 「체중 줄이기」가 일반적으로 안내됩니다.'); }
    else if (fatHi) { sug = 'keep'; out.push('체중은 범위 안인데 체지방률이 높은 편이라, 먹는 양을 줄이기보다 「유지」로 두고 근력운동을 늘리는 방식이 일반적으로 안내됩니다.'); }
    else if (smDown) { sug = 'gain'; out.push('골격근량이 직전보다 줄어 「근육 늘리기」나 「유지」가 일반적으로 안내됩니다.'); }
    if (a >= 65) out.push(a + '세 — 단백질은 범위의 위쪽에 가깝게, 한 끼에 몰지 말고 끼니마다 나눠 먹는 방식이 권장됩니다. 체중을 줄일 때는 근육이 함께 줄지 않도록 천천히 하시길 바랍니다.');
    else if (a >= 50) out.push(a + '세 — 근육을 지키려면 단백질을 끼니마다 고르게 나눠 먹는 것이 도움이 됩니다.');
    if (cur === 'cut' && (bmi && bmi < 18.5)) out.push('지금 고른 「체중 줄이기」는 BMI 가 기준보다 낮을 때는 권하지 않습니다.');
    if (!out.length) return '';
    return '<div class="pls" data-ds-new="2026-11-13" style="display:block;margin-top:10px"><p class="sub" style="margin:0 0 4px;font-weight:700">내 나이·체성분으로 본 참고' + (sug && sug !== cur ? '' : '') + '</p>' + out.map(function (t) { return '<p class="sub" style="margin:2px 0">· ' + esc(t) + '</p>'; }).join('') + '<p class="sub" style="margin:4px 0 0;opacity:.8">목표는 자동으로 바꾸지 않습니다. 질환이 있거나 임신 중이면 맞지 않을 수 있습니다.</p></div>';
  }
  function goalCard() {
    var R = window.WK_REF; if (!R || !S.profile) return '';
    var r = goalCalc();
    if (!r) return '<div class="bsec"><h3 class="sec">하루 목표 칼로리</h3><p class="sub">키·몸무게·성별·출생연도를 적으면 계산해 드립니다. 「설정」의 「내 신체 정보」에서 입력할 수 있습니다.</p><button type="button" class="btn sm" data-act="tab" data-v="set" data-ds-new="2026-11-16">정보 입력하러 가기</button></div>';
    if (r.young) return '<div class="bsec"><h3 class="sec">하루 목표 칼로리</h3><p class="sub">성장기(만 ' + (R.minAge - 1) + '세 이하)는 성인 기준 계산이 맞지 않아 보여 드리지 않습니다.</p></div>';
    var ak = C.lsGet(ACTK) || 'auto', gk = r.g.k;
    var h = '<div class="bsec"><h3 class="sec">하루 목표 칼로리</h3>'
      + '<div class="sgc col"><div class="sgrow"><div class="sgx"><div class="sgb num">' + r.tgt.toLocaleString('ko-KR') + '<small>kcal / 일</small></div><div class="sgm">' + esc(r.g.label) + ' 목표 · 유지 시 ' + r.tdee.toLocaleString('ko-KR') + 'kcal' + (r.delta ? ' (' + (r.delta > 0 ? '+' : '') + r.delta.toLocaleString('ko-KR') + ')' : '') + '</div></div></div></div>'
      + '<p class="sub" style="margin-top:10px">목표</p><div class="chips">' + R.goals.map(function (x) { return '<button type="button" data-act="tgGoal" data-v="' + x.k + '" aria-pressed="' + (gk === x.k) + '">' + esc(x.label) + '</button>'; }).join('') + '</div>'
      + goalHint(gk)
      + '<p class="sub" style="margin-top:10px">활동량 ' + (r.auto ? '(최근 4주 운동 기록으로 자동 계산: ' + esc(r.act.label) + ')' : '') + '</p><div class="chips"><button type="button" data-act="tgAct" data-v="auto" aria-pressed="' + (ak === 'auto') + '">자동</button>'
      + R.activity.map(function (x) { return '<button type="button" data-act="tgAct" data-v="' + x.k + '" aria-pressed="' + (ak === x.k) + '" title="' + esc(x.desc) + '">' + esc(x.label) + '</button>'; }).join('') + '</div>'
      + '<div class="mns" style="margin-top:12px">' + mini2('단백질', r.pLo + '~' + r.pHi, 'g') + mini2('지방', r.fat, 'g') + mini2('탄수화물', r.carb, 'g') + '</div>'
      + '<p class="sub" style="margin-top:8px">' + esc(r.g.note) + (r.floored ? ' 이번 목표는 기초대사량보다 낮아질 수 있어 기초대사량으로 맞췄습니다.' : '') + ' 탄수화물은 단백질 ' + r.pMid + 'g·지방을 뺀 나머지입니다.</p>'
      + '<details class="dt"><summary>계산식 보기</summary><div class="sub" style="line-height:1.9;margin-top:8px">'
      + '① 기초대사량(BMR) = 10 × 체중(' + fmt(r.w) + 'kg) + 6.25 × 키 − 5 × 나이 + (남 +5 / 여 −161 / 선택 안 함 −78)' + (r.bmr.src === '체성분 값' ? '<br>　→ 체성분에서 읽은 기초대사량 ' + r.bmr.v.toLocaleString('ko-KR') + 'kcal을 대신 씁니다' : ' = <b>' + r.bmr.v.toLocaleString('ko-KR') + 'kcal</b>') + '<br>'
      + '② 하루 필요 에너지(TDEE) = BMR × 활동계수(' + r.act.f + ', ' + esc(r.act.label) + ') = <b>' + r.tdee.toLocaleString('ko-KR') + 'kcal</b><br>'
      + '③ 목표 칼로리 = TDEE × (1 ' + (r.g.adj >= 0 ? '+' : '−') + ' ' + Math.abs(Math.round(r.g.adj * 100)) + '%) = <b>' + r.tgt.toLocaleString('ko-KR') + 'kcal</b> (BMR 아래로는 내려가지 않습니다)<br>'
      + '④ 단백질 = 체중 × ' + r.g.protein[0] + '~' + r.g.protein[1] + 'g · 지방 = 목표 칼로리의 ' + Math.round(R.fatShare * 100) + '% ÷ 9kcal · 탄수화물 = 나머지 ÷ 4kcal<br>'
      + '활동계수: ' + R.activity.map(function (x) { return x.f + ' ' + esc(x.desc); }).join(' · ') + '<br>'
      + '근거: Mifflin-St Jeor 식(1990), 한국인 영양소 섭취기준 에너지적정비율(탄수화물 55~65%·단백질 7~20%·지방 15~30%), 스포츠영양 학계의 단백질 권장 범위. 기준 확인일 ' + esc(R.checked) + '. 나이·체성분·질환에 따라 개인차가 커서 참고용입니다. 임신·수유 중이거나 질환 관리 중이면 의사·영양사와 상담하시길 바랍니다.</div></details></div>';
    return h;
  }
  function mini2(l, v, u) { return '<div class="mn"><div class="mnl">' + l + '</div><div class="mnv num">' + v + '<small>' + u + '</small></div></div>'; }
  ACT.tgGoal = function (b) { C.lsSet(GOALK, b.getAttribute('data-v')); var y = window.scrollY; C.render(); window.scrollTo(0, y); };
  ACT.tgAct = function (b) { C.lsSet(ACTK, b.getAttribute('data-v')); var y = window.scrollY; C.render(); window.scrollTo(0, y); };

  /* 지표를 한눈에 보이게: 타일 · 게이지 · 목표 막대 */
  var ZC = ['#6FB7FF', '#7FD1B9', '#FFB74D', '#FF7043'];
  function gauge(val, lo, hi, zones, label) {
    /* zones: [[시작,끝,색]...] — 값 위치에 마커 */
    var span = hi - lo, pct = Math.max(0, Math.min(100, (val - lo) / span * 100));
    var segs = zones.map(function (z) { return '<i style="left:' + ((z[0] - lo) / span * 100) + '%;width:' + ((z[1] - z[0]) / span * 100) + '%;background:' + z[2] + '"></i>'; }).join('');
    return '<div class="gz"><div class="gzt">' + segs + '<b style="left:' + pct + '%"></b></div><div class="gzl"><span>' + lo + '</span><span>' + label + '</span><span>' + hi + '</span></div></div>';
  }
  function chip(t, c) { return '<span class="chp" style="background:' + c + '22;color:' + c + ';border-color:' + c + '66">' + t + '</span>'; }
  function delta(a, b, unit, goodUp) {
    if (a == null || b == null) return ''; var d = +a - +b; if (Math.abs(d) < 0.05) return '<span class="dl">변화 없음</span>';
    var up = d > 0, good = goodUp == null ? null : (up === goodUp);
    return '<span class="dl" style="color:' + (good == null ? 'var(--mid)' : good ? '#7FD1B9' : '#FF8A65') + '">' + (up ? '▲' : '▼') + ' ' + fmt(Math.abs(d)) + unit + '</span>';
  }
  function tile(l, v, u, sub, ex) { return '<div class="tl"><div class="tll">' + l + '</div><div class="tlv num">' + v + '<small>' + u + '</small></div><div class="tls">' + (sub || '') + '</div>' + (ex || '') + '</div>'; }
  function prog(l, cur, goal, unit, note) {
    var pct = Math.min(100, Math.round(cur / goal * 100)), ok = cur >= goal;
    return '<div class="pg"><div class="pgh"><span>' + l + '</span><b class="num">' + fmt(cur, 0) + ' / ' + goal + unit + (ok ? ' ✓' : '') + '</b></div><div class="pgb"><i style="width:' + pct + '%;background:' + (ok ? '#7FD1B9' : 'var(--gold)') + '"></i></div><div class="tls">' + note + '</div></div>';
  }
  function dash() {
    if (!S.ext.body) return '';
    if (!S.profile) return '<div class="card"><h2 data-fold-label="신체 분석">신체 분석 (참고용)</h2><p class="sub">설정에서 키·몸무게·성별을 적으면 예상 소모 칼로리와 참고용 분석을 보여 드립니다. (선택 · 별도 동의 후 저장)</p><button class="btn" data-act="tab" data-v="set">정보 입력하러 가기</button></div>';
    var a = analysis(), p = S.profile, w = weightKg(), L = S.body[0] && S.body[0].data, P = S.body[1] && S.body[1].data, h = +p.height_cm;
    var bmi = L && L.bmi ? +L.bmi : (h && w ? w / Math.pow(h / 100, 2) : 0), bm = bmrEst(), now = Date.now();
    var d7 = C.done().filter(function (x) { return now - new Date(x.started_at) <= 7 * 864e5; }), min7 = d7.reduce(function (t, x) { return t + (x.duration_sec || 0); }, 0) / 60, g7 = {};
    d7.forEach(function (x) { if (x.sport === 'gym') g7[C.dstr(x.started_at)] = 1; });
    var tiles = '';
    if (w) tiles += tile('체중', fmt(w), 'kg', delta(L && L.weight_kg, P && P.weight_kg, 'kg', null) || (h ? '표준 ' + fmt(22 * Math.pow(h / 100, 2)) + 'kg' : ''));
    if (bmi) { var ci = bmi < 18.5 ? 0 : bmi < 23 ? 1 : bmi < 25 ? 2 : 3; tiles += tile('BMI', fmt(bmi), '', chip(['기준보다 낮음', '기준 범위', '조금 높음', '기준보다 높음'][ci], ZC[ci])); }
    if (L && L.skeletal_muscle_kg != null) tiles += tile('골격근량', fmt(L.skeletal_muscle_kg), 'kg', delta(L.skeletal_muscle_kg, P && P.skeletal_muscle_kg, 'kg', true));
    if (L && L.body_fat_pct != null) tiles += tile('체지방률', fmt(L.body_fat_pct), '%', delta(L.body_fat_pct, P && P.body_fat_pct, '%p', false));
    if (bm) tiles += tile('기초대사량', bm.v.toLocaleString('ko-KR'), 'kcal', '<span class="dl">' + bm.src + '</span>');
    var kc7 = 0; d7.forEach(function (x) { var k = sessKcal(x); if (k) kc7 += k; });
    if (w) tiles += tile('최근 7일 소모', kc7.toLocaleString('ko-KR'), 'kcal', '<span class="dl">추정치</span>');
    var gg = '';
    if (bmi) gg += '<div class="gh">BMI <b class="num">' + fmt(bmi) + '</b></div>' + gauge(bmi, 15, 35, [[15, 18.5, ZC[0]], [18.5, 23, ZC[1]], [23, 25, ZC[2]], [25, 35, ZC[3]]], '정상 18.5~22.9');
    if (L && L.body_fat_pct != null && (p.sex === 'male' || p.sex === 'female')) { var rg = p.sex === 'male' ? [10, 20] : [18, 28]; gg += '<div class="gh" style="margin-top:14px">체지방률 <b class="num">' + fmt(L.body_fat_pct) + '%</b></div>' + gauge(+L.body_fat_pct, 5, 45, [[5, rg[0], ZC[0]], [rg[0], rg[1], ZC[1]], [rg[1], 45, ZC[3]]], '참고 범위 ' + rg[0] + '~' + rg[1] + '%'); }
    var pgs = prog('이번 주 운동 시간', min7, 150, '분', 'WHO 권장: 주 150~300분(중강도 기준)') + prog('이번 주 근력운동', Object.keys(g7).length, 2, '일', 'WHO 권장: 주 2일 이상');
    var IP = { act: '<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>', db: '<path d="M6.5 6.5v11M17.5 6.5v11M3 9v6M21 9v6M6.5 12h11"/>', fl: '<path d="M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-6 1-9z"/>', lf: '<path d="M5 19c0-8 5-14 15-14 0 10-6 15-14 15M5 19l8-8"/>', fr: '<path d="M12 7c-4-2-8 1-7 6 1 4 4 7 7 5 3 2 6-1 7-5 1-5-3-8-7-6zM12 7c0-2 1-3 3-4"/>', gr: '<path d="M12 22V8M12 8c-3 0-4-2-4-4 3 0 4 2 4 4zM12 8c3 0 4-2 4-4-3 0-4 2-4 4zM12 14c-3 0-4-2-4-4 3 0 4 2 4 4zM12 14c3 0 4-2 4-4-3 0-4 2-4 4z"/>', eg: '<path d="M12 3c4 0 7 6 7 11a7 7 0 0 1-14 0c0-5 3-11 7-11z"/>', bl: '<path d="M12 3v3M12 18v3M3 12h3M18 12h3"/><circle cx="12" cy="12" r="3.5"/>', tr: '<polyline points="3 17 9 11 13 15 21 7"/><polyline points="15 7 21 7 21 13"/>', mo: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>' };
    function ic(k) { return '<svg class="ds-i sgs" viewBox="0 0 24 24" aria-hidden="true">' + IP[k] + '</svg>'; }
    function sgc(k, big, small, sub) { return '<div class="sgc"><div class="sgi">' + ic(k) + '</div><div class="sgx"><div class="sgb">' + big + '</div><div class="sgm">' + small + '</div>' + (sub ? '<div class="sgs2">' + sub + '</div>' : '') + '</div></div>'; }
    function mini(l, v, u) { return '<div class="mn"><div class="mnl">' + l + '</div><div class="mnv num">' + v + '<small>' + u + '</small></div></div>'; }
    function pill(k, t) { return '<span class="pl">' + ic(k) + t + '</span>'; }
    var fatHigh = L && L.body_fat_pct != null && (p.sex === 'male' || p.sex === 'female') && +L.body_fat_pct > (p.sex === 'male' ? 20 : 28);
    var muscleDown = L && L.skeletal_muscle_kg != null && P && P.skeletal_muscle_kg != null && +L.skeletal_muscle_kg < +P.skeletal_muscle_kg;
    var exH = '<div class="mns">' + mini('최근 7일 운동', d7.length, '회') + mini('운동 시간', Math.round(min7), '분') + mini('근력운동', Object.keys(g7).length, '일') + '</div>'
      + '<div class="sgg">' + sgc('act', '주 150~300분', '유산소', '중강도 기준 · 고강도는 절반') + sgc('db', '주 2일 이상', '근력운동', 'WHO 2020 성인 지침') + '</div>'
      + ((fatHigh || muscleDown) ? '<div class="pls">' + (fatHigh ? pill('tr', '체지방 줄이기: 유산소 + 근력 함께, 강도는 천천히') : '') + (muscleDown ? pill('mo', '골격근 감소: 수면·식사·강도 점검') : '') + '</div>' : '');
    var diH = '';
    if (bm) diH += sgc('fl', bm.v.toLocaleString('ko-KR') + '<small>kcal</small>', '기초대사량', bm.src + ' · 하루 필요 에너지는 활동량만큼 더 큽니다');
    if (w) {
      var lo = w * 1.2, hi = w * 2, mx = w * 2.4;
      diH += '<div class="sgc col"><div class="sgrow"><div class="sgi">' + ic('eg') + '</div><div class="sgx"><div class="sgb">' + fmt(lo, 0) + '~' + fmt(hi, 0) + '<small>g / 일</small></div><div class="sgm">단백질 안내 범위 (체중 ' + fmt(w, 0) + 'kg · 1kg당 1.2~2.0g)</div></div></div>'
        + '<div class="bnd"><i style="left:' + (lo / mx * 100) + '%;width:' + ((hi - lo) / mx * 100) + '%"></i></div><div class="gzl"><span>0g</span><span>근력운동을 하는 성인 기준</span><span>' + fmt(mx, 0) + 'g</span></div><div class="sgs2">신장 질환 등이 있으면 맞지 않을 수 있습니다</div></div>';
    }
    diH += '<div class="sgg4">' + [['lf', '채소'], ['fr', '과일'], ['gr', '통곡물'], ['eg', '단백질']].map(function (x) { return '<div class="fd">' + ic(x[0]) + '<span>' + x[1] + '</span></div>'; }).join('') + '</div><div class="sgs2" style="text-align:center;margin:-2px 0 10px">네 가지를 고르게</div>';
    diH += sgc('bl', w ? '주당 ' + fmt(w * 0.005, 1) + '~' + fmt(w * 0.01, 1) + '<small>kg 이내</small>' : '주당 체중의 0.5~1%', '체중 조절 속도', '급격하지 않게 (주당 체중의 약 0.5~1%)');
    return '<div class="card bd"><h2 data-fold-label="신체 분석">신체 분석 <span class="chp" style="background:transparent;color:var(--mid);border-color:var(--hair2)">참고용</span></h2>'
      + (tiles ? '<div class="tg">' + tiles + '</div>' : '') + (gg ? '<div class="bsec"><h3 class="sec">내 지표 위치</h3>' + gg + '</div>' : '')
      + '<div class="bsec"><h3 class="sec">이번 주 활동</h3>' + pgs + '</div>'
      + (function () { var tp = tips(); return tp.length ? '<div class="bsec" data-ds-new="2026-11-13"><h3 class="sec">내 나이·체성분에 맞춘 참고</h3><ul class="ldt" style="border-top:0;padding-top:0;margin-top:6px">' + tp.map(function (x) { return '<li><b>' + esc(x.k) + '</b> — ' + esc(x.t) + '</li>'; }).join('') + '</ul></div>' : ''; })()
      + '<div class="bsec"><h3 class="sec">운동 제안 (일반 기준)</h3>' + exH + '</div>'
      + goalCard()
      + '<div class="bsec"><h3 class="sec">식단 제안 (일반 원칙)</h3>' + diH + '</div>'
      + '<div class="warn"><b>확인해 주시길 바랍니다</b><br>이 내용은 공개된 일반 기준(대한비만학회 BMI 분류, WHO 신체활동 지침 2020, 스포츠영양 학계의 단백질 권장 범위 등)으로 계산한 <b>참고용 정보</b>이며 진단·처방이 아닙니다. 건강 상태·질환·복용 약·임신 여부에 따라 맞지 않을 수 있습니다. 목표 설정, 식단 변경, 운동 강도처럼 중요한 결정은 <b>의사·영양사·운동처방사 등 전문가와 상담</b>해 보시길 바랍니다. 기준은 바뀔 수 있고 마지막 확인일은 ' + REF_DATE + '입니다.</div></div>';
  }

  /* ---------- 설정 화면 ---------- */
  function settings() {
    if (!S.ext.body) return BODYMISS;
    var p = S.profile, h = '<div class="card"><div class="wkh"><h2>내 신체 정보</h2><details class="wki"><summary aria-label="자세히">i</summary><p class="sub">선택 입력입니다. 예상 소모 칼로리와 참고용 분석에 쓰입니다. 적지 않아도 모든 기능을 쓸 수 있습니다. 출생연도는 기초대사량 추정에만 씁니다.</p></details></div>';
    var sx = p && p.sex || '';
    h += '<div class="fld"><label for="bd-sex">성별</label><select class="sel" id="bd-sex"><option value="">선택 안 함</option>' + [['male', '남성'], ['female', '여성'], ['other', '기타·답하고 싶지 않음']].map(function (o) { return '<option value="' + o[0] + '"' + (sx === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div>';
    h += '<div class="bd3"><div class="fld"><label for="bd-h">키 (cm)</label><input class="in" id="bd-h" inputmode="decimal" value="' + (p && p.height_cm || '') + '"></div><div class="fld"><label for="bd-w">몸무게 (kg)</label><input class="in" id="bd-w" inputmode="decimal" value="' + (p && p.weight_kg || '') + '"></div><div class="fld"><label for="bd-y">출생연도</label><input class="in" id="bd-y" inputmode="numeric" maxlength="4" placeholder="1990" value="' + (p && p.birth_year || '') + '"></div></div>';
    if (!p) h += '<div class="warn"><b>건강 관련 정보 수집·이용 동의</b><ul><li>성별·키·몸무게·출생연도·체성분 수치는 <b>건강 관련 정보</b>입니다.</li><li>목적: 예상 소모 칼로리 계산, 참고용 분석 표시, 직접 켠 경우의 운동 추천 속도 조절. <b>본인 계정에서만</b> 보이며 커뮤니티·다른 이용자·관리팀에 공개되지 않습니다.</li><li>저장 위치: 데이터 저장 업체 Supabase의 아일랜드(유럽연합) 서버(개인정보 처리방침 제10조).</li><li>보관: 삭제할 때까지. 언제든 아래 「신체 정보 모두 삭제」로 철회하면 즉시 삭제됩니다. 동의를 거부할 권리가 있으며, 동의하지 않아도 다른 기능은 그대로 쓸 수 있습니다.</li></ul><label class="chk"><input type="checkbox" id="bd-consent"><span>위 내용을 확인했고 건강 관련 정보 수집·이용에 동의합니다.</span></label></div>';
    h += '<button class="btn pri" data-act="bdSave" style="width:100%;margin-top:4px">' + (p ? '저장' : '동의하고 저장') + '</button></div>';
    if (!p) return h;
    h += '<div class="card"><div class="wkh"><h2>체성분 기록</h2><details class="wki"><summary aria-label="자세히">i</summary><p class="sub">체성분 검사 결과지 <b>사진은 DATASMITH 로 보내지 않습니다.</b> 명령어를 복사해 내가 쓰는 ChatGPT·Claude 등의 AI 도구에 사진과 함께 붙여 넣으면 JSON 이 나옵니다. 그 JSON 을 붙여 넣거나 파일(.json)로 올려 주시길 바랍니다. 사진 속 이름·ID 같은 개인정보가 AI 도구에 전달되지 않도록 주의하고, 그 도구의 약관과 개인정보 정책은 직접 확인해 주시길 바랍니다. 올린 사진은 그 AI 서비스의 정책(학습 활용·해외 저장 등)을 따릅니다. 같은 날짜로 올리면 그 날 기록을 덮어씁니다. AI 가 읽은 값은 틀릴 수 있으니 결과지와 맞는지 확인해 주시길 바랍니다.</p></details></div>';
    h += '<ol class="bdst"><li><span>AI 도구에 사진과 함께 붙여 넣을 명령어</span><button class="btn sm" data-act="bdCopy">명령어 복사</button></li><li><span>AI 가 알려 준 결과(JSON)</span><label class="btn sm" for="bd-file">파일 올리기</label><input type="file" id="bd-file" accept="application/json,.json" hidden></li></ol>';
    h += '<details class="bdmore"><summary>명령어 보기</summary><textarea class="in" id="bd-pr" rows="7" readonly aria-label="AI 명령어" style="font-size:12px;line-height:1.5;margin-top:8px">' + esc(PROMPT) + '</textarea></details>';
    h += '<div class="fld" style="margin-top:10px"><label for="bd-paste">또는 결과 붙여넣기</label><textarea class="in" id="bd-paste" rows="3" maxlength="60000" placeholder="AI 도구가 알려 준 JSON" style="font-size:12px;line-height:1.5"></textarea></div><button class="btn pri" data-act="bdPaste" style="width:100%">붙여넣은 값 저장</button>';
    h += S.body.length ? '<div class="list" style="margin-top:8px">' + S.body.slice(0, 30).map(function (b) {
      var d = b.data; return '<div class="li"><div><b>' + esc(b.measured_at) + '</b><div class="sub">' + [d.weight_kg != null ? '체중 ' + fmt(d.weight_kg) + 'kg' : '', d.skeletal_muscle_kg != null ? '골격근 ' + fmt(d.skeletal_muscle_kg) + 'kg' : '', d.body_fat_pct != null ? '체지방률 ' + fmt(d.body_fat_pct) + '%' : '', d.inbody_score != null ? '결과지 점수 ' + d.inbody_score + '점' : ''].filter(Boolean).join(' · ') + '</div></div><button class="btn sm dng" data-act="bdDel" data-v="' + b.id + '">삭제</button></div>';
    }).join('') + '</div>' : '<p class="sub">아직 올린 기록이 없습니다.</p>';
    h += '</div><div class="card dzc"><div class="dz"><div><b>신체 정보 모두 삭제</b><span>동의 철회 · 체성분 기록 포함 · 되돌릴 수 없습니다</span></div><button class="btn sm dng" data-act="bdWipe">삭제</button></div></div>';
    return h;
  }
  function num(id, lo, hi, name) {
    var el = document.getElementById(id), t = el ? String(el.value).trim().replace(',', '.') : ''; if (t === '') return { v: null };
    var v = parseFloat(t); if (!isFinite(v) || v < lo || v > hi) return { err: name + '은(는) ' + lo + '~' + hi + ' 사이로 적어 주시길 바랍니다' };
    return { v: Math.round(v * 10) / 10 };
  }
  ACT.bdSave = function () {
    var hh = num('bd-h', 80, 250, '키'), ww = num('bd-w', 20, 400, '몸무게'), yy = num('bd-y', 1900, new Date().getFullYear() - 5, '출생연도');
    var e = hh.err || ww.err || yy.err; if (e) return toast(e, true);
    if (!S.profile) { var c = document.getElementById('bd-consent'); if (!c || !c.checked) return toast('동의에 체크해 주시길 바랍니다', true); }
    var sx = document.getElementById('bd-sex').value || null;
    var row = { user_id: S.uid, sex: sx, height_cm: hh.v, weight_kg: ww.v, birth_year: yy.v == null ? null : Math.round(yy.v), consent_at: S.profile ? S.profile.consent_at : new Date().toISOString(), updated_at: new Date().toISOString() };
    S.sb.from('wk_profile').upsert(row, { onConflict: 'user_id' }).select().single().then(function (r) {
      if (r.error) return toast('저장하지 못했습니다 — ' + r.error.message, true); S.profile = r.data; toast('저장했습니다'); C.render();
    });
  };
  ACT.bdCopy = function () {
    function fb() { var t = document.getElementById('bd-pr'); if (t) { t.focus(); t.select(); try { document.execCommand('copy'); toast('명령어를 복사했습니다'); } catch (e) { toast('길게 눌러 직접 복사해 주시길 바랍니다', true); } } }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(PROMPT).then(function () { toast('명령어를 복사했습니다'); }, fb); else fb();
  };
  function parseInbody(txt) {
    txt = String(txt || '').trim();
    var j; try { j = JSON.parse(txt); } catch (e0) {
      /* 붙여넣은 글에 설명 문장이나 ```json 표시가 섞여 있으면 JSON 부분만 골라냄 */
      var a = txt.search(/[\[{]/), z = Math.max(txt.lastIndexOf('}'), txt.lastIndexOf(']'));
      if (a >= 0 && z > a) { try { j = JSON.parse(txt.slice(a, z + 1)); } catch (e1) { j = undefined; } }
    }
    if (j === undefined) return { err: 'JSON 형식이 올바르지 않습니다. AI 가 설명 문장을 함께 썼다면 JSON 부분만 남겨 주시길 바랍니다' };
    var arr = Array.isArray(j) ? j : (j && Array.isArray(j.logs) ? j.logs : [j]); if (arr.length > 60) return { err: '한 번에 60건까지 올릴 수 있습니다' };
    var out = [], today = C.dstr(new Date());
    for (var i = 0; i < arr.length; i++) {
      var o = arr[i]; if (!o || typeof o !== 'object') continue;
      var d = String(o.measured_at || ''); if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || d < '1990-01-01' || d > today || isNaN(new Date(d))) return { err: (i + 1) + '번째 기록의 측정일(measured_at)이 올바르지 않습니다 (YYYY-MM-DD, 오늘 이전)' };
      var data = {}, n = 0;
      Object.keys(LIM).forEach(function (k) { var v = o[k]; if (v == null || v === '') return; v = typeof v === 'number' ? v : parseFloat(String(v).replace(',', '.')); if (isFinite(v) && v >= LIM[k][0] && v <= LIM[k][1]) { data[k] = Math.round(v * 10) / 10; n++; } });
      if (!n) continue; out.push({ measured_at: d, data: data });
    }
    if (!out.length) return { err: '읽을 수 있는 수치가 없습니다. 형식이 맞는지 확인해 주시길 바랍니다' };
    return { rows: out };
  }
  function onFile(f) {
    if (f.size > 200 * 1024) return toast('파일이 너무 큽니다 (200KB 이하)', true);
    var rd = new FileReader();
    rd.onload = function () { onText(rd.result); };
    rd.readAsText(f);
  }
  function onText(txt) {
    {
      var r = parseInbody(txt); if (r.err) return toast(r.err, true);
      C.confirmDlg('체성분 기록 저장', r.rows.length + '건(' + r.rows.map(function (x) { return x.measured_at; }).slice(0, 3).join(', ') + (r.rows.length > 3 ? ' 외' : '') + ')을 저장하시겠습니까? 같은 날짜 기록은 덮어씁니다. 수치가 결과지와 맞는지 확인해 주시길 바랍니다.', '저장').then(function (ok) {
        if (!ok) return;
        S.sb.from('wk_body_logs').upsert(r.rows.map(function (x) { return { user_id: S.uid, measured_at: x.measured_at, data: x.data }; }), { onConflict: 'user_id,measured_at' }).then(function (q) {
          if (q.error) return toast('저장하지 못했습니다 — ' + q.error.message, true);
          return S.sb.from('wk_body_logs').select('*').order('measured_at', { ascending: false }).limit(500).then(function (z) { if (!z.error) S.body = z.data || []; toast('저장했습니다'); C.render(); });
        });
      });
    }
  }
  ACT.bdPaste = function () {
    var t = document.getElementById('bd-paste'), v = t ? t.value.trim() : '';
    if (!v) return toast('붙여넣을 값을 먼저 적어 주시길 바랍니다', true);
    if (v.length > 60000) return toast('내용이 너무 깁니다', true);
    onText(v);
  };
  var rt = document.getElementById('app');
  function bindFile() { var r = document.getElementById('app'); if (!r || r.__bdf) return; r.__bdf = 1; r.addEventListener('change', function (e) { if (e.target && e.target.id === 'bd-file') { var f = e.target.files && e.target.files[0]; if (f) onFile(f); e.target.value = ''; } }); }
  document.addEventListener('DOMContentLoaded', bindFile); bindFile();
  ACT.bdDel = function (b) {
    var id = b.getAttribute('data-v'); C.confirmDel('이 체성분 기록').then(function (ok) {
      if (!ok) return; S.sb.from('wk_body_logs').delete().eq('id', id).then(function (r) { if (r.error) return toast('삭제하지 못했습니다 — ' + r.error.message, true); S.body = S.body.filter(function (x) { return x.id !== id; }); toast('삭제했습니다'); C.render(); });
    });
  };
  ACT.bdWipe = function () {
    C.confirmDel('내 신체 정보 전체').then(function (ok) {
      if (!ok) return;
      S.sb.from('wk_body_logs').delete().eq('user_id', S.uid).then(function (r1) {
        if (r1.error) return toast('삭제하지 못했습니다 — ' + r1.error.message, true);
        return S.sb.from('wk_profile').delete().eq('user_id', S.uid).then(function (r2) { if (r2.error) return toast('삭제하지 못했습니다 — ' + r2.error.message, true); S.body = []; S.profile = null; toast('모두 삭제했습니다'); C.render(); });
      });
    });
  };

  function exportExt() {
    return Promise.all([S.sb.from('wk_profile').select('*').maybeSingle(), S.sb.from('wk_body_logs').select('*')]).then(function (r) {
      return { profile: r[0].error ? null : r[0].data, body_logs: r[1].error ? [] : (r[1].data || []) };
    }, function () { return {}; });
  }
  function importExt(x) {
    if (!S.ext.body || !x) return Promise.resolve(); var p = Promise.resolve();
    if (x.profile && x.profile.consent_at) p = p.then(function () { return S.sb.from('wk_profile').upsert({ user_id: S.uid, sex: x.profile.sex, height_cm: x.profile.height_cm, weight_kg: x.profile.weight_kg, birth_year: x.profile.birth_year, consent_at: x.profile.consent_at }, { onConflict: 'user_id' }); });
    if (Array.isArray(x.body_logs) && x.body_logs.length && (x.profile || S.profile)) p = p.then(function () { return S.sb.from('wk_body_logs').upsert(x.body_logs.slice(0, 500).map(function (b) { return { user_id: S.uid, measured_at: b.measured_at, data: b.data }; }), { onConflict: 'user_id,measured_at' }); });
    return p.catch(function () {});
  }

  /* 처음 들어왔을 때 1회: 내 신체 정보(선택) 입력 창 — 「건너뛰기」로 닫으면 다시 묻지 않고, 설정 > 내 신체 정보에서 언제든 입력 */
  var ASK = 'ds.wk.body.ask.v1';
  function welcome() {
    if (!S.ext.body || S.profile || S.body.length || C.lsGet(ASK) || document.querySelector('.ov') || (S.draft && S.draft.sid)) return;
    C.lsSet(ASK, '1');
    var h = '<button type="button" class="btn sm" data-m="cancel" style="float:right;margin:-2px 0 0 8px">나중에</button><h2>내 신체 정보 (선택)</h2><p class="sub">적으면 운동 후 예상 소모 칼로리와 참고용 분석을 보여 드립니다. 건너뛰어도 모든 기능을 그대로 쓸 수 있고, 나중에 「설정」에서 입력할 수 있습니다.</p>'
      + '<div class="fld"><label for="bw-sex">성별</label><select class="sel" id="bw-sex" data-f="sex"><option value="">선택 안 함</option><option value="male">남성</option><option value="female">여성</option><option value="other">기타·답하고 싶지 않음</option></select></div>'
      + '<div class="row" style="gap:8px"><div class="fld" style="flex:1"><label for="bw-h">키 (cm)</label><input class="in" id="bw-h" data-f="h" inputmode="decimal"></div><div class="fld" style="flex:1"><label for="bw-w">몸무게 (kg)</label><input class="in" id="bw-w" data-f="w" inputmode="decimal"></div></div>'
      + '<div class="fld"><label for="bw-y">출생연도 (선택)</label><input class="in" id="bw-y" data-f="y" inputmode="numeric" maxlength="4" placeholder="예: 1990"></div>'
      + '<div class="warn"><b>건강 관련 정보 수집·이용 동의</b><ul><li>성별·키·몸무게·출생연도는 <b>건강 관련 정보</b>입니다.</li><li>목적: 예상 소모 칼로리 계산, 참고용 분석, 직접 켠 경우의 운동 추천 속도 조절. <b>본인 계정에서만</b> 보이며 커뮤니티·다른 이용자·관리팀에 공개되지 않습니다.</li><li>저장 위치: 데이터 저장 업체 Supabase의 아일랜드(유럽연합) 서버(개인정보 처리방침 제10조).</li><li>보관: 삭제할 때까지. 「설정」의 「신체 정보 모두 삭제」로 언제든 철회할 수 있습니다.</li></ul><label class="chk"><input type="checkbox" id="bw-consent"><span>위 내용을 확인했고 건강 관련 정보 수집·이용에 동의합니다</span></label></div>'
      + '<div class="err" id="bw-err" role="alert" hidden style="color:var(--err);font-size:13px;margin:8px 0"></div>'
      + '<div class="row"><button class="btn" data-m="cancel">건너뛰기</button><button class="btn pri" data-m="ok">동의하고 저장</button></div>';
    function rng(t, lo, hi) { t = String(t || '').trim().replace(',', '.'); if (!t) return { v: null }; var v = parseFloat(t); return (!isFinite(v) || v < lo || v > hi) ? { err: 1 } : { v: Math.round(v * 10) / 10 }; }
    C.sheet(h, function (z) {
      var hh = rng(z.h, 80, 250), ww = rng(z.w, 20, 400), yy = rng(z.y, 1900, new Date().getFullYear() - 5), er = document.getElementById('bw-err');
      function bad(m) { if (er) { er.textContent = m; er.hidden = false; } return false; }
      if (hh.err) return bad('키는 80~250 사이로 적어 주시길 바랍니다');
      if (ww.err) return bad('몸무게는 20~400 사이로 적어 주시길 바랍니다');
      if (yy.err) return bad('출생연도를 다시 확인해 주시길 바랍니다');
      if (hh.v == null && ww.v == null && yy.v == null && !z.sex) return bad('적을 값이 없으면 「건너뛰기」를 눌러 주시길 바랍니다');
      var c = document.getElementById('bw-consent'); if (!c || !c.checked) return bad('동의에 체크해 주시길 바랍니다');
      return true;
    }).then(function (z) {
      if (!z || z._m !== 'ok') return;
      var hh = rng(z.h, 80, 250), ww = rng(z.w, 20, 400), yy = rng(z.y, 1900, 3000), now = new Date().toISOString();
      S.sb.from('wk_profile').upsert({ user_id: S.uid, sex: z.sex || null, height_cm: hh.v, weight_kg: ww.v, birth_year: yy.v == null ? null : Math.round(yy.v), consent_at: now, updated_at: now }, { onConflict: 'user_id' }).select().single().then(function (r) {
        if (r.error) { C.lsSet(ASK, ''); return toast('저장하지 못했습니다. 「설정」에서 다시 입력해 주시길 바랍니다', true); }
        S.profile = r.data; toast('저장했습니다'); C.render();
      });
    });
  }
  window.WK_BODY = { tips: tips, pace: pace, ageMul: ageMul, _goal: goalCalc, welcome: welcome, _bmr: bmrEst, _w: weightKg, _age: age, _sess: sessKcal, load: load, dash: dash, settings: settings, doneKpi: doneKpi, sessLine: sessLine, repKpi: repKpi, exportExt: exportExt, importExt: importExt, _kcal: kcalOf, _parse: parseInbody, _analysis: analysis };
})();
