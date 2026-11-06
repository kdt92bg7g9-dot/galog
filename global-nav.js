/* LIVERA Global Navigation — 모든 서비스 공통 상단바
   · 좌측: 돌아가기(메인 이동)  · 우측: 로그인/회원가입 또는 로그아웃
   · 기존 인증 시스템을 변경하지 않고, 같은 계정 저장소의 세션 상태만 읽어 표시합니다. */
(function () {
  if (document.getElementById('livera-gnav')) return;
  var SB_URL = 'https://rnyfvhttbqkuaixotloc.supabase.co';
  var SB_KEY = 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-';

  var css = document.createElement('style');
  css.textContent = [
    "@import url('https://fonts.googleapis.com/css2?family=Hahmlet:wght@700;800&family=IBM+Plex+Sans+KR:wght@400;500;600&display=swap');",
    "#livera-gnav{position:sticky;top:0;z-index:85;height:44px;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:0 18px;background:rgba(10,10,11,.94);color:#F4F3EF;border-bottom:1px solid rgba(244,243,239,.16);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);font-family:'IBM Plex Sans KR','Apple SD Gothic Neo','Malgun Gothic',system-ui,sans-serif}",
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
    "@media (max-width:560px){#livera-gnav{padding:0 12px}#livera-gnav .lg-label{display:none}#livera-gnav .lg-acts{gap:10px}}"
  ].join('');
  document.head.appendChild(css);

  var bar = document.createElement('div');
  bar.id = 'livera-gnav';
  bar.innerHTML = '<a class="lg-home" href="/"><span class="lg-brand">LIVERA</span><span class="lg-label">&#8592; &#46028;&#50500;&#44032;&#44592;</span></a><div class="lg-acts"></div>';
  function mount(){                                 // React 등이 재렌더링으로 제거해도 다시 삽입
    if (document.getElementById('livera-gnav')) return;
    if (document.body.firstChild) document.body.insertBefore(bar, document.body.firstChild);
    else document.body.appendChild(bar);
  }
  // LIVFOLIO(왼쪽 세로 메뉴)에서는 상단바 대신 메뉴 맨 하단에 「LIVERA로 돌아가기」를 넣습니다.
  function injectSide(){
    var nv = document.querySelector('nav[aria-label="주요 메뉴"]');
    if (!nv) return false;
    if (document.getElementById('livera-return-item')) return true;
    var a = document.createElement('a');
    a.id = 'livera-return-item';
    a.href = 'https://livera-project.netlify.app/';
    a.setAttribute('style','display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:10px 0 12px;border-top:1px solid #E2E8F0;text-decoration:none;flex-shrink:0;background:#FFFFFF');
    a.innerHTML = '<svg width="19" height="19" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M16 10H4m0 0 4-4m-4 4 4 4" stroke="#94A0AE" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>'
      + '<span style="font-size:8px;font-weight:600;line-height:1.35;color:#94A0AE;text-align:center">LIVERA로<br>돌아가기</span>';
    nv.appendChild(a);
    return true;
  }
  var side = injectSide();
  if (!side) mount();
  var t0 = Date.now();
  (function chk(){                                  // 하이드레이션 재렌더링 대비 복원 (8초간 감시)
    if (injectSide()) { if (!side) { side = true; bar.remove(); } }
    else if (!side && !document.getElementById('livera-gnav')) mount();
    if (Date.now() - t0 < 15000) setTimeout(chk, 200);
  })();
  var acts = bar.querySelector('.lg-acts');

  function render(state) {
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
    render(null);                                   // \ud5e4\ub354 \uc989\uc2dc \uc804\ud658 (\uc0c8\ub85c\uace0\uce68 \ube44\ud544\uc218)
    try { document.dispatchEvent(new Event('livera:logout')); } catch (e) {}
  }

  function onSignedOut() { render(null); }
  document.addEventListener('livera:signedout', onSignedOut);

  var sb = null, last = undefined;
  function sync(session) {
    var st = session && session.user ? { email: session.user.email || '' } : null;
    var key = st ? (st.email || 'in') : 'out';
    if (key === last) return;
    last = key;
    render(st);
  }
  function start() {
    try { sb = window.supabase.createClient(SB_URL, SB_KEY); } catch (e) { return; }
    sb.auth.getSession().then(function (r) { sync(r && r.data && r.data.session); }).catch(function () {});
    try { sb.auth.onAuthStateChange(function (_e, session) { sync(session); }); } catch (e) {}
    setInterval(function () {                       // \uc11c\ube44\uc2a4 \ub0b4\ubd80 \ub85c\uadf8\uc544\uc6c3 \ubc18\uc601 (\ucd5c\ub300 8\ucd08 \ub0b4)
      sb.auth.getSession().then(function (r) { sync(r && r.data && r.data.session); }).catch(function () {});
    }, 8000);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') sb.auth.getSession().then(function (r) { sync(r && r.data && r.data.session); }).catch(function () {});
    });
  }
  if (window.supabase && window.supabase.createClient) start();
  else {
    var s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
    s.onload = start;
    document.head.appendChild(s);
  }
})();
