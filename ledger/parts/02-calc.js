  /* ---------- 자산 · 고정비 (가계부 앱 lib/fixedCost.ts · lib/book.ts 와 같은 계산) ---------- */
  var NOT_HELD = ['sold', 'gifted', 'traded_in', 'returned', 'donated', 'disposed', 'closed', 'used_up', 'lost'];
  var PER_YEAR = { monthly: 12, quarterly: 4, yearly: 1, weekly: 52 };
  var isFixed = function (a) { return a.category === 'fixedcost' || a.category === 'subscription' || a.category === 'loan'; };
  var held = function (a) { return NOT_HELD.indexOf(a.status) < 0; };
  function histList(a) { var h = a.amountHistory || {}; return Object.keys(h).filter(function (d) { return /^\d{4}-\d{2}-\d{2}$/.test(d) && +h[d] > 0; }).sort().reverse().map(function (d) { return { date: d, amount: Math.round(+h[d]) }; }); }
  function loanMonthly(a) {
    var P = +a.purchasePrice || 0, rate = +a.annualRate || 0, n = Math.round(+a.loanTermMonths || 0), i = rate / 1200, m = a.loanRepayment || 'equal_payment';
    if (P <= 0 || rate < 0 || n < 1) return 0;
    if (m === 'equal_principal') return Math.round(P / n + P * i);
    if (m === 'interest_only') return Math.round(P * i);
    return Math.round(i === 0 ? P / n : P * i / (1 - Math.pow(1 + i, -n)));
  }
  function fixedMonth(a, y, m) {
    if (a.category === 'loan') return loanMonthly(a);
    if (a.amountVariability === 'yearly') { var yv = a.yearlyAmounts && +a.yearlyAmounts[String(y)]; return yv > 0 ? Math.round(yv / 12) : 0; }
    if (a.amountVariability === 'variable') {
      var pre = y + '-' + pad(m) + '-', hit = histList(a).filter(function (e) { return e.date.indexOf(pre) === 0; })[0];
      if (hit) return hit.amount;
      var mv = a.monthlyAmounts && +a.monthlyAmounts[pad(m)]; return mv > 0 ? Math.round(mv) : 0;
    }
    var amt0 = +a.purchasePrice || 0; return amt0 > 0 ? Math.round(amt0 * (PER_YEAR[a.billingCycle] || 12) / 12) : 0;
  }
  /* 관리 ▸ 고정비 화면(2026-11-19 대표 지시 「디자인적으로 재미가 없다」): 이번 달 합계와 비중 막대 · 곧 나갈 돈 · 묶음별 줄(결제일 동그라미 + 비중 막대). 값은 그대로 읽기만 합니다. */
  function fixedBoard(fx, y, m) {
    var td = NOW.getDate(), dim = new Date(y, m, 0).getDate();
    var rows = fx.map(function (a) {
      var amt0 = fixedMonth(a, y, m), loan = a.category === 'loan', cyc = a.billingCycle || 'monthly';
      var g = loan ? 'loan' : !amt0 ? 'todo' : (cyc === 'yearly' || a.amountVariability === 'yearly') ? 'year' : 'month';
      var d = +a.billingDay || 0, left = d ? (Math.min(d, dim) >= td ? Math.min(d, dim) - td : Math.min(d, dim) + dim - td) : null;
      return { a: a, amt: amt0, g: g, d: d, left: left, loan: loan,
        sub: loan ? '남은 원금 ' + W(a.remainingPrincipal != null ? a.remainingPrincipal : a.purchasePrice) : (a.amountVariability === 'variable' ? '달마다 금액이 다름' : a.amountVariability === 'yearly' ? '해마다 금액이 다름' : nameIn(CYCLES, cyc)) };
    });
    var G = [['loan', '대출', 'var(--s-fam)'], ['month', '월 고정 지출', 'var(--s-me)'], ['year', '연간 고정 지출(월 환산)', 'var(--s-store)'], ['todo', '금액 미입력', 'var(--u-mid)']];
    var sum = {}, total = 0; rows.forEach(function (r) { sum[r.g] = (sum[r.g] || 0) + r.amt; total += r.amt; });
    var max = rows.reduce(function (x, r) { return Math.max(x, r.amt); }, 0) || 1;
    var soon = rows.filter(function (r) { return r.left != null && r.amt > 0 && r.g !== 'year'; }).sort(function (p, q) { return p.left - q.left; }).slice(0, 3);
    var h = '<div class="card fxs"><span class="sub">이번 달 고정 지출</span><b class="fxt">' + W(total) + '</b>'
      + (total ? '<div class="fxbar" aria-hidden="true">' + G.filter(function (x) { return sum[x[0]] > 0; }).map(function (x) { return '<i style="flex:' + sum[x[0]] + ';background:' + x[2] + '"></i>'; }).join('') + '</div>'
        + '<div class="fxlg">' + G.filter(function (x) { return sum[x[0]] > 0; }).map(function (x) { return '<span><i style="background:' + x[2] + '"></i>' + (x[0] === 'month' ? '매달' : x[0] === 'year' ? '연간(월 환산)' : x[1]) + ' <b>' + W(sum[x[0]]) + '</b></span>'; }).join('') + '</div>' : '')
      + (soon.length ? '<div class="fxsoon"><span class="sub">결제 예정</span>' + soon.map(function (r) { return '<button type="button" data-efixed="' + esc(r.a.id) + '"><em>' + (r.left === 0 ? '오늘' : 'D-' + r.left) + '</em><span>' + esc(r.a.name) + '</span><b>' + W(r.amt) + '</b></button>'; }).join('') + '</div>' : '')
      + '</div>';
    G.forEach(function (x) {
      var rs = rows.filter(function (r) { return r.g === x[0]; }).sort(function (p, q) { return x[0] === 'todo' ? 0 : q.amt - p.amt; }); if (!rs.length) return;
      h += '<div class="fxg"><i style="background:' + x[2] + '"></i><b>' + x[1] + '</b><span class="sub">' + rs.length + '건' + (sum[x[0]] ? ' · ' + W(sum[x[0]]) : '') + '</span></div><div class="list fxl">'
        + rs.map(function (r) {
          var fsel = S.fxsel, fy = fsel && fsel[r.a.id], fsp = fixSp(r.a) ? spById(fixSp(r.a)) : null;
          return '<button type="button" class="fxr" ' + (fsel ? 'data-fxsel="' + esc(r.a.id) + '" aria-pressed="' + !!fy + '"' : 'data-efixed="' + esc(r.a.id) + '"') + '>' + (fsel ? '<span aria-hidden="true" style="flex:none;width:24px;height:24px;border-radius:8px;display:grid;place-items:center;' + (fy ? 'background:var(--u-ink);color:var(--u-on)' : 'border:2px solid var(--u-hair2)') + '">' + (fy ? '✓' : '') + '</span>' : '') + '<span class="fxd" style="color:' + x[2] + ';border-color:' + x[2] + '">' + (r.d ? '<b>' + r.d + '</b><small>일</small>' : '<small>' + (r.loan ? '대출' : '—') + '</small>') + '</span>'
            + '<span class="t"><b>' + esc(r.a.name) + '</b><span class="sub">' + r.sub + (fsp ? ' · ' + esc(fsp.name) : '') + '</span>' + (r.amt ? '<span class="fxp" aria-hidden="true"><i style="width:' + Math.max(4, Math.round(r.amt / max * 100)) + '%;background:' + x[2] + '"></i></span>' : '') + '</span>'
            + (r.amt ? '<b class="fxa">' + W(r.amt) + '</b>' : '<span class="fxin">금액 입력</span>') + '</button>';
        }).join('') + '</div>';
    });
    return h;
  }
  /* 그 달 지출에 함께 넣는 고정비 — 올해의 달만, 시작일이 그 달보다 뒤인 항목과 끝난 항목은 빼고 */
  /* 고정비도 공간으로 옮길 수 있음(2026-11-22 대표 「고정비 · 자산 일괄 이전 — 가족 또는 사업으로」): ledgerSpace 가 가족 · 사업 공간이면 「나」 지출에서 빼고 그 공간 지출로 셈 */
  function fixSp(a) { var s0 = a && a.ledgerSpace && spById(a.ledgerSpace); return s0 && s0.kind !== 'me' ? s0.id : null; }
  function fixedLines(ym, spid) {
    ym = ym || YM; var y = +ym.slice(0, 4), m = +ym.slice(5, 7); if (y !== NOW.getFullYear()) return [];
    return X.assets.filter(function (a) { return isFixed(a) && held(a) && (spid ? fixSp(a) === spid : !fixSp(a)) && !(typeof a.purchaseDate === 'string' && a.purchaseDate.slice(0, 7) > ym); })
      .map(function (a) { return { a: a, name: a.name || '고정비', amount: fixedMonth(a, y, m), loan: a.category === 'loan' }; })
      .filter(function (l) { return l.amount > 0; }).sort(function (p, q) { return q.amount - p.amount; });
  }
  function fixedSum(ym, spid) { return fixedLines(ym, spid).reduce(function (s, l) { return s + l.amount; }, 0); }
  function holdings() {
    var r = { cash: 0, invest: 0, loans: 0, things: 0, thingsCost: 0, fixed: 0 };
    X.assets.forEach(function (a) {
      if (!held(a)) return;
      if (a.category === 'loan') { r.loans += Math.max(0, +(a.remainingPrincipal != null ? a.remainingPrincipal : a.purchasePrice) || 0); return; }
      if (a.category === 'fixedcost' || a.category === 'subscription') { r.fixed++; return; }
      if (a.category === 'cash') { r.cash += +a.purchasePrice || 0; return; }
      if (a.category === 'investment') { r.invest += +(a.marketValue != null ? a.marketValue : a.purchasePrice) || 0; return; }
      r.things++; r.thingsCost += +a.purchasePrice || 0;   /* 구매 가격은 수량을 합친 총액(가계부 앱 lib/netWorth.ts 와 같게 — 2026-11-20 수식 점검: 예전에는 수량을 한 번 더 곱함) */
    });
    return r;
  }

  /* ---------- 계산 ---------- */
  var inYM = function (d, ym) { return d && d.slice(0, 7) === (ym || YM); };
  function myEntrySpend(ym) { return X.book.reduce(function (s, r) { return s + (r.kind === 'expense' && !NOSPEND[r.category] && inYM(r.date, ym) ? +r.amount : 0); }, 0); }
  function mySpend(ym) { return myEntrySpend(ym) + fixedSum(ym); }
  function mySaving(ym) { return X.book.reduce(function (s, r) { return s + (r.kind === 'expense' && r.category === 'saving' && inYM(r.date, ym) ? +r.amount : 0); }, 0); }
  function myIncome(ym) { return X.book.reduce(function (s, r) { return s + (r.kind === 'income' && inYM(r.date, ym) ? +r.amount : 0); }, 0) + fixIncSum(ym); }
  /* 고정 수입(2026-11-23 대표 「개선 필요한 건 다」 — 월급을 한 번만 등록하면 달마다 수입으로 셈): prefs/ledger-fixinc {list:[{id, name, amount, day, cat, start(YYYY-MM), end?}]}.
     시작 달부터 끝 달까지, 앞으로의 달은 빼고, 이번 달은 받는 날이 지났을 때만. 그 달에 같은 분류 수입을 직접 기록했으면 겹치지 않게 그 달은 제외하고 계산 */
  function fixIncLines(ym) {
    ym = ym || YM; if (ym > YM) return [];
    return (X.fixinc || []).filter(function (f) {
      if (!f.start || f.start > ym || (f.end && f.end < ym)) return false;
      if (ym === YM && NOW.getDate() < Math.min(28, +f.day || 1)) return false;
      return !fixIncDone(f, ym);
    });
  }
  /* 그 달에 이 고정 수입을 직접 기록했는가(겹쳐 세지 않게). 지원금 · 수당은 부모급여 · 아동수당처럼 한 분류에 여러 줄이라
     (2026-11-23) 이름이 메모에 들어간 기록만 그 줄의 기록으로 봅니다 — 다른 지원금을 기록해도 나머지 줄은 그대로 셉니다. */
  function fixIncDone(f, ym) {
    var nm = f.cat === 'support' ? String(f.name || '').replace(/\s+/g, '') : '';
    return X.book.some(function (r) { return r.kind === 'income' && r.category === f.cat && inYM(r.date, ym) && (!nm || String(r.memo || '').replace(/\s+/g, '').indexOf(nm) >= 0); });
  }
  function fixIncSum(ym) { return fixIncLines(ym).reduce(function (t, f) { return t + (+f.amount || 0); }, 0); }
  function fixIncCard() {
    var L = X.fixinc || [];
    /* 등록한 것이 없으면 한 줄만(2026-11-23 UI 개선 — 공통 법칙 1) */
    if (!L.length) return '<div class="card" style="flex-direction:row;align-items:center;gap:10px;padding:12px 16px"><b style="font-size:14.5px;flex:1">고정 수입 <span class="sub" style="font-weight:500">· 월급처럼 매달 들어오는 돈</span></b><button type="button" class="lnk" data-fixinc="">+ 등록</button></div>';
    return '<div class="card" style="gap:8px" data-ds-new="2026-11-23"><div class="row"><b style="font-size:15px">고정 수입</b><button type="button" class="lnk" data-fixinc="">+ 고정 수입</button></div>'
      + (L.length ? '<div class="list">' + L.map(function (f) { var ended = f.end && f.end < YM;
          return editBtn('data-fixinc', f.id, esc(f.name || CATN[f.cat] || '고정 수입'), (CATN[f.cat] || '수입') + ' · 매달 ' + (+f.day || 1) + '일' + (ended ? ' · ' + (+f.end.slice(5, 7)) + '월까지' : fixIncLines(YM).indexOf(f) >= 0 ? ' · 이번 달 반영' : fixIncDone(f, YM) ? ' · 이번 달은 직접 기록한 수입으로 셈' : f.start > YM ? '' : ' · 받는 날 전'), '<b class="pos" style="flex:none">+' + W(+f.amount || 0) + '</b>'); }).join('') + '</div>'
        + '<span class="sub">받는 날이 지나면 그 달 수입으로 셉니다.</span>'
        : '<span class="sub">월급처럼 매달 들어오는 돈을 한 번만 등록하면 달마다 수입으로 셉니다. 목표 · 예산 계산이 더 정확해집니다.</span>')
      + '</div>';
  }
  function sheetFixInc(id) {
    var f = (X.fixinc || []).filter(function (x) { return x.id === id; })[0] || null, cat = f ? f.cat : 'salary';
    S.fi = { id: f ? f.id : null, cat: cat };
    openSheet('<span class="grip"></span><div class="sh-h"><b>' + (f ? '고정 수입 수정' : '고정 수입 등록') + '</b>' + XB + '</div>'
      + '<div class="fld"><span style="font-size:14.5px;font-weight:700">분류</span><div class="chips" role="group" aria-label="수입 분류" style="flex-wrap:wrap;overflow:visible">' + incPick(cat).map(function (c) { return '<button type="button" data-fik="' + c[0] + '"' + (c[0] === cat ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + '>' + c[1] + '</button>'; }).join('') + '</div></div>'
      + F('fiName', '이름', '<input id="fiName" type="text" maxlength="30" autocomplete="off" placeholder="' + (cat === 'support' ? '예: 부모급여' : '예: 월급') + '" value="' + esc(f && f.name || '') + '">')
      + supNote('fi', cat)
      + F('fiAmt', '매달 받는 금액', numIn('fiAmt', f ? f.amount : '', '예: 2,500,000'))
      + F('fiDay', '받는 날(매달)', '<input id="fiDay" type="text" inputmode="numeric" autocomplete="off" placeholder="예: 25" value="' + esc(f ? f.day || '' : '') + '">')
      + '<span class="sub">' + (f ? '반영 시작 달: ' + f.start.slice(0, 4) + '년 ' + (+f.start.slice(5, 7)) + '월.' : '이번 달부터 반영합니다.') + ' 달마다 금액이 다르면 그 달 수입을 직접 기록하시면 됩니다(그 달은 직접 기록한 금액으로 셉니다).</span>'
      + '<button type="button" class="btn" data-fisave="1">저장</button>'
      + (f ? (f.end && f.end < YM ? '<button type="button" class="btn ghost" data-fiend="0">다시 받기 시작</button>' : '<button type="button" class="btn ghost" data-fiend="1">이번 달부터 그만 받음(지난달까지만 셈)</button>') + '<button type="button" class="lnk" data-fidel="' + esc(f.id) + '" style="align-self:center;color:var(--u-err)">삭제(지난 달 수입에서도 뺌)</button>' : ''));
  }
  async function fixIncSave(L, btn, msg) {
    if (S.busy) return; S.busy = true; if (btn) btn.disabled = true;
    try { await syncOp('prefs', 'ledger-fixinc', { list: L }); X.fixinc = L; S.busy = false; closeSheet(); render(); toast(msg); }
    catch (er) { S.busy = false; if (btn) btn.disabled = false; toast('저장하지 못했습니다'); }
  }
  function fixIncAct(b) {
    var L = (X.fixinc || []).slice(), G = S.fi || {};
    if (b.hasAttribute('data-fik')) { G.cat = b.getAttribute('data-fik'); [].forEach.call(b.parentNode.children, function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false'); }); supNoteShow('fi', G.cat); var fn1 = $('fiName'); if (fn1) fn1.placeholder = G.cat === 'support' ? '예: 부모급여' : '예: 월급'; return; }
    if (b.hasAttribute('data-fisave')) {
      var a = Math.round(numv('fiAmt') || 0), d = parseInt(String(val('fiDay') || '').replace(/[^0-9]/g, ''), 10) || 0, nm = (val('fiName') || '').trim().slice(0, 30);
      if (!(a > 0)) return toast('금액을 입력하시길 바랍니다'); if (!(d >= 1 && d <= 31)) return toast('받는 날을 1~31로 입력하시길 바랍니다');
      if ((G.cat || 'salary') === 'support' && !nm) { var fn0 = $('fiName'); if (fn0) fn0.focus(); return toast('지원금 · 수당은 이름을 입력하시길 바랍니다(예: 부모급여)'); }
      var old = L.filter(function (x) { return x.id === G.id; })[0], nv = Object.assign({}, old || { id: 'fi_' + Date.now().toString(36), start: YM }, { name: nm, amount: a, day: d, cat: G.cat || 'salary', updated: new Date().toISOString() });
      if (old) L = L.map(function (x) { return x.id === nv.id ? nv : x; }); else { if (L.length >= 20) return toast('고정 수입은 20개까지 등록할 수 있습니다'); L.push(nv); }
      return fixIncSave(L, b, '고정 수입을 저장했습니다');
    }
    if (b.hasAttribute('data-fiend')) { var stop = b.getAttribute('data-fiend') === '1'; L = L.map(function (x) { if (x.id !== G.id) return x; var y = Object.assign({}, x); if (stop) y.end = ymBack(1); else delete y.end; return y; }); return fixIncSave(L, b, stop ? '이번 달부터 그만 받는 것으로 저장했습니다' : '다시 받는 것으로 저장했습니다'); }
    if (b.hasAttribute('data-fidel')) { if (b.getAttribute('data-armed') !== '1') { b.setAttribute('data-armed', '1'); b.textContent = '한 번 더 누르면 삭제합니다'; return; } L = L.filter(function (x) { return x.id !== b.getAttribute('data-fidel'); }); return fixIncSave(L, b, '고정 수입을 삭제했습니다'); }
  }
  function sharedSpend(rows, ym) { return rows.reduce(function (s, r) { return s + (r.kind === 'expense' && !NOSPEND[r.category] && inYM(r.date, ym) ? +r.amount : 0); }, 0); }
  function othersSpend(ym) { return X.shared.reduce(function (s, o) { return s + sharedSpend(o.rows, ym); }, 0); }
  function hasFam() { return X.house.members.length + X.house.joined.length > 0 || X.shared.length > 0; }
  function famPeople() { var m = {}; X.house.members.forEach(function (p) { m[p.member_id] = p.email; }); X.house.joined.forEach(function (p) { m[p.owner_id] = p.email; }); return Object.keys(m).map(function (k) { return { id: k, email: m[k] || '' }; }); }
  var nameOfEmail = function (e) { return (e || '').split('@')[0] || '가족'; };
  /* 가족 공간의 구성원 이름(2026-11-29 대표 「리즈네에서 왜 구성원이 안 보여」): 프로필 모듈이 사람도 함께 보이게 — 이 공간에서 부르는 이름, 없으면 이메일 앞부분. 이 기기에만 남김 */
  /* 그 공간에서 보이는 사람들 = 공간에 고른 사람(sp.members) + 그 가족 가계부에 실제로 들어와 있는 사람(만든 사람 · 구성원 — X.famppl). 나는 빼고, 같은 사람은 한 번만 */
  function spPpl(sp) {
    var em = {}; famPeople().forEach(function (p) { em[p.id] = p.email; }); X.sharedAll.forEach(function (o) { if (!(o.id in em)) em[o.id] = o.email; });
    if (sp.all) return Object.keys(em).map(function (u) { return { id: '', name: String(nameOfEmail(em[u] || '')).slice(0, 20) }; }).slice(0, 12);
    var out = [], seen = {}, add = function (id, name) { id = String(id || ''); if ((id && (id === UID || seen[id])) ) return; if (id) seen[id] = 1; out.push({ id: id, name: String(name || nameOfEmail(em[id] || '')).slice(0, 20) }); };
    (sp.members || []).forEach(function (m) { add(m.id, m.name); });
    var pid = ledOf(sp), prof = pid ? X.profiles.filter(function (p) { return p.id === pid; })[0] : null;
    if (prof && sp.kind === 'fam') {
      var WR = null; try { WR = famWhoRow(pid); } catch (eWR) {}   /* 만든 사람이 올려 둔 표시 이름 · 그 가족에 넣어 둔 사람 — 구성원 화면도 같은 사람들이 보이게(2026-11-29) */
      if (prof.user_id && prof.user_id !== UID) add(prof.user_id, (WR && WR.me) || (em[prof.user_id] ? nameOfEmail(em[prof.user_id]) : '만든 분'));
      ((X.famppl || {})[pid] || []).forEach(function (m) { add(m.id, m.name || '구성원'); });
      if (WR && Array.isArray(WR.ppl)) WR.ppl.forEach(function (m) { if (m && m.n) add(/^[0-9a-f-]{36}$/i.test(m.id || '') ? m.id : '', m.n); });
    }
    return out.slice(0, 12);
  }
  function spPplNames(sp) { return spPpl(sp).map(function (m) { return m.name; }); }
  function spPplIds(sp) { try { return spPpl(sp).map(function (m) { return m.id; }); } catch (e) { return []; } }   /* 구성원 계정 번호 — 가족 카드가 그 사람의 프로필 사진을 찾는 데만 씀(이름과 같은 순서) */
  function catKind(id) { for (var i = 0; i < X.cats.length; i++) if (X.cats[i].id === id) return X.cats[i].kind; return null; }
  function bizSum(ym, kinds) { return X.biz.reduce(function (s, e) { return s + (inYM(e.entry_date, ym) && kinds.indexOf(catKind(e.category_id)) >= 0 ? +e.amount : 0); }, 0); }
  function bizRev(ym) { return bizSum(ym, ['revenue']); }
  function bizCost(ym) { return bizSum(ym, ['cogs', 'expense']); }
  function drawList(ym) { return X.book.filter(function (r) { return r.link && X.pid && r.link.indexOf('biz:' + X.pid + ':' + (ym || YM) + ':draw') === 0; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; }); }
  function drawTaken(ym) { return X.book.reduce(function (s, r) { return s + (r.link && X.pid && r.link.indexOf('biz:' + X.pid + ':' + (ym || YM)) === 0 ? +r.amount : 0); }, 0); }
  /* 계획 · 일정이 어느 공간(번호) 것인지(2026-11-20 대표 「이것도 이해가 안 돼」 — 가족 공간이 여럿일 때 모든 가족 공간에 같은 계획이 그 공간 이름으로 보이던 것).
     PSPACE 에는 예전에 형태(me · fam · store)를, 이제 공간 번호를 적습니다 — 처음 공간 번호가 형태 이름과 같아 예전 값도 첫 공간으로 읽힙니다 */
  function spById(id) { return spaces().filter(function (x) { return x.id === id; })[0] || null; }
  function firstSp(k) { return spaces().filter(function (x) { return x.kind === k; })[0] || null; }
  function planSpaceId(p) { var v = PSPACE[p.id] || (p.user_id !== UID ? 'fam' : 'me'), sp = spById(v); if (sp) return sp.id; var f = firstSp(v) || firstSp('me'); return f ? f.id : 'me'; }
  /* 일정의 공간(2026-11-20 대표 「이런 일정도 옮길 수 있게 — 가족 · 나」): 내 계정 동기화 칸 prefs/ledger-calspace 에 {일정 번호: 공간 번호}. 없으면 「나」. 서버 표 · SQL 바꿈 없음 */
  function calSpaceId(c) { var sp = spById((X.calsp || {})[c.id]); if (sp) return sp.id; var f = firstSp('me'); return f ? f.id : 'me'; }
  function calSpace(c) { var sp = spById(calSpaceId(c)); return sp ? sp.kind : 'me'; }
  function spPick(attr, cur) { return '<div class="chips" role="group" aria-label="공간" style="flex-wrap:wrap;overflow:visible">' + spaces().map(function (x) { var on = Array.isArray(cur) ? cur.indexOf(x.id) >= 0 : x.id === cur; return '<button type="button" ' + attr + '="' + esc(x.id) + '"' + (on ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + '>' + esc((SP[x.kind] && SP[x.kind].name !== x.name ? SP[x.kind].name + ' · ' : '') + x.name) + '</button>'; }).join('') + '</div>'; }
  /* 일정 하나를 여러 공간에(2026-11-29 대표 「하나 입력했는데 여러 군데 다 보여지게」): prefs/ledger-calspace 에 more {일정 번호: [공간 번호…]}(두 곳 이상일 때만).
     map 은 예전 그대로 「나」가 아닌 첫 공간 하나(예전 화면 · 다른 기기와 맞음). 가계부가 있는 공간마다 사본 한 줄(ds_space_share)을 올려 그 공간 사람에게 보임 */
  function calSpaces(c) { var L = ((X.calmore || {})[c.id] || []).filter(function (id) { return !!spById(id); }); return L.length > 1 ? L : [calSpaceId(c)]; }
  function evInSp(e, kind, id) {   /* 그 일정이 이 공간(형태 kind · 번호 id) 것인지 — 여러 공간에 올린 일정은 어느 하나라도 맞으면 */
    var L = e.spids || [e.spid || (firstSp(e.sp || 'me') || {}).id];
    return L.some(function (sid) { var sp = spById(sid); return id ? sid === id : (sp ? sp.kind === kind : (e.sp || 'me') === kind); });
  }
  async function calSet(id, sids) {
    var meId = (firstSp('me') || {}).id; sids = (sids || []).filter(function (x, i, a) { return !!spById(x) && a.indexOf(x) === i; }); if (!sids.length) sids = [meId];
    var m = Object.assign({}, X.calsp || {}), mo = Object.assign({}, X.calmore || {}), prim = sids.filter(function (x) { return x !== meId; })[0];
    if (prim) m[id] = prim; else delete m[id];
    if (sids.length > 1) mo[id] = sids; else delete mo[id];
    await syncOp('prefs', 'ledger-calspace', { map: m, more: mo }); X.calsp = m; X.calmore = mo;
    var c = X.cal.filter(function (x) { return x.id === id; })[0]; await spShareMany('event', id, sids, c ? { t: c.title || '', d: c.day, at: c.at_time || null } : null);
  }
  async function calMove(id, sid) { return calSet(id, [sid]); }
  async function spShareMany(kind, ref, sids, data) {
    if (!X.spshOk) return;
    var pids = []; (sids || []).forEach(function (sid) { var p = ledOf(spById(sid)); if (p && pids.indexOf(p) < 0) pids.push(p); });
    try {
      var q = sb.from('ds_space_share').delete().eq('owner_id', UID).eq('kind', kind).eq('ref_id', String(ref));
      if (pids.length) q = q.not('profile_id', 'in', '(' + pids.join(',') + ')');
      await q;
      X.spsh = X.spsh.filter(function (r) { return !(r.owner_id === UID && r.kind === kind && r.ref_id === String(ref) && pids.indexOf(r.profile_id) < 0); });
      for (var i = 0; data && i < pids.length; i++) {
        var r = await sb.from('ds_space_share').upsert({ profile_id: pids[i], owner_id: UID, kind: kind, ref_id: String(ref), data: data, updated_at: new Date().toISOString() }, { onConflict: 'profile_id,owner_id,kind,ref_id' }).select().single();
        if (r.error) throw r.error; X.spsh = X.spsh.filter(function (x) { return x.id !== r.data.id; }); X.spsh.push(r.data);
      }
    } catch (e) { toast('이 공간 사람에게 보이게 하지 못했습니다. 잠시 뒤 다시 골라 주시길 바랍니다'); }
  }
  /* 공간 사람과 함께 보기(sql/1222 ds_space_share, 2026-11-20 대표 「ㅇㅋㅇㅋ」): 가계부가 있는 공간으로 옮기면 사본 한 줄, 다른 곳으로 옮기면 지움. 표가 없으면 조용히 넘어감 */
  async function spShare(kind, ref, sid, data) {
    if (!X.spshOk) return;
    var sp = sid ? spById(sid) : null, pid = sp ? ledOf(sp) : null;
    try {
      var q = sb.from('ds_space_share').delete().eq('owner_id', UID).eq('kind', kind).eq('ref_id', String(ref));
      if (pid) q = q.neq('profile_id', pid);
      await q;
      X.spsh = X.spsh.filter(function (r) { return !(r.owner_id === UID && r.kind === kind && r.ref_id === String(ref) && r.profile_id !== pid); });
      if (pid && data) {
        var r = await sb.from('ds_space_share').upsert({ profile_id: pid, owner_id: UID, kind: kind, ref_id: String(ref), data: data, updated_at: new Date().toISOString() }, { onConflict: 'profile_id,owner_id,kind,ref_id' }).select().single();
        if (r.error) throw r.error; X.spsh = X.spsh.filter(function (x) { return x.id !== r.data.id; }); X.spsh.push(r.data);
      }
    } catch (e) { toast('이 공간 사람에게 보이게 하지 못했습니다. 잠시 뒤 다시 옮겨 주시길 바랍니다'); }
  }
  /* 생활비 인출 함께 보기(sql/1251, 2026-11-25 대표 「진행해」): 이용자가 인출 창에서 「함께 보기」를 고른 인출만 그 사업 공간 사람에게 날짜 · 금액 사본을 올림. 원본은 내 가계부 그대로 */
  function drawShared(id) { return (X.spsh || []).some(function (r) { return r.owner_id === UID && r.kind === 'draw' && r.ref_id === String(id); }); }
  function drawOthers(ym) { return (X.spsh || []).filter(function (r) { return r.kind === 'draw' && r.profile_id === X.pid && r.owner_id !== UID && r.data && String(r.data.d || '').slice(0, 7) === (ym || YM); }).sort(function (a, b) { return a.data.d < b.data.d ? 1 : -1; }); }
  function drawMates() { return (X.bizMem || []).some(function (m) { return m.user_id && m.user_id !== UID; }) || ((X.profiles.filter(function (p) { return p.id === X.pid; })[0] || {}).user_id || UID) !== UID; }
  async function drawShare(id, v) {
    if (!X.spshOk) return true;
    try {
      if (!v) { if (!drawShared(id)) return true; var d = await sb.from('ds_space_share').delete().eq('owner_id', UID).eq('kind', 'draw').eq('ref_id', String(id)); if (d.error) throw d.error; X.spsh = X.spsh.filter(function (r) { return !(r.owner_id === UID && r.kind === 'draw' && r.ref_id === String(id)); }); return true; }
      var r = await sb.from('ds_space_share').upsert({ profile_id: X.pid, owner_id: UID, kind: 'draw', ref_id: String(id), data: { a: Math.round(+v.a || 0), d: v.d }, updated_at: new Date().toISOString() }, { onConflict: 'profile_id,owner_id,kind,ref_id' }).select().single();
      if (r.error) throw r.error; X.spsh = X.spsh.filter(function (x) { return !(x.owner_id === UID && x.kind === 'draw' && x.ref_id === String(id)); }); X.spsh.push(r.data); return true;
    } catch (e) { toast('함께 쓰는 사람에게 보이게 하지 못했습니다. 잠시 뒤 다시 저장해 주시길 바랍니다'); return false; }
  }
  async function loadSpsh() { var r = await sb.from('ds_space_share').select('id,profile_id,owner_id,kind,ref_id,data,updated_at').limit(2000); if (r.error) { X.spshOk = false; X.spsh = []; return; } X.spshOk = true; X.spsh = r.data || []; }
  function memName(uid) { var m = (X.bizMem || []).filter(function (x) { return x.user_id === uid; })[0]; return (m && m.display_name) || '함께 쓰는 사람'; }
  function spOthers(kind, sid) { var sp = sid ? spById(sid) : null, pid = sp ? ledOf(sp) : null; if (!pid) return []; return (X.spsh || []).filter(function (r) { return r.kind === kind && r.profile_id === pid && r.owner_id !== UID; }); }
  function planSpace(p) { var sp = spById(planSpaceId(p)); return sp ? sp.kind : 'me'; }
  function spName(id, k) { var sp = id ? spById(id) : null; return sp ? sp.name : SP[k] ? SP[k].name : ''; }
  function planItems(id) { return X.items.filter(function (i) { return i.proj_id === id; }); }
  function planSpent(id) { return planItems(id).reduce(function (s, i) { return s + ((i.type === 'cost' && i.paid) || (i.type === 'task' && /^(book|biz):/.test(i.note || '')) ? +i.amount || 0 : 0); }, 0); }   /* 할 일도 「내 지출에도 기록하기」로 가계부에 남긴 것은 지출로 셉니다(2026-11-20) */
  function plansOf(sp) { return X.proj.filter(function (p) { return p.status === 'on' && (sp === 'all' || (sp === S.sp && S.spid ? planSpaceId(p) === S.spid : planSpace(p) === sp)); }); }
  /* 대시보드 맨 위 「오늘 챙길 일」 카드(datasmith-surface.js)가 읽음 — 오늘의 고정비 · 할 일 · 일정 제목만(금액 없음) */
  window.DS_LEDGER_DUE = function () { try { return events().filter(function (e) { return e.d === TODAY && (e.k === '고정비' || e.k === '할 일' || e.k === '일정'); }).slice(0, 5).map(function (e) { return { t: e.t, sub: e.k + (e.when ? ' · ' + e.when : ''), attrs: 'data-calday="' + TODAY + '"' }; }); } catch (eD) { return []; } };
  function envSpace() { return hasFam() ? 'fam' : 'me'; }

  /* 캘린더 · 다가오는 일에 쓰는 일정(실제 기록에서 만듦) */
  function events() {
    var ev = [];
    var ym0 = monthStart(YM, 1); for (var mi = 0; mi < 14; mi++) { var dd0 = new Date(+ym0.slice(0, 4), +ym0.slice(5, 7) - 1 + mi, 1), last = new Date(dd0.getFullYear(), dd0.getMonth() + 1, 0).getDate(), ymx = dk(dd0).slice(0, 7);
      X.assets.forEach(function (a) { var bd = Math.round(+a.billingDay || 0); if (!isFixed(a) || !held(a) || bd < 1 || bd > 31) return; if (typeof a.purchaseDate === 'string' && a.purchaseDate.slice(0, 7) > ymx) return; var amt1 = fixedMonth(a, dd0.getFullYear(), dd0.getMonth() + 1); ev.push({ d: ymx + '-' + pad(Math.min(bd, last)), sp: 'me', t: (a.name || '고정비') + ' 결제', when: amt1 ? W(amt1) : '금액 미입력', k: a.category === 'loan' ? '대출' : '고정비', fx: a.id }); }); }
    X.cal.forEach(function (c) { if (c.kind === 'event' || c.kind === 'memo') ev.push({ d: c.day, sp: calSpace(c), spid: calSpaceId(c), spids: calSpaces(c), t: c.title || '(제목 없음)', when: c.at_time || '종일', k: '일정', cal: c.id }); });
    X.env.forEach(function (r) { if (!r.event_date || r.event_date < monthStart(YM, 2)) return; var g = gType(r); ev.push({ d: r.event_date, sp: 'me', t: r.person + ' · ' + eKindName(r), when: (DIRN[g] || DIRN['경조사'])[r.direction === 'in' ? 0 : 1] + ' ' + W(r.amount), k: '주고받은 돈', give: 1, gid: r.id }); });
    (function () { var seen = {}; X.env.forEach(function (r) { var g = gType(r); if (r._sh || !(X.lplan || {})[r.id] || LOANG.indexOf(g) < 0) return; var key = g + '|' + r.person; if (seen[key]) return; seen[key] = 1; var P = lpPerson(g, r.person); if (!P) return;
      P.inst.forEach(function (i) { if (i.st === 'done') return; ev.push({ d: i.d < TODAY ? TODAY : i.d, sp: 'me', t: r.person + ' · ' + (g === '빌린 돈' ? '갚을 날' : '받을 날') + ' ' + i.k + '/' + i.n + '회' + (i.d < TODAY ? ' (지남)' : ''), when: W(i.amt), k: '주고받은 돈', give: 1, gid: i.rid }); }); }); })();
    spaces().forEach(function (sp) { if (sp.kind === 'me') return; spOthers('event', sp.id).forEach(function (r) { var d = r.data || {}; if (okDate(d.d)) ev.push({ d: d.d, sp: sp.kind, spid: sp.id, t: (d.t || '(제목 없음)'), when: (d.at || '종일') + ' · ' + memName(r.owner_id), k: '일정' }); }); });
    Object.keys(X.iplan || {}).forEach(function (g) { var P = X.iplan[g]; if (!P || !Array.isArray(P.rows)) return; P.rows.forEach(function (x) { if (x.d > TODAY && !ipBooked(g, x.k)) ev.push({ d: x.d, sp: 'me', t: (P.name || '할부') + ' · 할부 ' + x.k + '/' + P.n + '회', when: W(x.amt), k: '할부 결제일' }); }); });
    X.proj.forEach(function (p) { if (p.due_on && p.status === 'on') ev.push({ d: p.due_on, sp: planSpace(p), spid: planSpaceId(p), t: p.title, when: '목표일', k: '계획', plan: p.id }); });
    X.items.forEach(function (i) { if (!i.due_on || i.done) return; var p = X.proj.filter(function (x) { return x.id === i.proj_id; })[0]; if (!p) return; ev.push({ d: i.due_on, sp: planSpace(p), spid: planSpaceId(p), t: i.title, when: p.title, k: '할 일', plan: p.id, item: i.id }); });
    return ev;
  }

