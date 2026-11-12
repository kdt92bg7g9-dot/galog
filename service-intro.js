/* DATASMITH 서비스 소개 박스 (v2.39.0)
   · 서비스에 들어가기 전에 로고·개요·목적을 보여주고, 그 자리에서 서버(has_service_access)로 플랜을 실시간 조회합니다.
   · 이용 가능 → 「바로가기」 / 이용 불가 → 「플랜 업그레이드」(/account.html#plans) / 로그아웃 상태 → 「로그인」
   · 서비스 목록·소개 문구는 global-nav.js 의 window.DS_SERVICES 한 곳에서 가져옵니다(서비스를 추가해도 이 파일은 그대로).
   · 다른 서비스로 가는 일반 링크(<a>)는 자동으로 이 박스를 거칩니다. 박스를 거치지 않으려면 링크에 data-ds-direct 를 붙입니다.
   · 권한 판정은 안내용입니다. 실제 접근 차단은 서비스 입구(service-gate.js)와 DB(RLS)가 그대로 담당합니다. */
(function () {
  /* 영상 주소에 판 번호를 붙입니다 — 영상을 새로 만들어도 브라우저가 예전 영상을 계속 보여 주던 문제(2026-11-12). 판 번호를 모르면 날짜로 */
  var VID_V = encodeURIComponent(String(window.DATASMITH_VERSION || Math.floor(Date.now() / 864e5)));
  if (window.DS_intro) return;
  var SB_URL = 'https://rnyfvhttbqkuaixotloc.supabase.co';
  var SB_KEY = 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-';
  var TIER_KO = { free: '입문', plus: '견습', premium: '숙련', elite: '달인', master: '명장', business: 'Business', super: '장인' };
  var cur = null, lastFocus = null;

  function list() { return window.DS_SERVICES || []; }
  function byKey(k) { var L = list(); for (var i = 0; i < L.length; i++) if (L[i].key === k || L[i].svc === k) return L[i]; return null; }
  function byPath(p) { var L = list(); for (var i = 0; i < L.length; i++) if (L[i].key !== 'home' && L[i].prefix && (p === L[i].prefix || p.indexOf(L[i].prefix + '/') === 0)) return L[i]; return null; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  function withSb(cb) {
    function mk() { try { cb(window.__dsIntroSb || (window.__dsIntroSb = window.__dsGateSb || window.supabase.createClient(SB_URL, SB_KEY))); } catch (e) { cb(null); } }
    if (window.supabase && window.supabase.createClient) return mk();
    var s = document.getElementById('ds-intro-sb');
    if (!s) { s = document.createElement('script'); s.id = 'ds-intro-sb'; s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.0/dist/umd/supabase.js'; document.head.appendChild(s); }
    s.addEventListener('load', mk); s.addEventListener('error', function () { cb(null); });
    if (window.supabase && window.supabase.createClient) mk();
  }

  function css() {
    if (document.getElementById('ds-intro-style')) return;
    var st = document.createElement('style'); st.id = 'ds-intro-style';
    st.textContent = [
      '#ds-intro{position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(10,10,11,.74);-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px);font-family:"Pretendard Variable",Pretendard,"Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif;word-break:keep-all}',
      '#ds-intro .card{width:100%;max-width:440px;max-height:calc(100vh - 32px);max-height:calc(100dvh - 32px);overflow:auto;background:#121214;color:#F4F3EF;border:1px solid rgba(244,243,239,.16);border-top:3px solid var(--ds-c,#C3B4F2);box-sizing:border-box;padding:26px 24px 22px}',
      '#ds-intro .tag{font-size:10.5px;letter-spacing:.22em;color:#8E8D8A;margin:0 0 14px}',
      '#ds-intro .logo{min-height:26px;display:flex;align-items:center;margin:0 0 18px;max-width:100%;overflow:hidden}',
      '#ds-intro .logo>img{max-width:100%;height:auto}','#ds-intro .logo>span{max-width:100%}',
      'body:has(#ds-intro) .lvi-wrap{display:none!important}',
      '#ds-intro .sec{margin:0 0 16px}',
      '#ds-intro .lb{font-size:10.5px;letter-spacing:.2em;color:var(--ds-c,#C3B4F2);margin:0 0 6px}',
      '#ds-intro .tx{font-size:13.5px;line-height:1.7;color:#D9D8D3;margin:0}',
      '#ds-intro .st{display:flex;align-items:flex-start;gap:10px;margin:18px 0 18px;padding:13px 14px;border:1px solid rgba(244,243,239,.16);font-size:13.5px;line-height:1.6;min-height:48px;box-sizing:border-box}',
      '#ds-intro .st i{flex:0 0 9px;width:9px;height:9px;border-radius:50%;margin-top:6px;background:#8E8D8A}',
      '#ds-intro .st.ok i{background:#6FCF97}#ds-intro .st.no i{background:#E58A7B}#ds-intro .st.wait i{background:#8E8D8A;animation:dsIntroP 1s ease-in-out infinite}',
      '#ds-intro .st b{display:block;font-weight:700;color:#F4F3EF}',
      '#ds-intro .st span{color:#B5B4AF;font-size:12.5px}',
      '#ds-intro .vd{display:flex;align-items:center;gap:8px;width:100%;min-height:44px;margin:0 0 12px;padding:10px 14px;border:1px dashed var(--ds-c,#C3B4F2);background:transparent;color:var(--ds-c,#C3B4F2);font:inherit;font-size:13px;cursor:pointer;box-sizing:border-box;text-align:left}',
      '#ds-intro .vd small{margin-left:auto;color:#8E8D8A;font-size:11.5px}',
      '#ds-intro .vbox{margin:0 0 16px}#ds-intro .vbox video{display:block;width:100%;aspect-ratio:16/9;background:#000}',
      '#ds-intro .vbox p{margin:8px 0 0;font-size:12px;line-height:1.6;color:#8E8D8A}',
      '#ds-intro .row{display:grid;gap:10px}',
      '#ds-intro .go{display:flex;align-items:center;justify-content:center;min-height:46px;padding:12px 16px;border:1px solid #F4F3EF;background:#F4F3EF;color:#0A0A0B;font:inherit;font-size:13.5px;font-weight:700;letter-spacing:.06em;text-decoration:none;cursor:pointer;box-sizing:border-box;width:100%}',
      '#ds-intro .go[disabled]{opacity:.4;cursor:default}',
      '#ds-intro .cl{display:flex;align-items:center;justify-content:center;min-height:44px;padding:10px 16px;border:1px solid rgba(244,243,239,.28);background:transparent;color:#F4F3EF;font:inherit;font-size:13px;cursor:pointer;box-sizing:border-box;width:100%}',
      '#ds-intro .card{border-radius:24px;border-top:1px solid rgba(244,243,239,.16);padding:24px 22px 20px}',
      '#ds-intro .logo{margin:0 0 14px}',
      '#ds-intro .tx{font-size:15px;line-height:1.65;color:#E9E8E3;margin:0 0 14px}',
      '#ds-intro .nt{font-size:12.5px;line-height:1.6;color:#8E8D8A;margin:-6px 0 14px}',
      '#ds-intro .vbox{margin:0 0 14px}#ds-intro .vbox video{border-radius:16px;overflow:hidden;border:1px solid rgba(244,243,239,.12)}',
      '#ds-intro .vbox p{margin:8px 2px 0;font-size:12px}',
      '#ds-intro .st{align-items:center;margin:0 0 14px;padding:12px 16px;min-height:0;border-radius:16px;border-color:rgba(244,243,239,.12);background:rgba(244,243,239,.04)}',
      '#ds-intro .st i{margin-top:0}',
      '#ds-intro .st.ok{border-color:color-mix(in srgb,#6FCF97 45%,transparent);background:color-mix(in srgb,#6FCF97 10%,transparent)}',
      '#ds-intro .st.ok>div{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}#ds-intro .st.ok b{display:inline}',
      '#ds-intro .row{grid-template-columns:1fr 2fr;gap:10px}',
      '#ds-intro .go{order:2;border-radius:14px;min-height:50px;letter-spacing:0;font-size:15px}',
      '#ds-intro .cl{order:1;border-radius:14px;min-height:50px;border-color:rgba(244,243,239,.2);font-size:14px}',
      '@keyframes dsIntroP{50%{opacity:.35}}',
      '@media (prefers-reduced-motion:reduce){#ds-intro .st.wait i{animation:none}}'
    ].join('');
    document.head.appendChild(st);
  }

  function close() {
    var o = document.getElementById('ds-intro'); if (o && o.parentNode) o.parentNode.removeChild(o);
    document.documentElement.style.overflow = ''; cur = null;
    document.removeEventListener('keydown', onKey, true);
    try { if (lastFocus && lastFocus.focus) lastFocus.focus(); } catch (e) {}
  }
  function onKey(e) { if (e.key === 'Escape') { e.preventDefault(); close(); } }

  function open(key, opts) {
    var sv = byKey(key); if (!sv || sv.key === 'home') { if (opts && opts.onGo) opts.onGo(); return; }
    opts = opts || {}; css(); close();
    lastFocus = document.activeElement; cur = sv;
    var logo = (window.DS_LOGO && window.DS_LOGO.html) ? window.DS_LOGO.html(sv.key, 'on-dark', 13) : '<b>' + esc(sv.name) + '</b>';
    var note = (String(sv.purpose || '').match(/[^.]*(?:진단|참고 정보|상담)[^.]*\./g) || []).join(' ').trim();   /* 목적 글은 빼되, 꼭 필요한 주의 문장(예: Pet 의 「진단이 아닌 참고 정보」)은 작게 남깁니다 */
    var o = document.createElement('div'); o.id = 'ds-intro'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-labelledby', 'ds-intro-t');
    o.innerHTML = '<div class="card" style="--ds-c:' + esc(sv.dark || '#C3B4F2') + '">'
      + '<h2 id="ds-intro-t" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">' + esc(sv.name) + '</h2>'
      + '<div class="logo">' + logo + '</div>'
      + '<p class="tx">' + esc(sv.overview || sv.desc || '') + '</p>'
      + (note ? '<p class="nt">' + esc(note) + '</p>' : '')
      + '<div class="vbox"><video controls playsinline muted preload="none" poster="/intro-media/svc/' + esc(sv.key) + '.jpg?v=' + VID_V + '" src="/intro-media/svc/' + esc(sv.key) + '.mp4?v=' + VID_V + '" aria-label="' + esc(sv.name) + ' 서비스 소개 영상"></video><p>약 1분 · 소리 없음 · 화면 속 이름·금액·기록은 모두 가상의 예시입니다.</p></div>'
      + '<div class="st wait" id="ds-intro-st" role="status" aria-live="polite"><i></i><div><b>플랜 확인 중…</b><span>이용할 수 있는지 확인하고 있습니다.</span></div></div>'
      + '<div class="row"><button type="button" class="go" id="ds-intro-go" disabled>확인 중…</button><button type="button" class="cl" id="ds-intro-x">닫기</button></div>'
      + '</div>';
    document.body.appendChild(o); document.documentElement.style.overflow = 'hidden';
    document.addEventListener('keydown', onKey, true);
    o.addEventListener('mousedown', function (e) { if (e.target === o) close(); });
    o.querySelector('#ds-intro-x').onclick = close;
    (function () { var v = o.querySelector('.vbox video'); if (v) v.addEventListener('error', function () { var pp = o.querySelector('.vbox p'); if (pp) pp.textContent = '영상을 불러오지 못했습니다. 잠시 후 다시 시도해 주시길 바랍니다.'; }); })();
    var st = o.querySelector('#ds-intro-st'), go = o.querySelector('#ds-intro-go');
    function set(cls, title, sub, label, fn) {
      if (cur !== sv) return;
      st.className = 'st ' + cls; st.querySelector('div').innerHTML = '<b>' + esc(title) + '</b>' + (sub ? '<span>' + sub + '</span>' : '');
      go.textContent = label; go.disabled = !fn; go.onclick = fn || null;
      if (fn) { try { go.focus(); } catch (e) {} }
    }
    function enter() { close(); if (opts.onGo) opts.onGo(); else location.href = opts.href || sv.url; }
    function toLogin() { close(); location.href = '/login.html?next=' + encodeURIComponent(sv.url); }
    function toPlans() { close(); location.href = '/account.html#plans'; }
    set('wait', '플랜 확인 중…', '이용할 수 있는지 확인하고 있습니다.', '확인 중…', null);
    try { go.focus(); } catch (e) {}

    withSb(function (sb) {
      if (!sb) return set('no', '확인하지 못했습니다', '연결 상태를 확인하고 다시 해 주시길 바랍니다. 바로가기를 눌러도 서비스 입구에서 권한을 다시 확인합니다.', '바로가기', enter);
      sb.auth.getSession().then(function (r) {
        var ses = r && r.data && r.data.session;
        if (!ses) return set('no', '로그인이 필요합니다', '로그인하면 내 플랜으로 이용할 수 있는지 보여 드립니다.', '로그인', toLogin);
        return Promise.all([sb.rpc('has_service_access', { p_service: sv.svc }), sb.rpc('my_membership')]).then(function (rs) {
          var a = rs[0], m = rs[1], tier = m && m.data && m.data.tier ? (TIER_KO[m.data.tier] || m.data.tier) : null;
          if (a && a.error) return set('no', '확인하지 못했습니다', '서버 응답을 받지 못했습니다. 바로가기를 눌러도 서비스 입구에서 권한을 다시 확인합니다.', '바로가기', enter);
          if (a && a.data === true) return set('ok', '이용 가능', tier ? esc(tier) + ' 플랜' : '', '바로가기', enter);
          if (sv.svc === 'business') {
            return Promise.resolve(sb.rpc('biz_family_claim')).catch(function () {}).then(function () { return sb.rpc('biz_is_member'); }).then(function (bm) {
              if (bm && bm.data === true) return set('ok', '이용 가능', '초대받은 사업장', '바로가기', enter);
              noAccess();
            }).catch(noAccess);
          }
          noAccess();
          function noAccess() {
          var only = sv.tierOnly ? esc(TIER_KO[sv.tierOnly] || sv.tierOnly) + ' 등급 전용 서비스입니다. ' : '';
          set('no', '이용 불가', only + '현재 플랜' + (tier ? '(' + esc(tier) + ')' : '') + '으로는 이 서비스를 이용할 수 없습니다. 플랜을 업그레이드하거나 이용 코드를 입력해 주시길 바랍니다.', '플랜 업그레이드', toPlans);
          }
        });
      }).catch(function () { set('no', '확인하지 못했습니다', '연결 상태를 확인하고 다시 해 주시길 바랍니다. 바로가기를 눌러도 서비스 입구에서 권한을 다시 확인합니다.', '바로가기', enter); });
    });
  }

  /* 다른 서비스로 가는 일반 링크는 자동으로 소개 박스를 거칩니다 */
  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target && e.target.closest && e.target.closest('a[href]');
    if (!a || a.hasAttribute('data-ds-direct') || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
    var u; try { u = new URL(a.getAttribute('href'), location.href); } catch (x) { return; }
    if (u.origin !== location.origin) return;
    var sv = byPath(u.pathname); if (!sv) return;
    var here = byPath(location.pathname); if (here && here.key === sv.key) return;
    e.preventDefault(); e.stopPropagation();
    open(sv.key, { href: a.href });
  }, true);

  window.DS_intro = { open: open, close: close };
})();
