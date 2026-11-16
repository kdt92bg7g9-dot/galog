/* DATASMITH 언어 전환 KR / EN (2026-11-16)
 *  - 지금 화면이 어느 언어판인지(window.DS_LANG = 'kr' | 'en') 알려 줍니다. 원본(주소에 /kr·/en 없음)은 'kr'.
 *  - [data-ds-lang-to="kr|en"] 를 누르면 같은 화면의 다른 언어판으로 갑니다(주소 뒤 ?…·#… 유지).
 *  - 고른 언어는 기기에 기억(ds-lang) — 첫 페이지·옛 주소가 이 언어로 보냅니다.
 * 이용자 데이터와 무관합니다. */
(function () {
  if (window.DS_LANG_READY) return; window.DS_LANG_READY = 1;
  var m = location.pathname.match(/^\/(kr|en)(?=\/|$)/);
  var cur = m ? m[1] : (document.documentElement.getAttribute('data-ds-lang') || 'kr');
  window.DS_LANG = cur;
  window.DS_switchLang = function (to) {
    if (to !== 'kr' && to !== 'en') return;
    try { localStorage.setItem('ds-lang', to); } catch (e) {}
    if (to === cur) return;
    var rest = location.pathname.replace(/^\/(kr|en)(?=\/|$)/, '') || '/';
    location.href = '/' + to + rest + location.search + location.hash;
  };
  function mark() {
    var a = document.querySelectorAll('[data-ds-lang-to]');
    for (var i = 0; i < a.length; i++) {
      var on = a[i].getAttribute('data-ds-lang-to') === cur;
      a[i].classList.toggle('on', on);
      if (on) a[i].setAttribute('aria-current', 'true'); else a[i].removeAttribute('aria-current');
    }
  }
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest && e.target.closest('[data-ds-lang-to]');
    if (!a) return;
    e.preventDefault();
    window.DS_switchLang(a.getAttribute('data-ds-lang-to'));
  });
  mark();
  var raf = 0;
  try { new MutationObserver(function () { if (!raf) raf = (window.requestAnimationFrame || setTimeout)(function () { raf = 0; mark(); }, 60); }).observe(document.documentElement, { childList: true, subtree: true }); } catch (e) {}
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mark);
})();
