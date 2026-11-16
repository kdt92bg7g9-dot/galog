/**/
(function () {
  var LIST = [
    ['/brand.html', 'BI/CI 소개'],
    ['/policies/privacy.html', 'Privacy policy'],
    ['/policies/terms.html', 'Terms of service'],
    ['/policies/community.html', '커뮤니티 정책'],
    ['/version.html', '버전 관리']
  ];
  window.DS_LEGAL_LINKS = LIST;
  function path(a) { try { return new URL(a.getAttribute('href'), location.href).pathname.replace(/^\/(?:kr|en)(?=\/|$)/, ''); } catch (e) { return ''; } }
  function fix(box) {
    if (!box || box.__dsl) return;
    var as = [].slice.call(box.querySelectorAll(':scope > a')), by = {}, lead = [], tail = [], seenCore = false;
    as.forEach(function (a) {
      var p = path(a), hit = LIST.filter(function (x) { return x[0] === p; })[0];
      if (hit && !by[p]) { by[p] = a; seenCore = true; }
      else if (!hit) { (seenCore ? tail : lead).push(a); }
    });
    var tmpl = as.filter(function (a) { return LIST.some(function (x) { return x[0] === path(a); }); })[0];
    var seps = box.textContent.indexOf('·') > -1;
    var frag = document.createDocumentFragment(), out = [];
    lead.forEach(function (a) { out.push(a); });
    LIST.forEach(function (x) {
      var a = by[x[0]];
      if (!a && tmpl) { a = tmpl.cloneNode(false); a.setAttribute('href', x[0]); a.removeAttribute('aria-current'); a.textContent = x[1]; }
      if (a) out.push(a);
    });
    tail.forEach(function (a) { out.push(a); });
    var cur = [].slice.call(box.querySelectorAll(':scope > a'));
    if (cur.length === out.length && cur.every(function (a, i) { return a === out[i]; })) return;
    out.forEach(function (a, i) { if (i && seps) frag.appendChild(document.createTextNode(' · ')); frag.appendChild(a); });
    box.__dsl = 1; box.textContent = ''; box.appendChild(frag); box.__dsl = 0;
  }
  function run() { [].forEach.call(document.querySelectorAll('[data-ds-links]'), fix); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
  try { new MutationObserver(function () { run(); }).observe(document.documentElement, { childList: true, subtree: true }); } catch (e) {}
})();
