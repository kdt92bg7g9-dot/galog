/* 가록 홈 공지 (v2.29.0) — 본문 마크다운 렌더링(md-lite.js)
   · 최신 활성 공지 1건을 홈 화면 상단 카드로 표시 (announcements, RLS: 익명 활성 읽기 허용)
   · [숨기기] = 이번 화면에서만 닫음(메모리 상태) → 새로고침하면 다시 표시
   · [7일 동안 숨기기] = 사용자별 · 공지 ID별 독립 저장, 7일 경과 후 자동 재표시
       - 로그인 상태: Supabase notice_dismissals 테이블 저장 → 기기 간 동기화, 재로그인 후에도 유지
       - 비로그인/실패: 기기별 localStorage 폴백(사용자 스코프 키) — 오류와 무관하게 동작
   · 공지가 수정/신규 게시되면 announcement id가 달라져 숨김과 무관하게 정상 표시 */
(function () {
  "use strict";
  var SB_URL = 'https://rnyfvhttbqkuaixotloc.supabase.co';
  var SB_KEY = 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-';
  var HKEY = 'datasmith.notice.hidden';
  var box = null, sessionClosed = false;
  window.__dsNotice = 'pending';   // 튜토리얼이 공지 정리를 기다리도록 상태 공유(pending → shown → done)
  setTimeout(function () { if (window.__dsNotice === 'pending') window.__dsNotice = 'done'; }, 12000);

  function client() { try { return window.supabase && window.supabase.createClient(SB_URL, SB_KEY); } catch (e) { return null; } }
  function uidKey(uid) { return HKEY + '.' + (uid || 'anon'); }
  var DKEY = HKEY + '.device';   // 계정 확인 결과와 무관한 기기 공통 키 — 새로고침 때 계정 판정이 늦거나 실패해도 숨김 유지
  function readKey(k) { try { return JSON.parse(localStorage.getItem(k) || 'null') || {}; } catch (e) { return {}; } }
  function writeKey(k, map) { try { localStorage.setItem(k, JSON.stringify(map)); } catch (e) {} }
  /* 쿠키 폴백 — localStorage 가 막힌 환경(사생활 보호 모드 등)에서도 7일 숨김 유지 */
  function ckGet() {
    try {
      var m = document.cookie.match(/(?:^|; )ds_notice_hide=([^;]*)/);
      return m ? (JSON.parse(decodeURIComponent(m[1])) || {}) : {};
    } catch (e) { return {}; }
  }
  function ckSet(map) {
    try {
      var keep = {}, now = Date.now();
      Object.keys(map).forEach(function (k) { if (new Date(map[k]).getTime() > now) keep[k] = map[k]; });
      document.cookie = 'ds_notice_hide=' + encodeURIComponent(JSON.stringify(keep)) + '; max-age=' + (7 * 86400) + '; path=/; SameSite=Lax';
    } catch (e) {}
  }
  function mergeInto(dst, src) {
    for (var k in src) { if (!dst[k] || new Date(src[k]).getTime() > new Date(dst[k]).getTime()) dst[k] = src[k]; }
    return dst;
  }
  /* 기기에 저장된 모든 숨김 기록(계정·익명·기기 공통·쿠키)을 합침 */
  function localGet(uid) {
    var m = {};
    mergeInto(m, readKey(DKEY)); mergeInto(m, readKey(uidKey(uid))); mergeInto(m, readKey(uidKey(null))); mergeInto(m, ckGet());
    return m;
  }
  function localSave(uid, id, untilIso) {
    [DKEY, uidKey(uid)].forEach(function (k) { var m = readKey(k); m[id] = untilIso; writeKey(k, m); });
    var c = ckGet(); c[id] = untilIso; ckSet(c);
  }
  function localDropLegacy() { try { localStorage.removeItem(HKEY); } catch (e) {} }
  function stillHidden(untilIso) { var t = untilIso ? new Date(untilIso).getTime() : 0; return t > 0 && t > Date.now(); }
  function fmtD(x) { try { return x ? new Date(x).toLocaleDateString('ko-KR').replace(/\. /g, '.').replace(/\.$/, '') : ''; } catch (e) { return ''; } }

  /* ----- 클라우드 동기화 (기기 간) ----- */
  async function cloudLoad(uid) {
    var sb = client(); if (!uid || !sb) return null;
    try {
      var r = await sb.from('notice_dismissals').select('notice_id,hidden_until').eq('user_id', uid);
      if (r && r.error) return null;
      var map = {};
      ((r && r.data) || []).forEach(function (x) { map[x.notice_id] = x.hidden_until; });
      return map;
    } catch (e) { return null; }
  }
  async function cloudSave(uid, id, untilIso) {
    var sb = client(); if (!uid || !sb) return false;
    try {
      var r = await sb.from('notice_dismissals')
        .upsert({ user_id: uid, notice_id: id, hidden_until: untilIso }, { on_conflict: 'user_id,notice_id' });
      return !(r && r.error);
    } catch (e) { return false; }
  }

  var CSS = ''
    + '.ds-popnotice{position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 72px);transform:translate(-50%,-10px);z-index:80;width:min(560px,calc(100vw - 28px));box-sizing:border-box;display:flex;flex-direction:column;overflow:hidden;max-height:calc(100vh - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px) - 88px);max-height:calc(100dvh - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px) - 88px);background:#fff;border:1px solid rgba(10,10,11,.12);box-shadow:0 18px 40px -22px rgba(10,10,11,.35);padding:18px 18px 14px;border-radius:16px;opacity:0;transition:opacity .28s ease,transform .28s ease;color:#1A1A1D;font-family:\'Pretendard Variable\',Pretendard,\'Apple SD Gothic Neo\',\'Malgun Gothic\',system-ui,sans-serif}'
    + '.ds-popnotice.in{opacity:1;transform:translate(-50%,0)}'
    + '.ds-popnotice.out{opacity:0;transform:translate(-50%,-10px)}'
    + '.ds-popnotice .nk{display:flex;flex-shrink:0;align-items:center;gap:7px;font-size:10px;letter-spacing:.02em;font-size:12px;font-weight:700;color:#6B6B6E}'
    + '.ds-popnotice .nt{flex-shrink:0;font-size:15px;font-weight:700;margin-top:8px;letter-spacing:-.01em;word-break:keep-all}'
    + '.ds-popnotice .nm{flex:1 1 0%;min-height:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;scrollbar-width:thin;scrollbar-color:rgba(10,10,11,.22) transparent;font-size:13px;line-height:1.75;margin-top:6px;word-break:keep-all;overflow-wrap:anywhere;color:#3A3A3E}'
    + '.ds-popnotice .nm::-webkit-scrollbar{width:6px}.ds-popnotice .nm::-webkit-scrollbar-thumb{background:rgba(10,10,11,.22);border-radius:3px}.ds-popnotice .nm::-webkit-scrollbar-track{background:transparent}'
    + '.ds-popnotice .nm p{margin:0 0 8px}.ds-popnotice .nm p:last-child{margin-bottom:0}'
    + '.ds-popnotice .nm .md-h{font-weight:700;font-size:13.5px;margin:10px 0 4px;word-break:keep-all}'
    + '.ds-popnotice .nm strong{color:#1A1A1D;font-weight:700}.ds-popnotice .nm a{color:#1A1A1D;font-weight:600;text-decoration:underline;text-underline-offset:3px}'
    + '.ds-popnotice .nm a.md-btn{display:inline-flex;align-items:center;justify-content:center;min-height:40px;padding:8px 16px;margin:4px 0;border-radius:12px;background:#1A1A1D;color:#fff;border:1px solid #1A1A1D;font-weight:600;font-size:12.5px;text-decoration:none;letter-spacing:.02em}'
    + '.ds-popnotice .nm a.md-btn:active{transform:scale(.98)}'
    + '.ds-popnotice .nm code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px;background:rgba(10,10,11,.05);padding:1px 5px;border:1px solid rgba(10,10,11,.12);border-radius:6px}'
    + '.ds-popnotice .nm pre{background:rgba(10,10,11,.04);border:1px solid rgba(10,10,11,.12);border-radius:10px;padding:10px 12px;overflow-x:auto;margin:8px 0}'
    + '.ds-popnotice .nm pre code{background:none;border:0;padding:0}'
    + '.ds-popnotice .nm ul,.ds-popnotice .nm ol{margin:8px 0;padding-left:20px}.ds-popnotice .nm li{margin:2px 0}'
    + '.ds-popnotice .nm blockquote{margin:8px 0;padding:4px 12px;border-left:2px solid rgba(10,10,11,.3);color:#6B6B6E}'
    + '.ds-popnotice .nm hr{border:0;border-top:1px solid rgba(10,10,11,.12);margin:10px 0}'
    + '.ds-popnotice .nd{flex-shrink:0;font-size:11.5px;color:#6B6B6E;margin-top:10px;letter-spacing:.06em}'
    + '.ds-popnotice .nb{display:flex;flex-shrink:0;gap:8px;margin-top:14px;flex-wrap:wrap}'
    + '.ds-popnotice button{font:inherit;font-size:12px;font-weight:600;letter-spacing:.06em;min-height:44px;padding:8px 14px;cursor:pointer;flex:1 1 auto;white-space:normal;word-break:keep-all;border-radius:12px;transition:filter .22s ease,transform .22s ease}'
    + '.ds-popnotice button:active{transform:scale(.98)}'
    + '.ds-popnotice .b7{background:#1A1A1D;color:#fff;border:1px solid #1A1A1D}'
    + '.ds-popnotice .b1{background:#fff;color:#1A1A1D;border:1.5px solid rgba(10,10,11,.18)}'
    + '@media (max-width:420px){.ds-popnotice{width:calc(100vw - 24px);padding:16px 14px 12px}.ds-popnotice button{flex:1 1 100%}}';

  function dismiss() {
    sessionClosed = true; window.__dsNotice = 'done';
    if (box) { var b = box; b.classList.add('out'); setTimeout(function () { b.remove(); }, 300); box = null; }
  }

  function show(n, uid) {
    if (!document.getElementById('ds-popnotice-style')) {
      var st = document.createElement('style'); st.id = 'ds-popnotice-style'; st.textContent = CSS; document.head.appendChild(st);
    }
    box = document.createElement('aside');
    box.className = 'ds-popnotice';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', '공지');
    var bell = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#8E8D8A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>';
    box.innerHTML = '<div class="nk">' + bell + '<span>공지</span></div>'
      + '<div class="nt"></div><div class="nm"></div><div class="nd"></div>'
      + '<div class="nb"><button type="button" class="b7">7일 동안 숨기기</button><button type="button" class="b1">숨기기</button></div>';
    box.querySelector('.nt').textContent = n.title || '공지';
    var nmEl = box.querySelector('.nm');
    if (window.datasmithMd) nmEl.innerHTML = window.datasmithMd(n.message || '');
    else { nmEl.textContent = n.message || ''; nmEl.style.whiteSpace = 'pre-wrap'; }
    /* 공지 속 [문의하기](#chat=billing) 버튼 → 이 화면에서 메신저를 문의 유형이 골라진 채로 열기. 못 열면 고객 지원 페이지로 이동 */
    nmEl.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[data-chat]'); if (!a) return;
      e.preventDefault();
      var tp = a.getAttribute('data-chat') || null, ok = false;
      try { ok = !!(window.DS_CHAT && window.DS_CHAT.open && window.DS_CHAT.open(tp ? { topic: tp } : undefined)); } catch (er) {}
      if (ok) dismiss(); else location.href = a.getAttribute('href');
    });
    box.querySelector('.nd').textContent = fmtD(n.published_at) ? '게시 ' + fmtD(n.published_at) : '';
    box.querySelector('.b7').onclick = function () {
      var untilIso = new Date(Date.now() + 7 * 864e5).toISOString();
      /* 기기 저장은 항상 (폴백 보장), 클라우드 저장은 로그인 시 시도 — 실패해도 조용히 폴백 */
      localSave(uid, String(n.id), untilIso);
      if (uid) cloudSave(uid, String(n.id), untilIso);
      dismiss();
    };
    box.querySelector('.b1').onclick = dismiss;
    document.body.appendChild(box); window.__dsNotice = 'shown';
    requestAnimationFrame(function () { requestAnimationFrame(function () { if (box) box.classList.add('in'); }); });
  }

  async function currentUser() {
    var sb = client(); if (!sb) return null;
    try { var r = await sb.auth.getSession(); return (r && r.data && r.data.session && r.data.session.user) ? r.data.session.user.id : null; }
    catch (e) { return null; }
  }
  function withTimeout(p, ms) { return Promise.race([p, new Promise(function (res) { setTimeout(function () { res(null); }, ms); })]); }

  async function boot() {
    var sb = client(); if (!sb) { window.__dsNotice = 'done'; return; }
    var uid = await currentUser();
    localDropLegacy();
    var merged = localGet(uid);
    if (uid) {
      var cloud = await withTimeout(cloudLoad(uid), 3000);
      if (cloud) mergeInto(merged, cloud);
    }
    var r = await sb.from('announcements').select('id,title,message,published_at')
      .eq('is_active', true).order('published_at', { ascending: false }).limit(5);
    /* 날짜가 지나면 저절로 숨기는 공지(2026-11-22 대표 「12/23 에 저 메시지 숨김도 예약」): id → 이날(한국 시간 0시)부터 안 보임. 서버 기록은 그대로 둠 */
    var EXP = { 'c8fd0e27-ae1b-43d6-9ef4-17e57d291be5': '2026-12-23' };
    var kd = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
    var n = ((r && r.data) || []).filter(function (x) { return !(EXP[x.id] && kd >= EXP[x.id]); })[0];
    /* 한국어·영어 공지: 제목·본문을 「‖EN‖」 앞(한국어)·뒤(영어)로 나눠 적습니다. 영어판은 영어 부분이 있을 때만 보여 줍니다(영어판에 한글이 보이지 않게). */
    if (n) { var en = /^\/en(\/|$)/.test(location.pathname), pk = function (v) { var p = String(v || '').split('‖EN‖'); return en ? (p.length > 1 ? p[1].trim() : '') : p[0].trim(); };
      n = { id: n.id, published_at: n.published_at, title: pk(n.title), message: pk(n.message) }; if (en && !n.message) n = null; }
    if (!n || sessionClosed) { window.__dsNotice = 'done'; return; }
    /* 기존 회원에게만(2026-11-19 대표 지시 「신규회원한테는 굳이 띄워야 될까, 기존 회원한테만」): 공지가 올라온 뒤에 가입한 분과 로그인하지 않은 분에게는 띄우지 않습니다 */
    try { var ss = await sb.auth.getSession(), su = ss && ss.data && ss.data.session && ss.data.session.user;
      if (!su || (su.created_at && n.published_at && new Date(su.created_at) > new Date(n.published_at))) { window.__dsNotice = 'done'; return; } } catch (e0) {}
    if (stillHidden(merged[String(n.id)])) {
      /* 이 기기에만 있던 기록은 계정에도 동기화 (기기 간 유지) */
      if (uid) cloudSave(uid, String(n.id), merged[String(n.id)]);
      window.__dsNotice = 'done'; return;   // 7일 미경과 — 새로고침·재로그인·다른 기기 모두 유지
    }
    show(n, uid);
  }

  setTimeout(boot, 900);   // 인증 오버레이 정리 이후 자연스럽게 등장
})();
