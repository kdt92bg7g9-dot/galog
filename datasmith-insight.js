/* DATASMITH 조합 분석 엔진(2026-11-15 대표 지시) — 여섯 서비스가 함께 쓰는 공통 계산부입니다.
   원칙
   - 서비스에 기록되는 모든 항목을 「그날의 특징」으로 바꿔 씁니다(노는 항목이 없도록, 각 서비스 FIELDS 목록과 scripts/check-insight-coverage.js 로 점검).
   - 특징 하나(A)만이 아니라 둘(A·B)·셋(A·B·C)이 함께 있던 날을 결과(증상·성과 등)와 비교합니다.
   - 연속 일수(3일·7일 연속)·하루 평균·합계(평소보다 많음/적음)처럼 기록을 이어 붙인 특징도 자동으로 만듭니다.
   - 우연을 걸러 내려고: 양쪽(있던 날·없던 날)이 각각 3일 이상, 결과가 2번 이상일 때만 보고, 조합은 그 안의 하나보다 뚜렷이 높을 때만 보여 줍니다.
     피셔 정확 검정으로 우연일 확률을 계산해 「비교적 뚜렷 / 참고」로만 나눕니다.
   - 기기에서만 계산합니다. 이용자 기록을 바꾸거나 서버로 보내지 않고, AI 학습에 쓰지 않습니다. 진단이 아니라 참고용입니다. */
(function () {
  if (window.DSInsight) return;
  var DAY = 864e5;
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function dk(t) { var d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function addDay(k, n) { var p = k.split('-'); var d = new Date(+p[0], +p[1] - 1, +p[2] + n); return dk(d.getTime()); }
  function quant(a, q) { var b = a.slice().sort(function (x, y) { return x - y; }); if (!b.length) return 0; var i = (b.length - 1) * q, lo = Math.floor(i), hi = Math.ceil(i); return b[lo] + (b[hi] - b[lo]) * (i - lo); }

  /* 로그 계승(ln n!) — 피셔 검정용 */
  var LF = [0]; function lf(n) { for (var i = LF.length; i <= n; i++) LF[i] = LF[i - 1] + Math.log(i); return LF[n]; }
  function hyp(k, K, n, N) { return Math.exp(lf(K) - lf(k) - lf(K - k) + lf(N - K) - lf(n - k) - lf(N - K - n + k) - lf(N) + lf(n) + lf(N - n)); }
  /* 한쪽 피셔 검정: 「있던 날」에 결과가 이만큼 이상 몰릴 확률 */
  function fisher(ah, a, bh, b) { var N = a + b, K = ah + bh, p = 0; for (var k = ah; k <= Math.min(a, K); k++) p += hyp(k, K, a, N); return Math.min(1, p); }

  /* days: { 'YYYY-MM-DD': { f: {특징: 숫자|참거짓}, o: {결과: 참거짓} } }
     meta: { 특징: { label, kind: 'bool'|'num', streak: true, unit, sum: true } }
     opts: { outcomes: {결과: {label, lag(일)}}, today, minSide, maxPair, maxTri } */
  function derive(days, meta) {
    var keys = Object.keys(days).sort(), F = {}, M = {};
    function put(d, k, v) { (F[d] = F[d] || {})[k] = v === null ? null : !!v; }   /* null = 그날은 판단할 수 없음(앞쪽 기록이 모자람) */
    var first = keys[0];
    Object.keys(meta).forEach(function (k) {
      var m = meta[k];
      if (m.kind === 'num') {
        var vals = keys.map(function (d) { return days[d].f[k]; }).filter(function (v) { return typeof v === 'number' && v > 0; });
        if (vals.length >= 6) {
          var hi = quant(vals, 0.75), lo = quant(vals, 0.25);
          M[k + '>hi'] = { label: m.label + ' 평소보다 많음(' + Math.round(hi) + (m.unit || '') + ' 이상)', base: k };
          M[k + '>lo'] = { label: m.label + ' 평소보다 적음(' + Math.round(lo) + (m.unit || '') + ' 이하)', base: k };
          keys.forEach(function (d) { var v = days[d].f[k]; if (typeof v !== 'number') return; put(d, k + '>hi', v >= hi && v > 0); put(d, k + '>lo', v <= lo); });
          /* 최근 7일 합계 */
          if (m.sum) {
            var s7 = {}; keys.forEach(function (d) { if (addDay(d, -6) < first) { s7[d] = null; return; } var t = 0; for (var i = 0; i < 7; i++) { var x = days[addDay(d, -i)]; if (x && typeof x.f[k] === 'number') t += x.f[k]; } s7[d] = t; });
            var sv = keys.map(function (d) { return s7[d]; }).filter(function (v) { return v != null && v > 0; });
            if (sv.length >= 6) { var h7 = quant(sv, 0.75); M[k + '>s7'] = { label: '최근 7일 ' + m.label + ' 합계가 많음(' + Math.round(h7) + (m.unit || '') + ' 이상)', base: k }; keys.forEach(function (d) { put(d, k + '>s7', s7[d] == null ? null : (s7[d] >= h7 && s7[d] > 0)); }); }
          }
        }
      } else {
        M[k] = { label: m.label, base: k };
        keys.forEach(function (d) { if (days[d].f[k] !== undefined) put(d, k, days[d].f[k]); else put(d, k, false); });
        if (m.streak) {
          [3, 7].forEach(function (n) {
            M[k + '>r' + n] = { label: m.label + ' ' + n + '일 연속', base: k };
            keys.forEach(function (d) { if (addDay(d, -(n - 1)) < first) { put(d, k + '>r' + n, null); return; } var ok = true; for (var i = 0; i < n; i++) { var x = days[addDay(d, -i)]; if (!x || !x.f[k]) { ok = false; break; } } put(d, k + '>r' + n, ok); });
          });
        }
      }
    });
    return { F: F, M: M, keys: keys };
  }

  function analyze(days, meta, opts) {
    opts = opts || {}; var minSide = opts.minSide || 4, today = opts.today || dk(Date.now());
    var D = derive(days, meta), out = [], keys = D.keys;
    Object.keys(opts.outcomes || {}).forEach(function (ok) {
      var O = opts.outcomes[ok], lag = O.lag || 0;
      /* 결과를 볼 수 있는 날: 기록이 있던 날 중 lag 일이 지난 날 */
      var dom = keys.filter(function (d) { return addDay(d, lag) <= today && (lag === 0 || d < today); });
      function y(d) { for (var i = 0; i <= lag; i++) { var x = days[addDay(d, i)]; if (x && x.o && x.o[ok]) return true; } return false; }
      var Y = {}; dom.forEach(function (d) { Y[d] = y(d); });
      var tot = dom.length, totH = dom.filter(function (d) { return Y[d]; }).length; if (totH < 2 || tot < 6) return;
      /* ks: 함께 있어야 하는 특징들. 그중 하나라도 판단할 수 없는 날(null)은 비교에서 뺍니다 */
      function stat(ks) { var a = 0, ah = 0, b = 0, bh = 0; dom.forEach(function (d) { var f = D.F[d] || {}, all = true; for (var i = 0; i < ks.length; i++) { if (f[ks[i]] === null || f[ks[i]] === undefined) return; if (!f[ks[i]]) all = false; } if (all) { a++; if (Y[d]) ah++; } else { b++; if (Y[d]) bh++; } }); return { a: a, ah: ah, b: b, bh: bh }; }
      function score(s) { return (s.ah + 1) / (s.a + 2) - (s.bh + 1) / (s.b + 2); }
      function ok2(s) { return s.a >= minSide && s.b >= minSide && s.ah >= 2; }
      /* 결과 자체와 같은 뿌리의 특징은 빼고(예: 「발 핥기」로 「발 핥기」를 설명하지 않음), 양쪽이 고루 있는 특징만 */
      var feats = Object.keys(D.M).filter(function (k) { var b = D.M[k].base; if ((O.exclude || []).indexOf(b) >= 0) return false; var s = stat([k]); return s.a >= minSide && s.b >= minSide && s.a / (s.a + s.b) <= 0.85; });   /* 거의 매일 있는 특징은 비교할 「없던 날」이 모자라 뺍니다 */
      var single = {};
      feats.forEach(function (k) { var s = stat([k]); s.sc = score(s); single[k] = s; });
      var top = feats.slice().sort(function (x, z) { return single[z].sc - single[x].sc; });
      function push(ks, s) {
        if (!ok2(s)) return; var p = fisher(s.ah, s.a, s.bh, s.b); if (p > 0.2) return;
        out.push({ outcome: ok, olabel: O.label, lag: lag, keys: ks, labels: ks.map(function (k) { return D.M[k].label; }), a: s.a, ah: s.ah, b: s.b, bh: s.bh, ra: s.ah / s.a, rb: s.bh / s.b, sc: score(s), p: p, level: p < 0.05 ? 2 : 1 });
      }
      top.forEach(function (k) { push([k], single[k]); });
      /* 두 개·세 개 조합: 같은 뿌리끼리는 묶지 않고, 조합이 그 안의 어떤 하나보다도 0.1 이상 높을 때만 */
      var P = top.slice(0, opts.maxPair || 20), T = top.slice(0, opts.maxTri || 10);
      function sameBase(ks) { var b = {}; for (var i = 0; i < ks.length; i++) { var x = D.M[ks[i]].base; if (b[x]) return true; b[x] = 1; } return false; }
      for (var i = 0; i < P.length; i++) for (var j = i + 1; j < P.length; j++) {
        var ks = [P[i], P[j]]; if (sameBase(ks)) continue;
        var s = stat(ks); s.sc = score(s);
        if (s.sc > Math.max(single[ks[0]].sc, single[ks[1]].sc) + 0.1) push(ks, s);
      }
      for (var a = 0; a < T.length; a++) for (var b = a + 1; b < T.length; b++) for (var c = b + 1; c < T.length; c++) {
        var k3 = [T[a], T[b], T[c]]; if (sameBase(k3)) continue;
        var s3 = stat(k3); s3.sc = score(s3);
        var best2 = Math.max(single[k3[0]].sc, single[k3[1]].sc, single[k3[2]].sc);
        if (s3.sc > best2 + 0.15) push(k3, s3);
      }
    });
    /* 같은 결과에서 더 뚜렷한 것 먼저, 비슷한 조합이 겹치면 하나만 */
    out.sort(function (x, y) { return (y.level - x.level) || (y.sc - x.sc) || (y.keys.length - x.keys.length); });
    var seen = {}, res = [];
    /* 날짜가 똑같이 겹치는 기록(예: 간식을 먹은 날 = 닭고기를 먹은 날)은 하나로 묶고 「늘 함께 있던 기록」으로 적습니다 */
    var same = {};
    out.forEach(function (r) {
      var sig = r.outcome + '|' + r.keys.map(function (k) { return D.M[k].base; }).sort().join('+'); if (seen[sig]) return; seen[sig] = 1;
      var cnt = r.outcome + '|' + r.a + '|' + r.ah + '|' + r.b + '|' + r.bh;
      if (same[cnt]) { same[cnt].also = (same[cnt].also || []).concat(r.labels.join(' + ')); return; }
      same[cnt] = r; res.push(r);
    });
    return { rows: res, days: keys.length };
  }

  function sentence(r) {
    var when = r.lag ? '그날부터 ' + (r.lag + 1) + '일 안에' : '같은 날';
    var cond = r.labels.map(function (l) { return '「' + l + '」'; }).join(' + ');
    return cond + (r.labels.length > 1 ? '이 겹친 날 ' : '에 해당하는 날 ') + r.a + '일 중 ' + r.ah + '일(' + Math.round(r.ra * 100) + '%)은 ' + when + ' ' + r.olabel + ' 기록이 있었습니다. 그렇지 않은 날은 ' + r.b + '일 중 ' + r.bh + '일(' + Math.round(r.rb * 100) + '%)입니다.' + (r.also && r.also.length ? ' 늘 함께 있던 기록이라 따로 가리기 어려운 것: ' + r.also.map(function (x) { return '「' + x + '」'; }).join(', ') + '.' : '') + ' 함께 나타났다는 뜻이며, 원인이라는 뜻은 아닙니다.';
  }

  window.DSInsight = { analyze: analyze, derive: derive, fisher: fisher, sentence: sentence, dk: dk, addDay: addDay, quant: quant };
})();
