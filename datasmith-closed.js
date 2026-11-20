/* 닫아 둔 화면(2026-11-19 대표 지시)
   · 잠깐 닫음: BI 소개(/brand.html) — 서비스 소개(/welcome.html)는 2026-11-20 새로 만들어 다시 엶(로그인 전 첫 화면)
   · 걷어냄: 공방(/workshop/ — 크레딧·상점·칭호·챌린지 포함) · 커뮤니티(/community/) · 버전 관리(/version.html) · 메모지 화면(/diary/ — 메모는 캘린더에 그대로)
     그 화면들은 스스로 다른 화면으로 보냅니다(각 파일 맨 위 「닫음」 한 줄). 저장된 기록은 지우지 않습니다.
   · 링크만 감춤: 커뮤니티 정책(/policies/community.html — 지금 약관이 가리키는 문서라 화면은 열어 둠)
   · 여기서는 다른 화면에 남은 링크를 감춥니다. 서비스 소개로 가던 로고 링크는 로그인 화면으로 바꿉니다.
   · 다시 열 때: 아래 CLOSED 에서 그 줄을 빼고, 그 화면 맨 위의 「닫음」 한 줄과 코드의 「닫음(2026-11-19)」 표시 줄을 되돌립니다. */
(function () {
  if (window.DS_CLOSED) return;
  var CLOSED = { '/brand.html': 1, '/version.html': 1, '/policies/community.html': 1, '/workshop/': 1, '/community/': 1, '/diary/': 1, '/asset/community/': 1 };
  window.DS_CLOSED = CLOSED;
  var pre = (/^\/(kr|en)(?=\/|$)/.exec(location.pathname) || [''])[0];
  function p(a) { try { return new URL(a.getAttribute('href'), location.href).pathname.replace(/^\/(?:kr|en)(?=\/|$)/, ''); } catch (e) { return ''; } }
  function dot(n) { return n && n.nodeType === 3 && /^\s*·\s*$/.test(n.nodeValue); }
  function hide(a) {
    a.hidden = true; a.style.setProperty('display', 'none', 'important'); a.setAttribute('aria-hidden', 'true'); a.tabIndex = -1;
    tidy(a.parentNode);
  }
  /* 「가 · 나 · 다」처럼 점으로 이은 줄에서, 숨긴 링크 옆에 남는 점을 지웁니다(보이는 것 둘 사이의 점만 남김) */
  function tidy(box) {
    if (!box) return; var last = null, seen = false;
    [].forEach.call(box.childNodes, function (n) {
      if (dot(n)) { if (!seen || last) n.nodeValue = ''; else last = n; return; }
      var vis = n.nodeType === 1 ? !n.hidden : (n.nodeType === 3 && /\S/.test(n.nodeValue));
      if (vis) { seen = true; last = null; }
    });
    if (last) last.nodeValue = '';
  }
  function run() {
    [].forEach.call(document.querySelectorAll('a[href*="brand.html"],a[href*="welcome.html"],a[href*="version.html"],a[href*="community"],a[href*="workshop"],a[href*="/diary/"]'), function (a) {
      if (a.__dsc) return; var q = p(a).replace(/index\.html$/, ''); if (!CLOSED[q]) return; a.__dsc = 1;
      if (q === '/welcome.html' && (a.querySelector('img,svg,i,b') || /logo/.test(a.className))) { a.setAttribute('href', pre + '/login.html'); return; }
      hide(a);
    });
  }
  var st = document.createElement('style'); st.id = 'ds-closed-css';
  st.textContent = 'a[href$="/brand.html"],a[href$="/version.html"],a[href$="/policies/community.html"],a[href$="/workshop/"],a[href$="/community/"],a[href$="/diary/"]{display:none!important}';
  (document.head || document.documentElement).appendChild(st);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
  var t = 0; try { new MutationObserver(function () { clearTimeout(t); t = setTimeout(run, 80); }).observe(document.documentElement, { childList: true, subtree: true }); } catch (e) {}
})();
