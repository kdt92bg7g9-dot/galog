/* 가록 화면 효과(2026-11-25 대표 「서비스를 넘어갈 때 넘어가는구나 알 수 있게 · 누를 때 효과가 너무 미미하다」)
   ① 서비스 넘어가기: 가계부 · 반려동물 · 육아 · 다이어리로 가는 링크를 누르면, 누른 자리에서 그 서비스 색이 화면을 채우며 아이콘 · 이름이 떠오르고,
      새 화면이 열리면 같은 색 막이 걷히며 시작합니다(이 탭에만 잠깐 기억 — sessionStorage).
   ② 누를 때: 누른 자리에서 둥근 물결이 퍼집니다(화면 위 따로 그린 층이라 단추 모양 · 배치를 건드리지 않음).
   ③ 탭을 바꾸면 본문 카드가 차례로 떠오릅니다.
   기기의 「동작 줄이기」를 켜면 모두 끕니다. 저장 · 기록은 건드리지 않습니다. */
(function () {
  if (window.__galogFx) return; window.__galogFx = 1;
  /* 화면 빨리 켜지게(2026-11-27 대표): 판 번호가 붙은 화면 코드 · 모양 파일을 기기에 담아 두는 /sw.js 를 모든 화면에서 켭니다(이용자 기록 · 서버 요청은 담지 않음) */
  try { if ('serviceWorker' in navigator && location.protocol === 'https:') window.addEventListener('load', function () { setTimeout(function () { navigator.serviceWorker.register('/sw.js').catch(function () {}); }, 1500); }); } catch (e) {}
  var RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  /* 화면 이동 효과(색 막 · 탭 바꿀 때 떠오름)는 2026-11-28 대표 「이동할 때 쓰는 애니메이션은 다 없애 줘」로 끔 — 누른 자리 물결(②)만 남김. 다시 켜려면 MOVE 를 true 로 */
  var MOVE = false;
  var SV = {
    home: { c: '#2B2622', n: '홈', i: '<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-6h4v6"/>' },
    ledger: { c: '#A8432F', n: '가계부', i: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18"/>' },
    pet: { c: '#3C5A73', n: '반려동물', i: '<circle cx="7" cy="9" r="2"/><circle cx="17" cy="9" r="2"/><circle cx="10" cy="5" r="1.7"/><circle cx="14" cy="5" r="1.7"/><path d="M8 16c0-2.5 1.8-4 4-4s4 1.5 4 4-1.8 3-4 3-4-.5-4-3z"/>' },
    baby: { c: '#8C4A5E', n: '육아', i: '<circle cx="12" cy="8" r="4"/><path d="M5 21a7 7 0 0 1 14 0"/>' },
    care: { c: '#6B4F5E', n: '다이어리', i: '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>' }
  };
  function keyOf(path) {
    if (/[?&]go=glance/.test(String(path || ''))) return 'home';
    var p = String(path || '').replace(/^https?:\/\/[^/]+/, '').replace(/^\/(kr|en)(?=\/)/, '').split(/[?#]/)[0];
    if (/^\/(ledger|semteo)\//.test(p)) return 'ledger';
    if (/^\/(care\/)?pet\//.test(p)) return 'pet';
    if (/^\/(care\/)?baby\//.test(p)) return 'baby';
    if (/^\/care\/?$/.test(p)) return 'care';
    return '';
  }
  var HERE = keyOf(location.pathname + location.search);
  function here() { return document.documentElement.getAttribute('data-gl-home') === '1' ? 'home' : HERE; }
  var css = document.createElement('style'); css.id = 'galog-fx-css';
  css.textContent = [
    '#gfx-cover{position:fixed;inset:0;z-index:2147483200;display:grid;place-items:center;pointer-events:none;background:var(--c);color:#fff}',
    '#gfx-cover .in{display:flex;flex-direction:column;align-items:center;gap:14px}',
    '#gfx-cover .ic{width:84px;height:84px;border-radius:26px;display:grid;place-items:center;background:rgba(255,255,255,.18)}',
    '#gfx-cover .ic svg{width:42px;height:42px;stroke:#fff}',
    '#gfx-cover b{font:800 28px/1.2 "Pretendard Variable",Pretendard,system-ui,sans-serif;letter-spacing:-.03em}',
    '#gfx-cover.go{clip-path:circle(0 at var(--x) var(--y));animation:gfxOpen .46s cubic-bezier(.65,0,.35,1) forwards}',
    '#gfx-cover.go .in{opacity:0;transform:scale(.7) translateY(10px);animation:gfxPop .36s .2s cubic-bezier(.34,1.56,.64,1) forwards}',
    '#gfx-cover.come{animation:gfxLeave .5s .12s cubic-bezier(.65,0,.35,1) forwards}',
    '#gfx-cover.come .in{animation:gfxOut .32s ease forwards}',
    '@keyframes gfxOpen{to{clip-path:circle(150vmax at var(--x) var(--y))}}',
    '@keyframes gfxPop{to{opacity:1;transform:none}}',
    '@keyframes gfxOut{to{opacity:0;transform:scale(1.12) translateY(-8px)}}',
    '@keyframes gfxLeave{from{clip-path:inset(0 0 0 0)}to{clip-path:inset(0 0 100% 0)}}',
    '.gfx-rip{position:fixed;z-index:2147483100;pointer-events:none;width:12px;height:12px;margin:-6px 0 0 -6px;border-radius:50%;background:var(--c,currentColor);opacity:.28;transform:scale(0);animation:gfxRip .55s cubic-bezier(.2,.7,.3,1) forwards}',
    '@keyframes gfxRip{to{transform:scale(var(--s,9));opacity:0}}',
    ':is(button,a.opt,a.btn,.opt,.pk,.qi,.gr-tile,.gk,.pa-row,.bs-row,.bs-tile,.gq-paste,[data-act],[data-q]):not(:disabled){transition:transform .22s cubic-bezier(.34,1.56,.64,1)}',
    ':is(button,a.opt,a.btn,.opt,.pk,.qi,.gr-tile,.gk,.pa-row,.bs-row,.bs-tile,.gq-paste,[data-act],[data-q]):not(:disabled):active{transform:scale(.955)}',
    '.gfx-stage>*{animation:gfxUp .42s cubic-bezier(.2,.8,.2,1) both}',
    '.gfx-stage>*:nth-child(2){animation-delay:.04s}.gfx-stage>*:nth-child(3){animation-delay:.08s}.gfx-stage>*:nth-child(4){animation-delay:.12s}.gfx-stage>*:nth-child(5){animation-delay:.16s}.gfx-stage>*:nth-child(n+6){animation-delay:.2s}',
    '@keyframes gfxUp{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}',
    '@media (prefers-reduced-motion:reduce){#gfx-cover,#gfx-cover .in,.gfx-rip,.gfx-stage>*{animation:none!important}#gfx-cover{display:none}}'
  ].join('\n');
  (document.head || document.documentElement).appendChild(css);

  function cover(k, cls, x, y) {
    var s = SV[k]; if (!s) return null;
    var d = document.createElement('div'); d.id = 'gfx-cover'; d.className = cls; d.setAttribute('aria-hidden', 'true');
    d.style.setProperty('--c', s.c); d.style.setProperty('--x', (x == null ? 50 : x) + (x == null ? '%' : 'px')); d.style.setProperty('--y', (y == null ? 50 : y) + (y == null ? '%' : 'px'));
    d.innerHTML = '<div class="in"><span class="ic"><svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + s.i + '</svg></span><b>' + s.n + '</b></div>';
    document.documentElement.appendChild(d); return d;
  }

  /* ① 새 화면이 열릴 때: 넘어올 때 남긴 색 막을 걷어 냄 */
  var inKey = ''; try { var iv = (sessionStorage.getItem('ds.fx.in') || '').split('|'); sessionStorage.removeItem('ds.fx.in'); if (iv[0] && Date.now() - (+iv[1] || 0) < 8000 && (iv[0] === HERE || iv[0] === 'home')) inKey = iv[0]; } catch (e) {}
  if (MOVE && inKey && !RM && SV[inKey]) {
    var d0 = cover(inKey, ''); /* 머리에서 바로 덮어 깜박임이 없게 — 화면이 준비되면 걷음 */
    var start = function () { if (!d0) return; setTimeout(function () { d0.className = 'come'; setTimeout(function () { if (d0.parentNode) d0.remove(); }, 800); }, 60); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  }

  /* ① 다른 서비스로 가는 링크를 누를 때 */
  document.addEventListener('click', function (e) {
    if (!MOVE || RM || e.defaultPrevented || e.button > 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
    var a = e.target && e.target.closest && e.target.closest('a[href],[data-href],#ds-pick [data-pick]'); if (!a) return;
    if (a.target && a.target !== '_self') return;
    var href = a.getAttribute('href') || a.getAttribute('data-href') || ({ asset: '/ledger/', pet: '/pet/', baby: '/baby/' }[a.getAttribute('data-pick')] || ''), k = keyOf(href);
    if (!k || k === here() || /^(mailto|tel):/.test(href)) return;
    e.preventDefault(); e.stopPropagation();
    try { sessionStorage.setItem('ds.fx.in', k + '|' + Date.now()); } catch (x) {}
    var d = cover(k, 'go', e.clientX || innerWidth / 2, e.clientY || innerHeight / 2);
    setTimeout(function () { location.href = href; }, d ? 430 : 0);
    setTimeout(function () { if (d && d.parentNode) d.remove(); }, 4000);   /* 뒤로 가기로 돌아왔을 때 막이 남지 않게 */
  }, true);
  /* 가계부 안에서 홈 ↔ 가계부를 바꿀 때(같은 화면 안)도 같은 색 막으로 */
  document.addEventListener('click', function (e) {
    if (!MOVE || RM) return;
    var b = e.target && e.target.closest && e.target.closest('[data-glance],.gl-svc [data-sp]'); if (!b) return;
    var k = b.hasAttribute('data-glance') ? 'home' : 'ledger'; if (k === here()) return;
    var d = cover(k, 'go', e.clientX || innerWidth / 2, e.clientY || innerHeight / 2); if (!d) return;
    setTimeout(function () { d.className = 'come'; setTimeout(function () { if (d.parentNode) d.remove(); }, 800); }, 520);
  }, true);
  window.addEventListener('pageshow', function (e) { if (e.persisted) { var d = document.getElementById('gfx-cover'); if (d) d.remove(); } });

  /* ② 누른 자리의 물결 */
  var ACC = function (el) { var c = ''; try { c = getComputedStyle(el).getPropertyValue('--c') || getComputedStyle(document.documentElement).getPropertyValue('--u-acc'); } catch (e) {} return (c || '#A8432F').trim(); };
  document.addEventListener('pointerdown', function (e) {
    if (RM || e.button > 0) return;
    var b = e.target && e.target.closest && e.target.closest('button,a.opt,a.btn,.opt,[data-act],[data-q],label.bs-tile'); if (!b || b.disabled) return;
    var r = b.getBoundingClientRect(), big = Math.max(r.width, r.height);
    var s = document.createElement('span'); s.className = 'gfx-rip'; s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px';
    s.style.setProperty('--c', ACC(b)); s.style.setProperty('--s', Math.min(26, Math.max(5, big / 9)).toFixed(1));
    document.body.appendChild(s); setTimeout(function () { s.remove(); }, 650);
  }, { passive: true, capture: true });

  /* ③ 탭을 바꾸면 본문이 차례로 떠오름 */
  document.addEventListener('click', function (e) {
    if (!MOVE || RM) return;
    var t = e.target && e.target.closest && e.target.closest('#tabs [data-tab],#ds-tabs [data-t],[role=tab],.subtabs button,.bb-tabs button');
    if (!t) return;
    setTimeout(function () { var v = document.getElementById('view'); if (!v) return; v.classList.remove('gfx-stage'); void v.offsetWidth; v.classList.add('gfx-stage'); setTimeout(function () { v.classList.remove('gfx-stage'); }, 700); }, 30);
  }, true);
})();

/* 맨 위에서 당겨 새로 고침(2026-11-29 대표 「스크롤 맨 위로 하면 모든 페이지에 최신으로 새로고침」): 화면 맨 위에서 손가락으로 아래로 당겼다 놓으면 최신 화면으로 다시 불러옵니다.
   창(시트) · 입력 중 · 안쪽에서 스크롤 중 · 지도 위 · 둘러보기 중에는 동작하지 않습니다. 돌아가는 그림 없이 알약 글자만(「당겨서 새로 고침」 → 「놓으면 새로 고칩니다」). 저장은 건드리지 않습니다 */
(function () {
  if (window.DS_PULL || window.top !== window || !('ontouchstart' in window)) { if (!window.DS_PULL) window.DS_PULL = { on: false }; if (!('ontouchstart' in window) || window.top !== window) return; }
  var y0 = null, x0 = 0, d = 0, el = null, NEED = 96;
  function busy(t) {
    try {
      if (window.scrollY > 0 || (document.scrollingElement && document.scrollingElement.scrollTop > 0)) return true;
      var a = document.activeElement; if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return true; if (a && a.isContentEditable) return true;
      if (document.querySelector('#sheetWrap:not([hidden]), .sheet-wrap.on, .modal.on, .sheet.on, #modal.on, #ds-acsh, #ds-sf-all, #ds-rt, #ds-t1, #ds-tr, #fh, #fam-sh, #ds-cp, #ds-lock, #pinBar, #ds-pin, #cn-sh, [data-pull-off]')) return true;
      for (var n = t; n && n !== document.body && n.nodeType === 1; n = n.parentNode) {
        if (n.scrollTop > 0) return true;
        if (/^(CANVAS|INPUT|TEXTAREA|SELECT)$/.test(n.tagName) || (n.classList && (n.classList.contains('leaflet-container') || n.classList.contains('map'))) || n.hasAttribute('data-map')) return true;
        var ox = getComputedStyle(n).overflowX; if ((ox === 'auto' || ox === 'scroll') && n.scrollWidth > n.clientWidth + 4) return true;   /* 옆으로 미는 줄 위에서는 끔 */
      }
    } catch (e) { return true; }
    return false;
  }
  function pill() {
    if (el) return el; el = document.createElement('div'); el.id = 'ds-pull'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
    el.style.cssText = 'position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 10px);transform:translate(-50%,-80px);z-index:2147483000;padding:10px 16px;border-radius:999px;background:var(--u-ink,#1F1B16);color:var(--u-surf,#FBF8F2);font:700 13px/1.2 inherit;white-space:nowrap;pointer-events:none;opacity:0;box-shadow:0 10px 24px -12px rgba(20,16,12,.7)';
    document.body.appendChild(el); return el;
  }
  function hide() { if (el) { el.style.transition = 'transform .18s ease, opacity .18s ease'; el.style.transform = 'translate(-50%,-80px)'; el.style.opacity = '0'; } y0 = null; d = 0; }
  document.addEventListener('touchstart', function (e) { y0 = null; if (e.touches.length !== 1 || busy(e.target)) return; y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; d = 0; }, { passive: true });
  document.addEventListener('touchmove', function (e) {
    if (y0 == null) return; var t = e.touches[0]; d = t.clientY - y0;
    if (d < 0 || Math.abs(t.clientX - x0) > Math.max(30, d) || window.scrollY > 0) return hide();
    if (d < 24) return; var p = pill(), k = Math.min(1, d / NEED);
    p.style.transition = 'none'; p.style.opacity = String(Math.min(1, k * 1.4)); p.style.transform = 'translate(-50%,' + Math.round(-80 + 80 * k) + 'px)';
    p.textContent = d >= NEED ? '놓으면 새로 고칩니다' : '당겨서 새로 고침';
  }, { passive: true });
  document.addEventListener('touchend', function () {
    if (y0 == null) return; var go = d >= NEED && !busy(document.body); 
    if (!go) return hide();
    pill().textContent = '새로 고치는 중입니다'; y0 = null;
    setTimeout(function () { try { location.reload(); } catch (e) { hide(); } }, 120);
  }, { passive: true });
  document.addEventListener('touchcancel', hide, { passive: true });
  window.DS_PULL = { on: true, need: NEED };
})();
