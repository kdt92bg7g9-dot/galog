/* Workout — 식단 기록 · AI 불러오기(성분표·사진·배달 구매내역 → JSON) · 몸 상태(체성분)를 반영한 참고용 분석
   · 식단 기록은 건강 관련 정보이므로 본인에게만 보이며(RLS) 커뮤니티·다른 이용자에게 공개되지 않습니다. 삭제하면 복원할 수 없습니다.
   · 사진·구매내역은 DATASMITH 로 보내지 않습니다. 이용자가 쓰는 외부 AI 도구로 JSON 으로 바꾼 값만 붙여 넣습니다. DATASMITH 는 AI·외부 API 를 호출하지 않습니다.
   · 목표·분석은 일반적인 공개 기준(WHO·학계 단백질 권장 범위·Mifflin-St Jeor)으로 계산한 "추정·참고" 값이며 의학적 진단·처방이 아닙니다. */
(function () {
  'use strict';
  var C = window.WK_CORE; if (!C) return;
  var S = C.S, esc = C.esc, ACT = C.ACT, toast = C.toast, B = function () { return window.WK_BODY || null; };
  S.meals = []; S.diet = { day: C.dstr(new Date()), range: 7, mig: null };
  var TYPES = [['breakfast', '아침'], ['lunch', '점심'], ['dinner', '저녁'], ['snack', '간식'], ['delivery', '배달·외식'], ['other', '기타']];
  var TK = {}; TYPES.forEach(function (t) { TK[t[0]] = t[1]; });
  var SRC_KO = { manual: '직접', label: '성분표', photo: '사진(추정)', receipt: '구매내역(예상)' };
  var GOALS = { keep: ['유지', 1], cut: ['천천히 감량', 0.9], bulk: ['천천히 증량', 1.08] };
  var MAXAGE = 400;
  var IP = { fl: '<path d="M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-6 1-9z"/>', eg: '<path d="M12 3c4 0 7 6 7 11a7 7 0 0 1-14 0c0-5 3-11 7-11z"/>', lf: '<path d="M5 19c0-8 5-14 15-14 0 10-6 15-14 15M5 19l8-8"/>', tr: '<polyline points="3 17 9 11 13 15 21 7"/><polyline points="15 7 21 7 21 13"/>', bl: '<path d="M12 3v3M12 18v3M3 12h3M18 12h3"/><circle cx="12" cy="12" r="3.5"/>', cam: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>', pl: '<path d="M12 5v14M5 12h14"/>', cp: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/>', al: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/>' };
  function ic(k) { return '<svg class="ds-i sgs" viewBox="0 0 24 24" aria-hidden="true">' + IP[k] + '</svg>'; }
  function fmt(v, d) { if (v == null || !isFinite(v)) return '-'; var m = Math.pow(10, d == null ? 0 : d); return (Math.round(v * m) / m).toLocaleString('ko-KR'); }
  function addD(d, n) { var x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return C.dstr(x); }
  function today() { return C.dstr(new Date()); }
  function nz(v) { return v == null ? 0 : +v; }

  /* ---------- 불러오기 ---------- */
  function load() {
    var from = addD(today(), -MAXAGE);
    return S.sb.from('wk_meals').select('*').gte('eaten_on', from).order('eaten_on', { ascending: false }).order('created_at', { ascending: false }).limit(3000).then(function (r) {
      S.ext.meal = !r.error; S.meals = r.error ? [] : (r.data || []);
    });
  }

  /* ---------- 몸 상태 · 목표 ---------- */
  function bodyAt(day) {
    var b = (S.body || []).filter(function (x) { return x.measured_at <= day; })[0], d = b && b.data || {}, bb = B(), p = S.profile || {};
    var w = d.weight_kg != null ? +d.weight_kg : (bb ? bb._w() : 0);
    var bmr = d.bmr_kcal != null ? +d.bmr_kcal : 0;
    if (!bmr && w && p.height_cm && p.sex && bb && bb._age()) bmr = Math.round(10 * w + 6.25 * p.height_cm - 5 * bb._age() + (p.sex === 'male' ? 5 : p.sex === 'female' ? -161 : -78));
    return { date: b ? b.measured_at : null, w: w, bmr: bmr, fat: d.body_fat_pct != null ? +d.body_fat_pct : null, muscle: d.skeletal_muscle_kg != null ? +d.skeletal_muscle_kg : null };
  }
  function exAvg(day) {
    var bb = B(); if (!bb) return 0; var from = addD(day, -6), t = 0;
    C.done().forEach(function (s) { var d = C.dstr(s.started_at); if (d >= from && d <= day) { var k = bb._sess(s); if (k) t += k; } });
    return t / 7;
  }
  function goalKey() { var g = C.lsGet('wk.diet.goal'); return GOALS[g] ? g : 'keep'; }
  function targets(day) {
    var b = bodyAt(day); if (!b.bmr) return { b: b, kcal: null };
    var tdee = b.bmr * 1.2 + exAvg(day), f = GOALS[goalKey()][1];
    return { b: b, tdee: tdee, kcal: Math.round(tdee * f / 10) * 10, pLo: b.w ? Math.round(b.w * 1.2) : null, pHi: b.w ? Math.round(b.w * 2) : null };
  }
  function dayMeals(day) { return S.meals.filter(function (m) { return m.eaten_on === day; }); }
  function sum(arr) {
    var t = { kcal: 0, c: 0, p: 0, f: 0, sugar: 0, na: 0, n: arr.length, est: 0 };
    arr.forEach(function (m) { t.kcal += nz(m.kcal); t.c += nz(m.carb_g); t.p += nz(m.protein_g); t.f += nz(m.fat_g); t.sugar += nz(m.sugar_g); t.na += nz(m.sodium_mg); if (m.estimated) t.est++; });
    return t;
  }
  function range(day, n) { var out = []; for (var i = n - 1; i >= 0; i--) { var d = addD(day, -i); out.push({ d: d, t: sum(dayMeals(d)) }); } return out; }

  /* ---------- 시각 부품 ---------- */
  function ring(val, goal, sub) {
    var pct = goal ? Math.min(100, val / goal * 100) : 0, over = goal && val > goal * 1.1;
    return '<div class="ring' + (over ? ' ov' : '') + '" style="--p:' + Math.round(pct) + '" role="img" aria-label="오늘 섭취 ' + fmt(val) + 'kcal' + (goal ? ', 목표 ' + fmt(goal) + 'kcal' : '') + '"><div><b class="num">' + fmt(val) + '</b><small>' + sub + '</small></div></div>';
  }
  function macroBar(t) {
    var kc = t.c * 4, kp = t.p * 4, kf = t.f * 9, tot = kc + kp + kf; if (tot < 1) return '<p class="sub">탄수·단백질·지방 값이 기록되면 비율이 보입니다.</p>';
    function seg(k, c, l) { return '<i style="width:' + (k / tot * 100) + '%;background:' + c + '"></i>'; }
    function lg(k, c, l, g) { return '<span><em style="background:' + c + '"></em>' + l + ' ' + Math.round(k / tot * 100) + '% <small>' + fmt(g) + 'g</small></span>'; }
    return '<div class="mbar">' + seg(kc, '#6FB7FF') + seg(kp, '#7FD1B9') + seg(kf, '#FFB74D') + '</div><div class="mlg">' + lg(kc, '#6FB7FF', '탄수', t.c) + lg(kp, '#7FD1B9', '단백질', t.p) + lg(kf, '#FFB74D', '지방', t.f) + '</div>';
  }
  function proteinBar(g, lo, hi) {
    if (!lo) return '';
    var mx = hi * 1.3, pos = Math.min(100, g / mx * 100);
    return '<div class="bnd"><i style="left:' + (lo / mx * 100) + '%;width:' + ((hi - lo) / mx * 100) + '%"></i><b class="mk" style="left:' + pos + '%"></b></div><div class="gzl"><span>0g</span><span>안내 범위 ' + lo + '~' + hi + 'g</span><span>' + fmt(mx) + 'g</span></div>';
  }
  function bars(rows, goal) {
    var mx = Math.max.apply(null, rows.map(function (r) { return r.t.kcal; }).concat([goal ? goal * 1.25 : 0, 1])), n = rows.length;
    var cols = rows.map(function (r, i) {
      var h = r.t.kcal / mx * 100, lab = (n <= 8 || i % 5 === 0 || i === n - 1) ? (+r.d.slice(8)) : '';
      return '<div class="bc"><i style="height:' + h + '%" class="' + (r.t.n ? (goal && r.t.kcal > goal * 1.1 ? 'hi' : '') : 'no') + '" title="' + r.d + ' ' + fmt(r.t.kcal) + 'kcal"></i><span>' + lab + '</span></div>';
    }).join('');
    return '<div class="bch" style="--n:' + n + '">' + (goal ? '<div class="gl" style="bottom:calc(' + (goal / mx * 100) + '% * .82 + 18px)"><span>목표</span></div>' : '') + cols + '</div>';
  }
  function chp(t, c) { return '<span class="chp" style="background:' + c + '22;color:' + c + ';border-color:' + c + '66">' + t + '</span>'; }
  function dlt(v, u, goodUp, d) { if (v == null) return ''; if (Math.abs(v) < 0.05) return chp('변화 없음', '#9A9994'); var up = v > 0, c = goodUp == null ? '#9A9994' : (up === goodUp ? '#7FD1B9' : '#FF8A65'); return chp((up ? '▲ ' : '▼ ') + fmt(Math.abs(v), d == null ? 1 : d) + u, c); }

  /* ---------- 대시보드 카드 ---------- */
  function dashCard() {
    if (!S.ext.meal) return '<div class="card"><h2>식단 기록</h2><p class="sub">식단 기록 저장소를 준비하고 있습니다. 준비되면 바로 쓸 수 있습니다.</p></div>';
    var d = today(), t = sum(dayMeals(d)), tg = targets(d);
    return '<div class="card"><h2 data-fold-label="식단">오늘 식단</h2><div class="dring">' + ring(t.kcal, tg.kcal, tg.kcal ? '/ ' + fmt(tg.kcal) + 'kcal' : 'kcal') + '<div class="dside"><div class="mns2"><div><small>단백질</small><b class="num">' + fmt(t.p) + 'g</b></div><div><small>탄수</small><b class="num">' + fmt(t.c) + 'g</b></div><div><small>지방</small><b class="num">' + fmt(t.f) + 'g</b></div></div><p class="sub">' + (t.n ? t.n + '끼 기록' : '아직 기록이 없습니다') + '</p></div></div>'
      + '<div class="row" style="gap:8px;margin-top:12px"><button class="btn pri" data-act="mealAdd">+ 식사 기록</button><button class="btn" data-act="dietOpen">식단 분석 보기</button></div></div>';
  }

  /* ---------- 식단 화면 ---------- */
  function view() {
    if (!S.ext.meal) return '<div class="crumb2"><button class="btn sm" data-act="tab" data-v="dash">‹ 대시보드</button><b>식단</b></div><div class="card"><h2>식단 기록 저장소를 준비하고 있습니다</h2><p class="sub">준비되면 바로 쓸 수 있습니다.</p></div>';
    var D = S.diet, day = D.day, tg = targets(day), t = sum(dayMeals(day)), isT = day === today(), gk = goalKey();
    var h = '<div class="crumb2"><button class="btn sm" data-act="tab" data-v="dash">‹ 대시보드</button><b>식단</b></div>';
    /* 날짜 */
    h += '<div class="card"><div class="dnav"><button class="btn sm" data-act="dietDay" data-v="-1" aria-label="전날">‹</button><b>' + C.dlabel(day + 'T12:00:00') + (isT ? ' · 오늘' : '') + '</b><button class="btn sm" data-act="dietDay" data-v="1" aria-label="다음날"' + (isT ? ' disabled' : '') + '>›</button></div>';
    h += '<div class="dring">' + ring(t.kcal, tg.kcal, tg.kcal ? '/ ' + fmt(tg.kcal) + 'kcal' : 'kcal') + '<div class="dside">'
      + (tg.kcal ? '<p class="sub">하루 필요 에너지(추정) 약 <b>' + fmt(tg.tdee) + 'kcal</b><br>' + GOALS[gk][0] + ' 기준 목표 <b>' + fmt(tg.kcal) + 'kcal</b></p>' : '<p class="sub">설정에서 키·몸무게·성별을 적으면 내 몸에 맞는 목표를 보여 드립니다.</p><button type="button" class="btn sm" data-act="tab" data-v="set" data-ds-new="2026-11-16">정보 입력하러 가기</button>') + '</div></div>';
    h += '<div class="chips" style="margin:10px 0 4px">' + Object.keys(GOALS).map(function (k) { return '<button type="button" class="' + '" data-act="dietGoal" data-v="' + k + '" aria-pressed="' + (gk === k) + '">' + GOALS[k][0] + '</button>'; }).join('') + '</div>';
    h += macroBar(t);
    if (tg.pLo) h += '<h3 class="sec" style="margin-top:14px">단백질 (몸무게 ' + fmt(tg.b.w, 0) + 'kg 기준)</h3>' + proteinBar(t.p, tg.pLo, tg.pHi);
    h += '</div>';
    /* 먹은 것 */
    var ms = dayMeals(day);
    h += '<div class="card"><h2>먹은 것</h2>' + (ms.length ? '<div class="list">' + ms.map(function (m) {
      return '<div class="li"><div><b>' + esc(m.name) + '</b>' + (m.estimated ? ' ' + chp('예상', '#FFB74D') : '') + '<div class="sub">' + esc(TK[m.meal_type] || '') + ' · ' + esc(SRC_KO[m.source] || '') + (m.protein_g != null ? ' · 단백질 ' + fmt(m.protein_g) + 'g' : '') + '</div></div><div class="a num">' + fmt(m.kcal) + 'kcal</div><button class="btn sm" data-act="mealDel" data-v="' + m.id + '" aria-label="삭제">삭제</button></div>';
    }).join('') + '</div>' : '<div class="empty">이 날 기록이 없습니다.</div>') + '<button class="btn pri" data-act="mealAdd" style="width:100%;margin-top:12px">+ 식사 기록</button></div>';
    /* 분석 */
    h += analysisCard(day, tg);
    /* AI */
    h += aiCard();
    h += '<div class="card"><h2>식단 기록 모두 삭제</h2><p class="sub">내 식단 기록이 모두 삭제됩니다. 삭제하면 <b>되돌릴 수 없습니다.</b></p><button class="btn dng" data-act="mealWipe">식단 기록 모두 삭제</button></div>';
    h += '<p class="note">식단 기록과 분석은 본인에게만 보이며 커뮤니티에 공개되지 않습니다. 영양 값은 직접 입력하거나 AI 도구가 읽은 값이라 틀릴 수 있고, 목표·분석은 일반 기준으로 계산한 참고용 정보입니다. 질환·임신·복용 약이 있거나 식단을 크게 바꾸려면 의사·영양사 등 전문가와 상담해 보시길 바랍니다.</p>';
    return h;
  }

  function analysisCard(day, tg) {
    var n = S.diet.range, rows = range(day, n), logged = rows.filter(function (r) { return r.t.n; }), L = logged.length;
    var h = '<div class="card"><h2>식단 분석</h2><div class="chips" style="margin-bottom:10px">' + [7, 30].map(function (x) { return '<button type="button" data-act="dietRange" data-v="' + x + '" aria-pressed="' + (n === x) + '">최근 ' + x + '일</button>'; }).join('') + '</div>';
    if (!L) return h + '<div class="empty">이 기간에 기록이 없습니다. 먹은 것을 기록하면 분석이 만들어집니다.</div></div>';
    var tot = sum([].concat.apply([], logged.map(function (r) { return dayMeals(r.d); })));
    var avg = { kcal: tot.kcal / L, p: tot.p / L, c: tot.c / L, f: tot.f / L, sugar: tot.sugar / L, na: tot.na / L };
    var w = tg.b.w, pkg = w ? avg.p / w : null;
    h += '<div class="mns">' + mini('하루 평균', fmt(avg.kcal), 'kcal') + mini('단백질', pkg != null ? fmt(pkg, 1) : fmt(avg.p), pkg != null ? 'g/kg' : 'g') + mini('기록한 날', L, '/' + n + '일') + '</div>';
    h += bars(rows, tg.kcal);
    h += '<h3 class="sec" style="margin-top:12px">영양 비율</h3>' + macroBar({ c: avg.c, p: avg.p, f: avg.f });
    /* 인사이트 */
    var tips = [];
    if (L < n * 0.5) tips.push(['al', '기록한 날이 ' + L + '일뿐이라 분석이 거칩니다. 꾸준히 기록할수록 정확해집니다.']);
    if (tg.kcal) {
      var rt = avg.kcal / tg.kcal;
      if (tg.b.bmr && avg.kcal < tg.b.bmr * 0.95 && L >= 3) tips.push(['al', '하루 평균이 기초대사량(약 ' + fmt(tg.b.bmr) + 'kcal)보다 적습니다. 급격한 감량은 근육 손실·피로로 이어질 수 있어 전문가와 상의해 보시길 바랍니다.']);
      else if (rt < 0.9) tips.push(['fl', '목표(' + fmt(tg.kcal) + 'kcal)보다 평균 ' + fmt(tg.kcal - avg.kcal) + 'kcal 적게 먹고 있습니다.']);
      else if (rt > 1.1) tips.push(['fl', '목표(' + fmt(tg.kcal) + 'kcal)보다 평균 ' + fmt(avg.kcal - tg.kcal) + 'kcal 많이 먹고 있습니다.']);
      else tips.push(['tr', '평균 섭취가 목표 범위(±10%) 안입니다.']);
    }
    if (pkg != null) {
      if (pkg < 1.2) tips.push(['eg', '단백질이 몸무게 1kg당 ' + fmt(pkg, 1) + 'g으로 안내 범위(1.2~2.0g)보다 적은 편입니다.']);
      else if (pkg > 2.0) tips.push(['eg', '단백질이 몸무게 1kg당 ' + fmt(pkg, 1) + 'g으로 안내 범위보다 많은 편입니다. 신장 질환 등이 있으면 전문가와 상의해 보시길 바랍니다.']);
      else tips.push(['eg', '단백질이 안내 범위(1.2~2.0g/kg) 안입니다.']);
    }
    if (avg.na > 2000) tips.push(['bl', '나트륨 평균이 ' + fmt(avg.na) + 'mg으로 WHO 권고(하루 2,000mg 미만)보다 높습니다.']);
    var est = logged.reduce(function (a, r) { return a + r.t.est; }, 0), cnt = logged.reduce(function (a, r) { return a + r.t.n; }, 0);
    if (cnt && est / cnt >= 0.5) tips.push(['cam', '예상치(사진·배달) 비중이 ' + Math.round(est / cnt * 100) + '%입니다. 성분표로 기록하면 더 정확해집니다.']);
    var b0 = tg.b; if (b0.date && (new Date(day) - new Date(b0.date)) / 864e5 > 30) tips.push(['bl', '마지막 체성분 검사가 ' + Math.round((new Date(day) - new Date(b0.date)) / 864e5) + '일 전입니다. 다시 측정해 올리면 목표가 몸 상태에 맞게 다시 계산됩니다.']);
    h += '<div class="pls" style="margin-top:12px">' + tips.map(function (t) { return '<div class="pl">' + ic(t[0]) + '<span>' + t[1] + '</span></div>'; }).join('') + '</div>';
    /* 몸 상태 변화와 함께 */
    var bl = (S.body || []).slice(0, 4), seg = '';
    for (var i = 0; i + 1 < bl.length && i < 3; i++) {
      var nw = bl[i], od = bl[i + 1], days = Math.round((new Date(nw.measured_at) - new Date(od.measured_at)) / 864e5);
      var rr = []; for (var d = addD(od.measured_at, 1); d <= nw.measured_at; d = addD(d, 1)) { var tt = sum(dayMeals(d)); if (tt.n) rr.push(tt); }
      var a = nw.data, o = od.data, dw = a.weight_kg != null && o.weight_kg != null ? +a.weight_kg - +o.weight_kg : null, dm = a.skeletal_muscle_kg != null && o.skeletal_muscle_kg != null ? +a.skeletal_muscle_kg - +o.skeletal_muscle_kg : null, df = a.body_fat_kg != null && o.body_fat_kg != null ? +a.body_fat_kg - +o.body_fat_kg : null;
      var ak = rr.length >= 3 ? rr.reduce(function (x, y) { return x + y.kcal; }, 0) / rr.length : null, ap = rr.length >= 3 && a.weight_kg ? rr.reduce(function (x, y) { return x + y.p; }, 0) / rr.length / +a.weight_kg : null;
      seg += '<div class="sgc col"><div class="sgx"><div class="sgm"><b>' + esc(od.measured_at.slice(5)) + ' → ' + esc(nw.measured_at.slice(5)) + '</b> (' + days + '일)</div><div class="sgs2">' + (ak != null ? '평균 섭취 ' + fmt(ak) + 'kcal · 단백질 ' + fmt(ap, 1) + 'g/kg (기록 ' + rr.length + '일)' : '이 기간 식단 기록이 3일 미만이라 비교하지 않았습니다') + '</div></div><div class="pls2">' + dlt(dw, 'kg', null) + dlt(dm, 'kg 골격근', true) + dlt(df, 'kg 체지방', false) + '</div></div>';
    }
    if (seg) h += '<h3 class="sec" style="margin-top:14px">몸 상태 변화와 함께 보기 (체성분 측정 사이)</h3>' + seg + '<p class="sub">체성분 값은 측정 시간·수분 상태에 따라 흔들리고, 몸 변화에는 운동·수면 등 여러 요인이 함께 작용합니다. 식단 때문이라고 단정하지 말고 참고용으로만 보시길 바랍니다.</p>';
    else h += '<p class="sub" style="margin-top:10px">체성분을 두 번 이상 올리면, 측정 사이의 식단과 몸 변화를 함께 보여 드립니다. 목표는 가장 가까운 측정값으로 계산합니다.</p>';
    return h + '</div>';
  }
  function mini(l, v, u) { return '<div class="mn"><div class="mnl">' + l + '</div><div class="mnv num">' + v + '<small>' + u + '</small></div></div>'; }

  /* ---------- AI 불러오기 ---------- */
  var PROMPT = '첨부한 자료(① 식품의 "영양성분표" 사진, ② 음식 사진, ③ 배달앱 주문·구매내역 화면/텍스트 중 하나 이상)를 읽고, 내가 먹은 식사를 아래 JSON 형식으로만 답해 주시길 바랍니다.\n'
    + '- 설명, 마크다운, 코드블록 없이 JSON 하나만 출력합니다.\n'
    + '- 영양성분표가 있으면 표에 적힌 값을 그대로 쓰고(source: "label", estimated: false), 내가 먹은 양(몇 회 제공량인지)을 곱한 "먹은 총량" 값으로 적어 주시길 바랍니다. 먹은 양을 모르면 1회 제공량으로 하고 memo 에 적습니다.\n'
    + '- 음식 사진만 있으면 일반적인 영양 정보로 추정해 적고(source: "photo", estimated: true), 양을 가늠한 근거를 memo 에 짧게 적습니다.\n'
    + '- 배달·구매내역은 주문한 메뉴마다 1건씩, 메뉴 이름과 수량을 보고 일반적인 1인분 영양 정보로 예상해 적습니다(source: "receipt", estimated: true). 날짜는 주문일, meal_type 은 "delivery" 로 합니다.\n'
    + '- 모르거나 읽기 어려운 값은 null 로 두고, 절대 지어내지 마시길 바랍니다. 숫자만 쓰고 단위는 쓰지 마시길 바랍니다.\n'
    + '- 주소·전화번호·카드번호·이름·가게 상호·결제금액 등 개인 정보는 출력에 포함하지 마시길 바랍니다.\n'
    + '- meal_type 은 breakfast(아침)·lunch(점심)·dinner(저녁)·snack(간식)·delivery(배달·외식)·other 중 하나, date 는 YYYY-MM-DD 입니다. 날짜를 모르면 오늘 날짜로 합니다.\n'
    + '- kcal 은 정수, carb_g·protein_g·fat_g·sugar_g 는 g, sodium_mg 는 mg 입니다.\n'
    + '{\n  "schema": "datasmith-workout-meals-v1",\n  "meals": [\n    { "date": "YYYY-MM-DD", "meal_type": "lunch", "name": "음식 이름", "kcal": 0, "carb_g": null, "protein_g": null, "fat_g": null, "sugar_g": null, "sodium_mg": null, "source": "label", "estimated": false, "memo": null }\n  ],\n  "skipped": [ { "reason": "옮기지 못한 항목과 이유" } ]\n}';
  function aiCard() {
    return '<div class="card" id="mealai"><h2>AI로 식단 불러오기</h2><p class="sub">영양성분표·음식 사진·배달 구매내역을 내가 쓰는 ChatGPT·Claude 등의 AI 도구에 붙여 넣으면 JSON 이 나옵니다. 그 JSON 을 아래에 붙여 넣으면 식단에 반영됩니다. <b>사진·구매내역은 DATASMITH 로 보내지 않습니다.</b> 복사한 내용은 DATASMITH가 아니라 내가 고른 AI 서비스로 직접 보내지며, 그 서비스의 정책(학습 활용·해외 저장 등)을 따릅니다. 구매내역의 주소·연락처·주문자 이름은 가리고 올리시길 바랍니다.</p>'
      + '<div class="pls" style="margin:8px 0"><div class="pl">' + ic('cam') + '<span><b>영양성분표 사진이 가장 정확합니다.</b> 음식 사진은 양·재료를 가늠해 <b>추정</b>하므로 오차가 큽니다.</span></div><div class="pl">' + ic('fl') + '<span><b>배달 구매내역</b>(주문 화면 캡처·텍스트)도 메뉴별 <b>예상값</b>으로 바꿀 수 있습니다. 실제 영양과 다를 수 있어 「예상」으로 표시됩니다.</span></div><div class="pl">' + ic('al') + '<span>사진·구매내역은 DATASMITH 로 보내지 않습니다. 주소·전화번호·카드번호는 가리고 AI 에 넣어 주시길 바랍니다.</span></div></div>'
      + '<div class="row"><button class="btn" data-act="mealCopy">1. AI 명령어 복사</button></div>'
      + '<div class="fld" style="margin-top:12px"><label for="ml-in">2. AI가 준 JSON 붙여 넣기</label><textarea class="in" id="ml-in" rows="6" spellcheck="false" placeholder="{&quot;schema&quot;:&quot;datasmith-workout-meals-v1&quot;, ...}" style="font-size:13px"></textarea></div>'
      + '<div class="row"><button class="btn" data-act="mealCheck">3. 검사하기</button></div><div id="ml-out">' + (S.diet.mig && S.diet.mig.html || '') + '</div>'
      + '<p class="note" style="margin-top:10px">AI 결과는 틀릴 수 있습니다. 검사 결과의 음식·칼로리를 확인한 뒤 저장해 주시길 바랍니다. 같은 날 같은 음식·칼로리는 건너뜁니다.</p></div>';
  }
  function exnum(v, lo, hi) { if (v == null || v === '') return null; v = typeof v === 'number' ? v : parseFloat(String(v).replace(/,/g, '').replace(/[^\d.\-]/g, '')); return isFinite(v) && v >= lo && v <= hi ? Math.round(v * 10) / 10 : undefined; }
  function parse(txt) {
    var t = String(txt || '').trim(); if (!t) return { fatal: '붙여 넣은 내용이 없습니다.' };
    t = t.replace(/^```[a-z]*\s*/i, '').replace(/```\s*$/, ''); var i = t.indexOf('{'), j = t.lastIndexOf('}'), k0 = t.indexOf('['), k1 = t.lastIndexOf(']');
    var j0; try { j0 = JSON.parse(i >= 0 && j > i ? t.slice(i, j + 1) : t); } catch (e) { try { j0 = JSON.parse(k0 >= 0 && k1 > k0 ? t.slice(k0, k1 + 1) : t); } catch (e2) { return { fatal: 'JSON 형식이 올바르지 않습니다. AI 가 설명 문장을 함께 썼다면 JSON 부분만 남겨 주시길 바랍니다.' }; } }
    var arr = Array.isArray(j0) ? j0 : j0 && Array.isArray(j0.meals) ? j0.meals : null; if (!arr) return { fatal: 'meals 목록을 찾지 못했습니다.' };
    if (arr.length > 200) return { fatal: '한 번에 200건까지 불러올 수 있습니다.' };
    var td = today(), min = addD(td, -MAXAGE), out = [], errs = [], have = {}; S.meals.forEach(function (m) { have[m.eaten_on + '|' + m.meal_type + '|' + m.name + '|' + Math.round(m.kcal)] = 1; });
    var skip = 0;
    arr.forEach(function (o, ix) {
      var no = (ix + 1) + '번째 ';
      if (!o || typeof o !== 'object') return errs.push(no + '항목 형식이 올바르지 않습니다');
      var d = String(o.date || td).slice(0, 10); if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || isNaN(new Date(d)) || d > td || d < min) return errs.push(no + '날짜(' + d + ')가 올바르지 않습니다');
      var name = String(o.name == null ? '' : o.name).replace(/\s+/g, ' ').trim().slice(0, 60); if (!name) return errs.push(no + '음식 이름이 없습니다');
      var kcal = exnum(o.kcal, 0, 5000); if (kcal == null || kcal === undefined) return errs.push(no + '「' + name + '」 칼로리를 읽을 수 없습니다');
      var c = exnum(o.carb_g, 0, 1000), p = exnum(o.protein_g, 0, 1000), f = exnum(o.fat_g, 0, 1000), su = exnum(o.sugar_g, 0, 1000), na = exnum(o.sodium_mg, 0, 20000);
      if ([c, p, f, su, na].some(function (v) { return v === undefined; })) return errs.push(no + '「' + name + '」 영양 값이 범위를 벗어났습니다');
      var mt = TK[o.meal_type] ? o.meal_type : (/배달|delivery/i.test(String(o.meal_type)) ? 'delivery' : 'other'), src = SRC_KO[o.source] && o.source !== 'manual' ? o.source : 'photo';
      var est = o.estimated === true || o.estimated === 'true' || (o.estimated == null && src !== 'label');
      var key = d + '|' + mt + '|' + name + '|' + Math.round(kcal); if (have[key]) { skip++; return; } have[key] = 1;
      out.push({ eaten_on: d, meal_type: mt, name: name, kcal: Math.round(kcal), carb_g: c, protein_g: p, fat_g: f, sugar_g: su, sodium_mg: na, source: src, estimated: est, memo: o.memo ? String(o.memo).slice(0, 200) : null });
    });
    var sk = (j0 && Array.isArray(j0.skeleton) ? j0.skeleton : j0 && Array.isArray(j0.skipped) ? j0.skipped : []).map(function (x) { return String(x && x.reason || x).slice(0, 80); });
    return { ok: out.length > 0, rows: out, errors: errs, dup: skip, skipped: sk, fatal: out.length || skip ? '' : (errs.length ? '' : '불러올 식사가 없습니다.') };
  }
  ACT.mealCopy = function () {
    function fb() { toast('길게 눌러 직접 복사해 주시길 바랍니다', true); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(PROMPT).then(function () { toast('AI 명령어를 복사했습니다. AI 도구에 붙여 넣고 사진·구매내역을 함께 올려 주시길 바랍니다'); }, fb); else fb();
  };
  ACT.mealCheck = function () {
    var r = parse((document.getElementById('ml-in') || {}).value), out = document.getElementById('ml-out'), h = '';
    S.diet.mig = r.ok ? r : null;
    if (r.fatal) h += '<div class="warn" style="margin-top:12px"><b>확인이 필요합니다</b><br>' + esc(r.fatal) + '</div>';
    if (r.ok) {
      var t = sum(r.rows.map(function (x) { return { kcal: x.kcal, carb_g: x.carb_g, protein_g: x.protein_g, fat_g: x.fat_g, sugar_g: x.sugar_g, sodium_mg: x.sodium_mg, estimated: x.estimated }; })), ds = r.rows.map(function (x) { return x.eaten_on; }).sort();
      h += '<div class="card tint" style="margin-top:12px"><h2>불러올 식사 ' + r.rows.length + '건</h2><div class="list">' + r.rows.slice(0, 8).map(function (x) { return '<div class="li"><div><b>' + esc(x.name) + '</b>' + (x.estimated ? ' ' + chp('예상', '#FFB74D') : '') + '<div class="sub">' + esc(x.eaten_on.slice(5) + ' · ' + TK[x.meal_type] + ' · ' + SRC_KO[x.source]) + '</div></div><div class="a num">' + fmt(x.kcal) + 'kcal</div></div>'; }).join('') + '</div>' + (r.rows.length > 8 ? '<p class="sub">외 ' + (r.rows.length - 8) + '건</p>' : '')
        + '<div class="mns" style="margin-top:10px">' + mini('합계', fmt(t.kcal), 'kcal') + mini('기간', ds[0].slice(5) + (ds[ds.length - 1] !== ds[0] ? '~' + ds[ds.length - 1].slice(5) : ''), '') + mini('예상치', t.est, '건') + '</div>'
        + (r.dup ? '<p class="sub">이미 있는 ' + r.dup + '건은 건너뜁니다.</p>' : '') + '<div class="row" style="margin-top:12px"><button class="btn pri" data-act="mealRun">' + r.rows.length + '건 저장</button></div></div>';
    }
    if (r.errors && r.errors.length) h += '<div class="warn" style="margin-top:12px"><b>제외되는 항목 ' + r.errors.length + '건</b><ul>' + r.errors.slice(0, 6).map(function (m) { return '<li>' + esc(m) + '</li>'; }).join('') + '</ul></div>';
    if (r.skipped && r.skipped.length) h += '<p class="sub" style="margin-top:8px">AI가 옮기지 못한 항목: ' + r.skipped.slice(0, 4).map(esc).join(' / ') + '</p>';
    if (out) out.innerHTML = h;
  };
  ACT.mealRun = function () {
    var r = S.diet.mig; if (!r || !r.rows.length) return toast('먼저 검사해 주시길 바랍니다', true);
    C.confirmDlg('식단 불러오기', r.rows.length + '건을 식단에 저장합니다. 예상 값은 「예상」으로 표시됩니다. 저장하시겠습니까?', '저장').then(function (ok) {
      if (!ok) return; var rows = r.rows.map(function (x) { return Object.assign({ user_id: S.uid }, x); }), p = Promise.resolve(), err = null;
      for (var i = 0; i < rows.length; i += 100) (function (ch) { p = p.then(function () { return S.sb.from('wk_meals').insert(ch).then(function (q) { if (q.error) throw q.error; }); }); })(rows.slice(i, i + 100));
      p.then(function () { S.diet.mig = null; var ds = r.rows.map(function (x) { return x.eaten_on; }).sort(); S.diet.day = ds[ds.length - 1]; return load(); }).then(function () { toast(r.rows.length + '건을 저장했습니다'); C.render(); }).catch(function (e) { toast('저장하지 못했습니다 — ' + (e && e.message || e), true); });
    });
  };

  /* ---------- 직접 기록 · 삭제 ---------- */
  ACT.mealAdd = function () {
    var D = S.diet.day;
    C.sheet('<h2>식사 기록</h2><div class="fld"><label>구분</label><select class="sel" data-f="type">' + TYPES.map(function (t) { return '<option value="' + t[0] + '">' + t[1] + '</option>'; }).join('') + '</select></div>'
      + '<div class="fld"><label>날짜</label><input class="in" type="date" data-f="date" value="' + D + '" max="' + today() + '"></div>'
      + '<div class="fld"><label>음식 이름</label><input class="in" data-f="name" maxlength="60" placeholder="예: 닭가슴살 샐러드"></div>'
      + '<div class="fld"><label>칼로리 (kcal)</label><input class="in" data-f="kcal" inputmode="decimal" placeholder="예: 450"></div>'
      + '<div class="row" style="gap:8px"><div class="fld" style="flex:1"><label>탄수 (g)</label><input class="in" data-f="c" inputmode="decimal"></div><div class="fld" style="flex:1"><label>단백질 (g)</label><input class="in" data-f="p" inputmode="decimal"></div><div class="fld" style="flex:1"><label>지방 (g)</label><input class="in" data-f="f" inputmode="decimal"></div></div>'
      + '<div class="row" style="gap:8px"><div class="fld" style="flex:1"><label>당류 (g)</label><input class="in" data-f="su" inputmode="decimal"></div><div class="fld" style="flex:1"><label>나트륨 (mg)</label><input class="in" data-f="na" inputmode="decimal"></div></div>'
      + '<p class="sub">영양성분표에 적힌 값 × 먹은 양으로 적습니다. 모르는 칸은 비워도 됩니다.</p><div class="row"><button class="btn" data-m="cancel">취소</button><button class="btn pri" data-m="ok">저장</button></div>',
      function (v) {
        if (!String(v.name).trim()) { toast('음식 이름을 적어 주시길 바랍니다', true); return false; }
        var k = exnum(v.kcal, 0, 5000); if (k == null || k === undefined) { toast('칼로리는 0~5000 사이로 적어 주시길 바랍니다', true); return false; }
        if (!v.date || v.date > today() || v.date < addD(today(), -MAXAGE)) { toast('날짜를 확인해 주시길 바랍니다', true); return false; }
        for (var f in { c: 1, p: 1, f: 1, su: 1, na: 1 }) if (exnum(v[f], 0, f === 'na' ? 20000 : 1000) === undefined) { toast('영양 값 범위를 확인해 주시길 바랍니다', true); return false; }
        return true;
      }).then(function (v) {
        if (!v || v._m !== 'ok') return;
        var row = { user_id: S.uid, eaten_on: v.date, meal_type: v.type, name: String(v.name).trim().slice(0, 60), kcal: Math.round(exnum(v.kcal, 0, 5000)), carb_g: exnum(v.c, 0, 1000), protein_g: exnum(v.p, 0, 1000), fat_g: exnum(v.f, 0, 1000), sugar_g: exnum(v.su, 0, 1000), sodium_mg: exnum(v.na, 0, 20000), source: 'manual', estimated: false };
        S.sb.from('wk_meals').insert(row).then(function (q) { if (q.error) return toast('저장하지 못했습니다 — ' + q.error.message, true); S.diet.day = v.date; return load().then(function () { toast('기록했습니다'); if (S.tab !== 'diet') S.tab = 'diet'; C.render(); }); });
      });
  };
  ACT.mealDel = function (b) {
    var id = b.getAttribute('data-v'); C.confirmDel('이 식사 기록').then(function (ok) { if (!ok) return; S.sb.from('wk_meals').delete().eq('id', id).then(function (q) { if (q.error) return toast('삭제하지 못했습니다 — ' + q.error.message, true); S.meals = S.meals.filter(function (m) { return m.id !== id; }); toast('삭제했습니다'); C.render(); }); });
  };
  ACT.mealWipe = function () {
    C.confirmDel('식단 기록 전체').then(function (ok) { if (!ok) return; S.sb.from('wk_meals').delete().eq('user_id', S.uid).then(function (q) { if (q.error) return toast('삭제하지 못했습니다 — ' + q.error.message, true); S.meals = []; toast('모두 삭제했습니다'); C.render(); }); });
  };
  ACT.dietOpen = function () { S.tab = 'diet'; S.diet.day = today(); C.render(); window.scrollTo(0, 0); };
  ACT.dietDay = function (b) { var n = +b.getAttribute('data-v'), d = addD(S.diet.day, n); if (d > today()) return; S.diet.day = d; C.render(); };
  ACT.dietRange = function (b) { S.diet.range = +b.getAttribute('data-v'); C.render(); };
  ACT.dietGoal = function (b) { C.lsSet('wk.diet.goal', b.getAttribute('data-v')); C.render(); };

  window.WK_MEAL = { load: load, dashCard: dashCard, view: view, _parse: parse, _targets: targets, _sum: sum };
})();
