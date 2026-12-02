  /* ---------- 저장 (새 기록만 더함) ---------- */
  function val(id) { var e = $(id); if (!e) return ''; var s = String(e.value || '').trim(); if (e.dataset && e.dataset.fx === '1' && window.DS_FX && DS_FX.on()) { var f = parseFloat(s.replace(/[^0-9.]/g, '')); return isFinite(f) ? String(DS_FX.toKrw(f)) : ''; } return s; }   /* 기본 통화 금액 칸은 원화로(2026-11-24) */
  function amt() { var n = Number(val('fAmt').replace(/[^0-9]/g, '')); return Number.isSafeInteger(n) && n > 0 ? n : 0; }
  function okDate(d) { return /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= '1990-01-01' && d <= '2100-12-31'; }
  /* 연결이 끊겨도 기록이 사라지지 않게(2026-11-23 대표 「개선 다」): 새 가계부 기록을 보낼 때 인터넷이 끊겨 있으면 이 기기에 잠시 담아 두고(계정마다 localStorage),
     연결되면 저절로 보냅니다. 서버에 이미 있으면(같은 번호) 다시 만들지 않습니다. 담아 둔 동안에도 화면 합계에는 들어갑니다 */
  function obKey() { return 'semteo.outbox.' + (UID || 'x'); }
  function obList() { try { return JSON.parse(localStorage.getItem(obKey()) || '[]') || []; } catch (e) { return []; } }
  function obSave(L) { try { localStorage.setItem(obKey(), JSON.stringify(L.slice(-300))); } catch (e) {} }
  function netErr(e) { var m = String((e && (e.message || e.details)) || e || ''); return (typeof navigator !== 'undefined' && navigator.onLine === false) || /failed to fetch|networkerror|load failed|network request failed|fetch failed|timeout|aborted/i.test(m); }
  function obMerge() { var have = {}; X.book.forEach(function (r) { have[r.id] = 1; }); obList().forEach(function (r) { if (r && r.id && !have[r.id]) X.book.push(r); }); }
  var obBusy = false;
  async function obFlush() {
    var L = obList(); if (!L.length || obBusy || !sb || (typeof navigator !== 'undefined' && navigator.onLine === false)) return;
    obBusy = true; var sent = 0, left = [];
    for (var i = 0; i < L.length; i++) {
      var row = L[i];
      try {
        var r = await AS().rpc('sync_account_changes', { ops: [{ collection: 'book', id: row.id, value: row, deleted: false, base: 0, change_id: uuid() }] });
        if (r.error) { if (netErr(r.error)) { left = left.concat(L.slice(i)); break; } throw r.error; }
        var e0 = r.data && r.data.entries && r.data.entries['book/' + row.id]; if (e0) X.rev['book/' + row.id] = e0.revision; sent++;
      } catch (er) { if (netErr(er)) { left = left.concat(L.slice(i)); break; } sent++; /* 서버가 받지 않은 줄(이미 있음 등)은 담아 둔 목록에서만 뺌 — 화면의 줄은 다음 불러오기 때 서버 기준으로 */ }
    }
    obSave(left); obBusy = false;
    if (sent) { try { render(); } catch (e) {} toast('연결이 끊겼을 때 담아 둔 기록 ' + sent + '건을 보냈습니다'); }
  }
  function obCard() { var n = obList().length; return n ? '<div class="card hl" style="gap:6px" data-no-report><b style="font-size:15px">보내지 못한 기록 ' + n + '건</b><span class="sub">인터넷이 끊겼을 때 기록한 것을 이 기기에 담아 두었습니다. 연결되면 저절로 보냅니다.</span><button type="button" class="pill" data-obgo="1" style="align-self:flex-start">지금 보내기</button></div>' : ''; }
  window.addEventListener('online', function () { setTimeout(obFlush, 800); });
  setInterval(function () { if (obList().length) obFlush(); }, 60000);
  async function addBook(kind, date, amount, category, memo, extra) {
    var id = 'bk_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
    var row = { id: id, type: 'entry', kind: kind, date: date, amount: Math.round(amount), category: category, createdAt: new Date().toISOString() };
    if (extra && extra.pay) row.pay = extra.pay; if (extra && extra.payFrom) row.payFrom = extra.payFrom; if (extra && extra.pay === 'card' && ckName(extra.cardKind)) row.cardKind = extra.cardKind; if (extra && extra.fromAsset) row.fromAsset = String(extra.fromAsset).slice(0, 100); if (extra && extra.cashFrom) row.cashFrom = String(extra.cashFrom).slice(0, 100);
    memo = (memo || '').slice(0, 80); if (memo) row.memo = memo;
    var r;
    try { r = await AS().rpc('sync_account_changes', { ops: [{ collection: 'book', id: id, value: row, deleted: false, base: 0, change_id: uuid() }] }); }
    catch (ne) { if (netErr(ne)) { var Lo = obList(); Lo.push(row); obSave(Lo); X.book.push(row); setTimeout(function () { toast('인터넷이 끊겨 이 기기에 담아 두었습니다. 연결되면 저절로 보냅니다'); }, 400); return row; } throw ne; }
    if (r.error) { if (netErr(r.error)) { var Lo2 = obList(); Lo2.push(row); obSave(Lo2); X.book.push(row); setTimeout(function () { toast('인터넷이 끊겨 이 기기에 담아 두었습니다. 연결되면 저절로 보냅니다'); }, 400); return row; } throw r.error; }
    if (r.data && r.data.conflicts && r.data.conflicts.length) throw new Error('가계부에 같은 기록이 있어 저장하지 않았습니다');
    try { var e0 = r.data && r.data.entries && r.data.entries['book/' + id]; if (e0) X.rev['book/' + id] = e0.revision; } catch (e) {}   /* 바로 이전 · 삭제할 때 충돌이 나지 않게 */
    X.book.push(row); return row;
  }
  /* 가계부 → 반려동물 진료 기록(2026-11-26 한 번에 등록): 분류 「반려동물」 지출 메모에 병원 · 진료 · 접종 같은 말이 있으면 한 번 묻고,
     「남기기」를 누르면 반려동물 내원 기록 창에 날짜 · 진료비를 채워 엽니다(저장은 이용자가). 그 창의 「가계부에 남기기」 줄은 꺼 둡니다(두 번 남지 않게) */
  /* 매달 나가는 돈 알아보기(2026-11-27 대표 「AI 없이 사용자 편의를 촘촘하게」): 같은 메모 · 같은 금액이 지난 두 달에도 있고 같은 이름의 고정비가 없으면
     「고정비로 등록할까요?」를 한 번 물음(DS_CHAIN.offer — 「괜찮습니다」면 한동안 안 물음). 누르면 이름 · 금액 · 결제일을 채운 고정비 창만 열고, 저장은 이용자. 이 기기 화면에서만 셈 */
  function fixOffer(o) {
    if (!window.DS_CHAIN || !o || !o.memo || !(o.amt > 0) || !okDate(o.date)) return;
    var k = memoKey(o.memo); if (!k) return;
    if ((X.assets || []).some(function (x) { return isFixed(x) && memoKey(x.name) === k; })) return;
    var ym = function (n) { var d = new Date(o.date.slice(0, 7) + '-15T12:00:00'); d.setMonth(d.getMonth() - n); return dk(d).slice(0, 7); };
    var has = function (m) { return (X.book || []).some(function (r) { return r.kind === 'expense' && r.date && r.date.slice(0, 7) === m && Math.round(+r.amount) === Math.round(o.amt) && memoKey(r.memo) === k; }); };
    if (!has(ym(1)) || !has(ym(2))) return;
    setTimeout(function () {
      DS_CHAIN.offer('ledger.fixed', '매달 나가는 돈으로 보입니다', '「' + String(o.memo).slice(0, 20) + '」 ' + W(o.amt) + '이 지난 두 달에도 있었습니다. 고정비로 등록하면 매달 직접 기록하지 않아도 지출에 들어갑니다. 등록한 뒤에는 같은 돈을 따로 기록하지 않으시길 바랍니다.', '고정비로 등록', function () {
        try { if (S.sp !== 'me') setSpace('me'); lcManage('fixed'); editFixed(null, 'fixedcost'); fillV('fName', String(o.memo).replace(INST_TAG, '').slice(0, 60)); fillV('fAmt', String(Math.round(o.amt))); fillV('fDay', String(+o.date.slice(8, 10))); fillV('fStart', o.date); toast('이름 · 금액 · 결제일을 채웠습니다. 확인한 뒤 저장하시길 바랍니다'); } catch (e) {}
      });
    }, 900);
  }
  function petOffer(o) {
    if (!window.DS_CHAIN || !o || !/병원|진료|접종|검진|수술|입원|처방|약값/.test(String(o.memo || ''))) return;
    setTimeout(function () {
      DS_CHAIN.offer('ledger.pet', '반려동물 진료 기록으로도 남기시겠습니까?', '날짜와 진료비 ' + W(o.amt) + '을 채운 내원 기록 창을 엽니다. 진료 이유를 입력하고 저장하시길 바랍니다.', '남기기', function () {
        try {
          localStorage.setItem('ds.chain.skip', JSON.stringify({ k: 'ledger', amt: o.amt, at: Date.now() }));
          localStorage.setItem('ds.qa', JSON.stringify({ v: 2, svc: 'pet', act: 'screen', scr: 'visits>add-visit', fill: { '#viDate': o.date, '#viCost': Number(o.amt).toLocaleString('ko-KR') }, scrname: '내원 기록', scrnote: '가계부에 남긴 날짜 · 진료비를 채웠습니다. 진료 이유를 입력하고 저장하시길 바랍니다.', t: String(o.memo || ''), at: Date.now() }));
        } catch (e) {}
        location.href = '/pet/';
      });
    }, 700);
  }
  function fail(btn, e) { btn.disabled = false; btn.textContent = '저장'; toast((e && e.message && /[가-힣]/.test(e.message)) ? e.message : '저장하지 못했습니다. 잠시 뒤 다시 해 주시길 바랍니다'); }
  async function save(kind, btn) {
    if (S.busy) return;
    var a = amt(), d = val('fDate');
    if (kind !== 'plan' && !a) return toast('금액을 숫자로 입력해 주시길 바랍니다');
    if (kind !== 'plan' && !okDate(d)) return toast('날짜를 선택해 주시길 바랍니다');
    S.busy = true; btn.disabled = true; btn.textContent = '저장하는 중입니다';
    var note = '저장했습니다';
    try {
      if (kind === 'book') {
        if (a > 100000000000) throw new Error('금액이 너무 큽니다');
        var bkTo = bookToSel(), bkHad = {}; X.book.forEach(function (x) { bkHad[x.id] = 1; });
        var bkMv = bookToMode() === 'move';
        var wantThing = btn.getAttribute('data-kind') === 'expense' && $('fThing') && $('fThing').checked && !btn.getAttribute('data-from-asset'), thingBiz = null;   /* 산 물건으로도 남기기(2026-11-27) */
        if (bkMv && !bkTo.length) throw new Error('기록할 가계부를 하나 이상 선택해 주시길 바랍니다');
        if (btn.getAttribute('data-kind') === 'expense' && $('fWhoBox') && $('fWhoBox').getAttribute('data-need') && !val('fWho')) { S.busy = false; btn.disabled = false; btn.textContent = '저장'; try { $('fWhoBox').scrollIntoView({ block: 'center', behavior: 'smooth' }); $('fWhoBox').classList.add('dsw-miss'); } catch (eN) {} return toast('누구를 위한 지출인지 선택해 주시길 바랍니다'); }   /* 2026-11-28 대표 「필수여야」 */
        if (document.querySelector('[data-bkto]')) { try { localStorage.setItem('semteo.bkto.last', JSON.stringify(bkTo)); localStorage.setItem('semteo.bkto.mode', bkMv ? 'move' : 'copy'); } catch (e) {} }
        if (btn.getAttribute('data-kind') === 'expense' && btn.getAttribute('data-benok') !== '1') { var bq = benNeedAsk(Object.assign({ category: val('fCat'), memo: val('fMemo') }, $('fPay') ? payOf() : {})); if (bq) { S.benQ = bq; S.benBtn = btn; var ob = $('benAsk'); if (ob) ob.remove(); (btn.closest('.sh-f') || btn).insertAdjacentHTML('beforebegin', benAskBox(bq)); S.busy = false; btn.disabled = false; btn.setAttribute('data-benok', '1'); btn.textContent = '이대로 저장'; try { $('benAsk').scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {} return; } }
        /* 모아 둔 현금에서 뺄지(2026-11-24 대표 지시 — 할부는 빼지 않음) */
        var ipNow = $('ipOn') && $('ipOn').checked && $('ipBox').getAttribute('data-off') !== '1';
        if (btn.getAttribute('data-kind') === 'expense' && !ipNow && btn.getAttribute('data-cashok') !== '1') { var cq = cashNeed(); if (cq && cq.m === 'always') btn.setAttribute('data-cashuse', '1'); else if (cq) { S.cashBtn = btn; var oc = $('cashAsk'); if (oc) oc.remove(); (btn.closest('.sh-f') || btn).insertAdjacentHTML('beforebegin', cashAskBox(cq.a)); S.busy = false; btn.disabled = false; btn.textContent = '저장'; try { $('cashAsk').scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {} return; } }
        /* 같은 할부를 또 저장하려 할 때 한 번 묻기(2026-11-23 — 오류 알림 뒤 다시 눌러 같은 할부가 4개 생김) */
        if ($('ipOn') && $('ipOn').checked && $('ipBox').getAttribute('data-off') !== '1' && btn.getAttribute('data-kind') === 'expense' && btn.getAttribute('data-ipdupok') !== '1') {
          var nm0 = (val('fMemo') || CATN[val('fCat')] || '할부').replace(INST_TAG, '').slice(0, 60), dupG = Object.keys(X.iplan || {}).filter(function (g0) { var P0 = X.iplan[g0]; return P0 && P0.name === nm0 && +P0.p === Math.round(a) && P0.buy === d; });
          if (dupG.length) { S.busy = false; btn.disabled = false; btn.setAttribute('data-ipdupok', '1'); btn.textContent = '그래도 저장'; var od = $('ipDupAsk'); if (od) od.remove();
            (btn.closest('.sh-f') || btn).insertAdjacentHTML('beforebegin', '<div id="ipDupAsk" class="note" role="alert"><span>같은 날 · 같은 금액의 「' + esc(nm0) + '」 할부가 이미 ' + dupG.length + '건 있습니다. 또 저장하면 결제일마다 같은 돈이 ' + (dupG.length + 1) + '번 기록됩니다. 그래도 저장하려면 「그래도 저장」을 누르시길 바랍니다.</span></div>');
            try { $('ipDupAsk').scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {} return; }
        }
        var savedG = '', savedId = '';
        if ($('ipOn') && $('ipOn').checked && $('ipBox').getAttribute('data-off') !== '1' && btn.getAttribute('data-kind') === 'expense') { var nI = await ipSave(a, d, val('fCat'), val('fMemo'), bkTo, bkMv); note = nI.n + '개월 할부로 저장했습니다 · ' + (nI.now ? '지난 회차 ' + nI.now + '건은 바로, ' : '') + '나머지는 결제일에 가계부에 기록합니다'; savedG = nI.g; }
        else { var ex0 = $('fPay') ? payOf() : {}; if (btn.getAttribute('data-from-asset')) ex0.fromAsset = btn.getAttribute('data-from-asset'); var cu = btn.getAttribute('data-kind') === 'expense' && btn.getAttribute('data-cashuse') === '1' ? surCash() : null; if (cu) ex0.cashFrom = cu.id; var rw0 = await addBook(btn.getAttribute('data-kind'), d, a, val('fCat'), val('fMemo'), ex0); savedId = rw0 && rw0.id; try { var pw0 = window.DS_WHO ? DS_WHO.picked() : null; if (savedId && pw0 && pw0.k) DS_WHO.set(savedId, pw0.k); } catch (eW) {}
          if (cu && savedId) { try { await cashMove(cu.id, -a); note = note + ' · 「' + cu.name + '」에서 ' + W(a) + '을 뺐습니다'; } catch (eC) { note = note + ' · 「' + cu.name + '」에서는 빼지 못했습니다'; } } }
        if ($('fPay')) { try { localStorage.setItem('semteo.pay.last', val('fPay')); } catch (e) {} }
        if (bkTo.length) {
          var bkNew = X.book.filter(function (x) { return !bkHad[x.id]; }).map(function (x) { return x.id; }), bkOk = [], bkNg = [];
          /* 할부라 지금 기록된 회차가 없으면 공간에 올릴 것도 없음 — 결제일에 기록할 때 그 공간에도 함께 기록(ipDue). 예전엔 빈 목록을 올리다 「등록하지 못했습니다」가 떴음 */
          if (!bkNew.length) { var bkNm = bkTo.map(function (pid) { var x0 = spaces().filter(function (x) { return ledOf(x) === pid; })[0]; return x0 ? x0.name : '공간'; }); note = note + ' · 결제일마다 ' + bkNm.join(' · ') + '에도 ' + (bkMv ? '옮겨 ' : '') + '기록합니다'; bkTo = []; }
          for (var bi = 0; bi < bkTo.length; bi++) { var bsp = spaces().filter(function (x) { return ledOf(x) === bkTo[bi]; })[0]; try { await shareTo(bkTo[bi], bkNew); bkOk.push(bsp ? bsp.name : '공간'); } catch (eS) { bkNg.push(bsp ? bsp.name : '공간'); } }
          if (wantThing && bkMv && bkOk.length && bkNew.length) { try { var qT = await sb.from('biz_entries').select('id,profile_id').in('profile_id', bkTo).eq('created_by', UID).eq('source_ref', 'book:' + bkNew[0]).limit(1); if (qT.data && qT.data[0]) thingBiz = qT.data[0]; } catch (eT) {} }   /* 이 공간 지출과 물건을 잇는 번호(옮기기 전에 찾음) */
          /* 이전: 고른 공간에 다 올린 뒤 내 가계부의 줄을 뺍니다(첫 공간 기준 — 여러 공간이면 각 공간에 따로 남음) */
          if (bkMv && bkOk.length) { var bkLeft = bkNew.slice(); for (var bj = 0; bj < bkTo.length; bj++) { try { await sb.from('biz_entries').update({ source_ref: null }).eq('profile_id', bkTo[bj]).eq('created_by', UID).in('source_ref', bkLeft.map(function (id) { return 'book:' + id; })); } catch (eU) {} }
            try { await syncOps(bkLeft.map(function (id) { return ['book', id, null, true]; })); X.book = X.book.filter(function (r) { return bkLeft.indexOf(r.id) < 0; }); X.biz.forEach(function (e) { if (e.source_ref && bkLeft.indexOf(e.source_ref.slice(5)) >= 0 && e.created_by === UID) e.source_ref = null; }); note = bkOk.join(' · ') + '에 저장했습니다(내 가계부에는 남기지 않음)'; } catch (eM) { note = note + ' · ' + bkOk.join(' · ') + '에도 등록했지만 내 가계부에서 제외하지 못했습니다'; } }
          else if (bkOk.length) note = note + ' · ' + bkOk.join(' · ') + '에도 등록했습니다';
          if (bkNg.length) note = note + ' · ' + bkNg.join(' · ') + '에는 등록하지 못했습니다(내 가계부에는 저장됨)';
        }
        /* 산 물건으로도 남기기(2026-11-27 대표 「물건으로 전환 같은 걸 한 번에 기록」): 지출을 저장한 뒤 같은 이름 · 금액(할부면 총금액) · 날짜로 물건 하나.
           공간으로 옮겨 기록했으면 그 공간의 물건으로(함께 쓰는 사람에게도 보이게), 아니면 내 물건으로. 지출과 이어 두어 나중에 같은 물건을 또 만들지 않게 합니다 */
        if (wantThing) {
          try {
            var nowT = new Date().toISOString(), tsp = thingBiz ? spaces().filter(function (x) { return ledOf(x) === thingBiz.profile_id; })[0] : null;
            var tv = { id: 'asset_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8), workspaceId: wsId(), name: (val('fMemo') || CATN[val('fCat')] || '물건').replace(INST_TAG, '').slice(0, 60), category: 'other', quantity: 1, status: 'in_use', isPackage: false, purchasePrice: a, purchaseDate: d, createdAt: nowT, updatedAt: nowT, createdBy: UID, updatedBy: UID };
            if (tsp) { tv.ledgerSpace = tsp.id; tv.srcBiz = thingBiz.id; } else if (savedId) tv.srcBook = savedId;
            await syncOps([['assets', tv.id, tv]]); X.assets.push(tv);
            if (tsp) { try { await spShare('asset', tv.id, tsp.id, { n: tv.name, c: tv.category, d: tv.purchaseDate, p: tv.purchasePrice }); } catch (eSh) {} }
            note = note + ' · 물건으로도 남겼습니다' + (tsp ? '(' + tsp.name + ')' : '');
          } catch (eTh) { note = note + ' · 물건으로는 남기지 못했습니다'; }
        }
        /* 기록한 뒤 그 기록이 있는 목록으로(2026-11-23 대표 「기록하고 나서 내가 기록한 목록으로 — 어디 등록돼 있는지 한참 찾았네」): 내 가계부 「관리 › 가계부 기록」의 그 달, 그 줄을 잠깐 표시 */
        if (!(bkMv && bkTo.length) && (savedId ? X.book.some(function (r) { return r.id === savedId; }) : savedG)) {
          var pOff = btn.getAttribute('data-kind') === 'expense' && val('fCat') === 'pet' ? { memo: val('fMemo'), amt: a, date: d } : null;   /* 2026-11-26 한 번에 등록: 반려동물 병원비면 진료 기록으로도 이어 쓸지 묻기 */
          /* 대시보드 · 가족 홈에서 기록했으면 그 화면에 그대로(2026-12-02 대표 「기록 완료 후에는 토스트로 알리고 같은 화면에 머물게」) — 기록 · 통계 탭 등에서는 지금처럼 그 줄로 */
          var stay = S.view === 'dash' || S.view === 'glance';
          S.busy = false; closeSheet(); if (stay) { S.mtab = 'book'; S.mym = d.slice(0, 7); render(); } else { if (S.sp !== 'me') setSpace('me'); S.mtab = 'book'; S.mym = d.slice(0, 7); tabOn('manage'); go('manage'); }
          if (!stay) setTimeout(function () { try { var el = document.querySelector(savedId ? '[data-ebook="' + savedId + '"]' : '[data-ipg="' + savedG + '"]'); if (el) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.classList.add('ds-saved'); setTimeout(function () { el.classList.remove('ds-saved'); }, 2600); } } catch (e) {} }, 120);
          var fOff = !pOff && savedId && btn.getAttribute('data-kind') === 'expense' ? { memo: val('fMemo'), amt: a, date: d, cat: val('fCat') } : null;
          toast(note); if (pOff) petOffer(pOff); else if (fOff) fixOffer(fOff); return;
        }
      } else if (kind === 'give') {
        var type = val('fType'), dir = val('fDir'), person = val('fPerson');
        if (!person) throw new Error('상대방을 입력해 주시길 바랍니다');
        if (a > 1000000000) throw new Error('금액이 너무 큽니다');
        var row = { direction: dir, kind: type === '경조사' ? (val('fKind') || 'wedding') : 'etc', event_date: d, person: person.slice(0, 30), relation: 'etc', amount: a, gift: 'cash', attended: true, memo: val('fMemo') || null, kind_label: type === '경조사' ? null : type };
        var r = await sb.from('envelope_entries').insert(row).select().single(); if (r.error) throw r.error; X.env.unshift(r.data);
        try { await lpSave(r.data.id); } catch (eL) { note = '기록은 저장했지만 나눠 갚기 계획은 저장하지 못했습니다: ' + (eL && eL.message || ''); }
        var gpv = $('fGPlan') ? val('fGPlan') : ''; S.gPlan = null; S.gPlanFilled = 0;
        if (gpv) { try { var pgN = await pgSync(r.data.id, gpv); if (pgN) note = '저장했습니다 · ' + pgN; } catch (eP) { note = '저장했지만 계획에 잇지 못했습니다'; } }
        var peer = val('fPeer'), pn = (X.gpeople || []).filter(function (p) { return p.uid === peer; })[0];
        if (peer && pn) { try { var rs = await sb.rpc('ds_give_share', { p_entry: r.data.id, p_peer: peer }); if (rs.error) throw rs.error; (X.glinks = X.glinks || []).unshift({ entry_id: r.data.id, peer_id: peer, peer_name: pn.name, status: 'pending' }); note = pn.name + ' 님에게 함께 보기를 요청했습니다'; } catch (e3) { note = '저장했지만 ' + pn.name + ' 님에게 알리지 못했습니다'; } }
        if ($('fBook') && $('fBook').checked) {
          try { await addBook(dir === 'out' ? 'expense' : 'income', d, a, dir === 'out' ? (type === '경조사' ? 'event' : 'etc') : 'etc_in', '[' + (type === '경조사' ? eKindName(r.data) : type) + '] ' + person); }
          catch (e2) { note = '주고받은 돈에는 저장했지만 가계부 지출에는 남기지 못했습니다'; }
        }
      } else if (kind === 'plancost') {
        var pid = val('fPlan'), t = val('fTitle'); if (!t) throw new Error('지출 항목을 입력해 주시길 바랍니다');
        var p = X.proj.filter(function (x) { return x.id === pid; })[0];
        var ri = await sb.from('ds_proj_items').insert({ proj_id: pid, type: 'cost', title: t.slice(0, 120), amount: a, paid: true, due_on: d, sort: planItems(pid).length }).select().single(); if (ri.error) throw ri.error; X.items.push(ri.data);
        if ($('fBook') && $('fBook').checked) {
          try { var rb = await addBook('expense', d, a, (/출산|육아|아기|임신|출생/.test((p ? p.title : '') + ' ' + t) ? 'baby' : 'etc'), ('[' + (p ? p.title : '계획') + '] ' + t).slice(0, 80));
            /* 2026-11-23 대표 「겹친 거 지웠는데 합계에 포함」: 가계부에 남긴 줄과 계획 항목을 이어 둡니다 — 안 이으면 그 항목에 「지출에도 기록하기」가 다시 떠서 같은 돈이 두 번 남았습니다 */
            if (rb && rb.id) { var rl = await sb.from('ds_proj_items').update({ note: 'book:' + rb.id }).eq('id', ri.data.id).select('id'); if (!rl.error && rl.data && rl.data.length) ri.data.note = 'book:' + rb.id; } }   /* 출산 · 육아 계획의 지출은 분류 「육아」로(2026-11-20) */
          catch (e3) { note = '계획에는 저장했지만 가계부에는 남기지 못했습니다'; }
        }
      } else if (kind === 'biz') {
        if (a >= 1000000000000) throw new Error('금액이 너무 큽니다');
        var prof = X.profiles.filter(function (x) { return x.id === X.pid; })[0];
        var rb = await sb.from('biz_entries').insert({ user_id: prof ? prof.user_id : UID, profile_id: X.pid, category_id: val('fCat'), entry_date: d, amount: a, memo: val('fMemo') || null }).select('id,category_id,entry_date,amount,memo').single(); if (rb.error) throw rb.error; X.biz.push(rb.data);
      } else if (kind === 'plan') {
        var title = val('fTitle'), due = val('fDue'); if (!title) throw new Error('계획 이름을 입력해 주시길 바랍니다');
        if (due && !okDate(due)) throw new Error('목표일을 다시 선택해 주시길 바랍니다');
        var rp = await sb.from('ds_proj').insert({ title: title.slice(0, 60), kind: 'etc', due_on: due || null, budget: a || null }).select().single(); if (rp.error) throw rp.error;
        X.proj.unshift(rp.data); PSPACE[rp.data.id] = val('fSp') || (S.sp !== 'all' && S.spid) || 'me'; lsSet('semteo.planSpace.v1', PSPACE);
        var pk0 = val('fPk'); if (pk0 === 'shop' || pk0 === 'todo') { var rm = await sb.from('ds_proj_items').insert({ proj_id: rp.data.id, type: 'note', title: pk0 === 'shop' ? '장보기 목록' : '할 일 목록', note: 'list:' + pk0, sort: -1 }).select().single(); if (rm.error) throw rm.error; X.items.push(rm.data); S.busy = false; closeSheet(); S.plan = rp.data.id; go('plan'); toast('목록을 만들었습니다'); setTimeout(function () { var q = $('fQuick'); if (q) q.focus(); }, 200); return; }
        if (S.tpl && S.tpl.kind === 'birth') { var bd = okDate(due) ? due : ''; var trs = TPL_BIRTH.map(function (x, i) { var dd = null; if (bd) { var dt = new Date(bd + 'T12:00:00'); dt.setDate(dt.getDate() + x[1]); dd = dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0'); if (dd < TODAY && x[1] < 0) dd = null; } return { proj_id: rp.data.id, type: 'task', title: x[0], due_on: dd, sort: i }; });
          S.tpl = null; try { var rt = await sb.from('ds_proj_items').insert(trs).select(); if (!rt.error) (rt.data || []).forEach(function (x) { X.items.push(x); }); } catch (e) {} }
        S.busy = false; closeSheet(); S.plan = rp.data.id; go('plan'); toast('계획을 만들었습니다'); return;
      }
      S.busy = false; closeSheet(); render(); toast(note);
    } catch (e) { S.busy = false; fail(btn, e); }
  }
  /* 목록에 바로 더하기(2026-11-27): 쉼표 · 줄바꿈으로 나눠 여러 개를 한 번에(최대 30개). 이용자가 「더하기」나 엔터를 누를 때만 */
  async function listAdd(pid) {
    var inp = $('fQuick'); if (!inp || S.busy) return;
    var L = String(inp.value || '').split(/[,，\n]/).map(function (t) { return t.trim(); }).filter(Boolean).slice(0, 30).map(function (t) { return t.slice(0, 120); });
    if (!L.length) { try { inp.focus(); } catch (e) {} return toast('추가할 것을 입력해 주시길 바랍니다'); }
    S.busy = true; var base = planItems(pid).length;
    try { var r = await sb.from('ds_proj_items').insert(L.map(function (t, i) { return { proj_id: pid, type: 'task', title: t, sort: base + i }; })).select(); S.busy = false;
      if (r.error) throw r.error; (r.data || []).forEach(function (x) { X.items.push(x); }); render(); toast(L.length + '개를 추가했습니다');
      setTimeout(function () { var q = $('fQuick'); if (q) try { q.focus(); } catch (e) {} }, 60);
    } catch (e) { S.busy = false; toast('추가하지 못했습니다. 이 목록의 권한을 확인해 주시길 바랍니다'); }
  }
  document.addEventListener('keydown', function (e) { if (e.key !== 'Enter' || e.isComposing || !e.target || e.target.id !== 'fQuick') return; e.preventDefault(); var b = document.querySelector('[data-qadd]'); if (b) b.click(); });
  async function toggleTask(id) {
    var it = X.items.filter(function (i) { return i.id === id; })[0]; if (!it || S.busy) return;
    S.busy = true; var to = !it.done;
    var r = await sb.from('ds_proj_items').update({ done: to, done_at: to ? new Date().toISOString() : null }).eq('id', id).select('id,done,done_at');
    S.busy = false;
    if (r.error || !r.data || !r.data.length) return toast('바꾸지 못했습니다. 이 계획의 권한을 확인해 주시길 바랍니다');
    it.done = to; it.done_at = r.data[0].done_at; render();
  }

