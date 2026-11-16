/**/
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
