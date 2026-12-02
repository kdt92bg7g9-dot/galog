/* 화면 이동 효과(@view-transition)가 빠른 이동으로 중간에 멈출 때 나는 「Transition was aborted」 알림을 조용히 처리(2026-11-27 품질 점검 — 화면 동작에는 영향 없음, 오류 기록만 어지럽힘) */
(function () { try { ['pagereveal', 'pageswap'].forEach(function (ev) { window.addEventListener(ev, function (e) { var t = e && e.viewTransition; if (!t) return; ['ready', 'finished', 'updateCallbackDone'].forEach(function (k) { try { if (t[k] && t[k].catch) t[k].catch(function () {}); } catch (x) {} }); }); }); } catch (e) {} })();
/* 가록 화면 모드 (다크 / 라이트 / 시스템) — 모든 서비스 공통 한 가지 설정
   · 저장: 이 기기 브라우저(localStorage 'ds-theme') 에만 저장. 서버·DB 로 보내지 않습니다.
   · 적용: <html data-ds-theme="dark|light"> (실제 적용값), data-ds-mode="system|dark|light" (선택값)
   · 시스템 모드는 기기의 다크/라이트 설정을 따라가며, 바뀌면 즉시 반영됩니다. */
(function () {
  if (window.DS_THEME) return;
  /* 저절로 커지는 확대만 막기(2026-11-22 대표 결정 「1」): 두 번 눌러 커지는 것(touch-action)과 아이폰에서 입력 칸을 누를 때 커지는 것(입력 글씨 16px 이상).
     손가락으로 벌리는 확대 · PC 확대는 접근성 때문에 그대로 둡니다 */
  try { var zs = document.createElement('style'); zs.id = 'ds-nozoom'; zs.textContent = 'html,body{touch-action:manipulation}@media (hover:none) and (pointer:coarse){input:not([type=checkbox]):not([type=radio]):not([type=range]),select,textarea{font-size:max(16px,1em)!important}}'; (document.head || document.documentElement).appendChild(zs); } catch (e) {}
  /* 아이폰 · 안드로이드 앱 안에서는 화면 확대를 막음(2026-11-23 대표 「불필요한 줌인이 되었는데 줌아웃이 안 된다」) — 앱 화면은 앱처럼 고정. 웹 브라우저는 위 기준 그대로 */
  try { if (/GalogApp\//.test(navigator.userAgent || '')) { var vp = document.querySelector('meta[name=viewport]'); if (!vp) { vp = document.createElement('meta'); vp.name = 'viewport'; (document.head || document.documentElement).appendChild(vp); } vp.setAttribute('content', 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover'); } } catch (e) {}
  /* 앱 잠금(Face ID, 2026-11-23): 아이폰 앱에서 잠금을 켠 휴대폰만 — 화면이 비치기 전에 가리고 datasmith-applock.js 를 불러옴(웹 브라우저는 그대로) */
  try { if (/GalogApp\//.test(navigator.userAgent || '') && localStorage.getItem('ds.applock.v1') === '1' && !window.DS_APPLOCK) {
    if (sessionStorage.getItem('ds.applock.ok') !== '1') { var lk = document.createElement('style'); lk.id = 'ds-lock-pre'; lk.textContent = 'html.ds-locked body{visibility:hidden}'; (document.head || document.documentElement).appendChild(lk); document.documentElement.classList.add('ds-locked'); }
    var me = document.currentScript, ls = document.createElement('script'); ls.src = '/datasmith-applock.js?v=96c3f1291b' + ((me && /\?v=[\w]+/.exec(me.src)) || [''])[0]; (document.head || document.documentElement).appendChild(ls);
  } } catch (e) {}
  /* 앱을 켠 직후 로고 「도장 찍기」(2026-11-29 대표 시안 1번): 앱 안에서, 앱을 켤 때 한 번만(sessionStorage). 인주색 家 칸이 찍히고 이름이 펼쳐진 뒤 사라짐 — 1.5초 안쪽.
     화면을 옮길 때의 로딩은 지금처럼 스켈레톤만. 기기의 「동작 줄이기」면 건너뜀. 저장 · 서버 요청 없음. */
  try { (function () {
    if (!/GalogApp\//.test(navigator.userAgent || '') || window.top !== window) return;
    if (sessionStorage.getItem('ds.intro') === '1') return; sessionStorage.setItem('ds.intro', '1');
    if (window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    var st = document.createElement('style'); st.id = 'ds-intro-css';
    st.textContent = '#ds-intro{position:fixed;inset:0;z-index:2147483647;background:#F3EEE3;display:flex;align-items:center;justify-content:center;gap:12px;transition:opacity .28s ease}#ds-intro.out{opacity:0;pointer-events:none}'
      + '#ds-intro img{width:72px;height:72px;display:block;animation:dsIntS .62s cubic-bezier(.3,1.5,.5,1) both}'
      + '#ds-intro b{font:900 36px/1.1 "Pretendard Variable",Pretendard,-apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;color:#1F1B16;letter-spacing:-1px;white-space:nowrap;overflow:hidden;max-width:0;opacity:0;animation:dsIntW .42s ease-out .5s both}'
      + '@keyframes dsIntS{0%{transform:translateY(-46vh) rotate(-14deg) scale(1.5);opacity:0}62%{transform:none;opacity:1}78%{transform:scale(1.12,.86)}100%{transform:none;opacity:1}}'
      + '@keyframes dsIntW{from{max-width:0;opacity:0}to{max-width:110px;opacity:1}}';
    var el = document.createElement('div'); el.id = 'ds-intro'; el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<img src="/brand/mark.svg" alt="" width="72" height="72"><b>가록</b>';
    var R = document.documentElement; R.appendChild(st); R.appendChild(el);
    var gone = function () { el.classList.add('out'); setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); if (st.parentNode) st.parentNode.removeChild(st); }, 320); };
    setTimeout(gone, 1450);
  })(); } catch (eI) {}
  /* 앱 안 휴대폰 기능(진동 · 바깥 링크는 Safari · 공유 창, 2026-11-23): 앱 안에서만 datasmith-native.js 를 불러옴 */
  try { if (/GalogApp\//.test(navigator.userAgent || '') && !window.DS_NATIVE) { var me2 = document.currentScript, ns = document.createElement('script'); ns.src = '/datasmith-native.js?v=07646e88c1' + ((me2 && /\?v=[\w]+/.exec(me2.src)) || [''])[0]; ns.defer = true; (document.head || document.documentElement).appendChild(ns); } } catch (e) {}
  var KEY = 'ds-theme', root = document.documentElement, mq = null;
  try { mq = window.matchMedia('(prefers-color-scheme: dark)'); } catch (e) {}
  var themed = /^\/(pet|cv|asset|business|workout|envelope|project)(\/|$)|^\/community(\/|$)/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, ''));
  /* 기본은 다크(대표 지시 2026-11-11). 「시스템」을 고른 사람만 기기 설정을 따라갑니다. 이미 라이트·다크를 고른 기기는 그대로 둡니다 */
  /* v3.14.2(2026-11-12 대표 지시): 예전에 라이트로 골라 둔 기기도 한 번 기본(다크)으로 되돌립니다. 화면 모양 설정만 바뀌고 기록은 건드리지 않습니다. */
  try { if (localStorage.getItem(KEY + '-rev') !== '2') { localStorage.removeItem(KEY); localStorage.setItem(KEY + '-rev', '2'); } } catch (e) {}
  /* 2026-11-19 대표 지시: 밝은 화면 하나만 — 어두운 화면 · 기기대로는 없앰. 예전에 고른 값은 지우지 않고 쓰지만 않습니다 */
  function mode() { return 'light'; }
  function eff(m) { return m === 'dark' ? 'dark' : m === 'light' ? 'light' : (mq && !mq.matches ? 'light' : 'dark'); }
  function apply() {
    var m = mode(), t = eff(m);
    root.setAttribute('data-ds-mode', m);
    root.setAttribute('data-ds-theme', t);
    root.setAttribute('data-theme', t);   /* 홈·내 계정 등 data-theme 로 색을 정하는 화면도 같은 설정을 따릅니다 */
    if (themed) root.setAttribute('data-ds-themed', '1');
    try {
      var mt = document.querySelector('meta[name="theme-color"]');
      if (!mt && document.head) { mt = document.createElement('meta'); mt.name = 'theme-color'; document.head.appendChild(mt); }
      if (mt && themed) mt.setAttribute('content', t === 'dark' ? '#0A0A0B' : '#F4F3EF');
    } catch (e) {}
    try { document.dispatchEvent(new CustomEvent('ds:theme', { detail: { mode: m, theme: t } })); } catch (e) {}
  }
  window.DS_THEME = {
    get: mode,
    effective: function () { return eff(mode()); },
    set: function () { apply(); }
  };
  apply();

  /* 글자 크기(v3.49.0, 2026-11-16 대표 지시 — 10대부터 60대까지): 보통 · 크게 · 아주 크게.
     이 기기 브라우저(localStorage 'ds-fs')에만 저장하고, 모든 가록 화면을 같은 비율로 키웁니다(<html data-ds-fs>). 기록은 건드리지 않습니다. */
  var FKEY = 'ds-fs', FS = { '1': 1, '2': 1.12, '3': 1.25 };
  function fsGet() { var v = null; try { v = localStorage.getItem(FKEY); } catch (e) {} return FS[v] ? v : '1'; }
  function fsApply() { var v = fsGet(); if (v === '1') root.removeAttribute('data-ds-fs'); else if (root.getAttribute('data-ds-fs') !== v) root.setAttribute('data-ds-fs', v); }
  (function () {
    var st = document.createElement('style'); st.id = 'ds-fs-style';
    st.textContent = 'html[data-ds-fs="2"]{zoom:1.12}html[data-ds-fs="3"]{zoom:1.25}html[data-ds-fs]{overflow-x:clip}html[data-ds-fs] body{overflow-x:clip}'
      /* 2026-11-19 대표 지적(글자를 키우면 떠 있는 창이 화면 밖으로 나가는 곳들): 키운 비율만큼 화면 너비 계산이 어긋나므로, 떠 있는 창들의 최대 너비를 키운 비율로 나눠 다시 잡습니다 */
      + 'html[data-ds-fs="2"] :is(#ds-chat,#ds-coach,#ds-fb,#dsi-pop,#ds-live,#ds-rect,#ds-beta-bub,#ds-cnpop,#ds-eng,#ds-acsh .sh,#ds-skin-sh .sh){max-width:calc(100vw / 1.12 - 24px)!important}'
      + 'html[data-ds-fs="3"] :is(#ds-chat,#ds-coach,#ds-fb,#dsi-pop,#ds-live,#ds-rect,#ds-beta-bub,#ds-cnpop,#ds-eng,#ds-acsh .sh,#ds-skin-sh .sh){max-width:calc(100vw / 1.25 - 24px)!important}';
    (document.head || root).appendChild(st);
  })();
  fsApply();
  window.DS_THEME.fontSize = function (v) { if (v === undefined) return fsGet(); try { if (v === '1') localStorage.removeItem(FKEY); else localStorage.setItem(FKEY, FS[v] ? v : '1'); } catch (e) {} fsApply(); try { document.dispatchEvent(new CustomEvent('ds:fs', { detail: { size: fsGet() } })); } catch (e) {} };
  window.addEventListener('storage', function (e) { if (e.key === FKEY) fsApply(); });
  /* 조부모 보기 모드(2026-11-27 대표 지시): 켜면 글자를 「아주 크게」로 바꾸고, 홈 맨 위에 가족 소식(사진 · 오늘 숫자) · 건강 수첩만 먼저 보입니다(/datasmith-family.js).
     끄면 켜기 전 글자 크기로 돌아갑니다. 이 기기에만 저장합니다(ds.easy). */
  window.DS_THEME.easy = function (on) {
    var EZ = 'ds.easy', EZF = 'ds.easy.fs';
    if (on === undefined) { try { return localStorage.getItem(EZ) === '1'; } catch (e) { return false; } }
    try { if (on) { if (localStorage.getItem(EZ) !== '1') localStorage.setItem(EZF, fsGet()); localStorage.setItem(EZ, '1'); window.DS_THEME.fontSize('3'); }
      else { var f = localStorage.getItem(EZF) || '1'; localStorage.removeItem(EZ); localStorage.removeItem(EZF); window.DS_THEME.fontSize(FS[f] ? f : '1'); } } catch (e) {}
    try { document.dispatchEvent(new CustomEvent('ds:easy', { detail: { on: !!on } })); } catch (e) {}
  };
  /* 글자 크기 선택 상자 — DS_THEME.mountFs(요소) */
  window.DS_THEME.mountFs = function (el) {
    if (!el) return;
    var L = [['1', '보통'], ['2', '크게'], ['3', '아주 크게']];
    function draw() {
      var v = fsGet();
      el.innerHTML = '<div class="ds-th-t">글자 크기</div><div class="ds-th-seg" role="radiogroup" aria-label="글자 크기">'
        + L.map(function (x, i) { return '<button type="button" role="radio" aria-checked="' + (v === x[0]) + '" data-fs="' + x[0] + '" style="white-space:nowrap;font-size:' + (13 + i) + 'px">' + x[1] + '</button>'; }).join('')
        + '</div><div class="ds-th-s">모든 가록 화면의 글자와 단추를 함께 키웁니다. 이 기기에만 적용됩니다.</div>'
        + (function () { var on = window.DS_THEME.easy(); if (!on) return '';   /* 조부모 보기 모드는 걷어냄(2026-11-29 대표 「이건 없애도 될 것 같고」) — 이미 켜 둔 기기에서만 끌 수 있게 보임 */ return '<button type="button" data-ds-easy="1" role="switch" aria-checked="' + on + '" data-ds-new="2026-11-27" style="display:flex;align-items:center;gap:12px;width:100%;min-height:60px;margin-top:12px;padding:10px 14px;border-radius:14px;border:1.5px solid ' + (on ? 'var(--u-acc,#A8432F)' : 'var(--u-hair2,rgba(31,27,22,.25))') + ';background:var(--u-surf,#FBF8F2);color:var(--u-ink,#1F1B16);font:inherit;text-align:left;cursor:pointer">'
          + '<span style="flex:1;display:flex;flex-direction:column;gap:2px"><b style="font-size:15.5px">조부모 보기 모드</b><small style="font-size:13px;color:var(--u-mid,#6B6359)">아주 큰 글씨 · 「오늘」에 가족 소식과 건강 수첩 먼저</small></span>'
          + '<span aria-hidden="true" style="flex:none;width:46px;height:28px;border-radius:999px;position:relative;background:' + (on ? 'var(--u-acc,#A8432F)' : 'var(--u-hair2,rgba(31,27,22,.25))') + '"><i style="position:absolute;top:3px;' + (on ? 'right:3px' : 'left:3px') + ';width:22px;height:22px;border-radius:50%;background:#fff"></i></span></button>'; })();
    }
    draw();
    el.addEventListener('click', function (e) { var z = e.target.closest('button[data-ds-easy]'); if (z) { window.DS_THEME.easy(!window.DS_THEME.easy()); return draw(); } var b = e.target.closest('button[data-fs]'); if (!b) return; window.DS_THEME.fontSize(b.getAttribute('data-fs')); draw(); });
  };
  /* Asset(Next.js)는 화면을 다시 그리며 <html> 속성을 지울 수 있어 즉시 복원합니다 */
  try {
    new MutationObserver(function () {
      var m = mode(), t = eff(m);
      if (root.getAttribute('data-ds-theme') !== t) root.setAttribute('data-ds-theme', t);
      if (root.getAttribute('data-theme') !== t) root.setAttribute('data-theme', t);
      if (root.getAttribute('data-ds-mode') !== m) root.setAttribute('data-ds-mode', m);
      if (themed && root.getAttribute('data-ds-themed') !== '1') root.setAttribute('data-ds-themed', '1');
      if (fsGet() !== '1' && root.getAttribute('data-ds-fs') !== fsGet()) root.setAttribute('data-ds-fs', fsGet());
    }).observe(root, { attributes: true, attributeFilter: ['data-ds-theme', 'data-ds-mode', 'data-ds-themed', 'data-theme', 'data-ds-fs'] });
  } catch (e) {}
  try { if (mq) (mq.addEventListener ? mq.addEventListener('change', apply) : mq.addListener(apply)); } catch (e) {}
  window.addEventListener('storage', function (e) { if (e.key === KEY) apply(); });
  /* 화면 모드 선택 상자 — 어디서든 DS_THEME.mount(요소) 로 같은 모양을 그립니다 */
  window.DS_THEME.mount = function (el) {
    if (el) { el.hidden = true; el.style.display = 'none'; } return;   /* 화면 모드 고르기를 없앰(2026-11-19) */
    if (!el) return;
    var L = [['system', '시스템'], ['light', '라이트'], ['dark', '다크']];
    function draw() {
      var m = mode();
      el.innerHTML = '<div class="ds-th-t">화면 모드</div><div class="ds-th-seg" role="radiogroup" aria-label="화면 모드">'
        + L.map(function (x) { return '<button type="button" role="radio" aria-checked="' + (m === x[0]) + '" data-m="' + x[0] + '">' + x[1] + '</button>'; }).join('')
        + '</div><div class="ds-th-s">' + (m === 'system' ? '기기의 다크/라이트 설정을 따라갑니다.' : '이 기기에서는 항상 ' + (m === 'dark' ? '다크' : '라이트') + ' 모드로 보입니다.') + ' 모든 가록 서비스에 똑같이 적용됩니다.</div>';
    }
    draw();
    if (!el.nextElementSibling || !el.nextElementSibling.hasAttribute('data-ds-fsbox')) { var fb = document.createElement('div'); fb.setAttribute('data-ds-fsbox', '1'); fb.setAttribute('data-ds-new', '2026-11-16'); fb.style.marginTop = '14px'; el.parentNode && el.parentNode.insertBefore(fb, el.nextSibling); window.DS_THEME.mountFs(fb); }
    el.addEventListener('click', function (e) { var b = e.target.closest('button[data-m]'); if (!b) return; window.DS_THEME.set(b.getAttribute('data-m')); draw(); });
    var on = function () { if (!el.isConnected) { document.removeEventListener('ds:theme', on); return; } draw(); };
    document.addEventListener('ds:theme', on);
  };
  /* 위쪽 줄의 화면 모드 단추(2026-11-18 대표 지시 「시스템 | 다크 | 라이트 버튼 상단에 삽입」): 넓은 화면은 세 칸을 나란히, 좁은 화면은 지금 모드 한 칸만 보이고 누를 때마다 다음 모드로.
     자리는 data-ds-thbar 가 붙은 요소(공통 위쪽 줄 #cb-theme · 홈 #os-theme). 설정은 지금처럼 이 기기에만 저장합니다. */
  var TB = [['system', '시스템', '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>'], ['dark', '다크', '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>'], ['light', '라이트', '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>']];
  window.DS_THEME.mountBar = function (el) {
    if (el) { el.hidden = true; el.style.display = 'none'; } return;   /* 화면 모드 단추를 없앰(2026-11-19) */
    if (!el || el.getAttribute('data-ds-thbar') === 'on') return;
    el.setAttribute('data-ds-thbar', 'on'); el.className = (el.className ? el.className + ' ' : '') + 'ds-thb'; el.setAttribute('role', 'radiogroup'); el.setAttribute('aria-label', '화면 모드');
    function draw() {
      var m = mode();
      el.innerHTML = TB.map(function (x) { return '<button type="button" role="radio" aria-checked="' + (m === x[0]) + '" data-m="' + x[0] + '" title="화면 모드: ' + x[1] + '"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + x[2] + '</svg><span>' + x[1] + '</span></button>'; }).join('');
    }
    draw();
    el.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-m]'); if (!b) return;
      var narrow = false; try { narrow = window.matchMedia('(max-width:859px)').matches; } catch (er) {}
      var to = b.getAttribute('data-m');
      if (narrow) { var i = 0; TB.forEach(function (x, k) { if (x[0] === mode()) i = k; }); to = TB[(i + 1) % TB.length][0]; }
      window.DS_THEME.set(to); draw();
      if (narrow) { var nb = el.querySelector('button[aria-checked=true]'); if (nb) try { nb.focus(); } catch (er) {} }
    });
    var on = function () { if (!el.isConnected) { document.removeEventListener('ds:theme', on); return; } draw(); };
    document.addEventListener('ds:theme', on);
  };
  window.DS_THEME.bars = function () { try { [].forEach.call(document.querySelectorAll('[data-ds-thbar]'), function (el) { window.DS_THEME.mountBar(el); }); } catch (e) {} };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', window.DS_THEME.bars); else window.DS_THEME.bars();
  if (!document.getElementById('ds-thb-style')) {
    var sb = document.createElement('style'); sb.id = 'ds-thb-style';
    sb.textContent = '.ds-thb{display:inline-flex;align-items:center;gap:2px;flex:none;padding:3px;border:1px solid rgba(244,243,239,.22);border-radius:999px;margin:0 4px}'
      + '.ds-thb button{display:inline-flex;align-items:center;gap:5px;min-height:30px;padding:0 10px;border:0;border-radius:999px;background:none;color:rgba(244,243,239,.72);font:inherit;font-size:12px;font-weight:600;line-height:1;cursor:pointer;white-space:nowrap}'
      + '.ds-thb button:hover{color:#fff}.ds-thb button[aria-checked=true]{background:rgba(244,243,239,.16);color:#fff}'
      + '.ds-thb button:focus-visible{outline:2px solid #C3B4F2;outline-offset:1px}'
      + '@media (max-width:859px){.ds-thb{padding:0;border:0;margin:0}.ds-thb button{display:none;width:42px;height:42px;min-height:0;padding:0;justify-content:center;border-radius:13px;color:rgba(244,243,239,.82)}.ds-thb button[aria-checked=true]{display:inline-flex;background:none}.ds-thb button span{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}.ds-thb button svg{width:19px;height:19px}}'
      + '@media (max-width:767px){.ds-thb button{width:38px;height:38px}}@media (max-width:359px){.ds-thb{display:none}}';
    (document.head || root).appendChild(sb);
  }
  /* 공통 모양 (서비스 색 변수가 있으면 따르고 없으면 기본값) */
  if (!document.getElementById('ds-th-style')) {
    var st = document.createElement('style'); st.id = 'ds-th-style';
    st.textContent = '.ds-th-card{max-width:848px;width:calc(100% - 32px);margin:0 auto 14px;padding:16px;box-sizing:border-box;background:var(--u-surf,var(--surf,#fff));border:1px solid var(--u-hair,var(--hair,rgba(10,10,11,.12)));border-radius:14px;color:var(--u-ink,var(--ink,#1A1A1D))}'
      + '.ds-th-t{font-size:14px;font-weight:700;margin-bottom:10px}'
      + '.ds-th-seg{display:grid;grid-template-columns:repeat(3,1fr);gap:2px;padding:4px;border:1px solid var(--u-hair,var(--hair,rgba(10,10,11,.12)));border-radius:12px}'
      + '.ds-th-seg button{min-height:42px;border:0;border-radius:9px;background:none;font:inherit;font-size:13px;color:var(--u-mid,var(--mid,#6B6B6E));cursor:pointer}'
      + '.ds-th-seg button[aria-checked=true]{background:var(--u-acc,var(--gold,#8A5F10));color:var(--u-on,var(--goldink,#fff));font-weight:700}'
      + '.ds-th-s{margin-top:10px;font-size:12px;line-height:1.7;color:var(--u-mid,var(--mid,#6B6B6E))}';
    (document.head || root).appendChild(st);
  }
})();

/* 잠깐 닫아 둔 화면의 링크 감추기(2026-11-19) — 내용은 datasmith-closed.js */
(function () { try { if (!window.DS_CLOSED && !document.getElementById('ds-closed-js')) { var c = document.createElement('script'); c.id = 'ds-closed-js'; c.src = '/datasmith-closed.js?v=fb013c6139'; (document.head || document.documentElement).appendChild(c); } } catch (e) {} })();
