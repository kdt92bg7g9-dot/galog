/**/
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
  /**/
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
