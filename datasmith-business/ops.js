/* DATASMITH Business — 운영 계산 모듈 (감가상각 · 고정비 · 세금 계산)
   순수 계산 함수만 담았습니다(화면·저장 없음). 세율·기준은 TAX 한 곳에서만 관리하며, 법·세율이 바뀌면 이 파일의 TAX 와 asOf 만 고칩니다.
   모든 결과는 참고용 추정이며 세무·회계 자문이 아닙니다. */
(function () {
  'use strict';

  /* ---------- 세율·기준 (국세청 공개 자료·법령 기준, 2026-11-08 점검) ---------- */
  var TAX = {
    checked: '2026-11-08',
    // 소득세법 제55조 종합소득세 세율 (과세표준 상한, 세율, 누진공제)
    income: [[14e6, .06, 0], [50e6, .15, 1260000], [88e6, .24, 5760000], [150e6, .35, 15440000], [300e6, .38, 19940000], [500e6, .40, 25940000], [1e9, .42, 35940000], [Infinity, .45, 65940000]],
    localRate: .10,                       // 지방소득세 = 소득세(결정세액)의 10%
    // 법인세법 제55조 (2026.1.1 이후 개시 사업연도부터 전 구간 +1%p)
    corp: { y2026: [[2e8, .10], [2e10, .20], [3e11, .22], [Infinity, .25]], y2025: [[2e8, .09], [2e10, .19], [3e11, .21], [Infinity, .24]] },
    // 사업소득(인적용역) 원천징수 3% + 지방소득세 0.3% / 기타소득(일시적 인적용역) 필요경비 60% 의제 후 20%
    withhold: { biz: { rate: .03, label: '사업소득(프리랜서 인적용역)' }, other: { rate: .08, label: '기타소득(일시·강연료·원고료 등)' } },
    vatRate: .10,
    // 간이과세: 업종별 부가가치율 · 매입세액공제율 0.5% · 연 공급대가 4,800만원 미만 납부면제 · 직전연도 1억400만원 미만 간이과세
    simple: {
      sectors: [['retail', '소매업·음식점업·재생용 재료 수집 및 판매업', .15], ['mfg', '제조업·농업·임업·어업·소화물 전문 운송업', .20], ['lodge', '숙박업', .25],
        ['build', '건설업·운수 및 창고업·정보통신업', .30], ['service', '그 밖의 서비스업', .30], ['pro', '금융·보험 관련 서비스업·전문·과학·기술 서비스업·사업시설관리·사업지원·임대 서비스업·부동산 임대업', .40]],
      creditRate: .005, exemptBelow: 48e6, limit: 104e6
    }
  };
  /* ---------- 출처 (법령·국세청 공식 페이지) — 계산기마다 「근거·자세히 보기」로 화면에 표시됩니다 ----------
     링크는 국가법령정보센터 법령 페이지와 국세청 대표 주소만 사용합니다(세부 페이지 주소는 바뀔 수 있어 쓰지 않음). */
  var LAW = 'https://www.law.go.kr/법령/', NTS = 'https://www.nts.go.kr', HOMETAX = 'https://www.hometax.go.kr';
  var SOURCES = {
    withhold: { basis: '소득세법 제129조(원천징수세율) · 소득세법 시행령 제87조(기타소득 필요경비 60%)', links: [['국가법령정보센터 — 소득세법', LAW + '소득세법'], ['국가법령정보센터 — 소득세법 시행령', LAW + '소득세법시행령'], ['국세청', NTS]] },
    vat_general: { basis: '부가가치세법 제30조(세율 10%) · 제37조(납부세액 = 매출세액 − 매입세액)', links: [['국가법령정보센터 — 부가가치세법', LAW + '부가가치세법'], ['홈택스(신고·조회)', HOMETAX], ['국세청', NTS]] },
    vat_simple: { basis: '부가가치세법 제61조·제63조·제69조 · 시행령 제109조(간이과세 기준)·제111조(업종별 부가가치율)', links: [['국가법령정보센터 — 부가가치세법', LAW + '부가가치세법'], ['국가법령정보센터 — 부가가치세법 시행령', LAW + '부가가치세법시행령'], ['홈택스(신고·조회)', HOMETAX], ['국세청', NTS]] },
    income: { basis: '소득세법 제55조(종합소득세 세율) · 개인지방소득세(지방세법)', links: [['국가법령정보센터 — 소득세법', LAW + '소득세법'], ['국가법령정보센터 — 지방세법', LAW + '지방세법'], ['홈택스(신고·조회)', HOMETAX], ['국세청', NTS]] },
    corp: { basis: '법인세법 제55조(법인세 세율) · 2026.1.1 이후 개시 사업연도부터 전 구간 1%p 인상', links: [['국가법령정보센터 — 법인세법', LAW + '법인세법'], ['홈택스(신고·조회)', HOMETAX], ['국세청', NTS]] },
    dep: { basis: '소득세법 시행령 제62조·법인세법 시행령 제26조·제28조(정액법·기준내용연수의 ±25% 범위)', links: [['국가법령정보센터 — 법인세법 시행령', LAW + '법인세법시행령'], ['국가법령정보센터 — 소득세법 시행령', LAW + '소득세법시행령'], ['국세청', NTS]] }
  };
  var STALE_DAYS = 150;   // 점검일이 이 일수보다 오래되면 화면에 「세율 점검 필요」 경고
  function taxAge(today) { var a = parseD(TAX.checked), b = parseD(today); return a && b ? Math.round((b - a) / 864e5) : 0; }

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
    if (!a.name || !String(a.name).trim()) return '자산 이름을 입력해 주세요.';
    if (!(cost > 0)) return '취득가액은 0보다 커야 합니다.';
    if (res < 0) return '잔존가액은 0 이상이어야 합니다.';
    if (res > cost) return '잔존가액이 취득가액보다 큽니다. 두 값을 확인해 주세요.';
    if (!(life >= 1 && life <= 60) || life !== Math.floor(life)) return '내용연수는 1~60년의 정수로 입력해 주세요.';
    if (!parseD(a.purchase_date)) return '취득일을 선택해 주세요.';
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

  window.BIZ_OPS = { TAX: TAX, SOURCES: SOURCES, STALE_DAYS: STALE_DAYS, taxAge: taxAge, DEP_GROUPS: DEP_GROUPS, num: num, parseD: parseD, validateAsset: validateAsset, dep: dep, depInMonth: depInMonth, fixMarker: fixMarker, fixDue: fixDue,
    calcWithhold: calcWithhold, calcVatGeneral: calcVatGeneral, calcVatSimple: calcVatSimple, calcIncomeTax: calcIncomeTax, calcCorpTax: calcCorpTax, dayDiff: dayDiff, billState: billState, billSummary: billSummary, goalProgress: goalProgress };
})();
