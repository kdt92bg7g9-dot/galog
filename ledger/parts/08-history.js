  /* ---------- 금액 내역(날짜별로 쌓기) — 옛 가계부 앱 AmountHistoryPanel 과 같은 규칙(2026-11-20 대표 「변동 고정비 누적 기록 모듈이 없어졌네」) ----------
     · 매월 금액이 바뀌는 고정비(관리비 · 가스비 등)는 낸 금액을 날짜별로 쌓고, 그 달의 가장 늦은 값이 그 달 금액, 가장 최근 값이 지금 금액.
     · 현금 · 투자자산은 잔액 · 평가금액을 날짜별로 쌓고, 가장 최근 값이 잔액(구매 가격 칸)이 됩니다.
     · 이용자가 넣은 값만 씁니다(빈 달을 지어내지 않음). 같은 날짜에 다시 넣으면 그 날짜 값을 바꿉니다. 오늘 이후 날짜는 넣지 않습니다. */
  var isValAsset = function (a) { return a && (a.category === 'cash' || a.category === 'investment'); };
  function histBox(a) {
    var val0 = isValAsset(a), L = histList(a), all = S.histAll === a.id, rows = all ? L : L.slice(0, 6), md = function (d) { return +d.slice(5, 7) + '월 ' + +d.slice(8, 10) + '일'; };
    var past = L.filter(function (e) { return e.date <= TODAY; }), cur = past[0], prev = past[1], tr = '';
    if (!val0 && cur && prev) {
      var diff = cur.amount - prev.amount, pct = prev.amount ? Math.round(diff / prev.amount * 100) : null, rest = past.slice(1, 4), avg = rest.length >= 2 ? Math.round(rest.reduce(function (s, e) { return s + e.amount; }, 0) / rest.length) : null, ap = avg ? Math.round((cur.amount - avg) / avg * 100) : null;
      tr = '<div class="note" style="flex-direction:column;align-items:flex-start;gap:2px"><b style="color:' + (diff > 0 ? 'var(--u-err)' : diff < 0 ? 'var(--s-fam)' : 'var(--u-ink)') + '">' + (diff === 0 ? '지난번과 같습니다.' : '지난번보다 ' + W(Math.abs(diff)) + (pct !== null ? ' (' + Math.abs(pct) + '%)' : '') + (diff > 0 ? ' 늘었습니다.' : ' 줄었습니다.')) + '</b>'
        + '<span class="sub">' + md(prev.date) + ' ' + W(prev.amount) + ' → ' + md(cur.date) + ' ' + W(cur.amount) + '</span>'
        + (avg !== null ? '<span class="sub">그 전 ' + rest.length + '번 평균 ' + W(avg) + (ap === 0 ? '과 같은 수준입니다.' : '보다 ' + Math.abs(ap) + '% ' + (ap > 0 ? '많습니다.' : '적습니다.')) + '</span>' : '') + '</div>';
    }
    return '<div class="card" style="gap:10px" data-ds-new="2026-11-20" data-no-report><div class="row"><b style="font-size:15px">' + (val0 ? '잔액 · 평가금액 내역' : '낸 금액 내역') + '</b>' + (cur ? '<span class="sub">최근 ' + W(cur.amount) + '</span>' : '') + '</div>'
      + '<span class="sub">' + (val0 ? '날짜별로 쌓아 두면 가장 최근 값이 잔액으로 쓰입니다. 이전 값은 그대로 남습니다.' : '낸 금액을 날짜별로 쌓아 두면 그 달의 금액과 월별 합계에 쓰이고, 지난번과 비교해 드립니다.') + '</span>' + tr
      + '<div class="grid2">' + F('hDate', '날짜', '<input id="hDate" type="date" value="' + TODAY + '" max="' + TODAY + '">') + F('hAmt', val0 ? '잔액 · 평가금액' : '낸 금액', numIn('hAmt', '', '금액')) + '</div>'
      + '<button type="button" class="btn ghost" data-hadd="' + esc(a.id) + '">' + (val0 ? '잔액 내역 추가' : '이번 금액 추가') + '</button>'
      + (L.length ? '<div style="display:flex;flex-direction:column">' + rows.map(function (e, i) { var older = L[L.indexOf(e) + 1], d = older ? e.amount - older.amount : 0;
          return '<div class="row" style="border-top:1px solid var(--u-hair);padding:8px 0;gap:10px;justify-content:flex-start"><span class="sub" style="width:82px;flex:none">' + e.date.replace(/-/g, '.') + '</span><b style="flex:1">' + W(e.amount) + (d ? ' <span style="font-size:12px;color:' + (d > 0 ? 'var(--u-err)' : 'var(--s-fam)') + '">' + (d > 0 ? '↑' : '↓') + W(Math.abs(d)) + '</span>' : '') + (i === 0 ? ' <span class="chip" style="font-size:11px">최근</span>' : '') + '</b>'
            + '<button type="button" class="lnk" data-hdel="' + esc(a.id) + '" data-hd="' + e.date + '" aria-label="' + e.date.replace(/-/g, '.') + ' 내역 삭제" style="min-width:40px;min-height:40px;color:var(--u-mid)">✕</button></div>'; }).join('')
        + (L.length > 6 ? '<button type="button" class="lnk" data-hall="' + esc(a.id) + '" style="align-self:flex-start">' + (all ? '접기' : '전체 ' + L.length + '건 보기') + '</button>' : '') + '</div>'
        : '<span class="sub">아직 쌓인 내역이 없습니다. 날짜와 금액을 넣으면 가장 최근 값이 지금 값으로 쓰입니다.</span>')
      + '</div>';
  }
  function histReopen(a) { var sc = $('sheet') ? $('sheet').scrollTop : 0; if (isValAsset(a)) editAsset(a.id); else editFixed(a.id); var put = function () { try { $('sheet').scrollTop = sc; } catch (e) {} }; put(); setTimeout(put, 60); }
  async function histSave(a, next, msg) {
    var v = JSON.parse(JSON.stringify(a)); v.amountHistory = next; v.updatedAt = new Date().toISOString(); v.updatedBy = UID;
    if (isValAsset(a)) { var top = Object.keys(next).filter(function (d) { return d <= TODAY; }).sort().reverse()[0]; if (top) { v.purchasePrice = next[top]; v.purchaseDate = top; v.purchaseDateUnknown = false; } }
    S.busy = true; try { await syncOp('assets', a.id, v); Object.assign(a, v); if (!Object.keys(next).length) delete a.amountHistory; S.busy = false;
      /* 고정비 낸 금액을 넣으면 창을 닫고 고정비 목록의 그 줄로(2026-11-22 대표 「기록되면 기록 목록으로」) — 잔액 · 평가금액 내역은 지금처럼 창에 남음 */
      if (!isValAsset(a) && a.category === 'fixedcost') { closeSheet(); render(); try { var fr = document.querySelector('.fxr[data-efixed="' + a.id + '"]'); if (fr) { fr.scrollIntoView({ block: 'center' }); fr.classList.add('ds-saved'); } } catch (e) {} toast(msg + ' · 이번 달 금액에 반영했습니다'); }
      else { histReopen(a); render(); toast(msg); } }
    catch (er) { S.busy = false; toast((er && er.message && /[가-힣]/.test(er.message)) ? er.message : '저장하지 못했습니다'); }
  }
  function histAdd(btn) {
    var a = X.assets.filter(function (x) { return x.id === btn.getAttribute('data-hadd'); })[0]; if (!a || S.busy) return;
    var d = val('hDate'), n = numv('hAmt');
    if (!okDate(d)) return toast('날짜를 선택해 주시길 바랍니다'); if (d > TODAY) return toast('오늘 이후 날짜는 넣을 수 없습니다'); if (!(n > 0)) return toast('금액을 입력해 주시길 바랍니다');
    var h = {}; histList(a).forEach(function (e) { h[e.date] = e.amount; }); var had = h[d] != null; h[d] = Math.round(n);
    histSave(a, h, d.replace(/-/g, '.') + (had ? ' 값을 바꿨습니다' : ' 내역을 추가했습니다'));
  }
  function histDel(btn) {
    var a = X.assets.filter(function (x) { return x.id === btn.getAttribute('data-hdel'); })[0], d = btn.getAttribute('data-hd'); if (!a || S.busy) return;
    if (btn.getAttribute('data-sure') !== '1') { btn.setAttribute('data-sure', '1'); btn.textContent = '삭제'; btn.style.color = 'var(--u-err)'; return; }
    var h = {}; histList(a).forEach(function (e) { if (e.date !== d) h[e.date] = e.amount; });
    histSave(a, h, d.replace(/-/g, '.') + ' 내역을 삭제했습니다');
  }
  /* 매월 같은 고정비 → 매월 변동. 지금 금액이 있으면 그 값을 첫 내역으로 남깁니다(없는 값은 지어내지 않음). */
  async function histConvert(btn) {
    var a = X.assets.filter(function (x) { return x.id === S.edit; })[0]; if (!a || S.busy) return;
    if (btn.getAttribute('data-sure') !== '1') { btn.setAttribute('data-sure', '1'); var sp1 = btn.querySelector('span'); (sp1 || btn).textContent = '한 번 더 누르면 매월 변동으로 바꿉니다 · 지금 금액 ' + W(+a.purchasePrice || 0) + '이 첫 내역으로 남습니다'; return; }
    var p = +a.purchasePrice || 0, d = a.purchaseDate && okDate(a.purchaseDate) && !a.purchaseDateUnknown && a.purchaseDate <= TODAY ? a.purchaseDate : TODAY;
    var v = JSON.parse(JSON.stringify(a)); v.amountVariability = 'variable'; v.amountHistory = (p > 0 && (!a.billingCycle || a.billingCycle === 'monthly')) ? (function () { var o = {}; o[d] = Math.round(p); return o; })() : {}; v.updatedAt = new Date().toISOString(); v.updatedBy = UID;
    S.busy = true; try { await syncOp('assets', a.id, v); Object.assign(a, v); S.busy = false; editFixed(a.id); render(); toast('매월 변동으로 바꿨습니다. 낸 금액을 날짜별로 쌓아 가시길 바랍니다'); }
    catch (er) { S.busy = false; toast((er && er.message && /[가-힣]/.test(er.message)) ? er.message : '저장하지 못했습니다'); }
  }
  /* 매월 변동 → 매월 같음(2026-11-22 대표 「변동이 아닌 고정으로도 변경 가능하게」): 가장 최근에 쌓은 금액을 매달 금액으로 채워 일반 수정 창을 엽니다. 쌓아 둔 내역은 지우지 않고 보관 */
  async function histToSame(btn) {
    var a = X.assets.filter(function (x) { return x.id === S.edit; })[0]; if (!a || S.busy) return;
    var H = a.amountHistory || {}, ks = Object.keys(H).filter(function (k) { return +H[k] > 0; }).sort(), last = ks.length ? Math.round(+H[ks[ks.length - 1]]) : 0;
    if (btn.getAttribute('data-sure') !== '1') { btn.setAttribute('data-sure', '1'); btn.textContent = '한 번 더 누르면 매달 같은 금액으로 바꿉니다' + (last ? ' · 최근 금액 ' + W(last) + '으로 채웁니다' : ''); return; }
    var v = JSON.parse(JSON.stringify(a)); v.amountVariability = 'same'; v.billingCycle = v.billingCycle || 'monthly'; if (last) v.purchasePrice = last; v.updatedAt = new Date().toISOString(); v.updatedBy = UID;
    S.busy = true; try { await syncOp('assets', a.id, v); Object.assign(a, v); S.busy = false; editFixed(a.id); render(); toast(last ? '매달 같은 금액으로 바꿨습니다. 금액을 확인해 주시길 바랍니다' : '매달 같은 금액으로 바꿨습니다. 금액을 넣고 저장해 주시길 바랍니다'); }
    catch (er) { S.busy = false; toast((er && er.message && /[가-힣]/.test(er.message)) ? er.message : '저장하지 못했습니다'); }
  }
  /* 고정비 찾아 주기(2026-11-23 대표 「개선 다」): 지난 4달 안에 3달 넘게 같은 이름 · 비슷한 금액(±15%)으로 나간 지출을 고정비 후보로 보여 줌.
     「고정비로 등록」을 누르면 칸을 채운 고정비 창을 열고, 저장은 이용자가 누를 때만. 「고정비 아님」은 이 기기에서 다시 묻지 않음 */
  function fxHintIgnKey() { return 'semteo.fxhint.' + (UID || 'x'); }
  function fxHints() {
    var ign = {}; try { ign = JSON.parse(localStorage.getItem(fxHintIgnKey()) || '{}') || {}; } catch (e) {}
    var from = monthStart(YM, 3), have = {}, G = {};
    X.assets.forEach(function (a) { if (isFixed(a)) have[String(a.name || '').replace(/[\s\d]/g, '').toLowerCase()] = 1; });
    X.book.forEach(function (r) {
      if (r.kind !== 'expense' || NOSPEND[r.category] || r.inst || !r.date || r.date < from || !(+r.amount > 0)) return;
      var k = String(r.memo || '').replace(/[0-9,.\-_()[\]·]/g, ' ').trim().split(/\s+/)[0] || ''; k = k.toLowerCase(); if (k.length < 2) return;
      (G[k] = G[k] || []).push(r);
    });
    return Object.keys(G).map(function (k) {
      var L = G[k], ms = {}; L.forEach(function (r) { ms[r.date.slice(0, 7)] = 1; }); var n = Object.keys(ms).length; if (n < 3 || ign[k] || have[k.replace(/\s/g, '')]) return null;
      var am = L.map(function (r) { return +r.amount; }), mx = Math.max.apply(null, am), mn = Math.min.apply(null, am); if (mx > mn * 1.15) return null;
      var last = L.slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; })[0];
      return { k: k, name: String(last.memo || k).replace(/\s*[\d,]+\s*원?$/, '').trim().slice(0, 30) || k, amt: +last.amount, day: +last.date.slice(8, 10), n: n, cat: last.category };
    }).filter(Boolean).sort(function (a, b) { return b.amt - a.amt; }).slice(0, 5);
  }
  function fxHintCard() {
    var L = fxHints(); if (!L.length) return '';
    return '<div class="card" style="gap:8px" data-ds-new="2026-11-23"><b style="font-size:15px">고정비 같은 지출 ' + L.length + '건</b><span class="sub">지난 몇 달 동안 매달 비슷한 금액으로 나간 지출입니다. 고정비로 등록하면 결제 예정일과 이번 달 고정 지출에 들어갑니다. 등록한 뒤에는 같은 지출을 가계부에 따로 기록하지 않으셔도 됩니다(두 번 셈되지 않게).</span>'
      + '<div class="list">' + L.map(function (h) { return '<div class="li" style="gap:8px;flex-wrap:wrap"><span class="t"><b style="font-size:14.5px">' + esc(h.name) + ' · ' + W(h.amt) + '</b><span class="sub">' + h.n + '달 · 매달 ' + h.day + '일 무렵</span></span><span style="display:flex;gap:6px"><button type="button" class="pill" data-fxhno="' + esc(h.k) + '">고정비 아님</button><button type="button" class="pill" data-fxhgo="' + esc(h.k) + '">고정비로 등록</button></span></div>'; }).join('') + '</div></div>';
  }
  function fxHintGo(k) {
    var h = fxHints().filter(function (x) { return x.k === k; })[0]; if (!h) return;
    editFixed(null, 'fixedcost');
    var put = function (id, v) { var e = $(id); if (e) { e.value = v; try { e.dispatchEvent(new Event('input', { bubbles: true })); } catch (er) {} } };
    put('fName', h.name); put('fAmt', String(h.amt)); put('fDay', String(Math.min(31, Math.max(1, h.day))));
  }
  function editFixed(id, kind) {
    var a = id ? X.assets.filter(function (x) { return x.id === id; })[0] : null; if (id && !a) return;
    S.edit = id || null; kind = a ? (a.category === 'loan' ? 'loan' : 'fixedcost') : kind;
    var v = a && a.amountVariability, amt0 = a ? fixedMonth(a, NOW.getFullYear(), NOW.getMonth() + 1) : '';
    var body;
    if (kind === 'loan') body = F('fName', '이름', '<input id="fName" type="text" maxlength="60" value="' + esc(a ? a.name : '') + '" placeholder="예: 주택 대출">')
      + '<div class="grid2">' + F('fAmt', '대출 원금', numIn('fAmt', a && a.purchasePrice)) + F('fRemain', '잔여 원금', numIn('fRemain', a && a.remainingPrincipal)) + '</div>'
      + '<div class="grid2">' + F('fRate', '연 이율(%)', '<input id="fRate" type="text" inputmode="decimal" value="' + (a && a.annualRate != null ? a.annualRate : '') + '">') + F('fTerm', '대출 기간(개월)', numIn('fTerm', a && a.loanTermMonths)) + '</div>'
      + '<div class="grid2">' + F('fRepay', '상환 방식', sel('fRepay', [['equal_payment', '원리금균등상환'], ['equal_principal', '원금균등상환'], ['interest_only', '만기일시상환']], a && a.loanRepayment || 'equal_payment')) + F('fDay', '상환일', numIn('fDay', a && a.billingDay, '1~31')) + '</div>';
    else if (v === 'variable') body = F('fName', '이름', '<input id="fName" type="text" maxlength="60" value="' + esc(a.name) + '">') + F('fDay', '결제일', numIn('fDay', a.billingDay, '1~31')) + '<span class="sub">매월 금액이 바뀌는 고정비입니다. 낸 금액은 아래 「낸 금액 내역」에 날짜별로 쌓습니다. 이번 달 금액 ' + W(amt0 || 0) + '</span>' + histBox(a)
      + '<button type="button" class="lnk" data-hsame="1" data-ds-new="2026-11-22" style="align-self:center">매달 같은 금액으로 바꾸기</button>';
    else if (v === 'yearly') body = F('fName', '이름', '<input id="fName" type="text" maxlength="60" value="' + esc(a.name) + '">') + F('fAmt', NOW.getFullYear() + '년 결제 금액', numIn('fAmt', a.yearlyAmounts && a.yearlyAmounts[String(NOW.getFullYear())])) + F('fDay', '결제일', numIn('fDay', a.billingDay, '1~31'));
    else body = F('fName', '이름', '<input id="fName" type="text" maxlength="60" value="' + esc(a ? a.name : '') + '" placeholder="예: 통신비">')
      + '<div class="grid2">' + F('fAmt', '1회 결제 금액', numIn('fAmt', a && a.purchasePrice)) + F('fCycle', '주기', sel('fCycle', CYCLES, a && a.billingCycle || 'monthly')) + '</div>'
      + '<div class="grid2">' + F('fDay', '결제일', numIn('fDay', a && a.billingDay, '1~31')) + F('fStart', '시작일', '<input id="fStart" type="date" value="' + esc(a && a.purchaseDate || '') + '">') + '</div>'
      + (!a ? F('fVarNew', '금액이 달마다 다릅니까?', sel('fVarNew', [['same', '매달 같음 (통신비 · 구독료 등)'], ['variable', '매달 다름 (관리비 · 가스비 · 전기료 등)']], 'same')) + '<span class="sub">「매달 다름」을 고르면 지금 넣은 금액이 오늘 날짜의 첫 내역이 되고, 다음부터 낸 금액을 날짜별로 쌓습니다.</span>'
        : (!a.contractMonths && (!a.billingCycle || a.billingCycle === 'monthly') ? '<div class="shrow"><button type="button" class="shact" data-hconv="1"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 17l5-5 4 3 7-8"/></svg><span>매달 금액이 달라요<small class="shsub">관리비 · 전기료처럼 달마다 기록</small></span><i aria-hidden="true">›</i></button></div>'   /* 2026-11-23 대표 지적: 한 줄로 넘치던 긴 글자 단추 → 줄 단추 + 작은 설명 */ : ''));
    openSheet('<span class="grip"></span><div class="sh-h"><b>' + (kind === 'loan' ? '대출' : '고정비') + (a ? ' 수정' : ' 추가') + '</b>' + XB + '</div>' + body
      + '<input type="hidden" id="fKindA" value="' + kind + '"><input type="hidden" id="fVar" value="' + (v || '') + '">'
      + '<button type="button" class="btn" data-upd="fixed">저장</button>' + (a ? '<div class="shrow"><button type="button" class="shact del" data-endfixed="1"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M8.5 12h7"/></svg><span>' + (kind === 'loan' ? '상환 완료' : '그만 내요 · 종료') + '<small class="shsub">합계에서 빠지고 기록은 남습니다</small></span></button></div>' : ''));
  }
  function editAsset(id) {
    var a = id ? X.assets.filter(function (x) { return x.id === id; })[0] : null; if (id && !a) return; S.edit = id || null;
    var cat = a ? (a.category === 'clothing' ? 'fashion' : a.category) : (SLIM ? 'other' : 'cash');
    /* 가계부 정리(SLIM): 현금 · 예금 · 투자 분류와 현재 시세 · 감가 칸은 새로 고르지 않음 — 이미 그 분류인 물건을 고칠 때만 분류가 보이고, 숨긴 칸의 값은 그대로 저장됨 */
    var catL = SLIM ? ASSET_CATS.filter(function (c) { return (c[0] !== 'cash' && c[0] !== 'investment') || c[0] === cat; }) : ASSET_CATS, valA = !!(a && (a.category === 'cash' || a.category === 'investment'));
    openSheet('<span class="grip"></span><div class="sh-h"><b>' + (SLIM ? '물건 ' : '자산 ') + (a ? '수정' : '추가') + '</b>' + XB + '</div>'
      + F('fName', '이름', '<input id="fName" type="text" maxlength="60" value="' + esc(a ? a.name : '') + '" placeholder="' + (SLIM ? '예: 유모차' : '예: 월급 통장') + '">')
      + '<div class="grid2">' + F('fCatA', '분류', sel('fCatA', catL, cat)) + F('fStatus', '상태', sel('fStatus', STATUS, a ? a.status : 'in_use')) + '</div>'
      + (SLIM && !valA ? F('fAmt', '구매 가격', numIn('fAmt', a && a.purchasePrice)) + '<div hidden>' + F('fMv', '현재 시세', numIn('fMv', a && a.marketValue, '선택')) + '</div>'
        : '<div class="grid2">' + F('fAmt', '금액 (구매 가격 · 잔액)', numIn('fAmt', a && a.purchasePrice)) + F('fMv', '현재 시세 (투자자산)', numIn('fMv', a && a.marketValue, '선택')) + '</div>')
      + F('fStart', '구매일 · 시작일 (선택)', '<input id="fStart" type="date" value="' + esc(a && a.purchaseDate || '') + '">')
      + '<div class="grid2">' + F('fBrand', '브랜드 (선택)', '<input id="fBrand" type="text" maxlength="40" value="' + esc(a && a.brand || '') + '">') + F('fModel', '모델명 (선택)', '<input id="fModel" type="text" maxlength="60" value="' + esc(a && a.model || '') + '">') + '</div>'
      + (SLIM ? '<div hidden>' : '')
      + '<div class="grid2">' + F('fLife', '내용연수 (년)', numIn('fLife', a && a.usefulLifeYears, '예: 5')) + F('fResid', '잔존가치', numIn('fResid', a && a.residualValue, '예: 0')) + '</div>'
      + F('fDep', '감가상각 방식', sel('fDep', [['straight', '정액법 · 매년 같은 금액 감가'], ['rate', '정률법 · 매년 같은 비율 감가'], ['manual', '직접 입력 · 현재 시세 입력']], a && a.depMethod || 'straight'))
      + F('fRate2', '연 감가율(%) · 정률법', '<input id="fRate2" type="text" inputmode="decimal" value="' + (a && a.depRate != null ? a.depRate : '') + '">')
      + (SLIM ? '</div>' : '')
      + (function () { var cur = a && a.ledgerSpace && spById(a.ledgerSpace) ? a.ledgerSpace : (!a && S.sp !== 'all' && S.spid ? S.spid : (firstSp('me') || {}).id || ''); return '<div class="fld"><span style="font-size:14.5px;font-weight:700">어느 공간의 물건입니까?</span>' + spPick('data-aspace', cur) + '<input type="hidden" id="fASp" value="' + esc(cur) + '"><span class="sub">고른 공간의 대시보드에 이 물건이 보이고, 가계부를 만든 공간이면 함께 쓰는 사람에게도 이름 · 분류 · 구매일 · 가격이 보입니다. 금액은 지금처럼 내 자산 합계에 들어갑니다.</span></div>'; })()
      + (a && isValAsset(a) ? histBox(a) : '')
      + '<button type="button" class="btn" data-upd="asset">저장</button>' + (a ? '<span class="sub" style="text-align:center">팔았거나 정리했으면 상태를 바꿔 주시길 바랍니다. 기록은 남습니다.</span>' + (isFixed(a) ? '' : DEL('asset')) : ''));
  }
  function editGive(id) {
    var r = X.env.filter(function (x) { return x.id === id; })[0]; if (!r) return;
    if (r._sh) return toast(r._sh + ' 님이 기록한 내역입니다. 수정 · 삭제는 기록한 분만 할 수 있습니다');
    S.edit = id;
    var g = gType(r), dn = DIRN[g] || DIRN['경조사'];
    openSheet('<span class="grip"></span><div class="sh-h"><b>' + esc(g === '경조사' ? eKindName(r) : g) + ' 수정</b>' + XB + '</div>'
      + '<div class="fld"><span style="font-size:14.5px;font-weight:700">어느 쪽입니까?</span><div class="seg2"><button type="button" data-dir="out"' + (r.direction === 'out' ? ' class="on"' : '') + '>' + dn[1] + '</button><button type="button" data-dir="in"' + (r.direction === 'in' ? ' class="on"' : '') + '>' + dn[0] + '</button></div></div>'
      + F('fPerson', '상대방', '<input id="fPerson" type="text" maxlength="30" value="' + esc(r.person) + '">')
      + '<div class="grid2">' + F('fAmt', '금액', numIn('fAmt', r.amount)) + F('fDate', '날짜', '<input id="fDate" type="date" value="' + esc(r.event_date) + '">') + '</div>'
      + F('fMemo', '메모', '<input id="fMemo" type="text" maxlength="200" value="' + esc(r.memo || '') + '">')
      + (g === '경조사' ? (function () { var lp = giveLinkOf(r.id)[0]; return pgSelect(lp ? lp.proj_id : '') + (lp ? '<button type="button" class="lnk" data-plan="' + esc(lp.proj_id) + '" style="align-self:flex-start;min-height:36px">이어진 계획 보기 ›</button>' : ''); })() : '')
      + lpFields(g, r.direction, r)
      + '<input type="hidden" id="fDir" value="' + r.direction + '"><input type="hidden" id="fType" value="' + esc(g) + '">'
      + (LOANG.indexOf(g) >= 0 ? '<span class="sub" data-ds-new="2026-11-25">본인 기록용입니다. 빌리고 갚은 사실을 증명하는 자료(차용증 · 이체 내역)를 대신하지 않습니다.</span>' : '')   /* 2026-11-25 대표 「민감한 기록은 본인 기록용임을」 */
      + '<button type="button" class="btn" data-upd="give">저장</button>' + DEL('give'));
    lpPreview();
  }
  function editBiz(id) {
    var e = X.biz.filter(function (x) { return x.id === id; })[0]; if (!e) return;
    /* 내 가계부에서 공유해 올린 줄(2026-11-23 「한쪽에서 처리하면 다른 쪽은 막아 줘야」): 공간 쪽에서 따로 고치면 두 곳이 어긋나므로, 내 줄이면 내 가계부 기록 창을 열고 남의 줄이면 보기만 */
    if (e.source_ref && /^book:/.test(e.source_ref)) {
      var bid = e.source_ref.slice(5);
      if (e.created_by === UID && X.book.some(function (r) { return r.id === bid; })) { toast('내 가계부에서 공유한 기록입니다. 내 가계부 기록을 고치면 이 공간에도 함께 바뀝니다'); return editBook(bid); }
      return openSheet('<span class="grip"></span><div class="sh-h"><b>공유된 기록</b>' + XB + '</div><div class="card" style="gap:4px"><b>' + esc(e.memo || '기록') + '</b><span class="sub">' + dLabel(String(e.entry_date).slice(0, 10)) + ' · ' + W(+e.amount || 0) + '</span></div>'
        + '<div class="note"><span>' + esc(e.created_by === UID ? '나' : memName(e.created_by)) + '의 가계부에서 공유한 기록입니다. 그 가계부에서 고치거나 지우면 이 공간에도 함께 바뀝니다.</span></div>');
    }
    S.edit = id; S.editRow = e;   /* 창을 연 동안 목록을 새로 불러와도 고치던 줄을 잃지 않게(2026-11-27 「매출 · 비용 수정」 저장 오류) */
    var KN = { revenue: '수입', cogs: '기타 지출', expense: '지출' }, cats = X.cats.filter(function (c) { return !c.archived || c.id === e.category_id; });
    openSheet('<span class="grip"></span><div class="sh-h"><b>기록 수정</b>' + XB + '</div>'
      + F('fCat', '분류', '<select id="fCat" class="sel">' + cats.map(function (c) { return '<option value="' + c.id + '"' + (c.id === e.category_id ? ' selected' : '') + '>' + KN[c.kind] + ' · ' + esc(c.name) + '</option>'; }).join('') + '</select>')
      + '<div class="grid2">' + F('fAmt', '금액', numIn('fAmt', e.amount)) + F('fDate', '날짜', '<input id="fDate" type="date" value="' + esc(e.entry_date) + '">') + '</div>'
      + F('fMemo', '메모', '<input id="fMemo" type="text" maxlength="200" value="' + esc(e.memo || '') + '">')
      + ehBtn(e)
      + '<button type="button" class="btn" data-upd="biz">저장</button>' + mvBtn('biz:' + e.id) + DEL('biz'));
  }
  function editItem(id) {
    var it = X.items.filter(function (x) { return x.id === id; })[0]; if (!it) return; S.edit = id;
    openSheet('<span class="grip"></span><div class="sh-h"><b>' + (it.type === 'cost' ? '지출' : '할 일') + ' 수정</b>' + XB + '</div>'
      + F('fTitle', '이름', '<input id="fTitle" type="text" maxlength="120" value="' + esc(it.title) + '">')
      + (/^(book|biz|inst):/.test(it.note || '') ? '<div class="grid2"><div class="card" style="gap:2px;padding:10px 12px"><span class="sub">금액</span><b>' + W(+it.amount || 0) + '</b></div><div class="card" style="gap:2px;padding:10px 12px"><span class="sub">' + (it.type === 'cost' ? '날짜' : '기한') + '</span><b>' + (it.due_on ? dLabel(it.due_on) : '-') + '</b></div></div>'
        : '<div class="grid2">' + F('fAmt', '금액 (선택)', numIn('fAmt', it.amount)) + F('fDue', it.type === 'cost' ? '날짜' : '기한 (선택)', '<input id="fDue" type="date" value="' + esc(it.due_on || '') + '">') + '</div>')
      + (it.type === 'cost' ? '<label class="ck"><input type="checkbox" id="fPaid"' + (it.paid ? ' checked' : '') + (/^(book|biz|inst):/.test(it.note || '') ? ' disabled' : '') + '> 결제 완료 (지출에 반영)</label>' : '<label class="ck"><input type="checkbox" id="fDone"' + (it.done ? ' checked' : '') + '> 완료</label>')
      /* 반대로 잇기(2026-11-20 대표 「내 지출에도 기록하기를 넣어줬음」): 계획의 할 일 · 지출을 내 가계부 지출로 한 번 남기고 서로 이어 둡니다 */
      + (/^(book|inst|biz):/.test(it.note || '') ? '<span class="sub">' + (/^biz:/.test(it.note || '') ? '공간 가계부의 지출과 이어진 항목입니다. 그 공간 가계부에서 고치거나 지울 수 있습니다.' : '내 지출과 이어진 항목입니다. 가계부의 그 지출을 고치거나 지우면 가계부에서 바뀝니다.') + '</span>'
        /* 2026-11-29 대표 「수정 가능한 페이지 링크를 버튼으로」: 이어진 가계부 기록의 수정 창을 바로 엶(찾을 수 있을 때만) */
        + (function () { var nt = String(it.note || ''), id = nt.slice(nt.indexOf(':') + 1);
            if (/^book:/.test(nt) && X.book.some(function (r) { return r.id === id; })) return '<button type="button" class="btn ghost" data-ebook="' + esc(id) + '" style="width:100%">가계부에서 이 지출 수정 ›</button>';
            if (/^inst:/.test(nt) && id) return '<button type="button" class="btn ghost" data-ipopen="' + esc(id) + '" style="width:100%">할부 기록 보기 · 수정 ›</button>';
            if (/^biz:/.test(nt) && (X.biz || []).some(function (r) { return r.id === id; })) return '<button type="button" class="btn ghost" data-ebiz="' + esc(id) + '" style="width:100%">공간 가계부에서 이 지출 수정 ›</button>';
            return ''; })()
        : +it.amount > 0 ? (function () {
            /* 2026-11-22 대표 「내 지출에도 말고 지출에도 기록하기 — 나 · 가족 · 사업 중에 고르게」: 처음 고른 곳은 이 계획의 공간 */
            var P0 = X.proj.filter(function (x) { return x.id === it.proj_id; })[0], dsp = P0 ? planSpaceId(P0) : '', L0 = spaces().filter(function (x) { return !x.all && !(SLIM && x.kind === 'store') && (x.kind === 'me' || ledOf(x)); });
            if (!L0.some(function (x) { return x.id === dsp; })) dsp = (L0[0] || {}).id;
            return '<div class="card" style="gap:8px" data-ds-new="2026-11-22"><b style="font-size:15px">지출에도 기록하기</b><span class="sub">' + W(it.amount) + '을 ' + (okDate(it.due_on) ? dLabel(it.due_on) : '오늘') + ' 날짜로 고른 가계부의 지출에 남기고 이 항목과 이어 둡니다' + (it.type === 'task' ? '(이 계획의 지출 합계에도 들어갑니다)' : '') + '. 금액 · 날짜를 바꿨다면 먼저 저장한 뒤 누르시길 바랍니다.</span>'
              + '<div class="chips" style="flex-wrap:wrap;overflow:visible" role="group" aria-label="기록할 가계부">' + L0.map(function (x) { return '<button type="button" data-i2bsp="' + esc(x.id) + '"' + (x.id === dsp ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + '>' + esc(x.name) + '</button>'; }).join('') + '</div>'
              + '<button type="button" class="btn ghost" data-item2book="' + esc(it.id) + '">지출에 기록하기</button></div>'; })() : '')
      + '<button type="button" class="btn" data-upd="item">저장</button>' + DEL('item'));
  }
  async function item2book(btn) {
    var it = X.items.filter(function (x) { return x.id === btn.getAttribute('data-item2book'); })[0]; if (!it || S.busy || !(+it.amount > 0) || /^(book|inst|biz):/.test(it.note || '')) return;
    var p = X.proj.filter(function (x) { return x.id === it.proj_id; })[0], d = okDate(it.due_on) ? it.due_on : TODAY;
    var spb = document.querySelector('[data-i2bsp].on'), tsp = spb ? spById(spb.getAttribute('data-i2bsp')) : null, tpid = tsp && tsp.kind !== 'me' ? ledOf(tsp) : null;
    S.busy = true; btn.disabled = true;
    if (tpid) { try {   /* 가족 · 사업 가계부에 바로 남김(내 가계부에는 남기지 않음) */
        var rc0 = await sb.from('biz_categories').select('id,kind,name,archived').eq('profile_id', tpid); if (rc0.error) throw rc0.error;
        var cs0 = (rc0.data || []).filter(function (c) { return !c.archived && c.kind !== 'revenue'; }), c0 = cs0.filter(function (c) { return c.name === '기타'; })[0] || cs0[0]; if (!c0) throw new Error('그 공간 가계부에 지출 분류가 없습니다');
        var pf0 = X.profiles.filter(function (q) { return q.id === tpid; })[0];
        var ri0 = await sb.from('biz_entries').insert({ user_id: pf0 ? pf0.user_id : UID, profile_id: tpid, category_id: c0.id, entry_date: d, amount: Math.round(+it.amount), memo: ('[' + (p ? p.title : '계획') + '] ' + it.title).slice(0, 200), created_by: UID }).select('id,category_id,entry_date,amount,memo,created_by,source_ref').single(); if (ri0.error) throw ri0.error;
        if (tpid === X.pid) X.biz.push(ri0.data);
        var up0 = { note: 'biz:' + ri0.data.id }; if (it.type === 'cost') up0.paid = true;
        var r0 = await sb.from('ds_proj_items').update(up0).eq('id', it.id).select('id'); if (!r0.error && r0.data && r0.data.length) { it.note = up0.note; if (up0.paid) it.paid = true; }
        S.busy = false; closeSheet(); render(); toast(tsp.name + ' 가계부 지출에 ' + W(it.amount) + '을 남기고 이 항목과 이었습니다'); return;
      } catch (e0) { S.busy = false; btn.disabled = false; return toast((e0 && e0.message && /[가-힣]/.test(e0.message)) ? e0.message : '남기지 못했습니다. 잠시 뒤 다시 해 주시길 바랍니다'); } }
    try {
      var row = await addBook('expense', d, +it.amount, (/출산|육아|아기|임신|출생/.test((p ? p.title : '') + ' ' + it.title) ? 'baby' : 'etc'), ('[' + (p ? p.title : '계획') + '] ' + it.title).slice(0, 80));
      var up = { note: 'book:' + row.id }; if (it.type === 'cost') up.paid = true;
      var r = await sb.from('ds_proj_items').update(up).eq('id', it.id).select('id'); 
      if (r.error || !r.data || !r.data.length) { S.busy = false; closeSheet(); render(); return toast('가계부에는 남겼지만 계획 항목과 잇지 못했습니다. 계획의 「내 지출에서 불러오기」로 이어 주시길 바랍니다'); }
      it.note = up.note; if (up.paid) it.paid = true;
      S.busy = false; closeSheet(); render(); toast('내 가계부 지출에 ' + W(it.amount) + '을 남기고 이 항목과 이었습니다');
    } catch (e) { S.busy = false; btn.disabled = false; toast((e && e.message && /[가-힣]/.test(e.message)) ? e.message : '남기지 못했습니다. 잠시 뒤 다시 해 주시길 바랍니다'); }
  }
  function newTask(pid) {
    S.edit = pid;
    openSheet('<span class="grip"></span><div class="sh-h"><b>할 일 추가</b>' + XB + '</div>'
      + F('fTitle', '무엇을 합니까?', '<input id="fTitle" type="text" maxlength="120" autocomplete="off" placeholder="예: 기차표 사기">')
      + '<div class="grid2">' + F('fDue', '기한 (선택)', '<input id="fDue" type="date">') + F('fAmt', '예상 금액 (선택)', numIn('fAmt', '')) + '</div>'
      + '<button type="button" class="btn" data-upd="task">추가</button>');
  }
  function editPlan(pid) {
    var p = X.proj.filter(function (x) { return x.id === pid; })[0]; if (!p) return; S.edit = pid;
    openSheet('<span class="grip"></span><div class="sh-h"><b>계획 수정</b>' + XB + '</div>'
      + F('fTitle', '계획 이름', '<input id="fTitle" type="text" maxlength="60" value="' + esc(p.title) + '">')
      + '<div class="grid2">' + F('fDue', '목표일', '<input id="fDue" type="date" value="' + esc(p.due_on || '') + '">') + F('fAmt', '예산', numIn('fAmt', p.budget)) + '</div>'
      + '<button type="button" class="btn" data-upd="plan">저장</button><button type="button" class="lnk" data-planstatus="done" style="align-self:center">계획 완료 (목록에서 내리기)</button>' + (p.user_id === UID ? planLedgerBox(p.id) + DEL('plan') : ''));
  }
  /* 계획을 지울 때 이어진 가계부 기록(2026-11-23 대표 「계획 자체를 지우면 이어진 가계부 기록은 그대로 남는다」): 기본은 남김. 이용자가 직접 고르면 함께 삭제(휴지통에 보관) */
  function planLedgerRefs(pid) { return planItems(pid).filter(function (i) { return /^(book|biz):/.test(i.note || '') && (i.note.indexOf('book:') !== 0 || X.book.some(function (r) { return 'book:' + r.id === i.note; })); }); }
  function planLedgerBox(pid) {
    var L = planLedgerRefs(pid); if (!L.length) return '';
    var sum = L.reduce(function (s, i) { return s + (+i.amount || 0); }, 0);
    return '<label class="ck" style="align-self:center"><input type="checkbox" id="fPlanLed"> 이어진 가계부 기록 ' + L.length + '건(' + W(sum) + ')도 함께 삭제</label><span class="sub" style="text-align:center">고르지 않으면 가계부 기록은 그대로 남습니다. 함께 삭제한 기록은 휴지통에서 30일 동안 복원할 수 있습니다.</span>';
  }
  /* 일정 하나 자세히 — 제목 · 날짜 · 시각 · 적어 둔 내용을 보여 주고, 캘린더의 그날로 가거나 삭제할 수 있습니다 */
  function viewCal(id) {
    var c = X.cal.filter(function (x) { return x.id === id; })[0]; if (!c) return; S.edit = id;
    var wd = okDate(c.day) ? '일월화수목금토'.charAt(new Date(c.day + 'T12:00:00').getDay()) + '요일' : '';
    var more = [c.place, c.body || c.note || c.memo, c.link].filter(function (x) { return x && String(x).trim(); });
    openSheet('<span class="grip"></span><div class="sh-h"><b>일정</b>' + XB + '</div>'
      + '<div class="card" style="gap:6px"><b style="font-size:17px;overflow-wrap:anywhere">' + esc(c.title || '(제목 없음)') + '</b><span class="sub">' + esc(c.day || '') + (wd ? ' ' + wd : '') + ' · ' + esc(c.at_time || '종일') + '</span>'
      + more.map(function (x) { return '<span style="font-size:14.5px;line-height:1.6;overflow-wrap:anywhere;white-space:pre-wrap">' + esc(String(x)) + '</span>'; }).join('') + '</div>'
      + '<div class="fld"><span style="font-size:14.5px;font-weight:700">어느 공간의 일정입니까?</span>' + spPick('data-calsp', calSpaces(c)) + '<span class="sub">여러 곳을 고를 수 있습니다. 누르면 바로 바뀌고, 가계부를 만든 가족 공간이면 함께 쓰는 사람에게도 보입니다.</span></div>'
      + '<button type="button" class="btn" data-calday="' + esc(c.day || '') + '">캘린더에서 이 날 보기</button>' + DEL('cal'));
  }
  /* 공간별 한 달 예산 — 내 계정의 가계부 저장소에 한 줄(book/spbudget:공간)로 둡니다. 나만 보는 값이며 가족 · 사업 구성원에게 공유되지 않습니다 */
  function sheetSpBudget(sid) {
    var sp = spaces().filter(function (x) { return x.id === sid; })[0]; if (!sp) return; var k = sp.kind, cur = X.bud[sid] || 0;
    openSheet('<span class="grip"></span><div class="sh-h"><b>' + esc(sp.name) + ' · 한 달 예산</b>' + XB + '</div>'
      + F('fAmt', '한 달 예산', numIn('fAmt', cur || '', '예: 1,500,000'))
      + '<span class="sub">' + (k === 'me' ? '내 가계부의 한 달 지출(고정비 포함)과 견줍니다.' : k === 'fam' ? '이 공간 가계부의 한 달 지출과 견줍니다.' : '사업의 한 달 비용과 견줍니다.') + ' 달마다 같은 예산을 씁니다. 이번 달 지출이 예산의 50 · 80 · 100%에 이르면 알림으로 알려 드립니다.</span>'
      + (goalsOf(sid).length ? '' : '<button type="button" class="lnk" data-goalfirst="' + esc(sid) + '" style="align-self:flex-start">얼마로 정할지 모르겠다면 목표부터 정하기 ›</button>')
      + '<button type="button" class="btn" data-spbud-save="' + esc(sid) + '">저장</button>'
      + (cur ? '<button type="button" class="lnk" data-spbud-save="' + esc(sid) + '" data-clear="1" style="align-self:center;color:var(--u-err)">예산 없애기</button>' : ''));
  }
  async function saveSpBudget(k, btn) {
    if (S.busy || !spaces().some(function (x) { return x.id === k; })) return; var clear = btn.hasAttribute('data-clear'), n = clear ? 0 : Math.round(numv('fAmt') || 0);
    if (!clear && !(n > 0)) { toast('예산 금액을 입력하시길 바랍니다'); return; }
    if (n > 99999999999) { toast('금액이 너무 큽니다'); return; }
    S.busy = true; btn.disabled = true; var id = 'spbudget:' + k;
    try { await syncOp('book', id, clear ? null : { id: id, type: 'spacebudget', space: k, amount: n, updatedAt: new Date().toISOString() }, clear);
      if (clear) delete X.bud[k]; else X.bud[k] = n; S.busy = false; closeSheet(); render(); toast(clear ? '예산을 없앴습니다' : '예산을 저장했습니다'); }
    catch (er) { S.busy = false; btn.disabled = false; toast((er && er.message && /[가-힣]/.test(er.message)) ? er.message : '저장하지 못했습니다'); }
  }
  function newCal() {
    openSheet('<span class="grip"></span><div class="sh-h"><b>일정 추가</b>' + XB + '</div>'
      + F('fTitle', '무슨 일정입니까?', '<input id="fTitle" type="text" maxlength="80" autocomplete="off" placeholder="예: 치과 예약">')
      + '<div class="grid2">' + F('fDate', '날짜', '<input id="fDate" type="date" value="' + esc(C.sel) + '">') + F('fTime', '시각 (선택)', '<input id="fTime" type="time">') + '</div>'
      + '<div class="fld"><span style="font-size:14.5px;font-weight:700">어느 공간의 일정입니까?</span>' + spPick('data-newcalsp', S.sp !== 'all' && S.spid ? S.spid : (firstSp('me') || {}).id) + (spaces().length > 2 ? '<span class="sub">여러 곳을 고르면 고른 공간 모두에 보입니다.</span>' : '') + '</div><input type="hidden" id="fCalSp" value="' + esc(S.sp !== 'all' && S.spid ? S.spid : (firstSp('me') || {}).id || '') + '">'
      + '<button type="button" class="btn" data-upd="cal">추가</button>');
  }
  /* ---------- 공간에 사람 「추가하기」(2026-11-20 대표 지시, sql/1235) ----------
     · 연결된 사람 가운데 가계부 함께 쓰기를 켜 둔 분(상대가 나에게 가계부를 공유 중 = 상대의 동의)은 초대 없이 바로 추가합니다.
     · 그 밖의 분은 초대를 보내고, 상대가 「수락」하면 참여합니다(상대가 아직 동의하지 않았습니다). 재전송은 하루 1번 · 30일 안에 3번까지.
     · 이메일을 입력하는 예전 초대 창은 쓰지 않습니다(2026-11-20 대표 「추가하기는 이미 연동된 사람만 띄워서 선택」). 연결은 내 계정 › 함께 쓰기에서. */
  function pendList() { return (X.pend && X.pend.pid === X.pid && X.pend.list) || []; }
  function pendLoad() {
    if (!X.pid || (X.pend && X.pend.pid === X.pid) || X.pendBusy) return;
    X.pendBusy = true;
    sb.rpc('biz_invites_pending', { p_profile: X.pid }).then(function (r) { X.pendBusy = false; X.pend = { pid: X.pid, list: (!r.error && Array.isArray(r.data)) ? r.data : [], ok: !r.error }; if (X.pend.list.length) render(); }, function () { X.pendBusy = false; X.pend = { pid: X.pid, list: [], ok: false }; });
  }
  function pendRows() {
    pendLoad(); var L = pendList(); if (!L.length) return '';
    return L.map(function (x) {
      var na = x.next_at ? Date.parse(x.next_at) : 0, can = !!na && na <= Date.now(), d = new Date(na);
      var st = '상대가 아직 동의하지 않았습니다 · 재전송 ' + (x.resend_n || 0) + '/3' + (!x.next_at ? ' · 더 보낼 수 없습니다' : can ? '' : ' · ' + (d.getMonth() + 1) + '/' + d.getDate() + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') + '부터');
      return '<div class="row" style="border-top:1px solid var(--u-hair);padding:10px 0;gap:12px" data-ds-new="2026-11-20">' + memAv(String(x.who || '?').charAt(0).toUpperCase()) + '<span style="flex:1;min-width:0;display:flex;flex-direction:column;gap:2px"><b style="overflow-wrap:anywhere">' + esc(x.who || '초대한 분') + '</b><span class="sub" style="font-size:12.5px">' + st + '</span></span>'
        + (x.next_at ? '<button type="button" class="pill" data-binvrs="' + esc(x.id) + '"' + (can ? '' : ' disabled') + '>재전송</button>' : '') + '</div>';
    }).join('');
  }
  async function sheetAddMember() {
    var pf = X.profiles.filter(function (p) { return p.id === X.pid; })[0] || {};
    if (!X.pid) { lcManage('staff'); return; }
    if (pf.user_id && pf.user_id !== UID) { toast(isFamP(pf) ? '이 공간 가계부를 만든 분만 사람을 추가할 수 있습니다' : '사업장을 만든 분만 구성원을 추가할 수 있습니다'); return; }
    var fam = isFamP(pf), r = null;
    try { r = await sb.rpc('ds_link_list'); } catch (e) { r = null; }
    var mem = {}; (X.bizMem || []).forEach(function (m) { mem[m.user_id] = 1; }); mem[pf.user_id] = 1;
    var pend = {}; pendList().forEach(function (x) { if (x.linked) pend[x.who] = 1; });
    var L = ((r && !r.error && r.data) || []).filter(function (x) { return x.status === 'accepted' && x.other_id && !mem[x.other_id]; });
    var ready = L.filter(function (x) { return (x.their || {}).asset; }), wait = L.filter(function (x) { return !(x.their || {}).asset; });
    S.addfam = fam;
    var permSel = fam ? '' : F('fPerm', '할 수 있는 일', '<select id="fPerm" class="sel"><option value="edit">보기 · 기록</option><option value="view">보기 전용</option></select>');
    openSheet('<span class="grip"></span><div class="sh-h"><b>' + (fam ? (spClub(curSpace()) ? '구성원 추가' : '가족 추가') : '사업 구성원 추가') + '</b>' + XB + '</div>'
      + '<span class="sub">' + esc(pf.name || (fam ? (spClub(curSpace()) ? '우리 모임' : '우리 가족') : '내 사업')) + '</span>' + permSel
      + '<div class="card" style="gap:0"><b style="font-size:15px;padding-bottom:6px">바로 추가할 수 있는 분</b>'
      + (ready.length ? ready.map(function (x) { return '<div class="row" style="border-top:1px solid var(--u-hair);padding:10px 0;gap:12px">' + memAv(String(x.name || '?').charAt(0).toUpperCase()) + '<b style="flex:1;overflow-wrap:anywhere">' + esc(x.name) + '</b><button type="button" class="pill" data-addok="' + esc(x.other_id) + '">추가</button></div>'; }).join('')
        : '<span class="sub" style="border-top:1px solid var(--u-hair);padding-top:8px">' + (L.length ? '없습니다. 연결된 분이 가계부 함께 쓰기를 켜 두면 여기에 보입니다.' : '아직 연결된 분이 없습니다. 내 계정 「함께 쓰기」에서 먼저 연결하면 여기서 고를 수 있습니다.') + '</span>')
      + '</div>'
      + (wait.length ? '<div class="card" style="gap:0"><b style="font-size:15px;padding-bottom:6px">연결됐지만 아직 동의 전인 분</b>' + wait.map(function (x) { var pd = pend[x.name]; return '<div class="row" style="border-top:1px solid var(--u-hair);padding:10px 0;gap:12px">' + memAv(String(x.name || '?').charAt(0).toUpperCase()) + '<span style="flex:1;min-width:0;display:flex;flex-direction:column;gap:2px"><b style="overflow-wrap:anywhere">' + esc(x.name) + '</b><span class="sub" style="font-size:12.5px">' + (pd ? '초대를 보냈습니다 · 상대가 아직 동의하지 않았습니다' : '초대를 보내면 상대가 「수락」할 때 참여합니다') + '</span></span>' + (pd ? '' : '<button type="button" class="pill" data-addinv="' + esc(x.other_id) + '">초대</button>') + '</div>'; }).join('') + '</div>' : '')
      + (!L.length ? '' : '<span class="sub">이 공간의 기록만 함께 보고, 각자의 「나」 가계부는 보지 않습니다. 동의를 기다리는 분은 「함께 쓰는 사람」에서 하루에 한 번, 30일 안에 3번까지 다시 보낼 수 있습니다.</span>')
      + '<a class="btn ghost" href="/account.html#share" style="text-align:center;text-decoration:none">' + (L.length ? '다른 분과 먼저 연결하기' : '내 계정 › 함께 쓰기에서 연결하기') + '</a>');
  }
  function addPerms() { var lv = (!S.addfam && val('fPerm') === 'view') ? 'view' : 'edit', pm = {}; ['report', 'entry', 'inv', 'fix', 'asset', 'tax', 'ar', 'goal', 'cats'].forEach(function (k) { pm[k] = lv; }); return pm; }
  function addErr(e) { var m = (e && e.message) || ''; return /NEED_CONSENT/.test(m) ? '상대가 아직 가계부 함께 쓰기를 켜지 않았습니다. 「초대」를 보내 주시길 바랍니다' : /NOT_LINKED/.test(m) ? '연결된 분이 아닙니다' : /ALREADY_PENDING/.test(m) ? '이미 초대해 동의를 기다리는 중입니다' : /ALREADY_MEMBER/.test(m) ? '이미 함께 쓰는 분입니다' : /TOO_MANY/.test(m) ? '더 추가할 수 없습니다' : /function|does not exist|schema cache/i.test(m) ? '이 기능은 서버 준비가 끝나면 쓸 수 있습니다. 잠시 뒤 다시 해 주시길 바랍니다' : '처리하지 못했습니다. 잠시 뒤 다시 해 주시길 바랍니다'; }
  async function addLinked(btn) {
    if (S.busy) return; S.busy = true; btn.disabled = true;
    var r = await sb.rpc('biz_member_add_linked', { p_profile: X.pid, p_member: btn.getAttribute('data-addok'), p_perms: addPerms() }); S.busy = false;
    if (r.error) { btn.disabled = false; return toast(addErr(r.error)); }
    closeSheet(); X.pend = null; await load(['biz']); render(); toast('추가했습니다. 상대의 알림 센터에도 알려 드렸습니다');
  }
  async function inviteLinked(btn) {
    if (S.busy) return; S.busy = true; btn.disabled = true;
    var r = await sb.rpc('biz_invite_linked', { p_profile: X.pid, p_member: btn.getAttribute('data-addinv'), p_perms: addPerms() }); S.busy = false;
    if (r.error) { btn.disabled = false; return toast(addErr(r.error)); }
    try { sb.functions.invoke('biz-invite-mail', { body: { invite_id: r.data } }).catch(function () {}); } catch (e) {}
    closeSheet(); X.pend = null; render(); toast('초대를 보냈습니다. 상대가 「수락」하면 참여합니다');
  }
  async function invResend(btn) {
    if (S.busy) return; S.busy = true; btn.disabled = true; var id = btn.getAttribute('data-binvrs');
    var r = await sb.rpc('biz_invite_resend', { p_invite: id }); S.busy = false;
    if (r.error) { var m = r.error.message || ''; X.pend = null; render(); return toast(/RESEND_LIMIT/.test(m) ? '재전송은 30일 안에 3번까지 할 수 있습니다' : /RESEND_EXPIRED/.test(m) ? '초대한 지 30일이 지나 다시 보낼 수 없습니다' : '다시 보내지 못했습니다'); }
    var d = r.data || {}; if (!d.ok) { btn.disabled = false; return toast('재전송은 하루에 한 번 할 수 있습니다'); }
    try { sb.functions.invoke('biz-invite-mail', { body: { invite_id: id } }).catch(function () {}); } catch (e) {}
    X.pend = null; render(); toast('초대를 다시 보냈습니다. 남은 재전송 ' + d.left + '번');
  }
  function sheetBizInvite() {
    if (!X.pid) { lcManage('staff'); return; }
    var pf = X.profiles.filter(function (p) { return p.id === X.pid; })[0] || {};
    if (pf.user_id && pf.user_id !== UID) { toast(isFamP(pf) ? '이 공간 가계부를 만든 분만 초대할 수 있습니다' : '사업장을 만든 분만 구성원을 추가할 수 있습니다'); return; }
    var fam = isFamP(pf);
    openSheet('<span class="grip"></span><div class="sh-h"><b>' + (fam ? (spClub(curSpace()) ? '구성원 초대' : '가족 초대') : '사업 구성원 추가') + '</b>' + XB + '</div>'
      + '<span class="sub">' + esc(pf.name || (fam ? (spClub(curSpace()) ? '우리 모임' : '우리 가족') : '내 사업')) + '</span>'
      + F('fEmail', '함께 쓸 분의 가입 이메일', '<input id="fEmail" type="email" autocomplete="off" placeholder="name@example.com">')
      + F('fPerm', '할 수 있는 일', '<select id="fPerm" class="sel"><option value="edit">보기 · 기록</option><option value="view">보기 전용</option></select>')
      + '<button type="button" class="btn" data-upd="bizinv">초대 메일 보내기</button><span class="sub">' + (fam ? '함께 쓸 분의 동의를 받고 이메일을 입력해 주시길 바랍니다. 초대받은 분이 그 이메일로 로그인해 가계부에서 「수락」을 누르면 이 공간에 참여합니다. 이 공간의 기록만 보고, 각자의 「나」 가계부는 보지 않습니다. 초대는 30일 동안 유효합니다.' : '함께 쓸 분의 동의를 받고 이메일을 입력해 주시길 바랍니다. 초대받은 분은 이 사업장의 기록만 보고, 사업장을 만들거나 삭제할 수는 없습니다. 초대는 30일 동안 유효합니다.') + '</span>');
  }
  function sheetInvite() {
    openSheet('<span class="grip"></span><div class="sh-h"><b>구성원 추가</b>' + XB + '</div>'
      + F('fEmail', '함께 쓸 분의 가입 이메일', '<input id="fEmail" type="email" autocomplete="off" placeholder="name@example.com">')
      + '<button type="button" class="btn" data-upd="invite">초대 링크 만들기</button><span class="sub">만든 링크를 함께 쓸 분에게 보내면, 그분이 로그인한 뒤 수락합니다. 링크는 그 이메일로 가입한 사람만 쓸 수 있습니다.</span><div id="invOut"></div>');
  }
  function sheetNewBiz() {
    openSheet('<span class="grip"></span><div class="sh-h"><b>사업장 만들기</b>' + XB + '</div>'
      + F('fName', '사업장 이름', '<input id="fName" type="text" maxlength="40" autocomplete="off" placeholder="예: 동네 가게">')
      + '<span class="sub">매출 · 재료비 · 운영비 분류를 함께 만들어 둡니다. 나중에 추가하거나 변경할 수 있습니다.</span>'
      + '<button type="button" class="btn" data-upd="newbiz">만들기</button>');
  }
  function sheetNewCat() {
    openSheet('<span class="grip"></span><div class="sh-h"><b>분류 추가</b>' + XB + '</div>'
      + F('fKindC', '종류', sel('fKindC', [['expense', '지출'], ['revenue', '수입']], 'expense'))
      + F('fName', '이름', '<input id="fName" type="text" maxlength="40" autocomplete="off" placeholder="예: 배달 수수료">')
      + '<button type="button" class="btn" data-upd="newcat">추가</button>');
  }
  async function drawDel(btn) {
    var id = btn.getAttribute('data-drawdel'); if (S.busy) return;
    if (btn.getAttribute('data-armed') !== '1') { btn.setAttribute('data-armed', '1'); btn.textContent = '한 번 더 누르면 이 인출 기록을 삭제합니다'; return; }
    S.busy = true; btn.disabled = true;
    try { var tw0 = X.book.filter(function (r) { return r.id === id; }); await syncOp('book', id, null, true); trashPut('book', tw0); X.book = X.book.filter(function (r) { return r.id !== id; }); await drawShare(id, null); S.busy = false; closeSheet(); render(); toast('인출 기록을 삭제했습니다'); }
    catch (e) { S.busy = false; btn.disabled = false; toast('삭제하지 못했습니다. 잠시 뒤 다시 해 주시길 바랍니다'); }
  }
  function sheetDraw(id) {
    var ym = YM, ex = id ? X.book.filter(function (r) { return r.id === id; })[0] : null;
    S.edit = ex ? ex.id : null;
    openSheet('<span class="grip"></span><div class="sh-h"><b>' + mLabel(ym) + ' 생활비 인출</b>' + XB + '</div>'
      + F('fAmt', '금액', numIn('fAmt', ex && ex.amount)) + F('fDate', '날짜', '<input id="fDate" type="date" value="' + esc(ex ? ex.date : TODAY) + '">')
      + '<span class="sub">사업 비용으로 세지 않고, 내 가계부 수입(사업소득)으로 한 번만 남깁니다. 기록만 남기며, 실제 계좌에서 돈이 빠져나가지 않습니다.' + (ex ? ' 이 인출 기록을 수정합니다.' : ' 인출할 때마다 한 줄씩 쌓입니다.') + '</span>'
      + (X.spshOk && drawMates() ? '<label class="fld" data-ds-new="2026-11-25" style="display:flex;gap:10px;align-items:center;flex-direction:row;min-height:44px;cursor:pointer"><input type="checkbox" id="fDrawSh"' + ((ex ? drawShared(ex.id) : lsGet('semteo.drawsh.' + X.pid, 0) === 1) ? ' checked' : '') + ' style="width:22px;height:22px;flex:none;accent-color:var(--s-store)"><span style="display:flex;flex-direction:column"><b style="font-size:14.5px">이 사업 공간 사람과 함께 보기</b><span class="sub">날짜 · 금액만 보이고, 끄면 바로 안 보입니다.</span></span></label>' : '')
      + '<button type="button" class="btn" data-upd="draw">저장</button>' + (ex ? '<button type="button" class="lnk" data-drawdel="' + esc(ex.id) + '" style="align-self:center;color:var(--u-err);min-height:40px">이 인출 기록 삭제</button>' : ''));
  }

