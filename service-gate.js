/* Datasmith Service Gate — 서비스별 접근 권한 검사
   · 모든 접근 경로(메뉴 클릭, URL 직접 입력, 새로고침, 복사한 URL)에서 페이지 진입 시 검증합니다.
   · 검증이 끝날 때까지 서비스 화면을 숨기고, 권한이 없으면 전용 안내 화면만 표시합니다.
   · Free 플랜 회원에게는 멤버십 업그레이드 안내 화면을, 그 외(만료·미부여 등)에는 권한 없음 화면을 표시합니다.
   · 관리자가 부여한 서비스 권한이 있으면 has_service_access 가 true 이므로 기존 권한 정책이 우선합니다.
   · 데이터 자체는 백엔드 RLS(sql/920)가 has_service_access 로 이중 보호합니다. */
(function () {
  var tag = document.currentScript;
  var SVC = tag && tag.getAttribute('data-service');
  if (!SVC || ['livfolio','moapet','resume'].indexOf(SVC) < 0) return;
  var SB_URL = 'https://rnyfvhttbqkuaixotloc.supabase.co';
  var SB_KEY = 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-';

  if (!document.getElementById('livera-gate-style')) {
    var st = document.createElement('style');
    st.id = 'livera-gate-style';
    st.textContent = 'body.livera-gate-wait{visibility:hidden!important}body.livera-gate-wait #livera-cbar{visibility:visible!important}';
    document.head.appendChild(st);
  }
  function waitHide(){ if (document.body) document.body.classList.add('livera-gate-wait'); else setTimeout(waitHide, 8); }
  waitHide();
  function allow(){ if (document.body) document.body.classList.remove('livera-gate-wait'); }

  function block(kind) {
    if (document.getElementById('livera-gate-block')) { allow(); return; }
    try { window.stop && window.stop(); } catch (e) {}
    var free = kind === 'free';
    var h1 = free ? '멤버십 업그레이드가 필요합니다.' : '서비스 이용 권한이 없습니다.';
    var p1 = free ? '현재 이용 중인 Free 플랜에서는 해당 기능을 사용할 수 없습니다.'
                  : '현재 회원님에게는 해당 서비스의 이용 권한이 부여되어 있지 않습니다.';
    var p2 = free ? '멤버십을 업그레이드하면 더 많은 서비스와 기능을 이용할 수 있습니다.'
                  : '이 서비스를 이용하시려면 멤버십 등급을 상향하거나 관리자에게 서비스 이용 권한을 요청해 주세요.';
    var btns = free
      ? '<a href="/account.html" id="livera-gate-up" style="display:flex;align-items:center;justify-content:center;font:inherit;font-size:12.5px;font-weight:700;letter-spacing:.08em;min-height:44px;padding:12px 16px;border:1px solid #F4F3EF;background:#F4F3EF;color:#0A0A0B;cursor:pointer;text-decoration:none">멤버십 업그레이드</a>'
        + '<button type="button" id="livera-gate-back" style="font:inherit;font-size:12.5px;font-weight:600;letter-spacing:.08em;min-height:44px;padding:12px 16px;border:1px solid rgba(244,243,239,.42);background:transparent;color:#F4F3EF;cursor:pointer">돌아가기</button>'
      : '<button type="button" id="livera-gate-back" style="font:inherit;font-size:12.5px;font-weight:700;letter-spacing:.08em;min-height:44px;padding:12px 16px;border:1px solid #F4F3EF;background:#F4F3EF;color:#0A0A0B;cursor:pointer;border-radius:0">이전 페이지로 돌아가기</button>'
        + '<a href="/" id="livera-gate-home" style="display:flex;align-items:center;justify-content:center;font:inherit;font-size:12.5px;font-weight:600;letter-spacing:.08em;min-height:44px;padding:12px 16px;border:1px solid rgba(244,243,239,.42);background:transparent;color:#F4F3EF;text-decoration:none">메인 페이지로 이동하기</a>'
        + '<a href="/account.html" id="livera-gate-up" style="display:flex;align-items:center;justify-content:center;font:inherit;font-size:12.5px;font-weight:600;letter-spacing:.08em;min-height:44px;padding:12px 16px;border:1px solid rgba(244,243,239,.42);background:transparent;color:#F4F3EF;text-decoration:none">멤버십 업그레이드 · 계정 페이지로</a>';
    document.body.innerHTML =
      '<div id="livera-gate-block" style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;padding-top:calc(24px + env(safe-area-inset-top));margin:0;background:#0A0A0B;color:#F4F3EF;font-family:\'IBM Plex Sans KR\',\'Apple SD Gothic Neo\',\'Malgun Gothic\',system-ui,sans-serif;box-sizing:border-box">'
      + '<div style="max-width:430px;width:100%;text-align:center">'
      + '<div style="font-family:\'Hahmlet\',serif;font-weight:800;font-size:13px;letter-spacing:.3em;color:#8E8D8A">Datasmith</div>'
      + '<h1 style="font-family:\'Hahmlet\',serif;font-size:22px;font-weight:700;margin:18px 0 10px;letter-spacing:-.01em;color:#F4F3EF;word-break:keep-all">' + h1 + '</h1>'
      + '<p style="font-size:13px;color:#B9B8B4;line-height:1.9;margin:0 0 6px;word-break:keep-all">' + p1 + '</p>'
      + '<p style="font-size:12.5px;color:#8E8D8A;line-height:1.9;margin:0 0 26px;word-break:keep-all">' + p2 + '</p>'
      + '<div style="display:flex;flex-direction:column;gap:10px">' + btns + '</div></div></div>';
    try { var kb = document.getElementById('livera-cbar'); if (kb && !document.body.contains(kb)) document.body.insertBefore(kb, document.body.firstChild); } catch (e) {}
    document.body.classList.remove('livera-gate-wait');
    var back = document.getElementById('livera-gate-back');
    if (back) back.onclick = function () { if (history.length > 1) history.back(); else location.replace('/'); };
  }

  function run() {
    if (!window.supabase || !window.supabase.createClient) { setTimeout(run, 120); return; }
    var sb = window.__liveraGateSb || (window.__liveraGateSb = window.supabase.createClient(SB_URL, SB_KEY));
    sb.auth.getSession().then(function (r) {
      var s = r && r.data && r.data.session;
      if (!s) { location.replace('/login.html?next=' + encodeURIComponent(location.pathname + location.search)); return; }
      return sb.rpc('has_service_access', { p_service: SVC }).then(function (a) {
        if (a && a.data === true) { allow(); return; }
        // 권한이 없으면 원인을 판정해 안내 화면을 선택합니다 (Free 플랜 → 업그레이드 안내).
        return sb.rpc('my_membership').then(function (rm) {
          var m = rm && rm.data;
          var paid = !!(m && m.tier && m.tier !== 'free' && (m.status === 'active' || m.status === 'grandfathered'));
          block(paid ? 'generic' : 'free');
        }).catch(function () { block('generic'); });
      });
    }).catch(function () { block('generic'); });
  }
  run();
  var t0 = Date.now();
  (function watch(){                                  // 앱이 화면을 다시 그려도 권한 판정 유지
    if (document.body && !document.getElementById('livera-gate-block') && document.body.classList.contains('livera-gate-wait') && Date.now() - t0 < 15000) {
      /* 대기 중이면 유지 */
    }
    if (Date.now() - t0 < 15000) setTimeout(watch, 500);
  })();
})();
