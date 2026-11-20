/* 종료 예정 서비스(이력서 · 스포츠) 들어가기 — 그 서비스에 기록이 있는 회원만.
   · 기록이 없는 회원(새로 가입한 회원 포함)에게는 홈 · 서비스 바꾸기 창에서 보이지 않고, 주소로 들어오면 종료 안내를 보여 줍니다.
   · 기록은 읽기만 합니다(건수 확인). 아무것도 바꾸거나 지우지 않습니다.
   · 확인 결과는 이 기기에만 적어 둡니다(ds.end.v1 — 계정 번호와 예/아니오). */
(function () {
  var URL = 'https://rnyfvhttbqkuaixotloc.supabase.co', KEY = 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-';
  var CK = 'ds.end.v1', CUT = Date.parse('2026-11-20T00:00:00+09:00'), CLOSE = Date.parse('2026-12-19T00:00:00+09:00');
  var T = { workout: [['public', 'wk_sessions', 'user_id'], ['public', 'wk_meals', 'user_id'], ['public', 'wk_body_logs', 'user_id'], ['public', 'wk_plans', 'user_id'], ['public', 'wk_flows', 'user_id']],
            cv: [['datasmith_cv', 'profile', 'owner_id', 'role.neq.,summary.neq.,email.neq.,phone.neq.,location.neq.,photo_url.neq.'], ['datasmith_cv', 'items', 'owner_id'], ['datasmith_cv', 'sections', 'owner_id']] };
  /* 가입 때 서버가 모든 회원에게 빈 이력서 칸(profile)을 하나씩 만들어 둡니다 — 직함 · 소개 · 연락처 · 지역 · 사진 중 하나라도 적힌 것만 「기록 있음」으로 셉니다(이름은 가입 때 저절로 채워지기도 해서 세지 않음)(2026-11-20 대표 계정으로 확인: 새 회원이 빈 칸 때문에 이력서에 들어갔음) */
  var NAME = { cv: '이력서', workout: '스포츠' };
  function cache() { try { return JSON.parse(localStorage.getItem(CK) || 'null') || {}; } catch (e) { return {}; } }
  function ok(k) { var c = cache(); return c[k] === 1; }
  function has(sb, uid, list) {
    return Promise.all(list.map(function (t) {
      try {
        var q = t[0] === 'public' ? sb.from(t[1]) : sb.schema(t[0]).from(t[1]);
        q = q.select(t[2], { count: 'exact', head: true }).eq(t[2], uid); if (t[3]) q = q.or(t[3]);
        return q.then(function (r) { return r.error ? -1 : (r.count || 0); }, function () { return -1; });
      } catch (e) { return Promise.resolve(-1); }
    })).then(function (ns) {
      if (ns.some(function (n) { return n > 0; })) return 1;
      return ns.some(function (n) { return n < 0; }) ? -1 : 0;   /* -1: 확인하지 못함 */
    });
  }
  var ADM0 = location.hash === '#/admin' || /[?&]admin\b/.test(location.search);   /* 들어올 때의 주소(화면이 주소를 바꾸기 전) */
  var pr = null;
  function check() {
    if (pr) return pr;
    pr = new Promise(function (res) {
      var n = 0;
      (function go() {
        if (!window.supabase || !window.supabase.createClient) { if (++n > 200) return res(null); return setTimeout(go, 150); }
        var sb; try { sb = window.__dsGateSb || window.supabase.createClient(URL, KEY); } catch (e) { return res(null); }
        sb.auth.getSession().then(function (r) {
          var u = r && r.data && r.data.session && r.data.session.user; if (!u) return res(null);
          var old = u.created_at ? Date.parse(u.created_at) < CUT : true;
          return Promise.all([has(sb, u.id, T.cv), has(sb, u.id, T.workout)]).then(function (v) {
            /* 확인하지 못한 때: 공지 전에 가입한 회원은 들여보내고, 그 뒤에 가입한 회원은 막습니다 */
            var o = { uid: u.id, cv: v[0] < 0 ? (old ? 1 : 0) : v[0], workout: v[1] < 0 ? (old ? 1 : 0) : v[1] };
            try { localStorage.setItem(CK, JSON.stringify(o)); } catch (e) {}
            res(o);
          });
        }).catch(function () { res(null); });
      })();
    });
    return pr;
  }
  function block(k) {
    if (document.getElementById('ds-end-block')) return;
    var w = document.createElement('div'); w.id = 'ds-end-block'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-labelledby', 'ds-end-t');
    w.style.cssText = 'position:fixed;inset:0;z-index:2147483600;display:flex;align-items:center;justify-content:center;padding:24px;background:var(--u-bg,#F3EEE3);color:var(--u-ink,#1F1B16);font-family:inherit';
    w.innerHTML = '<div style="max-width:420px;width:100%;background:var(--u-surf,#FBF8F2);border:1px solid var(--u-hair,rgba(31,27,22,.12));border-radius:22px;padding:28px 22px;text-align:center">'
      + '<h1 id="ds-end-t" style="margin:0 0 10px;font-size:20px;line-height:1.4;font-weight:800;word-break:keep-all">곧 종료하는 서비스입니다</h1>'
      + '<p style="margin:0 0 20px;font-size:15px;line-height:1.7;color:var(--u-mid,#685F56);word-break:keep-all">' + NAME[k] + '는 2026년 12월 19일에 종료합니다. 종료를 앞두고 있어 새로 시작하실 수 없으며, 이미 기록이 있는 회원만 종료일까지 쓸 수 있습니다.</p>'
      + '<a href="/" style="display:flex;align-items:center;justify-content:center;min-height:52px;border-radius:16px;background:var(--u-ink,#1F1B16);color:var(--u-on,#FFFDF8);font-size:16px;font-weight:700;text-decoration:none">홈으로</a></div>';
    (document.body || document.documentElement).appendChild(w);
    try { document.documentElement.style.overflow = 'hidden'; } catch (e) {}
  }
  function gate() {
    if (Date.now() >= CLOSE) return;
    var m = /\/(cv|workout)\//.exec(location.pathname); if (!m) return;
    var k = m[1];
    /* 초대 코드로 보는 공유 화면(로그인하지 않은 방문자)은 그대로. 로그인한 회원은 /cv/ 어디로 와도 자기 관리 화면이 열리므로 막기 판단을 합니다
       (2026-11-20 대표 지적: 방금 가입한 회원에게 이력서가 열렸음 — 예전에는 #/admin 일 때만 막았음) */
    if (k === 'cv' && !signed() && !(ADM0 || location.hash === '#/admin' || /[?&]admin\b/.test(location.search))) return;
    /* 확인이 끝날 때까지 화면을 한지 바탕으로 덮어 둡니다 — 막히는 회원에게 원래 화면이 잠깐도 비치지 않게.
       지난번에 「기록 있음」으로 확인된 기기와 로그인하지 않은 방문은 덮지 않습니다. */
    var cv = null;
    if (!ok(k) && signed() && !document.getElementById('ds-end-cover')) {
      cv = document.createElement('style'); cv.id = 'ds-end-cover';
      cv.textContent = 'html::before{content:"";position:fixed;inset:0;z-index:2147483599;background:#F3EEE3}';
      (document.head || document.documentElement).appendChild(cv);
    }
    check().then(function (o) {
      if (o && o[k] !== 1) block(k);
      var c = document.getElementById('ds-end-cover'); if (c) c.remove();
    });
  }
  function signed() { try { for (var i = 0; i < localStorage.length; i++) { if (/^sb-.*-auth-token$/.test(localStorage.key(i))) return true; } } catch (e) {} return false; }
  window.DS_ENDING = { check: check, ok: ok };
  gate();   /* 화면이 다 그려지기를 기다리지 않고 바로 확인을 시작합니다 */
  window.addEventListener('hashchange', gate);
})();
