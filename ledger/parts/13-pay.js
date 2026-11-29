  /* ---------- 결제 수단(2026-11-20 대표 「제일 중요한 게 없다 — 지출에 카드 · 현금 · 계좌이체」) ----------
     · 가계부 한 줄에 pay(card · cash · transfer · easy · etc)와 payFrom(어느 카드 · 통장인지, 선택)을 둡니다. 예전 줄은 비어 있습니다.
     · 지난번에 고른 수단을 이 기기에서 기억해 다음 기록 때 먼저 골라 둡니다. 할부는 카드일 때만 보입니다. */
  var PAYS = [['card', '카드'], ['cash', '현금'], ['transfer', '계좌이체'], ['easy', '간편결제'], ['etc', '기타']];
  function payName(k) { for (var i = 0; i < PAYS.length; i++) if (PAYS[i][0] === k) return PAYS[i][1]; return ''; }
  /* 카드 종류(2026-11-22 대표 지시 — 연말정산 카드 공제를 보려면 신용 · 체크를 나눠야 함). 카드일 때만 cardKind(credit · check)를 남기고, 예전 줄은 그대로 「카드」. */
  var CKIND = [['credit', '신용카드'], ['check', '체크카드']];
  function ckName(k) { return k === 'credit' ? '신용카드' : k === 'check' ? '체크카드' : ''; }
  function payLabel(pay, ck) { return pay === 'card' && ckName(ck) ? ckName(ck) : payName(pay); }
  function ckLast() { try { return localStorage.getItem('semteo.ckind.last') || ''; } catch (e) { return ''; } }
  function payLast() { try { return localStorage.getItem('semteo.pay.last') || 'card'; } catch (e) { return 'card'; } }
  function payFields(kind, r) {
    if (OFF.pay) return '<input type="hidden" id="fPay" value="' + esc(r ? (r.pay || '') : '') + '"><input type="hidden" id="fPayFrom" value="' + esc(r ? (r.payFrom || '') : '') + '"><input type="hidden" id="fCardKind" value="' + esc(r ? (r.cardKind || '') : '') + '">';   /* 결제 수단 걷어냄(2026-11-28) — 고칠 때 예전 값은 그대로 다시 저장 */
    var PM = kind === 'income' ? [] : pmList(), dpm = !r && kind !== 'income' ? pmDef() : null;
    var cur = r ? (r.pay || '') : (dpm ? dpm.pay : payLast()), froms = {};
    X.book.forEach(function (x) { if (x.payFrom) froms[x.payFrom] = 1; });
    var label = kind === 'income' ? '받은 방법' : '결제 수단';
    var pfCur = r ? (r.payFrom || '') : '', pfFold = !!PM.length && (!pfCur || PM.some(function (m) { return pmMatch(m, pfCur); }));   /* 등록한 것 가운데서 고르면 입력 칸은 접어 둠 */
    var pmRow = PM.length ? '<div class="fld" data-ds-new="2026-11-22"><span style="font-size:14.5px;font-weight:700">내 결제 수단</span><span class="sub" id="pmHint" data-ds-new="2026-11-23" style="order:9">' + esc(pmWordHint(r ? pmByName(r.payFrom) : dpm)) + '</span><div id="pmPrev" data-ds-new="2026-11-23" style="order:10;display:none;margin-top:8px;padding:10px 14px;border-radius:14px;background:var(--u-soft);color:var(--u-ink);font-size:14px;font-weight:700;line-height:1.45"><span></span></div><div class="chips pays" role="group" aria-label="내 결제 수단" style="flex-wrap:wrap;overflow:visible;margin-top:6px">' + PM.map(function (m) { var on = r ? pmMatch(m, r.payFrom) : !!(dpm && dpm.id === m.id); return '<button type="button" data-pmpick="' + esc(m.id) + '"' + (on ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + '>' + esc(m.name) + '</button>'; }).join('') + '</div></div>' : '';
    return pmRow + '<div class="fld"><span style="font-size:14.5px;font-weight:700">' + label + '</span><div class="chips pays" role="group" aria-label="' + label + '" style="flex-wrap:wrap;overflow:visible;margin-top:6px">' + PAYS.map(function (p) { return '<button type="button"' + (p[0] === cur ? ' class="on"' : '') + ' data-pay="' + p[0] + '" aria-pressed="' + (p[0] === cur) + '">' + p[1] + '</button>'; }).join('') + '</div></div>'
      + (kind === 'income' ? '' : (function () { var ck = r ? (r.cardKind || '') : (dpm && dpm.ck ? dpm.ck : ckLast()); return '<div class="fld" id="ckRow" data-ds-new="2026-11-22"' + (SLIM ? ' data-slim="1"' : '') + (cur === 'card' && !SLIM ? '' : ' style="display:none"') + '><span style="font-size:14.5px;font-weight:700">카드 종류</span><div class="chips pays" role="group" aria-label="카드 종류" style="flex-wrap:wrap;overflow:visible;margin-top:6px">' + CKIND.map(function (c) { return '<button type="button"' + (c[0] === ck ? ' class="on"' : '') + ' data-ckind="' + c[0] + '" aria-pressed="' + (c[0] === ck) + '">' + c[1] + '</button>'; }).join('') + '</div><span class="sub">연말정산 카드 사용(통계)에 쓰입니다</span></div><input type="hidden" id="fCardKind" value="' + esc(ck) + '">'; })())
      + '<input type="hidden" id="fPay" value="' + esc(cur) + '">'
      /* 2026-11-26 대표 「등록한 건 선택하게 — 왜 입력 칸으로?」: 등록한 카드 · 통장이 있으면 위 「내 결제 수단」에서 고르고, 직접 입력 칸은 「목록에 없는 카드 · 통장 입력」을 누를 때만 펼칩니다 */
      + (pfFold ? '<div class="fld pm-more" data-ds-new="2026-11-26"><div class="chips" style="flex-wrap:wrap;overflow:visible"><button type="button" class="pm-addlink" data-pfopen="1">목록에 없는 카드 · 통장 입력</button><button type="button" class="pm-addlink" data-pmed="" data-ret="1">+ 카드 · 통장 추가</button></div></div>' : '')
      + '<div id="pfWrap"' + (pfFold ? ' hidden' : '') + '>' + F('fPayFrom', kind === 'income' ? '받은 통장 (선택)' : '어느 카드 · 통장 (선택)', '<input id="fPayFrom" type="text" maxlength="30" autocomplete="off" list="payFromList" placeholder="예: 생활비 카드" value="' + esc(r ? (r.payFrom || '') : (dpm ? dpm.name : '')) + '"><datalist id="payFromList">' + Object.keys(froms).slice(0, 20).map(function (f) { return '<option value="' + esc(f) + '">'; }).join('') + '</datalist>'
        /* 2026-11-25 대표 「카드가 없으면 바로 등록하러 가는 단추 — 등록하고 원래 창으로」 */
        + (kind === 'income' || pfFold ? '' : '<button type="button" class="pm-addlink" data-pmed="" data-ret="1">' + (PM.length ? '+ 카드 · 통장 추가' : '+ 내 카드 · 통장 등록') + '</button>')) + '</div>';
  }
  function payOf() { var p = val('fPay'), f = (val('fPayFrom') || '').trim().slice(0, 30), ck = val('fCardKind'); return { pay: payName(p) ? p : '', payFrom: f, cardKind: p === 'card' && ckName(ck) ? ck : '' }; }
  /* 2026-11-22 대표 지시: 가족 · 사업 공간이 있으면 지출 · 수입 창 맨 위에서 「○○에도 등록」을 켜고 끔 — 마지막 선택을 이 기기에 기억. 저장할 때 내 가계부에 남기고 고른 공간에 공유(shareTo — 「내 가계부에서 공유」와 같은 방식) */
  function bookTargets() { if (!X.srcOk) return []; return spaces().filter(function (x) { return (x.kind === 'fam' || (x.kind === 'store' && !SLIM)) && !x.all && ledOf(x); }); }
  function bookToRow() {
    var T = bookTargets(); if (!T.length) return '';
    var last = []; try { last = JSON.parse(localStorage.getItem('semteo.bkto.last') || '[]') || []; } catch (e) {}
    var mvm = ''; try { mvm = localStorage.getItem('semteo.bkto.mode') || 'copy'; } catch (e) { mvm = 'copy'; }
    var meOn = mvm !== 'move';
    /* 2026-11-23 대표 지적(「공유 · 이전」이 직관적이지 않음): 「기록할 가계부」 하나로 — 내 가계부 · 공간을 고르면 됨. 내 가계부를 켜면 공유(내 가계부에도 남김), 끄면 이전(고른 공간에만) */
    return '<div class="fld" data-ds-new="2026-11-23"><span style="font-size:14.5px;font-weight:700">기록할 가계부</span><div class="chips" style="flex-wrap:wrap;overflow:visible" role="group" aria-label="기록할 가계부">'
      + '<button type="button" data-bkto="me" aria-pressed="' + meOn + '"' + (meOn ? ' class="on"' : '') + '>' + (meOn ? '✓ ' : '') + '내 가계부</button>'
      + T.map(function (x) { var pid = ledOf(x), on = last.indexOf(pid) >= 0; return '<button type="button" data-bkto="' + esc(pid) + '" aria-pressed="' + on + '"' + (on ? ' class="on"' : '') + '>' + (on ? '✓ ' : '') + esc(x.name) + '</button>'; }).join('')
      + '</div><span class="sub" id="bkHint">' + esc(bkHintText(meOn, T.filter(function (x) { return last.indexOf(ledOf(x)) >= 0; }).map(function (x) { return x.name; }))) + '</span></div>';
  }
  function bkHintText(me, names) {
    var n = names.join(' · ');
    if (!me && !names.length) return '기록할 가계부를 하나 이상 선택해 주시길 바랍니다.';
    if (!names.length) return '';   /* 내 가계부만이면 설명 없음(공통 법칙 1) */
    if (me) return '내 가계부와 ' + n + '에 함께 기록합니다.';
    return n + '에만 기록합니다(내 가계부 제외).';
  }
  function bkHintPaint() {
    var h = $('bkHint'); if (!h) return;
    var me = !!document.querySelector('[data-bkto="me"][aria-pressed="true"]');
    var names = [].map.call(document.querySelectorAll('[data-bkto][aria-pressed="true"]'), function (b) { return b.getAttribute('data-bkto') === 'me' ? '' : b.textContent.replace(/^✓ /, ''); }).filter(Boolean);
    h.textContent = bkHintText(me, names);
  }
  function bookToMode() { var me = document.querySelector('[data-bkto="me"]'); return me && me.getAttribute('aria-pressed') !== 'true' ? 'move' : 'copy'; }
  function bookToSel() { return [].map.call(document.querySelectorAll('[data-bkto][aria-pressed="true"]'), function (b) { return b.getAttribute('data-bkto'); }).filter(function (v) { return v !== 'me'; }); }
  /* 지원금 · 수당 안내(2026-11-23 대표 지시): 분류가 「지원금·수당」일 때만 보입니다. bk = 수입 기록 · 수정 창, fi = 고정 수입 창 */
  var SUP_TXT = { bk: '이용권을 수입에 넣었다면 산 것도 지출로 기록합니다', fi: '부모급여 · 아동수당은 이름을 붙여 따로 등록합니다' };
  function supNote(k, cat) { return '<div class="note" id="supNote_' + k + '" data-ds-new="2026-11-23" style="' + (cat === 'support' ? '' : 'display:none') + '"><span>' + SUP_TXT[k] + '</span></div>'; }
  function supNoteShow(k, cat) { var n = $('supNote_' + k); if (n) n.style.display = cat === 'support' ? '' : 'none'; }
  document.addEventListener('change', function (e) { var t = e.target; if (t && t.id === 'fCat') supNoteShow('bk', t.value); }, true);
  /* ---------- 지난 기록 떠올리기(2026-11-27 대표 「AI 없이 · 사용자 편의를 촘촘하게」) ----------
     이 계정의 내 가계부 기록(화면에 이미 불러온 것)만 이 기기에서 셉니다 — 새로 모으거나 서버로 보내는 것 없음.
     · 자주 쓰는 기록 칩: 지난 180일에 같은 메모로 2번 넘게 남긴 기록(지금 시간대에 자주 쓴 것 먼저). 누르면 메모 · 금액 · 분류 · 결제 수단을 지난번 값으로 채움(날짜는 오늘). 저장은 이용자.
     · 메모를 쓰면: 지난 기록과 같은 메모면 비어 있는 금액 · 손대지 않은 분류 · 결제 수단을 지난번 값으로 채움.
     · 한 줄 기록: 같은 메모를 늘 같은 분류로 남겼다면(2번 넘게 · 60% 넘게) 그 분류를 먼저 씀(DS_LEDGER_QA). */
  function memoKey(m) { return String(m || '').replace(INST_TAG, '').replace(/\s+/g, ' ').trim().toLowerCase(); }
  function bookRecall(kind) {
    var from = addDays(TODAY, -180), M = {}, bk = window.DS_QUICK && DS_QUICK.bucket ? DS_QUICK.bucket() : '';
    (X.book || []).forEach(function (r) {
      if (!r || r.kind !== kind || !r.memo || !r.date || r.date < from || INST_TAG.test(r.memo)) return;
      var k = memoKey(r.memo); if (!k) return;
      var o = M[k] || (M[k] = { key: k, memo: String(r.memo).trim(), n: 0, tb: 0, last: null, cats: {} });
      o.n++; o.cats[r.category] = (o.cats[r.category] || 0) + 1;
      if (!o.last || r.date > o.last.date || (r.date === o.last.date && String(r.createdAt || '') > String(o.last.createdAt || ''))) o.last = r;
      if (bk && r.createdAt) { try { if (DS_QUICK.bucket(new Date(r.createdAt)) === bk) o.tb++; } catch (e) {} }
    });
    return M;
  }
  function recallCat(o) { if (!o || o.n < 2) return ''; var best = '', bn = 0; Object.keys(o.cats).forEach(function (c) { if (o.cats[c] > bn) { bn = o.cats[c]; best = c; } }); return bn / o.n >= 0.6 ? best : ''; }
  function recallTop(kind) { var M = bookRecall(kind); return Object.keys(M).map(function (k) { return M[k]; }).filter(function (o) { return o.n >= 2; }).sort(function (a, b) { return (b.tb * 2 + b.n) - (a.tb * 2 + a.n) || (a.last.date < b.last.date ? 1 : -1); }); }
  function recallRow(kind) {
    var L = recallTop(kind).slice(0, 5); S.rcl = L; if (!L.length) return '';
    return '<div class="fld" id="rclRow" data-ds-new="2026-11-27"><span style="font-size:14.5px;font-weight:700">자주 쓰는 기록</span><div class="chips" style="flex-wrap:wrap;overflow:visible;margin-top:6px">'
      + L.map(function (o, i) { return '<button type="button" data-rcl="' + i + '">' + esc(o.memo.slice(0, 16)) + ' · ' + W(o.last.amount) + '</button>'; }).join('') + '</div></div>';
  }
  function memoList(kind) { var L = recallTop(kind).slice(0, 30); return L.length ? '<datalist id="memoList">' + L.map(function (o) { return '<option value="' + esc(o.memo) + '">'; }).join('') + '</datalist>' : ''; }
  function rclHint(t) { var h = $('rclHint'); if (!h) { var m = $('fMemo'), f = m && m.closest('.fld'); if (!f) return; f.insertAdjacentHTML('afterend', '<span class="sub" id="rclHint" role="status" style="color:var(--u-acc)"></span>'); h = $('rclHint'); } if (h) h.textContent = t; }
  function rclPay(r) {
    if (OFF.pay || !r || !$('fPay')) return;
    var pm = r.payFrom ? pmByName(r.payFrom) : null, pmb = pm ? document.querySelector('[data-pmpick="' + pm.id + '"]') : null;
    if (pmb) { if (!pmb.classList.contains('on')) pmb.click(); return; }
    if (r.pay) { var pb = document.querySelector('[data-pay="' + r.pay + '"]'); if (pb && !pb.classList.contains('on')) pb.click(); }
    if (r.pay === 'card' && r.cardKind) { var cb = document.querySelector('[data-ckind="' + r.cardKind + '"]'); if (cb && !cb.classList.contains('on')) cb.click(); }
    if (r.payFrom && $('fPayFrom')) { $('fPayFrom').value = r.payFrom; var pw = $('pfWrap'); if (pw) pw.hidden = false; }
  }
  /* o: bookRecall 한 줄, w: { memo, amt, cat, pay } 무엇을 채울지 */
  function rclApply(o, w) {
    if (!o || !o.last) return; var r = o.last, did = [];
    if (w.memo && $('fMemo')) { $('fMemo').value = o.memo; }
    if (w.amt && $('fAmt')) { fillV('fAmt', String(Math.round(+r.amount || 0))); did.push('금액'); }
    if (w.cat && $('fCat')) { var c = recallCat(o) || r.category; if (c && c !== val('fCat')) { fillV('fCat', c); try { supNoteShow('bk', c); } catch (e) {} } did.push('분류'); }
    if (w.pay) { rclPay(r); if (r.pay || r.payFrom) did.push('결제 수단'); }
    if (did.length) { var lw = did[did.length - 1], lc = lw.charCodeAt(lw.length - 1), jo = lc >= 0xAC00 && lc <= 0xD7A3 && (lc - 0xAC00) % 28 ? '을' : '를'; rclHint('지난 「' + o.memo.slice(0, 16) + '」 기록으로 ' + did.join(' · ') + jo + ' 채웠습니다. 확인한 뒤 저장하시길 바랍니다.'); }
    try { if ($('ipBox')) ipPreview(); } catch (e) {}
  }
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest && e.target.closest('[data-rcl]'); if (!b || !S.rcl) return;
    var o = S.rcl[+b.getAttribute('data-rcl')]; if (!o) return;
    [].forEach.call(document.querySelectorAll('[data-rcl]'), function (x) { x.classList.toggle('on', x === b); });
    var fc = $('fCat'); if (fc) delete fc.dataset.touched;
    rclApply(o, { memo: true, amt: true, cat: true, pay: true });
  });
  document.addEventListener('click', function (e) { if (!e.isTrusted) return; var g = e.target && e.target.closest && e.target.closest('.segx'); var c = g && g.previousElementSibling; if (c && c.id === 'fCat') c.dataset.touched = '1'; }, true);   /* 분류를 이용자가 직접 고르면 지난 기록으로 바꾸지 않음 */
  document.addEventListener('change', function (e) {
    var t = e.target; if (!t) return;
    if (t.id === 'fCat') { if (e.isTrusted) t.dataset.touched = '1'; return; }
    if (t.id !== 'fMemo' || !document.querySelector('[data-save="book"]')) return;
    var kind = (document.querySelector('[data-save="book"]') || {}).getAttribute ? document.querySelector('[data-save="book"]').getAttribute('data-kind') : 'expense';
    var o = bookRecall(kind)[memoKey(t.value)]; if (!o) return;
    var amtEmpty = !String(val('fAmt') || '').replace(/[^0-9]/g, ''), catFree = !($('fCat') && $('fCat').dataset.touched);
    rclApply(o, { amt: amtEmpty, cat: catFree, pay: amtEmpty });
  }, true);
  /* 목록(datalist)에서 고르면 input 만 오는 기기가 있어, 지난 메모와 똑같고 금액이 비어 있을 때만 바로 채움 */
  document.addEventListener('input', function (e) {
    var t = e.target; if (!t || t.id !== 'fMemo' || !$('memoList')) return;
    var bs = document.querySelector('[data-save="book"]'); if (!bs || String(val('fAmt') || '').replace(/[^0-9]/g, '')) return;
    var o = bookRecall(bs.getAttribute('data-kind'))[memoKey(t.value)]; if (!o || !o.memo || memoKey(o.memo) !== memoKey(t.value) || t.value.trim() !== o.memo) return;
    rclApply(o, { amt: true, cat: !($('fCat') && $('fCat').dataset.touched), pay: true });
  }, true);
  function formBook(kind) {
    var cats = kind === 'income' ? INC : EXP.filter(function (c) { return c[0] !== 'bizexp'; });
    openSheet('<span class="grip"></span><div class="sh-h"><b>' + (kind === 'income' ? '수입' : '지출') + ' 기록</b>' + XB + '</div>'
      + recallRow(kind) + (kind === 'income' ? '' : (window.DS_WHO ? DS_WHO.chips('', false, true) : ''))   /* 2026-11-28 대표 「누구를 위한 지출이 저기 가고 필수」: 「기록할 가계부」 줄 자리에 — 기록할 가계부 고르기(bookToRow)는 화면에서만 뺌, 내 가계부에 기록 */
      + F('fAmt', '금액', amountIn()) + '<div class="grid2">' + F('fDate', '날짜', dateIn()) + F('fCat', '분류', '<select id="fCat" class="sel">' + cats.map(function (c) { return '<option value="' + c[0] + '">' + c[1] + '</option>'; }).join('') + '</select>') + '</div>'
      + F('fMemo', '메모 (선택)', '<input id="fMemo" type="text" maxlength="80" autocomplete="off" list="memoList" placeholder="' + (kind === 'income' ? '예: 이번 달 월급' : '예: 동네 마트 장보기') + '">' + memoList(kind))
      + (kind === 'income' ? supNote('bk', cats[0][0]) : '')
      + payFields(kind) + (kind === 'income' ? '' : ipFields())
      + (kind === 'income' || OFF.asset ? '' : '<label class="ck" data-ds-new="2026-11-27" style="align-self:flex-start"><input type="checkbox" id="fThing"> 산 물건으로도 남기기</label>')   /* 2026-11-27 대표 「물건으로 전환 같은 걸 한 번에 기록」 */
      + '<button type="button" class="btn" data-save="book" data-kind="' + kind + '">저장</button>');
    if (kind !== 'income') ipPreview();
    if (kind !== 'income' && window.DS_WHO) setTimeout(function () { try { DS_WHO.refill(); } catch (e) {} }, 0);   /* 한 줄 기록 · 지난 기록으로 메모가 채워진 뒤 짐작 */
  }
  function formGive(type, person, dir) {
    type = GTYPES.indexOf(type) >= 0 ? type : '경조사'; dir = dir || (type === '빌린 돈' ? 'in' : 'out');
    var dn = DIRN[type];
    openSheet('<span class="grip"></span><div class="sh-h"><b>주고받은 돈 기록</b>' + XB + '</div>'
      + '<div class="chips" style="flex-wrap:wrap;overflow:visible">' + GTYPES.map(function (t) { return '<button type="button" data-gtype="' + t + '"' + (t === type ? ' class="on"' : '') + '>' + t + '</button>'; }).join('') + '</div>'
      + (type === '경조사' ? F('fKind', '경조사 종류', '<select id="fKind" class="sel">' + EKIND.map(function (k) { return '<option value="' + k[0] + '">' + k[1] + '</option>'; }).join('') + '</select>') : '')
      + '<div class="fld"><span style="font-size:14.5px;font-weight:700">어느 쪽입니까?</span><div class="seg2"><button type="button" data-dir="out"' + (dir === 'out' ? ' class="on"' : '') + '>' + dn[1] + '</button><button type="button" data-dir="in"' + (dir === 'in' ? ' class="on"' : '') + '>' + dn[0] + '</button></div></div>'
      + F('fPerson', '상대방', '<input id="fPerson" type="text" maxlength="30" autocomplete="off" placeholder="이름 또는 모임 이름" value="' + esc(person || '') + '" aria-controls="pList" aria-autocomplete="list"><div id="pList" class="plist" role="listbox" aria-label="기존 기록이 있는 사람"></div><div id="pSum" class="sub" style="margin-top:6px"></div>')
      + '<div class="grid2">' + F('fAmt', '금액', amountIn()) + F('fDate', '날짜', dateIn()) + '</div>'
      + F('fMemo', '메모 (선택)', '<input id="fMemo" type="text" maxlength="200" autocomplete="off">')
      + (type === '경조사' ? pgSelect(S.gPlan || '') : '')
      + lpFields(type, dir, null)
      + '<label class="ck"><input type="checkbox" id="fBook"' + (type === '경조사' && dir === 'out' ? ' checked' : '') + '> 내 가계부에도 남기기</label>'
      + '<input type="hidden" id="fType" value="' + esc(type) + '"><input type="hidden" id="fDir" value="' + dir + '"><input type="hidden" id="fPeer" value="">'
      + '<button type="button" class="btn" data-save="give">저장</button><span class="sub" style="text-align:center">경조사 장부에 저장됩니다.</span>');
    /* 계획에서 「+ 받은 마음 기록」으로 열었으면 종류 · 날짜를 그 행사에 맞춰 채움(바꿀 수 있음) */
    var gp = S.gPlan && X.proj.filter(function (x) { return x.id === S.gPlan; })[0];
    if (gp && type === '경조사' && !S.gPlanFilled) { S.gPlanFilled = 1; setTimeout(function () { setSel('fKind', evKind(gp)); if (gp.due_on && okDate(gp.due_on)) fillV('fDate', gp.due_on); }, 0); }
  }
  /* 「누구와」: 기존 기록이 있는 사람을 펼침 목록으로(2026-11-19 대표 지시 — 같은 이름으로 쌓이게). 고르면 이름이 그대로 들어가고, 그 사람과의 지난 기록 요약을 보여 줍니다 */
  function givePeople() { var m = {}; X.env.forEach(function (r) { var k = String(r.person || '').trim(); if (!k) return; var o = m[k] = m[k] || { n: 0, out: 0, inn: 0, last: '' }; o.n++; if (r.direction === 'in') o.inn += +r.amount || 0; else o.out += +r.amount || 0; if ((r.event_date || '') > o.last) o.last = r.event_date || ''; }); return m; }
  function pListPaint(show) {
    var inp = $('fPerson'), box = $('pList'), sm = $('pSum'); if (!inp || !box) return;
    var m = givePeople(), q = String(inp.value || '').trim(), ks = Object.keys(m).filter(function (k) { return !q || k.indexOf(q) >= 0; }).sort(function (a, b) { return m[b].last < m[a].last ? -1 : 1; }).slice(0, 8);
    var exact = m[q], pr = $('fPeer'), lk = (X.gpeople || []).filter(function (p) { return !q || String(p.name || '').indexOf(q) >= 0; });
    var link = (X.gpeople || []).filter(function (p) { return pr && pr.value === p.uid; })[0];
    if (pr && link && link.name !== q) { pr.value = ''; link = null; }   /* 이름을 고쳐 쓰면 연결을 풂 */
    var lkHtml = lk.filter(function (p) { return !(link && link.uid === p.uid); }).map(function (p) { var o = m[p.name] || { n: 0 }; return '<button type="button" role="option" data-pick="' + esc(p.name) + '" data-peer="' + esc(p.uid) + '" class="lk">' + badge(p.name, p.name) + '<span style="flex:1;min-width:0;display:flex;flex-direction:column"><b>' + esc(p.name) + ' <span class="tag" style="color:var(--u-acc);background:var(--u-soft);font-size:11.5px;vertical-align:1px">연결된 계정 · ' + esc(p.rel || '') + '</span></b><span class="sub">' + (o.n ? o.n + '건 · ' : '') + '저장하면 이 분에게 알림이 갑니다</span></span></button>'; }).join('');
    var mkHtml = ks.filter(function (k) { return !lk.some(function (p) { return p.name === k; }); }).map(function (k) { var o = m[k]; return '<button type="button" role="option" data-pick="' + esc(k) + '">' + badge(k, k) + '<span style="flex:1;min-width:0;display:flex;flex-direction:column"><b>' + esc(k) + '</b><span class="sub">' + o.n + '건' + (o.out ? ' · 보냄 ' + W(o.out) : '') + (o.inn ? ' · 받음 ' + W(o.inn) : '') + '</span></span></button>'; }).join('');
    box.innerHTML = (show && !(exact && ks.length === 1 && !lkHtml)) ? lkHtml + mkHtml : '';
    box.hidden = !box.innerHTML;
    if (sm) sm.innerHTML = link ? '<b style="color:var(--u-acc)">연결된 계정</b> · 저장하면 <b style="color:var(--u-ink)">' + esc(link.name) + '</b> 님에게 알림이 가고, 승인하면 금액 · 날짜 · 메모를 함께 봅니다. 수정 · 삭제는 나만 할 수 있습니다.'
      : exact ? '<b style="color:var(--u-ink)">' + esc(q) + '</b> 님과의 기록 ' + exact.n + '건에 이어서 쌓입니다' + (exact.out ? ' · 보냄 ' + W(exact.out) : '') + (exact.inn ? ' · 받음 ' + W(exact.inn) : '') : (q && Object.keys(m).length ? '새 사람으로 기록됩니다' : '');
  }
  document.addEventListener('input', function (e) { if (e.target && e.target.id === 'fPerson') pListPaint(true); }, true);
  document.addEventListener('focusin', function (e) { if (e.target && e.target.id === 'fPerson') pListPaint(true); }, true);
  document.addEventListener('focusout', function (e) { if (e.target && e.target.id === 'fPerson') setTimeout(function () { var b = $('pList'); if (b && !b.contains(document.activeElement)) pListPaint(false); }, 180); }, true);
  function formPlanCost(pid) {
    var ps = plansOf('all');
    if (!ps.length) { openSheet('<div class="sh-h"><b>계획 지출</b>' + XB + '</div><span class="sub">진행 중인 계획이 없습니다.</span><button type="button" class="btn" data-newplan="1">새 계획 만들기</button>'); return; }
    openSheet('<span class="grip"></span><div class="sh-h"><b>계획 지출</b>' + XB + '</div>'
      + F('fPlan', '계획', '<select id="fPlan" class="sel">' + ps.map(function (p) { return '<option value="' + p.id + '"' + (p.id === pid ? ' selected' : '') + '>' + esc(p.title) + '</option>'; }).join('') + '</select>')
      + '<button type="button" class="pill" data-newplan="1" data-ds-new="2026-11-19" style="align-self:flex-start;margin-top:-4px">+ 계획 추가</button>'
      + F('fTitle', '지출 항목', '<input id="fTitle" type="text" maxlength="120" autocomplete="off" placeholder="예: 숙소 예약">')
      + '<div class="grid2">' + F('fAmt', '금액', amountIn()) + F('fDate', '날짜', dateIn()) + '</div>'
      + '<label class="ck"><input type="checkbox" id="fBook" checked> 내 가계부에도 지출로 남기기</label>'
      + '<button type="button" class="btn" data-save="plancost">저장</button>');
  }
  function formBiz() {
    if (!X.pid) return sheetNewBiz();
    var cats = X.cats.filter(function (c) { return !c.archived; }), KN = { revenue: '수입', cogs: '기타 지출', expense: '지출' };
    if (!cats.length) { S.catBack = true; return sheetNewCat(); }
    openSheet('<span class="grip"></span><div class="sh-h"><b>' + (S.sp === 'store' ? '사업 매출 · 비용' : '가계부 기록') + '</b>' + XB + '</div>'
      + F('fCat', '분류', '<select id="fCat" class="sel">' + ['revenue', 'cogs', 'expense'].map(function (k) { var cs = cats.filter(function (c) { return c.kind === k; }); return cs.length ? '<optgroup label="' + KN[k] + '">' + cs.map(function (c) { return '<option value="' + c.id + '">' + esc(c.name) + '</option>'; }).join('') + '</optgroup>' : ''; }).join('') + '</select>')
      + '<button type="button" class="pill" data-newcat="back" data-ds-new="2026-11-19" style="align-self:flex-start;margin-top:-4px">+ 분류 추가</button>'
      + '<div class="grid2">' + F('fAmt', '금액', amountIn()) + F('fDate', '날짜', dateIn()) + '</div>'
      + F('fMemo', '메모 (선택)', '<input id="fMemo" type="text" maxlength="200" autocomplete="off">')
      + '<button type="button" class="btn" data-save="biz">저장</button><span class="sub" style="text-align:center">사업 가계부에 저장됩니다.</span>');
  }
  function sheetNewPlan(sp, lkind) {
    S.tpl = null;   /* 출산 준비 계획 표시는 tplOpen 이 이 창을 연 다음에만 붙임 */
    var cur = sp && sp !== 'all' && sp === S.sp && S.spid ? S.spid : (firstSp(sp && sp !== 'all' ? sp : 'me') || { id: 'me' }).id; sp = cur;
    var seg = spaces().map(function (x) { var k = x.kind; return '<button type="button" data-psp="' + esc(x.id) + '"' + (x.id === cur ? ' class="on"' : '') + ' style="--c:' + SP[k].c + ';--cs:' + SP[k].s + '"><i class="dot" style="background:' + SP[k].c + '"></i><b style="font-size:15px">' + esc(x.name) + '</b></button>'; }).join('');
    var lk = lkind === 'shop' || lkind === 'todo' ? lkind : 'plan', noPlan = OFF.plan && lkind !== 'birth';   /* 새 계획 감춤(2026-11-28) — 육아의 출산 준비 계획만 그대로 */
    if (noPlan && lk === 'plan') lk = 'shop';
    /* 장보기 · 할 일 목록(2026-11-27): 맨 위에서 형식을 고름 — 목록은 목표일 · 예산 없이 이름만 */
    var PK = [['plan', '계획'], ['shop', '장보기 목록'], ['todo', '할 일 목록']].filter(function (x) { return !(noPlan && x[0] === 'plan'); });
    openSheet('<span class="grip"></span><div class="sh-h"><b>' + (lk === 'plan' ? '새 계획' : '새 목록') + '</b>' + XB + '</div>'
      + '<div class="seg" role="group" aria-label="형식" data-ds-new="2026-11-27">' + PK.map(function (x) { return '<button type="button" data-pk="' + x[0] + '"' + (x[0] === lk ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + '><b style="font-size:15px">' + x[1] + '</b></button>'; }).join('') + '</div>'
      + '<div class="fld"><span style="font-size:14.5px;font-weight:700">어느 공간의 ' + (lk === 'plan' ? '계획' : '목록') + '입니까?</span><div class="seg">' + seg + '</div></div>'
      + F('fTitle', lk === 'plan' ? '어떤 계획입니까?' : '목록 이름', '<input id="fTitle" type="text" maxlength="60" autocomplete="off" placeholder="' + (lk === 'plan' ? '계획 이름을 직접 입력합니다' : '이름을 입력합니다') + '" value="' + (lk === 'shop' ? '장보기' : lk === 'todo' ? '우리 집 할 일' : '') + '">')
      + '<div class="grid2" id="fPlanMore"' + (lk === 'plan' ? '' : ' hidden') + '>' + F('fDue', '목표일 (선택)', '<input id="fDue" type="date">') + F('fAmt', '예산 (선택)', amountIn()) + '</div>'
      + '<input type="hidden" id="fSp" value="' + sp + '"><input type="hidden" id="fPk" value="' + lk + '"><button type="button" class="btn" data-save="plan">' + (lk === 'plan' ? '계획 만들기' : '목록 만들기') + '</button><span class="sub" style="text-align:center">' + (lk === 'plan' ? '할 일은 만든 뒤 계획 안에서 추가합니다.' : '가족 공간에 만들면 함께 쓰는 사람과 같이 체크합니다.') + '</span>');
  }

