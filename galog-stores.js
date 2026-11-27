/* 앱 장터 주소 — 한 곳에서 관리(2026-11-27 대표 「앱스토어 · 구글플레이 주소가 나오면 바로 적용할 수 있게」)
   · 주소가 나오면 아래 두 칸에 넣기만 하면 됩니다. 비어 있으면 「출시 예정」으로 보이고, 넣으면 그 장터로 가는 단추가 됩니다.
   · 쓰는 곳: welcome.html 의 [data-store="ios"] · [data-store="android"] (다른 화면에도 같은 속성을 붙이면 함께 바뀜)
   · 앱 안(GalogApp)에서는 장터 단추를 보이지 않습니다. */
(function () {
  var STORE = {
    ios: 'https://apps.apple.com/kr/app/%EA%B0%80%EB%A1%9D/id6838152404',   /* App Store(2026-11-27 출시) */
    android: ''    /* 예: https://play.google.com/store/apps/details?id=패키지이름 — Google Play 주소 */
  };
  window.GALOG_STORE = STORE;
  function paint() {
    var inApp = /GalogApp\//.test(navigator.userAgent || '');
    [].forEach.call(document.querySelectorAll('[data-store]'), function (el) {
      var k = el.getAttribute('data-store'), url = (window.GALOG_STORE || STORE)[k] || '';
      if (inApp) { el.hidden = true; return; }
      var soon = el.querySelector('.st-soon');
      if (/^https:\/\/(apps\.apple\.com|play\.google\.com)\//.test(url)) { el.setAttribute('href', url); el.setAttribute('target', '_blank'); el.setAttribute('rel', 'noopener'); el.removeAttribute('aria-disabled'); el.classList.add('live'); if (soon) soon.hidden = true; }
      else { el.removeAttribute('href'); el.setAttribute('aria-disabled', 'true'); el.classList.remove('live'); if (soon) soon.hidden = false; }
    });
  }
  window.GALOG_STORE_PAINT = paint;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', paint); else paint();
})();
