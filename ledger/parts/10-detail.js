  /* ---------- 자산 하나 자세히 (가계부 앱의 현재 가치 · 반복 구매 · 중고 시세 · 처분을 옮겨 옴) ---------- */
  /* 계산식은 가계부 앱 lib/depreciation.ts · lib/disposal.ts 와 같습니다 */
  function depOf(a, asOf) {
    var P = +a.purchasePrice || 0, m = a.depMethod === 'rate' || a.depMethod === 'manual' ? a.depMethod : 'straight';
    if (P <= 0) return { ok: false, why: '구매 가격을 입력하면 현재 가치를 계산합니다.' };
    if (m === 'manual') { var mv = +a.marketValue; return mv >= 0 && a.marketValue != null ? { ok: true, m: m, value: Math.round(mv), acc: Math.max(0, P - mv), daily: 0, days: a.purchaseDate ? Math.max(0, dayDiffFrom(a.purchaseDate, asOf)) : 0, P: P, R: 0 } : { ok: false, why: '현재 시세를 입력하면 계산합니다.' }; }
    if (!a.purchaseDate || !/^\d{4}-\d{2}-\d{2}$/.test(a.purchaseDate)) return { ok: false, why: '구매일을 입력하면 현재 가치를 계산합니다.' };
    var R = Math.max(0, +a.residualValue || 0); if (R > P) return { ok: false, why: '잔존가치가 구매 가격보다 큽니다.' };
    var days = Math.max(0, dayDiffFrom(a.purchaseDate, asOf));
    if (m === 'rate') { var rt = +a.depRate; if (!(rt > 0 && rt < 100)) return { ok: false, why: '연 감가율을 입력하면 계산합니다.' }; var v = Math.max(R, P * Math.pow(1 - rt / 100, days / 365)); return { ok: true, m: m, value: Math.round(v), acc: Math.round(P - v), daily: Math.round((P - v) / Math.max(1, days)), days: days, P: P, R: R }; }
    var L = +a.usefulLifeYears; if (!(L > 0)) return { ok: false, why: '내용연수를 입력하면 현재 가치를 계산합니다.' };
    var yr = (P - R) / L, dl = yr / 365, acc = Math.min(P - R, dl * days);
    return { ok: true, m: m, value: Math.round(Math.max(R, P - acc)), acc: Math.round(acc), daily: Math.round(dl), yearly: Math.round(yr), days: days, P: P, R: R };
  }
  function dayDiffFrom(a, b) { return Math.round((new Date((b || TODAY) + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5); }
  var MARKETS = [['당근', '동네 매물', 'https://www.daangn.com/search/'], ['번개장터', '전국 매물', 'https://m.bunjang.co.kr/keywords/'], ['중고나라', '전국 매물', 'https://web.joongna.com/search?keyword='], ['후르츠패밀리', '패션·명품', 'https://fruitsfamily.com/search/'], ['헬로마켓', '전국 매물', 'https://www.hellomarket.com/search?q='], ['아이디어스', '공예·핸드메이드', 'https://www.idus.com/search?keyword='], ['필웨이', '명품·패션', 'https://www.feelway.com/search.php?keyword='], ['알라딘', '중고 도서', 'https://www.aladin.co.kr/search/wsearchresult.aspx?SearchTarget=Used&SearchWord='], ['YES24', '중고 도서', 'https://www.yes24.com/product/search?domain=USED&query=']];
  function searchQ(a) { var b = (a.brand || '').trim(), md = (a.model || '').trim(), n = (a.name || '').trim(); if (md) return [b, md].filter(Boolean).join(' '); if (b && n && n.indexOf(b) < 0) return b + ' ' + n; return n || b; }
  var DMETH = [['sell', '중고 판매', 'sold', 'paid'], ['private_transfer', '지인 양도', 'gifted', 'transfer'], ['donation', '기부', 'donated', 'free'], ['trade_in', '보상판매 · 교환', 'traded_in', 'paid'], ['lend', '대여 · 임대', 'lent', 'lend'], ['recycle', '재활용 · 수리 후 재사용', 'disposed', 'free'], ['discard', '폐기 · 대형폐기물', 'disposed', 'free'], ['return_refund', '반품 · 환불', 'returned', 'refund']];
  function marketOf(id) { return (X.market || []).filter(function (s) { return s.assetId === id && !s.excluded; }); }
  function median(xs) { var s = xs.slice().sort(function (a, b) { return a - b; }), m = Math.floor(s.length / 2); return s.length ? (s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2)) : 0; }
  function vAsset() {
    var a = X.assets.filter(function (x) { return x.id === S.asset; })[0]; if (!a) return head('자산') + empty('자산을 찾지 못했습니다', '');
    var dp = depOf(a), money = a.category === 'cash' || a.category === 'investment';
    var ds = (X.disp || []).filter(function (d) { return d.assetId === a.id; }), txs = (X.tx || []).filter(function (t) { return t.assetId === a.id; });
    var out = head(a.name, '<button type="button" class="lnk" data-easset="' + esc(a.id) + '">수정</button>')
      + '<div class="card" style="gap:4px"><span class="sub">' + esc(nameIn(ASSET_CATS, a.category === 'clothing' ? 'fashion' : a.category)) + ' · ' + esc(nameIn(STATUS, a.status) || a.status) + (a.purchaseDate ? ' · ' + esc(a.purchaseDate) : '') + '</span>'
      + '<div class="row"><span>구매 가격' + (Math.max(1, +a.quantity || 1) > 1 ? ' (' + a.quantity + '개)' : '') + '</span><b>' + (a.purchasePrice ? W(a.purchasePrice) : '-') + '</b></div>' + (a.brand || a.model ? '<span class="sub">' + esc([a.brand, a.model].filter(Boolean).join(' · ')) + '</span>' : '') + '</div>'
      + repHist(a) + assetSpendCard(a, money);
    if (!money && !SLIM) {   /* 현재 가치 · 감가는 가계부 정리로 뺌(SLIM) */
      if (dp.ok) {
        var proj = [[182, '6개월 후'], [365, '1년 후'], [730, '2년 후']].map(function (p) { var d2 = depOf(a, addDays(TODAY, p[0])); return [p[1], d2.ok ? d2.value : 0]; });
        out += '<div class="card" style="gap:8px"><span class="sub">' + (dp.m === 'manual' ? '직접 입력한 시세' : dp.m === 'rate' ? '현재 가치 (정률법)' : '현재 가치 (정액법)') + '</span><b class="big">' + W(dp.value) + '</b>'
          + '<div class="row" style="border-top:1px solid var(--u-hair);padding-top:8px"><span>감가상각 누계</span><b>' + W(dp.acc) + '</b></div>'
          + (dp.daily ? '<div class="row"><span>하루 감가상각</span><b>' + W(dp.daily) + '</b></div>' : '')
          + '<span class="sub">구매 가격 ' + W(dp.P) + '의 ' + PCT(dp.value, dp.P) + '% · ' + dp.days + '일 경과</span>'
          + (dp.m === 'manual' ? '' : '<b style="font-size:14px;margin-top:6px">예상 현재 가치</b>' + proj.map(function (p) { return '<div class="row" style="gap:10px"><span style="width:64px;flex:none;font-size:14px">' + p[0] + '</span><div class="bar" style="flex:1"><i style="width:' + PCT(p[1], dp.P) + '%;background:var(--sp)"></i></div><b style="width:96px;text-align:right;flex:none">' + W(p[1]) + '</b></div>'; }).join(''))
          + '<span class="sub">참고용 추정치이며 세무상 감가상각이나 실제 중고 거래가와 다릅니다.</span></div>';
      } else out += '<div class="card"><b style="font-size:15px">현재 가치</b><span class="sub">' + esc(dp.why) + '</span><button type="button" class="pill" data-easset="' + esc(a.id) + '" style="align-self:flex-start">입력하기</button></div>';
    }
    if (held(a) && !money) {
      out += '<div class="card" style="gap:8px" id="repCard"><b style="font-size:15px">반복 구매</b><span class="sub">자주 사는 물건은 새 구매 내역을 만들어 교체 기록을 모아 둡니다. 새 내역을 만들면 현재 기록은 「사용 완료」로 바뀌고 보유 중 집계에서 빠집니다.</span>'
        + '<div class="grid2">' + F('rPrice', '구매 가격', numIn('rPrice', a.purchasePrice)) + F('rDate', '구매일', '<input id="rDate" type="date" value="' + TODAY + '">') + '</div>'
        + F('rCycle', '교체 주기(개월) · 선택', numIn('rCycle', a.repeatCycleMonths, '예: 6'))
        + (a.repeatCycleMonths && a.purchaseDate ? '<span class="sub">다음 교체 예정: ' + esc(addMonths(a.purchaseDate, a.repeatCycleMonths)) + '</span>' : '')
        + '<button type="button" class="btn" data-repeat="1">새 구매 내역 만들기 · 현재 기록은 사용 완료</button></div>';
      var q = searchQ(a), ms = marketOf(a.id), md = median(ms.map(function (s) { return +s.price; }));
      if (!SLIM) out += '<div class="card" style="gap:8px"><div class="row"><b style="font-size:15px">중고 시세</b><span class="sub">' + ms.length + '건 기록</span></div>'
        + (ms.length ? '<div class="row"><span>기록한 시세의 중앙값</span><b>' + W(md) + '</b></div>' : '')
        + '<div class="mk">' + MARKETS.map(function (m) { return '<a href="' + m[2] + encodeURIComponent(q) + '" target="_blank" rel="noopener noreferrer"><b>' + m[0] + '</b><span>' + m[1] + '</span></a>'; }).join('') + '</div>'
        + '<span class="sub">검색어: ' + esc(q) + ' · 새 창으로 열립니다</span>'
        + '<div class="grid2">' + F('mPrice', '확인한 시세', numIn('mPrice', '', '예: 150,000')) + F('mSrc', '출처', '<input id="mSrc" type="text" maxlength="30" placeholder="예: 중고 앱">') + '</div>'
        + '<button type="button" class="pill" data-market="1" style="align-self:flex-start">+ 시세 기록</button>'
        + (ms.length ? ms.slice(-5).reverse().map(function (s) { return '<div class="row" style="border-top:1px solid var(--u-hair);padding-top:6px;font-size:14px"><span>' + esc(s.sourceLabel) + ' · ' + esc((s.collectedAt || '').slice(0, 10)) + '</span><b>' + W(s.price) + '</b></div>'; }).join('') : '') + '</div>';
      if (!SLIM) out += '<div class="card" style="gap:8px"><b style="font-size:15px">처분</b><span class="sub">판매 · 양도 · 기부 · 보상판매 · 대여 · 재활용 · 폐기 · 반품의 8가지 방법으로 정리할 수 있습니다.</span><button type="button" class="btn" data-dispose="1">처분하기</button></div>';
    }
    if (ds.length) out += '<div class="card" style="gap:6px"><b style="font-size:15px">처분 기록</b>' + ds.map(function (d) { var t = txs.filter(function (x) { return x.disposalId === d.id; })[0], mt = DMETH.filter(function (m) { return m[0] === d.method; })[0]; return '<div class="row" style="border-top:1px solid var(--u-hair);padding-top:6px;font-size:14px"><span>' + esc(mt ? mt[1] : d.method) + ' · ' + esc((d.completedAt || d.createdAt || '').slice(0, 10)) + (d.stage !== 'complete' ? ' · 진행 중' : '') + '</span><b>' + (t ? (t.realizedKind === 'gain' ? '이익 ' : t.realizedKind === 'loss' ? '손실 ' : '') + W(Math.abs(t.realizedAmount != null ? t.realizedAmount : t.net)) : '-') + '</b></div>'; }).join('') + '</div>';
    return out;
  }
  function addMonths(d, n) { var x = new Date(d + 'T12:00:00'); x.setMonth(x.getMonth() + +n); return dk(x); }
  function sheetDispose(method) {
    var a = X.assets.filter(function (x) { return x.id === S.asset; })[0]; if (!a) return; method = method || 'sell';
    var mt = DMETH.filter(function (m) { return m[0] === method; })[0], kind = mt[3];
    var f = '';
    if (kind === 'paid' || kind === 'transfer') f += '<div class="grid2">' + F('dIn', method === 'trade_in' ? '보상(할인) 받은 금액' : kind === 'transfer' ? '받은 금액 (무상이면 비워 둠)' : '실제 받은 금액', numIn('dIn', '')) + F('dCost', method === 'trade_in' ? '추가로 낸 금액' : '부대 비용 (배송비 · 수수료)', numIn('dCost', '')) + '</div>';
    else if (kind === 'lend') f += '<div class="grid2">' + F('dIn', '받은 대여료', numIn('dIn', '')) + F('dDep', '보증금 (반환 예정)', numIn('dDep', '')) + '</div>' + F('dCost', '부대 비용 (선택)', numIn('dCost', ''));
    else if (kind === 'refund') f += '<div class="grid2">' + F('dRef', '환불받은 금액', numIn('dRef', '')) + F('dCost', '반품 배송비', numIn('dCost', '')) + '</div>';
    else f += F('dCost', method === 'discard' ? '폐기 수수료 (무상이면 비움)' : method === 'recycle' ? '수리 · 처리 비용' : '전달 비용 (선택)', numIn('dCost', ''));
    openSheet('<span class="grip"></span><div class="sh-h"><b>' + esc(a.name) + ' 처분</b>' + XB + '</div>'
      + F('dMethod', '어떤 방법입니까?', '<select id="dMethod" class="sel">' + DMETH.map(function (m) { return '<option value="' + m[0] + '"' + (m[0] === method ? ' selected' : '') + '>' + m[1] + '</option>'; }).join('') + '</select>')
      + f + '<div class="grid2">' + F('dWho', '상대 (선택)', '<input id="dWho" type="text" maxlength="40">') + F('dDate', '날짜', '<input id="dDate" type="date" value="' + TODAY + '">') + '</div>'
      + (kind === 'paid' ? '<label class="ck"><input type="checkbox" id="dBook" checked> 받은 돈을 내 가계부 수입으로도 남기기</label>' : '')
      + '<span class="sub">완료하면 상태가 「' + esc(nameIn(STATUS, mt[2]) || mt[2]) + '」로 바뀌고 보유 중 집계에서 빠집니다. 기록은 남습니다.</span>'
      + '<button type="button" class="btn" data-dodispose="1">처분 완료</button>');
  }
  /* 반복 구매 이력(2026-11-20 대표 「재구매 항목들도 모듈 있었는데」 — 가계부 앱 RepeatPurchasePanel 을 옮겨 옴): 같은 묶음의 구매를 날짜순으로, 합계 · 평균 간격 · 다음 교체 예정 */
  function repGroup(a) { if (!a || !a.repeatGroupKey) return []; return X.assets.filter(function (x) { return x.repeatGroupKey === a.repeatGroupKey; }).sort(function (x, y) { return String(x.purchaseDate || '') < String(y.purchaseDate || '') ? -1 : 1; }); }
  function repHist(a) {
    var g = repGroup(a); if (g.length < 2) return '';
    var tot = g.reduce(function (s, x) { return s + (+x.purchasePrice || 0) * Math.max(1, +x.quantity || 1); }, 0), gaps = [];
    for (var i = 1; i < g.length; i++) if (g[i].purchaseDate && g[i - 1].purchaseDate) gaps.push(dayDiffFrom(g[i - 1].purchaseDate, g[i].purchaseDate) / 30.44);
    var avg = gaps.length ? gaps.reduce(function (s, x) { return s + x; }, 0) / gaps.length : 0, cur = g.filter(function (x) { return held(x); }).pop(), nx = cur && cur.repeatCycleMonths && cur.purchaseDate ? addMonths(cur.purchaseDate, cur.repeatCycleMonths) : '';
    return '<div class="card" style="gap:8px" data-ds-new="2026-11-20" data-no-report><b style="font-size:15px">구매 이력 · ' + g.length + '번</b>'
      + '<div class="row"><span>지금까지 지출</span><b>' + W(tot) + '</b></div>'
      + (avg ? '<div class="row"><span>평균 교체 간격</span><b>약 ' + (Math.round(avg * 10) / 10) + '개월</b></div>' : '')
      + (nx ? '<div class="row"><span>다음 교체 예정</span><b>' + esc(nx) + '</b></div>' : '')
      + g.slice().reverse().map(function (x) { var on = x.id === a.id; return '<button type="button" class="row" data-rgo="' + esc(x.id) + '" style="border:0;border-top:1px solid var(--u-hair);background:none;padding:8px 0 2px;font:inherit;color:inherit;text-align:left;width:100%;cursor:pointer"><span>' + (+x.repeatIndex || '') + (x.repeatIndex ? '번째 · ' : '') + esc(x.purchaseDate || '-') + (held(x) ? ' · 사용 중' : '') + '</span><b' + (on ? ' style="color:var(--u-acc)"' : '') + '>' + (x.purchasePrice ? W(x.purchasePrice) : '-') + '</b></button>'; }).join('')
      + '</div>';
  }
  /* 한 줄 기록 「지갑 재구매 3만원」: 이름이 가장 비슷한 물건(사용 중인 기록 먼저)을 찾음 */
  function lcBigram(x) { var o = {}; for (var i = 0; i < x.length - 1; i++) o[x.slice(i, i + 2)] = 1; return o; }
  function lcLike(q) {
    var k = lcNorm(q); if (k.length < 1) return null; var best = null;
    X.assets.forEach(function (a) {
      if (isFixed(a) || !a.name) return; var n = lcNorm(a.name), sc = 0;
      if (n === k) sc = 3; else if (n.indexOf(k) >= 0 || (k.length >= 2 && k.indexOf(n) >= 0 && n.length >= 2)) sc = 2 + Math.min(n.length, k.length) / Math.max(n.length, k.length) * 0.5;
      else if (k.length >= 2 && n.length >= 2) { var A = lcBigram(k), B = lcBigram(n), c = 0, na = Object.keys(A).length, nb = Object.keys(B).length; Object.keys(A).forEach(function (x) { if (B[x]) c++; }); var d = 2 * c / (na + nb); if (d >= 0.5) sc = 1 + d; }
      if (!sc) return; if (held(a)) sc += 0.4; sc += (String(a.purchaseDate || '') > String(best && best.a.purchaseDate || '') ? 0.01 : 0);
      if (!best || sc > best.sc) best = { a: a, sc: sc };
    });
    return best && best.a;
  }
  function lcRepeatOpen(a, amt, t) {
    var g = repGroup(a), cur = held(a) ? a : (g.filter(function (x) { return held(x); }).pop() || a);
    S.asset = cur.id; go('asset');
    setTimeout(function () { if (amt) fillV('rPrice', String(amt)); var c = $('repCard'); if (c) { c.scrollIntoView({ block: 'center' }); c.classList.add('flash'); } toast(held(cur) ? '「새 구매 내역 만들기」를 누르면 「' + cur.name + '」 아래에 쌓입니다' : '이 물건은 이미 사용 완료입니다. 「수정」에서 상태를 바꾼 뒤 이어서 기록할 수 있습니다'); }, 60);
  }
  async function doRepeat(btn) {
    var a = X.assets.filter(function (x) { return x.id === S.asset; })[0]; if (!a || S.busy) return;
    var price = numv('rPrice'), d = val('rDate'), cyc = numv('rCycle');
    if (price == null || price < 0) return toast('구매 가격을 입력해 주시길 바랍니다'); if (!okDate(d)) return toast('구매일을 선택해 주시길 바랍니다');
    if (cyc != null && (cyc < 1 || cyc > 600 || cyc % 1)) return toast('교체 주기는 1~600 사이의 개월 수로 입력해 주시길 바랍니다');
    S.busy = true; btn.disabled = true;
    var now = new Date().toISOString(), grp = a.repeatGroupKey || ('rgroup_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8));
    var maxI = X.assets.filter(function (x) { return x.repeatGroupKey === grp; }).reduce(function (m, x) { return Math.max(m, +x.repeatIndex || 0); }, 0);
    var old = JSON.parse(JSON.stringify(a)); old.status = 'used_up'; old.repeatGroupKey = grp; old.repeatIndex = a.repeatIndex || 1; if (cyc != null) old.repeatCycleMonths = cyc; old.updatedAt = now; old.updatedBy = UID;
    var nx = JSON.parse(JSON.stringify(a)); nx.id = 'asset_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8); nx.purchaseDate = d; nx.purchasePrice = Math.round(price); nx.status = 'in_use'; nx.repeatGroupKey = grp; nx.repeatIndex = Math.max(maxI, +a.repeatIndex || 1) + 1; if (cyc != null) nx.repeatCycleMonths = cyc; nx.useStartDate = d;
    ['warrantyEndDate', 'memo', 'closedAt', 'closedMethod', 'closeLog', 'remainingPrincipal', 'costHistory'].forEach(function (k) { delete nx[k]; }); nx.createdAt = now; nx.updatedAt = now; nx.createdBy = UID; nx.updatedBy = UID;
    try {
      await syncOps([['assets', old.id, old], ['assets', nx.id, nx]]);
      Object.keys(a).forEach(function (k) { delete a[k]; }); Object.assign(a, old); X.assets.push(nx); S.asset = nx.id; S.busy = false; render(); window.scrollTo(0, 0); toast('새 구매 내역을 만들었습니다');
    } catch (er) { S.busy = false; btn.disabled = false; toast(er.message && /[가-힣]/.test(er.message) ? er.message : '저장하지 못했습니다'); }
  }
  async function addMarket(btn) {
    var a = X.assets.filter(function (x) { return x.id === S.asset; })[0], p = numv('mPrice'), src = val('mSrc');
    if (!a || !(p > 0)) return toast('확인한 시세를 숫자로 입력해 주시길 바랍니다'); if (S.busy) return;
    S.busy = true; btn.disabled = true;
    var s = { id: 'mk_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8), assetId: a.id, basis: 'asking_price', price: Math.round(p), sourceLabel: (src || '직접 확인').slice(0, 30), collectedAt: new Date().toISOString() };
    try { await syncOps([['market', s.id, s]]); X.market.push(s); S.busy = false; render(); toast('시세를 기록했습니다'); }
    catch (er) { S.busy = false; btn.disabled = false; toast('저장하지 못했습니다'); }
  }
  async function doDispose(btn) {
    var a = X.assets.filter(function (x) { return x.id === S.asset; })[0]; if (!a || S.busy) return;
    var method = val('dMethod'), mt = DMETH.filter(function (m) { return m[0] === method; })[0], d = val('dDate');
    if (!okDate(d)) return toast('날짜를 선택해 주시길 바랍니다');
    var inn = numv('dIn'), cost = numv('dCost'), dep = numv('dDep'), ref = numv('dRef');
    if ((method === 'sell' || method === 'trade_in') && !(inn > 0)) return toast('받은 금액을 입력해 주시길 바랍니다');
    if (method === 'return_refund' && !(ref > 0)) return toast('환불받은 금액을 입력해 주시길 바랍니다');
    var money = {}; if (inn != null) money.incomeActual = Math.round(inn); if (cost != null) money.costActual = Math.round(cost); if (dep != null) money.deposit = Math.round(dep); if (ref != null) money.refund = Math.round(ref);
    var tk = method === 'private_transfer' ? (inn > 0 ? 'paid' : 'free') : undefined;
    var now = new Date().toISOString(), id = 'disp_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
    var rec = { id: id, assetId: a.id, workspaceId: a.workspaceId || wsId(), method: method, stage: 'complete', approvedByUser: true, approvedAt: now, completedAt: now, createdAt: now, updatedAt: now };
    if (tk) rec.transferKind = tk; if (Object.keys(money).length) rec.money = money; if (val('dWho')) rec.recipientName = val('dWho').slice(0, 40); if (inn > 0) rec.recoveredAt = d;
    var I = money.incomeActual || 0, Cc = money.costActual || 0, Dp = money.deposit || 0, Rf = money.refund || 0, net = I - Cc, P = +a.purchasePrice || 0, rk, ra;
    if (method === 'return_refund') { if (P > 0) { ra = Rf - Cc - P; rk = ra < 0 ? 'loss' : ra > 0 ? 'gain' : 'break_even'; } else rk = 'unknown'; }
    else if (method === 'sell' || method === 'trade_in' || tk === 'paid') { if (P > 0) { ra = net - P; rk = ra > 0 ? 'gain' : ra < 0 ? 'loss' : 'break_even'; } else rk = 'unknown'; }
    else { rk = 'expense_only'; ra = -Cc; }
    var tx = { id: 'tx_' + id, disposalId: id, assetId: a.id, workspaceId: rec.workspaceId, method: method, occurredAt: now, income: I, cost: Cc, deposit: Dp, refund: Rf, net: net, purchasePrice: a.purchasePrice, purchaseDate: a.purchaseDate, realizedKind: rk };
    if (tk) tx.transferKind = tk; if (rk !== 'unknown') tx.realizedAmount = ra; if (rec.recoveredAt) tx.recoveredAt = rec.recoveredAt;
    var na = JSON.parse(JSON.stringify(a)); na.status = mt[2]; na.updatedAt = now; na.updatedBy = UID;
    S.busy = true; btn.disabled = true; btn.textContent = '저장하는 중입니다';
    try {
      await syncOps([['disposals', id, rec], ['tx', tx.id, tx], ['assets', a.id, na]]);
      X.disp.push(rec); X.tx.push(tx); Object.keys(a).forEach(function (k) { delete a[k]; }); Object.assign(a, na);
      var note = '처분을 완료했습니다';
      if ($('dBook') && $('dBook').checked && I - Cc > 0) { try { await addBook('income', d, I - Cc, 'side', ('[처분] ' + a.name).slice(0, 80)); } catch (e2) { note = '처분은 저장했지만 가계부에는 남기지 못했습니다'; } }
      S.busy = false; closeSheet(); render(); toast(note);
    } catch (er) { S.busy = false; btn.disabled = false; btn.textContent = '처분 완료'; toast(er.message && /[가-힣]/.test(er.message) ? er.message : '저장하지 못했습니다'); }
  }
  /* 가계부의 지출 한 줄을 물건(자산)으로 */
  /* 지출 → 물건으로 넘길 때의 이름 · 구매 가격 · 구매일(2026-11-19 대표 지시 「할부 한 달 치가 아니라 총금액으로」).
     할부로 나눠 적은 줄(메모 끝 「(할부 2/3)」)은 그 묶음 전체로 봅니다: 이름은 표시를 뗀 메모, 구매 가격은 묶음 합계, 구매일은 첫 달 날짜.
     묶음 = 같은 분류 · 같은 메모 · 같은 개월 수이고 달이 차례로 이어지는 줄(예전 가계부 화면 lib/book.ts assetSource 와 같은 규칙). */
  var INST_TAG = /\s*\(할부 (\d+)\/(\d+)\)$/;
  function assetSrc(r) {
    var m = INST_TAG.exec(r.memo || ''), plain = function (x) { return String(x || '').replace(INST_TAG, '').trim(); };
    if (!m) return { name: (r.memo || CATN[r.category] || '물건').slice(0, 60), price: r.amount, date: r.date, n: 0 };
    var i = +m[1], n = +m[2], base = plain(r.memo);
    var mon = function (d, add) { var y = +d.slice(0, 4), mo = +d.slice(5, 7) - 1 + add; y += Math.floor(mo / 12); mo = ((mo % 12) + 12) % 12; return y + '-' + pad(mo + 1); };
    var first = mon(r.date, -(i - 1));
    var set = X.book.filter(function (x) {
      if (x.kind !== 'expense' || x.category !== r.category || plain(x.memo) !== base) return false;
      var t = INST_TAG.exec(x.memo || ''); return !!t && +t[2] === n && String(x.date || '').slice(0, 7) === mon(first + '-01', +t[1] - 1);
    });
    if (!set.length) set = [r];
    return { name: (base || CATN[r.category] || '물건').slice(0, 60), price: set.reduce(function (a, x) { return a + (+x.amount || 0); }, 0), date: set.reduce(function (a, x) { return x.date < a ? x.date : a; }, set[0].date), n: n, got: set.length };
  }
  /* 물건 → 지출로 남기기(2026-11-20 대표 「이 물건을 지출로 남기기도 만들어 주라」): 구매 가격 · 구매일 · 이름을 채운 「지출 기록」 창을 열고,
     이용자가 분류 · 결제 수단(할부 포함)을 확인해 저장할 때만 가계부에 남깁니다. 남긴 줄에는 fromAsset 을 달아 두 번 남기지 않게 합니다.
     지출에서 넘어온 물건(asset.srcBook)은 이미 가계부에 있으므로 단추 대신 안내만 */
  var ACAT2EXP = { electronics: 'living', appliance: 'living', furniture: 'living', stationery: 'living', fashion: 'beauty', clothing: 'beauty', other: 'etc' };
  function assetBooked(a) {
    if (a.srcBook || X.book.some(function (r) { return r.fromAsset === a.id; }) || assetPlan(a)) return true;
    /* 예전에 지출에서 넘긴 물건(표시가 없던 때): 같은 이름 · 구매일 · 금액의 지출이 있으면 이미 있는 것으로 봄 */
    var nm = String(a.name || '').trim(); if (!nm || !a.purchaseDate) return false;
    return X.book.some(function (r) { if (r.kind !== 'expense' || String(r.memo || CATN[r.category] || '').replace(INST_TAG, '').trim().slice(0, 60) !== nm) return false; var src = assetSrc(r); return src.date === a.purchaseDate && Math.round(src.price) === Math.round(+a.purchasePrice || 0); });
  }
  /* 물건 → 지출을 할부로 남겼는데 첫 결제일이 아직이면 가계부에는 줄이 없고 할부 계획(X.iplan)에만 있습니다(2026-11-20 대표 「전환해 놓은 물건이 지출 불러오기에 안 떠」).
     예전에 표시 없이 남긴 할부는 이름 · 산 날 · 총액이 같으면 같은 것으로 봅니다 */
  function assetPlan(a) {
    var M = X.iplan || {}, nm = String(a.name || '').trim(), pr = Math.round(+a.purchasePrice || 0);
    for (var g in M) { var P = M[g]; if (!P) continue; if (P.fromAsset === a.id || (nm && P.name === nm.slice(0, 60) && P.buy === a.purchaseDate && Math.abs(Math.round(+P.p || 0) - pr) <= 1)) return { g: g, P: P }; }
    return null;
  }
  function assetSpendCard(a, money) {
    if (money || !(+a.purchasePrice > 0)) return '';
    var ap = assetPlan(a);
    if (ap && !X.book.some(function (r) { return r.fromAsset === a.id || (r.inst && r.inst.g === ap.g); })) { var nx = (ap.P.rows || []).filter(function (x) { return x.d > TODAY; })[0];
      return '<div class="card" style="gap:6px"><b style="font-size:15px">지출 기록</b><span class="sub">이 물건은 ' + (ap.P.n || '') + '개월 할부 지출로 남겼습니다(총 ' + W(ap.P.p || 0) + ').' + (nx ? ' 첫 결제일 ' + esc(dLabel(nx.d)) + '부터 결제일마다 가계부에 기록됩니다.' : '') + ' 계획에는 「내 지출에서 불러오기 ▸ 할부로 산 것」에서 불러올 수 있습니다.</span></div>'; }
    if (assetBooked(a)) { var r0 = X.book.filter(function (r) { return r.fromAsset === a.id; })[0]; return '<div class="card" style="gap:6px"><b style="font-size:15px">지출 기록</b><span class="sub">이 물건은 가계부에 지출로 남아 있습니다' + (r0 ? ' (' + esc(dLabel(r0.date)) + ' · ' + W(r0.amount) + ')' : '') + '.</span>' + (r0 ? '<button type="button" class="lnk" data-ebook="' + esc(r0.id) + '" style="align-self:flex-start">그 지출 열기 ›</button>' : '') + '</div>'; }
    return '<div class="card" style="gap:8px" data-ds-new="2026-11-20"><b style="font-size:15px">지출로 남기기</b><span class="sub">가계부에 아직 이 물건을 산 지출이 없다면, 구매 가격 · 구매일로 지출 기록 창을 채워 드립니다. 분류 · 결제 수단(카드 할부 포함)을 확인한 뒤 저장하시길 바랍니다.</span><button type="button" class="btn ghost" data-a2b="' + esc(a.id) + '">지출로 남기기</button></div>';
  }
  function assetToBook(id) {
    var a = X.assets.filter(function (x) { return x.id === id; })[0]; if (!a) return;
    if (assetBooked(a)) return toast('이미 가계부에 지출로 남아 있습니다');
    formBook('expense');
    qaFill({ amt: +a.purchasePrice || 0, date: okDate(a.purchaseDate) ? a.purchaseDate : TODAY, memo: a.name });
    setSel('fCat', ACAT2EXP[a.category] || 'etc');
    var sv = document.querySelector('[data-save="book"]'); if (sv) sv.setAttribute('data-from-asset', a.id);
    var hd = document.querySelector('#sheet .sh-h b'); if (hd) hd.textContent = '물건을 지출로 남기기';
  }
  async function bookToAsset(btn) {
    var r = X.book.filter(function (x) { return x.id === S.edit; })[0]; if (!r || S.busy) return;
    var src = assetSrc(r);
    var now = new Date().toISOString(), v = { id: 'asset_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8), srcBook: r.id, workspaceId: wsId(), name: src.name, category: 'other', quantity: 1, status: 'in_use', isPackage: false, purchasePrice: src.price, purchaseDate: src.date, createdAt: now, updatedAt: now, createdBy: UID, updatedBy: UID };
    S.busy = true; btn.disabled = true;
    try { await syncOps([['assets', v.id, v]]); X.assets.push(v); S.busy = false; closeSheet(); S.asset = v.id; go('asset'); toast(src.n ? '할부 ' + src.got + '회분을 합친 ' + W(src.price) + '으로 남겼습니다. 분류 · 내용연수를 수정하시길 바랍니다' : '물건으로 남겼습니다. 분류 · 내용연수를 수정하시길 바랍니다'); }
    catch (er) { S.busy = false; btn.disabled = false; toast('저장하지 못했습니다'); }
  }
  async function syncOps(list) {
    var ops = list.map(function (x) { var key = x[0] + '/' + x[1]; return { collection: x[0], id: x[1], value: x[3] ? null : x[2], deleted: !!x[3], base: X.rev[key] || 0, change_id: uuid() }; });
    var r = await AS().rpc('sync_account_changes', { ops: ops });
    if (r.error) throw r.error;
    if (r.data && r.data.conflicts && r.data.conflicts.length) { await load(['book']); throw new Error('다른 기기에서 먼저 바뀌어 저장하지 않았습니다. 새로 불러왔으니 다시 해 주시길 바랍니다'); }
    ops.forEach(function (o) { var k = o.collection + '/' + o.id, e = r.data && r.data.entries && r.data.entries[k]; if (e) X.rev[k] = e.revision; });
  }

