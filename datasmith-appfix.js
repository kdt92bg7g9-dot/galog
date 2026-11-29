/* 가록 앱(안드로이드) 안에서만 다른 점을 메우는 층(2026-11-29 대표 「구글 앱 버전 전수조사」).
   안드로이드 앱 화면(WebView)은 아이폰 · 브라우저와 달리 ① 「보내기」(navigator.share)가 없고 ② 파일 내려받기(blob 주소) · 인쇄가 아무 반응 없이 끝납니다.
   ① 은 앱의 보내기 기능(Share)으로 잇고, ② 는 아무 일도 안 일어나는 대신 어디서 할 수 있는지 한 줄로 알립니다. 브라우저 · 아이폰 앱에서는 아무것도 하지 않습니다. */
(function () {
  var UA = navigator.userAgent || '';
  if (!/GalogApp\//.test(UA) || !/Android/i.test(UA)) return;
  function P(n) { try { var C = window.Capacitor; return C && C.isNativePlatform && C.isNativePlatform() && C.Plugins && C.Plugins[n] || null; } catch (e) { return null; } }
  function say(t) {
    try {
      var el = document.getElementById('ds-appfix-t'); if (!el) { el = document.createElement('div'); el.id = 'ds-appfix-t'; el.setAttribute('role', 'status');
        el.style.cssText = 'position:fixed;left:16px;right:16px;bottom:calc(env(safe-area-inset-bottom,0px) + 104px);z-index:99999;max-width:460px;margin:0 auto;padding:14px 16px;border-radius:16px;background:var(--u-ink,#1F1B16);color:var(--u-surf,#FBF8F2);font-size:15px;font-weight:600;line-height:1.5;text-align:center;box-shadow:0 10px 28px rgba(0,0,0,.22)'; document.body.appendChild(el); }
      el.textContent = t; el.hidden = false; clearTimeout(say.t); say.t = setTimeout(function () { el.hidden = true; }, 5200);
    } catch (e) {}
  }
  /* ① 보내기 */
  if (!navigator.share) {
    try {
      navigator.share = function (d) {
        d = d || {}; var S = P('Share');
        if (d.files && d.files.length) return Promise.reject(new DOMException('files', 'NotSupportedError'));
        if (!S) return Promise.reject(new DOMException('share', 'NotSupportedError'));
        return S.share({ title: d.title || '', text: d.text || '', url: d.url || '', dialogTitle: d.title || '보내기' }).then(function () {}, function (e) { var m = String((e && e.message) || ''); throw new DOMException(m, /cancel/i.test(m) ? 'AbortError' : 'NotSupportedError'); });
      };
      if (!navigator.canShare) navigator.canShare = function (d) { return !(d && d.files && d.files.length); };
    } catch (e) {}
  }
  /* ② 파일 내려받기 · 인쇄 */
  var DL = '앱에서는 파일로 내려받기를 아직 지원하지 않습니다. 브라우저에서 galog.kr 을 열어 내려받으시길 바랍니다.';
  function isFile(a) { try { return !!a && a.hasAttribute && a.hasAttribute('download') && /^(blob:|data:)/.test(a.getAttribute('href') || a.href || ''); } catch (e) { return false; } }
  try { var oc = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (isFile(this)) { say(DL); return; } return oc.apply(this, arguments); }; } catch (e) {}
  document.addEventListener('click', function (e) { var a = e.target && e.target.closest && e.target.closest('a[download]'); if (isFile(a)) { e.preventDefault(); e.stopPropagation(); say(DL); } }, true);
  /* ③ 뒤로 단추: 더 돌아갈 화면이 없으면 앱을 내려 둠(예전에는 눌러도 아무 반응이 없었음). 돌아갈 화면이 있으면 지금처럼 한 화면 뒤로 */
  try { var A = P('App'); if (A && A.addListener) A.addListener('backButton', function (ev) { try { if (ev && ev.canGoBack) history.back(); else if (A.minimizeApp) A.minimizeApp(); } catch (e) {} }); } catch (e) {}
  try { window.print = function () { say('앱에서는 인쇄 · PDF 저장을 아직 지원하지 않습니다. 브라우저에서 galog.kr 을 열어 이용하시길 바랍니다.'); }; } catch (e) {}
})();
