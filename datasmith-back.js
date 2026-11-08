/* DATASMITH 뒤로가기 버튼 — 홈을 뺀 모든 화면의 왼쪽 아래에 고정(스크롤해도 같은 자리). 테마(다크/라이트)와 서비스 포인트 색을 따릅니다.
   · 팝업·시트·튜토리얼 바로 아래 단계까지 항상 위에 보이도록 z-index 를 높게 둡니다(튜토리얼 안내창만 그 위).
   · 이전 화면이 없으면(새 창으로 열린 경우) 홈으로 이동합니다. */
(function () {
  'use strict';
  if (window.DS_BACK) return; window.DS_BACK = 1;
  try {
    var p = location.pathname;
    if (p === '/' || p === '/index.html') return;
    if (!document.getElementById('ds-back-style')) {
      var st = document.createElement('style'); st.id = 'ds-back-style';
      st.textContent = '#ds-back{position:fixed!important;left:14px!important;right:auto!important;top:auto!important;bottom:calc(14px + env(safe-area-inset-bottom))!important;width:44px;height:44px;margin:0;border-radius:50%;display:flex!important;visibility:visible!important;opacity:1!important;align-items:center;justify-content:center;padding:0;cursor:pointer;z-index:2147483000;transform:translateZ(0);'
        + 'background:var(--u-surf,var(--surf,#fff));color:var(--u-acc,var(--gold,#8A5F10));border:1.5px solid var(--u-acc,var(--gold,#8A5F10));box-shadow:0 2px 10px rgba(0,0,0,.18);-webkit-tap-highlight-color:transparent;touch-action:manipulation}'
        + 'html[data-ds-theme=dark] #ds-back{background:#18181B}html[data-ds-theme=light] #ds-back{background:#fff}'
        + '#ds-back:active{transform:translateZ(0) scale(.94)}#ds-back:focus-visible{outline:2px solid var(--u-acc,var(--gold,#8A5F10));outline-offset:3px}'
        + '@media print{#ds-back{display:none!important}}';
      (document.head || document.documentElement).appendChild(st);
    }
    function put() {
      if (!document.body) return;
      var b = document.getElementById('ds-back');
      if (b) { if (b.parentNode !== document.body) document.body.appendChild(b); return; }
      b = document.createElement('button'); b.type = 'button'; b.id = 'ds-back'; b.setAttribute('aria-label', '뒤로가기');
      b.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 6l-6 6 6 6"/></svg>';
      b.addEventListener('click', function () { if (history.length > 1) history.back(); else location.href = '/'; });
      document.body.appendChild(b);
    }
    if (document.body) put(); else document.addEventListener('DOMContentLoaded', put);
    /* 화면이 다시 그려져 사라져도 복구(Asset 같은 앱이 body 를 바꾸는 경우) */
    setInterval(function () { if (!document.getElementById('ds-back')) put(); }, 2000);
  } catch (e) {}
})();
