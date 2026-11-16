/* DATASMITH 화면 모드 (다크 / 라이트 / 시스템) — 모든 서비스 공통 한 가지 설정
   · 저장: 이 기기 브라우저(localStorage 'ds-theme') 에만 저장. 서버·DB 로 보내지 않습니다.
   · 적용: <html data-ds-theme="dark|light"> (실제 적용값), data-ds-mode="system|dark|light" (선택값)
   · 시스템 모드는 기기의 다크/라이트 설정을 따라가며, 바뀌면 즉시 반영됩니다. */
(function () {
  if (window.DS_THEME) return;
  var KEY = 'ds-theme', root = document.documentElement, mq = null;
  try { mq = window.matchMedia('(prefers-color-scheme: dark)'); } catch (e) {}
  var themed = /^\/(pet|cv|asset|business|workout|envelope|project)(\/|$)|^\/community(\/|$)/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, ''));
  /* 기본은 다크(대표 지시 2026-11-11). 「시스템」을 고른 사람만 기기 설정을 따라갑니다. 이미 라이트·다크를 고른 기기는 그대로 둡니다 */
  /* v3.14.2(2026-11-12 대표 지시): 예전에 라이트로 골라 둔 기기도 한 번 기본(다크)으로 되돌립니다. 화면 모양 설정만 바뀌고 기록은 건드리지 않습니다. */
  try { if (localStorage.getItem(KEY + '-rev') !== '2') { localStorage.removeItem(KEY); localStorage.setItem(KEY + '-rev', '2'); } } catch (e) {}
  function mode() { var m = null; try { m = localStorage.getItem(KEY); } catch (e) {} return m === 'dark' || m === 'light' || m === 'system' ? m : 'dark'; }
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
    set: function (m) { try { localStorage.setItem(KEY, m === 'light' || m === 'system' ? m : 'dark'); } catch (e) {} apply(); }
  };
  apply();

  /* 글자 크기(v3.49.0, 2026-11-16 대표 지시 — 10대부터 60대까지): 보통 · 크게 · 아주 크게.
     이 기기 브라우저(localStorage 'ds-fs')에만 저장하고, 모든 DATASMITH 화면을 같은 비율로 키웁니다(<html data-ds-fs>). 기록은 건드리지 않습니다. */
  var FKEY = 'ds-fs', FS = { '1': 1, '2': 1.12, '3': 1.25 };
  function fsGet() { var v = null; try { v = localStorage.getItem(FKEY); } catch (e) {} return FS[v] ? v : '1'; }
  function fsApply() { var v = fsGet(); if (v === '1') root.removeAttribute('data-ds-fs'); else if (root.getAttribute('data-ds-fs') !== v) root.setAttribute('data-ds-fs', v); }
  (function () {
    var st = document.createElement('style'); st.id = 'ds-fs-style';
    st.textContent = 'html[data-ds-fs="2"]{zoom:1.12}html[data-ds-fs="3"]{zoom:1.25}html[data-ds-fs]{overflow-x:clip}html[data-ds-fs] body{overflow-x:clip}';
    (document.head || root).appendChild(st);
  })();
  fsApply();
  window.DS_THEME.fontSize = function (v) { if (v === undefined) return fsGet(); try { if (v === '1') localStorage.removeItem(FKEY); else localStorage.setItem(FKEY, FS[v] ? v : '1'); } catch (e) {} fsApply(); try { document.dispatchEvent(new CustomEvent('ds:fs', { detail: { size: fsGet() } })); } catch (e) {} };
  window.addEventListener('storage', function (e) { if (e.key === FKEY) fsApply(); });
  /* 글자 크기 선택 상자 — DS_THEME.mountFs(요소) */
  window.DS_THEME.mountFs = function (el) {
    if (!el) return;
    var L = [['1', '보통'], ['2', '크게'], ['3', '아주 크게']];
    function draw() {
      var v = fsGet();
      el.innerHTML = '<div class="ds-th-t">글자 크기</div><div class="ds-th-seg" role="radiogroup" aria-label="글자 크기">'
        + L.map(function (x, i) { return '<button type="button" role="radio" aria-checked="' + (v === x[0]) + '" data-fs="' + x[0] + '" style="white-space:nowrap;font-size:' + (13 + i) + 'px">' + x[1] + '</button>'; }).join('')
        + '</div><div class="ds-th-s">모든 DATASMITH 화면의 글자와 단추를 함께 키웁니다. 이 기기에만 적용됩니다.</div>';
    }
    draw();
    el.addEventListener('click', function (e) { var b = e.target.closest('button[data-fs]'); if (!b) return; window.DS_THEME.fontSize(b.getAttribute('data-fs')); draw(); });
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
    if (!el) return;
    var L = [['system', '시스템'], ['light', '라이트'], ['dark', '다크']];
    function draw() {
      var m = mode();
      el.innerHTML = '<div class="ds-th-t">화면 모드</div><div class="ds-th-seg" role="radiogroup" aria-label="화면 모드">'
        + L.map(function (x) { return '<button type="button" role="radio" aria-checked="' + (m === x[0]) + '" data-m="' + x[0] + '">' + x[1] + '</button>'; }).join('')
        + '</div><div class="ds-th-s">' + (m === 'system' ? '기기의 다크/라이트 설정을 따라갑니다.' : '이 기기에서는 항상 ' + (m === 'dark' ? '다크' : '라이트') + ' 모드로 보입니다.') + ' 모든 DATASMITH 서비스에 똑같이 적용됩니다.</div>';
    }
    draw();
    if (!el.nextElementSibling || !el.nextElementSibling.hasAttribute('data-ds-fsbox')) { var fb = document.createElement('div'); fb.setAttribute('data-ds-fsbox', '1'); fb.setAttribute('data-ds-new', '2026-11-16'); fb.style.marginTop = '14px'; el.parentNode && el.parentNode.insertBefore(fb, el.nextSibling); window.DS_THEME.mountFs(fb); }
    el.addEventListener('click', function (e) { var b = e.target.closest('button[data-m]'); if (!b) return; window.DS_THEME.set(b.getAttribute('data-m')); draw(); });
    var on = function () { if (!el.isConnected) { document.removeEventListener('ds:theme', on); return; } draw(); };
    document.addEventListener('ds:theme', on);
  };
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
