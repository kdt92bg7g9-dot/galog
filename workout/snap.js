/* Workout — 기록 사진(인증샷) 만들기 (v3.18.9, 2026-11-14 대표 지시: 러닝 뒤 인증샷 유행 → 기록을 사진 위에 얹는 여러 스타일)
   · 사진은 이 기기 브라우저 안에서만 꾸밉니다. DATASMITH 서버로 보내지 않고 저장하지 않습니다(저장·공유는 이용자가 누를 때 기기로만).
   · 기록 값은 그 운동 기록(거리·시간·페이스·칼로리·직접 만든 항목·세트·볼륨)에서 채우고, 칸마다 고치거나 끌 수 있습니다. 이용자 기록은 바꾸지 않습니다.
   · 코스 선은 이 기기에 남은 코스(wk-route.<기록 번호>)가 있을 때만, 이용자가 켤 때만 그립니다(기본 꺼짐 — 모양으로 사는 곳이 짐작될 수 있어서).
   · 편집 화면 색은 Workout 토큰(--bg·--surf·--ink·--mid·--hair2·--gold)만 씁니다. 사진 위 글자 색(PAL)은 이용자가 고르는 결과물의 색입니다.
   · 글꼴: 화면 글꼴(Pretendard) + Google Fonts(처리방침에 이미 안내된 글꼴 제공처). 스타일 이름은 모두 꾸민 우리말 이름이고 특정 앱·상표를 따라 하지 않습니다.
   · 되돌리기: workout/index.html 의 snap.js 한 줄 삭제(app.js 의 단추는 WK_SNAP 이 없으면 보이지 않음) */
(function () {
  'use strict';
  var C = window.WK_CORE; if (!C) return;
  var S = C.S, esc = C.esc, ACT = C.ACT, toast = C.toast;
  var NEW = '2026-11-14';
  var GF = 'https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Oswald:wght@500;700&family=Archivo+Black&family=Space+Mono:wght@700&family=Playfair+Display:ital,wght@1,800&family=Nanum+Myeongjo:wght@800&family=Nanum+Pen+Script&family=Black+Han+Sans&display=swap';
  var F = {
    sans: "'Pretendard Variable',Pretendard,'Apple SD Gothic Neo','Malgun Gothic',sans-serif",
    cond: "'Bebas Neue','Oswald','Black Han Sans',sans-serif",
    osw: "'Oswald','Black Han Sans',sans-serif",
    heavy: "'Archivo Black','Black Han Sans','Pretendard Variable',sans-serif",
    mono: "'Space Mono',ui-monospace,Menlo,monospace",
    serif: "'Playfair Display','Nanum Myeongjo',serif",
    kser: "'Nanum Myeongjo',serif",
    pen: "'Nanum Pen Script',cursive",
    khead: "'Black Han Sans','Pretendard Variable',sans-serif"
  };
  /* 사진 위 글자 색(결과물의 색) — fg 글자, sub 작은 글자, inv 띠·스티커 안 글자, block 색 면, dark: 글자가 밝은 색인지 */
  function gold() { try { var v = getComputedStyle(document.documentElement).getPropertyValue('--gold').trim(); return v || '#E8B04B'; } catch (e) { return '#E8B04B'; } }
  var PAL = {
    white: { n: '흰색', fg: '#FFFFFF', sub: 'rgba(255,255,255,.82)', inv: '#141414', block: '#141414', dark: 1, bg: ['#2B2F38', '#0E0F12'] },
    black: { n: '검정', fg: '#141414', sub: 'rgba(20,20,20,.72)', inv: '#FFFFFF', block: '#F4F2EC', dark: 0, bg: ['#F7F4EC', '#DCD7CB'] },
    gold: { n: '운동 색', fg: '', sub: '', inv: '#141414', block: '#141414', dark: 1, bg: ['#2A2418', '#0E0D0A'] },
    lime: { n: '형광', fg: '#D8FF3C', sub: 'rgba(216,255,60,.82)', inv: '#141414', block: '#141414', dark: 1, bg: ['#1C2410', '#0B0D08'] },
    sky: { n: '하늘', fg: '#A9DDFF', sub: 'rgba(169,221,255,.85)', inv: '#0E2233', block: '#0E2233', dark: 1, bg: ['#1D3A57', '#0B1622'] },
    coral: { n: '노을', fg: '#FF9A80', sub: 'rgba(255,154,128,.85)', inv: '#2A0F08', block: '#2A0F08', dark: 1, bg: ['#5A2A2F', '#1B0E12'] }
  };
  var RATIO = { r916: [1080, 1920, '9:16 스토리·릴스'], r45: [1080, 1350, '4:5 게시물'], r11: [1080, 1080, '1:1 정사각'] };
  var FILT = [['none', '원본'], ['mono', '흑백'], ['warm', '따뜻하게'], ['cool', '시원하게'], ['vivid', '선명하게'], ['fade', '빛바랜'], ['dark', '어둡게']];
  var DAYS = ['일', '월', '화', '수', '목', '금', '토'];

  /* ---------- 기록 값 모으기 ---------- */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function clockT(sec) { sec = Math.max(0, Math.round(sec)); var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60; return (h ? h + ':' + pad(m) : m) + ':' + pad(s); }
  function paceT(sec) { sec = Math.round(sec); return Math.floor(sec / 60) + "'" + pad(sec % 60) + '"'; }
  function num(v, d) { var m = Math.pow(10, d); return (Math.round(v * m) / m).toFixed(d); }
  function lsJ(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function gather(sid) {
    var s = S.sessions.filter(function (x) { return x.id === sid; })[0]; if (!s) return null;
    var items = [], km = 0, other = {};
    (S.metrics || []).forEach(function (m) {
      if (m.session_id !== sid) return;
      if (/거리/.test(m.mkey || m.label || '')) { km += m.unit === 'm' ? +m.value / 1000 : m.unit === 'km' ? +m.value : 0; return; }
      var k = m.label || m.mkey; if (!k) return; if (!other[k]) other[k] = { n: 0, t: 0, u: m.unit || '' }; other[k].n++; other[k].t += +m.value || 0;
    });
    var dur = s.duration_sec || 0;
    if (km > 0) items.push({ id: 'dist', label: '거리', value: num(km, 2), unit: 'km', on: true });
    if (dur) items.push({ id: 'time', label: '시간', value: clockT(dur), unit: '', on: true });
    if (km > 0 && dur) items.push({ id: 'pace', label: '평균 페이스', value: paceT(dur / km), unit: '/km', on: true });
    var kc = null; try { if (window.WK_BODY && WK_BODY._sess) kc = WK_BODY._sess(s); } catch (e) {}
    if (kc != null) items.push({ id: 'kcal', label: '칼로리', value: String(kc), unit: 'kcal', on: true });
    Object.keys(other).forEach(function (k, i) { var o = other[k], v = o.t / o.n; items.push({ id: 'm' + i, label: (o.n > 1 && !/^평균/.test(k) ? '평균 ' : '') + k, value: String(Math.round(v * 10) / 10), unit: o.u, on: true }); });
    if (s.sport === 'gym') {
      var st = S.sets.filter(function (x) { return x.session_id === sid; });
      if (st.length) items.push({ id: 'sets', label: '세트', value: String(st.length), unit: '세트', on: true });
      var v = C.sessVol ? C.sessVol(sid) : 0; if (v > 0) items.push({ id: 'vol', label: '총 볼륨', value: Math.round(v).toLocaleString('ko-KR'), unit: 'kg', on: true });
      if ((s.parts || []).length) items.push({ id: 'parts', label: '부위', value: s.parts.join('·'), unit: '', on: true });
    }
    var d = new Date(s.started_at), hr = d.getHours();
    var when = hr < 5 ? '새벽' : hr < 11 ? '아침' : hr < 15 ? '점심' : hr < 18 ? '오후' : hr < 22 ? '저녁' : '밤';
    var r = lsJ('wk-route.' + sid);
    return {
      sid: sid, items: items, big: items[0] ? items[0].id : '',
      title: s.title || (when + ' ' + ((C.SPORT_KO && C.SPORT_KO[s.sport]) || '운동')),
      date: d.getFullYear() + '.' + pad(d.getMonth() + 1) + '.' + pad(d.getDate()) + ' (' + DAYS[d.getDay()] + ')',
      dt: d, route: r && r.pts && r.pts.length >= 2 ? r.pts : null
    };
  }

  /* ---------- 그리기 도구 ---------- */
  var X, D;   /* X: 그리는 판, D: 이번 그림의 값 */
  function setFont(sz, fam, wt, it) { X.font = (it ? 'italic ' : '') + (wt || 700) + ' ' + Math.max(1, Math.round(sz)) + 'px ' + fam; }
  function ls(v) { try { X.letterSpacing = (v || 0) + 'px'; } catch (e) {} }
  function shadow(on, k) { if (on && D.shade) { X.shadowColor = 'rgba(0,0,0,' + (k || 0.38) + ')'; X.shadowBlur = 14 * D.u; X.shadowOffsetY = 2 * D.u; } else { X.shadowColor = 'transparent'; X.shadowBlur = 0; X.shadowOffsetY = 0; } }
  /* t 글자, x·y 자리, o: { s 크기, f 글꼴, w 굵기, c 색, a 정렬, b 기준선, m 최대 너비, l 자간, i 기울임, sh 그림자 } */
  function T(t, x, y, o) {
    t = String(t == null ? '' : t); if (!t) return 0;
    var s = o.s; setFont(s, o.f || F.sans, o.w, o.i); ls((o.l || 0) * D.u);
    if (o.m) { var w = X.measureText(t).width; if (w > o.m) { s = s * o.m / w; setFont(s, o.f || F.sans, o.w, o.i); } }
    X.fillStyle = o.c || D.p.fg; X.textAlign = o.a || 'left'; X.textBaseline = o.b || 'alphabetic';
    shadow(o.sh !== false); X.fillText(t, x, y); shadow(false); ls(0);
    return X.measureText(t).width;
  }
  function W_(t, s, f, w, l) { setFont(s, f || F.sans, w); ls((l || 0) * D.u); var r = X.measureText(String(t)).width; ls(0); return r; }
  function rr(x, y, w, h, r) { X.beginPath(); X.moveTo(x + r, y); X.arcTo(x + w, y, x + w, y + h, r); X.arcTo(x + w, y + h, x, y + h, r); X.arcTo(x, y + h, x, y, r); X.arcTo(x, y, x + w, y, r); X.closePath(); }
  function line(x1, y1, x2, y2, c, w, dash) { X.beginPath(); X.setLineDash(dash || []); X.moveTo(x1, y1); X.lineTo(x2, y2); X.strokeStyle = c; X.lineWidth = w; X.stroke(); X.setLineDash([]); }
  function vu(it) { return it ? it.value + (it.unit && it.unit !== '세트' ? it.unit : it.unit === '세트' ? '세트' : '') : ''; }
  function route(pts, x, y, w, h, col, lw) {
    var la0 = 90, la1 = -90, lo0 = 180, lo1 = -180;
    pts.forEach(function (p) { la0 = Math.min(la0, p[0]); la1 = Math.max(la1, p[0]); lo0 = Math.min(lo0, p[1]); lo1 = Math.max(lo1, p[1]); });
    var k = Math.cos((la0 + la1) / 2 * Math.PI / 180), rw = Math.max(1e-6, (lo1 - lo0) * k), rh = Math.max(1e-6, la1 - la0), sc = Math.min(w / rw, h / rh);
    var ox = x + (w - rw * sc) / 2, oy = y + (h - rh * sc) / 2;
    function P(p) { return [(p[1] - lo0) * k * sc + ox, (la1 - p[0]) * sc + oy]; }
    X.beginPath(); pts.forEach(function (p, i) { var q = P(p); if (i) X.lineTo(q[0], q[1]); else X.moveTo(q[0], q[1]); });
    X.lineJoin = 'round'; X.lineCap = 'round'; X.strokeStyle = col; X.lineWidth = lw; shadow(true, 0.3); X.stroke(); shadow(false);
    var a = P(pts[0]), z = P(pts[pts.length - 1]);
    X.fillStyle = col; X.beginPath(); X.arc(a[0], a[1], lw * 1.3, 0, 7); X.fill();
    X.beginPath(); X.arc(z[0], z[1], lw * 1.6, 0, 7); X.lineWidth = lw * 0.8; X.stroke();
  }
  function ring(cx, cy, r, col, lw) { X.beginPath(); X.arc(cx, cy, r, 0, 7); X.strokeStyle = col; X.lineWidth = lw; shadow(true, 0.25); X.stroke(); shadow(false); }
  function grad(y0, y1, c0, c1) { var g = X.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, c0); g.addColorStop(1, c1); X.fillStyle = g; X.fillRect(0, y0, D.W, y1 - y0); }
  function scrim(top, alpha) { var c = D.p.dark ? '0,0,0' : '255,255,255'; if (top) grad(0, D.H * 0.42, 'rgba(' + c + ',' + alpha + ')', 'rgba(' + c + ',0)'); else grad(D.H * 0.5, D.H, 'rgba(' + c + ',0)', 'rgba(' + c + ',' + alpha + ')'); }

  /* ---------- 스타일 16가지 ----------
     n 이름, d 그리기, rect 사진 자리(없으면 화면 전체), mk DATASMITH 표시 자리(tl·tr·bl·br) */
  var ST = [
    { k: 'big', n: '큰 숫자', mk: 'br', d: function () {
      var u = D.u, b = D.big, y = D.H * 0.13 + 150 * u; scrim(true, 0.28);
      T(b ? b.value : D.title, D.W / 2, y, { s: 250 * u, f: F.heavy, i: 1, a: 'center', m: D.W - 120 * u, l: -4 });
      T(b ? (b.unit === 'km' ? '킬로미터' : b.label + (b.unit ? ' (' + b.unit + ')' : '')) : D.date, D.W * 0.18, y + 64 * u, { s: 34 * u, w: 600 });
      var r = D.rest.slice(0, 6), cw = (D.W - 2 * 0.18 * D.W) / 3, y0 = y + 150 * u;
      r.forEach(function (it, i) { var x = D.W * 0.18 + (i % 3) * cw, yy = y0 + Math.floor(i / 3) * 130 * u; T(it.value, x, yy, { s: 52 * u, w: 800, m: cw - 14 * u }); T(it.label, x, yy + 40 * u, { s: 26 * u, w: 500, c: D.p.sub }); });
    } },
    { k: 'band', n: '아래 띠', mk: 'tr', d: function () {
      var u = D.u, H = D.H, W = D.W; scrim(false, 0.7);
      T(D.title, 64 * u, H - 330 * u, { s: 46 * u, w: 800, m: W - 128 * u }); T(D.date, 64 * u, H - 280 * u, { s: 26 * u, w: 500, c: D.p.sub });
      var all = D.all.slice(0, 4), cw = (W - 128 * u) / Math.max(1, all.length);
      all.forEach(function (it, i) { var x = 64 * u + i * cw + (i ? 14 * u : 0); T(vu(it), x, H - 150 * u, { s: 54 * u, w: 800, m: cw - 34 * u }); T(it.label, x, H - 108 * u, { s: 24 * u, w: 500, c: D.p.sub }); if (i) line(x - 16 * u, H - 196 * u, x - 16 * u, H - 100 * u, D.p.sub, 2 * u); });
    } },
    { k: 'mini', n: '한 줄', mk: 'tr', d: function () {
      var u = D.u, H = D.H; scrim(false, 0.35);
      T(D.title, 64 * u, H - 176 * u, { s: 30 * u, w: 700, c: D.p.sub });
      T(D.all.slice(0, 3).map(vu).join('   ·   '), 64 * u, H - 120 * u, { s: 44 * u, w: 700, m: D.W - 128 * u });
      T(D.date, 64 * u, H - 76 * u, { s: 24 * u, w: 500, c: D.p.sub });
    } },
    { k: 'route', n: '코스 선', mk: 'br', d: function () {
      var u = D.u, W = D.W, H = D.H, top = H * 0.12, bh = H * 0.45, cx = W / 2; scrim(true, 0.2); scrim(false, 0.45);
      if (D.route) route(D.route, W * 0.14, top, W * 0.72, bh, D.p.fg, 12 * u);
      else { ring(cx, top + bh / 2, Math.min(W * 0.3, bh * 0.45), D.p.fg, 12 * u); ring(cx, top + bh / 2, Math.min(W * 0.3, bh * 0.45) - 30 * u, D.p.sub, 3 * u); }
      var b = D.big, y = top + bh + 170 * u;
      T(b ? b.value : D.title, cx, y, { s: 150 * u, f: F.osw, w: 700, a: 'center', m: W - 160 * u });
      T(b ? b.label + (b.unit ? ' · ' + b.unit : '') : '', cx, y + 56 * u, { s: 30 * u, w: 600, a: 'center', c: D.p.sub });
      T(D.rest.slice(0, 3).map(vu).join('   '), cx, y + 130 * u, { s: 36 * u, w: 700, a: 'center', m: W - 160 * u });
    } },
    { k: 'receipt', n: '영수증', mk: 'tl', d: function () {
      var u = D.u, W = D.W, H = D.H, w = W * 0.7, rows = D.all.length, h = (430 + rows * 62) * u, x = (W - w) / 2, y = H - h - 110 * u, ink = '#1C1C1C';
      X.save(); shadow(true, 0.35); X.fillStyle = '#FBFAF5'; X.beginPath(); X.moveTo(x, y); X.lineTo(x + w, y); X.lineTo(x + w, y + h);
      for (var zx = x + w, i = 0; zx > x; i++) { zx -= 20 * u; X.lineTo(Math.max(x, zx), y + h + (i % 2 ? 0 : 14 * u)); } X.closePath(); X.fill(); shadow(false); X.restore();
      var px = x + 44 * u, rx = x + w - 44 * u, yy = y + 84 * u, o = { s: 30 * u, f: F.mono, c: ink, sh: false };
      T('WORKOUT RECEIPT', W / 2, yy, { s: 36 * u, f: F.mono, c: ink, a: 'center', sh: false, l: 2 }); yy += 46 * u;
      T(D.date, W / 2, yy, { s: 24 * u, f: F.sans, w: 500, c: '#555', a: 'center', sh: false }); yy += 40 * u;
      line(px, yy, rx, yy, '#999', 2 * u, [8 * u, 8 * u]); yy += 58 * u;
      T(D.title, px, yy, { s: 28 * u, f: F.sans, w: 700, c: ink, sh: false, m: w - 88 * u }); yy += 56 * u;
      D.all.forEach(function (it) { T(it.label, px, yy, { s: 26 * u, f: F.sans, w: 500, c: '#444', sh: false }); T(vu(it), rx, yy, Object.assign({}, o, { a: 'right', s: 28 * u, m: w * 0.55 })); yy += 62 * u; });
      line(px, yy - 26 * u, rx, yy - 26 * u, '#999', 2 * u, [8 * u, 8 * u]); yy += 30 * u;
      T('오늘도 수고했습니다', W / 2, yy, { s: 28 * u, f: F.sans, w: 700, c: ink, a: 'center', sh: false }); yy += 40 * u;
      for (var bx = px + 30 * u, j = 0; bx < rx - 30 * u; j++) { var bw = [2, 4, 1, 3, 2, 5][j % 6] * u * 1.4; X.fillStyle = ink; X.fillRect(bx, yy, bw, 46 * u); bx += bw + 5 * u; }
    } },
    { k: 'side', n: '세로 열', mk: 'tr', d: function () {
      var u = D.u, H = D.H, x = 78 * u, n = Math.min(5, D.all.length), y = H - (n * 128 + 150) * u; scrim(false, 0.45);
      line(x - 26 * u, y - 40 * u, x - 26 * u, H - 90 * u, D.p.fg, 5 * u);
      T(D.title, x, y, { s: 34 * u, w: 800, m: D.W * 0.7 }); T(D.date, x, y + 40 * u, { s: 22 * u, w: 500, c: D.p.sub });
      D.all.slice(0, n).forEach(function (it, i) { var yy = y + 130 * u + i * 128 * u; T(it.label, x, yy - 64 * u, { s: 24 * u, w: 600, c: D.p.sub }); T(vu(it), x, yy, { s: 72 * u, f: F.cond, w: 400, l: 1, m: D.W * 0.7 }); });
    } },
    { k: 'pill', n: '스티커', mk: 'tr', d: function () {
      var u = D.u, W = D.W, x = 60 * u, y = D.H - 120 * u, gap = 18 * u, h = 76 * u, pills = [D.title].concat(D.all.map(function (it) { return it.label + '  ' + vu(it); }));
      var rows = [[]], rw = 0; pills.forEach(function (t) { var w = W_(t, 30 * u, F.sans, 700) + 56 * u; if (rw + w > W - 120 * u && rows[rows.length - 1].length) { rows.push([]); rw = 0; } rows[rows.length - 1].push([t, w]); rw += w + gap; });
      rows.reverse().forEach(function (r, ri) { var xx = x, yy = y - ri * (h + gap); r.forEach(function (p, pi) { var isT = ri === rows.length - 1 && pi === 0; X.save(); shadow(true, 0.25); X.fillStyle = isT ? D.p.inv : D.p.fg; rr(xx, yy - h, p[1], h, h / 2); X.fill(); shadow(false); X.restore(); T(p[0], xx + p[1] / 2, yy - h / 2 + 2 * u, { s: 30 * u, w: 700, a: 'center', b: 'middle', c: isT ? D.p.fg : D.p.inv, sh: false }); xx += p[1] + gap; }); });
    } },
    { k: 'mag', n: '잡지 표지', mk: 'tl', d: function () {
      var u = D.u, W = D.W, H = D.H; scrim(true, 0.3); scrim(false, 0.4);
      T(pad(D.dt.getMonth() + 1) + '.' + pad(D.dt.getDate()), W / 2, 260 * u, { s: 230 * u, f: F.serif, w: 800, i: 1, a: 'center', m: W - 100 * u });
      line(W * 0.2, 300 * u, W * 0.8, 300 * u, D.p.fg, 2 * u); T(D.title, W / 2, 352 * u, { s: 38 * u, f: F.kser, w: 800, a: 'center', m: W - 160 * u });
      var y = H - 110 * u - (Math.min(4, D.all.length) - 1) * 92 * u;
      D.all.slice(0, 4).forEach(function (it, i) { var yy = y + i * 92 * u; T(vu(it), 70 * u, yy, { s: 52 * u, f: F.serif, w: 800, i: 1, m: W * 0.5 }); T('— ' + it.label, 70 * u + W_(vu(it), 52 * u, F.serif, 800) + 18 * u, yy, { s: 28 * u, f: F.kser, w: 800, c: D.p.sub }); });
    } },
    { k: 'led', n: '전광판', mk: 'tr', d: function () {
      var u = D.u, W = D.W, H = D.H, n = Math.min(6, D.all.length), rows = Math.ceil(n / 2), w = W - 120 * u, h = (150 + rows * 150) * u, x = 60 * u, y = H - h - 90 * u, led = D.p.dark ? D.p.fg : '#D8FF3C';
      X.fillStyle = 'rgba(10,10,10,.82)'; rr(x, y, w, h, 28 * u); X.fill();
      T(D.title, x + 40 * u, y + 70 * u, { s: 30 * u, f: F.sans, w: 700, c: 'rgba(255,255,255,.75)', sh: false, m: w * 0.6 }); T(D.date, x + w - 40 * u, y + 70 * u, { s: 24 * u, f: F.mono, a: 'right', c: 'rgba(255,255,255,.55)', sh: false });
      D.all.slice(0, n).forEach(function (it, i) { var cx = x + 40 * u + (i % 2) * (w / 2), cy = y + 190 * u + Math.floor(i / 2) * 150 * u; X.save(); X.shadowColor = led; X.shadowBlur = 18 * u; T(vu(it), cx, cy, { s: 58 * u, f: F.mono, c: led, sh: false, m: w / 2 - 60 * u }); X.restore(); T(it.label, cx, cy + 40 * u, { s: 22 * u, f: F.sans, w: 600, c: 'rgba(255,255,255,.6)', sh: false }); });
    } },
    { k: 'film', n: '필름', mk: 'tl', rect: function (W, H) { var b = H * 0.075; return { x: 0, y: b, w: W, h: H - b * 2 }; }, d: function () {
      var u = D.u, W = D.W, H = D.H, b = H * 0.075; X.fillStyle = '#0B0B0B'; X.fillRect(0, 0, W, b); X.fillRect(0, H - b, W, b);
      for (var x = 22 * u; x < W; x += 64 * u) { X.fillStyle = '#E9E6DE'; rr(x, b * 0.18, 34 * u, b * 0.24, 5 * u); X.fill(); rr(x, H - b * 0.42, 34 * u, b * 0.24, 5 * u); X.fill(); }
      T(D.all.slice(0, 4).map(vu).join('   '), W / 2, H - b * 0.62, { s: 28 * u, f: F.mono, c: '#E9E6DE', a: 'center', sh: false, m: W - 80 * u });
      T(D.title.toUpperCase(), W / 2, b * 0.7, { s: 24 * u, f: F.mono, c: '#E9E6DE', a: 'center', sh: false, m: W - 80 * u });
      var stamp = "'" + String(D.dt.getFullYear()).slice(2) + ' ' + pad(D.dt.getMonth() + 1) + ' ' + pad(D.dt.getDate());
      X.save(); X.shadowColor = 'rgba(255,120,30,.9)'; X.shadowBlur = 14 * u; T(stamp, W - 60 * u, H - b - 50 * u, { s: 52 * u, f: F.mono, c: '#FF8C2E', a: 'right', sh: false }); X.restore();
      if (D.big) T(vu(D.big), 60 * u, H - b - 50 * u, { s: 64 * u, f: F.mono, c: '#FF8C2E', sh: false });
    } },
    { k: 'pola', n: '폴라로이드', mk: 'br', bg: '#F6F3EC', rect: function (W, H) { var m = W * 0.07; return { x: m, y: m, w: W - m * 2, h: H * 0.7 - m }; }, d: function () {
      var u = D.u, W = D.W, H = D.H, ink = '#232323', y = H * 0.7 + 110 * u;
      T(D.title, 80 * u, y, { s: 76 * u, f: F.pen, w: 400, c: ink, sh: false, m: W - 160 * u });
      T(D.all.slice(0, 3).map(vu).join('  /  '), 80 * u, y + 96 * u, { s: 62 * u, f: F.pen, w: 400, c: ink, sh: false, m: W - 160 * u });
      T(D.date, 80 * u, y + 170 * u, { s: 46 * u, f: F.pen, w: 400, c: '#666', sh: false });
    } },
    { k: 'glass', n: '가운데 카드', mk: 'bc', d: function () {
      var u = D.u, W = D.W, H = D.H, n = Math.min(4, D.rest.length), w = W * 0.78, h = (340 + Math.ceil(n / 2) * 120) * u, x = (W - w) / 2, y = (H - h) / 2;
      X.save(); shadow(true, 0.25); X.fillStyle = D.p.dark ? 'rgba(20,20,20,.38)' : 'rgba(255,255,255,.72)'; rr(x, y, w, h, 40 * u); X.fill(); shadow(false); X.restore();
      X.strokeStyle = D.p.dark ? 'rgba(255,255,255,.35)' : 'rgba(0,0,0,.12)'; X.lineWidth = 2 * u; rr(x, y, w, h, 40 * u); X.stroke();
      T(D.title, W / 2, y + 74 * u, { s: 32 * u, w: 700, a: 'center', c: D.p.sub, m: w - 80 * u, sh: false });
      T(D.big ? D.big.value : '', W / 2, y + 200 * u, { s: 120 * u, f: F.osw, w: 700, a: 'center', m: w - 80 * u, sh: false });
      T(D.big ? D.big.label + (D.big.unit ? ' · ' + D.big.unit : '') : '', W / 2, y + 246 * u, { s: 26 * u, w: 600, a: 'center', c: D.p.sub, sh: false });
      line(x + 60 * u, y + 280 * u, x + w - 60 * u, y + 280 * u, D.p.dark ? 'rgba(255,255,255,.3)' : 'rgba(0,0,0,.15)', 2 * u);
      D.rest.slice(0, n).forEach(function (it, i) { var cx = x + w / 4 + (i % 2) * w / 2, cy = y + 350 * u + Math.floor(i / 2) * 120 * u; T(vu(it), cx, cy, { s: 44 * u, w: 800, a: 'center', m: w / 2 - 40 * u, sh: false }); T(it.label, cx, cy + 36 * u, { s: 22 * u, w: 500, a: 'center', c: D.p.sub, sh: false }); });
    } },
    { k: 'tilt', n: '기울인 숫자', mk: 'tr', d: function () {
      var u = D.u, W = D.W, H = D.H, b = D.big; scrim(false, 0.4);
      X.save(); X.translate(W / 2, H * 0.72); X.rotate(-8 * Math.PI / 180);
      setFont(280 * u, F.heavy, 400, 1); var t = b ? b.value : D.title, tw = X.measureText(t).width, s = Math.min(280 * u, 280 * u * (W - 80 * u) / tw);
      setFont(s, F.heavy, 400, 1); X.textAlign = 'center'; X.lineWidth = 4 * u; X.strokeStyle = D.p.fg; X.strokeText(t, 14 * u, 14 * u);
      T(t, 0, 0, { s: s, f: F.heavy, w: 400, i: 1, a: 'center' });
      T((b ? b.label + (b.unit ? ' ' + b.unit : '') : '') + '   ' + D.rest.slice(0, 2).map(vu).join('   '), 0, 120 * u, { s: 36 * u, w: 800, a: 'center', m: W - 120 * u });
      X.restore(); T(D.title + ' · ' + D.date, 64 * u, H - 70 * u, { s: 26 * u, w: 600, c: D.p.sub, m: W - 128 * u });
    } },
    { k: 'split', n: '아래 색 면', mk: 'br', rect: function (W, H) { return { x: 0, y: 0, w: W, h: H * 0.64 }; }, d: function () {
      var u = D.u, W = D.W, H = D.H, y0 = H * 0.64; X.fillStyle = D.p.block; X.fillRect(0, y0, W, H - y0);
      var fg = D.p.dark ? D.p.fg : '#141414', sub = D.p.dark ? D.p.sub : 'rgba(20,20,20,.65)';
      T(D.title, 64 * u, y0 + 90 * u, { s: 42 * u, w: 800, c: fg, sh: false, m: W - 128 * u }); T(D.date, 64 * u, y0 + 136 * u, { s: 24 * u, w: 500, c: sub, sh: false });
      var cw = (W - 128 * u) / 2; D.all.slice(0, 4).forEach(function (it, i) { var x = 64 * u + (i % 2) * cw, y = y0 + 250 * u + Math.floor(i / 2) * 140 * u * Math.min(1, (H - y0) / (690 * u)); T(vu(it), x, y, { s: 64 * u, f: F.cond, w: 400, c: fg, sh: false, l: 1, m: cw - 20 * u }); T(it.label, x, y + 38 * u, { s: 24 * u, w: 600, c: sub, sh: false }); });
    } },
    { k: 'cert', n: '기록증', mk: 'bc', d: function () {
      var u = D.u, W = D.W, H = D.H, m = 44 * u; X.fillStyle = D.p.dark ? 'rgba(0,0,0,.38)' : 'rgba(255,255,255,.45)'; X.fillRect(0, 0, W, H);
      X.strokeStyle = D.p.fg; X.lineWidth = 4 * u; X.strokeRect(m, m, W - m * 2, H - m * 2); X.lineWidth = 1.5 * u; X.strokeRect(m + 16 * u, m + 16 * u, W - m * 2 - 32 * u, H - m * 2 - 32 * u);
      var cy = H * 0.3; T('운동 기록증', W / 2, cy, { s: 76 * u, f: F.kser, w: 800, a: 'center', l: 6 }); T(D.date, W / 2, cy + 60 * u, { s: 28 * u, w: 500, a: 'center', c: D.p.sub });
      T(D.title, W / 2, cy + 160 * u, { s: 40 * u, f: F.kser, w: 800, a: 'center', m: W - 240 * u });
      T(D.big ? vu(D.big) : '', W / 2, cy + 320 * u, { s: 130 * u, f: F.serif, w: 800, i: 1, a: 'center', m: W - 240 * u });
      D.rest.slice(0, 4).forEach(function (it, i) { var y = cy + 420 * u + i * 62 * u; T(it.label, W / 2 - 24 * u, y, { s: 30 * u, f: F.kser, w: 800, a: 'right', c: D.p.sub }); T(vu(it), W / 2 + 24 * u, y, { s: 32 * u, w: 700 }); });
    } },
    { k: 'stack', n: '큰 글자 쌓기', mk: 'tr', d: function () {
      var u = D.u, H = D.H, W = D.W, it = D.all.slice(0, 4), y = H - 90 * u; scrim(false, 0.5);
      for (var i = it.length - 1; i >= 0; i--) { var s = i === 0 ? 220 * u : 110 * u; T(it[i].value, 60 * u, y, { s: s, f: F.cond, w: 400, l: 2, m: W * 0.7 }); T(it[i].label + (it[i].unit ? ' ' + it[i].unit : ''), W - 60 * u, y - s * 0.12, { s: 26 * u, w: 700, a: 'right', c: D.p.sub }); y -= s * 0.9 + 6 * u; }
      T(D.title, 60 * u, y - 20 * u, { s: 34 * u, w: 800, m: W - 120 * u });
    } }
  ];
  var BYK = {}; ST.forEach(function (s) { BYK[s.k] = s; });

  /* ---------- 사진 효과(바꿀 때 한 번만 계산) ---------- */
  function filtered(img, f) {
    var mx = 2200, sc = Math.min(1, mx / Math.max(img.width, img.height)), w = Math.round(img.width * sc), h = Math.round(img.height * sc);
    var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); g.drawImage(img, 0, 0, w, h);
    if (f === 'none') return c;
    var d = g.getImageData(0, 0, w, h), p = d.data, i, r, gg, b, l;
    for (i = 0; i < p.length; i += 4) {
      r = p[i]; gg = p[i + 1]; b = p[i + 2]; l = 0.299 * r + 0.587 * gg + 0.114 * b;
      if (f === 'mono') { l = (l - 128) * 1.12 + 128; r = gg = b = l; }
      else if (f === 'warm') { r = r * 1.08 + 10; gg = gg * 1.02 + 4; b = b * 0.9; }
      else if (f === 'cool') { r = r * 0.92; gg = gg * 1.0 + 2; b = b * 1.08 + 10; }
      else if (f === 'vivid') { r = l + (r - l) * 1.35; gg = l + (gg - l) * 1.35; b = l + (b - l) * 1.35; r = (r - 128) * 1.1 + 128; gg = (gg - 128) * 1.1 + 128; b = (b - 128) * 1.1 + 128; }
      else if (f === 'fade') { r = l + (r - l) * 0.7; gg = l + (gg - l) * 0.7; b = l + (b - l) * 0.7; r = r * 0.85 + 34; gg = gg * 0.85 + 30; b = b * 0.85 + 26; }
      else if (f === 'dark') { r *= 0.72; gg *= 0.72; b *= 0.72; }
      p[i] = r < 0 ? 0 : r > 255 ? 255 : r; p[i + 1] = gg < 0 ? 0 : gg > 255 ? 255 : gg; p[i + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
    }
    g.putImageData(d, 0, 0); return c;
  }

  /* ---------- 한 장 그리기 ---------- */
  var E = null;   /* 편집 상태 */
  var LOGO = {};
  function logo(dark) {
    var k = dark ? 'dark' : 'light'; if (LOGO[k]) return LOGO[k].ok ? LOGO[k].img : null;
    LOGO[k] = { ok: false };
    fetch('/brand/workout-on-' + k + '.svg').then(function (r) { return r.text(); }).then(function (t) {
      var m = /viewBox="0 0 (\d+) (\d+)"/.exec(t); if (m) t = t.replace(m[0], 'viewBox="60 60 ' + (+m[1] - 120) + ' ' + (+m[2] - 120) + '"').replace(/width="\d+" height="\d+"/, 'width="' + (+m[1] - 120) + '" height="' + (+m[2] - 120) + '"');
      var img = new Image(); img.onload = function () { LOGO[k].ok = true; LOGO[k].img = img; if (E) paint(); }; img.src = URL.createObjectURL(new Blob([t], { type: 'image/svg+xml' }));
    }).catch(function () {});
    return null;
  }
  function paint(cv, sk, opt) {
    cv = cv || E.cv; var st = BYK[sk || E.style] || ST[0], R = RATIO[E.ratio], small = !!opt;
    var Wd = small ? opt.w : R[0], Hd = small ? Math.round(opt.w * R[1] / R[0]) : R[1];
    if (cv.width !== Wd) cv.width = Wd; if (cv.height !== Hd) cv.height = Hd;
    X = cv.getContext('2d'); X.setTransform(1, 0, 0, 1, 0, 0); X.clearRect(0, 0, Wd, Hd);
    var p = Object.assign({}, PAL[E.pal]); if (E.pal === 'gold') { p.fg = gold(); p.sub = p.fg; }
    var on = E.items.filter(function (it) { return it.on && String(it.value).trim(); });
    var big = on.filter(function (it) { return it.id === E.big; })[0] || on[0] || null;
    D = { W: Wd, H: Hd, u: Wd / 1080, p: p, all: on, big: big, rest: on.filter(function (it) { return it !== big; }), title: E.title, date: E.date, dt: E.dt, route: E.showRoute ? E.route : null, shade: true };
    /* 바탕: 스타일 바탕색 → 사진(없으면 고른 색의 그라데이션) */
    var rc = st.rect ? st.rect(Wd, Hd) : { x: 0, y: 0, w: Wd, h: Hd };
    if (st.bg) { X.fillStyle = st.bg; X.fillRect(0, 0, Wd, Hd); }
    if (E.photoF) {
      var im = E.photoF, sc = Math.max(rc.w / im.width, rc.h / im.height) * E.zoom, dw = im.width * sc, dh = im.height * sc;
      var mxX = (dw - rc.w) / 2, mxY = (dh - rc.h) / 2, k = Wd / 1080;
      E.ox = Math.max(-mxX / k, Math.min(mxX / k, E.ox)); E.oy = Math.max(-mxY / k, Math.min(mxY / k, E.oy));
      X.save(); X.beginPath(); X.rect(rc.x, rc.y, rc.w, rc.h); X.clip(); X.drawImage(im, rc.x + (rc.w - dw) / 2 + E.ox * k, rc.y + (rc.h - dh) / 2 + E.oy * k, dw, dh); X.restore();
    } else { var g = X.createLinearGradient(0, rc.y, rc.w * 0.4, rc.y + rc.h); g.addColorStop(0, p.bg[0]); g.addColorStop(1, p.bg[1]); X.fillStyle = g; X.fillRect(rc.x, rc.y, rc.w, rc.h); D.shade = false; }
    try { st.d(); } catch (e) { if (window.console) console.warn('snap style', st.k, e); }
    X.shadowColor = 'transparent'; X.shadowBlur = 0; ls(0);
    if (E.mark) {
      var dk = st.bg ? false : st.k === 'split' && /[bc]/.test(st.mk) ? !!p.dark : !!p.dark, lg = logo(dk);
      if (lg) { var lh = 26 * D.u, lw = lg.width / lg.height * lh, m = 44 * D.u, pos = st.mk || 'br', lx = pos === 'tl' || pos === 'bl' ? m : pos === 'bc' ? (Wd - lw) / 2 : Wd - m - lw, ly = pos[0] === 't' ? m : Hd - m - lh;
        if (st.k === 'film') ly = pos[0] === 't' ? Hd * 0.075 + m * 0.6 : ly;
        if (st.k === 'cert') ly = Hd - 150 * D.u;
        X.globalAlpha = 0.92; X.drawImage(lg, lx, ly, lw, lh); X.globalAlpha = 1; }
    }
  }

  /* ---------- 편집 화면 ---------- */
  var CSS = '.wks{position:fixed;inset:0;z-index:2147480000;background:var(--bg);color:var(--ink);display:flex;flex-direction:column;font-family:inherit}'
    + '.wks-h{display:flex;align-items:center;gap:10px;padding:calc(10px + env(safe-area-inset-top)) 14px 10px;border-bottom:1px solid var(--hair)}.wks-h b{flex:1;font-size:16px}.wks-h button{min-height:40px}'
    + '.wks-b{flex:1;overflow:auto;-webkit-overflow-scrolling:touch;padding:12px 14px 18px}'
    + '.wks-pv{display:flex;justify-content:center;background:var(--coal);border:1px solid var(--hair);border-radius:16px;padding:10px;touch-action:none}'
    + '.wks-pv canvas{display:block;max-width:100%;max-height:52vh;width:auto;height:auto;border-radius:6px;cursor:grab;box-shadow:0 8px 30px -12px rgba(0,0,0,.6)}'
    + '.wks-sec{margin-top:16px}.wks-sec>h3{font-size:13.5px;margin:0 0 8px;color:var(--ink)}.wks-sec>p{font-size:12.5px;color:var(--mid);margin:6px 0 0}'
    + '.wks-ch{display:flex;flex-wrap:wrap;gap:6px}.wks-ch button{min-height:38px;padding:0 13px;border-radius:999px;border:1px solid var(--hair2);background:var(--surf);color:var(--ink);font:inherit;font-size:13px;font-weight:600;cursor:pointer}'
    + '.wks-ch button[aria-pressed=true]{background:var(--gold);border-color:var(--gold);color:var(--goldink)}'
    + '.wks-th{display:flex;gap:10px;overflow-x:auto;padding:2px 2px 8px;scroll-snap-type:x proximity}.wks-th button{flex:none;display:flex;flex-direction:column;align-items:center;gap:5px;padding:0;border:0;background:none;color:var(--ink);font:inherit;font-size:12px;font-weight:600;cursor:pointer;scroll-snap-align:start}'
    + '.wks-th canvas{display:block;width:78px;height:auto;border-radius:8px;border:2px solid transparent}.wks-th button[aria-pressed=true] canvas{border-color:var(--gold)}.wks-th button[aria-pressed=true] span{color:var(--gold)}'
    + '.wks-sw{display:inline-block;width:14px;height:14px;border-radius:50%;margin-right:6px;vertical-align:-2px;border:1px solid var(--hair2)}'
    + '.wks-row{display:grid;grid-template-columns:auto 1fr 1fr 64px;gap:6px;align-items:center;margin-bottom:6px}.wks-row input[type=text]{min-width:0;min-height:40px;padding:0 10px;border-radius:10px;border:1px solid var(--hair2);background:var(--surf);color:var(--ink);font:inherit;font-size:14px}'
    + '.wks-row input[type=checkbox]{width:22px;height:22px;accent-color:var(--gold)}.wks-in{width:100%;min-height:44px;padding:0 12px;border-radius:10px;border:1px solid var(--hair2);background:var(--surf);color:var(--ink);font:inherit;font-size:15px;margin-bottom:6px;box-sizing:border-box}'
    + '.wks-rg{width:100%;accent-color:var(--gold)}.wks-f{display:flex;gap:8px;padding:10px 14px calc(10px + env(safe-area-inset-bottom));border-top:1px solid var(--hair);background:var(--bg)}.wks-f .btn{flex:1;min-height:50px}'
    + '.wks-res{margin-top:12px;text-align:center}.wks-res img{max-width:70%;border-radius:8px;border:1px solid var(--hair2)}.wks-res p{font-size:12.5px;color:var(--mid);margin-top:6px}';
  var cssOn = false, fontsOn = false;
  function fonts() {
    if (fontsOn) return; fontsOn = true;
    var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = GF; l.onload = function () {
      var fs = ['400 40px "Bebas Neue"', '700 40px "Oswald"', '400 40px "Archivo Black"', '700 40px "Space Mono"', 'italic 800 40px "Playfair Display"', '800 40px "Nanum Myeongjo"', '400 40px "Nanum Pen Script"', '400 40px "Black Han Sans"', '700 40px "Pretendard Variable"'];
      Promise.all(fs.map(function (f) { return document.fonts && document.fonts.load ? document.fonts.load(f, '0123456789.:km가나다기록') .catch(function () {}) : null; })).then(function () { if (E) { paint(); thumbs(); } });
    }; document.head.appendChild(l);
  }
  function pref(v) { if (v) { try { localStorage.setItem('wk-snap-pref', JSON.stringify(v)); } catch (e) {} return; } return lsJ('wk-snap-pref') || {}; }
  function open(sid) {
    var g = gather(sid); if (!g) return toast('운동 기록을 찾지 못했습니다', true);
    if (!cssOn) { var s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); cssOn = true; }
    fonts();
    var pf = pref();
    E = { sid: sid, items: g.items, big: g.big, title: g.title, date: g.date, dt: g.dt, route: g.route, showRoute: false, photo: null, photoF: null, filt: 'none', zoom: 1, ox: 0, oy: 0,
      style: BYK[pf.style] ? pf.style : 'big', pal: PAL[pf.pal] ? pf.pal : 'white', ratio: RATIO[pf.ratio] ? pf.ratio : 'r916', mark: pf.mark !== false };
    var ov = document.createElement('div'); ov.className = 'wks'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', '기록 사진 만들기');
    ov.innerHTML = '<div class="wks-h"><b>기록 사진 만들기</b><button type="button" class="btn sm" data-x="close">닫기</button></div>'
      + '<div class="wks-b"><div class="wks-pv"><canvas aria-label="미리보기 — 끌어서 사진 위치를 맞춥니다"></canvas></div>'
      + '<div class="wks-sec"><h3>사진</h3><div class="wks-ch"><button type="button" data-x="cam" aria-pressed="false" data-ds-new="2026-11-14">사진 찍기</button><button type="button" data-x="pick" aria-pressed="false">사진 고르기</button><button type="button" data-x="nophoto" aria-pressed="true">사진 없이</button></div><input type="file" accept="image/*" hidden data-x="file"><input type="file" accept="image/*" capture="environment" hidden data-x="camfile">'
      + '<div data-x="pctl" hidden><div class="wks-ch" style="margin-top:8px">' + FILT.map(function (f) { return '<button type="button" data-filt="' + f[0] + '" aria-pressed="' + (f[0] === 'none') + '">' + f[1] + '</button>'; }).join('') + '</div>'
      + '<label style="display:block;margin-top:10px;font-size:12.5px;color:var(--mid)">확대<input class="wks-rg" type="range" min="1" max="3" step="0.01" value="1" data-x="zoom"></label><p style="font-size:12.5px;color:var(--mid);margin-top:4px">미리보기를 손가락으로 끌면 사진 위치가 움직입니다.</p></div>'
      + '<p>사진은 이 기기 안에서만 꾸미고, DATASMITH 로 보내거나 저장하지 않습니다.</p></div>'
      + '<div class="wks-sec"><h3>스타일</h3><div class="wks-th" data-x="th">' + ST.map(function (s) { return '<button type="button" data-st="' + s.k + '" aria-pressed="' + (s.k === E.style) + '"><canvas></canvas><span>' + esc(s.n) + '</span></button>'; }).join('') + '</div></div>'
      + '<div class="wks-sec"><h3>글자 색</h3><div class="wks-ch" data-x="pal">' + Object.keys(PAL).map(function (k) { var c = k === 'gold' ? gold() : PAL[k].fg; return '<button type="button" data-pal="' + k + '" aria-pressed="' + (k === E.pal) + '"><i class="wks-sw" style="background:' + c + '"></i>' + PAL[k].n + '</button>'; }).join('') + '</div></div>'
      + '<div class="wks-sec"><h3>크기</h3><div class="wks-ch" data-x="ratio">' + Object.keys(RATIO).map(function (k) { return '<button type="button" data-ratio="' + k + '" aria-pressed="' + (k === E.ratio) + '">' + RATIO[k][2] + '</button>'; }).join('') + '</div></div>'
      + '<div class="wks-sec"><h3>기록 내용</h3><input class="wks-in" type="text" maxlength="30" data-x="title" aria-label="제목"><input class="wks-in" type="text" maxlength="30" data-x="date" aria-label="날짜">'
      + '<p style="font-size:13px;color:var(--ink);margin:6px 0">크게 보일 값</p><div class="wks-ch" data-x="big" style="margin-bottom:10px"></div><div data-x="rows"></div>'
      + '<button type="button" class="btn sm" data-x="add">+ 항목 추가</button><p>값은 이 사진에만 쓰이고, 운동 기록은 바뀌지 않습니다. 시계로 잰 고도·케이던스 같은 값은 「항목 추가」로 적을 수 있습니다.</p></div>'
      + '<div class="wks-sec"><h3>그 밖에</h3><label style="display:flex;gap:8px;align-items:center;font-size:14px;min-height:40px"><input type="checkbox" data-x="mark"' + (E.mark ? ' checked' : '') + ' style="width:22px;height:22px;accent-color:var(--gold)"> DATASMITH 표시 넣기</label>'
      + (E.route ? '<label style="display:flex;gap:8px;align-items:center;font-size:14px;min-height:40px"><input type="checkbox" data-x="route" style="width:22px;height:22px;accent-color:var(--gold)"> 코스 선 넣기 (「코스 선」 스타일)</label><p>코스 모양으로 사는 곳이 짐작될 수 있습니다. 집 앞에서 시작한 코스라면 넣지 않는 것을 권합니다.</p>' : '')
      + '</div><div class="wks-res" data-x="res"></div></div>'
      + '<div class="wks-f"><button type="button" class="btn" data-x="dl">내려받기</button><button type="button" class="btn pri" data-x="share">사진 저장·공유</button></div>';
    document.body.appendChild(ov); E.ov = ov; E.cv = ov.querySelector('.wks-pv canvas');
    var q = function (k) { return ov.querySelector('[data-x="' + k + '"]'); };
    q('title').value = E.title; q('date').value = E.date;
    function rows() {
      bigs();
      q('rows').innerHTML = E.items.map(function (it, i) { return '<div class="wks-row"><input type="checkbox" data-r="on" data-i="' + i + '"' + (it.on ? ' checked' : '') + ' aria-label="' + esc(it.label) + ' 넣기"><input type="text" maxlength="12" data-r="label" data-i="' + i + '" value="' + esc(it.label) + '" aria-label="항목 이름"><input type="text" maxlength="16" data-r="value" data-i="' + i + '" value="' + esc(it.value) + '" aria-label="값"><input type="text" maxlength="6" data-r="unit" data-i="' + i + '" value="' + esc(it.unit) + '" aria-label="단위"></div>'; }).join('');
    }
    function bigs() { q('big').innerHTML = E.items.map(function (it) { return '<button type="button" data-big="' + esc(it.id) + '" aria-pressed="' + (it.id === E.big) + '">' + esc(it.label || '(이름 없음)') + '</button>'; }).join(''); }
    rows();
    var raf = 0; function redraw(t) { if (raf) return; raf = requestAnimationFrame(function () { raf = 0; paint(); if (t) thumbs(); }); }
    var tt = 0; function later() { clearTimeout(tt); tt = setTimeout(thumbs, 350); }
    function press(box, attr, v) { box.querySelectorAll('[' + attr + ']').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute(attr) === v)); }); }
    function save() { pref({ style: E.style, pal: E.pal, ratio: E.ratio, mark: E.mark }); }
    ov.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return; var x = b.getAttribute('data-x');
      if (x === 'close') return close();
      if (x === 'pick') return q('file').click();
      if (x === 'cam') return q('camfile').click();
      if (x === 'nophoto') { E.photo = E.photoF = null; q('pctl').hidden = true; press(b.parentNode, 'data-x', 'nophoto'); return redraw(1); }
      if (x === 'add') { if (E.items.length >= 10) return toast('항목은 10개까지 넣을 수 있습니다', true); E.items.push({ id: 'c' + Date.now(), label: '', value: '', unit: '', on: true }); rows(); var ins = q('rows').querySelectorAll('[data-r="label"]'); if (ins.length) ins[ins.length - 1].focus(); return; }
      if (x === 'dl') return out(false);
      if (x === 'share') return out(true);
      if (b.hasAttribute('data-st')) { E.style = b.getAttribute('data-st'); press(q('th'), 'data-st', E.style); if (E.style === 'route' && E.route && !E.showRoute && q('route')) { /* 코스는 이용자가 직접 켤 때만 */ } save(); return redraw(); }
      if (b.hasAttribute('data-big')) { E.big = b.getAttribute('data-big'); press(q('big'), 'data-big', E.big); return redraw(1); }
      if (b.hasAttribute('data-pal')) { E.pal = b.getAttribute('data-pal'); press(q('pal'), 'data-pal', E.pal); save(); return redraw(1); }
      if (b.hasAttribute('data-ratio')) { E.ratio = b.getAttribute('data-ratio'); press(q('ratio'), 'data-ratio', E.ratio); E.ox = E.oy = 0; save(); return redraw(1); }
      if (b.hasAttribute('data-filt')) { E.filt = b.getAttribute('data-filt'); press(b.parentNode, 'data-filt', E.filt); if (E.photo) { E.photoF = filtered(E.photo, E.filt); redraw(1); } return; }
    });
    ov.addEventListener('input', function (e) {
      var t = e.target, x = t.getAttribute('data-x'), r = t.getAttribute('data-r');
      if (x === 'title') E.title = t.value; else if (x === 'date') E.date = t.value; else if (x === 'zoom') E.zoom = +t.value;
      else if (x === 'mark') { E.mark = t.checked; save(); } else if (x === 'route') E.showRoute = t.checked;
      else if (r) { var it = E.items[+t.getAttribute('data-i')]; if (!it) return; if (r === 'on') it.on = t.checked; else it[r] = t.value; if (r === 'label') { var o = q('big').querySelector('[data-big="' + it.id + '"]'); if (o) o.textContent = it.label || '(이름 없음)'; } }
      else return;
      redraw(); later();
    });
    ov.addEventListener('change', function (e) { var t = e.target; if (t.getAttribute('data-r') === 'on' || t.getAttribute('data-x') === 'mark' || t.getAttribute('data-x') === 'route') { redraw(1); } });
    function take(f, how) {
      if (!/^image\//.test(f.type) && !/\.(jpe?g|png|webp|heic|heif)$/i.test(f.name)) return toast('사진 파일을 골라 주시길 바랍니다', true);
      var url = URL.createObjectURL(f), img = new Image();
      img.onload = function () { E.photo = img; E.photoF = filtered(img, E.filt); E.zoom = 1; E.ox = E.oy = 0; q('zoom').value = 1; q('pctl').hidden = false; press(q('pick').parentNode, 'data-x', how); redraw(1); setTimeout(function () { URL.revokeObjectURL(url); }, 4000); };
      img.onerror = function () { URL.revokeObjectURL(url); toast('이 사진을 열지 못했습니다. 다른 사진(JPG·PNG)을 골라 주시길 바랍니다', true); };
      img.src = url;
    }
    q('file').addEventListener('change', function () { var f = this.files && this.files[0]; this.value = ''; if (f) take(f, 'pick'); });
    q('camfile').addEventListener('change', function () { var f = this.files && this.files[0]; this.value = ''; if (f) take(f, 'cam'); });
    /* 끌어서 위치 · 두 손가락으로 확대 */
    var pts = {}, last = null, pinch = 0;
    E.cv.addEventListener('pointerdown', function (e) { if (!E.photoF) return; E.cv.setPointerCapture(e.pointerId); pts[e.pointerId] = [e.clientX, e.clientY]; last = null; pinch = 0; });
    E.cv.addEventListener('pointermove', function (e) {
      if (!pts[e.pointerId] || !E.photoF) return; var k = 1080 / E.cv.getBoundingClientRect().width, p0 = pts[e.pointerId]; pts[e.pointerId] = [e.clientX, e.clientY];
      var ids = Object.keys(pts);
      if (ids.length >= 2) { var a = pts[ids[0]], b = pts[ids[1]], dd = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) { E.zoom = Math.max(1, Math.min(3, E.zoom * dd / pinch)); q('zoom').value = E.zoom; } pinch = dd; }
      else { E.ox += (e.clientX - p0[0]) * k; E.oy += (e.clientY - p0[1]) * k; }
      redraw();
    });
    function up(e) { delete pts[e.pointerId]; pinch = 0; if (!Object.keys(pts).length) later(); }
    E.cv.addEventListener('pointerup', up); E.cv.addEventListener('pointercancel', up);
    function key(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', key, true);
    function close() { document.removeEventListener('keydown', key, true); ov.remove(); E = null; }
    paint(); thumbs(); logo(true); logo(false);
    setTimeout(function () { try { var th = q('th'), sb = th.querySelector('[data-st="' + E.style + '"]'); th.scrollLeft = Math.max(0, sb.offsetLeft - th.clientWidth / 2 + sb.clientWidth / 2); } catch (e) {} }, 60);
  }
  function thumbs() {
    if (!E) return;
    E.ov.querySelectorAll('[data-st]').forEach(function (b) { var c = b.querySelector('canvas'); paint(c, b.getAttribute('data-st'), { w: 156 }); });
    paint();
  }
  function fname() { var d = E.dt; return '운동기록_' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '_' + E.style + '.jpg'; }
  function out(share) {
    paint(); var cv = E.cv, name = fname();
    cv.toBlob(function (blob) {
      if (!blob) return toast('사진을 만들지 못했습니다. 다시 눌러 주시길 바랍니다', true);
      var file = null; try { file = new File([blob], name, { type: 'image/jpeg' }); } catch (e) {}
      if (share && file && navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file] }).then(function () { toast('공유 화면을 열었습니다'); }).catch(function (e) { if (e && e.name !== 'AbortError') dl(blob, name); });
        return;
      }
      dl(blob, name);
    }, 'image/jpeg', 0.92);
  }
  function dl(blob, name) {
    var url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    var res = E && E.ov.querySelector('[data-x="res"]');
    if (res) res.innerHTML = '<img alt="만든 기록 사진" src="' + url + '"><p>내려받기가 되지 않으면 위 사진을 길게 눌러 저장하시길 바랍니다.</p>';
    toast('사진을 내려받았습니다');
  }

  ACT.snap = function (b) { open(b.getAttribute('data-v')); };
  function dashCard() {
    var d = C.done(); if (!d.length) return '';
    return '<div class="card" data-ds-new="' + NEW + '"><h2 data-fold-label="인증 사진">운동 인증 사진 만들기</h2><p class="sub">운동 기록을 사진 위에 얹어 저장합니다. 큰 숫자·영수증·필름·폴라로이드 등 16가지 스타일, 사진은 기기 밖으로 나가지 않습니다.</p><button class="btn pri" data-act="snap" data-v="' + esc(d[0].id) + '" style="width:100%">마지막 운동으로 만들기</button></div>';
  }
  window.WK_SNAP = { open: open, dashCard: dashCard, _gather: gather, _styles: ST.map(function (s) { return s.k; }) };
})();
