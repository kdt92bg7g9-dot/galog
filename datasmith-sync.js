/* DATASMITH 공유 기록 실시간 반영 (v3.16.12, 2026-11-13 대표 지시)
   · 연결된 계정·공동 보호자·가계부를 함께 쓰는 사람이 공유 기록(캘린더·반려동물·가계부)을 바꾸면,
     새로고침하지 않아도 내 화면이 바로 새로 읽습니다. 알림 센터의 새 알림 수도 바로 바뀝니다.
   · 서버에서 받는 것은 「누가·어느 서비스가·언제 바뀌었다」는 신호뿐입니다(SQL 1139 ds_share_pings — 기록 내용 없음).
     볼 수 있는 신호는 서버가 정합니다(본인·연결된 계정·공동 보호자·가계부 함께 쓰는 사람).
   · 로그인 정보는 이 화면이 이미 가진 것을 읽기만 하고, 새로 로그인하거나 갱신하지 않습니다(다른 로그인과 겹쳐 로그아웃되는 일 방지).
   · 각 화면은 window 의 'ds:shared-changed' 이벤트(detail: { svc, owner, mine })를 받아 스스로 다시 읽습니다.
   · 되돌리기: global-nav.js 의 datasmith-sync.js 로더 한 줄 삭제(그러면 예전처럼 주기적으로 확인) */
(function () {
  'use strict';
  if (window.__dsSync) return; window.__dsSync = 1;
  try { if (window.top !== window.self) return; } catch (e) { return; }
  if (/^\/(login|admin-|policies\/|welcome|dormant|404|unsubscribe|lifeties)/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, ''))) return;
  var URL0 = 'https://rnyfvhttbqkuaixotloc.supabase.co', KEY = 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-', TK = 'sb-rnyfvhttbqkuaixotloc-auth-token';
  var cli = null, tok = '', uid = '', chans = [], timers = {};

  function session() {
    try { var s = JSON.parse(localStorage.getItem(TK) || 'null'); if (s && s.access_token && s.user && s.user.id) return s; } catch (e) {}
    return null;
  }
  function emit(svc, owner) {
    var mine = owner === uid;
    clearTimeout(timers[svc + owner]);
    timers[svc + owner] = setTimeout(function () {
      try { window.dispatchEvent(new CustomEvent('ds:shared-changed', { detail: { svc: svc, owner: owner, mine: mine } })); } catch (e) {}
      /* 가계부(Asset)는 화면들이 이미 듣고 있는 이벤트로 알립니다 — 내 기록은 Asset 이 스스로 맞추므로 상대의 변경만 */
      if (svc === 'asset' && !mine) { try { window.dispatchEvent(new Event('assetly-remote-change')); } catch (e) {} }
    }, 700);
  }
  function stop() { chans.forEach(function (c) { try { cli.removeChannel(c); } catch (e) {} }); chans = []; }
  function start() {
    var s = session(); if (!s || !window.supabase || !window.supabase.createClient) return;
    if (!cli) {
      try { cli = window.supabase.createClient(URL0, KEY, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'ds-sync-noauth' } }); } catch (e) { return; }
    }
    if (s.access_token === tok && s.user.id === uid && chans.length) return;
    tok = s.access_token;
    try { cli.realtime.setAuth(tok); } catch (e) {}
    if (s.user.id !== uid || !chans.length) {
      stop(); uid = s.user.id;
      try {
        chans.push(cli.channel('ds-sync-' + uid).on('postgres_changes', { event: '*', schema: 'public', table: 'ds_share_pings' }, function (m) {
          var r = (m && (m.new && m.new.user_id ? m.new : m.old)) || {}; if (r.user_id && r.svc) emit(r.svc, r.user_id);
        }).subscribe());
        chans.push(cli.channel('ds-notif-live-' + uid).on('postgres_changes', { event: '*', schema: 'public', table: 'datasmith_notifications', filter: 'user_id=eq.' + uid }, function () {
          try { document.dispatchEvent(new CustomEvent('datasmith:notif-changed')); } catch (e) {}
        }).subscribe());
      } catch (e) {}
    }
  }
  function boot() {
    if (window.supabase && window.supabase.createClient) { start(); return; }
    if (document.getElementById('ds-sync-sb')) return;
    var sc = document.createElement('script'); sc.id = 'ds-sync-sb'; sc.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.0/dist/umd/supabase.js';
    sc.onload = start; document.head.appendChild(sc);
  }
  /* 로그인 정보가 바뀌면(갱신·로그아웃) 따라갑니다. 다른 탭에서 바뀐 것도 storage 이벤트로 알 수 있습니다 */
  setInterval(function () { if (!document.hidden) { var s = session(); if (!s) { if (chans.length) stop(); uid = ''; tok = ''; } else start(); } }, 60000);
  window.addEventListener('storage', function (e) { if (e.key === TK) start(); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) start(); });
  setTimeout(boot, 1500);
})();
