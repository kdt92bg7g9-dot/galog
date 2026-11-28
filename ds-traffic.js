/* 가록 트래픽 집계 — 화면이 열릴 때, 그리고 한 화면 안에서 탭·메뉴를 옮길 때 「서비스 · 화면(탭) 이름 · 기기 종류 · 로그인 여부」만 숫자로 셉니다.
   · 계정·이메일·IP·쿠키·기기 식별값은 보내지도 저장하지도 않습니다. 같은 탭(브라우저 탭)에서 처음 열릴 때만 「방문」으로 한 번 더 세요(브라우저 탭 안에서만 쓰는 표시).
   · 관리자 화면, 운영 주소가 아닌 곳, 봇, 브라우저의 「추적 안 함」 설정은 세지 않습니다. SQL 1061 실행 전에는 조용히 무시됩니다.
   · 탭 이름은 화면에 보이는 메뉴 글자(예: 대시보드·입력·관리)만 씁니다. 입력한 내용은 읽지 않습니다.
   · 새 방문일 때만 「어디서 들어왔는지(이전 사이트 도메인 또는 주소의 utm_source 값)·브라우저 종류」도 숫자로 세요(SQL 1067). 전체 주소·계정 정보는 보내지 않습니다.
   · 방문 중 마지막으로 본 화면(서비스·화면 주소·탭 이름)과 그 화면만 보고 나갔는지·머문 시간(초)도 숫자로만 세요(이탈 구간, SQL 1069). 잠깐 다른 앱을 보다 돌아오면 이탈로 세지 않습니다.
   · 저장 성공·실패도 서비스별 횟수만 세요(SQL 1070).
   · 홈 화면 추가 · 즐겨찾기 안내가 보인 횟수, 「추가 방법 보기」를 누른 횟수, 설치된 횟수, 홈 화면 아이콘으로 연 횟수, 즐겨찾기 단축키를 누른 횟수도 이름별 숫자로만 세요(SQL 1197). 「나중에 · 다시 보지 않기」 선택은 보내지 않습니다.
   · 최고관리자는 ADMIN CONSOLE ▸ 「트래픽 분석」「성장 분석」에서 확인합니다. */
(function () {
  'use strict';
  try { if (window.top !== window.self) return; } catch (eT) { return; }   /* 「오늘」이 뒤에서 여는 보이지 않는 틀(galog-shell bgSync)은 세지 않음 */
  if (window.DS_TRAFFIC) return; window.DS_TRAFFIC = 1;
  try {
    var h = location.hostname;
    if (!/(^|\.)(datasmith\.co\.kr|galog\.kr)$/i.test(h)) return;               /* 운영 주소만(galog.kr · 예전 datasmith.co.kr) — 개발·시험 주소는 세지 않습니다. 2026-11-20 galog.kr 이 빠져 있어 그동안 거의 세지 못했음 */
    if (/^\/admin-/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, ''))) return;
    if (navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.globalPrivacyControl === true) return;   // 「추적 안 함」·GPC(미국 주 개인정보법이 존중을 요구하는 신호)면 세지 않음
    var ua = navigator.userAgent || '';
    if (/bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit/i.test(ua)) return;
    var URL_ = 'https://rnyfvhttbqkuaixotloc.supabase.co/rest/v1/rpc/ds_traffic_hit', KEY = 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-';
    var PET = { today: '대시보드', health: '건강', report: '보고서', visits: '내원 기록', activity: '활동', share: '함께 쓰기', log: '급여 일지', scan: '성분 분석', bulk: '일괄 입력', water: '음수량', food: '급여·칼로리', community: '커뮤니티', party: '산책 파티', profile: '설정' };
    var mobile = /Mobi|Android|iPhone|iPad|iPod/i.test(ua) || (window.matchMedia && matchMedia('(max-width: 760px)').matches);
    var sent = 0, lastKey = '', started = false, cur = null, exited = false, scr = 0, evN = 0;
    try { scr = +sessionStorage.getItem('ds-trs') || 0; } catch (e) {}

    function service() {
      var p = location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '') || '/', S = window.DS_SERVICES || [];
      if (p === '/' || p === '/index.html') return 'home';
      if (p.indexOf('/community') === 0) return 'community';
      if (p.indexOf('/ledger') === 0) return 'asset';                       /* 가계부 화면(공통 머리줄 없이 열림) */
      if (p.indexOf('/baby') === 0 || p.indexOf('/care') === 0) return 'pet';   /* 다이어리 · 육아 · 고르기 화면 */
      for (var i = 0; i < S.length; i++) if (S[i].key !== 'home' && S[i].prefix && p.indexOf(S[i].prefix) === 0) return S[i].key;
      return 'platform';
    }
    /* 지금 보고 있는 탭·메뉴 이름(화면에 보이는 글자만) */
    function label(svc) {
      try {
        if (svc === 'pet' && typeof S !== 'undefined' && S && S.route) return PET[S.route] || String(S.route);
      } catch (e) {}
      try {
        var el = document.querySelector('#ds-tabs [aria-selected="true"],.ds-tabs [aria-selected="true"],.tabs [aria-selected="true"],[role=tab][aria-selected="true"]');
        var t = el && String(el.textContent || '').replace(/\s+/g, ' ').trim();
        if (t) return t.slice(0, 14);
      } catch (e) {}
      var hs0 = String(location.hash || ''); if (/access_token|refresh_token|token=|code=|error=/.test(hs0)) hs0 = '';   /* 로그인 처리 주소의 값은 남기지 않음(v3.50.4) */
      var hs = hs0.replace(/^#\/?/, '').split('?')[0].replace(/[^A-Za-z0-9가-힣_\/-]/g, '').slice(0, 24);
      return hs;
    }
    /* 최고관리자 방문은 세지 않게(2026-11-13 고침): 로그인해 있으면 그 로그인 정보로 보내 서버가 최고관리자인지 확인합니다.
       서버는 이 정보로 누구인지 저장하지 않고, 최고관리자면 세지 않기만 합니다. 로그인 정보가 없거나 만료됐으면 예전처럼 익명으로 보냅니다. */
    function bearer() {
      try {
        for (var k = 0; k < localStorage.length; k++) {
          var n = localStorage.key(k) || ''; if (!/^sb-.*-auth-token$/.test(n)) continue;
          var s = JSON.parse(localStorage.getItem(n) || 'null');
          if (s && s.access_token && (+s.expires_at || 0) * 1000 > Date.now() + 60000) return s.access_token;
        }
      } catch (e) {}
      return KEY;
    }
    function authed() {
      try { for (var k = 0; k < localStorage.length; k++) { var n = localStorage.key(k) || ''; if (/^sb-.*-auth-token$/.test(n)) return true; } } catch (e) {}
      return false;
    }
    function send(svc, lab, isNew) {
      if (sent >= 300) return; sent++;
      var path = (location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '') || '/').replace(/index\.html$/, '').slice(0, 56) + (lab ? ' › ' + lab : '');
      scr++; try { sessionStorage.setItem('ds-trs', String(scr)); } catch (e) {}
      cur = { svc: svc, path: path.slice(0, 80), at: Date.now(), n: scr }; exited = false;
      try {
        fetch(URL_, {
          method: 'POST', keepalive: true,
          headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: 'Bearer ' + bearer(), 'Content-Profile': 'public', 'Accept-Profile': 'public' },   /* Pet 은 모든 요청에 datasmith_pet 표시를 붙이므로(config.js) public 임을 직접 밝힙니다 */
          body: JSON.stringify({ p_service: svc, p_path: path.slice(0, 80), p_device: mobile ? 'mobile' : 'desktop', p_authed: authed(), p_new: !!isNew })
        }).catch(function () {});
      } catch (e) {}
    }
    /* 새 방문(이 탭에서 처음 열림)일 때만 한 번: 어디서 들어왔는지(도메인 또는 주소의 utm_source 값)와 브라우저 종류를 숫자로만 셉니다 */
    function browser() {
      if (/Instagram/i.test(ua)) return 'instagram'; if (/KAKAOTALK/i.test(ua)) return 'kakaotalk'; if (/FBAN|FBAV|FB_IAB/i.test(ua)) return 'facebook';
      if (/NAVER\(/i.test(ua)) return 'naver'; if (/\bLine\//i.test(ua)) return 'line'; if (/SamsungBrowser/i.test(ua)) return 'samsung';
      if (/Edg\//i.test(ua)) return 'edge'; if (/Firefox|FxiOS/i.test(ua)) return 'firefox'; if (/Chrome|CriOS/i.test(ua)) return 'chrome';
      if (/Safari/i.test(ua)) return 'safari'; return 'other';
    }
    function source() {
      try {
        var q = new URLSearchParams(location.search), u = q.get('utm_source') || q.get('src') || q.get('ref');
        if (u) return String(u).slice(0, 30);
        if (document.referrer) { var r = new URL(document.referrer).hostname.replace(/^www\./, ''); if (r && !/(^|\.)(datasmith\.co\.kr|galog\.kr)$/i.test(r)) return r; }
      } catch (e) {}
      return 'direct';
    }
    function visit() {
      try {
        fetch(URL_.replace('ds_traffic_hit', 'ds_visit_hit'), {
          method: 'POST', keepalive: true,
          headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: 'Bearer ' + bearer(), 'Content-Profile': 'public', 'Accept-Profile': 'public' },
          body: JSON.stringify({ p_src: source(), p_browser: browser(), p_device: mobile ? 'mobile' : 'desktop' })
        }).catch(function () {});
      } catch (e) {}
    }
    function check(first) {
      if (document.hidden && !first) return;
      var svc = service(), lab = label(svc), key = svc + '|' + location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '') + '|' + lab;
      if (key === lastKey) return; lastKey = key;
      var isNew = true;
      if (first) { try { isNew = !sessionStorage.getItem('ds-tr'); sessionStorage.setItem('ds-tr', '1'); } catch (e) {} } else isNew = false;
      send(svc, lab, isNew);
      if (isNew && first) visit();
    }
    /* 저장 성공·실패 횟수(서비스별 숫자만, SQL 1070): 저장이 끝났을 때·저장 실패 안내가 뜰 때 한 번씩 */
    function evt(name) {
      if (evN >= 60) return; evN++;
      try {
        fetch(URL_.replace('ds_traffic_hit', 'ds_event_hit'), {
          method: 'POST', keepalive: true,
          headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: 'Bearer ' + bearer(), 'Content-Profile': 'public', 'Accept-Profile': 'public' },
          body: JSON.stringify({ p_service: service(), p_event: name })
        }).catch(function () {});
      } catch (e) {}
    }
    window.addEventListener('ds:write', function () { evt('save_ok'); });
    window.addEventListener('ds:savefail', function () { evt('save_fail'); });
    /* 이탈 구간 단계(v3.51.0, SQL 1178): 둘러보기 열기·써 보기, 가입 시작, 첫 기록, 첫 7일 도전 — 이름만 숫자로 셉니다 */
    window.addEventListener('ds:evt', function (e) { var n = e && e.detail && e.detail.name; if (/^(try_open|try_line|signup_start|first_record|chal7_start|nextday_tap|a2hs_show|a2hs_add|a2hs_installed|a2hs_open|bookmark)$/.test(n || '')) evt(n); });
    /* 이탈 구간: 화면이 숨겨지거나 닫힐 때 「마지막으로 본 화면」을 한 번 세고, 곧 다시 보이면 되돌립니다 */
    function exitSend(undo, c) {
      c = c || cur; if (!c) return;
      try {
        fetch(URL_.replace('ds_traffic_hit', 'ds_exit_hit'), {
          method: 'POST', keepalive: true,
          headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: 'Bearer ' + bearer(), 'Content-Profile': 'public', 'Accept-Profile': 'public' },
          body: JSON.stringify({ p_service: c.svc, p_path: c.path, p_device: mobile ? 'mobile' : 'desktop', p_screens: c.n, p_secs: c.secs || 0, p_undo: !!undo })
        }).catch(function () {});
      } catch (e) {}
    }
    function leave() { if (!started || !cur || exited) return; exited = true; cur.secs = Math.round((Date.now() - cur.at) / 1000); try { sessionStorage.setItem('ds-trx', JSON.stringify(cur)); } catch (e) {} exitSend(false); }
    function back() { if (!cur || !exited) return; exited = false; try { sessionStorage.removeItem('ds-trx'); } catch (e) {} exitSend(true); cur.at = Date.now() - (cur.secs || 0) * 1000; }
    document.addEventListener('visibilitychange', function () { if (document.hidden) leave(); else back(); });
    window.addEventListener('pagehide', leave);
    window.addEventListener('pageshow', function (e) { if (e.persisted) back(); });
    /* 같은 탭에서 다른 페이지로 이어진 경우(이탈 아님): 직전 페이지에서 센 나감을 되돌립니다 */
    try { var px = sessionStorage.getItem('ds-trx'); if (px) { sessionStorage.removeItem('ds-trx'); exitSend(true, JSON.parse(px)); } } catch (e) {}
    /* 첫 열림은 탭 이름이 나올 때까지 잠깐(최대 2.5초) 기다렸다가 한 번만 셉니다 */
    var tries = 0;
    (function first() {
      var svc = service();
      if (label(svc) || ++tries > 8) { started = true; check(true); return; }
      setTimeout(first, 300);
    })();
    setInterval(function () { if (started) check(false); }, 1500);
    ['click', 'keyup'].forEach(function (ev) { document.addEventListener(ev, function () { if (started) setTimeout(function () { check(false); }, 280); }, true); });
    window.addEventListener('hashchange', function () { if (started) check(false); });
    window.addEventListener('popstate', function () { if (started) setTimeout(function () { check(false); }, 200); });
  } catch (e) {}
})();
