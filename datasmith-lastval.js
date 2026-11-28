/* 새 기록 창을 최근에 입력한 값으로 채우기(2026-11-27 대표 「새롭게 기록하려고 하면 다 다시 입력해야 한다 — 최근에 입력한 값으로 다 설정되게」)
   · 가계부 · 반려동물 · 육아 · 부모님의 「새 기록」 창이 열리면, 같은 창에서 마지막으로 저장한 값을 빈 칸에 넣어 둡니다.
     넣는 것: 이름(사료 · 약 · 끼니 등) · 양 · 시간(분) · 분류 · 고르는 칸(select) · 고르는 단추(한 묶음에서 하나 고르는 것).
     넣지 않는 것: 날짜 · 시각(늘 지금), 메모 · 일기 같은 긴 글, 가계부 금액(매번 다름).
     건강 수치(혈압 · 혈당 · 체온 · 체중 · 맥박)는 값을 넣지 않고 칸 안에 흐리게 「최근 128/82」처럼만 보여 줍니다(그대로 저장되는 실수를 막음).
   · 고치기 창(이미 있는 기록)과, 한 줄 기록 · 말로 기록이 칸을 채운 창은 건드리지 않습니다(이용자가 말한 값이 먼저).
   · 채운 칸은 색 테두리로 표시하고, 창 맨 위 한 줄 「최근에 입력한 값으로 채웠습니다 · 비우기」로 한 번에 되돌릴 수 있습니다. 저장은 지금처럼 이용자가 누릅니다.
   · 값은 이 기기에만, 계정마다 따로 둡니다(localStorage ds.last.v1.<계정>, 창 30개까지). 서버로 보내지 않습니다. */
(function () {
  'use strict';
  if (window.DS_LASTVAL) return;
  var SVC = (/\/(ledger|pet|baby|senior)(\/|$)/.exec(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '').replace(/^\/care\//, '/')) || [])[1] || '';
  if (!SVC) return;
  function uid() { try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (/^sb-.*-auth-token$/.test(k)) { var o = JSON.parse(localStorage.getItem(k) || 'null'); return (o && o.user && o.user.id) || ''; } } } catch (e) {} return ''; }
  function KEY() { return 'ds.last.v1.' + (uid() || 'x'); }
  function load() { try { return JSON.parse(localStorage.getItem(KEY()) || '{}') || {}; } catch (e) { return {}; } }
  function store(o) { try { var ks = Object.keys(o).sort(function (a, b) { return (o[b].at || 0) - (o[a].at || 0); }); ks.slice(30).forEach(function (k) { delete o[k]; }); localStorage.setItem(KEY(), JSON.stringify(o)); } catch (e) {} }
  var qaAt = 0;   /* 한 줄 기록 · 말로 기록이 막 칸을 채운 창은 건드리지 않음 */
  document.addEventListener('submit', function (e) { if (e.target && e.target.id === 'ds-qa') qaAt = Date.now(); }, true);
  /* 다른 화면에서 넘어온 한 줄(ds.qa · ds.qa.cmd)이 있으면 화면이 느리게 떠도 20초 동안은 채우지 않음 */
  try { if (localStorage.getItem('ds.qa') || localStorage.getItem('ds.qa.cmd')) qaAt = Date.now() + 14000; } catch (e) {}
  /* 한 줄 읽기가 창을 채우는 길(넘겨받기 · 가계부 한 줄 · 화면 안 명령)이 불릴 때도 표시 — 시각이 아니라 실제로 불렸는지로 막음 */
  function wrap(n) { var f = window[n]; if (typeof f !== 'function' || f.__dsLv) return; var g = function () { window.__dsQaAt = Date.now(); return f.apply(this, arguments); }; g.__dsLv = 1; try { window[n] = g; } catch (e) {} }
  function wrapAll() { ['DS_FAB_HANDOFF', 'DS_LEDGER_QA', 'DS_LOCAL_CMD'].forEach(wrap); }

  function dlg() {
    var w = document.getElementById('sheetWrap'), sh = document.getElementById('sheet');
    if (w && !w.hidden && sh && sh.children.length) return sh;
    var m = document.getElementById('modal'); if (m && m.classList.contains('on')) return document.getElementById('modalIn') || m;
    if (sh && /\bon\b/.test(sh.className) && sh.children.length) return document.getElementById('sheetIn') || sh;
    return null;
  }
  function head(box) {
    var h = box.querySelector('.sh-h b, .sheet-head .t, .m-head h3, h3, .sh-h'); if (!h) return '';
    var t = ''; [].forEach.call(h.childNodes, function (n) { if (n.nodeType === 3) t += n.textContent; }); if (!t.trim()) t = h.textContent;   /* 제목 글자만(옆에 붙은 날짜 · 요일 딱지 빼고) */
    return String(t || '').replace(/[?？\d,.:]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/\s[월화수목금토일]$/, '').slice(0, 30);
  }
  function vis(el) { return !!(el && (el.offsetWidth || el.offsetHeight || el.getClientRects().length)); }
  function isEdit(box, h) {
    if (/수정|고치|편집|상세|보기/.test(h)) return true;
    var ed = box.querySelector('#ql-edit, input[type=hidden][id$="Edit"], input[type=hidden][id$="-edit"]'); if (ed && ed.value) return true;
    return [].some.call(box.querySelectorAll('button'), function (b) { return vis(b) && /삭제/.test(b.textContent); });
  }
  var SKIP_ID = /date|day|time|when|Dt$|memo|note|desc|diary|text|title|body|search|photo|file|ds-qa/i;
  var HEALTH = /혈압|수축|이완|혈당|체온|체중|몸무게|맥박|키|신장|머리|둘레|bp|sys|dia|sugar|glu|temp|kg|wt|height|head|cm/i;
  function kind(el, box) {
    if (!el.id || el.type === 'hidden' || el.type === 'file' || el.type === 'checkbox' || el.type === 'radio' || el.type === 'date' || el.type === 'time' || el.type === 'datetime-local') return '';
    if (el.tagName === 'TEXTAREA' || SKIP_ID.test(el.id)) return '';
    var lb = ''; try { var l = box.querySelector('label[for="' + el.id + '"]'); lb = (l ? l.textContent : '') || el.getAttribute('aria-label') || el.getAttribute('placeholder') || ''; var f = el.closest('.fld, .fm, .field'); if (f) { var x = f.querySelector('.lbl, label'); if (x) lb += ' ' + x.textContent; } } catch (e) {}
    if (/메모|일기|내용|제목|설명|계획|공간|가계부에|어디에|함께|연결/.test(lb)) return '';
    if (/Plan|proj|Sp$|space|link|share|^fTo|bkto|Pay$|pm/i.test(el.id)) return '';   /* 어디에 잇는지 고르는 칸(계획 · 공간 · 결제 수단)은 그 화면이 따로 기억하거나 매번 고름 */
    if (HEALTH.test(el.id) || HEALTH.test(lb)) return 'hint';
    if (SVC === 'ledger' && (/^fAmt$|Amt|amount|price|won/i.test(el.id) || /금액|원$/.test(lb))) return '';
    return 'val';
  }
  function groups(box) {   /* 한 묶음에서 하나만 고르는 단추(켜진 것이 딱 하나인 묶음) */
    var out = [];
    [].forEach.call(box.querySelectorAll('.seg, [role=radiogroup], .chips, .quick-chips, .sf-seg, .bb-seg, .segs, #ql-seg'), function (g, gi) {
      var fl = g.closest('.fld, .field, .fm'); if (fl && fl.querySelector('select')) return;   /* 고르는 칸(select)을 그림 단추로 보여 주는 묶음은 select 로만 다룸 */
      var bs = [].filter.call(g.querySelectorAll('button'), vis); if (bs.length < 2 || bs.length > 12) return;
      if (bs.some(function (b) { return b.hasAttribute('data-bkto') || b.hasAttribute('data-pay') || b.hasAttribute('data-pmpick') || b.hasAttribute('data-ckind') || b.hasAttribute('data-sp') || b.hasAttribute('data-space'); })) return;   /* 공간 · 결제 수단은 가계부가 따로 기억 */
      var on = bs.filter(function (b) { return b.classList.contains('on') || b.getAttribute('aria-pressed') === 'true' || b.getAttribute('aria-checked') === 'true'; });
      if (on.length !== 1) return;
      out.push({ g: g, gi: gi, bs: bs, on: on[0] });
    });
    return out;
  }
  function gid(x) { return x.g.id || x.g.getAttribute('data-k') || ('g' + x.gi); }
  function bid(b) { return b.getAttribute('data-v') || b.getAttribute('data-k') || String(b.textContent || '').trim().slice(0, 16); }

  /* 저장할 때 적어 두기 */
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest && e.target.closest('button'); if (!b) return;
    var box = dlg(); if (!box || !box.contains(b)) return;
    var t = String(b.textContent || '').replace(/\s+/g, ' ').trim();
    if (!(b.hasAttribute('data-save') || /^save|^save-/.test(b.getAttribute('data-act') || '') || /^(?:✓\s*)?(?:저장|등록|기록|기록하기|저장하기|이대로 저장|그래도 저장|추가|넣기)$/.test(t))) return;
    if (/삭제/.test(t)) return;
    var h = head(box); if (!h || isEdit(box, h)) return;
    var rec = { at: Date.now(), v: {}, h: {}, g: {} };
    [].forEach.call(box.querySelectorAll('input, select'), function (el) {
      if (!vis(el) && el.tagName !== 'SELECT') return; var k = kind(el, box); if (!k) return;   /* 고르는 칸(select)은 그림 단추로 바뀌어 숨어 있어도 씀 */
      var v = el.tagName === 'SELECT' ? el.value : String(el.value || '').trim(); if (!v || v.length > 60) return;
      if (k === 'hint') rec.h[el.id] = v; else rec.v[el.id] = v;
    });
    groups(box).forEach(function (x) { rec.g[gid(x)] = bid(x.on); });
    if (!Object.keys(rec.v).length && !Object.keys(rec.h).length && !Object.keys(rec.g).length) return;
    var all = load(); all[SVC + '|' + h] = rec; store(all);
  }, true);

  /* 새 창이 열리면 채우기 */
  var lastBox = null, lastSig = '';
  function setV(el, v) { el.value = v; try { el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) {} }
  function fill(box) {
    var h = head(box); if (!h || isEdit(box, h)) return;
    var rec = load()[SVC + '|' + h]; if (!rec) return;
    var n = 0, filled = [];
    Object.keys(rec.v || {}).forEach(function (id) {
      var el = box.querySelector('#' + CSS.escape(id)); if (!el || (!vis(el) && el.tagName !== 'SELECT') || kind(el, box) !== 'val') return;
      if (el.tagName === 'SELECT') { if (![].some.call(el.options, function (o) { return o.value === rec.v[id]; })) return; if (el.value === rec.v[id]) return;
        var d0 = [].filter.call(el.options, function (o) { return o.defaultSelected; })[0] || el.options[0]; if (d0 && el.value !== d0.value) return;   /* 창을 연 쪽이 미리 골라 둔 값(계획에서 연 창의 종류 등)은 그대로 */
        var sx = el.nextElementSibling && el.nextElementSibling.classList.contains('segx') ? el.nextElementSibling.querySelector('[data-v="' + String(rec.v[id]).replace(/"/g, '') + '"]') : null;   /* 가계부의 그림 단추(segx)는 단추를 눌러 함께 맞춤 */
        if (sx) sx.click(); else setV(el, rec.v[id]); }
      else { if (String(el.value || '').trim()) return; setV(el, rec.v[id]); }
      el.classList.add('ds-lastv'); filled.push(el); n++;
    });
    Object.keys(rec.h || {}).forEach(function (id) { var el = box.querySelector('#' + CSS.escape(id)); if (!el || String(el.value || '').trim()) return; if (!el.getAttribute('data-ph0')) el.setAttribute('data-ph0', el.getAttribute('placeholder') || ''); el.setAttribute('placeholder', '최근 ' + rec.h[id]); });
    var gs = groups(box);
    Object.keys(rec.g || {}).forEach(function (k) {
      var x = gs.filter(function (y) { return gid(y) === k; })[0]; if (!x) return;
      if (bid(x.on) === rec.g[k]) return;
      if (x.bs.indexOf(x.on) !== 0) return;   /* 창을 연 쪽이 다른 것을 골라 두었으면(첫 단추가 아니면) 그대로 */
      var b = x.bs.filter(function (y) { return bid(y) === rec.g[k]; })[0]; if (!b) return;
      b.click(); n++;
    });
    if (!n) return;
    var bar = document.createElement('div'); bar.className = 'ds-lastbar'; bar.setAttribute('role', 'note');
    bar.innerHTML = '<span>최근에 입력한 값으로 채웠습니다</span><button type="button">비우기</button>';
    bar.querySelector('button').addEventListener('click', function () { filled.forEach(function (el) { if (el.tagName !== 'SELECT') setV(el, ''); el.classList.remove('ds-lastv'); }); bar.remove(); });
    var hd = box.querySelector('.sh-h, .sheet-head, .m-head'); if (hd && hd.parentNode) hd.parentNode.insertBefore(bar, hd.nextSibling); else box.insertBefore(bar, box.firstChild);
  }
  function css() {
    if (document.getElementById('ds-lastval-css')) return;
    var s = document.createElement('style'); s.id = 'ds-lastval-css';
    s.textContent = '.ds-lastv{box-shadow:inset 0 0 0 2px var(--u-soft2,rgba(168,67,47,.28))!important}'
      + '.ds-lastbar{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:2px 0 10px;padding:8px 12px;border-radius:12px;background:var(--u-soft,rgba(168,67,47,.08));color:var(--u-ink,#1F1B16);font-size:13px;font-weight:600}'
      + '.ds-lastbar button{border:0;background:transparent;color:var(--u-acc,#A8432F);font:inherit;font-weight:800;padding:4px 2px;cursor:pointer}';
    document.head.appendChild(s);
  }
  function tick() {
    wrapAll();
    var box = dlg();
    if (!box) { lastBox = null; lastSig = ''; return; }
    var sig = head(box) + '|' + box.childElementCount;
    if (box === lastBox && sig === lastSig) return;
    var fresh = box !== lastBox || head(box) !== lastSig.split('|')[0];
    lastBox = box; lastSig = sig;
    if (!fresh || Date.now() - Math.max(qaAt, window.__dsQaAt || 0) < 6000 || box.querySelector('.ds-lastbar')) return;
    css(); setTimeout(function () { if (dlg() === box && !box.querySelector('.ds-lastbar') && Date.now() - Math.max(qaAt, window.__dsQaAt || 0) >= 6000) try { fill(box); } catch (e) {} }, 120);
  }
  setInterval(tick, 250);
  window.DS_LASTVAL = { fill: function () { var b = dlg(); if (b) fill(b); } };
})();
