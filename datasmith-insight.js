/* 가록 조합 분석 엔진(2026-11-15 대표 지시) — 여섯 서비스가 함께 쓰는 공통 계산부입니다.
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
  function nf(v) { return Math.round(v).toLocaleString('ko-KR'); }
  function quant(a, q) { var b = a.slice().sort(function (x, y) { return x - y; }); if (!b.length) return 0; var i = (b.length - 1) * q, lo = Math.floor(i), hi = Math.ceil(i); return b[lo] + (b[hi] - b[lo]) * (i - lo); }

  /* 로그 계승(ln n!) — 피셔 검정용 */
  var LF = [0]; function lf(n) { for (var i = LF.length; i <= n; i++) LF[i] = LF[i - 1] + Math.log(i); return LF[n]; }
  function hyp(k, K, n, N) { return Math.exp(lf(K) - lf(k) - lf(K - k) + lf(N - K) - lf(n - k) - lf(N - K - n + k) - lf(N) + lf(n) + lf(N - n)); }
  /* 한쪽 피셔 검정: 「있던 날」에 결과가 이만큼 이상 몰릴 확률 */
  function fisher(ah, a, bh, b) { var N = a + b, K = ah + bh, p = 0; for (var k = ah; k <= Math.min(a, K); k++) p += hyp(k, K, a, N); return Math.min(1, p); }

  /* days: { 'YYYY-MM-DD': { f: {특징: 숫자|참거짓}, o: {결과: 참거짓} } }
     meta: { 특징: { label, kind: 'bool'|'num', streak: true, unit, sum: true } }
     opts: { outcomes: {결과: {label, lag(일)}}, today, minSide, maxPair, maxTri } */
  function derive(days, meta, units) {
    var keys = Object.keys(days).sort(), F = {}, M = {};
    function put(d, k, v) { (F[d] = F[d] || {})[k] = v === null ? null : !!v; }   /* null = 그날은 판단할 수 없음(앞쪽 기록이 모자람) */
    var first = keys[0];
    Object.keys(meta).forEach(function (k) {
      var m = meta[k];
      if (m.kind === 'num') {
        var vals = keys.map(function (d) { return days[d].f[k]; }).filter(function (v) { return typeof v === 'number' && v > 0; });
        if (vals.length >= 6) {
          var hi = quant(vals, 0.75), lo = quant(vals, 0.25);
          M[k + '>hi'] = { label: m.label + ' 평소보다 많음(' + nf(hi) + (m.unit || '') + ' 이상)', base: k };
          M[k + '>lo'] = { label: m.label + ' 평소보다 적음(' + nf(lo) + (m.unit || '') + ' 이하)', base: k };
          keys.forEach(function (d) { var v = days[d].f[k]; if (typeof v !== 'number') return; put(d, k + '>hi', v >= hi && v > 0); put(d, k + '>lo', v <= lo); });
          /* 최근 7일 합계 */
          if (m.sum && !units) {
            var s7 = {}; keys.forEach(function (d) { if (addDay(d, -6) < first) { s7[d] = null; return; } var t = 0; for (var i = 0; i < 7; i++) { var x = days[addDay(d, -i)]; if (x && typeof x.f[k] === 'number') t += x.f[k]; } s7[d] = t; });
            var sv = keys.map(function (d) { return s7[d]; }).filter(function (v) { return v != null && v > 0; });
            if (sv.length >= 6) { var h7 = quant(sv, 0.75); M[k + '>s7'] = { label: '최근 7일 ' + m.label + ' 합계가 많음(' + nf(h7) + (m.unit || '') + ' 이상)', base: k }; keys.forEach(function (d) { put(d, k + '>s7', s7[d] == null ? null : (s7[d] >= h7 && s7[d] > 0)); }); }
          }
        }
      } else {
        M[k] = { label: m.label, base: k };
        keys.forEach(function (d) { if (days[d].f[k] !== undefined) put(d, k, days[d].f[k]); else put(d, k, false); });
        if (m.streak && !units) {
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
    var units = !!opts.units, D = derive(days, meta, units), out = [], keys = D.keys;
    Object.keys(opts.outcomes || {}).forEach(function (ok) {
      var O = opts.outcomes[ok], lag = units ? 0 : (O.lag || 0);
      /* 결과를 볼 수 있는 날: 기록이 있던 날 중 lag 일이 지난 날 */
      /* 건 단위(경조사 한 건, 자산 하나처럼 날짜가 아닌 묶음)는 그 건의 결과만 봅니다. 결과를 알 수 없는 건(null)은 뺍니다 */
      var dom = units ? keys.filter(function (d) { return days[d].o && days[d].o[ok] !== null && days[d].o[ok] !== undefined; }) : keys.filter(function (d) { return addDay(d, lag) <= today && (lag === 0 || d < today); });
      function y(d) { if (units) return !!days[d].o[ok]; for (var i = 0; i <= lag; i++) { var x = days[addDay(d, i)]; if (x && x.o && x.o[ok]) return true; } return false; }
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
        out.push({ outcome: ok, olabel: O.label, when: O.when || '', lag: lag, unit: units ? (opts.unit || '건') : '', keys: ks, labels: ks.map(function (k) { return D.M[k].label; }), a: s.a, ah: s.ah, b: s.b, bh: s.bh, ra: s.ah / s.a, rb: s.bh / s.b, sc: score(s), p: p, level: p < 0.05 && s.a >= 5 ? 2 : 1 });   /* 「비교적 뚜렷」은 해당한 날이 5일 이상일 때만(2026-11-29 — 4일로 뚜렷하다고 하지 않게) */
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
      if (same[cnt]) {
        var A0 = same[cnt].keys, sub = r.keys.every(function (k) { return A0.indexOf(k) >= 0; }) || A0.every(function (k) { return r.keys.indexOf(k) >= 0; });
        if (sub) { if (r.keys.length < A0.length) { var ix = res.indexOf(same[cnt]); r.also = same[cnt].also; res[ix] = r; same[cnt] = r; } return; }   /* 한쪽이 다른 쪽을 품으면 더 짧은 조합 하나만 */
        same[cnt].also = (same[cnt].also || []).concat(r.labels.join(' + ')); return;
      }
      same[cnt] = r; res.push(r);
    });
    return { rows: res, days: keys.length };
  }

  function sentence(r) {
    function jo(w, a, b) { var c = String(w).replace(/[)」\s]+$/, ''), x = c.charCodeAt(c.length - 1) - 0xAC00; return x >= 0 && x <= 11171 && x % 28 ? a : b; }
    var cond = r.labels.map(function (l) { return '「' + l + '」'; }).join(' + '), also = (r.also && r.also.length ? ' 늘 함께 있던 기록이라 따로 가리기 어려운 것: ' + r.also.map(function (x) { return '「' + x + '」'; }).join(', ') + '.' : '');
    if (r.unit) { var lc = r.olabel.charCodeAt(r.olabel.length - 1) - 0xAC00, cop = lc >= 0 && lc <= 11171 && lc % 28 ? '이었습니다' : '였습니다';
      return cond + (r.labels.length > 1 ? jo(r.labels[r.labels.length - 1], '이', '가') + ' 중복 기록 ' : '에 해당하는 기록 ') + r.a + r.unit + ' 중 ' + r.ah + r.unit + '(' + Math.round(r.ra * 100) + '%)가 ' + r.olabel + cop + '. 나머지는 ' + r.b + r.unit + ' 중 ' + r.bh + r.unit + '(' + Math.round(r.rb * 100) + '%)입니다.' + also + ' 함께 나타났다는 뜻이며, 원인이라는 뜻은 아닙니다.'; }
    var when = r.when || (r.lag ? '그날부터 ' + (r.lag + 1) + '일 안에' : '같은 날');
    return cond + (r.labels.length > 1 ? jo(r.labels[r.labels.length - 1], '이', '가') + ' 겹친 날 ' : '에 해당하는 날 ') + r.a + '일 중 ' + r.ah + '일(' + Math.round(r.ra * 100) + '%)은 ' + when + ' ' + r.olabel + jo(r.olabel, '이', '가') + ' 있었습니다. 그렇지 않은 날은 ' + r.b + '일 중 ' + r.bh + '일(' + Math.round(r.rb * 100) + '%)입니다.' + also + ' 함께 나타났다는 뜻이며, 원인이라는 뜻은 아닙니다.';
  }

  /* ---------- 서비스 화면에 붙이는 공통 카드 ----------
     서비스 화면의 <div data-ds-ins="서비스"></div> 자리를 찾아 채웁니다(화면이 다시 그려져도 다시 채움).
     서비스마다 window.DSInsightSvc[서비스] = { load(): Promise<{days, meta, outcomes, units?, unit?, rules?: [{t,title,body}], empty?, note?}> } 을 둡니다. */
  var CACHE = {}, CSS = '.dsic{margin-top:12px}.dsic h3{margin:0 0 4px;font-size:15px}.dsic .dsic-sub{margin:0 0 10px;font-size:12.5px;line-height:1.6;color:var(--u-mid,var(--mid,#888))}'
    + '.dsic details{border:1px solid var(--u-hair,var(--hair2,rgba(128,128,128,.3)));border-radius:12px;padding:10px 12px;margin:0 0 8px;background:var(--u-surf,var(--surf,transparent))}'
    + '.dsic summary{list-style:none;cursor:pointer;display:grid;grid-template-columns:1fr auto;gap:4px 10px;align-items:center;min-height:36px}.dsic summary::-webkit-details-marker{display:none}'
    + '.dsic summary b{font-size:14px;line-height:1.4}.dsic summary small{grid-column:1/-1;font-size:12px;color:var(--u-mid,var(--mid,#888))}.dsic summary em{font-style:normal;font-weight:800;font-size:16px}'
    + '.dsic .dsic-bar{grid-column:1/-1;position:relative;height:6px;border-radius:3px;background:var(--u-hair,var(--hair2,rgba(128,128,128,.25)));overflow:hidden}.dsic .dsic-bar u{position:absolute;left:0;top:0;bottom:0;background:var(--u-acc,var(--gold,currentColor))}.dsic .dsic-bar s{position:absolute;top:-2px;bottom:-2px;width:2px;background:var(--u-ink,var(--ink,currentColor));opacity:.6}'
    + '.dsic .dsic-tag{font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px;background:var(--u-soft,var(--hair2,rgba(128,128,128,.2)));color:var(--u-ink,var(--ink,inherit))}.dsic .dsic-det{margin:8px 0 0;font-size:13px;line-height:1.65}'
    + '.dsic .dsic-rule{border-left:3px solid var(--u-acc,var(--gold,currentColor));padding:8px 12px;margin:0 0 10px;font-size:13px;line-height:1.65;background:var(--u-soft2,var(--u-surf,transparent));border-radius:0 10px 10px 0}'
    + '.dsic .dsic-note{margin:8px 0 0;font-size:11.5px;color:var(--u-mid,var(--mid,#888));line-height:1.6}';
  function esc(x) { return String(x == null ? '' : x).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function cardHtml(R) {
    if (R.sets) return '<div class="dsic" data-ds-new="2026-11-16"><h3>기록 조합 분석</h3>' + (R.rules || []).map(function (r) { return '<div class="dsic-rule"><b>' + esc(r.title) + '</b><br>' + esc(r.body) + '</div>'; }).join('')
      + R.sets.map(function (x) { return '<h4 style="margin:12px 0 4px;font-size:13.5px">' + esc(x.title) + '</h4>' + cardHtml(Object.assign({ inner: true }, x)); }).join('') + '<p class="dsic-note">' + esc(R.note || '참고용 비교입니다. 기기에서만 계산하고 기록을 바꾸지 않습니다.') + '</p></div>';
    var h = R.inner ? '<div>' : '<div class="dsic" data-ds-new="2026-11-16"><h3>기록 조합 분석</h3>';
    if (!R.inner) (R.rules || []).forEach(function (r) { h += '<div class="dsic-rule"><b>' + esc(r.title) + '</b><br>' + esc(r.body) + '</div>'; });
    var A = R.days && Object.keys(R.days).length ? analyze(R.days, R.meta, { outcomes: R.outcomes, units: R.units, unit: R.unit }) : { rows: [] };
    if (!A.rows.length) return h + '<p class="dsic-sub">' + esc(R.empty || '기록이 더 쌓이면, 여러 기록이 겹친 경우와 결과를 비교해 보여 드립니다.') + '</p>' + (R.inner ? '' : '<p class="dsic-note">' + esc(R.note || '') + '</p>') + '</div>';
    h += '<p class="dsic-sub">기록 ' + Object.keys(R.meta).length + '가지를 하나·둘·셋씩 묶어 결과와 비교했습니다. 우연일 수 있는 것은 걸렀습니다.</p>';
    h += A.rows.slice(0, 5).map(function (r) {
      var pa = Math.round(r.ra * 100), pb = Math.round(r.rb * 100);
      return '<details><summary><b>' + esc(r.labels.join(' + ')) + '</b><em>' + pa + '%</em><small>→ ' + esc(r.olabel) + ' · 그렇지 않을 때 ' + pb + '% · <span class="dsic-tag">' + (r.level === 2 ? '비교적 뚜렷' : '참고') + '</span></small>'
        + '<span class="dsic-bar" aria-hidden="true"><u style="width:' + Math.max(3, pa) + '%"></u><s style="left:' + pb + '%"></s></span></summary><p class="dsic-det">' + esc(sentence(r)) + '</p></details>';
    }).join('');
    return h + (R.inner ? '' : '<p class="dsic-note">' + esc(R.note || '참고용 비교입니다. 기기에서만 계산하고 기록을 바꾸지 않습니다.') + '</p>') + '</div>';
  }
  function ensureCss() { if (!document.getElementById('dsic-css')) { var st = document.createElement('style'); st.id = 'dsic-css'; st.textContent = CSS; document.head.appendChild(st); } }
  function fill(el) {
    var svc = el.getAttribute('data-ds-ins'), S = window.DSInsightSvc && window.DSInsightSvc[svc]; if (!S) return;
    var key = svc + '|' + (el.getAttribute('data-ds-key') || ''); el.setAttribute('data-ds-filled', '1');
    ensureCss();
    var c = CACHE[key];
    if (c && Date.now() - c.at < 120000 && c.html) { el.innerHTML = c.html; return; }
    if (!el.innerHTML) el.innerHTML = '<div class="dsic"><h3>기록 조합 분석</h3><p class="dsic-sub">기록을 모아 비교하는 중입니다.</p></div>';
    Promise.resolve(S.load(el)).then(function (R) { if (!R) return; var html = cardHtml(R); CACHE[key] = { at: Date.now(), html: html }; document.querySelectorAll('[data-ds-ins="' + svc + '"]').forEach(function (e) { e.innerHTML = html; e.setAttribute('data-ds-filled', '1'); }); })
      .catch(function () { el.innerHTML = ''; });
  }
  function scan() { document.querySelectorAll('[data-ds-ins]:not([data-ds-filled])').forEach(fill); }
  function boot() { scan(); try { new MutationObserver(function () { scan(); }).observe(document.body, { childList: true, subtree: true }); } catch (e) {} }
  if (typeof document !== 'undefined') { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot(); }

  window.DSInsightSvc = window.DSInsightSvc || {};
  window.DSInsight = { scan: scan, css: ensureCss, cardHtml: cardHtml, analyze: analyze, derive: derive, fisher: fisher, sentence: sentence, dk: dk, addDay: addDay, quant: quant };
})();
