/* 가록 오류 알림 — 화면에서 자바스크립트 오류가 나면 「화면 주소·오류 문구·브라우저 종류」를 익명으로 서버에 남깁니다(계정 정보 없음).
   · 한 화면 세션에서 최대 5건, 같은 오류는 한 번만. 이메일·긴 숫자는 서버에서 한 번 더 가립니다.
   · 최고관리자는 ADMIN CONSOLE ▸ 「오류·상태」에서 확인합니다. (SQL 1047 실행 전에는 조용히 무시됩니다) */
(function () {
  'use strict';
  if (window.DS_ERRLOG) return; window.DS_ERRLOG = 1;
  var URL_ = 'https://rnyfvhttbqkuaixotloc.supabase.co', KEY = 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-';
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
  /* 잡힌 실패도 남김(2026-11-29 대표 「시스템 오류 투성인데 오류 없대」): 화면 코드가 스스로 잡아 「저장하지 못했습니다」만 보여 주는 실패는 위의 오류 신호로는 잡히지 않아 기록이 0건이었음.
     · [요청 실패] 서버 요청이 거절됐을 때 — 요청 이름(함수 · 표 이름) · 상태 번호 · 오류 번호만. 보낸 내용 · 받은 내용 · 주소 뒤의 값은 남기지 않음. 로그인 만료(401)와 연결 끊김은 뺌.
     · [실패 안내] 화면에 실패 알림 글이 떴을 때 — 그 글만. 따옴표 · 「」 안의 말과 숫자는 지우고 남김(입력한 내용이 섞이지 않게).
     한 화면 세션에 6건까지, 같은 것은 한 번만. 계정 정보는 없음(위와 같은 익명 기록). */
  var sent2 = 0, seen2 = {};
  function note(kind, text) {
    try {
      if (sent2 >= 6) return; var m = '[' + kind + '] ' + String(text || '').slice(0, 150); if (seen2[m]) return; seen2[m] = 1; sent2++;
      F0(URL_ + '/rest/v1/rpc/report_client_error', { method: 'POST', keepalive: true,
        headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Profile': 'public', 'Accept-Profile': 'public' },
        body: JSON.stringify({ p_page: location.pathname, p_msg: m, p_stack: null, p_ua: navigator.userAgent.slice(0, 160) }) }).catch(function () {});
    } catch (e) {}
  }
  var F0 = window.fetch ? window.fetch.bind(window) : null;
  if (F0) {
    window.fetch = function (input, init) {
      var pr = F0.apply(null, arguments);
      try {
        var u = typeof input === 'string' ? input : (input && input.url) || '';
        if (u.indexOf(URL_) === 0 && /\/(rest|functions)\/v1\//.test(u) && u.indexOf('report_client_error') < 0) {
          var what = u.slice(URL_.length).split('?')[0].replace(/^\/(rest|functions)\/v1\//, '').slice(0, 60), method = String((init && init.method) || (input && input.method) || 'GET').toUpperCase();
          pr.then(function (res) {
            if (!res || res.ok || res.status < 400 || res.status === 401 || res.status === 406) return;   /* 406 = 한 줄 읽기에 줄이 없을 때(고장 아님) */
            var st = res.status;
            res.clone().json().then(function (j) { var c = j && (j.code || j.error_code) || '', mm = j && j.message && /^[A-Z][A-Z0-9_]{2,40}$/.test(j.message) ? ' ' + j.message : ''; note('요청 실패', method + ' ' + what + ' ' + st + (c ? ' ' + String(c).slice(0, 20) : '') + mm); },
              function () { note('요청 실패', method + ' ' + what + ' ' + st); });
          }, function () {});
        }
      } catch (e) {}
      return pr;
    };
  }
  function failText(n) {
    var t = String((n && n.textContent) || '').replace(/되돌리기|닫기|다시 시도$/g, '').trim();
    if (!t || t.length > 90 || !/못했습니다|못 했습니다|실패했습니다|오류가 |couldn.t|failed/i.test(t)) return '';
    return t.replace(/「[^」]*」/g, '「…」').replace(/"[^"]*"|'[^']*'/g, '…').replace(/[0-9][0-9,.:\-\/]*/g, '#').slice(0, 70);
  }
  function isToast(n) { return n && n.nodeType === 1 && (n.id === 'toast' || n.id === 'os-toast' || (n.classList && (n.classList.contains('toast') || n.classList.contains('sync-fail')))); }
  function watchToast() {
    try {
      new MutationObserver(function (ms) {
        for (var i = 0; i < ms.length; i++) {
          var t = ms[i].target; if (t && t.nodeType === 3) t = t.parentNode;
          while (t && t !== document.body && !isToast(t)) t = t.parentNode;
          if (isToast(t)) { var x = failText(t); if (x) note('실패 안내', x); }
        }
      }).observe(document.body, { childList: true, subtree: true, characterData: true });
    } catch (e) {}
  }
  if (document.body) watchToast(); else document.addEventListener('DOMContentLoaded', watchToast);
  window.addEventListener('error', function (e) { send(e && e.message, e && e.error && e.error.stack); });
  window.addEventListener('unhandledrejection', function (e) { var r = e && e.reason; send(r && (r.message || r), r && r.stack); });
})();
