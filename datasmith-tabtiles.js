/* 통계 · 설정 탭 위젯 칸(2026-11-28 대표 「최종 반영해 줘」 — 간소화 시안: 한 화면에 칸으로, 누르면 그 자리 아래에 상세)
   가계부 · 반려동물 · 육아 · 어르신의 「통계」 「설정」 탭이 다 그려진 뒤, 맨 위 큰 그림 하나는 그대로 두고
   나머지 카드(제목 줄 + 카드 묶음)를 2칸 위젯(제목 · 큰 숫자 · 한 줄)으로 접습니다.
   · 숨기기만 합니다 — 카드는 화면 안에 그대로 있고(display 만 끔) 저장 · 단추 동작은 바뀌지 않습니다(DESIGN-RULES 9).
   · 칸을 누르면 그 줄 바로 아래에 원래 카드가 펼쳐집니다(한 번에 하나, 이번 창에서만 기억).
   · ? 안내(help/ctx.js)가 시작되면 모두 펼치고, 끝나면 다시 접습니다(DS_TABTILES.all).
   · 모양은 공통 위젯 칸(datasmith-wg.js .ds-w)과 같습니다. */
(function () {
  'use strict';
  if (window.DS_TABTILES) return;
  var P = location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '');
  var SVC = /^\/(?:care\/)?pet\//.test(P) ? 'pet' : /^\/(?:care\/)?baby\//.test(P) ? 'baby' : /^\/(?:care\/)?senior\//.test(P) ? 'senior' : /^\/ledger\//.test(P) ? 'ledger' : '';
  if (!SVC) return;
  var COL = { ledger: '#A8432F', pet: '#3C5A73', baby: '#8C4A5E', senior: '#5E7A4C' };
  var TABS = { ledger: ['dash', 'report', 'settings'], pet: ['rep', 'set'], baby: ['report', 'set'], senior: ['report', 'set'] };
  var ALL = false, busy = false, tmr = 0;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function txt(e) { return String((e && (e.innerText || e.textContent)) || '').replace(/\s+/g, ' ').trim(); }
  function tab() {
    var b = SVC === 'pet' ? document.querySelector('#ds-tabs [data-t][aria-selected="true"]') : document.querySelector('#tabs [data-tab].on');
    var t = b ? (b.getAttribute('data-t') || b.getAttribute('data-tab')) : '';
    var nav = document.querySelector(SVC === 'pet' ? '#ds-tabs' : '#tabs'); if (nav && nav.hidden) return '';
    if (SVC === 'ledger') { var V = root(); if (V && V.getAttribute('data-ldv') === 'glance') return ''; }   /* 가족 홈(「오늘」)에서도 「대시보드」 칸이 켜지게 됐지만(v3.54.40) 가족 홈은 접지 않음 — 한 줄 기록 칸 · 위젯이 숨던 문제(2026-11-29 정기 점검) */
    return TABS[SVC].indexOf(t) >= 0 ? t : '';
  }
  function root() { return document.getElementById('view'); }
  function sk() { return 'ds.tt.' + SVC + '.' + tab(); }
  function cur() { try { return sessionStorage.getItem(sk()) || ''; } catch (e) { return ''; } }
  function setCur(v) { try { if (v) sessionStorage.setItem(sk(), v); else sessionStorage.removeItem(sk()); } catch (e) {} }
  function css() {
    if (document.getElementById('ds-tt-css')) return;
    var s = document.createElement('style'); s.id = 'ds-tt-css';
    s.textContent = '.ds-tt{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:0 0 14px;min-width:0}'
      + '.ds-tt>.ds-w{all:unset;box-sizing:border-box;cursor:pointer;display:flex;flex-direction:column;justify-content:space-between;gap:6px;min-height:92px;padding:14px;border-radius:20px;background:var(--u-surf,#FBF8F2);border:1.5px solid var(--u-hair,rgba(31,27,22,.1));min-width:0;-webkit-tap-highlight-color:transparent}'
      + '.ds-tt>.ds-w.wide{grid-column:1 / -1;min-height:0}'
      + '.ds-tt .h{display:flex;align-items:center;gap:8px;min-width:0}'
      + '.ds-tt .h b{flex:1;min-width:0;font-size:13.5px;font-weight:800;color:var(--u-ink,#1F1B16);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
      + '.ds-tt .dot{flex:none;width:10px;height:10px;border-radius:50%;background:var(--c)}'
      + '.ds-tt .go{color:var(--u-mid,#6B6359);font-size:17px;line-height:1}'
      + '.ds-tt .v{font-size:22px;font-weight:800;letter-spacing:-.02em;color:var(--c);font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
      + '.ds-tt small{font-size:12.5px;color:var(--u-mid,#6B6359);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
      + '.ds-tt>.ds-w.on{border-color:var(--c);background:color-mix(in srgb,var(--c) 7%,var(--u-surf,#FBF8F2))}'
      + '.ds-tt>.ds-w:focus-visible{outline:2px solid var(--u-ink,#1F1B16);outline-offset:2px}.ds-tt>.ds-w:active{transform:scale(.98)}'
      + '.ds-tt>.ds-tgo{grid-column:1 / -1;display:flex;flex-direction:column;gap:12px;min-width:0}.ds-tt>.ds-tgo[hidden]{display:none!important}'
      + '.ds-tt>.ds-tgo>*{margin-top:0!important}'
      + '@media (prefers-reduced-motion:reduce){.ds-tt>.ds-w:active{transform:none}}';
    document.head.appendChild(s);
  }
  var HEAD = '.sec-head,.gr-h,h2.sec,h3.sec';
  var KEEP = '.hero,.gr-hero,.all-total,.gl-wg,.fam-prof,.qhead,.quick,.gq-all,.gq-hide,.gde-intro,.dsdf-bar,#ds-qa-slot,[data-ds-qa],.ds-qa,.spbar,:empty';
  function isHead(e) { if (e.matches(HEAD)) return true; if (e.classList.contains('card') || e.querySelector('.card')) return false; return /^(DIV|B|H2|H3)$/.test(e.tagName) && e.getBoundingClientRect().height < 56 && !!txt(e) && txt(e).length < 40; }
  function skip(e) { return (e.hasAttribute('data-no-fold') && tab() !== 'dash') || e.hasAttribute('data-no-tile') || e.hasAttribute('data-tt-left') || e.classList.contains('ds-wg') || e.classList.contains('ds-tt') || e.classList.contains('gr-edit-wrap') || e.getAttribute('role') === 'alert' || e.tagName === 'P' || e.tagName === 'SCRIPT' || e.tagName === 'STYLE' || e.getBoundingClientRect().height < 2; }
  var NUM = /^[−\-▲▼+]?\s?[₩$]?\s?\d[\d,.]*(?:\s?(?:kg|g|ml|%|분|건|개|회|명|일|시간|원|가지|곳|번|세|cm|℃))?(?:\s\d+\s?분)?$|^\d+\s?\/\s?\d+$|^\d+시간(?:\s\d+분)?$/;
  function title(e) {
    var t = e.getAttribute('data-fold-label') || ''; if (t) return t;
    var H = [].slice.call(e.querySelectorAll('h2,h3,.ttl,.sec-t,b,strong')).concat([e], [].slice.call(e.querySelectorAll('.lbl,span')));
    for (var i = 0; i < H.length; i++) { if (H[i] !== e && H[i].children.length > 1) continue; t = txt(H[i]).replace(/\s*[?？＋+›].*$/, '').replace(/\s[—·]\s.*$/, '').trim(); if (t && t.length >= 2 && !NUM.test(t) && !/^[\d—·(]/.test(t)) break; t = ''; }
    return t.length > 16 ? t.slice(0, 15) + '…' : t;
  }
  function rows(els) { for (var k = 0; k < els.length; k++) { var L = [].filter.call(els[k].querySelectorAll('.list > *, li, button.row, a.row, .item, .rw, .dc-it, .ck-it, .sg-it'), function (x) { return x.getBoundingClientRect().height > 20 && txt(x); }); if (L.length) return L; } return []; }
  function value(els, t) {
    var best = '', fs = 15.5;   /* 그 카드에서 가장 크게 쓴 숫자(날짜 · 작은 글씨는 뺌) */
    var top0 = els.length ? els[0].getBoundingClientRect().top : 0;   /* 카드 위쪽(120px 안)의 숫자만 — 아래쪽 다른 묶음 숫자를 대표로 쓰지 않게 */
    els.forEach(function (e) { [].forEach.call(e.querySelectorAll('b,strong,.v,.n,.num,.big,span,em,div'), function (x) { if (x.children.length > 1 || x.getBoundingClientRect().top - top0 > 120) return; var s = txt(x); if (!s || s.length > 14 || !NUM.test(s) || /^\d{1,2}[./]\d{1,2}$/.test(s)) return; var f = parseFloat(getComputedStyle(x).fontSize) || 0; if (f > fs) { fs = f; best = s; } }); });
    if (best) return best;
    var R = rows(els); if (R.length > 1) return R.length + '건';
    return '';
  }
  function subline(els, t, v) {
    var R = rows(els); if (R.length > 1) { var f = txt(R[0]).replace(/[›⌃]/g, '').trim(); if (f) return f.length > 26 ? f.slice(0, 25) + '…' : f; }
    for (var i = 0; i < els.length; i++) { var L = els[i].querySelectorAll('.sub,small,.note,.tiny,p,span'); for (var j = 0; j < L.length; j++) { if (L[j].children.length > 2) continue; var s = txt(L[j]); if (!s || s.length < 3 || s === v || s.indexOf(t) === 0 || /^[?？＋+›]$/.test(s) || NUM.test(s)) continue; return s.length > 26 ? s.slice(0, 25) + '…' : s; } }
    return '자세히 보기';
  }
  /* 2026-11-29 대표 「먹통이야」: 칸으로 묶지 못한 카드(제목 없음)가 칸 아래에 남으면 「늦게 그려진 카드」로 보고 다시 묶기를 끝없이 되풀이해(0.04초마다)
     통계 화면이 비고 단추가 먹지 않던 문제 — ① 묶고 남은 카드는 표시(data-tt-left)해 다음에 늦은 카드로 보지 않음 ② 2초 안에 6번 넘게 다시 묶으면 이 화면에서는 멈추고 카드를 모두 그대로 보임 ③ 어떤 길로 끝나도 busy 를 풂 */
  var hist = [], stop = false;
  function build() {
    if (stop) return;
    var now = Date.now(); hist = hist.filter(function (t) { return now - t < 2000; }); hist.push(now);
    if (hist.length > 6) { stop = true; try { var R0 = root(), g0 = R0 && R0.querySelector(':scope > .ds-tt'); if (g0) { busy = true; apply(g0, '*'); busy = false; } console.warn('[tabtiles] 되풀이 멈춤'); } catch (x) {} return; }
    try { build0(); } catch (e) { try { console.warn('[tabtiles]', e); } catch (x) {} } finally { busy = false; }
  }
  function build0() {
    var R = root(), t = tab(); if (!R || !t || busy) return;
    var G0 = R.querySelector(':scope > .ds-tt');
    if (G0) {   /* 칸을 만든 뒤에 늦게 그려진 카드가 있으면 펼쳐 놓았던 카드를 제자리로 돌려 다시 묶음 */
      var late = false, n = G0.nextElementSibling; while (n) { if (!skip(n)) { late = true; break; } n = n.nextElementSibling; }
      if (!late) return;
      busy = true; [].forEach.call(G0.querySelectorAll(':scope > .ds-w'), function (b) { var w = G0.querySelector(':scope > .ds-tgo[data-tt-for="' + (window.CSS && CSS.escape ? CSS.escape(b.getAttribute('data-tt')) : b.getAttribute('data-tt')) + '"]'); if (w) while (w.firstChild) R.insertBefore(w.firstChild, G0); }); G0.remove(); busy = false;
    }
    var C = [].slice.call(R.children).filter(function (e) { return !skip(e); }); if (C.length < 3) return;
    var G = [], g = null;   /* 맨 위 큰 그림 하나는 그대로(제목 줄이면 그 아래 칸 묶음까지, 원형 요약 줄도) */
    if (t === 'dash') { while (C.length && C[0].matches(KEEP)) C.shift(); if (C.length < 2) return; }   /* 대시보드: 큰 그림 · 한 줄 기록 · 자주 찾는은 그대로 */
    else { var first = C.shift(); if (isHead(first) && C.length) C.shift(); }   /* 제목 줄 + 그 묶음 */
    while (C.length && C[0].matches('.gr-rings,.gr-kpi,.rings,.gr-tiles')) C.shift();
    var at = C[0]; if (!at) return; var atP = at.parentNode, atN = at.previousSibling;
    C.forEach(function (e) {
      if (isHead(e)) { g = { t: title(e), els: [e] }; G.push(g); return; }
      if (g && g.els.length === 1 && g.els[0] !== e && isHead(g.els[0])) { g.els.push(e); return; }
      g = { t: title(e), els: [e] }; G.push(g); g = null;
    });
    G = G.filter(function (x) { return x.t && x.els.some(function (e) { return !isHead(e); }); });
    if (G.length < 2) return;
    busy = true; css();
    var o = cur(), c = COL[SVC], grid = document.createElement('div'); grid.className = 'ds-tt'; grid.setAttribute('data-no-report', ''); grid.setAttribute('data-no-fold', '1');
    var keys = {};
    G.forEach(function (x, i) {
      var body = x.els.filter(function (e) { return !isHead(e); }), v = value(body, x.t), s = subline(body, x.t, v), k = x.t; if (keys[k]) k += '#' + i; keys[k] = 1; x.k = k;
      var b = document.createElement('button'); b.type = 'button'; b.className = 'ds-w' + (i === G.length - 1 && G.length % 2 ? ' wide' : ''); b.setAttribute('data-tt', k); b.setAttribute('aria-expanded', 'false'); b.style.setProperty('--c', c);
      b.innerHTML = '<span class="h"><span class="dot" aria-hidden="true"></span><b>' + esc(x.t) + '</b><span class="go" aria-hidden="true">›</span></span>' + (v ? '<span class="v">' + esc(v) + '</span>' : '') + '<small>' + esc(s) + '</small>';
      var w = document.createElement('div'); w.className = 'ds-tgo'; w.setAttribute('data-tt-for', k); w.hidden = true;
      x.els.forEach(function (e) { w.appendChild(e); });
      grid.appendChild(b); x.b = b; x.w = w;
    });
    G.forEach(function (x) { grid.appendChild(x.w); });
    atP.insertBefore(grid, atN ? atN.nextSibling : atP.firstChild);
    [].forEach.call(R.children, function (e) { if (e !== grid && !skip(e)) e.setAttribute('data-tt-left', '1'); });   /* 묶지 않고 남은 카드 표시 — 늦은 카드로 다시 보지 않게 */
    apply(grid, ALL ? '*' : o);
    busy = false;
  }
  function apply(grid, k) {
    /* 칸마다 제 상세를 이름(data-tt-for)으로 짝지음(2026-11-29 대표 「펼칠 때마다 다른 정보가」 — 한 번 펼친 상세가 자리를 옮기면 순서로 짝짓던 것이 어긋남) */
    var B = [].slice.call(grid.querySelectorAll(':scope > .ds-w')), all = [].slice.call(grid.querySelectorAll(':scope > .ds-tgo'));
    var W = B.map(function (b) { var k0 = b.getAttribute('data-tt'); return all.filter(function (w) { return w.getAttribute('data-tt-for') === k0; })[0]; });
    if (W.some(function (w) { return !w; })) return;
    W.forEach(function (w) { w.hidden = true; grid.appendChild(w); });
    B.forEach(function (b) { b.classList.remove('on'); b.setAttribute('aria-expanded', 'false'); b.querySelector('.go').textContent = '›'; });
    if (k === '*') { B.forEach(function (b, i) { var w = W[i]; w.hidden = false; b.parentNode.insertBefore(w, b.nextSibling); b.classList.add('on'); b.setAttribute('aria-expanded', 'true'); }); return; }
    var i = -1; B.forEach(function (b, j) { if (b.getAttribute('data-tt') === k) i = j; }); if (i < 0) return;
    var end = Math.min(B.length - 1, i - i % 2 + 1), w0 = W[i]; w0.hidden = false; B[end].parentNode.insertBefore(w0, B[end].nextSibling);
    B[i].classList.add('on'); B[i].setAttribute('aria-expanded', 'true'); B[i].querySelector('.go').textContent = '⌃';
  }
  function kick() { clearTimeout(tmr); tmr = setTimeout(build, 40); }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.ds-tt > [data-tt]'); if (!b) return;
    var k = b.getAttribute('data-tt'), n = cur() === k ? '' : k; setCur(n); busy = true; apply(b.parentNode, n); busy = false;
    if (n) setTimeout(function () { var w = document.querySelector('.ds-tgo:not([hidden])'); if (w && w.getBoundingClientRect().top > innerHeight - 140) try { w.scrollIntoView({ block: 'start', behavior: 'smooth' }); scrollBy(0, -90); } catch (x) {} }, 40);
  });
  /* 접힌 칸 안의 단추가 눌리거나(스크립트 · 안내 포함) 칸에 초점이 가면 그 칸을 펼침 — 그 자리에 그려지는 입력 칸이 숨지 않게 */
  ['click', 'focusin'].forEach(function (ev) { document.addEventListener(ev, function (e) { var w = e.target && e.target.closest && e.target.closest('.ds-tgo[hidden]'); if (w) DS_TABTILES.reveal(e.target); }, true); });
  function watch() {
    var R = root(); if (!R) return setTimeout(watch, 300);
    new MutationObserver(function () { if (!busy) kick(); }).observe(R, { childList: true });
    var nav = document.querySelector(SVC === 'pet' ? '#ds-tabs' : '#tabs'); if (nav) new MutationObserver(kick).observe(nav, { attributes: true, subtree: true, attributeFilter: ['class', 'aria-selected', 'hidden'] });
    kick();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch); else watch();
  window.DS_TABTILES = {
    all: function (on) { ALL = !!on; var g = document.querySelector('#view > .ds-tt'); if (g) { busy = true; apply(g, ALL ? '*' : cur()); busy = false; } },
    open: function (k) { setCur(k); var g = document.querySelector('#view > .ds-tt'); if (g) { busy = true; apply(g, k); busy = false; } },
    reveal: function (el) { var w = el && el.closest && el.closest('.ds-tgo[hidden]'); if (w) DS_TABTILES.open(w.getAttribute('data-tt-for')); }
  };
})();
