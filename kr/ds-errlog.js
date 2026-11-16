/* DATASMITH 오류 알림 — 화면에서 자바스크립트 오류가 나면 「화면 주소·오류 문구·브라우저 종류」를 익명으로 서버에 남깁니다(계정 정보 없음).
   · 한 화면 세션에서 최대 5건, 같은 오류는 한 번만. 이메일·긴 숫자는 서버에서 한 번 더 가립니다.
   · 최고관리자는 ADMIN CONSOLE ▸ 「오류·상태」에서 확인합니다. (SQL 1047 실행 전에는 조용히 무시됩니다) */
(function () {
  'use strict';
  if (window.DS_ERRLOG) return; window.DS_ERRLOG = 1;
  var URL_ = 'https://ocxnznvfunoorxyrfjnl.supabase.co', KEY = 'sb_publishable_OEBxeOKQNSVPp-UZSnmEXQ_xT19C1-9';
  var sent = 0, seen = {};
  function skip(m, s) {
    m = String(m || ''); s = String(s || '');
    if (m.length < 3) return true;
    if (/^Script error\.?$/i.test(m) || /ResizeObserver loop/i.test(m) || /Non-Error promise rejection/i.test(m)) return true;
    if (/chrome-extension:|moz-extension:|safari-extension:/i.test(s + m)) return true;       // 브라우저 확장 프로그램 오류
    if (/Failed to fetch|NetworkError|Load failed|AbortError/i.test(m)) return true;             // 네트워크 끊김은 서비스 오류가 아님
    return false;
  }
  function send(msg, stack) {
    try {
      if (sent >= 5 || skip(msg, stack)) return;
      var k = String(msg).slice(0, 120); if (seen[k]) return; seen[k] = 1; sent++;
      fetch(URL_ + '/rest/v1/rpc/report_client_error', {
        method: 'POST', keepalive: true,
        headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Profile': 'public', 'Accept-Profile': 'public' },
        body: JSON.stringify({ p_page: location.pathname, p_msg: String(msg).slice(0, 400), p_stack: String(stack || '').slice(0, 1500), p_ua: navigator.userAgent.slice(0, 160) })
      }).catch(function () {});
    } catch (e) {}
  }
  window.addEventListener('error', function (e) { send(e && e.message, e && e.error && e.error.stack); });
  window.addEventListener('unhandledrejection', function (e) { var r = e && e.reason; send(r && (r.message || r), r && r.stack); });
})();
