/* 가록 — 앱 안 브라우저 안내 (v3.14.54)
   카카오톡·인스타그램 같은 앱 안에서 링크를 열면 로그인이 자주 풀리고 화면이 좁습니다.
   그럴 때 「기본 브라우저(Chrome·Safari 등)로 열기」를 한 번 안내합니다. 닫으면 3일 동안 다시 묻지 않습니다(이 기기에만 기억, 서버 전송 없음).
   · 카카오톡·라인: 단추 한 번으로 기본 브라우저가 열립니다.  · 안드로이드의 다른 앱: Chrome 으로 엽니다.
   · 아이폰의 다른 앱: 자동으로 열 방법이 없어, 메뉴 위치를 움직이는 그림으로 보여 주고 주소 복사를 돕습니다. */
(function () {
  'use strict';
  if (window.__DS_INAPP__) return; window.__DS_INAPP__ = true;
  try { if (window.top !== window.self) return; } catch (e) { return; }
  var ua = navigator.userAgent || '';
  var APP = /KAKAOTALK/i.test(ua) ? ['kakao', '카카오톡'] : /Instagram/i.test(ua) ? ['insta', '인스타그램'] : /FBAN|FBAV|FB_IAB/i.test(ua) ? ['fb', '페이스북']
    : /\bLine\//i.test(ua) ? ['line', '라인'] : /NAVER\(inapp/i.test(ua) ? ['naver', '네이버 앱'] : /DaumApps/i.test(ua) ? ['daum', '다음 앱'] : /BAND\//i.test(ua) ? ['band', '밴드'] : null;
  window.DS_INAPP = APP ? APP[0] : '';
  if (!APP) return;
  var KEY = 'ds-inapp-hide';
  try { var t = +localStorage.getItem(KEY) || 0; if (t && Date.now() - t < 3 * 864e5) return; } catch (e) {}
  var isIOS = /iPhone|iPad|iPod/.test(ua), isAndroid = /Android/.test(ua);
  var auto = APP[0] === 'kakao' || APP[0] === 'line' || isAndroid;   /* 단추 한 번으로 열 수 있는 경우 */

  function openOut() {
    var url = location.href.split('#')[0];
    try {
      if (APP[0] === 'kakao') { location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(url); return; }
      if (APP[0] === 'line') { location.href = url + (url.indexOf('?') < 0 ? '?' : '&') + 'openExternalBrowser=1'; return; }
      if (isAndroid) { location.href = 'intent://' + url.replace(/^https?:\/\//, '') + '#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=' + encodeURIComponent(url) + ';end'; return; }
    } catch (e) {}
  }
  function copyUrl(btn) {
    var url = location.href.split('#')[0], done = function () { btn.textContent = '주소를 복사했습니다'; };
    try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(url).then(done, fallback); return; } } catch (e) {}
    fallback();
    function fallback() { try { var i = document.createElement('input'); i.value = url; document.body.appendChild(i); i.select(); document.execCommand('copy'); i.remove(); done(); } catch (e) {} }
  }
  function show() {
    if (document.getElementById('ds-inapp')) return;
    var st = document.createElement('style');
    st.textContent = [
      '#ds-inapp{position:fixed;left:12px;right:12px;bottom:max(84px,calc(env(safe-area-inset-bottom) + 76px));z-index:2147482000;max-width:440px;margin:0 auto;padding:16px;border-radius:22px;background:var(--u-surf,#FBF8F2);color:var(--u-ink,#1A1A1D);border:1px solid var(--u-hair,rgba(26,26,29,.12));box-shadow:0 22px 50px -20px rgba(26,26,29,.35);font:400 14px/1.55 -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;animation:dsia-in .35s ease both}',
      '@keyframes dsia-in{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}',
      '#ds-inapp .r{display:flex;gap:14px;align-items:center}',
      '#ds-inapp .pic{flex:0 0 96px;height:72px;border-radius:14px;background:var(--u-soft,#F1E7DE);position:relative;overflow:hidden}',
      '#ds-inapp b{display:block;font-size:15px;font-weight:700;margin-bottom:3px}',
      '#ds-inapp p{margin:0;font-size:13px;color:var(--u-ink2,#55524C);word-break:keep-all}',
      '#ds-inapp .bt{display:flex;gap:8px;margin-top:14px}',
      '#ds-inapp button{flex:1;min-height:46px;border-radius:999px;border:1px solid var(--u-hair2,rgba(26,26,29,.2));background:none;color:var(--u-ink,#1A1A1D);font:600 14px/1 inherit;cursor:pointer}',
      '#ds-inapp button.go{background:var(--u-acc,#A8432F);border-color:var(--u-acc,#A8432F);color:var(--u-on,#fff);flex:2}',
      '#ds-inapp button.x{flex:0 0 auto;padding:0 16px;color:var(--u-mid,#77736C);border-color:transparent}',
      /* 움직이는 그림 ① 단추 한 번: 앱 창에서 브라우저 창으로 화살표가 건너갑니다 */
      '#ds-inapp .w{position:absolute;top:16px;width:34px;height:42px;border-radius:7px;border:1.5px solid rgba(26,26,29,.4)}',
      '#ds-inapp .w::before{content:"";position:absolute;left:5px;right:5px;top:6px;height:3px;border-radius:2px;background:rgba(26,26,29,.35)}',
      '#ds-inapp .w.a{left:9px}#ds-inapp .w.b{right:9px;border-color:var(--u-acc,#A8432F);animation:dsia-b 2.2s ease-in-out infinite}',
      '#ds-inapp .w.b::before{background:var(--u-acc,#A8432F)}',
      '#ds-inapp .ar{position:absolute;top:33px;left:38px;width:10px;height:10px;border-top:2px solid var(--u-acc,#A8432F);border-right:2px solid var(--u-acc,#A8432F);transform:rotate(45deg);animation:dsia-ar 2.2s ease-in-out infinite}',
      '@keyframes dsia-ar{0%{opacity:0;margin-left:-8px}35%{opacity:1}70%,100%{opacity:0;margin-left:12px}}',
      '@keyframes dsia-b{0%,55%{box-shadow:none}75%{box-shadow:0 0 0 5px rgba(168,67,47,.25)}100%{box-shadow:none}}',
      /* 움직이는 그림 ② 직접 여는 경우: 오른쪽 위 ⋯ 메뉴가 반짝이고, 「브라우저로 열기」 줄이 나타납니다 */
      '#ds-inapp .ph{position:absolute;left:22px;top:8px;width:52px;height:74px;border-radius:9px;border:1.5px solid rgba(26,26,29,.4)}',
      '#ds-inapp .dots{position:absolute;right:5px;top:6px;display:flex;gap:2px;padding:3px;border-radius:6px;animation:dsia-d 2.6s ease-in-out infinite}',
      '#ds-inapp .dots i{width:3px;height:3px;border-radius:50%;background:var(--u-ink,#1A1A1D)}',
      '#ds-inapp .mn{position:absolute;right:4px;top:20px;width:38px;padding:4px;border-radius:6px;background:var(--u-surf,#fff);border:1px solid rgba(26,26,29,.15);animation:dsia-m 2.6s ease-in-out infinite}',
      '#ds-inapp .mn i{display:block;height:3px;border-radius:2px;background:rgba(26,26,29,.25);margin:3px 0}#ds-inapp .mn i.on{background:var(--u-acc,#A8432F)}',
      '@keyframes dsia-d{0%,100%{background:none}20%,45%{background:rgba(168,67,47,.3)}}',
      '@keyframes dsia-m{0%,35%{opacity:0;transform:translateY(-4px)}50%,90%{opacity:1;transform:none}100%{opacity:0}}',
      '@media (prefers-reduced-motion:reduce){#ds-inapp,#ds-inapp *{animation:none!important}#ds-inapp .mn{opacity:1}}'
    ].join('');
    document.head.appendChild(st);
    var el = document.createElement('div'); el.id = 'ds-inapp'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '기본 브라우저로 열기 안내');
    var pic = auto ? '<div class="pic" aria-hidden="true"><span class="w a"></span><span class="ar"></span><span class="w b"></span></div>'
      : '<div class="pic" aria-hidden="true"><span class="ph"><span class="dots"><i></i><i></i><i></i></span><span class="mn"><i></i><i class="on"></i><i></i></span></span></div>';
    el.innerHTML = '<div class="r">' + pic + '<div><b>' + APP[1] + ' 안에서 열렸습니다</b><p>' +
      (auto ? '기본 브라우저에서 열면 로그인이 유지되고 화면도 넓게 쓸 수 있습니다.' : '화면 위나 아래의 ⋯ 메뉴에서 「' + (isIOS ? 'Safari로 열기' : '다른 브라우저로 열기') + '」를 누르면 더 편하게 쓸 수 있습니다.') +
      '</p></div></div><div class="bt">' +
      (auto ? '<button type="button" class="go" data-a="open">기본 브라우저로 열기</button>' : '<button type="button" class="go" data-a="copy">주소 복사</button>') +
      '<button type="button" class="x" data-a="x">닫기</button></div>';
    el.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null; if (!b) return;
      var a = b.getAttribute('data-a');
      if (a === 'open') openOut();
      else if (a === 'copy') copyUrl(b);
      else { try { localStorage.setItem(KEY, String(Date.now())); } catch (e2) {} el.remove(); }
    });
    document.body.appendChild(el);
  }
  if (document.body) show(); else document.addEventListener('DOMContentLoaded', show);
})();
