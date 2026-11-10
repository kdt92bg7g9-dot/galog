/* DATASMITH 대시보드 드롭다운 — 한 화면에 정보가 너무 많아 보이지 않게, 대시보드의 각 항목을 눌러서 펼쳐 보게 해요.
   · 대시보드(첫 탭)에서만 동작해요. 항목 제목 줄을 누르면 분석 내용이 열리고 닫혀요. 처음에는 모두 접혀 있어요.
   · 펼침 상태는 이 기기에 기억해요(내용·데이터는 건드리지 않아요). 화면 위쪽의 「모두 펼치기」로 한 번에 열 수 있어요.
   · 경고·알림 줄은 접지 않아요. 제목 줄 안의 버튼(상세 보기 등)은 그대로 눌려요.
   · 되돌리기: global-nav.js 의 datasmith-fold.js 로더 한 줄 삭제 */
(function () {
  'use strict';
  if (window.DS_FOLD) return; window.DS_FOLD = 1;
  var m = location.pathname.match(/^\/(datasmith-(?:pet|workout|business|cnc|envelope|cv|asset))(?:\/|$)/);
  if (!m) return;
  var SVC = m[1], KEY = 'ds.fold.v1', busy = false, timer = 0, root = null, obs = null;
  var css = '.ds-fold-h{cursor:pointer;-webkit-tap-highlight-color:transparent;user-select:none;min-height:46px;align-items:center}'
    + 'h2.ds-fold-h,h3.ds-fold-h{display:flex}'
    + '.ds-fold-h::after{content:"";flex:none;width:9px;height:9px;margin:0 4px 0 10px;border-right:2px solid currentColor;border-bottom:2px solid currentColor;transform:rotate(45deg) translateY(-2px);transition:transform .2s;opacity:.55}'
    + '.ds-fold-h[aria-expanded="true"]::after{transform:rotate(-135deg) translateY(-2px)}'
    + '.ds-fold-h:focus-visible{outline:2px solid currentColor;outline-offset:2px}'
    + '.ds-fold-body[hidden]{display:none!important}'
    + '.ds-fold-bar{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:6px 0 10px;font-size:12.5px;opacity:.75}'
    + '.ds-fold-bar button{font:inherit;font-size:12.5px;min-height:34px;padding:0 12px;border-radius:999px;border:1px solid currentColor;background:none;color:inherit;cursor:pointer}';
  try { var st = document.createElement('style'); st.id = 'ds-fold-css'; st.textContent = css; document.head.appendChild(st); } catch (e) {}

  function load() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } }
  function save(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }
  function keyOf(h) { return SVC + '|' + String(h.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 24); }

  function isDash() {
    try { if (SVC === 'datasmith-pet' && typeof S !== 'undefined' && S) return S.route === 'today'; } catch (e) {}
    var t = document.querySelector('#ds-tabs [aria-selected="true"],.ds-tabs [aria-selected="true"],.tabs [aria-selected="true"],[role=tab][aria-selected="true"]');
    if (!t) return false;
    var v = String(t.getAttribute('data-v') || t.getAttribute('data-t') || '').toLowerCase();
    return v === 'dash' || v === 'dashboard' || v === 'home' || /^대시보드/.test(String(t.textContent || '').trim());
  }
  function until(h, sel) { var out = [], n = h.nextElementSibling; while (n && !n.matches(sel)) { out.push(n); n = n.nextElementSibling; } return out; }
  function build(head, nodes) {
    if (!nodes.length || head.getAttribute('data-dsf')) return false;
    var key = keyOf(head), open = !!load()[key];
    var body = document.createElement('div'); body.className = 'ds-fold-body'; body.setAttribute('data-dsf-body', '1');
    nodes[0].parentNode.insertBefore(body, nodes[0]);
    nodes.forEach(function (n) { body.appendChild(n); });
    head.setAttribute('data-dsf', key); head.classList.add('ds-fold-h');
    head.setAttribute('role', 'button'); head.setAttribute('tabindex', '0'); head.setAttribute('aria-expanded', open ? 'true' : 'false');
    body.hidden = !open;
    return true;
  }
  function process() {
    if (!root || !root.isConnected) return;
    if (!isDash()) { var b0 = root.querySelector('.ds-fold-bar'); if (b0) b0.remove(); return; }
    var made = 0;
    root.querySelectorAll('.sec-head').forEach(function (h) { if (!h.closest('.ds-fold-body') && build(h, until(h, '.sec-head'))) made++; });
    root.querySelectorAll('.card,.panel,.seccard').forEach(function (c) {
      if (c.getAttribute('data-dsf') || c.closest('.ds-fold-body') || c.closest('.modal,.sheet,.ov')) return;
      var f = c.firstElementChild; if (!f || !f.matches('h2,h3,.card-head')) return;
      var nodes = until(f, '.nope'); if (!nodes.length) return;
      if (nodes[0].matches('p,.sub,.tiny') && String(nodes[0].textContent || '').length < 90 && nodes.length > 1) nodes.shift();   // 한 줄 설명은 제목 아래에 그대로 보여요
      if (build(f, nodes)) { c.setAttribute('data-dsf', '1'); made++; }
    });
    var heads = root.querySelectorAll('.ds-fold-h');
    var bar = root.querySelector('.ds-fold-bar');
    if (heads.length >= 2 && !bar) {
      bar = document.createElement('div'); bar.className = 'ds-fold-bar';
      bar.innerHTML = '<span>항목을 눌러서 펼쳐 보세요</span><button type="button" data-dsf-all="1">모두 펼치기</button>';
      root.insertBefore(bar, root.firstElementChild);
    }
    if (bar) syncBar(bar);
  }
  function syncBar(bar) {
    var hs = root.querySelectorAll('.ds-fold-h'), all = hs.length > 0 && Array.prototype.every.call(hs, function (h) { return h.getAttribute('aria-expanded') === 'true'; });
    var b = bar.querySelector('button'); if (b) b.textContent = all ? '모두 접기' : '모두 펼치기';
  }
  function setOpen(h, open) {
    var body = h.nextElementSibling; if (!body || !body.hasAttribute('data-dsf-body')) return;
    h.setAttribute('aria-expanded', open ? 'true' : 'false'); body.hidden = !open;
    var s = load(); if (open) s[h.getAttribute('data-dsf')] = 1; else delete s[h.getAttribute('data-dsf')]; save(s);
  }
  document.addEventListener('click', function (e) {
    var t = e.target; if (!t || !t.closest) return;
    var all = t.closest('[data-dsf-all]');
    if (all && root && root.contains(all)) {
      var hs = root.querySelectorAll('.ds-fold-h'), want = !Array.prototype.every.call(hs, function (h) { return h.getAttribute('aria-expanded') === 'true'; });
      hs.forEach(function (h) { setOpen(h, want); }); syncBar(all.parentNode); return;
    }
    var h = t.closest('.ds-fold-h'); if (!h || !root || !root.contains(h)) return;
    var inner = t.closest('button,a,input,select,textarea,[data-act],[data-bh]');
    if (inner && h.contains(inner) && inner !== h) return;     // 제목 줄 안의 버튼은 원래대로 동작
    setOpen(h, h.getAttribute('aria-expanded') !== 'true');
    var bar = root.querySelector('.ds-fold-bar'); if (bar) syncBar(bar);
  });
  document.addEventListener('keydown', function (e) {
    if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.classList && e.target.classList.contains('ds-fold-h')) { e.preventDefault(); e.target.click(); }
  });
  function schedule() {
    if (busy) return; clearTimeout(timer);
    timer = setTimeout(function () { busy = true; try { process(); } catch (e) {} if (obs) obs.takeRecords(); busy = false; }, 60);
  }
  var tries = 0;
  (function find() {
    root = document.querySelector('#view') || document.querySelector('#app') || document.querySelector('main.main') || document.querySelector('main');
    if (!root && ++tries < 20) { setTimeout(find, 300); return; }
    if (!root) return;
    try { obs = new MutationObserver(schedule); obs.observe(root, { childList: true, subtree: true }); } catch (e) {}
    schedule();
  })();
})();
