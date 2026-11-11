/* DATASMITH 하단 고정 버튼이 내용을 가리지 않게 — 전 서비스 공통(모바일)
   · 페이지 맨 아래에 고정 버튼 높이만큼 여유를 둬서, 마지막 내용도 버튼 위로 올려 볼 수 있습니다.
   · 창(시트·모달·대화상자)이 열려 있는 동안에는 고정 버튼을 잠시 숨깁니다.
   · 아래로 스크롤하는 동안에는 고정 버튼을 살며시 숨기고, 위로 올리거나 멈추면 다시 보입니다.
   · 화면 표시만 다룹니다. 데이터·주소·글꼴은 건드리지 않습니다. */
(function () {
  'use strict';
  if (window.DS_COVER) return; window.DS_COVER = 1;
  var BTNS = '#ds-back,#ds-help,#ds-reload,#ds-eng,#ds-beta-pill,#ds-chat-btn,#ds-fab,#fab';
  var OPEN = '.overlay.on,.modal.on,.sheet.on,[role=dialog]:not([id^=ds-]):not([hidden]):not(.lvi-wrap):not(.os-panel:not(.show)),[aria-modal=true]:not([id^=ds-]):not([hidden]):not(.lvi-wrap):not(.os-panel:not(.show))';
  var css = '@media (max-width:760px){'
    + 'body::after{content:"";display:block;flex:none;width:100%;height:calc(84px + env(safe-area-inset-bottom,0px))}'
    + 'html:has(' + OPEN + ') :is(' + BTNS + ',.lvi-wrap){opacity:0!important;visibility:hidden!important;pointer-events:none!important}'
    + ':is(' + BTNS + '){transition:opacity .22s ease,visibility .22s}'
    + 'html.ds-ui-hide :is(' + BTNS + ',.lvi-wrap){opacity:.16!important}'
    + '}';
  try { var st = document.createElement('style'); st.id = 'ds-cover-css'; st.textContent = css; document.head.appendChild(st); } catch (e) {}
  var last = window.pageYOffset || 0, tm = 0, root = document.documentElement;
  function onScroll() {
    var y = window.pageYOffset || 0, dy = y - last; last = y;
    if (dy > 8 && y > 60) root.classList.add('ds-ui-hide');
    else if (dy < -6) root.classList.remove('ds-ui-hide');
    clearTimeout(tm); tm = setTimeout(function () { root.classList.remove('ds-ui-hide'); }, 450);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
})();
