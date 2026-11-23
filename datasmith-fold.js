/* 가록 대시보드 드롭다운 — 한 화면에 정보가 너무 많아 보이지 않게, 대시보드의 각 항목을 눌러서 펼쳐 보게 합니다.
   · 대시보드(첫 탭)에서만 동작합니다. 항목 제목 줄을 누르면 분석 내용이 열리고 닫힙니다. 처음에는 모두 접혀 있습니다.
   · 펼침 상태는 이 기기에 기억해요(내용·데이터는 건드리지 않습니다). 화면 위쪽의 「모두 펼치기」로 한 번에 열 수 있습니다.
   · 경고·알림 줄은 접지 않습니다. 제목 줄 안의 버튼(상세 보기 등)은 그대로 눌립니다.
   · 되돌리기: global-nav.js 의 datasmith-fold.js 로더 한 줄 삭제 */
(function () {
  'use strict';
  if (window.DS_FOLD) return; window.DS_FOLD = 1;
  var m = location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '').match(/^\/(pet|workout|business|envelope|cv|asset)(?:\/|$)/);   /* 주소에서 datasmith- 를 뗐습니다. 기기에 저장해 둔 이름(datasmith-pet 등)은 그대로 씁니다 */
  if (!m) return;
  var SVC = 'datasmith-' + m[1], KEY = 'ds.fold.v1', busy = false, timer = 0, root = null, obs = null;
  var css = '.ds-fold-h{cursor:pointer;-webkit-tap-highlight-color:transparent;user-select:none;min-height:46px;align-items:center}'
    + 'h2.ds-fold-h,h3.ds-fold-h{display:flex}'
    + '.ds-fold-h::after{content:"";flex:none;width:9px;height:9px;margin:0 4px 0 10px;border-right:2px solid currentColor;border-bottom:2px solid currentColor;transform:rotate(45deg) translateY(-2px);transition:transform .2s;opacity:.55}'
    + '.ds-fold-h[aria-expanded="true"]::after{transform:rotate(-135deg) translateY(-2px)}'
    + '.ds-fold-h:focus-visible{outline:2px solid currentColor;outline-offset:2px}'
    + '.ds-fold-body[hidden]{display:none!important}'
    + '.ds-fold-bar{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:6px 0 10px;font-size:12.5px;opacity:.75}'
    + '.ds-fold-bar button{font:inherit;font-size:12.5px;min-height:34px;padding:0 12px;border-radius:999px;border:1px solid currentColor;background:none;color:inherit;cursor:pointer}';
  /* 아이콘 타일(v3.13.2 시안): 접힌 항목을 줄 목록 대신 큰 네모 아이콘 + 한 단어로 모아 보여 주고, 누른 항목만 아래에 펼칩니다. */
  css += '.ds-fold-dock{display:grid;grid-template-columns:repeat(auto-fill,minmax(74px,1fr));gap:14px 4px;justify-items:center;margin:8px 0 18px;padding:6px 0}'
    + '.ds-fold-dock button{display:flex;flex-direction:column;align-items:center;width:100%;padding:0;border:0;background:none;color:inherit;font:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}'
    + '.ds-fold-dock em{display:grid;place-items:center;width:52px;height:52px;border-radius:16px;background:#0E0E11;border:1.5px solid rgba(244,243,239,.2);transition:transform .22s cubic-bezier(.2,1.3,.4,1),border-color .2s,background-color .2s}'
    + 'html[data-ds-theme=light] .ds-fold-dock em{background:#fff;border-color:rgba(10,10,11,.14)}'
    + '.ds-fold-dock em{color:var(--u-acc,var(--accent,var(--gold,#C3B4F2)))}.ds-fold-dock em .ds-mi{width:22px!important;height:22px!important;margin:0!important;color:inherit!important;background:currentColor!important}'
    + '.ds-fold-dock b{margin-top:7px;font-size:11px;font-weight:600;line-height:1.3;opacity:.82;word-break:keep-all;text-align:center;max-width:84px}'
    + '.ds-fold-dock b::after{content:"";display:block;width:14px;height:3px;border-radius:2px;margin:6px auto 0;background:var(--u-acc,var(--accent,var(--gold,#C3B4F2)));opacity:0;transform:scaleX(.3);transition:opacity .2s,transform .25s cubic-bezier(.2,1.3,.4,1)}'
    + '.ds-fold-dock button[aria-pressed=true] em{border-color:var(--u-acc,var(--accent,var(--gold,#C3B4F2)));background:color-mix(in srgb,var(--u-acc,var(--accent,var(--gold,#C3B4F2))) 16%,#0E0E11)}'
    + '.ds-fold-dock button[aria-pressed=true] b{opacity:1}.ds-fold-dock button[aria-pressed=true] b::after{opacity:1;transform:none}'
    + '@media (hover:hover){.ds-fold-dock button:hover em{transform:translateY(-3px) scale(1.05)}}.ds-fold-dock button:active em{transform:scale(.94)}'
    + '.ds-fold-dock button:focus-visible{outline:none}.ds-fold-dock button:focus-visible em{outline:2px solid currentColor;outline-offset:3px}'
    + '.ds-fold-h{scroll-margin-top:calc(var(--ds-cbar-h,76px) + 16px)}'
    + '.ds-fold-dock button{position:relative}.ds-fold-dock .ord{grid-column:1/-1;justify-self:end;width:auto;flex-direction:row;min-height:28px;padding:0 10px;border-radius:999px;font-size:11px;font-weight:600;opacity:.6;background:rgba(127,127,127,.12)}.ds-fold-dock .ord:hover{opacity:1}'
    + '.ds-fold-dock .ed em{animation:dsfWig .5s ease-in-out infinite alternate}.ds-fold-dock .mv{position:absolute;top:10px;left:0;width:22px;height:32px;display:grid;place-items:center;border-radius:10px;background:rgba(127,127,127,.28);font-size:16px;font-weight:700;line-height:1}.ds-fold-dock .mv.r{left:auto;right:0}'
    + '@keyframes dsfWig{from{transform:rotate(-1.5deg)}to{transform:rotate(1.5deg)}}@media (prefers-reduced-motion:reduce){.ds-fold-dock .ed em{animation:none}}'
    + '.has-fold-dock .ds-fold-bar{display:none!important}'
    + '.has-fold-dock .ds-fold-h[aria-expanded="false"]{display:none!important}'
    + '.has-fold-dock [data-dsf="1"]:has(>.ds-fold-h[aria-expanded="false"]){display:none!important}'
    + '.has-fold-dock .ds-fold-body:not([hidden]){animation:dsFoldIn .3s cubic-bezier(.2,1.1,.3,1)}'
    + '@keyframes dsFoldIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}'
    + '@media (max-width:420px){.ds-fold-dock{grid-template-columns:repeat(5,minmax(0,1fr));gap:12px 2px}.ds-fold-dock em{width:48px;height:48px;border-radius:15px}.ds-fold-dock b{font-size:10.5px}}'
    + '@media (prefers-reduced-motion:reduce){.ds-fold-dock em,.has-fold-dock .ds-fold-body{transition:none;animation:none}}'
    /* 모든 서비스: 작은 그림 타일 대신 글자가 큰 한 줄 목록(2026-11-13 대표 지시 — 휴대폰이 익숙하지 않아도 무엇인지 읽히게). 색은 공통 토큰만 */
    + 'html[data-ds-brand] .ds-fold-dock{grid-template-columns:1fr!important;gap:8px!important;justify-items:stretch;padding:0}'
    + 'html[data-ds-brand] .ds-fold-dock button:not(.ord){flex-direction:row;gap:12px;min-height:58px;padding:8px 14px;border-radius:14px;border:1.5px solid var(--u-hair2,rgba(127,127,127,.3));background:var(--u-surf,transparent);text-align:left}'
    + 'html[data-ds-brand] .ds-fold-dock button:not(.ord)::after{content:"";margin-left:auto;width:9px;height:9px;border-right:2px solid currentColor;border-bottom:2px solid currentColor;transform:rotate(-45deg);opacity:.5}'
    + 'html[data-ds-brand] .ds-fold-dock button[aria-pressed=true]::after{transform:rotate(45deg)}'
    + 'html[data-ds-brand] .ds-fold-dock button>em{width:38px!important;height:38px!important;border-radius:11px!important;border:0!important;background:var(--u-soft,rgba(127,127,127,.12))!important}'
    /* 안쪽 그림(em.ds-mi)까지 위 규칙에 걸려 그림이 옅은 바탕색으로 칠해지던 것(2026-11-23 대표 「흐릿하다」) — 그림은 서비스 색으로 또렷하게 */
    /* 기록 분석 목록도 줄마다 다른 색(2026-11-23 대표 「컬러풀하게」 — 자주 찾는 단추판과 같은 색 줄기) */
    + 'html[data-ds-brand] .ds-fold-dock button:nth-child(8n+1)>em{--qc:#8C4A5E}html[data-ds-brand] .ds-fold-dock button:nth-child(8n+2)>em{--qc:#3F7A6A}html[data-ds-brand] .ds-fold-dock button:nth-child(8n+3)>em{--qc:#94506A}html[data-ds-brand] .ds-fold-dock button:nth-child(8n+4)>em{--qc:#A8432F}'
    + 'html[data-ds-brand] .ds-fold-dock button:nth-child(8n+5)>em{--qc:#3C5A73}html[data-ds-brand] .ds-fold-dock button:nth-child(8n+6)>em{--qc:#8A6416}html[data-ds-brand] .ds-fold-dock button:nth-child(8n+7)>em{--qc:#6E58B8}html[data-ds-brand] .ds-fold-dock button:nth-child(8n+8)>em{--qc:#3B4699}'
    + 'html[data-ds-brand] .ds-fold-dock button>em[aria-hidden]{color:var(--qc,var(--u-acc))!important;background:color-mix(in srgb,var(--qc,var(--u-acc)) 12%,transparent)!important}'
    + 'html[data-ds-brand] .ds-fold-dock em .ds-mi{width:22px!important;height:22px!important;border-radius:0!important;background:currentColor!important}'
    + 'html[data-ds-brand] .ds-fold-dock b{margin:0!important;font-size:15.5px!important;font-weight:700;max-width:none!important;text-align:left!important;opacity:1}'
    + 'html[data-ds-brand] .ds-fold-dock b::after{display:none}'
    + 'html[data-ds-brand] .ds-fold-dock button[aria-pressed=true]{border-color:var(--u-acc,var(--accent))}'
    + 'html[data-ds-brand] .ds-fold-dock .mv{top:50%;transform:translateY(-50%)}'
    + '.ds-fold-dock-h{grid-column:1/-1;margin:6px 0 2px;font-size:17px;font-weight:800;color:var(--u-ink,inherit)}';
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
      if (c.getAttribute('data-dsf') || c.closest('.ds-fold-body') || c.closest('.modal,.sheet,.ov') || c.matches('.tint,.warn,.alert')) return;   // 알림 카드는 접지 않습니다
      var f = c.firstElementChild; if (!f || !f.matches('h2,h3,.card-head')) return;
      var nodes = until(f, '.nope'); if (!nodes.length) return;
      if (nodes[0].matches('p,.sub,.tiny') && String(nodes[0].textContent || '').length < 90 && nodes.length > 1) nodes.shift();   // 한 줄 설명은 제목 아래에 그대로 보입니다
      if (build(f, nodes)) { c.setAttribute('data-dsf', '1'); made++; }
    });
    var heads = root.querySelectorAll('.ds-fold-h');
    var bar = root.querySelector('.ds-fold-bar');
    if (heads.length >= 2 && !bar) {
      bar = document.createElement('div'); bar.className = 'ds-fold-bar';
      bar.innerHTML = '<span>항목을 눌러서 펼쳐 보시길 바랍니다</span><button type="button" data-dsf-all="1">모두 펼치기</button>';
      root.insertBefore(bar, root.firstElementChild);
    }
    if (bar) syncBar(bar);
    dock(heads);
  }
  function labelOf(h) {
    var t = (h.matches('h2,h3,h4') ? h : h.querySelector('h2,h3,h4,b,strong')) || h, c = t.cloneNode(true);
    /* 타일 이름은 짧게: 제목(또는 그 안)에 data-fold-label="짧은 이름" 이 있으면 그것을 씁니다 */
    var sl = h.getAttribute('data-fold-label') || t.getAttribute('data-fold-label') || ((h.querySelector('[data-fold-label]') || t.querySelector('[data-fold-label]') || { getAttribute: function () { return ''; } }).getAttribute('data-fold-label'));
    if (sl) return String(sl).slice(0, 12);
    c.querySelectorAll('.ds-mi,.dsi,small,.tag,.side,i,em,.rvtag').forEach(function (x) { x.remove(); });
    return String(c.textContent || '').replace(/\s+/g, ' ').trim().replace(/\s*\(.*$/, '').slice(0, 16);
  }
  /* 타일 순서 편집: 「순서 편집」을 누르고 타일의 왼쪽·오른쪽 화살표로 옮깁니다. 순서는 이 기기에만 기억해요(기록은 건드리지 않습니다). */
  var OKEY = 'ds.fold.order.' + SVC, editing = false;
  function ordLoad() { try { return JSON.parse(localStorage.getItem(OKEY) || '[]') || []; } catch (e) { return []; } }
  function ordSave(a) { try { localStorage.setItem(OKEY, JSON.stringify(a)); } catch (e) {} }
  function sorted(heads) {
    var o = ordLoad(), arr = Array.prototype.slice.call(heads);
    return arr.map(function (h, i) { var x = o.indexOf(h.getAttribute('data-dsf')); return [x < 0 ? 1000 + i : x, h]; }).sort(function (a, b) { return a[0] - b[0]; }).map(function (x) { return x[1]; });
  }
  function dock(heads) {
    var d = root.querySelector('.ds-fold-dock');
    if (heads.length < 2) { if (d) d.remove(); root.classList.remove('has-fold-dock'); return; }
    heads = sorted(heads);
    var sig = (editing ? 'E' : '') + ordLoad().join(',') + '#' + Array.prototype.map.call(heads, function (h) { return h.getAttribute('data-dsf') + (h.querySelector('.ds-mi') ? '+' : '-') + h.getAttribute('aria-expanded'); }).join('|');
    if (d && d.__sig === sig && d.isConnected) return;
    if (!d) {
      d = document.createElement('div'); d.className = 'ds-fold-dock'; d.setAttribute('role', 'group'); d.setAttribute('aria-label', '항목 선택');
      var first = heads[0], anchor = first.parentNode.getAttribute('data-dsf') === '1' ? first.parentNode : first;
      anchor.parentNode.insertBefore(d, anchor);
    }
    d.__sig = sig; d.innerHTML = '';
    { var hd = document.createElement('p'); hd.className = 'ds-fold-dock-h'; hd.textContent = '기록 분석'; d.appendChild(hd); }
    heads.forEach(function (h) {
      var b = document.createElement('button'); b.type = 'button'; b.setAttribute('data-dsf-go', h.getAttribute('data-dsf')); b.setAttribute('aria-pressed', h.getAttribute('aria-expanded') === 'true' ? 'true' : 'false');
      var em = document.createElement('em'); em.setAttribute('aria-hidden', 'true'); var mi = h.querySelector('.ds-mi'); if (mi) { var c = mi.cloneNode(true); c.className = 'ds-mi'; em.appendChild(c); }
      var lb = document.createElement('b'); lb.textContent = labelOf(h); b.appendChild(em); b.appendChild(lb);
      try { if (window.DS_NEW && (window.DS_NEW.on(h) || (h.querySelector('[data-ds-new]') && window.DS_NEW.live(h.querySelector('[data-ds-new]').getAttribute('data-ds-new'))))) { var nd = document.createElement('span'); nd.className = 'ds-new-dot'; nd.textContent = 'New'; b.appendChild(nd); } } catch (eNew) {}
      if (editing) { b.classList.add('ed'); b.insertAdjacentHTML('beforeend', '<span class="mv" data-dsf-mv="-1" role="button" aria-label="앞으로">‹</span><span class="mv r" data-dsf-mv="1" role="button" aria-label="뒤로">›</span>'); }
      d.appendChild(b);
    });
    var eb = document.createElement('button'); eb.type = 'button'; eb.className = 'ord'; eb.setAttribute('data-dsf-ord', '1'); eb.textContent = editing ? '완료' : '편집'; d.appendChild(eb);
    root.classList.add('has-fold-dock');
  }
  function syncBar(bar) {
    var hs = root.querySelectorAll('.ds-fold-h'), all = hs.length > 0 && Array.prototype.every.call(hs, function (h) { return h.getAttribute('aria-expanded') === 'true'; });
    var b = bar.querySelector('button'); if (b) b.textContent = all ? '모두 접기' : '모두 펼치기';
  }
  function setOpen(h, open) {
    var body = h.nextElementSibling; while (body && !body.hasAttribute('data-dsf-body')) body = body.nextElementSibling; if (!body) return;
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
    var ob = t.closest('[data-dsf-ord]');
    if (ob && root && root.contains(ob)) { editing = !editing; dock(root.querySelectorAll('.ds-fold-h')); return; }
    var mv = t.closest('[data-dsf-mv]');
    if (mv && root && root.contains(mv)) {
      var keys = Array.prototype.map.call(root.querySelectorAll('.ds-fold-dock [data-dsf-go]'), function (x) { return x.getAttribute('data-dsf-go'); });
      var me = mv.parentNode.getAttribute('data-dsf-go'), i0 = keys.indexOf(me), i1 = i0 + Number(mv.getAttribute('data-dsf-mv'));
      if (i1 >= 0 && i1 < keys.length) { keys.splice(i0, 1); keys.splice(i1, 0, me); ordSave(keys); dock(root.querySelectorAll('.ds-fold-h')); }
      return;
    }
    var go = t.closest('[data-dsf-go]');
    if (go && root && root.contains(go)) {
      if (editing) return;
      var k = go.getAttribute('data-dsf-go'), target = null, was = go.getAttribute('aria-pressed') === 'true';
      root.querySelectorAll('.ds-fold-h').forEach(function (x) { if (x.getAttribute('data-dsf') === k) target = x; else if (x.getAttribute('aria-expanded') === 'true') setOpen(x, false); });
      if (target) { setOpen(target, !was); if (!was) setTimeout(function () { try { target.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (e) {} }, 60); }
      dock(root.querySelectorAll('.ds-fold-h')); return;
    }
    var h = t.closest('.ds-fold-h'); if (!h || !root || !root.contains(h)) return;
    var inner = t.closest('button,a,input,select,textarea,[data-act],[data-bh]');
    if (inner && h.contains(inner) && inner !== h) return;     // 제목 줄 안의 버튼은 원래대로 동작
    setOpen(h, h.getAttribute('aria-expanded') !== 'true');
    var bar = root.querySelector('.ds-fold-bar'); if (bar) syncBar(bar);
    dock(root.querySelectorAll('.ds-fold-h'));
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
