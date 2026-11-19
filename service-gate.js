/* 가록 Service Gate — 서비스별 접근 권한 검사
   · 모든 접근 경로(메뉴 클릭, URL 직접 입력, 새로고침, 복사한 URL)에서 페이지 진입 시 검증합니다.
   · 검증이 끝날 때까지 서비스 화면을 숨기고, 권한이 없으면 전용 안내 화면만 표시합니다.
   · 입문 등급 회원에게는 플랜 업그레이드 안내 화면을, 그 외(만료·미부여 등)에는 권한 없음 화면을 표시합니다.
   · 관리자가 부여한 서비스 권한이 있으면 has_service_access 가 true 이므로 기존 권한 정책이 우선합니다.
   · 데이터 자체는 백엔드 RLS(sql/920)가 has_service_access 로 이중 보호합니다. */
(function () {
  var tag = document.currentScript;
  var SVC = tag && tag.getAttribute('data-service');
  if (!SVC || ['asset','pet','cv','workout','business','envelope'].indexOf(SVC) < 0) return;
  var SB_URL = 'https://rnyfvhttbqkuaixotloc.supabase.co';
  // 사용 기록(sql/1060): 이 서비스에서 자료를 저장·수정하면 'ds:write' 신호만 보내요(내용은 읽지 않습니다). 플랫폼 관리용 요청은 제외합니다.
  try {
    if (!window.__dsWriteHook && window.fetch) {
      window.__dsWriteHook = 1;
      var _f = window.fetch;
      window.fetch = function (input, init) {
        try {
          var u = typeof input === 'string' ? input : (input && input.url) || '', m = String((init && init.method) || (input && input.method) || 'GET').toUpperCase();
          if (m !== 'GET' && m !== 'HEAD' && u.indexOf(SB_URL + '/rest/v1/') === 0) {
            var t = u.slice((SB_URL + '/rest/v1/').length).replace(/^rpc\//, '').split('?')[0];
            if (!/^(datasmith_|ds_|start_free|has_|cm_|community|engage|envelope_due|admin_|notif|push|wk_popular|[a-z_]*(get|list|search|fetch|find|check|count|stats|summary)_)/.test(t)) {
              window.__dsWriteAt = Date.now();
              setTimeout(function () { try { window.dispatchEvent(new Event('ds:write')); } catch (e) {} }, 0);
            }
          }
        } catch (e) {}
        return _f.apply(this, arguments);
      };
    }
  } catch (e) {}
  var SB_KEY = 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-';

  if (!document.getElementById('ds-gate-style')) {
    var st = document.createElement('style');
    st.id = 'ds-gate-style';
    st.textContent = 'body.ds-gate-wait{visibility:hidden!important}body.ds-gate-wait #ds-cbar{visibility:visible!important}';
    document.head.appendChild(st);
  }
  function waitHide(){ if (document.body) document.body.classList.add('ds-gate-wait'); else setTimeout(waitHide, 8); }
  waitHide();
  function allow(){ if (document.body) document.body.classList.remove('ds-gate-wait'); }

  var MAILTO = '<a href="mailto:hello@galog.kr?subject=%5B%EC%84%9C%EB%B9%84%EC%8A%A4%20%EC%9D%B4%EC%9A%A9%20%EA%B6%8C%ED%95%9C%20%EC%9A%94%EC%B2%AD%5D&body=%EC%84%9C%EB%B9%84%EC%8A%A4%20%EC%9D%B4%EC%9A%A9%20%EA%B6%8C%ED%95%9C%EC%9D%84%20%EC%9A%94%EC%B2%AD%ED%95%A9%EB%8B%88%EB%8B%A4.%0A%0A%E2%80%94%20%EA%B0%80%EC%9E%85%ED%95%9C%20%EC%9D%B4%EB%A9%94%EC%9D%BC%3A%20%0A%E2%80%94%20%EC%9D%B4%EC%9A%A9%ED%95%98%EB%A0%A4%EB%8A%94%20%EC%84%9C%EB%B9%84%EC%8A%A4%3A%20%0A%E2%80%94%20%EC%9A%94%EC%B2%AD%20%EC%82%AC%EC%9C%A0%3A%20" style="color:#F4F3EF;text-decoration:underline;text-underline-offset:3px">관리팀</a>';
  function escH(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function (ch) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]; }); }
  function block(kind, reason) {
    if (document.getElementById('ds-gate-block')) { allow(); return; }
    try { window.stop && window.stop(); } catch (e) {}
    var free = kind === 'free', net = kind === 'net', site = kind === 'site';
    var h1 = site ? '지금은 이용할 수 없는 서비스입니다' : net ? '서버 연결을 확인하지 못했습니다' : free ? '플랜 업그레이드가 필요합니다' : '이용 권한이 없습니다';
    var p1 = site ? '<span style="white-space:pre-wrap">' + escH(reason || '관리팀이 이 서비스 이용을 잠시 제한했습니다.') + '</span>' : net ? '네트워크가 불안정하거나 서버가 잠시 응답하지 않는 것일 수 있습니다. 이용 권한과는 관계없습니다.' : free ? '지금 쓰는 입문 등급에서는 이 기능을 쓸 수 없습니다.'
                  : '이 서비스를 쓸 수 있는 권한이 아직 없습니다.';
    var p2 = site ? '자세한 내용은 ' + MAILTO + '에 문의해 주시길 바랍니다.' : net ? '잠시 뒤 다시 해 주시길 바랍니다. 계속 안 되면 다른 네트워크(Wi-Fi/LTE)로 해 보시길 바랍니다.' : free ? '플랜을 업그레이드하면 더 많은 서비스와 기능을 쓸 수 있습니다.'
                  : '이 서비스를 쓰려면 플랜 등급을 올리거나 ' + MAILTO + '로 이용 권한을 요청해 주시길 바랍니다.';
    var btns = site
      ? '<button type="button" id="ds-gate-back" style="font:inherit;font-size:14px;font-weight:700;min-height:46px;padding:12px 16px;border-radius:12px;border:1px solid #F4F3EF;background:#F4F3EF;color:#0A0A0B;cursor:pointer">돌아가기</button>'
        + '<a href="/" id="ds-gate-home" style="display:flex;align-items:center;justify-content:center;font:inherit;font-size:14px;font-weight:600;min-height:46px;padding:12px 16px;border-radius:12px;border:1px solid rgba(244,243,239,.42);background:transparent;color:#F4F3EF;text-decoration:none">홈으로 가기</a>'
      : net
      ? '<button type="button" id="ds-gate-retry" style="font:inherit;font-size:14px;font-weight:700;min-height:46px;padding:12px 16px;border-radius:12px;border:1px solid #F4F3EF;background:#F4F3EF;color:#0A0A0B;cursor:pointer">다시 시도</button>'
        + '<a href="/" style="display:flex;align-items:center;justify-content:center;font:inherit;font-size:12.5px;font-weight:600;min-height:44px;padding:12px 16px;border:1px solid rgba(244,243,239,.42);color:#F4F3EF;text-decoration:none">홈으로</a>'
      : free
      ? '<a href="/account.html#plans" id="ds-gate-up" style="display:flex;align-items:center;justify-content:center;font:inherit;font-size:14px;font-weight:700;min-height:46px;padding:12px 16px;border-radius:12px;border:1px solid #F4F3EF;background:#F4F3EF;color:#0A0A0B;cursor:pointer;text-decoration:none">플랜 업그레이드</a>'
        + '<button type="button" id="ds-gate-back" style="font:inherit;font-size:14px;font-weight:600;min-height:46px;padding:12px 16px;border-radius:12px;border:1px solid rgba(244,243,239,.42);background:transparent;color:#F4F3EF;cursor:pointer">돌아가기</button>'
      : '<button type="button" id="ds-gate-back" style="font:inherit;font-size:14px;font-weight:700;min-height:46px;padding:12px 16px;border-radius:12px;border:1px solid #F4F3EF;background:#F4F3EF;color:#0A0A0B;cursor:pointer">이전 화면으로</button>'
        + '<a href="/" id="ds-gate-home" style="display:flex;align-items:center;justify-content:center;font:inherit;font-size:14px;font-weight:600;min-height:46px;padding:12px 16px;border-radius:12px;border:1px solid rgba(244,243,239,.42);background:transparent;color:#F4F3EF;text-decoration:none">홈으로 가기</a>'
        + '<a href="/account.html#plans" id="ds-gate-up" style="display:flex;align-items:center;justify-content:center;font:inherit;font-size:14px;font-weight:600;min-height:46px;padding:12px 16px;border-radius:12px;border:1px solid rgba(244,243,239,.42);background:transparent;color:#F4F3EF;text-decoration:none">플랜 업그레이드하러 가기</a>';
    document.body.innerHTML =
      '<div id="ds-gate-block" style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;padding-top:calc(24px + env(safe-area-inset-top));margin:0;background:#0A0A0B;color:#F4F3EF;font-family:\'Pretendard Variable\',Pretendard,\'Apple SD Gothic Neo\',\'Malgun Gothic\',system-ui,sans-serif;box-sizing:border-box">'
      + '<div style="max-width:430px;width:100%;text-align:center">'
      + '<img src="/brand/datasmith-on-dark.png" alt="가록" width="101" height="22" style="display:block;margin:0 auto;height:22px;width:auto">'   /* 글자로 흉내 내지 않고 공식 로고(2026-11-17 화면 검수 2차) */
      + '<h1 style="font-size:22px;font-weight:800;margin:18px 0 10px;letter-spacing:-.01em;color:#F4F3EF;word-break:keep-all">' + h1 + '</h1>'
      + '<p style="font-size:13px;color:#B9B8B4;line-height:1.9;margin:0 0 6px;word-break:keep-all">' + p1 + '</p>'
      + '<p style="font-size:12.5px;color:#8E8D8A;line-height:1.9;margin:0 0 26px;word-break:keep-all">' + p2 + '</p>'
      + '<div style="display:flex;flex-direction:column;gap:10px">' + btns + '</div></div></div>';
    try { var kb = document.getElementById('ds-cbar'); if (kb && !document.body.contains(kb)) document.body.insertBefore(kb, document.body.firstChild); } catch (e) {}
    document.body.classList.remove('ds-gate-wait');
    var back = document.getElementById('ds-gate-back');
    var rt = document.getElementById('ds-gate-retry');
    if (rt) rt.onclick = function () { location.reload(); };
    if (back) back.onclick = function () { if (history.length > 1) history.back(); else location.replace('/'); };
  }

  function isNetErr(e) { return !!e && (e.name === 'TypeError' || /load failed|failed to fetch|network|timeout|fetch/i.test(String(e.message || e)) || e.status === 0 || e.status >= 500); }
  function rpcRetry(sb, fn, args, n) {
    // 네트워크·서버 오류일 때만 재시도 (true/false 판정이 온 경우에는 그대로 사용)
    return Promise.resolve().then(function () { return sb.rpc(fn, args); }).catch(function (e) { return { error: e || { name: 'TypeError' } }; }).then(function (r) {
      if (r && r.error && isNetErr(r.error) && n > 0) return new Promise(function (ok) { setTimeout(ok, 900 * (4 - n)); }).then(function () { return rpcRetry(sb, fn, args, n - 1); });
      return r;
    });
  }
  /* 휴면 계정: 접속 기록(ds_touch)을 남기고, 휴면·삭제 안내 상태면 이메일 인증 해제 화면으로 보냅니다. SQL(1031) 미적용 등 조회 실패는 막지 않음 */
  function dormGate(sb) {
    return rpcRetry(sb, 'ds_touch', undefined, 1).then(function (t) {
      var st = t && !t.error && t.data && t.data.status;
      if (st === 'dormant' || st === 'delete_notice') { location.replace('/dormant.html?next=' + encodeURIComponent(location.pathname + location.search)); return true; }
      return false;
    }).catch(function () { return false; });
  }
  function run() {
    if (!window.supabase || !window.supabase.createClient) { setTimeout(run, 120); return; }
    var sb = window.__dsGateSb || (window.__dsGateSb = window.supabase.createClient(SB_URL, SB_KEY));
    sb.auth.getSession().then(function (r) {
      var s = r && r.data && r.data.session;
      if (!s) {
        /* v2.74.1: CV 열람자(채용 담당자 등)는 가입 없이 「열람 코드」로만 들어옵니다 — 로그인 없는 일반 열람 화면은 통과시킵니다.
           (이력서 데이터는 코드 검증 RPC 로만 읽힙니다.) 소유자 관리 화면(#/admin · ?admin · ?invite)은 기존처럼 포털 로그인으로 보냅니다. */
        if (SVC === 'cv' && !/^#\/admin/.test(location.hash) && !/[?&](admin|invite)\b/.test(location.search)) { allow(); return; }
        location.replace('/login.html?next=' + encodeURIComponent(location.pathname + location.search)); return;
      }
      /* 홈페이지 조건 설정(최고관리자): 이 서비스가 차단돼 있으면 사유 안내. 최고관리자는 통과. 조회 실패(SQL 997 미적용 등)는 막지 않음 */
      /* 2단계 인증을 켠 계정인데 이번 로그인이 코드 입력 전이면(aal1) 서버가 MFA_REQUIRED 로 거절합니다.
         권한 검사 대신 화면을 열어 두고, 공통 머리줄(global-nav.js mfaGate)이 코드 입력창을 띄우게 합니다(2026-11-20 — 예전에는 「플랜 업그레이드」가 잘못 떴음) */
      var mfaWait = (sb.auth.mfa && sb.auth.mfa.getAuthenticatorAssuranceLevel) ? Promise.resolve(sb.auth.mfa.getAuthenticatorAssuranceLevel()).then(function (m) { var d = m && m.data; return !!(d && d.nextLevel === 'aal2' && d.currentLevel !== 'aal2'); }, function () { return false; }) : Promise.resolve(false);
      return mfaWait.then(function (mw) { if (mw) { allow(); return 'mfa'; } return dormGate(sb); }).then(function (dorm) { return dorm === 'mfa' ? true : dorm ? true : rpcRetry(sb, 'site_controls_get', undefined, 1); }).then(function (sc) {
        if (sc === true) return true;
        var list = sc && !sc.error && Array.isArray(sc.data) ? sc.data : [];
        var hit = null;
        list.forEach(function (x) { if (x && x.key === 'svc:' + SVC && x.blocked) hit = x; });
        if (!hit) return false;
        return rpcRetry(sb, 'datasmith_my_role', undefined, 1).then(function (rr) {
          if (rr && rr.data === 'super_admin') return false;
          block('site', hit.reason); return true;
        });
      }).catch(function () { return false; }).then(function (stopped) {
      if (stopped) return;
      function deny() {
        // 권한이 없으면 원인을 판정해 안내 화면을 선택합니다 (입문 등급 → 업그레이드 안내).
        return rpcRetry(sb, 'my_membership', undefined, 2).then(function (rm) {
          if (rm && rm.error && isNetErr(rm.error)) { block('net'); return; }
          if (rm && rm.error && /MFA_REQUIRED/i.test(String(rm.error.message || ''))) { allow(); return; }   /* 2단계 인증 전: 코드 입력창(global-nav.js)에 맡김 */
          block('generic');   /* 플랜은 2026-11-19 에 끝났으므로 「플랜 업그레이드」 안내는 띄우지 않습니다 */
        });
      }
      /* Workout: 플랜 개편(SQL 1020) 적용 전에는 기존처럼 모든 회원에게 열어 둡니다 (tier_info 조회가 되면 개편이 적용된 것으로 보고 플랜을 검사) */
      var pre = SVC === 'workout' ? rpcRetry(sb, 'tier_info', undefined, 1).then(function (t) { return !!(t && !t.error && t.data); }) : Promise.resolve(true);
      return pre.then(function (applied) {
      if (!applied) { allow(); return; }
      return rpcRetry(sb, 'has_service_access', { p_service: SVC }, 3).then(function (a) {
        if (a && a.data === true) { allow(); return; }
        if (a && a.error && isNetErr(a.error)) { block('net'); return; }
        if (a && a.error && /MFA_REQUIRED/i.test(String(a.error.message || ''))) { allow(); return; }
        // Business: 마스터가 초대한 멤버는 이용 권한이 없어도 해당 사업장에 한해 입장합니다 (SQL 1015 가 없으면 이 호출은 실패하고 기존 안내를 그대로 보여 줍니다)
        if (SVC === 'business') {
          /* 메일 초대(Business 패밀리): 내 메일로 온 초대를 먼저 멤버로 바꿉니다(서버 규칙이 없으면 그냥 지나감) */
          return Promise.resolve(sb.rpc('biz_family_claim')).catch(function () {}).then(function () { return rpcRetry(sb, 'biz_is_member', undefined, 2); }).then(function (bm) {
            if (bm && bm.data === true) { allow(); return; }
            return deny();
          });
        }
        return deny();
      });
      });
      });
    }).catch(function (e) { block(isNetErr(e) ? 'net' : 'generic'); });
  }
  run();
})();
