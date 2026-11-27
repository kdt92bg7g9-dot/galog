/* 위젯 칸(2026-11-28 대표 「대시보드 안 구성들 다 위젯화 — 단순한 큼직한 버튼 위주 · 스크롤을 줄이고 한눈에」 · 「쉽고 직관적이고 이쁘게」)
   반려동물 · 육아 · 부모님 대시보드가 같이 씁니다(「오늘」은 ledger 의 .gl-wg — 같은 모양).
   · DS_WG.grid(svc, items): items = [{ k, t(이름), i(GR 그림), c(색), v(큰 숫자), s(한 줄), html(펼칠 내용), hot }] — html 이 빈 칸은 그리지 않습니다.
   · 칸을 누르면 그 칸이 있는 줄 바로 아래에 내용이 펼쳐지고(한 번에 하나), 다시 누르면 접힙니다. 펼친 칸은 이번 창에서만 기억합니다(sessionStorage).
   · DS_WG.fromHtml(svc, html, picks): 이미 그린 화면 글에서 고른 부분(picks: [{ k, sel, t, i, c, v(fn), s(fn) }])을 떼어 내 칸으로 바꿉니다 — 기록 · 저장 동작은 그대로.
   · 다시 그리기는 DS_WG.on(svc, fn) 으로 서비스가 알려 줍니다. 기록 · 서버는 건드리지 않습니다. */
(function () {
  'use strict';
  if (window.DS_WG) return;
  var CB = {};
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sk(svc) { return 'ds.wg.' + svc; }
  function cur(svc) { try { return sessionStorage.getItem(sk(svc)) || ''; } catch (e) { return ''; } }
  function setCur(svc, k) { try { if (k) sessionStorage.setItem(sk(svc), k); else sessionStorage.removeItem(sk(svc)); } catch (e) {} }
  function icon(i) { return window.GR && GR.icon ? GR.icon(i || 'note', 17) : ''; }
  function css() {
    if (document.getElementById('ds-wg-css')) return;
    var s = document.createElement('style'); s.id = 'ds-wg-css';
    s.textContent = '.ds-wg{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:0 0 14px}'
      + '.ds-w{all:unset;box-sizing:border-box;cursor:pointer;display:flex;flex-direction:column;gap:6px;min-height:112px;padding:14px;border-radius:20px;background:var(--u-surf,#FBF8F2);border:1.5px solid var(--u-hair,rgba(31,27,22,.1));min-width:0;-webkit-tap-highlight-color:transparent}'
      + '.ds-w.wide{grid-column:1 / -1;min-height:0}'
      + '.ds-w .h{display:flex;align-items:center;gap:8px;min-width:0}'
      + '.ds-w .ic{flex:none;width:28px;height:28px;border-radius:9px;display:grid;place-items:center;background:var(--c);color:#fff}'
      + '.ds-w .h b{flex:1;min-width:0;font-size:13.5px;font-weight:800;color:var(--u-ink,#1F1B16);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
      + '.ds-w .go{color:var(--u-mid,#6B6359);font-size:17px;line-height:1}'
      + '.ds-w .v{font-size:24px;font-weight:800;letter-spacing:-.02em;color:var(--c);font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
      + '.ds-w small{font-size:12.5px;color:var(--u-mid,#6B6359);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
      + '.ds-w.on{border-color:var(--c);background:color-mix(in srgb,var(--c) 7%,var(--u-surf,#FBF8F2))}'
      + '.ds-w.hot:not(.on){border-color:color-mix(in srgb,var(--c) 45%,transparent)}'
      + '.ds-w:focus-visible{outline:2px solid var(--u-ink,#1F1B16);outline-offset:2px}.ds-w:active{transform:scale(.98)}'
      + '.ds-wo{grid-column:1 / -1;display:flex;flex-direction:column;gap:12px;min-width:0;animation:dsWgIn .18s ease-out}'
      + '.ds-wo>details>summary{display:none!important}.ds-wo .sf-rcf>summary,.ds-wo .sf-dmore>summary{display:none!important}'
      + '@keyframes dsWgIn{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:none}}'
      + '@media (prefers-reduced-motion:reduce){.ds-wo{animation:none}.ds-w:active{transform:none}}';
    document.head.appendChild(s);
  }
  /* 펼친 내용 안의 접기(details)는 늘 펼친 채로 — 칸이 이미 「펼치기」 역할 */
  function openAll(h) { return String(h || '').replace(/<details(?![^>]*\sopen)(\s|>)/g, '<details open$1'); }
  function grid(svc, items) {
    css();
    var L = (items || []).filter(function (x) { return x && x.html && String(x.html).trim(); });
    if (!L.length) return '';
    var o = cur(svc); if (!L.some(function (x) { return x.k === o; })) o = '';
    var oi = -1; L.forEach(function (x, i) { if (x.k === o) oi = i; });
    var rowEnd = oi < 0 ? -1 : Math.min(L.length - 1, oi - oi % 2 + 1);
    return '<div class="ds-wg" data-ds-wg="' + esc(svc) + '" data-no-fold="1">' + L.map(function (x, i) {
      var on = x.k === o;
      return '<button type="button" class="ds-w' + (on ? ' on' : '') + (x.hot ? ' hot' : '') + (i === L.length - 1 && L.length % 2 ? ' wide' : '') + '" data-wg="' + esc(x.k) + '" data-wg-svc="' + esc(svc) + '" data-fold-label="' + esc(x.t) + '" aria-expanded="' + on + '" style="--c:' + (x.c || 'var(--u-acc,#A8432F)') + '">'
        + '<span class="h"><span class="ic">' + icon(x.i) + '</span><b>' + esc(x.t) + '</b><span class="go" aria-hidden="true">' + (on ? '⌃' : '›') + '</span></span>'
        + '<span class="v">' + esc(x.v == null || x.v === '' ? '—' : x.v) + '</span>' + (x.s ? '<small>' + esc(x.s) + '</small>' : '<small>&nbsp;</small>') + '</button>'
        + (i === rowEnd ? '<div class="ds-wo" data-for="' + esc(L[oi].k) + '">' + openAll(L[oi].html) + '</div>' : '');
    }).join('') + '</div>';
  }
  /* 이미 그린 화면 글에서 칸으로 떼어 내기: 첫 번째로 찾은 자리에 칸 묶음을 넣습니다 */
  function fromHtml(svc, html, picks) {
    if (!window.document || !html) return html;
    var t = document.createElement('template'); t.innerHTML = html; var R = t.content, mark = null, items = [];
    (picks || []).forEach(function (p) {
      var els = [].slice.call(R.querySelectorAll(p.sel)).filter(function (e) { return !e.closest('[data-wg-taken]'); });
      if (p.one !== false) els = els.slice(0, 1);
      if (!els.length) return;
      if (p.drop && p.drop(els)) { els.forEach(function (e) { e.remove(); }); return; }
      if (!mark) { mark = document.createElement('div'); mark.setAttribute('data-wg-mark', '1'); els[0].parentNode.insertBefore(mark, els[0]); }
      var inner = els.map(function (e) { return p.inner ? [].filter.call(e.children, function (c) { return c.tagName !== 'SUMMARY'; }).map(function (c) { return c.outerHTML; }).join('') : e.outerHTML; }).join('');
      var v = '', s = ''; try { v = p.v ? p.v(els, R) : ''; } catch (e) {} try { s = p.s ? p.s(els, R) : ''; } catch (e) {}
      els.forEach(function (e) { e.remove(); });
      items.push({ k: p.k, t: p.t, i: p.i, c: p.c, v: v, s: s, hot: typeof p.hot === 'function' ? p.hot(els) : p.hot, html: inner });
    });
    if (!mark) return html;
    var tmp = document.createElement('div'); tmp.innerHTML = grid(svc, items.sort(function (a, b) { return (picks.findIndex(function (p) { return p.k === a.k; })) - (picks.findIndex(function (p) { return p.k === b.k; })); }));
    mark.replaceWith.apply(mark, [].slice.call(tmp.childNodes));
    var d = document.createElement('div'); d.appendChild(R); return d.innerHTML;
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-wg][data-wg-svc]'); if (!b) return;
    var svc = b.getAttribute('data-wg-svc'), k = b.getAttribute('data-wg');
    setCur(svc, cur(svc) === k ? '' : k);
    if (CB[svc]) { try { CB[svc](); } catch (x) {} }
    if (cur(svc)) setTimeout(function () { var o = document.querySelector('.ds-wo'); if (o && o.getBoundingClientRect().top > innerHeight - 120) try { o.scrollIntoView({ block: 'start', behavior: 'smooth' }); scrollBy(0, -90); } catch (x) {} }, 60);
  });
  window.DS_WG = { grid: grid, fromHtml: fromHtml, on: function (svc, fn) { CB[svc] = fn; }, open: function (svc, k) { setCur(svc, k); if (CB[svc]) try { CB[svc](); } catch (x) {} }, cur: cur };
})();
