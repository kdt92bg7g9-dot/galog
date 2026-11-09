/* Pet · 산책 위치 기록 (거리 계산 · 경로 그림)
   - 이용자가 허용한 경우에만 산책 중 위치를 읽습니다(브라우저 허용 창 + 앱 안내).
   - 위치·경로는 이 기기의 저장소에만 보관되며 서버·외부 서비스로 전송되지 않습니다(지도 서비스 호출 없음).
   - 계정에는 거리·시간만 저장됩니다(기존 산책 기록과 동일). */
(function () {
  var PREF = 'ds.walkgps.pref', ROUTE = 'ds.walkgps.cur', RK = 'ds.walkroute.';
  var T = { id: null, pts: [], km: 0, wake: null, on: false, last: null };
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
  function persist() { lsSet(ROUTE, JSON.stringify({ pts: T.pts, km: T.km })); }
  function onPos(p) {
    var c = p.coords, acc = c.accuracy || 999, pt = [c.latitude, c.longitude, p.timestamp || Date.now()];
    T.last = { acc: acc, at: Date.now() };
    if (acc > 40) { live(); return; }                      // 부정확한 위치는 버림
    var prev = T.pts[T.pts.length - 1];
    if (!prev) { T.pts.push(pt); persist(); live(); return; }
    var d = hav(prev, pt), dt = Math.max(1, (pt[2] - prev[2]) / 1000);
    if (d < Math.max(6, acc * 0.5)) { live(); return; }    // 제자리 흔들림
    if (d / dt > 12) { live(); return; }                   // 비정상 도약(시속 43km 초과)
    T.km += d / 1000; T.pts.push(pt); persist(); live();
  }
  function onErr(e) { T.err = e && e.code; if (e && e.code === 1) { stopWatch(); toast('위치 사용이 거부되어 시간 기준으로 기록합니다'); } live(); }
  function stopWatch() { if (T.id != null) { try { navigator.geolocation.clearWatch(T.id); } catch (e) {} T.id = null; } T.on = false; releaseWake(); }
  function wake() { try { if (navigator.wakeLock) navigator.wakeLock.request('screen').then(function (l) { T.wake = l; }).catch(function () {}); } catch (e) {} }
  function releaseWake() { try { if (T.wake) T.wake.release(); } catch (e) {} T.wake = null; }
  document.addEventListener('visibilitychange', function () { if (!document.hidden && T.on) wake(); });
  function watch() {
    if (!supported() || T.id != null) return;
    T.on = true; wake();
    T.id = navigator.geolocation.watchPosition(onPos, onErr, { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 });
  }
  function live() {
    var el = document.getElementById('walkGpsLive'); if (el) el.innerHTML = liveInner();
  }
  function liveInner() {
    if (!T.on) return '';
    var q = !T.last ? '위치를 찾는 중…' : (T.last.acc <= 20 ? '신호 좋음' : T.last.acc <= 40 ? '신호 보통' : '신호 약함');
    return '<b>' + T.km.toFixed(2) + 'km</b> 이동 · 위치 ' + q;
  }
  function liveHtml() { return T.on ? '<div class="tiny muted" id="walkGpsLive" style="margin-top:4px">' + liveInner() + '</div>' : ''; }

  /* 시작 전 안내 */
  function ask(go) {
    if (!supported()) { go(); return; }
    var p = pref();
    if (p === 'on') { go(true); return; }
    if (p === 'off') { go(false); return; }
    openModal('<div class="m-head"><div><h3>산책 위치 기록</h3><div class="s">걸은 거리와 경로를 위치(GPS)로 정확히 기록할 수 있습니다</div></div><button class="icon-btn x" data-act="close-modal">✕</button></div>' +
      '<div class="m-body"><div class="alert" style="margin:0 0 12px"><span class="ai">i</span><div>위치는 <b>산책 중에만</b> 읽고, 경로는 <b>이 기기에만 저장</b>됩니다. 서버나 지도 서비스로 전송하지 않으며, 계정에는 거리·시간만 남습니다. 다음에 브라우저의 위치 허용 창이 한 번 더 나올 수 있습니다.</div></div>' +
      '<div class="tiny muted" style="line-height:1.7">· 화면이 꺼지거나 다른 앱으로 이동하면 기록이 끊길 수 있어, 산책 중에는 화면을 켜 두도록 요청합니다(지원 기기).<br>· 건물 안·터널 등 신호가 약한 곳은 거리가 부정확할 수 있습니다.<br>· 보행 중 휴대폰 사용에 주의해 주세요.</div>' +
      '<label class="tiny" style="display:flex;gap:8px;align-items:center;margin-top:12px"><input type="checkbox" id="wgRemember"> 이번 선택을 다음에도 사용 (나중에 언제든 해제할 수 있어요)</label></div>' +
      '<div class="m-foot"><button class="btn btn-line" data-wg="no">위치 없이 시작</button><button class="btn btn-primary" data-wg="yes">허용하고 시작</button></div>');
    T.go = go;
  }
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-wg]'); if (!el) return;
    var a = el.dataset.wg;
    if (a === 'yes' || a === 'no') {
      var rem = document.getElementById('wgRemember');
      if (rem && rem.checked) lsSet(PREF, a === 'yes' ? 'on' : 'off');
      closeModal(); var go = T.go; T.go = null; if (go) go(a === 'yes');
    } else if (a === 'route') { showRoute(el.dataset.id); }
    else if (a === 'reset') { lsDel(PREF); toast('위치 허용 설정을 해제했습니다. 다음 산책부터 다시 묻습니다'); var b2 = document.getElementById('wgResetBtn'); if (b2) b2.remove(); }
  });

  function start() { T.pts = []; T.km = 0; T.last = null; T.err = null; persist(); watch(); }
  /* 앱을 다시 열었을 때 진행 중 산책이면 이어서 */
  function tick() {
    if (typeof S === 'undefined' || !S.walkActive || T.on || pref() !== 'on' || !supported()) return;
    var cur = null; try { cur = JSON.parse(lsGet(ROUTE) || 'null'); } catch (e) {}
    if (cur && Array.isArray(cur.pts)) { T.pts = cur.pts; T.km = cur.km || 0; } else { T.pts = []; T.km = 0; }
    watch();
  }
  function simplify(pts, max) {
    if (pts.length <= max) return pts;
    var step = pts.length / max, out = [];
    for (var i = 0; i < max; i++) out.push(pts[Math.floor(i * step)]);
    out.push(pts[pts.length - 1]); return out;
  }
  function finish() {
    var was = T.on; stopWatch();
    var km = T.km, pts = T.pts.slice();
    T.pts = []; T.km = 0; lsDel(ROUTE);
    return was && pts.length >= 2 ? { km: +km.toFixed(2), pts: pts } : null;
  }
  function saveRoute(walkId, pts) {
    if (!walkId || !pts || pts.length < 2) return;
    lsSet(RK + walkId, JSON.stringify(simplify(pts, 500).map(function (p) { return [+p[0].toFixed(5), +p[1].toFixed(5)]; })));
  }
  function getPref() { var v = pref(); return v === 'on' || v === 'off' ? v : null; }
  function setPref(v) { if (v === 'on' || v === 'off') lsSet(PREF, v); }
  function hasRoute(id) { return !!lsGet(RK + id); }
  function dropRoute(id) { lsDel(RK + id); }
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
    var w = (S.walks || []).filter(function (x) { return x.id === id; })[0] || {};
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

  window.WalkGps = { ask: ask, start: start, finish: finish, saveRoute: saveRoute, hasRoute: hasRoute, dropRoute: dropRoute, getPref: getPref, setPref: setPref, exportRoutes: exportRoutes, importRoutes: importRoutes, tick: tick, liveHtml: liveHtml, supported: supported, pref: pref };
})();
