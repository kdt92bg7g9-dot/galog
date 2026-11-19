/* Business · 기록 조합 분석(2026-11-16 대표 지시) — 공통 엔진 /datasmith-insight.js 를 씁니다.
   지금 보고 있는 사업장의 매출·비용·재고·미수/미지급·고정비·장비 기록을 하루 단위로 묶어, 요일·월초/월말·비용 항목·메모 낱말을
   하나·둘·셋씩 묶어 결과(매출이 평소보다 많은 날 · 이틀 안 매출이 많은 날 · 매출이 평소보다 적은 날 · 비용이 매출보다 많은 날)와 비교합니다.
   FIELDS: 서버 표의 칸마다 어디에 쓰는지('-' 로 시작하면 쓰지 않는 이유). */
(function () {
  var FIELDS = {
    biz_entries: { id: '-', user_id: '-', profile_id: '-:사업장 구분', category_id: '비용·매출 항목', entry_date: '날짜·요일', amount: '금액(결과·조건)', memo: '메모 낱말(행사·날씨·휴무)', created_at: '-', updated_at: '-', created_by: '-', source_ref: '-:내 장부에서 공유해 온 줄 표시(같은 돈을 두 번 세지 않게)' },
    biz_categories: { id: '-', user_id: '-', profile_id: '-', kind: '매출·비용 구분', name: '항목 이름', behavior: '원가·고정·변동 구분', sort: '-:화면 순서', archived: '-:숨김', created_at: '-' },
    biz_stock_moves: { id: '-', user_id: '-', profile_id: '-', item_id: '-:품목(입고·출고로 셈)', move_date: '날짜', kind: '입고·사용·폐기', qty: '수량', unit_cost: '-:단가(금액은 매출·비용으로 셈)', expiry_date: '유통기한 임박', memo: '메모 낱말', created_at: '-' },
    biz_items: { id: '-', user_id: '-', profile_id: '-', name: '-:품목 이름', unit: '-:단위', min_qty: '-:최소 수량(재고 알림용)', shelf_days: '-:보관 일수', archived: '-', created_at: '-' },
    biz_bills: { id: '-', user_id: '-', profile_id: '-', partner_id: '-:거래처', direction: '받을·줄 돈', title: '-:제목', amount: '-:금액', paid_amount: '-:받은 금액', issue_date: '-:발행일', due_date: '기한 날', last_paid_date: '돈이 오간 날', memo: '-:메모', created_at: '-' },
    biz_fixed_costs: { id: '-', user_id: '-', profile_id: '-', category_id: '-', name: '-:이름', amount: '-:금액(비용 기록으로 셈)', day_of_month: '고정비 나가는 날', start_date: '-', end_date: '-', active: '-', memo: '-', created_at: '-' },
    biz_assets: { id: '-', user_id: '-', profile_id: '-', name: '-:이름', group_key: '-:종류', purchase_date: '장비 산 뒤 2주', cost: '-:금액', life_years: '-', residual: '-', disposed_date: '-', memo: '-', created_at: '-' },
    biz_partners: { '*': '-:거래처 목록(미수·미지급으로 셈)' }, biz_goals: { '*': '-:목표(화면 비교 기준)' }, biz_profiles: { '*': '-:사업장 정보' }, biz_members: { '*': '-:함께 쓰는 사람' }, biz_invites: { '*': '-' }, biz_invite_attempts: { '*': '-' }, biz_tax_calcs: { '*': '-:세금 계산 기록(참고 계산)' }, biz_family: { '*': '-' }
  };
  var WD = '일월화수목금토', SPAN = 200, DAY = 864e5;
  function all(q) { return Promise.resolve(q).then(function (r) { return (r && r.data) || []; }).catch(function () { return []; }); }
  function load(el) {
    var c = window.__dsGateSb, I = window.DSInsight; if (!c || !I) return null;
    var pid = (el && el.getAttribute('data-ds-key')) || ''; try { pid = pid || localStorage.getItem('biz.pid') || ''; } catch (e) {} if (!pid) return null;
    var sinceD = I.dk(Date.now() - SPAN * DAY);
    var page = function (b) { var out = []; function go(n) { return Promise.resolve(b().range(n, n + 999)).then(function (r) { var d = (r && r.data) || []; out = out.concat(d); return d.length === 1000 && n < 9000 ? go(n + 1000) : out; }).catch(function () { return out; }); } return go(0); };
    return Promise.all([
      all(c.from('biz_categories').select('id,kind,name,behavior').eq('profile_id', pid)),
      page(function () { return c.from('biz_entries').select('category_id,entry_date,amount,memo').eq('profile_id', pid).gte('entry_date', sinceD).order('entry_date'); }),
      all(c.from('biz_stock_moves').select('move_date,kind,qty,expiry_date,memo').eq('profile_id', pid).gte('move_date', sinceD).limit(5000)),
      all(c.from('biz_bills').select('direction,due_date,last_paid_date').eq('profile_id', pid).limit(3000)),
      all(c.from('biz_fixed_costs').select('day_of_month,active').eq('profile_id', pid)),
      all(c.from('biz_assets').select('purchase_date').eq('profile_id', pid))
    ]).then(function (R) {
      var cat = {}; R[0].forEach(function (x) { cat[x.id] = x; });
      var ent = R[1]; if (ent.length < 20) return { days: {}, meta: {}, outcomes: {}, empty: '매출·비용 기록이 20건 넘게 쌓이면, 요일·비용 항목·메모가 겹친 날과 매출을 비교해 보여 드립니다.' };
      var days = {}, meta = { mstart: { label: '월초(1~5일)' }, mend: { label: '월말(25일~)' }, promo: { label: '행사·할인 메모' }, rain: { label: '비·눈 메모' }, hot: { label: '더위·추위 메모' }, off: { label: '휴무·단축 메모' },
        expAmt: { label: '그날 비용', kind: 'num', unit: '원' }, stockIn: { label: '입고한 날' }, stockOut: { label: '재고를 쓴 날' }, waste: { label: '재고를 버린 날' }, stockQty: { label: '움직인 재고 수량', kind: 'num', unit: '개' }, expiring: { label: '유통기한이 7일 안인 재고 입고' },
        billDue: { label: '미수·미지급 기한 날' }, billPaid: { label: '미수·미지급 돈이 오간 날' }, recv: { label: '받을 돈 기한 날' }, fixedDay: { label: '고정비 나가는 날' }, newGear: { label: '장비를 산 뒤 2주 안' } };
      function D(k) { return days[k] = days[k] || { f: {}, o: {}, rev: 0, exp: 0 }; }
      ent.forEach(function (e) {
        var d = D(e.entry_date), ct = cat[e.category_id] || {}, a = +e.amount || 0;
        if (ct.kind === 'revenue') d.rev += a; else { d.exp += a; var k = 'c:' + (ct.name || '기타'); meta[k] = meta[k] || { label: (ct.name || '기타') + ' 비용이 있던 날' }; d.f[k] = true; if (ct.behavior) { var bk = 'b:' + ct.behavior; meta[bk] = meta[bk] || { label: ({ cogs: '원가', fixed: '고정비', variable: '변동비' }[ct.behavior] || ct.behavior) + ' 기록이 있던 날' }; d.f[bk] = true; } }
        var m = e.memo || ''; if (/행사|할인|이벤트|프로모션|쿠폰/.test(m)) d.f.promo = true; if (/비|눈|우천|장마/.test(m)) d.f.rain = true; if (/더위|폭염|추위|한파/.test(m)) d.f.hot = true; if (/휴무|단축|쉼|휴업/.test(m)) d.f.off = true;
      });
      Object.keys(days).forEach(function (k) {
        var d = days[k], dt = new Date(k + 'T12:00:00'), wd = 'w:' + WD[dt.getDay()]; meta[wd] = meta[wd] || { label: WD[dt.getDay()] + '요일' }; d.f[wd] = true;
        if (dt.getDate() <= 5) d.f.mstart = true; if (dt.getDate() >= 25) d.f.mend = true; if (d.exp) d.f.expAmt = d.exp;
      });
      R[2].forEach(function (s) { var d = days[s.move_date]; if (!d) return; if (s.kind === 'in') d.f.stockIn = true; else if (s.kind === 'waste') d.f.waste = true; else d.f.stockOut = true; d.f.stockQty = (d.f.stockQty || 0) + Math.abs(+s.qty || 0); if (s.expiry_date && (new Date(s.expiry_date) - new Date(s.move_date)) / DAY <= 7) d.f.expiring = true; if (/행사|할인/.test(s.memo || '')) d.f.promo = true; });
      R[3].forEach(function (b) { if (b.due_date && days[b.due_date]) { days[b.due_date].f.billDue = true; if (b.direction === 'receivable') days[b.due_date].f.recv = true; } if (b.last_paid_date && days[b.last_paid_date]) days[b.last_paid_date].f.billPaid = true; });
      var fd = {}; R[4].forEach(function (f) { if (f.active !== false && f.day_of_month) fd[f.day_of_month] = 1; }); Object.keys(days).forEach(function (k) { if (fd[+k.slice(8)]) days[k].f.fixedDay = true; });
      R[5].forEach(function (a) { if (!a.purchase_date) return; for (var i = 0; i < 14; i++) { var k = I.addDay(a.purchase_date, i); if (days[k]) days[k].f.newGear = true; } });
      /* 결과: 매출이 있는 날 기준 상위·하위 25% */
      var rv = Object.keys(days).map(function (k) { return days[k].rev; }).filter(function (v) { return v > 0; });
      if (rv.length < 8) return { days: {}, meta: {}, outcomes: {}, empty: '매출 기록이 있는 날이 8일 넘게 쌓이면 비교해 보여 드립니다.' };
      var hi = I.quant(rv, 0.75), lo = I.quant(rv, 0.25);
      Object.keys(days).forEach(function (k) { var d = days[k]; if (d.rev > 0) { d.o.revHi = d.rev >= hi; d.o.revLo = d.rev <= lo; } if (d.exp > d.rev && d.exp > 0) d.o.loss = true; });
      Object.keys(days).forEach(function (k) { if (days[k].o.revHi) days[k].o.revHi3 = true; });
      return { days: days, meta: meta,
        outcomes: { revHi: { label: '평소보다 많은 매출(' + Math.round(hi).toLocaleString('ko-KR') + '원 이상)', lag: 0 }, revHi3: { label: '평소보다 많은 매출', lag: 2 }, revLo: { label: '평소보다 적은 매출', lag: 0 }, loss: { label: '매출보다 많은 비용', lag: 0, exclude: ['expAmt'] } },
        empty: '기록이 더 쌓이면 요일·비용 항목·메모가 겹친 날과 매출을 비교해 보여 드립니다.', note: '입력한 기록만으로 계산한 참고용 비교이며 세무·회계 자문이 아닙니다. 기기에서만 계산합니다.' };
    });
  }
  window.DSInsightSvc = window.DSInsightSvc || {};
  window.DSInsightSvc.business = { load: load, FIELDS: FIELDS };
})();
