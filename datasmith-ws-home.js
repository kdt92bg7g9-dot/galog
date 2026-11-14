/* 홈 화면의 공방 (v3.19.0, 2026-11-14 대표 지시)
   · 처음: 「내 공방으로 시작하기 / 간단한 화면으로 시작하기」를 고릅니다(나중에 공방 설정에서 바꿀 수 있음).
   · 공방을 고른 분: 서비스 단추 목록 자리에 내가 꾸민 픽셀 공방이 보이고, 금고·반려동물 집·책상·운동 기구·우편함·계산대를 누르면 그 서비스로 갑니다(A·P·C·W·E·B).
   · 간단한 화면을 고른 분: 지금과 같은 목록 그대로.
   · 서버 함수(ds_ws_me)가 없으면(운영 SQL 실행 전) 아무것도 보이지 않습니다. 기억은 이 기기(ds.ws.*)와 서버의 공방 설정에만.
   · 화면 색은 홈 토큰(--coal·--white·--mid·--hair·--hair2)만 씁니다.
   · 되돌리기: index.html 의 이 파일 한 줄 삭제 */
(function () {
  'use strict';
  if (!/^\/(index\.html)?$/.test(location.pathname) || window.__dsWsHome) return; window.__dsWsHome = 1;
  var NAMES = { asset: '가계부', pet: '반려동물', cv: '이력서', workout: '운동', envelope: '경조사', business: '매출·손익' };
  var H = null, stage = null, loaded = false;
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function css() {
    if (document.getElementById('ds-ws-css')) return;
    var s = document.createElement('style'); s.id = 'ds-ws-css';
    s.textContent = '#ds-ws-home{position:relative;margin:14px 0 6px;border:1px solid var(--hair);background:var(--coal,transparent);border-radius:18px;padding:8px 4px 10px;display:flex;flex-direction:column;align-items:center}'
      + '#ds-ws-home canvas{display:block;cursor:pointer}#ds-ws-home .lb{position:absolute;inset:0;pointer-events:none}'
      + '#ds-ws-home .lb button{position:absolute;transform:translate(-50%,-100%);pointer-events:auto;min-height:28px;padding:0 9px;border-radius:8px;border:1px solid var(--hair2);background:var(--bg,#141416);color:var(--white,#F4F3EF);font:inherit;font-size:11.5px;font-weight:700;white-space:nowrap;cursor:pointer}'
      + '#ds-ws-home .ft{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin-top:6px}#ds-ws-home .ft a,#ds-ws-home .ft button{min-height:38px;display:inline-flex;align-items:center;padding:0 14px;border-radius:999px;border:1px solid var(--hair2);background:none;color:var(--white,inherit);font:inherit;font-size:12.5px;text-decoration:none;cursor:pointer}'
      + '#ds-ws-pick{margin:14px 0 6px;padding:16px;border:1px solid var(--hair2);border-radius:18px;background:var(--coal,transparent)}#ds-ws-pick h2{margin:0 0 4px;font-size:16px}#ds-ws-pick p{margin:0 0 12px;font-size:13px;color:var(--mid)}'
      + '#ds-ws-pick .o{display:grid;grid-template-columns:1fr 1fr;gap:10px}#ds-ws-pick .o button{display:flex;flex-direction:column;align-items:center;gap:6px;padding:12px 8px;border:1.5px solid var(--hair2);border-radius:14px;background:none;color:var(--white,inherit);font:inherit;cursor:pointer;text-align:center}'
      + '#ds-ws-pick .o img{width:100%;max-width:200px;image-rendering:pixelated}#ds-ws-pick .o b{font-size:14px}#ds-ws-pick .o small{font-size:12px;color:var(--mid);line-height:1.5}'
      + '#ds-ws-pick .lst{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;width:100%;max-width:200px}#ds-ws-pick .lst i{display:block;height:26px;border-radius:6px;border:1px solid var(--hair2)}'
      + '#ds-ws-pick .later{margin-top:10px;min-height:40px;background:none;border:0;color:var(--mid);font:inherit;font-size:12.5px;text-decoration:underline;cursor:pointer}'
      + '#ds-ws-home .lb button:focus-visible,#ds-ws-pick button:focus-visible{outline:2px solid var(--white,#F4F3EF);outline-offset:2px}';
    document.head.appendChild(s);
  }
  function need(cb) {
    if (window.WS_CAT && window.WS_ENGINE) return cb();
    if (loaded) return setTimeout(function () { need(cb); }, 100); loaded = true;
    ['/workshop/ws-catalog.js', '/workshop/ws-engine.js'].forEach(function (src, i) { var s = document.createElement('script'); s.src = src; s.async = false; if (i === 1) s.onload = function () { cb(); }; document.head.appendChild(s); });
  }
  function dock(show) { var d = document.getElementById('os-dock'); if (d) d.style.display = show ? '' : 'none'; }
  function mountStage(lay, av) {
    need(function () {
      css();
      var box = document.getElementById('ds-ws-home');
      if (!box) { box = document.createElement('section'); box.id = 'ds-ws-home'; box.setAttribute('aria-label', '내 공방 — 물건을 누르면 그 서비스로 갑니다'); box.setAttribute('data-ds-new', '2026-11-14');
        box.innerHTML = '<div style="width:100%;display:flex;justify-content:center"><canvas></canvas></div><div class="lb"></div><div class="ft"><a href="/workshop/?tab=edit">공방 꾸미기</a><a href="/workshop/?tab=explore">이웃 공방</a><button type="button" data-ws="list">목록으로 보기</button></div>';
        var d = document.getElementById('os-dock'); if (!d) return; d.parentNode.insertBefore(box, d);
        box.addEventListener('click', function (e) { var b = e.target.closest('[data-svc]'); if (b) return go(b.getAttribute('data-svc')); var lt = e.target.closest('[data-ws=list]'); if (lt) { var dd = document.getElementById('os-dock'), vis = dd && dd.style.display !== 'none'; dock(!vis); lt.textContent = vis ? '목록으로 보기' : '목록 접기'; } });
      }
      dock(false);
      if (stage) stage.stop();
      stage = new window.WS_ENGINE.Stage(box.querySelector('canvas'), { maxW: 560 });
      stage.set(lay, av); stage.start();
      stage.onTap(function (h) { if (!h) return; if (h.type === 'avatar') return (location.href = '/workshop/?tab=avatar'); if (h.type === 'item' && h.d) { if (h.d.s) return go(h.d.s); if (h.d.walk) return go('pet'); } });
      var lb = box.querySelector('.lb'), t = 0;
      function labels() { var cv = box.querySelector('canvas'); lb.innerHTML = stage.anchors().map(function (a) { return '<button type="button" data-svc="' + a.s + '" style="left:' + (a.x + cv.offsetLeft).toFixed(0) + 'px;top:' + (a.y + cv.offsetTop).toFixed(0) + 'px">' + esc(NAMES[a.s]) + '</button>'; }).join(''); }
      stage.onRender(function () { if (!t) t = setTimeout(function () { t = 0; labels(); }, 40); }); labels();
    });
  }
  function go(s) { var u = (H && H.urls && H.urls[s]) || ('/' + s + '/'); location.href = u; }
  function chooser() {
    if (document.getElementById('ds-ws-pick')) return;
    var later = +ls('ds.ws.later') || 0; if (Date.now() - later < 3 * 864e5) return;
    need(function () {
      css();
      var C = window.WS_CAT, img = ''; try { img = window.WS_ENGINE.snapshot(C.defaultLayout('wood'), C.DEFAULT_AV); } catch (e) {}
      var el = document.createElement('section'); el.id = 'ds-ws-pick'; el.setAttribute('data-ds-new', '2026-11-14');
      el.innerHTML = '<h2>홈 화면을 고르시길 바랍니다</h2><p>내가 꾸민 장인의 공방에서 물건을 눌러 서비스로 가거나, 지금처럼 간단한 목록으로 쓸 수 있습니다. 나중에 언제든 바꿀 수 있습니다.</p>'
        + '<div class="o"><button type="button" data-c="ws"><img alt="" src="' + img + '"><b>내 공방으로 시작하기</b><small>금고를 누르면 가계부, 반려동물 집을 누르면 반려동물로 갑니다</small></button>'
        + '<button type="button" data-c="plain"><span class="lst" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></span><b>간단한 화면으로 시작하기</b><small>지금처럼 서비스 단추 목록으로 씁니다</small></button></div>'
        + '<button type="button" class="later" data-c="later">나중에 고르기</button>';
      var d = document.getElementById('os-dock'); if (!d) return; d.parentNode.insertBefore(el, d);
      el.addEventListener('click', function (e) {
        var b = e.target.closest('[data-c]'); if (!b) return; var c = b.getAttribute('data-c');
        if (c === 'ws') { location.href = '/workshop/'; return; }
        if (c === 'later') { ls('ds.ws.later', String(Date.now())); el.remove(); return; }
        ls('ds.ws.mode', 'plain'); el.remove();
        try { Promise.resolve(H.sb.rpc('ds_ws_mode', { p_mode: 'plain' })).catch(function () {}); } catch (x) {}
      });
    });
  }
  function run(h) {
    H = h || window.DS_HOME; if (!H || !H.sb) return;
    /* 이 기기에 기억한 공방을 먼저 그리고, 서버 값으로 맞춥니다 */
    var cache = null; try { cache = JSON.parse(ls('ds.ws.cache') || 'null'); } catch (e) {}
    if (ls('ds.ws.mode') === 'ws' && cache && cache.l) mountStage(cache.l, cache.a);
    Promise.resolve(H.sb.rpc('ds_ws_me')).then(function (r) {
      if (!r || r.error || !r.data) return;   /* 함수가 아직 없으면 조용히 */
      var p = r.data.profile;
      if (!p) { ls('ds.ws.mode', null); return chooser(); }
      ls('ds.ws.mode', p.mode);
      if (p.mode === 'ws' && p.layout) { ls('ds.ws.cache', JSON.stringify({ l: p.layout, a: p.avatar, m: p.mode })); mountStage(p.layout, Object.assign({}, (window.WS_CAT && window.WS_CAT.DEFAULT_AV) || {}, p.avatar || {})); }
      else if (p.mode === 'ws' && !p.layout) chooser();
      else { var b = document.getElementById('ds-ws-home'); if (b) b.remove(); if (stage) stage.stop(); dock(true); }
    }).catch(function () {});
  }
  window.addEventListener('ds:home-ready', function (e) { run(e.detail); });
  if (window.DS_HOME) run(window.DS_HOME);
})();
