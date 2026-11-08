/* DATASMITH Business — 재고 계산 (저장된 입출고 기록만으로 계산)
   · 평균단가: 이동평균법(입고 때마다 재고금액 ÷ 재고수량)
   · 사용·폐기 원가 = 수량 × 그 시점 평균단가
   · 유통기한: 선입선출(FEFO) — 사용·폐기는 유통기한이 빠른 입고분부터 소진된 것으로 봅니다
   · 재고 회전율(월) = 월 사용원가 ÷ 월 평균 재고금액 [(월초+월말) ÷ 2], 재고일수 = 월 일수 ÷ 회전율 */
(function () {
  'use strict';
  var SOON = 7;                                   // 유통기한 임박 기준(일)
  function dnum(s) { var p = String(s).slice(0, 10).split('-'); return Date.UTC(+p[0], +p[1] - 1, +p[2]) / 86400000; }
  function nextMonth(m) { var p = m.split('-'); var d = new Date(Date.UTC(+p[0], +p[1], 1)); return d.getUTCFullYear() + '-' + ('0' + (d.getUTCMonth() + 1)).slice(-2); }
  function daysIn(m) { var p = m.split('-'); return new Date(+p[0], +p[1], 0).getDate(); }
  function cmp(a, b) { return a.move_date < b.move_date ? -1 : a.move_date > b.move_date ? 1 : (a.created_at || '') < (b.created_at || '') ? -1 : 1; }
  function r3(x) { return Math.round(x * 1000) / 1000; }

  function calc(items, moves, today, month) {
    var ms = month + '-01', me = nextMonth(month) + '-01', t = dnum(today);
    var by = {}, out = { items: [], value: 0, open: 0, close: 0, usage: 0, waste: 0, expired: 0, soon: 0, low: 0, alerts: [] };
    items.forEach(function (i) { by[i.id] = []; });
    moves.forEach(function (m) { if (by[m.item_id]) by[m.item_id].push(m); });
    items.forEach(function (it) {
      var mv = by[it.id].slice().sort(cmp), q = 0, v = 0, avg = 0, openV = null, closeV = null, use = 0, waste = 0, outflow = 0, lots = [];
      mv.forEach(function (m) {
        if (openV === null && m.move_date >= ms) openV = v;
        if (closeV === null && m.move_date >= me) closeV = v;
        var n = +m.qty, inMonth = m.move_date >= ms && m.move_date < me;
        if (m.kind === 'in') {
          var c = m.unit_cost != null ? +m.unit_cost : avg;
          v += n * c; q += n; avg = q > 0 ? v / q : 0;
          lots.push({ qty: n, exp: m.expiry_date || null });
        } else if (m.kind === 'use' || m.kind === 'waste') {
          var take = Math.min(n, q), cost = take * avg;
          if (inMonth) { if (m.kind === 'use') use += cost; else waste += cost; }
          q -= take; v -= cost; outflow += take;
        } else {                                   // adjust: 실사 조정(+/−)
          if (n > 0) { q += n; v += n * avg; lots.push({ qty: n, exp: null }); }
          else { var tk = Math.min(-n, q); q -= tk; v -= tk * avg; outflow += tk; }
        }
        if (q < 1e-9) { q = 0; v = 0; }
      });
      if (openV === null) openV = v;
      if (closeV === null) closeV = v;
      // 선입선출(유통기한 빠른 순)로 남은 입고분 계산
      lots.sort(function (a, b) { return (a.exp || '9999-12-31') < (b.exp || '9999-12-31') ? -1 : 1; });
      var left = outflow, rem = [];
      lots.forEach(function (l) { var u = Math.min(l.qty, left); left -= u; var r = l.qty - u; if (r > 1e-9) rem.push({ qty: r3(r), exp: l.exp, days: l.exp ? dnum(l.exp) - t : null }); });
      var exp = rem.filter(function (l) { return l.exp && l.days < 0; }), soon = rem.filter(function (l) { return l.exp && l.days >= 0 && l.days <= SOON; });
      var next = rem.filter(function (l) { return l.exp; })[0] || null;
      var low = it.min_qty != null && mv.length > 0 && q <= +it.min_qty && !it.archived;   // 입출고 기록이 한 번이라도 있는 품목만 부족 판정
      var row = { item: it, qty: r3(q), avg: avg, value: v, lots: rem, expired: exp, soon: soon, next: next, low: low };
      out.items.push(row);
      if (!it.archived) {
        out.value += v; out.open += openV; out.close += closeV; out.usage += use; out.waste += waste;
        exp.forEach(function (l) { out.expired++; out.alerts.push({ t: 'exp', name: it.name, unit: it.unit, qty: l.qty, days: l.days }); });
        soon.forEach(function (l) { out.soon++; out.alerts.push({ t: 'soon', name: it.name, unit: it.unit, qty: l.qty, days: l.days }); });
        if (low) { out.low++; out.alerts.push({ t: 'low', name: it.name, unit: it.unit, qty: r3(q), min: +it.min_qty }); }
      }
    });
    var avgInv = (out.open + out.close) / 2;
    out.turnover = avgInv > 0 && out.usage > 0 ? out.usage / avgInv : null;
    out.dio = out.turnover ? daysIn(month) / out.turnover : null;
    var order = { exp: 0, soon: 1, low: 2 };
    out.alerts.sort(function (a, b) { return order[a.t] - order[b.t] || (a.days || 0) - (b.days || 0); });
    return out;
  }
  window.BIZ_INV = { calc: calc, SOON: SOON, dnum: dnum };
})();
