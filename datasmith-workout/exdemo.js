/* DATASMITH Workout — 운동 동작 설명 애니메이션
   · 모든 그림은 DATASMITH가 직접 만든 막대 인형 도안(코드로 그리는 SVG)입니다. 사진·영상·외부 이미지·제3자 도안을 쓰지 않습니다.
   · 운동 이름으로 동작 틀(템플릿)을 골라 시작 자세 → 끝 자세를 부드럽게 반복해 보여 줍니다. 단순화한 그림이라 정확한 자세 교정을 대신하지 않습니다.
   · 동작 틀이 없는 운동(직접 추가한 운동 등)은 그림 없이 안내 문구만 보여 줍니다.
   · 새 운동을 목록에 넣을 때는 아래 map() 에 규칙 한 줄만 추가하면 됩니다. */
(function () {
  var LT = 36, UA = 20, FA = 20, TH = 28, SK = 28, FLOOR = 130;
  function lerp(a, b, u) { return a + (b - a) * u; }
  function ease(u) { return u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2; }
  function mix(a, b, u) {
    if (a == null) return b; if (b == null) return a;
    if (typeof a === 'number') return lerp(a, b, u);
    return a.map(function (v, i) { return lerp(v, b[i], u); });
  }
  function f1(n) { return Math.round(n * 10) / 10; }

  /* 자세: h=엉덩이, t=몸통 각도(위쪽 기준·앞쪽(+)), a=손 위치, f=발목, f2=반대쪽 발목, up=어깨 올림 */
  function P(hx, hy, t, ax, ay, fx, fy, o) { var p = { h: [hx, hy], t: t, a: [ax, ay], f: [fx, fy] }; if (o) for (var k in o) p[k] = o[k]; return p; }
  function Q(hx, hy, t, dx, dy, fx, fy, o) {          /* 손을 어깨 기준 상대 위치로 */
    var r = t * Math.PI / 180, sx = hx + LT * Math.sin(r), sy = hy - LT * Math.cos(r) - ((o && o.up) || 0);
    return P(hx, hy, t, sx + dx, sy + dy, fx, fy, o);
  }

  /* IK: p(어깨/엉덩이) → q(목표) 두 마디, 굽는 방향은 hint 와 가까운 쪽 */
  function ik(p, q, a, b, hint) {
    var dx = q[0] - p[0], dy = q[1] - p[1], d = Math.sqrt(dx * dx + dy * dy) || .01;
    var dd = Math.min(Math.max(d, Math.abs(a - b) + .01), a + b - .01), ang = Math.atan2(dy, dx);
    var A = Math.acos(Math.max(-1, Math.min(1, (a * a + dd * dd - b * b) / (2 * a * dd)))), best = null, bs = -1e9;
    [1, -1].forEach(function (s) {
      var j = [p[0] + a * Math.cos(ang + s * A), p[1] + a * Math.sin(ang + s * A)];
      var sc = (j[0] - p[0]) * hint[0] + (j[1] - p[1]) * hint[1];
      if (sc > bs) { bs = sc; best = j; }
    });
    return { j: best, e: [p[0] + dd * dx / d, p[1] + dd * dy / d] };
  }

  /* ---------- 장비·배경 조각 ---------- */
  function ln(x1, y1, x2, y2, c, w) { return '<line class="' + (c || 'eq') + '" x1="' + f1(x1) + '" y1="' + f1(y1) + '" x2="' + f1(x2) + '" y2="' + f1(y2) + '"' + (w ? ' stroke-width="' + w + '"' : '') + '/>'; }
  function ci(x, y, r, c) { return '<circle class="' + (c || 'eq') + '" cx="' + f1(x) + '" cy="' + f1(y) + '" r="' + r + '"/>'; }
  function rc(x, y, w, h, c) { return '<rect class="' + (c || 'eq') + '" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="2"/>'; }
  var Eq = {
    plate: function (r) { return function (c) { return ci(c.hand[0], c.hand[1], r); }; },
    plateS: function (r, dx, dy) { return function (c) { return ci(c.sh[0] + (dx || 0), c.sh[1] + (dy || -3), r); }; },
    plateH: function (r) { return function (c) { return ci(c.h[0], c.h[1] - 6, r); }; },
    cable: function (x, y) { return function (c) { return ln(c.hand[0], c.hand[1], x, y, 'cb') + ci(x, y, 3, 'eq'); }; },
    cableF: function (x, y) { return function (c) { return ln(c.foot[0], c.foot[1], x, y, 'cb') + ci(x, y, 3, 'eq'); }; },
    pad: function (c) {                              /* 등받이/벤치: 몸통 뒤쪽을 따라 */
      var r = c.t * Math.PI / 180, u = [Math.sin(r), -Math.cos(r)], n = [-Math.cos(r), -Math.sin(r)];
      var a = [c.h[0] - u[0] * 10 + n[0] * 9, c.h[1] - u[1] * 10 + n[1] * 9], b = [c.h[0] + u[0] * 46 + n[0] * 9, c.h[1] + u[1] * 46 + n[1] * 9];
      return ln(a[0], a[1], b[0], b[1], 'eq', 6) + ln(a[0], a[1], a[0], FLOOR, 'eq2') + ln(b[0], b[1], b[0], FLOOR, 'eq2');
    },
    seat: function (c) { return ln(c.h[0] - 14, c.h[1] + 9, c.h[0] + 22, c.h[1] + 9, 'eq', 6) + ln(c.h[0] + 4, c.h[1] + 12, c.h[0] + 4, FLOOR, 'eq2'); },
    foot: function (c) { return ln(c.foot[0] + 8, c.foot[1] - 14, c.foot[0] + 8, c.foot[1] + 14, 'eq', 4); },
    benchS: function (x1, x2, y) { return ln(x1, y, x2, y, 'eq', 6) + ln(x1 + 4, y, x1 + 4, FLOOR, 'eq2') + ln(x2 - 4, y, x2 - 4, FLOOR, 'eq2'); },
    box: function (x1, x2, y) { return rc(x1, y, x2 - x1, FLOOR - y, 'eq'); },
    bar: function (x1, x2, y) { return ln(x1, y, x2, y, 'eq', 3) + ln(x1, y, x1, y + 8, 'eq2') + ln(x2, y, x2, y + 8, 'eq2'); },
    rail: function (x) { return ln(x, 0, x, FLOOR, 'eq2'); }
  };
  function many() { var a = arguments; return function (c, k) { return [].map.call(a, function (f) { return typeof f === 'string' ? f : f(c, k); }).join(''); }; }

  /* ---------- 동작 틀 ---------- */
  var T = {};
  var STAND = { h: [118, 72], f: [118, 128] };
  function supine(t, hx) { return { hx: hx || 132, hy: t > -70 ? 96 : 94 }; }

  /* 가슴 */
  function press(t, eqp, o) {
    var hx = 132, hy = t <= -85 ? 94 : t < -100 ? 96 : 96, a = Q(hx, hy, t, 0, -42, 166, 126, o), b = Q(hx, hy, t, 8, -16, 166, 126, o);
    return { p: [a, b], eq: many(Eq.pad, eqp), eh: [0.2, 1], kh: [0.3, -1] };
  }
  T.benchPress = press(-90, Eq.plate(9)); T.benchPress.n = '바를 가슴까지 천천히 내렸다가 위로 밀어 올립니다';
  T.inclinePress = press(-55, Eq.plate(9)); T.inclinePress.n = '벤치를 비스듬히 세우고, 바를 윗가슴까지 내렸다가 밀어 올립니다';
  T.declinePress = press(-112, Eq.plate(9)); T.declinePress.n = '머리가 낮은 벤치에서, 바를 아랫가슴까지 내렸다가 밀어 올립니다';
  T.dbPress = press(-90, Eq.plate(5)); T.dbPress.n = '덤벨을 가슴 옆까지 내렸다가 위로 밀어 올립니다';
  T.dbInclinePress = press(-55, Eq.plate(5)); T.dbInclinePress.n = '벤치를 비스듬히 세우고, 덤벨을 윗가슴까지 내렸다가 밀어 올립니다';
  T.smithBench = press(-90, many(Eq.plate(9), Eq.rail(158))); T.smithBench.n = '레일에 고정된 바를 가슴까지 내렸다가 밀어 올립니다';
  T.fly = { p: [Q(132, 94, -90, 0, -42, 166, 126), Q(132, 94, -90, -12, -22, 166, 126)], eq: many(Eq.pad, Eq.plate(5)), eh: [0, -1], kh: [0.3, -1], n: '팔을 넓게 벌려 가슴을 늘렸다가 모아 올립니다 (옆에서 본 그림)' };
  T.dbFlyInc = { p: [Q(130, 96, -55, 0, -42, 166, 126), Q(130, 96, -55, -12, -22, 166, 126)], eq: many(Eq.pad, Eq.plate(5)), eh: [0, -1], kh: [0.3, -1], n: '벤치를 세우고 팔을 넓게 벌렸다가 윗가슴을 모으며 올립니다' };
  T.pullover = { p: [Q(132, 94, -90, 0, -40, 166, 126), Q(132, 94, -90, -40, 8, 166, 126)], eq: many(Eq.pad, Eq.plate(5)), eh: [0, -1], kh: [0.3, -1], n: '덤벨을 가슴 위에서 머리 뒤로 크게 넘겼다가 되돌립니다' };
  T.machPress = { p: [Q(108, 100, -8, 42, 2, 140, 128), Q(108, 100, -8, 14, 6, 140, 128)], eq: many(Eq.pad, Eq.seat, function (c) { return ci(c.hand[0], c.hand[1], 4); }), eh: [0, 1], kh: [1, -0.4], n: '손잡이를 앞으로 밀어냈다가 천천히 되돌립니다' };
  T.pecDeck = { p: [Q(108, 100, -8, -4, 10, 140, 128), Q(108, 100, -8, 32, 4, 140, 128)], eq: many(Eq.pad, Eq.seat, function (c) { return ci(c.hand[0], c.hand[1], 4); }), eh: [0, 1], kh: [1, -0.4], n: '팔을 벌린 자세에서 가슴 앞으로 모았다가 천천히 벌립니다' };
  T.crossHigh = { p: [Q(118, 72, 12, -14, -8, 118, 128, { f2: [128, 128] }), Q(118, 72, 12, 26, 26, 118, 128, { f2: [128, 128] })], eq: Eq.cable(96, 4), eh: [0, 1], kh: [1, 0], n: '높은 케이블을 가슴 앞 아래로 모아 당겼다가 천천히 되돌립니다' };
  T.crossLow = { p: [Q(118, 72, 6, 8, 30, 118, 128, { f2: [128, 128] }), Q(118, 72, 6, 28, -8, 118, 128, { f2: [128, 128] })], eq: Eq.cable(110, 126), eh: [0, 1], kh: [1, 0], n: '낮은 케이블을 가슴 높이까지 모아 올렸다가 되돌립니다' };
  var PL_FLOOR = [62, 126];
  T.pushup = { p: [P(117.6, 101.8, 64, 150, 126, 62, 126), P(117.3, 117.4, 81.4, 150, 126, 62, 126)], eh: [-1, -0.4], kh: [0, 1], n: '몸을 일직선으로 유지하며 가슴이 바닥 가까이 갈 때까지 내려갔다가 밀어 올립니다' };
  T.pike = { p: [P(106, 76, 111, 143, 126, 72, 122), P(104, 84, 124, 143, 126, 72, 124)], eh: [-1, -0.4], kh: [1, -0.2], n: '엉덩이를 높이 든 자세에서 머리를 바닥 쪽으로 내렸다가 밀어 올립니다' };
  T.dipChest = { p: [Q(94.8, 62.6, 25, 0, 40, 104, 118), Q(94.8, 84.6, 25, 0, 18, 104, 138)], eq: Eq.bar(96, 126, 70), fl: 0, eh: [-1, -0.2], kh: [0.5, 1], n: '몸을 앞으로 기울인 채 내려갔다가 가슴 힘으로 밀어 올립니다' };
  T.dipTri = { p: [Q(110, 66, 0, 0, 40, 104, 118), Q(110, 88, 0, 0, 18, 104, 138)], eq: Eq.bar(96, 126, 70), fl: 0, eh: [-1, -0.3], kh: [0.5, 1], n: '몸을 세운 채 팔꿈치를 뒤로 굽혀 내려갔다가 삼두 힘으로 밀어 올립니다' };
  T.benchDip = { p: [Q(89, 88, 5, 0, 38, 150, 126), Q(89, 108, 5, 0, 18, 150, 126)], eq: Eq.benchS(70, 104, 94), eh: [-1, -0.2], kh: [0, -1], n: '벤치를 뒤로 짚고 팔꿈치를 굽혀 내려갔다가 밀어 올립니다' };

  /* 등 */
  T.deadlift = { p: [Q(102, 98, 48, 0, 40, 118, 128), Q(118, 72, 0, 0, 40, 118, 128)], eq: Eq.plate(12), eh: [0, 1], kh: [1, 0], n: '바를 몸에 붙인 채 허리를 펴고 엉덩이와 무릎을 함께 펴며 일어납니다' };
  T.rdl = { p: [Q(100, 80, 72, 0, 40, 118, 128), Q(118, 72, 0, 0, 40, 118, 128)], eq: Eq.plate(9), eh: [0, 1], kh: [1, 0], n: '무릎을 살짝만 굽히고 엉덩이를 뒤로 빼며 바를 다리 따라 내렸다가 올라옵니다' };
  T.goodMorning = { p: [Q(98, 78, 72, -4, -2, 118, 128), Q(118, 72, 0, -4, -2, 118, 128)], eq: Eq.plateS(9, -4, -3), eh: [0.3, 1], kh: [1, 0], n: '바를 어깨에 얹고 엉덩이를 뒤로 빼며 상체를 숙였다가 일어납니다' };
  T.rackPull = { p: [Q(104, 88, 42, 0, 40, 118, 128), Q(118, 72, 0, 0, 40, 118, 128)], eq: Eq.plate(12), eh: [0, 1], kh: [1, 0], n: '무릎 높이의 바를 엉덩이를 밀며 일어나 들어 올립니다' };
  T.pullup = { p: [P(110, 84, 0, 112, 8, 92, 116), P(110, 64, 0, 112, 8, 92, 98)], eq: Eq.bar(84, 140, 6), fl: 0, eh: [-1, 0.5], kh: [1, 0.4], n: '철봉에 매달려 가슴을 봉 쪽으로 당겨 올렸다가 천천히 내려옵니다' };
  T.latPull = { p: [Q(104, 104, -8, 13, -40, 138, 128), Q(104, 104, -8, 13, 0, 138, 128)], eq: many(Eq.seat, function (c) { return ln(c.hand[0], c.hand[1], c.hand[0] + 6, 4, 'cb') + ci(c.hand[0] + 6, 4, 3) + ln(c.hand[0] - 12, c.hand[1], c.hand[0] + 12, c.hand[1], 'eq', 3); }), eh: [-1, 0.6], kh: [1, -0.2], n: '바를 가슴 위쪽까지 끌어내리며 날개뼈를 모았다가 천천히 올려 보냅니다' };
  T.seatedRow = { p: [P(80, 106, 0, 118, 80, 134, 122), P(80, 106, 0, 92, 88, 134, 122)], eq: many(Eq.seat, function (c) { return ln(c.hand[0], c.hand[1], 190, 84, 'cb') + ci(190, 84, 3) + ln(142, 100, 142, 128, 'eq', 4); }), eh: [-1, 0.4], kh: [0, -1], n: '허리를 세운 채 손잡이를 배 쪽으로 당기며 날개뼈를 모았다가 되돌립니다' };
  T.bentRow = { p: [Q(98, 76, 68, 0, 40, 118, 128), Q(98, 76, 68, -12, 22, 118, 128)], eq: Eq.plate(9), eh: [-1, 0.2], kh: [1, 0], n: '상체를 숙인 채 바를 배꼽 쪽으로 당겼다가 천천히 내립니다' };
  T.dbRow = { p: [Q(96, 78, 80, 0, 40, 118, 128), Q(96, 78, 80, -14, 24, 118, 128)], eq: Eq.plate(5), eh: [-1, 0.2], kh: [1, 0], n: '덤벨을 허리 쪽으로 당겨 올렸다가 천천히 내립니다' };
  T.armPull = { p: [Q(118, 72, 8, 26, -30, 118, 128, { f2: [128, 128] }), Q(118, 72, 8, 6, 40, 118, 128, { f2: [128, 128] })], eq: Eq.cable(160, 4), eh: [0, 1], kh: [1, 0], n: '팔을 펴 둔 채 케이블을 허벅지 옆까지 큰 원으로 끌어내립니다' };
  T.facePull = { p: [Q(118, 72, 0, 36, 2, 118, 128, { f2: [128, 128] }), Q(118, 72, 0, 8, -2, 118, 128, { f2: [128, 128] })], eq: Eq.cable(204, 36), eh: [-1, -0.6], kh: [1, 0], n: '로프를 얼굴 쪽으로 당기며 팔꿈치를 높이 뒤로 벌렸다가 되돌립니다' };
  T.backExt = { p: [Q(100, 84, 130, 4, 8, 56, 104), Q(100, 84, 75, 4, 8, 56, 104)], eq: many(function (c) { return ln(86, 96, 116, 90, 'eq', 6) + ln(96, 94, 96, FLOOR, 'eq2') + ci(60, 106, 4); }), eh: [0, 1], kh: [-1, 0], n: '엉덩이를 패드에 걸고 상체를 숙였다가 허리와 엉덩이 힘으로 일직선까지 올립니다' };
  T.shrug = { p: [Q(118, 72, 0, 0, 40, 118, 128), Q(118, 72, 0, 0, 40, 118, 128, { up: 7 })], eq: Eq.plate(6), eh: [0, 1], kh: [1, 0], n: '팔을 편 채 어깨를 귀 쪽으로 으쓱 올렸다가 천천히 내립니다' };
  T.invRow = { p: [P(109.5, 118.2, 81.9, 146, 76, 54, 126), P(105, 102.9, 65.6, 146, 76, 54, 126)], eq: many(ci(146, 76, 3), ln(150, 76, 150, FLOOR, 'eq2')), eh: [-1, 0.5], kh: [0, 1], n: '낮은 봉 아래에서 몸을 일직선으로 유지하며 가슴을 봉 쪽으로 당겨 올립니다' };

  /* 어깨 */
  function ohp(seated, eqp, a0) {
    var base = seated ? { hip: [110, 100], f: [138, 128] } : { hip: [118, 72], f: [118, 128] };
    var A = Q(base.hip[0], base.hip[1], 0, a0 ? a0[0] : 8, a0 ? a0[1] : -4, base.f[0], base.f[1], seated ? null : { f2: [128, 128] });
    var B = Q(base.hip[0], base.hip[1], 0, 2, -38, base.f[0], base.f[1], seated ? null : { f2: [128, 128] });
    return { p: [A, B], eq: seated ? many(Eq.pad, Eq.seat, eqp) : eqp, eh: [0.2, 1], kh: [1, -0.3] };
  }
  T.ohp = ohp(false, Eq.plate(9)); T.ohp.n = '바를 어깨 앞에서 머리 위로 곧게 밀어 올렸다가 내립니다';
  T.dbShoulder = ohp(true, Eq.plate(5)); T.dbShoulder.n = '덤벨을 어깨 옆에서 머리 위로 밀어 올렸다가 내립니다';
  T.arnold = ohp(true, Eq.plate(5), [14, 6]); T.arnold.n = '손바닥이 얼굴을 향한 자세에서 돌리며 밀어 올렸다가 되돌립니다';
  T.machShoulder = ohp(true, function (c) { return ci(c.hand[0], c.hand[1], 4); }); T.machShoulder.n = '손잡이를 머리 위로 밀어 올렸다가 천천히 내립니다';
  T.smithShoulder = ohp(true, many(Eq.plate(9), Eq.rail(122))); T.smithShoulder.n = '레일에 고정된 바를 머리 위로 밀어 올렸다가 내립니다';
  T.frontRaise = { p: [Q(118, 72, 0, 6, 38, 118, 128, { f2: [128, 128] }), Q(118, 72, 0, 40, 2, 118, 128, { f2: [128, 128] })], eq: Eq.plate(5), eh: [0, 1], kh: [1, 0], n: '팔을 편 채 덤벨을 어깨 높이까지 앞으로 들어 올렸다가 내립니다' };
  T.upright = { p: [Q(118, 72, 0, 8, 36, 118, 128, { f2: [128, 128] }), Q(118, 72, 0, 10, 4, 118, 128, { f2: [128, 128] })], eq: Eq.plate(6), eh: [-0.4, -1], kh: [1, 0], n: '바를 몸 가까이 붙여 턱 아래까지 팔꿈치를 높이 들며 당겨 올립니다' };

  /* 팔 */
  function curl(eqp, o) { return Object.assign({ p: [Q(118, 72, 0, 4, 40, 118, 128, { f2: [128, 128] }), Q(118, 72, 0, 24, 4, 118, 128, { f2: [128, 128] })], eq: eqp, eh: [-0.3, 1], kh: [1, 0] }, o || {}); }
  T.curlDb = curl(Eq.plate(5)); T.curlDb.n = '팔꿈치를 옆구리에 붙인 채 덤벨을 어깨 쪽으로 들어 올렸다가 천천히 내립니다';
  T.curlBar = curl(Eq.plate(7)); T.curlBar.n = '팔꿈치를 고정하고 바를 가슴 쪽으로 들어 올렸다가 천천히 내립니다';
  T.curlCable = curl(Eq.cable(190, 126)); T.curlCable.n = '팔꿈치를 고정하고 케이블을 어깨 쪽으로 당겼다가 천천히 되돌립니다';
  T.curlPreacher = { p: [Q(104, 100, 15, 24, 32, 136, 128), Q(104, 100, 15, 16, -6, 136, 128)], eq: many(Eq.seat, function (c) { return ln(c.sh[0] + 8, c.sh[1] + 10, c.sh[0] + 34, c.sh[1] + 40, 'eq', 6) + ci(c.hand[0], c.hand[1], 6); }), eh: [0, 1], kh: [1, -0.4], n: '패드에 위팔을 대고 바를 들어 올렸다가 끝까지 내려 팔을 폅니다' };
  T.curlIncline = { p: [Q(118, 92, -35, 2, 40, 140, 128), Q(118, 92, -35, 26, 8, 140, 128)], eq: many(Eq.pad, Eq.plate(5)), eh: [-0.3, 1], kh: [1, -0.3], n: '비스듬한 벤치에 기대 팔을 뒤로 늘어뜨렸다가 덤벨을 들어 올립니다' };
  T.curlConc = { p: [Q(108, 100, 60, -10, 38, 140, 128), Q(108, 100, 60, 10, 6, 140, 128)], eq: many(Eq.seat, Eq.plate(5)), eh: [-0.3, 1], kh: [1, -0.5], n: '팔꿈치를 허벅지 안쪽에 대고 덤벨을 어깨 쪽으로 들어 올립니다' };
  T.wristCurl = { p: [Q(100, 100, 35, 29.4, 25.5, 138, 128), Q(100, 100, 35, 29.4, 15.5, 138, 128)], eq: many(Eq.seat, Eq.plate(5)), eh: [0, 1], kh: [1, -0.5], n: '아래팔을 허벅지에 올리고 손목만 말아 올렸다가 내립니다' };
  T.pushdown = { p: [Q(118, 72, 5, 22, 6, 118, 128, { f2: [128, 128] }), Q(118, 72, 5, 6, 40, 118, 128, { f2: [128, 128] })], eq: Eq.cable(140, 4), eh: [-0.3, 1], kh: [1, 0], n: '팔꿈치를 옆구리에 붙인 채 케이블을 아래로 눌러 팔을 폅니다' };
  T.ohTri = { p: [Q(118, 72, 0, 0, -42, 118, 128, { f2: [128, 128] }), Q(118, 72, 0, -12, -8, 118, 128, { f2: [128, 128] })], eq: Eq.plate(5), eh: [0, -1], kh: [1, 0], n: '덤벨을 머리 뒤로 내렸다가 팔꿈치를 고정한 채 머리 위로 폅니다' };
  T.skull = { p: [Q(132, 94, -90, 0, -40, 166, 126), Q(132, 94, -90, -24, -8, 166, 126)], eq: many(Eq.pad, Eq.plate(7)), eh: [0, -1], kh: [0.3, -1], n: '팔꿈치를 고정하고 바를 이마 쪽으로 내렸다가 팔을 펴 올립니다' };
  T.kickback = { p: [Q(100, 78, 70, -16, 20, 118, 128), Q(100, 78, 70, -38, -4, 118, 128)], eq: Eq.plate(5), eh: [-0.5, -1], kh: [1, 0], n: '위팔을 몸통에 붙인 채 덤벨을 뒤로 쭉 펴 올렸다가 되돌립니다' };
  T.farmer = { p: [Q(118, 72, 2, 0, 40, 100, 128, { f2: [138, 124] }), Q(118, 72, 2, 0, 40, 138, 124, { f2: [100, 128] })], eq: Eq.plate(6), eh: [0, 1], kh: [1, 0], n: '덤벨을 양손에 들고 허리를 세운 채 걷습니다' };

  /* 복근 */
  T.crunch = { p: [Q(130, 120, -90, -4, -6, 156, 128), Q(130, 120, -55, -4, -6, 156, 128)], eh: [0, 1], kh: [0, -1], n: '허리는 바닥에 두고 어깨를 말아 올렸다가 천천히 내립니다' };
  T.situp = { p: [Q(130, 120, -90, -4, -6, 156, 128), Q(130, 120, -8, 2, -8, 156, 128)], eh: [0, 1], kh: [0, -1], n: '상체 전체를 일으켜 세웠다가 천천히 눕습니다' };
  T.legRaise = { p: [Q(100, 120, -90, 30, 2, 154, 124), Q(100, 120, -90, 30, 2, 100, 64)], eh: [0, 1], kh: [0, -1], n: '다리를 편 채 천천히 들어 올렸다가 바닥 가까이 내립니다' };
  T.hangLeg = { p: [P(110, 84, 0, 112, 8, 112, 138), P(110, 84, 0, 112, 8, 166, 84)], eq: Eq.bar(84, 140, 6), fl: 0, eh: [-1, 0.5], kh: [1, 0.2], n: '철봉에 매달려 반동 없이 다리를 들어 올렸다가 천천히 내립니다' };
  T.toesBar = { p: [P(110, 84, 0, 112, 8, 112, 138), P(110, 84, 0, 112, 8, 122, 36)], eq: Eq.bar(84, 140, 6), fl: 0, eh: [-1, 0.5], kh: [1, 0.2], n: '철봉에 매달려 발끝을 봉에 닿을 때까지 들어 올렸다가 내립니다' };
  T.plank = { p: [P(116.3, 112.6, 76, 172, 124, 62, 126), P(116.3, 113.6, 76, 172, 124, 62, 126)], hold: 1, eh: [-0.2, 1], kh: [0, 1], n: '팔꿈치로 버티며 몸을 일직선으로 유지합니다 (정지 동작, 호흡 유지)' };
  T.mountain = { p: [P(117.6, 101.8, 64, 150, 126, 62, 126, { f2: [62, 126] }), P(117.6, 101.8, 64, 150, 126, 132, 122, { f2: [62, 126] })], eh: [-1, -0.4], kh: [0, -1], n: '플랭크 자세에서 무릎을 번갈아 가슴 쪽으로 빠르게 당깁니다' };
  T.bicycle = { p: [Q(130, 120, -50, -4, -6, 184, 122, { f2: [150, 102] }), Q(130, 120, -50, -4, -6, 150, 102, { f2: [184, 122] })], eh: [0, 1], kh: [0, -1], n: '상체를 말아 올리며 다리를 번갈아 자전거 타듯 폅니다' };
  T.deadbug = { p: [Q(110, 120, -90, 0, -36, 138, 92, { f2: [166, 122] }), Q(110, 120, -90, -38, 0, 166, 122, { f2: [138, 92] })], eh: [0, 1], kh: [0, -1], n: '허리를 바닥에 붙인 채 반대쪽 팔과 다리를 번갈아 펴고 접습니다' };
  T.vup = { p: [Q(110, 120, -90, -40, -2, 166, 124), Q(110, 120, -38, 40, -6, 148, 82)], eh: [0, 1], kh: [0, -1], n: '팔과 다리를 동시에 들어 올려 V자를 만들었다가 천천히 내립니다' };
  T.hollow = { p: [Q(110, 120, -80, -38, -10, 162, 108), Q(110, 121, -80, -38, -10, 162, 109)], hold: 1, eh: [0, 1], kh: [0, -1], n: '허리를 바닥에 붙인 채 어깨와 다리를 살짝 띄우고 버팁니다 (정지 동작)' };
  T.cableCrunch = { p: [Q(108, 98, 5, 6, -6, 80, 126), Q(108, 98, 75, 4, -2, 80, 126)], eq: Eq.cable(116, 6), eh: [0, 1], kh: [0.5, 1], n: '무릎을 꿇고 로프를 머리 옆에 고정한 채 상체를 말아 내렸다가 올라옵니다' };
  T.chop = { p: [Q(118, 72, -8, -4, -24, 118, 128, { f2: [128, 128] }), Q(118, 72, 28, 26, 28, 118, 128, { f2: [128, 128] })], eq: Eq.cable(70, 8), eh: [0, 1], kh: [1, 0], n: '높은 곳의 케이블을 몸통을 돌리며 대각선 아래로 쪼개듯 당깁니다' };

  /* 다리 */
  function squat(t, hx, plate, hand, extra) {
    var o = { f2: [122, 128] };
    return { p: [Q(118, 72, 0, hand[0], hand[1], 122, 128, o), Q(96, 100, t, hand[0], hand[1], 122, 128, o)], eq: plate, eh: [0.3, 1], kh: [1, 0] };
  }
  T.squat = squat(42, 0, Eq.plateS(9, -2, -3), [8, 6]); T.squat.n = '바를 어깨에 얹고 엉덩이를 뒤로 빼며 허벅지가 바닥과 수평이 될 때까지 앉았다가 일어납니다';
  T.frontSquat = squat(20, 0, Eq.plateS(8, 12, -2), [14, -2]); T.frontSquat.n = '바를 어깨 앞에 얹고 상체를 세운 채 앉았다가 일어납니다';
  T.goblet = squat(25, 0, function (c) { return ci(c.hand[0], c.hand[1], 6); }, [12, 10]); T.goblet.n = '덤벨을 가슴 앞에 안고 상체를 세운 채 앉았다가 일어납니다';
  T.smithSquat = squat(42, 0, many(Eq.plateS(9, -2, -3), Eq.rail(116)), [8, 6]); T.smithSquat.n = '레일에 고정된 바를 어깨에 얹고 앉았다가 일어납니다';
  T.hack = { p: [Q(122, 76, -20, 8, 6, 130, 128), Q(102, 100, -20, 8, 6, 130, 128)], eq: Eq.pad, eh: [0.3, 1], kh: [1, 0], n: '등을 패드에 붙인 채 무릎을 굽혀 내려갔다가 밀어 올립니다' };
  T.legPress = { p: [Q(82, 100, -62, 18, 14, 120, 62), Q(82, 100, -62, 18, 14, 108, 78)], eq: many(Eq.pad, function (c) { var d = [c.foot[0] - c.h[0], c.foot[1] - c.h[1]], l = Math.sqrt(d[0] * d[0] + d[1] * d[1]) || 1; d = [d[0] / l, d[1] / l]; var p = [-d[1], d[0]]; return ln(c.foot[0] + d[0] * 4 - p[0] * 16, c.foot[1] + d[1] * 4 - p[1] * 16, c.foot[0] + d[0] * 4 + p[0] * 16, c.foot[1] + d[1] * 4 + p[1] * 16, 'eq', 5); }), eh: [0, 1], kh: [0.3, -1], n: '발판을 밀어 무릎이 거의 펴질 때까지 올렸다가 천천히 되돌립니다' };
  T.legExt = { p: [Q(100, 100, -5, 8, 36, 156, 100), Q(100, 100, -5, 8, 36, 128, 126)], eq: many(Eq.pad, Eq.seat, function (c) { return ci(c.foot[0] + 3, c.foot[1] - 4, 5); }), eh: [0, 1], kh: [1, -0.5], n: '앉은 채 무릎을 펴 다리를 쭉 뻗었다가 천천히 내립니다' };
  T.legCurlSeat = { p: [Q(100, 100, -5, 8, 36, 156, 100), Q(100, 100, -5, 8, 36, 112, 122)], eq: many(Eq.pad, Eq.seat, function (c) { return ci(c.foot[0] + 3, c.foot[1] - 4, 5); }), eh: [0, 1], kh: [1, -0.4], n: '앉은 채 발뒤꿈치를 엉덩이 쪽으로 당겼다가 천천히 펴 줍니다' };
  T.legCurlLie = { p: [Q(112, 112, 90, 8, 8, 56, 114), Q(112, 112, 90, 8, 8, 84, 80)], eq: function () { return ln(60, 119, 168, 119, 'eq', 6) + ln(70, 119, 70, FLOOR, 'eq2') + ln(160, 119, 160, FLOOR, 'eq2'); }, eh: [0, 1], kh: [0, -1], n: '엎드려 발뒤꿈치를 엉덩이 쪽으로 당겨 올렸다가 천천히 내립니다' };
  T.lunge = { p: [Q(118, 72, 0, 0, 40, 118, 128, { f2: [118, 128] }), Q(118, 104, 0, 0, 40, 146, 128, { f2: [88, 126] })], eq: Eq.plate(5), eh: [0, 1], kh: [1, 0.1], n: '한 발을 크게 내딛고 뒤 무릎이 바닥 가까이 갈 때까지 내려갔다가 돌아옵니다' };
  T.bulgarian = { p: [Q(118, 76, 0, 0, 40, 140, 128, { f2: [74, 98] }), Q(118, 104, 0, 0, 40, 140, 128, { f2: [74, 98] })], eq: many(Eq.benchS(56, 86, 102), Eq.plate(5)), eh: [0, 1], kh: [1, 0.1], n: '뒷발을 벤치에 올리고 앞다리로 내려갔다가 일어납니다' };
  T.hipThrust = { p: [Q(112, 118, -80, 32, -2, 140, 128), Q(112, 102, -86, 32, -2, 140, 128)], eq: many(Eq.benchS(56, 94, 110), Eq.plateH(9)), eh: [0, 1], kh: [1, -0.4], n: '등 윗부분을 벤치에 기대고 엉덩이를 힘 있게 끝까지 밀어 올렸다가 내립니다' };
  T.bridge = { p: [Q(112, 122, -90, 10, 4, 138, 128), Q(108, 106, -116.6, 10, 4, 138, 128)], eh: [0, 1], kh: [1, -0.5], n: '누워서 무릎을 세운 채 엉덩이를 천천히 들어 올렸다가 내립니다' };
  T.kickLeg = { p: [Q(122, 76, 20, 22, 22, 126, 128, { f2: [122, 128] }), Q(122, 76, 20, 22, 22, 72, 99, { f2: [122, 128] })], eq: Eq.cableF(176, 126), eh: [0, 1], kh: [-1, 0.3], n: '발목에 케이블을 걸고 다리를 뒤로 쭉 뻗어 엉덩이를 조였다가 되돌립니다' };
  T.calf = { p: [Q(118, 72, 0, 4, 38, 118, 126, { f2: [124, 126] }), Q(118, 64, 0, 4, 38, 118, 118, { f2: [124, 118] })], eq: Eq.plateS(6, 0, -4), eh: [0, 1], kh: [1, 0], n: '발뒤꿈치를 끝까지 들어 올렸다가 천천히 내립니다' };
  T.calfSeat = { p: [Q(100, 96, 0, 24, 30, 128, 124), Q(100, 96, 0, 24, 30, 128, 116)], eq: many(Eq.seat, function (c) { return ci(c.knee[0], c.knee[1] - 6, 6); }), eh: [0, 1], kh: [1, -0.4], n: '앉은 채 발뒤꿈치를 끝까지 들어 올렸다가 천천히 내립니다' };
  T.stepup = { p: [Q(124, 80, 0, 0, 40, 110, 128, { f2: [150, 98] }), Q(150, 42, 0, 0, 40, 150, 98, { f2: [140, 90] })], eq: many(Eq.box(130, 176, 100), Eq.plate(5)), eh: [0, 1], kh: [1, 0], n: '박스에 한 발을 올리고 그 다리 힘으로 일어섰다가 천천히 내려옵니다' };
  T.boxjump = { p: [Q(96, 100, 45, -20, 10, 110, 128), Q(158, 48, 0, 0, 20, 158, 100)], eq: Eq.box(132, 184, 100), eh: [-0.5, 1], kh: [1, 0], n: '무릎을 굽혔다가 힘 있게 뛰어 박스 위에 가볍게 착지합니다' };
  T.wallSit = { p: [Q(88, 100, 0, 14, 28, 118, 128), Q(88, 101, 0, 14, 28, 118, 128)], hold: 1, eq: ln(80, 52, 80, FLOOR, 'eq', 5), eh: [0, 1], kh: [1, -0.5], n: '벽에 등을 대고 허벅지가 바닥과 수평이 되게 버팁니다 (정지 동작)' };

  /* 유산소·전신 */
  var BELT = function () { return ln(66, 133, 186, 133, 'eq', 5) + ln(186, 133, 186, 80, 'eq2') + ln(186, 80, 160, 80, 'eq2'); };
  T.walk = { p: [Q(118, 72, 4, 10, 36, 100, 128, { f2: [138, 124] }), Q(118, 72, 4, -10, 36, 138, 124, { f2: [100, 128] })], eq: BELT, eh: [0, 1], kh: [1, 0], n: '허리를 펴고 팔을 자연스럽게 흔들며 걷습니다' };
  T.run = { p: [Q(118, 72, 10, 16, 28, 96, 128, { f2: [140, 108] }), Q(118, 72, 10, -8, 34, 140, 108, { f2: [96, 128] })], eq: BELT, eh: [-0.5, 1], kh: [1, -0.2], n: '상체를 살짝 앞으로 기울이고 팔을 크게 흔들며 달립니다' };
  T.runOut = Object.assign({}, T.run, { eq: null, n: '상체를 살짝 앞으로 기울이고 팔을 크게 흔들며 달립니다' });
  T.hike = Object.assign({}, T.walk, { eq: null, rot: -9, n: '오르막에서는 보폭을 줄이고 상체를 약간 숙여 천천히 오릅니다' });
  T.elliptical = { p: [Q(118, 72, 4, 16, 24, 96, 126, { f2: [138, 126] }), Q(118, 72, 4, 6, 30, 138, 126, { f2: [96, 126] })], eq: function () { return ln(150, 100, 150, 30, 'eq2') + ln(70, 134, 190, 134, 'eq', 5); }, eh: [0, 1], kh: [1, 0], n: '발판과 손잡이를 번갈아 밀고 당기며 타원을 그리듯 움직입니다' };
  T.stepper = { p: [Q(118, 72, 4, 20, 20, 116, 128, { f2: [124, 108] }), Q(118, 72, 4, 20, 20, 124, 108, { f2: [116, 128] })], eq: function () { return ln(150, 100, 150, 56, 'eq', 3) + ln(150, 56, 138, 56, 'eq', 3); }, eh: [0, 1], kh: [1, -0.2], n: '발판을 번갈아 밟으며 계단을 오르듯 움직입니다' };
  var CR = [[132, 112], [118, 124], [104, 112], [118, 100]];
  T.cycle = { p: CR.map(function (c, i) { var d = CR[(i + 2) % 4]; return Q(100, 86, 30, 24, 6, c[0], c[1], { f2: d }); }), eq: function () { return ci(118, 112, 12, 'eq2') + ln(118, 112, 100, 90, 'eq', 3) + ln(92, 90, 108, 90, 'eq', 5) + ln(118, 112, 142, 62, 'eq', 3) + ci(60, 118, 20, 'eq2') + ci(176, 118, 20, 'eq2'); }, eh: [0, 1], kh: [1, -0.3], n: '페달을 부드럽게 원을 그리며 밟습니다' };
  T.row = { p: [Q(116, 104, 35, 40, 10, 150, 120), Q(80, 104, -25, 31, 12, 134, 118)], eq: function (c) { return ln(50, 122, 200, 122, 'eq', 3) + ci(200, 112, 12, 'eq2') + ln(c.hand[0], c.hand[1], 196, 112, 'cb') + ln(c.h[0] - 6, c.h[1] + 8, c.h[0] + 8, c.h[1] + 8, 'eq', 5); }, eh: [-1, 0.2], kh: [1, 0], n: '다리로 먼저 밀고 → 상체를 젖히고 → 팔을 당기는 순서로 노를 젓습니다' };
  T.rope = { p: [Q(118, 72, 0, 22, 30, 118, 126), Q(118, 64, 0, 22, 30, 118, 118)], eq: function (c, k) { var y = lerp(140, -10, k); return '<path class="cb" d="M' + f1(c.hand[0]) + ' ' + f1(c.hand[1]) + ' C' + f1(c.hand[0] - 55) + ' ' + f1(y) + ' ' + f1(c.hand[0] - 55) + ' ' + f1(y) + ' ' + f1(c.hand[0]) + ' ' + f1(c.hand[1]) + '"/>'; }, eh: [0, 1], kh: [1, 0], n: '손목으로 줄을 돌리며 가볍게 뛰어오릅니다' };
  T.burpee = { p: [Q(118, 72, 0, 0, 40, 118, 128), Q(100, 100, 70, 6, 38, 118, 128), P(117.6, 101.8, 64, 150, 126, 62, 126), Q(100, 100, 70, 6, 38, 118, 128)], eh: [-0.5, 1], kh: [1, -0.3], n: '서기 → 웅크려 손 짚기 → 플랭크 → 다시 웅크렸다가 일어서며 뜁니다' };
  T.swing = { p: [Q(98, 82, 62, -17.8, 24.9, 118, 128), Q(118, 72, 0, 40, 2, 118, 128)], eq: function (c) { return ci(c.hand[0], c.hand[1] + 2, 6); }, eh: [0, 1], kh: [1, 0], n: '엉덩이를 뒤로 접었다가 힘차게 펴며 케틀벨을 가슴 높이까지 휘두릅니다' };
  T.battle = { p: [Q(110, 84, 25, 30, 26, 118, 128), Q(110, 84, 25, 30, -2, 118, 128)], eq: function (c, k) { var a = 232, b = 104, mx = (c.hand[0] + a) / 2, my = (c.hand[1] + b) / 2, s = k < .5 ? -1 : 1; return '<path class="cb" d="M' + f1(c.hand[0]) + ' ' + f1(c.hand[1]) + ' Q' + f1(mx) + ' ' + f1(my + 16 * s) + ' ' + a + ' ' + b + '"/>' + ci(a, b, 3); }, eh: [0, 1], kh: [1, 0], n: '살짝 앉은 자세에서 팔을 번갈아 위아래로 흔들어 로프에 파도를 만듭니다' };
  T.swim = { p: [Q(110, 70, 88, 40, -8, 54, 66, { f2: [54, 78] }), Q(110, 70, 88, 10, 30, 54, 78, { f2: [54, 66] })], eq: function () { return '<path class="cb" d="M10 74 q15 -6 30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0"/>'; }, fl: 0, eh: [0, 1], kh: [-1, 0], n: '팔을 번갈아 크게 저으며 발은 위아래로 가볍게 찹니다' };

  /* 정면 그림 (좌우 대칭 동작) */
  var F = {};
  F.lateral = { f: 1, p: [{ aa: [6, 6], ll: [4, 4] }, { aa: [82, 70], ll: [4, 4] }], eq: 'db', n: '팔꿈치를 살짝 굽힌 채 덤벨을 어깨 높이까지 옆으로 들어 올렸다가 내립니다' };
  F.lateralCable = { f: 1, solo: 1, p: [{ aa: [6, 6], ll: [4, 4] }, { aa: [82, 70], ll: [4, 4] }], eq: 'cable', n: '한 팔씩 케이블을 어깨 높이까지 옆으로 들어 올렸다가 내립니다' };
  F.rear = { f: 1, p: [{ aa: [4, 4], ll: [4, 4], lean: .6 }, { aa: [84, 74], ll: [4, 4], lean: .6 }], eq: 'db', n: '상체를 숙이고 팔을 옆으로 벌려 날개뼈를 모았다가 내립니다' };
  F.abd = { f: 1, p: [{ aa: [6, 6], ll: [2, 2] }, { aa: [6, 6], ll: [28, 28] }], eq: 'pad', n: '다리를 옆으로 벌렸다가 천천히 모읍니다' };
  F.add = { f: 1, p: [{ aa: [6, 6], ll: [28, 28] }, { aa: [6, 6], ll: [2, 2] }], eq: 'pad', n: '벌린 다리를 안쪽으로 모았다가 천천히 벌립니다' };

  /* ---------- 운동 이름 → 동작 틀 ---------- */
  function map(name, part) {
    var n = String(name || '');
    function m(re) { return re.test(n); }
    if (m(/사이드 플랭크|러시안 트위스트|AB 롤아웃/)) return null;
    if (m(/케이블 레터럴/)) return 'F.lateralCable';
    if (m(/레터럴 레이즈/)) return 'F.lateral';
    if (m(/리어 델트|리버스 펙덱/)) return 'F.rear';
    if (m(/어브덕션/)) return 'F.abd';
    if (m(/어덕션/)) return 'F.add';
    if (m(/파이크/)) return 'pike';
    if (m(/푸시업/)) return 'pushup';
    if (m(/딥스\(가슴\)/)) return 'dipChest';
    if (m(/딥스\(삼두\)/)) return 'dipTri';
    if (m(/벤치 딥스/)) return 'benchDip';
    if (m(/풀오버/)) return 'pullover';
    if (m(/로우 케이블 플라이/)) return 'crossLow';
    if (m(/크로스오버/)) return 'crossHigh';
    if (m(/펙덱 플라이/)) return 'pecDeck';
    if (m(/인클라인 덤벨 플라이/)) return 'dbFlyInc';
    if (m(/덤벨 플라이/)) return 'fly';
    if (m(/체스트 프레스 머신/)) return 'machPress';
    if (m(/스미스머신 벤치/)) return 'smithBench';
    if (m(/랜드마인/)) return 'ohp';
    if (m(/스컬크러셔/)) return 'skull';
    if (m(/인클라인 덤벨 프레스/)) return 'dbInclinePress';
    if (m(/인클라인 벤치|인클라인 프레스/)) return 'inclinePress';
    if (m(/디클라인/)) return 'declinePress';
    if (m(/덤벨 프레스/)) return 'dbPress';
    if (m(/벤치프레스/)) return 'benchPress';
    if (m(/스모 데드|데드리프트\(|랙 풀|^랙 풀/) && m(/랙 풀/)) return 'rackPull';
    if (m(/루마니안|스티프/)) return 'rdl';
    if (m(/데드리프트/)) return 'deadlift';
    if (m(/굿모닝/)) return 'goodMorning';
    if (m(/랙 풀/)) return 'rackPull';
    if (m(/인버티드 로우/)) return 'invRow';
    if (m(/풀업|친업/)) return 'pullup';
    if (m(/랫풀다운/)) return 'latPull';
    if (m(/암풀다운/)) return 'armPull';
    if (m(/페이스풀/)) return 'facePull';
    if (m(/백 익스텐션/)) return 'backExt';
    if (m(/슈러그/)) return 'shrug';
    if (m(/덤벨 로우/)) return 'dbRow';
    if (m(/원암 케이블 로우|시티드 케이블 로우|머신 로우/)) return 'seatedRow';
    if (m(/바벨 로우|펜들레이|티바/)) return 'bentRow';
    if (m(/아놀드/)) return 'arnold';
    if (m(/머신 숄더/)) return 'machShoulder';
    if (m(/스미스머신 숄더/)) return 'smithShoulder';
    if (m(/덤벨 숄더/)) return 'dbShoulder';
    if (m(/오버헤드 프레스|밀리터리/)) return 'ohp';
    if (m(/프론트 레이즈/)) return 'frontRaise';
    if (m(/업라이트/)) return 'upright';
    if (m(/프리처/)) return 'curlPreacher';
    if (m(/인클라인 덤벨 컬/)) return 'curlIncline';
    if (m(/컨센트레이션/)) return 'curlConc';
    if (m(/리스트 컬/)) return 'wristCurl';
    if (m(/케이블 컬/)) return 'curlCable';
    if (m(/바벨 컬|EZ바 컬|리버스 컬/)) return 'curlBar';
    if (m(/덤벨 컬|해머 컬/)) return 'curlDb';
    if (m(/푸시다운/)) return 'pushdown';
    if (m(/오버헤드 트라이셉스/)) return 'ohTri';
    if (m(/클로즈그립 벤치/)) return 'benchPress';
    if (m(/킥백/) && part === '팔') return 'kickback';
    if (m(/파머스/)) return 'farmer';
    if (m(/바이시클/)) return 'bicycle';
    if (m(/크런치/) && m(/케이블/)) return 'cableCrunch';
    if (m(/크런치/)) return 'crunch';
    if (m(/싯업/)) return 'situp';
    if (m(/행잉 레그/)) return 'hangLeg';
    if (m(/레그 레이즈/)) return 'legRaise';
    if (m(/토즈 투 바/)) return 'toesBar';
    if (m(/마운틴/)) return 'mountain';
    if (m(/플랭크/)) return 'plank';
    if (m(/데드버그/)) return 'deadbug';
    if (m(/V업/)) return 'vup';
    if (m(/할로우/)) return 'hollow';
    if (m(/우드찹/)) return 'chop';
    if (m(/프론트 스쿼트/)) return 'frontSquat';
    if (m(/고블릿/)) return 'goblet';
    if (m(/스미스머신 스쿼트/)) return 'smithSquat';
    if (m(/핵 스쿼트/)) return 'hack';
    if (m(/불가리안/)) return 'bulgarian';
    if (m(/스쿼트/)) return 'squat';
    if (m(/레그 프레스/)) return 'legPress';
    if (m(/레그 익스텐션/)) return 'legExt';
    if (m(/시티드 레그 컬/)) return 'legCurlSeat';
    if (m(/레그 컬/)) return 'legCurlLie';
    if (m(/런지/)) return 'lunge';
    if (m(/힙 쓰러스트/)) return 'hipThrust';
    if (m(/글루트 브릿지/)) return 'bridge';
    if (m(/킥백/)) return 'kickLeg';
    if (m(/시티드 카프/)) return 'calfSeat';
    if (m(/카프/)) return 'calf';
    if (m(/스텝업/)) return 'stepup';
    if (m(/박스 점프/)) return 'boxjump';
    if (m(/월 싯/)) return 'wallSit';
    if (m(/러닝머신\(걷기\)/)) return 'walk';
    if (m(/러닝머신\(달리기\)/)) return 'run';
    if (m(/야외 러닝/)) return 'runOut';
    if (m(/등산/)) return 'hike';
    if (m(/사이클|에어바이크/)) return 'cycle';
    if (m(/일립티컬/)) return 'elliptical';
    if (m(/천국의 계단|스텝퍼/)) return 'stepper';
    if (m(/로잉/)) return 'row';
    if (m(/줄넘기/)) return 'rope';
    if (m(/버피/)) return 'burpee';
    if (m(/케틀벨 스윙/)) return 'swing';
    if (m(/배틀로프/)) return 'battle';
    if (m(/수영/)) return 'swim';
    return null;
  }
  function tpl(key) { if (!key) return null; return key.indexOf('F.') === 0 ? F[key.slice(2)] : T[key]; }

  /* ---------- 그리기 ---------- */
  function seg(a, b, cls, w) { return '<line class="' + cls + '" x1="' + f1(a[0]) + '" y1="' + f1(a[1]) + '" x2="' + f1(b[0]) + '" y2="' + f1(b[1]) + '"' + (w ? ' stroke-width="' + w + '"' : '') + '/>'; }
  function side(p, t, k) {
    var r = p.t * Math.PI / 180, u = [Math.sin(r), -Math.cos(r)];
    var sh = [p.h[0] + LT * u[0], p.h[1] + LT * u[1] - (p.up || 0)];
    var arm = ik(sh, p.a, UA, FA, t.eh || [-0.3, 1]);
    var leg = ik(p.h, p.f, TH, SK, t.kh || [1, 0]);
    var c = { h: p.h, t: p.t, sh: sh, hand: arm.e, elb: arm.j, knee: leg.j, foot: leg.e, k: k };
    var s = '';
    var tx = function (a) { return [a[0] + 10, Math.min(FLOOR - 2, a[1] + 10)]; };
    if (p.f2) { var l2 = ik(p.h, p.f2, TH, SK, t.kh || [1, 0]); s += seg(p.h, l2.j, 'lm', 6) + seg(l2.j, l2.e, 'lm', 6) + seg(l2.e, tx(l2.e), 'lm', 5); c.foot2 = l2.e; }
    s += seg(p.h, leg.j, 'bd', 7) + seg(leg.j, leg.e, 'bd', 7) + seg(leg.e, tx(leg.e), 'bd', 5);
    var head = [sh[0] + u[0] * 13, sh[1] + u[1] * 13];
    s += seg(p.h, sh, 'bd', 10) + '<circle class="hd" cx="' + f1(head[0]) + '" cy="' + f1(head[1]) + '" r="8"/>';
    s += seg(sh, arm.j, 'bd', 6) + seg(arm.j, arm.e, 'bd', 6);
    return { svg: s, c: c };
  }
  function front(p, t) {
    var lean = p.lean || 0, top = 40 + lean * 14, hipy = 84;
    var s = '', L = function (a, b, cls, w) { return seg(a, b, cls, w); };
    var aa = p.aa, ll = p.ll, rad = function (d) { return d * Math.PI / 180; };
    function limb(o, x, y, a1, a2, l1, l2, dir, cls, w) { var j = [x + dir * l1 * Math.sin(rad(a1)), y + l1 * Math.cos(rad(a1))], e = [j[0] + dir * l2 * Math.sin(rad(a2)), j[1] + l2 * Math.cos(rad(a2))]; return { j: j, e: e, s: L([x, y], j, cls, w) + L(j, e, cls, w) }; }
    var legs = [], arms = [];
    [-1, 1].forEach(function (d) { var lg = limb(0, 120 + d * 8, hipy, ll[0], ll[1], 28, 28, d, 'bd', 7); s += lg.s; legs.push(lg); s += L(lg.e, [lg.e[0] + d * 6, lg.e[1] + 2], 'bd', 5); });
    s += L([120, hipy], [120, top], 'bd', 10) + L([104, top + 2], [136, top + 2], 'bd', 7);
    s += '<circle class="hd" cx="120" cy="' + f1(top - 13 + lean * 6) + '" r="8"/>';
    [-1, 1].forEach(function (d) {
      var a1 = aa[0], a2 = aa[1]; if (t.solo && d === -1) { a1 = 6; a2 = 6; }
      var ar = limb(0, 120 + d * 16, top + 2, a1, a2, UA + 2, FA + 2, d, 'bd', 6); s += ar.s; arms.push(ar);
      if (t.eq === 'db' || (t.eq === 'cable' && d === 1)) s += ci(ar.e[0], ar.e[1], 5);
      if (t.eq === 'cable' && d === 1) s += ln(ar.e[0], ar.e[1], 60, 128, 'cb');
    });
    if (t.eq === 'pad') [-1, 1].forEach(function (d, i) { var e = legs[i].j; s += ln(e[0] + d * 3, e[1] - 6, e[0] + d * 3, e[1] + 6, 'eq', 5); });
    return s;
  }

  /* ---------- 정면 그림 (손 위치를 목표로 두 마디 팔 계산) ---------- */
  function ikN(p, q, a, b, hint) { return ik(p, q, a, b, hint); }
  function mm(v, k) { return Array.isArray(v[0]) ? [lerp(v[0][0], v[1][0], k), lerp(v[0][1], v[1][1], k)] : lerp(v[0], v[1], k); }
  function barEq(hs, eq) {
    var y = (hs[0][1] + hs[1][1]) / 2, x1 = Math.min(hs[0][0], hs[1][0]), x2 = Math.max(hs[0][0], hs[1][0]);
    if (eq === 'bar') return ln(x1 - 16, y, x2 + 16, y, 'eq', 3) + rc(x1 - 22, y - 9, 4, 18) + rc(x2 + 18, y - 9, 4, 18);
    if (eq === 'db') return hs.map(function (h) { return ci(h[0], h[1], 5); }).join('');
    if (eq === 'dbmid') return ci((hs[0][0] + hs[1][0]) / 2, (hs[0][1] + hs[1][1]) / 2, 6);
    if (eq === 'handle') return hs.map(function (h) { return ci(h[0], h[1], 4); }).join('');
    return '';
  }
  function frontN(sp, k) {
    var hy = mm(sp.hy, k), top = sp.top ? mm(sp.top, k) : hy - 44, up = sp.up ? mm(sp.up, k) : 0, fw = sp.fw ? mm(sp.fw, k) : 8, ft = sp.ft ? mm(sp.ft, k) : 128;
    var sy = top + 2 - up, cx = 120, svg = sp.s || '', hs = [];
    [-1, 1].forEach(function (d) {
      var S = [cx + d * 16, sy], hd = sp.abs ? [cx + d * mm(sp.h, k)[0], mm(sp.h, k)[1]] : (function (o) { return [S[0] + d * o[0], S[1] + o[1]]; })(mm(sp.h, k));
      var eh = sp.eh || [0.3, 1], ar = ikN(S, hd, UA + 2, FA + 2, [d * eh[0], eh[1]]); hs.push(ar.e);
      svg += seg(S, ar.j, 'bd', 6) + seg(ar.j, ar.e, 'bd', 6);
      var H = [cx + d * 8, hy], lg = ikN(H, [cx + d * fw, ft], TH, SK, [d, 0.2]);
      svg += seg(H, lg.j, 'bd', 7) + seg(lg.j, lg.e, 'bd', 7) + seg(lg.e, [lg.e[0] + d * 6, lg.e[1] + 2], 'bd', 5);
    });
    svg += seg([cx, hy], [cx, top], 'bd', 10) + seg([cx - 16, top + 2 - up], [cx + 16, top + 2 - up], 'bd', 7) + '<circle class="hd" cx="' + cx + '" cy="' + f1(top - 13 - up) + '" r="8"/>';
    return (sp.fl === 0 ? '' : '<line class="fl" x1="10" y1="' + FLOOR + '" x2="230" y2="' + FLOOR + '"/>') + svg + barEq(hs, sp.eq);
  }
  function frontLie(sp, k) {                           /* 누운 자세: 발 쪽에서 본 모습 */
    var cx = 120, hw = mm(sp.hw, k), hy = mm(sp.hy, k), svg = '<line class="fl" x1="10" y1="' + FLOOR + '" x2="230" y2="' + FLOOR + '"/>';
    svg += ln(96, 102, 144, 102, 'eq', 6) + ln(100, 102, 100, FLOOR, 'eq2') + ln(140, 102, 140, FLOOR, 'eq2');
    svg += '<circle class="hd" cx="120" cy="78" r="7"/>';
    [-1, 1].forEach(function (d) { svg += seg([cx + d * 8, 96], [cx + d * 14, 124], 'lm', 6) + ci(cx + d * 15, 126, 3, 'lm'); });
    svg += seg([cx - 8, 94], [cx + 8, 94], 'bd', 10) + seg([cx - 20, 90], [cx + 20, 90], 'bd', 8);
    var hs = [];
    [-1, 1].forEach(function (d) {
      var S = [cx + d * 20, 90], hd = [cx + d * hw, hy], ar = ikN(S, hd, UA + 2, FA + 2, [d * 1, 0.7]); hs.push(ar.e);
      svg += seg(S, ar.j, 'bd', 6) + seg(ar.j, ar.e, 'bd', 6);
    });
    return svg + barEq(hs, sp.eq);
  }
  function lie(hw, hy, eq) { return { lie: 1, hw: hw, hy: hy, eq: eq }; }
  var STD = { hy: [72, 72] };
  function N(o) { return Object.assign({ hy: [72, 72], eh: [0.3, 1] }, o); }
  var FR = {
    benchPress: lie([28, 28], [48, 84], 'bar'), inclinePress: lie([28, 28], [48, 84], 'bar'), declinePress: lie([28, 28], [48, 84], 'bar'), smithBench: lie([28, 28], [48, 84], 'bar'),
    dbPress: lie([22, 26], [48, 84], 'db'), dbInclinePress: lie([22, 26], [48, 84], 'db'), skull: lie([12, 12], [50, 74], 'bar'),
    fly: lie([10, 50], [50, 90], 'db'), dbFlyInc: lie([10, 50], [50, 90], 'db'),
    curlDb: N({ h: [[4, 44], [4, -2]], eq: 'db', eh: [0.4, 1] }), curlBar: N({ h: [[8, 44], [8, -2]], eq: 'bar' }), curlCable: N({ h: [[8, 44], [8, -2]], eq: 'bar' }),
    curlPreacher: N({ h: [[8, 44], [8, -2]], eq: 'bar' }), curlIncline: N({ h: [[4, 44], [4, -2]], eq: 'db' }), curlConc: N({ h: [[4, 44], [4, -2]], eq: 'db' }),
    pushdown: N({ h: [[10, 2], [8, 44]], eq: 'bar' }), ohp: N({ h: [[12, -2], [10, -46]], eq: 'bar' }), dbShoulder: N({ h: [[14, -2], [12, -46]], eq: 'db' }), arnold: N({ h: [[8, 4], [12, -46]], eq: 'db' }),
    machShoulder: N({ h: [[14, -2], [12, -46]], eq: 'handle' }), smithShoulder: N({ h: [[12, -2], [10, -46]], eq: 'bar' }),
    frontRaise: N({ h: [[2, 44], [2, 6]], eq: 'db' }), upright: N({ h: [[8, 44], [10, -6]], eq: 'bar', eh: [1, -0.3] }), shrug: N({ h: [[4, 44], [4, 44]], eq: 'db', up: [0, 7] }),
    deadlift: N({ hy: [74, 72], top: [50, 28], fw: [10, 10], h: [[10, 44], [10, 44]], eq: 'bar' }), rdl: N({ hy: [72, 72], top: [46, 28], fw: [10, 10], h: [[10, 44], [10, 44]], eq: 'bar' }),
    rackPull: N({ hy: [74, 72], top: [42, 28], fw: [10, 10], h: [[10, 44], [10, 44]], eq: 'bar' }),
    goodMorning: N({ hy: [72, 72], top: [46, 28], fw: [10, 10], h: [[26, 4], [26, 4]], eq: 'bar' }),
    squat: N({ hy: [72, 82], fw: [12, 26], h: [[26, 4], [26, 4]], eq: 'bar', eh: [0.3, 1] }), smithSquat: N({ hy: [72, 82], fw: [12, 26], h: [[26, 4], [26, 4]], eq: 'bar' }),
    frontSquat: N({ hy: [72, 82], fw: [12, 26], h: [[16, 0], [16, 0]], eq: 'bar' }), goblet: N({ hy: [72, 82], fw: [12, 26], h: [[4, 10], [4, 10]], eq: 'dbmid' }),
    calf: N({ hy: [72, 64], fw: [8, 8], ft: [126, 118], h: [[4, 44], [4, 44]], eq: 'db' }),
    facePull: N({ h: [[18, 4], [28, -6]], eq: 'none', eh: [1, -0.6] }), armPull: N({ h: [[10, -40], [8, 44]], eq: 'bar', eh: [0.2, 1] }),
    pullup: N({ abs: 1, hy: [90, 62], top: [46, 18], fw: [6, 6], ft: [146, 118], fl: 0, h: [[34, 4], [34, 4]], eq: 'none', s: ln(60, 4, 180, 4, 'eq', 3), eh: [1, 0.6] }),
    latPull: N({ abs: 1, hy: [104, 104], top: [60, 60], fw: [16, 16], h: [[34, 4], [30, 52]], eq: 'none', s: ln(60, 4, 180, 4, 'eq', 3) + ln(100, 112, 140, 112, 'eq', 6), eh: [1, 0.6] }),
    dipChest: N({ abs: 1, hy: [74, 96], top: [30, 52], fw: [6, 6], ft: [128, 150], fl: 0, h: [[22, 72], [22, 72]], eq: 'none', s: ln(70, 72, 98, 72, 'eq', 3) + ln(142, 72, 170, 72, 'eq', 3), eh: [1, 0.4] }),
    dipTri: N({ abs: 1, hy: [74, 96], top: [30, 52], fw: [6, 6], ft: [128, 150], fl: 0, h: [[22, 72], [22, 72]], eq: 'none', s: ln(70, 72, 98, 72, 'eq', 3) + ln(142, 72, 170, 72, 'eq', 3), eh: [0.3, 0.8] })
  };
  FR.hangLeg = null;
  FR.latPullClose = null;
  function frontOf(key) { return key && key.indexOf('F.') !== 0 ? FR[key] || null : null; }
  function frontSvg(key, k) { var sp = FR[key]; if (!sp) return ''; return sp.lie ? frontLie(sp, k) : frontN(sp, k); }

  /* ---------- 그립(잡는 법) ---------- */
  var GP = {
    bb: ['over', 1.5, '오버핸드(손등이 위)로 어깨너비의 약 1.5배. 엄지로 바를 감싸 쥐고, 바는 손바닥 아래쪽에 얹어 손목이 꺾이지 않게 합니다'],
    db: ['over', 1.0, '덤벨 가운데를 손바닥 전체로 감싸 쥐고 손목을 곧게 유지합니다 (손바닥은 앞쪽 또는 마주보게)'],
    dbn: ['neutral', 1.0, '손바닥이 서로 마주보게 덤벨을 쥡니다 (망치 잡기, 엄지가 위)'],
    handle: ['neutral', 1.0, '손잡이를 손바닥 중앙으로 감싸 쥐고 손목을 곧게 둡니다'],
    none: null
  };
  var GK = {
    benchPress: GP.bb, inclinePress: GP.bb, declinePress: GP.bb, smithBench: GP.bb, skull: ['over', 0.7, '어깨너비보다 좁게 오버핸드로 쥡니다. 팔꿈치를 벌리지 않고 고정합니다'],
    dbPress: GP.db, dbInclinePress: GP.db, fly: ['neutral', 1.6, '손바닥이 서로 마주보게, 팔꿈치를 살짝 굽힌 채 쥐고 바깥으로 넓게 벌립니다'], dbFlyInc: ['neutral', 1.6, '손바닥이 서로 마주보게 쥐고 팔꿈치를 살짝 굽힌 채 벌립니다'],
    pullover: ['cup', 0.3, '덤벨 한쪽 끝을 두 손으로 받치듯 감싸 쥡니다 (엄지와 검지로 삼각형)'], machPress: ['over', 1.1, '손잡이를 오버핸드로 쥐고 손목을 곧게 둡니다'], pecDeck: ['neutral', 1.4, '손바닥으로 패드/손잡이를 감싸고 팔꿈치를 어깨 높이로 둡니다'],
    crossHigh: GP.handle, crossLow: GP.handle, pushup: ['floor', 1.5, '손은 어깨보다 약간 넓게, 손가락은 앞쪽을 향하게 바닥을 짚습니다'], pike: ['floor', 1.2, '손은 어깨너비, 손가락은 앞쪽으로 바닥을 짚습니다'],
    dipChest: ['neutral', 1.0, '평행봉을 손바닥이 안쪽을 향하게 감싸 쥐고 몸을 앞으로 기울입니다'], dipTri: ['neutral', 1.0, '평행봉을 손바닥이 안쪽을 향하게 쥐고 몸을 세웁니다'], benchDip: ['floor', 1.0, '벤치 모서리를 짚고 손가락은 앞쪽(몸 쪽)을 향하게 합니다'],
    deadlift: ['over', 1.0, '정강이 바로 바깥쪽을 어깨너비로 오버핸드. 무거울 때는 한 손을 언더로 쥐는 혼합 그립을 씁니다'], rdl: ['over', 1.0, '오버핸드, 어깨너비로 쥐고 팔은 곧게 편 채 바를 다리에 붙여 내립니다'],
    goodMorning: ['over', 1.8, '바를 어깨 뒤(승모근)에 얹고 어깨너비보다 넓게 쥐어 고정합니다'], rackPull: ['over', 1.0, '오버핸드, 어깨너비로 쥡니다'],
    pullup: ['over', 1.5, '오버핸드(손등이 나를 향함), 어깨너비보다 넓게. 엄지는 봉을 감쌉니다'], latPull: ['over', 1.7, '바의 양끝 쪽을 오버핸드로, 어깨너비보다 넓게 쥡니다'],
    seatedRow: ['neutral', 0.7, 'V자 손잡이를 손바닥이 서로 마주보게 쥡니다'], bentRow: ['over', 1.0, '오버핸드, 어깨너비로 쥡니다 (언더핸드로 쥐면 등 아래쪽 자극이 커집니다)'], dbRow: ['neutral', 1.0, '손바닥이 몸 쪽을 향하게 덤벨을 쥡니다'],
    armPull: ['over', 1.0, '바나 로프를 가볍게 오버핸드로 쥐고 팔은 곧게 폅니다'], facePull: ['neutral', 0.8, '로프 양끝을 손바닥이 마주보게 쥐고 엄지가 얼굴 쪽을 향하게 당깁니다'],
    shrug: GP.dbn, invRow: ['over', 1.5, '오버핸드, 어깨너비보다 넓게 봉을 쥡니다'], ohp: ['over', 1.2, '오버핸드, 어깨너비보다 약간 넓게. 손목은 곧게, 바는 손바닥 아래쪽에 얹습니다'],
    dbShoulder: ['over', 1.1, '손바닥이 앞을 향하게 덤벨을 쥐고 어깨 옆에서 시작합니다'], arnold: ['under', 0.9, '손바닥이 얼굴을 향한 자세(언더)에서 올리며 돌려 손바닥이 앞을 향하게(오버) 만듭니다'],
    machShoulder: ['over', 1.1, '손잡이를 오버핸드로 쥐고 손목을 곧게 둡니다'], smithShoulder: ['over', 1.2, '오버핸드, 어깨너비보다 약간 넓게 쥡니다'],
    frontRaise: ['over', 0.4, '손등이 앞을 향하게(오버) 덤벨을 쥐고 팔을 곧게 들어 올립니다'], upright: ['over', 0.8, '어깨너비보다 좁게 오버핸드로 쥐고 몸 가까이 끌어올립니다'],
    curlDb: ['under', 1.0, '손바닥이 위를 향하게(언더핸드) 쥐고 팔꿈치를 옆구리에 붙입니다'], curlBar: ['under', 1.0, '언더핸드, 어깨너비. EZ바는 굽은 부분에 손목이 편한 각도로 쥡니다'], curlCable: ['under', 1.0, '언더핸드, 어깨너비로 바를 쥐고 팔꿈치를 고정합니다'],
    curlPreacher: ['under', 0.9, '언더핸드, 어깨너비보다 약간 좁게 쥐고 위팔을 패드에 밀착합니다'], curlIncline: ['under', 1.0, '손바닥이 위를 향하게 덤벨을 쥐고 팔을 아래로 늘어뜨립니다'], curlConc: ['under', 0.3, '손바닥이 위를 향하게 덤벨을 쥐고 팔꿈치를 허벅지 안쪽에 댑니다'],
    wristCurl: ['under', 0.5, '손바닥이 위를 향하게 바를 쥐고 손목만 움직입니다'], pushdown: ['over', 0.7, '바는 오버핸드로 좁게, 로프는 손바닥이 마주보게 쥐고 팔꿈치를 옆구리에 붙입니다'],
    ohTri: ['cup', 0.3, '덤벨 한쪽 끝을 두 손으로 받치듯 감싸 쥐고 팔꿈치를 머리 옆에 모읍니다'], kickback: GP.dbn, farmer: ['neutral', 1.2, '손바닥이 몸을 향하게 덤벨을 쥐고 어깨를 내립니다'],
    hangLeg: ['over', 1.2, '오버핸드, 어깨너비보다 약간 넓게 봉을 쥡니다'], toesBar: ['over', 1.3, '오버핸드, 어깨너비보다 넓게 봉을 쥡니다'],
    squat: ['over', 1.8, '바를 어깨 뒤(승모근)에 얹고 어깨너비보다 넓게 쥐어 고정합니다'], frontSquat: ['over', 1.0, '손가락 끝을 바 아래에 걸고 팔꿈치를 높이 들어 바를 어깨 앞에 얹습니다'],
    goblet: ['cup', 0.3, '덤벨 한쪽 끝을 두 손으로 받쳐 가슴 앞에 안습니다'], smithSquat: ['over', 1.8, '바를 어깨에 얹고 어깨너비보다 넓게 쥡니다'], hack: ['neutral', 1.0, '어깨 패드 아래 손잡이를 쥡니다'],
    legPress: GP.handle, legExt: GP.handle, legCurlSeat: GP.handle, legCurlLie: GP.handle, lunge: GP.dbn, bulgarian: GP.dbn, hipThrust: ['over', 1.4, '바를 엉덩이 위에 얹고 양손으로 넓게 눌러 고정합니다'], stepup: GP.dbn,
    swing: ['over', 0.4, '두 손으로 손잡이를 위에서 감싸 쥡니다'], chop: ['cup', 0.4, '두 손을 겹쳐 손잡이를 쥡니다'], battle: ['neutral', 1.0, '로프 끝을 손바닥이 마주보게 쥡니다'], row: ['over', 1.0, '손잡이를 오버핸드로 쥐고 손목을 곧게 둡니다'],
    cableCrunch: ['neutral', 0.4, '로프를 머리 옆에 두 손으로 고정합니다']
  };
  var GU = { under: '언더핸드(손바닥이 위)', over: '오버핸드(손등이 위)', neutral: '뉴트럴(손바닥 마주봄)', cup: '두 손 받침', floor: '바닥 짚기' };
  function gripOf(name, key) {
    var n = String(name || '');
    if (/친업/.test(n)) return ['under', 1.0, '손바닥이 나를 향하게(언더핸드), 어깨너비로 봉을 쥡니다'];
    if (/클로즈그립 랫풀다운/.test(n)) return ['neutral', 0.5, 'V자 손잡이를 손바닥이 마주보게 쥡니다'];
    if (/클로즈그립 벤치/.test(n)) return ['over', 0.7, '어깨너비 안팎으로 좁게 오버핸드로 쥡니다. 팔꿈치는 옆구리에 붙입니다'];
    if (/해머/.test(n)) return ['neutral', 1.0, '손바닥이 서로 마주보게(엄지가 위) 덤벨을 쥡니다'];
    if (/랜드마인/.test(n)) return ['cup', 0.4, '바 끝을 두 손으로 겹쳐 쥡니다'];
    if (/리버스 컬|리버스 리스트/.test(n)) return ['over', 1.0, '손등이 위를 향하게(오버핸드) 쥡니다'];
    if (/로프/.test(n)) return ['neutral', 0.6, '로프 끝을 손바닥이 마주보게 쥐고 팔꿈치를 옆구리에 붙입니다'];
    return GK[key] || null;
  }
  function handShape(t, cx, cy) {
    var g = function (inner) { return '<g transform="translate(' + cx + ' ' + cy + ')">' + inner + '</g>'; };
    var skin = function (d, w) { return '<path class="sk" d="' + d + '"' + (w ? ' stroke-width="' + w + '"' : '') + '/>'; };
    var line = function (d) { return '<path class="sl" d="' + d + '"/>'; };
    var bar = '<circle class="eq" cx="0" cy="0" r="6.5" stroke-width="3"/>';
    if (t === 'over') return g(skin('M-46 6 L-46 -12 L-14 -16 L-10 2 Z') + skin('M-14 -18 Q0 -26 16 -16 L16 0 Q0 6 -14 4 Z') + bar + '<path class="fg" d="M16 -15 Q27 -12 25 -2 Q23 9 12 9"/><path class="fg" d="M12 -12 Q21 -9 20 -2 Q18 5 10 6" stroke-width="3"/><path class="fg" d="M-6 6 Q2 14 12 11"/>' + line('M-14 -14 Q0 -20 14 -14') + '<text x="-46" y="38" class="gt">손등이 위</text>');
    if (t === 'under') return g(skin('M-46 -6 L-46 12 L-14 16 L-10 -2 Z') + skin('M-14 18 Q0 26 16 16 L16 0 Q0 -6 -14 -4 Z') + bar + '<path class="fg" d="M16 15 Q27 12 25 2 Q23 -9 12 -9"/><path class="fg" d="M12 12 Q21 9 20 2 Q18 -5 10 -6" stroke-width="3"/><path class="fg" d="M-6 -6 Q2 -14 12 -11"/>' + line('M-14 14 Q0 20 14 14') + '<text x="-46" y="38" class="gt">손바닥이 위</text>');
    if (t === 'neutral') return g(skin('M-46 -6 L-46 12 L-14 12 L-14 -6 Z') + skin('M-14 -16 L4 -16 L4 14 L-14 14 Z') + bar + '<path class="fg" d="M4 -14 Q20 -12 18 -2 Q20 10 4 12"/><path class="fg" d="M0 -12 Q13 -10 12 -2 Q13 6 2 8" stroke-width="3"/><path class="fg" d="M-12 -16 Q-2 -26 12 -18"/><text x="-46" y="38" class="gt">엄지가 위</text>');
    if (t === 'cup') return g('<circle class="eq" cx="0" cy="-10" r="11" stroke-width="3"/>' + skin('M-24 -2 Q-22 18 0 20 Q22 18 24 -2 L16 -4 Q14 8 0 10 Q-14 8 -16 -4 Z') + '<path class="fg" d="M-18 -6 Q-10 -12 -4 -6"/><path class="fg" d="M18 -6 Q10 -12 4 -6"/><text x="-26" y="38" class="gt">두 손으로 받치기</text>');
    if (t === 'floor') return g(skin('M-14 -2 Q-14 -6 -10 -6 L10 -6 Q14 -6 14 -2 L14 14 Q8 20 0 20 Q-8 20 -14 14 Z') + [-10, -3.5, 3, 9].map(function (x) { return '<rect class="sk" x="' + (x - 3) + '" y="-24" width="6" height="19" rx="3"/>'; }).join('') + '<path class="sk" d="M-14 6 Q-26 2 -24 -10 Q-20 -12 -14 -2"/><text x="-26" y="38" class="gt">손가락은 앞으로</text>');
    return g(bar);
  }
  function gripSvg(g) {
    var t = g[0], w = g[1], cx = 58, cy = 46, sx = 176, hw = 22 * w, s = '';
    s += handShape(t, cx, cy);
    s += ln(sx - 30, 20, sx + 30, 20, 'eq2') + '<circle class="lm2" cx="' + (sx - 22) + '" cy="20" r="3"/><circle class="lm2" cx="' + (sx + 22) + '" cy="20" r="3"/>';
    s += ln(sx - hw, 46, sx + hw, 46, 'eq', 3) + ci(sx - hw, 46, 6, 'eq') + ci(sx + hw, 46, 6, 'eq') + ln(sx - 22, 24, sx - 22, 40, 'eq2') + ln(sx + 22, 24, sx + 22, 40, 'eq2');
    s += '<text x="' + sx + '" y="10" text-anchor="middle" class="gt">어깨너비 기준</text><text x="' + sx + '" y="68" text-anchor="middle" class="gt">손 간격 어깨너비 ×' + (Math.round(w * 10) / 10) + '</text>';
    return '<svg viewBox="0 0 240 88" role="img" aria-label="잡는 법 그림">' + s + '</svg>';
  }

  /* ---------- 모달 ---------- */
  var cur = null;
  function css() {
    if (document.getElementById('wk-exd-css')) return;
    var st = document.createElement('style'); st.id = 'wk-exd-css';
    st.textContent = '.exd-bg{position:fixed;inset:0;z-index:9000;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:16px}' +
      '.exd{background:var(--coal,#121214);color:var(--ink,#F4F3EF);border:1px solid var(--hair2,rgba(244,243,239,.26));border-radius:16px;width:100%;max-width:420px;max-height:92vh;overflow:auto;padding:16px}' +
      '.exd h3{font-size:16px;font-weight:700;margin-bottom:2px}.exd .sb{color:var(--mid,#9A9994);font-size:12.5px}' +
      '.exd svg{display:block;width:100%;height:auto;margin:10px 0;background:var(--bg,#0A0A0B);border:1px solid var(--hair,rgba(244,243,239,.14));border-radius:12px}' +
      '.exd .bd{stroke:var(--ink,#F4F3EF);stroke-linecap:round;fill:none}.exd .lm{stroke:var(--mid,#9A9994);stroke-linecap:round;fill:none}' +
      '.exd .hd{fill:var(--bg,#0A0A0B);stroke:var(--ink,#F4F3EF);stroke-width:3}' +
      '.exd .eq{stroke:var(--gold,#E8B04B);stroke-linecap:round;fill:none;stroke-width:2.5}.exd .eq2{stroke:var(--hair2,rgba(244,243,239,.3));stroke-linecap:round;stroke-width:2;fill:none}' +
      '.exd .cb{stroke:var(--gold,#E8B04B);stroke-width:1.2;fill:none;opacity:.8}.exd .fl{stroke:var(--hair2,rgba(244,243,239,.3));stroke-width:2}' +
      '.exd .exd-yt{display:flex;flex-direction:column;align-items:center;gap:2px;margin-top:12px;padding:11px 12px;border-radius:12px;border:1px solid var(--hair2,rgba(244,243,239,.26));background:transparent;color:var(--ink,#F4F3EF);text-decoration:none;font-size:13.5px;font-weight:700}.exd .exd-yt small{font-size:11px;font-weight:400;color:var(--mid,#9A9994)}' +
      '.exd .row{display:flex;gap:8px;margin-top:10px}.exd .row button{flex:1;min-height:44px;border-radius:999px;border:1px solid var(--hair2,rgba(244,243,239,.26));background:var(--surf,#1A1A1E);color:var(--ink,#F4F3EF);font:inherit;font-size:14px;cursor:pointer}' +
      '.exd .row button.pri{background:var(--gold,#E8B04B);border-color:var(--gold,#E8B04B);color:var(--goldink,#1A1306);font-weight:700}' +
      '.exd .gt{font-size:8px;fill:var(--mid,#9A9994);font-family:inherit}.exd .sk{fill:#C9A58B;stroke:#7A5A44;stroke-width:1.2;stroke-linejoin:round}.exd .sl{fill:none;stroke:#7A5A44;stroke-width:1;stroke-linecap:round}.exd .fg{fill:none;stroke:#B8917A;stroke-width:5;stroke-linecap:round}.exd .lm2{fill:var(--mid,#9A9994)}.exd .pn{flex:1;min-width:0;position:relative}.exd .pn .pl{white-space:nowrap;position:absolute;left:8px;top:6px;font-size:11px;color:var(--mid,#9A9994)}.exd .gr{margin-top:6px}.exd .nt{font-size:11.5px;color:var(--mid,#9A9994);margin-top:8px;line-height:1.6}.exd .pr{display:flex;gap:6px}.exd .pr svg{margin:6px 0}' +
      '.exw{display:inline-flex;align-items:stretch}.exw>button:first-child{border-top-right-radius:0!important;border-bottom-right-radius:0!important}' +
      '.exw>.exi{min-width:42px;padding:0!important;border-top-left-radius:0!important;border-bottom-left-radius:0!important;border-left:0!important;font-size:12px;color:var(--gold)}' +
      '.qn .exi{min-height:30px;min-width:30px;padding:0 8px;border-radius:999px;border:1px solid var(--hair2);background:var(--surf);color:var(--gold);font-size:11px;cursor:pointer;margin-left:6px}';
    document.head.appendChild(st);
  }
  function frameSvg(tp, key, k, idx) {
    var isF = key.indexOf('F.') === 0, body = '', c;
    if (isF) { var a = tp.p[0], b = tp.p[1], q = { aa: mix(a.aa, b.aa, k), ll: mix(a.ll, b.ll, k), lean: mix(a.lean || 0, b.lean || 0, k) }; body = front(q, tp); }
    else {
      var ps = tp.p, n = ps.length, pos = idx, i0 = Math.floor(pos) % n, i1 = (i0 + 1) % n, u = pos - Math.floor(pos);
      var A = ps[i0], B = ps[i1], p = { h: mix(A.h, B.h, u), t: mix(A.t, B.t, u), a: mix(A.a, B.a, u), f: mix(A.f, B.f, u), up: mix(A.up || 0, B.up || 0, u) };
      if (A.f2 || B.f2) p.f2 = mix(A.f2, B.f2, u);
      var r = side(p, tp, k); c = r.c; body = r.svg;
      var eq = typeof tp.eq === 'function' ? tp.eq(c, k) : (tp.eq || '');
      body = '<g>' + eq + '</g>' + body;
    }
    var fl = tp.fl === 0 ? '' : '<line class="fl" x1="10" y1="' + FLOOR + '" x2="230" y2="' + FLOOR + '"/>';
    return fl + (tp.rot ? '<g transform="rotate(' + tp.rot + ' 120 130)">' + body + '</g>' : body);
  }
  function panels(tp, key, k, idx, label) {
    var isF = key.indexOf('F.') === 0, h = '';
    h += '<div class="pn">' + svgWrap(frameSvg(tp, key, k, idx)) + '<span class="pl">' + (isF ? '정면' : '옆모습') + '</span></div>';
    var fk = isF ? '' : (FR[key] ? frontSvg(key, tp.p.length > 2 ? k : (k > .5 ? 1 : k)) : '');
    if (fk) h += '<div class="pn">' + svgWrap(fk) + '<span class="pl">' + (FR[key].lie ? '발쪽에서 본 모습' : '정면') + '</span></div>';
    return h;
  }
  function svgWrap(inner, small) { return '<svg viewBox="0 -16 240 166" role="img" aria-label="운동 동작 설명 그림"' + (small ? '' : '') + '>' + inner + '</svg>'; }
  function close() {
    if (!cur) return; cancelAnimationFrame(cur.raf); document.removeEventListener('keydown', cur.key);
    var bg = cur.bg; cur = null; if (bg.parentNode) bg.parentNode.removeChild(bg);
    try { if (cur === null && window.__exdFocus) window.__exdFocus.focus(); } catch (e) {}
  }
  function open(ex, onAdd) {
    css(); close();
    var key = map(ex.name, ex.part), tp = tpl(key);
    var bg = document.createElement('div'); bg.className = 'exd-bg';
    var meta = [ex.part, ex.sub, ex.gear].filter(Boolean).join(' · ');
    var reduce = false; try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
    var h = '<div class="exd" role="dialog" aria-modal="true" aria-label="' + ex.name.replace(/"/g, '') + ' 동작 설명"><h3></h3><div class="sb"></div>';
    if (tp) h += '<div id="exd-stage"></div><p class="sb" id="exd-n"></p>';
    else h += '<p class="sb" style="margin:14px 0">이 운동은 아직 동작 그림이 없습니다. 직접 추가한 운동이거나 그림 제작 대상이 아닌 운동입니다.</p>';
    var gr = tp ? gripOf(ex.name, key) : null;
    if (gr) h += '<div class="gr">' + gripSvg(gr) + '<p class="sb"><b>잡는 법</b> · ' + gr[2] + '</p></div>';
    h += '<p class="nt">DATASMITH가 직접 그린 단순화한 설명 그림입니다. 실제 자세와 다를 수 있으니, 처음에는 가벼운 무게로 시작하고 정확한 자세는 전문가에게 확인받으세요.</p>';
    h += '<a class="exd-yt" id="exd-yt" target="_blank" rel="noopener noreferrer"><span>더 많은 영상 보러가기</span><small>YouTube에서 이 운동 검색 · 새 창</small></a>';
    h += '<div class="row"><button type="button" id="exd-x">닫기</button>' + (onAdd ? '<button type="button" class="pri" id="exd-add">' + (ex.added ? '목록에서 빼기' : '목록에 추가') + '</button>' : '') + '</div></div>';
    bg.innerHTML = h; try { bg.querySelector('#exd-yt').href = 'https://www.youtube.com/results?search_query=' + encodeURIComponent(ex.name + ' 운동 방법'); } catch (e) {} bg.querySelector('h3').textContent = ex.name; bg.querySelector('.sb').textContent = meta;
    document.body.appendChild(bg);
    window.__exdFocus = document.activeElement;
    var st = { bg: bg, raf: 0, key: function (e) { if (e.key === 'Escape') close(); } };
    cur = st; document.addEventListener('keydown', st.key);
    bg.addEventListener('click', function (e) { if (e.target === bg) close(); });
    bg.querySelector('#exd-x').onclick = close; try { bg.querySelector('#exd-x').focus(); } catch (e) {}
    var add = bg.querySelector('#exd-add'); if (add) add.onclick = function () { close(); onAdd(); };
    if (!tp) return;
    bg.querySelector('#exd-n').textContent = tp.n || '';
    var stage = bg.querySelector('#exd-stage'), n = tp.p.length;
    stage.className = 'pr';
    if (reduce) {
      var multi = key.indexOf('F.') === 0 ? [[0, 0], [1, 1]] : tp.p.map(function (_, i) { return [n > 2 ? i / n : (i % 2), i]; });
      stage.className = ''; stage.style.display = 'flex'; stage.style.flexWrap = 'wrap'; stage.style.gap = '6px';
      stage.innerHTML = multi.map(function (kv) { return '<div style="flex:1 1 100%;display:flex;gap:6px">' + panels(tp, key, kv[0], kv[1]) + '</div>'; }).join('');
      return;
    }
    var t0 = 0, PER = tp.hold ? 3200 : (n > 2 ? 1500 * n : 3000);
    function tick(ts) {
      if (cur !== st) return; if (!t0) t0 = ts;
      var ph = ((ts - t0) % PER) / PER, k, idx;
      if (n > 2) { var pos = ph * n, i = Math.floor(pos), u = pos - i; idx = i + (u < .2 ? 0 : u > .8 ? 1 : ease((u - .2) / .6)); k = ((idx % n) / n); }
      else { var q = ph < .15 ? 0 : ph < .5 ? ease((ph - .15) / .35) : ph < .65 ? 1 : 1 - ease((ph - .65) / .35); k = q; idx = q; }
      if (n > 2 && key.indexOf('F.') !== 0) { /* 여러 장 */ }
      stage.innerHTML = panels(tp, key, n > 2 ? (idx % n) / n : k, n > 2 ? idx : k);
      st.raf = requestAnimationFrame(tick);
    }
    st.raf = requestAnimationFrame(tick);
  }
  window.WK_DEMO = { open: open, close: close, has: function (name, part) { return !!tpl(map(name, part)); }, map: map, _T: T, _F: F, _frameKey: function (key, i) { var tp = tpl(key); if (!tp) return ''; var n = tp.p.length; return svgWrap(frameSvg(tp, key, n > 2 ? i / n : (i % 2), n > 2 ? i : (i % 2))); }, _fr: function (key, i) { return FR[key] ? svgWrap(frontSvg(key, i)) : ''; }, _frk: function () { return Object.keys(FR).filter(function (k) { return FR[k]; }); }, _grip: function (n, k) { var g = gripOf(n, k); return g ? gripSvg(g) : ''; }, _n: function (key) { var tp = tpl(key); return tp ? (key.indexOf('F.') === 0 ? 2 : tp.p.length) : 0; }, _frame: function (name, part, which) { var key = map(name, part), tp = tpl(key); if (!tp) return ''; return svgWrap(frameSvg(tp, key, which ? 1 : 0, which ? 1 : 0)); } };
})();
