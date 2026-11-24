/* 가록 「ADMIN CONSOLE」 바로가기 (v3.12.1) — 최고관리자에게만, 화면 맨 위 왼쪽에 얇은 띠로 보입니다.
   · 최고관리자가 아니면 아무것도 만들지 않습니다(서버 datasmith_is_super_admin 이 판정, 10분 동안 이 기기에 기억).
   · 겹쳐 올리지 않고 맨 위에 한 줄을 끼워 넣어, 서비스 화면의 버튼·내용 위치를 건드리지 않습니다.
   · 되돌리기: global-nav.js 의 "v3.12.1 ADMINLINK" 줄 삭제. */
(function () {
  'use strict';
  if (window.__DS_ADMINLINK__) return; window.__DS_ADMINLINK__ = true;
  if (/^\/(admin-|login|signup|policies\/|reset|auth|dormant)/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, ''))) return;
  try { if (window.top !== window.self) return; } catch (e) { return; }
  if (/GalogApp\//.test(navigator.userAgent || '')) return;   /* 2026-11-24 대표 지시: 앱(아이폰 · 안드로이드)에서는 보이지 않음 — 웹에서만 */
  var SB_URL = 'https://rnyfvhttbqkuaixotloc.supabase.co', SB_KEY = 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-', KEY = 'ds-is-super', TTL = 10 * 60 * 1000;
  var sb = null, tries = 0;
  function add() {
    if (document.getElementById('ds-adminlink') || !document.body) return;
    var st = document.createElement('style');
    /* 2026-11-19 대표 지시: 검은 띠 대신 밝은 바탕의 작은 글자 줄(가계부 화면과 같은 느낌) */
    st.textContent = '#ds-adminlink{display:flex;align-items:center;justify-content:flex-end;min-height:28px;padding:0 14px;background:var(--u-bg,#F4F3EF);position:relative;z-index:5}'
      + '#ds-adminlink a{display:inline-flex;align-items:center;gap:4px;font:600 12px/28px inherit;font-family:inherit;color:var(--u-mid,#6B6B6E);text-decoration:none}'
      + '#ds-adminlink a:hover{text-decoration:underline}#ds-adminlink a:focus-visible{outline:2px solid var(--u-ink,#1A1A1D);outline-offset:2px}'
      + '@media print{#ds-adminlink{display:none!important}}';
    document.head.appendChild(st);
    var d = document.createElement('div'); d.id = 'ds-adminlink';
    d.innerHTML = '<a href="/admin-console.html" aria-label="ADMIN CONSOLE 열기 (최고관리자 전용)">관리자 화면 <span aria-hidden="true">›</span></a>';
    document.body.insertBefore(d, document.body.firstChild);
  }
  /* 판정 결과는 「계정(user id)별」로만 기억합니다. 같은 탭에서 다른 계정으로 바꿔 로그인해도 이전 계정의 결과를 쓰지 않습니다. */
  function known(uid) { try { var v = JSON.parse(sessionStorage.getItem(KEY) || 'null'); if (v && v.u === uid && Date.now() - v.t < TTL) return v.ok ? 1 : 0; } catch (e) {} return -1; }
  function save(uid, ok) { try { sessionStorage.setItem(KEY, JSON.stringify({ u: uid, ok: !!ok, t: Date.now() })); } catch (e) {} }
  function drop() { var d = document.getElementById('ds-adminlink'); if (d && d.parentNode) d.parentNode.removeChild(d); try { sessionStorage.removeItem(KEY); } catch (e) {} }
  function apply(session) {
    var uid = session && session.user && session.user.id;
    if (!uid) return drop();                                   // 로그아웃·미로그인: 보이지 않음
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
