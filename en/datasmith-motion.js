/**/
(function () {
  try {
    if (window.__dsMotion) return; window.__dsMotion = 1;
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var root = document.documentElement;
    var SEL = '.card,.sec-head,.sf-tile,.mi-bowl,.stat-card,.kpi,.tile';
    var ENTER_MS = 1600, NAV_MS = 450, entering = true, idx = 0, navAt = 0;

    function tag(el) { if (el.style && !el.style.getPropertyValue('--i')) { el.style.setProperty('--i', Math.min(idx++, 10)); } }
    function tagAll(scope) { var list = scope.querySelectorAll ? scope.querySelectorAll(SEL + ',main>*') : []; for (var i = 0; i < list.length; i++) tag(list[i]); }

    /**/
    root.classList.add('ds-m-enter');
    function startEnter() { tagAll(document); }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startEnter); else startEnter();
    setTimeout(function () { entering = false; root.classList.remove('ds-m-enter'); }, ENTER_MS);

    /**/
    var NAV_SEL = '[data-act="route"],[role="tab"],.tab,[data-tab],.seg button,.rail button,.rail a,.side a,.menu a';
    document.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target.closest(NAV_SEL) : null;
      if (t) { navAt = Date.now(); idx = 0; }
    }, true);

    function animIn(el) {
      if (!el.classList || el.classList.contains('ds-m-in')) return;
      el.style.setProperty('--i', Math.min(idx++, 10)); el.classList.add('ds-m-in');
      el.addEventListener('animationend', function f() { el.classList.remove('ds-m-in'); el.removeEventListener('animationend', f); });
    }
    var mo = new MutationObserver(function (muts) {
      var nav = Date.now() - navAt < NAV_MS;
      if (!entering && !nav) return;
      for (var i = 0; i < muts.length; i++) {
        var a = muts[i].addedNodes;
        for (var j = 0; j < a.length; j++) {
          var n = a[j]; if (n.nodeType !== 1) continue;
          if (entering && !nav) { if (n.matches && n.matches(SEL)) tag(n); if (n.querySelectorAll) tagAll(n); continue; }
          if (n.matches && n.matches(SEL)) animIn(n);
          if (n.querySelectorAll) { var l = n.querySelectorAll(SEL); for (var k = 0; k < l.length; k++) animIn(l[k]); }
        }
      }
    });
    function watch() { if (document.body) mo.observe(document.body, { childList: true, subtree: true }); }
    if (document.body) watch(); else document.addEventListener('DOMContentLoaded', watch);
  } catch (e) {}
})();
