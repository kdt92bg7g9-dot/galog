/* DATASMITH 공방 — 픽셀 그림 엔진 (v3.19.0)
   · 복셀 상자를 비스듬한(2:1) 시점의 낮은 해상도 그림(288×190)으로 그린 뒤, 정수 배로 키워 또렷한 픽셀 그림으로 보여 줍니다.
   · 깊이 버퍼로 앞뒤를 가리고, 같은 크기의 「누름 버퍼」에 무엇이 그려졌는지 적어 두어 누른 곳의 물건을 정확히 찾습니다.
   · 아바타·반려동물은 빈 칸 사이를 천천히 걸어 다닙니다(꾸미기 중에는 제자리). 화면이 안 보이면 멈춥니다.
   · 바깥으로 보내는 것 없음. 색은 아이템 그림의 색이고 화면(UI) 색이 아닙니다. */
(function (root) {
  'use strict';
  var C = root.WS_CAT;
  var W = 288, H = 220, OX = 144, OY = 62, N = 7, T = 16, S = 1.25;
  var colCache = {};
  function rgb(hex) { var c = colCache[hex]; if (c) return c; var n = parseInt(String(hex).slice(1), 16); c = colCache[hex] = [n >> 16 & 255, n >> 8 & 255, n & 255]; return c; }
  function hash(a, b, c) { var h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  function rot(boxes, r, fw, fd) {
    if (!r) return boxes; var Wd = fw * T, Dd = fd * T;
    return boxes.map(function (b) {
      var x = b[0], y = b[1], w = b[3], d = b[4];
      if (r === 1) return [Dd - y - d, x, b[2], d, w, b[5], b[6], b[7]];
      if (r === 2) return [Wd - x - w, Dd - y - d, b[2], w, d, b[5], b[6], b[7]];
      return [y, Wd - x - w, b[2], d, w, b[5], b[6], b[7]];
    });
  }

  function Stage(canvas, opt) {
    opt = opt || {};
    var self = this, ctx = canvas.getContext('2d'), low = document.createElement('canvas'); low.width = W; low.height = H;
    var lctx = low.getContext('2d'), img = lctx.createImageData(W, H), px32 = new Uint32Array(img.data.buffer);
    var col = new Uint32Array(W * H), dep = new Float32Array(W * H), hit = new Int32Array(W * H);
    var sCol = new Uint32Array(W * H), sDep = new Float32Array(W * H), sHit = new Int32Array(W * H);
    var layout = null, avatar = null, actors = [], occ = new Int32Array(N * N), dirty = true, raf = 0, last = 0, running = false, need = true, arriveCb = null;
    var edit = !!opt.edit, sel = -1, ghost = null, grid = false, k = 1, onTap = null, onRender = null, anchors = [], locked = {};
    var bg = opt.bg || 0;   /* 0 = 투명 */
    function pack(r, g, b) { return (255 << 24 | b << 16 | g << 8 | r) >>> 0; }
    function clear() { col.fill(bg); dep.fill(-1e9); hit.fill(0); }
    /* 볼록 사각형 칠하기: 픽셀 가운데가 안에 있으면 칠함(번짐 없음) */
    function face(P, face, c, x0, y0, z0, n, id, rgbv) {
      var minY = Math.min(P[0][1], P[1][1], P[2][1], P[3][1]), maxY = Math.max(P[0][1], P[1][1], P[2][1], P[3][1]);
      var ys = Math.max(0, Math.ceil(minY - 0.5)), ye = Math.min(H - 1, Math.floor(maxY - 0.5));
      var mul = face === 0 ? 1 : face === 1 ? 0.84 : 0.68;
      for (var y = ys; y <= ye; y++) {
        var yc = y + 0.5, xl = 1e9, xr = -1e9;
        for (var e = 0; e < 4; e++) {
          var a = P[e], b = P[(e + 1) & 3];
          if ((a[1] <= yc && b[1] >= yc) || (b[1] <= yc && a[1] >= yc)) {
            if (a[1] === b[1]) { xl = Math.min(xl, a[0], b[0]); xr = Math.max(xr, a[0], b[0]); }
            else { var t = (yc - a[1]) / (b[1] - a[1]), xx = a[0] + t * (b[0] - a[0]); if (xx < xl) xl = xx; if (xx > xr) xr = xx; }
          }
        }
        if (xl > xr) continue;
        var xs = Math.max(0, Math.ceil(xl - 0.5)), xe = Math.min(W - 1, Math.floor(xr - 0.5)), py = (yc - OY) / S;
        for (var x = xs; x <= xe; x++) {
          var pxx = (x + 0.5 - OX) / S, vx, vy, vz;
          if (face === 0) { vz = z0; vx = (pxx + 2 * (py + vz)) / 2; vy = (2 * (py + vz) - pxx) / 2; }
          else if (face === 2) { vx = x0; vy = vx - pxx; vz = (vx + vy) / 2 - py; }
          else { vy = y0; vx = pxx + vy; vz = (vx + vy) / 2 - py; }
          var d = vx + vy + vz + (face === 0 ? 0.001 : 0), i = y * W + x;
          if (d < dep[i]) continue;
          dep[i] = d; hit[i] = id;
          var m = mul; if (n) m *= 1 + n * (hash(Math.floor(vx + 1e-4), Math.floor(vy + 1e-4), Math.floor(vz + 1e-4) + face * 7) - 0.5) * 2;
          var r = rgbv[0] * m, g = rgbv[1] * m, bb = rgbv[2] * m;
          col[i] = pack(r > 255 ? 255 : r | 0, g > 255 ? 255 : g | 0, bb > 255 ? 255 : bb | 0);
        }
      }
    }
    function P(vx, vy, vz) { return [OX + S * (vx - vy), OY + S * ((vx + vy) / 2 - vz)]; }
    function box(b, ox, oy, oz, id) {
      var x = b[0] + ox, y = b[1] + oy, z = b[2] + oz, w = b[3], d = b[4], h = b[5], c = rgb(b[6]), n = b[7];
      face([P(x, y, z + h), P(x + w, y, z + h), P(x + w, y + d, z + h), P(x, y + d, z + h)], 0, null, 0, 0, z + h, n, id, c);
      face([P(x + w, y, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x + w, y, z + h)], 2, null, x + w, 0, 0, n, id, c);
      face([P(x, y + d, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x, y + d, z + h)], 1, null, 0, y + d, 0, n, id, c);
    }
    function itemBoxes(it, r) { var d = C.BY[it[0]]; if (!d || !d.m) return []; return rot(d.m, r == null ? (it[3] || 0) : r, d.fw, d.fd); }
    function floorCol(key, tx, ty) {
      var d = C.BY[key] || C.BY.fl_grass;
      if (d.rainbow) { var hue = ((tx + ty) * 40) % 360, s = 0.55, l = 0.68, a = s * Math.min(l, 1 - l); var f = function (nn) { var kk = (nn + hue / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(kk - 3, 9 - kk, 1)))); }; return '#' + [f(0), f(8), f(4)].map(function (v) { return (v < 16 ? '0' : '') + v.toString(16); }).join(''); }
      return d.col;
    }
    function drawStatic() {
      clear();
      box([0, 0, -11, N * T, N * T, 4, '#7A5236', 0.08], 0, 0, 0, 0);
      box([0, 0, -7, N * T, N * T, 4, '#9A6A44', 0.08], 0, 0, 0, 0);
      var fl = (layout && layout.fl) || [];
      for (var ty = 0; ty < N; ty++) for (var tx = 0; tx < N; tx++) {
        var key = fl[ty * N + tx] || 'fl_grass', d = C.BY[key] || C.BY.fl_grass, zt = key === 'fl_water' ? -0.8 : 0;
        box([tx * T, ty * T, -3, T, T, 3 + zt, floorCol(key, tx, ty), d.nz || 0.06], 0, 0, 0, 1000 + ty * N + tx);
      }
      occ.fill(-1);
      anchors = [];
      ((layout && layout.it) || []).forEach(function (it, idx) {
        var d = C.BY[it[0]]; if (!d || !d.m || d.walk) return;
        var r = it[3] || 0, fw = r & 1 ? d.fd : d.fw, fd = r & 1 ? d.fw : d.fd;
        for (var yy = 0; yy < fd; yy++) for (var xx = 0; xx < fw; xx++) { var q = (it[2] + yy) * N + it[1] + xx; if (q >= 0 && q < N * N) occ[q] = idx; }
        itemBoxes(it).forEach(function (b) { box(b, it[1] * T, it[2] * T, 0, idx + 1); });
        if (d.s) { var top = 0; d.m.forEach(function (b) { top = Math.max(top, b[2] + b[5]); }); var p = P(it[1] * T + fw * T / 2, it[2] * T + fd * T / 2, top + 3); anchors.push({ s: d.s, idx: idx, x: p[0], y: p[1], n: d.n }); }
      });
      sCol.set(col); sDep.set(dep); sHit.set(hit); dirty = false;
    }
    /* 걸어 다니는 것들: 아바타 + 반려동물 (v3.19.3 — 시간 기준으로 부드럽게, 길 찾아 걷기, 강아지는 가끔 사람을 따라감) */
    var SPD = { av: 2.1, pl: 2.1, pet: 2.9 }, extra = {}, extraN = 0, stars = [], sky = opt.sky !== false && !opt.still, wx = null;   /* 1초에 몇 칸 */
    function buildActors() {
      var old = {}; actors.forEach(function (a) { old[a.key] = a; });
      actors = [];
      var free = []; for (var q = 0; q < N * N; q++) if (occ[q] < 0) free.push(q);
      var A = old.av || { key: 'av', kind: 'av', x: 0, y: 0, r: 0, path: [], wait: 0.8, dist: 0 };
      if (!old.av) { var start = layout && layout.av0 != null ? layout.av0 : (free.indexOf(4 * N + 3) >= 0 ? 4 * N + 3 : free[Math.floor(free.length / 2)] || 0); A.x = start % N; A.y = Math.floor(start / N); }
      if (occ[Math.round(A.y) * N + Math.round(A.x)] >= 0 && free.length) { A.x = free[0] % N; A.y = Math.floor(free[0] / N); A.path = []; }
      if (arriveCb) A.onArrive = arriveCb;
      actors.push(A);
      Object.keys(extra).forEach(function (k) { var e = extra[k]; if (occ[Math.round(e.y) * N + Math.round(e.x)] >= 0 && free.length) { var f = free[Math.floor(Math.random() * free.length)]; e.x = f % N; e.y = Math.floor(f / N); e.path = []; } actors.push(e); });
      ((layout && layout.it) || []).forEach(function (it, idx) {
        var d = C.BY[it[0]]; if (!d || !d.walk) return;
        var key = 'pt' + idx, a = old[key] && old[key].k0 === it[0] ? old[key] : { key: key, kind: 'pet', k0: it[0], x: it[1], y: it[2], r: it[3] || 0, path: [], wait: 0.3 + Math.random() * 0.9, dist: 0 };
        a.idx = idx; if (edit) { a.x = it[1]; a.y = it[2]; a.path = []; } actors.push(a);
      });
    }
    function freeAt(x, y, me) {
      if (x < 0 || y < 0 || x >= N || y >= N) return false; if (occ[y * N + x] >= 0) return false;
      for (var i = 0; i < actors.length; i++) { var a = actors[i]; if (a === me) continue; var g = a.path.length ? a.path[a.path.length - 1] : [Math.round(a.x), Math.round(a.y)]; if (g[0] === x && g[1] === y) return false; }
      return true;
    }
    /* 빈 칸만 지나는 가장 짧은 길(가로·세로) */
    function route(a, tx, ty) {
      var sx = Math.round(a.x), sy = Math.round(a.y); if (sx === tx && sy === ty) return [];
      var prev = new Int32Array(N * N).fill(-2), qu = [sy * N + sx]; prev[sy * N + sx] = -1;
      while (qu.length) {
        var c = qu.shift(), cx = c % N, cy = (c / N) | 0; if (cx === tx && cy === ty) break;
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (dd) { var nx = cx + dd[0], ny = cy + dd[1], nq = ny * N + nx; if (nx < 0 || ny < 0 || nx >= N || ny >= N || prev[nq] !== -2 || occ[nq] >= 0) return; prev[nq] = c; qu.push(nq); });
      }
      var e = ty * N + tx; if (prev[e] === -2) return null;
      var out = []; while (e !== sy * N + sx && e >= 0) { out.unshift([e % N, (e / N) | 0]); e = prev[e]; }
      return out;
    }
    function wander(a) {
      var cand = [], sx = Math.round(a.x), sy = Math.round(a.y), av = actors[0];
      if (a.kind === 'pet' && av && Math.random() < 0.45) {   /* 사람 곁으로 */
        [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]].forEach(function (dd) { var x = Math.round(av.x) + dd[0], y = Math.round(av.y) + dd[1]; if (freeAt(x, y, a)) cand.push([x, y]); });
      }
      if (!cand.length) for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) { var dd2 = Math.abs(x - sx) + Math.abs(y - sy); if (dd2 >= 1 && dd2 <= (a.kind === 'av' ? 4 : 3) && freeAt(x, y, a)) cand.push([x, y]); }
      if (!cand.length) return;
      var t = cand[Math.floor(Math.random() * cand.length)], pth = route(a, t[0], t[1]); if (pth && pth.length) a.path = pth;
    }
    function tick(dt) {
      if (edit) return false;
      var moved = false;
      if (stars.length || (wx && wx.k)) moved = true;
      actors.forEach(function (a) {
        if (a.emo) { a.emo.t += dt; if (a.emo.t > (a.emo.k === 'sit' ? 1e9 : 2.2)) a.emo = null; moved = true; }
        if (!a.path.length) {
          a.step = 0; if (a.ctrl || a.kind === 'pl' || (a.emo && a.emo.k === 'sit')) return; a.wait -= dt; if (a.wait > 0) return;
          wander(a); a.wait = a.kind === 'av' ? 1.2 + Math.random() * 2.6 : 0.5 + Math.random() * 1.8;
          if (!a.path.length) return;
        }
        var nx = a.path[0], dx = nx[0] - a.x, dy = nx[1] - a.y, dist = Math.hypot(dx, dy), stp = SPD[a.kind] * dt;
        if (Math.abs(dx) > 0.01 || Math.abs(dy) > 0.01) a.r = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 3 : 1) : (dy > 0 ? 0 : 2);
        if (a.emo && a.emo.k === 'sit') a.emo = null;
        if (dist <= stp) { a.x = nx[0]; a.y = nx[1]; a.path.shift(); if (!a.path.length && a.onArrive) a.onArrive(a.x, a.y); } else { a.x += dx / dist * stp; a.y += dy / dist * stp; }
        a.dist += Math.min(stp, dist); a.step = a.path.length ? (Math.floor(a.dist * 4) % 2) + 1 : 0; moved = true;
      });
      return moved;
    }
    function shadowAt(cx, cy) {
      for (var dy = -4; dy <= 4; dy++) for (var dx = -8; dx <= 8; dx++) {
        if (Math.abs(dx) / 8 + Math.abs(dy) / 4 > 1) continue;
        var p = P(cx, cy, 0), x = Math.round(p[0] + dx), y = Math.round(p[1] + dy); if (x < 0 || y < 0 || x >= W || y >= H) continue;
        var i = y * W + x; if (hit[i] < 1000 || hit[i] >= 2000) continue;
        var c = col[i]; col[i] = (255 << 24 | ((c >> 16 & 255) * 0.78) << 16 | ((c >> 8 & 255) * 0.78) << 8 | (c & 255) * 0.78) >>> 0;
      }
    }
    function drawActors() {
      actors.forEach(function (a) {
        var bx, id, bob = 0, cx = a.x * T + T / 2, cy = a.y * T + T / 2, step = a.step, r = a.r;
        if (a.kind === 'av' || a.kind === 'pl') {
          var e = a.emo, et = e ? e.t : 0;
          if (e && e.k === 'jump') bob = Math.max(0, Math.sin(et * 7)) * 5;
          if (e && e.k === 'dance') { r = Math.floor(et * 5) % 4; bob = Math.abs(Math.sin(et * 10)) * 1.5; step = (Math.floor(et * 8) % 2) + 1; }
          if (e && e.k === 'wave') step = (Math.floor(et * 8) % 2) + 1;
          if (e && e.k === 'sit') bob = -3;
          bx = rot(C.avatarBoxes(a.kind === 'av' ? avatar : a.avd, step), r, 1, 1); id = a.kind === 'av' ? 5000 : 5100 + a.n;
          if (e && (e.k === 'heart' || e.k === 'wave')) {   /* 머리 위로 떠오르는 작은 하트·손짓 표시 */
            var hz = 30 + et * 6, hc = e.k === 'heart' ? '#E8607A' : '#F4D35E';
            [[0, 1], [1, 0], [1, 1], [2, 1], [1, 2]].forEach(function (q) { box([6 + q[0] * 1.4, 6, hz + (e.k === 'heart' ? -q[1] : q[1]) * 1.4, 1.4, 1.4, 1.4, hc, 0], a.x * T, a.y * T, 0, 0); });
          }
        }
        else { var d = C.BY[a.k0]; if (!d) return; bx = rot(d.m, a.r, 1, 1); id = 6000 + a.idx; bob = a.step === 1 ? 0.6 : 0; }
        shadowAt(cx, cy);
        bx.forEach(function (b) { box(b, a.x * T, a.y * T, bob, id); });
      });
      var now = performance.now() / 1000;
      stars.forEach(function (st, i) { var z = 4 + Math.sin(now * 4 + i) * 1.5; [[6, 6, 0, 4, 4, 4], [7, 7, 4, 2, 2, 1.5], [7, 7, -1.5, 2, 2, 1.5], [4.5, 7, 1, 1.5, 2, 2], [10, 7, 1, 1.5, 2, 2]].forEach(function (b) { box([b[0], b[1], z + b[2], b[3], b[4], b[5], '#F6C445', 0], st.x * T, st.y * T, 0, 7000 + i); }); });
    }
    /* 하늘: 시간대 빛깔과 오늘의 날씨(같은 날은 같은 날씨) */
    function skyPass() {
      if (!sky) return;
      var d = new Date(Date.now() + 9 * 36e5), h = d.getUTCHours() + d.getUTCMinutes() / 60, tcol = null, ta = 0;
      if (h >= 19.5 || h < 5.5) { tcol = [40, 52, 110]; ta = 0.38; } else if (h >= 17.5) { tcol = [255, 140, 80]; ta = 0.16; } else if (h < 7) { tcol = [255, 190, 150]; ta = 0.12; }
      if (!wx) { var seed = d.getUTCFullYear() * 400 + d.getUTCMonth() * 32 + d.getUTCDate(), rr = hash(seed, 3, 7), m = d.getUTCMonth();
        wx = { k: rr < 0.62 ? '' : (m === 11 || m < 2) ? 'snow' : (m >= 2 && m <= 3) ? 'petal' : (m >= 9 && m <= 10) ? 'leaf' : 'rain', p: [] };
        if (wx.k) for (var q = 0; q < 70; q++) wx.p.push([Math.random() * W, Math.random() * H, 0.5 + Math.random()]); }
      for (var i = 0; i < W * H; i++) { var hh = hit[i]; if (!hh) continue; if (tcol) tint(i, tcol, ta); }
      if (wx.k) {
        var c = wx.k === 'snow' ? [250, 250, 255] : wx.k === 'petal' ? [250, 180, 205] : wx.k === 'leaf' ? [214, 120, 52] : [170, 200, 235], vy = wx.k === 'rain' ? 4 : 0.7;
        wx.p.forEach(function (p) {
          p[1] += vy * p[2]; p[0] += wx.k === 'rain' ? -0.6 : Math.sin((p[1] + p[2] * 50) / 12) * 0.5; if (p[1] > H) { p[1] = -4; p[0] = Math.random() * W; } if (p[0] < 0) p[0] += W;
          var x = p[0] | 0, y = p[1] | 0, len = wx.k === 'rain' ? 3 : 1;
          for (var k2 = 0; k2 < len; k2++) { var yy = y + k2, j = yy * W + x; if (yy >= 0 && yy < H && x < W && hit[j]) tint(j, c, 0.85); }
        });
      }
    }
    function drawGhost() {
      if (!ghost) return; var d = C.BY[ghost.k]; if (!d) return;
      var r = ghost.r || 0, fw = r & 1 ? d.fd : d.fw, fd = r & 1 ? d.fw : d.fd;
      if (d.c === 'floor') { for (var i = 0; i < W * H; i++) if (hit[i] === 1000 + ghost.y * N + ghost.x) tint(i, ghost.ok ? [120, 220, 140] : [230, 90, 90], 0.45); return; }
      (d.m ? rot(d.m, r, d.fw, d.fd) : []).forEach(function (b) { box(b, ghost.x * T, ghost.y * T, 0, 9000); });
      for (var j = 0; j < W * H; j++) { var h = hit[j]; if (h === 9000) tint(j, ghost.ok ? [120, 220, 140] : [230, 90, 90], 0.35); else if (h >= 1000 && h < 2000) { var q = h - 1000, tx = q % N, ty = (q / N) | 0; if (tx >= ghost.x && tx < ghost.x + fw && ty >= ghost.y && ty < ghost.y + fd) tint(j, ghost.ok ? [120, 220, 140] : [230, 90, 90], 0.3); } }
    }
    function tint(i, t, a) { var c = col[i]; var r = (c & 255) * (1 - a) + t[0] * a, g = (c >> 8 & 255) * (1 - a) + t[1] * a, b = (c >> 16 & 255) * (1 - a) + t[2] * a; col[i] = (255 << 24 | b << 16 | g << 8 | r) >>> 0; }
    function gridLines() {
      for (var y = 1; y < H - 1; y++) for (var x = 1; x < W - 1; x++) {
        var i = y * W + x, h = hit[i]; if (h < 1000 || h >= 2000) continue;
        var hr = hit[i + 1], hd = hit[i + W]; if ((hr >= 1000 && hr < 2000 && hr !== h) || (hd >= 1000 && hd < 2000 && hd !== h)) tint(i, [255, 255, 255], 0.28);
      }
    }
    function frame() {
      if (dirty) drawStatic();
      col.set(sCol); dep.set(sDep); hit.set(sHit);
      drawActors(); if (!edit) skyPass(); drawGhost();
      if (edit && grid) gridLines();
      /* 이용 권한이 없는 서비스 물건은 회색으로(누를 수 없음) — 2026-11-14 */
      var lk = null; if (layout && layout.it) layout.it.forEach(function (it, ix) { var d = C.BY[it[0]]; if (d && d.s && locked[d.s]) (lk || (lk = {}))[ix + 1] = 1; });
      if (lk) for (var g = 0; g < W * H; g++) { var hg = hit[g]; if (hg >= 1 && hg < 1000 && lk[hg]) { var c0 = col[g], L = ((c0 & 255) * 0.3 + (c0 >> 8 & 255) * 0.59 + (c0 >> 16 & 255) * 0.11) * 0.55 + 30; L = L | 0; col[g] = (255 << 24 | L << 16 | L << 8 | L) >>> 0; } }
      if (sel >= 0) for (var i = 0; i < W * H; i++) if (hit[i] === sel + 1 || hit[i] === 6000 + sel) tint(i, [255, 236, 150], 0.35);
      px32.set(col); lctx.putImageData(img, 0, 0);
      ctx.imageSmoothingEnabled = false; ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.drawImage(low, 0, 0, canvas.width, canvas.height);
      if (onRender) onRender();
    }
    function loop(t) {
      raf = 0; if (!running) return;
      if (!document.hidden) {
        var dt = last ? Math.min(0.1, (t - last) / 1000) : 0;
        if (!last || t - last >= 30) { last = t; if (tick(dt) || need) { need = false; frame(); } }
      }
      raf = requestAnimationFrame(loop);
    }
    function fit() {
      var cssW = canvas.parentNode ? canvas.parentNode.clientWidth : W, dpr = window.devicePixelRatio || 1;
      var mx = opt.maxW || 640; if (cssW > mx) cssW = mx;
      k = Math.max(1, Math.ceil(cssW * dpr / W)); var cw = W * k, ch = H * k;
      if (canvas.width !== cw) { canvas.width = cw; canvas.height = ch; }
      var css = Math.min(cssW, cw / dpr); canvas.style.width = css + 'px'; canvas.style.height = (css * H / W) + 'px';
      canvas.style.imageRendering = css * dpr < cw - 0.5 ? 'auto' : 'pixelated';
    }
    function toLow(e) { var r = canvas.getBoundingClientRect(); return [Math.floor((e.clientX - r.left) / r.width * W), Math.floor((e.clientY - r.top) / r.height * H)]; }
    /* 바닥 높이에서 누른 칸(물건·아바타에 가려져도 그 아래 칸) */
    function floorAt(x, y) { var px = (x + 0.5 - OX) / S, py = (y + 0.5 - OY) / S, vx = (px + 2 * py) / 2, vy = (2 * py - px) / 2, tx = Math.floor(vx / T), ty = Math.floor(vy / T); return tx >= 0 && ty >= 0 && tx < N && ty < N ? { x: tx, y: ty } : null; }
    function hitAt(x, y) {
      var r = hit0(x, y), f = floorAt(x, y); if (r) { r.fx = f ? f.x : null; r.fy = f ? f.y : null; return r; }
      return f ? { type: 'tile', x: f.x, y: f.y, fx: f.x, fy: f.y, empty: true } : null;
    }
    function hit0(x, y) {
      if (x < 0 || y < 0 || x >= W || y >= H) return null;
      var best = null;
      for (var dy = 0; dy <= 2 && !best; dy++) for (var dx = -dy; dx <= dy && !best; dx++) { var yy = y + dy - 1, xx = x + dx; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; var h = hit[yy * W + xx]; if (h) best = h; }
      if (!best) return null;
      if (best === 5000) return { type: 'avatar' };
      if (best >= 5100 && best < 6000) { for (var ek in extra) if (extra[ek].n === best - 5100) return { type: 'player', key: ek }; return null; }
      if (best >= 7000 && best < 8000) return { type: 'star', idx: best - 7000 };
      if (best >= 6000 && best < 9000) { var idx = best - 6000; return { type: 'item', idx: idx, it: layout.it[idx], d: C.BY[layout.it[idx][0]] }; }
      if (best >= 1000 && best < 2000) { var q = best - 1000; return { type: 'tile', x: q % N, y: (q / N) | 0 }; }
      if (best >= 1 && best < 1000) return { type: 'item', idx: best - 1, it: layout.it[best - 1], d: C.BY[layout.it[best - 1][0]] };
      if (best === 9000) return null;
      return null;
    }
    var down = null, holdT = 0, drag = false, onHold = null, onDrag = null, onDrop = null;
    /* 꾹 누르기(0.45초)·누른 채 끌기(대표 지시 2026-11-14): onHold 가 true 를 돌려주면 손을 뗄 때까지 끌기(onDrag)·놓기(onDrop). 끄는 동안은 화면이 밀리지 않게 막습니다 */
    function endHold() { if (holdT) { clearTimeout(holdT); holdT = 0; } }
    canvas.addEventListener('pointerdown', function (e) {
      down = [e.clientX, e.clientY, Date.now()]; drag = false; endHold();
      if (!onHold) return; var pid = e.pointerId, p0 = toLow(e);
      holdT = setTimeout(function () { holdT = 0; if (!down) return; var h0 = hitAt(p0[0], p0[1]);
        if (onHold(h0, p0) === true) { drag = true; try { canvas.setPointerCapture(pid); } catch (er) {} if (navigator.vibrate) try { navigator.vibrate(15); } catch (er2) {} } }, 450);
    });
    canvas.addEventListener('pointerup', function (e) {
      endHold();
      if (drag) { drag = false; down = null; var pd = toLow(e); if (onDrop) onDrop(hitAt(pd[0], pd[1]), pd); return; }
      if (!down) return; var moved = Math.hypot(e.clientX - down[0], e.clientY - down[1]); down = null; if (moved > 12) return;
      var p = toLow(e), h = hitAt(p[0], p[1]); if (onTap) onTap(h, p);
    });
    canvas.addEventListener('pointercancel', function () { endHold(); if (drag) { drag = false; if (onDrop) onDrop(null, null); } down = null; });
    canvas.addEventListener('touchmove', function (e) { if (drag) e.preventDefault(); }, { passive: false });
    canvas.addEventListener('contextmenu', function (e) { if (onHold) e.preventDefault(); });
    canvas.addEventListener('pointermove', function (e) {
      if (down && holdT && Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 10) endHold();
      if (drag) { var pm = toLow(e); if (onDrag) onDrag(hitAt(pm[0], pm[1]), pm); return; }
      if (!opt.hover) return; var p = toLow(e), h = hitAt(p[0], p[1]);
      canvas.style.cursor = h && ((h.type === 'item' && h.d && (h.d.s || h.d.walk)) || h.type === 'avatar' || edit) ? 'pointer' : 'default';
      if (opt.hover) opt.hover(h, p);
    });
    if (!opt.still) { window.addEventListener('resize', function () { fit(); frame(); }); document.addEventListener('visibilitychange', function () { last = 0; if (!document.hidden && running && !raf) raf = requestAnimationFrame(loop); }); }

    self.set = function (lay, av) { layout = lay; avatar = av || C.DEFAULT_AV; dirty = true; drawStatic(); buildActors(); frame(); };
    self.refresh = function () { dirty = true; drawStatic(); buildActors(); frame(); };
    self.setAvatar = function (av) { avatar = av; frame(); };
    self.setEdit = function (v) { edit = !!v; buildActors(); frame(); };
    self.setGrid = function (v) { grid = !!v; frame(); };
    self.select = function (i) { sel = i == null ? -1 : i; frame(); };
    self.setGhost = function (g) { ghost = g; frame(); };
    self.setLocked = function (arr) { locked = {}; (arr || []).forEach(function (k2) { locked[k2] = 1; }); frame(); };
    self.isLocked = function (k2) { return !!locked[k2]; };
    /* 누른 칸으로 아바타 걷기 — 잠깐 그 자리에 머뭄 */
    self.walkTo = function (x, y) { var A = actors[0]; if (!A || edit) return false; if (occ[y * N + x] >= 0) return false; var pth = route(A, x, y); if (!pth) return false; A.path = pth; A.wait = 5 + Math.random() * 3; return true; };
    /* 함께 놀기(v3.21.0): 다른 사람 아바타·감정 표현·별·화면 위치 */
    function act(key) { if (!key || key === 'av') return actors[0]; for (var i = 0; i < actors.length; i++) if (actors[i].key === key) return actors[i]; return null; }
    self.addPlayer = function (key, av, x, y) { if (extra[key]) { extra[key].avd = av; return; } var e = { key: key, kind: 'pl', n: extraN++ % 800, avd: av, x: x == null ? 3 : x, y: y == null ? 3 : y, r: 0, path: [], wait: 1e9, dist: 0 }; if (occ[e.y * N + e.x] >= 0) { for (var q = 0; q < N * N; q++) if (occ[q] < 0) { e.x = q % N; e.y = (q / N) | 0; break; } } extra[key] = e; actors.splice(1, 0, e); need = true; };
    self.removePlayer = function (key) { delete extra[key]; actors = actors.filter(function (a) { return a.key !== key; }); need = true; frame(); };
    self.players = function () { return Object.keys(extra); };
    self.walkActor = function (key, x, y) { var A = act(key); if (!A || edit) return false; x = Math.max(0, Math.min(N - 1, x | 0)); y = Math.max(0, Math.min(N - 1, y | 0)); if (occ[y * N + x] >= 0) return false; var pth = route(A, x, y); if (!pth) { A.x = x; A.y = y; A.path = []; need = true; return true; } A.path = pth; return true; };
    self.placeActor = function (key, x, y) { var A = act(key); if (!A) return; A.x = Math.max(0, Math.min(N - 1, x | 0)); A.y = Math.max(0, Math.min(N - 1, y | 0)); A.path = []; need = true; };
    self.emote = function (key, k) { var A = act(key); if (!A) return; A.emo = { k: k, t: 0 }; need = true; };
    self.setCtrl = function (v) { if (actors[0]) actors[0].ctrl = !!v; };
    self.onArrive = function (f) { if (actors[0]) actors[0].onArrive = f; arriveCb = f; };
    self.tileOf = function (key) { var A = act(key); return A ? { x: Math.round(A.x), y: Math.round(A.y) } : null; };
    self.screenOf = function (key) { var A = act(key); if (!A) return null; var r = canvas.getBoundingClientRect(), p = P(A.x * T + T / 2, A.y * T + T / 2, 34); return { x: p[0] * r.width / W, y: p[1] * r.height / H }; };
    self.setStars = function (list) { stars = (list || []).slice(0, 20); need = true; };
    self.setSky = function (v) { sky = !!v; need = true; };
    self.onTap = function (f) { onTap = f; };
    self.onHold = function (f, g, d) { onHold = f; onDrag = g; onDrop = d; canvas.style.webkitTouchCallout = 'none'; canvas.style.webkitUserSelect = 'none'; canvas.style.userSelect = 'none'; };
    self.dragging = function () { return drag; };
    self.onRender = function (f) { if (!onRender) { onRender = f; return; } var a = onRender; onRender = function () { a(); f(); }; };
    self.anchors = function () { var r = canvas.getBoundingClientRect(), sx = r.width / W, sy = r.height / H; return anchors.map(function (a) { return { s: a.s, idx: a.idx, n: a.n, x: a.x * sx, y: a.y * sy, off: !!locked[a.s] }; }); };
    self.occ = function () { return occ; };
    self.actors = function () { return actors; };
    self.start = function () { if (running) return; running = true; last = 0; need = true; raf = requestAnimationFrame(loop); };
    self.stop = function () { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; };
    self.fit = function () { fit(); frame(); };
    self.png = function (scale) { var c = document.createElement('canvas'); c.width = W * (scale || 4); c.height = H * (scale || 4); var g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(low, 0, 0, c.width, c.height); return c; };
    fit();
  }
  /* 아이템 하나만 작게 그린 그림(상점·보관함용) — 같은 엔진, 한 칸짜리 무대 */
  var thumbCache = {};
  function thumb(key, av, size) {
    var ck = key + '|' + (av ? JSON.stringify(av) : '') + '|' + (size || 64); if (thumbCache[ck]) return thumbCache[ck];
    if (C.BY[key] && C.BY[key].c === 'dk' && C.dkUrl) return (thumbCache[ck] = C.dkUrl(key));   /* 다꾸 아이템은 납작한 그림 */
    var d = C.BY[key]; var TW = 52, TH = 58, ox = 26, oy = 34, colb = new Uint32Array(TW * TH), depb = new Float32Array(TW * TH).fill(-1e9);
    function Pp(vx, vy, vz) { return [ox + vx - vy, oy + (vx + vy) / 2 - vz]; }
    function fill(Pq, f, vx0, vy0, vz0, n, c) {
      var minY = Math.min(Pq[0][1], Pq[1][1], Pq[2][1], Pq[3][1]), maxY = Math.max(Pq[0][1], Pq[1][1], Pq[2][1], Pq[3][1]), mul = f === 0 ? 1 : f === 1 ? 0.84 : 0.68;
      for (var y = Math.max(0, Math.ceil(minY - 0.5)); y <= Math.min(TH - 1, Math.floor(maxY - 0.5)); y++) {
        var yc = y + 0.5, xl = 1e9, xr = -1e9;
        for (var e = 0; e < 4; e++) { var a = Pq[e], b = Pq[(e + 1) & 3]; if ((a[1] <= yc && b[1] >= yc) || (b[1] <= yc && a[1] >= yc)) { if (a[1] === b[1]) { xl = Math.min(xl, a[0], b[0]); xr = Math.max(xr, a[0], b[0]); } else { var t = (yc - a[1]) / (b[1] - a[1]), xx = a[0] + t * (b[0] - a[0]); xl = Math.min(xl, xx); xr = Math.max(xr, xx); } } }
        for (var x = Math.max(0, Math.ceil(xl - 0.5)); x <= Math.min(TW - 1, Math.floor(xr - 0.5)); x++) {
          var pxx = x + 0.5 - ox, py = yc - oy, vx, vy, vz;
          if (f === 0) { vz = vz0; vx = (pxx + 2 * (py + vz)) / 2; vy = (2 * (py + vz) - pxx) / 2; } else if (f === 2) { vx = vx0; vy = vx - pxx; vz = (vx + vy) / 2 - py; } else { vy = vy0; vx = pxx + vy; vz = (vx + vy) / 2 - py; }
          var dd = vx + vy + vz, i = y * TW + x; if (dd < depb[i]) continue; depb[i] = dd;
          var m = mul * (n ? 1 + n * (hash(Math.floor(vx), Math.floor(vy), Math.floor(vz) + f * 7) - 0.5) * 2 : 1);
          colb[i] = (255 << 24 | Math.min(255, c[2] * m | 0) << 16 | Math.min(255, c[1] * m | 0) << 8 | Math.min(255, c[0] * m | 0)) >>> 0;
        }
      }
    }
    function bx(b) { var x = b[0], y = b[1], z = b[2], w = b[3], dd = b[4], h = b[5], c = rgb(b[6]); fill([Pp(x, y, z + h), Pp(x + w, y, z + h), Pp(x + w, y + dd, z + h), Pp(x, y + dd, z + h)], 0, 0, 0, z + h, b[7], c); fill([Pp(x + w, y, z), Pp(x + w, y + dd, z), Pp(x + w, y + dd, z + h), Pp(x + w, y, z + h)], 2, x + w, 0, 0, b[7], c); fill([Pp(x, y + dd, z), Pp(x + w, y + dd, z), Pp(x + w, y + dd, z + h), Pp(x, y + dd, z + h)], 1, 0, y + dd, 0, b[7], c); }
    var boxes;
    if (!d) boxes = [];
    else if (d.c === 'floor') boxes = [[0, 0, -3, 16, 16, 3, d.rainbow ? '#C8A0E8' : d.col, d.nz || 0.06]];
    else if (d.c === 'av' || d.av) { var A = Object.assign({}, C.DEFAULT_AV, av || {}); A[d.av] = d.k.replace(/^av_[a-z]+_|^ad_/, ''); boxes = C.avatarBoxes(A, 0); }
    else boxes = d.m || [];
    var maxz = 0; boxes.forEach(function (b) { maxz = Math.max(maxz, b[2] + b[5]); });
    var sc = maxz > 22 ? 22 / maxz : 1; if (sc < 1) boxes = boxes.map(function (b) { return [b[0] * sc + 8 * (1 - sc), b[1] * sc + 8 * (1 - sc), b[2] * sc, b[3] * sc, b[4] * sc, b[5] * sc, b[6], b[7]]; });
    if (d && d.c !== 'floor') bx([0, 0, -1.4, 16, 16, 1.4, '#D8D2C6', 0.03]);
    boxes.forEach(bx);
    var c = document.createElement('canvas'); c.width = TW; c.height = TH; var g = c.getContext('2d'), im = g.createImageData(TW, TH); new Uint32Array(im.data.buffer).set(colb); g.putImageData(im, 0, 0);
    var url = c.toDataURL(); thumbCache[ck] = url; return url;
  }
  /* 둘러보기용 정지 그림 */
  function snapshot(layout, avatar) {
    var c = document.createElement('canvas'), st = new Stage(c, { still: 1, maxW: 288 }); st.set(layout, avatar);
    return st.png(2).toDataURL();
  }
  root.WS_ENGINE = { Stage: Stage, thumb: thumb, snapshot: snapshot, N: N, rot: rot };
})(window);
