/* Pet · 산책 전 날씨 (2026-11-17 대표 지시)
   - 위치를 모으지 않습니다. 이용자가 목록에서 동네(도시)를 직접 고르고, 그 선택은 이 기기에만 저장합니다(서버·계정에 저장하지 않음).
   - 2026-11-24 대표 지시 「위치 기반으로, 한 번만」: 「내 위치로 맞추기」를 한 번 누르면 기기 위치로 목록에서 가장 가까운 도시를 이 기기 안에서 찾아 저장합니다.
     좌표는 저장하거나 보내지 않고, 서버에는 지금처럼 그 도시의 대표 좌표만 보냅니다. 같은 날 대표 결정 「허용할 때만」: 이용자가 「위치 허용하고 날씨 보기」를
     직접 누른 경우에만 위치를 쓰고(동의 때를 이 기기에 기억), 그 뒤로 권한이 살아 있으면 화면을 열 때 조용히 다시 맞춥니다. 「위치 사용 끄기」로 언제든 멈춥니다.
   - 날씨는 우리 서버 함수(walk-weather)가 대신 받아 옵니다. 보내는 것은 고른 도시의 대표 좌표뿐입니다.
   - 날씨 자료: MET Norway(무료, CC BY 4.0 — 출처 표시 필수).
   - 생활 정보입니다. 진단·의료 안내가 아니며, 예보는 실제와 다를 수 있습니다.
   - 서버 함수가 응답하지 않으면 카드는 아예 보이지 않습니다(작동하지 않는 기능은 보이지 않게). */
(function () {
  var KEY = 'pet.walkplace', CKEY = 'pet.walkweather', PKEY = 'pet.walkweather.ok', AKEY = 'pet.walkplace.auto', GKEY = 'pet.walkweather.geo';   /* GKEY: 이용자가 「위치 허용하고 날씨 보기」를 눌러 동의한 때(이 기기에만) */
  var CARE = !!window.EW_CARE_LITE;   /* 영어판 돌봄 기록만 세계 도시 목록 — 한국어판은 Pet 과 같은 국내 목록 */
  /* 국내 목록 — [이름, 위도, 경도] */
  var KR = [
    ['수도권', [['서울', 37.57, 126.98], ['인천', 37.46, 126.71], ['수원', 37.26, 127.03], ['성남', 37.42, 127.13], ['고양', 37.66, 126.83], ['용인', 37.24, 127.18], ['부천', 37.5, 126.77], ['안산', 37.32, 126.83], ['남양주', 37.64, 127.22], ['화성', 37.2, 126.83], ['평택', 36.99, 127.11], ['의정부', 37.74, 127.03], ['파주', 37.76, 126.78], ['김포', 37.62, 126.72]]],
    ['강원', [['춘천', 37.88, 127.73], ['원주', 37.34, 127.92], ['강릉', 37.75, 128.88], ['속초', 38.21, 128.59]]],
    ['충청', [['대전', 36.35, 127.38], ['세종', 36.48, 127.29], ['청주', 36.64, 127.49], ['천안', 36.82, 127.11], ['충주', 36.99, 127.93], ['아산', 36.79, 127.0], ['서산', 36.78, 126.45]]],
    ['전라', [['광주', 35.16, 126.85], ['전주', 35.82, 127.15], ['익산', 35.95, 126.96], ['군산', 35.97, 126.74], ['목포', 34.81, 126.39], ['여수', 34.76, 127.66], ['순천', 34.95, 127.49]]],
    ['경상', [['부산', 35.18, 129.08], ['대구', 35.87, 128.6], ['울산', 35.54, 129.31], ['창원', 35.23, 128.68], ['포항', 36.02, 129.34], ['경주', 35.86, 129.22], ['구미', 36.12, 128.34], ['안동', 36.57, 128.73], ['김해', 35.23, 128.89], ['진주', 35.18, 128.11], ['거제', 34.88, 128.62]]],
    ['제주', [['제주시', 33.5, 126.53], ['서귀포', 33.25, 126.56]]]
  ];
  /* 해외 목록(돌봄 기록) — 영어 이름 그대로 */
  var WORLD = [
    ['United States', [['New York', 40.71, -74.01], ['Los Angeles', 34.05, -118.24], ['Chicago', 41.88, -87.63], ['Houston', 29.76, -95.37], ['Phoenix', 33.45, -112.07], ['Philadelphia', 39.95, -75.17], ['San Antonio', 29.42, -98.49], ['San Diego', 32.72, -117.16], ['Dallas', 32.78, -96.8], ['Austin', 30.27, -97.74], ['San Jose', 37.34, -121.89], ['San Francisco', 37.77, -122.42], ['Seattle', 47.61, -122.33], ['Denver', 39.74, -104.99], ['Washington, D.C.', 38.91, -77.04], ['Boston', 42.36, -71.06], ['Nashville', 36.16, -86.78], ['Portland', 45.52, -122.68], ['Las Vegas', 36.17, -115.14], ['Detroit', 42.33, -83.05], ['Atlanta', 33.75, -84.39], ['Miami', 25.76, -80.19], ['Orlando', 28.54, -81.38], ['Tampa', 27.95, -82.46], ['Minneapolis', 44.98, -93.27], ['Charlotte', 35.23, -80.84], ['Raleigh', 35.78, -78.64], ['Columbus', 39.96, -83.0], ['Indianapolis', 39.77, -86.16], ['Kansas City', 39.1, -94.58], ['St. Louis', 38.63, -90.2], ['Salt Lake City', 40.76, -111.89], ['Pittsburgh', 40.44, -80.0], ['New Orleans', 29.95, -90.07], ['Honolulu', 21.31, -157.86], ['Anchorage', 61.22, -149.9]]],
    ['Canada', [['Toronto', 43.65, -79.38], ['Montreal', 45.5, -73.57], ['Vancouver', 49.28, -123.12], ['Calgary', 51.05, -114.07], ['Edmonton', 53.55, -113.49], ['Ottawa', 45.42, -75.7], ['Winnipeg', 49.9, -97.14], ['Halifax', 44.65, -63.58], ['Victoria', 48.43, -123.37]]],
    ['Australia', [['Sydney', -33.87, 151.21], ['Melbourne', -37.81, 144.96], ['Brisbane', -27.47, 153.03], ['Perth', -31.95, 115.86], ['Adelaide', -34.93, 138.6], ['Canberra', -35.28, 149.13], ['Gold Coast', -28.02, 153.4], ['Hobart', -42.88, 147.33], ['Darwin', -12.46, 130.84]]],
    ['New Zealand', [['Auckland', -36.85, 174.76], ['Wellington', -41.29, 174.78], ['Christchurch', -43.53, 172.64], ['Hamilton', -37.79, 175.28], ['Dunedin', -45.87, 170.5]]],
    ['Asia', [['Tokyo', 35.68, 139.69], ['Osaka', 34.69, 135.5], ['Nagoya', 35.18, 136.91], ['Fukuoka', 33.59, 130.4], ['Sapporo', 43.06, 141.35], ['Taipei', 25.03, 121.57], ['Kaohsiung', 22.63, 120.3], ['Singapore', 1.35, 103.82], ['Kuala Lumpur', 3.14, 101.69], ['Manila', 14.6, 120.98], ['Jakarta', -6.21, 106.85], ['Bangkok', 13.76, 100.5], ['Hong Kong', 22.32, 114.17], ['Mumbai', 19.08, 72.88], ['Delhi', 28.61, 77.21], ['Bengaluru', 12.97, 77.59]]],
    ['Latin America', [['Mexico City', 19.43, -99.13], ['Guadalajara', 20.67, -103.35], ['Monterrey', 25.69, -100.32], ['Bogotá', 4.71, -74.07], ['Lima', -12.05, -77.04], ['Santiago', -33.45, -70.67], ['Buenos Aires', -34.6, -58.38], ['São Paulo', -23.55, -46.63], ['Rio de Janeiro', -22.91, -43.17]]]
  ];
  var LIST = CARE ? WORLD : KR;
  var st = { ok: null, data: null, loading: false, fail: false };

  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function base() { var c = window.DATASMITH_CONFIG || {}; return (c.supabaseUrl || '') + '/functions/v1/walk-weather'; }
  function place() {
    try { var p = JSON.parse(localStorage.getItem(KEY) || 'null'); if (!p) return null;
      for (var i = 0; i < LIST.length; i++) for (var j = 0; j < LIST[i][1].length; j++) { var c = LIST[i][1][j]; if (c[1] === p.lat && c[2] === p.lon) return { name: c[0], lat: c[1], lon: c[2] }; }
    } catch (e) {}
    return null;
  }
  function useF() { if (!CARE) return false; try { var v = localStorage.getItem('ew-units'); if (v === 'us') return true; if (v === 'metric') return false; } catch (e) {} return ['US', 'LR', 'MM'].indexOf(window.EW_REGION) >= 0; }
  function deg(t) { return useF() ? Math.round(t * 9 / 5 + 32) + '°F' : Math.round(t) + '°C'; }

  function icon(s) {
    var a = 'width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
    var cloud = '<path d="M7 17h10a4 4 0 0 0 .5-7.97A6 6 0 0 0 6 10.5 3.5 3.5 0 0 0 7 17z"/>';
    if (/snow|sleet/.test(s)) return '<svg ' + a + '>' + cloud + '<path d="M9 20h.01M12 21h.01M15 20h.01"/></svg>';
    if (/rain|thunder/.test(s)) return '<svg ' + a + '>' + cloud + '<path d="M9 19.5l-.7 1.8M12.5 19.5l-.7 1.8M16 19.5l-.7 1.8"/></svg>';
    if (/cloudy|fog/.test(s) && !/partly|fair/.test(s)) return '<svg ' + a + '>' + cloud + '</svg>';
    if (/partly|fair/.test(s)) return '<svg ' + a + '><circle cx="8" cy="8" r="3"/><path d="M8 2.5v1M2.5 8h1M4.1 4.1l.7.7"/><path d="M9 19h8a3.5 3.5 0 0 0 .4-6.98A5 5 0 0 0 8 13.5 2.8 2.8 0 0 0 9 19z"/></svg>';
    return '<svg ' + a + '><circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/></svg>';
  }

  /* 날씨 + 아이 정보 → 산책 전 안내 문장(생활 정보, 단정하지 않음) */
  function advice(hours) {
    var now = hours[0], near = hours.slice(0, 3), lines = [], head;
    var maxP = Math.max.apply(null, near.map(function (h) { return h.p || 0; }));
    var sym = near.map(function (h) { return h.s || ''; }).join(' ');
    var t = now.t, w = now.w || 0;
    var pet = (typeof S !== 'undefined' && S && S.pet) || {};
    var small = Number(pet.weight) > 0 && Number(pet.weight) < 7;
    var age = null; if (pet.birth) { var b = new Date(pet.birth); if (!isNaN(b)) age = (Date.now() - b.getTime()) / (365.25 * 864e5); }
    var tender = age != null && (age < 1 || age >= 8);
    var wet = false, hot = false;
    if (maxP >= 4) { head = '앞으로 몇 시간은 비가 많이 올 것으로 보입니다. 오늘은 실내 놀이로 대신하는 것도 방법입니다.'; wet = true; }
    else if (/snow|sleet/.test(sym)) { head = '눈 소식이 있습니다. 산책 뒤에 발과 배를 닦아 주시길 바랍니다.'; wet = true; }
    else if (maxP >= 0.2 || /rain|thunder/.test(sym)) { head = '비 소식이 있습니다. 비옷과 닦을 수건을 챙기시길 바랍니다.'; wet = true; }
    else if (t >= 30) { head = '많이 더운 날씨입니다. 이른 아침이나 해가 진 뒤가 걷기 수월할 수 있습니다.'; hot = true; }
    else if (t >= 26) { head = '더운 편입니다. 물을 챙기고 그늘진 길로 걷는 것을 고려해 보시길 바랍니다.'; hot = true; }
    else if (t <= -5) { head = '많이 추운 날씨입니다. 산책을 짧게 잡는 것도 방법입니다.'; }
    else if (t <= 5) { head = '쌀쌀한 날씨입니다. 따뜻한 낮 시간이 걷기 수월할 수 있습니다.'; }
    else if (w >= 10) { head = '바람이 강한 편입니다. 트인 길보다 바람을 덜 맞는 길을 고려해 보시길 바랍니다.'; }
    else { head = '걷기 무난한 날씨로 보입니다.'; }
    if (t >= 28) lines.push('바닥이 뜨거울 수 있으니 손등을 대어 먼저 확인해 보시길 바랍니다.');
    if (small && t <= 8) lines.push('몸집이 작은 아이는 추위를 더 탈 수 있으니 겉옷을 고려해 보시길 바랍니다.');
    if (tender && (t >= 28 || t <= 0)) lines.push('어리거나 나이가 많은 아이는 산책 시간을 짧게 잡는 것도 방법입니다.');
    if (wet || hot || t <= 5) {
      for (var i = 1; i < hours.length; i++) {
        var h = hours[i], hh = new Date(h.h).getHours();
        if (hh < 6 || hh > 21) continue;   /* 한밤중은 권하지 않음 */
        if ((h.p || 0) < 0.2 && !/rain|snow|sleet|thunder/.test(h.s || '') && h.t > 3 && h.t < 27) {
          lines.push(hh + '시 무렵이 비교적 걷기 수월해 보입니다.');
          break;
        }
      }
    }
    return { head: head, lines: lines };
  }

  function inner() {
    if (st.ok !== true) return '';
    var p = place();
    var h = '<div class="sec-head" data-ds-new="2026-11-17"><h2 data-fold-label="산책 날씨">산책 전 날씨</h2><span class="rule"></span>' + (p ? '<button type="button" class="side" data-ww="pick" style="background:none;border:0;cursor:pointer;color:inherit;font:inherit">' + esc(p.name) + ' · 바꾸기</button>' : '') + '</div><div class="card card-pad">';
    if (!p) return h + '<p class="tiny muted" style="margin:0 0 10px;line-height:1.6">' + (geo.busy ? '가까운 도시를 찾고 있습니다.' : '위치를 허용하면 산책 전에 날씨와 챙길 것을 알려 드립니다. 위치는 가장 가까운 도시를 찾는 데만 쓰고, 저장하거나 보내지 않습니다.') + '</p><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button type="button" class="btn btn-primary btn-sm" data-ww="geo"' + (geo.busy ? ' disabled' : '') + '>위치 허용하고 날씨 보기</button><button type="button" class="lnk" data-ww="pick" style="background:none;border:0;cursor:pointer;color:var(--ink-3,inherit);font:inherit;font-size:12.5px;text-decoration:underline">동네 직접 고르기</button></div></div>';
    var d = st.data;
    if (!d || !d.hours || !d.hours.length) return h + '<p class="tiny muted" style="margin:0;line-height:1.6">' + (st.fail ? '지금은 날씨를 불러오지 못했습니다. 잠시 뒤에 다시 열어 보시길 바랍니다.' : '날씨를 불러오고 있습니다.') + '</p></div>';
    var a = advice(d.hours), now = d.hours[0];
    h += '<div style="display:flex;align-items:center;gap:12px"><span style="color:var(--ink-2,inherit);flex:0 0 auto">' + icon(now.s) + '</span><div style="min-width:0"><div class="mono" style="font-size:22px;font-weight:600;letter-spacing:-.03em">' + deg(now.t) + '</div><div style="font-size:13px;line-height:1.55;margin-top:2px">' + esc(a.head) + '</div></div></div>';
    if (a.lines.length) h += '<ul style="margin:10px 0 0;padding-left:18px;font-size:12.5px;line-height:1.7;color:var(--ink-2,inherit)">' + a.lines.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
    h += '<div style="display:flex;gap:6px;overflow-x:auto;margin-top:12px;padding-bottom:2px">' + d.hours.slice(0, 8).map(function (x) {
      var rainy = (x.p || 0) >= 0.2;
      return '<div style="flex:0 0 auto;min-width:46px;text-align:center;padding:6px 4px;border-radius:10px;background:var(--mint-2,transparent)"><div class="tiny" style="color:var(--ink-3)">' + new Date(x.h).getHours() + ':00</div><div class="mono" style="font-size:12.5px;font-weight:600;margin-top:2px">' + deg(x.t) + '</div><div class="tiny" style="color:var(--ink-3);margin-top:1px">' + (rainy ? (Math.round(x.p * 10) / 10) + 'mm' : '–') + '</div></div>';
    }).join('') + '</div>';
    h += '<p class="tiny muted" style="margin:10px 0 0;line-height:1.6">참고용 생활 정보입니다. 예보는 실제와 다를 수 있습니다. 날씨 자료: <a href="https://www.met.no/en" target="_blank" rel="noopener" style="color:inherit;text-decoration:underline">MET Norway</a> (CC BY 4.0)</p></div>';
    return h;
  }
  function paint() { var el = document.getElementById('wwCard'); if (el) { var s = inner(); el.innerHTML = s; el.hidden = !s; } }
  function cardHtml() { kick(); var s = inner(); return '<div id="wwCard" style="margin-top:12px"' + (s ? '' : ' hidden') + '>' + s + '</div>'; }

  function getJson(q) { return fetch(base() + q, { method: 'GET' }).then(function (r) { if (!r.ok) throw new Error('http'); return r.json(); }); }
  /* 서버 함수가 살아 있는지 한 번 확인(브라우저를 닫을 때까지 기억) */
  function kick() {
    if (st.ok === null && !st.loading) {
      var seen = null; try { seen = sessionStorage.getItem(PKEY); } catch (e) {}
      if (seen === '1') { st.ok = true; }
      else if (seen === '0') { st.ok = false; }
      else {
        st.loading = true;
        getJson('?ping=1').then(function (j) { st.ok = !!(j && j.ok); }).catch(function () { st.ok = false; }).then(function () {
          st.loading = false; try { sessionStorage.setItem(PKEY, st.ok ? '1' : '0'); } catch (e) {}
          if (st.ok) { paint(); autoGeo(); load(); }
        });
        return;
      }
    }
    if (st.ok === true) { autoGeo(); load(); }
  }
  function load(force) {
    var p = place(); if (!p || st.loading) return;
    var k = p.lat + ',' + p.lon;
    if (!force) {
      if (st.data && st.data.k === k && Date.now() - st.data.got < 30 * 60 * 1000) return;
      try { var c = JSON.parse(localStorage.getItem(CKEY) || 'null'); if (c && c.k === k && Date.now() - c.got < 30 * 60 * 1000 && c.hours && c.hours.length && new Date(c.hours[0].h).getTime() > Date.now() - 90 * 60 * 1000) { st.data = c; st.fail = false; setTimeout(paint, 0); return; } } catch (e) {}
    }
    st.loading = true; st.fail = false;
    getJson('?lat=' + p.lat + '&lon=' + p.lon).then(function (j) {
      if (!j || !j.ok || !j.hours || !j.hours.length) throw new Error('empty');
      /* 지난 시각은 빼고 지금부터 */
      var from = Date.now() - 60 * 60 * 1000, hs = j.hours.filter(function (x) { return new Date(x.h).getTime() >= from; });
      st.data = { k: k, got: Date.now(), hours: hs.length ? hs : j.hours };
      try { localStorage.setItem(CKEY, JSON.stringify(st.data)); } catch (e) {}
    }).catch(function () { st.data = null; st.fail = true; }).then(function () { st.loading = false; paint(); });
  }

  /* 내 위치로 맞추기: 가장 가까운 도시(목록)를 기기 안에서 찾아 저장 — 좌표는 저장 · 전송하지 않음 */
  var geo = { busy: false, tried: false };
  function nearest(lat, lon) {
    var best = null, bd = 1e9, k = Math.cos(lat * Math.PI / 180);
    LIST.forEach(function (g) { g[1].forEach(function (c) { var dx = (c[2] - lon) * k, dy = c[1] - lat, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = c; } }); });
    return best;
  }
  function locate(quiet) {
    if (geo.busy || !navigator.geolocation) { if (!quiet) pick(); return; }
    geo.busy = true; paint();
    navigator.geolocation.getCurrentPosition(function (pos) {
      geo.busy = false;
      var c = nearest(pos.coords.latitude, pos.coords.longitude);
      if (!c) { paint(); return; }
      var cur = place(), same = cur && cur.lat === c[1] && cur.lon === c[2];
      try { localStorage.setItem(KEY, JSON.stringify({ lat: c[1], lon: c[2] })); localStorage.setItem(AKEY, '1'); if (!quiet) localStorage.setItem(GKEY, new Date().toISOString()); } catch (e) {}
      if (!same) st.data = null;
      if (typeof closeModal === 'function' && !quiet) closeModal();
      paint(); load(!same);
      if (!quiet && typeof toast === 'function') toast(c[0] + ' 날씨로 맞췄습니다');
    }, function () {
      geo.busy = false; paint();
      if (!quiet) { if (typeof toast === 'function') toast('위치를 받지 못했습니다. 동네를 직접 골라 주시길 바랍니다'); pick(); }
    }, { enableHighAccuracy: false, timeout: 12000, maximumAge: 30 * 60 * 1000 });
  }
  /* 위치 권한을 이미 허락했으면 묻지 않고 저절로(한 번 맞춘 뒤로는 화면을 열 때 한 번만 조용히 다시 맞춤 — 다른 도시로 옮겼을 때) */
  function autoGeo() {
    if (geo.tried) return; geo.tried = true;
    var auto = null, ok = null; try { auto = localStorage.getItem(AKEY); ok = localStorage.getItem(GKEY); } catch (e) {}
    if (!ok) return;   /* 「위치 허용하고 날씨 보기」를 직접 눌러 동의한 경우에만(2026-11-24 대표 「허용할 때만」) */
    if (place() && auto !== '1') return;   /* 직접 고른 동네는 그대로 */
    try {
      if (navigator.permissions && navigator.permissions.query) navigator.permissions.query({ name: 'geolocation' }).then(function (r) { if (r && r.state === 'granted') locate(true); }).catch(function () {});
    } catch (e) {}
  }

  /* 동네 고르기 */
  function pick() {
    var cur = place();
    var h = '<div class="m-head"><div><h3>동네 선택</h3></div><button class="icon-btn x" data-ww="close" aria-label="닫기">✕</button></div><div class="m-body">' +
      '<button type="button" class="btn btn-primary" style="width:100%" data-ww="geo">위치 허용하고 날씨 보기</button>' +
      '<p class="tiny muted" style="margin:8px 0 10px;line-height:1.6">기기 위치로 가장 가까운 도시를 찾아 이 기기에만 저장합니다. 위치는 저장하거나 보내지 않습니다. 직접 고르셔도 됩니다.</p>';
    LIST.forEach(function (g) {
      h += '<div class="tiny" style="margin:12px 0 6px;color:var(--ink-3);font-weight:600">' + esc(g[0]) + '</div><div class="chip-wrap">' + g[1].map(function (c) {
        var on = cur && cur.lat === c[1] && cur.lon === c[2];
        return '<button type="button" class="chip' + (on ? ' on' : '') + '" data-ww="set" data-lat="' + c[1] + '" data-lon="' + c[2] + '">' + esc(c[0]) + '</button>';
      }).join('') + '</div>';
    });
    if (cur) h += '<div style="margin-top:16px"><button type="button" class="btn btn-line btn-sm" data-ww="clear">' + (function () { try { return localStorage.getItem(GKEY) ? '위치 사용 끄기 · 동네 삭제' : '고른 동네 삭제'; } catch (e) { return '고른 동네 삭제'; } })() + '</button></div>';
    h += '</div>';
    if (typeof openModal === 'function') openModal(h);
  }
  document.addEventListener('click', function (e) {
    var el = e.target && e.target.closest ? e.target.closest('[data-ww]') : null; if (!el) return;
    var a = el.getAttribute('data-ww');
    if (a === 'pick') { e.preventDefault(); pick(); }
    else if (a === 'geo') { e.preventDefault(); locate(false); }
    else if (a === 'close') { e.preventDefault(); if (typeof closeModal === 'function') closeModal(); }
    else if (a === 'set') {
      e.preventDefault();
      try { localStorage.setItem(KEY, JSON.stringify({ lat: Number(el.getAttribute('data-lat')), lon: Number(el.getAttribute('data-lon')) })); localStorage.removeItem(AKEY); } catch (e2) {}
      st.data = null; if (typeof closeModal === 'function') closeModal(); paint(); load(true);
    }
    else if (a === 'clear') {
      e.preventDefault();
      try { localStorage.removeItem(KEY); localStorage.removeItem(CKEY); localStorage.removeItem(AKEY); localStorage.removeItem(GKEY); } catch (e3) {}
      st.data = null; if (typeof closeModal === 'function') closeModal(); paint();
    }
  });

  window.WalkWeather = { cardHtml: cardHtml };
})();
