/**/
(function () {
  'use strict';
  if (window.DS_TRAFFIC) return; window.DS_TRAFFIC = 1;
  try {
    var h = location.hostname;
    if (!/(^|\.)datasmith\.co\.kr$/i.test(h)) return;               /**/
    if (/^\/admin-/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, ''))) return;
    if (navigator.doNotTrack === '1' || window.doNotTrack === '1') return;
    var ua = navigator.userAgent || '';
    if (/bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit/i.test(ua)) return;
    var URL_ = 'https://ocxnznvfunoorxyrfjnl.supabase.co/rest/v1/rpc/ds_traffic_hit', KEY = 'sb_publishable_OEBxeOKQNSVPp-UZSnmEXQ_xT19C1-9';
    var PET = { today: '대시보드', health: 'Health', report: '보고서', visits: '내원 기록', activity: '활동', share: '함께 쓰기', log: '급여 일지', scan: '성분 분석', bulk: '일괄 입력', water: '음수량', food: '급여·칼로리', community: 'Community', party: '산책 파티', profile: 'Settings' };
    var mobile = /Mobi|Android|iPhone|iPad|iPod/i.test(ua) || (window.matchMedia && matchMedia('(max-width: 760px)').matches);
    var sent = 0, lastKey = '', started = false, cur = null, exited = false, scr = 0, evN = 0;
    try { scr = +sessionStorage.getItem('ds-trs') || 0; } catch (e) {}

    function service() {
      var p = location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '') || '/', S = window.DS_SERVICES || [];
      if (p === '/' || p === '/index.html') return 'home';
      if (p.indexOf('/community') === 0) return 'community';
      for (var i = 0; i < S.length; i++) if (S[i].key !== 'home' && S[i].prefix && p.indexOf(S[i].prefix) === 0) return S[i].key;
      return 'platform';
    }
    /**/
    function label(svc) {
      try {
        if (svc === 'pet' && typeof S !== 'undefined' && S && S.route) return PET[S.route] || String(S.route);
      } catch (e) {}
      try {
        var el = document.querySelector('#ds-tabs [aria-selected="true"],.ds-tabs [aria-selected="true"],.tabs [aria-selected="true"],[role=tab][aria-selected="true"]');
        var t = el && String(el.textContent || '').replace(/\s+/g, ' ').trim();
        if (t) return t.slice(0, 14);
      } catch (e) {}
      var hs0 = String(location.hash || ''); if (/access_token|refresh_token|token=|code=|error=/.test(hs0)) hs0 = '';   /**/
      var hs = hs0.replace(/^#\/?/, '').split('?')[0].replace(/[^A-Za-z0-9\uac00-\ud7a3_\/-]/g, '').slice(0, 24);
      return hs;
    }
    /**/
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
          headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: 'Bearer ' + bearer(), 'Content-Profile': 'public', 'Accept-Profile': 'public' },   /**/
          body: JSON.stringify({ p_service: svc, p_path: path.slice(0, 80), p_device: mobile ? 'mobile' : 'desktop', p_authed: authed(), p_new: !!isNew })
        }).catch(function () {});
      } catch (e) {}
    }
    /**/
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
        if (document.referrer) { var r = new URL(document.referrer).hostname.replace(/^www\./, ''); if (r && !/(^|\.)datasmith\.co\.kr$/i.test(r)) return r; }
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
    /**/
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
    /**/
    window.addEventListener('ds:evt', function (e) { var n = e && e.detail && e.detail.name; if (/^(try_open|try_line|signup_start|first_record|chal7_start|nextday_tap)$/.test(n || '')) evt(n); });
    /**/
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
    /**/
    try { var px = sessionStorage.getItem('ds-trx'); if (px) { sessionStorage.removeItem('ds-trx'); exitSend(true, JSON.parse(px)); } } catch (e) {}
    /**/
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
