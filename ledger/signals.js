/* 가계부 · 기록 신호(2026-11-21 대표 지시) — 공통 틀 /datasmith-signals.js
   - 지금 보고 있는 공간과 상관없이 「나」의 가계부 기록(account_sync_state 의 book/ 줄)과 고정비를 읽기만 합니다. 이 기기 안에서 계산합니다.
   - 흐름(분류별로 이번 달이 지난 석 달 같은 날짜까지보다 많음) · 결제 예정 · 할부가 겹치는 달 · 월급 뒤 지출 · 함께 나타난 조합(요일 · 월급 뒤 · 메모 낱말 ↔ 평소보다 많이 쓴 날).
   - 한 달 예산 알림은 가계부에 이미 있어(50 · 80 · 100%) 여기서는 다시 알리지 않습니다.
   - FIELDS: 가계부 기록 줄의 칸을 어디에 쓰는지 적은 목록입니다. 가계부 기록에 새 칸을 더하면 여기에도 넣어야 scripts/check-signals.js 를 통과합니다(대표 지시 「기능이 추가돼도 분석에 자동으로」).
     분류 · 결제 수단은 목록이 아니라 기록에 있는 값을 그대로 돌기 때문에, 새 분류가 생겨도 저절로 분석에 들어갑니다. */
(function () {
  if (!window.DS_SIGNALS) return;
  var FIELDS = { id: '-', type: '-', kind: '지출 · 수입 나눔', date: '날짜(요일 · 월급 뒤 · 이번 달)', amount: '금액', category: '분류(기록에 있는 모든 분류)', memo: '메모 낱말 · 할부 표시', link: '-:공간 연결 표시',
    createdAt: '-:입력한 시각(분석에는 쓰지 않음)', pay: '결제 수단', cardKind: '카드 종류(신용 · 체크)', payFrom: '-:카드 · 통장 이름(분석에 쓰지 않음)', fromAsset: '-:물건 연결', inst: '할부 회차' };
  window.DS_LEDGER_FIELDS = FIELDS;
  var DAY = 864e5, KW = ['야근', '회식', '피곤', '스트레스', '비', '늦게', '배달', '선물', '병원', '여행'];
  var WD = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];
  function L() { return window.DS_LEDGER; }
  function W(n) { return window.DS_LANG === 'en' ? '₩' + Math.round(n).toLocaleString('en-US') : Math.round(n).toLocaleString('ko-KR') + '원'; }   /* 영어판은 ₩ 앞(2026-11-25) */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymOf(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1); }
  function tab(v) { var b = document.querySelector('[data-tab="' + v + '"]'); if (b) b.click(); }
  var REPORT = { label: '보고서 보기', run: function () { tab('report'); } };
  function catName(k) { var L0 = L(); return (L0 && L0.catName && L0.catName(k)) || k; }

  function rules() {
    var L0 = L(); if (!L0 || !L0.sig) return [];
    var D = L0.sig(), book = (D.book || []).filter(function (r) { return r && r.date && +r.amount > 0 && r.category !== 'bizexp' && r.category !== 'saving'; });
    var out = [], now = new Date(), today = now.getDate(), ym = ymOf(now);
    function add(o) { o.svc = 'asset'; o.who = '가계부'; o.key = 'ledger:' + o.key; o.href = location.pathname; out.push(o); }
    var exp = book.filter(function (r) { return r.kind === 'expense'; });
    if (window.DS_CROSS) { var cd = {}; exp.forEach(function (r) { var d = r.date.slice(0, 10), x = cd[d] = cd[d] || { s: 0 }, a = +r.amount; x.s += a; if (r.category === 'pet') x.p = (x.p || 0) + a; if (r.category === 'health') x.h = (x.h || 0) + a; if (r.category === 'baby') x.b = (x.b || 0) + a; }); window.DS_CROSS.put('ledger', 'me', { name: '가계부', days: cd }); }   /* 서비스 넘나들기 · 주간 요약용 하루 합계(이 기기에만) */

    /* 1) 결제 예정 — 고정비 결제일이 오늘 · 내일 · 모레 */
    (D.fixed || []).forEach(function (f) {
      if (!f.day || !(f.amount > 0) || f.yearly) return;
      var dim = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate(), d = Math.min(f.day, dim), left = d >= today ? d - today : null;
      if (left == null || left > 2) return;
      add({ key: 'due:' + f.name + ':' + ym, type: 'ledger.due', kind: 'trend', level: 'n', notify: true,
        title: (left === 0 ? '오늘' : left === 1 ? '내일' : '모레') + ' 「' + f.name + '」 ' + W(f.amount) + '이 나갈 예정입니다.', body: '통장에 남은 돈을 한 번 살펴보시길 권합니다.', act: [{ label: '고정비 보기', run: function () { tab('manage'); setTimeout(function () { var b = document.querySelector('[data-mgo="fixed"]'); if (b) b.click(); }, 200); } }] });
    });

    /* 1-1) 나눠 갚기 · 나눠 받기 — 다음 회차가 3일 전 · 당일 · 지났을 때(2026-11-23 대표 「빌린 돈 상환 기록 알림」). 회차는 이용자가 정한 계획 그대로, 이 기기 안에서만 셈 */
    var GIVE = { label: '주고받은 돈 보기', run: function () { var L1 = L(); if (L1 && L1.goGive) L1.goGive(); } };
    (D.loans || []).forEach(function (x) {
      if (!x.d || !(x.amt > 0)) return;
      var dd = new Date(x.d + 'T00:00:00'), t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()), left = Math.round((dd - t0) / DAY);
      var verb = x.g === '빌린 돈' ? '갚을 날' : '받을 날', step = x.k + '/' + x.n + '회';
      var stage = left < 0 ? 'late' : left === 0 ? 'd0' : left <= 3 ? 'd3' : ''; if (!stage) return;
      var when = left < 0 ? verb + '이 ' + (-left) + '일 지났습니다' : left === 0 ? '오늘이 ' + verb + '입니다' : verb + '이 ' + left + '일 남았습니다';
      add({ key: 'loan:' + x.g + ':' + x.p + ':' + x.k + ':' + (stage === 'd3' ? 'd3' : stage), type: 'ledger.loan', kind: 'trend', level: 'n', notify: true,
        title: '「' + x.p + '」 ' + x.g + ' ' + step + ' · ' + W(x.amt) + ' — ' + when + '.',
        body: (x.g === '빌린 돈' ? '갚았으면 「상환 기록」을' : '받았으면 「받은 돈 기록」을') + ' 남기시길 바랍니다. 정해 둔 나눠 ' + (x.g === '빌린 돈' ? '갚기' : '받기') + ' 계획으로 셈한 날입니다.', act: [GIVE] });
    });

    /* 1-2) 카드 실적 — 말일 5일 전부터, 다음 구간까지 그 구간 기준의 30% 안으로 남았을 때(2026-11-22 대표 「카드 실적」). 기록한 결제로만 셈 */
    var dimC = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    if (dimC - today <= 5 && L0.cardTiers) (L0.cardTiers() || []).forEach(function (c) {
      if (!c.next || c.next - c.cur <= 0 || c.next - c.cur > c.next * 0.3) return;
      add({ key: 'cardtier:' + c.name + ':' + ym + ':' + c.next, type: 'ledger.cardtier', kind: 'trend', level: 'n', notify: true,
        title: '「' + c.name + '」 이번 달 실적이 ' + W(c.cur) + '입니다. 다음 구간(' + W(c.next) + ')까지 ' + W(c.next - c.cur) + ' 남았습니다.',
        body: '가계부에 이 카드로 기록한 결제로 셈한 참고입니다. 카드사가 실적에서 빼는 결제가 있을 수 있어, 정확한 실적은 카드사에서 확인하시길 바랍니다.', act: [REPORT] });
    });

    /* 2) 분류별 흐름 — 이번 달 오늘까지가 지난 석 달의 같은 날짜까지 평균의 1.5배 넘고, 5만 원 넘게 많을 때 */
    var cut = function (ymx) { var dm = new Date(+ymx.slice(0, 4), +ymx.slice(5, 7), 0).getDate(); return ymx + '-' + pad(Math.min(today, dm)); };   /* 그 달의 같은 날짜까지(짧은 달은 말일까지) */
    var prev = [1, 2, 3].map(function (n) { var d = new Date(now.getFullYear(), now.getMonth() - n, 1); return ymOf(d); });
    var by = {}; exp.forEach(function (r) { var m = r.date.slice(0, 7), c = r.category || 'etc'; if (m === ym && r.date.slice(0, 10) <= ym + '-' + pad(today)) (by[c] = by[c] || { cur: 0, p: {} }).cur += +r.amount; prev.forEach(function (p) { if (m === p && r.date.slice(0, 10) <= cut(p)) { by[c] = by[c] || { cur: 0, p: {} }; by[c].p[p] = (by[c].p[p] || 0) + +r.amount; } }); });
    Object.keys(by).forEach(function (c) {
      var x = by[c], ps = prev.filter(function (p) { return x.p[p] > 0; }); if (ps.length < 2 || today < 7) return;
      var avg = ps.reduce(function (s, p) { return s + x.p[p]; }, 0) / ps.length;   /* 기록이 있는 달만 나눔 — 가계부를 쓰기 전 달을 0원으로 셈해 평균이 낮아지지 않게(2026-11-21 점검) */
      if (avg > 0 && x.cur >= avg * 1.5 && x.cur - avg >= 50000) add({ key: 'cat:' + c + ':' + ym, type: 'ledger.cat', kind: 'trend', level: 'n', notify: true,
        title: '이번 달 「' + catName(c) + '」 지출이 ' + today + '일까지 ' + W(x.cur) + '으로, 지난 ' + (ps.length === 3 ? '석' : '두') + ' 달 같은 날짜까지 평균(' + W(avg) + ')보다 많습니다.', body: '큰 지출이 한 번 있었는지, 조금씩 늘었는지 기록을 살펴보시길 권합니다.',
        ev: exp.filter(function (r) { return r.category === c && r.date.slice(0, 7) === ym; }).sort(function (a, b) { return b.amount - a.amount; }).slice(0, 5).map(function (r) { return r.date.slice(5, 10).replace('-', '.') + ' ' + (r.memo || catName(c)) + ' ' + W(r.amount); }), act: [REPORT] });
    });

    /* 3) 다음 달 할부가 겹침 — 3건 이상 */
    var nx = ymOf(new Date(now.getFullYear(), now.getMonth() + 1, 1)), inst = exp.filter(function (r) { return r.inst && r.date.slice(0, 7) === nx; });
    if (inst.length >= 3) add({ key: 'inst:' + nx, type: 'ledger.inst', kind: 'trend', level: 'n', notify: false,
      title: '다음 달 카드 할부가 ' + inst.length + '건 겹쳐 ' + W(inst.reduce(function (s, r) { return s + +r.amount; }, 0)) + '이 나갈 예정입니다.', body: '새 할부를 추가하기 전에 한 번 살펴보시길 권합니다.',
      ev: inst.slice(0, 6).map(function (r) { return (r.memo || '할부') + ' ' + W(r.amount); }), act: [REPORT] });

    /* 4) 하루 단위 특징 → 「평소보다 많이 쓴 날」과 함께 나타난 것(최근 120일, 지출 있는 날 30일 이상일 때) */
    var I = window.DSInsight; if (!I) return out;
    var from = new Date(now.getTime() - 120 * DAY).toISOString().slice(0, 10), daySum = {}, dayRec = {};
    exp.forEach(function (r) { var d = r.date.slice(0, 10); if (d < from) return; daySum[d] = (daySum[d] || 0) + +r.amount; (dayRec[d] = dayRec[d] || []).push(r); });
    var dks = Object.keys(daySum); if (dks.length < 30) return out;
    var hi = I.quant(dks.map(function (d) { return daySum[d]; }), 0.75);
    var pays = book.filter(function (r) { return r.kind === 'income' && r.category === 'salary'; }).map(function (r) { return r.date.slice(0, 10); });
    var days = {}, meta = {};
    function feat(d, k, label) { meta[k] = meta[k] || { label: label }; days[d].f[k] = true; }
    for (var t = new Date(from + 'T12:00:00').getTime(); t <= now.getTime(); t += DAY) {
      var dd = new Date(t), d = dd.getFullYear() + '-' + pad(dd.getMonth() + 1) + '-' + pad(dd.getDate());
      days[d] = { f: {}, o: {} };
      feat(d, 'wd' + dd.getDay(), WD[dd.getDay()]);
      if (pays.some(function (p) { var g = (t - new Date(p + 'T12:00:00').getTime()) / DAY; return g >= 0 && g < 7; })) feat(d, 'pay7', '월급 들어온 뒤 7일');
      (dayRec[d] || []).forEach(function (r) { var m = String(r.memo || ''); KW.forEach(function (w) { if (m.indexOf(w) >= 0) feat(d, 'kw:' + w, '메모에 ‘' + w + '’'); }); if (r.pay === 'card' && (r.cardKind === 'credit' || r.cardKind === 'check')) feat(d, 'ck:' + r.cardKind, r.cardKind === 'check' ? '체크카드' : '신용카드'); if (r.pay) feat(d, 'pay:' + r.pay, ({ card: '카드', cash: '현금', transfer: '계좌이체', easy: '간편결제' })[r.pay] ? ({ card: '카드', cash: '현금', transfer: '계좌이체', easy: '간편결제' })[r.pay] + ' 결제가 있던 날' : '결제 수단 「' + r.pay + '」'); });
      if (daySum[d] >= hi) days[d].o.big = true;
    }
    try {
      var R = I.analyze(days, meta, { outcomes: { big: { label: '평소보다 많이 쓴 날', lag: 0 } } });
      (R.rows || []).filter(function (r) { return r.level === 2; }).slice(0, 2).forEach(function (r) {
        add({ key: 'combo:' + r.labels.join('+'), type: 'ledger.combo', kind: 'combo', level: 'n', notify: true,
          title: '「' + r.labels.join(' + ') + '」인 날, 평소보다 많이 쓴 날이 ' + Math.round(r.ra * 100) + '% 함께 나타났습니다(그렇지 않은 날은 ' + Math.round(r.rb * 100) + '%).',
          body: '함께 나타난 것일 뿐 원인으로 볼 수는 없습니다. 「평소보다 많이 쓴 날」은 최근 120일 하루 지출 가운데 위쪽 25%(' + W(hi) + ' 이상)입니다.', ev: [I.sentence(r)], act: [REPORT],
          stat: { a: r.ra, b: r.rb, la: '「' + r.labels.join(' + ') + '」인 날', lb: '그렇지 않은 날' } });
      });
    } catch (e) {}
    return out;
  }
  window.DS_SIGNALS.register('ledger', rules, '기록을 바탕으로 한 참고입니다. 기록이 늦거나 빠지면 결과가 달라질 수 있습니다.');
  window.DS_SIGNALS.start('ledger', {
    ready: function () { var L0 = L(); return !!(L0 && L0.ready && L0.ready() && L0.sig); },
    report: function () { tab('report'); setTimeout(function () { var c = document.querySelector('.sg-card'); if (c) c.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 300); }
  });
})();
