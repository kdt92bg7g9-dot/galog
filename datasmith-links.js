/* DATASMITH 공통 링크 순서 — 모든 화면의 하단·메뉴 링크는 이 순서로만 표시됩니다.
   BI/CI 소개 → 개인정보 처리방침 → 이용약관 → 커뮤니티 정책 → 버전 관리
   · 링크 묶음에는 data-ds-links 속성을 붙입니다. 이 파일이 순서를 바로잡고, 빠진 링크는 채웁니다.
   · 순서를 바꾸거나 링크를 추가할 때는 이 파일의 LIST 와 scripts/check-footer-links.js 두 곳만 고칩니다.
   · 묶음 안의 다른 링크(내 계정·문의·홈 등)는 data-ds-extra 로 표시하거나 그대로 두면 앞/뒤에 유지됩니다. */
(function () {
  var LIST = [
    ['/brand.html', 'BI/CI 소개'],
    ['/policies/privacy.html', '개인정보 처리방침'],
    ['/policies/terms.html', '이용약관'],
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
      if (!a && tmpl && !(window.DS_CLOSED && window.DS_CLOSED[x[0]])) { a = tmpl.cloneNode(false); a.setAttribute('href', x[0]); a.removeAttribute('aria-current'); a.textContent = x[1]; }
      if (a) out.push(a);
    });
    tail.forEach(function (a) { out.push(a); });
    var cur = [].slice.call(box.querySelectorAll(':scope > a'));
    if (cur.length === out.length && cur.every(function (a, i) { return a === out[i]; })) return;
    var vis = 0; out.forEach(function (a) { if (a.hidden) { frag.appendChild(a); return; } if (vis++ && seps) frag.appendChild(document.createTextNode(' · ')); frag.appendChild(a); });   /* 닫아 둔 화면의 링크(hidden)는 점 없이 */
    box.__dsl = 1; box.textContent = ''; box.appendChild(frag); box.__dsl = 0;
  }
  function run() { [].forEach.call(document.querySelectorAll('[data-ds-links]'), fix); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
  try { new MutationObserver(function () { run(); }).observe(document.documentElement, { childList: true, subtree: true }); } catch (e) {}
})();
