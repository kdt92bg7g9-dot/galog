/* 기능이 놀지 않게 — 필요한 것이 스스로 올라오는 대시보드(2026-11-29 대표 「만들어 놓은 기능 단 하나라도 놀게 하면 안 돼 · 이제 최종 반영해줘」)
   가계부 · 반려동물 · 영유아 화면이 함께 씁니다. 기능 목록의 원본은 기능 도움말(help/<서비스>.js)이고, 기능마다 「어느 길로 드러나는가」를 그 파일의 way 표에 적습니다
   (늘 보임 always · 때가 되면 due · 흐름이 달라지면 sig · 이어서 after · 오래 안 열면 stale:<일> · 찾아가기 find — scripts/check-surface.js 가 빠진 기능을 막음).
   ① 대시보드 맨 위 큰 카드 하나: 오늘 · 내일 챙길 일(이 기기의 하루 요약) → 없으면 살펴볼 내용(이 기기 알림함의 안 읽은 것). 이유 딱지를 붙임
   ② 대시보드 아래 작은 권함 하나(하루 한 번): 이 기기에서 한동안 열어 보지 않은 기능 — 「열어 보기 · 나중에」
   ③ 「전체 기능 보기」: 묶음별 목록 + 이름으로 찾기. 누르면 그 기능을 엶(도움말의 바로가기와 같은 길)
   ④ 기록 · 통계 탭 맨 위 한 줄: 살펴볼 내용이 있을 때만
   이 기기에만 기억합니다(ds.surface.v1 — 기능을 연 날 · 「나중에」 누른 날). 서버로 보내지 않고, 기록을 읽거나 바꾸지 않으며, 창을 열 뿐 저장은 이용자가 합니다 */
(function () {
  'use strict';
  if (window.DS_SURFACE || window.top !== window) return;
  var KEY = 'ds.surface.v1', DAY = 864e5, GR = { daily: '매일 기록', health: '건강', money: '돈 · 가계부', plan: '계획 · 일정', stat: '분석 · 통계', manage: '기록 관리', share: '함께 쓰기', set: '설정 · 백업' }, GO = ['daily', 'health', 'money', 'plan', 'stat', 'manage', 'share', 'set'];
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  var HINT_DASH = false;
  var NEED = 7;
  function recDays(s) {
    try {
      var o = (window.DS_CROSS && DS_CROSS.all) ? DS_CROSS.all() : null, m = o && o[s]; if (!m) return -1;
      var r = null; Object.keys(m).forEach(function (k) { if (m[k] && m[k].at && (!r || m[k].at > r.at)) r = m[k]; }); if (!r) return -1;
      var d0 = new Date(Date.now() - 30 * DAY), cut = d0.getFullYear() + '-' + ('0' + (d0.getMonth() + 1)).slice(-2) + '-' + ('0' + d0.getDate()).slice(-2);
      return Object.keys(r.days || {}).filter(function (d) { return d >= cut; }).length;
    } catch (e) { return -1; }
  }
  function st() {
    try {
      var o = JSON.parse(localStorage.getItem(KEY) || '{}') || {};
      o.used = o.used || {}; o.snz = o.snz || {}; o.day = o.day || {};
      /* v2: 오늘부터 기능을 실제로 연 시각만 셉니다. 예전 이용자의 기록 날짜·옛 열람값은 섞지 않습니다. */
      if (o.version !== 2) { o.used = {}; o.day = {}; o.started = Date.now(); o.version = 2; put(o); }
      return o;
    } catch (e) { return { used: {}, snz: {}, day: {}, version: 2, started: Date.now() }; }
  }
  function put(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }
  function C() { return window.DS_HELP_CTX || null; }
  function svc() { var c = C(); return c ? c.svc : ''; }
  function data() { var D = window.DS_HELP_DATA; return (D && D[svc()]) || null; }
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function first(s) { return String(s || '').split(/(?<=[.다])\s/)[0].slice(0, 80); }
  /* way 표: { 항목: '묶음|길' } — 닫은 기능(closed)은 어디에도 보이지 않음 */
  function wayOf(id) { var d = data(), w = d && d.way && d.way[id]; if (!w) return null; var a = String(w).split('|'); return { g: a[0], w: (a[1] || 'find').split(':')[0], n: +((a[1] || '').split(':')[1]) || 30 }; }
  function live(id) { var d = data(), n = d && d.nodes && d.nodes[id], w = wayOf(id); if (!n || !n.t || !w || w.w === 'closed') return null; if ([].concat(n.need || []).indexOf('slim') >= 0) return null; return n; }
  function ids() { var d = data(); return d && d.nodes ? Object.keys(d.nodes).filter(live) : []; }
  function tab() {
    try {
      if (svc() === 'ledger') { var lv = document.body.getAttribute('data-lview') || ''; return lv === 'dash' ? 'dash' : lv === 'glance' ? 'home' : lv === 'manage' ? 'rec' : lv === 'report' ? 'stat' : lv; }   /* glance = 가족 홈: 큰 카드는 홈이 이미 보여 주므로 아래 권함 · 전체 기능만 */
      var b = document.querySelector('#tabs [data-tab].on, #ds-tabs [role=tab][aria-selected=true], #ds-tabs .on'); if (!b) return '';
      var t = b.getAttribute('data-tab') || b.getAttribute('data-t') || ''; return t === 'dash' || t === 'today' ? 'dash' : /^(manage|input|rec)$/.test(t) ? 'rec' : /^(report|rep|stat)$/.test(t) ? 'stat' : t;
    } catch (e) { return ''; }
  }
  function busy() { return !!document.querySelector('#sheetWrap:not([hidden]), .sheet-wrap.on, .modal.on, .sheet.on, #modal.on, #ds-rt, #ds-t1, #ds-tr, #pinBar, #ds-pin, #cn-sh, #ds-sf-all, #ds-sf-evidence'); }
  /* 기능을 연 날 적기: 도움말 바로가기(go 의 b — 단추 속성)와 같은 단추를 누르면 그 기능을 「열어 봄」으로 */
  var MATCH = null;
  function matchers() {
    if (MATCH && MATCH.s === svc()) return MATCH.l; var l = [], d = data();
    if (d && d.nodes) Object.keys(d.nodes).forEach(function (id) { var gb = [].concat(d.nodes[id].go || []).filter(function (g) { return g && g.b && typeof g.b === 'object'; }); if (gb.length) l.push([id, gb[gb.length - 1].b]); });   /* 마지막 단추만 — 앞 단계(탭 옮기기)는 여러 기능이 함께 씀 */
    MATCH = { s: svc(), l: l }; return l;
  }
  function mark(id) { var o = st(), s = svc(); if (!s || !id) return; (o.used[s] = o.used[s] || {})[id] = Date.now(); put(o); }
  document.addEventListener('click', function (e) {
    try { var b = e.target.closest && e.target.closest('button, a, [role=button]'); if (!b || b.closest('#ds-sf-all, #ds-sf-top, #ds-sf-bot')) return;
      matchers().forEach(function (m) { var ok = Object.keys(m[1]).every(function (k) { return b.getAttribute(k) === String(m[1][k]) || (m[1][k] === '' && b.hasAttribute(k)); }); if (ok) mark(m[0]); }); } catch (eC) {}
  }, true);
  function open(id) {
    var c = C(), n = live(id); if (!c || !n) return; mark(id); closeAll();
    try { if (n.go) c.run(c.full(id), true); else c.open(id); } catch (e) { try { c.open(id); } catch (e2) {} }
  }
  /* ① 큰 카드 — 오늘 · 내일 챙길 일(하루 요약) → 살펴볼 내용 */
  function cross() { try { return JSON.parse(localStorage.getItem('ds.cross.v1') || '{}') || {}; } catch (e) { return {}; } }
  function due() {
    var s = svc(), T = today(), tm = (function () { var d = new Date(Date.now() + DAY); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); })();
    try { if (s === 'ledger' && typeof window.DS_LEDGER_DUE === 'function') { var L = window.DS_LEDGER_DUE() || []; if (L.length) return { why: '오늘 챙길 일이라 위에 보입니다', t: L[0].t, sub: L.length > 1 ? '오늘 챙길 일 ' + L.length + '건' : (L[0].sub || '오늘'), attrs: L[0].attrs || '', btn: '보기' }; } } catch (e) {}
    var m = cross()[s] || {}, best = null;
    Object.keys(m).forEach(function (id) { var r = m[id] || {};
      if (s === 'pet' && r.todo && r.todo.d === T) { var K = { pill: '투약', bowl: '밥 · 간식', drop: '물', walk: '산책', leaf: '배변', comb: '그루밍', shield: '맞춤 케어' }, ks = Object.keys(r.todo.left || {}).filter(function (k) { return r.todo.left[k] > 0; }), n = ks.reduce(function (a, k) { return a + r.todo.left[k]; }, 0);
        if (n && (!best || ks.indexOf('pill') >= 0)) best = { why: ks.indexOf('pill') >= 0 ? '약 먹일 일이 남아 위에 보입니다' : '오늘 남은 일이 있어 위에 보입니다', t: (r.name ? r.name + ' · ' : '') + '오늘 할 일 ' + n + '개', sub: ks.map(function (k) { return (K[k] || '할 일') + (r.todo.left[k] > 1 ? ' ' + r.todo.left[k] : ''); }).join(' · '), scroll: '.sf-do', btn: '보기' }; }
      (r.hb || []).forEach(function (h) { if (!h || (h.d !== T && h.d !== tm) || best) return; best = { why: '넣어 두신 일정이 ' + (h.d === T ? '오늘' : '내일') + '이라 위에 보입니다', t: (r.name ? r.name + ' · ' : '') + (h.t || '건강 일정'), sub: h.d === T ? '오늘' : '내일', href: '/ledger/?go=cal&day=' + h.d, btn: '일정 보기' }; });
    });
    return best;
  }
  function sig() {
    try {
      var S = window.DS_SIGNALS; if (!S || !S.inbox) return null;
      var s = svc(), n = S.inbox().filter(function (x) { return !x.read_at && (!x.svc || x.svc === s); })[0];
      if (!n) return null;
      var raw = String(n.id || ''), key = '', full = null;
      if (raw.indexOf('local:') === 0) { raw = raw.slice(6); var cut = raw.lastIndexOf(':'); if (cut > 0) key = raw.slice(0, cut); }
      if (key && S.collect) full = (S.collect(s) || []).filter(function (x) { return x && x.key === key; })[0] || null;
      return { id: n.id, key: key, t: n.title, sub: first(n.body), href: n.href || '', ev: full && full.ev ? full.ev.slice() : [], stat: full ? full.stat : null };
    } catch (e) { return null; }
  }
  /* ② 작은 권함 — 한동안 열어 보지 않은 기능, 하루 한 번 */
  function hint() {
    var o = st(), s = svc(), T = today(); if (o.off || !s) return null;
    var u = o.used[s] || {}, z = o.snz[s] || {}, now = Date.now();
    if (o.day[s] && o.day[s].d === T) { var keep = o.day[s].id; return live(keep) && !(z[keep] > now) ? { id: keep, never: !u[keep], days: u[keep] ? Math.floor((now - u[keep]) / DAY) : 0 } : null; }
    var c0 = C(), okNeed = function (id) { try { return !(c0 && c0.need && c0.need(data().nodes[id], s)); } catch (e) { return true; } };   /* 지금 쓸 수 없는 기능(조건이 안 맞음)은 권하지 않음 */
    var cand = ids().filter(okNeed).map(function (id) { var w = wayOf(id); return { id: id, w: w, last: u[id] || 0 }; }).filter(function (x) { if (x.w.w === 'always' || x.w.w === 'due' || x.w.w === 'sig') return false; if (z[x.id] > now) return false; return !x.last || now - x.last > x.w.n * DAY; });
    if (!cand.length) return null;
    cand.sort(function (a, b) { return (a.w.w === 'stale' ? 0 : 1) - (b.w.w === 'stale' ? 0 : 1) || a.last - b.last; });
    var pick = cand[Math.floor((now / DAY) % Math.min(cand.length, 5))] || cand[0];
    o.day[s] = { d: T, id: pick.id }; put(o);
    return { id: pick.id, never: !pick.last, days: pick.last ? Math.floor((now - pick.last) / DAY) : 0 };
  }
  function css() {
    if (document.getElementById('ds-sf-css')) return; var x = document.createElement('style'); x.id = 'ds-sf-css';
    x.textContent = '.ds-sf{box-sizing:border-box;margin:0 0 12px;border-radius:22px;padding:14px 16px;display:flex;flex-direction:column;gap:6px;word-break:keep-all}.ds-sf *{box-sizing:border-box}'
      + '.ds-sf .why{align-self:flex-start;font-size:12px;font-weight:700;border-radius:999px;padding:3px 10px}.ds-sf b.t{font-size:17px;line-height:1.4}.ds-sf small{font-size:13px;line-height:1.45}'
      + '.ds-sf .acts{display:flex;gap:8px;margin-top:6px;flex-wrap:wrap}.ds-sf .acts button{font:inherit;cursor:pointer;min-height:44px;padding:0 16px;border-radius:999px;font-size:14px;font-weight:700;border:1.5px solid transparent;background:none;color:inherit}'
      + '.ds-sf.due{background:var(--u-acc,#A8432F);color:var(--u-on,#fff)}.ds-sf.due .why{background:rgba(255,255,255,.2)}.ds-sf.due .pri{background:var(--u-surf,#FBF8F2);color:var(--u-acc,#A8432F)}.ds-sf.due .sec{border-color:rgba(255,255,255,.7)}'
      + '.ds-sf.sig{background:var(--u-soft,#F6E7E3);border:1.5px solid var(--u-acc,#A8432F);color:var(--u-ink,#1F1B16)}.ds-sf.sig .why{background:var(--u-surf,#FBF8F2);color:var(--u-acc,#A8432F)}.ds-sf.sig small{color:var(--u-mid,#685F56)}.ds-sf.sig .pri{background:var(--u-acc,#A8432F);color:var(--u-on,#fff)}.ds-sf.sig .sec{border-color:var(--u-mid,#685F56)}'
      + '.ds-sf.hint{background:var(--u-surf,#FBF8F2);border:1.5px dashed var(--u-hair2,rgba(31,27,22,.28));color:var(--u-ink,#1F1B16);margin-top:12px}.ds-sf.hint .why{background:var(--u-soft,#F3EEE3);color:var(--u-acc,#A8432F)}.ds-sf.hint small{color:var(--u-mid,#685F56)}.ds-sf.hint .pri{background:var(--u-acc,#A8432F);color:var(--u-on,#fff)}.ds-sf.hint .sec{border-color:var(--u-mid,#685F56)}'
      + '.ds-sf.slim{flex-direction:row;align-items:center;gap:10px;padding:10px 14px;border-radius:16px;background:var(--u-soft,#F6E7E3);color:var(--u-ink,#1F1B16)}.ds-sf.slim b{flex:1;min-width:0;font-size:13.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ds-sf.slim button{font:inherit;cursor:pointer;min-height:36px;padding:0 12px;border-radius:999px;border:1.5px solid var(--u-acc,#A8432F);background:none;color:var(--u-acc,#A8432F);font-size:13px;font-weight:700;flex:none}'
      + '.ds-sf button:focus-visible,.ds-sf-all button:focus-visible{outline:2px solid var(--u-ink,#1F1B16);outline-offset:2px}'
      + '.ds-sf-more{all:unset;box-sizing:border-box;display:block;width:100%;text-align:center;cursor:pointer;min-height:44px;line-height:44px;font-size:13.5px;font-weight:700;color:var(--u-mid,#685F56);margin:4px 0 8px}'
      + '#ds-sf-all{position:fixed;inset:0;z-index:2147482000;background:rgba(20,16,12,.42);display:flex;align-items:flex-end;justify-content:center;word-break:keep-all}'
      + '#ds-sf-all .bx{box-sizing:border-box;width:100%;max-width:560px;max-height:86vh;overflow:auto;overscroll-behavior:contain;background:var(--u-surf,#FBF8F2);color:var(--u-ink,#1F1B16);border-radius:26px 26px 0 0;padding:18px 16px calc(20px + env(safe-area-inset-bottom,0px));display:flex;flex-direction:column;gap:14px}'
      + '#ds-sf-all .hd{display:flex;align-items:center;justify-content:space-between}#ds-sf-all .hd b{font-size:17px}#ds-sf-all .x{all:unset;box-sizing:border-box;cursor:pointer;width:40px;height:40px;border-radius:50%;border:1.5px solid currentColor;display:flex;align-items:center;justify-content:center;font-size:16px}'
      + '#ds-sf-all input{box-sizing:border-box;width:100%;min-height:46px;border-radius:999px;border:1px solid var(--u-hair,rgba(31,27,22,.16));background:var(--u-bg,#F3EEE3);color:inherit;font:inherit;font-size:15px;padding:0 16px}'
      + '#ds-sf-all .g{display:flex;flex-direction:column;gap:8px}#ds-sf-all .g > b{font-size:14px}#ds-sf-all .cs{display:flex;flex-wrap:wrap;gap:8px}'
      + '#ds-sf-all .cs button{all:unset;box-sizing:border-box;cursor:pointer;min-height:40px;padding:0 14px;border-radius:999px;background:var(--u-bg,#F3EEE3);font-size:13.5px;font-weight:600;display:flex;align-items:center}#ds-sf-all .cs button.new{box-shadow:inset 0 0 0 1.5px var(--u-acc,#A8432F)}'
      + '#ds-sf-all .pinbtn{all:unset;box-sizing:border-box;cursor:pointer;display:flex;flex-direction:column;gap:2px;padding:12px 16px;border-radius:18px;border:1.5px solid var(--u-acc,#A8432F);font-size:14.5px;font-weight:700}#ds-sf-all .pinbtn small{font-size:12.5px;font-weight:400;color:var(--u-mid,#685F56)}'
      + '#ds-pin{position:fixed;left:12px;right:12px;top:calc(env(safe-area-inset-top,0px) + 10px);z-index:2147482500;max-width:560px;margin:0 auto;display:flex;align-items:center;gap:10px;padding:12px 14px;border-radius:16px;background:var(--u-acc,#A8432F);color:var(--u-on,#fff);box-shadow:0 12px 26px -14px rgba(20,16,12,.8);word-break:keep-all}#ds-pin b{flex:1;min-width:0;font-size:14px}#ds-pin button{all:unset;box-sizing:border-box;cursor:pointer;min-height:36px;padding:0 14px;border-radius:999px;border:1.5px solid currentColor;font-size:13px;font-weight:700;display:flex;align-items:center}'
      + 'body[data-sfpin] #view [data-fold-label],body[data-sfpin] #view .card,body[data-sfpin] #view .sf-card{outline:2px dashed var(--u-acc,#A8432F);outline-offset:3px;cursor:pointer}'
      + '#ds-pinlay{position:absolute;inset:0;pointer-events:none;z-index:3}.ds-pinb{all:unset;box-sizing:border-box;position:absolute;pointer-events:auto;cursor:pointer;min-width:30px;height:30px;padding:0 8px;border-radius:15px 15px 15px 4px;background:var(--u-mid,#685F56);color:var(--u-surf,#FBF8F2);font-size:13px;font-weight:800;display:flex;align-items:center;justify-content:center;box-shadow:0 6px 14px -8px rgba(20,16,12,.8)}.ds-pinb.open{background:var(--u-acc,#A8432F)}.ds-pinb::before{content:"";position:absolute;inset:-8px}'
      + '#ds-sf-all .nt{font-size:12.5px;color:var(--u-mid,#685F56)}#ds-sf-all .off{all:unset;cursor:pointer;font-size:12.5px;color:var(--u-mid,#685F56);text-decoration:underline;align-self:center;min-height:44px;display:flex;align-items:center}'
      + '.ds-sf.few{display:flex;flex-direction:row;align-items:center;gap:14px;background:var(--u-surf,#FBF8F2);color:var(--u-ink,#1F1B16);border:1.5px solid var(--u-hair,rgba(31,27,22,.1));border-radius:22px;padding:14px;margin:0 0 12px}.ds-sf.few svg{flex:none}.ds-sf.few .tx{display:flex;flex-direction:column;gap:4px;min-width:0}.ds-sf.few .t{font-size:15.5px;font-weight:800;word-break:keep-all}.ds-sf.few small{font-size:12.5px;color:var(--u-mid,#685F56)}'
      + '#ds-sf-evidence{position:fixed;inset:0;z-index:2147482800;display:flex;align-items:flex-end;justify-content:center;background:rgba(0,0,0,.42);padding:12px 12px calc(12px + env(safe-area-inset-bottom,0px))}'
      + '#ds-sf-evidence .bx{width:min(560px,100%);max-height:82vh;overflow:auto;border-radius:22px;background:var(--u-surf,#FBF8F2);color:var(--u-ink,#1F1B16);padding:16px;box-shadow:0 18px 50px rgba(0,0,0,.28)}'
      + '#ds-sf-evidence .hd{display:flex;align-items:center;gap:10px;margin-bottom:12px}#ds-sf-evidence .hd b{flex:1;font-size:17px}#ds-sf-evidence .x{border:0;background:transparent;color:inherit;font-size:20px;min-width:40px;min-height:40px}'
      + '#ds-sf-evidence .ev-title{font-size:14px;font-weight:700;line-height:1.5;margin:0 0 10px}#ds-sf-evidence ul{margin:0;padding:0 0 0 20px;display:grid;gap:8px;font-size:13.5px;line-height:1.55}'
      + '#ds-sf-evidence .acts{display:flex;gap:8px;margin-top:16px}#ds-sf-evidence .acts button{flex:1;min-height:46px;border-radius:999px;border:1.5px solid var(--u-acc,#A8432F);background:transparent;color:var(--u-acc,#A8432F);font:inherit;font-weight:700}#ds-sf-evidence .acts .pri{background:var(--u-acc,#A8432F);color:var(--u-on,#fff)}';
    document.head.appendChild(x);
  }
  function closeAll() { var a = document.getElementById('ds-sf-all'); if (a) a.remove(); }
  function sheet() {
    if (!data()) return; css(); closeAll();
    var o = st(), u = o.used[svc()] || {}, by = {};
    ids().forEach(function (id) { var w = wayOf(id); (by[w.g] = by[w.g] || []).push(id); });
    var w = document.createElement('div'); w.id = 'ds-sf-all'; w.className = 'ds-sf-all'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', '전체 기능');
    w.innerHTML = '<div class="bx"><div class="hd"><b>전체 기능</b><button type="button" class="x" data-sf="x" aria-label="닫기">✕</button></div><input type="search" id="dsSfQ" placeholder="기능 이름으로 찾기" aria-label="기능 이름으로 찾기" autocomplete="off">'
      + (pinCan() ? '<button type="button" class="pinbtn" data-sf="pin" data-ds-new="2026-11-29">화면에 댓글 남기기<small>칸을 눌러 함께 보는 사람에게 말을 남깁니다</small></button>' : '')
      + (function () { var h = hint(), n = h && live(h.id); return n ? '<button type="button" class="pinbtn rec" data-sf-rec="' + esc(h.id) + '">' + esc(n.t) + '<small>' + (h.never ? '아직 열어 보지 않은 기능입니다' : '마지막으로 연 지 ' + h.days + '일이 지났습니다') + '</small></button>' : ''; })()
      + GO.concat(Object.keys(by).filter(function (g) { return GO.indexOf(g) < 0; })).filter(function (g) { return by[g]; }).map(function (g) { return '<div class="g" data-g="' + esc(g) + '"><b>' + esc(GR[g] || '그 밖의 기능') + '</b><div class="cs">' + by[g].map(function (id) { var n = live(id); return '<button type="button" data-sf-open="' + esc(id) + '" data-sfq="' + esc((n.t + ' ' + (n.d || '')).toLowerCase()) + '"' + (u[id] ? '' : ' class="new" aria-label="' + esc(n.t) + ' — 이 기기에서 아직 열어 보지 않음"') + '>' + esc(n.t) + '</button>'; }).join('') + '</div></div>'; }).join('')
      + '<span class="nt">테두리가 있는 기능은 이 기기에서 아직 열어 보지 않은 기능입니다. 누르면 그 기능이 열립니다.</span><button type="button" class="off" data-sf="off">' + (o.off ? '안 써 본 기능 권하기 다시 받기' : '안 써 본 기능 권하기 그만 받기') + '</button></div>';
    document.body.appendChild(w);
    w.addEventListener('click', function (e) { var t = e.target; if (t === w || (t.closest && t.closest('[data-sf=x]'))) return closeAll(); if (t.closest && t.closest('[data-sf=pin]')) return pinStart(); var rc = t.closest && t.closest('[data-sf-rec]'); if (rc) return open(rc.getAttribute('data-sf-rec')); var b = t.closest && t.closest('[data-sf-open]'); if (b) return open(b.getAttribute('data-sf-open')); if (t.closest && t.closest('[data-sf=off]')) { var s2 = st(); s2.off = !s2.off; put(s2); closeAll(); paint(); } });
    w.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeAll(); });
    w.querySelector('#dsSfQ').addEventListener('input', function () { var q = this.value.trim().toLowerCase(); [].forEach.call(w.querySelectorAll('[data-sf-open]'), function (b) { b.hidden = !!q && b.getAttribute('data-sfq').indexOf(q) < 0; }); [].forEach.call(w.querySelectorAll('.g'), function (g) { g.hidden = ![].some.call(g.querySelectorAll('[data-sf-open]'), function (b) { return !b.hidden; }); }); });
  }
  /* ⑤ 화면에 댓글 남기기 — 반려동물 · 영유아(2026-11-29 대표 「반려동물 · 영유아 화면까지 모두 달 수 있게」). 가계부는 자기 화면의 「댓글 남기기」(ledger pinStart)를 씀.
     기록 말풍선과 같은 창 · 같은 서버 함수(DS_CARENOTE — 누가 볼 수 있는지 · 언제부터 쓸 수 있는지는 서버가 정함). 점이 아니라 「칸」에 붙임: 기록 번호 자리에 'pin:<탭>:<칸 이름>' */
  var PIN = { on: false, cnt: null, at: 0, busy: false }, PSEL = '#view [data-fold-label], #view .card, #view .sf-card';
  function uid() { try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (/^sb-.*-auth-token$/.test(k)) { var v = JSON.parse(localStorage.getItem(k) || 'null'), u = v && (v.user || (v.currentSession && v.currentSession.user)); if (u && u.id) return u.id; } } } catch (e) {} return ''; }
  function pinOwner() { var s = svc(); if (s !== 'pet' && s !== 'baby') return ''; try { if (s === 'pet' && typeof S !== 'undefined' && S && S.accountId) return S.accountId; } catch (e) {} return uid(); }
  function pinCan() { var o = pinOwner(); try { return !!o && !!window.DS_CARENOTE && DS_CARENOTE.can(svc(), o) === true; } catch (e) { return false; } }
  function pinLabel(el) { var l = el.getAttribute('data-fold-label'); if (!l) { var h = el.querySelector('h2, h3, .row > b, b'); l = h ? (h.textContent || '') : ''; } return String(l).replace(/\s+/g, ' ').replace(/[?›]/g, '').trim().slice(0, 24); }
  function pinStop() { PIN.on = false; try { document.body.removeAttribute('data-sfpin'); var b = document.getElementById('ds-pin'); if (b) b.remove(); } catch (e) {} }
  function pinStart() {
    if (!pinCan()) return; closeAll(); css(); pinStop(); PIN.on = true; document.body.setAttribute('data-sfpin', '1');
    document.body.insertAdjacentHTML('beforeend', '<div id="ds-pin" role="status"><b>댓글을 남길 칸을 누르시길 바랍니다</b><button type="button" data-pinx="1">취소</button></div>');
  }
  document.addEventListener('click', function (e) {
    if (!PIN.on) return; var t = e.target && e.target.closest ? e.target : null; if (!t) return;
    e.preventDefault(); e.stopPropagation();
    if (t.closest('#ds-pin')) { if (t.closest('[data-pinx]')) pinStop(); return; }
    var el = t.closest(PSEL), lab = el ? pinLabel(el) : '', bar = document.querySelector('#ds-pin b');
    if (!lab) { if (bar) bar.textContent = '테두리가 보이는 칸을 눌러 주시길 바랍니다'; return; }
    var s = svc(), o = pinOwner(), tb = tab() || 'dash'; pinStop();
    try { DS_CARENOTE.open(s + '|' + o + '|' + ('pin:' + tb + ':' + lab).slice(0, 180), lab); } catch (e2) {}
  }, true);
  document.addEventListener('keydown', function (e) { if (PIN.on && e.key === 'Escape') pinStop(); });
  function pinPaint(v) {
    var old = document.getElementById('ds-pinlay'); if (old) old.remove();
    var s = svc(); if (s !== 'pet' && s !== 'baby') return; if (!pinCan()) return;
    if (!PIN.busy && Date.now() - PIN.at > 60000) { PIN.busy = true; PIN.at = Date.now(); DS_CARENOTE.counts(s, pinOwner()).then(function (m) { PIN.busy = false; PIN.cnt = m || {}; paint(); }); }
    var m = PIN.cnt || {}, pre = 'pin:' + (tab() || 'dash') + ':', h = '', vr = v.getBoundingClientRect(), o = pinOwner(), els = [].filter.call(document.querySelectorAll(PSEL), function (x) { return x.offsetParent !== null; });
    Object.keys(m).forEach(function (rec) { var c = m[rec] || {}, n = +c.all || 0; if (rec.indexOf(pre) !== 0 || !n) return; var lab = rec.slice(pre.length), el = els.filter(function (x) { return pinLabel(x) === lab; })[0]; if (!el) return; var r = el.getBoundingClientRect();
      h += '<button type="button" class="ds-pinb' + (+c.open ? ' open' : '') + '" data-cn="' + esc(s + '|' + o + '|' + rec) + '" data-cnl="' + esc(lab) + '" aria-label="' + esc(lab) + ' 댓글 ' + n + '개" style="top:' + Math.round(r.top - vr.top - 10) + 'px;left:' + Math.max(0, Math.round(r.right - vr.left - 30)) + 'px">' + n + '</button>'; });
    if (h) { if (getComputedStyle(v).position === 'static') v.style.position = 'relative'; v.insertAdjacentHTML('beforeend', '<div id="ds-pinlay" data-no-fold="1" data-no-report="1" data-no-help="1">' + h + '</div>'); }
  }
  try { new MutationObserver(function (L) { L.forEach(function (x) { [].forEach.call(x.removedNodes || [], function (nd) { if (nd && nd.id === 'cn-sh') { PIN.at = 0; clearTimeout(tmr); tmr = setTimeout(paint, 200); } }); }); }).observe(document.body, { childList: true }); } catch (eO) {}
  var obs = null, tmr = 0;
  function paint() {
    var v = document.getElementById('view'); if (!v || !data()) return;
    if (obs) obs.disconnect();
    try {
      [].forEach.call(document.querySelectorAll('#ds-sf-top, #ds-sf-bot'), function (x) { x.remove(); });
      var tb = tab(), s = svc(), loaded = v.children.length > 0 && !v.querySelector('.ds-skel');
      if (loaded && (tb === 'dash' || tb === 'home' || tb === 'rec' || tb === 'stat')) {
        css(); var top = '', bot = '', d = tb === 'dash' ? due() : null, g = sig();
        if (tb === 'dash' || tb === 'home') {
          if (tb === 'home') { /* 홈에는 큰 카드 없음 */ }
          else if (d) top = '<div class="ds-sf due" data-kind="due"><span class="why">' + esc(d.why) + '</span><b class="t">' + esc(d.t) + '</b>' + (d.sub ? '<small>' + esc(d.sub) + '</small>' : '') + '<span class="acts"><button type="button" class="pri" data-sf="due"' + (d.attrs ? ' ' + d.attrs : '') + (d.href ? ' data-sf-href="' + esc(d.href) + '"' : '') + (d.scroll ? ' data-sf-scroll="' + esc(d.scroll) + '"' : '') + '>' + esc(d.btn || '보기') + '</button></span></div>';
          else if (g) top = '<div class="ds-sf sig" data-kind="sig"><span class="why">새로 살펴볼 내용이 있어 위에 보입니다</span><b class="t">' + esc(g.t) + '</b>' + (g.sub ? '<small>' + esc(g.sub) + '</small>' : '') + '<small>기록으로 본 흐름이며 진단 · 판단이 아닙니다.</small><span class="acts"><button type="button" class="pri" data-sf="sigv" data-id="' + esc(g.id) + '" data-sf-href="' + esc(g.href) + '">자세히 보기</button><button type="button" class="sec" data-sf="sigok" data-id="' + esc(g.id) + '">확인했습니다</button></span></div>';
          var h = HINT_DASH && !busy() ? hint() : null, hn = h && live(h.id);   /* 2026-12-02 대표 「덜어내기」: 안 열어 본 기능 권함 카드는 대시보드에서 내리고 「전체 기능 보기」 맨 위 한 줄로 */
          if (hn) bot = '<div class="ds-sf hint" data-kind="hint" data-id="' + esc(h.id) + '"><span class="why">' + (h.never ? '이 기기에서 아직 열어 보지 않은 기능입니다' : '마지막으로 연 지 ' + h.days + '일이 지났습니다') + '</span><b class="t">' + esc(hn.t) + '</b><small>' + esc(first(hn.d)) + '</small><span class="acts"><button type="button" class="pri" data-sf="hopen" data-id="' + esc(h.id) + '">열어 보기</button><button type="button" class="sec" data-sf="hlater" data-id="' + esc(h.id) + '">나중에</button></span></div>';
          bot += '<button type="button" class="ds-sf-more" data-sf="all">전체 기능 보기 ›</button>';
        } else if (!g && tb === 'stat' && (s === 'pet' || s === 'baby')) {
          /* 덜어내기(2026-12-02 대표): 기록이 적을 때 통계 탭 맨 위 — 빈 그래프 대신 「기록한 날 n/7」 한 장. 이 기기의 하루 요약(ds.cross.v1 — 날짜 · 횟수)만 읽음 */
          var dn = recDays(s);
          if (dn >= 0 && dn < NEED) top = '<div class="ds-sf few" data-kind="few"><svg width="72" height="72" viewBox="0 0 72 72" aria-hidden="true"><circle cx="36" cy="36" r="29" fill="none" stroke="var(--u-hair2,rgba(31,27,22,.14))" stroke-width="8"/><circle cx="36" cy="36" r="29" fill="none" stroke="var(--u-acc,#A8432F)" stroke-width="8" stroke-linecap="round" stroke-dasharray="' + Math.round(182.2 * dn / NEED) + ' 182.2" transform="rotate(-90 36 36)"/><text x="36" y="42" text-anchor="middle" font-size="17" font-weight="800" fill="currentColor">' + dn + '/' + NEED + '</text></svg><span class="tx"><b class="t">' + (NEED - dn) + '일 더 기록하면 흐름이 더 잘 보입니다</b><small>최근 30일 가운데 기록한 날 ' + dn + '일</small></span></div>';
        } else if (g) {
          var slimAction = tb === 'rec' ? 'sigrecords' : 'sigstats', slimLabel = tb === 'rec' ? '관련 기록 보기' : '분석 펼쳐 보기';
          top = '<div class="ds-sf slim" data-kind="slim"><b>살펴볼 내용 · ' + esc(g.t) + '</b><button type="button" data-sf="' + slimAction + '" data-id="' + esc(g.id) + '" data-key="' + esc(g.key || '') + '">' + slimLabel + '</button></div>';
        }
        if (top) v.insertAdjacentHTML('afterbegin', '<div id="ds-sf-top" data-no-tile="1" data-no-fold="1" data-no-report="1" data-no-help="1">' + top + '</div>');
        if (bot) v.insertAdjacentHTML('beforeend', '<div id="ds-sf-bot" data-no-tile="1" data-no-fold="1" data-no-report="1" data-no-help="1">' + bot + '</div>');
      }
      if (loaded) pinPaint(v);
    } catch (e) {}
    if (obs) obs.observe(v, { childList: true });
  }
  function evidenceSheet(g) {
    css(); var old = document.getElementById('ds-sf-evidence'); if (old) old.remove();
    var ev = (g && g.ev || []).filter(Boolean);
    var w = document.createElement('div'); w.id = 'ds-sf-evidence'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', '관련 기록');
    w.innerHTML = '<div class="bx"><div class="hd"><b>관련 기록만 보기</b><button type="button" class="x" data-sfe-close aria-label="닫기">×</button></div>'
      + '<p class="ev-title">' + esc(g && g.t || '살펴볼 내용') + '</p>'
      + (ev.length ? '<ul>' + ev.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '<p style="font-size:13px;color:var(--u-mid)">이 분석에 연결된 근거 기록이 없습니다.</p>')
      + '<div class="acts"><button type="button" data-sfe-close>닫기</button><button type="button" class="pri" data-sfe-stats>통계에서 분석 보기</button></div></div>';
    document.body.appendChild(w);
    w.addEventListener('click', function (e) {
      if (e.target === w || (e.target.closest && e.target.closest('[data-sfe-close]'))) { w.remove(); return; }
      if (e.target.closest && e.target.closest('[data-sfe-stats]')) { w.remove(); openSignalStats(g); }
    });
    w.addEventListener('keydown', function (e) { if (e.key === 'Escape') w.remove(); });
  }
  function openSignalStats(g) {
    var bs = [].slice.call(document.querySelectorAll('#tabs button, #ds-tabs button, #mobileNav button, .tabs button, [role=tab]'));
    var tb = bs.filter(function (b) { var v = [b.getAttribute('data-tab'), b.getAttribute('data-v'), b.getAttribute('data-t'), b.getAttribute('aria-label'), b.textContent].join(' '); return /통계|보고서|stats|report/i.test(v); })[0];
    var change = !!(tb && tab() !== 'stat'); if (change) tb.click();
    setTimeout(function () {
      var all = [].slice.call(document.querySelectorAll('.sg-card[data-sgk]'));
      var item = all.filter(function (x) { return g && g.key && x.getAttribute('data-sgk') === g.key; })[0];
      if (!item && g && g.t) item = all.filter(function (x) { return (x.textContent || '').indexOf(g.t) >= 0; })[0];
      if (item) {
        var details = item.querySelector('details'); if (details) details.open = true;
        try { item.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (e) { item.scrollIntoView(); }
      } else {
        var section = document.getElementById('h-flow') || document.querySelector('.sg-card');
        if (section) try { section.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (e) { section.scrollIntoView(); }
      }
    }, change ? 480 : 80);
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-sf]'); if (!b || b.closest('#ds-sf-all, #ds-sf-evidence')) return; var k = b.getAttribute('data-sf'), id = b.getAttribute('data-id');
    if (k === 'all') return sheet();
    if (k === 'hopen') return open(id);
    if (k === 'hlater') { var o = st(), s = svc(), w = wayOf(id) || { n: 30 }; (o.snz[s] = o.snz[s] || {})[id] = Date.now() + Math.max(7, w.n) * DAY; put(o); return paint(); }
    if (k === 'sigok') { try { window.DS_SIGNALS.read(id); } catch (e1) {} return paint(); }
    if (k === 'sigrecords' || k === 'sigstats') {
      var current = sig() || { id: id, key: b.getAttribute('data-key') || '', t: '', ev: [] };
      if (k === 'sigrecords') { try { window.DS_SIGNALS.read(id); } catch (e2) {} return evidenceSheet(current); }
      try { window.DS_SIGNALS.read(id); } catch (e3) {}
      return openSignalStats(current);
    }
    if (k === 'sigv' || k === 'due') {
      var sc = b.getAttribute('data-sf-scroll'), hf = b.getAttribute('data-sf-href');
      if (k === 'sigv') { try { window.DS_SIGNALS.read(id); } catch (e2) {} }
      if (sc) { var el = document.querySelector(sc); if (el) { try { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e3) {} return; } }
      if (hf && hf.charAt(0) === '/') { if (hf.split('#')[0].split('?')[0] === location.pathname && k === 'sigv') return paint(); location.href = hf; }
    }
  });
  function start() {
    var v = document.getElementById('view'); if (!v) return;
    obs = new MutationObserver(function () { clearTimeout(tmr); tmr = setTimeout(paint, 140); }); obs.observe(v, { childList: true });
    try { new MutationObserver(function () { clearTimeout(tmr); tmr = setTimeout(paint, 140); }).observe(document.body, { attributes: true, attributeFilter: ['data-lview'] }); } catch (e) {}
    document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('#tabs button, #ds-tabs button')) { clearTimeout(tmr); tmr = setTimeout(paint, 320); } });
    setTimeout(function () { pinCan(); paint(); }, 900); setTimeout(paint, 2600);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  window.DS_SURFACE = { pinStart: pinStart, pinCan: pinCan, paint: paint, sheet: sheet, open: open, hint: hint, due: due, ids: ids, wayOf: wayOf, state: st, mark: mark, GROUPS: GR };
})();
