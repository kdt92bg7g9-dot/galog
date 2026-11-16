/* DATASMITH 내려받기 과다 방지 — 모든 서비스 공통
   · 목적: 앱 오류(무한 새로고침 반복)·여러 탭·자동화로 인한 불필요한 대량 내려받기로 서버 전송량이 낭비되는 것을 막습니다.
   · 대상: DATASMITH 서버의 "무거운 읽기"(저장된 사진·파일, 기록 전체 불러오기)만. 로그인·저장·일반 조회는 건드리지 않습니다.
   · 규칙(기기·브라우저 기준, 한국 시간 하루):
       1) 같은 내용을 1분 안에 20번 넘게 내려받으면 10분간 잠시 멈춤(반복 오류 방지)
       2) 하루 무거운 내려받기 200번 또는 합계 300MB를 넘으면 그날은 멈춤(자정에 초기화)
   · 예외: 최고관리자(super_admin)는 한도를 적용하지 않습니다(역할 확인 전·실패 시에는 일반 이용자와 동일).
   · 한계(솔직하게): 브라우저 안에서 동작하므로 일반 이용자·앱 오류에는 효과적이지만, 일부러 우회하는 자동화 프로그램까지 서버에서 막지는 못합니다.
     그 경우는 서버 앞단(Cloudflare 속도 제한)에서 막는 것이 맞습니다(docs/STORAGE-QUOTA.md §6). */
(function () {
  if (window.DS_RATELIMIT) return;
  var HOST = 'ocxnznvfunoorxyrfjnl.supabase.co', K = 'ds-rl.v1', DAY_N = 200, DAY_B = 300 * 1048576, BURST_N = 20, BURST_MS = 60000, PAUSE_MS = 600000;
  var origFetch = window.fetch ? window.fetch.bind(window) : null; if (!origFetch) return;
  function kst() { return new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10); }
  function load() { try { var o = JSON.parse(localStorage.getItem(K) || 'null'); if (o && o.d === kst()) return o; } catch (e) {} return { d: kst(), n: 0, b: 0, until: 0, hits: {} }; }
  function save(o) { try { localStorage.setItem(K, JSON.stringify(o)); } catch (e) {} }
  function heavyRead(u, method) {   // 무거운 읽기만 대상
    if (String(method || 'GET').toUpperCase() !== 'GET') return false;
    var p = u.pathname;
    if (p.indexOf('/storage/v1/object/') === 0) return true;
    return p.indexOf('/rest/v1/') === 0 && /(user_state|pet_state|account_sync_state)/.test(p);
  }
  /* 오픈 베타(OBT) 기간에는 멈춤 화면을 띄우지 않습니다(대표 지시 2026-11-12: 문의용 화면 캡처를 가려서). 횟수만 조용히 세어 두고 막지는 않습니다.
     정식 오픈 때 false 로 바꾸면 한도가 다시 적용됩니다. */
  var OBT_OFF = true;
  var shownAt = 0;
  function notice(kind) {
    if (OBT_OFF) return;
    if (Date.now() - shownAt < 120000 || document.getElementById('ds-rl')) return; shownAt = Date.now();
    var dark = document.documentElement.getAttribute('data-ds-theme') !== 'light';
    var ov = document.createElement('div'); ov.id = 'ds-rl'; ov.setAttribute('role', 'alertdialog'); ov.setAttribute('aria-modal', 'true');
    ov.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:20px;font-family:inherit';
    var msg = kind === 'burst' ? '같은 내용을 짧은 시간에 너무 많이 불러와 10분 동안 잠시 멈췄습니다. 화면을 닫았다가 10분 뒤에 다시 열어 주시길 바랍니다. 저장된 기록은 안전합니다.'
      : '오늘 불러올 수 있는 사진·기록 양을 모두 썼습니다. 서버를 안정적으로 지키기 위한 하루 한도입니다. 자정(한국 시간)에 다시 열립니다. 기록 입력·저장은 계속 할 수 있습니다.';
    ov.innerHTML = '<div style="width:100%;max-width:400px;box-sizing:border-box;padding:22px 20px 18px;border-radius:16px;background:' + (dark ? '#1A1A1E' : '#FFFFFF') + ';color:' + (dark ? '#F4F3EF' : '#0A0A0B') + '"><h2 style="margin:0 0 10px;font-size:17px;line-height:1.5">잠시 쉬어가겠습니다</h2><p style="margin:0;font-size:13.5px;line-height:1.75;word-break:keep-all">' + msg + '</p><button type="button" id="ds-rl-x" style="margin-top:14px;width:100%;min-height:46px;border-radius:10px;border:1px solid currentColor;background:none;color:inherit;font:inherit;font-size:14px;cursor:pointer">확인</button></div>';
    (document.body || document.documentElement).appendChild(ov); ov.querySelector('#ds-rl-x').onclick = function () { ov.remove(); };
  }
  function blocked(kind, input, init) {
    if (OBT_OFF) return origFetch(input, init);
    notice(kind);
    return Promise.resolve(new Response(JSON.stringify({ message: 'download_limit', kind: kind }), { status: 429, headers: { 'Content-Type': 'application/json' } }));
  }
  /* 최고관리자(super_admin)는 이 한도를 적용하지 않습니다. 역할은 기존 datasmith_my_role 로 확인하고(10분에 한 번만),
     결과를 이 브라우저에 잠깐 기억해 둡니다. 확인 전·확인 실패 때는 일반 이용자와 똑같이 한도가 적용돼요(보수적). */
  var SAK = 'ds-rl.sa', SA_TTL = 600000;
  function saRead() { try { var v = String(localStorage.getItem(SAK) || '').split('|'); return { sa: v[0] === '1', t: +v[1] || 0 }; } catch (e) { return { sa: false, t: 0 }; } }
  function setSuper(isSa) { try { localStorage.setItem(SAK, (isSa ? '1' : '0') + '|' + Date.now()); } catch (e) {} }
  function checkRole(client) {
    var c = saRead(); if (c.t && Date.now() - c.t < SA_TTL) return;
    try { Promise.resolve(client.rpc('datasmith_my_role')).then(function (r) { if (r && !r.error) setSuper(r.data === 'super_admin'); }, function () {}); } catch (e) {}
  }
  (function pollGate() { var n = 0; (function t() { if (window.__dsGateSb) return checkRole(window.__dsGateSb); if (++n < 40) setTimeout(t, 500); })(); })();
  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : (input && input.url) || '', method = (init && init.method) || (input && input.method) || 'GET', u;
    try { u = new URL(url, location.href); } catch (e) { return origFetch(input, init); }
    if (u.hostname !== HOST || !heavyRead(u, method)) return origFetch(input, init);
    if (saRead().sa) return origFetch(input, init);   // 최고관리자는 한도 없음
    var o = load(), now = Date.now();
    if (o.until > now) return blocked('burst', input, init);
    if (o.n >= DAY_N || o.b >= DAY_B) return blocked('day', input, init);
    var key = u.pathname + u.search, h = (o.hits[key] || []).filter(function (t) { return now - t < BURST_MS; }); h.push(now); o.hits[key] = h;
    Object.keys(o.hits).forEach(function (k) { if (!o.hits[k].length || now - o.hits[k][o.hits[k].length - 1] > BURST_MS) delete o.hits[k]; });
    if (h.length > BURST_N) { o.until = now + PAUSE_MS; o.hits = {}; save(o); return blocked('burst', input, init); }
    o.n++; save(o);
    return origFetch(input, init).then(function (res) {
      try { var len = +res.headers.get('content-length') || 0; if (len) { var q = load(); q.b += len; save(q); } } catch (e) {}
      return res;
    });
  };
  window.DS_RATELIMIT = { checkRole: checkRole, setSuper: setSuper, state: function () { var o = load(); return { count: o.n, bytes: o.b, paused: o.until > Date.now() }; } };
})();
