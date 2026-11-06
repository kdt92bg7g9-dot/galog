/* LIVERA Global Navigation — 모든 서비스 공통 상단바 + Free 플랜 상시 안내 배너
   · 좌측: LIVERA 로고(메인 이동) · 우측: 로그인/회원가입 또는 로그아웃
   · 상단바는 화면 고정(fixed)이며 항상 화면 전체 너비를 사용합니다(부모 레이아웃 영향 없음).
   · Free 플랜 회원에게는 5초 알림과 별개로, 로그인 중에는 계속 유지되는 상시 안내 배너를 표시합니다.
   · 기존 인증 시스템을 변경하지 않고, 같은 계정 저장소의 세션 상태만 읽어 표시합니다. */
(function () {
  if (document.getElementById('livera-gnav-style')) return;
  var SB_URL = 'https://rnyfvhttbqkuaixotloc.supabase.co';
  var SB_KEY = 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-';
  var NOBAR = window.__LIVERA_NAV_NOBAR === true; // 상단바 없이 알림·배너만 사용하는 페이지(계정 페이지 등)
  var FONT = "'IBM Plex Sans KR','Apple SD Gothic Neo','Malgun Gothic',system-ui,sans-serif";

  var css = document.createElement('style');
  css.id = 'livera-gnav-style';
  css.textContent = [
    "@import url('https://fonts.googleapis.com/css2?family=Hahmlet:wght@700;800&family=IBM+Plex+Sans+KR:wght@400;500;600;700;800&display=swap');",
    "/* 고정 상단바 — 항상 전체 폭 */",
    "#livera-gnav{position:fixed;top:0;left:0;right:0;width:100%;z-index:85;box-sizing:border-box;height:44px;height:calc(44px + env(safe-area-inset-top));padding:0 18px;padding-top:env(safe-area-inset-top);display:flex;align-items:center;justify-content:space-between;gap:12px;background:rgba(10,10,11,.94);color:#F4F3EF;border-bottom:1px solid rgba(244,243,239,.16);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);font-family:" + FONT + "}",
    "/* 고정 요소 높이만큼 본문을 밀어내어 내용을 가리지 않음 */",
    "body.livera-has-nav,body.livera-has-banner{padding-top:calc(var(--livera-gnav-h,0px) + var(--livera-banner-h,0px))!important}",
    "#livera-gnav a{color:inherit;text-decoration:none}",
    "#livera-gnav .lg-home{display:flex;align-items:center;gap:10px;min-width:0}",
    "#livera-gnav .lg-brand{font-family:'Hahmlet',serif;font-weight:800;font-size:13px;letter-spacing:.16em}",
    "#livera-gnav .lg-label{font-size:12px;color:rgba(244,243,239,.72);white-space:nowrap}",
    "#livera-gnav .lg-home:hover .lg-label{color:#F4F3EF}",
    "#livera-gnav .lg-acts{display:flex;align-items:center;gap:16px;font-size:12.5px;flex:0 0 auto}",
    "#livera-gnav .lg-acts a{color:rgba(244,243,239,.85)}",
    "#livera-gnav .lg-acts a:hover{color:#fff}",
    "#livera-gnav .lg-btn{font:inherit;font-size:11.5px;font-weight:600;letter-spacing:.08em;padding:6px 14px;border:1px solid rgba(244,243,239,.42);background:transparent;color:#F4F3EF;cursor:pointer;transition:background .2s,color .2s}",
    "#livera-gnav .lg-btn:hover{background:#F4F3EF;color:#0A0A0B}",
    "#livera-gnav .lg-btn[disabled]{opacity:.5;cursor:default}",
    "/* Free 플랜 상시 안내 배너 — 로그인 중 계속 표시(5초 알림과 별개) */",
    "#livera-freebn{position:fixed;left:0;right:0;width:100%;top:var(--livera-gnav-h,44px);z-index:84;box-sizing:border-box;background:#0A0A0B;color:#F4F3EF;border-bottom:1px solid rgba(227,201,143,.45);font-family:" + FONT + ";display:flex;align-items:center;gap:14px;padding:9px 18px;flex-wrap:wrap}",
    "#livera-freebn .fb-badge{flex:0 0 auto;background:#E3C98F;color:#0A0A0B;font-size:10px;font-weight:800;letter-spacing:.18em;padding:4px 10px;white-space:nowrap}",
    "#livera-freebn .fb-txt{flex:1 1 auto;min-width:0;font-size:12px;line-height:1.65;color:rgba(244,243,239,.92);word-break:keep-all}",
    "#livera-freebn .fb-txt b{font-weight:700;color:#F4F3EF}",
    "#livera-freebn .fb-sub{display:block;font-size:11px;color:rgba(244,243,239,.68);line-height:1.6}",
    "#livera-freebn .fb-btn{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;font:inherit;font-size:11.5px;font-weight:700;letter-spacing:.08em;min-height:36px;padding:8px 18px;background:#E3C98F;color:#0A0A0B;border:1px solid #E3C98F;cursor:pointer;text-decoration:none;white-space:nowrap;transition:background .2s,color .2s}",
    "#livera-freebn .fb-btn:hover{background:transparent;color:#E3C98F}",
    "@media (max-width:560px){",
    "#livera-gnav{padding-left:12px;padding-right:12px}#livera-gnav .lg-label{display:none}#livera-gnav .lg-acts{gap:10px}",
    "#livera-freebn{flex-direction:column;align-items:stretch;gap:8px;padding:10px 14px calc(10px + env(safe-area-inset-bottom))}",
    "#livera-freebn .fb-btn{width:100%;min-height:42px}",
    "}"
  ].join('\n');
  document.head.appendChild(css);

  var bar = document.createElement('div');
  bar.id = 'livera-gnav';
  bar.innerHTML = '<a class="lg-home" href="/"><span class="lg-brand">LIVERA</span><span class="lg-label">&#8592; &#46028;&#50500;&#44032;&#44592;</span></a><div class="lg-acts"></div>';

  function setGnavVar() {
    document.documentElement.style.setProperty('--livera-gnav-h',
      document.getElementById('livera-gnav') ? 'calc(44px + env(safe-area-inset-top))' : '0px');
  }
  function mount() {                                // React 등이 재렌더링으로 제거해도 다시 삽입
    if (NOBAR) return;
    if (!document.getElementById('livera-gnav')) {
      if (document.body.firstChild) document.body.insertBefore(bar, document.body.firstChild);
      else document.body.appendChild(bar);
    }
    document.body.classList.add('livera-has-nav');
    setGnavVar();
  }
  function removeBar() {
    if (bar.parentNode) bar.parentNode.removeChild(bar);
    document.body.classList.remove('livera-has-nav');
    setGnavVar();
  }
  // LIVFOLIO(왼쪽 세로 메뉴)에서는 상단바 대신 메뉴 맨 하단에 「LIVERA로 돌아가기」를 넣습니다.
  function injectSide() {
    var nv = document.querySelector('nav[aria-label="주요 메뉴"]');
    if (!nv) return false;
    if (document.getElementById('livera-return-item')) return true;
    var a = document.createElement('a');
    a.id = 'livera-return-item';
    a.href = 'https://livera-project.netlify.app/';
    a.setAttribute('style', 'display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:10px 0 12px;border-top:1px solid #E2E8F0;text-decoration:none;flex-shrink:0;background:#FFFFFF');
    a.innerHTML = '<svg width="19" height="19" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M16 10H4m0 0 4-4m-4 4 4 4" stroke="#94A0AE" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>'
      + '<span style="font-size:8px;font-weight:600;line-height:1.35;color:#94A0AE;text-align:center">LIVERA로<br>돌아가기</span>';
    nv.appendChild(a);
    return true;
  }
  var side = injectSide();
  if (!side) mount(); else removeBar();
  var t0 = Date.now();
  (function chk() {                                 // 하이드레이션 재렌더링 대비 복원 (15초간 감시)
    if (injectSide()) { if (!side) { side = true; removeBar(); } }
    else if (!side && !document.getElementById('livera-gnav')) mount();
    if (bnWanted && !document.getElementById('livera-freebn')) ensureBn();  // 배너도 재삽입 유지
    if (Date.now() - t0 < 15000) setTimeout(chk, 200);
  })();
  var acts = bar.querySelector('.lg-acts');

  function render(state) {
    if (!acts) return;
    if (state) {
      acts.innerHTML = '<button type="button" class="lg-btn" id="lg-out">' + '\ub85c\uadf8\uc544\uc6c3' + '</button>';
      acts.querySelector('#lg-out').onclick = doLogout;
    } else {
      acts.innerHTML = '<a href="/login.html">' + '\ub85c\uadf8\uc778' + '</a><a href="/login.html?mode=up">' + '\ud68c\uc6d0\uac00\uc785' + '</a>';
    }
  }

  var busy = false;
  async function doLogout() {
    if (busy) return;
    var b = acts.querySelector('#lg-out');
    if (b) b.disabled = true;
    busy = true;
    try { if (typeof window.LIVERA_NAV_LOGOUT === 'function') await window.LIVERA_NAV_LOGOUT(); } catch (e) {}
    try { if (sb) await sb.auth.signOut(); } catch (e) {}
    busy = false;
    render(null);                                   // 헤더 즉시 전환 (새로고침 비필수)
    lastBnKey = undefined; evalBanner(null);        // 배너 즉시 제거
    try { document.dispatchEvent(new Event('livera:logout')); } catch (e) {}
  }

  function onSignedOut() { render(null); lastBnKey = undefined; evalBanner(null); }
  document.addEventListener('livera:signedout', onSignedOut);

  var sb = null, last = undefined, curSess = null;
  function sync(session) {
    var st = session && session.user ? { email: session.user.email || '' } : null;
    var key = st ? (st.email || 'in') : 'out';
    curSess = session || null;
    if (key === last) return;
    last = key;
    render(st);
    lastBnKey = undefined; evalBanner(session);
  }
  function start() {
    try { sb = window.supabase.createClient(SB_URL, SB_KEY); } catch (e) { return; }
    sb.auth.getSession().then(function (r) { sync(r && r.data && r.data.session); welcome(); }).catch(function () {});
    try { sb.auth.onAuthStateChange(function (_e, session) { sync(session); }); } catch (e) {}
    setInterval(function () {                       // 서비스 내부 로그아웃 반영 (최대 8초 내)
      sb.auth.getSession().then(function (r) { sync(r && r.data && r.data.session); }).catch(function () {});
    }, 8000);
    setInterval(function () {                       // 멤버십 상태 재확인 — 관리자 변경 반영 (45초)
      lastBnKey = undefined; evalBanner(curSess);
    }, 45000);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') {
        sb.auth.getSession().then(function (r) { sync(r && r.data && r.data.session); }).catch(function () {});
        lastBnKey = undefined; evalBanner(curSess);
      }
    });
    window.addEventListener('resize', function () { layoutBn(); });
  }
  if (window.supabase && window.supabase.createClient) start();
  else {
    var s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
    s.onload = start;
    document.head.appendChild(s);
  }

  // ===== Free 플랜 상시 안내 배너 (5초 알림과 별개 · 로그인 중 계속 표시) =====
  // 판정 기준: 실제 멤버십 데이터. 유료 플랜(tier가 free가 아니면서 active/grandfathered)이면 표시하지 않음.
  // 관리자가 멤버십을 지정하면 그 값이 곧 판정 기준이 되며, 관리자가 부여한 서비스 권한 정책은 그대로 우선합니다.
  var bn = null, bnWanted = false, lastBnKey = undefined;
  function ensureBn() {
    if (!bn) {
      bn = document.createElement('div');
      bn.id = 'livera-freebn';
      bn.innerHTML = '<span class="fb-badge">FREE PLAN</span>'
        + '<div class="fb-txt"><b>현재 Free 플랜을 이용 중입니다.</b>'
        + '<span class="fb-sub">일부 서비스 및 기능의 이용이 제한됩니다. 모든 기능을 이용하려면 멤버십을 업그레이드해 주세요.</span></div>'
        + '<a class="fb-btn" href="/account.html">멤버십 업그레이드</a>';
    }
    if (!bn.parentNode) document.body.appendChild(bn);
    bnWanted = true;
    document.body.classList.add('livera-has-banner');
    layoutBn();
    setTimeout(layoutBn, 800); setTimeout(layoutBn, 2000);   // 웹폰트 적용 후 높이 재측정
  }
  function layoutBn() {
    if (bn && bn.parentNode) {
      document.documentElement.style.setProperty('--livera-banner-h', bn.offsetHeight + 'px');
    }
  }
  function hideBn() {
    bnWanted = false;
    if (bn && bn.parentNode) bn.parentNode.removeChild(bn);
    document.body.classList.remove('livera-has-banner');
    document.documentElement.style.setProperty('--livera-banner-h', '0px');
  }
  function evalBanner(session) {
    var st = session && session.user ? 'u' : 'out';
    if (st === 'out') { hideBn(); return; }
    if (st === lastBnKey) return;
    lastBnKey = st;
    if (!sb) return;
    Promise.all([sb.rpc('my_membership'), sb.rpc('my_entitlements')]).then(function (rs) {
      var m = rs[0] && rs[0].data;
      var paid = !!(m && m.tier && m.tier !== 'free' && (m.status === 'active' || m.status === 'grandfathered'));
      if (paid) hideBn(); else ensureBn();
    }).catch(function () { /* 판정 실패 시 기존 화면 유지 */ });
  }

  // ===== 로그인 직후 멤버십 상태 알림 (실제 DB 기준 · 5초 후 자동 소멸 · 클릭 방해 없음) =====
  var TIER_KO = { free:'Free', plus:'Plus', premium:'Premium', elite:'Elite' };
  var TIER_COL = { elite:'#E3C98F', premium:'#C9B8E8', plus:'#8FBFE3', free:'#8E8D8A' };
  var SVC_KO = { livfolio:'LIVFOLIO', moapet:'MOAPET', resume:'RÉSUMÉ ARCHIVE' };
  function showToast(html, ms) {
    try {
      var prev = document.getElementById('livera-toast');
      if (prev && prev.parentNode) prev.parentNode.removeChild(prev);
      var t = document.createElement('div');
      t.id = 'livera-toast';
      t.setAttribute('style', 'position:fixed;top:calc(var(--livera-gnav-h,44px) + var(--livera-banner-h,0px) + 10px);left:50%;transform:translateX(-50%) translateY(-8px);z-index:120;max-width:min(440px,calc(100vw - 24px));background:rgba(10,10,11,.96);color:#F4F3EF;border:1px solid rgba(244,243,239,.28);padding:12px 18px;font-family:' + FONT + ';font-size:12.5px;line-height:1.75;box-shadow:0 10px 30px rgba(0,0,0,.45);opacity:0;transition:opacity .3s ease,transform .3s ease;pointer-events:none;text-align:center;white-space:normal;word-break:keep-all');
      t.innerHTML = html;
      document.body.appendChild(t);
      requestAnimationFrame(function () { t.style.opacity = '1'; t.style.transform = 'translateX(-50%) translateY(0)'; });
      setTimeout(function () { t.style.opacity = '0'; t.style.transform = 'translateX(-50%) translateY(-8px)'; }, ms - 400);
      setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, ms);
    } catch (e) {}
  }
  function welcome() {
    var flag = null;
    try { flag = sessionStorage.getItem('livera.welcome'); sessionStorage.removeItem('livera.welcome'); } catch (e) {}
    if (flag !== '1' || !sb) return;
    function basic() { showToast('<b style="font-weight:700">LIVERA</b> · 로그인되었습니다.', 5000); }
    try {
      sb.rpc('my_membership').then(function (rm) {
        var m = (rm && rm.data) || null;
        sb.rpc('my_entitlements').then(function (re) {
          var es = Array.isArray(re && re.data) ? re.data : [];
          if (!m || !m.tier) { showToast('<b style="font-weight:700">LIVERA</b> · 로그인되었습니다. 이용 중인 멤버십이 없습니다.', 5000); return; }
          var col = TIER_COL[m.tier] || '#F4F3EF';
          var stTxt = m.status === 'grandfathered' ? ' · 기존 이용자 (전체 서비스 이용)' : m.status === 'revoked' ? ' · 권한 회수됨' : m.status === 'canceled' ? ' · 해지됨' : '';
          var svc = es.map(function (e) { return SVC_KO[e.service_key] || e.service_key; });
          var expTxt = '';
          es.forEach(function (e) { if (e.expires_at) { var d = Math.ceil((new Date(e.expires_at) - Date.now()) / 864e5); expTxt = '만료까지 약 ' + d + '일'; } });
          var html = '<span style="display:inline-block;border:1px solid ' + col + ';color:' + col + ';font-size:10px;font-weight:700;letter-spacing:.14em;padding:2px 8px;margin-right:8px;vertical-align:1px">' + (TIER_KO[m.tier] || m.tier) + '</span>'
            + '<b style="font-weight:700">멤버십 이용 중' + stTxt + '</b>'
            + '<br><span style="color:rgba(244,243,239,.75)">' + (svc.length ? ('이용 서비스 — ' + svc.join(' · ')) : '이용 중인 서비스가 없습니다') + (expTxt ? (' · ' + expTxt) : '') + '</span>';
          showToast(html, 5000);
        }).catch(basic);
      }).catch(basic);
    } catch (e) { basic(); }
  }
})();
