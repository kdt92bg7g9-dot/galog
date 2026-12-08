/* 한 화면 대시보드(2026-12-02 대표 「스크롤 없이 한 화면 · 자주 쓰는 기능은 엄지가 닿는 아래쪽 · 터치 3번 안에 기록 완료」)
   가계부 · 반려동물 · 영유아의 「대시보드」 탭과 가족 홈에만 적용합니다(기록 · 통계 · 설정 탭은 그대로).
   · 숨기기 · 자리 바꾸기만 합니다 — 기록 · 저장 · 서버 · 계산은 건드리지 않습니다(DESIGN-RULES 9). 모양은 galog-onescreen.css.
   · 하는 일: ① 지금 대시보드인지 표시(body[data-one]) ② 화면 높이에 맞춘 틀(--one-h) ③ 「기록 더 보기」에 숨어 있던 단추 가운데 자주 누른 넷을 아래 줄로
     ④ 위젯 칸이 여섯을 넘으면 「더 보기」 한 칸으로 ⑤ 칸을 누르면 그 내용이 아래에서 올라오는 창으로(닫기 · 바깥 누르기 · Esc)
     ⑥ 반려동물 「약 기록」은 화면을 옮기지 않고 창으로 ⑦ 그래도 넘치면 단계적으로 더 줄임(body[data-one-fit]).
   · 끄기: localStorage ds.one.off = '1' (예전 대시보드 그대로). 틀 안(보이지 않는 틀)에서는 돌지 않습니다. */
(function () {
  'use strict';
  if (window.DS_ONE || window.top !== window) return;
  var D = document, P = location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '').replace(/^\/care\//, '/').replace(/^\/home\//, '/ledger/');
  var SVC = /^\/ledger\//.test(P) ? 'ledger' : /^\/pet\//.test(P) ? 'pet' : /^\/baby\//.test(P) ? 'baby' : '';
  var OFF = false; try { OFF = localStorage.getItem('ds.one.off') === '1'; } catch (e) {}
  window.DS_ONE = { on: !OFF && !!SVC, sync: function () {}, close: function () {} };
  if (!SVC || OFF) return;
  var MAXT = 6, busy = false, tmr = 0, inT = 0;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function view() { return D.getElementById('view'); }
  function mode() {
    try {
      /* 2026-12-03 대표 「PC랑 패드 버전도 모바일이랑 레이아웃은 동일하게 · PC는 스크롤을 엄청 해야 함」: 폭 제한(760)을 없앰 — 넓은 화면에서도 같은 한 화면 배치(가운데 한 줄 폭) */
      if (D.documentElement.hasAttribute('data-ds-tour') || D.getElementById('ds-tr')) return '';   /* ? 안내가 화면의 칸 · 단추를 짚는 동안은 예전 배치(모든 칸이 펼쳐진 채로 찾을 수 있게) — 끝나면 다시 한 화면 */   /* 넓은 화면(태블릿 가로 · PC)은 예전 배치 그대로 */
      if (SVC === 'ledger') { var lv = D.body.getAttribute('data-lview') || ''; return lv === 'dash' ? 'ledger' : lv === 'glance' ? 'home' : ''; }
      var b = D.querySelector('#tabs [data-tab].on, #ds-tabs [role=tab][aria-selected=true], #ds-tabs .on'); if (!b) return '';
      var t = b.getAttribute('data-tab') || b.getAttribute('data-t') || ''; if (!(t === 'dash' || t === 'today')) return '';
      if (SVC === 'pet' && !D.querySelector('#view .sf-do')) return '';   /* 대시보드 탭이어도 기록 단추 줄이 없는 화면(프로필 만들기 등)은 그대로 */
      if (SVC === 'baby' && !D.querySelector('#view .bb-quick')) return '';
      return SVC;
    } catch (e) { return ''; }
  }
  /* 화면 틀 높이: 머리줄 아래부터 하단바 위까지 */
  function frame(v) {
    var bar = D.querySelector('#tabs:not([hidden]), #ds-tabs:not([hidden])'), bh = bar ? bar.getBoundingClientRect().height : 67;
    var top = v.getBoundingClientRect().top + (window.scrollY || 0);
    var h = Math.max(260, Math.round(innerHeight - top - bh - 8));
    v.style.setProperty('--one-h', h + 'px');
    pad(v, bh);
    for (var a = v.parentElement; a && a !== D.body; a = a.parentElement) if (!a.classList.contains('one-anc')) a.classList.add('one-anc');   /* 화면 아래 남는 여백을 없앰 — 대시보드가 한 화면에서 끝나게 */
  }
  /* 화면 아래에 있던 안내 글(저작권 · 진단을 대신하지 않음 · 저장 위치)은 지우지 않고 「안내」 한 줄로 — 누르면 같은 글을 창으로 보여 줌. 기록 · 통계 · 설정 탭에서는 예전 자리 그대로 */
  var NOTES = '#ds-svc-note, #bbLocal, #ds-copy';
  function note(v) {
    var has = D.body.getAttribute('data-one') !== 'home' && D.querySelector(NOTES) && v.querySelector('.gq-all'), b = D.getElementById('one-note');
    if (!has) { if (b) b.remove(); return; }
    function place() { var q = v.querySelector('.gq-all'); if (!q) return; var r = q.getBoundingClientRect(), l = Math.round(r.right + 2) + 'px', t = Math.round(r.top + (window.scrollY || 0)) + 'px', h = Math.round(r.height) + 'px';
      if (b.style.left !== l) b.style.left = l; if (b.style.top !== t) b.style.top = t; if (b.style.height !== h) b.style.height = h; }
    if (b) { place(); return; }
    b = D.createElement('button'); b.type = 'button'; b.id = 'one-note'; b.setAttribute('data-one-note', '1'); b.setAttribute('data-no-help', '1'); b.setAttribute('aria-haspopup', 'dialog');
    b.textContent = '안내'; D.body.appendChild(b); place();
  }
  function noteSheet() {
    var old = D.getElementById('one-more'); if (old) old.remove();
    var L = [].filter.call(D.querySelectorAll(NOTES), function (n) { return (n.textContent || '').trim(); }); if (!L.length) return;
    var w = D.createElement('div'); w.id = 'one-more'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', '안내');
    w.innerHTML = '<div class="bx"><div class="one-sh"><b>안내</b><button type="button" class="one-shx" data-one-mx="1" aria-label="닫기">✕</button></div>'
      + L.map(function (n) { return '<div class="one-nt">' + n.innerHTML + '</div>'; }).join('') + '</div>';
    w.addEventListener('click', function (e) { if (e.target === w || (e.target.closest && e.target.closest('[data-one-mx]'))) w.remove(); });
    D.body.appendChild(w);
  }
  /* 본문 아래 여백: 대시보드 끝 + 하단바 = 화면 높이 가 되게(내용이 조금 넘치면 하단바 높이만 남김 — 가려지지 않게) */
  function pad(v, bh) {
    if (bh == null) { var bar = D.querySelector('#tabs:not([hidden]), #ds-tabs:not([hidden])'); bh = bar ? bar.getBoundingClientRect().height : 67; }
    var bot = v.getBoundingClientRect().bottom + (window.scrollY || 0), pb = Math.max(Math.round(bh), Math.floor(innerHeight - bot)) + 'px';
    if (D.body.style.getPropertyValue('padding-bottom') !== pb) D.body.style.setProperty('padding-bottom', pb, 'important');
  }
  function unframe() { D.body.style.removeProperty('padding-bottom'); [].forEach.call(D.querySelectorAll('.one-anc'), function (a) { a.classList.remove('one-anc'); }); var b = D.getElementById('one-note'); if (b) b.remove(); }
  /* 자주 누른 넷을 아래 줄로: 「기록 더 보기」에 숨겨 둔 단추(.gq-hide)는 원래 화면에 있던 진짜 단추 — 보이게만 함 */
  function chips(v) {
    var h = v.querySelector('.gq-hide'); if (!h) return;
    if (h.hasAttribute('hidden')) h.removeAttribute('hidden');
    if (!h.hasAttribute('data-no-help')) h.setAttribute('data-no-help', '1');   /* 작은 글자 단추 줄에는 ? 를 달지 않음(큰 단추 · 「기록 더 보기」 창에 그대로) */
    h.removeAttribute('aria-hidden'); h.setAttribute('role', 'group'); h.setAttribute('aria-label', '자주 쓰는 다른 기록');
    var n = 0; [].forEach.call(h.children, function (b) { var real = b.tagName === 'BUTTON' && !b.classList.contains('ds-chi') && !b.hasAttribute('data-chi'), on = real && n < 4; if (on) n++;
      if (b.classList.contains('one-chip') !== on) b.classList.toggle('one-chip', on); if (on) { if (b.getAttribute('tabindex') === '-1') b.removeAttribute('tabindex'); } else if (real && b.getAttribute('tabindex') !== '-1') b.setAttribute('tabindex', '-1'); });
  }
  /* 위젯 칸이 여섯을 넘으면 여섯째 자리에 「더 보기」 */
  function tiles(v) {
    [].forEach.call(v.querySelectorAll('.ds-wg, .ds-tt'), function (g) {
      var T = [].filter.call(g.children, function (e) { return e.classList.contains('ds-w') && !e.classList.contains('one-more'); });
      var old = g.querySelector(':scope > .one-more');
      if (T.length <= MAXT) { if (old) old.remove(); T.forEach(function (t) { t.classList.remove('one-x'); }); return; }
      T.forEach(function (t, i) { t.classList.toggle('one-x', i >= MAXT - 1); });
      var n = T.length - (MAXT - 1);
      if (!old) { old = D.createElement('button'); old.type = 'button'; old.className = 'ds-w one-more'; old.setAttribute('data-one-more', '1'); old.setAttribute('data-no-report', '1'); g.insertBefore(old, T[MAXT - 1]); }
      var lab = '<span class="h"><b>더 보기</b><span class="go" aria-hidden="true">›</span></span><span class="v">+' + n + '</span>';
      if (old._n !== n) { old.innerHTML = lab; old._n = n; old.setAttribute('aria-label', '다른 칸 ' + n + '개 더 보기'); }
    });
  }
  /* 칸 내용 = 아래에서 올라오는 창. 서비스가 그린 내용(.ds-wo · .ds-tgo · .gl-wopen)을 옮기지 않고 모양만 창으로 — 닫기는 그 칸을 다시 누르는 것과 같음 */
  var OPENQ = '.ds-wg > .ds-wo, .ds-tt > .ds-tgo:not([hidden]), .gl-wopen';
  function openEl(v) { var L = v.querySelectorAll(OPENQ); for (var i = 0; i < L.length; i++) { if (L[i].getClientRects().length || getComputedStyle(L[i]).display !== 'none') return L[i]; } return null; }
  function titleOf(o) {
    var k = o.getAttribute('data-for') || o.getAttribute('data-tt-for') || '', g = o.parentNode, b = null;
    if (o.classList.contains('ds-wo')) b = g.querySelector('.ds-w[data-wg="' + k.replace(/"/g, '') + '"]');
    else if (o.classList.contains('ds-tgo')) b = [].filter.call(g.querySelectorAll('.ds-w[data-tt]'), function (x) { return x.getAttribute('data-tt') === k; })[0];
    else b = D.querySelector('#view [data-glw="' + k.replace(/"/g, '') + '"]');
    var t = b ? (b.getAttribute('data-fold-label') || (b.querySelector('.h b, b') || {}).textContent || '') : '';
    if (!t) t = { todo: '해야 할 일', cal: '캘린더', up: '다가오는 일', health: '건강 수첩', fam: '우리 가족' }[k] || '';
    return { btn: b, t: String(t || k).replace(/\s*[›⌃]\s*$/, '').trim() };
  }
  function sheet(v) {
    var o = openEl(v), bg = D.getElementById('one-bg');
    if (!o) { if (bg) bg.remove(); D.body.removeAttribute('data-one-open'); return; }
    if (!o.querySelector(':scope > .one-sh')) {
      var T = titleOf(o), h = D.createElement('div'); h.className = 'one-sh'; h.setAttribute('data-no-help', '1');
      h.innerHTML = '<b>' + esc(T.t) + '</b><button type="button" class="one-shx" data-one-x="1" aria-label="닫기">✕</button>';
      o.insertBefore(h, o.firstChild); o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', T.t);
      try { o.scrollTop = 0; } catch (e) {}
    }
    /* 어두운 바탕은 창과 같은 묶음 안, 창 바로 앞에(겹침 순서가 같은 층이라 창이 늘 위) */
    if (bg && bg.nextElementSibling !== o) { bg.remove(); bg = null; }
    if (!bg) { bg = D.createElement('div'); bg.id = 'one-bg'; bg.setAttribute('data-one-x', '1'); bg.setAttribute('data-no-tile', '1'); bg.setAttribute('data-tt-left', '1'); bg.setAttribute('aria-hidden', 'true'); o.parentNode.insertBefore(bg, o); }
    D.body.setAttribute('data-one-open', '1');
  }
  function close() {
    var v = view(), o = v && openEl(v); if (!o) return false;
    var T = titleOf(o);
    if (T.btn) { T.btn.click(); return true; }
    return false;
  }
  /* 「더 보기」 창: 숨긴 칸 목록 — 누르면 그 칸을 엶 */
  function moreSheet(g) {
    var old = D.getElementById('one-more'); if (old) old.remove();
    var L = [].filter.call(g.querySelectorAll(':scope > .ds-w.one-x'), function () { return true; }); if (!L.length) return;
    var w = D.createElement('div'); w.id = 'one-more'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', '다른 칸');
    w.innerHTML = '<div class="bx"><div class="one-sh"><b>더 보기</b><button type="button" class="one-shx" data-one-mx="1" aria-label="닫기">✕</button></div>'
      + L.map(function (t, i) { var nm = (t.querySelector('.h b') || {}).textContent || '', v = (t.querySelector('.v') || {}).textContent || '', s = (t.querySelector('small') || {}).textContent || '';
        return '<button type="button" class="one-row" data-one-go="' + i + '"><span><b>' + esc(nm) + '</b>' + (s && s.trim() ? '<small>' + esc(s) + '</small>' : '') + '</span><em>' + esc(v) + '</em><i aria-hidden="true">›</i></button>'; }).join('') + '</div>';
    w.addEventListener('click', function (e) {
      var r = e.target.closest && e.target.closest('[data-one-go]');
      if (r) { var t = L[+r.getAttribute('data-one-go')]; w.remove(); if (t) t.click(); return; }
      if (e.target === w || (e.target.closest && e.target.closest('[data-one-mx]'))) w.remove();
    });
    D.body.appendChild(w);
  }
  /* 반려동물 「약 기록」: 화면을 옮기지 않고 창으로(투약 화면이 그리던 내용을 그대로 그림 — 단추 동작 · 저장은 원래 것) */
  function medsSheet() {
    var M = window.DS_PET_MEDS; if (!M || typeof M.view !== 'function') return false;
    var w = D.getElementById('one-route'); if (w) w.remove();
    w = D.createElement('div'); w.id = 'one-route'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', '약 기록');
    function draw() { var b = w.querySelector('.bd'), y = b ? b.scrollTop : 0; var h = ''; try { h = M.view(); } catch (e) { h = ''; }
      w.innerHTML = '<div class="bx"><div class="one-sh"><b>약 기록</b><button type="button" class="one-shx" data-one-rx="1" aria-label="닫기">✕</button></div><div class="bd">' + h + '</div></div>';
      var nb = w.querySelector('.bd'); if (nb) nb.scrollTop = y; }
    draw();
    w.addEventListener('click', function (e) {
      if (e.target === w || (e.target.closest && e.target.closest('[data-one-rx]'))) { w.remove(); return; }
      if (e.target.closest && e.target.closest('[data-act="route"]')) { w.remove(); return; }   /* 다른 화면으로 가는 단추는 창을 닫고 그대로 감 */
      setTimeout(function () { if (w.parentNode) draw(); }, 90); setTimeout(function () { if (w.parentNode) draw(); }, 700);
    });
    D.body.appendChild(w); return true;
  }
  /* 넘치면 단계적으로 더 줄임: 1 = 아래 줄(자주 누른 넷) 감춤 · 2 = 칸을 더 낮게 */
  function fit(v) {
    D.body.removeAttribute('data-one-fit'); D.body.removeAttribute('data-one-room');
    if (D.body.getAttribute('data-one') === 'home') {   /* 가족 홈: 남는 자리가 넉넉하면 주간 달력 · 요약 칸을 다시 보임 */
      var hbar = D.querySelector('#tabs:not([hidden])'), hbot = 0; [].forEach.call(v.children, function (c) { if (c.id === 'one-bg' || c.id === 'fh-line' || c.classList.contains('gl-wopen') || !c.getClientRects().length) return; var b = c.getBoundingClientRect().bottom; if (b > hbot) hbot = b; });
      var free = hbar && hbot ? hbar.getBoundingClientRect().top - hbot : 0;
      if (v.querySelector(':scope > #fh-line')) free = 0;   /* 가족 이야기가 아래를 채우는 가족 홈에서는 넓히지 않음 */
      if (free > 110) { D.body.setAttribute('data-one-room', '1'); if (free > 230) D.body.setAttribute('data-one-room', '2'); }
    } else {   /* 길쭉한 화면: 요약 칸과 기록 단추 사이가 많이 비면 한 줄 설명을 다시 보임 */
      var g = v.querySelector(':scope > .ds-wg, :scope > .ds-tt'), q = v.querySelector(':scope > .sf-do, :scope > .quick.gq4');
      if (g && q) { var gap = q.getBoundingClientRect().top - g.getBoundingClientRect().bottom;
        if (gap > 96) { D.body.setAttribute('data-one-room', '1'); gap = q.getBoundingClientRect().top - g.getBoundingClientRect().bottom; if (gap > 150) D.body.setAttribute('data-one-room', '2'); } }
    }
    for (var lv = 0; lv < 3; lv++) {
      if (lv) D.body.setAttribute('data-one-fit', String(lv));
      var dock = v.querySelector('.one-end') || lastFirstScreen(v); if (!dock) return;
      var bar = D.querySelector('#tabs:not([hidden]), #ds-tabs:not([hidden])'), limit = bar ? bar.getBoundingClientRect().top : innerHeight - 67;
      var bottom = dock.getBoundingClientRect().bottom + (window.scrollY || 0);
      if (bottom <= limit + 1) return;
    }
  }
  /* 가족 홈의 가족 이야기(소식 남기기 · 기록 피드): 남은 높이만큼만 차지하고 그 안에서 넘겨 봄 — 화면 전체는 내려가지 않음 */
  function hall(v) {
    var el = v.querySelector(':scope > #fh-line'); if (!el) return;
    if (D.body.getAttribute('data-one') !== 'home') { if (el.style.maxHeight) { el.style.maxHeight = ''; el.classList.remove('one-hall'); } return; }
    var bar = D.querySelector('#tabs:not([hidden])'), limit = bar ? bar.getBoundingClientRect().top : innerHeight - 67;
    var ft = v.querySelector(':scope > .gl-foot'); if (ft && ft.getClientRects().length) limit -= ft.offsetHeight + 8 + (parseFloat(getComputedStyle(ft).marginBottom) || 0);   /* 맨 아래 한 줄(해야 할 일 · 가계부 · 캘린더 · 전체 기능) 자리 */
    var h = Math.max(96, Math.floor(limit - 8 - (el.getBoundingClientRect().top + (window.scrollY || 0)))) + 'px';
    var mh = ft && ft.getClientRects().length ? h : ''; if (el.style.minHeight !== mh) el.style.minHeight = mh;   /* 맨 아래 한 줄이 늘 하단바 바로 위에 오게 */
    if (el.style.maxHeight !== h) el.style.maxHeight = h; if (!el.classList.contains('one-hall')) el.classList.add('one-hall');
  }
  function lastFirstScreen(v) { if (D.body.getAttribute('data-one') === 'home') { var L0 = v.querySelectorAll(':scope > .gl-frow, :scope > .gl-calc, :scope > .gl-stats, :scope > .gl-hero, :scope > .gl-foot'); return L0.length ? L0[L0.length - 1] : null; } var L = v.querySelectorAll('#ds-sf-bot, .gq-all, .sf-do'); return L.length ? L[L.length - 1] : null; }
  function sync() {
    if (busy) return; busy = true;
    try {
      var v = view(), m = v && v.children.length && !v.querySelector('.ds-skel') ? mode() : '';
      if (D.body.getAttribute('data-one') !== (m || null) && !(m === '' && !D.body.hasAttribute('data-one'))) {
        if (m) { D.body.setAttribute('data-one', m); D.body.classList.add('one-in'); clearTimeout(inT); inT = setTimeout(function () { D.body.classList.remove('one-in'); }, 1500); }   /* 들어올 때 한 번만 움직임(다시 그릴 때마다 되풀이하지 않게) */
        else { D.body.removeAttribute('data-one'); D.body.classList.remove('one-in'); }
      }
      if (!m) { unframe(); var bg = D.getElementById('one-bg'); if (bg) bg.remove(); D.body.removeAttribute('data-one-open'); D.body.removeAttribute('data-one-fit'); busy = false; return; }
      frame(v); chips(v); tiles(v); sheet(v); note(v);
      if (!D.body.hasAttribute('data-one-open')) fit(v); hall(v); pad(v); note(v);
    } catch (e) {}
    busy = false;
  }
  function later() { clearTimeout(tmr); tmr = setTimeout(sync, 30); }
  D.addEventListener('click', function (e) {
    var t = e.target; if (!t.closest) return;
    if (t.closest('[data-one-x]')) { e.preventDefault(); e.stopImmediatePropagation(); close(); return; }
    if (t.closest('[data-one-note]')) { e.preventDefault(); e.stopPropagation(); noteSheet(); return; }
    var mb = t.closest('[data-one-more]'); if (mb) { e.preventDefault(); e.stopPropagation(); moreSheet(mb.parentNode); return; }
    if (SVC === 'pet' && D.body.getAttribute('data-one') === 'pet') {
      var r = t.closest('#view [data-act="route"][data-v="meds"]');
      if (r && medsSheet()) { e.preventDefault(); e.stopPropagation(); try { if (window.DS_QUICK && DS_QUICK.bump && r.getAttribute('data-qu')) DS_QUICK.bump('care.quick.use', r.getAttribute('data-qu')); } catch (x) {} return; }
    }
  }, true);
  /* 반려동물 「밥·간식 기록」: 대시보드에서 열면 마지막에 준 사료 이름 · 양을 미리 채움(반응 · 메모는 채우지 않음) — 「기록하기」는 이용자가 누름.
     다른 것을 주었으면 「최근에 준 사료」에서 고르면 됨. 이름 칸에 이미 글이 있거나 고치는 중이면 건드리지 않음 */
  function prefillFood() {
    try {
      if (typeof window.logSheet !== 'function' || typeof S === 'undefined' || !S || !Array.isArray(S.logs)) return;
      var n = D.getElementById('ql-name'), ed = D.getElementById('ql-edit'); if (!n || n.value || (ed && ed.value)) return;
      var now = Date.now() + 60000, l = S.logs.filter(function (x) { return x && x.name && (x.type || '사료') === '사료' && !(new Date(x.ts) > now); }).sort(function (a, b) { return new Date(b.ts) - new Date(a.ts); })[0];
      if (!l) return;
      window.logSheet({ name: l.name, type: l.type || '사료', amount: l.amount, unit: l.unit, ingredients: l.ingredients, brand: l.brand });
    } catch (e) {}
  }
  if (SVC === 'pet') D.addEventListener('click', function (e) {
    if (D.body.getAttribute('data-one') !== 'pet') return;
    var b = e.target.closest && e.target.closest('#view [data-act="quick-add"]'); if (!b) return;
    setTimeout(prefillFood, 120);
  });
  D.addEventListener('keydown', function (e) { if (e.key !== 'Escape') return; var a = D.getElementById('one-more') || D.getElementById('one-route'); if (a) { a.remove(); return; } if (D.body.hasAttribute('data-one-open')) close(); });
  function boot() {
    try { new MutationObserver(later).observe(D.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-lview', 'aria-selected', 'class', 'hidden'] }); } catch (e) {}
    addEventListener('resize', later); addEventListener('orientationchange', later);
    sync(); setTimeout(sync, 600); setTimeout(sync, 2000);
  }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', boot); else boot();
  window.DS_ONE = { on: true, sync: sync, close: close, mode: mode };
})();
