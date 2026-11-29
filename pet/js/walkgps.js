/* Pet · 산책 위치 기록 (거리 계산 · 경로 그림)
   - 이용자가 허용한 경우에만 산책 중 위치를 읽습니다(브라우저 허용 창 + 앱 안내).
   - 위치·경로는 이 기기의 저장소에만 보관되며 가록 서버로 전송되지 않습니다.
   - 산책을 마칠 때 코스 이미지를 만들기 위해 OpenStreetMap 지도 조각(타일)을 내려받습니다. 이때 정확한 위치·경로는 보내지 않고,
     지도 조각 주소(대략적인 지역)와 접속 정보(IP)만 지도 서버에 전달됩니다. 실패하면 지도 없이 코스만 그린 이미지로 저장합니다.
   - 계정에는 거리·시간만 저장됩니다(기존 산책 기록과 동일). 코스 이미지는 내 계정(본인만 열람)과 이 기기에 저장되고 백업 파일에도 담깁니다. */
(function () {
  var PREF = 'ds.walkgps.pref', ROUTE = 'ds.walkgps.cur', RK = 'ds.walkroute.';
  var T = { id: null, pts: [], km: 0, wake: null, on: false, last: null, gap: 0 };
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function supported() { return !!(navigator.geolocation); }
  function pref() { return lsGet(PREF); }            // 'on' | 'off' | null
  function hav(a, b) {
    var R = 6371000, r = Math.PI / 180, dLa = (b[0] - a[0]) * r, dLo = (b[1] - a[1]) * r;
    var x = Math.sin(dLa / 2) * Math.sin(dLa / 2) + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLo / 2) * Math.sin(dLo / 2);
    return 2 * R * Math.asin(Math.sqrt(x));
  }
  function persist() { lsSet(ROUTE, JSON.stringify({ pts: T.pts, km: T.km, gap: T.gap })); shareKm(); }
  /* 다른 브라우저·다른 기기로 옮겨 가도 「지금까지 걸은 거리」가 0으로 돌아가지 않게, 거리 숫자만 계정의 진행 중 산책에 함께 적어 둡니다(좌표는 보내지 않음 — 처리방침 그대로).
     · 옮겨 간 쪽은 그 숫자에서 이어서 더합니다. 옮기는 사이의 구간은 위치를 읽지 못해 더하지 않습니다(직선으로 잇지 않음 — 두 번 세지 않으려고).
     · 계정 저장은 45초에 한 번까지만(서버를 자주 부르지 않게). 2026-11-12 대표 지시 */
  function shareKm() {
    try {
      if (typeof S === 'undefined' || !S.walkActive) return;
      var g = +S.walkActive.gkm || 0; if (T.km > g + 0.005) { S.walkActive.gkm = +T.km.toFixed(3); S.walkActive.ggap = Math.round(T.gap); }
      else return;
      var now = Date.now(); if (now - (T.sv || 0) > 45000 && typeof save === 'function') { T.sv = now; save(); }
    } catch (e) {}
  }
  function adoptKm() {
    try {
      if (typeof S === 'undefined' || !S.walkActive) return;
      var g = +S.walkActive.gkm || 0; if (g > T.km + 0.005) { T.km = g; T.gap = Math.max(T.gap, +S.walkActive.ggap || 0); T.skip = 1; }
    } catch (e) {}
  }
  /* 같은 브라우저에서 Pet 을 다른 탭으로 또 열었을 때: 더 길게 기록한 쪽의 코스를 이어받습니다.
     (예전에는 뒤에 있던 탭이 자기 짧은 코스로 덮어써서, 탭을 옮겨 다니면 코스가 사라졌습니다 — 2026-11-12 대표 산책에서 확인) */
  function adopt() {
    try {
      var cur = JSON.parse(lsGet(ROUTE) || 'null'); if (!cur || !Array.isArray(cur.pts)) return;
      var mine = T.pts.length ? T.pts[T.pts.length - 1][2] : 0, theirs = cur.pts.length ? cur.pts[cur.pts.length - 1][2] : 0;
      if (cur.pts.length > T.pts.length || theirs > mine) { T.pts = cur.pts; T.km = cur.km || 0; T.gap = cur.gap || 0; }
    } catch (e) {}
    adoptKm();
  }
  function onPos(p) {
    var c = p.coords, acc = c.accuracy || 999, pt = [c.latitude, c.longitude, p.timestamp || Date.now()];
    T.last = { acc: acc, at: Date.now() };
    if (acc > 60) { live(); return; }
    stillMark(pt);
    adopt();                      // 부정확한 위치는 버림(40→60m: 건물 사이·흐린 날 신호에서도 코스가 남도록)
    var prev = T.pts[T.pts.length - 1];
    if (!prev) { T.skip = 0; T.pts.push(pt); persist(); live(); return; }
    if (T.skip) { T.skip = 0; T.pts.push(pt); persist(); live(); return; }   /* 다른 브라우저에서 이어받은 직후의 첫 위치: 거리는 더하지 않고 점만 찍음 */
    var d = hav(prev, pt), dt = Math.max(1, (pt[2] - prev[2]) / 1000);
    if (d < Math.max(6, acc * 0.5)) { live(); return; }    // 제자리 흔들림
    if (d / dt > 12) { live(); return; }                   // 비정상 도약(시속 43km 초과)
    if (dt > 90) T.gap += dt;                              // 다른 앱을 쓰는 등으로 위치가 끊겼던 시간(초) — 그 구간은 직선으로 이어 계산
    T.km += d / 1000; T.pts.push(pt); persist(); live();
  }
  /* 한자리에 머문 지 1분쯤이면 「산책을 마치셨습니까?」를 물음(2026-11-29 대표 「종료 또는 계속하기 유도」) — 묻기만 하고 저절로 끝내지 않음.
     · 기준 자리(anchor)에서 20m 넘게 벗어나면 다시 셈. 위치를 받고 있을 때(최근 30초 안)만 물음 — 신호가 끊긴 것을 머문 것으로 보지 않음.
     · 「계속하기」를 누르면 다시 움직였다가 멈출 때까지 묻지 않음(같은 자리에 계속 있으면 10분 뒤 한 번 더). 외부 활동에는 묻지 않음 */
  var STILL_MS = 60000, STILL_AGAIN = 600000, STILL_M = 20;
  function stillMark(pt) {
    var n = Date.now();
    if (!T.anc || hav(T.anc.pt, pt) > STILL_M) { T.anc = { pt: pt, at: n }; T.stillOff = 0; stillHide(); }
  }
  function stillCheck() {
    try {
      if (!T.on || typeof S === 'undefined' || !S.walkActive || window.top !== window) return stillHide();
      var n = Date.now();
      if (!T.anc || !T.last || n - T.last.at > 30000 || T.last.acc > 60) return;
      if (n - T.anc.at < STILL_MS) return;
      if (T.stillOff && n - T.stillOff < STILL_AGAIN) return;
      stillShow();
    } catch (e) {}
  }
  function stillHide() { var el = document.getElementById('walkStill'); if (el) el.remove(); }
  function stillShow() {
    if (document.getElementById('walkStill')) return;
    var d = document.createElement('div'); d.id = 'walkStill'; d.setAttribute('role', 'alertdialog'); d.setAttribute('aria-label', '산책을 마치셨습니까?');
    d.style.cssText = 'position:fixed;left:12px;right:12px;bottom:calc(env(safe-area-inset-bottom,0px) + 96px);z-index:9000;max-width:480px;margin:0 auto;padding:16px;border-radius:20px;background:var(--u-surf,#FBF8F2);color:var(--u-ink,#1F1B16);border:1.5px solid var(--u-acc,#A8432F);box-shadow:0 12px 32px rgba(0,0,0,.18);display:flex;flex-direction:column;gap:12px;box-sizing:border-box';
    d.innerHTML = '<div style="display:flex;flex-direction:column;gap:4px"><b style="font-size:17px">산책을 마치셨습니까?</b><span style="font-size:14px;color:var(--u-ink2,#3B3B3F)">1분쯤 같은 자리에 머물러 계십니다.</span></div>'
      + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button type="button" data-wstill="go" style="min-height:48px;border-radius:14px;border:1.5px solid var(--u-hair2,#D8D0C0);background:transparent;color:var(--u-ink,#1F1B16);font-size:16px;font-weight:700">계속하기</button>'
      + '<button type="button" data-wstill="end" style="min-height:48px;border-radius:14px;border:0;background:var(--u-acc,#A8432F);color:var(--u-on,#fff);font-size:16px;font-weight:700">산책 종료</button></div>';
    document.body.appendChild(d);
    try { if (navigator.vibrate) navigator.vibrate(120); } catch (e) {}
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-wstill]'); if (!b) return;
    var a = b.getAttribute('data-wstill'); stillHide(); T.stillOff = Date.now();
    if (a !== 'end') return;
    var btn = document.querySelector('[data-act="walk-stop"]');
    if (btn) btn.click(); else location.href = location.pathname + '?walk=end';   /* 산책 화면이 아니면 그 화면을 열어 종료(아래 띠 「산책 종료」와 같은 길) */
  });
  setInterval(stillCheck, 5000);
  function onErr(e) { T.err = e && e.code; if (e && e.code === 1) { stopWatch(); toast('위치를 허용하지 않아 시간 기준으로 기록합니다. 위치는 기기 설정에서 켤 수 있습니다'); } live(); }
  /* 앱(아이폰 · 안드로이드)에서는 산책 중 다른 앱으로 옮겨도 위치를 받는다(2026-11-25 대표 지시 — 앱 1.1 부터, 부품 BackgroundGeolocation).
     산책 중에만 켜고 끝내면 바로 끈다. 위치 · 경로는 지금처럼 이 기기에만. 안드로이드는 알림줄에 「산책 기록 중」이 보인다. 웹은 예전 그대로 */
  /* 뒤에서 이어 기록하기는 처리방침 12월 16일판(제9조 앱 권한 표, 11월 26일 보완)부터(2026-11-26 대표 「개편 전에 앱을 받는 사람이 있다」).
     그 전에는 앱에서도 웹처럼 화면을 켜 두는 방식으로 기록하고, 날짜를 안내합니다. 시험 계정(datasmith-early.js)은 먼저. */
  var BG_FROM = '2026-12-16';
  function kday() { return new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); }
  function bgOpen() { return kday() >= BG_FROM || !!(window.DS_EARLY && DS_EARLY.on()); }
  function BGP() { try { var C = window.Capacitor; return C && C.isNativePlatform && C.isNativePlatform() && C.Plugins && C.Plugins.BackgroundGeolocation || null; } catch (e) { return null; } }
  function BG() { return !T.nobg && bgOpen() && BGP() || null; }
  function bgSoon() { return !!BGP() && !bgOpen(); }   /* 앱인데 아직 날짜 전 */
  var BG_SOON = '2026년 12월 16일부터는 허용하시면 다른 앱으로 옮기거나 화면이 꺼져도 코스를 이어서 기록합니다(개인정보 처리방침 개정).';
  setTimeout(function () {
    try {
      if (!BGP() || !window.DS_EARLY || kday() >= BG_FROM) return;   /* 이 기기에 기억된 값이 있어도 열 때마다 다시 확인(다른 계정으로 로그인한 경우) */
      var C = window.DATASMITH_CONFIG || {}, c = window.__dsGateSb || (window.supabase && window.supabase.createClient && C.supabaseUrl ? (window.__dsGateSb = window.supabase.createClient(C.supabaseUrl.replace(/\/$/, ''), C.supabaseAnonKey)) : null);
      if (c) DS_EARLY.check(c);
    } catch (e) {}
  }, 2500);
  window.DS_WALK_BG = function () { return !!BG(); };
  window.DS_WALK_BG_SOON = function () { return bgSoon(); };
  function stopWatch() {
    if (T.bid != null) { var bg = BG(), id = T.bid; T.bid = null; try { if (bg && id !== 'pending') bg.removeWatcher({ id: id }); } catch (e) {} T.id = null; }
    if (T.id != null) { try { navigator.geolocation.clearWatch(T.id); } catch (e) {} T.id = null; } T.on = false; releaseWake();
  }
  function wake() { try { if (navigator.wakeLock) navigator.wakeLock.request('screen').then(function (l) { T.wake = l; }).catch(function () {}); } catch (e) {} }
  function releaseWake() { try { if (T.wake) T.wake.release(); } catch (e) {} T.wake = null; }
  /* 산책 앱으로 돌아오면: 멈췄을 수 있는 위치 추적을 다시 켜고 바로 한 번 읽어서 끊긴 구간을 이어 붙임(웹은 다른 앱을 쓰는 동안 위치를 못 읽습니다) */
  function resume() {
    if (typeof S === 'undefined' || !S.walkActive || !S.walkActive.gps || !supported()) return;
    adopt();
    if (T.bid != null) { live(); return; }   /* 앱에서는 뒤에서도 받고 있으므로 다시 켜지 않음 */
    stopWatch(); watch();
    try { navigator.geolocation.getCurrentPosition(onPos, function () {}, { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 }); } catch (e) {}
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { if (T.on) wake(); resume(); } });
  window.addEventListener('pageshow', function () { resume(); });
  function watch() {
    if (!supported() || T.id != null) return;
    T.on = true; wake();
    var bg = BG();
    if (bg) {
      T.id = 'bg'; T.bid = 'pending';
      var cb = function (loc, err) {
        if (err) { if (err.code === 'NOT_AUTHORIZED') onErr({ code: 1 }); return; }
        if (!loc) return;
        onPos({ coords: { latitude: loc.latitude, longitude: loc.longitude, accuracy: loc.accuracy }, timestamp: loc.time || Date.now() });
      };
      /* 앱의 기본 연결은 「콜백 방식」 함수에서 약속(Promise)이 아니라 번호를 바로 돌려준다 — 예전처럼 .then 을 붙이면 오류로 멈춰
         첫 「산책 시작」이 화면에 안 나타나고 두 번 눌러야 했다(2026-11-25 대표 「왜 두 번 눌러야 시작돼」) */
      var gotId = function (id) { if (T.bid === 'pending') T.bid = id; else { try { bg.removeWatcher({ id: id }); } catch (e) {} } };
      var fallback = function () { T.nobg = true; T.bid = null; T.id = null; T.on = false; watch(); };
      try {
        var r = bg.addWatcher({ backgroundTitle: '가록 · 산책 기록 중', backgroundMessage: '산책을 마치면 위치를 더 읽지 않습니다', requestPermissions: true, stale: false, distanceFilter: 5 }, cb);
        if (r && typeof r.then === 'function') r.then(gotId, fallback); else if (r != null) gotId(r); else fallback();
      } catch (e) { fallback(); }
      return;
    }
    T.id = navigator.geolocation.watchPosition(onPos, onErr, { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 });
  }
  function live() {
    var el = document.getElementById('walkGpsLive'); if (el) el.innerHTML = liveInner();
  }
  function liveInner() {
    if (!T.on) return '';
    var q = !T.last ? '위치를 찾는 중…' : (T.last.acc <= 20 ? '신호 좋음' : T.last.acc <= 40 ? '신호 보통' : '신호 약함');
    return '<b>' + T.km.toFixed(2) + 'km</b> 이동 · 위치 ' + q + (T.gap >= 60 ? ' · 위치가 끊긴 시간 ' + Math.round(T.gap / 60) + '분' : '') + '<br><span style="display:block;margin-top:8px;padding:10px 12px;border-radius:10px;background:var(--u-soft,rgba(127,209,185,.12));color:var(--u-ink,inherit);font-size:13px;font-weight:600;line-height:1.6">' + ((typeof S !== 'undefined' && S.actActive && S.actActive.gps && !S.walkActive) ? '다녀오는 동안에는' : '산책하는 동안에는') + (T.bid != null ? ' 아이에게 집중하시길 바랍니다.' : ' 이 화면을 켜 두시길 바랍니다.') + '<span style="display:block;font-weight:400;font-size:12px;color:var(--u-mid,inherit);margin-top:2px">' + (T.bid != null ? '화면을 꺼도 코스는 이어서 기록됩니다.' : '다른 앱으로 옮기면 그동안의 코스는 빠집니다.' + (bgSoon() ? ' 12월 16일부터는 허용하시면 이어서 기록합니다.' : '')) + '</span></span>';
  }
  function liveHtml() { return T.on ? '<div class="tiny muted" id="walkGpsLive" style="margin-top:4px">' + liveInner() + '</div>' : ''; }

  /* 시작 전 안내 */
  function ask(go, what) {
    var W0 = what || '산책';
    if (!supported()) { go(); return; }
    var OUT = W0 !== '산책', p = OUT ? '' : pref();   /* 외부 활동은 산책 설정과 따로, 매번 물음 */
    if (p === 'on') { go(true); return; }
    if (p === 'off') { go(false); return; }
    openModal('<div class="m-head"><div><h3>' + W0 + ' 위치 기록</h3><div class="s">걸은 거리와 경로를 위치(GPS)로 정확하게 기록할 수 있습니다</div></div></div>' +
      '<div class="m-body"><div class="alert" style="margin:0 0 12px"><span class="ai">i</span><div>' + (OUT ? '위치는 <b>' + W0 + ' 중에만</b> 읽고, 이동 경로와 코스 그림은 <b>이 기기에만 저장</b>됩니다. 서버나 지도 서비스로 보내지 않고, 계정에는 시간만 남습니다. 코스 그림은 지도 없이 이동선만 그립니다.</div></div>' : '') + (OUT ? '' : '위치는 <b>' + W0 + ' 중에만</b> 읽고, 이동 경로 좌표는 <b>이 기기에만 저장</b>됩니다. 서버로 보내지 않고, 계정에는 거리·시간과 완성된 코스 이미지(나만 볼 수 있습니다)만 남습니다. 산책을 마치면 코스 그림을 만들려고 OpenStreetMap 지도 조각을 내려받아요(정확한 위치·경로는 보내지 않습니다). 다음에 브라우저의 위치 허용 창이 한 번 더 나올 수 있습니다.</div></div>') +
      '<div class="tiny muted" style="line-height:1.7">' + (BG() ? '· ' + W0 + ' 중에는 다른 앱으로 옮기거나 화면이 꺼져도 위치를 받아 코스를 이어서 기록합니다. 마치면 위치를 더 읽지 않습니다.' + (/android/i.test(navigator.userAgent) ? ' 그동안 알림줄에 「가록 · 산책 기록 중」이 보입니다.' : '') + '<br>' : '· 화면이 꺼지거나 다른 앱으로 이동하면 기록이 끊길 수 있어, ' + W0 + ' 중에는 화면을 켜 두도록 요청합니다 (지원 기기).<br>' + (bgSoon() ? '· ' + BG_SOON + '<br>' : '')) + '· 건물 안·터널 등 신호가 약한 곳은 거리가 정확하지 않을 수 있습니다.<br>· 이동하면서 휴대폰을 보는 것은 조심해 주시길 바랍니다.</div>' +
      '<div class="tiny muted" style="margin-top:12px;line-height:1.7">· 「다음」을 누르면 기기의 위치 허용 창이 나옵니다. 허용하지 않아도 ' + W0 + ' 시간은 기록되고, 위치는 나중에 기기 설정에서 켤 수 있습니다.</div></div>' +
      '<div class="m-foot" data-wg-lock="1"' + (OUT ? ' data-wg-out="1"' : '') + '><button class="btn btn-primary" style="flex:1" data-wg="yes">다음</button></div>');
    T.go = go;
  }
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-wg]'); if (!el) return;
    var a = el.dataset.wg;
    if (a === 'yes' || a === 'no') {
      /* 앱 심사 기준(애플 5.1.1(iv), 2026-11-27): 안내 뒤에는 늘 기기의 위치 허용 창으로 넘어갑니다 — 건너뛰기 · 닫기 단추 없음. 산책은 한 번 보면 다음부터 바로 시작(「위치 허용 설정 해제」로 다시 볼 수 있음) */
      if (a === 'yes' && !document.querySelector('[data-wg-out]')) lsSet(PREF, 'on');
      closeModal(); var go = T.go; T.go = null; if (go) go(a === 'yes');
    } else if (a === 'route') { showRoute(el.dataset.id); }
    else if (a === 'reset') { lsDel(PREF); toast('위치 허용 설정을 해제했습니다. 다음 산책부터 다시 물어보겠습니다'); var b2 = document.getElementById('wgResetBtn'); if (b2) b2.remove(); }
  });

  function start() { T.pts = []; T.km = 0; T.gap = 0; T.last = null; T.err = null; T.anc = null; T.stillOff = 0; stillHide(); persist(); watch(); }
  /* 앱을 다시 열었을 때 진행 중 산책이면 이어서 */
  function tick() {
    var A0 = (typeof S !== 'undefined') && (S.walkActive || (S.actActive && S.actActive.gps ? S.actActive : null));   /* 외부 활동도 위치로 시작했으면 이어서(2026-11-23) */
    if (!A0 || T.on || !(pref() === 'on' || A0.gps) || !supported()) return;   // 이번 산책을 위치로 시작했다면 설정과 상관없이 이어서
    var cur = null; try { cur = JSON.parse(lsGet(ROUTE) || 'null'); } catch (e) {}
    if (cur && Array.isArray(cur.pts)) { T.pts = cur.pts; T.km = cur.km || 0; T.gap = cur.gap || 0; } else { T.pts = []; T.km = 0; T.gap = 0; }
    adoptKm();
    watch();
  }
  function simplify(pts, max) {
    if (pts.length <= max) return pts;
    var step = pts.length / max, out = [];
    for (var i = 0; i < max; i++) out.push(pts[Math.floor(i * step)]);
    out.push(pts[pts.length - 1]); return out;
  }
  function finish(wantStored) {
    var was = T.on; stopWatch(); T.anc = null; T.stillOff = 0; stillHide();
    if (!was && wantStored && !T.pts.length) {   // 앱이 중간에 닫혔다 다시 열려 추적이 멈춰 있어도, 저장해 둔 경로가 있으면 그걸로 마무리
      var cur = null; try { cur = JSON.parse(lsGet(ROUTE) || 'null'); } catch (e) {}
      if (cur && Array.isArray(cur.pts) && cur.pts.length >= 2) { T.pts = cur.pts; T.km = cur.km || 0; T.gap = cur.gap || 0; was = true; }
    }
    adoptKm();
    var km = T.km, pts = T.pts.slice(), gapMin = Math.round(T.gap / 60), shared = km > 0;
    T.pts = []; T.km = 0; T.gap = 0; lsDel(ROUTE);
    if (pts.length === 1) pts.push(pts[0].slice());   // 제자리에서 마쳐도 위치 한 점은 저장(0m 코스)
    T.skip = 0;
    return (was && pts.length >= 2) || (wantStored && shared) ? { km: +km.toFixed(2), pts: pts, gapMin: gapMin } : null;
  }
  function saveRoute(walkId, pts) {
    if (!walkId || !pts || pts.length < 2) return;
    lsSet(RK + walkId, JSON.stringify(simplify(pts, 500).map(function (p) { return [+p[0].toFixed(5), +p[1].toFixed(5)]; })));
  }
  function getPref() { var v = pref(); return v === 'on' || v === 'off' ? v : null; }
  function setPref(v) { if (v === 'on' || v === 'off') lsSet(PREF, v); }
  function hasRoute(id) { return !!lsGet(RK + id) || !!lsGet('ds.walkimg.' + id); }
  function dropRoute(id) { lsDel(RK + id); dropImg(id); cloudDel(id); }
  /* ---------- 코스 이미지(지도 위에 색칠한 산책 코스) ---------- */
  var IK = 'ds.walkimg.', IIDX = 'ds.walkimg.idx', IMAX = 30;
  function imgGet(id) { return lsGet(IK + id); }
  function hasImg(id) { return !!lsGet(IK + id); }
  function dropImg(id) {
    lsDel(IK + id);
    try { var ix = JSON.parse(lsGet(IIDX) || '[]').filter(function (x) { return x !== id; }); lsSet(IIDX, JSON.stringify(ix)); } catch (e) {}
  }
  function imgSave(id, url) {
    var ix = []; try { ix = JSON.parse(lsGet(IIDX) || '[]'); } catch (e) {}
    ix = ix.filter(function (x) { return x !== id; }); ix.push(id);
    while (ix.length > IMAX) lsDel(IK + ix.shift());      // 오래된 이미지부터 정리(최대 30장)
    lsSet(IIDX, JSON.stringify(ix));
    try { localStorage.setItem(IK + id, url); } catch (e) {
      var old = ix.shift(); if (old && old !== id) { lsDel(IK + old); try { localStorage.setItem(IK + id, url); } catch (e2) {} }
    }
    return hasImg(id);
  }
  function mx(lon, z) { return (lon + 180) / 360 * Math.pow(2, z) * 256; }
  function my(lat, z) { var r = lat * Math.PI / 180; return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * Math.pow(2, z) * 256; }
  /* 캔버스에 (지도 조각 +) 코스를 그려 JPEG 주소로 돌려줍니다. withMap=false 면 지도 없이 코스만 */
  function draw(pts, withMap, done) {
    var W = 480, H = 360, pad = 36, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    var g = cv.getContext('2d'); if (!g) { done(null); return; }
    var la = pts.map(function (p) { return p[0]; }), lo = pts.map(function (p) { return p[1]; });
    var minLa = Math.min.apply(null, la), maxLa = Math.max.apply(null, la), minLo = Math.min.apply(null, lo), maxLo = Math.max.apply(null, lo);
    var z = 17;
    while (z > 12) { var w = mx(maxLo, z) - mx(minLo, z), h = my(minLa, z) - my(maxLa, z); if (w <= W - 2 * pad && h <= H - 2 * pad) break; z--; }
    var cx = (mx(minLo, z) + mx(maxLo, z)) / 2, cy = (my(minLa, z) + my(maxLa, z)) / 2, x0 = cx - W / 2, y0 = cy - H / 2;
    var xy = pts.map(function (p) { return [mx(p[1], z) - x0, my(p[0], z) - y0]; });
    function paint(mapOk) {
      if (!mapOk) { g.fillStyle = '#EEF1EE'; g.fillRect(0, 0, W, H); }
      g.lineCap = 'round'; g.lineJoin = 'round';
      g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 9; g.beginPath(); xy.forEach(function (p, i) { i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); }); g.stroke();
      for (var i = 1; i < xy.length; i++) {                              // 출발(초록) → 도착(주황) 색 변화
        g.strokeStyle = 'hsl(' + Math.round(140 - 110 * i / (xy.length - 1)) + ',78%,44%)'; g.lineWidth = 5.5;
        g.beginPath(); g.moveTo(xy[i - 1][0], xy[i - 1][1]); g.lineTo(xy[i][0], xy[i][1]); g.stroke();
      }
      function dot(p, fill) { g.beginPath(); g.arc(p[0], p[1], 8, 0, 6.2832); g.fillStyle = '#fff'; g.fill(); g.beginPath(); g.arc(p[0], p[1], 5, 0, 6.2832); g.fillStyle = fill; g.fill(); }
      dot(xy[0], '#1E9E55'); dot(xy[xy.length - 1], '#E8731E');
      if (mapOk) { var t = '© OpenStreetMap contributors'; g.font = '10px sans-serif'; var tw = g.measureText(t).width + 8; g.fillStyle = 'rgba(255,255,255,.8)'; g.fillRect(W - tw, H - 14, tw, 14); g.fillStyle = '#333'; g.fillText(t, W - tw + 4, H - 4); }
      var out = null; try { out = cv.toDataURL('image/jpeg', 0.78); } catch (e) { out = null; }
      done(out);
    }
    if (!withMap) { paint(false); return; }
    var tx0 = Math.floor(x0 / 256), tx1 = Math.floor((x0 + W) / 256), ty0 = Math.floor(y0 / 256), ty1 = Math.floor((y0 + H) / 256), n = Math.pow(2, z), need = 0, got = 0, okc = 0, fin = false;
    if ((tx1 - tx0 + 1) * (ty1 - ty0 + 1) > 16) { paint(false); return; }
    g.fillStyle = '#EEF1EE'; g.fillRect(0, 0, W, H);
    function end() { if (fin) return; fin = true; paint(okc === need && need > 0); }
    var tm = setTimeout(function () { if (!fin) { fin = true; draw(pts, false, done); } }, 7000);
    for (var tx = tx0; tx <= tx1; tx++) for (var ty = ty0; ty <= ty1; ty++) (function (tx, ty) {
      if (ty < 0 || ty >= n) return; need++;
      var im = new Image(); im.crossOrigin = 'anonymous';
      im.onload = function () { try { g.drawImage(im, tx * 256 - x0, ty * 256 - y0); okc++; } catch (e) {} if (++got === need) { clearTimeout(tm); end(); } };
      im.onerror = function () { if (++got === need) { clearTimeout(tm); end(); } };
      im.src = 'https://tile.openstreetmap.org/' + z + '/' + (((tx % n) + n) % n) + '/' + ty + '.png';
    })(tx, ty);
    if (!need) { clearTimeout(tm); paint(false); }
  }
  /* 산책을 마친 뒤 한 번 호출: 만들어지면 이 기기에 저장하고 cb(true) */
  /* opts.local: 지도 조각을 받지 않고(바깥으로 보내는 것 없음) 이동선만 그려 이 기기에만 둠 — 외부 활동 코스(2026-11-23, 처리방침에 「외부 활동 코스」를 더하기 전까지) */
  function makeImage(id, pts, cb, opts) {
    if (!id || !pts || pts.length < 2) { if (cb) cb(false); return; }
    var local = !!(opts && opts.local);
    var tryDraw = function (withMap) {
      draw(pts, withMap, function (url) {
        if (!url) { if (withMap) { tryDraw(false); return; } if (cb) cb(false); return; }
        var ok = imgSave(id, url); if (!local) cloudUp(id, url); if (cb) cb(ok);
      });
    };
    tryDraw(!local);
  }
  function exportImages() {
    var out = {}; allWalkIds().forEach(function (id) { var v = lsGet(IK + id); if (v) out[id] = v; }); return out;
  }
  function importImages(obj) {
    var n = 0; if (!obj || typeof obj !== 'object') return 0;
    Object.keys(obj).forEach(function (id) { var v = obj[id]; if (typeof v === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(v) && v.length < 400000 && imgSave(String(id).slice(0, 80), v)) n++; });
    return n;
  }
  /* 백업 파일에 경로 함께 담기/복원: 이 기기에 저장된 경로를 파일(walkRoutes)로 내보내고, 불러올 때 다시 이 기기에 저장 */
  function allWalkIds() {
    var ids = [], add = function (l) { (l || []).forEach(function (w) { if (w && w.id) ids.push(w.id); }); };
    if (window.S) { add(S.walks); Object.keys(S.store || {}).forEach(function (k) { add(S.store[k] && S.store[k].walks); }); }
    return ids;
  }
  function exportRoutes() {
    var out = {}; allWalkIds().forEach(function (id) { var v = lsGet(RK + id); if (v) { try { out[id] = JSON.parse(v); } catch (e) {} } });
    return out;
  }
  function importRoutes(obj) {
    var n = 0; if (!obj || typeof obj !== 'object') return 0;
    Object.keys(obj).forEach(function (id) {
      var pts = obj[id];
      if (!Array.isArray(pts) || pts.length < 2 || pts.length > 2000) return;
      var ok = pts.every(function (p) { return Array.isArray(p) && isFinite(p[0]) && isFinite(p[1]); });
      if (ok) { lsSet(RK + String(id).slice(0, 80), JSON.stringify(pts.map(function (p) { return [+p[0], +p[1]]; }))); n++; }
    });
    return n;
  }

  function showRoute(id) {
    var pts = null; try { pts = JSON.parse(lsGet(RK + id) || 'null'); } catch (e) {}
    var w = (S.walks || []).filter(function (x) { return x.id === id; })[0] || (S.acts || []).filter(function (x) { return x.id === id; })[0] || {};
    var im = imgGet(id);
    if (im) {
      openModal('<div class="m-head"><div><h3>산책 코스</h3><div class="s">' + (w.distanceKm || 0) + 'km · ' + (w.durationMin || 0) + '분 · 이 기기에 저장된 이미지입니다</div></div><button class="icon-btn x" data-act="close-modal">✕</button></div>' +
        '<div class="m-body"><img src="' + im + '" alt="산책 코스 이미지" style="width:100%;border-radius:12px;display:block"><div class="tiny muted" style="margin-top:8px">초록(출발) → 주황(도착) 순서로 색이 바뀝니다. 이미지는 이 기기에만 저장되고 백업 파일에는 함께 담깁니다.</div></div>' +
        '<div class="m-foot"><a class="btn btn-line" download="walk-course.jpg" href="' + im + '">이미지 저장</a><button class="btn btn-line" data-act="close-modal">닫기</button></div>');
      return;
    }
    if (!pts || pts.length < 2) { toast('이 기기에 저장된 경로가 없습니다'); return; }
    var la = pts.map(function (p) { return p[0]; }), lo = pts.map(function (p) { return p[1]; });
    var minLa = Math.min.apply(null, la), maxLa = Math.max.apply(null, la), minLo = Math.min.apply(null, lo), maxLo = Math.max.apply(null, lo);
    var k = Math.cos(((minLa + maxLa) / 2) * Math.PI / 180), W = 320, H = 260, pad = 22;
    var sx = (maxLo - minLo) * k || 1e-5, sy = (maxLa - minLa) || 1e-5, sc = Math.min((W - 2 * pad) / sx, (H - 2 * pad) / sy);
    var ox = (W - sx * sc) / 2, oy = (H - sy * sc) / 2;
    var xy = pts.map(function (p) { return [(ox + (p[1] - minLo) * k * sc).toFixed(1), (H - oy - (p[0] - minLa) * sc).toFixed(1)]; });
    var path = xy.map(function (p) { return p.join(','); }).join(' ');
    var a = xy[0], b = xy[xy.length - 1];
    openModal('<div class="m-head"><div><h3>산책 경로</h3><div class="s">' + (w.distanceKm || 0) + 'km · ' + (w.durationMin || 0) + '분 · 이 기기에만 저장된 경로입니다</div></div><button class="icon-btn x" data-act="close-modal">✕</button></div>' +
      '<div class="m-body"><svg viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;border-radius:12px;background:var(--bg-2,#eef1ee)"><polyline points="' + path + '" fill="none" stroke="var(--accent,#2f6f4f)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<circle cx="' + a[0] + '" cy="' + a[1] + '" r="6" fill="#fff" stroke="var(--accent,#2f6f4f)" stroke-width="3"/><circle cx="' + b[0] + '" cy="' + b[1] + '" r="6" fill="var(--accent,#2f6f4f)" stroke="#fff" stroke-width="2"/></svg>' +
      '<div class="tiny muted" style="margin-top:8px">○ 출발 · ● 도착. 지도 없이 이동선만 그립니다. 기기를 바꾸거나 브라우저 데이터를 지우면 경로는 사라지고 거리·시간은 남습니다.</div></div>' +
      '<div class="m-foot"><button class="btn btn-line" data-act="close-modal">닫기</button></div>');
  }

  /* 산책 목록·수정 창에서 코스를 쉽게 찾도록: 작은 이미지(눌러서 크게) / 없을 때 안내 */
  function thumb(id) {
    var im = imgGet(id);
    if (!im) {   /* 다른 보호자가 함께 보기로 켜 둔 코스 그림(이 기기에 저장하지 않음) — 줄을 누르면 크게 봅니다 */
      var sm = sharedMem[id]; if (!sm) return '';
      return '<div style="margin-top:8px;width:132px"><img src="' + sm + '" alt="함께 보는 산책 코스" style="display:block;width:100%;height:auto;border:1px solid var(--line);border-radius:10px"><div class="tiny muted" style="margin-top:4px">함께 보는 코스</div></div>';
    }
    return '<button type="button" data-wg="route" data-id="' + id + '" aria-label="산책 코스 이미지 보기" style="display:block;margin-top:8px;padding:0;border:1px solid var(--line);border-radius:10px;overflow:hidden;background:none;cursor:pointer;width:132px"><img src="' + im + '" alt="산책 코스" style="display:block;width:100%;height:auto"></button>';
  }
  function courseHtml(id) {
    var im = imgGet(id), has = hasRoute(id);
    var head = '<div class="field" style="margin-top:12px"><label>산책 코스</label>';
    if (im) return head + '<button type="button" data-wg="route" data-id="' + id + '" style="display:block;padding:0;border:1px solid var(--line);border-radius:12px;overflow:hidden;background:none;width:100%;cursor:pointer"><img src="' + im + '" alt="산책 코스 이미지" style="display:block;width:100%;height:auto"></button><div class="tiny muted" style="margin-top:6px">눌러서 크게 보고 이미지로 저장할 수 있습니다. 코스 이미지는 내 계정에도 저장돼 다른 기기에서도 보입니다.</div></div>';
    if (has) return head + '<button type="button" class="chip" data-wg="route" data-id="' + id + '">코스 보기</button></div>';
    return head + '<div class="tiny muted">이 산책은 코스가 없습니다. 위치를 허용하지 않았거나, 위치가 한 번도 잡히지 않으면 코스가 만들어지지 않습니다. 위치를 허용하고 밖에서 걸으면 지도 위에 코스가 색으로 그려져 저장됩니다.</div></div>';
  }

  /* ---------- 코스 이미지 계정 저장(SQL 1071): 다른 기기에서도 보이도록 내 계정에 올리고, 이 기기에 없는 건 내려받습니다. 표가 없으면 조용히 이 기기에만 저장합니다. ---------- */
  var UPK = 'ds.walkimg.up', cloudDead = false;
  /* 「자동으로 함께 보기」(sql/1226, 2026-11-20 대표 지시): 내 계정 「함께 쓰기」에서 켜 두면 내 코스 그림이 모두 · 앞으로도 저절로 함께 보기. 끄는 곳은 그 한 곳뿐. */
  var AUTO = null, autoAt = 0;
  async function autoLoad() {
    if (!sbc() || Date.now() - autoAt < 30000) return AUTO; autoAt = Date.now();
    try { var r = await sbc().rpc('ds_share_auto_get'); if (!r.error && r.data) AUTO = r.data; } catch (e) {}
    return AUTO;
  }
  function autoOn() { if (!AUTO) return false; if (AUTO.pet_route) return true; var p = AUTO.people || {}; return Object.keys(p).some(function (k) { return p[k] && p[k].pet_route === true; }); }   /* 계정 설정이나 사람마다(sql/1234) 켠 것이 하나라도 있으면 */
  function goAuto() { toast('자동으로 함께 보는 중입니다. 사람마다 켜고 끄기는 내 계정 「함께 쓰기」에서 합니다'); setTimeout(function () { location.href = '/account.html#share'; }, 900); }
  function sbc() { return window.__dsGateSb || null; }
  async function uid() { try { var s = await sbc().auth.getSession(); return s && s.data && s.data.session ? s.data.session.user.id : null; } catch (e) { return null; } }
  function upList() { try { return JSON.parse(lsGet(UPK) || '[]'); } catch (e) { return []; } }
  function upMark(id) { var l = upList(); if (l.indexOf(id) < 0) { l.push(id); lsSet(UPK, JSON.stringify(l.slice(-400))); } }
  async function cloudUp(id, url) {
    if (cloudDead || !sbc() || !id || !url) return;
    try {
      var u = await uid(); if (!u) return; await autoLoad();
      var row = { user_id: u, walk_id: String(id).slice(0, 80), img: url, updated_at: new Date().toISOString() }; if (AUTO && AUTO.pet_route) row.shared = true;
      var r = await sbc().from('ds_walk_images').upsert(row);
      if (r && r.error) { if (/does not exist|Could not find|42P01|PGRST205/i.test(String(r.error.message || r.error.code))) cloudDead = true; return; }
      upMark(id);
    } catch (e) {}
  }
  async function cloudDel(id) {
    if (cloudDead || !sbc() || !id) return;
    try { var u = await uid(); if (u) await sbc().from('ds_walk_images').delete().eq('user_id', u).eq('walk_id', String(id)); } catch (e) {}
  }
  var pulling = false, asked = {};
  async function pull() {
    if (pulling || cloudDead || !sbc() || !window.S) return; pulling = true;
    try {
      var u = await uid(); if (!u) return;
      var ids = allWalkIds(), miss = ids.filter(function (x) { return !hasImg(x) && !asked[x]; }).slice(-30), got = 0;
      miss.forEach(function (x) { asked[x] = 1; });
      if (miss.length) {
        var r = await sbc().from('ds_walk_images').select('walk_id,img').eq('user_id', u).in('walk_id', miss);
        if (r.error) { if (/does not exist|Could not find|42P01|PGRST205/i.test(String(r.error.message || r.error.code))) cloudDead = true; return; }
        (r.data || []).forEach(function (row) {
          if (row && typeof row.img === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(row.img) && imgSave(row.walk_id, row.img)) { got++; upMark(row.walk_id); }
        });
      }
      /* 이 기기에만 있던 이미지는 한 번씩 올려 둬요(한 번에 최대 5장) */
      var up = upList(), n = 0;
      for (var i = 0; i < ids.length && n < 5; i++) { if (hasImg(ids[i]) && up.indexOf(ids[i]) < 0) { n++; await cloudUp(ids[i], imgGet(ids[i])); } }
      if (got && typeof render === 'function' && window.S && (S.route === 'activity' || S.route === 'today')) render();
    } catch (e) {} finally { pulling = false; }
  }
  setTimeout(pull, 5000); setTimeout(pull, 30000);
  window.addEventListener('focus', function () { setTimeout(pull, 800); });

  /* 산책 기록 줄을 누르면 아래에서 코스 이미지가 올라와요(기록·수정·삭제 버튼을 누른 경우는 제외) */
  /* 코스 그림 함께 보기(SQL 1136, 2026-11-13 대표 지시): 산책을 기록한 사람이 산책마다 직접 켠 경우에만, 같은 아이를 함께 돌보는 보호자가 그 코스 그림을 볼 수 있습니다.
     · 받아 본 그림은 이 기기에 저장하지 않습니다(상대가 끄면 다시 보이지 않게). 서버 준비 전이면 단추 자체를 보여 주지 않습니다. */
  var sharedMem = {}, shareDead = false;
  async function shareState(id) {   /* 내 그림의 함께 보기 상태: true | false | null(내 계정에 없거나 서버 준비 전) */
    if (shareDead || cloudDead || !sbc()) return null;
    try {
      var u = await uid(); if (!u) return null;
      var r = await sbc().from('ds_walk_images').select('shared').eq('user_id', u).eq('walk_id', String(id)).limit(1);
      if (r.error) { shareDead = true; return null; }
      return r.data && r.data[0] ? !!r.data[0].shared : null;
    } catch (e) { return null; }
  }
  async function shareSet(id, on) {
    try {
      var u = await uid(); if (!u) return false;
      var r = await sbc().from('ds_walk_images').update({ shared: !!on, updated_at: new Date().toISOString() }).eq('user_id', u).eq('walk_id', String(id)).select('walk_id');
      return !(r.error) && !!(r.data && r.data.length);
    } catch (e) { return false; }
  }
  function shareBtn(on) { return '<button class="btn btn-sm ' + (on ? 'btn-primary' : 'btn-line') + '" data-wshare="' + (on ? '0' : '1') + '" aria-pressed="' + on + '">' + (on ? (autoOn() ? '자동으로 함께 보는 중 · 끄기는 함께 쓰기에서' : '공동 보호자와 함께 보는 중 · 끄기') : '공동 보호자와 이 코스 함께 보기') + '</button>'; }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-wshare]'); if (!b) return;
    var box = document.getElementById('wgShare'), id = box && box.getAttribute('data-id'), on = b.getAttribute('data-wshare') === '1'; if (!id) return;
    if (!on && autoOn()) return goAuto();
    b.disabled = true;
    shareSet(id, on).then(function (ok) {
      if (!ok) { b.disabled = false; toast('바꾸지 못했습니다. 잠시 뒤 다시 시도해 주시길 바랍니다'); return; }
      box.innerHTML = shareBtn(on) + '<div class="tiny muted" style="margin-top:6px">' + (on ? (autoOn() ? '내 계정 「함께 쓰기」에서 자동으로 함께 보기를 켜 두었습니다. 누구에게 보일지는 사람마다 그곳에서 정합니다.' : '이 아이를 함께 돌보는 보호자가 이 산책의 코스 그림을 볼 수 있습니다. 언제든 끌 수 있습니다.') : '이제 나만 볼 수 있습니다.') + '</div>';
      shareMap[id] = on; paintRows();
      toast(on ? '이 코스를 공동 보호자와 함께 봅니다' : '함께 보기를 껐습니다');
    });
  });

  /* 목록에서 바로 켜고 끄기(2026-11-19 대표 지시): 내가 기록한 산책의 코스 그림마다 「함께 보기」 단추. 켠 그림은 같은 아이를 함께 돌보는 보호자의 목록에도 보입니다. */
  var shareMap = {}, syncing = false, syncAt = 0;
  function rowLabel(on) { return on ? (autoOn() ? '자동으로 함께 보는 중' : '함께 보는 중 · 끄기') : '함께 보기 켜기'; }
  function rowShare(id) {
    if (shareDead || cloudDead || !hasImg(id) || upList().indexOf(id) < 0) return '';
    var on = !!shareMap[id];
    return '<button type="button" class="wk-btn share' + (on ? ' on' : '') + '" data-wshare-row="' + String(id).replace(/[^\w.-]/g, '') + '" aria-pressed="' + on + '" title="같은 아이를 함께 돌보는 보호자에게 이 코스 그림을 보여 줍니다" data-ds-new="2026-11-19">' + rowLabel(on) + '</button>';
  }
  function paintRows() {
    [].forEach.call(document.querySelectorAll('[data-wshare-row]'), function (b) { var on = !!shareMap[b.getAttribute('data-wshare-row')]; b.textContent = rowLabel(on); b.setAttribute('aria-pressed', String(on)); b.classList.toggle('on', on); });
  }
  async function shareSync(force) {
    if (syncing || shareDead || cloudDead || !sbc() || !window.S) return;
    if (!force && Date.now() - syncAt < 20000) return;
    syncing = true; syncAt = Date.now();
    try {
      var u = await uid(); if (!u) return;
      await autoLoad();
      var ids = allWalkIds().slice(-60), mine = ids.filter(hasImg), others = ids.filter(function (x) { return !hasImg(x); }), got = 0;
      if (mine.length) {
        var r = await sbc().from('ds_walk_images').select('walk_id,shared').eq('user_id', u).in('walk_id', mine);
        if (r.error) { shareDead = true; return; }
        (r.data || []).forEach(function (row) { shareMap[row.walk_id] = !!row.shared; });
        paintRows();
      }
      if (others.length) {
        var sr = await sbc().rpc('ds_walk_images_shared', { p_walk_ids: others.map(String) });
        if (sr.error) { shareDead = true; return; }
        var seen = {};
        (sr.data || []).forEach(function (row) {
          if (row && typeof row.img === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(row.img)) { seen[row.walk_id] = 1; if (sharedMem[row.walk_id] !== row.img) { sharedMem[row.walk_id] = row.img; got++; } }
        });
        others.forEach(function (x) { if (sharedMem[x] && !seen[x]) { delete sharedMem[x]; got++; } });   /* 상대가 끄면 다시 보이지 않게 */
      }
      if (got && typeof render === 'function' && (S.route === 'activity' || S.route === 'today')) render();
    } catch (e) {} finally { syncing = false; }
  }
  setTimeout(function () { shareSync(true); }, 2500); setTimeout(function () { shareSync(true); }, 9000);
  window.addEventListener('focus', function () { setTimeout(shareSync, 1200); });
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-wshare-row]'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    var id = b.getAttribute('data-wshare-row'), on = !shareMap[id]; if (!on && autoOn()) return goAuto(); b.disabled = true;
    shareSet(id, on).then(function (ok) {
      b.disabled = false;
      if (!ok) { toast('바꾸지 못했습니다. 잠시 뒤 다시 시도해 주시길 바랍니다'); return; }
      shareMap[id] = on; paintRows();
      toast(on ? '이 코스를 공동 보호자와 함께 봅니다' : '함께 보기를 껐습니다');
    });
  }, true);

  function courseSheet(id) {
    var w = (S.walks || []).filter(function (x) { return x.id === id; })[0] || (S.acts || []).filter(function (x) { return x.id === id; })[0] || {};
    var mine = !!imgGet(id), im = imgGet(id) || sharedMem[id] || '', d = w.start ? new Date(w.start) : null;
    var ttl = (d ? (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' : '') + (w.place || '산책') + ' 코스';
    if (!im) {
      if (lsGet(RK + id)) { showRoute(id); return; }
      if (!w.gps) { toast('코스가 없습니다 — 위치를 허용하지 않았거나 위치가 잡히지 않은 산책입니다'); return; }
      /* 코스 그림은 「기록한 사람의 계정」에만 저장됩니다. 한 번 찾아보고, 없으면 왜 안 보이는지 바로 알려 줍니다(2026-11-13 대표 지시: 「불러오는 중」만으로는 이유를 알 수 없음) */
      var NONE = '이 산책의 코스 그림은 이 계정에 없습니다. 다른 보호자가 기록한 산책은 그분이 코스 화면에서 「공동 보호자와 이 코스 함께 보기」를 켜면 여기서도 보입니다(거리와 시간은 지금도 함께 보입니다). 내가 기록한 산책이라면 기록한 기기에서 Pet을 한 번 열면 여기서도 보입니다.';
      if (asked[id] && !pulling) { toast(NONE); return; }
      toast('코스 그림을 찾는 중입니다');
      asked[id] = 1;
      (async function () {
        try {
          var u = await uid();
          if (u && sbc() && !cloudDead) {
            var r = await sbc().from('ds_walk_images').select('walk_id,img').eq('user_id', u).eq('walk_id', String(id)).limit(1);
            var row = r && !r.error && r.data && r.data[0];
            if (row && typeof row.img === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(row.img) && imgSave(row.walk_id, row.img)) { upMark(row.walk_id); courseSheet(id); return; }
            /* 내 계정에 없으면: 다른 보호자가 함께 보기로 켜 둔 그림인지 확인합니다 */
            if (!shareDead) {
              var sr = await sbc().rpc('ds_walk_images_shared', { p_walk_ids: [String(id)] });
              if (sr.error) shareDead = true;
              var srow = !sr.error && sr.data && sr.data[0];
              if (srow && typeof srow.img === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(srow.img)) { sharedMem[id] = srow.img; delete asked[id]; courseSheet(id); return; }
            }
          }
        } catch (e) {}
        toast(NONE);
      })();
      return;
    }
    openSheet('<div class="sheet-grab"></div><div class="sheet-head"><div class="t">' + String(ttl).replace(/[<>&]/g, '') + '</div><button class="icon-btn" style="margin-left:auto" data-act="close-sheet">✕</button></div>' +
      '<div class="sheet-body" style="padding-bottom:18px"><img src="' + im + '" alt="산책 코스 이미지" style="width:100%;border-radius:12px;display:block">' +
      '<div class="tiny muted" style="margin-top:8px">' + (w.distanceKm || 0) + 'km · ' + (w.durationMin || 0) + '분 · 초록(출발) → 주황(도착), 지도 위 색칠한 선이 걸어간 길입니다.</div>' +
      (mine ? '<div id="wgShare" data-id="' + String(id).replace(/[^\w.-]/g, '') + '" data-ds-new="2026-11-13" style="margin-top:12px"></div>' : '<div class="tiny" style="margin-top:8px;font-weight:600">다른 보호자가 함께 보기로 켜 둔 코스입니다. 이 기기에는 저장되지 않습니다.</div>') +
      '<div class="row" style="gap:8px;margin-top:10px">' + (mine ? '<a class="btn btn-line btn-sm" download="walk-course.jpg" href="' + im + '">이미지 저장</a>' : '') + '<button class="btn btn-line btn-sm" data-act="close-sheet">닫기</button></div></div>');
    if (mine) shareState(id).then(function (on) { var box = document.getElementById('wgShare'); if (!box || on === null) return; box.innerHTML = shareBtn(on) + '<div class="tiny muted" style="margin-top:6px">' + (on ? (autoOn() ? '내 계정 「함께 쓰기」에서 자동으로 함께 보기를 켜 두었습니다. 누구에게 보일지는 사람마다 그곳에서 정합니다.' : '이 아이를 함께 돌보는 보호자가 이 산책의 코스 그림을 볼 수 있습니다. 언제든 끌 수 있습니다.') : '켜면 이 아이를 함께 돌보는 보호자도 이 산책의 코스 그림(지도 위 걸어간 길)을 볼 수 있습니다.') + '</div>'; });
  }
  document.addEventListener('click', function (e) {
    var row = e.target.closest && e.target.closest('[data-wrow]'); if (!row) return;
    if (e.target.closest('button,a,input,select,textarea,label,[data-act],[data-wg],[data-wm]')) return;
    courseSheet(row.getAttribute('data-wrow'));
  });

  window.WalkGps = { _still: function (ms) { if (T.anc) T.anc.at -= ms; stillCheck(); }, rowShare: rowShare, shareSync: shareSync, ask: ask, start: start, finish: finish, saveRoute: saveRoute, hasRoute: hasRoute, dropRoute: dropRoute, makeImage: makeImage, pull: pull, thumb: thumb, courseHtml: courseHtml, exportImages: exportImages, importImages: importImages, getPref: getPref, setPref: setPref, exportRoutes: exportRoutes, importRoutes: importRoutes, tick: tick, liveHtml: liveHtml, supported: supported, pref: pref };
})();
