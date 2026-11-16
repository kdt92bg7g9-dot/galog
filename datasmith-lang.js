/* DATASMITH 언어 전환 KR / EN (2026-11-16)
 *  - 지금 화면이 어느 언어판인지(window.DS_LANG = 'kr' | 'en') 알려 줍니다. 원본(주소에 /kr·/en 없음)은 'kr'.
 *  - [data-ds-lang-to="kr|en"] 를 누르면 같은 화면의 다른 언어판으로 갑니다(주소 뒤 ?…·#… 유지).
 *  - KR/EN 을 직접 누른 경우만 기기에 기억(ds-lang-pick). 그 전에는 브라우저 언어를 따릅니다(2026-11-16 대표 지시).
 * 이용자 데이터와 무관합니다. */
(function () {
  if (window.DS_LANG_READY) return; window.DS_LANG_READY = 1;
  var m = location.pathname.match(/^\/(kr|en)(?=\/|$)/);
  var cur = m ? m[1] : (document.documentElement.getAttribute('data-ds-lang') || 'kr');
  window.DS_LANG = cur;
  window.DS_switchLang = function (to) {
    if (to !== 'kr' && to !== 'en') return;
    try { localStorage.setItem('ds-lang-pick', to); localStorage.setItem('ds-lang-last', to); } catch (e) {}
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
  /* 로그인한 계정에 언어 기억(서버 알림·메일을 이 언어로 보내기 위해, sql/1179). 기기마다 한 번만, 바뀌었을 때만. */
  function syncLang(tries) {
    var sb = window.__dsGateSb;
    if (!sb || !sb.auth) { if ((tries || 0) < 20) setTimeout(function () { syncLang((tries || 0) + 1); }, 500); return; }
    sb.auth.getSession().then(function (r) {
      var s = r && r.data && r.data.session; if (!s) return;
      var key = 'ds-lang-synced:' + s.user.id;
      try { if (localStorage.getItem(key) === cur) return; } catch (e) {}
      var meta = (s.user.user_metadata || {}).lang;
      var p1 = meta === cur ? Promise.resolve() : sb.auth.updateUser({ data: { lang: cur } });
      Promise.resolve(p1).then(function () { return sb.rpc('ds_set_lang', { p_lang: cur }); })
        .then(function (x) { if (x && !x.error) { try { localStorage.setItem(key, cur); } catch (e) {} } }, function () {});
    }, function () {});
  }
  syncLang(0);
  mark();
  var raf = 0;
  try { new MutationObserver(function () { if (!raf) raf = (window.requestAnimationFrame || setTimeout)(function () { raf = 0; mark(); }, 60); }).observe(document.documentElement, { childList: true, subtree: true }); } catch (e) {}
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mark);
})();
