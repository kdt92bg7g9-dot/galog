  /* ---------- 화면 ---------- */
  function vAll() {
    /* 공간마다 따로 쓰는 가계부(2026-11-20): 나 + 가족 공간 가계부들의 지출 + 사업 공간 가계부들의 비용. 공유해 올린 내 기록은 「나」와 공간에 같이 있으므로 공간 쪽에서 빼고 셉니다(중복 제외) */
    var pc = function (p) { if (p.id === X.pid) return isFamP(p) ? X.biz.reduce(function (t, e) { var c = X.cats.filter(function (x) { return x.id === e.category_id; })[0]; return t + (inYM(e.entry_date) && c && c.kind !== 'revenue' && !(e.source_ref && e.created_by === UID) ? +e.amount || 0 : 0); }, 0) : bizCost(); return X.bizCostBy[p.id] || 0; };
    var me = mySpend(), fo = 0, st = 0; X.profiles.forEach(function (p) { if (isFamP(p)) fo += pc(p); else st += pc(p); });
    spaces().forEach(function (x) { if (x.kind === 'fam') fo += fixedSum(YM, x.id); else if (x.kind === 'store') st += fixedSum(YM, x.id); });   /* 공간으로 옮긴 고정비 */
    if (SLIM) st = 0;   /* 사업 공간은 화면에서 뺌(가계부 정리) */
    var tot = me + fo + st;
    /* 공간마다 한 장(공간이 여럿이면 그만큼 — 2026-11-19) */
    var rows = spaces().filter(function (sp) { return !SLIM || sp.kind !== 'store'; }).map(function (sp) { var v = spSpend(sp);
      return [sp.kind, v, sp.kind === 'me' ? '내 가계부 ' + X.book.filter(function (r) { return inYM(r.date); }).length + '줄' + (fixedSum() ? ' · 고정비 ' + W(fixedSum()) + ' 포함' : '')
        : sp.kind === 'fam' ? (sp.led ? '이 공간 가계부의 이번 달 지출' : '아직 이 공간 가계부를 만들지 않았습니다')
        : (sp.biz || X.pid) ? ((sp.biz && sp.biz !== X.pid) ? '사업 비용' : '매출 ' + W(bizRev()) + ' · 사업 비용') : '연결된 사업장이 없습니다', sp]; });
    var mx = Math.max.apply(null, rows.map(function (r) { return r[1]; }).concat([1]));
    /* 2026-11-25 대표 「파이 그래프를 누르면 상세가 뜨게 — 겹치는 내용」: 공간별 예산 카드는 그래프를 누르면 창으로(대시보드에서는 뺌) */
    window.__allbHtml = function () { return allbHtml(rows, mx); };
    /* 2026-11-29 대표 「이 디자인도 저 디자인이랑 통일」: 「나」의 이번 달 지출 카드와 같은 모양 — 큰 숫자 · 나눔 막대 · 아래 칸(나 · 가족 · 예산) */
    var fgN = famGroupName() === '가족' ? '가족' : famGroupName();
    var aParts = [['나', me, 'var(--s-me)'], [fgN, fo, 'var(--s-fam)']].concat(SLIM ? [] : [['사업', st, 'var(--s-store)']]).filter(function (x) { return x[1] > 0; });
    var aCells = [['나', W(me), ' data-sp="me"']].concat(spaces().some(function (y) { return y.kind === 'fam'; }) ? [[fgN, W(fo), ' data-sp="fam"']] : []).concat([['예산', '보기 ›', ' data-allbud="1"']]);
    return heroCard({ label: mLabel(YM) + ' 전체 지출', total: tot, sub: '나 · ' + famGroupName() + (SLIM ? '' : ' · 사업') + ' 합계 (중복 제외)', parts: aParts, cells: aCells, open: ' data-allbud="1"', aria: '공간별 이번 달 · 예산 보기' })
      + (fo || st ? '' : '<span class="sub">가족 · 모임' + (SLIM ? '' : ' · 사업') + ' 공간에 「내 가계부에서 공유」한 기록은 「나」에 들어 있어 두 번 세지 않습니다.</span>')
      + upcoming() + errNote(['book', 'shared', 'biz', 'env', 'proj', 'cal']);
  }
  function allbHtml(rows, mx) {
    return '<div class="allb" style="display:flex;flex-direction:column;gap:0">'
      + rows.map(function (r, i) { var c = SP[r[0]], sp = r[3], bd = X.bud[sp.id] || 0, pc = bd ? Math.round(r[1] / bd * 100) : 0, over = bd && r[1] > bd, lk = lookOf(r[0], sp.id);
        return '<div class="allb-r"' + (i ? ' style="border-top:1px solid var(--u-hair)"' : '') + '>'
          + '<button type="button" class="allb-go" data-sp="' + r[0] + '" data-spid="' + esc(sp.id) + '" aria-label="' + esc(sp.name) + ' 공간 열기">'
          + ((lk.photo || lk.icon) ? avatar(r[0], 28, sp.id) : '<span class="spm" style="background:' + c.s + ';color:' + c.c + '">' + spAbbr(r[0]) + '</span>')
          + '<span class="allb-n">' + esc(sp.name) + '</span><b class="allb-v">' + W(r[1]) + '</b></button>'
          + '<div class="bar"' + (bd ? ' role="img" aria-label="예산의 ' + pc + '퍼센트 사용"' : '') + '><i style="width:' + (bd ? Math.min(100, pc) : PCT(r[1], mx)) + '%;background:' + (over ? 'var(--u-err)' : c.c) + ';animation-delay:' + (i * 0.1) + 's"></i></div>'
          + '<div class="allb-s"><span class="' + (over ? 'neg' : 'sub') + '">' + (bd ? pc + '% 사용 · ' + (over ? W(r[1] - bd) + ' 초과' : W(bd - r[1]) + ' 남음') : '예산 없음') + '</span>'
          + '<button type="button" class="lnk" data-spbud="' + esc(sp.id) + '">' + (bd ? '예산 수정' : '+ 예산') + '</button></div></div>'; }).join('') + '</div>';
  }
  /* 전체 공간의 최근 내 기록 — 기존 가계부 목록·수정 동작(entryRow)을 그대로 씁니다. */
  function allRecentCard() {
    var recent = recentSort(X.book, 'date', 4);
    if (!recent.length) return '';
    return '<div class="card all-recent" data-no-fold><div class="row"><b style="font-size:16px">최근 기록</b><button type="button" class="lnk" data-mgo="book">더 보기 ›</button></div>'
      + recent.map(function (r) { return entryRow(r); }).join('') + '</div>';
  }
  /* 이번 달 육아비(2026-11-20 대표 지시 「가계부 · 캘린더 · 계획이 서로 이어져야」): 분류 「육아」 지출이 있는 달에만 보입니다. 누르면 태아 · 영유아 화면으로 */
  function babyCard(v) {
    if (!v) return '';
    var pm = (function () { var d = new Date(YM + '-15T12:00:00'); d.setMonth(d.getMonth() - 1); var k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); return X.book.reduce(function (s, r) { return s + (r.kind === 'expense' && r.category === 'baby' && String(r.date || '').slice(0, 7) === k ? +r.amount || 0 : 0); }, 0); })();
    return '<a class="card link" href="/baby/" data-care-direct="1" data-ds-new="2026-11-20" style="text-decoration:none;color:inherit;flex-direction:row;align-items:center;gap:12px"><i class="dot" style="background:var(--u-acc)"></i><span style="flex:1;display:flex;flex-direction:column"><span class="k">' + mLabel(YM) + ' 육아비</span><b style="font-size:20px">' + W(v) + '</b><span class="sub">' + (pm ? '지난달 ' + W(pm) : '분류 「육아」 지출의 합계입니다') + ' · 태아 · 영유아 기록 열기</span></span><span aria-hidden="true" style="color:var(--u-mid)">›</span></a>';
  }
  /* 대시보드 맨 위 「이번 달 쓴 돈」(2026-11-23 대표 「UI 개선안 ㄱㄱ」 — 공통 법칙 1: 핵심 숫자를 맨 위에, 설명 대신 막대 · 숫자)
     큰 숫자 + 지난달과 견줌 + 분류 막대 + 오늘 · 들어온 돈 · 남은 돈. 누르면 「내 지출 자세히」. 접지 않음(data-no-fold) */
  /* 이번 달 지출 카드 한 가지 모양(2026-11-29 대표 「통일」): 나 · 가족 · 전체가 같은 카드 — o.label · total · prev(지난달) · sub · parts([이름, 금액, 색]) · cells([이름, 값, 속성, 글자 class]) · open(카드 누름 속성) */
  function heroCard(o) {
    var df = (o.total || 0) - (o.prev || 0);
    var cmp = o.prev && o.total ? '<span class="hero-cmp ' + (df > 0 ? 'up' : 'dn') + '" aria-label="전월 대비 ' + W(Math.abs(df)) + (df > 0 ? ' 많이' : ' 적게') + ' 지출했습니다">'
      + '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="' + (df > 0 ? 'M12 19V5M6 11l6-6 6 6' : 'M12 5v14M6 13l6 6 6-6') + '"/></svg>전월 대비 ' + W(Math.abs(df)) + '</span>' : '';
    var cell = function (c) { var cls = ((c[3] || '') + (String(c[1]).length > 9 ? ' long' : '')).trim(); return '<button type="button" class="hero-c"' + (c[2] || '') + '><span>' + c[0] + '</span><b' + (cls ? ' class="' + cls + '"' : '') + ' title="' + c[1] + '">' + c[1] + '</b></button>'; };
    return '<div class="card hero" data-no-fold data-no-report data-fold-label="이번 달 지출"><button type="button" class="sdopen"' + (o.open || '') + ' aria-label="' + esc(o.aria || o.label) + '">'
      + '<div class="row"><span class="k">' + esc(o.label) + '</span>' + cmp + '</div><b class="big">' + W(o.total || 0) + '</b>' + WK(o.total || 0) + (o.sub ? '<span class="sub">' + esc(o.sub) + '</span>' : '')
      + (o.total ? stack(o.parts, o.total) + legend(o.parts.slice(0, 3)) : '<span class="sub">이번 달 지출 기록이 없습니다.</span>') + '</button>'
      + '<div class="hero-cs">' + o.cells.map(cell).join('') + '</div></div>';
  }
  function meHero() {
    var sp = mySpend(), inc = myIncome(), by = {};
    X.book.forEach(function (r) { if (r.kind === 'expense' && !NOSPEND[r.category] && inYM(r.date)) by[r.category] = (by[r.category] || 0) + +r.amount; });
    var fx = fixedLines(), fxs = fx.reduce(function (s, l) { return s + l.amount; }, 0); if (fxs) by.fixed = fxs;
    var ks = Object.keys(by).sort(function (a, b) { return by[b] - by[a]; }), parts = ks.slice(0, 4).map(function (k, i) { return [CATN[k] || k, by[k], CATC[i]]; });
    var rest = ks.slice(4).reduce(function (s, k) { return s + by[k]; }, 0); if (rest) parts.push(['기타', rest, CATC[4]]);
    var pd = new Date(YM + '-15T12:00:00'); pd.setMonth(pd.getMonth() - 1);
    var pym = pd.getFullYear() + '-' + String(pd.getMonth() + 1).padStart(2, '0'), prev = mySpend(pym), df = sp - prev;
    var cmp = prev && sp ? '<span class="hero-cmp ' + (df > 0 ? 'up' : 'dn') + '" aria-label="전월 대비 ' + W(Math.abs(df)) + (df > 0 ? ' 많이' : ' 적게') + ' 지출했습니다">'
      + '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="' + (df > 0 ? 'M12 19V5M6 11l6-6 6 6' : 'M12 5v14M6 13l6 6 6-6') + '"/></svg>전월 대비 ' + W(Math.abs(df)) + '</span>' : '';
    var cur = YM === TODAY.slice(0, 7), td = X.book.reduce(function (t, r) { return t + (r.kind === 'expense' && !NOSPEND[r.category] && r.date === TODAY ? +r.amount || 0 : 0); }, 0);
    var n = X.book.filter(function (r) { return inYM(r.date); }).length, left = inc - sp;
    var cell = function (k, v, cls, at) { cls = ((cls || '') + (String(v).length > 9 ? ' long' : '')).trim(); return '<button type="button" class="hero-c"' + (at || '') + '><span>' + k + '</span><b' + (cls ? ' class="' + cls + '"' : '') + ' title="' + v + '">' + v + '</b></button>'; };   /* 긴 금액(−₩2,091,182 등)은 글자를 줄여 잘리지 않게(2026-11-26 실제 기록 점검) */
    return '<div class="card hero" data-no-fold data-no-report data-ds-new="2026-11-23" data-fold-label="이번 달 지출"><button type="button" class="sdopen" data-sd="me" aria-label="' + mLabel(YM) + ' 지출 자세히 보기">'
      + '<div class="row"><span class="k">' + mLabel(YM) + ' 지출</span>' + cmp + '</div><b class="big">' + W(sp) + '</b>' + WK(sp)
      + (sp ? stack(parts, sp) + legend(parts.slice(0, 3)) : '<span class="sub">이번 달 지출 기록이 없습니다.</span>') + '</button>'
      + '<div class="hero-cs">' + (cur ? cell('오늘', W(td), '', ' data-mgo="book"') : cell('기록', n + '줄', '', ' data-mgo="book"'))
      + cell('수입', W(inc), 'pos', ' data-mgo="book"') + cell('남은 돈', W(left), left < 0 ? 'neg' : '', ' data-mgo="book"') + '</div></div>';
  }
  /* 가계부를 이미 쓰는 회원인지(기록 10건 이상 · 자산 · 고정비 · 사업 공간) — 이 기기에 남겨 다른 화면의 서비스 바꾸기 창이 가계부 줄을 그대로 보이게(DS_WHO.salimUsed) */
  function salimMark() {
    try { if (!window.DS_WHO) return true; if (DS_WHO.salimUsed()) return true;
      var n = X.book.filter(function (r) { return r && (r.kind === 'expense' || r.kind === 'income'); }).length;
      if (n >= 10 || (X.assets || []).length > 0 || bizOn()) { DS_WHO.salimUsed(true); return true; } } catch (e) {}
    return false;
  }
  /* 「이번 달 지출 · 대상별」 카드(2026-11-28): 대상마다 막대 · 금액, 누르면 그 대상의 이번 달 지출 목록 */
  function whoCard() {
    var s; try { s = DS_WHO.publish(X.book); } catch (e) { return ''; }
    var tot = Object.keys(s.by).reduce(function (t, k) { return t + s.by[k]; }, 0) + s.un;
    return '<div class="card" data-ds-new="2026-11-28" data-fold-label="지출" data-no-fold style="gap:10px"><div class="row"><b style="font-size:15px">' + mLabel(YM) + ' 지출</b><span class="sub">대상별</span></div>'
      + (tot ? '<b style="font-size:24px;letter-spacing:-.02em">' + W(tot) + '</b>' + DS_WHO.bars(s)
        : '<span class="sub">지출을 기록할 때 「누구를 위한 지출」을 고르면 반려동물 · 아이별로 모입니다.</span><button type="button" class="pill" data-form="book:expense" style="align-self:flex-start">＋ 지출 기록</button>') + '</div>';
  }
  /* 대상의 이번 달 지출 목록(줄을 누르면 수정 창 — 대상도 그 창에서 바꿈) */
  function whoSheet(k) {
    if (!window.DS_WHO) return; k = k || '';
    var L = DS_WHO.rows(X.book, k).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; }), sum = L.reduce(function (t, r) { return t + (+r.amount || 0); }, 0);
    var nm = k ? (DS_WHO.nameOf(k) || '돌봄 대상') : '대상을 고르지 않은 돌봄 지출';
    openSheet('<span class="grip"></span><div class="sh-h"><b>' + esc(nm) + ' · ' + mLabel(TODAY.slice(0, 7)) + '</b>' + XB + '</div>'
      + '<b style="font-size:24px;letter-spacing:-.02em">' + W(sum) + '</b><span class="sub">' + (k ? L.length + '건 · 줄을 누르면 고치거나 대상을 바꿀 수 있습니다.' : '반려동물 · 육아 · 의료·건강 분류에서 대상을 고르지 않은 지출입니다. 줄을 눌러 대상을 고를 수 있습니다.') + '</span>'
      + (L.length ? '<div class="list">' + L.map(function (r) { return entryRow(r); }).join('') + '</div>' : '<span class="sub">이번 달 기록이 없습니다.</span>')
      + (k ? '<button type="button" class="btn" data-whoadd="' + esc(k) + '">＋ ' + esc(nm) + ' 지출 기록</button>' : ''));
  }
  function vMe() {
    var sp = mySpend(), inc = myIncome(), by = {};
    X.book.forEach(function (r) { if (r.kind === 'expense' && !NOSPEND[r.category] && inYM(r.date)) by[r.category] = (by[r.category] || 0) + +r.amount; });
    var fx = fixedLines(), fxs = fx.reduce(function (s, l) { return s + l.amount; }, 0); if (fxs) by.fixed = fxs;
    var ks = Object.keys(by).sort(function (a, b) { return by[b] - by[a]; }), parts = ks.slice(0, 4).map(function (k, i) { return [CATN[k] || k, by[k], CATC[i]]; });
    var rest = ks.slice(4).reduce(function (s, k) { return s + by[k]; }, 0); if (rest) parts.push(['기타', rest, CATC[4]]);
    var recent = recentSort(X.book, 'date', 5);
    /* 「이번 달 쓴 돈」은 대시보드 맨 위 큰 숫자 카드(meHero, 2026-11-23)로 옮겼습니다 */
    /* 돌봄 중심 가계부(2026-11-28 대표 결정 — /datasmith-who.js): 대상별 지출을 맨 위에. 가계부를 아직 많이 쓰지 않는 회원은 고정비 · 최근 기록 · 계획(장보기)을 먼저,
       할부 · 자산은 아래로(기능은 그대로 — 보이는 순서만). 12월 16일부터 모두, 그 전에는 시험 계정만 */
    var WO = !!(window.DS_WHO && DS_WHO.open());
    if (WO && !salimMark()) return whoCard() + dupSameCard() + upcoming('me') + fixedCard(fx, fxs)
      + (recent.length ? '<div class="card" style="gap:4px"><b style="font-size:15px">최근 기록</b>' + recentChips() + recent.map(function (r) { return entryRow(r); }).join('') + '</div>' : '')
      + plansBlock('me') + '<div class="grid2">' + giveTile() + '</div>' + ipCard() + assetCard() + errNote(['book', 'proj']);
    return (WO ? whoCard() : '') + dupSameCard() + upcoming('me')   /* 「곧 나갈 돈」(다가오는 일 — 고정비 D-day)을 위로 */
      + fixedCard(fx, fxs) + (WO ? '' : babyCard(by.baby || 0)) + ipCard() + assetCard()
      + (recent.length ? '<div class="card" style="gap:4px"><b style="font-size:15px">최근 기록</b>' + recentChips() + recent.map(function (r) { return entryRow(r); }).join('') + '</div>' : '')
      + plansBlock('me') + '<div class="grid2">' + giveTile() + '</div>' + errNote(['book', 'proj']);
  }
  function fixedCard(fx, total) {
    var cnt = X.assets.filter(function (a) { return isFixed(a) && held(a); }).length;
    if (!cnt) return '<div class="card"><div class="row"><b style="font-size:15px">고정비</b><button type="button" class="lnk" data-newfixed="fixedcost">+ 고정비</button></div><span class="sub">통신비 · 관리비 · 구독 · 대출처럼 매달 나가는 금액을 등록하면, 이번 달 지출에 함께 들어갑니다.</span></div>';
    return '<div class="card" style="gap:6px"><div class="row"><b style="font-size:15px">' + mLabel(YM) + ' 고정비</b><b>' + W(total) + '</b></div>'
      + (fx.length ? fx.slice(0, 6).map(function (l) { return '<button type="button" class="row" data-efixed="' + esc(l.a.id) + '" aria-label="' + esc(l.name) + ' 자세히 보기" style="border-left:0;border-right:0;border-bottom:0;background:none;width:100%;text-align:left;cursor:pointer;color:inherit;font:inherit;border-top:1px solid var(--u-hair);padding-top:8px;padding-bottom:1px"><span class="fxd sm" style="color:' + (l.loan ? 'var(--s-fam)' : 'var(--s-me)') + ';border-color:' + (l.loan ? 'var(--s-fam)' : 'var(--s-me)') + '">' + (l.a.billingDay ? '<b>' + esc(l.a.billingDay) + '</b><small>일</small>' : '<small>' + (l.loan ? '대출' : '매달') + '</small>') + '</span><span style="display:flex;flex-direction:column;min-width:0;flex:1"><b style="font-size:14.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(l.name) + '</b><span class="sub">' + (l.loan ? '대출 · 월 상환액' : (l.a.billingDay ? '매달 ' + l.a.billingDay + '일' : '고정비')) + '</span></span><b style="font-size:14.5px;flex:none">' + W(l.amount) + '</b></button>'; }).join('') + (fx.length > 6 ? '<button type="button" class="lnk" data-mgo="fixed" style="align-self:flex-start">외 ' + (fx.length - 6) + '개 전체 보기 ›</button>' : '') : '<span class="sub">이번 달 금액을 입력한 고정비가 없습니다.</span>')
      + '<div class="row"><span class="sub">위 지출 합계에 들어 있습니다</span><button type="button" class="lnk" data-mgo="fixed">고정비 관리 ›</button></div></div>';
  }
  function assetCard() {
    if (OFF.asset) return '';
    var h = holdings(), rows = [['현금 · 예금', h.cash, 'var(--u-ok)'], ['투자', h.invest, 'var(--s-plan)'], ['물건 ' + h.things + '개 · 구매 가격', h.thingsCost, 'var(--s-me)']].filter(function (r) { return r[1] > 0; });
    if (!X.assets.length) return '<div class="card"><div class="row"><b style="font-size:15px">' + (SLIM ? '내 물건' : '내 자산') + '</b><button type="button" class="lnk" data-newasset="1">+ ' + (SLIM ? '물건' : '자산') + '</button></div><span class="sub">' + (SLIM ? '오래 쓰는 물건(유모차 · 가전 등)을 등록하면 여기에 모입니다.' : '통장 · 투자 · 보유 물건을 등록하면 여기에 모입니다.') + '</span></div>';
    var tot = rows.reduce(function (s, r) { return s + r[1]; }, 0);
    return '<div class="card" style="gap:8px"><div class="row"><b style="font-size:15px">' + (SLIM && !(h.cash || h.invest) ? '내 물건' : '내 자산') + '</b><button type="button" class="lnk" data-mgo="asset">' + (SLIM ? '물건' : '자산') + ' 관리 ›</button></div>'
      + (rows.length ? stack(rows, tot) + legend(rows) : '<span class="sub">금액을 입력한 자산이 없습니다.</span>')
      + (h.loans ? '<div class="row" style="font-size:14px"><span>갚을 대출</span><b class="neg">' + W(h.loans) + '</b></div>' : '')
      + '<span class="sub">물건은 구매 가격 기준입니다' + (SLIM ? '.' : '(감가상각은 빼지 않음).') + '</span></div>';
  }
  /* 가족 이번 달 지출 카드 — 「나」와 같은 자리(대시보드 맨 위) · 같은 모양(2026-11-29 대표 「나 기준으로 가족도 동일한 레이아웃 순서로」) */
  function famHero(sp) {
    sp = sp || curSpace(); if (!sp || sp.kind !== 'fam' || !sp.led || sp.led !== X.pid) return '';
    var cats = {}; X.cats.forEach(function (c) { cats[c.id] = c; });
    var mon = X.biz.filter(function (e) { return inYM(e.entry_date); }), out = 0, inn = 0, by = {};
    mon.forEach(function (e) { var c = cats[e.category_id]; if (!c) return; if (c.kind === 'revenue') inn += +e.amount || 0; else { out += +e.amount || 0; by[c.name] = (by[c.name] || 0) + (+e.amount || 0); } });
    var spFx = fixedSum(YM, sp.id); if (spFx) { out += spFx; by['고정비'] = (by['고정비'] || 0) + spFx; }
    var ks = Object.keys(by).sort(function (x, y) { return by[y] - by[x]; }), parts = ks.slice(0, 4).map(function (k, i) { return [k, by[k], CATC[i]]; }), rest = ks.slice(4).reduce(function (t, k) { return t + by[k]; }, 0); if (rest) parts.push(['기타', rest, CATC[4]]);
    var pdF = new Date(YM + '-15T12:00:00'); pdF.setMonth(pdF.getMonth() - 1); var pymF = pdF.getFullYear() + '-' + String(pdF.getMonth() + 1).padStart(2, '0');
    var prevF = X.biz.reduce(function (t, e) { var c = cats[e.category_id]; return t + (c && c.kind !== 'revenue' && inYM(e.entry_date, pymF) ? +e.amount || 0 : 0); }, 0) + fixedSum(pymF, sp.id);
    var WCF = ['#A8592F', '#8E97CF', '#3F4F86', '#8C4A5E', '#6B6358'];
    var tdF = X.biz.reduce(function (t, e) { var c = cats[e.category_id]; return t + (c && c.kind !== 'revenue' && e.entry_date === TODAY ? +e.amount || 0 : 0); }, 0), leftF = inn - out;
    if (!ledNoView()) try { var FC = JSON.parse(localStorage.getItem('ds.w.fam') || '{}') || {}; FC[sp.id] = { ym: YM, total: out, prev: prevF, parts: parts.slice(0, 4).map(function (p, i) { return [p[0], p[1], WCF[i]]; }), today: tdF, inc: inn }; localStorage.setItem('ds.w.fam', JSON.stringify(FC)); } catch (eW) {}   /* 위젯 「이번 달 지출 · 가족」(이 기기에만, 2026-11-29) */
        return heroCard({ label: mLabel(YM) + ' 지출', total: out, prev: prevF, parts: parts, open: ' data-fgo="1"', aria: (sp.name || '가족') + ' 기록 보기',
        cells: [[YM === TODAY.slice(0, 7) ? '오늘' : '기록', YM === TODAY.slice(0, 7) ? W(tdF) : mon.length + '줄', ' data-fgo="1"'], ['수입', W(inn), ' data-fgo="1"', 'pos'], ['남은 돈', W(leftF), ' data-fgo="1"', leftF < 0 ? 'neg' : '']] });
  }
  function vFam() {
    var sp = curSpace();
    if (!sp || sp.kind !== 'fam') return '';
    if (!sp.led) return famStartCard(sp) + plansBlock('fam') + upcoming('fam') + errNote(['biz', 'proj']);
    if (sp.led !== X.pid) return '<div class="card" style="padding:20px">' + (window.DS_LOADER ? DS_LOADER.lines(3) : '<span class="sub">불러오는 중입니다</span>') + '</div>';
    var prof = X.profiles.filter(function (p) { return p.id === X.pid; })[0] || {}, owner = prof.user_id === UID;
    var cats = {}; X.cats.forEach(function (c) { cats[c.id] = c; });
    var mon = X.biz.filter(function (e) { return inYM(e.entry_date); }), out = 0, inn = 0, by = {};
    mon.forEach(function (e) { var c = cats[e.category_id]; if (!c) return; if (c.kind === 'revenue') inn += +e.amount || 0; else { out += +e.amount || 0; by[c.name] = (by[c.name] || 0) + (+e.amount || 0); } });
    var spFx = fixedSum(YM, sp.id); if (spFx) { out += spFx; by['고정비'] = (by['고정비'] || 0) + spFx; }
    var ks = Object.keys(by).sort(function (x, y) { return by[y] - by[x]; }), parts = ks.slice(0, 4).map(function (k, i) { return [k, by[k], CATC[i]]; }), rest = ks.slice(4).reduce(function (t, k) { return t + by[k]; }, 0); if (rest) parts.push(['기타', rest, CATC[4]]);
    var mem = [{ uid: prof.user_id, n: prof.user_id === UID ? (ME.name || '나') : '만든 분' }].concat((X.bizMem || []).filter(function (m) { return m.user_id && m.user_id !== prof.user_id; }).map(function (m) { return { uid: m.user_id, n: m.display_name || '구성원' }; }));
    var who = function (uid) { if (uid === UID) return '나'; var m = mem.filter(function (x) { return x.uid === uid; })[0]; return m ? m.n : '구성원'; };
    var selOn = !!S.fselOn && !OFF.asset, recent = selOn ? recentSort(X.biz.filter(function (e) { var c = cats[e.category_id] || {}; return c.kind !== 'revenue'; }), 'entry_date', 40) : recentSort(X.biz, 'entry_date', 8);
    return '<div class="grid2"><button type="button" class="btn ghost" data-famshare="1" data-ds-new="2026-11-20">내 가계부에서 공유</button><button type="button" class="btn" data-famrec="expense" style="background:var(--s-fam);color:var(--u-on)">+ 이 공간 지출</button></div>'
      + poolCard(sp) + moveAllCard() + dupCard() + dupSameCard()
      + '<div class="card" style="gap:4px"><div class="row"><b style="font-size:15px">최근 기록</b><span style="display:flex;gap:12px">' + (OFF.asset ? '' : '<button type="button" class="lnk" data-fsel="toggle" data-ds-new="2026-11-22">' + (selOn ? '선택 완료' : '자산으로 등록') + '</button>') + (selOn ? '' : '<button type="button" class="lnk" data-famrec="revenue">+ 수입</button>') + '</span></div>' + (selOn ? '<span class="sub">' + esc(sp.name) + '의 물건으로 넘길 지출을 여러 개 고를 수 있습니다. 기록은 그대로 두고 물건만 새로 남깁니다.</span>' : recentChips())
      + (recent.length ? recent.map(function (e) { var c = cats[e.category_id] || {}, inc = c.kind === 'revenue', sh = e.source_ref ? (e.created_by === UID ? '내 가계부에서 공유' : who(e.created_by) + ' 님 가계부에서 공유') : who(e.created_by) + ' 기록';
          if (selOn) { var dn = famThingDone(e), on0 = !!(S.fsel || {})[e.id];
            return '<button type="button" class="li" data-fsel="' + esc(e.id) + '" aria-pressed="' + on0 + '"' + (dn ? ' disabled' : '') + ' style="border:0;background:none;width:100%;text-align:left;cursor:pointer;color:inherit;font:inherit;display:flex;align-items:center;gap:12px;padding:10px 0;border-top:1px solid var(--u-hair)' + (dn ? ';opacity:.5' : '') + '"><span aria-hidden="true" style="flex:none;width:24px;height:24px;border-radius:8px;display:grid;place-items:center;' + (on0 ? 'background:var(--u-ink);color:var(--u-on)' : 'border:2px solid var(--u-hair2)') + '">' + (on0 ? '✓' : '') + '</span><span style="flex:1;min-width:0;display:flex;flex-direction:column"><b style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(e.memo || c.name || '기록') + '</b><span class="sub">' + dLabel(e.entry_date) + ' · ' + esc(c.name || '') + (dn ? ' · 이미 물건으로 넘김' : '') + '</span></span><b style="flex:none">' + W(e.amount) + '</b></button>'; }
          return noteWrap(noteBtn('biz', null, X.pid, e.id, e.memo || c.name), editBtn('data-efam', e.id, esc(e.memo || c.name || '기록'), dLabel(e.entry_date) + ' · ' + esc(c.name || '분류 없음') + ' · ' + esc(sh), '<b class="' + (inc ? 'pos' : '') + '" style="flex:none">' + (inc ? '+' : '') + W(e.amount) + '</b>', badge(c.name || '기타', e.category_id))); }).join('')
        : '<span class="sub">아직 기록이 없습니다. 「+ 이 공간 지출」로 기록하거나, 「내 가계부에서 공유」로 내 기록을 골라 올릴 수 있습니다.</span>')
      + (selOn ? (function () { var n = Object.keys(S.fsel || {}).length; return '<button type="button" class="btn" data-fselgo="1"' + (n ? '' : ' disabled') + ' style="margin-top:10px">' + (n ? '고른 ' + n + '개를 ' + esc(sp.name) + '의 물건으로' : '넘길 지출을 고르시길 바랍니다') + '</button>'; })() : '') + '</div>'
      + plansBlock('fam') + upcoming('fam') + errNote(['biz', 'proj']);
  }
  /* 공간마다 「함께 쓰는 사람」(2026-11-20 대표 「가족 공간 B 대상자는 누구고 가족 공간 A 대상자는 누구인지 모르겠어」):
     가족 공간의 사람은 그 공간 가계부(biz_members)로만 보여 줍니다 — 대시보드 · 관리 · 설정 모두 같은 카드. 예전 「내 가계부 보여 주기」(계정 전체)는 「나 › 설정」으로 옮김 */
  /* 「공간 초대」와 「계정 연결의 가계부 스위치」 차이(2026-11-20 대표 「이 설명을 시스템 안에 i 버튼으로」) — 내 계정 › 함께 쓰기의 ⓘ 와 같은 글 */
  var SHTIP = '<b>공간 초대 · 가계부의 가족 · 모임 · 사업 공간</b><br>「우리 가족」 · 「독서 모임」 같은 공간 하나에 사람을 초대해 그 공간 가계부만 함께 기록합니다. 내 「나」 가계부는 「내 가계부에서 공유」로 고른 기록만 올라갑니다.<br><br><b>계정 연결의 가계부 스위치 · 내 계정 › 함께 쓰기</b><br>예전 방식입니다. 켜면 내 가계부 전체를 그 사람에게 보여 주고(보기 전용), 공간과는 상관이 없습니다. 다이어리 함께 쓰기 · 주고받은 돈 공유는 이 연결을 씁니다.';
  var SHTIP_BTN = '<button type="button" data-shtip="1" aria-label="공간 초대와 계정 연결의 차이 설명 보기" style="width:24px;height:24px;min-width:24px;border-radius:50%;border:1.5px solid var(--u-hair2);background:var(--u-surf);color:var(--u-ink2);font:700 13px/1 inherit;font-style:italic;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:0;position:relative" data-ds-new="2026-11-20">i</button>';
  function shTip() { openSheet('<div class="sh-h"><b>함께 쓰는 방법 두 가지</b>' + XB + '</div><div class="card" style="gap:6px;font-size:14.5px;line-height:1.6">' + SHTIP + '</div><a class="btn ghost" href="/account.html#share" style="text-align:center">내 계정 › 함께 쓰기 열기</a>'); }
  /* 가족 공간 사람마다 권한(2026-11-23 대표 「개선 다」 — 돌봄처럼 가계부 공간도): 서버에 이미 있는 구성원 권한(biz_members.perms · biz_can · biz_member_set_perms)을 씀 — 새 SQL 없음.
     「함께 기록」(가계부 보기 · 추가 · 수정 · 삭제) 또는 「보기 전용」. 만든 사람만 바꾸고, 창에서 고른 뒤 「저장」을 눌러야 바뀝니다 */
  var FAMLV = { edit: '함께 기록', view: '보기 전용', none: '가계부 안 보임' };
  var PERMCAL = true;   /* 일정 보기 범위 — sql/1271 운영 실행함(2026-11-29) */
  /* 보는 범위(2026-11-29 대표 「구성원별로 가족 안에서 조회할 수 있는 정보의 범위를 제어」 · 「아예 안 보이게」): 만든 사람이 이 구성원의 가계부 보기를 끄면
     서버가 금액 · 내역을 내주지 않고(biz_can view), 이 화면도 가계부 칸 · 「기록」 · 「통계」 탭을 아예 그리지 않음 */
  function ledNoView() { try { var sp = curSpace(); if (S.sp !== 'fam' || !sp || !sp.led || sp.led !== X.pid) return false; var prof = X.profiles.filter(function (q) { return q.id === X.pid; })[0]; if (!prof || prof.user_id === UID) return false;
    var me = (X.bizMem || []).filter(function (m) { return m.user_id === UID; })[0]; return !!me && famLv(me) === 'none'; } catch (e) { return false; } }
  function famLvText(m) { var p = (m && m.perms) || {}, lv = famLv(m); if (lv !== 'edit') return FAMLV[lv] || '구성원'; var off = [['entry_add', '입력'], ['entry_edit', '수정'], ['entry_del', '삭제']].filter(function (x) { return p[x[0]] === 'no'; }); return off.length ? '보기 · ' + [['entry_add', '입력'], ['entry_edit', '수정'], ['entry_del', '삭제']].filter(function (x) { return p[x[0]] !== 'no'; }).map(function (x) { return x[1]; }).join(' · ') : FAMLV.edit; }
  function famLv(m) { var p = (m && m.perms) || {}; return p.entry === 'edit' ? 'edit' : (p.entry === 'view' || p.report === 'view' || p.report === 'edit') ? 'view' : 'none'; }
  /* 구성원 권한 세분화(2026-11-29 대표 「기록 입력 · 수정 · 삭제 · 보기 + 가족 이야기 보기 · 작성 · 수정 · 삭제」 — sql/1270):
     가계부 기록 = 이 가족 가계부(biz_members.perms: entry + entry_add · entry_edit · entry_del 'no'), 가족 이야기 = 이 가족에 이은 가족 이야기(ds_fam_members.perms).
     바꾸는 것은 만든 사람만, 저장은 「저장」을 누를 때만. 권한을 줄여도 이미 남긴 기록은 지우지 않음. mid = 가계부 구성원 번호, uid = 계정 번호(가계부 구성원이 아니어도 가족 이야기 권한은 줄 수 있음) */
  var PERM4 = true;   /* sql/1270 운영 실행함(2026-11-29) — 입력 · 수정 · 삭제 · 가족 이야기 권한을 칸마다 따로 */
  function fpRoom() { try { var sp = curSpace(), M = JSON.parse(localStorage.getItem('ds.fh.sp') || '{}') || {}; return sp && !sp.all && M[sp.id] ? String(M[sp.id]) : ''; } catch (e) { return ''; } }
  /* 반려동물 기록을 종류마다 가리기(2026-11-29 대표 「진짜 하나하나 다 · 산책 기록 같은 것도 못 보게」, sql/1274 — ds_share_perms.hide_kinds).
     내 반려동물 기록 가운데 이분에게 내주지 않을 종류를 고름. 서버(household_partner_states)가 그 종류를 빼고 내려 줌 — 화면에서만 숨기지 않음.
     이미 그분 기기에 받아 둔 기록은 지우지 않음. 묶음 하나 = 서버 종류 이름 하나 이상(pet/js/app.js HH_LISTS) */
  var PETKINDS = true; try { if (localStorage.getItem('qa.petkinds') === '1') PETKINDS = true; } catch (ePK) {}
  var PKG = [['walks', '산책', ['walks', 'signs']], ['logs', '급여', ['logs']], ['waters', '물', ['waters']], ['poops', '대변', ['poops']], ['pees', '소변', ['pees', 'utests']], ['weights', '몸무게', ['weights']],
    ['visits', '병원', ['visits', 'checkups']], ['vax', '접종', ['vax']], ['meds', '약', ['meds', 'medLogs']], ['grooms', '그루밍', ['grooms']], ['trains', '훈련', ['trains']], ['behaviors', '행동', ['behaviors']], ['acts', '외부 활동', ['acts']], ['scans', '성분 분석', ['scans']]];
  /* 아이마다 가리기(sql/1278, 2026-11-29 대표 「다 마무리해놔」): 내 기록 속 반려동물 가운데 이분에게 내주지 않을 아이. 서버가 그 아이의 프로필 · 기록 묶음을 빼고 내려 줌 */
  var PETPETS = false; try { if (localStorage.getItem('qa.petpets') === '1') PETPETS = true; } catch (ePP) {}
  var PKHEALTH = ['visits', 'vax', 'meds'];   /* 건강 수첩에 나오는 기록 묶음 — 한 번에 켜고 끔 */
  function fpPetList() { var M = window.DS_FAMILY && DS_FAMILY.members ? DS_FAMILY.members() : []; return M.filter(function (m) { return m.svc === 'pet'; }).map(function (m) { return { id: String(m.key).slice(4), name: m.name }; }); }
  function fpPetLoad(F) {
    if (!PETKINDS || !F.uid || F.uid === UID) { F.petState = 'off'; return; }
    F.petState = 'load';
    sb.rpc('ds_share_kinds_get', { p_member: F.uid }).then(function (r) {
      if (S.fperm !== F) return; var d = r && !r.error && r.data;
      if (!d || !d.partner) F.petState = 'none'; else { var h = {}; (d.hide || []).forEach(function (k) { h[k] = 1; }); F.pet = {}; PKG.forEach(function (g) { F.pet[g[0]] = !g[2].some(function (k) { return h[k]; }); }); F.petState = 'ok'; F.pet0 = JSON.stringify(F.pet);
        if (PETPETS && Array.isArray(d.hide_pets)) { F.ppL = fpPetList(); F.ppKeep = d.hide_pets.filter(function (x) { return !F.ppL.some(function (q) { return q.id === x; }); }); F.pp = {}; F.ppL.forEach(function (q) { F.pp[q.id] = d.hide_pets.indexOf(q.id) < 0; }); F.pp0 = JSON.stringify(F.pp); } }
      if (document.querySelector('[data-fpermsave]') || $('fpHead')) fpPaint();
    }, function () { if (S.fperm === F) { F.petState = 'none'; fpPaint(); } });
  }
  function sheetFamPerm(mid, uid, nm) {
    var m = mid ? (X.bizMem || []).filter(function (x) { return x.id === mid; })[0] : null; if (mid && !m) return;
    var p = (m && m.perms) || {}, ed = p.entry === 'edit';
    S.fperm = { id: mid || '', uid: (m && m.user_id) || uid || '', name: (m && m.display_name) || nm || '구성원', room: fpRoom(),
      led: m ? { view: !!p.entry || !!p.report, cal: p.cal !== 'no', add: ed && p.entry_add !== 'no', edit: ed && p.entry_edit !== 'no', del: ed && p.entry_del !== 'no' } : null, fam: null, famState: 'load' };
    fpPetLoad(S.fperm);
    fpPaint();
    var F = S.fperm; if (!PERM4) { F.famState = 'off'; return fpPaint(); } if (!F.room || !F.uid) { F.famState = 'none'; return fpPaint(); }
    sb.rpc('ds_fam_perms', { p_room: F.room }).then(function (r) {
      if (S.fperm !== F) return; var d = r && !r.error && r.data, row = d && d.owner ? (d.list || []).filter(function (x) { return x.id === F.uid; })[0] : null;
      F.famState = !d ? 'none' : !d.owner ? 'notowner' : !row ? 'notin' : 'ok'; if (row) F.fam = { view: !!row.view, write: !!row.write, edit: !!row.edit, del: !!row.del };
      if (document.querySelector('[data-fpermsave]')) fpPaint();
    }, function () { if (S.fperm === F) { F.famState = 'none'; if (document.querySelector('[data-fpermsave]')) fpPaint(); } });
  }
  function fpPaint() {
    var F = S.fperm; if (!F) return;
    var ck = function (g, k, t, on, fix) { return '<button type="button" class="opt' + (on ? ' on' : '') + '" data-fpk="' + g + ':' + k + '" role="switch" aria-checked="' + !!on + '"' + (fix ? ' disabled' : '') + ' style="flex:1 1 calc(50% - 4px);min-width:0;justify-content:space-between"><b>' + t + '</b><span class="sub">' + (fix ? '늘 켜짐' : on ? '켜짐' : '꺼짐') + '</span></button>'; };
    var led = F.led ? '<b style="font-size:15px">가계부 기록</b><div style="display:flex;flex-wrap:wrap;gap:8px">' + ck('led', 'view', '보기', F.led.view) + ck('led', 'add', '입력', F.led.add) + ck('led', 'edit', '수정', F.led.edit) + ck('led', 'del', '삭제', F.led.del) + '</div><span class="sub">보기를 끄면 이분 화면에는 이 가족의 가계부 금액 · 내역이 나오지 않습니다.</span>'+ (PERMCAL ? '<b style="font-size:15px;margin-top:6px">일정</b><div style="display:flex;flex-wrap:wrap;gap:8px">' + ck('led', 'cal', '보기', F.led.cal) + '</div><span class="sub">이 가족 공간에 올린 일정입니다. 끄면 이분 화면에는 다른 사람이 올린 일정이 나오지 않습니다.</span>' : '')
      : '<b style="font-size:15px">가계부 기록</b><span class="sub">이 가족은 각자 자기 가계부를 보여 주는 공간이라, 다른 사람의 기록을 입력 · 수정 · 삭제하는 권한이 따로 없습니다.</span>';
    var fam = F.famState === 'off' ? '<span class="sub">입력 · 수정 · 삭제는 지금은 함께 켜지고 꺼집니다.</span>' : '<b style="font-size:15px;margin-top:6px">가족 이야기</b>' + (F.famState === 'load' ? '<span class="sub">불러오는 중입니다</span>'
      : F.famState === 'ok' ? '<div style="display:flex;flex-wrap:wrap;gap:8px">' + ck('fam', 'view', '보기', F.fam.view) + ck('fam', 'write', '작성', F.fam.write) + ck('fam', 'edit', '수정', F.fam.edit) + ck('fam', 'del', '삭제', F.fam.del) + '</div><span class="sub">수정 · 삭제는 그분이 쓴 글과 댓글에 해당합니다. 보기를 끄면 작성도 함께 꺼집니다.</span>'
      : F.famState === 'notowner' ? '<span class="sub">가족 이야기를 만든 사람만 바꿀 수 있습니다.</span>'
      : F.famState === 'notin' ? '<span class="sub">이분은 아직 이 가족 이야기에 들어오지 않았습니다. 들어온 뒤에 정할 수 있습니다.</span>'
      : '<span class="sub">이 가족에 이은 가족 이야기가 없습니다. 가족 이야기를 시작한 뒤에 정할 수 있습니다.</span>');
    var pet = F.petState === 'ok' ? '<b style="font-size:15px;margin-top:6px" data-ds-new="2026-11-29">반려동물 기록 · 보기</b><div style="display:flex;flex-wrap:wrap;gap:8px">' + ck('petg', 'health', '건강 수첩 기록', PKHEALTH.every(function (k) { return F.pet[k]; })).replace('flex:1 1 calc(50% - 4px)', 'flex:1 1 100%') + PKG.map(function (g) { return ck('pet', g[0], g[1], F.pet[g[0]]); }).join('') + '</div><span class="sub">「건강 수첩 기록」은 병원 · 접종 · 약을 한 번에 켜고 끕니다. 끈 종류는 이분께 보내지 않아 그분의 건강 수첩에도 나오지 않습니다. 이미 받은 기록은 그분 기기에 남습니다.</span>'
        + (F.pp && F.ppL && F.ppL.length ? '<b style="font-size:15px;margin-top:6px" data-ds-new="2026-11-29">반려동물마다 · 보기</b><div style="display:flex;flex-wrap:wrap;gap:8px">' + F.ppL.map(function (q) { return ck('pp', q.id, esc(q.name), F.pp[q.id]); }).join('') + '</div><span class="sub">끈 아이는 프로필과 기록을 이분께 보내지 않습니다.</span>' : '')
      : F.petState === 'load' ? '<b style="font-size:15px;margin-top:6px">반려동물 기록 · 보기</b><span class="sub">불러오는 중입니다</span>'
      : F.petState === 'none' ? '<b style="font-size:15px;margin-top:6px">반려동물 기록 · 보기</b><span class="sub">이분과 반려동물 기록을 함께 쓰고 있지 않습니다.</span>' : '';
    openSheet('<span class="grip"></span><div class="sh-h" id="fpHead"><b>' + esc(F.name) + ' · 권한</b>' + XB + '</div>' + led + pet + fam
      + '<span class="sub">권한을 줄여도 그 사람이 이미 남긴 기록은 지우지 않습니다.</span>'
      + (F.led || F.famState === 'ok' || F.petState === 'ok' ? '<button type="button" class="btn" data-fpermsave="1">저장</button>' : ''));
  }
  function fpToggle(b) {
    var F = S.fperm; if (!F) return; var a = String(b.getAttribute('data-fpk')).split(':'); if (a.length > 2) a = [a[0], a.slice(1).join(':')];
    if (a[0] === 'petg') { if (!F.pet) return; var hv = !PKHEALTH.every(function (k) { return F.pet[k]; }); PKHEALTH.forEach(function (k) { F.pet[k] = hv; }); return fpPaint(); }
    var g = a[0] === 'led' ? F.led : a[0] === 'pet' ? F.pet : a[0] === 'pp' ? F.pp : F.fam; if (!g) return;
    g[a[1]] = !g[a[1]];
    if (a[0] === 'led') { if (a[1] === 'view' && !g.view) g.add = g.edit = g.del = false; if (/^(add|edit|del)$/.test(a[1]) && g[a[1]]) g.view = true; }
    if (!PERM4 && a[0] === 'led') { g.add = g.edit = g.del = g[a[1]]; }
    if (a[0] === 'fam') { if (a[1] === 'view' && !g.view) g.write = false; if (a[1] === 'write' && g.write) g.view = true; }
    fpPaint();
  }
  async function famPermSave(btn) {
    var F = S.fperm; if (!F || S.busy) return; S.busy = true; btn.disabled = true;
    try {
      if (F.led && F.id) {
        var m = (X.bizMem || []).filter(function (x) { return x.id === F.id; })[0], p = Object.assign({}, (m && m.perms) || {}), any = F.led.add || F.led.edit || F.led.del;
        delete p.entry_add; delete p.entry_edit; delete p.entry_del; delete p.cal;
        if (!F.led.view) { delete p.entry; delete p.report; any = false; }   /* 보기 끔 — 금액 · 내역 · 통계를 서버가 내주지 않음(biz_can view) */
        else { p.entry = any ? 'edit' : 'view'; if (!p.report) p.report = 'view'; }
        if (PERMCAL && !F.led.cal) p.cal = 'no';
        if (any) { if (!F.led.add) p.entry_add = 'no'; if (!F.led.edit) p.entry_edit = 'no'; if (!F.led.del) p.entry_del = 'no'; }
        var r = await sb.rpc('biz_member_set_perms', { p_member: F.id, p_perms: p, p_name: null }); if (r.error) throw r.error; if (m) m.perms = p;
      }
      if (F.famState === 'ok' && F.fam) { var r2 = await sb.rpc('ds_fam_perm_set', { p_room: F.room, p_user: F.uid, p_view: F.fam.view, p_write: F.fam.write, p_edit: F.fam.edit, p_del: F.fam.del }); if (r2.error) throw r2.error; }
      if (F.petState === 'ok' && F.pet && JSON.stringify(F.pet) !== F.pet0) { var hk = []; PKG.forEach(function (g) { if (!F.pet[g[0]]) hk = hk.concat(g[2]); }); var r3 = await sb.rpc('ds_share_kinds_set', { p_member: F.uid, p_hide: hk }); if (r3.error) throw r3.error; }
      if (F.petState === 'ok' && F.pp && JSON.stringify(F.pp) !== F.pp0) { var hp = (F.ppKeep || []).slice(); Object.keys(F.pp).forEach(function (k) { if (!F.pp[k]) hp.push(k); }); var r4 = await sb.rpc('ds_share_pets_set', { p_member: F.uid, p_pets: hp }); if (r4.error) throw r4.error; }
      S.busy = false; closeSheet(); render(); toast(F.name + '님 권한을 저장했습니다');
    } catch (er) { S.busy = false; btn.disabled = false; toast(/NOT_MASTER|NOT_ALLOWED/.test((er && er.message) || '') ? '만든 사람만 바꿀 수 있습니다' : '바꾸지 못했습니다'); }
  }
  /* 「함께 쓰는 사람」 카드는 뺌(2026-11-29 대표 「기능이 파편화 — 이건 없애고 가족 프로필에서 모두 제어」): 구성원 · 권한 · 초대 · 넣고 빼기는 가족 칸의 「수정」 창(sheetFamWho) 한 곳.
     설정 탭 · 한 줄 기록(「구성원」)이 오던 자리에는 그 창을 여는 단추 한 줄만 남김 */
  function famMemCard(sp) {
    if (!sp || sp.kind !== 'fam') return '';
    var n = 0; try { n = spPpl(sp).length + 1; } catch (e) { n = 0; }
    return '<div class="card" style="gap:10px"><div class="row"><b style="font-size:15px">' + esc(sp.name) + ' · 구성원' + (n > 1 ? ' ' + n + '명' : '') + '</b></div>'
      + '<button type="button" class="btn ghost" data-famwho="' + esc(sp.id) + '">구성원 · 권한 · 초대</button></div>';
  }
  function famStartCard(sp) {
    var nm = sp ? sp.name : (spClub(sp) ? '우리 모임' : '우리 가족');
    return '<div class="card hl" style="gap:10px" data-ds-new="2026-11-20"><b style="font-size:17px">「' + esc(nm) + '」 가계부 시작하기</b>'
      + '<span class="sub">이 공간은 따로 쓰는 가계부입니다. 여기서 기록한 건은 이 공간에만 남고, 초대해서 참여한 ' + famWord(sp) + '과 함께 씁니다. 내 가계부의 기록은 「내 가계부에서 공유」로 고른 건만 올라옵니다.</span>'
      + '<button type="button" class="btn" data-famstart="1" style="background:var(--s-fam);color:var(--u-on)">이 공간 가계부 만들기</button></div>';
  }
  var FAMCATS = [['expense', '식비'], ['expense', '생활용품'], ['expense', '주거 · 관리비'], ['expense', '공과금'], ['expense', '교통'], ['expense', '의료'], ['expense', '교육 · 육아'], ['expense', '경조사'], ['expense', '여가'], ['expense', '기타'], ['revenue', '수입']];
  /* 가족 · 모임 공간의 가계부(서버)를 만듦 — 「이 공간 가계부 만들기」와 「구성원 초대하기」가 함께 씀 */
  async function famLedMake(sp) {
    var club0 = spClub(sp), rp = await sb.from('biz_profiles').insert(Object.assign({ user_id: UID, name: String(sp.name || (club0 ? '우리 모임' : '우리 가족')).slice(0, 60), template_key: 'family' }, club0 ? { link_settings: { club: true } } : {})).select('id,name,user_id,template_key,link_settings').single(); if (rp.error) throw rp.error;
    var rc = await sb.from('biz_categories').insert(FAMCATS.map(function (c, i) { return { user_id: UID, profile_id: rp.data.id, kind: c[0], name: c[1], behavior: 'variable', sort: i }; })); if (rc.error) throw rc.error;
    var L = spaces().filter(function (x) { return !x.virt; }).map(function (x) { return x.id === sp.id ? Object.assign({}, x, { led: rp.data.id, all: undefined }) : x; });
    await saveSpaces(L);
    return rp.data;
  }
  async function famStart(btn) {
    var sp = curSpace(); if (!sp || sp.kind !== 'fam' || sp.led || S.busy) return;
    S.busy = true; btn.disabled = true;
    try {
      var rp = { data: await famLedMake(sp) };
      X.profiles.push(rp.data); lsSet('semteo.pid', rp.data.id); await load(['biz']);
      S.busy = false; render(); toast('「' + sp.name + '」 가계부를 만들었습니다. 아래 「+ 추가하기」로 ' + famWord(sp) + '을 더할 수 있습니다');
    } catch (e) { S.busy = false; btn.disabled = false; toast((e && e.message && /[가-힣]/.test(e.message)) ? e.message : '가계부를 만들지 못했습니다'); }
  }
  /* ---------- 함께 모으기(2026-11-23 대표 「곗돈처럼 모임이나 가족이 돈 모을 때」, sql/1243) ----------
     · 가족 · 모임 공간의 가계부(biz_profiles)마다. 모으기를 만들고 고치는 것은 공간을 만든 사람, 「냈음」은 본인 것은 본인이 · 모두의 것은 만든 사람이 표시합니다.
     · 가록은 기록만 합니다 — 돈을 맡거나 옮기지 않고, 순번 · 이자는 셈하지 않습니다. 서버 함수가 아직 없으면 카드를 보이지 않습니다.
     · 저장은 이용자가 「저장」 · 「냈음」을 누를 때만. 정한 날 알림은 서버(ds_pool_due_notifications)가 구성원 모두에게 한 번 보냅니다. */
  function poolLoad(pid, force) {
    if (!pid || !sb) return; X.pool = X.pool || {}; if (X.pool[pid] && !force) return; X.pool[pid] = X.pool[pid] || { loading: true };
    sb.rpc('ds_pool_list', { p_profile: pid }).then(function (r) {
      X.pool[pid] = (r && !r.error && r.data) ? r.data : { off: true };
      if (S.poolOpen && !X.pool[pid].off) { var a = (X.pool[pid].pools || []).filter(function (p) { return !p.ended; })[0]; S.poolOpen = false; if (a) return sheetPool(a.id); }
      render(); if (S.pool && S.pool.pid === pid && !$('sheetWrap').hidden && $('poolSheet')) sheetPool(S.pool.id, S.pool.ym);
    }, function () { X.pool[pid] = { off: true }; });
  }
  function poolOf(id) { var d = (X.pool || {})[X.pid] || {}; return (d.pools || []).filter(function (p) { return p.id === id; })[0] || null; }
  function poolPaid(id, ym) { var d = (X.pool || {})[X.pid] || {}; return (d.paid || []).filter(function (x) { return x.pool === id && (!ym || x.ym === ym); }); }
  function poolSum(id) { return poolPaid(id).reduce(function (t, x) { return t + (+x.amt || 0); }, 0); }
  function poolMem() { var d = (X.pool || {})[X.pid] || {}; return (d.members || []).slice().sort(function (a, b) { return (b.owner ? 1 : 0) - (a.owner ? 1 : 0); }); }
  function poolCard(sp) {
    if (OFF.pool) return '';
    if (!sp || sp.kind !== 'fam' || !sp.led || sp.led !== X.pid) return '';
    var d = (X.pool || {})[X.pid]; if (!d) { poolLoad(X.pid); return ''; } if (d.off || d.loading) return '';
    var act = (d.pools || []).filter(function (p) { return !p.ended; }), ended = (d.pools || []).filter(function (p) { return p.ended; }), mem = poolMem(), n = mem.length || 1;
    if (!act.length && !ended.length && !d.owner) return '';
    return '<div class="card" style="gap:10px" data-ds-new="2026-11-23"><div class="row"><b style="font-size:16px" data-fold-label="함께 모으기">함께 모으기</b>' + (d.owner ? '<button type="button" class="pill" data-poolnew="1">+ 새로 모으기</button>' : '') + '</div>'
      + (act.length ? act.map(function (p) {
          var paid = poolPaid(p.id, YM).length, tot = poolSum(p.id), g = +p.goal || 0;
          /* 말풍선(2026-11-23 대표 「저기에도 말풍선」): 모으기마다 구성원끼리 댓글 · @부르기 — 가족 · 모임 기록과 같은 길(scope biz · 이 공간 가계부, 기록 번호 pool:모으기) */
          return noteWrap(noteBtn('biz', null, X.pid, 'pool:' + p.id, p.name), '<button type="button" class="li" data-pool="' + esc(p.id) + '" style="border:0;background:none;width:100%;text-align:left;cursor:pointer;color:inherit;font:inherit;display:flex;flex-direction:column;gap:6px;padding:10px 0;border-top:1px solid var(--u-hair)">'
            + '<span class="row" style="width:100%"><span style="display:flex;align-items:center;gap:10px">' + badge(p.name, 'pool:' + p.id) + '<b>' + esc(p.name) + '</b></span><b>' + W(tot) + (g ? '<span class="sub" style="font-weight:600"> / ' + W(g) + '</span>' : '') + '</b></span>'
            + '<span class="bar" style="display:block;width:100%" role="img" aria-label="' + mLabel(YM) + ' ' + n + '명 가운데 ' + paid + '명 냈음"><i style="width:' + PCT(paid, n) + '%;background:var(--s-fam)"></i></span>'
            + '<span class="row sub" style="width:100%"><span>' + mLabel(YM) + ' ' + paid + ' / ' + n + '명 냈음</span><span>매달 ' + p.day + '일 · 한 사람 ' + W(p.per) + '</span></span></button>');
        }).join('') : '<span class="sub">회비 · 여행 자금처럼 함께 모을 돈을 정해 두면, 누가 냈는지 함께 봅니다.</span>')
      /* 끝낸 모으기(2026-11-23 대표 「기록 삭제가 없다」): 끝낸 것도 열어 보고, 만든 사람은 수정 창에서 삭제 */
      + (ended.length ? '<button type="button" class="lnk" data-poolended="1" aria-expanded="' + !!S.poolEnded + '" style="align-self:flex-start">끝낸 모으기 ' + ended.length + '개 ' + (S.poolEnded ? '접기' : '보기') + '</button>'
        + (S.poolEnded ? ended.map(function (p) { return '<button type="button" class="li" data-pool="' + esc(p.id) + '" style="border:0;background:none;width:100%;text-align:left;cursor:pointer;color:var(--u-ink2);font:inherit;display:flex;align-items:center;gap:10px;padding:8px 0;border-top:1px solid var(--u-hair)">' + badge(p.name, 'pool:' + p.id) + '<b style="flex:1;min-width:0">' + esc(p.name) + '</b><span class="sub">끝냄 · ' + W(poolSum(p.id)) + '</span></button>'; }).join('') : '') : '')
      + '</div>';
  }
  /* 모으기 삭제: 만든 사람만, 두 번 눌러야(첫 번째는 무엇이 지워지는지 보여 줌). 「냈음」 표시도 함께 지워짐(sql/1244) */
  async function poolDelete(btn) {
    var id = btn.getAttribute('data-pooldel'), p = poolOf(id); if (!p || S.busy) return;
    if (btn.getAttribute('data-sure') !== '1') { btn.setAttribute('data-sure', '1'); btn.textContent = '한 번 더 누르면 「' + p.name + '」와 「냈음」 표시 ' + poolPaid(id).length + '건을 지웁니다'; return; }
    S.busy = true; btn.disabled = true;
    try {
      var r = await sb.rpc('ds_pool_delete', { p_pool: id }); if (r.error) throw r.error;
      S.busy = false; var d = X.pool[X.pid]; d.pools = (d.pools || []).filter(function (x) { return x.id !== id; }); d.paid = (d.paid || []).filter(function (x) { return x.pool !== id; });
      S.pool = null; closeSheet(); render(); toast('「' + p.name + '」를 삭제했습니다');
    } catch (e) { S.busy = false; btn.disabled = false; var m = (e && e.message) || ''; toast(/not_owner/.test(m) ? '공간을 만든 사람만 삭제할 수 있습니다' : /does not exist|function/.test(m) ? '삭제 기능을 준비하고 있습니다. 잠시 뒤 다시 해 주시길 바랍니다' : '삭제하지 못했습니다'); }
  }
  function sheetPool(id, ym) {
    var p = poolOf(id); if (!p) return; ym = ym || YM; S.pool = { id: id, ym: ym, pid: X.pid };
    var d = (X.pool || {})[X.pid] || {}, mem = poolMem(), paid = poolPaid(id, ym), by = {}; paid.forEach(function (x) { by[x.uid] = x; });
    var tot = poolSum(id), g = +p.goal || 0, n = mem.length || 1, cnt = paid.length, before = ym < p.start;
    var nm = function (uid) { if (uid === UID) return '나'; var m = mem.filter(function (x) { return x.uid === uid; })[0]; return m ? m.name : '구성원'; };
    var mv = function (dlt, lab, path) { var y = monthStart(ym, -dlt).slice(0, 7); return '<button type="button" class="x" data-poolm="' + y + '" aria-label="' + lab + '"' + (dlt > 0 && ym >= YM ? ' disabled' : '') + '><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + path + '"/></svg></button>'; };
    openSheet('<span class="grip"></span><div class="sh-h" id="poolSheet"><b>' + esc(p.name) + '</b>' + XB + '</div>'
      + '<div class="card" style="gap:8px"><div class="row"><span class="k">지금까지 모인 돈</span>' + (g ? '<span class="sub">목표 ' + W(g) + '</span>' : '') + '</div><b class="big">' + W(tot) + '</b>'
      + (g ? '<div class="bar" role="img" aria-label="목표의 ' + PCT(tot, g) + '퍼센트"><i style="width:' + PCT(tot, g) + '%;background:var(--s-fam)"></i></div>' : '')
      + '<span class="sub">매달 ' + p.day + '일 · 한 사람 ' + W(p.per) + '</span></div>'
      + '<div class="row" style="justify-content:center;gap:12px">' + mv(-1, '지난달', 'M15 6l-6 6 6 6') + '<b style="font-size:16px">' + ym.slice(0, 4) + '년 ' + mLabel(ym) + ' · ' + cnt + ' / ' + n + '명</b>' + mv(1, '다음 달', 'M9 6l6 6-6 6') + '</div>'
      + (before ? '<span class="sub" style="text-align:center">이 달은 모으기를 시작하기 전입니다.</span>' : '<div class="list">' + mem.map(function (m) {
          var x = by[m.uid], can = !!d.owner || m.uid === UID, on = !!x;
          return '<div class="row" style="gap:10px;padding:10px 0;border-top:1px solid var(--u-hair)"><span style="display:flex;align-items:center;gap:10px;min-width:0">' + badge(m.name, 'pm:' + m.uid) + '<span style="display:flex;flex-direction:column;min-width:0"><b>' + esc(nm(m.uid)) + (m.owner ? ' <span class="sub" style="font-weight:600">만든 사람</span>' : '') + '</b>'
            + (on ? '<span class="sub">' + dLabel(String(x.at || '').slice(0, 10) || TODAY) + ' · ' + esc(nm(x.by)) + ' 표시 · ' + W(x.amt) + '</span>' : '') + '</span></span>'
            + '<button type="button" class="pill" data-poolck="' + esc(m.uid) + '" data-on="' + (on ? '0' : '1') + '" aria-pressed="' + on + '"' + (can ? '' : ' disabled') + ' style="flex:none;min-height:44px;padding:0 16px' + (on ? ';background:var(--s-fam);color:var(--u-on);border-color:var(--s-fam)' : '') + '">' + (on ? '기록 완료' : '기록하기') + '</button></div>';   /* 2026-11-23 대표 「기록하기 · 기록완료로」 */
        }).join('') + '</div>')
      + '<span class="sub">낸 사람은 「기록하기」를 누릅니다. 내 것은 내가, 모두의 것은 만든 사람이 기록합니다.</span>'
      + (d.owner ? '<button type="button" class="btn ghost" data-pooledit="' + esc(id) + '">이 모으기 수정</button>' : '')
      + '<span class="sub">가록은 기록만 합니다. 돈을 맡거나 옮기지 않습니다.</span>');
  }
  function sheetPoolEdit(id) {
    var p = id ? poolOf(id) : null; S.poolEdit = { id: id || null };
    var days = []; for (var i = 1; i <= 31; i++) days.push([String(i), i + '일']);
    openSheet('<span class="grip"></span><div class="sh-h"><b>' + (p ? '모으기 수정' : '새로 모으기') + '</b>' + XB + '</div>'
      + F('fPoolName', '이름', '<input id="fPoolName" type="text" maxlength="30" autocomplete="off" placeholder="예: 모임 회비 · 여름 여행" value="' + esc(p ? p.name : '') + '">')
      + '<div class="grid2">' + F('fPoolPer', '한 사람 매달', numIn('fPoolPer', p ? p.per : '', '예: 30,000')) + F('fPoolDay', '매달 며칠', sel('fPoolDay', days, String(p ? p.day : 25))) + '</div>'
      + F('fPoolGoal', '목표 금액 (선택)', numIn('fPoolGoal', p && p.goal ? p.goal : '', '예: 1,000,000'))
      + F('fPoolStart', '시작하는 달', '<input id="fPoolStart" type="month" value="' + esc(p ? p.start : YM) + '">')
      + (p ? '<label class="ck" style="display:flex;align-items:center;gap:10px"><input type="checkbox" id="fPoolEnd"' + (p.ended ? ' checked' : '') + '> 모으기를 끝냈습니다(기록은 남습니다)</label>' : '')
      + '<span class="sub">정한 날 아침, 함께 쓰는 사람 모두에게 알림이 한 번 갑니다.</span>'
      + '<button type="button" class="btn" data-poolsave="1">' + (p ? '저장' : '만들기') + '</button>'
      + (p ? '<button type="button" class="lnk" data-pooldel="' + esc(p.id) + '" style="align-self:center;color:var(--u-err)" data-ds-new="2026-11-23">이 모으기 삭제</button>' : ''));
  }
  async function poolSave(btn) {
    if (S.busy || !S.poolEdit) return; var nm = val('fPoolName').slice(0, 30), per = Number(val('fPoolPer').replace(/[^0-9]/g, '')), day = +val('fPoolDay') || 25, goal = Number(val('fPoolGoal').replace(/[^0-9]/g, '')) || 0, st = val('fPoolStart') || YM;
    if (!nm) return toast('이름을 입력하시길 바랍니다');
    if (!(per > 0 && per < 100000000)) return toast('한 사람이 매달 낼 금액을 입력하시길 바랍니다');
    if (!/^\d{4}-\d{2}$/.test(st)) st = YM;
    S.busy = true; btn.disabled = true;
    try {
      var r = await sb.rpc('ds_pool_save', { p_profile: X.pid, p_id: S.poolEdit.id, p_name: nm, p_per: per, p_day: day, p_goal: goal, p_start: st, p_ended: !!($('fPoolEnd') && $('fPoolEnd').checked) }); if (r.error) throw r.error;
      S.busy = false; var nid = r.data && r.data.id; closeSheet(); toast(S.poolEdit.id ? '저장했습니다' : '「' + nm + '」를 만들었습니다'); S.pool = nid ? { id: nid, ym: YM, pid: X.pid } : null; poolLoad(X.pid, true);
      setTimeout(function () { if (nid && poolOf(nid) && !poolOf(nid).ended) sheetPool(nid); }, 700);
    } catch (e) { S.busy = false; btn.disabled = false; var m = (e && e.message) || ''; toast(/too_many/.test(m) ? '모으기는 한 공간에 10개까지 둘 수 있습니다' : /not_owner/.test(m) ? '공간을 만든 사람만 만들 수 있습니다' : '저장하지 못했습니다'); }
  }
  async function poolCheck(btn) {
    var P = S.pool; if (!P || S.busy) return; var uid = btn.getAttribute('data-poolck'), on = btn.getAttribute('data-on') === '1', p = poolOf(P.id); if (!p) return;
    S.busy = true; btn.disabled = true;
    try {
      var r = await sb.rpc('ds_pool_check', { p_pool: P.id, p_member: uid, p_ym: P.ym, p_on: on }); if (r.error) throw r.error;
      var d = X.pool[X.pid]; d.paid = (d.paid || []).filter(function (x) { return !(x.pool === P.id && x.uid === uid && x.ym === P.ym); });
      if (on) d.paid.push({ pool: P.id, uid: uid, ym: P.ym, amt: p.per, by: UID, at: new Date().toISOString() });
      S.busy = false; sheetPool(P.id, P.ym); render();
    } catch (e) { S.busy = false; btn.disabled = false; toast(/not_allowed/.test((e && e.message) || '') ? '내 것만 표시할 수 있습니다' : '표시하지 못했습니다'); }
  }
  /* 2026-11-22 대표 지시 「빌린 돈이라 이쪽에도 상환 기록 버튼」: 내 가계부에서 공유한 「[빌린 돈] 이름」 · 「[빌려준 돈] 이름」 줄이면 주고받은 돈의 상환 · 돌려받기 기록 창을 바로 엽니다(남은 금액을 채움 — 저장은 이용자) */
  function famLoanBtn(e) {
    try {
      if (!e || e.created_by !== UID) return '';
      var m = /^\[(빌린 돈|빌려준 돈|대신 낸 돈)\]\s*(.+)$/.exec(String(e.memo || '').trim()); if (!m) return '';
      var g = m[1], p = m[2].trim(), x = giveBalance().list.filter(function (y) { return y.g === g && y.p === p; })[0];
      var left = x ? x.left : 0, lab = g === '빌린 돈' ? '상환 기록' : '돌려받은 돈 기록';
      return '<div class="card hl" style="gap:8px" data-ds-new="2026-11-22"><div class="row"><span class="sub">' + esc(p) + ' · ' + g + '</span><span class="sub">' + (x ? (left > 0 ? '잔액 <b class="' + (g === '빌린 돈' ? 'neg' : 'pos') + '">' + W(left) + '</b>' : '모두 정리했습니다') : '주고받은 돈에 기록이 없습니다') + '</span></div>'
        + (x && left > 0 ? '<button type="button" class="btn ghost" data-addgive="' + esc(g) + '" data-person="' + esc(p) + '" data-setdir="' + (g === '빌린 돈' ? 'out' : 'in') + '" data-amt="' + left + '">' + lab + '</button><span class="sub">주고받은 돈에 저장됩니다. 금액은 남은 금액으로 채워 두었으니 실제 금액으로 바꿔 주시길 바랍니다.</span>' : '') + '</div>';
    } catch (er) { return ''; }
  }
  /* 최근 기록 줄 세우기(2026-11-22 대표 지시 「최신순을 기본으로 · 높은 · 낮은 지출순」): 최신순은 오늘까지의 날짜 중 최근 것부터(할부처럼 앞날짜 줄은 뒤로),
     금액순은 최근 30일(오늘까지) 기록에서. 고른 것은 이 기기에 기억 */
  function recentMode() { var m = S.rsort; if (!m) { try { m = localStorage.getItem('semteo.rsort') || 'new'; } catch (e) { m = 'new'; } } return ['new', 'hi', 'lo'].indexOf(m) >= 0 ? m : 'new'; }
  function recentSort(arr, dk, n) {
    var m = recentMode(), td = TODAY, from = addDays(TODAY, -30);
    var A = (arr || []).slice(), ca = function (x) { return String(x.createdAt || x.created_at || ''); };
    if (m === 'new') return A.sort(function (a, b) { var fa = a[dk] > td, fb = b[dk] > td; if (fa !== fb) return fa ? 1 : -1; if (fa) return a[dk] < b[dk] ? -1 : a[dk] > b[dk] ? 1 : 0; return a[dk] < b[dk] ? 1 : a[dk] > b[dk] ? -1 : (ca(a) < ca(b) ? 1 : -1); }).slice(0, n);
    A = A.filter(function (x) { return x[dk] >= from && x[dk] <= td; });
    return A.sort(function (a, b) { return m === 'hi' ? (+b.amount || 0) - (+a.amount || 0) : (+a.amount || 0) - (+b.amount || 0); }).slice(0, n);
  }
  function recentChips() { var m = recentMode(); return '<div class="chips" role="group" aria-label="최근 기록 줄 세우기" data-ds-new="2026-11-22">' + [['new', '최신순'], ['hi', '금액 큰 순'], ['lo', '금액 작은 순']].map(function (o) { return '<button type="button" data-rsort="' + o[0] + '" aria-pressed="' + (m === o[0]) + '"' + (m === o[0] ? ' class="on"' : '') + '>' + o[1] + '</button>'; }).join('') + '</div>' + (m === 'new' ? '' : '<span class="sub">최근 30일 기록에서 골랐습니다.</span>'); }
  /* 가족 · 사업 공간의 지출 → 그 공간의 물건으로(2026-11-22 대표 지시 「가족방에 물건으로도 · 체크 복수로」): 고른 줄마다 내 물건을 하나씩 새로 만들고(ledgerSpace = 이 공간),
     가계부를 만든 공간이면 함께 쓰는 사람에게도 보이게 공유(spShare). 내 가계부에서 공유한 줄은 원래 지출로 계산(할부는 묶음 총액 — assetSrc), 이미 넘긴 줄은 건너뜀. 지출 기록은 그대로 둡니다 */
  function famBook(e) { var m = /^book:(.+)$/.exec(e.source_ref || ''); return m && e.created_by === UID ? X.book.filter(function (x) { return x.id === m[1]; })[0] : null; }
  function famThingDone(e) { var r = famBook(e); return X.assets.some(function (a) { return a.srcBiz === e.id || (r && a.srcBook === r.id); }); }
  async function famToThings(btn) {
    if (S.busy) return; var ids = Object.keys(S.fsel || {}); if (!ids.length) return;
    var now = new Date().toISOString(), ops = [], made = [];
    ids.forEach(function (id) { var e = X.biz.filter(function (x) { return x.id === id; })[0]; if (!e || famThingDone(e)) return;
      var r = famBook(e), src = r ? assetSrc(r) : { name: String(e.memo || '물건').slice(0, 60), price: +e.amount || 0, date: e.entry_date };
      var v = { id: 'asset_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8), srcBiz: e.id, workspaceId: wsId(), name: src.name, category: 'other', quantity: 1, status: 'in_use', isPackage: false, purchasePrice: src.price, purchaseDate: src.date, ledgerSpace: S.spid, createdAt: now, updatedAt: now, createdBy: UID, updatedBy: UID };
      if (r) v.srcBook = r.id; ops.push(['assets', v.id, v]); made.push(v); });
    if (!made.length) { S.fsel = {}; render(); return toast('고른 지출은 이미 물건으로 넘겼습니다'); }
    S.busy = true; btn.disabled = true;
    try {
      await syncOps(ops); made.forEach(function (v) { X.assets.push(v); });
      for (var i = 0; i < made.length; i++) { try { await spShare('asset', made[i].id, S.spid, { n: made[i].name, c: made[i].category, d: made[i].purchaseDate || null, p: made[i].purchasePrice || 0 }); } catch (e2) {} }
      S.busy = false; S.fsel = {}; S.fselOn = false; render(); toast(made.length + '개를 물건으로 남겼습니다. 아래 「이 공간의 물건」에서 분류 · 내용연수를 수정할 수 있습니다');
    } catch (er) { S.busy = false; btn.disabled = false; toast('저장하지 못했습니다'); }
  }
  /* 기록 하나하나 보는 사람(2026-11-29 대표 「특정 내역들 안에도 권한 설정」 — sql/1271 biz_entry_vis): 그 기록을 남긴 사람 · 가계부를 만든 사람이 정함.
     「고른 사람만 보기」를 켜면 고른 사람 + 남긴 사람 + 만든 사람에게만 서버가 내줌(나중에 들어오는 사람에게도 안 보임 — 2026-11-29 대표 「아버지를 초대할 건데 이 내역은 어머니만」). 저장은 「저장」을 누를 때만 */
  var ENTHIDE = true;   /* sql/1271 운영 실행함(2026-11-29) */
  try { if (localStorage.getItem('qa.enthide') === '1') ENTHIDE = true; } catch (eQ) {}   /* 자동 시험(가짜 서버)에서만 미리 켬 */
  function ehCan(e) { var prof = X.profiles.filter(function (q) { return q.id === X.pid; })[0] || {}; return S.sp === 'fam' && (prof.user_id === UID || e.created_by === UID); }
  function ehBtn(e) { return ENTHIDE && e && ehCan(e) ? '<button type="button" class="btn ghost" data-ehide="' + esc(e.id) + '" data-ds-new="2026-11-29">이 기록을 볼 수 있는 사람' + ((X.ehide || {})[e.id] != null ? ' · 고른 사람만' : ' · 모두') + '</button>' : ''; }
  function ehLoad() { if (!ENTHIDE || !X.pid) return; sb.rpc('biz_entry_vis_mine', { p_profile: X.pid }).then(function (r) { X.ehide = (r && !r.error && r.data) || {}; }, function () { X.ehide = {}; }); }
  function sheetEntHide(id) {
    var e = X.biz.filter(function (x) { return x.id === id; })[0]; if (!e) return;
    S.eh = { id: id, st: 'load', ppl: [], on: false, ok: {} }; ehPaint();
    var H = S.eh; sb.rpc('biz_entry_vis_get', { p_entry: id }).then(function (r) {
      if (S.eh !== H) return; var d = r && !r.error && r.data; if (!d) { H.st = 'err'; return ehPaint(); }
      H.ppl = d.people || []; H.on = !!d.on; (d.users || []).forEach(function (u) { H.ok[u] = 1; }); H.st = 'ok'; ehPaint();
    }, function () { if (S.eh === H) { H.st = 'err'; ehPaint(); } });
  }
  function ehPaint() {
    var H = S.eh; if (!H) return; var e = X.biz.filter(function (x) { return x.id === H.id; })[0] || {};
    var sw = function (k, t, sub, on) { return '<button type="button" class="opt' + (on ? ' on' : '') + '" data-ehk="' + esc(k) + '" role="switch" aria-checked="' + !!on + '" style="justify-content:space-between"><b>' + esc(t) + '</b><span class="sub">' + sub + '</span></button>'; };
    var body = H.st === 'load' ? '<span class="sub">불러오는 중입니다</span>' : H.st === 'err' ? '<span class="sub">불러오지 못했습니다. 잠시 뒤 다시 열어 주시길 바랍니다.</span>'
      : sw('*', '고른 사람만 보기', H.on ? '켜짐' : '꺼짐 · 모두 보임', H.on)
        + (H.on ? (H.ppl.length ? '<b style="font-size:15px;margin-top:6px">볼 수 있는 사람</b><div style="display:flex;flex-direction:column;gap:8px">' + H.ppl.map(function (m) { var on = !!H.ok[m.id]; return sw(m.id, m.name, on ? '보임' : '안 보임', on); }).join('') + '</div>' : '<span class="sub">아직 다른 구성원이 없습니다. 지금 켜 두면 나중에 들어오는 분에게도 보이지 않습니다.</span>')
          + '<span class="sub">나중에 초대받아 들어오는 분에게는 보이지 않습니다. 보여 드리려면 여기서 켜 주시길 바랍니다.</span>' : '');
    openSheet('<span class="grip"></span><div class="sh-h"><b>이 기록을 볼 수 있는 사람</b>' + XB + '</div>'
      + '<span class="sub">' + esc((e.memo || '기록') + ' · ' + W(e.amount || 0)) + '</span>' + body
      + '<span class="sub">안 보이는 분의 화면에는 이 기록과 댓글이 나오지 않고, 합계에도 들어가지 않습니다. 기록을 남긴 사람과 가계부를 만든 사람에게는 늘 보입니다.</span>'
      + (H.st === 'ok' ? '<button type="button" class="btn" data-ehsave="1">저장</button>' : ''));
  }
  function ehToggle(k) { var H = S.eh; if (!H || H.st !== 'ok') return; if (k === '*') H.on = !H.on; else H.ok[k] = H.ok[k] ? 0 : 1; ehPaint(); }
  async function ehSave(btn) {
    var H = S.eh; if (!H || S.busy) return; S.busy = true; btn.disabled = true;
    try { var u = H.ppl.map(function (m) { return m.id; }).filter(function (k) { return H.ok[k]; }); var r = await sb.rpc('biz_entry_vis_set', { p_entry: H.id, p_on: H.on, p_users: u }); if (r.error) throw r.error;
      X.ehide = X.ehide || {}; if (H.on) X.ehide[H.id] = u.length; else delete X.ehide[H.id];
      S.busy = false; closeSheet(); toast(H.on ? (u.length ? '고른 ' + u.length + '명에게만 보이게 했습니다' : '나와 가계부를 만든 사람에게만 보이게 했습니다') : '모두에게 보이게 했습니다');
    } catch (er) { S.busy = false; btn.disabled = false; toast(/NOT_ALLOWED/.test((er && er.message) || '') ? '기록을 남긴 사람과 가계부를 만든 사람만 정할 수 있습니다' : '저장하지 못했습니다'); }
  }
  /* 새 기록을 저장하기 전에 볼 사람 고르기(2026-11-29 대표 「기록 저장 전에 볼 사람 고르기 — ㄱㄱ」, sql/1277 biz_entry_add_vis):
     저장하는 순간부터 고른 사람에게만 보이고, 알림도 고른 사람에게만 감(예전: 저장한 뒤에 정해서 올리는 순간의 알림은 이미 갔음) */
  var NEWVIS = true; try { if (localStorage.getItem('qa.newvis') === '1') NEWVIS = true; } catch (eNV) {}
  function nvPeople() { var prof = X.profiles.filter(function (p) { return p.id === X.pid; })[0] || {}; return (X.bizMem || []).filter(function (m) { return m.user_id && m.user_id !== UID && m.user_id !== prof.user_id; }).map(function (m) { return { id: m.user_id, name: m.display_name || '구성원' }; }); }
  function nvBox() {
    var N = S.nv || (S.nv = { on: false, ok: {} }), P = nvPeople(), prof = X.profiles.filter(function (p) { return p.id === X.pid; })[0] || {};
    var sw = function (k, t, sub, on) { return '<button type="button" class="opt' + (on ? ' on' : '') + '" data-nvk="' + esc(k) + '" role="switch" aria-checked="' + !!on + '" style="justify-content:space-between"><b>' + esc(t) + '</b><span class="sub">' + sub + '</span></button>'; };
    return sw('*', '고른 사람만 보기', N.on ? '켜짐' : '꺼짐 · 모두 보임', N.on)
      + (N.on ? (P.length ? '<div style="display:flex;flex-direction:column;gap:8px">' + P.map(function (m) { var on = !!N.ok[m.id]; return sw(m.id, m.name, on ? '보임' : '안 보임', on); }).join('') + '</div>' : '')
        + '<span class="sub">' + (prof.user_id === UID ? '고르지 않은 분께는 이 기록과 알림이 가지 않습니다.' : '고르지 않은 분께는 이 기록과 알림이 가지 않습니다. 가계부를 만든 분께는 늘 보입니다.') + '</span>' : '');
  }
  function nvToggle(k) { var N = S.nv || (S.nv = { on: false, ok: {} }); if (k === '*') N.on = !N.on; else N.ok[k] = N.ok[k] ? 0 : 1; var b = $('nvBox'); if (b) b.innerHTML = nvBox(); }
  function famForm(kind, e) {
    var cats = X.cats.filter(function (c) { return (kind === 'revenue' ? c.kind === 'revenue' : c.kind !== 'revenue') && (!c.archived || (e && c.id === e.category_id)); });
    if (!cats.length) return toast('이 공간에 분류가 없습니다');
    S.edit = e ? e.id : null;
    openSheet('<span class="grip"></span><div class="sh-h"><b>' + esc(curSpace() ? curSpace().name : '') + ' · ' + (kind === 'revenue' ? '수입' : '지출') + (e ? ' 수정' : ' 기록') + '</b>' + XB + '</div>'
      /* 「나」 기록 창과 같은 차례 · 모양(2026-11-29 대표 「가족이랑 나의 지출 수입 모듈이 달라」): 금액 → 날짜 → 분류(알약) → 메모, 아래 「취소 · 저장」 */
      + F('fAmt', '금액', e ? numIn('fAmt', e.amount) : amountIn())
      + '<div class="grid2">' + F('fDate', '날짜', e ? '<input id="fDate" type="date" value="' + esc(e.entry_date) + '">' : dateIn())
      + F('fCat', '분류', '<select id="fCat" class="sel">' + cats.map(function (c) { return '<option value="' + c.id + '"' + (e && c.id === e.category_id ? ' selected' : '') + '>' + esc(c.name) + '</option>'; }).join('') + '</select>') + '</div>'
      + F('fMemo', '메모 (선택)', '<input id="fMemo" type="text" maxlength="200" autocomplete="off" placeholder="' + (kind === 'revenue' ? '예: 이번 달 월급' : '예: 동네 마트 장보기') + '" value="' + esc(e && e.memo || '') + '">')
      + (e && e.source_ref ? '<span class="sub">' + (e.created_by === UID ? '내 가계부에서 공유한 기록입니다. 내 가계부에서 수정하면 여기도 함께 바뀝니다.' : '다른 분의 가계부에서 공유된 기록입니다.') + '</span>' : '')
      + (e && e.source_ref && e.created_by === UID && /^book:/.test(e.source_ref) ? '<button type="button" class="btn ghost" data-moveone="' + esc(e.source_ref.slice(5)) + '" data-ds-new="2026-11-22">내 가계부에서 빼고 이 공간으로 이전</button>' : '')
      + famLoanBtn(e)
      + ehBtn(e)
      + (!e && NEWVIS && ENTHIDE && X.loaded ? (function () { S.nv = { on: false, ok: {} }; return '<div class="fld" data-ds-new="2026-11-29"><span style="font-size:14.5px;font-weight:700">이 기록을 볼 수 있는 사람</span><div id="nvBox" style="display:flex;flex-direction:column;gap:8px">' + nvBox() + '</div></div>'; })() : '')
      + '<button type="button" class="btn" data-famsave="' + kind + '">저장</button>'
      + (e && !e.source_ref ? mvBtn('biz:' + e.id) : '')
      + (e ? '<div class="shrow"><button type="button" class="shact del" data-famdel="1"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/></svg><span>' + (e.source_ref && e.created_by === UID ? '이 공간에서 공유 취소' : '삭제') + '</span></button></div>' : '')
      + '<span class="sub" style="text-align:center">이 공간의 가계부에만 저장됩니다.</span>');
  }
  async function famSave(btn) {
    if (S.busy) return; var a = +String(val('fAmt') || '').replace(/[^0-9]/g, '') || 0, d = val('fDate');
    if (!a) return toast('금액을 숫자로 입력해 주시길 바랍니다'); if (!okDate(d)) return toast('날짜를 선택해 주시길 바랍니다');
    S.busy = true; btn.disabled = true;
    try {
      var prof = X.profiles.filter(function (x) { return x.id === X.pid; })[0], ch = { category_id: val('fCat'), entry_date: d, amount: a, memo: val('fMemo') || null };
      var cols = 'id,category_id,entry_date,amount,memo,created_by' + (X.srcOk ? ',source_ref' : '');
      if (S.edit) { var e = X.biz.filter(function (x) { return x.id === S.edit; })[0]; var ru = await sb.from('biz_entries').update(ch).eq('id', S.edit).select(cols).single(); if (ru.error) throw ru.error; Object.assign(e, ru.data); }
      else if (NEWVIS && S.nv && S.nv.on && $('nvBox')) {   /* 고른 사람만: 넣기와 볼 사람 정하기를 서버에서 한 번에 */
        var nu = nvPeople().map(function (m) { return m.id; }).filter(function (k) { return S.nv.ok[k]; });
        var rv = await sb.rpc('biz_entry_add_vis', { p_profile: X.pid, p_category: ch.category_id, p_date: ch.entry_date, p_amount: ch.amount, p_memo: ch.memo || '', p_users: nu }); if (rv.error) throw rv.error;
        X.biz.push(rv.data); X.ehide = X.ehide || {}; X.ehide[rv.data.id] = nu.length; S.busy = false; closeSheet(); render(); return toast(nu.length ? '저장했습니다. 고른 ' + nu.length + '명에게만 보입니다' : '저장했습니다. 나와 가계부를 만든 사람에게만 보입니다');
      }
      else { var ri = await sb.from('biz_entries').insert(Object.assign({ user_id: prof ? prof.user_id : UID, profile_id: X.pid, created_by: UID }, ch)).select(cols).single(); if (ri.error) throw ri.error; X.biz.push(ri.data); }
      S.busy = false; closeSheet(); render(); toast('저장했습니다');
    } catch (er) { S.busy = false; btn.disabled = false; toast(/row-level|permission|42501/.test((er && er.message) || '') ? '이 공간에 기록할 권한이 없습니다' : '저장하지 못했습니다'); }
  }
  async function famDel(btn) {
    if (!btn.getAttribute('data-sure')) { btn.setAttribute('data-sure', '1'); btn.textContent = '한 번 더 누르면 이 공간에서 삭제합니다'; return; }
    if (S.busy) return; S.busy = true; btn.disabled = true;
    try { var tf0 = X.biz.filter(function (x) { return x.id === S.edit; }); var r = await sb.from('biz_entries').delete().eq('id', S.edit).select('id'); if (r.error) throw r.error; if (!r.data || !r.data.length) throw new Error('삭제할 권한이 없습니다'); trashPut('biz', tf0, curSpace() ? curSpace().name : '', X.pid);
      X.biz = X.biz.filter(function (x) { return x.id !== S.edit; }); S.busy = false; closeSheet(); render(); toast('이 공간에서 삭제했습니다. 내 가계부의 기록은 그대로입니다'); }
    catch (er) { S.busy = false; btn.disabled = false; toast((er && er.message && /[가-힣]/.test(er.message)) ? er.message : '삭제하지 못했습니다'); }
  }
  /* 내 가계부에서 공유: 고른 기록만 그 공간 가계부에 복사해 올립니다. 분류는 이름이 같은 분류, 없으면 「기타」(수입은 「수입」) */
  function sharePick(pid) {
    var sp = spaces().filter(function (x) { return ledOf(x) === pid; })[0];
    if (!X.srcOk) return toast('공유 기능을 준비하고 있습니다. 서버 준비가 끝나면 쓸 수 있습니다');
    var done = {}; if (pid === X.pid) X.biz.forEach(function (e) { if (e.source_ref) done[e.source_ref.slice(5)] = 1; });
    var from = monthStart(YM, 2), rows = X.book.filter(function (r) { return r.date >= from && r.category !== 'bizexp'; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    S.share = { pid: pid, sel: {}, mode: 'copy' };
    openSheet('<span class="grip"></span><div class="sh-h"><b>' + esc(sp ? sp.name : '공간') + '에 공유</b>' + XB + '</div>'
      + '<span class="sub">내 가계부에서 이 공간에 보일 기록만 고릅니다. 고른 기록은 이 공간 사람들이 봅니다. 내 가계부에서 수정 · 삭제하면 여기도 함께 바뀝니다.</span>'
      + '<div class="seg2" role="group" aria-label="공유 또는 이전"><button type="button" data-shmode="copy" class="on">공간에 함께 기록 (내 가계부 유지)</button><button type="button" data-shmode="move">공간으로 이전 (내 가계부에서 제외)</button></div>'
      + '<input id="shQ" type="search" placeholder="검색 — 메모 · 분류" aria-label="공유할 기록 검색" style="width:100%;min-height:46px;border-radius:14px;border:1px solid var(--u-hair2);padding:0 14px;background:var(--u-surf);color:var(--u-ink);font:inherit;font-size:16px">'
      + '<div id="shList" class="list">' + (rows.length ? rows.map(function (r) { var inc = r.kind === 'income', on = done[r.id];
          return '<button type="button" class="li" data-shpick="' + esc(r.id) + '" data-q="' + esc(((r.memo || '') + ' ' + (CATN[r.category] || '')).toLowerCase()) + '" aria-pressed="false"' + (on ? ' disabled' : '') + ' style="border:0;background:none;width:100%;text-align:left;cursor:pointer;color:inherit;font:inherit' + (on ? ';opacity:.55' : '') + '"><span class="bdg shck" aria-hidden="true" style="background:none;border:2px solid var(--u-hair2)"></span><span class="t"><b style="font-size:15px">' + esc(r.memo || CATN[r.category] || '기록') + '</b><span class="sub">' + dLabel(r.date) + ' · ' + esc(CATN[r.category] || '') + (on ? ' · 이미 공유함' : '') + '</span></span><b class="' + (inc ? 'pos' : '') + '" style="flex:none">' + (inc ? '+' : '') + W(r.amount) + '</b></button>'; }).join('') : '<span class="sub">최근 3개월 내 가계부 기록이 없습니다.</span>') + '</div>'
      + '<button type="button" class="btn" data-shgo="1" disabled>선택한 기록 공유</button>', true);
  }
  function sharePaint() {
    var n = Object.keys(S.share.sel).length, b = document.querySelector('[data-shgo]'); if (b) { b.disabled = !n; var mv = S.share.mode === 'move'; b.textContent = n ? '고른 ' + n + '건 ' + (mv ? '이전' : '공유') : (mv ? '선택한 기록 이전' : '선택한 기록 공유'); }
    [].forEach.call(document.querySelectorAll('[data-shpick]'), function (x) { var on = !!S.share.sel[x.getAttribute('data-shpick')], ck = x.querySelector('.shck'); x.setAttribute('aria-pressed', on);
      if (ck) { ck.style.cssText = on ? 'background:var(--u-ink);color:var(--u-on);display:grid;place-items:center' : 'background:none;border:2px solid var(--u-hair2)'; ck.innerHTML = on ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg>' : ''; } });
  }
  document.addEventListener('input', function (e) { if (e.target && e.target.id === 'shQ') { var q = (e.target.value || '').trim().toLowerCase(); [].forEach.call(document.querySelectorAll('[data-shpick]'), function (x) { x.hidden = !!q && x.getAttribute('data-q').indexOf(q) < 0; }); } }, true);
  /* ---------- 다른 공간으로 옮기기(2026-11-23 대표 「나 · 가족 · 모임 · 사업 모두 내가 잘못 입력한 경우 이동할 수 있게」) ----------
     기록 수정 창의 「다른 공간으로 옮기기」 → 옮길 공간 고르기 → 같은 단추를 한 번 더 눌러야 옮김.
     옮길 곳에 먼저 새로 만들고, 그다음 원래 자리에서 지웁니다(지우기가 안 되면 새로 만든 것을 되돌려 두 번 남지 않게). 원래 줄은 휴지통에 보관.
     할부 · 계획과 이어진 줄 · 사업 생활비 인출 · 공유로 올라온 줄은 옮기지 않습니다(그쪽에서 고쳐야 어긋나지 않음). */
  function mvRo(nm) { nm = String(nm || ''); var cc = nm.charCodeAt(nm.length - 1) - 0xAC00, j = cc >= 0 && cc < 11172 ? cc % 28 : 0; return nm + (j === 0 || j === 8 ? '로' : '으로'); }
  function mvBtn(src) { return '<div class="shrow"><button type="button" class="shact" data-mvrec="' + esc(src) + '"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h13M13 7l5 5-5 5"/><path d="M4 6v12" opacity=".5"/></svg><span>다른 공간으로 옮기기</span><i aria-hidden="true">›</i></button></div>'; }   /* 2026-11-23 대표 「디자인 개선」: 떠 있던 알약 단추 → 창 아래 줄 단추(.shact) */
  function mvTargets(src) {
    var here = src.indexOf('book:') === 0 ? 'me' : X.pid, seen = {};
    return spaces().filter(function (x) {
      if (x.all) return false;
      if (x.kind === 'me') return here !== 'me' && !seen.me && (seen.me = 1);
      var l = ledOf(x); if (!l || l === here || seen[l]) return false; seen[l] = 1; return true;
    });
  }
  function mvWhy(src) {
    var id = src.slice(src.indexOf(':') + 1);
    if (src.indexOf('book:') === 0) {
      var r = X.book.filter(function (x) { return x.id === id; })[0]; if (!r) return '기록을 찾지 못했습니다';
      if (r.inst) return '할부로 남긴 기록은 옮길 수 없습니다. 할부를 지우고 그 공간에서 다시 기록해 주시길 바랍니다';
      if (r.link) return '사업 생활비 인출 기록은 옮길 수 없습니다';
      if (planLinked(r.id).length) return '계획과 이어진 기록은 옮길 수 없습니다. 계획에서 연결을 끊은 뒤 옮겨 주시길 바랍니다';
      return '';
    }
    var e = X.biz.filter(function (x) { return x.id === id; })[0]; if (!e) return '기록을 찾지 못했습니다';
    if (e.source_ref) return '내 가계부에서 공유한 기록은 내 가계부 쪽에서 옮기거나 공유를 취소해 주시길 바랍니다';
    if (X.items.some(function (i) { return i.note === 'biz:' + e.id; })) return '계획과 이어진 기록은 옮길 수 없습니다. 계획에서 연결을 끊은 뒤 옮겨 주시길 바랍니다';
    return '';
  }
  function mvSheet(src) {
    var why = mvWhy(src); if (why) return toast(why);
    var T = mvTargets(src); if (!T.length) return toast('옮길 수 있는 다른 공간이 없습니다');
    S.mvsrc = src;
    openSheet('<span class="grip"></span><div class="sh-h"><b>어느 공간으로 옮깁니까?</b>' + XB + '</div>'
      + T.map(function (x) { return '<button type="button" class="opt" data-mvrecto="' + esc(x.id) + '">' + avatar(x.kind, 36, x.id) + '<span style="flex:1;display:flex;flex-direction:column;text-align:left"><b>' + esc(x.name) + '</b>' + (spKindName(x) !== x.name ? '<span class="sub">' + esc(spKindName(x)) + '</span>' : '') + '</span><span aria-hidden="true">›</span></button>'; }).join('')
      + '<span class="sub" style="text-align:center">원래 공간의 기록은 휴지통에 보관됩니다.</span>');
  }
  async function mvCats(pid) { var rc = await sb.from('biz_categories').select('id,kind,name,archived').eq('profile_id', pid); if (rc.error) throw rc.error; return (rc.data || []).filter(function (c) { return !c.archived; }); }
  function mvPick(cs, inc, nm) {
    var ok = function (c) { return inc ? c.kind === 'revenue' : c.kind !== 'revenue'; };
    return cs.filter(function (c) { return ok(c) && c.name === nm; })[0] || cs.filter(function (c) { return ok(c) && c.name === '기타'; })[0] || cs.filter(ok)[0] || null;
  }
  async function mvDo(sid, btn) {
    var src = S.mvsrc, sp = spById(sid); if (!src || !sp || S.busy) return;
    if (btn.getAttribute('data-ok') !== '1') { [].forEach.call(document.querySelectorAll('[data-mvrecto][data-ok]'), function (x) { x.removeAttribute('data-ok'); var m = x.querySelector('.mvok'); if (m) m.remove(); }); btn.setAttribute('data-ok', '1'); var bb = btn.querySelector('b'); if (bb) bb.parentNode && !bb.parentNode.querySelector('.mvok') && bb.insertAdjacentHTML('afterend', '<span class="mvok">한 번 더 누르면 옮깁니다</span>'); return; }
    var why = mvWhy(src); if (why) return toast(why);
    var isBook = src.indexOf('book:') === 0, id = src.slice(src.indexOf(':') + 1);
    var r = isBook ? X.book.filter(function (x) { return x.id === id; })[0] : null, e = isBook ? null : X.biz.filter(function (x) { return x.id === id; })[0];
    var inc = isBook ? r.kind === 'income' : catKind(e.category_id) === 'revenue';
    var catName = isBook ? (CATN[r.category] || '') : ((X.cats.filter(function (c) { return c.id === e.category_id; })[0] || {}).name || '');
    var amount = Math.round(+(isBook ? r.amount : e.amount) || 0), date = String(isBook ? r.date : e.entry_date).slice(0, 10), memo = (isBook ? r.memo : e.memo) || '';
    S.busy = true; btn.disabled = true;
    var made = null;
    try {
      /* 1) 옮길 곳에 새로 만들기 */
      if (sp.kind === 'me') {
        var L = inc ? INC : EXP, hit = L.filter(function (c) { return c[1] === catName; })[0];
        made = { book: await addBook(inc ? 'income' : 'expense', date, amount, hit ? hit[0] : (inc ? 'etc_in' : 'etc'), memo || catName) };
      } else {
        var pid = ledOf(sp), cs = await mvCats(pid), c = mvPick(cs, inc, catName); if (!c) throw new Error('옮길 공간에 맞는 분류가 없습니다');
        var pf = X.profiles.filter(function (p) { return p.id === pid; })[0];
        var ri = await sb.from('biz_entries').insert({ user_id: pf ? pf.user_id : UID, profile_id: pid, category_id: c.id, entry_date: date, amount: amount, memo: (memo || catName).slice(0, 200) || null, created_by: UID }).select('id'); if (ri.error) throw ri.error;
        made = { biz: ri.data && ri.data[0] && ri.data[0].id };
      }
      /* 2) 원래 자리에서 지우기(휴지통에 보관) */
      if (isBook) { await syncOp('book', id, null, true); trashPut('book', [r], '다른 공간으로 옮김'); X.book = X.book.filter(function (x) { return x.id !== id; }); await shareFollow(id, null, true); }
      else { var rd = await sb.from('biz_entries').delete().eq('id', id).select('id,profile_id,category_id,entry_date,amount,memo,created_by,source_ref'); if (rd.error) throw rd.error; if (!rd.data || !rd.data.length) throw new Error('원래 공간에서 지울 권한이 없습니다'); trashPut('biz', rd.data, '다른 공간으로 옮김', rd.data[0].profile_id); X.biz = X.biz.filter(function (x) { return x.id !== id; }); }
      S.busy = false; S.mvsrc = null; closeSheet(); render();
      toast(mvRo(sp.name) + ' 옮겼습니다');
    } catch (er) {
      /* 새로 만든 것은 되돌림 — 두 번 남지 않게 */
      try { if (made && made.book) { await syncOp('book', made.book.id, null, true); X.book = X.book.filter(function (x) { return x.id !== made.book.id; }); } if (made && made.biz) await sb.from('biz_entries').delete().eq('id', made.biz); } catch (eR) {}
      S.busy = false; btn.disabled = false; btn.removeAttribute('data-ok');
      toast((er && er.message && /[가-힣]/.test(er.message)) ? er.message : '옮기지 못했습니다. 잠시 뒤 다시 해 주시길 바랍니다');
    }
  }
  async function shareTo(pid, ids) {
    var rc = await sb.from('biz_categories').select('id,kind,name,archived').eq('profile_id', pid); if (rc.error) throw rc.error;
    var cs = (rc.data || []).filter(function (c) { return !c.archived; }), pf = X.profiles.filter(function (p) { return p.id === pid; })[0];
    var pick = function (r) { var inc = r.kind === 'income', nm = CATN[r.category] || '', same = cs.filter(function (c) { return c.name === nm && (inc ? c.kind === 'revenue' : c.kind !== 'revenue'); })[0];
      return same || cs.filter(function (c) { return inc ? c.kind === 'revenue' : c.name === '기타' && c.kind !== 'revenue'; })[0] || cs.filter(function (c) { return inc ? c.kind === 'revenue' : c.kind !== 'revenue'; })[0]; };
    var rows = ids.map(function (id) { var r = X.book.filter(function (x) { return x.id === id; })[0]; if (!r) return null; var c = pick(r); if (!c) return null;
      return { user_id: pf ? pf.user_id : UID, profile_id: pid, category_id: c.id, entry_date: r.date, amount: Math.round(+r.amount || 0), memo: (r.memo || CATN[r.category] || '').slice(0, 200) || null, created_by: UID, source_ref: 'book:' + r.id }; }).filter(Boolean);
    if (!rows.length) throw new Error('공유할 기록의 분류를 이 공간에서 찾지 못했습니다');
    var ex = await sb.from('biz_entries').select('source_ref').eq('profile_id', pid).in('source_ref', rows.map(function (x) { return x.source_ref; })); if (ex.error) throw ex.error;
    var have = {}; (ex.data || []).forEach(function (x) { have[x.source_ref] = 1; }); rows = rows.filter(function (x) { return !have[x.source_ref]; }); if (!rows.length) return 0;
    var ri = await sb.from('biz_entries').insert(rows).select('id,category_id,entry_date,amount,memo,created_by,source_ref'); if (ri.error) throw ri.error;
    if (pid === X.pid) (ri.data || []).forEach(function (e) { if (!X.biz.some(function (x) { return x.id === e.id; })) X.biz.push(e); });
    return (ri.data || []).length;
  }
  /* 이전(2026-11-22 대표 「공유면 복제, 이전은 내 기록에서 아예 가족 기록으로」): 공간 가계부의 내 공유 줄을 공간 기록으로 바꾸고(source_ref 비움 — 더는 내 가계부를 따라가지 않음),
     내 가계부의 원래 줄은 지웁니다. 그래서 「나」와 공간에 같은 돈이 두 번 보이지 않습니다. 이용자가 「이전」을 직접 눌렀을 때만 */
  async function moveShared(pid, bookIds) {
    bookIds = (bookIds || []).filter(Boolean); if (!bookIds.length) return 0;
    var refs = bookIds.map(function (id) { return 'book:' + id; });
    var rs = await sb.from('biz_entries').select('id,source_ref').eq('profile_id', pid).eq('created_by', UID).in('source_ref', refs); if (rs.error) throw rs.error;
    var have = rs.data || []; if (!have.length) return 0;
    var ru = await sb.from('biz_entries').update({ source_ref: null }).in('id', have.map(function (x) { return x.id; })).eq('created_by', UID).select('id'); if (ru.error) throw ru.error;
    var moved = {}; (ru.data || []).forEach(function (x) { moved[x.id] = 1; });
    X.biz.forEach(function (e) { if (moved[e.id]) e.source_ref = null; });
    /* 공간 쪽 바꾸기가 된 줄만 내 가계부에서 지웁니다(안 된 줄은 그대로 둠) */
    var gone = have.filter(function (x) { return moved[x.id]; }).map(function (x) { return x.source_ref.slice(5); });
    if (!gone.length) return 0;
    for (var i = 0; i < gone.length; i += 40) { await syncOps(gone.slice(i, i + 40).map(function (id) { return ['book', id, null, true]; })); }
    X.book = X.book.filter(function (r) { return gone.indexOf(r.id) < 0; });
    /* 계획 항목이 옮긴 줄과 이어져 있었으면 공간 가계부 줄로 다시 이어 둠(2026-11-23 — 안 그러면 계획에서 「지출에도 기록하기」가 다시 떠 두 번 남을 수 있음) */
    for (var j = 0; j < have.length; j++) { var hv = have[j]; if (!moved[hv.id]) continue;
      var its = X.items.filter(function (it) { return it.note === hv.source_ref; }); if (!its.length) continue;
      try { var rr = await sb.from('ds_proj_items').update({ note: 'biz:' + hv.id }).eq('note', hv.source_ref).select('id'); if (!rr.error) its.forEach(function (it) { it.note = 'biz:' + hv.id; }); } catch (eR) {} }
    return (ru.data || []).length;
  }
  function myShared(pid) { return (pid === X.pid ? X.biz : []).filter(function (e) { return e.source_ref && /^book:/.test(e.source_ref) && e.created_by === UID && X.book.some(function (r) { return 'book:' + r.id === e.source_ref; }); }); }
  /* 공간 대시보드 위: 내 가계부와 겹치는(공유한) 줄이 있으면 한 번에 이전 — 두 번 눌러야 실행 */
  /* 중복으로 보이는 기록(2026-11-23 대표 「개선 필요한 건 다」): 이 공간 가계부의 지출과 내 가계부(「나」)의 지출이 같은 날 · 같은 금액이고 서로 이어져 있지 않으면 알려 줌.
     「내 가계부에서 제외」(두 번 눌러야 · 휴지통에 보관) 또는 「중복 아님」(이 기기에서 다시 묻지 않음). 저절로 지우지 않음 */
  function dupIgnKey() { return 'semteo.dupign.' + (UID || 'x'); }
  function dupIgn() { try { return JSON.parse(localStorage.getItem(dupIgnKey()) || '{}') || {}; } catch (e) { return {}; } }
  function dupPairs() {
    if (!X.pid) return []; var ign = dupIgn(), from = monthStart(YM, 2), linked = {}, used = {};
    X.biz.forEach(function (e) { if (e.source_ref && /^book:/.test(e.source_ref)) linked[e.source_ref.slice(5)] = 1; });
    var out = [];
    X.biz.forEach(function (e) {
      var k = catKind(e.category_id); if (k !== 'expense' && k !== 'cogs') return; if (e.source_ref || !e.entry_date || String(e.entry_date) < from || !(+e.amount > 0)) return;
      var r = X.book.filter(function (b) { return b.kind === 'expense' && !linked[b.id] && !used[b.id] && b.date === String(e.entry_date).slice(0, 10) && +b.amount === +e.amount && !ign[b.id + '|' + e.id]; })[0];
      if (r) { used[r.id] = 1; out.push({ b: r, e: e }); }
    });
    return out;
  }
  function dupCard() {
    var L = dupPairs(); if (!L.length) return '';
    return '<div class="card" style="gap:8px" data-ds-new="2026-11-23"><b style="font-size:15px">중복으로 보이는 기록 ' + L.length + '건</b><span class="sub">이 공간 가계부와 내 가계부(「나」)에 같은 날 · 같은 금액 지출이 따로 있습니다. 같은 지출이면 「내 가계부에서 제외」를 누르시길 바랍니다(지운 기록은 휴지통에서 30일 동안 복원할 수 있습니다).</span>'
      + '<div class="list">' + L.slice(0, 8).map(function (p) {
        return '<div class="li" style="gap:8px;flex-wrap:wrap"><span class="t" style="flex:1 1 100%"><b style="font-size:14.5px">' + esc(p.b.memo || CATN[p.b.category] || '지출') + ' · ' + W(+p.b.amount) + '</b><span class="sub">' + dLabel(p.b.date) + ' · 이 공간: ' + esc(p.e.memo || (X.cats.filter(function (c) { return c.id === p.e.category_id; })[0] || {}).name || '기록') + '</span></span>'
          + '<span style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;width:100%"><button type="button" class="pill" data-dupign="' + esc(p.b.id + '|' + p.e.id) + '">중복 아님</button><button type="button" class="pill" data-dupdel="' + esc(p.b.id) + '">내 가계부에서 제외</button></span></div>'; }).join('') + '</div></div>';
  }
  async function dupDel(btn) {
    var id = btn.getAttribute('data-dupdel'); if (S.busy) return;
    if (btn.getAttribute('data-armed') !== '1') { btn.setAttribute('data-armed', '1'); btn.textContent = '한 번 더 누르면 제외합니다'; return; }
    var r0 = X.book.filter(function (r) { return r.id === id; }); if (!r0.length) return;
    S.busy = true; btn.disabled = true;
    try { await syncOp('book', id, null, true); trashPut('book', r0, '중복 기록'); X.book = X.book.filter(function (r) { return r.id !== id; }); await shareFollow(id, null, true); S.busy = false; render(); toast('내 가계부에서 뺐습니다. 휴지통에서 되살릴 수 있습니다'); }
    catch (er) { S.busy = false; btn.disabled = false; toast((er && er.message && /[가-힣]/.test(er.message)) ? er.message : '제외하지 못했습니다'); }
  }
  /* 같은 가계부 안의 중복(2026-11-29 대표 「중복된 기록이 생기면 메시지를 띄워 하나만 남길지 · 그대로 둘지 선택」):
     같은 날 · 같은 금액 · 같은 분류인 두 줄 — 적은 사람이 다르면 그것만으로, 같은 사람이면 메모까지 같을 때만 묻습니다(할부 · 공유해 올린 줄은 빼고).
     창(sheetDup)은 하루에 한 번, 고르지 않고 닫으면 대시보드의 「중복으로 보이는 기록」 칸에 남습니다. 저절로 지우지 않고, 「하나만 남기기」는 두 번 눌러야 · 휴지통 30일 */
  function dupSame() {
    var ign = dupIgn(), from = monthStart(YM, 2), out = [], seen = {}, nm = function (v) { return String(v || '').replace(/\s+/g, '').toLowerCase(); };
    var push = function (k, a, b) { var key = k + ':' + [a.id, b.id].sort().join('|'); if (ign[key] || seen[a.id] || seen[b.id]) return; seen[a.id] = seen[b.id] = 1; out.push({ k: k, key: key, a: a, b: b }); };
    if (S.sp !== 'me' && X.pid) {
      var L = X.biz.filter(function (e) { return e.entry_date && String(e.entry_date) >= from && +e.amount > 0 && !e.source_ref && !/\(할부/.test(e.memo || ''); }), g = {};
      L.forEach(function (e) { var k = String(e.entry_date).slice(0, 10) + '|' + (+e.amount) + '|' + e.category_id; (g[k] = g[k] || []).push(e); });
      Object.keys(g).forEach(function (k) { var a = g[k]; for (var i = 0; i < a.length; i++) for (var j = i + 1; j < a.length; j++) { if (a[i].created_by !== a[j].created_by || nm(a[i].memo) === nm(a[j].memo)) { var mineI = a[i].created_by === UID && a[j].created_by !== UID; push('biz', mineI ? a[j] : a[i], mineI ? a[i] : a[j]); } }   /* a = 남는 줄, b = 빼는 줄 — 한쪽만 내 기록이면 내 기록을 뺌(남의 기록은 삭제 권한이 있을 때만 서버가 허락) */ });
    } else if (S.sp === 'me') {
      var B = X.book.filter(function (r) { return r.date && r.date >= from && +r.amount > 0 && (r.kind === 'expense' || r.kind === 'income') && !/\(할부/.test(r.memo || ''); }), h = {};
      B.forEach(function (r) { var k = r.date + '|' + (+r.amount) + '|' + r.kind + '|' + (r.category || ''); (h[k] = h[k] || []).push(r); });
      Object.keys(h).forEach(function (k) { var a = h[k]; for (var i = 0; i < a.length; i++) for (var j = i + 1; j < a.length; j++) { if (nm(a[i].memo) === nm(a[j].memo)) push('book', a[i], a[j]); } });
    }
    return out;
  }
  function dupWho(uid) { if (!uid || uid === UID) return '내 기록'; var m = (X.bizMem || []).filter(function (x) { return x.user_id === uid; })[0]; return (m && m.display_name ? m.display_name : '구성원') + ' 님 기록'; }
  function dupRowTx(p, r) {
    if (p.k === 'biz') return '<span class="t"><b style="font-size:14.5px">' + esc(r.memo || (X.cats.filter(function (c) { return c.id === r.category_id; })[0] || {}).name || '기록') + ' · ' + W(+r.amount) + '</b><span class="sub">' + dLabel(String(r.entry_date).slice(0, 10)) + ' · ' + esc(dupWho(r.created_by)) + '</span></span>';
    return '<span class="t"><b style="font-size:14.5px">' + esc(r.memo || CATN[r.category] || (r.kind === 'income' ? '수입' : '지출')) + ' · ' + W(+r.amount) + '</b><span class="sub">' + dLabel(r.date) + ' · ' + esc(CATN[r.category] || '') + '</span></span>';
  }
  function dupSameList(L) {
    return L.slice(0, 6).map(function (p) {
      return '<div class="li" style="gap:8px;flex-wrap:wrap;align-items:flex-start" data-dupsrow="' + esc(p.key) + '"><span style="flex:1 1 100%;display:flex;flex-direction:column;gap:6px"><span style="display:flex;gap:8px;align-items:center"><span class="tag" style="flex:none;background:var(--u-soft);color:var(--u-acc)">남김</span>' + dupRowTx(p, p.a) + '</span><span style="display:flex;gap:8px;align-items:center;opacity:.72"><span class="tag" style="flex:none;background:var(--u-bg);color:var(--u-mid)">뺄 기록</span>' + dupRowTx(p, p.b) + '</span></span>'
        + '<span style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;width:100%"><button type="button" class="pill" data-dupskeep="' + esc(p.key) + '">그대로 두기</button><button type="button" class="pill" data-dupsone="' + esc(p.key) + '">하나만 남기기</button></span></div>'; }).join('');
  }
  function dupSameCard() {
    var L = dupSame(); if (!L.length) return '';
    return '<div class="card" style="gap:8px" data-ds-new="2026-11-29" data-no-fold="1"><b style="font-size:15px">중복으로 보이는 기록 ' + L.length + '건</b><span class="sub">같은 날 · 같은 금액 · 같은 분류로 두 번 남은 기록입니다.</span><div class="list">' + dupSameList(L) + '</div></div>';
  }
  function dupAskKey() { return 'semteo.dupask.' + (UID || 'x'); }
  function dupAsk() {
    try {
      if (!X.loaded || !UID || window.top !== window || ledNoView()) return;
      var L = dupSame(); if (!L.length) return;
      var sig = TODAY + '|' + (S.spid || S.sp); if (localStorage.getItem(dupAskKey()) === sig) return;
      if (!$('sheetWrap').hidden || document.querySelector('.ds-help-intro,#ds-help-intro,.dsq[open],#fam-sh,#ds-load,#gr-pick,.dsv-ov,#ds-acsh,#t1-ov,.t1-ov')) return;
      localStorage.setItem(dupAskKey(), sig); sheetDup();
    } catch (e) {}
  }
  function sheetDup() {
    var L = dupSame(); if (!L.length) { if ($('dupSheet')) closeSheet(); return; }
    openSheet('<span class="grip"></span><div class="sh-h"><b>중복으로 보이는 기록 ' + L.length + '건</b>' + XB + '</div><span class="sub" id="dupSheet">같은 기록이 두 번 남은 것으로 보입니다. 하나만 남길지, 그대로 둘지 골라 주시길 바랍니다. 뺀 기록은 휴지통에서 30일 동안 복원할 수 있습니다.</span><div class="list">' + dupSameList(L) + '</div><button type="button" class="btn ghost" data-close="1">나중에 고르기</button>');
  }
  function dupAfter() { render(); if ($('dupSheet')) sheetDup(); }
  function dupKeep(key) { var ig = dupIgn(); ig[key] = 1; try { localStorage.setItem(dupIgnKey(), JSON.stringify(ig)); } catch (e) {} dupAfter(); toast('그대로 두었습니다. 다시 묻지 않습니다'); }
  async function dupOne(btn) {
    var key = btn.getAttribute('data-dupsone'), p = dupSame().filter(function (x) { return x.key === key; })[0]; if (!p || S.busy) return;
    if (btn.getAttribute('data-armed') !== '1') { btn.setAttribute('data-armed', '1'); btn.textContent = '한 번 더 누르면 하나만 남깁니다'; return; }
    S.busy = true; btn.disabled = true;
    try {
      if (p.k === 'biz') {
        var gone = p.b;
        var r = await sb.from('biz_entries').delete().eq('id', gone.id).select('id'); if (r.error) throw r.error;
        if (!r.data || !r.data.length) throw new Error('이 기록을 삭제할 권한이 없습니다. 기록한 분께 부탁하시길 바랍니다');
        trashPut('biz', [gone], curSpace() ? curSpace().name : '', X.pid); X.biz = X.biz.filter(function (x) { return x.id !== gone.id; });
      } else {
        await syncOp('book', p.b.id, null, true); trashPut('book', [p.b], '중복 기록'); X.book = X.book.filter(function (x) { return x.id !== p.b.id; }); await shareFollow(p.b.id, null, true);
      }
      S.busy = false; dupAfter(); toast('하나만 남겼습니다. 휴지통에서 되살릴 수 있습니다');
    } catch (er) { S.busy = false; btn.disabled = false; btn.removeAttribute('data-armed'); btn.textContent = '하나만 남기기'; toast((er && er.message && /[가-힣]/.test(er.message)) ? er.message : '빼지 못했습니다'); }
  }
  function moveAllCard() {
    var L = myShared(X.pid); if (!L.length || !X.pid) return '';
    var sum = L.reduce(function (t, e) { return t + (+e.amount || 0); }, 0);
    return '<div class="card hl" style="gap:8px" data-ds-new="2026-11-22"><b style="font-size:15px">내 가계부와 중복된 기록 ' + L.length + '건 · ' + W(sum) + '</b><span class="sub">「내 가계부에서 공유」로 올린 기록은 「나」와 이 공간에 함께 보여 합계가 두 번 셀 수 있습니다. 이전하면 내 가계부에서 빠지고 이 공간 기록으로만 남습니다.</span><button type="button" class="btn ghost" data-moveall="' + esc(X.pid) + '">모두 이 공간으로 이전</button></div>';
  }
  /* 내 가계부에서 수정 · 삭제하면 내가 공유해 올린 것도 따라갑니다(내가 올린 줄만) */
  /* 계획에 불러온 지출도 따라 바뀜(2026-11-20 대표 「ㅇㅇ」): 가계부 줄을 고치면 그 줄을 불러온 계획 지출(note 'book:번호')의 이름 · 금액 · 날짜도 같이,
     가계부 줄을 삭제하면 계획의 그 줄도 함께 뺍니다(이용자가 가계부에서 직접 두 번 눌러 삭제했을 때만) */
  /* 계획 항목 ↔ 가계부 줄 따라가기(2026-11-23 대표 「연동된 게 많아서 한쪽에서 처리하면 다른 쪽은 막아 줘야」):
     ref 는 'book:번호'(내 가계부) 또는 'biz:번호'(공간 가계부). 가계부에서 불러온 줄(link_svc asset)은 이름 · 금액 · 날짜를 함께 바꾸고, 지우면 계획에서도 지움.
     계획에서 직접 만든 항목은 금액 · 날짜만 맞추고, 가계부 줄이 지워지면 항목은 남기고 이음만 풂(다시 「지출에도 기록하기」를 할 수 있게) */
  function planLinked(id) { return X.items.filter(function (i) { return i.note === 'book:' + id; }); }
  async function itemFollow(ref, r, gone) {
    var ls = X.items.filter(function (i) { return i.note === ref; }); if (!ls.length) return 0;
    var n = 0;
    for (var k = 0; k < ls.length; k++) { var it = ls[k];
      try {
        if (gone) {
          if (it.link_svc === 'asset') { var d0 = await sb.from('ds_proj_items').delete().eq('id', it.id).select('id'); if (d0.error) throw d0.error; if (d0.data && d0.data.length) { X.items = X.items.filter(function (x) { return x.id !== it.id; }); n++; } }
          else { var c0 = await sb.from('ds_proj_items').update({ note: null }).eq('id', it.id).select('id'); if (c0.error) throw c0.error; if (c0.data && c0.data.length) { it.note = null; n++; } }
        } else {
          var up = { amount: Math.round(+r.amount || 0), due_on: r.date }; if (it.link_svc === 'asset' && r.title) up.title = String(r.title).slice(0, 120);
          if (+it.amount === up.amount && it.due_on === up.due_on && (!up.title || up.title === it.title)) continue;
          var u0 = await sb.from('ds_proj_items').update(up).eq('id', it.id).select('id'); if (u0.error) throw u0.error; if (u0.data && u0.data.length) { Object.assign(it, up); n++; }
        }
      } catch (e) { toast('계획에 이어진 항목은 바꾸지 못했습니다. 계획 화면에서 확인해 주시길 바랍니다'); }
    }
    return n;
  }
  function planFollow(id, r, gone) { return itemFollow('book:' + id, gone ? null : { amount: r.amount, date: r.date, title: r.memo || CATN[r.category] || '지출' }, gone); }
  async function shareFollow(id, r, gone) {
    await planFollow(id, r, gone);
    if (!X.srcOk || !id) return;
    try {
      var q = sb.from('biz_entries'); var ref = 'book:' + id;
      if (gone) await q.delete().eq('source_ref', ref).eq('created_by', UID);
      else await q.update({ entry_date: r.date, amount: Math.round(+r.amount || 0), memo: (r.memo || CATN[r.category] || '').slice(0, 200) || null }).eq('source_ref', ref).eq('created_by', UID);
      X.biz.forEach(function (e) { if (e.source_ref === ref && e.created_by === UID && !gone) { e.entry_date = r.date; e.amount = r.amount; e.memo = r.memo || CATN[r.category] || null; } });
      if (gone) X.biz = X.biz.filter(function (e) { return !(e.source_ref === ref && e.created_by === UID); });
    } catch (e) {}
  }
  function weeks(ym) {
    var out = [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0]];
    X.biz.forEach(function (e) { if (!inYM(e.entry_date, ym)) return; var w = Math.min(4, Math.floor((+e.entry_date.slice(8, 10) - 1) / 7)), k = catKind(e.category_id); if (k === 'revenue') out[w][0] += +e.amount; else if (k) out[w][1] += +e.amount; });
    if (!out[4][0] && !out[4][1]) out.pop();
    return out;
  }
  function vStore() {
    if (X.err.biz && !X.profiles.length) return errNote(['biz']);
    if (!X.pid) return noBiz() + plansBlock('store');
    var rv = bizRev(), cs = bizCost(), wk = weeks(YM), mx = Math.max.apply(null, wk.map(function (w) { return Math.max(w[0], w[1]); }).concat([1]));
    var bars = wk.map(function (w) { return '<div style="display:flex;gap:4px;align-items:flex-end;justify-content:center;height:100%"><span style="width:14px;height:' + PCT(w[0], mx) + '%;background:var(--s-store);border-radius:4px 4px 0 0"></span><span style="width:14px;height:' + PCT(w[1], mx) + '%;background:var(--s-store-2);border-radius:4px 4px 0 0"></span></div>'; }).join('');
    var prof = X.profiles.filter(function (p) { return p.id === X.pid; })[0] || {}, taken = drawTaken();
    return moveAllCard() + dupCard() + '<div class="card" data-fold-label="이번 달 매출 · 비용"><div class="row"><b style="font-size:15px">' + esc(prof.name || '내 사업') + '</b><span class="sub">' + mLabel(YM) + '</span></div><div class="grid2 kv3" style="grid-template-columns:repeat(3,minmax(0,1fr))"><span style="display:flex;flex-direction:column"><span class="sub">매출</span><b class="mid">' + W(rv) + '</b></span><span style="display:flex;flex-direction:column"><span class="sub">비용</span><b class="mid">' + W(cs) + '</b></span><span style="display:flex;flex-direction:column"><span class="sub">손익</span><b class="mid" style="color:' + (rv - cs < 0 ? 'var(--u-err)' : 'var(--s-store)') + '">' + W(rv - cs) + '</b></span></div>'
      + '<div role="img" aria-label="주별 매출과 비용" style="display:grid;grid-template-columns:repeat(' + wk.length + ',minmax(0,1fr));gap:10px;align-items:end;height:110px;border-bottom:1px solid var(--u-hair);padding:0 6px">' + bars + '</div>'
      + '<div style="display:grid;grid-template-columns:repeat(' + wk.length + ',minmax(0,1fr));font-size:12px;color:var(--u-ink2);text-align:center">' + wk.map(function (w, i) { return '<span>' + (i + 1) + '주</span>'; }).join('') + '</div>'
      + '<div class="legend" style="grid-template-columns:auto auto;justify-content:start;gap:4px 14px"><span><b style="background:var(--s-store)"></b>매출</span><span><b style="background:var(--s-store-2)"></b>비용</span></div>'
      + '<button type="button" class="lnk" data-mgo="biz" style="align-self:flex-start">기록 전체 보기 ›</button></div>' + profitCard()
      + (function () { var dl = drawList(YM);   /* 인출은 할 때마다 한 줄씩 쌓입니다(2026-11-20 대표 「인출 내역도 쌓이는 거 맞지」) */
        return '<div class="card"><b class="mid">생활비 인출 <details class="dsq"><summary aria-label="설명 보기">?</summary><div>사업 비용으로 세지 않고, 내 가계부 수입(사업소득)으로 한 번만 남깁니다. 인출 창에서 「함께 보기」를 고른 인출만 이 사업 공간 사람에게 날짜 · 금액이 보입니다.</div></details></b><div class="row"><span>이번 달 내 가계부 반영액</span><b>' + W(taken) + '</b></div>'
          + (dl.length ? '<div class="list" data-ds-new="2026-11-20">' + dl.map(function (r) { return '<button type="button" class="li" data-drawed="' + esc(r.id) + '" style="border:0;background:none;width:100%;text-align:left;cursor:pointer;color:inherit;font:inherit"><span class="t"><span style="font-size:15px">' + esc(dLabel(r.date)) + ' 인출</span><span class="sub">내 가계부 수입 · 사업소득' + (drawShared(r.id) ? ' · 함께 보기' : '') + '</span></span><b>' + W(r.amount) + '</b></button>'; }).join('') + '</div>' : '')
          + (function () { var ot = drawOthers(YM); if (!ot.length) return ''; var sum = ot.reduce(function (t, r) { return t + (+r.data.a || 0); }, 0);
            return '<div class="row" style="border-top:1px solid var(--u-hair);padding-top:8px"><span>함께 쓰는 사람의 인출</span><b>' + W(sum) + '</b></div><div class="list" data-ds-new="2026-11-25">' + ot.map(function (r) { return '<div class="li"><span class="t"><span style="font-size:15px">' + esc(dLabel(r.data.d)) + ' · ' + esc(memName(r.owner_id)) + '</span><span class="sub">그 사람의 내 가계부 수입</span></span><b>' + W(r.data.a) + '</b></div>'; }).join('') + '</div>'; })()
          + '<span class="sub">내 가계부 수입으로 남는 기록이며, 실제 계좌의 돈은 움직이지 않습니다.</span><button type="button" class="btn" data-draw="1">인출 기록</button></div>'; })()
      + plansBlock('store') + upcoming('store') + errNote(['biz']);
  }
  /* 영업이익: 매출 − 원가 − 비용(매출·손익과 같은 나눔) */
  function profitCard() {
    var rv = bizRev(), cg = bizSum(YM, ['cogs']), ex = bizSum(YM, ['expense']), gp = rv - cg, op = gp - ex;
    var row = function (l, v, b, c) { return '<div class="row" style="border-top:1px solid var(--u-hair);padding-top:8px"><span' + (b ? ' style="font-weight:800"' : '') + '>' + l + '</span><b style="' + (c ? 'color:' + c : '') + '">' + W(v) + '</b></div>'; };
    var by = {}; X.biz.forEach(function (e) { if (!inYM(e.entry_date)) return; var c = X.cats.filter(function (x) { return x.id === e.category_id; })[0]; if (!c || c.kind === 'revenue') return; by[c.name] = (by[c.name] || 0) + +e.amount; });
    var top = Object.keys(by).sort(function (a, b) { return by[b] - by[a]; }).slice(0, 4);
    return '<div class="card" style="gap:6px"><b style="font-size:15px">' + mLabel(YM) + ' 영업이익</b>' + row('매출', rv) + row('원가', -cg) + row('매출총이익', gp, true) + row('비용', -ex) + row('영업이익', op, true, op < 0 ? 'var(--u-err)' : 'var(--s-store)')
      + (rv ? '<span class="sub">영업이익률 ' + Math.round(op / rv * 100) + '%</span>' : '')
      + (top.length ? '<span class="sub" style="margin-top:4px">지출 상위 분류: ' + top.map(function (k) { return esc(k) + ' ' + W(by[k]); }).join(' · ') + '</span>' : '')
      + '<span class="sub">세금은 넣지 않은 금액입니다(참고용).</span></div>';
  }
