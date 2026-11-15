/* Pet · 급여-증상 연관 분석 (오늘 하루 + 최근 45일 성분별 비교 + 생활 요인 비교)
   - 급여 기록(S.logs: 사료·간식·수제 등, 섞어 먹이면 각각 기록)의 성분과 「증상」의 시각을 겹쳐 봅니다.
   - 증상 = 행동 기록(긁기·핥기·구토 등) + 급여 기록에 적은 반응 + 이상 배변(무른 변·설사·혈변·점액) + 이상 배뇨(불편·소변량 적음·붉은 소변)
   - 생활 요인(날 단위 비교) = 음수량 부족한 날 · 산책 안 한 날 · 간식 먹은 날 · 새 제품을 처음 먹인 날
   - 신발 산책 비교(2026-11-15) = 신발 신은/안 신은 산책 뒤 48시간 안 발 핥기·긁기
   - 급여 뒤 30분~12시간 안에 증상이 있었는지를 성분마다 세고, 전체 평균과 비교합니다. 기기에서 계산하는 참고용 수치이고 진단이 아닙니다.
   - 데이터가 많을수록 정확해져요: 증상·급여 기록 수에 따라 「참고 수준 / 어느 정도 / 비교적 믿을 만함」을 같이 보여 줍니다. */
(function () {
  var H = 36e5, DAY = 864e5, WMIN = 0.5, WMAX = 12, SPAN = 45;
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function clock(t) { var d = new Date(t); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function dk(t) { var d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function label(k) { return (typeof ALLERGENS !== 'undefined' && ALLERGENS[k] && ALLERGENS[k].label) || k; }
  var SRC_LABEL = { b: '행동', r: '급여 반응', p: '배변', u: '배뇨' };
  function sym() {
    var out = [];
    (S.behaviors || []).forEach(function (e) { out.push({ id: e.id, t: new Date(e.ts).getTime(), kind: e.kind || '증상', parts: e.parts || [], src: 'b', wmax: (e.kind === '구토') ? 24 : WMAX }); });
    (S.logs || []).forEach(function (l) {
      var r = (l.reaction || []).filter(function (x) { return x && x !== '없음'; });
      if (r.length) out.push({ id: 'r' + l.id, t: new Date(l.ts).getTime() + H, kind: '반응 ' + r.join('·'), parts: [], src: 'r', wmax: WMAX });
    });
    (S.poops || []).forEach(function (p) {
      var k = Number(p.shape) >= 6 ? (Number(p.shape) === 7 ? '물설사' : '무른 변') : p.diarrhea ? '설사' : (p.blood || /혈변/.test(p.color || '')) ? '혈변' : p.mucus ? '점액변' : '';
      if (k) out.push({ id: 'p' + p.id, t: new Date(p.ts).getTime(), kind: k, parts: [], src: 'p', wmax: 24 });
    });
    (S.pees || []).forEach(function (p) {
      var bad = p.discomfort || /힘을 줌|불편|소변량이 적음/.test(p.status || '') || /붉은색/.test(p.color || '');
      if (bad) out.push({ id: 'u' + p.id, t: new Date(p.ts).getTime(), kind: '소변 이상', parts: [], src: 'u', wmax: WMAX });
    });
    return out.filter(function (e) { return isFinite(e.t); }).sort(function (a, b) { return a.t - b.t; });
  }
  function feeds() { try { return window.PetBehavior ? PetBehavior._foods().filter(function (f) { return f.type !== '약'; }) : []; } catch (e) { return []; } }   /* 약은 급여로 세지 않습니다 */
  function inWin(f, s) { var h = (s.t - f.t) / H; return h >= WMIN && h <= (s.wmax || WMAX); }

  function compute() {
    var now = Date.now(), from = now - SPAN * DAY, sy = sym().filter(function (s) { return s.t >= from; }), fd = feeds().filter(function (f) { return f.t >= from; });
    var matured = fd.filter(function (f) { return now - f.t >= WMAX * H; });
    var hits = 0, per = {};
    matured.forEach(function (f) {
      var inw = sy.filter(function (s) { return inWin(f, s); }), hit = inw.length > 0;
      if (hit) hits++;
      f.keys.forEach(function (k) {
        var p = per[k] = per[k] || { n: 0, hit: 0, ids: {}, foods: {} };
        p.n++; if (hit) p.hit++;
        inw.forEach(function (s) { p.ids[s.id || s.t] = 1; });
        p.foods[f.name] = (p.foods[f.name] || 0) + 1;
      });
    });
    var base = matured.length ? hits / matured.length : 0;
    var rows = Object.keys(per).map(function (k) {
      var p = per[k], rate = (p.hit + 2 * base) / (p.n + 2);
      return { key: k, label: label(k), n: p.n, hit: p.hit, sy: Object.keys(p.ids).length, rate: rate, lift: rate - base, foods: Object.keys(p.foods).sort(function (a, b) { return p.foods[b] - p.foods[a]; }).slice(0, 2) };
    }).filter(function (r) { return r.n >= 2; }).sort(function (a, b) { return b.rate - a.rate || b.n - a.n || risk(b.key) - risk(a.key); });
    /* 늘 같은 급여에 함께 들어 있어서 결과가 똑같은 성분은 한 줄로 묶어요(구분이 안 되는데 따로 보이면 헷갈립니다) */
    var grp = {}, merged = [];
    rows.forEach(function (r) { var sg = r.n + '|' + r.hit + '|' + r.sy + '|' + r.foods.join(','); if (grp[sg]) { grp[sg].more.push(r.label); } else { r.more = []; grp[sg] = r; merged.push(r); } });
    rows = merged.map(function (r) { if (r.more.length) { r.label = r.label + ' 외 ' + r.more.length + '개'; r.alsoTxt = r.more.join('·'); } return r; });
    var days = {}; sy.forEach(function (s) { days[dk(s.t)] = 1; }); fd.forEach(function (f) { days[dk(f.t)] = 1; });
    var nd = Object.keys(days).length, ns = sy.length, nf = fd.length;
    var level = (ns >= 10 && nf >= 40 && nd >= 14) ? 2 : (ns >= 5 && nf >= 20 && nd >= 7) ? 1 : 0;
    var sc = {}; sy.forEach(function (e) { sc[e.src] = (sc[e.src] || 0) + 1; });
    var srcTxt = Object.keys(sc).map(function (k) { return SRC_LABEL[k] + ' ' + sc[k]; }).join(' · ');
    return { rows: rows, base: base, ns: ns, nf: nf, nd: nd, nm: matured.length, level: level, srcTxt: srcTxt };
  }

  function risk(k) { return (typeof ALLERGENS !== 'undefined' && ALLERGENS[k] && ALLERGENS[k].risk) || 0; }
  function wmL(t) { return Math.round(t); }
  function median(a) { var b = a.slice().sort(function (x, y) { return x - y; }), m = b.length >> 1; return b.length ? (b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2) : 0; }
  /* 날 단위 생활 요인: 요인이 있던 날과 없던 날의 「증상이 있었던 날」 비율 비교 */
  function factors() {
    var now = Date.now(), from = now - SPAN * DAY, td = dk(now);
    var sy = sym().filter(function (e) { return e.t >= from; }), fd = feeds().filter(function (f) { return f.t >= from; });
    var water = {}, walkN = {}, treat = {}, symD = {}, rec = {}, firstSeen = {}, newDay = {};
    (S.waters || []).forEach(function (w) { var t = new Date(w.ts).getTime(); if (t >= from) { var d = dk(t); water[d] = (water[d] || 0) + (Number(w.ml) || 0); rec[d] = 1; } });
    (S.walks || []).forEach(function (w) { var t = new Date(w.start || w.ts).getTime(); if (t >= from) { var d = dk(t); walkN[d] = (walkN[d] || 0) + 1; rec[d] = 1; } });
    (S.logs || []).forEach(function (l) { var t = new Date(l.ts).getTime(); if (!isFinite(t)) return; var d = dk(t), nm = (l.name || '').trim();
      if (nm && (firstSeen[nm] === undefined || t < firstSeen[nm])) firstSeen[nm] = t; });
    Object.keys(firstSeen).forEach(function (nm) { if (firstSeen[nm] >= from + 3 * DAY) newDay[dk(firstSeen[nm])] = 1; });
    fd.forEach(function (f) { var d = dk(f.t); rec[d] = 1; });
    (S.logs || []).forEach(function (l) { var t = new Date(l.ts).getTime(); if (t >= from && /간식|수제/.test(l.type || '')) treat[dk(t)] = 1; });
    sy.forEach(function (e) { var d = dk(e.t); symD[d] = 1; rec[d] = 1; });
    var days = Object.keys(rec).filter(function (d) { return d <= td; });
    /* 오늘 음수량은 아직 하루가 안 끝나 적게 보이므로, 평소 값·날 단위 비교에서는 뺍니다 */
    var wv = Object.keys(water).filter(function (d) { return d < td; }).map(function (d) { return water[d]; }), med = wv.length >= 7 ? median(wv) : 0, out = [];
    function cmp(name, hasFn, domain) {
      var a = 0, ah = 0, b = 0, bh = 0;
      (domain || days).forEach(function (d) { if (hasFn(d)) { a++; if (symD[d]) ah++; } else { b++; if (symD[d]) bh++; } });
      if (a >= 3 && b >= 3) out.push({ name: name, a: a, ah: ah, b: b, bh: bh, ra: ah / a, rb: bh / b, lift: ah / a - bh / b });
    }
    if (med > 0) {
      var wd = days.filter(function (d) { return d < td && water[d] !== undefined; });
      cmp('음수량이 평소(중앙값 ' + wmL(med) + 'ml)의 75% 미만인 날', function (d) { return water[d] < med * 0.75; }, wd);
    }
    var wdays = days.filter(function (d) { return d < td && water[d] !== undefined; });
    var wSy = wdays.filter(function (d) { return symD[d]; }).map(function (d) { return water[d]; }), wNo = wdays.filter(function (d) { return !symD[d]; }).map(function (d) { return water[d]; });
    var avgW = (wSy.length >= 3 && wNo.length >= 3) ? { sy: wSy.reduce(function (x, y) { return x + y; }, 0) / wSy.length, no: wNo.reduce(function (x, y) { return x + y; }, 0) / wNo.length, ns: wSy.length, nn: wNo.length } : null;
    if ((S.walks || []).length) cmp('산책을 안 한 날', function (d) { return !walkN[d]; });
    cmp('간식·수제를 먹은 날', function (d) { return !!treat[d]; });
    cmp('처음 먹인 제품이 있던 날', function (d) { return !!newDay[d]; });
    out.sort(function (x, y) { return y.lift - x.lift; });
    return { rows: out, avgW: avgW, med: med, waterDays: wdays.length, walks: Object.keys(walkN).length, tw: water[td], twn: walkN[td] || 0 };
  }
  function today() {
    var td = dk(Date.now()), sy = sym().filter(function (s) { return dk(s.t) === td; }), fd = feeds().filter(function (f) { return dk(f.t) === td; });
    var allF = feeds(), cnt = {};
    sy.forEach(function (s) {
      var seen = {};
      allF.forEach(function (f) { if (inWin(f, s)) f.keys.forEach(function (k) { seen[k] = 1; }); });
      Object.keys(seen).forEach(function (k) { cnt[k] = (cnt[k] || 0) + 1; });
    });
    var top = Object.keys(cnt).map(function (k) { return { key: k, label: label(k), c: cnt[k] }; }).sort(function (a, b) { return b.c - a.c || risk(b.key) - risk(a.key); });
    var tl = fd.map(function (f) { return { t: f.t, txt: '급여 · ' + f.name + (f.keys.length ? ' (' + f.keys.slice(0, 3).map(label).join('·') + ')' : ''), sy: false }; })
      .concat(sy.map(function (s) { return { t: s.t, txt: s.kind + (s.parts.length ? ' (' + s.parts.join('·') + ')' : ''), sy: true }; })).sort(function (a, b) { return a.t - b.t; });
    return { ns: sy.length, nf: fd.length, top: top, tl: tl };
  }
  function bar(pct, c) { return '<div style="height:6px;border-radius:3px;background:var(--line,#e6e8e6);overflow:hidden"><div style="height:100%;width:' + Math.max(3, Math.round(pct)) + '%;background:' + c + '"></div></div>'; }

  function card() {
    var T = today(), C = compute();
    var h = '<div class="sec-head"><h2 data-fold-label="급여·증상">급여 · 증상 연관 분석</h2><span class="rule"></span></div><div class="card" style="padding:16px 18px">';
    if (!feeds().length || !sym().length) {
      return h + '<div class="empty" style="padding:14px"><p style="line-height:1.65">급여 기록(사료·간식·수제, 섞어 먹이면 각각 기록)과 행동 기록(긁기·핥기·구토 등)이 함께 쌓이면, 어떤 성분을 먹은 뒤 증상이 많았는지 자동으로 비교해 보여 드립니다.<br>기록이 많을수록 분석이 더 정확해집니다.</p></div>' + shoeHtml() + (window.PetInsight ? PetInsight.html() : '') + note(C) + '</div>';
    }
    h += '<div style="font-size:14px;font-weight:700;letter-spacing:-.02em">오늘 하루</div>';
    var F = factors();
    function st(k, v, u, cls, sub) { return '<div class="vz-st' + (cls ? ' ' + cls : '') + '"><span>' + k + '</span><b>' + v + (u ? '<small>' + u + '</small>' : '') + '</b>' + (sub ? '<em>' + sub + '</em>' : '') + '</div>'; }
    h += '<div class="vz-stats">' + st('급여', T.nf, '회') + st('증상', T.ns, '건', T.ns ? 'bad' : '') + st('음수량', F.tw ? Math.round(F.tw) : '—', F.tw ? 'ml' : '', '', F.tw && F.med ? (new Date().getHours() >= 20 ? '평소의 ' + Math.round(F.tw / F.med * 100) + '%' : '지금까지') : '') + st('산책', F.twn, '회') + '</div>';
    if (T.ns && T.top.length) {
      var mx = T.top[0].c;
      h += '<p style="margin:0 0 8px;font-size:13px;line-height:1.65">오늘 증상 ' + T.ns + '건 앞 12시간 안에 가장 많이 겹친 성분은 <b>' + esc(T.top[0].label) + '</b>(' + T.top[0].c + '건)입니다.</p>';
      h += '<div class="ars">' + T.top.slice(0, 4).map(function (x) { return arow(esc(x.label), '', Math.round(x.c / Math.max(1, T.ns) * 100), x.c === mx ? 'var(--signal,#d4472a)' : '#C2600F', '', x.c + '건'); }).join('') + '</div>';
    } else if (T.ns) {
      h += '<p style="margin:0 0 8px;font-size:13px;line-height:1.65">오늘 증상 앞 12시간 안에 성분이 확인된 급여 기록이 없습니다. 급여 기록에 성분을 넣어 주면 비교할 수 있습니다.</p>';
    } else {
      h += '<p style="margin:0 0 8px;font-size:13px;line-height:1.65">오늘은 아직 기록된 증상이 없습니다.</p>';
    }
    if (T.tl.length) {
      /* 하루를 한 줄 띠로: 급여는 Pet 색 점, 증상은 빨간 점 — 먹은 뒤 언제 증상이 났는지 한눈에 봅니다 */
      var d0 = new Date(); d0.setHours(0, 0, 0, 0); var t0 = d0.getTime();
      h += '<div class="vz-tl" role="img" aria-label="오늘 급여와 증상이 있었던 시각">' + T.tl.map(function (e) { var x = Math.max(1, Math.min(99, (e.t - t0) / 864e5 * 100)); return '<i class="' + (e.sy ? 'sy' : 'fd') + '" style="left:' + x.toFixed(1) + '%" title="' + clock(e.t) + ' ' + esc(e.txt) + '"></i>'; }).join('') + '<u style="left:' + Math.max(0, Math.min(100, (Date.now() - t0) / 864e5 * 100)).toFixed(1) + '%"></u></div>'
        + '<div class="vz-tlx"><span>0시</span><span>6시</span><span>12시</span><span>18시</span><span>24시</span></div>'
        + '<div class="vz-lg"><span><i class="fd"></i>급여</span><span><i class="sy"></i>증상</span><span><i class="nw"></i>지금</span></div>'
        + '<ul class="vz-ev">' + T.tl.slice(-8).map(function (e) { return '<li class="' + (e.sy ? 'sy' : 'fd') + '"><b>' + clock(e.t) + '</b>' + esc(e.txt) + '</li>'; }).join('') + '</ul>';
    }

    h += '<div class="ar-sec">최근 ' + SPAN + '일 성분별 비교</div>';
    if (!C.rows.length) {
      h += '<p style="margin:8px 0;font-size:13px;line-height:1.65">같은 성분이 든 급여가 2번 이상, 그리고 12시간이 지난 기록이 쌓이면 성분별로 비교해 드립니다.</p>';
    } else {
      h += '<div class="tiny muted" style="margin:4px 0 10px">급여 뒤 12시간 안에 증상이 있었던 비율입니다. 막대 위 세로선이 전체 평균(' + Math.round(C.base * 100) + '%)이고, 선보다 길수록 평균보다 자주 증상이 있었습니다.</div>';
      h += '<div class="ars">' + C.rows.slice(0, 6).map(function (r) {
        var pc = Math.round(r.rate * 100), col = r.lift >= 0.15 ? 'var(--signal,#d4472a)' : r.lift >= 0.05 ? '#C2600F' : 'var(--ok,#2f8f5f)';
        return arow(esc(r.label), '급여 ' + r.n + '회 중 ' + r.hit + '회 뒤 증상', pc, col, '<b>먹인 것</b> ' + esc(r.foods.join(', ')) + '<br>급여 ' + r.n + '회 중 ' + r.hit + '회 뒤 증상 · 증상 ' + r.sy + '건' + (r.alsoTxt ? '<br>늘 함께 먹어서 구분이 안 되는 성분: ' + esc(r.alsoTxt) : ''), '', Math.round(C.base * 100));
      }).join('') + '</div>';
      var top = C.rows[0];
      if (C.level >= 1 && top.lift >= 0.15) h += '<div class="alert" style="margin:12px 0 0"><span class="ai">i</span><div><b>' + esc(top.label) + '</b> 성분이 든 급여 뒤에 증상이 더 자주 나타났습니다. 그 성분이 없는 사료·간식으로 2주 정도 바꿔 비교해 보시길 바랍니다.</div></div>';
      if (C.base >= 0.85) h += '<p class="tiny muted" style="margin-top:8px;line-height:1.6">거의 모든 급여 뒤에 증상이 기록돼서 성분을 구분하기 어렵습니다. 증상이 없던 날의 급여도 함께 쌓아 주시길 바랍니다.</p>';
    }
    h += factorsHtml(F) + shoeHtml() + (window.PetInsight ? PetInsight.html() : '');
    return h + note(C) + '</div>';
  }
  /* 분석 한 줄(공통 모양): 이름 · % · ⓘ 가 한 줄, 그 아래 막대. 줄을 누르면 근거가 펼쳐집니다. 넓은 화면에서는 2열. */
  function arow(label, sub, pct, col, detail, right, base) {
    /* 색만으로 구분하지 않게 「높음·주의·보통」 글자를 함께 붙입니다. base(전체 평균 %)가 있으면 막대 위에 기준선을 긋습니다. */
    var lv = /signal|d4472a/i.test(col) ? 'hi' : /C2600F/i.test(col) ? 'mid' : 'ok', lvT = { hi: '높음', mid: '주의', ok: '보통' }[lv];
    var head = '<span class="ar-l"><b>' + label + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</span>' + (right ? '' : '<em class="ar-lv ' + lv + '">' + lvT + '</em>') + '<span class="ar-p ' + lv + '">' + (right || (pct + '%')) + '</span>' + (detail ? '<i class="ar-i" aria-hidden="true">i</i>' : '');
    var barH = '<span class="ar-b"><u class="' + lv + '" style="width:' + Math.max(0, Math.min(100, pct)) + '%"></u>' + (base != null ? '<s style="left:' + Math.max(0, Math.min(100, base)) + '%" title="전체 평균 ' + base + '%"></s>' : '') + '</span>';
    return detail ? '<details class="ar"><summary><span class="ar-h">' + head + '</span>' + barH + '</summary><div class="ar-d">' + detail + '</div></details>'
      : '<div class="ar"><span class="ar-h">' + head + '</span>' + barH + '</div>';
  }
  function anote(short, long) { return '<details class="ar-note"><summary><span>' + short + '</span><i class="ar-i" aria-hidden="true">i</i></summary><div>' + long + '</div></details>'; }
  function factorsHtml(F) {
    var HEAD = '<div class="ar-sec">생활 요인 비교</div>';
    if (!F.rows.length && !F.avgW) return HEAD + anote('아직 비교할 기록이 부족합니다', '음수량·산책·간식 기록이 쌓이고, 요인이 있던 날과 없던 날이 각각 3일 이상 되면 비교합니다.');
    var h = HEAD;
    if (F.avgW) h += '<p style="margin:8px 0;font-size:13px;line-height:1.65">하루 음수량은 증상이 있던 날 평균 <b>' + Math.round(F.avgW.sy) + 'ml</b>, 없던 날 평균 <b>' + Math.round(F.avgW.no) + 'ml</b>였습니다.</p>';
    h += '<div class="ars">' + F.rows.map(function (r) {
      var a = Math.round(r.ra * 100), b = Math.round(r.rb * 100), col = r.lift >= 0.2 ? 'var(--signal,#d4472a)' : r.lift >= 0.08 ? '#C2600F' : 'var(--ok,#2f8f5f)';
      return arow(esc(r.name), '아닌 날은 ' + b + '%', a, col, '그런 날 ' + r.a + '일 중 ' + r.ah + '일 증상 (' + a + '%) · 아닌 날 ' + r.b + '일 중 ' + r.bh + '일 (' + b + '%)', '', b);
    }).join('') + '</div>';
    return h;
  }
  /* 신발 산책 ↔ 발 피부(2026-11-15 대표 지시): 신발을 신은 산책과 안 신은 산책 뒤 48시간 안에 발을 핥거나 긁은(또는 발 습진·짓무름을 적은) 기록이 있었는지 비교합니다.
     산책 끝날 때 신발을 골라 둔 산책만 셉니다. 최근 90일, 양쪽 3번 이상일 때 비교합니다. 참고용이며 진단이 아닙니다. */
  var SHOE_SPAN = 90, SHOE_H = 48;
  function pawSym() {
    return (S.behaviors || []).filter(function (b) { return b && ((/핥|긁|깨물/.test(b.kind || '') && (b.parts || []).some(function (x) { return x === '앞발' || x === '뒷발'; })) || /습진|짓무|지간/.test((b.kind || '') + ' ' + (b.note || ''))); })
      .map(function (b) { return new Date(b.ts).getTime(); }).filter(isFinite);
  }
  function shoes() {
    var from = Date.now() - SHOE_SPAN * DAY, ps = pawSym(), A = { n: 0, h: 0 }, B = { n: 0, h: 0 };
    /* 증상은 그 앞의 가장 가까운 산책 하나에만 붙입니다(다음 산책이 있으면 그 전까지만 봄) */
    var ws = (S.walks || []).map(function (w) { return { w: w, t: new Date(w && (w.end || w.start)).getTime() }; }).filter(function (x) { return x.w && isFinite(x.t); }).sort(function (a, b) { return a.t - b.t; });
    ws.forEach(function (x, i) {
      var w = x.w, t = x.t; if ((w.shoes !== true && w.shoes !== false) || t < from || Date.now() - t < SHOE_H * H) return;
      var lim = Math.min(t + SHOE_H * H, i + 1 < ws.length ? ws[i + 1].t : Infinity);
      var hit = ps.some(function (y) { return y >= t && y < lim; }), g = w.shoes ? A : B; g.n++; if (hit) g.h++;
    });
    return { a: A, b: B, ok: A.n >= 3 && B.n >= 3 };
  }
  function shoeHtml() {
    if (!(S.walks || []).some(function (w) { return w && w.shoes != null; })) return '';
    var R = shoes(), h = '<div class="ar-sec" data-ds-new="2026-11-15">신발 산책 · 발 피부 비교</div>';
    if (!R.ok) return h + anote('신발을 신은 산책 ' + R.a.n + '/3 · 안 신은 산책 ' + R.b.n + '/3', '산책을 마칠 때 신발을 신었는지 골라 두면, 신은 산책과 안 신은 산책이 각각 3번 이상 쌓였을 때 산책 뒤 48시간 안에 발을 핥거나 긁은 기록을 비교해 드립니다.');
    var ra = Math.round(R.a.h / R.a.n * 100), rb = Math.round(R.b.h / R.b.n * 100), lift = (R.a.h / R.a.n) - (R.b.h / R.b.n);
    var col = lift >= 0.2 ? 'var(--signal,#d4472a)' : lift >= 0.08 ? '#C2600F' : 'var(--ok,#2f8f5f)';
    h += '<div class="ars">' + arow('신발을 신은 산책 뒤', '안 신은 산책 뒤는 ' + rb + '%', ra, col, '최근 90일, 산책 뒤 48시간 안(다음 산책 전까지)에 발을 핥거나 긁은 기록이 있었던 비율입니다.<br>신은 산책 ' + R.a.n + '번 중 ' + R.a.h + '번 (' + ra + '%) · 안 신은 산책 ' + R.b.n + '번 중 ' + R.b.h + '번 (' + rb + '%)', '', rb) + '</div>';
    if (lift >= 0.2) h += '<div class="alert" style="margin:12px 0 0"><span class="ai">i</span><div>신발을 신은 산책 뒤에 발을 핥거나 긁은 기록이 더 많았습니다. 신발 안에 땀·습기가 차면 발가락 사이가 짓무를 수 있습니다. 산책 뒤 발가락 사이까지 말려 주고, 통기가 잘되는 신발로 바꿔 비교해 보시길 바랍니다.</div></div>';
    else if (lift <= -0.2) h += '<p style="margin:8px 0;font-size:13px;line-height:1.65">신발을 안 신은 산책 뒤에 발을 핥거나 긁은 기록이 더 많았습니다. 바닥 자극(뜨겁거나 거친 길, 제설제 등)이 원인일 수 있습니다.</p>';
    else h += '<p style="margin:8px 0;font-size:13px;line-height:1.65">지금까지는 신발 유무에 따른 큰 차이가 보이지 않습니다.</p>';
    return h;
  }
  function note(C) {
    var L = ['데이터가 아직 적어서 참고용으로만 봐 주시길 바랍니다', '어느 정도 쌓였습니다 — 더 쌓일수록 정확해집니다', '충분히 쌓여서 비교적 믿고 볼 수 있습니다'][C.level];
    function pg(k, v, g) { var w = Math.max(4, Math.min(100, Math.round(v / g * 100))); return '<span class="cr-pg"><span>' + k + '</span><b>' + v + '<small>/' + g + '</small></b><i><u style="width:' + w + '%"></u></i></span>'; }
    return '<div style="position:relative;margin-top:14px;padding:10px 12px;border-radius:12px;background:var(--panel,rgba(127,127,127,.08));font-size:12px;line-height:1.5"><div style="display:flex;align-items:center;gap:6px"><b style="flex:1">' + L + '</b>' +
      '<details class="cr-i cr-in cr-r"><summary aria-label="설명 보기">i</summary><div class="tiny muted">기록이 많을수록 분석 결과가 더 정확해집니다. 최근 ' + SPAN + '일 기준입니다.<br>분석에 쓰는 기록: 급여(사료·간식·수제) · 행동 · 급여 뒤 반응 · 배변 · 배뇨 · 음수량 · 산책' + (C.srcTxt ? ' — 증상 중 ' + C.srcTxt : '') + '<br>같은 성분을 먹은 날과 안 먹은 날이 골고루 있고, 사료·간식 조합이 다양할수록 구분이 잘 됩니다. 함께 먹은 성분은 따로 가리기 어렵습니다.</div></details></div>' +
      '<div class="cr-pgs">' + pg('증상', C.ns, 10) + pg('급여', C.nf, 40) + pg('기록한 날', C.nd, 14) + '</div></div>' +
      anote('참고용 비교 · 진단이 아닙니다', '벼룩·환경·피부 질환 등 다른 원인은 반영되지 않습니다. 증상이 심하거나 반복되면 수의사와 상담해 주시길 바랍니다.');
  }
  window.PetCorrelate = { card: card, _compute: compute, _today: today, _shoes: shoes };
})();
