/* 대시보드 편집(2026-11-25 리디자인 — 대표 「한 줄 기록을 뺀 나머지 아래 위젯들을 직접 편집 · 추가 · 삭제 · 순서 · 사용자마다 보고 싶은 정보가 다르니 선택권」,
   「업데이트 뒤 처음 들어온 사람들한테는 위젯 편집 안내」). 가계부 · 반려동물 · 육아 공통.
   · 한 줄 기록 · 자주 찾는 · 프로필 카드는 늘 맨 위에 고정, 그 아래 카드만 보이기/숨기기 · 순서 바꾸기 · 처음 구성으로 되돌리기.
   · 카드를 숨겨도 기록은 그대로입니다(화면에서만 감춤). 고른 구성은 이 기기에 저장합니다(ds.dashedit.<서비스>).
   · 서비스 화면은 그대로 그리고, 이 파일이 그린 뒤에 순서 · 숨김만 적용합니다(그리는 코드를 바꾸지 않음). */
(function () {
  if (window.DS_DASHEDIT) return;
  var P = location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '');
  var SVC = /^\/(ledger|semteo)(\/|$)/.test(P) ? 'ledger' : /^\/(pet|care\/pet)(\/|$)/.test(P) ? 'pet' : /^\/(baby|care\/baby)(\/|$)/.test(P) ? 'baby' : '';
  if (!SVC) return;
  /* 「오늘」(가계부 화면의 홈)도 같은 편집(2026-11-27 대표 「홈 화면도 다른 서비스 대시보드 편집처럼」) — 저장 칸은 ds.dashedit.home */
  function home() { var v = document.getElementById('view'); return SVC === 'ledger' && !!v && v.getAttribute('data-ldv') === 'glance'; }
  function K() { return 'ds.dashedit.' + (home() ? 'home' : SVC); }
  var KEY = '', INTRO = '';
  function keys() { KEY = K(); INTRO = 'ds.dashedit.intro.' + (home() ? 'home' : SVC); }
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } }
  function cfg() { keys(); try { var c = JSON.parse(ls(KEY) || 'null'); return c && typeof c === 'object' ? { order: c.order || [], hide: c.hide || [] } : { order: [], hide: [] }; } catch (e) { return { order: [], hide: [] }; } }
  function save(c) { keys(); ls(KEY, c ? JSON.stringify(c) : null); }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function isDash() {
    if (home()) return true;
    if (SVC === 'ledger') { var t = document.querySelector('#tabs [data-tab="dash"]'), tabs = document.getElementById('tabs'); return !!(window.S && S.view === 'dash') || (!!t && t.classList.contains('on') && !!tabs && !tabs.hidden); }
    if (SVC === 'pet') return !!(window.S && S.route === 'today');
    var b = document.querySelector('#tabs [data-tab="dash"]'); return !!(b && b.classList.contains('on'));
  }
  var FIXED = '.gl-wg,.gl-sec,.gl-wopen,.ds-wg,.ds-wo,.gl-svc,.gl-svc-lo,.gl-h,#hp-ask,#ds-qa-slot,.dsdf-bar,.gpc,.quick,.qhead,.qgh,.sf-qh,.sf-do,.bb-quick,.page-head,.gr-edit-wrap,#gde-intro,.ph-right,.sf-home-actions,script,style';
  function txt(n) { if (!n) return ''; var c = n.cloneNode(true); [].forEach.call(c.querySelectorAll('details,summary,.dsq,small,.sub,svg,[aria-hidden="true"]'), function (x) { x.remove(); }); return (c.textContent || '').replace(/\?/g, '').replace(/\s+/g, ' ').trim(); }
  function label(el) {
    var f = el.getAttribute('data-fold-label') || (el.querySelector('[data-fold-label]') && el.querySelector('[data-fold-label]').getAttribute('data-fold-label'));
    if (f) return f.replace(/\?/g, '').trim().slice(0, 24);
    var C = ['h2', 'h3', '.gr-sec > b', '.gr-k', '.k', '.row > b', 'b', 'span'];
    for (var i = 0; i < C.length; i++) { var n = el.querySelectorAll(C[i]); for (var j = 0; j < n.length && j < 3; j++) { var t = txt(n[j]); if (t.length >= 2 && !/^[₩$€£¥\d+\-−▲▼.,%\s]/.test(t)) return t.slice(0, 24); } }
    return txt(el).slice(0, 24);
  }
  /* 「오늘」 위젯 칸(2026-11-28, ledger vGlance .gl-wg): 칸 하나를 카드 하나로 봄 — 숨김 · 순서는 칸 묶음 안에서 */
  function tiles(box) { var out = []; [].forEach.call(box.querySelectorAll(':scope > .gl-wg, :scope > .ds-wg'), function (g) { out = out.concat(tiles1(g)); }); return out; }   /* 「오늘」은 묶음 둘(고른 가족 · 우리 집 공통) */
  function tiles1(g) { return g ? [].filter.call(g.children, function (el) { return el.nodeType === 1 && el.hasAttribute('data-fold-label'); }).map(function (el) { return { el: el, k: el.getAttribute('data-fold-label'), tile: 1 }; }) : []; }
  function cards(box) { return tiles(box).concat(cards0(box)); }
  function cards0(box) {
    return [].filter.call(box.children, function (el) { return el.nodeType === 1 && !el.matches(FIXED) && !el.querySelector('#ds-qa-slot') && el.offsetParent !== null || (el.nodeType === 1 && el.hasAttribute('data-gde-hidden')); })
      .map(function (el) { return { el: el, k: label(el) }; }).filter(function (o) { return o.k && o.k.length >= 2; });
  }
  function box() { return document.getElementById('view'); }
  var busy = false;
  /* 대시보드 편집 걷어냄(2026-11-28 대표 「우리 가족 구성, 대시보드 편집은 지워 놔」): 단추 · 안내를 그리지 않고, 예전에 숨긴 카드도 다시 보이게(숨긴 채 되돌릴 길이 없지 않게). 저장값은 지우지 않음 */
  var OFF = true;
  function apply() {
    if (OFF) { ['gde-foot', 'gde-intro'].forEach(function (id) { var e = document.getElementById(id); if (e) e.remove(); }); [].forEach.call(document.querySelectorAll('[data-gde-hidden]'), function (e) { e.removeAttribute('data-gde-hidden'); e.style.display = ''; }); return; }
    if (busy) return; var b = box(); if (!b || !isDash()) { var w0 = document.getElementById('gde-foot'); if (w0) w0.remove(); return; }
    busy = true;
    try {
      var c = cfg(), L = cards(b);
      if (!L.length) return;
      var hid = c.hide, ord = c.order;
      L.forEach(function (o) { var h = hid.indexOf(o.k) >= 0; if (h) { o.el.setAttribute('data-gde-hidden', '1'); o.el.style.display = 'none'; } else if (o.el.hasAttribute('data-gde-hidden')) { o.el.removeAttribute('data-gde-hidden'); o.el.style.display = ''; } });
      var T = L.filter(function (o) { return o.tile; }); L = L.filter(function (o) { return !o.tile; });
      var TG = []; T.forEach(function (o) { var g = TG.filter(function (x) { return x.p === o.el.parentNode; })[0]; if (!g) TG.push(g = { p: o.el.parentNode, L: [] }); g.L.push(o); });
      TG.forEach(function (grp) { var T = grp.L;
      if (ord.length && T.length) { var gp = T[0].el.parentNode, ts = T.slice().sort(function (a, z) { var ia = ord.indexOf(a.k), iz = ord.indexOf(z.k); return (ia < 0 ? 999 : ia) - (iz < 0 ? 999 : iz); }); if (!ts.every(function (o, i) { return o === T[i]; })) ts.forEach(function (o) { gp.appendChild(o.el); }); }
      if (T.length) { var vt = [].filter.call(T[0].el.parentNode.children, function (e) { return (e.hasAttribute('data-glw') || e.hasAttribute('data-wg')) && e.style.display !== 'none'; }); vt.forEach(function (e, i) { e.classList.toggle('wide', i === vt.length - 1 && vt.length % 2 === 1); }); }
      if (T.length) { var gp2 = T[0].el.parentNode, pn = gp2.querySelector(':scope > .gl-wopen, :scope > .ds-wo'); if (pn) { var vis = T.map(function (o) { return o.el; }).filter(function (e) { return e.style.display !== 'none'; }); vis = [].filter.call(gp2.children, function (e) { return vis.indexOf(e) >= 0; }); var oi = vis.indexOf(gp2.querySelector('[data-glw="' + pn.getAttribute('data-for') + '"],[data-wg="' + pn.getAttribute('data-for') + '"]')); if (oi >= 0) { var re = vis[Math.min(vis.length - 1, oi - oi % 2 + 1)]; if (re.nextSibling !== pn) gp2.insertBefore(pn, re.nextSibling); } } }   /* 펼친 카드를 그 칸 줄 아래로(「오늘」 위젯) */
      });
      if (ord.length && L.length) {
        var first = L[0].el, anchorPrev = first.previousSibling;
        var sorted = L.slice().sort(function (a, z) { var ia = ord.indexOf(a.k), iz = ord.indexOf(z.k); return (ia < 0 ? 999 : ia) - (iz < 0 ? 999 : iz); });
        var same = sorted.every(function (o, i) { return o === L[i]; });
        if (!same) { var frag = document.createDocumentFragment(); sorted.forEach(function (o) { frag.appendChild(o.el); }); if (anchorPrev && anchorPrev.parentNode === b) b.insertBefore(frag, anchorPrev.nextSibling); else b.insertBefore(frag, b.firstChild); }
      }
      var f0 = document.getElementById('gde-foot'); if (f0 && f0.getAttribute('data-home') !== String(home())) { f0.remove(); }
      if (home()) { var fh0 = document.getElementById('gde-foot'); if (fh0) fh0.remove(); }   /* 2026-11-28 대표 「없애 줘」: 「오늘」 맨 아래 「우리 가족 구성」 · 「홈 편집」 단추를 뺌(저장해 둔 카드 순서 · 숨김은 그대로 씀) */
      else if (!document.getElementById('gde-foot')) {
        var f = document.createElement('div'); f.id = 'gde-foot'; f.className = 'gr-edit-wrap'; f.setAttribute('data-home', String(home())); f.setAttribute('data-no-report', '');
        f.innerHTML = (home() ? '<button type="button" class="gr-edit" data-hp-open="1" data-ds-new="2026-11-27"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 19c.8-3 3.2-5 6-5s5.2 2 6 5M14.5 14.5c2.3-.3 4.6 1.2 5.5 4"/></svg>우리 가족 구성</button>' : '') + '<button type="button" class="gr-edit" data-gde-open="1" data-ds-new="2026-11-25"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg>' + (home() ? '홈 편집' : '대시보드 편집') + (hid.length ? ' · 숨긴 카드 ' + hid.length + '개' : '') + '</button>';
        b.appendChild(f);
      } else if (document.getElementById('gde-foot').parentNode !== b || document.getElementById('gde-foot').nextElementSibling) b.appendChild(document.getElementById('gde-foot'));
      intro(b);
    } finally { busy = false; }
  }
  function intro(b) {
    if (OFF) return;
    keys(); if (home()) return;   /* 홈은 처음 「누구를 돌보시나요?」(datasmith-homeprof.js)가 안내를 대신함 */
    if (ls(INTRO) || document.getElementById('gde-intro') || document.querySelector('.sheet-wrap:not([hidden]),#dsq-ed,#gde-ed')) return;
    var slot = b.querySelector('#ds-qa-slot'); if (!slot) return;
    var d = document.createElement('div'); d.id = 'gde-intro'; d.className = 'gde-intro'; d.setAttribute('role', 'status'); d.setAttribute('data-no-report', '');
    d.innerHTML = '<b>대시보드를 원하는 대로 구성할 수 있습니다</b><span>맨 아래 「대시보드 편집」에서 카드를 숨기거나 순서를 바꾸고, 「자주 찾는」의 「편집」에서 대표 기능 4개를 선택합니다. 기록은 그대로 유지됩니다.</span><div><button type="button" data-gde-ok="1">확인</button><button type="button" class="pri" data-gde-open="1">지금 편집</button></div>';
    var anchor = slot.closest('#view > *') || slot; anchor.parentNode.insertBefore(d, anchor.nextSibling);
  }
  function editor() {
    var b = box(); if (!b) return; var c = cfg(), L = cards(b), keys = L.map(function (o) { return o.k; });
    var ord = c.order.filter(function (k) { return keys.indexOf(k) >= 0; }); keys.forEach(function (k) { if (ord.indexOf(k) < 0) ord.push(k); });
    var hid = c.hide.slice();
    var old = document.getElementById('gde-ed'); if (old) old.remove();
    var w = document.createElement('div'); w.id = 'gde-ed'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', home() ? '홈 편집' : '대시보드 편집');
    function draw() {
      w.innerHTML = '<div class="gde-bg" data-gde-x="1"></div><div class="gde-card"><div class="gde-h"><b>' + (home() ? '홈 편집' : '대시보드 편집') + '</b><button type="button" class="gde-x" data-gde-x="1" aria-label="닫기">✕</button></div>'
        + '<p class="gde-s">줄을 꾹 누른 채 위아래로 옮겨 순서를 바꿉니다. 카드를 숨겨도 기록은 그대로이며, 이 기기에 저장됩니다.</p><div class="gde-list">'
        + ord.map(function (k, i) { var on = hid.indexOf(k) < 0;
          return '<div class="gde-row' + (on ? '' : ' off') + '" data-gk="' + esc(k) + '"><button type="button" class="gde-sw" role="switch" aria-checked="' + on + '" data-gde-tg="' + esc(k) + '" aria-label="' + esc(k) + (on ? ' 숨기기' : ' 보이기') + '"><i></i></button><span>' + esc(k) + '</span>'
            + '<button type="button" class="gde-mv gde-sr" data-gde-up="' + i + '" aria-label="' + esc(k) + ' 위로"' + (i ? '' : ' disabled') + '>▲</button><button type="button" class="gde-mv gde-sr" data-gde-dn="' + i + '" aria-label="' + esc(k) + ' 아래로"' + (i < ord.length - 1 ? '' : ' disabled') + '>▼</button>'
            + '<span class="gde-grip" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 8h14M5 12h14M5 16h14"/></svg></span></div>'; }).join('')
        + '</div><div class="gde-f"><button type="button" class="gde-r" data-gde-reset="1">처음 구성으로</button><button type="button" class="gde-ok" data-gde-save="1">저장</button></div></div>';
    }
    w.addEventListener('click', function (e) {
      var t = e.target.closest && e.target.closest('button,[data-gde-x]'); if (!t) return;
      if (t.hasAttribute('data-gde-x')) { w.remove(); return; }
      if (t.hasAttribute('data-gde-reset')) { save(null); w.remove(); restore(); return; }
      if (t.hasAttribute('data-gde-save')) { save({ order: ord, hide: hid }); w.remove(); restore(); return; }
      if (t.hasAttribute('data-gde-tg')) { var k = t.getAttribute('data-gde-tg'), i = hid.indexOf(k); if (i >= 0) hid.splice(i, 1); else hid.push(k); draw(); return; }
      var u = t.getAttribute('data-gde-up'), d = t.getAttribute('data-gde-dn');
      if (u != null) { var a = +u; if (a > 0) { var x = ord[a - 1]; ord[a - 1] = ord[a]; ord[a] = x; } draw(); return; }
      if (d != null) { var z = +d; if (z < ord.length - 1) { var y = ord[z + 1]; ord[z + 1] = ord[z]; ord[z] = y; } draw(); return; }
    });
    /* 꾹 눌러 위아래로 옮기기(2026-11-25 대표 「화살표 대신 꾹 눌러서 위아래 배치」) — 화살표는 화면 읽기 · 키보드용으로 숨겨 둠 */
    var D = null, T = null, sx = 0, sy = 0, eat = false;
    function rws() { return [].slice.call(w.querySelectorAll('.gde-list > .gde-row')); }
    function dEnd(ok) { clearTimeout(T); T = null; if (!D) return; var d = D; D = null; d.row.classList.remove('gde-drag'); d.row.style.transform = ''; if (ok) { ord = rws().map(function (r) { return r.getAttribute('data-gk'); }); } draw(); }
    w.addEventListener('pointerdown', function (e) {
      var row = e.target.closest && e.target.closest('.gde-row'); if (!row || e.button > 0 || e.target.closest('.gde-sw')) return;
      sx = e.clientX; sy = e.clientY; clearTimeout(T);
      T = setTimeout(function () { D = { row: row, y0: sy }; row.classList.add('gde-drag'); eat = true; try { navigator.vibrate && navigator.vibrate(12); } catch (x) {} }, e.target.closest('.gde-grip') ? 120 : 350);
    });
    w.addEventListener('pointermove', function (e) {
      if (T && !D && (Math.abs(e.clientX - sx) > 8 || Math.abs(e.clientY - sy) > 8)) { clearTimeout(T); T = null; return; }
      if (!D) return; e.preventDefault();
      var R = rws(), i = R.indexOf(D.row), L = D.row.parentNode; D.row.style.transform = 'translateY(' + (e.clientY - D.y0) + 'px)';
      var r = D.row.getBoundingClientRect(), mid = r.top + r.height / 2, pv = R[i - 1], nx = R[i + 1];
      if (pv) { var pr = pv.getBoundingClientRect(); if (mid < pr.top + pr.height / 2) { L.insertBefore(D.row, pv); D.y0 -= pr.height; } }
      if (nx) { var nr = nx.getBoundingClientRect(); if (mid > nr.top + nr.height / 2) { L.insertBefore(nx, D.row); D.y0 += nr.height; } }
      D.row.style.transform = 'translateY(' + (e.clientY - D.y0) + 'px)';
    });
    w.addEventListener('touchmove', function (e) { if (D) e.preventDefault(); }, { passive: false });
    w.addEventListener('pointerup', function () { if (T && !D) { clearTimeout(T); T = null; } dEnd(true); if (eat) setTimeout(function () { eat = false; }, 80); });
    w.addEventListener('pointercancel', function () { dEnd(false); });
    w.addEventListener('contextmenu', function (e) { if (e.target.closest && e.target.closest('.gde-row')) e.preventDefault(); });
    w.addEventListener('click', function (e) { if (eat) { eat = false; e.preventDefault(); e.stopPropagation(); } }, true);
    draw(); document.body.appendChild(w);
  }
  /* 저장 · 되돌리기 뒤: 서비스가 다시 그리게 하고(순서를 처음부터), 그 뒤 적용 */
  function restore() {
    var f = document.getElementById('gde-foot'); if (f) f.remove();
    try {
      if (home() && window.DS_LEDGER_RERENDER) window.DS_LEDGER_RERENDER();
      else if (SVC === 'pet' && typeof window.render === 'function') window.render();
      else { var q = SVC === 'ledger' ? (document.querySelector('#tabs:not([hidden]) [data-tab="dash"]') || document.querySelector('.spmode [data-sp].on, .spmode [aria-selected="true"]')) : document.querySelector('#tabs [data-tab="dash"]'); if (q) q.click(); }
    } catch (e) {}
    var b = box(); if (b) [].forEach.call(b.querySelectorAll('[data-gde-hidden]'), function (el) { el.removeAttribute('data-gde-hidden'); el.style.display = ''; });
    setTimeout(apply, 30);
  }
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest && e.target.closest('[data-gde-open],[data-gde-ok]'); if (!t) return;
    ls(INTRO, '1'); var n = document.getElementById('gde-intro'); if (n) n.remove();
    if (t.hasAttribute('data-gde-open')) editor();
  }, true);
  var tmr = 0;
  function sched() { clearTimeout(tmr); tmr = setTimeout(apply, 60); }
  function start() { var b = box(); if (!b) return setTimeout(start, 400); new MutationObserver(function (m) { if (busy) return; if (m.some(function (r) { return r.target === b || r.target === document.body; })) sched(); }).observe(b, { childList: true }); sched(); setInterval(function () { if (!document.getElementById('gde-foot') && isDash()) apply(); }, 1500); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  window.DS_DASHEDIT = { apply: apply, editor: editor, cfg: cfg, restore: restore, labels: function () { var b = box(); return b ? cards(b).map(function (o) { return o.k; }) : []; } };
})();
