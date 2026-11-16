/* Business — 운영 계산 모듈 (감가상각 · 고정비 · 세금 계산)
   순수 계산 함수만 담았습니다(화면·저장 없음). 세율·기준·점검일은 tax-rules.js 한 곳에서만 관리하며, 법·세율이 바뀌면 그 파일만 고칩니다.
   모든 결과는 참고용 추정이며 세무·회계 자문이 아닙니다. */
(function () {
  'use strict';

  /* ---------- 세율·기준: tax-rules.js 에서 읽음 ---------- */
  var R = window.BIZ_TAX_RULES;   // 세율·기준·출처·점검일은 tax-rules.js 한 곳에서만 관리
  if (!R) throw new Error('세금 기준값 모듈이 먼저 로드되어야 합니다');
  var TAX = R.TAX, SOURCES = R.SOURCES;
  TAX.checked = R.checked; TAX.taxYear = R.taxYear;   // 기존 O.TAX.checked 호환 — 같은 단일 출처 값
  var STALE_DAYS = R.staleDays;
  function taxAge(today) { var a = parseD(R.checked), b = parseD(today); return a && b ? Math.round((b - a) / 864e5) : 0; }
  /* 오래된 기준 판정: 점검일이 STALE_DAYS 초과 또는 오늘의 연도가 taxYear 초과 */
  function taxStale(today) {
    var age = taxAge(today), b = parseD(today), yr = b ? b.getUTCFullYear() : 0;
    return { stale: age > STALE_DAYS || (yr > R.taxYear), age: age, checked: R.checked, taxYear: R.taxYear };
  }

  var DEP_GROUPS = [   // 자산 분류별 일반적으로 많이 쓰는 내용연수(기준내용연수) — 업종마다 다를 수 있으니 자유롭게 바꿀 수 있습니다
    ['furniture', '집기·비품', 5], ['machine', '기계·장비', 5], ['vehicle', '차량', 5], ['interior', '인테리어·시설', 5], ['software', '소프트웨어', 5], ['other', '기타', 5]
  ];

  function num(v) { var n = +String(v == null ? '' : v).replace(/[^0-9.\-]/g, ''); return isFinite(n) ? n : 0; }
  function fl(n) { return Math.floor(n + 1e-9); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function parseD(s) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); if (!m) return null; var d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])); return d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? d : null; }
  function monthIdx(s) { var d = parseD(s); return d ? d.getUTCFullYear() * 12 + d.getUTCMonth() : null; }

  /* ---------- 감가상각 (정액법 · 월할 · 취득월부터) ----------
     월 상각액 = (취득가액 − 잔존가액) ÷ (내용연수 × 12), 취득한 달부터 월 단위로 계산,
     처분하면 처분한 달까지만 반영, 내용연수가 끝나면 장부가액은 잔존가액에서 멈춥니다. */
  function validateAsset(a) {
    var cost = num(a.cost), res = num(a.residual), life = num(a.life_years);
    if (!a.name || !String(a.name).trim()) return '자산 이름을 넣어 주시길 바랍니다.';
    if (!(cost > 0)) return '취득가액은 0보다 커야 합니다.';
    if (res < 0) return '잔존가액은 0 이상이어야 합니다.';
    if (res > cost) return '잔존가액이 취득가액보다 큽니다. 두 값을 다시 확인해 주시길 바랍니다.';
    if (!(life >= 1 && life <= 60) || life !== Math.floor(life)) return '내용연수는 1~60년 사이 정수로 넣어 주시길 바랍니다.';
    if (!parseD(a.purchase_date)) return '취득일을 선택해 주시길 바랍니다.';
    if (a.disposed_date && (!parseD(a.disposed_date) || a.disposed_date < a.purchase_date)) return '처분일은 취득일 이후여야 합니다.';
    return '';
  }
  function dep(a, asOf) {
    var cost = num(a.cost), res = num(a.residual), life = num(a.life_years), total = life * 12;
    var s = monthIdx(a.purchase_date), now = monthIdx(asOf), end = a.disposed_date ? monthIdx(a.disposed_date) : null;
    var out = { monthly: 0, elapsed: 0, total: total, accum: 0, book: cost, annual: 0, done: false, future: false, disposed: !!a.disposed_date, endMonth: null };
    if (!(cost > 0) || !(total > 0) || s == null || now == null) return out;
    var base = cost - res; out.monthly = base / total; out.annual = base / life;
    var last = Math.min(now, end == null ? now : end);
    var el = last - s + 1; if (el < 0) el = 0; if (el > total) el = total;
    out.elapsed = el; out.future = now < s;
    out.accum = el >= total ? base : Math.round(out.monthly * el);
    out.book = cost - out.accum; out.done = el >= total;
    var em = s + total - 1; out.endMonth = fl(em / 12) + '-' + pad(em % 12 + 1);
    return out;
  }
  /* 특정 달에 반영되는 상각비 (월 합계) */
  function depInMonth(a, month) {
    var s = monthIdx(a.purchase_date), m = monthIdx(month + '-01'), end = a.disposed_date ? monthIdx(a.disposed_date) : null, total = num(a.life_years) * 12;
    if (s == null || m == null || m < s || m > s + total - 1 || (end != null && m > end)) return 0;
    var base = num(a.cost) - num(a.residual); if (m === s + total - 1) return Math.round(base - Math.round(base / total * (total - 1)));
    return Math.round(base / total);
  }

  /* ---------- 고정비: 이번 달 기록 대상 ---------- */
  function fixMarker(f) { return '[고정비] ' + f.name; }
  function fixDue(fixes, entries, month) {
    var first = month + '-01', y = +month.slice(0, 4), mo = +month.slice(5, 7), dim = new Date(y, mo, 0).getDate();
    return fixes.filter(function (f) {
      if (!f.active) return false; if (f.start_date.slice(0, 7) > month) return false; if (f.end_date && f.end_date.slice(0, 7) < month) return false;
      return !entries.some(function (e) { return e.category_id === f.category_id && e.memo === fixMarker(f) && e.entry_date.slice(0, 7) === month; });
    }).map(function (f) { return { fix: f, date: month + '-' + pad(Math.min(f.day_of_month, dim)), amount: +f.amount }; });
  }

  /* ---------- 지출 분석 (대시보드) : 입력한 기록으로만 계산 ----------
     t = 화면의 손익 집계(pnl) 결과 { C 원가, F 고정 운영비, V 변동 운영비, by: {항목id: 금액} }, cats = 항목 목록.
     「전체 지출」 = 원가 + 운영비(고정 + 변동). 고정·변동은 항목 설정의 behavior 값을 그대로 따릅니다. */
  var HIGH_FIXED = 0.6;            // 고정비가 전체 지출의 60% 이상이면 줄일 수 있는지 살펴보도록 안내
  var SURGE_RATIO = 1.5, SURGE_MIN = 50000;   // 지난달보다 50% 이상, 5만 원 이상 늘어난 항목만 안내
  function spendRank(t, cats) {
    var total = t.C + t.F + t.V, list = [];
    cats.forEach(function (c) {
      if (c.kind === 'revenue') return; var v = +t.by[c.id] || 0; if (!(v > 0)) return;
      list.push({ id: c.id, name: c.name, kind: c.kind, behavior: c.behavior, amount: v, share: total > 0 ? v / total : 0 });
    });
    list.sort(function (a, b) { return b.amount - a.amount; });
    return { total: total, list: list };
  }
  function fixedInsight(t, cats) {
    var total = t.C + t.F + t.V, share = total > 0 ? t.F / total : 0, items = [];
    cats.forEach(function (c) {
      if (c.kind !== 'expense' || c.behavior !== 'fixed') return; var v = +t.by[c.id] || 0; if (v > 0) items.push({ id: c.id, name: c.name, amount: v, shareOfFixed: t.F > 0 ? v / t.F : 0, shareOfTotal: total > 0 ? v / total : 0 });
    });
    items.sort(function (a, b) { return b.amount - a.amount; });
    var level = !(total > 0) ? 'none' : !(t.F > 0) ? 'nofixed' : share >= HIGH_FIXED ? 'high' : 'ok';
    return { total: total, fixed: t.F, share: share, level: level, items: items, top: items[0] || null };
  }
  function surge(t, pv, cats) {
    var out = [];
    cats.forEach(function (c) {
      if (c.kind === 'revenue') return; var cur = +t.by[c.id] || 0, prev = +pv.by[c.id] || 0;
      if (prev > 0 && cur >= prev * SURGE_RATIO && cur - prev >= SURGE_MIN) out.push({ id: c.id, name: c.name, cur: cur, prev: prev, diff: cur - prev, pct: Math.round((cur - prev) / prev * 100) });
    });
    out.sort(function (a, b) { return b.diff - a.diff; });
    return out.slice(0, 3);
  }
  /* 아직 기록하지 않은 고정비 중 결제일이 7일 안(이미 지난 것 포함)인 것 */
  function fixNear(due, today) {
    return due.map(function (x) { return { fix: x.fix, date: x.date, amount: x.amount, days: dayDiff(today, x.date) }; })
      .filter(function (x) { return x.days <= 7; }).sort(function (a, b) { return a.days - b.days; });
  }
  function dayLabel(d) { return d < 0 ? (-d) + '일 지남' : d === 0 ? '오늘' : 'D-' + d; }

  /* ---------- 키워드 (항목 이름 · 메모 안의 단어) ---------- */
  var STOP_WORDS = { '고정비': 1, '지난달': 1 };
  /* 메모를 [{t:글자, w:true/false}] 조각으로 나눔 — w 가 true 인 조각이 눌러서 찾을 수 있는 단어 */
  function kwTokens(memo) {
    var parts = String(memo == null ? '' : memo).split(/([\s,./()\[\]{}:;!?'"~·]+)/), out = [];
    parts.forEach(function (p, i) {
      if (!p) return;
      out.push({ t: p, w: i % 2 === 0 && p.length >= 2 && !/^[0-9][0-9,.\-+%]*$/.test(p) && !STOP_WORDS[p] });
    });
    return out;
  }
  function entryMatch(e, c, f) {
    if (f.cat && e.category_id !== f.cat) return false;
    if (f.word) { var hay = ((c && c.name) || '') + ' ' + (e.memo || ''); if (hay.toLowerCase().indexOf(String(f.word).toLowerCase()) < 0) return false; }
    return true;
  }
  /* 메모에 두 번 이상 나온 단어를 지출(원가·운영비) 금액 순으로 — 거래처·품목 이름을 모아 볼 때 */
  function topWords(ents, catOf, limit) {
    var m = {};
    ents.forEach(function (e) {
      var c = catOf(e.category_id); if (!c || c.kind === 'revenue') return; var seen = {};
      kwTokens(e.memo).forEach(function (s) {
        if (!s.w) return; var k = s.t.toLowerCase(); if (seen[k]) return; seen[k] = 1;
        var x = m[k] || (m[k] = { w: s.t, n: 0, sum: 0 }); x.n++; x.sum += (+e.amount || 0);
      });
    });
    return Object.keys(m).map(function (k) { return m[k]; }).filter(function (x) { return x.n >= 2; }).sort(function (a, b) { return b.sum - a.sum; }).slice(0, limit || 8);
  }

  /* ---------- 세금 ---------- */
  function calcWithhold(p) {            // {type:'biz'|'other', amount, mode:'gross'|'net'}
    var t = TAX.withhold[p.type] || TAX.withhold.biz, a = num(p.amount), gross = a;
    var calc = function (g) { var it = fl(g * t.rate); var lt = fl(it * TAX.localRate / 10) * 10; return { income: it, local: lt }; };
    if (p.mode === 'net') {             // 세후 실수령액 → 세전 금액 역산
      var k = 1 - t.rate * (1 + TAX.localRate); gross = Math.round(a / k);
      for (var i = 0; i < 40; i++) { var c = calc(gross), net = gross - c.income - c.local; if (net === a) break; gross += (a - net) > 0 ? 1 : -1; }
    }
    var c2 = calc(gross);
    return { type: p.type, gross: gross, income: c2.income, local: c2.local, tax: c2.income + c2.local, net: gross - c2.income - c2.local, rate: t.rate * (1 + TAX.localRate) };
  }
  function calcVatGeneral(p) {          // {sales, purchases, incl:true(부가세 포함)}
    var s = num(p.sales), b = num(p.purchases), div = p.incl ? 1 + TAX.vatRate : 1;
    var sSupply = s / div, bSupply = b / div;
    var so = p.incl ? Math.round(s - sSupply) : Math.round(s * TAX.vatRate), bo = p.incl ? Math.round(b - bSupply) : Math.round(b * TAX.vatRate);
    return { salesSupply: Math.round(sSupply), salesTax: so, purchSupply: Math.round(bSupply), purchTax: bo, payable: so - bo };
  }
  function calcVatSimple(p) {           // {supply(공급대가), purchases(공급대가), sector, year(연 공급대가, 선택)}
    var sec = TAX.simple.sectors.filter(function (x) { return x[0] === p.sector; })[0] || TAX.simple.sectors[0];
    var sup = num(p.supply), pur = num(p.purchases), yr = num(p.year) || sup;
    var gross = Math.round(sup * sec[2] * TAX.vatRate), credit = Math.round(pur * TAX.simple.creditRate);
    var exempt = yr < TAX.simple.exemptBelow;
    return { rate: sec[2], sectorName: sec[1], gross: gross, credit: credit, payable: exempt ? 0 : Math.max(0, gross - credit), exempt: exempt, over: yr >= TAX.simple.limit, yearSupply: yr };
  }
  /* 종합소득세: 산출세액 = 과세표준 × 세율 − 누진공제 (소득세법 제55조 표 그대로) */
  function incomeTax(base) { for (var i = 0; i < TAX.income.length; i++) if (base <= TAX.income[i][0]) return { tax: Math.max(0, Math.floor(base * TAX.income[i][1] - TAX.income[i][2])), rate: TAX.income[i][1], ded: TAX.income[i][2] }; }
  function calcIncomeTax(p) {
    var rev = num(p.revenue), exp = num(p.expense), ded = num(p.deduct), cr = num(p.credit), pre = num(p.prepaid);
    var gain = rev - exp, base = Math.max(0, gain - ded), it = base > 0 ? incomeTax(base) : { tax: 0, rate: 0, ded: 0 };
    var decided = Math.max(0, it.tax - cr), local = fl(decided * TAX.localRate / 10) * 10, total = decided + local;
    return { gain: gain, base: base, calc: it.tax, rate: it.rate, credit: cr, decided: decided, local: local, total: total, prepaid: pre, due: decided - pre, effective: gain > 0 ? total / gain : 0 };
  }
  function calcCorpTax(p) {             // {base(과세표준), year:'2026'|'2025', credit}
    var tb = p.year === '2025' ? TAX.corp.y2025 : TAX.corp.y2026, base = Math.max(0, num(p.base)), cr = num(p.credit), prev = 0, tax = 0, top = 0, i;
    for (i = 0; i < tb.length; i++) { var cap = tb[i][0]; if (base <= cap) { tax += (base - prev) * tb[i][1]; top = tb[i][1]; break; } tax += (cap - prev) * tb[i][1]; prev = cap; top = tb[i][1]; }
    tax = Math.round(tax); var decided = Math.max(0, tax - cr), local = fl(decided * TAX.localRate / 10) * 10;
    return { base: base, calc: tax, topRate: top, credit: cr, decided: decided, local: local, total: decided + local, effective: base > 0 ? (decided + local) / base : 0 };
  }

  /* ---------- 미수금/미지급금 · 월 목표 ---------- */
  function dayDiff(a, b) { var x = parseD(a), y = parseD(b); return x && y ? Math.round((y - x) / 864e5) : 0; }
  /* 상태: paid(완료) · overdue(기한 경과) · soon(7일 이내) · open */
  function billState(b, today) {
    var rest = Math.max(0, +b.amount - (+b.paid_amount || 0));
    if (rest <= 0) return { st: 'paid', rest: 0, days: 0 };
    var d = dayDiff(today, b.due_date);
    return { st: d < 0 ? 'overdue' : d <= 7 ? 'soon' : 'open', rest: rest, days: d };
  }
  function billSummary(list, today) {
    var s = { recv: 0, pay: 0, overdueN: 0, overdueAmt: 0, soonN: 0 };
    list.forEach(function (b) {
      var x = billState(b, today); if (x.st === 'paid') return;
      if (b.direction === 'receivable') s.recv += x.rest; else s.pay += x.rest;
      if (x.st === 'overdue') { s.overdueN++; s.overdueAmt += x.rest; } else if (x.st === 'soon') s.soonN++;
    });
    return s;
  }
  /* 목표 진행: revenue/profit 은 목표 달성률, cost_cap 은 한도 사용률(작을수록 좋음) */
  function goalProgress(metric, actual, target) {
    var t = +target || 0; if (!(t > 0)) return null;
    var pct = actual / t * 100;
    return { pct: pct, ok: metric === 'cost_cap' ? actual <= t : actual >= t, left: metric === 'cost_cap' ? t - actual : t - actual };
  }

  window.BIZ_OPS = { TAX: TAX, SOURCES: SOURCES, STALE_DAYS: STALE_DAYS, taxAge: taxAge, taxStale: taxStale, DEP_GROUPS: DEP_GROUPS, num: num, parseD: parseD, validateAsset: validateAsset, dep: dep, depInMonth: depInMonth, fixMarker: fixMarker, fixDue: fixDue,
    HIGH_FIXED: HIGH_FIXED, spendRank: spendRank, fixedInsight: fixedInsight, surge: surge, fixNear: fixNear, dayLabel: dayLabel, dayDiff: dayDiff, kwTokens: kwTokens, entryMatch: entryMatch, topWords: topWords,
    calcWithhold: calcWithhold, calcVatGeneral: calcVatGeneral, calcVatSimple: calcVatSimple, calcIncomeTax: calcIncomeTax, calcCorpTax: calcCorpTax, dayDiff: dayDiff, billState: billState, billSummary: billSummary, goalProgress: goalProgress };
})();
