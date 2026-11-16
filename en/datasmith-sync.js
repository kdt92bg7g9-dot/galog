/**/
(function () {
  'use strict';
  if (window.__dsSync) return; window.__dsSync = 1;
  try { if (window.top !== window.self) return; } catch (e) { return; }
  if (/^\/(login|admin-|policies\/|welcome|dormant|404|unsubscribe|lifeties)/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, ''))) return;
  var URL0 = 'https://ocxnznvfunoorxyrfjnl.supabase.co', KEY = 'sb_publishable_OEBxeOKQNSVPp-UZSnmEXQ_xT19C1-9', TK = 'sb-ocxnznvfunoorxyrfjnl-auth-token';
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
      /**/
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
  /**/
  setInterval(function () { if (!document.hidden) { var s = session(); if (!s) { if (chans.length) stop(); uid = ''; tok = ''; } else start(); } }, 60000);
  window.addEventListener('storage', function (e) { if (e.key === TK) start(); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) start(); });
  setTimeout(boot, 1500);
})();
