/* Asset · 기록 조합 분석(2026-11-16 대표 지시) — 공통 엔진 /datasmith-insight.js 를 씁니다.
   Asset 앱이 이 기기에 맞춰 둔 기록(자산·처분·거래·가계부)을 읽기만 합니다(서버로 보내거나 바꾸지 않음).
   ① 가계부: 하루 단위 — 요일·월초/월말·급여 들어온 날·분류별 지출·메모 낱말을 묶어 「다음 이틀 안 평소보다 큰 지출」과 비교
   ② 자산: 자산 한 개 단위 — 분류·가격대·사용 기간·보증·위치·상태 등을 묶어 「처분 때 산 값의 30% 이상 돌려받은 자산」과 비교
   FIELDS: 기록 칸마다 어디에 쓰는지('-' 로 시작하면 쓰지 않는 이유). scripts/check-insight-coverage.js 가 lib/types.ts·lib/book.ts 의 칸과 맞춰 봅니다. */
(function () {
  var FIELDS = {
    Asset: { id: '-', workspaceId: '-', name: '-:이름', category: '분류', subCategory: '세부 분류', brand: '브랜드를 적은 자산', model: '-:모델명', serialNumber: '-:일련번호', photoUrl: '사진이 있는 자산', purchaseDate: '사용 기간', purchaseDateUnknown: '산 날짜 모름', amountVariability: '금액이 달마다 바뀜', yearlyAmounts: '-:해마다 금액(고정비 계산용)', monthlyAmounts: '-:달마다 금액(고정비 계산용)', amountHistory: '-:금액 바뀐 기록', purchasePrice: '가격대', purchaseVendor: '산 곳을 적은 자산', warrantyEndDate: '보증 기간', useStartDate: '-:사용 시작일(산 날짜로 셈)', quantity: '여러 개', location: '보관 장소', assigneeEmail: '함께 쓰는 사람에게 맡긴 자산', status: '상태', description: '설명을 적은 자산', memo: '메모를 적은 자산', usefulLifeYears: '-:내용연수(감가 계산용)', residualValue: '-:잔존가치(감가 계산용)', depMethod: '-:감가 방법', depRate: '-:감가율', marketValue: '시세를 적은 자산', marketValueAt: '-:시세 날짜', billingCycle: '결제 주기', billingDay: '-:결제일', annualRate: '-:이율', loanTermMonths: '-:대출 기간', contractMonths: '약정 기간이 있는 자산', loanRepayment: '-:상환 방식', cashKind: '-:현금 종류', remainingPrincipal: '-:남은 원금', closedAt: '-:정리한 날(처분 기록으로 셈)', closedMethod: '-', closeLog: '-', saleProceeds: '판 금액(결과)', favorite: '별표 자산', repeatGroupKey: '-:반복 묶음 번호', repeatCycleMonths: '주기적으로 다시 사는 자산', repeatIndex: '-', costHistory: '-:비용 바뀐 기록', isPackage: '묶음 자산', parentAssetId: '묶음에 속한 자산', createdAt: '-', updatedAt: '-', createdBy: '-', updatedBy: '-' },
    DisposalCase: { id: '-', assetId: '-', workspaceId: '-', method: '처분 방법', stage: '-:진행 단계', reason: '처분 이유', reasonNote: '-:이유 메모', transferKind: '-', money: '돌려받은 금액(결과)', recipientName: '-:받는 사람', recipientType: '-', channel: '판 곳', pickupMethod: '-', scheduledAt: '-', recoveredAt: '-', proofType: '-', proofNote: '-', conditionScore: '상태 점수', conditionNotes: '-', listingDraft: '판매 글을 써 둔 처분', purchaseChannel: '-', ownerStage: '-', includes: '구성품을 함께 넘긴 처분', place: '-', tradeMethod: '거래 방법', deliveryNote: '-', keepInstead: '-:계속 쓰기로 한 처분', newAssetId: '-', approvedByUser: '-', approvedAt: '-', completedAt: '처분을 마친 자산', memo: '-', editHistory: '-', editedAt: '-', editCount: '-', createdAt: '-', updatedAt: '-', incomeActual: '돌려받은 금액(결과)', incomeExpected: '-', costActual: '처분 비용', costExpected: '-', deposit: '-', refund: '-' },
    DisposalTransaction: { id: '-', disposalId: '-', assetId: '-', workspaceId: '-', method: '-', transferKind: '-', occurredAt: '-', purchaseDate: '-', recoveredAt: '-', income: '-', cost: '-', deposit: '-', refund: '-', net: '돌려받은 금액(결과)', purchasePrice: '-', realizedAmount: '돌려받은 금액(결과)', realizedKind: '-', reason: '-', amount: '-', idempotencyKey: '-', createdAt: '-' },
    BookEntry: { id: '-', type: '-', kind: '수입·지출', date: '날짜·요일', amount: '지출 금액(결과)', category: '분류별 지출·급여 들어온 날', memo: '메모 낱말', link: '-:매출·손익에서 옮겨 적은 달의 표식(분석 대상 아님)', createdAt: '-', updatedAt: '-' }
  };
  var WD = '일월화수목금토', DAY = 864e5;
  var CAT = { food: '식비', cafe: '카페·간식', transport: '교통', housing: '주거·관리', living: '생활용품', health: '의료·건강', education: '교육', leisure: '문화·여가', beauty: '의류·미용', event: '경조사', pet: '반려동물', etc: '기타' };
  function rd(name) {
    try { var sc = localStorage.getItem('assetly.scope.v1'); var k = sc ? 'assetly.u.' + sc + '.' + name : ({ assets: 'assetly.demo.assets.v1', disposals: 'assetly.demo.disposals.v2', tx: 'assetly.demo.transactions.v1', book: 'assetly.demo.book.v1' })[name]; var v = JSON.parse(localStorage.getItem(k) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; }
  }
  function book(I) {
    var rows = rd('book').filter(function (r) { return r && r.type === 'entry' && r.date; }); if (rows.length < 20) return { title: '가계부', days: {}, meta: {}, outcomes: {}, empty: '가계부 기록이 20줄 넘게 쌓이면, 요일·급여일·분류가 겹친 날과 지출을 비교해 보여 드립니다.' };
    var days = {}, meta = { mstart: { label: '월초(1~5일)' }, mend: { label: '월말(25일~)' }, wkend: { label: '주말' }, pay: { label: '급여가 들어온 날' }, side: { label: '부수입이 들어온 날' }, sale: { label: '할인·세일 메모' }, meet: { label: '모임·약속 메모' }, deliv: { label: '배달 메모' }, cnt: { label: '지출 건수', kind: 'num', unit: '건' } };
    var first = rows.reduce(function (m, r) { return r.date < m ? r.date : m; }, rows[0].date);
    for (var k = first; k <= I.dk(Date.now()); k = I.addDay(k, 1)) days[k] = { f: {}, o: {}, ex: 0 };
    rows.forEach(function (r) {
      var d = days[r.date]; if (!d) return;
      if (r.kind === 'income') { if (r.category === 'salary') d.f.pay = true; if (r.category === 'side') d.f.side = true; return; }
      if (r.category === 'bizexp') return;   /* 개인 돈으로 낸 사업 경비는 내 지출이 아님(2026-11-17) */
      d.ex += +r.amount || 0; d.f.cnt = (d.f.cnt || 0) + 1; var ck = 'c:' + r.category; meta[ck] = meta[ck] || { label: (CAT[r.category] || '기타') + ' 지출이 있던 날', streak: true }; d.f[ck] = true;
      var m = r.memo || ''; if (/할인|세일|특가/.test(m)) d.f.sale = true; if (/모임|약속|회식|친구/.test(m)) d.f.meet = true; if (/배달/.test(m)) d.f.deliv = true;
    });
    var ev = Object.keys(days).map(function (k) { return days[k].ex; }).filter(function (v) { return v > 0; }); if (ev.length < 8) return { title: '가계부', days: {}, meta: {}, outcomes: {}, empty: '지출을 적은 날이 8일 넘게 쌓이면 비교해 보여 드립니다.' };
    var hi = I.quant(ev, 0.75);
    Object.keys(days).forEach(function (k) {
      var d = days[k], dt = new Date(k + 'T12:00:00'); if (dt.getDate() <= 5) d.f.mstart = true; if (dt.getDate() >= 25) d.f.mend = true; if (dt.getDay() === 0 || dt.getDay() === 6) d.f.wkend = true;
      var w = 'w:' + WD[dt.getDay()]; meta[w] = meta[w] || { label: WD[dt.getDay()] + '요일' }; d.f[w] = true;
      var n1 = days[I.addDay(k, 1)], n2 = days[I.addDay(k, 2)]; if ((n1 && n1.ex >= hi) || (n2 && n2.ex >= hi)) d.o.spendNext = true;
    });
    return { title: '가계부', days: days, meta: meta, outcomes: { spendNext: { label: '평소보다 큰 지출(' + Math.round(hi).toLocaleString('ko-KR') + '원 이상)', when: '다음 이틀 안에', lag: 0 } } };
  }
  function assets(I) {
    var A = rd('assets'), ds = rd('disposals'), tx = rd('tx'), dsBy = {}, txBy = {};
    ds.forEach(function (d) { if (d && d.assetId) dsBy[d.assetId] = d; }); tx.forEach(function (t) { if (t && t.assetId) txBy[t.assetId] = t; });
    var units = {}, meta = { brand: { label: '브랜드를 적은 자산' }, photo: { label: '사진이 있는 자산' }, vendor: { label: '산 곳을 적은 자산' }, dateUnk: { label: '산 날짜를 모르는 자산' }, var: { label: '금액이 달마다 바뀌는 자산' }, warr: { label: '보증 기간을 적은 자산' }, warrOn: { label: '보증 기간이 남은 채 처분' },
      multi: { label: '여러 개로 적은 자산' }, assign: { label: '함께 쓰는 사람에게 맡긴 자산' }, desc: { label: '설명·메모를 적은 자산' }, market: { label: '시세를 적어 둔 자산' }, contract: { label: '약정 기간이 있는 자산' }, fav: { label: '별표 자산' }, repeat: { label: '주기적으로 다시 사는 자산' }, pkg: { label: '묶음 자산' }, child: { label: '묶음에 속한 자산' }, price: { label: '산 값', kind: 'num', unit: '원' }, age: { label: '사용 기간', kind: 'num', unit: '개월' },
      listing: { label: '판매 글을 써 둔 처분' }, incl: { label: '구성품을 함께 넘긴 처분' }, cond: { label: '처분 때 상태 점수', kind: 'num', unit: '점' }, cost: { label: '처분 비용이 든 처분' } }, n = 0;
    A.forEach(function (a) {
      if (!a || !a.id) return; var d = dsBy[a.id], f = {}, o = {}, pp = (+a.purchasePrice || 0) * Math.max(1, +a.quantity || 1);
      var add = function (k, l) { meta[k] = meta[k] || { label: l }; f[k] = true; };
      if (a.category) add('cat:' + a.category, '분류 「' + a.category + '」'); if (a.subCategory) add('sub:' + a.subCategory, '세부 분류 「' + a.subCategory + '」');
      if (a.location) add('loc:' + a.location, '보관 장소 「' + a.location + '」'); if (a.status) add('st:' + a.status, '상태 「' + a.status + '」'); if (a.billingCycle) add('bc:' + a.billingCycle, '결제 주기 「' + a.billingCycle + '」');
      f.brand = !!a.brand; f.photo = !!a.photoUrl; f.vendor = !!a.purchaseVendor; f.dateUnk = !!a.purchaseDateUnknown; f.var = !!a.amountVariability && a.amountVariability !== 'fixed'; f.warr = !!a.warrantyEndDate; f.multi = (+a.quantity || 1) > 1;
      f.assign = !!a.assigneeEmail; f.desc = !!(a.description || a.memo); f.market = a.marketValue != null; f.contract = !!a.contractMonths; f.fav = !!a.favorite; f.repeat = !!a.repeatCycleMonths; f.pkg = !!a.isPackage; f.child = !!a.parentAssetId; if (pp > 0) f.price = pp;
      var end = d && d.completedAt ? new Date(d.completedAt) : new Date(); if (a.purchaseDate) f.age = Math.max(0, Math.round((end - new Date(a.purchaseDate)) / (30.4 * DAY)));
      if (d) { if (d.method) add('dm:' + d.method, '처분 방법 「' + d.method + '」'); if (d.reason) add('dr:' + d.reason, '처분 이유 「' + d.reason + '」'); if (d.channel) add('ch:' + d.channel, '판 곳 「' + d.channel + '」'); if (d.tradeMethod) add('tm:' + d.tradeMethod, '거래 방법 「' + d.tradeMethod + '」');
        f.listing = !!d.listingDraft; f.incl = !!d.includes; if (d.conditionScore) f.cond = +d.conditionScore; f.cost = !!((d.money && +d.money.costActual) || 0); if (a.warrantyEndDate && d.completedAt && a.warrantyEndDate > String(d.completedAt).slice(0, 10)) f.warrOn = true; }
      /* 결과: 처분을 마친 자산만 — 돌려받은 금액이 산 값의 30% 이상 */
      var got = (txBy[a.id] && (+txBy[a.id].realizedAmount || +txBy[a.id].net)) || (d && d.money && +d.money.incomeActual) || +a.saleProceeds || 0;
      o.rec = d && d.completedAt && pp > 0 ? got / pp >= 0.3 : null; if (o.rec !== null) n++;
      units[a.id] = { f: f, o: o };
    });
    if (n < 8) return { title: '자산 처분', days: {}, meta: {}, outcomes: {}, empty: '처분을 마친 자산이 8개 넘게 쌓이면, 어떤 자산이 산 값을 더 많이 돌려받았는지 비교해 보여 드립니다.' };
    return { title: '자산 처분', days: units, meta: meta, units: true, unit: '개', outcomes: { rec: { label: '산 값의 30% 넘게 돌려받은 자산' } } };
  }
  function load() { var I = window.DSInsight; if (!I) return null; return { sets: [book(I), assets(I)], note: '이 기기에 있는 Asset 기록만 읽어 계산한 참고용 비교입니다. 기록을 바꾸거나 보내지 않습니다.' }; }
  window.DSInsightSvc = window.DSInsightSvc || {};
  window.DSInsightSvc.asset = { load: load, FIELDS: FIELDS };
})();
