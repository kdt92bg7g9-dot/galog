/* Everwalk 트래픽 집계 (2026-11-17 대표 지시: DATASMITH 관리 화면의 지표를 everwalk.app 에도 — 트래킹부터, sql/1195)
   · 개인정보 처리방침 「화면 열람 횟수 집계」와 같은 범위만: 영역 · 화면 이름 · 기기 종류 · 로그인 여부, 새 방문의 유입 경로(이전 사이트 도메인 또는 utm_source 값) · 브라우저 종류,
     마지막으로 본 화면과 머문 시간(초), 단계별 횟수(이름만). 계정 · 이메일 · IP · 쿠키 · 기기 식별값은 보내지도 저장하지도 않습니다.
   · 운영 주소가 아닌 곳, 봇, 브라우저의 「추적 안 함」 설정은 세지 않습니다. 최고관리자는 서버에서 뺍니다. SQL 실행 전에는 조용히 무시됩니다. */
(function () {
  'use strict';
  if (window.EW_TRAFFIC) return; window.EW_TRAFFIC = 1;
  try {
    if (!/(^|\.)everwalk\.app$/i.test(location.hostname)) return;
    if (/[?&]rec=1(&|$)/.test(location.search)) return;
    if (navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.globalPrivacyControl === true) return;
    var ua = navigator.userAgent || '';
    if (/bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit/i.test(ua)) return;
    var URL_ = '__SBURL__/rest/v1/rpc/ew_track', KEY = '__SBKEY__';
    var CARE = { today: '대시보드', health: '건강', report: '보고서', visits: '내원 기록', activity: '활동', share: '함께 쓰기', log: '급여 일지', scan: '성분 분석', bulk: '일괄 입력', water: '음수량', food: '급여·칼로리', profile: '설정' };
    var ST = { intro: '들판 입구', setup: '프로필 만들기', walk: '들판 걷기' };
    var mobile = /Mobi|Android|iPhone|iPad|iPod/i.test(ua) || (window.matchMedia && matchMedia('(max-width: 760px)').matches);
    var dev = mobile ? 'mobile' : 'desktop', sent = 0, evN = 0, lastKey = '', started = false, cur = null, exited = false, scr = 0;
    try { scr = +sessionStorage.getItem('ew-trs') || 0; } catch (e) {}
    var path0 = (location.pathname || '/').replace(/index\.html$/, '').slice(0, 40);
    function vis(id) { var e = document.getElementById(id); return !!(e && !e.hidden && e.offsetParent !== null); }
    function where() {
      var p = path0;
      if (p.indexOf('/care') === 0) {
        var lab = '';
        try { if (typeof S !== 'undefined' && S && S.route) lab = CARE[S.route] || String(S.route); } catch (e) {}
        if (!lab) { try { var el = document.querySelector('#ds-tabs [aria-selected="true"],[role=tab][aria-selected="true"]'); lab = el ? String(el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 14) : ''; } catch (e) {} }
        return ['care', lab || '여는 중'];
      }
      if (p.indexOf('/tailstar') === 0) { var on = function (id) { var e = document.getElementById(id); return !!(e && e.classList.contains('on')); }; return ['game', on('prof') ? '아이 프로필' : on('tut') ? '하는 법' : on('map') ? '스테이지 지도' : on('done') ? '스테이지 끝' : '달리기']; }
      if (p.indexOf('/login') === 0) return ['account', vis('v-up') ? '계정 만들기' : vis('v-fg') ? '비밀번호 찾기' : vis('v-mfa') ? '2단계 확인' : '로그인'];
      if (p.indexOf('/delete') === 0) return ['account', '탈퇴'];
      var b = document.getElementById('ew-branch'); if (b && b.classList.contains('on')) return ['first', '첫 화면'];
      var st = document.documentElement.getAttribute('data-ew-st') || 'intro';
      if (st === 'walk' && document.getElementById('gameBox')) return ['meadow', '들판 놀이'];
      if (st === 'walk' && document.getElementById('evTop')) return ['meadow', '깜짝 일'];
      return ['meadow', ST[st] || st];
    }
    function bearer() {
      try { for (var k = 0; k < localStorage.length; k++) { var n = localStorage.key(k) || ''; if (!/^sb-.*-auth-token$/.test(n)) continue;
        var s = JSON.parse(localStorage.getItem(n) || 'null'); if (s && s.access_token && (+s.expires_at || 0) * 1000 > Date.now() + 60000) return s.access_token; } } catch (e) {}
      return KEY;
    }
    function authed() { try { for (var k = 0; k < localStorage.length; k++) if (/^sb-.*-auth-token$/.test(localStorage.key(k) || '')) return true; } catch (e) {} return false; }
    function post(body) {
      try { fetch(URL_, { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: 'Bearer ' + bearer(), 'Content-Profile': 'public', 'Accept-Profile': 'public' }, body: JSON.stringify(body) }).catch(function () {}); } catch (e) {}
    }
    function browser() {
      if (/Instagram/i.test(ua)) return 'instagram'; if (/KAKAOTALK/i.test(ua)) return 'kakaotalk'; if (/FBAN|FBAV|FB_IAB/i.test(ua)) return 'facebook';
      if (/NAVER\(/i.test(ua)) return 'naver'; if (/\bLine\//i.test(ua)) return 'line'; if (/SamsungBrowser/i.test(ua)) return 'samsung';
      if (/Edg\//i.test(ua)) return 'edge'; if (/Firefox|FxiOS/i.test(ua)) return 'firefox'; if (/Chrome|CriOS/i.test(ua)) return 'chrome'; if (/Safari/i.test(ua)) return 'safari'; return 'other';
    }
    function source() {
      try { var q = new URLSearchParams(location.search), u = q.get('utm_source') || q.get('src') || q.get('ref'); if (u) return String(u).slice(0, 30);
        if (document.referrer) { var r = new URL(document.referrer).hostname.replace(/^www\./, ''); if (r && !/(^|\.)everwalk\.app$/i.test(r)) return r; } } catch (e) {}
      return 'direct';
    }
    function check(first) {
      if (document.hidden && !first) return;
      var w = where(), key = w[0] + '|' + path0 + '|' + w[1]; if (key === lastKey) return; lastKey = key;
      var isNew = false; if (first) { try { isNew = !sessionStorage.getItem('ew-tr'); sessionStorage.setItem('ew-tr', '1'); } catch (e) { isNew = true; } }
      if (sent >= 300) return; sent++;
      var path = (path0 + ' › ' + w[1]).slice(0, 80);
      scr++; try { sessionStorage.setItem('ew-trs', String(scr)); } catch (e) {}
      cur = { area: w[0], path: path, at: Date.now(), n: scr }; exited = false;
      post({ p_kind: 'view', p_area: w[0], p_path: path, p_device: dev, p_authed: authed(), p_new: isNew });
      if (isNew) post({ p_kind: 'visit', p_device: dev, p_src: source(), p_browser: browser() });
    }
    function evt(name) { if (evN >= 80 || !/^[a-z][a-z0-9_]{1,23}$/.test(name || '')) return; evN++; post({ p_kind: 'event', p_area: where()[0], p_event: name }); }
    window.addEventListener('ew:evt', function (e) { evt(e && e.detail && e.detail.name); });
    window.addEventListener('ds:write', function () { evt('save_ok'); });
    window.addEventListener('ds:savefail', function () { evt('save_fail'); });
    document.addEventListener('click', function (e) { var t = e.target && e.target.closest ? e.target.closest('#ew-branch-walk,#ew-branch a[href="/care/"],#ew-branch a[href="/tailstar/"]') : null; if (t) evt(t.id === 'ew-branch-walk' ? 'pick_meadow' : /tailstar/.test(t.getAttribute('href') || '') ? 'pick_game' : 'pick_care'); }, true);
    function exitSend(undo, c) { c = c || cur; if (!c) return; post({ p_kind: 'exit', p_area: c.area, p_path: c.path, p_device: dev, p_screens: c.n, p_secs: c.secs || 0, p_undo: !!undo }); }
    function leave() { if (!started || !cur || exited) return; exited = true; cur.secs = Math.round((Date.now() - cur.at) / 1000); try { sessionStorage.setItem('ew-trx', JSON.stringify(cur)); } catch (e) {} exitSend(false); }
    function back() { if (!cur || !exited) return; exited = false; try { sessionStorage.removeItem('ew-trx'); } catch (e) {} exitSend(true); cur.at = Date.now() - (cur.secs || 0) * 1000; }
    document.addEventListener('visibilitychange', function () { if (document.hidden) leave(); else back(); });
    window.addEventListener('pagehide', leave);
    window.addEventListener('pageshow', function (e) { if (e.persisted) back(); });
    try { var px = sessionStorage.getItem('ew-trx'); if (px) { sessionStorage.removeItem('ew-trx'); exitSend(true, JSON.parse(px)); } } catch (e) {}
    setTimeout(function () { started = true; check(true); }, 900);
    setInterval(function () { if (started) check(false); }, 1500);
    ['click', 'keyup'].forEach(function (ev) { document.addEventListener(ev, function () { if (started) setTimeout(function () { check(false); }, 300); }, true); });
  } catch (e) {}
})();
