/* DATASMITH 계정 이용 제한 화면 (v3.9.1, SQL 1086)
   · 부정 이용 감시로 이용이 제한된 계정은 관리자가 풀기 전까지 모든 화면을 쓸 수 없게 가립니다.
   · 막지 않는 화면: 관리자 화면, 로그인, 약관·개인정보 처리방침. 실시간 문의(메신저)·로그아웃은 가림 위에서 쓸 수 있습니다.
   · 서버(ds_my_restriction)가 판정합니다. SQL 1086 이 없으면 아무것도 하지 않습니다.
   · 되돌리기: global-nav.js 의 "v3.9.1 RESTRICT" 줄 삭제. */
(function () {
  'use strict';
  if (window.__DS_RESTRICT__) return; window.__DS_RESTRICT__ = true;
  if (/^\/(admin-|login|signup|policies\/|reset|auth|dormant)/.test(location.pathname)) return;
  var SB_URL = 'https://rnyfvhttbqkuaixotloc.supabase.co', SB_KEY = 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-';
  var sb = null, shown = false;
  function day(t) { try { var d = new Date(t); return d.getFullYear() + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + String(d.getDate()).padStart(2, '0'); } catch (e) { return ''; } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function show(r) {
    if (shown) return; shown = true;
    var st = document.createElement('style');
    st.textContent = '#ds-guard{position:fixed;inset:0;z-index:2147482900;background:#0A0A0B;color:#F4F3EF;display:flex;align-items:center;justify-content:center;padding:20px;font-family:"Pretendard Variable",Pretendard,"Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif}'
      + '#ds-guard .b{max-width:440px;width:100%;text-align:center}#ds-guard .k{font-size:11px;letter-spacing:.2em;color:#FF9B8F;font-weight:700}'
      + '#ds-guard h2{font-size:22px;margin:10px 0 10px;font-weight:800}#ds-guard p{font-size:14px;line-height:1.7;opacity:.82;margin:0 0 8px}'
      + '#ds-guard .a{display:flex;flex-direction:column;gap:8px;margin-top:22px}#ds-guard button{font:inherit;font-size:15px;font-weight:700;min-height:50px;border-radius:14px;cursor:pointer;border:1px solid rgba(244,243,239,.35);background:transparent;color:inherit}'
      + '#ds-guard button.p{background:#F4F3EF;color:#0A0A0B;border-color:#F4F3EF}#ds-guard .f{font-size:12px;opacity:.55;margin-top:14px}'
      + 'body.ds-guarded>*:not(#ds-guard):not([id^="ds-chat"]):not(script):not(style){visibility:hidden!important}';
    document.head.appendChild(st);
    var el = document.createElement('div'); el.id = 'ds-guard'; el.setAttribute('role', 'alertdialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'ds-guard-h');
    el.innerHTML = '<div class="b"><div class="k">ACCOUNT RESTRICTED</div><h2 id="ds-guard-h">계정 이용이 잠시 제한됐어요</h2>'
      + '<p>' + esc(r.reason || '관리자 확인이 필요해요') + (r.since ? ' (' + day(r.since) + ')' : '') + '</p>'
      + '<p>관리자가 확인한 뒤 바로 풀어 드려요. 잘못 제한된 것 같다면 메신저로 알려 주세요.</p>'
      + '<div class="a"><button class="p" data-g="chat">메신저로 문의하기</button><button data-g="out">로그아웃</button></div>'
      + '<p class="f">메신저가 열리지 않으면 admin@datasmith.co.kr 로 보내 주세요.</p></div>';
    el.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.getAttribute('data-g') === 'chat') { try { if (window.DS_CHAT && window.DS_CHAT.open) { el.style.display = 'none'; document.body.classList.remove('ds-guarded'); window.DS_CHAT.open(); setTimeout(function () { el.style.display = ''; document.body.classList.add('ds-guarded'); }, 120000); } } catch (x) {} }
      if (b.getAttribute('data-g') === 'out') { try { sb.auth.signOut().then(function () { location.href = '/login.html'; }); } catch (x) { location.href = '/login.html'; } }
    });
    document.body.appendChild(el); document.body.classList.add('ds-guarded');
  }
  function check() {
    if (!sb) { if (!window.supabase || !window.supabase.createClient) return setTimeout(check, 300); sb = window.__dsGateSb || window.supabase.createClient(SB_URL, SB_KEY); }
    sb.auth.getSession().then(function (s) {
      if (!(s && s.data && s.data.session)) return;
      return sb.rpc('ds_my_restriction').then(function (x) { if (x && !x.error && x.data && x.data.restricted) show(x.data); });
    }).catch(function () {});
  }
  function boot() { check(); setInterval(function () { if (!shown) check(); }, 60000); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
