/**/
(function () {
  'use strict';
  if (!/^\/(index\.html)?$/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '')) || window.__dsCross) return; window.__dsCross = 1;
  var V = '3.45.0';
  var SRC = [['asset', 'Budget', '/en/asset-insight.js'], ['pet', 'Pets', '/en/pet/js/insight.js'], ['cv', 'Résumé', '/en/cv/insight.js'], ['workout', 'Workouts', '/en/workout/insight.js'], ['business', 'Sales & P&L', '/en/business/insight.js']];
  var H = null, started = false;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function js(src) { return new Promise(function (ok) { if (document.querySelector('script[data-cx="' + src + '"]')) return ok(); var s = document.createElement('script'); s.src = src + '?v=' + V; s.setAttribute('data-cx', src); s.onload = s.onerror = function () { ok(); }; document.head.appendChild(s); }); }
  function wait(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }

  /**/
  function petData() {
    var P = window.PetInsight; if (!P || !H.sb.schema) return Promise.resolve(null);
    return Promise.resolve(H.sb.schema('datasmith_pet').from('user_state').select('payload').eq('user_id', H.uid).maybeSingle()).then(function (r) {
      var st = r && r.data && r.data.payload; if (!st) return null;
      var cur = Array.isArray(st.walks) ? st : null;
      if (!cur && st.store && typeof st.store === 'object') { var k = Object.keys(st.store)[0]; cur = k ? st.store[k] : null; }
      if (!cur) return null;
      var had = Object.prototype.hasOwnProperty.call(window, 'S'), old = window.S; window.S = cur;   /**/
      var B = null; try { B = P.build(); } catch (e) {}
      if (had) window.S = old; else try { delete window.S; } catch (e) { window.S = undefined; }
      return B ? { days: B.days, meta: B.meta, outcomes: P.OUT } : null;
    }).catch(function () { return null; });
  }
  function svcData(k) {
    if (k === 'pet') return petData();
    var S = window.DSInsightSvc && window.DSInsightSvc[k]; if (!S) return Promise.resolve(null);
    return Promise.resolve(S.load(null)).then(function (R) {
      if (!R) return null;
      if (R.sets) R = R.sets.filter(function (x) { return !x.units; })[0];
      if (!R || R.units || !R.days || !Object.keys(R.days).length) return null;
      return { days: R.days, meta: R.meta, outcomes: R.outcomes || {} };
    }).catch(function () { return null; });
  }

  function cross(list) {
    var I = window.DSInsight, rows = [];
    list.forEach(function (X) {
      if (!Object.keys(X.d.outcomes).length) return;
      var others = list.filter(function (Y) { return Y !== X; }); if (!others.length) return;
      var xk = Object.keys(X.d.days).sort(), from = xk[0], to = xk[xk.length - 1];
      var ofrom = others.map(function (Y) { return Object.keys(Y.d.days).sort()[0]; }).sort()[0];
      if (!from || !ofrom) return; if (ofrom > from) from = ofrom;
      var days = {}, meta = {}, outs = {};
      for (var d = from, n = 0; d <= to && n < 400; d = I.addDay(d, 1), n++) {
        var f = {};
        others.forEach(function (Y) { var dy = Y.d.days[d]; if (!dy) return; Object.keys(dy.f || {}).forEach(function (k) { f[Y.k + ':' + k] = dy.f[k]; }); });
        days[d] = { f: f, o: (X.d.days[d] && X.d.days[d].o) || {} };
      }
      if (Object.keys(days).length < 14) return;
      others.forEach(function (Y) { Object.keys(Y.d.meta || {}).forEach(function (k) { var m = Y.d.meta[k]; meta[Y.k + ':' + k] = Object.assign({}, m, { label: Y.n + ' · ' + m.label }); }); });
      Object.keys(X.d.outcomes).forEach(function (k) { var o = X.d.outcomes[k]; outs[k] = Object.assign({}, o, { label: X.n + ' · ' + o.label }); });
      var A; try { A = I.analyze(days, meta, { outcomes: outs }); } catch (e) { return; }
      (A.rows || []).slice(0, 4).forEach(function (r) { rows.push(r); });
    });
    return rows.sort(function (a, b) { return (b.level - a.level) || ((b.ra - b.rb) - (a.ra - a.rb)); }).slice(0, 5);
  }

  function place(el) {
    var ws = document.getElementById('ds-chal') || document.getElementById('ds-ws-home') || document.getElementById('ds-ws-pick'), dock = document.getElementById('os-dock');   /**/
    if (ws && ws.parentNode) { if (el.previousSibling !== ws) ws.parentNode.insertBefore(el, ws.nextSibling); }
    else if (dock && dock.parentNode && el.nextSibling !== dock) dock.parentNode.insertBefore(el, dock);
  }
  function render(rows, used) {
    if (!rows.length) { var o = document.getElementById('ds-cross'); if (o) o.remove(); return; }   /**/
    var I = window.DSInsight; I.css();
    var el = document.getElementById('ds-cross');
    if (!el) { el = document.createElement('section'); el.id = 'ds-cross'; el.setAttribute('aria-label', '서비스를 넘나드는 발견'); el.setAttribute('data-ds-new', '2026-11-16'); el.style.cssText = 'margin:14px 0 6px;padding:16px;border:1px solid var(--hair);border-radius:18px;background:var(--coal,transparent);color:var(--white)'; }
    var h = '<div class="dsic" style="margin:0"><h3>서비스를 넘나드는 발견</h3><p class="dsic-sub">' + used.map(function (x) { return x.n; }).join(' · ') + ' 기록을 날짜로 이어 비교했습니다. 우연일 수 있는 것은 걸렀습니다.</p>';
    if (!rows.length) h += '<p class="dsic-sub">아직 함께 나타난 것이 없습니다. 여러 서비스에 같은 기간 기록이 쌓이면 여기에 보여 드립니다.</p>';
    h += rows.map(function (r) {
      var pa = Math.round(r.ra * 100), pb = Math.round(r.rb * 100);
      return '<details><summary><b>' + esc(r.labels.join(' + ')) + '</b><em>' + pa + '%</em><small>→ ' + esc(r.olabel) + ' · 그렇지 않을 때 ' + pb + '% · <span class="dsic-tag">' + (r.level === 2 ? '비교적 뚜렷' : '참고') + '</span></small><span class="dsic-bar" aria-hidden="true"><u style="width:' + Math.max(3, pa) + '%"></u><s style="left:' + pb + '%"></s></span></summary><p class="dsic-det">' + esc(I.sentence(r)) + '</p></details>';
    }).join('');
    h += '<p class="dsic-note">함께 나타났다는 뜻이며, 원인이라는 뜻은 아닙니다. 이 기기에서만 계산하고 기록을 바꾸지 않습니다.</p></div>';
    el.innerHTML = h; place(el);
    if (window.MutationObserver && !el._mo) { el._mo = new MutationObserver(function () { place(el); }); el._mo.observe(document.getElementById('os-main') || document.body, { childList: true }); }
  }

  function run(h) {
    H = h || window.DS_HOME; if (!H || !H.sb || started) return; started = true;
    if (!window.__dsGateSb) window.__dsGateSb = H.sb;   /**/
    var go = function () {
      js('/en/datasmith-insight.js').then(function () { return Promise.all(SRC.filter(function (s) { return !H.access || H.access[s[0]] === true; }).map(function (s) { return js(s[2]).then(function () { return s; }); })); })
        .then(function (ss) { return Promise.all(ss.map(function (s) { return Promise.race([svcData(s[0]), wait(15000).then(function () { return null; })]).then(function (d) { return d ? { k: s[0], n: s[1], d: d } : null; }); })); })
        .then(function (list) { list = list.filter(Boolean); if (list.length < 2 || !window.DSInsight) return; render(cross(list), list); })
        .catch(function () {});
    };
    if (window.requestIdleCallback) requestIdleCallback(function () { setTimeout(go, 1500); }, { timeout: 4000 }); else setTimeout(go, 2500);
  }
  window.DSCross = { cross: cross };
  window.addEventListener('ds:home-ready', function (e) { run(e.detail); });
  if (window.DS_HOME) run(window.DS_HOME);
})();
