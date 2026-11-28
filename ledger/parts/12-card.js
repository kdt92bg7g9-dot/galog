  /* ---------- 카드 할부(2026-11-20 대표 지시 「내 지출도 할부는 회차로 보여 주고 · 할부 이자 자동 계산 · 유이자 / 무이자 선택」) ----------
     · 지출 기록 창에서 「할부로 결제」를 켜면 달마다 나갈 금액을 회차마다 가계부에 한 줄씩 남깁니다(메모 끝 「(할부 k/n)」 — 물건으로 넘길 때 묶음으로 읽는 표시와 같음, 줄의 inst 에 묶음 정보).
     · 원금은 개월 수로 나누고 나머지는 첫 회차에. 유이자는 회차마다 「남은 원금 × 연 수수료율 ÷ 12」를 더합니다(카드사 할부 수수료 계산 방식의 참고용 근사치 — 실제 청구액과 다를 수 있음).
     · 결제일이 지난 회차는 결제한 것으로, 남은 회차는 예정으로 봅니다(카드는 자동으로 빠져나가므로 따로 체크하지 않음). */
  function ipSched(P, n, rate, first, day) {
    P = Math.round(P); var base = Math.floor(P / n), rem = P, out = [], fy = +first.slice(0, 4), fm = +first.slice(5, 7);
    for (var k = 0; k < n; k++) { var pr = k === 0 ? P - base * (n - 1) : base, it = rate > 0 ? Math.round(rem * rate / 1200) : 0, d0 = new Date(fy, fm - 1 + k, 1), dim = new Date(d0.getFullYear(), d0.getMonth() + 1, 0).getDate();
      out.push({ k: k + 1, n: n, d: dk(d0).slice(0, 8) + pad(Math.min(Math.max(1, day), dim)), prin: pr, int: it, amt: pr + it }); rem -= pr; }
    return out;
  }
  function ipFields() {
    var nm = new Date(NOW.getFullYear(), NOW.getMonth() + 1, 1);
    if (OFF.inst) return '';
    return '<div id="ipBox" class="card" style="gap:10px" data-ds-new="2026-11-20"><label class="ck"><input type="checkbox" id="ipOn"> 할부로 결제</label>'
      + '<div id="ipF" style="display:flex;flex-direction:column;gap:10px" hidden><div class="grid2">'
      + F('ipN', '몇 개월', '<input id="ipN" type="text" inputmode="numeric" autocomplete="off" placeholder="예: 3">')
      + F('ipDay', '결제일 (매달)', '<input id="ipDay" type="text" inputmode="numeric" autocomplete="off" placeholder="1~31" value="' + NOW.getDate() + '">') + '</div>'
      + '<div class="seg2" role="group" aria-label="이자"><button type="button" data-iprate="0" class="on">무이자</button><button type="button" data-iprate="1">유이자</button></div><input type="hidden" id="ipR" value="0">'
      + '<div id="ipRateBox" hidden>' + F('ipRate', '할부 수수료율 (연 %)', '<input id="ipRate" type="text" inputmode="decimal" autocomplete="off" placeholder="예: 15.9">') + '</div>'
      + F('ipFirst', '첫 결제 달', '<input id="ipFirst" type="month" value="' + dk(nm).slice(0, 7) + '">')
      + '<span id="ipPrev" class="sub"></span></div></div>';
  }
  function ipVals() {
    var n = Math.round(+String(val('ipN') || '').replace(/[^0-9]/g, '') || 0), day = Math.round(+String(val('ipDay') || '').replace(/[^0-9]/g, '') || 0), fi = val('ipFirst'), yr = val('ipR') === '1', rt = yr ? +String(val('ipRate') || '').replace(/[^0-9.]/g, '') : 0;
    return { n: n, day: day, first: fi, yr: yr, rate: rt, ok: n >= 2 && n <= 36 && day >= 1 && day <= 31 && /^\d{4}-\d{2}$/.test(fi || '') && (!yr || (rt > 0 && rt < 40)) };
  }
  function ipPreview() {
    var box = $('ipBox'); if (!box) return; var noCard = !!$('fPay') && val('fPay') !== 'card'; box.style.display = noCard ? 'none' : ''; box.setAttribute('data-off', noCard ? '1' : ''); if (noCard && $('ipOn')) $('ipOn').checked = false; var on = $('ipOn') && $('ipOn').checked; $('ipF').hidden = !on; $('ipRateBox').hidden = val('ipR') !== '1';
    var pv = $('ipPrev'), A = +String(val('fAmt') || '').replace(/[^0-9]/g, '') || 0, v = ipVals(); if (!pv) return;
    if (!A || !v.ok) { pv.textContent = '금액 · 몇 개월(2~36) · 결제일' + (v.yr ? ' · 수수료율' : '') + '을 입력하면 달마다 나갈 금액을 보여 드립니다.'; return; }
    var sc = ipSched(A, v.n, v.rate, v.first, v.day), ti = sc.reduce(function (t, x) { return t + x.int; }, 0);
    pv.textContent = (v.yr ? '첫 달 ' + W(sc[0].amt) + ' → 마지막 달 ' + W(sc[sc.length - 1].amt) + ' · 할부 이자 합계 약 ' + W(ti) + ' · 총 결제 ' + W(A + ti) : '매달 ' + W(sc[1] ? sc[1].amt : sc[0].amt) + (sc[0].amt !== (sc[1] || sc[0]).amt ? ' (첫 달 ' + W(sc[0].amt) + ')' : '') + ' · 무이자') + ' · 마지막 결제 ' + sc[sc.length - 1].d.replace(/-/g, '.');
  }
  document.addEventListener('input', function (e) { var t = e.target; if (t && /^(fAmt|ipN|ipDay|ipRate|ipFirst)$/.test(t.id) && $('ipBox')) ipPreview(); }, true);
  document.addEventListener('change', function (e) { var t = e.target; if (t && /^(ipOn|ipFirst)$/.test(t.id)) ipPreview(); }, true);
  async function ipSave(A, buyDate, cat, memo, to, mv) {
    var v = ipVals(); if (!v.ok) throw new Error(v.yr && !(v.rate > 0 && v.rate < 40) ? '할부 수수료율을 연 %로 입력해 주시길 바랍니다' : '할부 개월(2~36) · 결제일(1~31) · 첫 결제 달을 확인해 주시길 바랍니다');
    var sc = ipSched(A, v.n, v.rate, v.first, v.day), g = 'ip_' + Date.now().toString(36), base = (memo || CATN[cat] || '할부').replace(INST_TAG, '').slice(0, 60), now = new Date().toISOString();
    var pf0 = ($('fPayFrom') && val('fPayFrom').trim().slice(0, 30)) || '', fa0 = ((document.querySelector('[data-save="book"][data-from-asset]') || { getAttribute: function () { return ''; } }).getAttribute('data-from-asset') || '').slice(0, 100);
    /* 결제일이 오지 않은 회차는 지금 기록하지 않고 계획(prefs/ledger-instplan)으로 두었다가 그날 기록합니다(2026-11-20 대표 「이후 할부 내역은 해당 시점에 가서 등록」) */
    X.iplan = Object.assign({}, X.iplan || {}); X.iplan[g] = { name: base, cat: cat, pay: 'card', payFrom: pf0, fromAsset: fa0 || undefined, n: v.n, p: Math.round(A), r: v.rate, buy: buyDate, to: (to && to.length) ? to.slice(0, 5) : undefined, mv: (to && to.length && mv) ? 1 : undefined, rows: sc.map(function (x) { return { k: x.k, d: x.d, amt: x.amt, prin: x.prin, int: x.int }; }) };
    await syncOp('prefs', 'ledger-instplan', { map: X.iplan });
    sc = sc.filter(function (x) { return x.d <= TODAY; });
    var rows = sc.map(function (x) { return { id: ipId(g, x.k), type: 'entry', kind: 'expense', date: x.d, amount: x.amt, category: cat, memo: base + ' (할부 ' + x.k + '/' + x.n + ')', fromAsset: (document.querySelector('[data-save="book"][data-from-asset]') || { getAttribute: function () { return undefined; } }).getAttribute('data-from-asset') || undefined, pay: 'card', payFrom: ($('fPayFrom') && val('fPayFrom').trim().slice(0, 30)) || undefined, inst: { g: g, k: x.k, n: x.n, p: Math.round(A), r: v.rate, buy: buyDate, prin: x.prin, int: x.int }, createdAt: now }; });
    if (rows.length) { await syncOps(rows.map(function (r) { return ['book', r.id, r]; })); rows.forEach(function (r) { X.book.push(r); }); }
    return { n: v.n, now: rows.length, g: g };
  }
  function ipId(g, k) { var h = 0, t = String(g); for (var i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return 'bk_ip_' + (h >>> 0).toString(36) + '_' + k; }
  function ipBooked(g, k) { return X.book.some(function (r) { return (r.inst && r.inst.g === g && r.inst.k === k) || r.id === ipId(g, k); }); }
  function ipRow(g, P, x) {
    return { id: ipId(g, x.k), type: 'entry', kind: 'expense', date: x.d, amount: x.amt, category: P.cat || 'etc', memo: P.name + ' (할부 ' + x.k + '/' + P.n + ')', pay: P.pay || 'card', payFrom: P.payFrom || undefined, fromAsset: P.fromAsset || undefined, inst: { g: g, k: x.k, n: P.n, p: P.p || null, r: P.r == null ? null : P.r, buy: P.buy || null, prin: x.prin || null, int: x.int || 0 }, createdAt: new Date().toISOString() };
  }
  /* 결제일이 된 회차를 가계부에 기록 — 가계부를 열 때 한 번. 같은 회차는 정해진 번호(ipId)로 저장해 두 기기에서 열어도 두 번 기록되지 않음 */
  async function ipDue() {
    var M = X.iplan || {}, add = [], keep = {}, changed = false;
    Object.keys(M).forEach(function (g) { var P = M[g]; if (!P || !Array.isArray(P.rows)) { changed = true; return; }
      var left = P.rows.filter(function (x) { return !ipBooked(g, x.k); });
      left.forEach(function (x) { if (x.d <= TODAY) add.push(ipRow(g, P, x)); });
      if (left.some(function (x) { return x.d > TODAY; })) keep[g] = P; else changed = true; });
    if (add.length) { await syncOps(add.map(function (r) { return ['book', r.id, r]; })); add.forEach(function (r) { X.book.push(r); }); }
    /* 할부를 저장할 때 고른 공간(2026-11-23 대표 「3개월 할부 … 등록하지 못했습니다」): 결제일에 기록한 회차도 그 공간에 함께(공유) 또는 옮겨(이전) 기록 */
    for (var gi = 0; gi < Object.keys(M).length; gi++) { var g2 = Object.keys(M)[gi], P2 = M[g2]; if (!P2 || !P2.to || !P2.to.length) continue;
      var ids2 = add.filter(function (r) { return r.inst && r.inst.g === g2; }).map(function (r) { return r.id; }); if (!ids2.length) continue;
      var okTo = [];
      for (var ti = 0; ti < P2.to.length; ti++) { try { await shareTo(P2.to[ti], ids2); okTo.push(P2.to[ti]); } catch (eT) {} }
      if (P2.mv && okTo.length) { try {
        for (var tj = 0; tj < okTo.length; tj++) await sb.from('biz_entries').update({ source_ref: null }).eq('profile_id', okTo[tj]).eq('created_by', UID).in('source_ref', ids2.map(function (id) { return 'book:' + id; }));
        await syncOps(ids2.map(function (id) { return ['book', id, null, true]; })); X.book = X.book.filter(function (r) { return ids2.indexOf(r.id) < 0; }); X.biz.forEach(function (e) { if (e.source_ref && ids2.indexOf(e.source_ref.slice(5)) >= 0 && e.created_by === UID) e.source_ref = null; });
      } catch (eM) {} } }
    if (changed) { await syncOp('prefs', 'ledger-instplan', { map: keep }); X.iplan = keep; }
    return add.length;
  }
  /* 미리 기록해 둔 앞으로의 회차를 「결제일에 기록」으로 바꾸기 — 이용자가 단추를 두 번 눌렀을 때만 */
  async function ipLater(btn) {
    var g = btn.getAttribute('data-iplater'), o = ipGroups().filter(function (x) { return x.g === g; })[0]; if (!o || S.busy) return;
    var fut = o.rows.filter(function (r) { return r.id && r.date > TODAY; }); if (!fut.length) return;
    if (btn.getAttribute('data-armed') !== '1') { btn.setAttribute('data-armed', '1'); btn.textContent = '한 번 더 누르면 ' + fut.length + '회차를 결제일에 기록'; setTimeout(function () { if (btn.isConnected) { btn.removeAttribute('data-armed'); btn.textContent = '앞으로의 ' + fut.length + '회차는 결제일에 기록하기'; } }, 6000); return; }
    S.busy = true; btn.disabled = true;
    try {
      var f0 = fut[0], P = (X.iplan || {})[g] || { name: o.name, cat: f0.category, pay: f0.pay || 'card', payFrom: f0.payFrom || '', n: o.n, p: o.p, r: o.rate, buy: o.buy, rows: [] };
      var have = {}; P.rows.forEach(function (x) { have[x.k] = 1; });
      o.rows.forEach(function (r) { var k = r.inst ? r.inst.k : +(INST_TAG.exec(r.memo || '') || [0, 0])[1]; if (!have[k]) { P.rows.push({ k: k, d: r.date, amt: +r.amount || 0, prin: r.inst ? r.inst.prin : null, int: r.inst ? r.inst.int : 0 }); have[k] = 1; } });
      P.rows.sort(function (a, b) { return a.k - b.k; });
      var M = Object.assign({}, X.iplan || {}); M[g] = P; await syncOp('prefs', 'ledger-instplan', { map: M }); X.iplan = M;
      var ids = fut.map(function (r) { return r.id; });
      await syncOps(ids.map(function (id) { return ['book', id, null, true]; })); X.book = X.book.filter(function (r) { return ids.indexOf(r.id) < 0; });
      for (var i = 0; i < ids.length; i++) await shareFollow(ids[i], null, true);
      S.busy = false; render(); toast('앞으로의 ' + ids.length + '회차는 결제일에 가계부에 기록합니다');
    } catch (er) { S.busy = false; btn.disabled = false; toast((er && er.message) || '바꾸지 못했습니다'); }
  }
  /* 할부 묶음 — inst 정보가 있는 줄(새 방식)과 메모 끝 「(할부 k/n)」만 있는 예전 줄을 함께 묶습니다 */
  function ipGroups() {
    var G = {};
    X.book.forEach(function (r) { if (r.kind !== 'expense') return; var g, k, n, m = INST_TAG.exec(r.memo || '');
      if (r.inst && r.inst.g) { g = r.inst.g; k = r.inst.k; n = r.inst.n; } else if (m) { k = +m[1]; n = +m[2]; g = 'm:' + (r.memo || '').replace(INST_TAG, '') + '|' + n + '|' + r.category; } else return;
      var o = G[g] = G[g] || { g: g, name: (r.memo || '').replace(INST_TAG, '') || CATN[r.category] || '할부', n: n, rows: [], rate: r.inst ? r.inst.r : null, p: r.inst ? r.inst.p : null, buy: r.inst ? r.inst.buy : null }; o.rows.push(r); });
    Object.keys(X.iplan || {}).forEach(function (g) { var P = X.iplan[g]; if (!P || !Array.isArray(P.rows)) return;
      var o = G[g] = G[g] || { g: g, name: P.name || '할부', n: P.n, rows: [], rate: P.r == null ? null : P.r, p: P.p, buy: P.buy };
      P.rows.forEach(function (x) { if (!ipBooked(g, x.k) && !o.rows.some(function (r) { return (r.inst ? r.inst.k : +(INST_TAG.exec(r.memo || '') || [0, 0])[1]) === x.k; })) o.rows.push({ id: null, _plan: true, date: x.d, amount: x.amt, memo: P.name, category: P.cat, inst: { g: g, k: x.k, n: P.n, int: x.int || 0 } }); }); });
    return Object.keys(G).map(function (k) { var o = G[k]; o.rows.sort(function (a, b) { return a.date < b.date ? -1 : 1; }); o.paid = o.rows.filter(function (r) { return r.date <= TODAY; }); o.left = o.rows.filter(function (r) { return r.date > TODAY; });
      o.total = o.rows.reduce(function (t, r) { return t + (+r.amount || 0); }, 0); o.int = o.rows.reduce(function (t, r) { return t + (r.inst && r.inst.int || 0); }, 0); o.leftAmt = o.left.reduce(function (t, r) { return t + (+r.amount || 0); }, 0); return o; })
      .filter(function (o) { return o.left.length; }).sort(function (a, b) { return a.left[0].date < b.left[0].date ? -1 : 1; });
  }
  /* 할부 「결제 예정」 줄(2026-11-20 대표 「물건 → 지출로 만들었는데 할부 내역만 뜨고 지출에는 안 떠」): 결제일이 오지 않은 회차 · 할부로 산 날을
     지출 목록에 흐리게 보여 주기만 합니다. 가계부에 저장하지 않고 합계에도 넣지 않으며, 결제일이 되면 ipDue 가 진짜 기록으로 남깁니다. */
  function ipPend(ym, q) {
    var out = [], md = function (d) { var x = new Date(d + 'T12:00:00'); return (x.getMonth() + 1) + '월 ' + x.getDate() + '일'; };
    Object.keys(X.iplan || {}).forEach(function (g) { var P = X.iplan[g]; if (!P || !Array.isArray(P.rows) || !P.rows.length) return;
      var left = P.rows.filter(function (x) { return !ipBooked(g, x.k); }); if (!left.length) return;
      var nm = P.name || '할부', first = P.rows.slice().sort(function (a, b) { return a.d < b.d ? -1 : 1; })[0];
      if (P.buy && inYM(P.buy, ym) && !ipBooked(g, first.k) && !inYM(first.d, ym)) out.push({ g: g, d: P.buy, name: nm, cat: P.cat, amt: (P.rows.reduce(function (t, x) { return t + (+x.amt || 0); }, 0)), sub: md(P.buy) + ' 구매 · ' + P.n + '개월 할부 · 첫 결제 ' + md(first.d) });
      left.forEach(function (x) { if (inYM(x.d, ym)) out.push({ g: g, d: x.d, name: nm, cat: P.cat, amt: +x.amt || 0, sub: '할부 ' + x.k + '/' + P.n + ' · ' + md(x.d) + ' 결제 예정' }); }); });
    q = (q || '').trim().toLowerCase();
    return out.filter(function (o) { return !q || (o.name + ' ' + (CATN[o.cat] || '') + ' 할부').toLowerCase().indexOf(q) >= 0; }).sort(function (a, b) { return a.d < b.d ? -1 : 1; });
  }
  function ipPendHtml(ym, q) {
    var L = ipPend(ym, q); if (!L.length) return '';
    return '<div class="dayh" data-ds-new="2026-11-20"><b>결제 예정 <span>' + L.length + '건</span></b><span class="sub">합계에 넣지 않음</span></div><div class="list" style="opacity:.6">'
      + L.map(function (o) { return '<button type="button" class="li" data-ipopen="' + esc(o.g) + '" data-ipg="' + esc(o.g) + '" aria-label="' + esc(o.name) + ' 할부 보기 · 삭제" style="border:0;background:none;width:100%;text-align:left;cursor:pointer;color:inherit;font:inherit">' + badge(CATN[o.cat] || '할부', o.cat || 'etc') + '<span class="t"><b style="font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(o.name) + '</b><span class="sub">' + esc(o.sub) + '</span></span><b style="flex:none">' + W(o.amt) + '</b><span aria-hidden="true" style="flex:none;color:var(--u-mid)">›</span></button>'; }).join('')
      + '</div><span class="sub" style="font-size:13px">결제일이 되면 가계부에 지출로 기록됩니다.</span>';
  }
  /* 결제 예정 줄을 누르면(2026-11-23 대표 「이거 삭제도 안 되고」): 그 할부의 회차 · 남은 금액과 「모두 삭제」(두 번 눌러야, 지난 회차는 휴지통) */
  function sheetIp(g) {
    var o = ipGroups().filter(function (x) { return x.g === g; })[0]; if (!o) return toast('이 할부를 찾지 못했습니다');
    var P = (X.iplan || {})[g] || {}, to = (P.to || []).map(function (pid) { var x = spaces().filter(function (y) { return ledOf(y) === pid; })[0]; return x ? x.name : ''; }).filter(Boolean);
    openSheet('<span class="grip"></span><div class="sh-h"><b>' + esc(o.name) + '</b>' + XB + '</div>'
      + '<div class="card" style="gap:4px"><span class="sub">' + (o.buy ? dLabel(o.buy) + ' 구매 · ' : '') + o.n + '개월 할부' + (o.rate ? ' · 연 ' + o.rate + '%' : o.rate === 0 ? ' · 무이자' : '') + '</span><b class="big">' + W(o.total) + '</b><span class="sub">남은 ' + W(o.leftAmt) + ' · ' + o.left.length + '회차 남음' + (to.length ? ' · 결제일마다 ' + esc(to.join(' · ')) + '에도 기록' : '') + (P.payFrom ? ' · ' + esc(P.payFrom) : '') + '</span></div>'
      + '<div class="list">' + o.rows.map(function (r) { var k = r.inst ? r.inst.k : 0; return '<div class="li"><span class="t"><b style="font-size:14.5px">' + k + '회차</b><span class="sub">' + dLabel(r.date) + (r._plan ? ' · 결제일에 기록' : ' · 가계부에 기록됨') + '</span></span><b style="flex:none">' + W(+r.amount || 0) + '</b></div>'; }).join('') + '</div>'
      + '<span class="sub">금액 · 개월을 고치려면 이 할부를 삭제한 뒤 다시 기록하시길 바랍니다.</span>'
      + '<button type="button" class="lnk" data-ipdel="' + esc(g) + '" style="align-self:center;color:var(--u-err);min-height:44px">이 할부 ' + o.rows.length + '회차 모두 삭제</button>');
  }
  function ipCard() {
    if (OFF.inst) return '';
    var L = ipGroups(); if (!L.length) return '';
    var left = L.reduce(function (t, o) { return t + o.leftAmt; }, 0);
    return '<div class="card" style="gap:10px" data-ds-new="2026-11-20"><div class="row"><b style="font-size:15px">할부 결제</b><span class="sub">남은 금액 <b style="color:var(--u-ink)">' + W(left) + '</b></span></div>'
      + L.map(function (o) { var nx = o.left[0], tag = function (r) { return r.date <= TODAY ? ['결제됨', 'var(--u-ok)'] : r.date.slice(0, 7) === TODAY.slice(0, 7) ? ['이번 달', 'var(--u-acc)'] : ['예정', 'var(--u-mid)']; };
        return '<div class="lpc"><div class="row" style="font-size:14.5px"><b>' + esc(o.name) + '</b><span class="sub">' + (o.rate ? '유이자 연 ' + o.rate + '%' : o.rate === 0 ? '무이자' : '') + '</span></div>'
          + '<div class="row" style="font-size:14px"><span>' + o.paid.length + '/' + o.n + '회 결제</span><span>다음 ' + (+nx.date.slice(5, 7)) + '/' + (+nx.date.slice(8, 10)) + ' · <b>' + W(nx.amount) + '</b> · ' + (dayDiff(nx.date) === 0 ? '오늘' : 'D-' + dayDiff(nx.date)) + '</span></div>'
          + '<div class="lpdots" aria-hidden="true">' + o.rows.map(function (r) { return '<i style="background:' + (r.date <= TODAY ? 'var(--u-ok)' : 'var(--u-hair2)') + '"></i>'; }).join('') + '</div>'
          + '<details class="lpd"><summary>회차 전체 보기</summary>' + o.rows.map(function (r) { var t = r._plan ? ['결제일에 기록', 'var(--u-mid)'] : tag(r), k = r.inst ? r.inst.k : +(INST_TAG.exec(r.memo || '') || [0, 0])[1];
              return '<' + (r._plan ? 'div' : 'button type="button" data-ebook="' + esc(r.id) + '"') + ' class="row" style="border:0;border-top:1px solid var(--u-hair);background:none;width:100%;text-align:left;cursor:pointer;color:inherit;font:inherit;font-size:14px;padding:8px 0"><span>' + k + '회차 · ' + r.date.replace(/-/g, '.') + (r.inst && r.inst.int ? ' <span class="sub">(이자 ' + W(r.inst.int) + ')</span>' : '') + '</span><span style="display:flex;gap:8px;align-items:center"><b>' + W(r.amount) + '</b><span class="tag" style="color:' + t[1] + ';background:var(--u-soft)">' + t[0] + '</span></span></' + (r._plan ? 'div' : 'button') + '>'; }).join('')
          + '<span class="sub">총 ' + W(o.total) + (o.int ? ' (할부 이자 약 ' + W(o.int) + ' 포함)' : '') + ' · 남은 ' + W(o.leftAmt) + '. 결제일이 지난 회차는 결제된 것으로 봅니다. 이자는 참고용 계산으로 실제 청구액과 다를 수 있습니다.</span>'
          + (function () { var fut = o.rows.filter(function (r) { return r.id && r.date > TODAY; }).length; return fut ? '<button type="button" class="lnk" data-iplater="' + esc(o.g) + '" style="display:flex;width:fit-content;margin-top:8px;min-height:40px">앞으로의 ' + fut + '회차는 결제일에 기록하기</button>' : ''; })()
          + '<button type="button" class="lnk" data-ipdel="' + esc(o.g) + '" data-ds-new="2026-11-20" style="display:flex;width:fit-content;margin-top:8px;color:var(--u-err);min-height:40px">이 할부 ' + o.rows.length + '회차 모두 삭제</button></details></div>'; }).join('') + '</div>';
  }
  /* 계획에 내 지출 불러오기(2026-11-20 대표 지시 「내 지출에서 불러올 수 있게 해서 이 내역과 연동」): 이미 가계부에 있는 지출을 골라 그 계획의 지출로 잇습니다.
     가계부에 한 번 더 기록하지 않으므로 이중으로 세지 않습니다. 계획 지출 줄의 note 에 'book:번호'(어느 가계부 줄인지), link_svc 'asset' */
  function planImp(pid) {
    var have = {}, haveG = {}; planItems(pid).forEach(function (i) { var m = /^book:(.+)$/.exec(i.note || ''); if (m) have[m[1]] = 1; var mg = /^inst:(.+)$/.exec(i.note || ''); if (mg) haveG[mg[1]] = 1; });
    /* 할부 구매는 한 줄로(2026-11-20 대표 「넘겼는데 지출 불러오기에 내역이 안 떠」): 결제일이 오지 않은 회차는 아직 가계부에 없으므로, 할부 묶음을 총액 · 산 날로 불러옵니다(note 'inst:묶음') */
    var IG = ipGroups(), gHtml = IG.map(function (o) { var on = haveG[o.g] || o.rows.some(function (r) { return r.id && have[r.id]; }), d0 = o.buy || (o.rows[0] && o.rows[0].date) || TODAY;
        return '<button type="button" class="li" data-pipick="g:' + esc(o.g) + '" data-q="' + esc((o.name + ' 할부').toLowerCase()) + '" aria-pressed="false"' + (on ? ' disabled' : '') + ' style="border:0;background:none;width:100%;text-align:left;cursor:pointer;color:inherit;font:inherit' + (on ? ';opacity:.55' : '') + '"><span class="bdg shck" aria-hidden="true" style="background:none;border:2px solid var(--u-hair2)"></span><span class="t"><b style="font-size:15px">' + esc(o.name) + '</b><span class="sub">' + esc(String(d0).replace(/-/g, '.')) + ' · ' + o.n + '개월 할부 · 총액' + (o.rows.some(function (r) { return r.id; }) ? '' : ' · 결제일 전') + (on ? ' · 이미 불러옴' : '') + '</span></span><b style="flex:none">' + W(o.total) + '</b></button>'; }).join('');
    var from = monthStart(YM, 5), rows = X.book.filter(function (r) { return r.kind === 'expense' && (r.date >= from || r.fromAsset) && r.date <= addDays(TODAY, 400); }).sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    S.pimp = { pid: pid, sel: {} };
    openSheet('<span class="grip"></span><div class="sh-h"><b>내 지출에서 불러오기</b>' + XB + '</div>'
      + '<span class="sub">이미 가계부에 기록한 지출을 골라 이 계획의 지출로 잇습니다. 가계부에 다시 기록하지 않으므로 두 번 세지 않습니다.</span>'
      + '<input id="piQ" type="search" placeholder="검색 — 메모 · 분류" aria-label="불러올 지출 검색" style="width:100%;min-height:46px;border-radius:14px;border:1px solid var(--u-hair2);padding:0 14px;background:var(--u-surf);color:var(--u-ink);font:inherit;font-size:16px">'
      + (gHtml ? '<div class="dayh"><b>할부로 산 것 <span>' + IG.length + '건</span></b><span class="sub">총액 한 줄로 불러옴</span></div><div class="list">' + gHtml + '</div><div class="dayh"><b>가계부의 지출</b></div>' : '')
      + '<div class="list">' + (rows.length ? rows.map(function (r) { var m0 = INST_TAG.exec(r.memo || ''), g0 = r.inst && r.inst.g ? r.inst.g : m0 ? 'm:' + (r.memo || '').replace(INST_TAG, '') + '|' + m0[2] + '|' + r.category : ''; var on = have[r.id] || (g0 && haveG[g0]);
          return '<button type="button" class="li" data-pipick="' + esc(r.id) + '" data-q="' + esc(((r.memo || '') + ' ' + (CATN[r.category] || '')).toLowerCase()) + '" aria-pressed="false"' + (on ? ' disabled' : '') + ' style="border:0;background:none;width:100%;text-align:left;cursor:pointer;color:inherit;font:inherit' + (on ? ';opacity:.55' : '') + '"><span class="bdg shck" aria-hidden="true" style="background:none;border:2px solid var(--u-hair2)"></span><span class="t"><b style="font-size:15px">' + esc(r.memo || CATN[r.category] || '지출') + '</b><span class="sub">' + r.date.replace(/-/g, '.') + ' · ' + esc(CATN[r.category] || '') + (on ? ' · 이미 불러옴' : '') + '</span></span><b style="flex:none">' + W(r.amount) + '</b></button>'; }).join('') : '<span class="sub">최근 6개월 지출 기록이 없습니다.</span>') + '</div>'
      + '<button type="button" class="btn" data-pigo="1" disabled>선택한 지출 불러오기</button>', true);
  }
  function planImpPaint() {
    var n = Object.keys(S.pimp.sel).length, b = document.querySelector('[data-pigo]'); if (b) { b.disabled = !n; b.textContent = n ? '고른 ' + n + '건 불러오기' : '선택한 지출 불러오기'; }
    [].forEach.call(document.querySelectorAll('[data-pipick]'), function (x) { var on = !!S.pimp.sel[x.getAttribute('data-pipick')], ck = x.querySelector('.shck'); x.setAttribute('aria-pressed', on);
      if (ck) { ck.style.cssText = on ? 'background:var(--u-ink);color:var(--u-on);display:grid;place-items:center' : 'background:none;border:2px solid var(--u-hair2)'; ck.innerHTML = on ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg>' : ''; } });
  }
  document.addEventListener('input', function (e) { if (e.target && e.target.id === 'piQ') { var q = (e.target.value || '').trim().toLowerCase(); [].forEach.call(document.querySelectorAll('[data-pipick]'), function (x) { x.hidden = !!q && x.getAttribute('data-q').indexOf(q) < 0; }); } }, true);
  /* 할부 한꺼번에 삭제(2026-11-20 대표 「ㅇㅇ」): 한 번 누르면 확인, 한 번 더 누르면 그 할부의 모든 회차(지난 회차 포함)를 삭제. 계획에 불러온 줄 · 가족 공간에 공유한 줄도 함께 따라감 */
  async function ipDel(btn) {
    var g = btn.getAttribute('data-ipdel'), o = ipGroups().filter(function (x) { return x.g === g; })[0]; if (!o || S.busy) return;
    if (btn.getAttribute('data-armed') !== '1') { btn.setAttribute('data-armed', '1'); btn.textContent = '한 번 더 누르면 ' + o.rows.length + '회차 모두 삭제'; setTimeout(function () { if (btn.isConnected) { btn.removeAttribute('data-armed'); btn.textContent = '이 할부 ' + o.rows.length + '회차 모두 삭제'; } }, 6000); return; }
    S.busy = true; btn.disabled = true;
    try {
      var ids = o.rows.filter(function (r) { return r.id; }).map(function (r) { return r.id; });
      if ((X.iplan || {})[g]) { var M0 = Object.assign({}, X.iplan); delete M0[g]; await syncOp('prefs', 'ledger-instplan', { map: M0 }); X.iplan = M0; }
      var tip0 = X.book.filter(function (r) { return ids.indexOf(r.id) >= 0; });
      if (ids.length) { await syncOps(ids.map(function (id) { return ['book', id, null, true]; })); trashPut('book', tip0, '할부 「' + o.name + '」'); }
      X.book = X.book.filter(function (r) { return ids.indexOf(r.id) < 0; });
      for (var i = 0; i < ids.length; i++) await shareFollow(ids[i], null, true);
      S.busy = false; closeSheet(); render(); toast('「' + o.name + '」 할부 ' + o.rows.length + '회차를 삭제했습니다');
    } catch (er) { S.busy = false; btn.disabled = false; toast((er && er.message) || '삭제하지 못했습니다'); }
  }
  async function planImpGo(btn) {
    var pid = S.pimp.pid, ids = Object.keys(S.pimp.sel); if (!ids.length || S.busy) return; S.busy = true; btn.disabled = true;
    try {
      var GG = {}; ipGroups().forEach(function (o) { GG[o.g] = o; });
      var base = planItems(pid).length, rows = ids.map(function (id, i) {
        if (id.indexOf('g:') === 0) { var o = GG[id.slice(2)]; if (!o) return null; return { proj_id: pid, type: 'cost', title: (o.name + ' (' + o.n + '개월 할부)').slice(0, 120), amount: Math.round(o.total), paid: true, due_on: o.buy || (o.rows[0] && o.rows[0].date) || TODAY, sort: base + i, link_svc: 'asset', note: ('inst:' + o.g).slice(0, 300) }; }
        var r = X.book.filter(function (x) { return x.id === id; })[0]; if (!r) return null;
        return { proj_id: pid, type: 'cost', title: String(r.memo || CATN[r.category] || '지출').slice(0, 120), amount: Math.round(+r.amount || 0), paid: true, due_on: r.date, sort: base + i, link_svc: 'asset', note: 'book:' + r.id }; }).filter(Boolean);
      var ri = await sb.from('ds_proj_items').insert(rows).select(); if (ri.error) throw ri.error; (ri.data || []).forEach(function (x) { X.items.push(x); });
      S.busy = false; closeSheet(); render(); toast(rows.length + '건을 이 계획의 지출로 불러왔습니다');
    } catch (er) { S.busy = false; btn.disabled = false; toast(/row-level|permission|42501/.test((er && er.message) || '') ? '이 계획에 지출을 더할 권한이 없습니다' : '불러오지 못했습니다'); }
  }
