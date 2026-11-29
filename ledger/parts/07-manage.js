  /* ---------- 관리 (2026-11-19 대표 지시: 다른 화면으로 보내지 않고 셈터 안에서) ---------- */
  /* 「기록」 탭(2026-11-23 대표 「관리 > 기록(기록 내역에 관한 모든 것)」): 기록 목록만. 함께 쓰는 사람 · 분류는 「설정」으로 옮김(mBody 를 vSet 이 함께 씀) */
  var MT = { me: [['book', '가계부 기록'], ['fixed', '고정비']].concat(OFF.asset ? [] : [['asset', '자산']]), fam: [['biz', '가계부 기록'], ['give', '주고받은 돈']], store: [['biz', '매출 · 비용'], ['give', '주고받은 돈']] };
  var ASSET_CATS = [['electronics', '전자기기'], ['fashion', '패션잡화'], ['appliance', '가전제품'], ['furniture', '가구'], ['cash', '현금·예금'], ['investment', '투자자산'], ['stationery', '문구류'], ['other', '기타']];
  var STATUS = [['in_use', '사용 중'], ['stored', '보관 중'], ['repairing', '수리 중'], ['lent', '대여 중'], ['selling', '판매 준비'], ['sold', '판매 완료'], ['gifted', '증여'], ['disposed', '폐기']];
  var CYCLES = [['monthly', '매월'], ['quarterly', '분기'], ['yearly', '매년'], ['weekly', '매주']];
  var nameIn = function (arr, k) { for (var i = 0; i < arr.length; i++) if (arr[i][0] === k) return arr[i][1]; return k || ''; };
  function mtabs() {
    var list = (MT[S.sp] || []).slice(); if (!list.some(function (t) { return t[0] === S.mtab; })) S.mtab = list[0] && list[0][0];
    /* 2026-11-26 대표 메뉴 시안 「B」(반려동물 · 육아와 같은 그림 알약 — datasmith-fit.css .ds-ip) */
    return '<div class="ds-ipm"><div class="ds-ipr" role="group" aria-label="기록 메뉴">' + list.map(function (t) { return ipill(t[0], t[1], t[0] === S.mtab, 'data-mtab="' + t[0] + '"'); }).join('') + '</div></div>';
  }
  var IPI = { book: ['#A8432F', 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11'], fixed: ['#3C5A73', 'M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3M18 3v4h-4M6 21v-4h4'], asset: ['#5F6E1E', 'M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8'],
    biz: ['#B7862C', 'M5 20V10M12 20V4M19 20v-7'], give: ['#8C4A5E', 'M4 10h16v10H4zM3 7h18v3H3zM12 7v13M12 7c-2-4-6-3-6-1s4 1 6 1c2 0 6 1 6-1s-4-3-6 1'] };
  function ipill(k, label, on, attr) { var ic = IPI[k] || ['#6E655B', 'M5 12h14']; return '<button type="button" class="ds-ip' + (on ? ' on' : '') + '" ' + attr + ' aria-pressed="' + !!on + '"><span class="ds-ipi" style="background:' + ic[0] + '"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + ic[1] + '"/></svg></span>' + label + '</button>'; }
  /* ---------- 지출 자세히(2026-11-20 대표 지시 「저거 누르면 상세 필터링해서 볼 수 있게」) ----------
     · 내 지출 · 가족 지출 카드를 누르면 열림. 달 · 사람(가족) · 분류 · 고정비 포함 · 검색 · 정렬로 걸러 봅니다.
     · 읽기만 합니다. 내 기록 줄을 누르면 그 기록 창(수정 · 삭제)이 열립니다. 가족 기록은 보기만. */
  function sdLines() {
    var D = S.sd, ym = D.ym, out = [];
    if (D.scope === 'sp') {   /* 공간 가계부(2026-11-23 대표 「보고서 달을 누르면 상세 필터링」): 그 공간 가계부의 지출 · 비용 + 그 공간으로 옮긴 고정비. 줄을 누르면 그 기록 창 */
      var cs = {}; X.cats.forEach(function (c) { cs[c.id] = c; });
      (sdOld(ym) ? (sdOldC[X.pid + ym] || []) : X.biz).forEach(function (e) { var c = cs[e.category_id]; if (!c || c.kind === 'revenue' || !inYM(e.entry_date, ym)) return; out.push({ who: e.created_by || 'x', wn: e.created_by === UID ? '나' : memName(e.created_by), cat: c.id, cn: c.name || '기타', amt: +e.amount || 0, date: String(e.entry_date).slice(0, 10), memo: e.memo || '', biz: e.id, pay: '' }); });
      if (S.spid) fixedLines(ym, S.spid).forEach(function (l) { out.push({ who: UID, wn: '나', cat: 'fixed', cn: l.loan ? '대출 상환' : '고정비', amt: l.amount, date: '', memo: l.name, fx: l.a.id, pay: '' }); });
      return out;
    }
    X.book.forEach(function (r) { if (r.kind === 'expense' && !NOSPEND[r.category] && inYM(r.date, ym)) out.push({ who: 'me', wn: '나', cat: r.category, cn: CATN[r.category] || r.category || '기타', amt: +r.amount || 0, date: r.date, memo: r.memo || '', id: r.id, pay: r.pay || '', ck: r.cardKind || '' }); });
    fixedLines(ym).forEach(function (l) { out.push({ who: 'me', wn: '나', cat: 'fixed', cn: l.loan ? '대출 상환' : '고정비', amt: l.amount, date: '', memo: l.name, fx: l.a.id, pay: '' }); });
    if (D.scope === 'fam') X.shared.forEach(function (o) { var wn = pName(o.id, o.email); o.rows.forEach(function (r) { if (r.kind === 'expense' && !NOSPEND[r.category] && inYM(r.date, ym)) out.push({ who: o.id, wn: wn, cat: r.category, cn: CATN[r.category] || r.category || '기타', amt: +r.amount || 0, date: r.date, memo: r.memo || '', pay: r.pay || '' }); }); });
    return out;
  }
  /* 6개월보다 앞선 달(2026-11-23 대표 「최근 6개월만 볼 수 있다」): 공간 가계부는 처음에 6개월만 불러오므로, 그 앞 달을 고르면 그 달 기록만 서버에서 읽어 이 창에서만 씀(저장 · 변경 없음) */
  var sdOldC = {};
  function sdOld(ym) { return S.sd && S.sd.scope === 'sp' && ym < monthStart(YM, 5).slice(0, 7); }
  function sdPaint() {
    var D = S.sd, box = $('sdBody'); if (!D || !box) return;
    if (sdOld(D.ym) && !sdOldC[X.pid + D.ym]) {
      var key = X.pid + D.ym, ym0 = D.ym; box.innerHTML = '<div class="row"><button type="button" class="x" data-sdm="-1" aria-label="지난달" style="font-size:22px">‹</button><b style="font-size:16px">' + ym0.slice(0, 4) + '년 ' + mLabel(ym0) + '</b><button type="button" class="x" data-sdm="1" aria-label="다음 달" style="font-size:22px">›</button></div><span class="sub" style="text-align:center">이 달의 기록을 불러오는 중입니다</span>';
      sb.from('biz_entries').select('id,category_id,entry_date,amount,memo,created_by,source_ref').eq('profile_id', X.pid).gte('entry_date', ym0 + '-01').lte('entry_date', monthEnd(ym0)).limit(5000)
        .then(function (r) { sdOldC[key] = (r && !r.error && r.data) || []; if (S.sd && S.sd.ym === ym0) sdPaint(); }, function () { sdOldC[key] = []; if (S.sd && S.sd.ym === ym0) sdPaint(); });
      return;
    }
    var all = sdLines(), q = (D.q || '').trim().toLowerCase();
    var byWho = all.filter(function (l) { return D.who === 'all' || l.who === D.who; });
    var byPay0 = byWho.filter(function (l) { return D.fixed || !l.fx; });
    var pays = {}; byPay0.forEach(function (l) { var k = l.pay || 'none'; pays[k] = (pays[k] || 0) + l.amt; });
    if (OFF.pay || (D.pay && !pays[D.pay])) D.pay = '';
    var byFix = byPay0.filter(function (l) { return !D.pay || (l.pay || 'none') === D.pay; });
    var cats = {}; byFix.forEach(function (l) { var k = l.fx ? (l.cn === '대출 상환' ? 'loan' : 'fixed') : l.cat; if (!cats[k]) cats[k] = { n: l.cn, s: 0, c: 0 }; cats[k].s += l.amt; cats[k].c++; });
    var ck = Object.keys(cats).sort(function (a, b) { return cats[b].s - cats[a].s; });
    if (D.cat && !cats[D.cat]) D.cat = '';
    var rows = byFix.filter(function (l) { var k = l.fx ? (l.cn === '대출 상환' ? 'loan' : 'fixed') : l.cat; return (!D.cat || k === D.cat) && (!q || (l.memo + ' ' + l.cn + ' ' + l.wn).toLowerCase().indexOf(q) >= 0); });
    var tot = rows.reduce(function (s, l) { return s + l.amt; }, 0), base = byFix.reduce(function (s, l) { return s + l.amt; }, 0);
    var parts = ck.slice(0, 5).map(function (k, i) { return [cats[k].n, cats[k].s, CATC[i]]; }), rest = ck.slice(5).reduce(function (s, k) { return s + cats[k].s; }, 0); if (rest) parts.push(['기타', rest, CATC[5] || 'var(--u-mid2)']);
    var chip = function (attr, v, on, label) { return '<button type="button" ' + attr + '="' + esc(v) + '"' + (on ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + '>' + label + '</button>'; };
    var line = function (l) {
      var right = '<b style="flex:none">' + W(l.amt) + '</b>', sub = esc(l.cn) + (l.pay ? ' · ' + esc(payLabel(l.pay, l.ck)) : '') + (D.scope !== 'me' ? ' · ' + esc(l.wn) : '') + (l.date ? '' : ' · 매달');
      var lead = badge(l.cn, l.fx ? 'fixed' : l.cat);
      if (l.id) return editBtn('data-ebook', l.id, esc(l.memo || l.cn), sub, right, lead);
      if (l.biz && !sdOld(D.ym)) return editBtn('data-ebiz', l.biz, esc(l.memo || l.cn), sub, right, lead);
      if (l.fx) return editBtn('data-efixed', l.fx, esc(l.memo), sub, right, lead);
      return '<div class="li">' + lead + '<span class="t"><b style="font-size:15px">' + esc(l.memo || l.cn) + '</b><span class="sub">' + sub + ' · 보기만</span></span>' + right + '</div>';
    };
    var list;
    if (!rows.length) list = (D.scope === 'me' && !D.pay && !D.cat && (D.who === 'all' || D.who === 'me') && ipPend(D.ym, q).length) ? '' : empty(q || D.cat || D.who !== 'all' ? '조건에 맞는 지출이 없습니다' : '이 달의 지출이 없습니다', q || D.cat || D.who !== 'all' ? '위의 조건을 바꿔 보시길 바랍니다.' : '');
    else if (D.sort === 'amt') list = '<div class="list">' + rows.slice().sort(function (a, b) { return b.amt - a.amt; }).map(line).join('') + '</div>';
    else {
      var fx = rows.filter(function (l) { return !l.date; }), dd = rows.filter(function (l) { return l.date; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; }), days = [], by = {};
      dd.forEach(function (l) { if (!by[l.date]) { by[l.date] = []; days.push(l.date); } by[l.date].push(l); });
      list = (fx.length ? '<div class="dayh"><b>매달 나가는 돈</b><span class="sub">' + W(fx.reduce(function (s, l) { return s + l.amt; }, 0)) + '</span></div><div class="list">' + fx.map(line).join('') + '</div>' : '')
        + days.map(function (d) { var sm = by[d].reduce(function (s, l) { return s + l.amt; }, 0), wd = '일월화수목금토'.charAt(new Date(d + 'T12:00:00').getDay());
            return '<div class="dayh"><b>' + dLabel(d) + ' <span>' + wd + '</span></b><span class="sub">' + W(sm) + '</span></div><div class="list">' + by[d].map(line).join('') + '</div>'; }).join('');
    }
    box.innerHTML = '<div class="row"><button type="button" class="x" data-sdm="-1" aria-label="지난달" style="font-size:22px">‹</button><b style="font-size:16px">' + D.ym.slice(0, 4) + '년 ' + mLabel(D.ym) + '</b><button type="button" class="x" data-sdm="1" aria-label="다음 달" style="font-size:22px">›</button></div>'
      + '<div class="card" style="gap:8px"><div class="row"><span class="k">' + (D.cat || D.pay || q || D.who !== 'all' ? '선택한 조건의 지출' : (D.scope === 'sp' ? sdName() + sdWord() : '내 지출')) + '</span><span class="sub">' + rows.length + '건</span></div><b class="big">' + W(tot) + '</b>'
      + (base && tot !== base ? '<span class="sub">전체 ' + W(base) + ' 가운데 ' + PCT(tot, base) + '%</span>' : '')
      + (base ? stack(parts, base) + legend(parts) : '') + '</div>'
      + (D.scope === 'sp' ? (function () { var ws = {}; all.forEach(function (l) { ws[l.who] = l.wn; }); var ks = Object.keys(ws); if (ks.length < 2) return '';
          return '<div class="chips" role="group" aria-label="누가 기록했나">' + chip('data-sdwho', 'all', D.who === 'all', '모두') + ks.map(function (k) { return chip('data-sdwho', k, D.who === k, esc(ws[k])); }).join('') + '</div>'; })() : '')
      + (ck.length > 1 ? '<div class="chips" role="group" aria-label="분류">' + chip('data-sdcat', '', !D.cat, '전체') + ck.map(function (k) { return chip('data-sdcat', k, D.cat === k, esc(cats[k].n) + ' ' + cats[k].c); }).join('') + '</div>' : '')
      + (!OFF.pay && Object.keys(pays).length > 1 ? '<div class="chips" role="group" aria-label="결제 수단">' + chip('data-sdpay', '', !D.pay, '모든 수단') + PAYS.concat([['none', '미입력']]).filter(function (p) { return pays[p[0]]; }).map(function (p) { return chip('data-sdpay', p[0], D.pay === p[0], p[1] + ' ' + W(pays[p[0]])); }).join('') + '</div>' : '')
      + '<div class="chips" role="group" aria-label="보기 방식">' + chip('data-sdsort', 'date', D.sort !== 'amt', '날짜순') + chip('data-sdsort', 'amt', D.sort === 'amt', '금액 큰 순') + chip('data-sdfix', D.fixed ? '0' : '1', D.fixed, '고정비 포함') + '</div>'
      + list + (D.scope === 'me' && (D.who === 'all' || D.who === 'me') && !D.pay && !D.cat ? ipPendHtml(D.ym, q) : '')
      + (sdOld(D.ym) ? '<div class="note"><span>6개월보다 앞선 달의 기록은 보기만 할 수 있습니다.</span></div>' : '');
  }
  function sdName() { var sp = curSpace(); return esc(sp && sp.kind !== 'me' ? sp.name : '이 공간'); }
  function sdWord() { var sp = curSpace(); return sp && sp.kind === 'store' ? ' 비용' : ' 지출'; }
  function sheetSpend(scope, ym) {
    if (scope !== 'me') scope = 'sp';
    if (scope === 'sp' && (!curSpace() || ledOf(curSpace()) !== X.pid)) { if (curSpace() && ledOf(curSpace())) return toast('이 공간 가계부를 불러오는 중입니다. 잠시 뒤 다시 눌러 주시길 바랍니다'); if (S.sp === 'fam' && curSpace()) return openSheet('<span class="grip"></span><div class="sh-h"><b>가계부 만들기</b>' + XB + '</div>' + famStartCard(curSpace())); return toast('아직 이 공간 가계부가 없습니다'); }   /* 없으면 만들기 단추(2026-11-29 대표 「없으면 만들기 버튼 만들어 줘야지」) */
    S.sd = { scope: scope, ym: (ym && /^\d{4}-\d{2}$/.test(ym)) ? ym : (S.mym || YM), who: 'all', cat: '', pay: '', q: '', sort: 'date', fixed: true };
    openSheet('<span class="grip"></span><div class="sh-h"><b>' + (scope === 'sp' ? sdName() + sdWord() + ' 자세히' : '내 지출 자세히') + '</b>' + XB + '</div>'
      + '<input id="sdQ" type="search" maxlength="40" autocomplete="off" placeholder="검색 — 메모 · 분류' + (scope === 'sp' ? ' · 이름' : '') + '" aria-label="지출 검색" style="width:100%;min-height:46px;border-radius:14px;border:1px solid var(--u-hair2);padding:0 14px;background:var(--u-surf);color:var(--u-ink);font:inherit;font-size:16px">'
      + '<div id="sdBody" style="display:flex;flex-direction:column;gap:12px"></div>', true);
    sdPaint();
  }
  document.addEventListener('input', function (e) { if (e.target && e.target.id === 'sdQ' && S.sd) { S.sd.q = e.target.value || ''; sdPaint(); } }, true);
  function monthNav() { return '<div class="row"><button type="button" class="x" data-mym="-1" aria-label="지난달" style="font-size:22px">‹</button><b style="font-size:16px">' + S.mym.slice(0, 4) + '년 ' + mLabel(S.mym) + '</b><button type="button" class="x" data-mym="1" aria-label="다음 달" style="font-size:22px">›</button></div>'; }
  var editBtn = function (attr, id, inner, sub, right, lead) { return '<button type="button" class="li" ' + attr + '="' + esc(id) + '" style="border:0;background:none;width:100%;text-align:left;cursor:pointer;color:inherit;font:inherit">' + (lead || '') + '<span class="t"><b style="font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + inner + '</b>' + (sub ? '<span class="sub">' + sub + '</span>' : '') + '</span>' + (right || '') + '<span aria-hidden="true" style="color:var(--u-mid)">›</span></button>'; };
  function vManage() {
    if (S.sp === 'all') return '<div class="card"><b style="font-size:16px">어느 공간을 관리하시겠습니까?</b>' + ['me', 'fam'].concat(bizOn() ? ['store'] : []).map(function (k) { return '<button type="button" class="opt" data-go="' + k + '">' + avatar(k, 36) + '<b style="flex:1">' + SP[k].name + '</b><span aria-hidden="true">›</span></button>'; }).join('') + '</div>';
    var t = mtabs();
    return t + mBody(S.mtab) + errNote(['book', 'env', 'biz', 'house']);
  }
  /* 리디자인(2026-11-25 — 시안 「기록」): 이 달 요약 4칸(지출 · 수입 · 건수 · 고정비). 칸을 누르면 그 달 자세히 */
  function bookSum4(sp, inc, rows) {
    var sdA = 'data-sd="me" data-sdym="' + S.mym + '"';
    return GR.sum4([{ n: '지출', v: W(sp), i: 'card', c: 'var(--s-me)', attrs: sdA }, { n: '수입', v: W(inc), i: 'in', c: 'var(--u-ok,#3C7A5A)', attrs: sdA },
      { n: '기록', v: rows.length + '건', i: 'note', c: 'var(--s-plan)', attrs: sdA }, { n: '고정비', v: W(fixedSum(S.mym)), i: 'cal', c: 'var(--s-store)', attrs: 'data-mgo="fixed"' }]);
  }
  /* 분류별 지출(2026-11-28 대표 디자인 메모 「이것도 더 시각화」): 이 달 지출을 분류 색 막대 하나로 + 분류 칩(색 점 · 비중 % · 금액). 칩을 누르면 그 분류 줄만 보임(S.bcat), 다시 누르면 전체 */
  function catCard(rows) {
    var by = {}, tot = 0; rows.forEach(function (r) { if (r.kind !== 'expense' || NOSPEND[r.category]) return; var a = +r.amount || 0; by[r.category] = (by[r.category] || 0) + a; tot += a; });
    var ks = Object.keys(by).sort(function (a, b) { return by[b] - by[a]; }); if (!tot) return '';
    var pc = function (k) { return Math.max(1, Math.round(by[k] / tot * 100)); };
    return '<div class="card bk-cat" data-ds-new="2026-11-28" style="gap:12px"><div class="row"><b style="font-size:15px">분류별 지출</b>' + (S.bcat ? '<button type="button" class="pill" data-bcat="">전체 보기</button>' : '<span class="sub">' + ks.length + '개 분류 · 누르면 골라 보기</span>') + '</div>'
      + '<span class="bk-cbar" aria-hidden="true">' + ks.map(function (k) { return '<i style="flex:' + by[k] + ';background:' + badgeCol(k) + (S.bcat && S.bcat !== k ? ';opacity:.25' : '') + '"></i>'; }).join('') + '</span>'
      + '<div class="bk-cchips">' + ks.map(function (k) { var on = S.bcat === k;
          return '<button type="button" class="bk-cc' + (on ? ' on' : '') + '" data-bcat="' + esc(k) + '" aria-pressed="' + on + '" style="--c:' + badgeCol(k) + '"><i aria-hidden="true"></i><span>' + esc(CATN[k] || k) + '</span><b>' + pc(k) + '%</b><small>' + W(by[k]) + '</small></button>'; }).join('') + '</div></div>';
  }
  function mBody(tab) {
    var body = '';
    if (tab === 'book') {
      var rows = X.book.filter(function (r) { return inYM(r.date, S.mym); }).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : (a.createdAt < b.createdAt ? 1 : -1); });
      var sp = mySpend(S.mym), inc = myIncome(S.mym), allRows = rows;
      if (S.bcat) { rows = rows.filter(function (r) { return r.category === S.bcat; }); if (!rows.length) { S.bcat = ''; rows = allRows; } }
      var dmax = 0, dsum = {}; rows.forEach(function (r) { if (r.kind === 'expense') { dsum[r.date] = (dsum[r.date] || 0) + (+r.amount || 0); if (dsum[r.date] > dmax) dmax = dsum[r.date]; } });
      body = monthNav() + (window.GR ? bookSum4(sp, inc, rows) : '<div class="grid2"><div class="card" style="gap:2px"><span class="sub">지출 (고정비 포함)</span><b class="mid">' + W(sp) + '</b>' + (mySaving(S.mym) ? '<span class="sub">저축 ' + W(mySaving(S.mym)) + '은 제외하고 계산</span>' : '') + '</div><div class="card" style="gap:2px"><span class="sub">수입' + (fixIncSum(S.mym) ? ' (고정 수입 포함)' : '') + '</span><b class="mid pos">' + W(inc) + '</b></div></div>') + fixIncCard()
        + dayBars(S.mym) + catCard(allRows)
        + (function () {
            /* 선택 · 일괄 변경(2026-11-22 대표 지시 「이미 기록해 둔 사람을 위해 — 선택 › 일괄 변경 › 결제 수단」). 이용자가 고른 줄만, 「바꾸기」를 눌렀을 때만 저장 */
            var on = !!S.bsel, n = on ? Object.keys(S.bsel).length : 0;
            return '<div class="row"><b style="font-size:15px">' + (on ? n + '줄 선택' : (S.bcat ? esc(CATN[S.bcat] || S.bcat) + ' ' : '') + rows.length + '줄')+ '</b><span style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end">'
              + (on ? '<button type="button" class="pill" data-bselx="1">취소</button><button type="button" class="pill" data-bselall="1">이 달 모두</button><button type="button" class="pill" data-bbulk="1"' + (n ? '' : ' disabled style="opacity:.45"') + '>일괄 변경</button>'
                    : (rows.length ? '<button type="button" class="pill" data-bselon="1" data-ds-new="2026-11-22">선택</button>' : '') + '<button type="button" class="pill" data-form="book:expense">+ 지출</button><button type="button" class="pill" data-form="book:income">+ 수입</button>') + '</span></div>'
              + (on ? '<span class="sub">줄을 고른 뒤 「일괄 변경」에서 결제 수단 · 분류를 한꺼번에 바꿀 수 있습니다.</span>' : '');
          })()
        + (rows.length ? (function () {
            var days = [], by = {}; rows.forEach(function (r) { if (!by[r.date]) { by[r.date] = []; days.push(r.date); } by[r.date].push(r); });
            return days.map(function (d) {
              var rs = by[d], out = 0, inn = 0; rs.forEach(function (r) { if (r.kind === 'income') inn += +r.amount || 0; else out += +r.amount || 0; });
              var wd = '일월화수목금토'.charAt(new Date(d + 'T12:00:00').getDay());
              return '<div class="dayh" data-dayh="' + esc(d) + '"><b>' + dLabel(d) + ' <span>' + wd + '</span></b><span class="sub">' + (out ? W(out) : '') + (inn ? (out ? ' · ' : '') + '<span class="pos">+' + W(inn) + '</span>' : '') + '</span></div>'
                + (out && dmax ? '<span class="bk-dbar" aria-hidden="true"><i style="width:' + Math.max(3, Math.round(out / dmax * 100)) + '%"></i></span>' : '') + '<div class="list">'
                + rs.map(function (r) { var inc2 = r.kind === 'income';
                  if (S.bsel) { var yy = !!S.bsel[r.id]; return editBtn('aria-pressed="' + yy + '" data-bsel', r.id, esc(r.memo || CATN[r.category] || '기록'), esc(CATN[r.category] || r.category) + (r.pay ? ' · ' + esc(payLabel(r.pay, r.cardKind)) : ' · 결제 수단 없음'), '<b class="' + (inc2 ? 'pos' : '') + '" style="flex:none">' + (inc2 ? '+' : '') + W(r.amount) + '</b>', '<span class="bdg" aria-hidden="true" style="' + (yy ? 'background:var(--u-ink);color:var(--u-on)' : 'background:none;border:2px solid var(--u-hair2)') + '">' + (yy ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg>' : '') + '</span>'); }
                  return noteWrap(noteBtn('book', UID, null, r.id, r.memo || CATN[r.category]), editBtn('data-ebook', r.id, esc(r.memo || CATN[r.category] || '기록'), esc(CATN[r.category] || r.category) + (r.pay ? ' · ' + esc(r.payFrom || payLabel(r.pay, r.cardKind)) : '') + (r.link ? ' · 내 사업에서' : ''), '<b class="' + (inc2 ? 'pos' : '') + '" style="flex:none">' + (inc2 ? '+' : '') + W(r.amount) + '</b>', badge(CATN[r.category] || r.category, r.category))); }).join('') + '</div>';
            }).join('');
          })() : (ipPend(S.mym).length ? '' : empty('이 달의 기록이 없습니다', ''))) + ipPendHtml(S.mym);
    } else if (tab === 'fixed') {
      var fx = X.assets.filter(function (a) { return isFixed(a) && held(a); }), y = NOW.getFullYear(), m = NOW.getMonth() + 1;
      var fon = !!S.fxsel, fn0 = fon ? Object.keys(S.fxsel).length : 0;
      body = '<div class="row"><b style="font-size:15px">' + (fon ? fn0 + '개 선택' : '고정 지출 ' + fx.length + '건') + '</b><span style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end">'
        + (fon ? '<button type="button" class="pill" data-fxselx="1">취소</button><button type="button" class="pill" data-mvopen="fixed"' + (fn0 ? '' : ' disabled style="opacity:.45"') + '>공간으로 이전</button><button type="button" class="pill" data-fxseldel="1"' + (fn0 ? '' : ' disabled') + ' style="color:var(--u-err);border-color:var(--u-err)' + (fn0 ? '' : ';opacity:.45') + '">삭제' + (fn0 ? ' ' + fn0 + '개' : '') + '</button>'
          : (fx.length ? '<button type="button" class="pill" data-fxselon="1" data-ds-new="2026-11-22">선택</button>' : '') + '<button type="button" class="pill" data-newfixed="fixedcost">+ 고정비</button>') + '</span></div>'
        + (fon ? '<span class="sub">줄을 골라 「공간으로 이전」(가족 · 모임 · 사업 지출로) 또는 「삭제」를 누릅니다. 끝난 고정비는 삭제보다 줄을 열어 「종료」하면 기록이 남습니다.</span>' : (S.sp === 'me' ? fxHintCard() : ''))
        + (fx.length ? fixedBoard(fx, y, m) : empty('등록한 고정비가 없습니다', '통신비 · 관리비 · 구독 · 보험료 · 대출처럼 매달 나가는 금액을 등록하면 이번 달 지출에 함께 들어갑니다.'))
        + '<span class="sub">종료된 고정비는 수정에서 「종료」를 선택하면 합계에서 제외되고 기록은 남습니다.</span>';
    } else if (tab === 'asset') {
      var as = X.assets.filter(function (a) { return !isFixed(a); }).sort(function (a, b) { return held(b) - held(a); }), h = holdings();
      body = (SLIM && !(h.cash + h.invest) ? '<div class="card" style="gap:2px"><span class="sub">물건 ' + h.things + '개 · 구매 가격</span><b class="mid">' + W(h.thingsCost) + '</b></div>'
        : '<div class="grid2"><div class="card" style="gap:2px"><span class="sub">현금 · 예금 · 투자</span><b class="mid">' + W(h.cash + h.invest) + '</b></div><div class="card" style="gap:2px"><span class="sub">물건 ' + h.things + '개 · 구매 가격</span><b class="mid">' + W(h.thingsCost) + '</b></div></div>')
        + (function () {
            /* 선택 · 삭제(2026-11-19 대표 지시): 「선택」을 누르면 줄마다 동그라미가 생기고, 고른 줄을 한꺼번에 삭제합니다. 삭제는 「삭제」를 두 번 눌렀을 때만 */
            var on = !!S.asel, n = on ? Object.keys(S.asel).length : 0;
            var catK = function (a) { return a.category === 'clothing' ? 'fashion' : (a.category || 'other'); };
            var catN = function (a) { return nameIn(ASSET_CATS, catK(a)); };
            /* 분류별로 골라 보기(2026-11-19 대표 지시): 가진 분류만 칩으로, 개수와 함께 */
            /* 공간별로 보기(2026-11-20): 물건마다 「어느 공간 것」인지(ledgerSpace) — 비어 있으면 「나」 */
            var spOf = function (a) { var sp0 = a.ledgerSpace && spById(a.ledgerSpace); return sp0 ? sp0.id : ((firstSp('me') || {}).id || 'me'); };
            var spc = {}; as.forEach(function (a) { var k = spOf(a); spc[k] = (spc[k] || 0) + 1; });
            if (S.aspf && !spc[S.aspf]) S.aspf = '';
            var spChips = Object.keys(spc).length > 1 ? '<div class="chips" role="group" aria-label="공간"><button type="button" data-aspf=""' + (S.aspf ? '' : ' class="on"') + '>모든 공간 ' + as.length + '</button>' + spaces().filter(function (x) { return spc[x.id]; }).map(function (x) { return '<button type="button" data-aspf="' + esc(x.id) + '"' + (S.aspf === x.id ? ' class="on"' : '') + '>' + esc(x.name) + ' ' + spc[x.id] + '</button>'; }).join('') + '</div>' : '';
            if (S.aspf) as = as.filter(function (a) { return spOf(a) === S.aspf; });
            var cnt = {}, all = as; all.forEach(function (a) { var k = catK(a); cnt[k] = (cnt[k] || 0) + 1; });
            var cks = ASSET_CATS.map(function (c) { return c[0]; }).filter(function (k) { return cnt[k]; }); Object.keys(cnt).forEach(function (k) { if (cks.indexOf(k) < 0) cks.push(k); });
            if (S.acat && !cnt[S.acat]) S.acat = '';
            if (S.acat) as = all.filter(function (a) { return catK(a) === S.acat; });
            var chips = cks.length > 1 ? '<div class="chips"><button type="button" data-acat=""' + (S.acat ? '' : ' class="on"') + '>전체 ' + all.length + '</button>' + cks.map(function (k) { return '<button type="button" data-acat="' + esc(k) + '"' + (S.acat === k ? ' class="on"' : '') + '>' + esc(nameIn(ASSET_CATS, k) || '기타') + ' ' + cnt[k] + '</button>'; }).join('') + '</div>' : '';
            var ck = function (y) { return '<span class="bdg" aria-hidden="true" style="' + (y ? 'background:var(--u-ink);color:var(--u-on)' : 'background:none;border:2px solid var(--u-hair2)') + '">' + (y ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg>' : '') + '</span>'; };
            return spChips + chips + '<div class="row"><b style="font-size:15px">' + (on ? n + '개 선택' : (S.acat ? esc(nameIn(ASSET_CATS, S.acat) || '기타') + ' ' : '자산 ') + as.length + '개') + '</b><span style="display:flex;gap:6px">'
              + (on ? '<button type="button" class="pill" data-aselx="1">취소</button><button type="button" class="pill" data-mvopen="asset"' + (n ? '' : ' disabled style="opacity:.45"') + '>공간으로 이전</button><button type="button" class="pill" data-aseldel="1"' + (n ? '' : ' disabled') + ' style="color:var(--u-err);border-color:var(--u-err)' + (n ? '' : ';opacity:.45') + '">삭제' + (n ? ' ' + n + '개' : '') + '</button>'
                    : (as.length ? '<button type="button" class="pill" data-aselon="1">선택</button>' : '') + '<button type="button" class="pill" data-newasset="1">+ 자산</button>') + '</span></div>'
              + (on ? '<span class="sub">줄을 골라 「공간으로 이전」(가족 · 모임 · 사업 물건으로) 또는 「삭제」를 누릅니다. 삭제하면 되돌릴 수 없습니다. 팔았거나 정리한 물건은 삭제하지 말고 상태를 바꾸면 기록이 남습니다.</span>' : '')
              + (as.length ? (function () {
                  /* 물건 목록 정리(2026-11-20 대표 「내 물건 리스트가 제대로 보이게」): 돈(현금 · 예금 · 투자) · 쓰는 물건 · 정리한 물건으로 나누고, 고른 순서(최근 구매 · 가격 · 이름)로 줄 세움 */
                  var srt = S.asort || 'date', vOf = function (a) { return a.category === 'investment' && a.marketValue != null ? +a.marketValue : +a.purchasePrice || 0; };
                  var cmp = srt === 'amt' ? function (x, y) { return vOf(y) - vOf(x); } : srt === 'name' ? function (x, y) { return String(x.name || '').localeCompare(String(y.name || ''), 'ko'); } : function (x, y) { var dx = x.purchaseDate || '', dy = y.purchaseDate || ''; return dx < dy ? 1 : dx > dy ? -1 : String(y.createdAt || '').localeCompare(String(x.createdAt || '')); };
                  var isMoney = function (a) { return a.category === 'cash' || a.category === 'investment'; };
                  var G = [['돈 · 현금 · 예금 · 투자', as.filter(function (a) { return isMoney(a) && held(a); })], ['쓰는 물건', as.filter(function (a) { return !isMoney(a) && held(a); })], ['정리한 물건 · 판매 · 폐기 · 증여', as.filter(function (a) { return !held(a); })]];
                  var row1 = function (a) { var v = vOf(a), y = on && S.asel[a.id], spn = a.ledgerSpace && spById(a.ledgerSpace) ? spById(a.ledgerSpace).name : '';
                    return editBtn(on ? 'aria-pressed="' + !!y + '" data-asel' : 'data-vasset', a.id, esc(a.name) + (held(a) ? '' : ' <span class="sub">(' + esc(nameIn(STATUS, a.status) || '처분 완료') + ')</span>'), esc(catN(a)) + (a.purchaseDate ? ' · ' + esc(a.purchaseDate.replace(/-/g, '.')) : '') + (spn ? ' · ' + esc(spn) : ''), '<b style="flex:none">' + (v ? W(v) : '-') + '</b>', on ? ck(y) : badge(catN(a) || '기타', a.category)); };
                  return '<div class="chips" role="group" aria-label="줄 세우기">' + [['date', '최근 구매순'], ['amt', '가격 큰 순'], ['name', '이름순']].map(function (o) { return '<button type="button" data-asort="' + o[0] + '"' + (srt === o[0] ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + '>' + o[1] + '</button>'; }).join('') + '</div>'
                    + G.filter(function (g) { return g[1].length; }).map(function (g) { var sum = g[1].reduce(function (t, a) { return t + vOf(a); }, 0);
                        return '<div class="dayh"><b>' + g[0] + ' <span>' + g[1].length + '개</span></b><span class="sub">' + W(sum) + '</span></div><div class="list">' + g[1].slice().sort(cmp).map(row1).join('') + '</div>'; }).join('');
                })()
                : (SLIM ? empty('등록한 물건이 없습니다', '유모차 · 가전처럼 오래 쓰는 물건을 등록하면 「나」 화면에 모입니다.') : empty('등록한 자산이 없습니다', '통장 · 투자 · 보유 물건을 등록하면 「나」 화면에 모입니다.')));
          })();
    } else if (tab === 'people' && S.sp === 'fam') {
      body = famMemCard(curSpace());
    } else if (tab === 'people') {
      var mine = X.house.members, joined = X.house.joined, on = {}; (X.shares || []).forEach(function (id) { on[id] = 1; });
      body = '<div class="card" style="gap:0"><div class="row" style="padding-bottom:8px"><b style="font-size:16px">연결한 사람 · 예전 방식</b></div><span class="sub" style="padding-bottom:8px">공간이 생기기 전에 연결한 사람입니다. 새로 함께 쓰려면 가족 · 모임 공간에서 초대하시길 바랍니다.</span>'
        + '<div class="row" style="border-top:1px solid var(--u-hair);padding:10px 0;gap:12px">' + memAv(initial()) + '<span style="flex:1;display:flex;flex-direction:column;min-width:0"><b>' + esc(ME.name || '나') + '</b><span class="sub" style="overflow-wrap:anywhere">' + esc(ME.email) + '</span></span></div>'
        + mine.map(function (p) { return '<div class="row" style="border-top:1px solid var(--u-hair);padding:10px 0;gap:12px">' + memAv(nameOfEmail(p.email).charAt(0).toUpperCase()) + '<span style="flex:1;display:flex;flex-direction:column;min-width:0"><b>' + esc(nameOfEmail(p.email)) + '</b><span class="sub" style="overflow-wrap:anywhere">' + esc(p.email) + ' · 내가 초대함</span><label class="ck" style="font-size:14px;min-height:40px"><input type="checkbox" data-share="' + esc(p.member_id) + '"' + (on[p.member_id] ? ' checked' : '') + '> 내 가계부 보여 주기</label></span></div>'; }).join('')
        + joined.map(function (p) { var sh = X.shared.some(function (o) { return o.id === p.owner_id; }); return '<div class="row" style="border-top:1px solid var(--u-hair);padding:10px 0;gap:12px">' + memAv(nameOfEmail(p.email).charAt(0).toUpperCase()) + '<span style="flex:1;display:flex;flex-direction:column;min-width:0"><b>' + esc(nameOfEmail(p.email)) + '</b><span class="sub" style="overflow-wrap:anywhere">' + esc(p.email) + ' · 나를 초대함</span></span><span class="chip" style="background:var(--u-hair);color:var(--u-ink2)">' + (sh ? '가계부를 보여 줌' : '가계부 안 보여 줌') + '</span></div>'; }).join('')
        + (mine.length + joined.length ? '' : '<span class="sub" style="padding:8px 0">아직 함께 쓰는 사람이 없습니다.</span>') + '</div>'
        + '<div class="note"><span>가계부는 각자 「내 가계부 보여 주기」를 켠 사람의 것만 보이고, 남의 가계부는 보기만 합니다. 언제든 끌 수 있습니다.</span></div>';
    } else if (tab === 'give') {
      var gs = X.env.filter(function (r) { return inYM(r.event_date, S.mym); });
      /* 2026-11-22 대표 지적 「가족 공간 B 것인데 왜 가족 공간 A에도 보여?」: 주고받은 돈은 내 개인 기록이라, 가족 · 사업 공간에서는 이 공간에 공유한 것(「[종류] 이름」 줄이 이 공간 가계부에 있는 것)만 보입니다 */
      var spOnly = S.sp === 'fam' || S.sp === 'store';
      if (spOnly) gs = gs.filter(function (r) { var g = gType(r), tag = '[' + (g === '경조사' ? eKindName(r) : g) + '] ' + String(r.person || '').trim();
        return (X.biz || []).some(function (e) { return e.created_by === UID && String(e.memo || '').trim() === tag && e.entry_date === r.event_date; }); });
      body = monthNav() + '<div class="row"><b style="font-size:15px">' + gs.length + '건</b><button type="button" class="pill" data-addgive="1">+ 기록</button></div>'
        + (spOnly ? '<span class="sub">이 공간에 공유한 주고받은 돈만 보입니다. 모든 기록은 「나」에서 볼 수 있습니다.</span>' : '')
        + (gs.length ? giveSplit(gs) + dayGroups(gs.slice().sort(function (x, y) { return x.event_date < y.event_date ? 1 : x.event_date > y.event_date ? -1 : 0; }), 'event_date', giveRowBtn, giveSum) : empty('이 달의 기록이 없습니다', ''));
    } else if (tab === 'biz') {
      var FM = S.sp === 'fam', fsp = FM ? curSpace() : null;
      if (FM && fsp && !fsp.led) return famStartCard(fsp);
      if (FM && fsp && fsp.led !== X.pid) return '<div class="card" style="padding:20px">' + (window.DS_LOADER ? DS_LOADER.lines(3) : '<span class="sub">불러오는 중입니다</span>') + '</div>';
      if (!X.pid) return noBiz();
      var es = X.biz.filter(function (e) { return inYM(e.entry_date, S.mym); }).sort(function (a, b) { return a.entry_date < b.entry_date ? 1 : -1; });
      var L1 = '수입', L2 = '지출', c2 = FM ? 'var(--s-fam)' : 'var(--s-store)';
      body = monthNav() + '<div class="grid2"><div class="card" style="gap:2px"><span class="sub">' + L1 + '</span><b class="mid">' + W(bizRev(S.mym)) + '</b></div><div class="card" style="gap:2px"><span class="sub">' + L2 + '</span><b class="mid">' + W(bizCost(S.mym)) + '</b></div></div>'
        + splitBar(bizRev(S.mym), bizCost(S.mym), L1, L2, 'var(--u-ok)', c2)
        + '<div class="row"><b style="font-size:15px">' + es.length + '건</b>' + (FM ? '<span style="display:flex;gap:6px"><button type="button" class="pill" data-famrec="expense">+ 지출</button><button type="button" class="pill" data-famrec="revenue">+ 수입</button></span>' : '<button type="button" class="pill" data-form="biz">+ 기록</button>') + '</div>'
        + (es.length ? (function () {
            var catOf = function (e) { return X.cats.filter(function (x) { return x.id === e.category_id; })[0] || {}; }, KN = { revenue: '수입', cogs: '지출', expense: '지출' };
            return dayGroups(es, 'entry_date', function (e) { var c = catOf(e), rv = c.kind === 'revenue';
              return noteWrap(noteBtn('biz', null, X.pid, e.id, e.memo || c.name), editBtn('data-ebiz', e.id, esc(e.memo || c.name || '분류 없음'), (e.memo ? esc(c.name || '분류 없음') + (KN[c.kind] ? ' · ' : '') : '') + (KN[c.kind] || (e.memo ? '' : '분류 없음')), '<b class="' + (rv ? 'pos' : '') + '" style="flex:none">' + (rv ? '+' : '') + W(e.amount) + '</b>', badge(c.name || '분류', c.id || 'x')));
            }, function (rs) { var o = 0, i = 0; rs.forEach(function (e) { if (catOf(e).kind === 'revenue') i += +e.amount || 0; else o += +e.amount || 0; }); return inOut(o, i); });
          })() : empty('이 달의 기록이 없습니다', '')) + (S.mym < monthStart(YM, 5).slice(0, 7) ? '<span class="sub">최근 6개월 기록만 불러옵니다.</span>' : '');
    } else if (tab === 'cats') {
      if (!X.pid) return noBiz();
      var KN = { revenue: '수입', cogs: '기타 지출', expense: '지출' };   /* 사업 공간을 걷어내 매출 · 원가라는 말을 쓰지 않음(2026-11-29 대표) — 「기타 지출」 묶음은 분류가 있을 때만 */
      body = '<div class="row"><b style="font-size:15px">분류 ' + X.cats.filter(function (c) { return !c.archived; }).length + '개</b><button type="button" class="pill" data-newcat="1">+ 분류</button></div>'
        + ['revenue', 'cogs', 'expense'].map(function (k) { var cs = X.cats.filter(function (c) { return c.kind === k && !c.archived; }); if (k === 'cogs' && !cs.length) return ''; return '<div class="card" style="gap:6px"><b style="font-size:15px">' + KN[k] + '</b>' + (cs.length ? cs.map(function (c) { return '<span style="font-size:14.5px;border-top:1px solid var(--u-hair);padding-top:6px">' + esc(c.name) + '</span>'; }).join('') : '<span class="sub">없음</span>') + '</div>'; }).join('');
    } else if (tab === 'staff') {
      if (!X.pid) return noBiz();
      body = (bizProfs().length > 1 ? '<div class="fld"><label for="pidSel">사업장</label><select id="pidSel" class="sel">' + bizProfs().map(function (p) { return '<option value="' + p.id + '"' + (p.id === X.pid ? ' selected' : '') + '>' + esc(p.name) + '</option>'; }).join('') + '</select></div>' : '')
        + '<div class="card" style="gap:0"><div class="row" style="padding-bottom:8px"><b style="font-size:16px">함께 쓰는 사람</b>' + (((X.profiles.filter(function (p) { return p.id === X.pid; })[0] || {}).user_id === UID) ? '<button type="button" class="pill" data-addmem="store" data-ds-new="2026-11-20">+ 추가하기</button>' : '') + '</div>' + (((X.profiles.filter(function (p) { return p.id === X.pid; })[0] || {}).user_id === UID) ? pendRows() : '') + (X.bizMem.length ? X.bizMem.map(function (m) { var pm = m.perms || {}, n = Object.keys(pm).filter(function (x) { return pm[x]; }).length; return '<div class="row" style="border-top:1px solid var(--u-hair);padding:10px 0;gap:12px">' + memAv((m.display_name || '멤').charAt(0)) + '<b style="flex:1">' + esc(m.display_name || '멤버') + '</b><span class="chip" style="background:var(--u-hair);color:var(--u-ink2)">' + (m.user_id === UID ? '나' : n ? '메뉴 ' + n + '개' : '보기만') + '</span></div>'; }).join('') : '<span class="sub">나 혼자 쓰는 사업장입니다.</span>') + '</div>';
    }
    return body;
  }
  function noBiz() { if (!ACC.business) return empty('매출 · 손익은 전용 코드가 있는 계정에서 쓸 수 있습니다', '사업을 하고 계시면 문의해 주시길 바랍니다.', '<a class="btn" href="/consulting.html" style="margin-top:6px;text-decoration:none;display:inline-flex;align-items:center;justify-content:center">문의하기</a>');
    return empty('사업장이 없습니다', '사업장을 만들면 매출과 비용을 기록할 수 있습니다.', '<button type="button" class="btn" data-newbiz="1" style="margin-top:6px">사업장 만들기</button>'); }

  /* ---------- 수정 창 ---------- */
  var DEL = function (kind) { return '<div class="shrow"><button type="button" class="shact del" data-del="' + kind + '"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/></svg><span>' + (kind === 'plan' ? '계획 삭제 (할 일 · 지출 포함)' : '삭제') + '</span></button></div>'; };
  var sel = function (id, arr, cur) { return '<select id="' + id + '" class="sel">' + arr.map(function (c) { return '<option value="' + c[0] + '"' + (c[0] === cur ? ' selected' : '') + '>' + c[1] + '</option>'; }).join('') + '</select>'; };
  /* 금액 칸이면(날짜 · 개월 · 연수 칸이 아니면) 천 단위 쉼표를 붙입니다 — 읽을 때는 numv 가 숫자만 남깁니다 */
  var NOCM = { fDay: 1, fLife: 1, fTerm: 1, rCycle: 1 };
  var numIn = function (id, v, ph) { var cm = !NOCM[id], n = (v != null && v !== '') ? Math.round(v) : ''; return '<input id="' + id + '" type="text" inputmode="numeric" autocomplete="off"' + (cm ? ' data-cm="1"' : '') + ' placeholder="' + (ph || '') + '" value="' + (cm && n !== '' ? commaStr(n) : n) + '">'; };
  function editBook(id) {
    var r = X.book.filter(function (x) { return x.id === id; })[0]; if (!r) return;
    var cats = r.kind === 'income' ? incPick(r.category) : EXP; S.edit = id; S.editRow = r;
    openSheet('<span class="grip"></span><div class="sh-h"><b>' + (r.kind === 'income' ? '수입' : '지출') + ' 수정</b>' + XB + '</div>'
      + F('fAmt', '금액', numIn('fAmt', r.amount)) + '<div class="grid2">' + F('fDate', '날짜', '<input id="fDate" type="date" value="' + esc(r.date) + '">') + F('fCat', '분류', sel('fCat', cats, r.category)) + '</div>'
      + F('fMemo', '메모', '<input id="fMemo" type="text" maxlength="80" autocomplete="off" value="' + esc(r.memo || '') + '">')
      + (r.kind === 'income' ? supNote('bk', r.category) : (window.DS_WHO ? DS_WHO.chips(DS_WHO.get(r.id), true) : ''))
      + payFields(r.kind, r)
      + (function () { var ls = planLinked(r.id); if (!ls.length) return ''; var pn = ls.map(function (i) { var p = X.proj.filter(function (x) { return x.id === i.proj_id; })[0]; return p ? p.title : ''; }).filter(Boolean); return '<div class="note"><span>계획 「' + esc(pn.join(' · ')) + '」에 불러온 지출입니다. 고치면 계획에도 함께 바뀌고, 삭제하면 계획에서도 빠집니다.</span></div>'; })()
      + '<button type="button" class="btn" data-upd="book">저장</button>' + (spaces().some(function (x) { return ledOf(x); }) ? '<div class="shrow"><button type="button" class="shact" data-shareone="' + esc(r.id) + '"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="7" cy="12" r="2.5"/><circle cx="17" cy="6" r="2.5"/><circle cx="17" cy="18" r="2.5"/><path d="M9.2 10.8l5.6-3.4M9.2 13.2l5.6 3.4"/></svg><span>가족 · 모임 · 사업 공간에 공유</span><i aria-hidden="true">›</i></button></div>' : '') + (r.kind === 'expense' ? '<div class="shrow"><button type="button" class="shact" data-toasset="1"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8l8-4 8 4-8 4z"/><path d="M4 8v8l8 4 8-4V8M12 12v8"/></svg><span>이 지출을 물건으로 남기기</span><i aria-hidden="true">›</i></button></div>' : '') + (spaces().some(function (x) { return !x.all && ledOf(x); }) ? mvBtn('book:' + r.id) : '') + DEL('book'));
  }
