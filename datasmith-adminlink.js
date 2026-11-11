/* DATASMITH 「ADMIN CONSOLE」 바로가기 (v3.12.1) — 최고관리자에게만, 화면 맨 위 왼쪽에 얇은 띠로 보입니다.
   · 최고관리자가 아니면 아무것도 만들지 않습니다(서버 datasmith_is_super_admin 이 판정, 10분 동안 이 기기에 기억).
   · 겹쳐 올리지 않고 맨 위에 한 줄을 끼워 넣어, 서비스 화면의 버튼·내용 위치를 건드리지 않습니다.
   · 되돌리기: global-nav.js 의 "v3.12.1 ADMINLINK" 줄 삭제. */
(function () {
  'use strict';
  if (window.__DS_ADMINLINK__) return; window.__DS_ADMINLINK__ = true;
  if (/^\/(admin-|login|signup|policies\/|reset|auth|dormant)/.test(location.pathname)) return;
  try { if (window.top !== window.self) return; } catch (e) { return; }
  var SB_URL = 'https://rnyfvhttbqkuaixotloc.supabase.co', SB_KEY = 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-', KEY = 'ds-is-super', TTL = 10 * 60 * 1000;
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
  function known() { try { var v = JSON.parse(sessionStorage.getItem(KEY) || 'null'); if (v && Date.now() - v.t < TTL) return v.ok ? 1 : 0; } catch (e) {} return -1; }
  function save(ok) { try { sessionStorage.setItem(KEY, JSON.stringify({ ok: !!ok, t: Date.now() })); } catch (e) {} }
  function check() {
    var k = known(); if (k === 1) return add(); if (k === 0) return;
    if (!sb) { if (!window.supabase || !window.supabase.createClient) { if (++tries > 40) return; return setTimeout(check, 400); } sb = window.__dsGateSb || window.supabase.createClient(SB_URL, SB_KEY); }
    sb.auth.getSession().then(function (s) {
      if (!(s && s.data && s.data.session)) return;
      return sb.rpc('datasmith_is_super_admin').then(function (r) { var ok = !!(r && !r.error && r.data === true); save(ok); if (ok) add(); });
    }).catch(function () {});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', check); else check();
})();
