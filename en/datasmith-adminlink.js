/**/
(function () {
  'use strict';
  if (window.__DS_ADMINLINK__) return; window.__DS_ADMINLINK__ = true;
  if (/^\/(admin-|login|signup|policies\/|reset|auth|dormant)/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, ''))) return;
  try { if (window.top !== window.self) return; } catch (e) { return; }
  var SB_URL = 'https://ocxnznvfunoorxyrfjnl.supabase.co', SB_KEY = 'sb_publishable_OEBxeOKQNSVPp-UZSnmEXQ_xT19C1-9', KEY = 'ds-is-super', TTL = 10 * 60 * 1000;
  var sb = null, tries = 0;
  function add() {
    if (document.getElementById('ds-adminlink') || !document.body) return;
    var st = document.createElement('style');
    st.textContent = '#ds-adminlink{display:flex;align-items:center;min-height:26px;padding:0 12px;background:#0A0A0B;border-bottom:1px solid rgba(244,243,239,.14);position:relative;z-index:5}'
      + '#ds-adminlink a{display:inline-flex;align-items:center;gap:6px;font:600 11px/26px system-ui,-apple-system,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;letter-spacing:.14em;color:#E3C98F;text-decoration:none}'
      + '#ds-adminlink a:hover{text-decoration:underline}#ds-adminlink a:focus-visible{outline:2px solid #E3C98F;outline-offset:2px}'
      + '@media print{#ds-adminlink{display:none!important}}';
    document.head.appendChild(st);
    var d = document.createElement('div'); d.id = 'ds-adminlink';
    d.innerHTML = '<a href="/admin-console.html" aria-label="ADMIN CONSOLE 열기 (최고관리자 전용)">ADMIN CONSOLE <span aria-hidden="true">›</span></a>';
    document.body.insertBefore(d, document.body.firstChild);
  }
  /**/
  function known(uid) { try { var v = JSON.parse(sessionStorage.getItem(KEY) || 'null'); if (v && v.u === uid && Date.now() - v.t < TTL) return v.ok ? 1 : 0; } catch (e) {} return -1; }
  function save(uid, ok) { try { sessionStorage.setItem(KEY, JSON.stringify({ u: uid, ok: !!ok, t: Date.now() })); } catch (e) {} }
  function drop() { var d = document.getElementById('ds-adminlink'); if (d && d.parentNode) d.parentNode.removeChild(d); try { sessionStorage.removeItem(KEY); } catch (e) {} }
  function apply(session) {
    var uid = session && session.user && session.user.id;
    if (!uid) return drop();                                   
    var k = known(uid); if (k === 1) return add(); if (k === 0) return drop();
    return sb.rpc('datasmith_is_super_admin').then(function (r) { var ok = !!(r && !r.error && r.data === true); save(uid, ok); if (ok) add(); else drop(); });
  }
  function check() {
    if (!sb) { if (!window.supabase || !window.supabase.createClient) { if (++tries > 40) return; return setTimeout(check, 400); } sb = window.__dsGateSb || window.supabase.createClient(SB_URL, SB_KEY); }
    sb.auth.getSession().then(function (s) { return apply(s && s.data && s.data.session); }).catch(function () { drop(); });
    try { sb.auth.onAuthStateChange(function (ev, session) { if (ev === 'SIGNED_OUT') drop(); else if (ev === 'SIGNED_IN' || ev === 'USER_UPDATED') { try { Promise.resolve(apply(session)).catch(function () { drop(); }); } catch (e) { drop(); } } }); } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', check); else check();
})();
