  /* ---------- 한 줄 기록(2026-11-19 대표 지시: 가계부의 모든 기능을 한 줄로) ----------
     datasmith-qa.js 가 읽은 결과(o)를 받아, 가계부의 그 입력 창을 칸을 채운 채로 엽니다. 저장은 이용자가 그 창에서 누릅니다. */
  function fillV(id, v) { var e = $(id); if (!e || v == null || v === '') return; if (e.tagName === 'SELECT') { if ([].some.call(e.options, function (o) { return o.value === String(v); })) e.value = String(v); } else if (e.dataset && e.dataset.fx === '1' && window.DS_FX && DS_FX.on() && /^-?[\d,.]+$/.test(String(v))) { e.value = String(DS_FX.fromKrw(+String(v).replace(/,/g, ''))); commaIn(e); e.dispatchEvent(new Event('input', { bubbles: true })); } else { e.value = String(v); commaIn(e); } }
  function commaStr(v, fx) {
    if (fx && window.DS_FX && DS_FX.dec() > 0) { var t = String(v == null ? '' : v).replace(/[^0-9.]/g, ''), k = t.indexOf('.'), ip = (k < 0 ? t : t.slice(0, k)).replace(/^0+(?=\d)/, ''), fp = k < 0 ? null : t.slice(k + 1).replace(/\./g, '').slice(0, DS_FX.dec()); return ip.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (fp == null ? '' : '.' + fp); }
    var d = String(v == null ? '' : v).replace(/[^0-9]/g, '').replace(/^0+(?=\d)/, ''); return d.replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function fxIn(e) { return !!(e && e.dataset && e.dataset.fx === '1' && window.DS_FX && DS_FX.on()); }
  /* 금액 칸을 기본 통화 칸으로(원화 값 → 그 통화, 아래에 원화 환산 한 줄). 이미 바꾼 칸 · 원화 전용 칸(data-krw)은 그대로 */
  function fxPrep(inp) {
    if (!inp || !window.DS_FX || !DS_FX.on() || inp.dataset.fx === '1' || inp.hasAttribute('data-krw')) return;
    var raw = String(inp.value || '').replace(/[^0-9]/g, ''); inp.dataset.fx = '1'; inp.value = raw ? String(DS_FX.fromKrw(+raw)) : '';
    if (DS_FX.dec() > 0) inp.setAttribute('inputmode', 'decimal');
    var w = inp.closest('.amtw'), ic = w && w.querySelector('i'), sy = DS_FX.sym(); if (ic) ic.textContent = sy; inp.style.setProperty('--fxw', String(sy.length));
    var h = document.createElement('div'); h.className = 'fxk fxk-in'; h.setAttribute('aria-live', 'polite');
    (w || inp).insertAdjacentElement('afterend', h); var upd = function () { var f = parseFloat(String(inp.value || '').replace(/[^0-9.]/g, '')); h.textContent = isFinite(f) && f > 0 ? '≈ ' + DS_FX.krw(DS_FX.toKrw(f)) : ''; };
    inp.addEventListener('input', upd); upd();
  }
  function commaIn(e) { if (!e || !e.closest || !(e.closest('.amtw') || e.hasAttribute('data-cm'))) return; var c = commaStr(e.value, fxIn(e)); if (c !== e.value) e.value = c; }
  document.addEventListener('input', function (ev) { var e = ev.target; if (e && e.matches && e.matches('.amtw input,input[data-cm]')) commaIn(e); }, true);
  function setSel(id, v) { var e = $(id); if (!e || v == null || v === '') return; var b = e.nextElementSibling && e.nextElementSibling.classList.contains('segx') ? e.nextElementSibling.querySelector('[data-v="' + String(v).replace(/"/g, '') + '"]') : null; if (b) b.click(); else fillV(id, v); }
  function qaFill(o) {
    fillV('fAmt', o.amt ? String(Math.round(o.amt)) : ''); if (o.date && okDate(o.date)) fillV('fDate', o.date);
    if (o.memo) fillV('fMemo', String(o.memo).slice(0, 80));
  }
  /* 한 줄 기록의 결제 수단(2026-11-20 대표 「ㅇㅋ」): 「점심 9,000 카드」 · 「택시 12,000 현금」 · 「월세 이체」 · 「커피 간편결제」. 「카드값 · 카드대금」은 결제 수단으로 보지 않음 */
  var QPAY = [['card', /(신용카드|체크카드|카드)(?!값|대금|비|론)/], ['cash', /현금/], ['transfer', /계좌\s*이체|이체|송금/], ['easy', /간편\s*결제|[가-힣A-Za-z]+페이/]];
  function qaPay(t) { for (var i = 0; i < QPAY.length; i++) if (QPAY[i][1].test(t)) return { k: QPAY[i][0], ck: QPAY[i][0] === 'card' ? (/체크\s*카드/.test(t) ? 'check' : /신용\s*카드/.test(t) ? 'credit' : '') : '' }; return { k: '', ck: '' }; }
  function qaPayStrip(m) { return m.replace(/\s*(신용카드|체크카드|카드(?!값|대금|비|론)|현금|계좌\s*이체|이체|송금|간편\s*결제)(로|으로)?\s*/g, ' ').replace(/\s*·\s*$/, '').replace(/\s+/g, ' ').trim(); }
  /* 결제 · 입금 알림 글 붙여넣기(2026-11-25 대표 「문자 · 카카오톡 내역 복사 → 붙여넣으면 지출 내역으로」): datasmith-paste.js 가 읽고,
     한 건이면 칸을 채운 지출(환불 · 입금은 수입) 창을 열고, 여러 건이면 고르는 창. 저장은 이용자가 그 창에서 누릅니다. 글은 이 기기 안에서만 읽습니다. */
  function pasteOpen(p) {
    var memo = [p.shop, p.memo].filter(Boolean).join(' · ');
    var cat = window.DS_QA && DS_QA.guessCat ? DS_QA.guessCat(p.shop || '') : '';
    window.DS_LEDGER_QA({ svc: 'asset', act: p.kind === 'income' ? 'income' : 'expense', amt: p.amt, date: p.date, memo: memo, cat: p.kind === 'income' ? '' : cat, t: p.src });
    if (p.refund) toast('승인 취소는 수입(환불)으로 채웠습니다. 원래 지출을 지우려면 그 기록을 열어 삭제하시길 바랍니다');
  }
  var PASTED = [];
  window.DS_LEDGER_PASTE = function (text) {
    if (!X.loaded) return;
    var L = window.DS_PASTE ? DS_PASTE.parse(text) : [];
    if (!L.length) { pasteSheet(text); return; }
    if (S.sp === 'all') setSpace('me');
    if (L.length === 1) return pasteOpen(L[0]);
    PASTED = L;
    openSheet('<span class="grip"></span><div class="sh-h"><b>붙여넣은 알림 ' + L.length + '건</b>' + XB + '</div><span class="sub">기록할 건을 선택하시길 바랍니다. 칸을 채운 창이 열리고, 저장은 그 창에서 누릅니다.</span>'
      + '<div class="list">' + L.map(function (p, i) { return '<button type="button" class="li" data-pst="' + i + '" style="border:0;background:none;width:100%;text-align:left;cursor:pointer;color:inherit;font:inherit">' + badge(p.kind === 'income' ? (p.refund ? '환불' : '수입') : '지출', p.kind === 'income' ? 'salary' : 'food') + '<span class="t"><b style="font-size:15px">' + esc(p.shop || '내용 없음') + '</b><span class="sub">' + esc(dLabel(p.date) + (p.time ? ' ' + p.time : '') + (p.memo ? ' · ' + p.memo : '')) + '</span></span><b style="flex:none" class="' + (p.kind === 'income' ? 'pos' : '') + '">' + (p.kind === 'income' ? '+' : '') + W(p.amt) + '</b></button>'; }).join('') + '</div>');
  };
  function pasteSheet(text) {
    openSheet('<span class="grip"></span><div class="sh-h"><b>알림 글 붙여넣기</b>' + XB + '</div><span class="sub">결제 · 입금 알림 글을 길게 눌러 붙여 넣은 뒤 「읽기」를 누르시길 바랍니다. 글은 이 기기 안에서만 읽습니다.</span>'
      + '<textarea id="pstIn" rows="6" style="width:100%;box-sizing:border-box;padding:12px;border-radius:14px;border:1.5px solid var(--u-hair2);background:var(--u-surf);color:var(--u-ink);font:inherit;font-size:15px">' + esc(text || '') + '</textarea>'
      + (text ? '<span class="sub" style="color:var(--s-me)">금액(「…원」)이 든 결제 · 입금 알림을 찾지 못했습니다.</span>' : '')
      + '<button type="button" class="btn" data-pstread="1">읽기</button>');
  }
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest && e.target.closest('[data-pst],[data-pstread]'); if (!b) return;
    if (b.hasAttribute('data-pstread')) { var t = ($('pstIn') || {}).value || ''; closeSheet(); return window.DS_LEDGER_PASTE(t); }
    var p = PASTED[+b.getAttribute('data-pst')]; if (!p) return; closeSheet(); pasteOpen(p);
  });
  function qaMemoClean(m) {
    var s = ' ' + m + ' ';
    s = s.replace(/(?:기록|등록|저장|입력|추가)\s*(?:해\s*줘|해\s*주세요|해\s*줄래|해|하기|함)?|(?:해\s*줘|해\s*주세요|좀)(?=\s)|(?:샀|구매했|구입했|결제했|썼|냈|지출했|계산했)(?:어요|어|음|다|습니다)?(?=\s)|(?:지출|결제)(?=\s)|(?:을|를)(?=\s)/g, ' ');
    s = s.replace(/(\S+?)에서(?=\s)/, '$1 ·');
    s = s.replace(/\s+/g, ' ').replace(/\s*·\s*$/, '').trim();
    return s.slice(0, 80) || m;
  }
  window.DS_LEDGER_QA = function (o) {
    if (!o || !X.loaded) return;
    var a = o.act || '';
    try {
      if (o.svc === 'asset') {
        if (a === 'fixed') { lcManage('fixed'); editFixed(null, /대출|할부/.test(String(o.t || '')) ? 'loan' : 'fixedcost'); fillV('fName', String(o.name || o.memo || '').slice(0, 60)); fillV('fAmt', o.amt ? String(Math.round(o.amt)) : ''); if (o.day) fillV('fDay', String(o.day)); if (o.cyc) fillV('fCycle', o.cyc); return; }   /* 고정비 한 줄 기록(2026-11-24) */
        if (a === 'item') { editAsset(null); fillV('fName', String(o.memo || o.name || '').slice(0, 60)); fillV('fAmt', o.amt ? String(Math.round(o.amt)) : ''); fillV('fCatA', 'other'); return; }
        var pmq = a === 'income' ? null : pmInText(String(o.t || '') + ' ' + String(o.memo || ''));
        if (pmq && o.memo) { var nmr = new RegExp(pmq.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s*') + '(으로|로)?', 'g'); o.memo = String(o.memo).replace(nmr, ' ').replace(/\s+/g, ' ').trim(); }
        var pq = pmq ? { k: '', ck: '' } : qaPay(String(o.memo || '') + ' ' + String(o.t || '')); if (pq.k && o.memo) o.memo = qaPayStrip(String(o.memo));
        if (o.memo) o.memo = qaMemoClean(String(o.memo));   /* 「쿠팡에서 화장실 용품 샀어」 → 「쿠팡 · 화장실 용품」(말로 한 끝말 · 조사를 덜어냄, 2026-11-27) */
        formBook(a === 'income' ? 'income' : 'expense'); qaFill(o); setSel('fCat', o.cat); supNoteShow('bk', val('fCat'));
        /* 내 지난 기록으로 한 번 더 알아듣기(2026-11-27): 같은 메모를 늘 다른 분류로 남겼다면 그 분류, 금액이 없으면 지난번 금액, 결제 수단을 말하지 않았으면 지난번 수단 */
        try { var rcO = o.memo ? bookRecall(a === 'income' ? 'income' : 'expense')[memoKey(o.memo)] : null;
          if (rcO) rclApply(rcO, { amt: !o.amt, cat: !!recallCat(rcO), pay: !pmq && !(pq && pq.k) }); } catch (eR) {}
        if (pmq) { var pmb = document.querySelector('[data-pmpick="' + pmq.id + '"]'); if (pmb) pmb.click(); }
        if (pq.k) { var pb = document.querySelector('[data-pay="' + pq.k + '"]'); if (pb) pb.click(); }
        if (pq.ck) { var cb = document.querySelector('[data-ckind="' + pq.ck + '"]'); if (cb) cb.click(); }
        return;
      }
      if (o.svc === 'envelope') {
        if (a === 'rec') { S.giveType = '전체'; go('give'); toast('주고받은 돈 목록에서 그 기록을 눌러 수정하시길 바랍니다'); return; }
        formGive('경조사', o.who || '', a === 'recin' ? 'in' : 'out'); qaFill(o); return;
      }
      if (o.svc === 'business') {
        if (SLIM) { var bk = a === 'revenue' || a === 'entry' ? 'income' : 'expense'; formBook(bk); qaFill(o); toast('사업 매출 · 비용 기록은 더 제공하지 않아 ' + (bk === 'income' ? '수입' : '지출') + ' 창으로 열었습니다. 확인한 뒤 저장하시길 바랍니다'); return; }   /* 가계부 정리 */
        if (!X.pid || a === 'rec') { setSpace('store'); S.mtab = 'biz'; tabOn('manage'); go('manage'); toast(X.pid ? '매출 · 비용 목록에서 그 기록을 눌러 수정하시길 바랍니다' : '먼저 사업장을 만드시길 바랍니다'); return; }
        formBiz(); qaFill(o);
        var kd = a === 'revenue' || a === 'entry' ? 'revenue' : a === 'cogs' ? 'cogs' : 'expense', c = X.cats.filter(function (x) { return !x.archived && x.kind === kd; })[0];
        if (c) fillV('fCat', c.id); return;
      }
      if (o.svc === 'project') {
        var pid = o.proj || o.recid || '';
        if (o.recop === 'cost' || a === 'cost') { formPlanCost(pid || null); fillV('fTitle', String(o.task || o.memo || '').slice(0, 120)); qaFill(o); return; }
        if (pid && X.proj.some(function (p) { return p.id === pid; })) { newTask(pid); fillV('fTitle', String(o.task || '').slice(0, 120)); if (o.due) fillV('fDue', o.due); return; }
        sheetNewPlan(S.sp); fillV('fTitle', String(o.task || o.memo || '').slice(0, 60)); if (o.amt) fillV('fAmt', String(Math.round(o.amt))); return;
      }
      if (o.svc === 'memo' || o.svc === 'cal') { C.sel = (o.date && okDate(o.date)) ? o.date : (o.day && okDate(o.day) ? o.day : TODAY); newCal(); fillV('fTitle', String(o.title || o.memo || o.t || '').slice(0, 80)); if (o.time) fillV('fTime', o.time); return; }
    } catch (e) { toast('입력 창을 열지 못했습니다. 아래 단추로 직접 기록하시길 바랍니다'); }
  };
  /* ---------- 한 줄 명령(2026-11-19 대표 지시 「가계부에서 일어날 수 있는 일은 전부 한 줄로 — 열기 · 만들기 · 수정 · 삭제」) ----------
     한 줄 기록 칸(datasmith-qa.js)이 먼저 여기에 묻습니다. 가계부가 알아들으면 그 화면 · 창을 열고 true(또는 안내 글)를 돌려줍니다.
     · 삭제 · 처분은 그 기록의 창까지만 엽니다. 실제로 지우는 것은 이용자가 창에서 「삭제」를 눌렀을 때만입니다.
     · 이름은 이 계정에 실제로 있는 기록(물건 · 고정비 · 사람 · 계획 · 할 일 · 일정 · 가게 기록 · 가계부 메모)에서 찾습니다.
     · peek 가 true 면 무엇을 할지 글로만 돌려줍니다(미리 보기). */
  var LC_NAV = [
    /* 기록 창 · 설정 바로 가기(2026-11-24 대표 「지출만 입력해도 갈 수 있는 곳을 추천」 — 자동 완성과 짝) */
    [/^(?:댓글|코멘트|말풍선)(?:\s*(?:남기기|달기|쓰기))?$/, '댓글 남길 칸 고르기', function () { pinStart(); }],   /* 화면에 댓글 남기기(2026-11-29) */
    [/^지출(?:\s*(?:기록|입력|적기|쓰기))?$/, '지출 기록 창', function () { formBook('expense'); }],   /* 낱말만 적어도 그 창으로(2026-11-29 대표 「특정 키워드는 바로 그 기능 페이지로」) */
    [/^수입(?:\s*(?:기록|입력|적기))?$/, '수입 기록 창', function () { formBook('income'); }],
    [/^예산(?:\s*(?:정하기|설정|수정|입력|기록))?$/, '예산 정하기 창', function () { var sp0 = curSpace() && !curSpace().all ? curSpace() : spaces().filter(function (x) { return x.kind === 'me'; })[0]; if (!sp0) return; var bb = document.createElement('button'); bb.type = 'button'; bb.hidden = true; bb.setAttribute('data-spbud', sp0.id); document.body.appendChild(bb); bb.click(); bb.remove(); }],
    [/^(?:홈|오늘|첫\s*화면)$/, '홈', function () { C.sel = TODAY; C.on = { me: true, fam: true, store: true }; go('glance'); }],
    [/^(?:기록|내역)$/, '가계부 기록', function () { lcManage('book'); }],
    [/^건강\s*수첩$/, '건강 수첩', function () { C.sel = TODAY; C.on = { me: true, fam: true, store: true }; S.glOpen = 'health'; go('glance'); }],
    [/^가족\s*이야기$/, '가족 이야기', function () { if (window.DS_FAMHALL && DS_FAMHALL.open) DS_FAMHALL.open(); else go('glance'); }],
    [/결제\s*수단\s*(?:추가|등록|만들)|카드\s*(?:추가|등록)/, '결제 수단 추가 창', function () { pmSheet(''); }],
    [/결제\s*수단|카드\s*혜택|내\s*카드/, '내 결제 수단(설정)', function () { if (S.sp !== 'me') setSpace('me'); tabOn('settings'); go('settings'); }],
    [/남은\s*돈/, '남은 돈 정리 창', function () { if (SLIM) return toast('남은 돈 정리는 더 제공하지 않습니다'); if (S.sp !== 'me') setSpace('me'); sheetSurplus(); }],
    [/^(?:전체|모두|전체\s*공간|가계부|장부|살림)$/, '전체 보기', function () { setSpace('all'); tabOn('dash'); go('dash'); }],
    [/^(?:나|내\s*공간|내\s*(?:가계부|장부|살림)|나\s*공간)$/, '「나」 공간', function () { setSpace('me'); }],
    [/^(?:우리\s*가족|가족|가족\s*공간)$/, '「우리 가족」 공간', function () { setSpace('fam'); }],
    [/^(?:내\s*가게|내\s*사업|가게|가게\s*공간|사업장?)$/, '「내 사업」 공간', function () { setSpace('store'); }],
    [/대시\s*보드|첫\s*화면|요약/, '대시보드', function () { tabOn('dash'); go('dash'); }],
    [/보고서|리포트|통계|분석/, '통계', function () { tabOn('report'); go('report'); }],
    [/공간\s*(?:꾸미|그림|색|사진|아이콘)|꾸미기/, '공간 꾸미기', function () { if (S.sp === 'all') setSpace('fam'); tabOn('settings'); go('settings'); }],
    [/설정|환경\s*설정/, '설정', function () { if (S.sp === 'all') setSpace('me'); tabOn('settings'); go('settings'); }],
    [/가계부\s*(?:기록|내역|목록)?|지출\s*(?:내역|목록|기록)|수입\s*(?:내역|목록|기록)|쓴\s*돈\s*(?:내역|목록)/, '가계부 기록', function () { lcManage('book'); }],
    [/고정비|구독|정기\s*결제|매달\s*나가는\s*돈|대출/, '고정비', function () { lcManage('fixed'); }],
    [OFF.asset ? /(?!)/ : /자산|물건|내\s*물건|가진\s*것/, '자산 · 물건 목록', function () { lcManage('asset'); }],
    [/함께\s*쓰는\s*사람|가족\s*(?:목록|구성원|관리)|구성원/, '함께 쓰는 사람', function () { lcManage('people'); }],
    [/직원|동료|가게\s*사람/, '사업을 함께 쓰는 사람', function () { lcManage('staff'); }],
    [/분류|카테고리|항목\s*관리/, '분류', function () { lcManage('cats'); }],
    [/매출|손익|가게\s*(?:기록|가계부|비용)|영업이익/, '매출 · 비용', function () { if (SLIM) return toast('사업 매출 · 비용 기록은 더 제공하지 않습니다'); lcManage('biz'); }],
    [/빌린\s*돈/, '주고받은 돈 · 빌린 돈', function () { S.giveType = '빌린 돈'; go('give'); }],
    [/빌려\s*준\s*돈/, '주고받은 돈 · 빌려준 돈', function () { S.giveType = '빌려준 돈'; go('give'); }],
    [/대신\s*낸\s*돈/, '주고받은 돈 · 대신 낸 돈', function () { S.giveType = '대신 낸 돈'; go('give'); }],
    [/용돈/, '주고받은 돈 · 용돈', function () { S.giveType = '용돈'; go('give'); }],
    [/선물/, '주고받은 돈 · 선물', function () { S.giveType = '선물'; go('give'); }],
    [/경조사|축의금|부의금|조의금/, '주고받은 돈 · 경조사', function () { S.giveType = '경조사'; go('give'); }],
    [/주고\s*받은\s*돈|받을\s*돈|갚을\s*돈/, '주고받은 돈', function () { S.giveType = '전체'; go('give'); }],
    [/캘린더|달력|일정/, '캘린더', function () { C.on = { me: true, fam: true, store: true }; go('cal'); }],
    [/계획|계획서|프로젝트/, '계획', function () { var ps = plansOf('all'); if (ps.length === 1) { S.plan = ps[0].id; go('plan'); } else { if (S.sp === 'all') setSpace('me'); tabOn('dash'); go('dash'); toast(ps.length ? '아래 「계획」에서 선택하시길 바랍니다' : '아직 계획이 없습니다. 「새 계획」으로 만들 수 있습니다'); } }],
    [/내\s*계정|계정|로그아웃|비밀번호/, '내 계정 창', function () { sheetAccount(); }],
    [/한꺼번에|일괄|AI/i, 'AI로 한 번에 입력', function () { sheetBulk(); }]
  ];
  /* 함께 쓰는 사람 · 분류 · (사업) 구성원은 「설정」에 있음(2026-11-23) — 그 자리로 */
  function setGo(mg) { if (['people', 'cats', 'staff'].indexOf(mg) < 0) return false; tabOn('settings'); go('settings'); setTimeout(function () { var el = document.getElementById('set-' + mg) || document.getElementById('set-people'); if (el) el.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 120); return true; }
  function lcManage(mg) { var spx = { book: 'me', fixed: 'me', asset: 'me', people: 'fam', give: 'fam', biz: 'store', cats: 'store', staff: 'store' }[mg]; closeSheet(); if (S.sp !== spx) setSpace(spx); if (setGo(mg)) return; S.mtab = mg; tabOn('manage'); go('manage'); }
  function lcAmt(t) { var m = /(\d[\d,]*(?:\.\d+)?)\s*(억|천만|백만|만|천)?\s*원?/.exec(t); if (!m) return 0; var n = parseFloat(m[1].replace(/,/g, '')); var u = { '억': 1e8, '천만': 1e7, '백만': 1e6, '만': 1e4, '천': 1e3 }[m[2]] || 1; if (window.DS_FX && DS_FX.on() && !m[2] && !/원/.test(m[0])) return n > 0 ? DS_FX.toKrw(n) : 0; n = Math.round(n * u); return (m[2] || /원/.test(m[0]) || n >= 100) ? n : 0; }
  function lcNorm(x) { return String(x || '').toLowerCase().replace(/\s+/g, ''); }
  /* 글 안에 들어 있는 내 기록 이름 찾기 — 가장 긴 이름을 고릅니다 */
  function lcFind(t) {
    var n = lcNorm(t), best = null;
    function tryOne(kind, id, name, label) { var k = lcNorm(name); if (k.length < 2 || n.indexOf(k) < 0) return; if (!best || k.length > best.len) best = { kind: kind, id: id, name: String(name), label: label, len: k.length }; }
    X.assets.forEach(function (a) { if (OFF.asset && !isFixed(a)) return; tryOne(isFixed(a) ? 'fixed' : 'asset', a.id, a.name, isFixed(a) ? '고정비' : '물건'); });
    X.proj.forEach(function (p) { tryOne('plan', p.id, p.title, '계획'); });
    X.items.forEach(function (i) { tryOne('item', i.id, i.title, i.type === 'cost' ? '계획 지출' : '할 일'); });
    X.cal.forEach(function (c) { tryOne('cal', c.id, c.title, '일정'); });
    X.env.forEach(function (r) { tryOne('give', r.id, r.person, '주고받은 돈'); });
    X.biz.forEach(function (b) { if (b.memo) tryOne('biz', b.id, b.memo, '사업 기록'); });
    X.book.slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; }).slice(0, 400).forEach(function (b) { if (!b.memo) return; tryOne('book', b.id, b.memo, '가계부 기록'); var w0 = String(b.memo).trim().split(/[\s(]+/)[0]; if (w0 && w0 !== String(b.memo).trim()) tryOne('book', b.id, w0, '가계부 기록'); });   /* 메모 첫 낱말로도(「이어폰 (환불 …)」 → 「이어폰 삭제」) */
    return best;
  }
  function lcOpenRec(f, how) {
    var tail = how === 'del' ? ' 창 아래 「삭제」를 누르면 삭제됩니다' : '';
    if (f.kind === 'asset') { if (how === 'view') { S.asset = f.id; go('asset'); return; } editAsset(f.id); }
    else if (f.kind === 'fixed') editFixed(f.id);
    else if (f.kind === 'plan') { if (how === 'view') { S.plan = f.id; go('plan'); return; } S.plan = f.id; go('plan'); editPlan(f.id); }
    else if (f.kind === 'item') { var it = X.items.filter(function (i) { return i.id === f.id; })[0]; if (it) { S.plan = it.proj_id; go('plan'); } editItem(f.id); }
    else if (f.kind === 'give') { if (how === 'view') { S.giveType = '전체'; go('give'); return; } editGive(f.id); }
    else if (f.kind === 'biz') { lcManage('biz'); editBiz(f.id); }
    else if (f.kind === 'book') { lcManage('book'); editBook(f.id); }
    else if (f.kind === 'cal') { var c = X.cal.filter(function (x) { return x.id === f.id; })[0]; if (c) { var d = new Date(c.day + 'T12:00:00'); C.y = d.getFullYear(); C.m = d.getMonth(); C.sel = c.day; } C.on = { me: true, fam: true, store: true }; go('cal'); if (how === 'del') tail = ' 그 일정 오른쪽의 「삭제」를 누르면 삭제됩니다'; else if (how === 'edit') tail = ' 일정은 삭제한 뒤 다시 등록하는 방식입니다'; }
    if (how === 'del') { setTimeout(function () { var db = document.querySelector('#sheet [data-del]'); if (db && !db.getAttribute('data-sure')) { db.click(); try { db.scrollIntoView({ block: 'center', behavior: 'smooth' }); db.focus({ preventScroll: true }); } catch (e) {} tail = ' 「한 번 더 누르면 삭제」를 누르면 삭제됩니다'; } toast('「' + f.name + '」' + tail); }, 120); return; }
    if (tail) toast('「' + f.name + '」' + tail);
  }
  var LC_DMETH = [[/중고|팔|판매|매각/, 'sell'], [/양도|물려|줬/, 'private_transfer'], [/기부|기증/, 'donation'], [/보상/, 'trade_in'], [/대여|빌려\s*줬|임대/, 'lend'], [/재활용/, 'recycle'], [/버리|버렸|폐기/, 'discard'], [/반품|환불/, 'return_refund']];
  /* 한 줄 기록 자동 완성(datasmith-qa.js 가 부름, 2026-11-24): 이 화면에서 바로 갈 수 있는 말 · 내 기록 이름 + 할 수 있는 일 */
  window.DS_QA_SUG = function () {
    var base = ['지출 기록', '지출 내역', '지출 수정', '지출 삭제', '수입 기록', '수입 내역', '고정비 추가', '고정비 목록', '구독 해지', '물건 등록', '자산 목록', '물건 처분', '예산 정하기', '캘린더', '일정 추가', '계획 만들기', '계획 열기', '주고받은 돈', '빌린 돈', '빌려준 돈', '경조사', '통계', '설정', '결제 수단 추가', '내 결제 수단', '카드 혜택', '남은 돈 정리', 'AI로 한꺼번에', '내 계정', '매출 내역', '함께 쓰는 사람', '대시보드'];
    if (SLIM) base = base.filter(function (x) { return ['물건 처분', '카드 혜택', '남은 돈 정리', '매출 내역', '물건 등록', '자산 목록'].indexOf(x) < 0; });   /* 가계부 정리로 뺀 기능 */
    var names = [], seen = {};
    function nm(n, verbs) { n = String(n || '').trim().split(/[\s(]+/)[0]; if (n.length < 2 || /^\d/.test(n) || seen[n]) return; seen[n] = 1; names.push([n, verbs]); }
    if (X.loaded) {
      X.book.slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; }).slice(0, 200).forEach(function (b) { nm(b.memo, b.kind === 'expense' ? ['수정', '삭제', '환불'] : ['수정', '삭제']); });
      X.assets.forEach(function (a) { nm(a.name, isFixed(a) ? ['수정', '해지'] : ['처분', '환불', '수정']); });
      X.proj.forEach(function (pj) { nm(pj.title, ['열기', '수정']); });
    }
    return { base: base, names: names, desc: { '지출 내역': '가계부 기록 목록 열기', '수입 내역': '가계부 기록 목록 열기', '예산 정하기': '가계부 예산 정하기 열기' } };
  };
  window.DS_LOCAL_CMD = function (raw, peek) {
    if (!X.loaded) return false;
    var t = String(raw || '').trim(); if (!t || t.length > 60) return false;
    var hasAmt = lcAmt(t) > 0;
    var vDel = /지우|지워|삭제|없애|취소\s*해|빼\s*줘|빼기/.test(t), vEdit = /고치|고쳐|수정|바꾸|바꿔|변경|편집/.test(t), vNew = /추가|등록|새\s|새로|만들|적기|적어|넣기|넣어|기록\s*하|초대|\+/.test(t), vOpen = /열기|열어|보기|보여|가기|이동|확인|목록|내역|화면|어디/.test(t), vDisp = /처분|중고로?\s*(?:팔|판매)|팔았|팔기|판매|매각|양도|기부|기증|버리|버렸|폐기|잃어버|분실|반품|환불/.test(t), vEnd = /해지|끊|종료|그만/.test(t);
    function ok(label, fn) { if (peek) return label; try { fn(); } catch (e) { toast('열지 못했습니다. 아래 단추로 직접 해 주시길 바랍니다'); } return label; }
    var f = lcFind(t);
    /* 0) 가계부 기록 환불(2026-11-24 대표 지시 「이어폰 환불 · 삭제 같은 명령어로 그 내역의 기능이 바로」): 전액이면 그 지출을 지우는 창(삭제 한 번 눌러 둠), 금액이 있으면 그만큼 줄이는 수정 창 — 저장 · 삭제는 이용자가 누름 */
    if (/환불|반품/.test(t) && f && f.kind === 'book') {
      var rbk = X.book.filter(function (x) { return x.id === f.id; })[0];
      if (rbk && rbk.kind === 'expense') {
        var rfa = lcAmt(t), orig = +rbk.amount || 0;
        if (rfa > 0 && rfa < orig) return ok('「' + f.name + '」 일부 환불 — 지출을 ' + W(orig - rfa) + '로 줄이기', function () { lcOpenRec(f, 'edit'); setTimeout(function () { fillV('fAmt', String(orig - rfa)); var mm = $('fMemo'); if (mm && !/환불/.test(mm.value)) mm.value = (mm.value + ' (환불 ' + W(rfa) + ')').trim(); toast('금액을 확인하고 저장을 누르시길 바랍니다'); }, 120); });
        return ok('「' + f.name + '」 전액 환불 — 이 지출 삭제', function () { lcOpenRec(f, 'del'); });
      }
    }
    /* 1) 물건 처분 — 가계부 정리(SLIM)로 뺌: 물건을 정리했으면 그 물건 수정에서 상태를 바꿈 */
    if (vDisp && SLIM && !(f && f.kind === 'fixed')) { var tgS = f && f.kind === 'asset' ? f : null; return ok(tgS ? '「' + tgS.name + '」 수정 창 열기 — 상태를 바꾸시길 바랍니다' : '물건 목록 열기', function () { if (tgS) editAsset(tgS.id); else lcManage('asset'); toast('처분 기능은 더 제공하지 않습니다. 물건 수정에서 상태(판매 · 양도 · 폐기 등)를 바꾸시길 바랍니다'); }); }
    if (vDisp && !SLIM && !(f && f.kind !== 'asset' && f.kind !== 'fixed')) {
      var as = X.assets.filter(function (a) { return !isFixed(a) && held(a); });
      var tg = f && f.kind === 'asset' ? f : (as.length === 1 ? { id: as[0].id, name: as[0].name } : null);
      if (tg) { var dm = 'sell'; LC_DMETH.forEach(function (m) { if (m[0].test(t) && DMETH.some(function (x) { return x[0] === m[1]; })) dm = m[1]; }); return ok('「' + tg.name + '」 처분 창 열기', function () { S.asset = tg.id; go('asset'); sheetDispose(dm); var a1 = lcAmt(t); if (dm === 'return_refund') { var ra1 = X.assets.filter(function (a) { return a.id === tg.id; })[0]; fillV('dRef', String(a1 || (ra1 && +ra1.purchasePrice) || '')); } else if (a1) fillV('dIn', String(a1)); }); }
      return ok('자산 목록 열기 — 처분할 물건을 누르시길 바랍니다', function () { lcManage('asset'); toast(as.length ? '처분할 물건을 누른 뒤 「처분하기」를 누르시길 바랍니다' : '등록한 물건이 아직 없습니다'); });
    }
    /* 1-1) 다시 산 물건: 「지갑 재구매」「건전지 또 샀음 5천원」 → 이름이 가장 비슷한 내 물건의 반복 구매 칸(2026-11-20 대표 지시) */
    var RB = /(?:재\s*구매|재\s*구입|또\s*(?:샀|구매|구입)|다시\s*(?:샀|구매|구입)|새로\s*(?:샀|바꿨|교체)|교체|리필)(?:함|했음|했다|했어|했습니다|음|다|어|요)?/;
    if (!OFF.asset && (RB.test(t) || (/구매|구입|샀|장만/.test(t) && f && f.kind === 'asset'))) {
      var q1 = t.replace(/(\d[\d,]*(?:\.\d+)?)\s*(억|천만|백만|만|천)?\s*원?/, ' ').replace(RB, ' ').replace(/구매(?:함|했음|했다|했어)?|구입(?:함|했음|했다)?|샀음|샀다|샀어|샀|장만(?:함|했음)?|(?:을|를)(?=\s|$)|새로|오늘|어제/g, ' ').replace(/\s+/g, ' ').trim();
      var ra = (f && f.kind === 'asset') ? X.assets.filter(function (a) { return a.id === f.id; })[0] : lcLike(q1);
      if (ra) { var ramt = lcAmt(t); return ok('「' + ra.name + '」 아래에 새 구매 쌓기' + (ramt ? ' · ' + ramt.toLocaleString('ko-KR') + '원' : ''), function () { lcRepeatOpen(ra, ramt, t); }); }
      if (RB.test(t) && q1) { var ra0 = lcAmt(t); return ok('「' + q1 + '」 물건 등록 창 열기 — 같은 이름의 물건이 아직 없습니다', function () { editAsset(null); fillV('fName', q1.slice(0, 60)); if (ra0) fillV('fAmt', String(ra0)); }); }
    }
    /* 1-1b) 매월 변동 고정비 + 금액: 「가스비 92,710」 → 그 고정비의 낸 금액 내역에 쌓기 */
    if (f && f.kind === 'fixed' && hasAmt && !vDel && !vEdit) {
      var fx = X.assets.filter(function (a) { return a.id === f.id; })[0];
      if (fx && fx.amountVariability === 'variable') { var famt = lcAmt(t); return ok('「' + f.name + '」 낸 금액 내역에 ' + famt.toLocaleString('ko-KR') + '원 쌓기', function () { editFixed(fx.id); setTimeout(function () { fillV('hAmt', String(famt)); var e = $('hAmt'); if (e) { e.scrollIntoView({ block: 'center' }); e.focus(); } toast('날짜를 확인하고 「이번 금액 추가」를 누르면 쌓입니다'); }, 60); }); }
    }
    /* 1-2) 물건을 샀을 때: 「노트북 구매」「이어폰 15만원 샀음」 → 물건 등록 창(이름 · 산 값 채움) */
    /* 2026-11-27 대표 「쿠팡에서 화장실 용품 30,000원 샀어」가 물건 등록으로 감: 쓰고 없어지는 것(용품 · 휴지 · 세제 · 식비 등)은 지출로, 오래 쓰는 물건이거나 10만 원 이상일 때만 물건 등록 */
    var LC_USE = /용품|휴지|물티슈|세제|샴푸|린스|치약|칫솔|기저귀|분유|사료|간식|식재료|장보기|장\s*봤|마트|반찬|과일|채소|고기|우유|커피|음료|점심|저녁|아침|배달|약국|약값|화장품|소모품|생필품|건전지|쓰레기|봉투/, LC_DUR = /노트북|컴퓨터|이어폰|헤드폰|휴대폰|핸드폰|스마트폰|태블릿|모니터|카메라|TV|텔레비전|시계|스피커|키보드|마우스|가구|소파|침대|책상|의자|냉장고|세탁기|건조기|청소기|에어컨|공기청정기|자전거|유모차|카시트|자동차|오토바이/i;
    if (!OFF.asset && /구매|구입|샀|장만/.test(t) && !(LC_USE.test(t) && !LC_DUR.test(t)) && (LC_DUR.test(t) || lcAmt(t) >= 100000 || !hasAmt)) {
      var nm0 = t.replace(/(\d[\d,]*(?:\.\d+)?)\s*(억|천만|백만|만|천)?\s*원?/, ' ').replace(/구매(?:함|했음|했다|했어)?|구입(?:함|했음|했다)?|샀음|샀다|샀어|샀|장만(?:함|했음)?|(?:을|를)(?=\s|$)|새로/g, ' ').replace(/\s+/g, ' ').trim();
      return ok((nm0 ? '「' + nm0 + '」 ' : '') + '물건 등록 창 열기', function () { editAsset(null); if (nm0) fillV('fName', nm0.slice(0, 60)); var a2 = lcAmt(t); if (a2) fillV('fAmt', String(a2)); fillV('fCatA', /노트북|컴퓨터|이어폰|헤드폰|휴대폰|핸드폰|폰|태블릿|모니터|카메라|TV|텔레비전|시계|스피커|키보드|마우스/i.test(t) ? 'electronics' : /소파|책상|의자|침대|식탁|옷장|서랍|가구/.test(t) ? 'furniture' : /냉장고|세탁기|건조기|청소기|에어컨|전자레인지|밥솥/.test(t) ? 'appliance' : 'other'); });
    }
    /* 2) 고정비 끝내기 */
    if (vEnd && f && f.kind === 'fixed') return ok('「' + f.name + '」 고정비 창 열기 — 「종료」로 합계에서 제외할 수 있습니다', function () { editFixed(f.id); });
    /* 3) 이름이 있는 기록: 삭제 · 수정 · 열기 */
    if (f && (vDel || vEdit || vOpen || (!vNew && !hasAmt))) {
      var how = vDel ? 'del' : vEdit ? 'edit' : (vOpen || f.kind === 'asset' || f.kind === 'plan') ? 'view' : 'edit';
      return ok('「' + f.name + '」 ' + f.label + (how === 'del' ? ' 삭제 창 열기' : how === 'edit' ? ' 수정' : ' 열기'), function () { lcOpenRec(f, how); });
    }
    /* 4) 이름 없이 「○○ 삭제 · 수정」 → 그 목록으로 */
    if ((vDel || vEdit) && !hasAmt) {
      var L = [[/물건|자산/, 'asset', '자산 목록'], [/고정비|구독|대출/, 'fixed', '고정비 목록'], [/매출|비용|가게/, 'biz', '매출 · 비용 목록'], [/분류/, 'cats', '분류 목록'], [/지출|수입|가계부|기록/, 'book', '가계부 기록']];
      if (SLIM) L = L.filter(function (x) { return x[1] !== 'biz'; });   /* 가계부 정리 */
      if (OFF.asset) L = L.filter(function (x) { return x[1] !== 'asset'; });
      for (var i = 0; i < L.length; i++) if (L[i][0].test(t)) { var li = L[i]; return ok(li[2] + ' 열기 — ' + (vDel ? '지울' : '고칠') + ' 줄을 누르시길 바랍니다', function () { lcManage(li[1]); toast((vDel ? '지울' : '고칠') + ' 줄을 누르시길 바랍니다'); }); }
      if (/일정|캘린더/.test(t)) return ok('캘린더 열기 — 날짜를 눌러 일정을 선택하시길 바랍니다', function () { C.on = { me: true, fam: true, store: true }; go('cal'); });
      if (/계획|할\s*일/.test(t)) return ok('계획 열기', function () { LC_NAV.filter(function (n) { return n[1] === '계획'; })[0][2](); });
      if (/주고\s*받|빌린|빌려|경조사|용돈|선물|대신/.test(t)) return ok('주고받은 돈 열기 — 줄을 눌러 ' + (vDel ? '삭제하시길' : '수정하시길') + ' 바랍니다', function () { S.giveType = '전체'; go('give'); });
    }
    /* 5) 만들기 */
    var who = (/([가-힣]{2,4})\s*(?:에게|한테|께|님|씨)/.exec(t) || [])[1] || '', am = lcAmt(t);
    var GT = [[/빌린|꿨|꾸었|빌렸/, '빌린 돈', 'in'], [/빌려\s*(?:준|줬|줌)|꿔\s*줬/, '빌려준 돈', 'out'], [/대신\s*(?:낸|냈|내)/, '대신 낸 돈', 'out'], [/용돈/, '용돈', /받/.test(t) ? 'in' : 'out'], [/선물/, '선물', /받/.test(t) ? 'in' : 'out']];
    for (var g = 0; g < GT.length; g++) if (GT[g][0].test(t) && (vNew || am || who)) { var gt = GT[g]; return ok('주고받은 돈 · ' + gt[1] + ' 기록 창 열기', function () { formGive(gt[1], who, gt[2]); if (am) fillV('fAmt', String(am)); }); }
    if (vNew && !am) {
      if (/고정비|구독|정기\s*결제|통신비|관리비|월세|보험/.test(t)) return ok('고정비 추가 창 열기', function () { lcManage('fixed'); editFixed(null, 'fixedcost'); });
      if (/대출|할부|이자/.test(t)) return ok('대출 추가 창 열기', function () { lcManage('fixed'); editFixed(null, 'loan'); });
      if (!OFF.asset && /물건|자산/.test(t)) return ok('물건 · 자산 등록 창 열기', function () { editAsset(null); });
      if (/할\s*일/.test(t)) { var pl = (f && f.kind === 'plan') ? f : (plansOf('all').length === 1 ? { id: plansOf('all')[0].id } : null); if (pl) return ok('할 일 추가 창 열기', function () { S.plan = pl.id; go('plan'); newTask(pl.id); }); return ok('계획 열기 — 계획을 선택한 뒤 할 일을 추가하시길 바랍니다', function () { LC_NAV.filter(function (n) { return n[1] === '계획'; })[0][2](); }); }
      if (/계획에\s*쓴|계획\s*(?:비용|지출)/.test(t)) return ok('계획 지출 기록 창 열기', function () { formPlanCost(f && f.kind === 'plan' ? f.id : null); });
      if (!OFF.plan && /계획|프로젝트/.test(t)) return ok('새 계획 만들기 창 열기', function () { sheetNewPlan(S.sp === 'all' ? 'me' : S.sp); });
      if (/일정|약속|캘린더/.test(t)) return ok('일정 추가 창 열기', function () { C.on = { me: true, fam: true, store: true }; go('cal'); newCal(); });
      if (/가족|식구/.test(t) && /초대|추가/.test(t)) return ok('가족 추가 창 열기', function () { lcManage('people'); if (S.sp === 'fam' && curSpace() && curSpace().led) sheetAddMember(); else toast('그 공간에서 「이 공간 가계부 만들기」를 먼저 누르시길 바랍니다'); });
      if (/직원|동료/.test(t)) return ok('사업을 함께 쓰는 사람 화면 열기', function () { lcManage('staff'); });
      if (/분류|카테고리/.test(t)) return ok(X.pid ? '분류 추가 창 열기' : '사업장 만들기 창 열기', function () { lcManage('cats'); X.pid ? sheetNewCat() : sheetNewBiz(); });
      if (SLIM && /사업장|가게\s*(?:만들|등록|추가|수입|비용|지출)|매출|원가|재료비|가져간\s*돈|생활비로/.test(t)) return ok('사업 기록은 더 제공하지 않습니다', function () { toast('사업 매출 · 비용 기록은 더 제공하지 않습니다. 지출 · 수입으로 기록하시길 바랍니다'); });
      if (/사업장|가게\s*(?:만들|등록|추가)/.test(t)) return ok('사업장 만들기 창 열기', function () { setSpace('store'); sheetNewBiz(); });
      if (/매출|가게\s*(?:수입|비용|지출)|원가|재료비/.test(t)) return ok(X.pid ? '사업 매출 · 비용 기록 창 열기' : '사업장 만들기 창 열기', function () { if (!X.pid) { setSpace('store'); return sheetNewBiz(); } formBiz(); });
      if (/가져간\s*돈|생활비로/.test(t)) return ok('사업 인출 기록 창 열기', function () { setSpace('store'); sheetDraw(); });
      if (/경조사|축의|부의|조의/.test(t)) return ok('경조사 기록 창 열기', function () { formGive('경조사', who); });
      if (/주고\s*받/.test(t)) return ok('주고받은 돈 기록 창 열기', function () { formGive('경조사', who); });
      if (/수입|월급|용돈\s*받/.test(t)) return ok('수입 기록 창 열기', function () { formBook('income'); });
      if (/지출|쓴\s*돈|가계부/.test(t)) return ok('지출 기록 창 열기', function () { formBook('expense'); });
    }
    if (/가져간\s*돈|생활비로\s*가져/.test(t)) return ok('사업 인출 기록 창 열기', function () { setSpace('store'); sheetDraw(); if (am) fillV('fAmt', String(am)); });
    /* 6) 열기: 금액이 없고, 화면 이름만 있거나 「열기 · 보기」가 붙은 글 */
    if (!am && (vOpen || t.replace(/\s+/g, '').length <= 9)) {
      var core = t.replace(/(?:을|를|으로|로|에|좀|화면|창)?\s*(?:열기|열어\s*줘?|보기|보여\s*줘?|가기|가\s*줘|이동|확인|목록|내역)\s*$/, '').trim() || t;
      for (var k = 0; k < LC_NAV.length; k++) if (LC_NAV[k][0].test(core)) { var nv = LC_NAV[k]; return ok(nv[1] + ' 열기', nv[2]); }
    }
    return false;
  };
  /* 태아 · 영유아 화면 계획 할 일의 「지출」(2026-11-20): /ledger/?add=plancost&pid=계획&title=할 일 — 계획 지출 창을 그 계획 · 이름으로 채워 엽니다. 저장은 이용자가 누를 때만 */
  function addOpen() {
    var q = null; try { q = new URLSearchParams(location.search); } catch (e) { return; }
    /* 첫 화면은 한눈에 보기(2026-11-25 대표 「어플 · 웹을 켜면 한눈에 보기가 첫 페이지」): 앱을 켜거나 주소 · 즐겨찾기로 처음 들어온 때(이번 창에서 처음, 다른 가록 화면에서 넘어온 것이 아닐 때)만 */
    var fresh = !location.search && !location.hash && (function () { try { if (sessionStorage.getItem('ds.glance.s')) return false; sessionStorage.setItem('ds.glance.s', '1'); var r = document.referrer; if (!r) return true; var u = new URL(r); return u.origin !== location.origin || /\/login\.html$|^\/((kr|en)\/?)?$/.test(u.pathname); } catch (e) { return false; } })();
    if (fresh) { C.sel = TODAY; C.on = { me: true, fam: true, store: true }; return go('glance'); }
    if (q && q.get('sp')) { var spq = q.get('sp'), spx = spaces().filter(function (x) { return x.id === spq; })[0] || (spq === 'me' ? spaces().filter(function (x) { return x.kind === 'me'; })[0] : null); try { history.replaceState(null, '', location.pathname); } catch (e) {} if (spx) return setSpace(spx.kind, spx.id); }   /* 프로필 모듈에서 가계부의 나 · 가족을 고르면(2026-11-28) */
    if (q && q.get('go') === 'year' && !OFF.year) { try { history.replaceState(null, '', location.pathname); } catch (e) {} YR.from = 'glance'; return go('year'); }   /* 우리 가족 올해 결산(2026-11-27) — 옛 /year/ 도 여기로 */
    if (q && q.get('spnew') === 'fam') { try { history.replaceState(null, '', location.pathname); } catch (e) {} return setTimeout(function () { sheetSpaceEdit(null, 'fam'); }, 300); }   /* 다른 화면 프로필 줄의 「가족 ＋」(2026-11-29) */
    if (q && q.get('go') === 'health') { try { history.replaceState(null, '', location.pathname); } catch (e) {} C.sel = TODAY; C.on = { me: true, fam: true, store: true }; S.glOpen = 'health'; go('glance'); return setTimeout(function () { var h = document.getElementById('fam-health'); if (h) try { h.scrollIntoView({ block: 'start' }); window.scrollBy(0, -80); } catch (e) {} }, 400); }   /* 가족 건강 수첩(2026-11-27) */
    if (q && q.get('go') === 'parent') { try { history.replaceState(null, '', location.pathname); } catch (e) {} C.sel = TODAY; C.on = { me: true, fam: true, store: true }; if (window.DS_SENIOR_OFF === false) return location.replace('/senior/'); }   /* 어르신 돌봄은 /senior/ 로 합침(2026-11-27) · 2026-11-28 걷어냄 — 「오늘」에 머묾 */
    if (q && q.get('go') === 'glance') { var wantN = q.get('panel') === 'notif'; try { history.replaceState(null, '', location.pathname); } catch (e) {} C.sel = TODAY; C.on = { me: true, fam: true, store: true }; go('glance'); if (wantN) setTimeout(function () { try { if (window.DS_NOTIF && window.DS_NOTIF.open) window.DS_NOTIF.open(); } catch (e) {} }, 700); return; }   /* 한눈에 보기(2026-11-25) */
    if (q && q.get('go') === 'cal') { var cd = q.get('day') || ''; try { history.replaceState(null, '', location.pathname); } catch (e) {} if (okDate(cd)) { C.sel = cd; C.y = +cd.slice(0, 4); C.m = +cd.slice(5, 7) - 1; } C.on = { me: true, fam: true, store: true }; return go('cal'); }   /* 태아 · 영유아 화면의 「캘린더에서 보기」(2026-11-20) */
    /* 앱 아이콘 바로가기 · Siri 단축어(2026-11-23 앱 심사 대비): ?add=expense → 지출 기록 창, ?add=oneline → 한 줄 기록 칸에 커서 */
    /* 함께 모으기 알림(sql/1243): /ledger/?go=pool&p=가계부 번호 — 그 공간으로 옮겨 모으기 창을 엽니다 */
    if (q && q.get('go') === 'pool' && !OFF.pool) { var pp = q.get('p') || ''; try { history.replaceState(null, '', location.pathname); } catch (e) {} var psp = spaces().filter(function (x) { return x.kind === 'fam' && x.led === pp; })[0]; if (psp) { S.poolOpen = true; setSpace('fam', psp.id); } return; }
    /* 홈 화면 위젯(2026-11-25): ?add=income → 수입 기록 창, ?go=give → 주고받은 돈 */
    /* 가계부 전체 보기 · 대상별 돌봄 비용(2026-11-28 — /datasmith-who.js): ?go=salim → 가계부 대시보드, ?go=who&t=대상[&add=1] → 그 대상의 이번 달 지출 목록(또는 지출 기록 창에 대상을 골라 둠) */
    if (q && q.get('go') === 'salim') { try { history.replaceState(null, '', location.pathname); } catch (e) {} if (S.sp !== 'me') setSpace('me'); tabOn('dash'); return go('dash'); }
    if (q && q.get('go') === 'who') { var wk = String(q.get('t') || ''), wadd = q.get('add') === '1'; try { history.replaceState(null, '', location.pathname); } catch (e) {} if (S.sp !== 'me') setSpace('me'); tabOn('dash'); go('dash');
      if (!/^(home|(pet|baby|parent):[A-Za-z0-9_-]{1,80})$/.test(wk)) return;
      if (wadd) { formBook('expense'); return setTimeout(function () { try { DS_WHO.pickSet(wk, true); } catch (e) {} }, 30); }
      return setTimeout(function () { whoSheet(wk); }, 60); }
    if (q && q.get('go') === 'give') { try { history.replaceState(null, '', location.pathname); } catch (e) {} if (S.sp !== 'me') setSpace('me'); S.giveType = '전체'; return go('give'); }
    if (q && (q.get('add') === 'expense' || q.get('add') === 'income' || q.get('add') === 'oneline' || q.get('add') === 'voice' || q.get('add') === 'plus')) { var ak = q.get('add'); try { history.replaceState(null, '', location.pathname); } catch (e) {}
      if (ak === 'expense' || ak === 'income') return formBook(ak);
      if (ak === 'plus' || ak === 'oneline') return setTimeout(function () { try { sheetAdd(); } catch (e) {} }, 500);   /* 위젯 「직접 기록」 = 아래 메뉴 ＋ 와 같은 창(2026-11-29 — 한 줄 기록 칸은 감춰 둠) */
      /* 「말로 기록」 위젯 · Siri(2026-11-27 대표 「위젯에 한 줄 기록을 음성 인식으로 바로」): 누르면 바로 듣기 시작 — 들은 말은 한 줄 기록으로 읽고, 저장 전 「다음과 같이 읽었습니다」 확인(datasmith-voice.js). 음성 인식이 없는 판이면 한 줄 기록 칸에 커서 */
      if (ak === 'voice') { var vn = 0; return (function vgo() { if (window.DS_VOICE && DS_VOICE.can && DS_VOICE.can()) { try { DS_VOICE.start(); return; } catch (e) {} } if (++vn < 20) return setTimeout(vgo, 200); var i = document.getElementById('ds-qa-in'); if (i) { try { i.scrollIntoView({ block: 'center' }); } catch (e) {} i.focus(); } })(); }
      return setTimeout(function () { var i = document.getElementById('ds-qa-in'); if (i) { try { i.scrollIntoView({ block: 'center' }); } catch (e) {} i.focus(); } }, 600); }
    if (!q || q.get('add') !== 'plancost') return;
    var pid = q.get('pid') || '', t = String(q.get('title') || '').slice(0, 120);
    try { history.replaceState(null, '', location.pathname); } catch (e) {}
    if (!ACC.project) return;
    formPlanCost(X.proj.some(function (x) { return x.id === pid; }) ? pid : null); var ti = $('fTitle'); if (ti && t) ti.value = t.replace(/\s*\(.*\)\s*$/, '');
  }
  /* 출산 준비 계획(2026-11-20 대표 「육아에 예비 엄마도 · 우리 계획 기능도 활용」): 태아 · 영유아 화면의 단추가 /ledger/?tpl=birth&due=예정일 로 보냅니다.
     「새 계획」 창을 채워 열고, 이용자가 「계획 만들기」를 누를 때만 계획과 기본 할 일을 만듭니다(할 일은 계획 안에서 고치고 지울 수 있음). */
  var TPL_BIRTH = [['임신 · 출산 진료비 지원 알아보기', -200], ['산후조리 장소 정하기', -150], ['출산휴가 · 육아휴직 일정 상의하기', -90], ['아기 옷 · 기저귀 · 젖병 준비', -42], ['아기 잠자리 준비', -42], ['카시트 준비', -28], ['출산 가방 싸기', -28], ['출생신고 (태어난 날부터 한 달 안)', 30]];
  function tplOpen() {
    var q = null; try { q = new URLSearchParams(location.search); } catch (e) { return; }
    if (!q || q.get('tpl') !== 'birth') return;
    try { history.replaceState(null, '', location.pathname); } catch (e) {}
    var due = q.get('due');
    sheetNewPlan('me', 'birth'); S.tpl = { kind: 'birth', due: okDate(due) ? due : '' };
    var t = $('fTitle'); if (t) t.value = '출산 준비'; var d = $('fDue'); if (d && S.tpl.due) d.value = S.tpl.due;
    var b = document.querySelector('[data-save="plan"]'); if (b) b.insertAdjacentHTML('beforebegin', '<span class="sub">계획을 만들면 출산 가방 · 카시트 · 출생신고 같은 할 일 ' + TPL_BIRTH.length + '개를 예정일에 맞춰 넣어 드립니다. 할 일은 계획 안에서 고치거나 지울 수 있습니다.</span>');
  }
  /* 가족 초대 받기(2026-11-20 — 옛 가계부 설정 화면을 닫으면서 가계부로 옮김): /ledger/?invite=코드 로 오면 받을지 묻는 창을 엽니다.
     받기는 이용자가 「초대 받기」를 누를 때만(household_accept). 옛 주소 /asset/settings/?invite= 도 맨 위 404 가 여기로 보냅니다 */
  var INV_ERR = [['household member limit reached', '함께 쓰는 사람은 최대 3명까지입니다.'], ['already a member', '이미 함께 쓰는 사람입니다.'],
    ['invite not found', '초대를 찾을 수 없습니다. 받은 링크를 다시 확인해 주시길 바랍니다.'], ['invite expired', '초대 기간(7일)이 지났습니다. 보낸 분께 새 초대를 부탁해 주시길 바랍니다.'],
    ['invite is not usable', '이미 사용했거나 취소된 초대입니다.'], ['invite email does not match', '초대받은 이메일과 지금 로그인한 계정이 다릅니다. 초대받은 주소로 로그인해 주시길 바랍니다.'],
    ['you cannot join your own household', '내가 만든 초대는 내가 받을 수 없습니다.'], ['authentication required', '로그인이 필요합니다.']];
  function invErr(e) { var t = String((e && e.message) || ''); for (var i = 0; i < INV_ERR.length; i++) if (t.indexOf(INV_ERR[i][0]) >= 0) return INV_ERR[i][1]; return '초대를 받지 못했습니다. 잠시 뒤 다시 시도해 주시길 바랍니다.'; }
  function inviteOpen() {
    var code = ''; try { code = String(new URLSearchParams(location.search).get('invite') || '').trim(); } catch (e) { return; }
    if (!code) return;
    try { history.replaceState(null, '', location.pathname); } catch (e) {}
    if (!/^[a-z0-9]{16,128}$/i.test(code)) { toast('초대 링크가 올바르지 않습니다. 받은 링크를 다시 확인해 주시길 바랍니다'); return; }
    openSheet('<span class="grip"></span><div class="sh-h"><b>공간 초대</b>' + XB + '</div>'
      + '<p class="sub">함께 쓰자는 공간 초대를 받았습니다. 받으면 보낸 분이 함께 쓰기로 한 기록이 이 가계부의 공간에 보입니다. 내 기록은 내가 함께 쓰기로 한 것만 보입니다.</p>'
      + '<p class="sub" id="invMsg" role="status"></p><div class="row" style="gap:8px"><button type="button" class="btn ghost" data-close="1">나중에</button><button type="button" class="btn sp" id="invOk">초대 받기</button></div>');
    var b = $('invOk'); if (!b) return;
    b.onclick = async function () {
      b.disabled = true; b.textContent = '받는 중';
      try {
        var r = await AS().rpc('household_accept', { p_token: code }); if (r.error) throw r.error;
        var who = (r.data && r.data.owner_email) || '보낸 분';
        closeSheet(); toast(r.data && r.data.already ? who + '님과 이미 함께 쓰고 있습니다' : who + '님과 함께 쓰기로 연결했습니다');
        try { await load(['house']); } catch (e2) {} var fsp = spaces().filter(function (x) { return x.kind === 'fam'; })[0]; if (fsp) setSpace('fam', fsp.id); render();
      } catch (e) { b.disabled = false; b.textContent = '초대 받기'; var m = $('invMsg'); if (m) m.textContent = invErr(e); }
    };
  }
  function qaHandoff() {
    /* 다른 화면의 한 줄 기록이 「가계부에서 할 일」을 글로 넘긴 경우(ds.qa.cmd, 2분) — 가계부가 그 글을 알아듣고 화면 · 창을 엽니다 */
    var cm = null; try { cm = JSON.parse(localStorage.getItem('ds.qa.cmd') || 'null'); localStorage.removeItem('ds.qa.cmd'); } catch (e) {}
    if (cm && cm.t && Date.now() - (+cm.at || 0) < 120000 && window.DS_LOCAL_CMD) { setTimeout(function () { try { window.DS_LOCAL_CMD(String(cm.t), false); } catch (e) {} if (cm.who && window.DS_WHO) setTimeout(function () { try { DS_WHO.pickSet(String(cm.who), true); } catch (e2) {} }, 120); }, 80); return; }   /* cm.who: 어르신 화면 진료비 → 그 어르신(2026-11-28) */
    var q = null; try { q = JSON.parse(localStorage.getItem('ds.qa') || 'null'); } catch (e) {}
    if (!q || Date.now() - (+q.at || 0) > 120000 || ['asset', 'envelope', 'business', 'project', 'memo', 'cal'].indexOf(q.svc) < 0) return;
    try { localStorage.removeItem('ds.qa'); } catch (e) {}
    setTimeout(function () { window.DS_LEDGER_QA(q); }, 80);
  }

