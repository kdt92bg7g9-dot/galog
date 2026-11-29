  /* ---------- 목표(2026-11-20 대표 「예산 정하기 전에 목표 — 내 집 마련 · 여행 … · 직접 입력, 금액 · 기간을 넣으면 수입 대비 지출을 보고 달마다 모을 돈 · 줄이면 좋을 지출을 추천」
     「사업 목표는 다르게 — 지점 늘리기 · 이익 극대화 등 사업자가 좋아할 것으로」)
     · 저장: 내 계정 동기화 칸 prefs/ledger-goals {공간 번호: [목표…]}. 나만 봅니다(함께 쓰는 사람에게 보이지 않음).
     · 분석: 지난 세 달(기록이 있는 달만, 없으면 이번 달) 평균. 나 = 내 가계부 수입 · 지출(고정비 포함), 가족 = 이 공간 가계부, 사업 = 매출 · 원가 · 비용.
     · 추천은 참고용 계산입니다(금융 · 세무 자문 아님). 저장된 기록은 바꾸지 않습니다. 「이 예산으로 정하기」를 누를 때만 예산을 저장합니다. */
  var GOALS_P = [['home', '내 집 마련'], ['trip', '여행'], ['emergency', '비상금'], ['wedding', '결혼'], ['car', '차 마련'], ['study', '교육 · 자기계발'], ['retire', '노후 준비'], ['custom', '직접 입력']];
  var GOALS_B = [['profit', '이익 키우기', '목표 월 이익'], ['branch', '지점 늘리기', '필요한 자금'], ['sales', '매출 키우기', '목표 월 매출'], ['cost', '비용 줄이기', '목표 월 비용'], ['reserve', '운영 자금 쌓기', '모을 금액'], ['custom', '직접 입력', '목표 금액']];
  function goalsOf(sid) { var m = X.goals || {}; return Array.isArray(m[sid]) ? m[sid] : []; }
  function ymBack(n) { return monthStart(YM, n).slice(0, 7); }
  function monthsSince(ym0) { if (!ym0) return 0; return Math.max(0, (+YM.slice(0, 4) - +ym0.slice(0, 4)) * 12 + (+YM.slice(5, 7) - +ym0.slice(5, 7))); }
  function r1k(n) { return Math.ceil(n / 1000) * 1000; }
  /* 달마다 실제로 모은 돈(2026-11-23 대표 「이번 달 실 저축금액 버튼 · 로직은 그에 맞게」): g.dep = { 'YYYY-MM': 원 } — 이용자가 넣은 값만.
     모은 돈 = 처음에 모아 둔 돈(g.saved) + 달마다 넣은 돈. 이번 달 목표(need)는 이번 달 넣기 전 금액으로 셈해 한 달 안에서는 바뀌지 않게 하고, 다음 달부터 남은 금액 ÷ 남은 개월로 다시 셈 */
  function goalDep(g, ym) { var d = g && g.dep || {}; return ym ? Math.max(0, +d[ym] || 0) : Object.keys(d).reduce(function (t, k) { return t + Math.max(0, +d[k] || 0); }, 0); }
  function goalTotal(g) { return (+g.saved || 0) + goalDep(g); }
  function goalBefore(g) { return goalTotal(g) - goalDep(g, YM); }
  /* 지난 세 달 평균: {inc, spend, n, cats:[[이름, 달 평균]], fixed} — 사업은 inc=매출, spend=원가+비용 */
  function goalStats(sp) {
    var yms = [1, 2, 3].map(ymBack), rows = [];
    function pick(fn) { var r = yms.map(function (y) { return fn(y); }).filter(function (o) { return o.inc || o.spend; }); return r.length ? r : [fn(YM)]; }
    var cats = {};
    if (sp.kind === 'me') {
      rows = pick(function (y) { return { y: y, inc: myIncome(y), spend: mySpend(y) }; });
      var use = rows.map(function (o) { return o.y; });
      X.book.forEach(function (r) { if (r.kind === 'expense' && !NOSPEND[r.category] && use.indexOf(String(r.date).slice(0, 7)) >= 0) cats[CATN[r.category] || '기타'] = (cats[CATN[r.category] || '기타'] || 0) + (+r.amount || 0); });
      var fx = use.reduce(function (t, y) { return t + fixedSum(y); }, 0); if (fx) cats['고정비'] = fx;
    } else if (ledOf(sp) && ledOf(sp) === X.pid) {
      var catNm = function (id) { var c = X.cats.filter(function (x) { return x.id === id; })[0]; return c ? (c.name || '기타') : '기타'; };
      rows = pick(function (y) { return { y: y, inc: bizSum(y, ['revenue']), spend: bizSum(y, sp.kind === 'store' ? ['cogs', 'expense'] : ['expense', 'cogs']) }; });
      var use2 = rows.map(function (o) { return o.y; });
      X.biz.forEach(function (e) { var k = catKind(e.category_id); if ((k === 'expense' || k === 'cogs') && use2.indexOf(String(e.entry_date).slice(0, 7)) >= 0) { var nm = catNm(e.category_id); cats[nm] = (cats[nm] || 0) + (+e.amount || 0); } });
    } else return null;
    var n = rows.length, inc = rows.reduce(function (t, o) { return t + o.inc; }, 0) / n, spend = rows.reduce(function (t, o) { return t + o.spend; }, 0) / n;
    var list = Object.keys(cats).map(function (k) { return [k, cats[k] / n]; }).sort(function (a, b) { return b[1] - a[1]; });
    return { inc: Math.round(inc), spend: Math.round(spend), n: n, cats: list, months: rows.map(function (o) { return o.y; }) };
  }
  var GOAL_KEEP = /고정비|주거|관리|보험|대출|의료|교육|공과금|월세|임대|급여|인건비|세금|이자/;
  function cutTips(st, gap, rate) {
    var out = [], left = gap; st.cats.filter(function (c) { return !GOAL_KEEP.test(c[0]) && c[1] >= 10000; }).slice(0, 4).forEach(function (c) { if (left <= 0) return; var cut = Math.min(r1k(c[1] * rate), r1k(left)); if (cut < 1000) return; out.push([c[0], c[1], cut]); left -= cut; });
    return { list: out, total: out.reduce(function (t, x) { return t + x[2]; }, 0) };
  }
  /* 목표 계획 그림(2026-11-22 대표 지시 「달마다 ○원씩 모으면 ○개월 뒤 — 시각화」): 달마다 쌓이는 막대 + 지금 · 도착 연월, 필요한 달 저축 대 현재 여유 자금 */
  function goalViz(g, pl) {
    var tg = +g.target || 0, sv = goalTotal(g), m = pl.mLeft || 1; if (!(tg > goalBefore(g))) return '';
    var need = r1k((tg - goalBefore(g)) / m), n = Math.min(m, 36), step = m / n, now = new Date(), end = new Date(now.getFullYear(), now.getMonth() + m, 1);
    var endL = end.getFullYear() + '.' + String(end.getMonth() + 1).padStart(2, '0'), bw = 300 / n;
    var bars = ''; for (var i = 1; i <= n; i++) { var v = Math.min(tg, sv + need * step * i), h = Math.max(2, v / tg * 84); bars += '<rect x="' + ((i - 1) * bw + bw * 0.14).toFixed(1) + '" y="' + (96 - h).toFixed(1) + '" width="' + (bw * 0.72).toFixed(1) + '" height="' + h.toFixed(1) + '" rx="' + Math.min(3, bw * 0.3).toFixed(1) + '" fill="' + (i === n ? 'var(--u-ok)' : 'var(--u-hair2)') + '"/>'; }
    var sh = sv / tg * 84;
    var out = '<div style="display:flex;flex-direction:column;gap:6px" data-ds-new="2026-11-22">'
      + '<div class="row" style="align-items:baseline"><span class="k" style="font-weight:700">달마다 <b style="color:var(--u-ok)">' + W(need) + '</b></span><span class="sub">' + m + '개월 뒤 · ' + endL + ' 도착</span></div>'
      + '<svg viewBox="0 0 300 112" width="100%" role="img" aria-label="달마다 ' + W(need) + '씩 모으면 ' + endL + '에 목표 ' + W(tg) + '에 닿는 그래프" style="display:block">'
      + '<line x1="0" y1="12" x2="300" y2="12" stroke="var(--u-ok)" stroke-width="1.2" stroke-dasharray="4 3"/>'
      + bars + (sv > 0 ? '<rect x="0" y="' + (96 - sh).toFixed(1) + '" width="300" height="' + sh.toFixed(1) + '" fill="var(--u-ok)" opacity=".18"/>' : '')
      + '<text x="0" y="110" font-size="10" fill="var(--u-mid)">지금 ' + W(sv) + '</text><text x="300" y="110" font-size="10" text-anchor="end" fill="var(--u-ok)" font-weight="700">' + endL + ' ' + W(tg) + '</text></svg>';
    if (pl.st && pl.st.inc > 0) {
      var sur = Math.max(0, pl.st.inc - pl.st.spend), mx = Math.max(need, sur, 1), ok = sur >= need;
      var hb = function (lab, v, col) { return '<div style="display:grid;grid-template-columns:92px 1fr auto;gap:8px;align-items:center;font-size:13px"><span class="sub">' + lab + '</span><span class="bar" style="height:10px"><i style="width:' + Math.max(2, v / mx * 100) + '%;background:' + col + '"></i></span><b>' + W(v) + '</b></div>'; };
      out += hb('필요한 달 저축', need, 'var(--u-ok)') + hb('현재 여유 자금', sur, ok ? 'var(--u-ok)' : 'var(--u-err)');
    }
    return out + '</div>';
  }
  /* 목표 하나의 계획(글 줄 · 추천 예산) */
  function goalPlan(sp, g) {
    var st = goalStats(sp), biz = sp.kind === 'store', el = monthsSince(g.start), mLeft = Math.max(1, (+g.months || 1) - el), lines = [], budget = 0, need = 0, got = 0;
    if (!st) { need = r1k(Math.max(0, (+g.target || 0) - goalBefore(g)) / mLeft); return { lines: ['이 공간 가계부를 열면 지난 기록으로 계획을 계산합니다.'], st: null, mLeft: mLeft, need: need, got: goalDep(g, YM) }; }
    var basis = '지난 ' + st.n + '달 평균 ' + (biz ? '매출 ' + W(st.inc) + ' · 비용 ' + W(st.spend) + ' · 이익 ' + W(st.inc - st.spend) : '수입 ' + W(st.inc) + ' · 지출 ' + W(st.spend)) + ' 기준';
    var surplus = st.inc - st.spend;
    if (!biz || g.kind === 'branch' || g.kind === 'reserve' || g.kind === 'custom') {
      need = r1k(Math.max(0, (+g.target || 0) - goalBefore(g)) / mLeft); got = goalDep(g, YM);
      if (goalTotal(g) >= (+g.target || 0) && +g.target) { lines.push('목표 금액을 모두 모았습니다.'); return { lines: lines, basis: basis, st: st, mLeft: mLeft, budget: 0, need: 0, got: got }; }
      lines.push('달마다 ' + W(need) + '씩 모으면 ' + mLeft + '개월 뒤 목표에 닿습니다.');
      if (got >= need) lines.push('이번 달 목표액을 달성했습니다.' + (got > need && mLeft > 1 ? ' 더 모은 ' + W(got - need) + '을 남은 달에 나누면 다음 달부터 달마다 ' + W(r1k(Math.max(0, (+g.target || 0) - goalTotal(g)) / (mLeft - 1))) + '씩 모으면 됩니다.' : ''));
      else if (got > 0) lines.push('이번 달 ' + W(need - got) + '을 더 모으면 이번 달 목표액을 채웁니다.');
      if (!st.inc) lines.push(biz ? '매출 기록이 없어 이익으로 견주지 못했습니다.' : '수입 기록이 없어 수입 대비로 견주지 못했습니다. 수입을 기록하면 더 정확해집니다.');
      else if (surplus >= need) { lines.push((biz ? '지금 이익' : '현재 여유 자금') + '(달 평균 ' + W(surplus) + ')으로 충분합니다. ' + (biz ? '이익의 ' + Math.round(need / Math.max(1, surplus) * 100) + '%를' : W(need) + '을') + ' 먼저 따로 모아 두시길 권합니다.'); budget = biz ? 0 : r1k(st.inc - need); }
      else {
        var gap = need - Math.max(0, surplus), tip = cutTips(st, gap, biz ? 0.1 : 0.2);
        lines.push((biz ? '지금 이익' : '현재 여유 자금') + '은 달 평균 ' + W(Math.max(0, surplus)) + '이라 달마다 ' + W(gap) + '이 모자랍니다.');
        tip.list.forEach(function (x) { lines.push('· ' + x[0] + ' 달 평균 ' + W(x[1]) + ' → ' + W(x[2]) + ' 줄이기'); });
        var rest = gap - tip.total;
        if (rest > 0) { var can = Math.max(0, surplus) + tip.total; lines.push(can > 0 ? '이만큼 줄여도 ' + W(rest) + '이 모자랍니다. 기간을 ' + Math.ceil((((+g.target || 0) - goalTotal(g)) / can)) + '개월로 늘리거나 ' + (biz ? '매출을 늘리는 방법' : '수입을 늘리는 방법') + '을 함께 보시길 바랍니다.' : '지금은 지출이 수입보다 많습니다. 먼저 지출을 수입 아래로 맞추는 것부터 권합니다.'); }
        budget = biz ? r1k(st.spend - tip.total) : r1k(Math.max(0, st.inc - need));
      }
    } else if (g.kind === 'profit') {
      var T = +g.target || 0, now = st.inc - st.spend, gp = T - now, mg = st.inc ? now / st.inc : 0;
      if (gp <= 0) lines.push('지금 이익(달 평균 ' + W(now) + ')이 이미 목표를 넘습니다. 목표를 올려 보셔도 좋습니다.');
      else {
        lines.push('달마다 이익을 ' + W(gp) + ' 더 늘려야 합니다.');
        if (mg > 0) lines.push('· 지금 이익률 ' + Math.round(mg * 100) + '%라면 매출을 ' + W(r1k(gp / mg)) + ' 더 늘리면 됩니다.');
        var tp = cutTips(st, gp, 0.1); tp.list.forEach(function (x) { lines.push('· 비용 ' + x[0] + ' 달 평균 ' + W(x[1]) + ' → ' + W(x[2]) + ' 줄이기'); });
        if (mLeft > 1) lines.push('· ' + mLeft + '개월 동안 나누면 달마다 이익을 ' + W(r1k(gp / mLeft)) + '씩 올려 가면 됩니다.');
        budget = r1k(st.spend - tp.total);
      }
    } else if (g.kind === 'sales') {
      var Ts = +g.target || 0, gr = st.inc ? Ts / st.inc : 0;
      if (!st.inc) lines.push('매출 기록이 없어 지금과 견주지 못했습니다.');
      else if (gr <= 1) lines.push('지금 매출(달 평균 ' + W(st.inc) + ')이 이미 목표를 넘습니다.');
      else { lines.push('지금보다 매출을 ' + Math.round((gr - 1) * 100) + '% 늘려야 합니다(달 평균 ' + W(st.inc) + ' → ' + W(Ts) + ').'); lines.push('· ' + mLeft + '개월 동안이면 달마다 약 ' + (Math.round((Math.pow(gr, 1 / mLeft) - 1) * 1000) / 10) + '%씩 늘리면 됩니다.'); var mg2 = st.inc ? (st.inc - st.spend) / st.inc : 0; if (mg2 > 0) lines.push('· 이익률이 지금(' + Math.round(mg2 * 100) + '%)과 같다면 달 이익은 약 ' + W(r1k(Ts * mg2)) + '가 됩니다.'); }
    } else if (g.kind === 'cost') {
      var Tc = +g.target || 0, gc = st.spend - Tc;
      if (gc <= 0) lines.push('지금 비용(달 평균 ' + W(st.spend) + ')이 이미 목표 아래입니다.');
      else { lines.push('달마다 비용을 ' + W(gc) + ' 줄여야 합니다.'); var tc = cutTips(st, gc, 0.15); tc.list.forEach(function (x) { lines.push('· ' + x[0] + ' 달 평균 ' + W(x[1]) + ' → ' + W(x[2]) + ' 줄이기'); }); if (st.inc) lines.push('· 목표대로면 이익률이 ' + Math.round((st.inc - Tc) / st.inc * 100) + '%가 됩니다.'); budget = r1k(Tc); }
    }
    return { lines: lines, basis: basis, st: st, mLeft: mLeft, budget: budget, need: need, got: got };
  }
  /* 이번 달 실제 저축 줄: 이번 달 목표액 대비 막대 + 「이번 달 실 저축」 단추, 지난달 결과 한 줄 */
  function goalMonth(g, pl) {
    var tg = +g.target || 0; if (!tg) return '';
    var need = pl.need || 0, got = goalDep(g, YM), pm = ymBack(1), pg = goalDep(g, pm), mo = +YM.slice(5, 7), pc = need ? Math.min(100, Math.round(got / need * 100)) : (got ? 100 : 0);
    return '<div style="display:flex;flex-direction:column;gap:6px;padding:10px 12px;border:1px solid var(--u-hair);border-radius:14px;background:var(--u-bg)" data-ds-new="2026-11-23">'
      + '<div class="row" style="align-items:center"><span style="font-size:14px;font-weight:700">' + mo + '월 실제 저축 <b style="color:var(--u-ok)">' + W(got) + '</b>' + (need ? '<span class="sub" style="font-weight:400"> / 이번 달 목표액 ' + W(need) + '</span>' : '') + '</span>'
      + '<button type="button" class="lnk" data-goaldep="' + esc(g.id) + '">' + (got ? '이번 달 저축 수정' : '이번 달 저축 입력') + '</button></div>'
      + (need ? '<div class="bar" role="img" aria-label="이번 달 목표액의 ' + pc + '퍼센트"><i style="width:' + pc + '%;background:' + (got >= need ? 'var(--u-ok)' : 'var(--u-acc)') + '"></i></div>' : '')
      + (pg || (g.dep && pm in g.dep) ? '<span class="sub">지난달(' + (+pm.slice(5, 7)) + '월) 실제 저축 ' + W(pg) + '</span>' : '')
      + '</div>';
  }
  function sheetGoalDep(gid) {
    var sp = spById(S.spid); if (!sp) return; var g = goalsOf(sp.id).filter(function (x) { return x.id === gid; })[0]; if (!g) return;
    var pm = ymBack(1), canPrev = !g.start || g.start <= pm;
    S.gdep = { sid: sp.id, id: g.id, ym: S.gdep && S.gdep.id === g.id && S.gdep.ym ? S.gdep.ym : YM };
    var ym = S.gdep.ym, pl = goalPlan(sp, g), mo = function (y) { return (+y.slice(5, 7)) + '월'; };
    var hint = '';
    var svb = sp.kind === 'me' ? mySaving(ym) : 0;
    if (svb > 0) hint += '<span class="sub">가계부에 「저축」 분류로 기록한 ' + mo(ym) + ' 금액: ' + W(svb) + '</span><button type="button" class="pill" data-gdepfill="' + svb + '" style="align-self:flex-start">' + W(svb) + ' 그대로 입력</button>';
    if (sp.kind === 'me' && ym === YM) { var inc = myIncome(YM), sp0 = mySpend(YM); if (inc > 0) hint += '<span class="sub">참고: 이번 달 가계부의 수입 ' + W(inc) + ' − 지출 ' + W(sp0) + ' = 남은 금액 ' + W(inc - sp0) + '</span>' + (inc - sp0 > 0 ? '<button type="button" class="pill" data-gdepfill="' + (inc - sp0) + '" style="align-self:flex-start">남은 금액 ' + W(inc - sp0) + ' 그대로 입력</button>' : ''); }
    openSheet('<span class="grip"></span><div class="sh-h"><b>' + esc(goalName(sp, g)) + ' · 실제 저축</b>' + XB + '</div>'
      + (canPrev ? '<div class="chips" role="group" aria-label="어느 달">' + [YM, pm].map(function (y) { return '<button type="button" data-gdepm="' + y + '"' + (y === ym ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + '>' + (y === YM ? '이번 달' : '지난달') + '(' + mo(y) + ')</button>'; }).join('') + '</div>' : '')
      + F('gDep', mo(ym) + '에 이 목표로 실제로 모은 돈', numIn('gDep', goalDep(g, ym) || '', '예: 2,723,000'))
      + (ym === YM && pl.need ? '<span class="sub">이번 달 목표액은 ' + W(pl.need) + '입니다.</span>' : '')
      + hint
      + '<span class="sub">적금 · 저축 통장에 실제로 옮긴 금액을 넣습니다. 넣은 금액만큼 모은 돈에 더해지고, 다음 달부터 달마다 모을 돈을 다시 계산합니다. 0을 넣으면 그 달 기록을 삭제합니다.</span>'
      + '<button type="button" class="btn" data-gdepsave="1">저장</button>');
  }
  async function goalDepSave(btn) {
    var D = S.gdep; if (!D || S.busy) return; var raw = val('gDep'), n = Math.round(numv('gDep') || 0);
    if (String(raw || '').trim() === '' ) return toast('금액을 입력하시길 바랍니다');
    if (!(n >= 0) || n > 1e11) return toast('금액을 다시 확인하시길 바랍니다');
    var M = Object.assign({}, X.goals || {}), L = goalsOf(D.sid).map(function (x) {
      if (x.id !== D.id) return x; var dep = Object.assign({}, x.dep || {}); if (n > 0) dep[D.ym] = n; else delete dep[D.ym];
      return Object.assign({}, x, { dep: dep, updated: new Date().toISOString() }); });
    M[D.sid] = L; S.busy = true; btn.disabled = true;
    try { await syncOp('prefs', 'ledger-goals', { map: M }); X.goals = M; S.busy = false; closeSheet(); render(); toast(n > 0 ? (+D.ym.slice(5, 7)) + '월 실제 저축 ' + W(n) + '을 저장했습니다' : (+D.ym.slice(5, 7)) + '월 저축 기록을 삭제했습니다'); }
    catch (er) { S.busy = false; btn.disabled = false; toast('저장하지 못했습니다'); }
  }
  function goalName(sp, g) { var L = sp.kind === 'store' ? GOALS_B : GOALS_P, k = L.filter(function (x) { return x[0] === g.kind; })[0]; return g.kind === 'custom' ? (g.name || '나의 목표') : (k ? k[1] : '목표'); }
  function goalCard() {
    if (OFF.goal) return '';
    if (S.sp === 'all' || !S.spid) return ''; var sp = spById(S.spid); if (!sp) return '';
    var L = goalsOf(sp.id), biz = sp.kind === 'store';
    if (!L.length) return '<div class="card" style="gap:10px" data-ds-new="2026-11-20"><div class="row"><b style="font-size:15px">' + (biz ? '사업 목표' : '모으고 싶은 목표') + '</b></div><span class="sub">' + (biz ? '이익 키우기 · 지점 늘리기처럼 목표를 정하면, 매출과 비용을 보고 달마다 할 일과 줄이면 좋을 비용을 계산해 드립니다.' : '내 집 마련 · 여행처럼 목표 금액과 기간을 정하면, 수입과 지출을 보고 달마다 모을 돈과 줄이면 좋을 지출을 계산해 드립니다.') + '</span><button type="button" class="btn ghost" data-goalnew="1">+ 목표 정하기</button></div>';
    return '<div class="card" style="gap:12px" data-ds-new="2026-11-20"><div class="row"><b style="font-size:15px">' + (biz ? '사업 목표' : '목표') + '</b><button type="button" class="lnk" data-goalnew="1">+ 목표</button></div>'
      + L.map(function (g) { var pl = goalPlan(sp, g), money = !biz || g.kind === 'branch' || g.kind === 'reserve' || g.kind === 'custom', pc = money && +g.target ? Math.min(100, Math.round(goalTotal(g) / +g.target * 100)) : 0;
        return '<div class="lpc" style="gap:8px"><div class="row"><b style="font-size:15px">' + esc(goalName(sp, g)) + '</b><button type="button" class="lnk" data-goaled="' + esc(g.id) + '">수정</button></div>'
          + '<span class="sub">' + (money ? W(+g.target || 0) + ' · ' + (+g.months || 0) + '개월 · 남은 ' + pl.mLeft + '개월' : (GOALS_B.filter(function (x) { return x[0] === g.kind; })[0] || ['', '', '목표'])[2] + ' ' + W(+g.target || 0) + ((+g.months) ? ' · ' + g.months + '개월 안에' : '')) + '</span>'
          + (money ? '<div class="bar" role="img" aria-label="목표의 ' + pc + '퍼센트 모음"><i style="width:' + pc + '%;background:var(--u-ok)"></i></div><span class="sub">모은 돈 ' + W(goalTotal(g)) + ' (' + pc + '%)' + (goalDep(g) ? ' · 처음 ' + W(+g.saved || 0) + ' + 달마다 넣은 돈 ' + W(goalDep(g)) : '') + '</span>' + goalMonth(g, pl) : '')
          + (money ? goalViz(g, pl) : '')
          + '<div style="display:flex;flex-direction:column;gap:4px;font-size:14px;line-height:1.6">' + pl.lines.map(function (t) { return '<span>' + esc(t) + '</span>'; }).join('') + '</div>'
          + (pl.basis ? '<span class="sub">' + esc(pl.basis) + '. 참고용 계산이며 금융 · 세무 자문이 아닙니다.</span>' : '')
          + (pl.budget > 0 ? '<button type="button" class="pill" data-goalbud="' + esc(sp.id) + '" data-amt="' + pl.budget + '" style="align-self:flex-start">이 공간 한 달 ' + (biz ? '비용 ' : '') + '예산을 ' + W(pl.budget) + '으로 정하기</button>' : '')
          + '</div>'; }).join('') + '</div>';
  }
  function sheetGoal(gid) {
    var sp = spById(S.spid); if (!sp) return; var biz = sp.kind === 'store', g = goalsOf(sp.id).filter(function (x) { return x.id === gid; })[0] || null, L = biz ? GOALS_B : GOALS_P, k0 = g ? g.kind : L[0][0];
    S.goal = { sid: sp.id, id: g ? g.id : null, kind: k0 };
    openSheet('<span class="grip"></span><div class="sh-h"><b>' + (g ? '목표 수정' : biz ? '사업 목표 정하기' : '목표 정하기') + '</b>' + XB + '</div>'
      + '<div class="fld"><span style="font-size:14.5px;font-weight:700">어떤 목표입니까?</span><div class="chips" role="group" aria-label="목표 종류" style="flex-wrap:wrap;overflow:visible">' + L.map(function (x) { return '<button type="button" data-goalk="' + x[0] + '"' + (x[0] === k0 ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + '>' + x[1] + '</button>'; }).join('') + '</div></div>'
      + '<div id="goalNameW"' + (k0 === 'custom' ? '' : ' hidden') + '>' + F('gName', '목표 이름', '<input id="gName" type="text" maxlength="30" autocomplete="off" placeholder="예: 새 노트북" value="' + esc(g && g.name || '') + '">') + '</div>'
      + F('gAmt', '<span id="gAmtL">' + goalAmtLabel(biz, k0) + '</span>', numIn('gAmt', g ? g.target : '', '예: 10,000,000'))
      + F('gMon', '몇 개월 안에', '<input id="gMon" type="text" inputmode="numeric" autocomplete="off" placeholder="예: 24" value="' + esc(g ? g.months || '' : '') + '">')
      + '<div id="goalSavedW"' + (biz && /profit|sales|cost/.test(k0) ? ' hidden' : '') + '>' + F('gSaved', '처음에 모아 둔 돈 (선택)', numIn('gSaved', g ? g.saved || '' : '', '예: 2,000,000')) + '</div>'
      + '<span class="sub">지난 세 달의 ' + (biz ? '매출 · 비용' : '수입 · 지출') + '을 보고 계산합니다. 목표는 나만 봅니다.</span>'
      + '<button type="button" class="btn" data-goalsave="1">저장</button>' + (g ? '<button type="button" class="lnk" data-goaldel="' + esc(g.id) + '" style="align-self:center;color:var(--u-err)">이 목표 삭제</button>' : ''));
  }
  function goalAmtLabel(biz, k) { if (!biz) return '목표 금액'; var x = GOALS_B.filter(function (y) { return y[0] === k; })[0]; return x ? x[2] : '목표 금액'; }
  async function goalSave(btn) {
    var G = S.goal; if (!G || S.busy) return; var amt = Math.round(numv('gAmt') || 0), mon = parseInt(String(val('gMon') || '').replace(/[^0-9]/g, ''), 10) || 0, nm = (val('gName') || '').trim().slice(0, 30);
    if (!(amt > 0)) return toast('금액을 입력하시길 바랍니다');
    var needMon = !(spById(G.sid).kind === 'store' && /profit|cost/.test(G.kind));
    if (needMon && !(mon >= 1 && mon <= 600)) return toast('기간을 1~600개월로 입력하시길 바랍니다');
    if (G.kind === 'custom' && !nm) return toast('목표 이름을 입력하시길 바랍니다');
    var M = Object.assign({}, X.goals || {}), L = goalsOf(G.sid).slice(), old = L.filter(function (x) { return x.id === G.id; })[0];
    var g = Object.assign({}, old || { id: 'g_' + Date.now().toString(36), start: YM, created: new Date().toISOString() }, { kind: G.kind, name: G.kind === 'custom' ? nm : '', target: amt, months: mon || 0, saved: Math.round(numv('gSaved') || 0), updated: new Date().toISOString() });
    if (old) L = L.map(function (x) { return x.id === g.id ? g : x; }); else { if (L.length >= 5) return toast('공간마다 목표는 5개까지 정할 수 있습니다'); L.push(g); }
    M[G.sid] = L; S.busy = true; btn.disabled = true;
    try { await syncOp('prefs', 'ledger-goals', { map: M }); X.goals = M; S.busy = false; closeSheet(); render(); toast('목표를 저장했습니다'); }
    catch (er) { S.busy = false; btn.disabled = false; toast('저장하지 못했습니다'); }
  }
  async function goalDel(btn) {
    if (btn.getAttribute('data-armed') !== '1') { btn.setAttribute('data-armed', '1'); btn.textContent = '한 번 더 누르면 삭제합니다'; return; }
    var G = S.goal, M = Object.assign({}, X.goals || {}); M[G.sid] = goalsOf(G.sid).filter(function (x) { return x.id !== btn.getAttribute('data-goaldel'); });
    try { await syncOp('prefs', 'ledger-goals', { map: M }); X.goals = M; closeSheet(); render(); toast('목표를 삭제했습니다'); } catch (er) { toast('삭제하지 못했습니다'); }
  }
  async function goalBudget(btn) {
    var sid = btn.getAttribute('data-goalbud'), n = +btn.getAttribute('data-amt'); if (!(n > 0) || S.busy) return;
    if (btn.getAttribute('data-armed') !== '1') { btn.setAttribute('data-armed', '1'); btn.textContent = '한 번 더 누르면 한 달 예산을 ' + W(n) + '으로 저장합니다'; return; }
    S.busy = true; var id = 'spbudget:' + sid;
    try { await syncOp('book', id, { id: id, type: 'spacebudget', space: sid, amount: n, updatedAt: new Date().toISOString() }); X.bud[sid] = n; S.busy = false; render(); toast('한 달 예산을 ' + W(n) + '으로 정했습니다'); }
    catch (er) { S.busy = false; toast('저장하지 못했습니다'); }
  }
  /* 예산 구간 알림(2026-11-20 대표 「예산 대비 지출이 구간별로 도달하면 알림」): 이번 달 공간별 지출이 예산의 50 · 80 · 100%를 처음 넘을 때
     알림 센터에 한 번 남기고(서버의 같은 열쇠는 한 번만 — 두 기기에서 열어도 한 번), 지금 화면에도 짧게 알립니다. 지난 달 · 예산 없는 공간은 보지 않습니다 */
  var BUD_STEPS = [50, 80, 100], budT = 0;
  function budCheck() {
    if (!X.loaded || !X.bud) return; clearTimeout(budT);
    budT = setTimeout(function () {
      S.budSeen = S.budSeen || {}; var newest = null;
      spaces().forEach(function (sp) {
        var bd = +X.bud[sp.id] || 0; if (!bd) return; var spent = 0; try { spent = spSpend(sp) || 0; } catch (e) { return; }
        var pc = Math.floor(spent / bd * 100);
        BUD_STEPS.forEach(function (st) {
          if (pc < st) return; var key = 'budget:' + sp.id + ':' + YM + ':' + st; if (S.budSeen[key]) return; S.budSeen[key] = 1;
          var seenL = lsGet('semteo.bud.seen', {}) || {}, first = !seenL[key]; seenL[key] = 1; Object.keys(seenL).forEach(function (k) { if (k.indexOf(':' + YM + ':') < 0) delete seenL[k]; }); lsSet('semteo.bud.seen', seenL);
          var title = sp.name + ' · ' + mLabel(YM) + ' 예산의 ' + st + '%' + (st >= 100 ? '를 넘었습니다' : '에 이르렀습니다');
          var body = '지출 ' + W(spent) + ' / 예산 ' + W(bd) + (st >= 100 ? ' · ' + W(spent - bd) + ' 넘음' : ' · 남은 예산 ' + W(Math.max(0, bd - spent)));
          sb.rpc('push_service_notification', { p_svc: 'asset', p_type: 'budget', p_title: title, p_body: body, p_href: '/ledger/', p_dedupe: key, p_important: st >= 100 }).then(function () {}, function () {});
          if (first && (!newest || st > newest.st)) newest = { st: st, t: title };
        });
      });
      if (newest) toast(newest.t);
    }, 800);
  }
  /* 홈 화면 위젯 요약(2026-11-25, datasmith-widget.js — 앱 안에서만): 「나」 가계부의 이번 달 지출 · 전월 · 최근 7일 · 다가오는 갚을 날 · 모으는 날. 숫자 · 날짜만 */
  function widgetSnap() {
    if (!window.DS_WIDGET) { if (!widgetSnap.w) { widgetSnap.w = 1; setTimeout(widgetSnap, 2000); } return; }   /* 화면이 위젯 다리(datasmith-widget.js)보다 먼저 그려졌을 때 한 번 더 */
    if (!DS_WIDGET.on()) return;
    try {
      var cym = TODAY.slice(0, 7), pd = new Date(cym + '-15T12:00:00'); pd.setMonth(pd.getMonth() - 1);
      var pym = pd.getFullYear() + '-' + String(pd.getMonth() + 1).padStart(2, '0'), days = [];
      for (var i = 6; i >= 0; i--) { var d = new Date(TODAY + 'T12:00:00'); d.setDate(d.getDate() - i); var k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
        days.push(X.book.reduce(function (t, r) { return t + (r.kind === 'expense' && !NOSPEND[r.category] && r.date === k ? +r.amount || 0 : 0); }, 0)); }
      var up = [];
      ((window.DS_LEDGER && DS_LEDGER.sig && DS_LEDGER.sig().loans) || []).forEach(function (l) { up.push({ dd: DS_WIDGET.dday(l.d), t: '「' + l.p + '」 ' + l.g + ' ' + l.k + '/' + l.n + '회', amt: l.amt, go: 'give' }); });
      Object.keys(X.pool || {}).forEach(function (pid) { ((X.pool[pid] || {}).pools || []).forEach(function (p) { if (p.ended || !p.day) return;
        var t = new Date(TODAY + 'T12:00:00'), y = t.getFullYear(), m = t.getMonth() + (t.getDate() > p.day ? 1 : 0), due = new Date(y, m, Math.min(p.day, new Date(y, m + 1, 0).getDate()), 12);
        up.push({ dd: Math.round((due - t) / 864e5), t: '「' + p.name + '」 모으는 날', amt: +p.per || 0, go: 'ledger' }); }); });
      up = up.filter(function (u) { return u.dd >= -7 && u.dd <= 60; }).sort(function (a, b) { return a.dd - b.dd; }).slice(0, 3);
      /* 새 위젯(2026-11-29 대표 「위젯 이걸로」): 이번 달 지출 카드(나 · 가족 — 가족은 그 가족 화면을 열었을 때 남긴 숫자) · 이번 주 · 다가오는 일정 */
      var WC = ['#A8592F', '#8E97CF', '#3F4F86', '#8C4A5E', '#6B6358'], byc = {}; X.book.forEach(function (r) { if (r.kind === 'expense' && !NOSPEND[r.category] && inYM(r.date, cym)) byc[r.category] = (byc[r.category] || 0) + (+r.amount || 0); });
      var fxs = fixedLines(cym).reduce(function (t, l) { return t + l.amount; }, 0); if (fxs) byc.fixed = fxs;
      var mparts = Object.keys(byc).sort(function (a, b) { return byc[b] - byc[a]; }).slice(0, 4).map(function (k, i) { return [CATN[k] || k, byc[k], WC[i]]; });
      var tdm = X.book.reduce(function (t, r) { return t + (r.kind === 'expense' && !NOSPEND[r.category] && r.date === TODAY ? +r.amount || 0 : 0); }, 0);
      var spl = [{ id: 'me', name: '나', total: mySpend(cym), prev: mySpend(pym), parts: mparts, today: tdm, inc: myIncome(cym) }];
      try { var FC = JSON.parse(localStorage.getItem('ds.w.fam') || '{}') || {}; spaces().forEach(function (x) { var f = FC[x.id]; if (x.kind === 'fam' && f && f.ym === cym) spl.push({ id: x.id, name: x.name || '가족', total: f.total, prev: f.prev, parts: f.parts, today: f.today, inc: f.inc }); }); } catch (eF) {}
      var w0 = new Date(TODAY + 'T12:00:00'); w0.setDate(w0.getDate() - w0.getDay()); var EV = events(), wk = [];
      for (var wi = 0; wi < 7; wi++) { var wd = new Date(w0); wd.setDate(w0.getDate() + wi); var wkd = wd.getFullYear() + '-' + String(wd.getMonth() + 1).padStart(2, '0') + '-' + String(wd.getDate()).padStart(2, '0'); wk.push({ d: wd.getDate(), on: wkd === TODAY ? 1 : 0, has: EV.some(function (e) { return e.d === wkd; }) ? 1 : 0 }); }
      var ev = EV.filter(function (e) { return e.d >= TODAY && DS_WIDGET.dday(e.d) <= 14; }).sort(function (a, b) { return a.d < b.d ? -1 : 1; }).slice(0, 3).map(function (e) { return { dd: DS_WIDGET.dday(e.d), t: String(e.t || '').slice(0, 40) }; });
      DS_WIDGET.put('ledger', { month: +cym.slice(5), spend: mySpend(cym), prev: mySpend(pym), days: days, up: up, sp: spl, wk: wk, ev: ev });
    } catch (e) {}
  }
  function render() {
    var v;
    if (SLIM && S.sp === 'store') { S.sp = 'me'; S.spid = 'me'; }   /* 사업 공간은 화면에서 뺌(가계부 정리) — 저장된 곳이 사업이면 「나」로 */
    budCheck();
    if (X.loaded && (S.view === 'dash' || S.view === 'glance' || !S.view)) { clearTimeout(S.dupT); S.dupT = setTimeout(dupAsk, 2600); }   /* 중복으로 보이는 기록 묻기(하루 한 번) */
    var NOV = X.loaded && ledNoView(); if (NOV && (S.view === 'manage' || S.view === 'report')) S.view = 'dash';
    try { document.body.setAttribute('data-lview', S.view || ''); document.body.setAttribute('data-lnov', NOV ? '1' : ''); } catch (eV) {}   /* 지금 화면 이름 — 자동 시험(qa-oneline)이 읽음 */
    if (!X.loaded) v = '<div class="card" style="padding:20px">' + (window.DS_LOADER ? DS_LOADER.lines(3) : '<span class="sub">불러오는 중입니다</span>') + '</div><div class="card" style="padding:20px">' + (window.DS_LOADER ? DS_LOADER.lines(3) : '<span class="sub">불러오는 중입니다</span>') + '</div>';
    else if (S.view === 'give') v = vGive();
    else if (S.view === 'plan') v = vPlan();
    else if (S.view === 'asset' && !OFF.asset) v = vAsset();
    else if (S.view === 'cal') v = vCal();
    else if (S.view === 'glance') v = vGlance();
    else if (S.view === 'year') v = vYear();
    else if (S.view === 'settings') v = vSet();
    else if (S.view === 'report' && S.sp === 'fam' && curSpace() && !curSpace().led) v = famStartCard(curSpace());   /* 가계부가 아직 없는 가족: 0원 그래프 · 빈 목록 대신 만들기 단추 */
    else if (S.view === 'manage') v = vManage();
    else if (S.view === 'report') v = vReport();
    else if (NOV) { try { var FC0 = JSON.parse(localStorage.getItem('ds.w.fam') || '{}') || {}, sid0 = (curSpace() || {}).id; if (sid0 && FC0[sid0]) { delete FC0[sid0]; localStorage.setItem('ds.w.fam', JSON.stringify(FC0)); } } catch (eN) {}   /* 이 기기에 남아 있던 이 가족 지출 합계(가족 카드 · 위젯용)도 지움 — 기록이 아니라 화면용 숫자 */
      topVisual(); v = plansBlock('fam') + upcoming('fam') + spThings(); if (!v) v = '<div class="card"><span class="sub">이 가족 공간에 올라온 일정 · 계획이 아직 없습니다.</span></div>'; }
    else if (S.sp === 'all') v = topVisual() + QUICKINPUT + QUICKMENU + vAll() + allRecentCard() + goalCard() + spThings();   /* 한 줄 기록 · 자주 찾는 단추는 예전처럼 맨 위(2026-11-24 대표 「예전처럼 맨 위로 · 다시 돌려놔」) */
    else v = topVisual() + QUICKINPUT + QUICKMENU + goalCard() + ({ me: vMe, fam: vFam, store: vStore })[S.sp]() + spThings();
    if (X.loaded && S.view === 'dash') { /* topVisual 이 TOPBAR 를 채움 */ } else if (X.loaded && ['manage', 'report', 'settings'].indexOf(S.view) >= 0) topVisual();
    var sb0 = $('spbar'), showBar = X.loaded && ['dash', 'manage', 'report', 'settings'].indexOf(S.view) >= 0;
    if (sb0) { sb0.innerHTML = showBar ? TOPBAR : ''; sb0.hidden = !showBar; }
    /* 홈(한눈에 보기)에는 가계부의 탭 줄(대시보드 · 기록 · 통계 · 설정)을 두지 않음 — 홈은 가계부 화면이 아니라서, 「통계」가 켜진 채 보이던 것(2026-11-26 대표 「홈 화면에 이게 필요할까?」) */
    try { $('tabs').hidden = S.view === 'year'; if (S.view !== 'year') tabOn(S.view === 'glance' ? 'dash' : S.view); } catch (e) {}   /* 2026-11-29 대표 「그대로 진행해」 — 「대시보드」 = 지금 고른 곳의 첫 화면(가족 홈에서도 켜짐) */   /* 2026-11-29 대표 「하단바 전체 메뉴에」 — 「오늘」에서도 보임(고른 칸 없음) */
    $('view').innerHTML = v;
    try { $('view').setAttribute('data-ldv', X.loaded ? S.view : ''); window.DS_LEDGER_RERENDER = render; } catch (eV) {}   /* 홈 편집(datasmith-dashedit.js)이 「오늘」인지 알고 다시 그리게(2026-11-27) */
    $('fab').hidden = S.view !== 'dash' || NOV;
    setTimeout(pinPaint, 80); clearTimeout(S.pinT2); S.pinT2 = setTimeout(pinPaint, 900);   /* 칸에 남긴 댓글 딱지(늦게 그려지는 칸까지 한 번 더) */
    if (X.loaded) { widgetSnap(); devcalSync(); }
    /* 홈(한눈에 보기)에서는 가로형 로고 「家 | LOG」(2026-11-25 대표 — 「家 | 홈.」에서 바꿈) */
    try { var nm = document.querySelector('#svBtn .gl-nm'), gl = document.querySelector('#svBtn .glogo'), home = S.view === 'glance'; var wasHome = document.documentElement.getAttribute('data-gl-home') === '1'; if (nm && (home ? nm.textContent !== 'LOG' || !nm.querySelector('.gl-l') : nm.textContent !== '가계부')) nm.innerHTML = home ? '<span class="gl-l">L</span><span class="gl-l">O</span><span class="gl-l">G</span>' : '가계부'; if (home && !wasHome) logoPlay(); if (!document.querySelector('#svBtn .gl-full')) { var im = document.createElement('img'); im.className = 'gl-full'; im.src = '/brand/datasmith-on-light.svg'; im.alt = ''; im.setAttribute('aria-hidden', 'true'); $('svBtn').appendChild(im); } if (gl) gl.style.setProperty('--gl-c', home ? '#2B2622' : ''); document.documentElement.setAttribute('data-gl-home', home ? '1' : '0'); $('svBtn').setAttribute('aria-label', (home ? '가록' : '가계부') + ' — 다른 서비스로 바꾸기'); } catch (e) {}
  }

  /* 홈 로고 움직임(2026-11-26 대표 「홈페이지에 가록 로고 애니메이션 효과」): 홈으로 들어올 때 한 번 — 家 가 도장처럼 찍히고(인주색 테두리가 퍼짐) · 가운데 줄이 자라고 · L O G 가 차례로 떠오릅니다.
     galog-redesign.css 「홈 로고 움직임」. 기기의 「동작 줄이기」면 하지 않습니다. 글자 · 자리는 그대로라 누르는 곳은 바뀌지 않습니다. */
  function logoPlay() {
    try {
      if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      var h = document.documentElement; h.classList.remove('gl-play'); void h.offsetWidth; h.classList.add('gl-play');
      clearTimeout(logoPlay.t); logoPlay.t = setTimeout(function () { h.classList.remove('gl-play'); }, 2200);
    } catch (e) {}
  }

  /* ---------- 남은 돈 정리(2026-11-24 대표 지시 「수입과 지출에 차액이 있으면 나머지를 어떻게 할지 묻기 — 현금 · 투자 등. 그 뒤 지출이 생기면 현금에서 뺄지 묻고, 「다음부터 묻지 않기」 · 설정에서 바꾸기」) ----------
     · 지난달 「나」의 들어온 돈 − 쓴 돈(고정 수입 · 고정비 포함)이 남았고 아직 정하지 않았으면, 대시보드에 「○월 남은 돈 어떻게 할까요?」 한 줄.
     · 고르기: 현금으로 모으기 · 투자로 옮기기 · 저축(예금)으로 옮기기 · 그대로 두기. 금액 · 넣을 자산을 확인하고 「이대로 저장」을 눌러야 저장합니다(저절로 저장하지 않음).
     · 현금으로 모은 뒤 지출을 기록하면 「모아 둔 현금에서 뺄까요?」를 묻고, 「다음부터 묻지 않기」를 체크하면 그 선택을 기억합니다(설정 「남은 돈 정리」에서 다시 바꿈).
     · 저장: 내 계정 동기화 칸 prefs/ledger-surplus { done: {YYYY-MM: {to, amt, asset, at}}, cash: 모아 둔 현금 자산 번호, deduct: 'ask' | 'always' | 'never' } — 나만 봅니다. */
  var SUR_TO = [['cash', '현금으로 모으기', '현금 · 예금 자산에 더합니다'], ['invest', '투자로 옮기기', '투자자산에 더합니다'], ['save', '저축(예금)으로 옮기기', '예금 자산에 더합니다'], ['keep', '그대로 두기', '기록만 하고 자산은 바꾸지 않습니다']];
  function surP() { var P = X.sur && typeof X.sur === 'object' ? X.sur : {}; return { done: Object.assign({}, P.done || {}), cash: P.cash || '', deduct: P.deduct || 'ask' }; }
  function surPrev() { var d = new Date(TODAY.slice(0, 7) + '-15T12:00:00'); d.setMonth(d.getMonth() - 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }
  function surLeft(ym) { return Math.round(myIncome(ym) - mySpend(ym)); }
  function surCash() { var P = surP(); if (!P.cash) return null; var a = X.assets.filter(function (x) { return x.id === P.cash; })[0]; return a && a.status !== 'disposed' ? a : null; }
  function surCard() {
    if (SLIM || S.sp !== 'me' || !X.loaded) return '';   /* 남은 돈 정리는 가계부 정리로 뺌(SLIM) — 모아 둔 현금에서 빼기 물음은 이미 쓰던 분만 그대로 */
    var ym = surPrev(), left = surLeft(ym), P = surP();
    if (left <= 0 || P.done[ym] || !X.book.some(function (r) { return inYM(r.date, ym); })) return '';
    return '<button type="button" class="card link" data-sur="' + ym + '" data-ds-new="2026-11-24" style="flex-direction:row;align-items:center;gap:12px"><span style="flex:1;display:flex;flex-direction:column;gap:2px"><span class="k">' + mLabel(ym) + ' 남은 돈</span><b style="font-size:20px">' + W(left) + '</b><span class="sub">어떻게 할까요? 현금 · 투자 · 저축으로 옮길 수 있습니다</span></span><span class="sub" aria-hidden="true">›</span></button>';
  }
  function sheetSurplus(ym) {
    ym = ym || surPrev(); var P = surP(), d0 = P.done[ym], left = surLeft(ym);
    S.surTo = d0 ? d0.to : 'cash'; S.surYm = ym;
    openSheet('<span class="grip"></span><div class="sh-h"><b>' + mLabel(ym) + ' 남은 돈 정리</b>' + XB + '</div>'
      + '<div class="row"><span class="sub">수입 ' + W(myIncome(ym)) + ' − 지출 ' + W(mySpend(ym)) + '</span><b>' + W(left) + '</b></div>'
      + F('fAmt', '옮길 금액', numIn('fAmt', d0 ? d0.amt : Math.max(0, left)))
      + '<div class="chips pays" role="group" aria-label="남은 돈을 어떻게 할까요" style="flex-wrap:wrap;overflow:visible">' + SUR_TO.map(function (t) { var on = S.surTo === t[0]; return '<button type="button" data-surto="' + t[0] + '" aria-pressed="' + on + '"' + (on ? ' class="on"' : '') + '>' + t[1] + '</button>'; }).join('') + '</div>'
      + '<div id="surA">' + surAssetPick() + '</div>'
      + '<button type="button" class="btn" data-sursave="' + ym + '">이대로 저장</button>');
  }
  function surAssetPick() {
    var to = S.surTo, t = SUR_TO.filter(function (x) { return x[0] === to; })[0];
    if (to === 'keep') return '<span class="sub">' + t[2] + '.</span>';
    var cat = to === 'invest' ? 'investment' : 'cash', P = surP();
    var L = X.assets.filter(function (a) { return a.category === cat && a.status !== 'disposed'; });
    var def = to === 'cash' && P.cash && L.some(function (a) { return a.id === P.cash; }) ? P.cash : (L[0] ? L[0].id : 'new');
    return F('fSurA', '넣을 자산', sel('fSurA', L.map(function (a) { return [a.id, a.name + ' · ' + W(+a.purchasePrice || 0)]; }).concat([['new', '새로 만들기 — ' + (to === 'invest' ? '투자 (남은 돈)' : to === 'save' ? '예금 (남은 돈)' : '모아 둔 현금')]]), def))
      + '<span class="sub">' + t[2] + '.' + (to === 'cash' ? ' 이 돈은 지출을 기록할 때 빼 쓸 수 있습니다.' : '') + '</span>';
  }
  async function surSave(btn) {
    if (S.busy) return; var ym = btn.getAttribute('data-sursave'), to = S.surTo || 'cash', a = numv('fAmt') || 0, now = new Date().toISOString();
    if (to !== 'keep' && !(a > 0)) return toast('옮길 금액을 입력해 주시길 바랍니다');
    S.busy = true; btn.disabled = true; var P = surP(), aid = null, nm = '';
    try {
      if (to !== 'keep') {
        var cat = to === 'invest' ? 'investment' : 'cash', pick = val('fSurA'), o = pick && pick !== 'new' ? X.assets.filter(function (x) { return x.id === pick; })[0] : null, v;
        if (o) { v = JSON.parse(JSON.stringify(o)); v.purchasePrice = Math.round((+v.purchasePrice || 0) + a); if (cat === 'investment' && v.marketValue != null) { v.marketValue = Math.round(+v.marketValue + a); v.marketValueAt = TODAY; } v.updatedAt = now; v.updatedBy = UID; }
        else v = { id: 'asset_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8), workspaceId: wsId(), quantity: 1, status: 'in_use', isPackage: false, createdAt: now, createdBy: UID, updatedAt: now, updatedBy: UID,
          name: to === 'invest' ? '투자 (남은 돈)' : to === 'save' ? '예금 (남은 돈)' : '모아 둔 현금', category: cat, purchasePrice: Math.round(a), purchaseDate: TODAY };
        await syncOp('assets', v.id, v); if (o) { Object.keys(o).forEach(function (k) { delete o[k]; }); Object.assign(o, v); } else X.assets.push(v);
        aid = v.id; nm = v.name; if (to === 'cash') P.cash = v.id;
      }
      P.done[ym] = { to: to, amt: Math.round(a), asset: aid, at: now };
      await syncOp('prefs', 'ledger-surplus', P); X.sur = P; S.busy = false; closeSheet(); render();
      toast(to === 'keep' ? mLabel(ym) + ' 남은 돈은 그대로 두었습니다' : '「' + nm + '」에 ' + W(a) + '을 더했습니다');
    } catch (e) { S.busy = false; btn.disabled = false; toast((e && e.message) || '저장하지 못했습니다'); }
  }
  /* 지출을 기록할 때: 모아 둔 현금에서 뺄지(설정 'ask'면 묻고, 'always'면 빼고, 'never'면 안 뺌) */
  function cashNeed() { if (OFF.asset) return null; var c = surCash(); if (!c || !(+c.purchasePrice > 0)) return null; var m = surP().deduct; return m === 'never' ? null : { a: c, m: m }; }
  function cashAskBox(c) {
    return '<div id="cashAsk" class="note" style="flex-direction:column;align-items:stretch;gap:8px" data-ds-new="2026-11-24"><b style="font-size:14.5px">「' + esc(c.name) + '」에서 이 지출을 뺄까요?</b>'
      + '<span class="sub">지금 ' + W(+c.purchasePrice || 0) + ' 남아 있습니다.</span>'
      + '<div class="chips pays" role="group" aria-label="모아 둔 현금에서 빼기" style="flex-wrap:wrap;overflow:visible"><button type="button" data-cashpick="1" aria-pressed="false">빼기</button><button type="button" data-cashpick="0" aria-pressed="false">빼지 않기</button></div>'
      + '<label class="chk" style="display:flex;gap:8px;align-items:center;font-size:13.5px"><input type="checkbox" id="cashRem"> 다음부터 묻지 않기 <span class="sub">(설정 › 남은 돈 정리에서 바꿈)</span></label></div>';
  }
  function cashPick(b) {
    var btn = S.cashBtn; if (!btn) return; var use = b.getAttribute('data-cashpick') === '1';
    if ($('cashRem') && $('cashRem').checked) { var P = surP(); P.deduct = use ? 'always' : 'never'; X.sur = P; syncOp('prefs', 'ledger-surplus', P).catch(function () { toast('「다음부터 묻지 않기」를 저장하지 못했습니다'); }); }
    var box = $('cashAsk'); if (box) box.remove(); btn.setAttribute('data-cashok', '1'); btn.setAttribute('data-cashuse', use ? '1' : '0'); S.cashBtn = null; btn.click();
  }
  /* 모아 둔 현금 잔액 바꾸기(+더하기 / −빼기) */
  async function cashMove(id, delta) {
    var o = X.assets.filter(function (x) { return x.id === id; })[0]; if (!o) return false;
    var v = JSON.parse(JSON.stringify(o)); v.purchasePrice = Math.max(0, Math.round((+v.purchasePrice || 0) + delta)); v.updatedAt = new Date().toISOString(); v.updatedBy = UID;
    await syncOp('assets', v.id, v); Object.keys(o).forEach(function (k) { delete o[k]; }); Object.assign(o, v); return true;
  }
  /* 설정 「남은 돈 정리」 */
  function surSetCard() {
    if (SLIM && !surCash()) return '';
    var P = surP(), c = surCash(), ym = surPrev();
    var M = [['ask', '매번 묻기'], ['always', '늘 빼기'], ['never', '빼지 않기']];
    return '<div class="card" style="gap:10px" data-ds-new="2026-11-24"><div class="row"><b style="font-size:16px">남은 돈 정리</b><button type="button" class="lnk" data-sur="' + ym + '">' + mLabel(ym) + ' 정리하기</button></div>'
      + '<span class="sub">지출을 기록할 때 ' + (c ? '「' + esc(c.name) + '」(' + W(+c.purchasePrice || 0) + ')' : '모아 둔 현금') + '에서 빼기</span>'
      + '<div class="chips pays" role="group" aria-label="모아 둔 현금에서 빼기" style="flex-wrap:wrap;overflow:visible">' + M.map(function (m) { var on = P.deduct === m[0]; return '<button type="button" data-cashmode="' + m[0] + '" aria-pressed="' + on + '"' + (on ? ' class="on"' : '') + '>' + m[1] + '</button>'; }).join('') + '</div></div>';
  }
  async function cashMode(b) {
    var P = surP(); P.deduct = b.getAttribute('data-cashmode'); var keep = X.sur; X.sur = P; render();
    try { await syncOp('prefs', 'ledger-surplus', P); toast('바꿨습니다'); } catch (e) { X.sur = keep; render(); toast('저장하지 못했습니다'); }
  }

  /* ---------- 기본 통화 처음 한 번 묻기(2026-11-24 대표 지시 「모든 이용자에게 최초 1회 — 저장하면 계정 설정에서 바꿀 수 있다고 알리고 3초 뒤 사라지게」) ----------
     · 계정에 고른 통화가 없을 때만, 다른 창이 떠 있지 않을 때 한 번. 「이 통화로 시작」을 눌러야 저장(내 계정 「기본 통화」와 같은 값).
     · 닫으면 이 기기에서는 다시 묻지 않고 원화 그대로(저장하지 않음). */
  function fxAsk() {
    try {
      if (!window.DS_FX || !DS_FX.needAsk() || !UID) return;
      if (!$('sheetWrap').hidden || document.querySelector('.ds-help-intro,#ds-help-intro,.dsq[open],#fam-sh,#ds-load,#gr-pick,.dsv-ov,#ds-acsh')) return setTimeout(fxAsk, 3000);
      /* 이 기기에서는 한 번만 묻기 — 이용자가 이 창을 닫거나 저장한 뒤에만 「물었음」으로 둠(2026-11-29 대표 「예전처럼 최초 1회」: 다른 안내 창에 덮여 못 보고 지나가던 것) */
      try { var w0 = $('sheetWrap'), mo = new MutationObserver(function () { if (w0.hidden || !$('fxFirst')) { mo.disconnect(); DS_FX.skip(); } }); mo.observe(w0, { attributes: true, attributeFilter: ['hidden'], childList: true, subtree: true }); } catch (e) { DS_FX.skip(); }
      var opts = DS_FX.list.map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === 'KRW' ? ' selected' : '') + '>' + esc(x[1]) + ' (' + x[0] + ')</option>'; }).join('');
      openSheet('<span class="grip"></span><div class="sh-h"><b>기본 통화 고르기</b>' + XB + '</div>'
        + '<span class="sub">가계부의 금액을 이 통화로 보여 드립니다. 원화가 아니면 원화 환산 금액도 함께 보입니다.</span>'
        + '<div class="fld"><select id="fxFirst" class="fxsel" aria-label="기본 통화" style="width:100%;min-height:48px;font:inherit;font-size:16px;padding:0 12px;border-radius:12px;border:1px solid var(--u-hair2);background:var(--u-surf);color:var(--u-ink)">' + opts + '</select></div>'
        + '<button type="button" class="btn" data-fxfirst="1">이 통화로 시작</button>');
    } catch (e) {}
  }
  function fxFirstSave() {
    var c = val('fxFirst') || 'KRW', b = document.querySelector('[data-fxfirst]'); if (b) b.disabled = true;
    DS_FX.save(sb, c).then(function () {
      closeSheet(); render();
      var t = $('toast'); t.textContent = '통화는 내 계정 › 기본 통화에서 언제든 바꿀 수 있습니다'; t.classList.add('on'); clearTimeout(t._t); t._t = setTimeout(function () { t.classList.remove('on'); }, 3000);
    }).catch(function () { if (b) b.disabled = false; toast('저장하지 못했습니다. 잠시 뒤 다시 해 주시길 바랍니다'); });
  }
