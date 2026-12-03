  /* ---------- 나눠 갚기 · 나눠 받기(2026-11-20 대표 지시 「몇 개월에 나눠 갚을 수 있으니 회차마다 갚았는지 트래킹 · 매월 며칠에 줘야 하는지」) ----------
     · 계획은 빌린(빌려준) 기록 한 줄에 붙입니다: 몇 회 · 매달 며칠 · 첫 회차 달. 내 계정 동기화 칸 prefs/ledger-loanplan 에만 저장(서버 표 · SQL 바꿈 없음).
     · 회차마다 갚았는지는 따로 체크하지 않고, 그 사람에게 실제로 남긴 「갚음 · 돌려받음」 기록의 합계로 앞 회차부터 채워 셉니다 — 미리 갚거나 한 번에 갚아도 맞게 셈.
     · 회차 금액은 원 단위로 나누고, 남는 금액은 마지막 회차에 더합니다. 이자는 넣지 않습니다(필요하면 금액에 포함해 입력). */
  var LOANG = ['빌린 돈', '빌려준 돈', '대신 낸 돈'];
  function lpDir(g) { return g === '빌린 돈' ? 'in' : 'out'; }
  function lpSched(r, p) {
    var A = Math.round(+r.amount || 0), n = Math.max(1, Math.min(120, Math.round(+p.n || 0))), base = Math.floor(A / n), fy = +String(p.first).slice(0, 4), fm = +String(p.first).slice(5, 7), out = [];
    for (var k = 0; k < n; k++) { var d0 = new Date(fy, fm - 1 + k, 1), dim = new Date(d0.getFullYear(), d0.getMonth() + 1, 0).getDate(); out.push({ k: k + 1, n: n, d: dk(d0).slice(0, 8) + pad(Math.min(Math.max(1, +p.day || 1), dim)), amt: k === n - 1 ? A - base * (n - 1) : base, rid: r.id }); }
    return out;
  }
  function lpPerson(g, person) {
    var L = X.lplan || {}, ps = X.env.filter(function (r) { return !r._sh && L[r.id] && gType(r) === g && r.person === person && r.direction === lpDir(g); }); if (!ps.length) return null;
    var inst = []; ps.forEach(function (r) { inst = inst.concat(lpSched(r, L[r.id])); }); inst.sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : 0; });
    var paid = X.env.filter(function (r) { return gType(r) === g && r.person === person && r.direction !== lpDir(g); }).reduce(function (s0, r) { return s0 + (+r.amount || 0); }, 0), cum = 0, doneN = 0;
    inst.forEach(function (i) { cum += i.amt; i.st = cum <= paid ? 'done' : i.d < TODAY ? 'late' : i.d.slice(0, 7) === TODAY.slice(0, 7) ? 'now' : 'next'; if (i.st === 'done') doneN++; });
    return { inst: inst, doneN: doneN, next: inst.filter(function (i) { return i.st !== 'done'; })[0] || null, late: inst.filter(function (i) { return i.st === 'late'; }) };
  }
  function lpFields(g, dir, r) {
    if (OFF.lp) return '';   /* 나눠 갚기 걷어냄(2026-11-28) — 상자가 없으면 lpSave 는 계획을 건드리지 않음 */
    if (LOANG.indexOf(g) < 0) return '';
    var p = (r && (X.lplan || {})[r.id]) || null, nm = new Date(NOW.getFullYear(), NOW.getMonth() + 1, 1), give = g === '빌린 돈' ? '갚기' : '받기';
    return '<div id="lpBox" class="card" style="gap:10px" data-ds-new="2026-11-20"' + (dir === lpDir(g) ? '' : ' hidden') + '>'
      + '<label class="ck"><input type="checkbox" id="lpOn"' + (p ? ' checked' : '') + '> 몇 달에 나눠서 ' + give + '</label>'
      + '<div id="lpF" style="display:flex;flex-direction:column;gap:10px"' + (p ? '' : ' hidden') + '><div class="grid2">'
      + F('lpN', '몇 회(개월)', '<input id="lpN" type="text" inputmode="numeric" autocomplete="off" placeholder="예: 8" value="' + (p ? p.n : '') + '">')
      + F('lpDay', '매달 며칠', '<input id="lpDay" type="text" inputmode="numeric" autocomplete="off" placeholder="1~31" value="' + (p ? p.day : '') + '">') + '</div>'
      + F('lpFirst', '첫 회차 달', '<input id="lpFirst" type="month" value="' + esc(p ? p.first : dk(nm).slice(0, 7)) + '">')
      + '<span id="lpPrev" class="sub"></span></div></div>';
  }
  function lpPreview() {
    var box = $('lpBox'), pv = $('lpPrev'); if (!box || !pv) return;
    var f = $('lpF'); if (f) f.hidden = !($('lpOn') && $('lpOn').checked);
    var A = +String(val('fAmt') || '').replace(/[^0-9]/g, '') || 0, n = Math.round(+String(val('lpN') || '').replace(/[^0-9]/g, '') || 0), dy = Math.round(+String(val('lpDay') || '').replace(/[^0-9]/g, '') || 0), fi = val('lpFirst');
    if (!A || n < 2 || n > 120 || dy < 1 || dy > 31 || !/^\d{4}-\d{2}$/.test(fi || '')) { pv.textContent = '금액 · 몇 회 · 매달 며칠을 입력하면 회차마다 얼마인지 보여 드립니다. (2~120회)'; return; }
    var sc = lpSched({ amount: A }, { n: n, day: dy, first: fi }), base = sc[0].amt, last = sc[sc.length - 1];
    pv.textContent = '매달 ' + dy + '일 ' + W(base) + '씩 ' + n + '회' + (last.amt !== base ? ' (마지막 회차 ' + W(last.amt) + ')' : '') + ' · 마지막 ' + last.d.slice(0, 4) + '년 ' + (+last.d.slice(5, 7)) + '월 ' + (+last.d.slice(8, 10)) + '일';
  }
  function lpToggle() { var box = $('lpBox'); if (!box) return; box.hidden = val('fDir') !== lpDir(val('fType')); lpPreview(); }
  /* 저장: 이용자가 이 창에서 직접 켜고 입력한 값만. 끄면 그 기록의 계획만 지웁니다(돈 기록은 그대로) */
  async function lpSave(id) {
    var box = $('lpBox'); if (!box || !id) return '';
    var L = X.lplan || {}, on = !box.hidden && $('lpOn') && $('lpOn').checked;
    if (!on) { if (!L[id]) return ''; delete L[id]; X.lplan = L; await syncOp('prefs', 'ledger-loanplan', { map: L }); return '나눠 갚기 계획을 삭제했습니다'; }
    var n = Math.round(+String(val('lpN') || '').replace(/[^0-9]/g, '') || 0), dy = Math.round(+String(val('lpDay') || '').replace(/[^0-9]/g, '') || 0), fi = val('lpFirst');
    if (n < 2 || n > 120) throw new Error('나눠 갚는 횟수는 2~120회로 입력해 주시길 바랍니다');
    if (dy < 1 || dy > 31) throw new Error('매달 며칠은 1~31로 입력해 주시길 바랍니다');
    if (!/^\d{4}-\d{2}$/.test(fi || '')) throw new Error('첫 회차 달을 선택해 주시길 바랍니다');
    L[id] = { n: n, day: dy, first: fi }; X.lplan = L; await syncOp('prefs', 'ledger-loanplan', { map: L }); return '';
  }
  document.addEventListener('input', function (e) { var t = e.target; if (t && /^(fAmt|lpN|lpDay|lpFirst)$/.test(t.id) && $('lpBox')) lpPreview(); }, true);
  document.addEventListener('change', function (e) { var t = e.target; if (t && /^(lpOn|lpFirst)$/.test(t.id)) lpPreview(); }, true);
  function lpCard(x) {
    if (OFF.lp) return '';
    var P = lpPerson(x.g, x.p); if (!P) return '';
    var give = x.g === '빌린 돈', tagC = { done: ['완료', 'var(--u-ok)'], late: ['지남', 'var(--u-err)'], now: ['이번 달', 'var(--u-acc)'], next: ['예정', 'var(--u-mid)'] };
    var nx = P.next, head = nx ? (P.late.length ? '<b class="neg">지난 회차 ' + P.late.length + '건 · ' + W(P.late.reduce(function (s0, i) { return s0 + i.amt; }, 0)) + '</b>' : '다음 ' + (+nx.d.slice(5, 7)) + '/' + (+nx.d.slice(8, 10)) + ' · <b>' + W(nx.amt) + '</b> · ' + (dayDiff(nx.d) === 0 ? '오늘' : 'D-' + dayDiff(nx.d))) : '<b class="pos">모든 회차를 ' + (give ? '갚았습니다' : '받았습니다') + '</b>';
    return '<div class="lpc"><div class="row" style="font-size:14px"><span>나눠 ' + (give ? '갚기' : '받기') + ' <b>' + P.doneN + '/' + P.inst.length + '회</b></span><span>' + head + '</span></div>'
      + '<div class="lpdots" aria-hidden="true">' + P.inst.map(function (i) { return '<i style="background:' + (i.st === 'done' ? 'var(--u-ok)' : i.st === 'late' ? 'var(--u-err)' : 'var(--u-hair2)') + '"></i>'; }).join('') + '</div>'
      + '<details class="lpd"><summary>회차 전체 보기</summary>' + P.inst.map(function (i) { var t = tagC[i.st]; return '<div class="row" style="font-size:14px;border-top:1px solid var(--u-hair);padding:8px 0"><span>' + i.k + '회차 · ' + i.d.slice(0, 4) + '.' + (+i.d.slice(5, 7)) + '.' + (+i.d.slice(8, 10)) + '</span><span style="display:flex;gap:8px;align-items:center"><b>' + W(i.amt) + '</b><span class="tag" style="color:' + t[1] + ';background:var(--u-soft)">' + t[0] + '</span></span></div>'; }).join('')
      + '<span class="sub">회차는 「' + (give ? '갚음' : '돌려받음') + '」 기록의 합계로 앞에서부터 채워 셉니다. 한 번에 여러 회차를 ' + (give ? '갚아도' : '받아도') + ' 됩니다.</span></details></div>';
  }
  function giveBalance() {
    var per = {}, owe = 0, get = 0;
    X.env.forEach(function (r) { var g = gType(r); if (['빌린 돈', '빌려준 돈', '대신 낸 돈'].indexOf(g) < 0) return; var k = g + '|' + r.person; per[k] = per[k] || { g: g, p: r.person, inn: 0, out: 0 }; per[k][r.direction === 'in' ? 'inn' : 'out'] += +r.amount; });
    var list = Object.keys(per).map(function (k) { var x = per[k]; x.left = x.g === '빌린 돈' ? x.inn - x.out : x.out - x.inn; if (x.left > 0) { if (x.g === '빌린 돈') owe += x.left; else get += x.left; } return x; });
    return { list: list, owe: owe, get: get };
  }
  /* 주고받은 돈 — 종류 · 행사로 묶어 보기(2026-11-28 대표 「돌잔치 · 결혼 · 장례 · 생일 등 상위 카테고리로 — 결혼 내역만 해도 너무 많아서」): 기록은 그대로, 보이는 묶음만 */
  function giveKinds(rows) {
    var by = {}, ord = [];
    rows.forEach(function (r) { var g = gType(r), k = g === '경조사' ? 'k:' + (r.kind || 'etc') + (r.kind === 'etc' && r.kind_label ? ':' + r.kind_label : '') : 'g:' + g, nm = g === '경조사' ? eKindName(r) : g;
      if (!by[k]) { by[k] = { k: k, nm: nm, n: 0, i: 0, o: 0, ni: 0, no: 0, last: '' }; ord.push(k); }
      var x = by[k]; x.n++; if (r.direction === 'in') { x.i += +r.amount || 0; x.ni++; } else { x.o += +r.amount || 0; x.no++; } if ((r.event_date || '') > x.last) x.last = r.event_date || ''; });
    return ord.map(function (k) { return by[k]; }).sort(function (a, b) { return b.n - a.n || (a.last < b.last ? 1 : -1); });
  }
  function giveKindCards(rows) {
    var K = giveKinds(rows); if (!K.length) return '';
    var KC = { '결혼': 'var(--u-acc)', '장례': 'var(--u-ink)', '돌잔치·출산': 'var(--s-give)', '생신·환갑': 'var(--s-store)', '빌린 돈': 'var(--s-fam)', '빌려준 돈': 'var(--s-fam)' };
    return '<div class="row" style="margin:6px 2px -2px"><b style="font-size:15px">종류별</b><span class="sub">' + K.length + '가지</span></div><div class="grid2 gv-kinds">' + K.map(function (x) {
      return '<button type="button" class="card" data-gkind="' + esc(x.k) + '" style="gap:3px;text-align:left;cursor:pointer;border-top:4px solid ' + (KC[x.nm] || 'var(--s-give)') + ';font:inherit;color:inherit">'
        + '<span class="row" style="gap:6px"><b style="font-size:15.5px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(x.nm) + '</b><span class="sub" style="margin:0;flex:none">' + x.n + '건 ›</span></span>'
        + '<b style="font-size:17px">' + W(x.o + x.i) + '</b><span class="sub" style="margin:0">' + [x.no ? '보냄 ' + x.no : '', x.ni ? '받음 ' + x.ni : ''].filter(Boolean).join(' · ') + '</span></button>';
    }).join('') + '</div>';
  }
  function vGiveKind() {
    var all = X.env.filter(function (r) { var g = gType(r), k = g === '경조사' ? 'k:' + (r.kind || 'etc') + (r.kind === 'etc' && r.kind_label ? ':' + r.kind_label : '') : 'g:' + g; return k === S.gKind; });
    var nm = all[0] ? (gType(all[0]) === '경조사' ? eKindName(all[0]) : gType(all[0])) : '주고받은 돈', q = String(S.gQ || '').trim();
    var rows = all.filter(function (r) { return !q || String(r.person || '').indexOf(q) >= 0 || String(r.memo || '').indexOf(q) >= 0; }).sort(function (x, y) { return x.event_date < y.event_date ? 1 : x.event_date > y.event_date ? -1 : 0; });
    var o = 0, i = 0; all.forEach(function (r) { if (r.direction === 'in') i += +r.amount || 0; else o += +r.amount || 0; });
    var yrs = [], byY = {}; rows.forEach(function (r) { var y = String(r.event_date || '').slice(0, 4) || '날짜 없음'; if (!byY[y]) { byY[y] = []; yrs.push(y); } byY[y].push(r); });
    return '<div class="row" style="margin:4px 0 2px"><button type="button" class="btn ghost" data-gkback="1" style="width:auto;padding:0 14px;min-height:36px">‹ 주고받은 돈</button><button type="button" class="lnk" data-addgive="1">+ 기록</button></div>'
      + '<div class="row" style="align-items:flex-end"><b style="font-size:22px">' + esc(nm) + '</b><span class="sub" style="margin:0">' + inOut(o, i) + '</span></div>'
      + '<input id="fGq" type="search" value="' + esc(S.gQ || '') + '" placeholder="이름으로 찾기 · 예: 친구" aria-label="이름으로 찾기" style="width:100%;box-sizing:border-box;font:inherit;font-size:15px;padding:12px 14px;border-radius:14px;border:1px solid var(--u-hair2);background:var(--u-surf)">'
      + (rows.length ? yrs.map(function (y, yi) { var rs = byY[y], so = 0, si = 0; rs.forEach(function (r) { if (r.direction === 'in') si += +r.amount || 0; else so += +r.amount || 0; });
          var open = yi === 0 || q || S.gYear === y;
          return '<div class="dayh"><b>' + (y === '날짜 없음' ? esc(y) + '</b>' : esc(y) + '년</b>') + '<span class="sub">' + rs.length + '건 · ' + inOut(so, si) + '</span></div>' + (open ? '<div class="list">' + rs.map(function (r) { return giveRowBtn(r); }).join('') + '</div>' : '<button type="button" class="card" data-gyear="' + esc(y) + '" style="font:inherit;color:inherit;cursor:pointer;flex-direction:row;justify-content:space-between"><span class="sub" style="margin:0">' + rs.length + '건</span><b style="font-size:13.5px">펼치기 ⌄</b></button>'); }).join('')
        + '<span class="sub">줄을 누르면 수정 · 삭제할 수 있습니다.</span>'
        : empty(q ? '찾는 이름이 없습니다' : '기록이 없습니다', ''));
  }
  function vGive() {
    if (S.gKind) return vGiveKind();
    var types = ['전체'].concat(GTYPES), b = giveBalance();
    var rows = X.env.filter(function (r) { return S.giveType === '전체' || gType(r) === S.giveType; }).slice(0, 60);
    var loans = b.list.filter(function (x) { return x.left > 0 && (S.giveType === '전체' || S.giveType === x.g); });
    var rq = (X.greq || []).map(function (q) { var g = q.kind === 'etc' && q.kind_label ? q.kind_label : '경조사', dn = (DIRN[g] || DIRN['경조사'])[q.direction === 'in' ? 0 : 1];
      return '<div class="card hl" style="gap:8px" data-ds-new="2026-11-19"><span class="sub"><b style="color:var(--u-acc)">연결된 계정</b> · ' + esc(q.owner_name) + ' 님이 기록했습니다</span><b style="font-size:16px">' + esc(g) + ' · ' + esc(dn) + ' ' + W(q.amount) + '</b>' + (function () { var mg = { '빌린 돈': '빌려준 돈', '빌려준 돈': '빌린 돈', '대신 낸 돈': '빌린 돈' }[g] || g, md = (DIRN[mg] || DIRN['경조사'])[q.direction === 'in' ? 1 : 0]; return '<span class="sub">내 쪽 기록 · <b style="color:var(--u-ink)">' + esc(mg) + ' · ' + esc(md) + '</b></span>'; })() + '<span class="sub">' + esc(q.event_date || '') + (q.memo ? ' · ' + esc(q.memo) : '') + ' · 내 주고받은 돈에도 추가하시겠습니까? 추가하면 보기 전용이며, 수정 · 삭제는 기록한 분만 합니다.</span><div class="grid2"><button type="button" class="btn ghost" data-greq="' + esc(q.id) + '" data-ok="0">거절</button><button type="button" class="btn" data-greq="' + esc(q.id) + '" data-ok="1">추가</button></div></div>'; }).join('');
    return head('주고받은 돈', '<button type="button" class="lnk" data-addgive="1">+ 기록</button>')
      + rq + '<div class="chips">' + types.map(function (t) { return '<button type="button" data-gt="' + t + '"' + (t === S.giveType ? ' class="on"' : '') + '>' + t + '</button>'; }).join('') + '</div>'
      + '<div class="grid2"><div class="card" style="gap:2px"><span class="sub">받을 돈</span><b class="mid pos" style="font-size:21px">' + W(b.get) + '</b><span class="sub">빌려준 돈 · 대신 낸 돈</span></div><div class="card" style="gap:2px"><span class="sub">갚을 돈</span><b class="mid neg" style="font-size:21px">' + W(b.owe) + '</b><span class="sub">빌린 돈</span></div></div>'
      + loans.map(function (x) { var whole = x.g === '빌린 돈' ? x.inn : x.out, done = whole - x.left, p = PCT(done, whole);
        return '<div class="card hl"><div class="row" style="justify-content:flex-start"><span class="tag" style="color:' + GCOL[x.g] + ';background:var(--u-soft)">' + x.g + '</span><b class="mid">' + esc(x.p) + '</b></div>'
          + '<div class="row" style="font-size:14px"><span>' + (x.g === '빌린 돈' ? '빌린 돈' : '준 돈') + ' <b>' + W(whole) + '</b></span><span>' + (x.g === '빌린 돈' ? '상환액' : '돌려받은 돈') + ' <b>' + W(done) + '</b></span></div>'
          + '<div class="bar" style="height:12px" role="img" aria-label="' + p + '퍼센트 정리됨"><i style="width:' + p + '%;background:var(--u-ink)"></i></div>'
          + lpCard(x) + '<div class="row" style="font-size:13.5px"><span>잔액 <b class="' + (x.g === '빌린 돈' ? 'neg' : 'pos') + '">' + W(x.left) + '</b></span><button type="button" class="lnk" data-addgive="' + esc(x.g) + '" data-person="' + esc(x.p) + '" data-setdir="' + (x.g === '빌린 돈' ? 'out' : 'in') + '"' + (function () { var P = lpPerson(x.g, x.p); return P && P.next ? ' data-amt="' + Math.min(P.next.amt, x.left) + '"' : ''; })() + '>' + (x.g === '빌린 돈' ? '상환 기록' : '받은 돈 기록') + '</button></div></div>'; }).join('')
      + (rows.length && (S.giveType === '전체' || S.giveType === '경조사') ? giveSplit(rows) + giveKindCards(X.env.filter(function (r) { return S.giveType === '전체' || gType(r) === S.giveType; })) + '<div class="row" style="margin:10px 2px -2px"><b style="font-size:15px">최근 기록</b></div>' + dayGroups(rows.slice().sort(function (x, y) { return x.event_date < y.event_date ? 1 : x.event_date > y.event_date ? -1 : 0; }).slice(0, 8), 'event_date', giveRowBtn, giveSum)
        : rows.length ? giveSplit(rows) + dayGroups(rows.slice().sort(function (x, y) { return x.event_date < y.event_date ? 1 : x.event_date > y.event_date ? -1 : 0; }), 'event_date', giveRowBtn, giveSum) + '<span class="sub">줄을 누르면 수정 · 삭제할 수 있습니다.</span>'
        : empty('이 종류의 기록이 없습니다', '오른쪽 위 「+ 기록」으로 남길 수 있습니다.'))
      + '<div class="note"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex:none;margin-top:1px"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg><span>빌린 돈 기록은 참고용이며 법적 증빙이 아닙니다.</span></div>'
      + errNote(['env']);
  }
  /* 장보기 · 할 일 목록 화면(2026-11-27): 위에서 바로 더하기(쉼표로 여러 개) → 남은 것 → 다 한 것(접힘). 장보기는 「장 본 금액 기록」으로 계획 지출(가계부에도 남길 수 있음) */
  function vList(p, lk) {
    var its = planItems(p.id).filter(function (i) { return i.type === 'task'; }).sort(function (a, b) { return (a.sort || 0) - (b.sort || 0) || (String(a.created_at) < String(b.created_at) ? -1 : 1); });
    var left = its.filter(function (i) { return !i.done; }), dn = its.filter(function (i) { return i.done; }).sort(function (a, b) { return String(b.done_at || '') < String(a.done_at || '') ? -1 : 1; });
    var PM = (S.PMEM || {})[p.id], viewOnly = PM && PM.me === 'view', shop = lk === 'shop';
    var pnw = function (x, h) { return noteWrap(noteBtn('proj', null, p.id, x.id, x.title), h); };
    var rowOf = function (x) { return pnw(x, '<div class="li"><button type="button" class="ckb" data-task="' + x.id + '" aria-pressed="' + !!x.done + '" aria-label="' + esc(x.title) + (x.done ? ' 완료 취소' : ' 완료') + '"' + (viewOnly ? ' disabled' : '') + '><span style="width:26px;height:26px;border-radius:50%;flex:none;' + (x.done ? 'background:var(--s-plan);display:flex;align-items:center;justify-content:center' : 'border:2px solid var(--u-hair2)') + '">' + (x.done ? '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5L20 7"/></svg>' : '') + '</span></button>'
      + '<button type="button" class="tb" data-eitem="' + x.id + '" aria-label="' + esc(x.title) + ' 수정 · 삭제"><span class="t"><span style="font-size:16px' + (x.done ? ';text-decoration:line-through;color:var(--u-mid)' : '') + '">' + esc(x.title) + '</span></span><span class="more" aria-hidden="true">⋯</span></button></div>'); };
    var spent = planSpent(p.id);
    return head(p.title)
      + '<div class="card"><div style="display:flex;align-items:center;gap:16px">' + ring(PCT(dn.length, its.length), 84, 'var(--s-plan)', (shop ? '살 것 ' : '할 일 ') + its.length + '개 중 ' + dn.length + '개 완료', String(left.length), shop ? '남은 것' : '남은 일')
      + '<div style="display:flex;flex-direction:column;gap:6px;min-width:0;flex:1"><span class="chip" style="align-self:flex-start;color:var(--s-plan);background:var(--s-plan-soft)">' + (shop ? '장보기 목록' : '할 일 목록') + '</span><span class="sub" style="margin:0">' + (shop ? '산 것 ' : '마친 것 ') + dn.length + '개' + (shop && spent ? ' · 장 본 금액 ' + W(spent) : '') + '</span></div></div></div>'
      + pmemBox(p)
      + (viewOnly ? '' : '<div class="card" data-ds-new="2026-11-27"><div class="row" style="gap:8px;align-items:stretch"><input id="fQuick" type="text" maxlength="400" enterkeyhint="done" autocomplete="off" aria-label="' + (shop ? '살 것 추가' : '할 일 추가') + '" placeholder="' + (shop ? '예: 우유, 계란, 휴지' : '예: 분리수거, 화분 물 주기') + '" style="flex:1;min-width:0;min-height:50px;border-radius:14px;border:1.5px solid var(--u-hair2);background:var(--u-surf);color:var(--u-ink);font:inherit;font-size:16px;padding:0 14px"><button type="button" class="btn" data-qadd="' + p.id + '" style="flex:none;width:auto;padding:0 18px;background:var(--s-plan);color:var(--u-on)">추가</button></div><span class="sub" style="margin:0">쉼표로 나누면 여러 개를 한 번에 추가합니다.</span></div>')
      + (left.length ? '<div class="list">' + left.map(rowOf).join('') + '</div>' : '<div class="card"><span class="sub" style="margin:0">' + (its.length ? (shop ? '다 샀습니다.' : '다 마쳤습니다.') : (shop ? '살 것을 위 칸에 입력해 보시길 바랍니다.' : '할 일을 위 칸에 입력해 보시길 바랍니다.')) + '</span></div>')
      + (dn.length ? '<div class="card" style="gap:6px"><button type="button" class="row lnk" data-ldone="' + p.id + '" aria-expanded="' + (S.ldone === p.id) + '" style="width:100%;justify-content:space-between;color:var(--u-ink)"><b style="font-size:15px">' + (shop ? '산 것 ' : '마친 것 ') + dn.length + '개</b><span class="sub" style="margin:0">' + (S.ldone === p.id ? '접기' : '펼치기') + '</span></button>' + (S.ldone === p.id ? '<div class="list">' + dn.map(rowOf).join('') + '</div><span class="sub" style="margin:0">동그라미를 다시 누르면 남은 목록으로 돌아갑니다.</span>' : '') + '</div>' : '')
      + (shop && !viewOnly ? '<button type="button" class="btn ghost" data-plancost="' + p.id + '">장 본 금액 기록</button>' : '')
      + (viewOnly ? '<span class="sub" style="text-align:center">보기 전용 목록입니다. 댓글은 남길 수 있습니다.</span>' : '')
      + (p.user_id === UID ? '<div class="row" style="justify-content:center;gap:16px"><button type="button" class="lnk" data-eplan="' + p.id + '">이름 수정</button><button type="button" class="lnk" data-delplan="' + p.id + '" style="color:var(--u-err)">목록 삭제</button></div>' : '<span class="sub" style="text-align:center">함께 쓰는 목록입니다. 목록 이름은 만든 사람만 고칠 수 있습니다.</span>');
  }
  function vPlan() {
    var p = X.proj.filter(function (x) { return x.id === S.plan; })[0];
    if (!p) return head('계획') + empty('계획을 찾지 못했습니다', '');
    var lk = listKind(p.id); if (lk) return vList(p, lk);
    var its = planItems(p.id), tasks = its.filter(function (i) { return i.type === 'task'; }), costs = its.filter(function (i) { return i.type === 'cost'; });
    var dn = tasks.filter(function (i) { return i.done; }).length, spent = planSpent(p.id), sp = planSpace(p), dd = p.due_on ? dayDiff(p.due_on) : null;
    var pnw = function (x, h) { return noteWrap(noteBtn('proj', null, p.id, x.id, x.title), h); }, PM = (S.PMEM || {})[p.id], viewOnly = PM && PM.me === 'view';
    /* 2026-11-22 대표 「합산이 이상해」: 막대 · 범례를 합계(planSpent)와 같은 항목으로 — 결제한 지출 + 지출로 이어진 할 일, 큰 금액부터 5개 + 「그 밖」 */
    var spentIts = planItems(p.id).filter(function (i) { return +i.amount > 0 && ((i.type === 'cost' && i.paid) || (i.type === 'task' && /^(book|biz):/.test(i.note || ''))); }).sort(function (a, b) { return (+b.amount || 0) - (+a.amount || 0); });
    var PCOL = ['var(--s-plan)', 'var(--s-plan-2)', 'var(--s-give)', 'var(--s-me)', 'var(--s-fam)'];
    var parts = spentIts.slice(0, 5).map(function (c, i) { return [c.title, +c.amount, PCOL[i]]; }), prest = spentIts.slice(5).reduce(function (t, c) { return t + (+c.amount || 0); }, 0); if (prest) parts.push(['기타', prest, 'var(--u-mid2)']);
    return head(p.title)
      + '<div class="card"><div style="display:flex;align-items:center;gap:16px">' + ring(PCT(dn, tasks.length), 96, 'var(--s-plan)', '할 일 ' + tasks.length + '개 중 ' + dn + '개 완료', dn + '/' + tasks.length, '할 일')
      + '<div style="display:flex;flex-direction:column;gap:6px;min-width:0;flex:1">' + (dd != null ? '<span class="chip" style="align-self:flex-start;color:var(--s-plan);background:var(--s-plan-soft)">' + (dd >= 0 ? 'D-' + dd : '목표일 경과') + ' · ' + esc(p.due_on) + '</span>' : '') + (function () { /* 공간을 이미 정했으면 그 공간만(2026-11-22 대표 지적 「가족 공간 A의 이사 준비인데 다른 애들이 꼭 필요할까」) — 고를 때만 모두 보임 */
          var cur = planSpaceId(p), cs = spById(cur), set = !!PSPACE[p.id] || spaces().length < 2;
          if (set && S.pspEdit !== p.id && cs) return '<span style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><span class="chip" style="color:var(--u-ink);background:var(--u-soft)"><i aria-hidden="true" style="display:inline-block;width:8px;height:8px;border-radius:50%;background:' + SP[cs.kind].c + ';margin-right:6px"></i>' + esc(cs.name) + ' 공간의 계획</span>' + (spaces().length > 1 ? '<button type="button" class="lnk" data-pspedit="1" style="min-height:36px">바꾸기</button>' : '') + '</span>';
          return '<span class="sub">어느 공간의 계획입니까?</span><span class="seg3">' + spaces().map(function (x) { var k = x.kind; return '<button type="button" data-pspace="' + esc(x.id) + '"' + (cur === x.id ? ' class="on"' : '') + ' style="--c:' + SP[k].c + ';--cs:' + SP[k].s + '">' + esc(x.name) + '</button>'; }).join('') + '</span>';
        })() + '</div></div></div>'
      + pmemBox(p)
      + '<div class="card"><div class="row"><b style="font-size:15px">' + (p.budget ? '예산' : '지출') + '</b><span style="font-size:14px"><b>' + W(spent) + '</b>' + (p.budget ? ' / ' + W(p.budget) : '') + '</span></div>' + (parts.length ? stack(parts, Math.max(+p.budget || 0, spent)) + legend(parts) : '<span class="sub">아직 지출이 없습니다.</span>')
      + (p.budget ? '<div class="row" style="font-size:13.5px"><span class="sub">예산의 ' + Math.round(spent / p.budget * 100) + '%</span><b class="' + (spent > p.budget ? 'neg' : 'sub') + '">' + (spent > p.budget ? W(spent - p.budget) + ' 넘음' : W(p.budget - spent) + ' 남음') + '</b></div>' : '') + '</div>'
      + giveCard(p)
      /* 할 일과 지출을 한 목록으로(2026-11-19 대표 지적 「같이 쌓여야 하는 거 아니야?」): 날짜순으로 섞어 보이고, 할 일은 동그라미로 완료, 지출은 ₩ 동그라미 */
      + (tasks.length + costs.length ? '<div class="list">' + tasks.concat(costs).slice().sort(function (a, b) { var da = a.due_on || String(a.created_at || '').slice(0, 10) || '9999', db = b.due_on || String(b.created_at || '').slice(0, 10) || '9999'; return (a.type === 'task' && a.done ? 1 : 0) - (b.type === 'task' && b.done ? 1 : 0) || (da < db ? -1 : da > db ? 1 : 0); }).map(function (x) {
        if (x.type === 'cost') return pnw(x, '<div class="li"><span class="ckb" aria-hidden="true" style="cursor:default"><span style="width:22px;height:22px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:800;' + (x.paid ? 'background:var(--s-plan);color:var(--u-on)' : 'border:2px dashed var(--s-plan);color:var(--s-plan)') + '">₩</span></span>'
          + '<button type="button" class="tb" data-eitem="' + x.id + '" aria-label="' + esc(x.title) + ' 수정 · 삭제"><span class="t"><span style="font-size:15.5px">' + esc(x.title) + '</span><span class="sub" style="font-weight:700">' + W(x.amount) + ' · ' + (x.paid ? '지출' : '결제 예정') + (/^(book|inst|biz):/.test(x.note || '') ? ' · 지출과 연결됨' : '') + '</span></span>' + (x.due_on ? '<span class="chip" style="background:var(--u-hair);color:var(--u-ink2)">' + dLabel(x.due_on) + '</span>' : '') + '<span class="more" aria-hidden="true">⋯</span></button></div>');
        return pnw(x, '<div class="li"><button type="button" class="ckb" data-task="' + x.id + '" aria-pressed="' + !!x.done + '" aria-label="' + esc(x.title) + (x.done ? ' 완료 취소' : ' 완료') + '"><span style="width:22px;height:22px;border-radius:50%;flex:none;' + (x.done ? 'background:var(--s-plan);display:flex;align-items:center;justify-content:center' : 'border:2px solid var(--u-hair2)') + '">' + (x.done ? '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>' : '') + '</span></button>'
          + '<button type="button" class="tb" data-eitem="' + x.id + '" aria-label="' + esc(x.title) + ' 수정 · 삭제"><span class="t"><span style="font-size:15.5px' + (x.done ? ';text-decoration:line-through;color:var(--u-mid)' : '') + '">' + esc(x.title) + '</span>' + (x.amount ? '<span class="sub" style="font-weight:700">' + (/^(book|biz):/.test(x.note || '') ? W(x.amount) + ' · 지출과 연결됨' : '예상 ' + W(x.amount)) + '</span>' : '') + '</span>' + (x.due_on ? '<span class="chip" style="background:var(--u-hair);color:var(--u-ink2)">' + dLabel(x.due_on) + '</span>' : '') + '<span class="more" aria-hidden="true">⋯</span></button></div>');
      }).join('') + '</div><span class="sub">할 일은 동그라미를 누르면 완료, ₩ 표시는 지출입니다. 글자를 누르면 수정 · 삭제입니다. 할 일의 금액은 「예상」이라 지출 합계에 들어가지 않으며, 「지출에도 기록하기」로 남긴 것만 들어갑니다.</span>' : '<span class="sub">할 일이 없습니다. 아래 「+ 할 일」로 더할 수 있습니다.</span>')
      + (viewOnly ? '<span class="sub" style="text-align:center">보기 전용 계획입니다. 댓글은 남길 수 있습니다.</span>' : '<div class="grid2"><button type="button" class="btn ghost" data-planimp="' + p.id + '" data-ds-new="2026-11-20">내 지출에서 불러오기</button><button type="button" class="btn" style="background:var(--s-plan);color:var(--u-on)" data-plancost="' + p.id + '">계획 지출 기록</button></div>')
      + (viewOnly ? '' : '<div class="row" style="justify-content:center;gap:16px"><button type="button" class="lnk" data-newtask="' + p.id + '">+ 할 일</button>' + (p.user_id === UID ? '<button type="button" class="lnk" data-eplan="' + p.id + '">계획 수정</button>' : '') + (p.user_id === UID ? '<button type="button" class="lnk" data-delplan="' + p.id + '" data-ds-new="2026-11-20" style="color:var(--u-err)">계획 삭제</button>' : '') + '</div>')
      + (p.user_id === UID ? '' : '<span class="sub" style="text-align:center">함께 쓰는 계획입니다. 계획 이름 · 목표일 · 예산은 만든 사람만 고칠 수 있습니다.</span>');
  }
  /* 한눈에 보기(2026-11-25 대표 「맨 위에 한눈에 보기 — 캘린더랑 중요한 내용을 한 화면에」): 오늘 네 칸(가계부 · 반려동물 · 태아 · 영유아 · 일정) + 다가오는 일 + 달력.
     반려동물 · 육아 숫자는 그 화면이 이 기기에 남긴 하루 요약(DS_CROSS — 숫자만)에서 읽습니다. 저장하는 것은 없습니다. */
  function vGlance() {
    /* 고른 공간 기준(2026-11-29 대표 「나 · 리즈네 · 탄비네가 왜 다 같지 — 해당 가족에 속한 프로필에 엮인 것을」): 나 → 「나」로 넣은 일정 · 계획, 가족 → 그 가족 공간으로 넣은 것 + 그 가족에 넣은 프로필의 할 일. 전체 → 모두 */
    /* 2026-11-29 대표 「나 · 리즈네를 골라도 아래가 다 탄비네 — 나는 해당 없고 가족별로 따로」: 아래 묶음은 맨 위 가족 카드(ds.today.who · ds.h4.fam)에서 고른 가족을 따름 */
    var HSP = (function () { try { var t = localStorage.getItem('ds.today.who') || '', k = /^ledger:/.test(t) ? t : (localStorage.getItem('ds.h4.fam') || ''); if (!/^ledger:/.test(k)) return null; var id = k.slice(7), L = spaces(); return L.filter(function (x) { return String(x.id) === id; })[0] || (id === 'me' ? L.filter(function (x) { return x.kind === 'me'; })[0] : null) || null; } catch (eH) { return null; } })();
    var FF0 = famFirst(); if (FF0 && (!HSP || HSP.kind === 'me')) HSP = FF0;   /* 「나」는 고르는 칸이 아님 — 가장 먼저 만든 가족이 기본 */
    var GSP = HSP ? (HSP.kind === 'me' ? { k: 'me', name: '홈' } : { k: 'fam', id: HSP.id, name: HSP.name || '가족', me: !!(FF0 && FF0.id === HSP.id) }) : S.sp === 'me' ? { k: 'me', name: '나' } : (S.sp === 'fam' && curSpace() && !curSpace().all) ? { k: 'fam', id: curSpace().id, name: curSpace().name || '가족' } : null;
    var MEO = !!(HSP && HSP.kind === 'me' && spaces().some(function (x) { return x.kind === 'fam' && !x.all; }));   /* 「나」를 골랐고 가족 공간이 있으면 가족 줄 · 이야기는 그 가족 칸 아래로(없으면 만들기 입구로 둠) */
    var FWL = GSP && GSP.k === 'fam' ? famWho(GSP.id) : null;
    var EVG = function () { var L = events(); return !GSP ? L : L.filter(function (e) { var mine = e.spids ? evInSp(e, 'me', null) : (!e.sp || e.sp === 'me'); if (GSP.me && mine) return true;   /* 첫 가족에는 「내 기록」(예전 「나」)의 일정도 함께 */
      return e.spids ? evInSp(e, GSP.k, GSP.k === 'me' ? null : GSP.id) : GSP.k === 'me' ? mine : e.spid === GSP.id; }); };
    var cr = {}; try { cr = JSON.parse(localStorage.getItem('ds.cross.v1') || '{}') || {}; } catch (e) {}
    var sum = function (svc, k) { var m = cr[svc] || {}, t = 0, any = false; Object.keys(m).forEach(function (id) { var d = ((m[id] || {}).days || {})[TODAY]; if (d && d[k] != null) { t += +d[k] || 0; any = true; } }); return any ? t : null; };
    var spent = X.book.filter(function (r) { return r.date === TODAY && r.kind !== 'income'; }).reduce(function (a, r) { return a + (+r.amount || 0); }, 0);
    var todayEv = EVG().filter(function (e) { return e.d === TODAY; }).length;
    var pw = sum('pet', 'w'), pn = sum('pet', 'n'), bf = sum('baby', 'f'), bn = sum('baby', 'n');
    var tiles = [
      { n: '오늘 지출', v: W(spent), i: 'card', c: '#A8432F', attrs: 'data-sp="me"' },
      { n: '반려동물', v: pw != null ? pw + '분 산책' : pn != null ? pn + '건' : '—', i: 'paw', c: '#3C5A73', attrs: 'data-href="/pet/"' },
      { n: '태아 · 영유아', v: bf != null ? bf + '회 수유' : bn != null ? bn + '건' : '—', i: 'baby', c: '#8C4A5E', attrs: 'data-href="/baby/"' },
      { n: '오늘 일정', v: todayEv + '건', i: 'cal', c: '#5F6E1E', attrs: 'data-calday="' + TODAY + '"' }];
    /* 2026-11-25 대표 「한눈에 보기 = 홈」: 이름을 「홈」으로, 맨 위에 서비스 세 칸(홈 화면과 같은 서비스 색) */
    /* 서비스 네 칸 — 차례는 늘 반려동물 → 육아 → 어르신 → 가계부(우리 가족 구성은 카드 순서만 바꿈) */
    var SV4 = [['pet', '반려동물', '#3C5A73', 'paw', 'data-href="/pet/"'], ['baby', '태아 · 영유아', '#8C4A5E', 'baby', 'data-href="/baby/"'], ['ledger', '가계부', '#A8432F', 'card', 'data-sp="me"']];
    var FOC = null; try { FOC = window.DS_HOMEPROF ? DS_HOMEPROF.focus() : null; } catch (eF) { FOC = null; }
    var svBtn = function (x) { return '<button type="button" ' + x[4] + ' style="--c:' + x[2] + '"><span class="ic">' + (window.GR ? GR.icon(x[3], 20) : '') + '</span><b>' + x[1] + '</b></button>'; };
    /* 2026-11-27 대표 「이 메뉴는 살려 줬으면」: 서비스 네 칸은 가족 구성과 상관없이 늘 같은 크기로 모두 — 가족 구성은 아래 카드 순서 · 보이기만 정함 */
    var svc = '<div class="gl-svc">' + SV4.map(svBtn).join('') + '</div>';
    /* 2026-11-28 대표 「저 메뉴 지우자 — 아래 내가 저장한 프로필이 있잖아」: 서비스 네 칸 · 「오늘」 제목을 뺌(서비스는 돌봄 대상 줄 · 머리줄 로고에서) */
    var head = '';
    /* 해야 할 일(2026-11-25 대표 「홈에 해야 할 일 같은 걸 보여 줘도 좋겠다」): 오늘 · 내일의 일정 · 결제일 · 계획 할 일 + 이 기기 알림 센터에 쌓인 반려동물 · 육아 · 가계부 살펴볼 내용(안 읽은 것) */
    var tmr = dk(new Date(Date.now() + 864e5)), IK = { '일정': 'cal', '계획': 'spark', '할 일': 'note', '고정비': 'card' };
    var todo = EVG().filter(function (e) { return e.d === TODAY || e.d === tmr; }).slice(0, 6).map(function (e) { return { i: IK[e.k] || 'cal', c: e.d === TODAY ? '#A8432F' : '#6B6359', t: e.t, sub: (e.d === TODAY ? '오늘' : '내일') + (e.when ? ' · ' + e.when : ''), attrs: 'data-calday="' + e.d + '"' }; });
    /* 반려동물 오늘 할 일(투약 · 밥 · 산책 · 그루밍 …) 남은 것 — 반려동물 화면이 이 기기에 남긴 종류별 개수(DS_CROSS todo, 2026-11-26 대표 「왜 투약은 여기 없어」) */
    var petTodo = 0;
    try { var TK = { pill: '투약', bowl: '밥 · 간식', drop: '물', walk: '산책', leaf: '배변', comb: '그루밍', shield: '맞춤 케어' };
      Object.keys(cr.pet || {}).forEach(function (id) { var r = cr.pet[id] || {}, t = r.todo; if (!t || t.d !== TODAY) return; if (r.at && Date.now() - r.at > 14 * 864e5) return;
        var ks = Object.keys(t.left || {}).filter(function (k) { return t.left[k] > 0; }); if (!ks.length) return;
        var n = ks.reduce(function (a, k) { return a + t.left[k]; }, 0); petTodo += n;
        ks.sort(function (a, b) { return (a === 'pill' ? -1 : 0) - (b === 'pill' ? -1 : 0); });
        todo.unshift({ who: 'pet:' + id, i: 'paw', c: '#3C5A73', t: (r.name ? r.name + ' ' : '반려동물 ') + '오늘 할 일 ' + n + '개', sub: ks.map(function (k) { return (TK[k] || '할 일') + (t.left[k] > 1 ? ' ' + t.left[k] : ''); }).join(' · '), attrs: 'data-href="/pet/"' }); }); } catch (e) {}
    /* 2026-11-25 대표 「해결 안 된 말풍선 · 하지 않았는데 기록해야 하는 것 모두」: 지난 할 일 · 안 푼 말풍선 · 오늘 아직 없는 기록 */
    EVG().filter(function (e) { return e.k === '할 일' && e.d < TODAY; }).slice(0, 4).forEach(function (e) { todo.unshift({ i: 'note', c: '#B5473A', t: e.t, sub: '지난 할 일 · ' + (+e.d.slice(5, 7)) + '.' + (+e.d.slice(8, 10)) + ' 까지', attrs: 'data-calday="' + e.d + '"' }); });
    try { Object.keys(NOTE.cnt || {}).forEach(function (key) { var a = key.split(':'), m = NOTE.cnt[key] || {}; Object.keys(m).forEach(function (rec) { if (!(m[rec] && m[rec].open > 0)) return;
      var r = a[0] === 'book' ? (X.book.filter(function (x) { return x.id === rec; })[0] || (X.sharedAll || []).reduce(function (f, o) { return f || ((o.rows || []).filter(function (x) { return x.id === rec; })[0]); }, null)) : a[0] === 'biz' ? X.biz.filter(function (x) { return x.id === rec; })[0] : null;
      var lab = r ? ((r.memo || r.category || r.title || '기록') + (r.amount ? ' · ' + W(r.amount) : '')) : (a[0] === 'proj' ? '계획' : '기록');
      todo.unshift({ i: 'note', c: '#7A5BA8', t: '해결되지 않은 댓글 ' + m[rec].open + '건', sub: lab, attrs: 'data-href="' + esc(nHref({ scope: a[0], owner: a[1] || null, profile: a[2] || null, rec: rec })) + '"' }); }); }); } catch (e) {}
    try { var hr = new Date().getHours(), cr2 = cr || {};
      var fresh = function (svc) { var m = cr2[svc] || {}; return Object.keys(m).some(function (id) { return m[id] && m[id].at && Date.now() - m[id].at < 14 * 864e5; }); };
      if (hr >= 12 && fresh('pet') && !petTodo && !(pn > 0) && !(pw > 0)) todo.push({ svc: 'pet', i: 'paw', c: '#3C5A73', t: '반려동물 오늘 기록이 아직 없습니다', sub: '밥 · 산책 · 배변을 남겨 두시길 바랍니다', attrs: 'data-href="/pet/"' });
      if (hr >= 12 && fresh('baby') && !(bn > 0) && !(bf > 0)) todo.push({ svc: 'baby', i: 'baby', c: '#8C4A5E', t: '태아 · 영유아 오늘 기록이 아직 없습니다', sub: '수유 · 기저귀 · 수면을 남겨 두시길 바랍니다', attrs: 'data-href="/baby/"' });
      if (hr >= 18 && !X.book.some(function (r) { return r.date === TODAY; })) todo.push({ i: 'card', c: '#A8432F', t: '오늘 가계부 기록이 아직 없습니다', sub: '지출이 있으면 한 줄로 남기시길 바랍니다', attrs: 'data-form="book:expense"' });
    } catch (e) {}
    try { if (window.DS_SIGNALS && DS_SIGNALS.inbox) DS_SIGNALS.inbox().filter(function (n) { return !n.read_at; }).slice(0, 3).forEach(function (n) { todo.push({ svc: n.svc, i: n.svc === 'pet' ? 'paw' : n.svc === 'baby' ? 'baby' : 'spark', c: n.svc === 'pet' ? '#3C5A73' : n.svc === 'baby' ? '#8C4A5E' : '#A8432F', t: n.title, sub: '살펴볼 내용', attrs: 'data-href="' + esc(n.href || '') + '"' }); }); } catch (e) {}
    /* 계획 칸(2026-11-29 대표 「대시보드에 계획도 · 2안 · 저렇게 진행」): 고른 공간의 진행 중인 계획 — 줄 하나(원형 진행 + 완료 수 + 다음 할 일), 누르면 계획마다 단계(마친 일 · 다음 할 일)와 「새 계획」.
       가계부 「보기」가 꺼진 구성원에게는 그리지 않음(예산 · 금액이 보이므로). 장보기 · 할 일 목록은 여기 세지 않음 */
    var PLs = [], planRow = '', planPanel = '', planTodoN = 0, planOk = false;
    (function () {
      try { if (ledNoView()) return; } catch (eNv) {}
      PLs = X.proj.filter(function (p) { if (p.status !== 'on' || listKind(p.id)) return false; if (!GSP) return true; return GSP.k === 'me' ? planSpace(p) === 'me' : (planSpaceId(p) === GSP.id || (GSP.me && planSpace(p) === 'me')); });
      var tk = function (p) { return planItems(p.id).filter(function (i) { return i.type === 'task'; }); };
      var all = 0, dn = 0, nx = null; PLs.forEach(function (p) { tk(p).forEach(function (i) { all++; if (i.done) dn++; else if (!nx) nx = i; }); });
      var on = S.glOpen === 'plan', pc = PCT(dn, all);
      /* 2026-12-03 대표 「계획을 오늘 해야 할 일이랑 합치자」: 계획 줄을 따로 두지 않음 — 계획마다 다음 할 일 하나가 「해야 할 일」에 들어가고(3개까지), 계획 카드 · 「새 계획」은 「해야 할 일」 창 아래쪽에 */
      PLs.forEach(function (p) { var n1 = tk(p).filter(function (i) { return !i.done; })[0]; if (!n1 || planTodoN >= 3) return; planTodoN++;
        todo.push({ plan: 1, i: 'note', c: 'var(--s-plan)', t: n1.title || '할 일', sub: '계획 · ' + (p.title || '') + (n1.due_on ? ' · ' + (+String(n1.due_on).slice(5, 7)) + '/' + (+String(n1.due_on).slice(8, 10)) + '까지' : ''), attrs: 'data-plan="' + esc(p.id) + '"' }); });
      planOk = true;
      var dot = function (d) { return d ? '<i class="d on" aria-hidden="true"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></i>' : '<i class="d" aria-hidden="true"></i>'; };
      planPanel = '<div class="gl-planbox" data-for="plan" data-fold-label="계획"><div class="row"><b style="font-size:15px">계획</b><span class="sub">' + (all ? dn + '/' + all : '') + '</span></div>' + (PLs.length ? PLs.slice(0, 6).map(function (p) {
        var its = tk(p), d = its.filter(function (i) { return i.done; }), u = its.filter(function (i) { return !i.done; }), dd = p.due_on ? dayDiff(p.due_on) : null;
        var show = d.slice(-1).concat(u.slice(0, 2));
        return '<button type="button" class="gl-plan" data-plan="' + esc(p.id) + '"><span class="h"><b>' + esc(p.title) + '</b>' + (dd != null ? '<span class="dd">' + (dd >= 0 ? 'D-' + dd : '경과') + '</span>' : '') + '</span>'
          + '<span class="sub">' + (its.length ? '할 일 ' + d.length + '/' + its.length + ' 완료' : '할 일 없음') + (p.budget ? ' · 예산 ' + PCT(planSpent(p.id), +p.budget) + '%' : '') + '</span>'
          + (show.length ? '<span class="steps">' + show.map(function (i) { return '<span class="st' + (i.done ? ' done' : '') + '">' + dot(i.done) + '<span class="tx">' + esc(i.title || '할 일') + '</span><small>' + (i.done ? '완료' : i.due_on ? (+String(i.due_on).slice(5, 7)) + '/' + (+String(i.due_on).slice(8, 10)) + '까지' : '') + '</small></span>'; }).join('') + '</span>' : '')
          + (its.length > show.length ? '<span class="more">할 일 ' + its.length + '개 모두 보기 ›</span>' : '') + '</button>'; }).join('')
        : '<span class="sub" style="text-align:center">아직 계획이 없습니다. 준비할 일이 많은 큰일을 할 일 · 목표일 · 예산으로 정리합니다.</span>')
        + '<button type="button" class="gl-pnew" data-newplan="1"><i aria-hidden="true">+</i>새 계획</button></div>';
    })();
    if (FWL) todo = todo.filter(function (o) { if (o.who) return FWL.indexOf(o.who) >= 0; if (o.svc === 'pet' || o.svc === 'baby') return FWL.some(function (w) { return w.indexOf(o.svc + ':') === 0; }); return true; });
    try { if (window.DS_WIDGET && DS_WIDGET.on() && !GSP) { var tw = todo[0]; DS_WIDGET.put('todo', { n: todo.length, t: tw ? String(tw.t || '').slice(0, 40) : '', sub: tw ? String(tw.sub || '').slice(0, 30) : '' }); } } catch (eT) {}   /* 위젯 「오늘 할 일」(2026-11-29) — 제목 · 짧은 설명 · 건수만 */
    /* 「오늘」 맨 위에서 고른 가족의 것만(2026-11-28 대표 「프로필별 정보를 줘야지」): 그 아이 · 반려동물 · 어르신의 할 일 · 그 서비스 안내 · 이름이 들어간 일정 */
    var FW = null; try { FW = window.DS_FAMILY && DS_FAMILY.who ? DS_FAMILY.who() : null; } catch (eF) { FW = null; }
    if (FW) todo = todo.filter(function (o) { return o.who === FW.key || (o.svc && o.svc === FW.svc && !o.who) || (FW.name && String(o.t || '').indexOf(FW.name) >= 0); });
    todo = todo.slice(0, 10);
    var todoCard = '<div class="card gl-todo"><div class="row"><b style="font-size:15px">해야 할 일</b><span class="sub">' + (todo.length ? todo.length + '건' : '') + '</span></div>'
      + (todo.length ? todo.map(function (o) { return '<button type="button" class="gl-tr" ' + o.attrs + ' style="--c:' + o.c + '"><span class="ic">' + (window.GR ? GR.icon(o.i, 16) : '') + '</span><span class="tx"><b>' + esc(o.t) + '</b><small>' + esc(o.sub) + '</small></span><span class="go" aria-hidden="true">›</span></button>'; }).join('')
        : '<span class="sub">오늘 · 내일 챙길 일이 없습니다. 달력에서 날짜를 눌러 일정을 더할 수 있습니다.</span>') + '</div>';
    /* 한 줄 기록(2026-11-26 대표 「여기도 한 줄 기록 — 가계부 · 반려동물 · 태아 · 영유아 모두」): 같은 입력 칸(datasmith-qa.js)이 이 자리로 옮겨 옵니다. 가계부는 이 화면에서, 반려동물 · 육아는 그 화면의 입력 창으로 */
    var ql = '<div id="ds-qa-slot" data-ex="mix" data-ds-new="2026-11-26"></div>';
    /* 건강 수첩 · 조부모 보기(2026-11-27 대표 지시, /datasmith-family.js): 수첩은 해야 할 일 아래에. 조부모 보기 모드면 가족 소식 · 수첩만 먼저 보이고 나머지는 「전체 홈 보기」로 펼침 */
    var FM = window.DS_FAMILY, hc = '', yc = SLIM ? '' : yearEntry();   /* 2026-11-28 대표 「지우자」: 결산은 「통계」에서만 */
    try { if (FM) { FM.calHook = famCal; FM.sb = sb; FM.onChange = function () { if (S.view === 'glance') render(); }; hc = FM.healthCard(FW); } } catch (e) { hc = ''; }
    if (FM && FM.easy() && !S.easyAll) return head + FM.newsCard() + hc + '<button type="button" class="btn ghost" data-easyall="1" style="width:100%">「오늘」 전체 보기</button>';
    /* 「오늘」(2026-11-27 대표 결정 「돌봄 위주 서비스 · 가계부는 부가」): 맨 위는 돌봄 대상 줄, 가계부는 아래 카드 하나(이번 달 지출) — 가계부 화면 전체는 카드를 누르면 그대로 */
    var strip = ''; try { strip = FM && FM.careStrip ? FM.careStrip() : (window.GR ? GR.sum4(tiles) : ''); } catch (e) { strip = window.GR ? GR.sum4(tiles) : ''; }
    /* 우리 가족(2026-11-27 대표 「홈 기준으로 가족 공간 — 반려동물 · 아이 · 어르신 모두 함께」): 연결한 가족과 함께 쓰는 것 · 초대 — /datasmith-parent.js */
    var fc = ''; try { fc = window.DS_PARENT ? DS_PARENT.familyCard() : ''; } catch (e) { fc = ''; }
    /* 홈 편집(datasmith-dashedit.js — ds.dashedit.home)이 카드를 이름으로 찾도록 맨 앞 태그에 이름표를 붙임 */
    var LB = function (h, n) { return h ? String(h).replace(/^(\s*<[a-zA-Z0-9]+)/, '$1 data-fold-label="' + n + '"') : ''; };
    var stripEmpty = /fam-empty/.test(strip);   /* 돌볼 가족이 아직 없으면 그 안내를 맨 위에(2026-11-28 대표 「프로필 하나라도 만들게」) */
    var fh = ''; try { fh = window.DS_FAMHALL ? DS_FAMHALL.card() : ''; } catch (eH) { fh = ''; }
    /* 위젯(2026-11-28 대표 「해야 할 일 · 다가오는 일(캘린더) · 건강 수첩 · 지출을 위젯으로 — 누르면 상세, 스크롤을 줄이게」 · 「우리 가족에 가족 이야기를 합치고」):
       칸마다 제목 + 큰 숫자 + 한 줄, 누르면 그 칸의 원래 카드가 바로 아래에 펼쳐짐(한 번에 하나, 다시 누르면 접힘). 카드 · 단추 · 기록 흐름은 그대로 */
    var hs = null; try { hs = FM && FM.healthSum ? FM.healthSum(FW) : null; } catch (eS) { hs = null; }
    var up30 = EVG().filter(function (e) { return e.d >= TODAY && dayDiff(e.d) <= 30; }).sort(function (x, y) { return x.d < y.d ? -1 : 1; });
    var cs = careSum(), fn = null; try { fn = window.DS_PARENT && DS_PARENT.famCount ? DS_PARENT.famCount() : null; } catch (eP) { fn = null; }
    var WG = [
      ['todo', '해야 할 일', 'note', '#A8432F', todo.length + '건', todo.length ? todo[0].t : (FW ? FW.name + ' · 오늘 챙길 일 없음' : '오늘 · 내일 챙길 일 없음'), LB(todoCard, '해야 할 일'), '해야 할 일'],
      ['up', '다가오는 일', 'clock', '#5F6E1E', up30.length + '건', up30.length ? (dayDiff(up30[0].d) === 0 ? '오늘' : 'D-' + dayDiff(up30[0].d)) + ' ' + up30[0].t : '30일 안 일정 없음', LB(upcoming(), '다가오는 일'), '다가오는 일'],
      ['cal', '캘린더', 'cal', '#3F4F86', (+TODAY.slice(5, 7)) + '월 ' + (+TODAY.slice(8, 10)) + '일', '이번 달 일정 ' + EVG().filter(function (e) { return e.d.slice(0, 7) === TODAY.slice(0, 7); }).length + '건', '<div class="gl-wrap" data-fold-label="달력">' + vCal() + '</div>', '달력'],
      ['health', '건강 수첩', 'hosp', '#3C5A73', hs ? hs.n + '건' : '—', hs && hs.first ? hs.first.dd + ' ' + hs.first.t : (FW ? FW.name + ' · 예정 없음' : '예정된 접종 · 진료 없음'), LB(hc, '건강 수첩'), '건강 수첩'],
      ['cost', '지출', 'card', '#8C4A5E', (function () { try { if (window.DS_WHO && DS_WHO.open()) { var ws = DS_WHO.publish(X.book); if (FW) return W(ws.by[FW.key] || 0); if (Object.keys(ws.by).length) return W(Object.keys(ws.by).reduce(function (t, k) { return t + ws.by[k]; }, 0) + ws.un); } } catch (eW) {} return W(cs.care); })(), (FW && window.DS_WHO && DS_WHO.open() ? FW.name + ' · 이번 달' : '이번 달 · 지출 ' + W(cs.all)), LB(careCost(), '이번 달 지출'), '이번 달 지출'],
      ['fam', '우리 가족', 'heart', '#5E7A4C', fn == null ? '—' : fn + '명', fn ? '함께 쓰기 · 가족 이야기' : '가족을 초대해 함께 기록', LB(fc, '우리 가족') + fh, '우리 가족']];
    if (S.glOpen !== 'plan' && !WG.some(function (w) { return w[0] === S.glOpen; })) S.glOpen = '';
    /* 두 묶음(2026-11-28 대표 「다가오는 일 · 캘린더 · 우리 가족은 공통, 해야 할 일 · 건강 수첩 · 지출은 별개 — 카테고리를 나눠 줘」):
       고른 사람 묶음(위 프로필 칸에서 고른 사람 기준) · 우리 집 공통 묶음. 펼친 카드는 그 묶음 안, 그 칸 줄 바로 아래 */
    /* 시안 F 「지금 할 일 강조형」(2026-11-29 대표 「이걸로 하자」): 가장 먼저 할 일 하나를 큰 색 카드로, 나머지 숫자는 한 줄 세 칸, 캘린더는 이번 주 줄, 가족은 한 줄.
       칸을 누르면 원래 카드가 그 묶음 바로 아래에 펼쳐짐(한 번에 하나 — 예전 위젯과 같은 S.glOpen) */
    var byK = {}; WG.forEach(function (w) { byK[w[0]] = w; });
    var panelOf = function (keys) { return keys.indexOf(S.glOpen) >= 0 && byK[S.glOpen] ? '<div class="gl-wopen" data-for="' + S.glOpen + '">' + byK[S.glOpen][6] + (S.glOpen === 'todo' ? planPanel + '<div class="gl-tdx"><button type="button" class="btn ghost" data-todo-off="1">오늘은 그만 보기</button><button type="button" class="btn sp" data-glw="todo">닫기</button></div>' : '') + (S.glOpen === 'cost' ? '<button type="button" class="btn sp" data-godash="1" style="width:100%;margin-top:10px">가계부 열기</button>' : '') + (S.glOpen === 'up' ? '<button type="button" class="btn sp" data-glw="cal" style="width:100%;margin-top:10px">캘린더 열기</button>' : '') + '</div>' : ''; };
    var t0 = todo[0], hero = t0
      ? '<div class="gl-hero" data-no-fold="1" style="--c:' + t0.c + '"><span class="k">해야 할 일 ' + todo.length + '건</span><b class="t">' + esc(t0.t) + '</b>' + (t0.sub ? '<small>' + esc(t0.sub) + '</small>' : '')
        + '<span class="acts"><button type="button" class="pri" ' + t0.attrs + '>바로 하기</button>' + (todo.length > 1 || planOk ? '<button type="button" class="sec" data-glw="todo" aria-expanded="' + (S.glOpen === 'todo') + '">' + (S.glOpen === 'todo' ? '접기' : todo.length > 1 ? '모두 보기 ' + todo.length : '계획 보기') + '</button>' : '') + '</span></div>'
      : '<div class="gl-hero calm" data-no-fold="1"><span class="k">해야 할 일</span><b class="t">' + esc(FW ? FW.name + ' · 오늘 챙길 일이 없습니다' : '오늘 · 내일 챙길 일이 없습니다') + '</b><small>달력에서 날짜를 눌러 일정을 더할 수 있습니다</small>' + (planOk ? '<span class="acts"><button type="button" class="sec" data-glw="todo" aria-expanded="' + (S.glOpen === 'todo') + '">' + (S.glOpen === 'todo' ? '접기' : '계획 보기') + '</button></span>' : '') + '</div>';
    var stat = function (k) { var w = byK[k], on = S.glOpen === k; return '<button type="button" class="gl-st' + (on ? ' on' : '') + '" data-glw="' + k + '" data-fold-label="' + w[7] + '" aria-expanded="' + on + '" style="--c:' + w[3] + '"><span class="v">' + esc(w[4]) + '</span><b>' + w[1] + '</b><small>' + esc(w[5]) + '</small></button>'; };
    /* 가계부로 한 번에(2026-11-29 대표 「어르신들이 한 번 더 누르고 들어가는 걸 못 찾으심 — 직관적으로」): 가운데 칸 이름을 「가계부」로, 누르면 펼치지 않고 바로 가계부를 엶(예전: 「지출」 칸 → 펼침 → 「가계부 열기」) */
    var ledStat = function () { var w = byK.cost; return '<button type="button" class="gl-st" data-godash="1" data-fold-label="가계부" aria-label="가계부 열기" style="--c:' + w[3] + '"><span class="v">' + esc(w[4]) + '</span><b>가계부 <span aria-hidden="true">›</span></b><small>이번 달 지출 · 열기</small></button>'; };
    var stats = '<div class="gl-stats" data-no-fold="1">' + stat('health') + ledStat() + stat('up') + '</div>' + panelOf(['todo', 'health', 'cost', 'up']);
    var wk0 = new Date(TODAY + 'T00:00:00'); wk0.setDate(wk0.getDate() - wk0.getDay());
    var evs = EVG(), days = []; for (var di = 0; di < 7; di++) { var dd = new Date(wk0); dd.setDate(wk0.getDate() + di); days.push(dk(dd)); }
    var WD = ['일', '월', '화', '수', '목', '금', '토'];
    var week = '<div class="gl-week">' + days.map(function (d, i) { var has = evs.some(function (e) { return e.d === d; }); return '<button type="button" class="' + (d === TODAY ? 'on' : '') + '" data-calday="' + d + '" aria-label="' + (+d.slice(5, 7)) + '월 ' + (+d.slice(8, 10)) + '일' + (has ? ' 일정 있음' : '') + '"><small>' + WD[i] + '</small><b>' + (+d.slice(8, 10)) + '</b><i' + (has ? '' : ' class="no"') + '></i></button>'; }).join('') + '</div>';
    var cw = byK.cal, fw = byK.fam;
    var calCard = '<div class="gl-calc" data-no-fold="1" style="--c:' + cw[3] + '"><button type="button" class="hd" data-glw="cal" aria-expanded="' + (S.glOpen === 'cal') + '"><span class="ic">' + (window.GR ? GR.icon('cal', 16) : '') + '</span><b>' + esc(cw[4]) + ' · ' + esc(cw[5]) + '</b><span class="go" aria-hidden="true">' + (S.glOpen === 'cal' ? '⌃' : '›') + '</span></button>' + week + '</div>';
    var famRow = '<button type="button" class="gl-frow" data-glw="fam" aria-expanded="' + (S.glOpen === 'fam') + '" style="--c:' + fw[3] + '"><span class="ic">' + (window.GR ? GR.icon('heart', 16) : '') + '</span><b>우리 가족 ' + esc(fw[4]) + '</b><small>' + esc(fw[5]) + '</small><span class="go" aria-hidden="true">' + (S.glOpen === 'fam' ? '⌃' : '›') + '</span></button>';
    var sec = function (t, sub) { return '<div class="gl-sec" data-no-fold="1"><b>' + esc(t) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</div>'; };
    /* 가족을 고르면 「우리 가족」 줄 대신 그 가족의 가족 이야기를 바로(2026-11-29 대표 「가족 대시보드에서 우리 가족 · 가족 이야기 카드는 숨기고 이 화면을 바로」 — 「나」에서는 보이지 않음) */
    var fsp = GSP && GSP.k === 'fam' ? (HSP && HSP.id === GSP.id ? HSP : spaces().filter(function (x) { return x.id === GSP.id; })[0] || null) : null, fhl = '';
    try { if (window.DS_FAMHALL && DS_FAMHALL.line) { if (fsp && !spClub(fsp)) fhl = DS_FAMHALL.line({ id: fsp.id, name: fsp.name || '우리 가족' }); else DS_FAMHALL.sp(null); } } catch (eL) { fhl = ''; }
    if (fhl && S.glOpen === 'fam') S.glOpen = '';
    /* 가족 홈 「전체」는 소식 남기기 + 쌓인 글만(2026-12-03 대표 「빨간선 아래에 소식 남기기랑 누적된 글만」 · 「해야 할 일은 팝업으로」 · 「전체 기능 보기를 안정적인 위치에」):
       요약 칸 · 줄은 지우지 않고 감춤(#gl-feedonly — css), 들어가는 길은 맨 아래 한 줄(.gl-foot: 해야 할 일 · 가계부 · 캘린더 · 전체 기능 보기). 프로필을 고르면 예전처럼 그 프로필의 할 일 · 요약 */
    var feedOnly = !!fhl && !FW; S.glTodoN = feedOnly ? todo.length : 0;
    var foot = feedOnly ? '<i id="gl-feedonly" hidden></i><div class="gl-foot" data-no-fold="1"><button type="button" data-glw="todo" aria-expanded="' + (S.glOpen === 'todo') + '">해야 할 일' + (todo.length ? '<i>' + todo.length + '</i>' : '') + '</button>' + (ledNoView() ? '' : '<button type="button" data-godash="1">가계부</button>') + '<button type="button" data-glw="cal">캘린더</button><span class="sp" aria-hidden="true"></span><button type="button" data-gl-all="1">전체 기능 보기 ›</button></div>' : '';
    var wg = sec(FW ? FW.name : GSP ? GSP.name : '전체', '오늘') + hero + stats
      + (fhl ? sec(GSP ? GSP.name + ' · 캘린더' : '캘린더', '') + calCard + panelOf(['cal']) + sec((fsp.name || '우리 가족') + ' 가족 이야기', '글 · 사진 · 기록') + fhl + foot
        : sec(GSP ? GSP.name + ' · 캘린더' : '우리 집 공통', GSP ? '' : '캘린더 · 가족') + calCard + panelOf(['cal']) + (MEO ? '' : famRow) + panelOf(MEO ? [] : ['fam']));   /* 「나」에는 가족 줄 · 가족 이야기 없음 */
    return head + LB(strip, '돌봄 대상') + ql + (FM && FM.easy() ? LB(FM.newsCard(), '가족 소식') : '') + wg   /* 프로필 칸이 맨 위 — 반려동물 · 육아 · 어르신 화면과 같은 순서(2026-11-28) */ + LB(yc, '한 해 돌아보기');
  }
  /* 이번 달 지출(2026-11-27): 「나」 가계부의 반려동물 · 육아 · 의료·건강 지출 합계와 이번 달 지출 전체. 누르면 가계부 대시보드 */
  function careSum() {
    var ym = TODAY.slice(0, 7), K = [['pet', '반려동물', '#3C5A73'], ['baby', '태아 · 영유아', '#8C4A5E'], ['health', '병원 · 건강', '#A8432F']], by = {}, all = 0;
    X.book.forEach(function (r) { if (!r.date || r.date.slice(0, 7) !== ym || r.kind === 'income' || NOSPEND[r.category]) return; var a = +r.amount || 0; all += a; if (K.some(function (k) { return k[0] === r.category; })) by[r.category] = (by[r.category] || 0) + a; });
    return { K: K, by: by, all: all, care: K.reduce(function (t, k) { return t + (by[k[0]] || 0); }, 0) };
  }
  function careCost() {
    var cs = careSum(), K = cs.K, by = cs.by, all = cs.all, care = cs.care;
    /* 대상별(2026-11-28 — /datasmith-who.js): 지출에 고른 대상이 있으면 콩이 · 하늘이 · 어머니 · 우리 집처럼 대상별 막대로. 고르지 않은 돌봄 분류 지출은 한 줄로 */
    var WS = null; try { salimMark(); if (window.DS_WHO && DS_WHO.open()) { WS = DS_WHO.publish(X.book); if (!Object.keys(WS.by).length) WS = null; } } catch (eW) { WS = null; }
    if (WS) { var wt = Object.keys(WS.by).reduce(function (t, k) { return t + WS.by[k]; }, 0) + WS.un;
      return '<div class="card gl-cost" data-ds-new="2026-11-28"><button type="button" class="row" data-sp="me" style="all:unset;display:flex;align-items:center;justify-content:space-between;cursor:pointer"><b style="font-size:15px">가계부 · 이번 달 지출</b><span class="go" aria-hidden="true">›</span></button>'
        + '<span class="gl-cv"><b>' + W(wt) + '</b><small>이번 달 지출 ' + W(all) + '</small></span>' + DS_WHO.bars(WS) + '</div>'; }
    return '<button type="button" class="card gl-cost" data-sp="me" data-ds-new="2026-11-27"><span class="row"><b style="font-size:15px">가계부 · 이번 달 지출</b><span class="go" aria-hidden="true">›</span></span>'
      + '<span class="gl-cv"><b>' + W(care) + '</b><small>이번 달 지출 ' + W(all) + '</small></span>'
      + (care ? '<span class="gl-cbar" aria-hidden="true">' + K.filter(function (k) { return by[k[0]]; }).map(function (k) { return '<i style="flex:' + by[k[0]] + ';background:' + k[2] + '"></i>'; }).join('') + '</span><span class="gl-clg">' + K.filter(function (k) { return by[k[0]]; }).map(function (k) { return '<span><i style="background:' + k[2] + '"></i>' + k[1] + ' ' + W(by[k[0]]) + '</span>'; }).join('') + '</span>'
        : '<span class="sub" style="margin:0">반려동물 · 태아 · 영유아 · 병원 지출이 생기면 여기에 모입니다.</span>') + '</button>';
  }
  /* 건강 수첩 「캘린더에도 넣기」: 뭉뚱그린 이름(건강검진 · 병원 진료 · 예방접종) · 날짜만 내 캘린더에. 이용자가 고를 때만 */
  async function famCal(d, title) {
    if (!okDate(d)) return;
    try { var rc = await sb.from('ds_calendar_items').insert({ day: d, at_time: null, title: String(title || '건강 일정').slice(0, 80), kind: 'event' }).select('id,day,at_time,title,kind,done').single(); if (rc.error) throw rc.error; X.cal.push(rc.data); toast('캘린더에도 넣었습니다'); render(); }
    catch (e) { toast('캘린더에 넣지 못했습니다. 잠시 후 캘린더에서 직접 더해 주시길 바랍니다'); }
  }
  /* ---------- 우리 가족 올해 결산(2026-11-27 대표 지시) ----------
     예전 「올해의 기록」(/year/, 옛 서비스 기준)을 가계부 · 반려동물 · 태아 · 영유아 기준으로 새로 만들어 이 화면(S.view 'year')으로 옮겼습니다. /year/ 는 여기로 보냅니다.
     · 가계부 · 주고받은 돈 · 계획: 이 화면이 불러온 기록으로 셈. 반려동물 · 기록한 날: 서버 ds_year_wrap(sql/1172 — 읽기만, 본인 것만).
     · 육아: 이 기기의 태아 · 영유아 기록(IndexedDB galog-baby)을 읽기만 합니다(서버로 보내지 않음, 없으면 만들지 않음). 내가 만든 기록장만 셉니다.
     · 공유 그림은 이 기기에서 만들고 서버로 보내지 않습니다. 금액 · 이름은 넣지 않고 횟수 · 날 수만 넣습니다. */
  var YR = { y: +TODAY.slice(0, 4), W: null, wy: 0, kb: null, kby: 0, img: '', from: 'glance' };
  function yearEntry() {
    var md0 = TODAY.slice(5);
    if (!(md0 >= '11-15' || md0 <= '01-31')) return '';
    var y = md0 <= '01-31' ? +TODAY.slice(0, 4) - 1 : +TODAY.slice(0, 4);
    return '<button type="button" class="card gl-year" data-goyear="' + y + '" data-ds-new="2026-11-27"><span class="ic">' + (window.GR ? GR.icon('spark', 20) : '') + '</span><span class="tx"><b>' + y + ' 우리 가족 결산</b><small>한 해 기록을 한 장으로</small></span><span class="go" aria-hidden="true">›</span></button>';
  }
  function yearLoad() {
    var y = YR.y;
    if (YR.wy !== y) { YR.wy = y; YR.W = null; Promise.resolve(sb.rpc('ds_year_wrap', { p_year: y })).then(function (r) { YR.W = (r && !r.error && r.data) || { ok: false }; if (S.view === 'year') render(); }, function () { YR.W = { ok: false }; if (S.view === 'year') render(); }); }
    if (YR.kby !== y) { YR.kby = y; YR.kb = null; babyYear(y).then(function (o) { YR.kb = o; if (S.view === 'year') render(); }, function () { YR.kb = { none: 1 }; if (S.view === 'year') render(); }); }
  }
  /* 태아 · 영유아 기록 읽기(읽기 전용 · 이 기기만) */
  function babyYear(y) {
    return new Promise(function (ok) {
      try {
        var r = indexedDB.open('galog-baby', 1), made = false;
        r.onupgradeneeded = function () { made = true; try { r.transaction.abort(); } catch (e) {} };
        r.onerror = function () { ok({ none: 1 }); };
        r.onsuccess = function () {
          var db = r.result; if (made || !db.objectStoreNames.contains('kv')) { try { db.close(); } catch (e) {} return ok({ none: 1 }); }
          var q = db.transaction('kv').objectStore('kv').get('state:' + UID);
          q.onsuccess = function () {
            var D = q.result || {}, s = new Date(y, 0, 1).getTime(), e = new Date(y + 1, 0, 1).getTime(), out = [];
            (D.kids || []).filter(function (k) { return k && !k.own; }).forEach(function (k) {
              var ev = (D.ev || []).filter(function (x) { return x && x.kid === k.id && x.t >= s && x.t < e; });
              if (!ev.length) return;
              var g = ev.filter(function (x) { return x.type === 'grow' && +x.cm > 0; }).sort(function (a, b) { return a.t - b.t; });
              var days = {}; ev.forEach(function (x) { days[dk(new Date(x.t))] = 1; });
              out.push({ kind: k.kind, n: ev.length, days: Object.keys(days).length,
                feed: ev.filter(function (x) { return /^(breast|bottle|solid)$/.test(x.type); }).length,
                diary: ev.filter(function (x) { return x.type === 'diary' || x.type === 'bump' || x.type === 'scan'; }).length,
                photo: ev.filter(function (x) { return x.photo; }).length,
                cm: g.length > 1 ? Math.round((+g[g.length - 1].cm - +g[0].cm) * 10) / 10 : 0,
                born: k.birth && +k.birth.slice(0, 4) === y });
            });
            try { db.close(); } catch (e) {}
            ok({ kids: out });
          };
          q.onerror = function () { ok({ none: 1 }); };
        };
      } catch (e) { ok({ none: 1 }); }
    });
  }
  function yearNums() {
    var y = String(YR.y), lastM = YR.y === +TODAY.slice(0, 4) ? +TODAY.slice(5, 7) : 12, ms = [];
    for (var m = 1; m <= lastM; m++) ms.push(y + '-' + pad(m));
    var ex = X.book.filter(function (r) { return r.date && r.date.slice(0, 4) === y; });
    var spend = ms.map(function (m) { return mySpend(m); }), by = {};
    ex.forEach(function (r) { if (r.kind === 'expense' && !NOSPEND[r.category]) by[r.category] = (by[r.category] || 0) + (+r.amount || 0); });
    var bd = {}; ex.forEach(function (r) { bd[r.date] = 1; });
    var env = (X.env || []).filter(function (r) { return r.event_date && r.event_date.slice(0, 4) === y; });
    var its = (X.items || []).filter(function (i) { return i.type === 'task' && i.done && String(i.done_at || '').slice(0, 4) === y; });
    var pdone = (X.proj || []).filter(function (p) { return p.status === 'done' && String(p.done_at || '').slice(0, 4) === y; });
    return { ms: ms, spend: spend, total: spend.reduce(function (t, v) { return t + v; }, 0), by: by, n: ex.length, bdays: Object.keys(bd).length,
      envIn: env.filter(function (r) { return r.direction === 'in'; }).length, envOut: env.filter(function (r) { return r.direction !== 'in'; }).length, tasks: its.length, plans: pdone.length };
  }
  function vYear() {
    yearLoad();
    var N = yearNums(), Wd = YR.W, P = Wd && Wd.ok && Wd.nums && Wd.nums.pet || {}, K = YR.kb && YR.kb.kids || [];
    var days = Wd && Wd.ok ? +Wd.days || 0 : 0; if (days < N.bdays) days = N.bdays;
    var hd = '<div class="row" style="justify-content:flex-start"><button type="button" class="x" data-yback="1" aria-label="뒤로"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg></button><b style="font-size:19px;flex:1">' + YR.y + ' 우리 가족 결산</b></div>';
    var cy = +TODAY.slice(0, 4), yrs = '';
    if (cy > 2026) { yrs = '<div class="seg3" role="group" aria-label="연도">'; for (var yy = cy; yy >= 2026; yy--) yrs += '<button type="button" data-yy="' + yy + '"' + (yy === YR.y ? ' class="on"' : '') + '>' + yy + '</button>'; yrs += '</div>'; }
    var sub = YR.y === cy ? '1월 1일 ~ ' + (+TODAY.slice(5, 7)) + '월 ' + (+TODAY.slice(8, 10)) + '일 · 지금까지' : '1월 1일 ~ 12월 31일';
    var hero = '<div class="card yr-hero"><span class="sub">' + esc(sub) + '</span><span class="yr-big"><b>' + days.toLocaleString('ko-KR') + '</b>일 기록했습니다</span>'
      + (Wd && Wd.ok ? '<span class="yr-3"><span><b>' + (+Wd.streak || 0) + '일</b><small>가장 긴 연속</small></span><span><b>' + (Wd.best_month ? Wd.best_month + '월' : '—') + '</b><small>가장 많이 기록한 달</small></span><span><b>' + (Wd.first_day ? (+String(Wd.first_day).slice(5, 7)) + '.' + (+String(Wd.first_day).slice(8, 10)) : '—') + '</b><small>첫 기록</small></span></span>' : Wd ? '' : '<span class="sub">기록한 날을 모으는 중입니다</span>')
      + '</div>';
    var parts = [];
    if (window.GR) {
      if (N.n) {
        var bi = 0, bv = -1; N.spend.forEach(function (v, i) { if (v > bv) { bv = v; bi = i; } });
        parts.push(GR.hero({ k: '가계부 · 올해 지출', v: W(N.total), chip: '가장 많이 쓴 달 ' + (+N.ms[bi].slice(5)) + '월', chipC: 'var(--s-me)', chart: GR.area(N.spend, 'var(--s-me)', N.ms.length > 6 ? [N.ms[0], N.ms[Math.floor(N.ms.length / 2)], N.ms[N.ms.length - 1]].map(mLabel) : N.ms.map(mLabel)), attrs: 'data-sp="me"' }));
        var ks = Object.keys(N.by).sort(function (a, b) { return N.by[b] - N.by[a]; }).slice(0, 5);
        if (ks.length) parts.push(GR.rank('올해 많이 쓴 분류', N.n.toLocaleString('ko-KR') + '건 기록', ks.map(function (k, i) { return { n: CATN[k] || k, v: N.by[k], t: W(N.by[k]), c: CATC[i] || CATC[4], attrs: 'data-sp="me"' }; })));
      }
      var T = [];
      if (N.envIn + N.envOut) T.push({ i: 'heart', c: 'var(--s-give)', t: '주고받은 돈', v: (N.envIn + N.envOut) + '번', sub: '받음 ' + N.envIn + ' · 보냄 ' + N.envOut, attrs: 'data-goyearto="give"' });
      if (N.tasks || N.plans) T.push({ i: 'spark', c: 'var(--s-plan)', t: '계획', v: N.tasks + '개', sub: '마친 할 일' + (N.plans ? ' · 끝낸 계획 ' + N.plans : ''), attrs: 'data-sp="me"' });
      if (+P.walk_n) T.push({ i: 'walk', c: '#3C5A73', t: '반려동물 산책', v: (+P.walk_n).toLocaleString('ko-KR') + '번', sub: (+P.walk_km ? (Math.round(+P.walk_km * 10) / 10) + 'km · ' : '') + (+P.walk_min ? Math.round(+P.walk_min / 60) + '시간' : ''), attrs: 'data-href="/pet/"' });
      if (+P.feed_n) T.push({ i: 'bowl', c: '#3C5A73', t: '반려동물 급여', v: (+P.feed_n).toLocaleString('ko-KR') + '번', sub: '기록한 밥 · 간식', attrs: 'data-href="/pet/"' });
      K.forEach(function (k) {
        if (k.kind === 'preg') return T.push({ i: 'heart', c: '#8C4A5E', t: '태아 기록', v: k.n + '건', sub: k.days + '일 기록 · 사진 ' + k.photo, attrs: 'data-href="/baby/"' });
        T.push({ i: 'baby', c: '#8C4A5E', t: k.born ? '올해 태어난 아기' : '아기 기록', v: k.n.toLocaleString('ko-KR') + '건', sub: '수유 ' + k.feed + ' · 일기 ' + k.diary + (k.cm ? ' · 키 +' + k.cm + 'cm' : ''), attrs: 'data-href="/baby/"' });
      });
      if (T.length) parts.push(GR.head('한 해 돌아보기') + GR.tiles(T));
    }
    if (!parts.length) parts.push('<div class="card"><span class="sub">' + YR.y + '년 기록이 아직 많지 않습니다. 가계부 · 반려동물 · 태아 · 영유아에 기록이 쌓이면 여기 한 장으로 모아 드립니다.</span></div>');
    var share = '<div class="card yr-share"><div class="row"><b style="font-size:15px">한 장으로 남기기</b><details class="dsq"><summary aria-label="설명 보기">?</summary><div>이 기기에서 그림을 만들고 서버로 보내지 않습니다. 금액과 이름은 넣지 않고 횟수 · 날 수만 넣습니다.</div></details></div>'
      + (YR.img ? '<img src="' + YR.img + '" alt="' + YR.y + ' 우리 가족 결산 그림" class="yr-img"><div class="grid2"><a class="btn ghost" href="' + YR.img + '" download="galog-' + YR.y + '.png">그림 저장</a><button type="button" class="btn" data-yshare="1">공유하기</button></div>'
        : '<span class="sub">금액 · 이름 없이 횟수만 담은 그림을 만듭니다.</span><button type="button" class="btn" data-ymake="1">결산 그림 만들기</button>') + '</div>';
    return hd + yrs + hero + parts.join('') + share + '<span class="sub" style="text-align:center">기록한 것만 셉니다. 늦게 넣은 기록이 있으면 실제와 다를 수 있습니다.</span>';
  }
  function yearImg() {
    var N = yearNums(), Wd = YR.W, P = Wd && Wd.ok && Wd.nums && Wd.nums.pet || {}, K = YR.kb && YR.kb.kids || [];
    var days = Math.max(Wd && Wd.ok ? +Wd.days || 0 : 0, N.bdays);
    var L = [];
    if (N.n) L.push(['#A8432F', '가계부 기록', N.n.toLocaleString('ko-KR') + '건']);
    if (+P.walk_n) L.push(['#3C5A73', '함께 걸은 산책', (+P.walk_n).toLocaleString('ko-KR') + '번' + (+P.walk_km ? ' · ' + (Math.round(+P.walk_km * 10) / 10) + 'km' : '')]);
    var kb = K.filter(function (k) { return k.kind !== 'preg'; }), kp = K.filter(function (k) { return k.kind === 'preg'; });
    if (kb.length) { var fe = kb.reduce(function (t, k) { return t + k.feed; }, 0), di = kb.reduce(function (t, k) { return t + k.diary; }, 0); L.push(['#8C4A5E', '아기 기록', kb.reduce(function (t, k) { return t + k.n; }, 0).toLocaleString('ko-KR') + '건' + (di ? ' · 일기 ' + di : fe ? ' · 수유 ' + fe : '')]); }
    if (kp.length) L.push(['#8C4A5E', '기다림의 기록', kp.reduce(function (t, k) { return t + k.n; }, 0) + '건']);
    if (N.tasks) L.push(['#5F6E1E', '마친 할 일', N.tasks + '개']);
    if (N.envIn + N.envOut) L.push(['#7A5BA8', '주고받은 마음', (N.envIn + N.envOut) + '번']);
    var c = document.createElement('canvas'); c.width = 1080; c.height = 1350; var g = c.getContext('2d'), F = '"Pretendard Variable",Pretendard,"Apple SD Gothic Neo",sans-serif';
    g.fillStyle = '#F3EEE3'; g.fillRect(0, 0, 1080, 1350);
    g.fillStyle = '#A8432F'; g.fillRect(0, 0, 1080, 14);
    g.fillStyle = '#1F1B16'; g.font = '500 44px "Cormorant Garamond",serif'; g.textBaseline = 'alphabetic'; g.fillText('家 | LOG', 90, 140);
    g.fillStyle = '#A8432F'; g.font = '800 46px ' + F; g.fillText(YR.y + ' 우리 가족 결산', 90, 250);
    g.fillStyle = '#1F1B16'; g.font = '800 200px ' + F; var dw = g.measureText(days.toLocaleString('ko-KR')).width; g.fillText(days.toLocaleString('ko-KR'), 82, 470);
    g.font = '700 52px ' + F; g.fillStyle = '#6B6359'; g.fillText('일 기록했습니다', 100 + dw, 470);
    g.fillStyle = 'rgba(31,27,22,.15)'; g.fillRect(90, 540, 900, 2);
    L.slice(0, 5).forEach(function (r, i) {
      var y0 = 640 + i * 122;
      g.fillStyle = r[0]; g.beginPath(); g.arc(112, y0 - 16, 16, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#3A3632'; g.font = '600 42px ' + F; g.fillText(r[1], 150, y0);
      g.fillStyle = '#1F1B16'; g.font = '800 50px ' + F; g.textAlign = 'right'; g.fillText(r[2], 990, y0); g.textAlign = 'left';
    });
    if (!L.length) { g.fillStyle = '#6B6359'; g.font = '600 40px ' + F; g.fillText('하루하루 함께 기록했습니다', 90, 660); }
    g.fillStyle = 'rgba(168,67,47,.07)'; g.font = '500 520px "Cormorant Garamond",serif'; g.textAlign = 'right'; g.fillText('家', 1060, 1240); g.textAlign = 'left';
    g.fillStyle = '#6B6359'; g.font = '600 32px ' + F; g.fillText('우리 가족의 하루를 기록합니다 · galog.kr', 90, 1270);
    return c.toDataURL('image/png');
  }
  function vCal() {
    var first = new Date(C.y, C.m, 1), days = new Date(C.y, C.m + 1, 0).getDate(), pd = first.getDay(), ev = events().filter(function (e) { return (e.sp !== 'store' || C.on[e.sp]) && !(window.DS_MONEY_OFF && /^(주고받은 돈|할부 결제일|고정비|대출)$/.test(e.k || '')); });   /* 지출 잠시 감춤(2026-11-28) — 돈 일정은 캘린더에서도 감춤 */   /* 2026-11-28 대표 「나 · 우리 가족 칩은 이제 쓸모없음」: 칩을 감추고 모든 일정을 보임 */
    var key = function (d) { return C.y + '-' + pad(C.m + 1) + '-' + pad(d); }, cells = '';
    for (var i = 0; i < pd; i++) cells += '<span></span>';
    for (var d = 1; d <= days; d++) {
      var k = key(d), dow = (pd + d - 1) % 7, evs = ev.filter(function (e) { return e.d === k; }), sps = {};
      evs.forEach(function (e) { sps[e.sp] = 1; });
      cells += '<button type="button" class="cd' + (k === C.sel ? ' sel' : k === TODAY ? ' today' : '') + (dow === 0 ? ' sun' : dow === 6 ? ' sat' : '') + '" data-day="' + k + '" aria-label="' + (C.m + 1) + '월 ' + d + '일' + (evs.length ? ', 일정 ' + evs.length + '건' : '') + '"><span class="n">' + d + '</span><span class="ds">' + Object.keys(sps).map(function (s) { return '<i style="background:' + SP[s].c + '"></i>'; }).join('') + '</span></button>';
    }
    var chips = ['me', 'fam'].concat(SLIM ? [] : ['store']).map(function (k) {
      return '<button type="button" class="cchip' + (C.on[k] ? ' on' : '') + '" data-con="' + k + '" aria-pressed="' + C.on[k] + '" style="--c:' + SP[k].c + ';--cs:' + SP[k].s + '">' + (C.on[k] ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>' : '<i class="dot" style="background:' + SP[k].c + '"></i>') + SP[k].name + '</button>';
    }).join('');
    var sd = new Date(C.sel + 'T12:00:00'), list = ev.filter(function (e) { return e.d === C.sel; }), mo = key(1).slice(0, 7), cnt = ev.filter(function (e) { return e.d.slice(0, 7) === mo; }).length;
    return head('캘린더', '<button type="button" class="x" data-mon="-1" aria-label="지난달" style="font-size:22px">‹</button><b style="font-size:16px;min-width:96px;text-align:center">' + C.y + '년 ' + (C.m + 1) + '월</b><button type="button" class="x" data-mon="1" aria-label="다음 달" style="font-size:22px">›</button>')
      + '<div class="card" style="padding:12px 10px 8px;gap:6px"><div class="cw"><span class="sun">일</span><span>월</span><span>화</span><span>수</span><span>목</span><span>금</span><span class="sat">토</span></div><div class="cg">' + cells + '</div><span class="sub" style="text-align:center">이번 달 일정 ' + cnt + '건</span></div>'
      + '<div class="card"><div class="row"><b style="font-size:16px">' + (sd.getMonth() + 1) + '월 ' + sd.getDate() + '일 ' + '일월화수목금토'.charAt(sd.getDay()) + '요일</b><span class="sub">' + list.length + '건</span></div>'
      + (list.length ? list.map(function (e) { var c = SP[e.sp];
        return '<div class="row" style="border-top:1px solid var(--u-hair);padding-top:10px;gap:12px"><span style="width:4px;align-self:stretch;border-radius:4px;background:' + c.c + '"></span><' + (e.cal ? 'button type="button" data-vcal="' + esc(e.cal) + '" aria-label="' + esc(e.t) + ' 자세히 · 공간 옮기기" style="border:0;background:none;padding:0;text-align:left;cursor:pointer;color:inherit;font:inherit;' : 'span style="') + 'flex:1;display:flex;flex-direction:column;gap:2px;min-width:0"><b style="font-size:15px">' + esc(e.t) + '</b><span class="sub">' + esc(e.when) + ' · <b style="color:' + c.c + '">' + esc((e.spid && spById(e.spid) && spById(e.spid).name !== c.name ? spById(e.spid).name : c.name) + ' · ' + e.k) + '</b>' + (e.cal ? ' · 옮기기 ›' : '') + '</span></' + (e.cal ? 'button' : 'span') + '>'
          + (e.cal ? '<button type="button" class="tag" data-delcal="' + e.cal + '" style="border:0;cursor:pointer;min-height:36px;padding:0 12px;color:var(--u-err);background:var(--u-soft)">삭제</button>' : e.plan ? '<button type="button" class="tag" data-plan="' + e.plan + '" style="border:0;cursor:pointer;min-height:36px;padding:0 12px;color:' + c.c + ';background:' + c.s + '">열기</button>' : e.give ? '<button type="button" class="tag" data-give="1" style="border:0;cursor:pointer;min-height:36px;padding:0 12px;color:' + c.c + ';background:' + c.s + '">열기</button>' : '') + '</div>'; }).join('')
        : '<span class="sub">이날 일정이 없습니다.</span>') + '</div>'
      + '<button type="button" class="btn" data-newcal="1">+ 일정 추가</button>' + (SLIM ? '' : '<button type="button" class="btn ghost" data-lockcal="1" data-ds-new="2026-11-27">잠금 화면 달력 만들기</button>') + '<div class="note"><span>' + (window.DS_MONEY_OFF ? '일정 · 계획을 모아 보여 줍니다.' : '일정 · 주고받은 돈 · 계획 · 고정비 결제일을 모아 보여 줍니다.') + '</span></div>' + errNote(['cal', 'env', 'proj']);
  }
  /* 잠금 화면 달력(2026-11-27 대표 「아이폰 · 갤럭시 잠금 화면에 이런 달력」 → 같은 날 「너무 따라 한 것 같다」로 가록 모양으로 새로): 이번 주 띠 · 다가오는 일정 타임라인(D-day) · 이번 달 · 올해 원형 진행 · 家 도장을 한 장의 그림으로 이 기기에서 그립니다.
     · 위쪽 약 4분의 1은 휴대폰 시계 자리로 비워 둡니다. 그림은 이 기기에서만 만들고 서버로 보내지 않습니다 — 저장 · 배경화면 설정은 이용자가 합니다.
     · 잠금 화면은 누구나 볼 수 있어, 돈이 오가는 일정(주고받은 돈 · 고정비 · 할부)은 기본으로 넣지 않고, 「점만」을 고르면 일정 이름 대신 색 점만 그립니다. */
  var LK = { th: 'dark', nm: 1, money: 0 };
  try { var lk0 = JSON.parse(localStorage.getItem('semteo.lockcal') || 'null'); if (lk0) LK = Object.assign(LK, lk0); } catch (e) {}
  function lkEvents() {
    var MONEY = { '일정': 0, '할 일': 0, '계획': 0 };
    return events().filter(function (e) { return C.on[e.sp] !== false && e.d && (LK.money || (e.k in MONEY)); });
  }
  function lkDraw() {
    var cv = document.createElement('canvas'), dpr = window.devicePixelRatio || 2, sw = screen.width || 390, shh = screen.height || 844;
    if (sw > shh) { var tt = sw; sw = shh; shh = tt; }
    var r = shh / sw; if (!(r > 1.5 && r < 2.4)) r = 2.165;
    var W = Math.min(1290, Math.max(1080, Math.round(sw * dpr))), H = Math.round(W * r), u = W / 390, L = 390, Hl = H / u;
    cv.width = W; cv.height = H; var g = cv.getContext('2d'); g.scale(u, u);
    var cs = getComputedStyle(document.documentElement), col = function (v, d) { var x = (cs.getPropertyValue(v) || '').trim(); return x || d; };
    var dark = LK.th === 'dark', BG = dark ? '#2B2622' : '#F3EEE3', INK = dark ? '#F3EEE3' : '#2B2622', MID = dark ? 'rgba(243,238,227,.62)' : 'rgba(43,38,34,.58)', CARD = dark ? 'rgba(255,255,255,.08)' : 'rgba(255,255,255,.72)', LINE = dark ? 'rgba(255,255,255,.12)' : 'rgba(43,38,34,.10)';
    var ACC = col('--u-acc', '#A8432F'), SC = { me: col('--s-me', '#A8432F'), fam: col('--s-fam', '#3C5A73'), store: col('--s-store', '#5F6E1E') };
    var F = '"Pretendard Variable",Pretendard,"Apple SD Gothic Neo",system-ui,sans-serif';
    var gr = g.createLinearGradient(0, 0, 0, Hl); gr.addColorStop(0, BG); gr.addColorStop(1, dark ? '#1E1A17' : '#EAE3D4'); g.fillStyle = gr; g.fillRect(0, 0, L, Hl);
    function rr(x, y, w, h, rad, fill) { g.beginPath(); g.moveTo(x + rad, y); g.arcTo(x + w, y, x + w, y + h, rad); g.arcTo(x + w, y + h, x, y + h, rad); g.arcTo(x, y + h, x, y, rad); g.arcTo(x, y, x + w, y, rad); g.closePath(); g.fillStyle = fill; g.fill(); }
    function tx(s, x, y, size, color, wt, al, maxW) { g.font = (wt || 500) + ' ' + size + 'px ' + F; g.fillStyle = color; g.textAlign = al || 'left'; g.textBaseline = 'middle'; var o = String(s), t = o; if (maxW && g.measureText(t).width > maxW) { while (t.length > 1 && g.measureText(t + '…').width > maxW) t = t.slice(0, -1); t += '…'; } g.fillText(t, x, y); }
    var ev = lkEvents(), byDay = {}; ev.forEach(function (e) { (byDay[e.d] = byDay[e.d] || []).push(e); });
    var now = new Date(), LG = document.documentElement.lang || 'ko', WD = [0, 1, 2, 3, 4, 5, 6].map(function (i) { return new Date(2026, 0, 4 + i).toLocaleDateString(LG, { weekday: 'narrow' }); }), MD = function (d) { return d.toLocaleDateString(LG, { month: 'short', day: 'numeric' }); }, pad2 = function (n) { return (n < 10 ? '0' : '') + n; };
    var y0 = Math.round(Hl * 0.27), M = 14, CW = L - M * 2;
    /* ① 이번 주 띠: 요일마다 세로 알약, 오늘은 인주색으로 채움, 일정은 아래 색 점 */
    var hA = 104; rr(M, y0, CW, hA, 24, CARD);
    var s0 = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay()), today = dk(now);
    tx('이번 주', M + 16, y0 + 17, 12.5, INK, 800); tx(MD(s0) + ' – ' + MD(new Date(s0.getFullYear(), s0.getMonth(), s0.getDate() + 6)), M + CW - 16, y0 + 17, 10, MID, 600, 'right');
    var pw = (CW - 32 - 6 * 6) / 7;
    for (var i = 0; i < 7; i++) { var dd = new Date(s0.getFullYear(), s0.getMonth(), s0.getDate() + i), key = dk(dd), isT = key === today, px = M + 16 + i * (pw + 6), py = y0 + 30, list = byDay[key] || [];
      rr(px, py, pw, 62, pw / 2, isT ? ACC : (dark ? 'rgba(255,255,255,.06)' : 'rgba(43,38,34,.05)'));
      tx(WD[i], px + pw / 2, py + 13, 8.5, isT ? 'rgba(255,255,255,.85)' : (i === 0 ? ACC : MID), 700, 'center');
      tx(dd.getDate(), px + pw / 2, py + 31, 15, isT ? '#fff' : INK, 800, 'center');
      list.slice(0, 3).forEach(function (e, k) { var n = Math.min(3, list.length); g.beginPath(); g.arc(px + pw / 2 + (k - (n - 1) / 2) * 6, py + 49, 2.1, 0, Math.PI * 2); g.fillStyle = isT ? '#fff' : (SC[e.sp] || ACC); g.fill(); }); }
    /* ② 다가오는 일정 — 세로 줄 타임라인, 왼쪽에 D-day */
    var up = ev.filter(function (e) { return e.d >= today; }).sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : 0; }).slice(0, 5);
    var yB = y0 + hA + 10, hB = 34 + Math.max(1, up.length) * 30; rr(M, yB, CW, hB, 24, CARD);
    tx('다가오는 일정', M + 16, yB + 18, 12.5, INK, 800);
    if (!up.length) tx('예정된 일정이 없습니다', M + 16, yB + 44, 10.5, MID, 500);
    else { g.fillStyle = LINE; g.fillRect(M + 66, yB + 40, 1.4, (up.length - 1) * 30 + 0.1); }
    up.forEach(function (e, k) { var yy = yB + 40 + k * 30, dd2 = Math.round((new Date(e.d + 'T12:00:00') - new Date(today + 'T12:00:00')) / 864e5), lab = dd2 === 0 ? '오늘' : 'D-' + dd2;
      tx(lab, M + 16, yy, 10, dd2 === 0 ? ACC : MID, 800);
      g.beginPath(); g.arc(M + 66.7, yy, 4.2, 0, Math.PI * 2); g.fillStyle = SC[e.sp] || ACC; g.fill();
      tx(LK.nm ? e.t : '일정', M + 80, yy, 11.5, INK, 650, 'left', CW - 140); tx(MD(new Date(e.d + 'T12:00:00')), M + CW - 16, yy, 9.5, MID, 600, 'right'); });
    /* ③ 이번 달 · 올해 — 원형 진행 두 개 */
    var yC = yB + hB + 10, hC = 92; rr(M, yC, CW, hC, 24, CARD);
    var ms = new Date(now.getFullYear(), now.getMonth(), 1), me2 = new Date(now.getFullYear(), now.getMonth() + 1, 1), ys = new Date(now.getFullYear(), 0, 1), ye = new Date(now.getFullYear() + 1, 0, 1);
    [[(now - ms) / (me2 - ms), now.toLocaleDateString(LG, { month: 'long' }), Math.ceil((me2 - now) / 864e5)], [(now - ys) / (ye - ys), String(now.getFullYear()), Math.ceil((ye - now) / 864e5)]].forEach(function (z, k) {
      var cx = M + 52 + k * (CW / 2), cy = yC + hC / 2, R = 26;
      g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.strokeStyle = LINE; g.stroke();
      g.beginPath(); g.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * z[0]); g.strokeStyle = k ? (SC.fam || ACC) : ACC; g.stroke();
      tx(Math.floor(z[0] * 100) + '%', cx, cy, 11, INK, 800, 'center');
      tx(z[1], cx + 40, cy - 9, 12, INK, 800); tx(z[2] + '일 남음', cx + 40, cy + 9, 9.5, MID, 600); });
    /* 가록 도장 — 오른쪽 아래 작은 家 */
    var sx = M + CW - 22, sy = yC + hC + 26; rr(sx - 14, sy - 14, 28, 28, 7, ACC); tx('家', sx, sy + 0.5, 15, '#fff', 700, 'center');
    return cv;
  }
  function lockOpen() {
    var cv = lkDraw(), url = cv.toDataURL('image/jpeg', 0.92);
    var seg = function (k, a, b, la, lb) { return '<div class="segx" role="group" style="display:grid;grid-template-columns:1fr 1fr;gap:6px">' + [[a, la], [b, lb]].map(function (x) { var on = LK[k] === x[0]; return '<button type="button" class="pill' + (on ? ' on' : '') + '" data-lkset="' + k + '" data-v="' + x[0] + '" aria-pressed="' + on + '" style="justify-content:center;min-height:44px">' + x[1] + '</button>'; }).join('') + '</div>'; };
    openSheet('<span class="grip"></span><div class="sh-h"><b>잠금 화면 달력</b>' + XB + '</div>'
      + '<div style="display:flex;justify-content:center"><img src="' + url + '" alt="잠금 화면 달력 미리 보기" style="width:min(62vw,240px);border-radius:22px;box-shadow:0 10px 30px -12px rgba(0,0,0,.35)"></div>'
      + seg('th', 'dark', 'light', '어둡게', '밝게') + seg('nm', 1, 0, '일정 이름', '점만')
      + '<label class="ck" style="align-self:flex-start"><input type="checkbox" data-lkmoney="1"' + (LK.money ? ' checked' : '') + '> 돈이 오가는 일정도 넣기</label>'
      + '<span class="sub">잠금 화면은 누구나 볼 수 있습니다. 넣을 내용을 확인하시길 바랍니다.</span>'
      + '<button type="button" class="btn" data-lksave="1">그림 저장</button>'
      + lkGuide()
      );
  }
  /* 배경화면으로 넣는 법 — 아이폰 · 갤럭시 차례대로(2026-11-27 대표 「단축어 실행하고 하는 거 iOS · 안드로이드 기준으로 가이드」). 화면 이름은 OS 판에 따라 조금 다를 수 있습니다 */
  var LKOS = /Android/i.test(navigator.userAgent) ? 'and' : 'ios';
  function lkGuide() {
    var st = function (L) { return '<ol class="lk-st">' + L.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ol>'; };
    var ios = '<b class="lk-h">처음 한 번 — 「가록 잠금 화면」 단축어 만들기</b>' + st(['「단축어」 앱을 열고 오른쪽 위 「＋」를 누릅니다.', '「동작 추가」 검색 칸에 「최근 사진」을 넣고 「최근 사진 가져오기」를 고릅니다. 개수는 1, 「스크린샷 포함」은 끕니다.', '다시 검색 칸에 「배경화면」을 넣고, 사진을 배경화면으로 설정하는 동작을 고릅니다. 위치는 「잠금 화면」, 「미리보기 보기」는 끕니다.', '이름을 「가록 잠금 화면」으로 바꾸고 「완료」를 누릅니다.'])
      + '<b class="lk-h">그다음부터 — 일정이 바뀔 때마다</b>' + st(['여기서 「그림 저장」 → 「이미지 저장」을 누릅니다.', '「가록 잠금 화면」 단축어를 실행합니다(홈 화면 위젯 · Siri 「가록 잠금 화면」).', '처음 실행할 때 사진 접근 허용을 묻습니다. 「허용」을 누르시길 바랍니다.'])
      + '<span class="sub">단축어는 가장 최근 사진을 씁니다. 저장한 뒤 다른 사진을 찍기 전에 실행하시길 바랍니다.</span>';
    var and = '<b class="lk-h">갤럭시 · 안드로이드</b>' + st(['여기서 「그림 저장」을 누르면 그림이 「다운로드」에 저장됩니다.', '「갤러리」 앱에서 그 그림을 엽니다(앨범 「다운로드」).', '오른쪽 아래 「⋮」 → 「배경화면으로 설정」 → 「잠금 화면」 → 「완료」를 누릅니다.'])
      + '<span class="sub">일정이 바뀌면 다시 만들어 같은 순서로 바꾸시길 바랍니다.</span>';
    return '<div class="card lk-g" style="gap:10px"><div class="segx" role="group" style="display:grid;grid-template-columns:1fr 1fr;gap:6px">' + [['ios', '아이폰'], ['and', '갤럭시 · 안드로이드']].map(function (x) { var on = LKOS === x[0]; return '<button type="button" class="pill' + (on ? ' on' : '') + '" data-lkos="' + x[0] + '" aria-pressed="' + on + '" style="justify-content:center;min-height:44px">' + x[1] + '</button>'; }).join('') + '</div>'
      + '<div data-lkos-b="ios"' + (LKOS === 'ios' ? '' : ' hidden') + ' style="display:flex;flex-direction:column;gap:8px">' + ios + '</div><div data-lkos-b="and"' + (LKOS === 'and' ? '' : ' hidden') + ' style="display:flex;flex-direction:column;gap:8px">' + and + '</div>'
      + '<style>.lk-g [hidden]{display:none!important}.lk-h{font-size:14.5px}.lk-st{margin:0;padding-left:20px;display:flex;flex-direction:column;gap:6px;font-size:14px;line-height:1.5}</style></div>';
  }
  function lkOs(v) { LKOS = v; document.querySelectorAll('[data-lkos]').forEach(function (b) { var on = b.getAttribute('data-lkos') === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }); document.querySelectorAll('[data-lkos-b]').forEach(function (d) { d.hidden = d.getAttribute('data-lkos-b') !== v; }); }
  function lockSave() {
    var cv = lkDraw(), nm = 'galog-lockscreen-' + TODAY + '.png';
    cv.toBlob(function (b) {
      if (!b) { toast('그림을 만들지 못했습니다'); return; }
      try { var f = new File([b], nm, { type: 'image/png' }); if (!/Android/i.test(navigator.userAgent) && navigator.canShare && navigator.canShare({ files: [f] })) { navigator.share({ files: [f] }).catch(function () {}); return; } } catch (e) {}
      var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = nm; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 800); toast('그림을 저장했습니다');
    }, 'image/png');
  }
  function lockSet(k, v) { LK[k] = v; try { localStorage.setItem('semteo.lockcal', JSON.stringify(LK)); } catch (e) {} lockOpen(); }
  function memAv(t) { return '<span style="width:38px;height:38px;border-radius:50%;background:var(--sp-soft);color:var(--sp);font-weight:800;display:flex;align-items:center;justify-content:center;flex:none">' + esc(t) + '</span>'; }
  /* 리디자인(2026-11-25 — 시안 「설정」): 맨 위 2칸 그림 카드 — 누르면 그 설정 창(예전 동작 그대로) */
  function setTiles(k) {
    if (!window.GR) return '';
    /* 시안 「설정」: 칸마다 작은 그림(분류 색 점 · 카드 겹침 · 최근 6개월 고정비 막대 · 공간 색 점) — 2026-11-27 */
    var dots = function (cs) { return '<span class="gr-viz" aria-hidden="true">' + cs.map(function (c) { return '<i style="--c:' + c + '"></i>'; }).join('') + '</span>'; };
    var PMC = ['#1F1B16', '#A8432F', '#3C5A73'], pms = pmList();
    var pmViz = pms.length ? '<span class="gr-viz cards" aria-hidden="true">' + pms.slice(0, 3).map(function (x, i) { return '<i style="--c:' + PMC[i] + ';background:' + PMC[i] + ';left:' + (i * 16) + 'px;top:' + (i * 2) + 'px"></i>'; }).join('') + '</span>' : '';
    var fxM = []; for (var fi = 5; fi >= 0; fi--) fxM.push(fixedSum(monthStart(YM, fi).slice(0, 7)) || 0); var fxMx = Math.max.apply(null, fxM.concat([1]));
    var SPC = { me: 'var(--s-me)', fam: 'var(--s-fam)', grp: 'var(--s-plan)', store: 'var(--s-store)' };
    var L = [{ i: 'tag', c: 'var(--s-me)', t: '분류 동그라미', v: (EXP.length + INC.length) + '개', sub: '지출 ' + EXP.length + ' · 수입 ' + INC.length, attrs: 'data-bdgset="1"', viz: dots(CATC.slice(0, 5)) },
      { i: 'card', c: 'var(--s-fam)', t: '결제 수단', v: pms.length + '개', sub: '카드 · 계좌 · 혜택', attrs: 'data-pmed=""', viz: pmViz }].filter(function (x) { return !(OFF.pay && x.i === 'card'); });
    if (k === 'me') L.push({ i: 'cal', c: 'var(--s-plan)', t: '고정비', v: W(fixedSum()), sub: '매달 나가는 돈', attrs: 'data-mgo="fixed"', viz: fxM.some(function (v) { return v > 0; }) ? '<span class="gr-viz bars" aria-hidden="true">' + fxM.map(function (v) { return '<i style="--c:var(--s-plan);--h:' + Math.max(12, Math.round(v / fxMx * 100)) + '%"></i>'; }).join('') + '</span>' : '' });
    /* 「공간」 칸은 화면에서 뺌(2026-12-03 대표 「이건 없애도 될 듯」) — 가족 만들기 · 이름 · 구성원은 맨 위 가족 칸(밀기 · 「편집」 · 「가족 추가」)에서. 공간 관리 창(순서 · 삭제)은 그대로 두고 도움말 · 전체 기능 보기에서 열림(아래 보이지 않는 단추) */
    if (false) L.push({ i: 'paw', c: 'var(--s-store)', t: '공간', v: spaces().filter(function (x) { return !(SLIM && x.kind === 'store'); }).length + '개', sub: '만들기 · 이름 · 순서', attrs: 'data-spmanage="1"', viz: dots(spaces().slice(0, 6).map(function (x) { return SPC[x.kind] || 'var(--s-fam)'; })) });
    return GR.head('가계부 구성') + GR.tiles(L) + '<button type="button" hidden data-spmanage="1" aria-hidden="true" tabindex="-1"></button>';
  }
  /* 휴대폰 캘린더에 넣기(2026-11-28 대표 「앱 기준 시스템 캘린더 — 1번만」): 이번 달을 보고 있을 때 가계부 캘린더의 오늘부터 앞으로의 일정을 넘김.
     제목 · 날짜 · 시각만(금액 · 메모는 넣지 않음 — 제목 속 금액도 뺌). 넣고 맞추는 일은 datasmith-devcal.js 가 휴대폰 안에서 */
  function devcalSync() {
    try {
      if (!window.DS_DEVCAL || !DS_DEVCAL.enabled() || YM !== TODAY.slice(0, 7)) return;
      var seen = {}, L = events().filter(function (e) { return e.d >= TODAY; }).map(function (e) {
        var t = String(e.t || '').replace(/\s*[·-]?\s*[₩$]\s?[\d,]+원?/g, '').replace(/\s*[\d,]{4,}원/g, '').trim() || '일정';
        var tm = /^\d{1,2}:\d{2}/.test(e.when || '') ? String(e.when).slice(0, 5) : '';
        var uid = (e.k || '') + '|' + e.d + '|' + t + '|' + tm; if (seen[uid]) return null; seen[uid] = 1;
        return { uid: uid, t: t, d: e.d, time: tm };
      }).filter(Boolean);
      DS_DEVCAL.sync(L);
    } catch (e) {}
  }
  function vSet() {
    var k = S.sp, c = SP[k], L = curLook();
    var icons = Object.keys(ICONS).map(function (n) { return '<button type="button" class="ib' + (!L.photo && L.icon === n ? ' on' : '') + '" data-icon="' + n + '" aria-label="그림 ' + ICON_NAME[n] + '"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + ICONS[n] + '"/></svg></button>'; }).join('')
      + '<button type="button" class="ib' + (!L.photo && !L.icon ? ' on' : '') + '" data-icon="" aria-label="글자로"><b style="font-size:14px">' + c.name.slice(-2) + '</b></button>';
    var cur = (L.color || '').toLowerCase(), inSw = SWATCH.some(function (h) { return h.toLowerCase() === cur; });
    var sw = SWATCH.map(function (h) { var on = cur === h.toLowerCase(); return '<button type="button" class="sw' + (on ? ' on' : '') + '" data-color="' + h + '" style="background:' + h + '" aria-label="색 ' + h + '" aria-pressed="' + on + '">' + (on ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>' : '') + '</button>'; }).join('')
      + '<label class="sw pick' + (cur && !inSw ? ' on' : '') + '" aria-label="색 직접 선택"><input type="color" id="colorIn" value="' + (L.color || '#2b4c7e') + '"><span>+</span></label>';
    var mem;
    /* 함께 쓰는 사람 · 분류는 「설정」에(2026-11-23 대표 「관리 > 기록 — 기록에 관한 모든 것」 — 「기록」 탭에는 기록 목록만) */
    if (k === 'fam') { var fsp0 = curSpace(); mem = '<div id="set-people">' + famMemCard(fsp0) + '</div>' + (fsp0 && fsp0.led && fsp0.led === X.pid ? '<div id="set-cats" style="display:flex;flex-direction:column;gap:12px">' + mBody('cats') + '</div>' : ''); }
    else if (k === 'me') {
      var ppl = famPeople(), shares = {}; X.shared.forEach(function (o) { shares[o.id] = 1; });
      mem = '<div class="card"><b style="font-size:16px">함께 쓰는 사람</b><span class="sub">「나」는 나만 쓰는 공간입니다. 가족 · 모임과 함께 쓰려면 그 공간에서 초대하시길 바랍니다.</span></div>'
        ;   /* 2026-11-23 대표 「없애」: 예전 방식 「내 가계부 전체 보여 주기」 칸을 가계부에서 뺌 — 켜 둔 설정 · 기록은 그대로, 끄기는 내 계정 › 함께 쓰기의 가계부 스위치 */
    } else {
      mem = X.pid ? '<div id="set-staff" style="display:flex;flex-direction:column;gap:12px">' + mBody('staff') + '</div><div id="set-cats" style="display:flex;flex-direction:column;gap:12px">' + mBody('cats') + '</div>' : '';
    }
    return setTiles(k) + (window.DS_DEVCAL && DS_DEVCAL.on() ? DS_DEVCAL.card() : '')   /* 휴대폰 캘린더에 넣기 — 가록 앱에서만(datasmith-devcal.js) */
      + '<div class="card" style="gap:12px"><div class="row" style="justify-content:flex-start;gap:14px">' + avatar(k, 72)
      + '<span style="display:flex;flex-direction:column;gap:8px"><span class="dsq-row"><b style="font-size:16px">' + c.name + ' 공간 그림</b>' + '<details class="dsq"><summary aria-label="설명 보기">?</summary><div>공간 그림과 색은 내 계정에 저장되어 휴대폰 · 컴퓨터에서 같게 보입니다. 함께 쓰는 사람에게는 보이지 않습니다.</div></details>' + '</span><span style="display:flex;gap:6px;flex-wrap:wrap"><label class="pill">사진 선택<input type="file" id="photoIn" accept="image/*" hidden></label>' + (L.photo ? '<button type="button" class="pill" data-nophoto="1">사진 빼기</button>' : '') + '</span></span></div>'
      + '<div style="display:flex;gap:8px;flex-wrap:wrap">' + icons + '</div></div>'
      + '<div class="card" style="gap:12px"><div class="row"><b style="font-size:16px">공간 색</b><span class="sub">막대 · 단추 · 캘린더 점</span></div><div style="display:flex;flex-wrap:wrap;gap:10px">' + sw + '</div>'
      + (L.color ? '<button type="button" class="lnk" data-color="" style="align-self:flex-start;min-height:36px;padding:4px 0">처음 색으로</button>' : '') + '</div>' + mem + (k === 'me' ? surSetCard() : '') + (k === 'me' || k === 'all' ? pmCard() : '') + trashCard() + (window.DS_THEME && DS_THEME.mountFs ? (setTimeout(function () { var fe = document.getElementById('ledFs'); if (fe && !fe.firstChild) DS_THEME.mountFs(fe); }, 0), '<div class="card" id="ledFs" data-ds-new="2026-11-23" style="gap:8px"></div>') : '')
      + '<button type="button" class="card link" data-bdgset="1" data-ds-new="2026-11-19" style="flex-direction:row;align-items:center;gap:12px">' + badge('식비', 'food') + badge('교통', 'transport') + badge('전자기기', 'electronics') + '<span style="flex:1;display:flex;flex-direction:column"><b style="font-size:16px">분류 동그라미 꾸미기</b><span class="sub">목록 앞 동그라미의 글자 · 색을 분류마다 정합니다</span></span><span aria-hidden="true" style="color:var(--u-mid)">›</span></button>';
  }
  function sheetBadges() {
    var G = [['지출 분류', EXP.filter(function (c) { return c[0] !== 'bizexp'; }).concat([['fixed', '고정비']])], ['수입 분류', INC], ['자산 분류', ASSET_CATS]];
    openSheet('<span class="grip"></span><div class="sh-h"><b>분류 동그라미 꾸미기</b>' + XB + '</div>'
      + '<span class="sub">글자는 두 자까지(이모지도 됩니다). 비워 두면 분류 이름의 첫 글자입니다.</span>'
      + G.map(function (g) { return '<b style="font-size:15px">' + g[0] + '</b>' + g[1].map(function (c) { var lk = CLOOK[c[0]] || {};
          return '<div class="row" style="gap:10px;border-top:1px solid var(--u-hair);padding-top:10px" data-bdrow="' + c[0] + '"><span data-bdprev="' + c[0] + '">' + badge(c[1], c[0]) + '</span><b style="flex:1;font-size:14.5px;min-width:0">' + esc(c[1]) + '</b>'
            + '<input type="text" data-bdt="' + c[0] + '" maxlength="4" value="' + esc(lk.t || '') + '" placeholder="' + esc(Array.from(c[1])[0]) + '" aria-label="' + esc(c[1]) + ' 동그라미 글자" style="width:64px;min-height:44px;border-radius:12px;border:1px solid var(--u-hair2);padding:0 8px;text-align:center;background:var(--u-surf);color:var(--u-ink);font:inherit;font-size:16px">'
            + '<label class="sw pick" aria-label="' + esc(c[1]) + ' 동그라미 색" style="width:40px;height:40px;flex:none"><input type="color" data-bdc="' + c[0] + '" value="' + (lk.c || '#2b4c7e') + '"><span>' + (lk.c ? '' : '+') + '</span></label></div>'; }).join(''); }).join('')
      + '<button type="button" class="btn" data-bdsave="1">저장</button><button type="button" class="lnk" data-bdreset="1" style="align-self:center">모두 처음대로</button>');
  }
  function bdgRead() {
    var m = {}; document.querySelectorAll('[data-bdrow]').forEach(function (r) { var k = r.getAttribute('data-bdrow'), t = r.querySelector('[data-bdt]'), c = r.querySelector('[data-bdc]'), o = {};
      var tv = String(t.value || '').trim(); if (tv) o.t = Array.from(tv).slice(0, 2).join('');
      if (c.getAttribute('data-touched') || (CLOOK[k] && CLOOK[k].c)) o.c = c.value;
      if (o.t || o.c) m[k] = o; });
    return m;
  }
  document.addEventListener('input', function (ev) { var t = ev.target; if (!t || !t.closest || !t.closest('[data-bdrow]')) return; if (t.hasAttribute('data-bdc')) t.setAttribute('data-touched', '1');
    var r = t.closest('[data-bdrow]'), k = r.getAttribute('data-bdrow'), keep = CLOOK; CLOOK = Object.assign({}, CLOOK, bdgRead()); var pv = r.querySelector('[data-bdprev]'); if (pv) pv.innerHTML = badge(r.querySelector('b').textContent, k); CLOOK = keep; }, true);
  async function bdgSave(btn, reset) {
    if (S.busy) return; var m = reset ? {} : bdgRead();
    S.busy = true; btn.disabled = true;
    try { await syncOp('prefs', 'ledger-badges', { map: m, updatedAt: new Date().toISOString() }); CLOOK = m; S.busy = false; closeSheet(); render(); toast(reset ? '처음대로 되돌렸습니다' : '저장했습니다'); }
    catch (er) { S.busy = false; btn.disabled = false; toast('저장하지 못했습니다'); }
  }
  /* 기록으로 본 흐름(2026-11-21 대표 지시 — datasmith-signals.js · ledger/signals.js, 「나」의 가계부 기록을 이 기기에서 살펴봄) */
  function flowCard() { return window.DS_SIGNALS && S.sp !== 'fam' && S.sp !== 'store' ? '<div class="row" style="margin:2px 2px -4px" data-ds-new="2026-11-21"><b style="font-size:15px" id="lgFlow">기록으로 본 흐름</b></div>' + window.DS_SIGNALS.cardHtml('ledger') : ''; }
  /* 연말정산 카드 사용(2026-11-22 대표 지시 — 참고용). 총급여는 이 기기에만 저장(서버로 보내지 않음 — 서버 저장은 처리방침에 항목을 더한 판에서만).
     올해 「카드」로 기록한 내 지출을 신용 · 체크 · 구분 안 함으로 나눠, 총급여의 25%(공제 기준선)와 견주고, 연도별 기준표(TAXR)가 있는 해만 자녀 수별 기본 한도 안의 예상 카드 소득공제(참고)를 보입니다. 세액은 계산하지 않습니다.
     주거 · 관리, 사업 경비, 고정비 분류는 공제에서 빠지는 지출(관리비 · 공과금 · 통신 · 보험료 등)이 많아 넣지 않습니다. 현금 · 간편결제도 넣지 않습니다. */
  /* 내 결제 수단(2026-11-22 대표 지시 「설정에서 자주 쓰는 결제 수단 · 카드 혜택 · 계좌를 적어 두면 기록할 때 기본값」).
     기본은 이 기기에만 저장(semteo.paymethods). 12월 23일(처리방침 12월 16일판 3-3)부터 동의한 사람만 내 계정에도(아래 PSYNC_FROM). { id, name, pay, ck, def, ben: { type: 'discount' | 'point', rate(%), cap(월 원), min(전월 실적 원), cats[] } } */
  var PMK = 'semteo.paymethods';
  function pmList() { try { var a = JSON.parse(localStorage.getItem(PMK) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function pmSave(a) { try { localStorage.setItem(PMK, JSON.stringify(a)); } catch (e) {} }
  /* 다른 기기에서도 보기(선택, 2026-11-22 대표 지시 「다른 기기에도 — 사용자 편의 극대화」): 처리방침 12월 16일판 3-3 시행일(PSYNC_FROM)부터,
     이용자가 동의 창에서 「동의하고 켜기」를 누른 경우에만 결제 수단 · 카드 혜택 · 총급여 · 자녀 수를 내 계정(prefs/ledger-private, 본인만)에 저장. 끄면 계정 사본을 지우고 이 기기 것은 둠 */
  var PSYNC_FROM = '2026-12-23';
  /* 닫음(2026-11-29 대표 「결제 수단 닫았으니까 필요 없는 건 지워 줘」): 결제 수단 화면이 닫혀 이 설정을 켤 자리가 없음 — 계정에 저장한 사람 0명 확인. 다시 열려면 PSYNC_OFF = false + 처리방침부터 */
  var PSYNC_OFF = true;
  function psyncOpen() { return !PSYNC_OFF && (TODAY >= PSYNC_FROM || !!(window.DS_EARLY && DS_EARLY.on())); }   /* 시험 계정은 날짜 전에도(2026-11-24, datasmith-early.js) */
  function psyncOn() { try { return psyncOpen() && localStorage.getItem('semteo.psync') === '1'; } catch (e) { return false; } }
  function privAdopt(v) {
    if (!psyncOpen()) return;
    try {
      var la = +(localStorage.getItem('semteo.psync.at') || 0); if (la > (+v.at || 0) && localStorage.getItem('semteo.psync') === '1') return;
      if (Array.isArray(v.pm)) localStorage.setItem(PMK, JSON.stringify(v.pm));
      if (v.gross) localStorage.setItem('semteo.taxgross', String(v.gross)); else localStorage.removeItem('semteo.taxgross');
      localStorage.setItem('semteo.taxkids', String(+v.kids || 0)); localStorage.setItem('semteo.psync', '1'); localStorage.setItem('semteo.psync.at', String(+v.at || Date.now()));
    } catch (e) {}
  }
  function privVal(consentAt) { var g = 0, k = 0; try { g = +(localStorage.getItem('semteo.taxgross') || 0) || 0; k = +(localStorage.getItem('semteo.taxkids') || 0) || 0; } catch (e) {} return { pm: pmList(), gross: g, kids: k, consentAt: consentAt, at: Date.now() }; }
  function privPush() {
    if (!psyncOn()) return; var ca = ''; try { ca = localStorage.getItem('semteo.psync.ca') || ''; } catch (e) {}
    var v = privVal(ca || new Date().toISOString()); try { localStorage.setItem('semteo.psync.at', String(v.at)); } catch (e) {}
    syncOp('prefs', 'ledger-private', v).catch(function () { toast('계정에 저장하지 못했습니다. 이 기기에는 저장했습니다'); });
  }
  function privWhere() { return psyncOn() ? '이 기기와 내 계정에 저장합니다(본인만 봄).' : '이 기기에만 저장합니다.'; }
  function psyncRow() {
    if (PSYNC_OFF) return '';
    if (!psyncOpen()) return '<div class="row" style="border-top:1px solid var(--u-hair);padding-top:10px"><span class="sub">2026년 12월 23일부터는 동의하시면 이 정보를 계정에도 저장해 다른 기기에서도 볼 수 있습니다(개인정보 처리방침 개정). 지금은 이 기기에만 저장합니다.</span></div>';   /* 날짜 전 안내(2026-11-26 대표 「개편 전에 받는 분도 알 수 있게」) */
    return '<div class="row" style="border-top:1px solid var(--u-hair);padding-top:10px"><span style="display:flex;flex-direction:column"><b style="font-size:14.5px">다른 기기에서도 보기</b><span class="sub">' + (psyncOn() ? '켜짐 · 내 계정에 저장 중' : '꺼짐 · 이 기기에만 저장') + '</span></span><button type="button" class="pill" data-psync="' + (psyncOn() ? 'off' : 'on') + '">' + (psyncOn() ? '끄기' : '켜기') + '</button></div>';
  }
  function psyncSheet() {
    openSheet('<span class="grip"></span><div class="sh-h"><b>다른 기기에서도 보기</b>' + XB + '</div>'
      + '<span class="sub">켜시면 아래 정보를 내 계정에 저장해 휴대폰 · 컴퓨터 어디서나 같게 보여 드립니다. 동의하지 않으셔도 이 기기에서는 지금처럼 쓸 수 있습니다.</span>'
      + '<div class="card" style="gap:6px"><b>저장하는 정보</b><span class="sub">내 결제 수단(이름 · 종류 · 신용/체크 · 기본 여부), 카드 혜택 조건(할인 · 적립, 비율, 한 달 최대, 전월 실적 조건, 혜택 분류), 연말정산 참고용 총급여 · 자녀 수</span>'
      + '<b>이용 목적</b><span class="sub">여러 기기에서 같은 설정 보기, 카드 혜택 현황 · 연말정산 카드 사용(참고) 계산. 본인만 보며 함께 쓰는 사람 · 운영자에게 보이지 않고, 광고 · 분석 · AI 학습에 쓰지 않습니다.</span>'
      + '<b>보관 기간</b><span class="sub">「끄기」를 누르거나 탈퇴할 때까지. 끄면 계정의 사본을 바로 지우고 이 기기의 정보는 그대로 둡니다.</span>'
      + '<b>동의하지 않을 권리</b><span class="sub">동의하지 않아도 가계부의 다른 기능을 쓰는 데 제한이 없습니다.</span></div>'
      + '<span class="sub">카드 번호 · 계좌 번호는 받지 않습니다. 이름 칸에도 적지 않으시길 바랍니다. 자세한 내용은 <a href="/policies/privacy.html" target="_blank" rel="noopener" style="color:var(--u-acc)">개인정보 처리방침</a> 3-3을 따릅니다.</span>'
      + '<div class="row" style="gap:8px"><button type="button" class="btn ghost" data-close="1">취소</button><button type="button" class="btn sp" data-psyncok="1">동의하고 켜기</button></div>');
  }
  /* 결제 수단 이름 맞추기 — 이름을 바꾼 뒤에도 예전 이름으로 남은 기록이 같은 카드로 셈해지게(alias, 2026-11-23 대표 「카드가 1개 이상이면 · 로직 다 연계」) */
  function pmMatch(m, nm) { nm = String(nm || '').trim(); return !!nm && !!m && (m.name === nm || (m.alias || []).indexOf(nm) >= 0); }
  function pmByName(nm) { return pmList().filter(function (m) { return pmMatch(m, nm); })[0] || null; }
  function pmInText(t) { var k = String(t || '').replace(/\s+/g, ''); if (!k) return null; return pmList().slice().sort(function (a, b) { return b.name.length - a.name.length; }).filter(function (m) { return m.name.replace(/\s+/g, '').length >= 2 && k.indexOf(m.name.replace(/\s+/g, '')) >= 0; })[0] || null; }
  /* 고른 카드에 가게 이름 할인(메모 낱말)이 있으면 지출 창에서 알려 줌 — 메모에 가게 이름이 없으면 그 할인으로 셀 수 없어서(2026-11-23 대표 「안내 문구 꼭」) */
  /* 저장 전 미리 보기(2026-11-23 대표 「ㅇㅋ」): 지금 창의 금액 · 날짜 · 분류 · 메모로 이번 달 혜택 계산을 한 번 더 돌려, 이 결제가 어느 혜택 줄에 얼마나 붙는지 보여 줌. 저장하지 않음 */
  function pmPrevText() {
    if (!$('pmPrev') || !$('fPay') || $('fPay').value !== 'card') return '';
    var on = document.querySelector('[data-pmpick].on'), m = on ? pmList().filter(function (x) { return x.id === on.getAttribute('data-pmpick'); })[0] : pmByName(val('fPayFrom'));
    var b = m && pmNorm(m.ben); if (!b || !b.rules.length) return '';
    var amt = +String(val('fAmt') || '').replace(/[^0-9]/g, ''), d = val('fDate') || TODAY;
    if (!amt) return '금액을 넣으면 이 결제에 붙는 「' + m.name + '」 혜택을 미리 보여 드립니다.';
    var edit = document.querySelector('[data-upd="book"]') ? S.edit : null, er = edit ? X.book.filter(function (x) { return x.id === edit; })[0] : null;
    var tx = { id: '__pv', kind: 'expense', pay: 'card', payFrom: m.name, date: d, amount: amt, category: val('fCat'), memo: val('fMemo'), inst: er && er.inst, createdAt: er ? er.createdAt : '9999' };
    var c = benCalc(m, d.slice(0, 7), tx, edit), k = c && c.pick; if (!k) return '';
    var word = b.type === 'point' ? '적립' : '할인', nm = function (i) { var r = b.rules[i]; return r.label || ruleText(r); };
    if (k.noPrev) return '이 결제: 「' + m.name + '」 지난달 실적이 조건에 못 미쳐 이번 달 ' + word + '이 없을 수 있습니다.';
    if (k.inst) return '이 결제: 할부라 「' + m.name + '」 혜택에서 제외합니다.';
    if (k.best >= 0) { var r0 = b.rules[k.best]; return '이 결제: 「' + nm(k.best) + '」 ' + (r0.kind === 'fix' ? '건당 ' + W(r0.val) : (+r0.val) + '%') + ' · 약 ' + W(k.bv) + ' ' + word + '(예상)'; }
    if (k.hits.length) return '이 결제: 「' + nm(k.hits[0]) + '」에 해당하지만 한도 · 횟수 · 최소 결제 조건으로 ' + word + '이 더해지지 않습니다.';
    return '이 결제: 「' + m.name + '」 혜택 줄에 해당하지 않습니다. 가게 할인이면 메모에 가게 이름을 넣어 보시길 바랍니다.';
  }
  function pmPrevUpd() { var e = $('pmPrev'); if (!e) return; var t = pmPrevText(); e.style.display = t ? '' : 'none'; var sp = e.querySelector('span'); if (sp) sp.textContent = t; }
  ['input', 'change', 'click'].forEach(function (ev) { document.addEventListener(ev, function () { setTimeout(function () { if ($('pmPrev')) pmPrevUpd(); }, 0); }, true); });
  function pmWordHint(m) {
    var b = m && pmNorm(m.ben); if (!b) return '';
    var ws = []; b.rules.forEach(function (r) { (r.words || []).forEach(function (w) { if (ws.indexOf(w) < 0) ws.push(w); }); });
    if (!ws.length) return '';
    return '이 카드의 가게 할인은 메모에 「' + ws.slice(0, 6).join(' · ') + (ws.length > 6 ? ' 등' : '') + '」 가운데 하나가 있거나, 저장할 때 확인 창에서 혜택 줄을 골라 둔 낱말이어야 셉니다. 한 번 고른 낱말은 다음부터 저절로 셉니다.';
  }
  function pmDef() { return pmList().filter(function (m) { return m.def; })[0] || null; }
  /* 카드 혜택 구조(2026-11-22 대표 지시 「국내 모든 카드의 혜택이 반영될 수 있게」).
     카드 ben = { type: 'discount'|'point', rules: [줄…], cap: 통합 월 최대(원, 0=없음), minPrev: 전월 실적(원, 0=없음), tiers: [{ min, cap }](실적 구간별 통합 한도 — 있으면 minPrev 대신), excl: [실적에서 빼는 분류], exInst: 할부는 혜택 빼기 }
     줄 = { label, kind: 'pct'|'fix'(건당 원), val, match: 'all'|'rest'(다른 줄 대상이 아닌 것)|'cats'|'words', cats: [], words: [], minAmt: 건당 최소, maxPer: 건당 최대, cap: 줄 월 최대, cnt: 월 횟수, dayCnt: 하루 횟수, days: ''|'weekday'|'weekend' }
     예전 한 줄 형식 { type, rate, cap, min, cats } 은 읽을 때만 새 형식으로 바꿔 보여 줌(저장은 이용자가 「저장」을 누를 때). */
  function pmNorm(b) {
    if (!b) return null;
    if (Array.isArray(b.rules)) return b;
    if (!b.rate) return null;
    return { type: b.type || 'discount', rules: [{ label: '', kind: 'pct', val: +b.rate || 0, match: b.cats && b.cats.length ? 'cats' : 'all', cats: (b.cats || []).slice(), words: [], minAmt: 0, maxPer: 0, cap: 0, cnt: 0, dayCnt: 0, days: '' }], cap: +b.cap || 0, minPrev: +b.min || 0, tiers: [], excl: [], exInst: false };
  }
  /* 혜택 크기와 조건만(이름 · 대상 빼고) — 보고서 줄에서 이름 뒤에 붙임(2026-11-23: 「나머지 모든 결제 · 나머지 모든 결제 0.7%」처럼 겹치던 것) */
  function ruleRate(r) {
    var ex = [r.minAmt ? '건당 ' + W(r.minAmt) + ' 이상' : '', r.maxPer ? '건당 최대 ' + W(r.maxPer) : '', r.cap ? '월 최대 ' + W(r.cap) : '', r.cnt ? '월 ' + r.cnt + '회' : '', r.dayCnt ? '하루 ' + r.dayCnt + '회' : '', r.days === 'weekday' ? '평일' : r.days === 'weekend' ? '주말' : ''].filter(Boolean);
    return (r.kind === 'fix' ? '건당 ' + W(r.val) : (+r.val) + '%') + (ex.length ? ' (' + ex.join(' · ') + ')' : '');
  }
  function ruleText(r) {
    var tgt = r.match === 'all' ? '모든 결제' : r.match === 'rest' ? '나머지 모든 결제' : (r.cats || []).map(function (c) { return CATN[c] || c; }).concat((r.words || []).length ? ['메모 「' + r.words.join(' · ') + '」'] : []).join(' · ');
    var v = r.kind === 'fix' ? '건당 ' + W(r.val) : (+r.val) + '%';
    var ex = [r.minAmt ? '건당 ' + W(r.minAmt) + ' 이상' : '', r.maxPer ? '건당 최대 ' + W(r.maxPer) : '', r.cap ? '월 최대 ' + W(r.cap) : '', r.cnt ? '월 ' + r.cnt + '회' : '', r.dayCnt ? '하루 ' + r.dayCnt + '회' : '', r.days === 'weekday' ? '평일' : r.days === 'weekend' ? '주말' : ''].filter(Boolean);
    return (r.label ? r.label + ' · ' : '') + tgt + ' ' + v + (ex.length ? ' (' + ex.join(' · ') + ')' : '');
  }
  function pmCard() {
    if (OFF.pay) return '';
    var L = pmList();
    return '<div class="card" style="gap:10px" data-ds-new="2026-11-22"><div class="row"><span class="dsq-row" style="flex:1;min-width:0"><b style="font-size:16px">내 결제 수단</b>' + '<details class="dsq"><summary aria-label="설명 보기">?</summary><div>자주 쓰는 카드 · 통장을 적어 두면 지출을 기록할 때 「기본」으로 먼저 골라 둡니다. 카드 혜택(할인 · 적립)을 적으면 통계에서 이번 달 혜택 현황을 보여 드립니다.<br>결제 수단과 혜택 정보는 ' + privWhere() + (psyncOpen() ? '' : ' 2026년 12월 23일부터 따로 동의하시면 다른 기기에서도 같은 정보를 볼 수 있습니다.') + '</div></details>' + '</span><button type="button" class="lnk" data-pmed="">+ 결제 수단</button></div>'
      + (L.length ? '<div class="list">' + L.map(function (m) {
          var bn = pmNorm(m.ben), b = bn && bn.rules.length ? ' · ' + (bn.type === 'point' ? '적립' : '할인') + ' 혜택 ' + bn.rules.length + '줄' + (bn.cap ? ' (통합 월 최대 ' + W(bn.cap) + ')' : '') : '';
          return editBtn('data-pmed', m.id, esc(m.name) + (m.def ? ' <span class="sub">기본</span>' : ''), esc(payLabel(m.pay, m.ck) || '') + b, '', badge(m.name, 'etc'));
        }).join('') + '</div>' : '<span class="sub">카드 · 통장을 적어 두면 기록할 때 먼저 골라 둡니다.</span>')
      + psyncRow() + '</div>';
  }
  function newRule(match) { return { label: '', kind: 'pct', val: '', match: match || 'cats', cats: [], words: [], minAmt: 0, maxPer: 0, cap: 0, cnt: 0, dayCnt: 0, days: '' }; }
  function pmSheet(id) {
    var m = pmList().filter(function (x) { return x.id === id; })[0] || { id: '', name: '', pay: 'card', ck: 'credit', def: !pmList().length, ben: null };
    S.pm = JSON.parse(JSON.stringify(m)); S.pm.ben = pmNorm(S.pm.ben) || { type: '', rules: [], cap: 0, minPrev: 0, tiers: [], excl: [], exInst: false }; S.pmr = -1; pmDraw();
  }
  var pmChip = function (attr, v, on, label) { return '<button type="button" ' + attr + '="' + v + '"' + (on ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + '>' + label + '</button>'; };
  var pmGrp = function (label, inner, sub) { return '<div class="fld"><span style="font-size:14.5px;font-weight:700">' + label + '</span>' + (sub ? '<span class="sub">' + sub + '</span>' : '') + '<div class="chips pays" role="group" aria-label="' + label + '" style="flex-wrap:wrap;overflow:visible;margin-top:6px">' + inner + '</div></div>'; };
  var pmAmt = function (id, label, v, ph) { return F(id, label, '<input id="' + id + '" type="text" inputmode="numeric" autocomplete="off" data-cm data-krw placeholder="' + (ph || '') + '" value="' + (v ? commaStr(String(v)) : '') + '">'); };   /* 카드 혜택 금액은 국내 카드라 원화 그대로(data-krw) */
  /* AI로 혜택 한 번에 입력(2026-11-22 대표 지시 「카드 혜택 스샷을 AI 도구로 JSON 으로 뽑아 붙여 넣으면 바로 반영」): 아래 요청문을 복사해 AI 도구에 카드 혜택 화면과 함께 넣고,
     돌려받은 JSON 을 붙여 넣으면 이 창의 혜택 칸을 채웁니다. 저장은 이용자가 「저장」을 누를 때만. 가록은 사진을 받지 않고 글만 읽습니다 */
  var PMAI_CATS = EXP.filter(function (c) { return c[0] !== 'bizexp'; });
  function pmAiPrompt() {
    return '아래 카드 혜택 화면(사진)을 읽고, 설명 없이 JSON 하나만 코드 블록(```json) 안에 넣어 돌려주시길 바랍니다. 카드 번호 · 이름 같은 개인 정보는 넣지 않으시길 바랍니다.\n'
      + '{\n  "name": "카드 이름(짧게)",\n  "type": "discount(할인) 또는 point(적립 · 캐시백)",\n  "cap": 모든 혜택 합친 한 달 최대 원(없으면 0),\n  "tiers": [{"min": 전월 실적 원, "cap": 그 구간 한 달 최대 원}](구간이 없으면 [] 이고 "minPrev": 전월 실적 원),\n'
      + '  "excl": [실적에서 빼는 분류 키],\n  "exInst": 할부 결제는 혜택에서 빼면 true,\n  "rules": [{\n    "label": "혜택 이름(예: 배달앱)",\n    "kind": "pct(%) 또는 fix(건당 원)",\n    "val": 숫자,\n'
      + '    "match": "all(모든 결제) · rest(다른 혜택 줄에 해당하지 않는 결제) · cats(분류나 가맹점 낱말)",\n    "cats": [분류 키], "words": [가맹점 이름에 들어가는 낱말(예: 배달 · 편의점)],\n'
      + '    "minAmt": 건당 최소 원, "maxPer": 건당 최대 혜택 원, "cap": 이 줄 한 달 최대 원, "cnt": 한 달 횟수, "dayCnt": 하루 횟수, "days": "" 또는 "weekday" 또는 "weekend"\n  }]\n}\n'
      + '분류 키: ' + PMAI_CATS.map(function (c) { return c[0] + '(' + c[1] + ')'; }).join(', ') + '\n'
      + '규칙: label 은 10자 안의 짧은 이름(예: 배달 · 쇼핑), cats 는 그 분류 전체가 혜택일 때만 넣고 일부 가맹점만이면 words 에만 넣으시길 바랍니다. words 는 가계부 메모에 흔히 쓰는 짧은 낱말(예: 배달 · 쇼핑 · 구독)로 적으시길 바랍니다.\n'
      + '모르는 칸은 0 · 빈 값으로 두고, 금액은 쉼표 없는 숫자로 입력해 주시길 바랍니다.';
  }
  /* 「복붙만 하면 되게」(2026-11-22 대표): AI 도구가 길게 쓴 이름 · 메모에 안 쓰는 낱말 · 짐작한 분류를 손보지 않아도 맞게 다듬음 */
  var PMAI_MAP = [[/생활\s*편의|일상|기타|전\s*가맹점|국내\s*가맹점|모든/, null], [/온라인|쇼핑몰|인터넷\s*쇼핑|오픈\s*마켓|소셜\s*커머스/, ['온라인', '쇼핑']], [/배달/, ['배달']], [/의료|병원|약국|의원|치과/, 'health'],
    [/디지털|콘텐츠|컨텐츠|OTT|스트리밍|구독|음원|동영상/i, ['구독', '콘텐츠']], [/멤버십/, ['멤버십']], [/편의점/, ['편의점']], [/커피|카페|베이커리|제과/, 'cafe'], [/대중\s*교통|교통|택시|버스|지하철/, 'transport'],
    [/주유|충전소/, ['주유', '기름']], [/통신|휴대폰|핸드폰|이동\s*전화/, ['통신', '휴대폰']], [/대형\s*마트|마트|슈퍼/, ['마트', '장보기']], [/영화|극장|시네마/, ['영화']], [/학원|교육|학습지/, 'education'],
    [/공과금|관리비|아파트/, 'housing'], [/여행|항공|호텔|숙박/, ['여행', '숙소', '항공']], [/외식|음식점|식당|레스토랑/, ['외식', '식당']], [/미용|뷰티|헤어|화장품/, 'beauty'], [/반려|동물|펫/, 'pet'], [/육아|유아|아동/, 'baby'], [/병원비|약값/, 'health']];
  /* 혜택 낱말 넓혀 읽기(2026-11-23 대표 「개선 필요한 건 다」 — 메모에 「배달」이 없어도 배달 가게 이름이면 배달로 봄). 가게 이름은 읽기에만 쓰고 화면에 보이지 않음 */
  var BEN_SYN = [[/배달/, /배민|배달의\s*민족|요기요|쿠팡\s*이츠|땡겨요|배달/i], [/온라인|쇼핑/, /쿠팡|11번가|지마켓|G마켓|옥션|스마트\s*스토어|네이버\s*(페이|쇼핑)|SSG|쓱|위메프|티몬|무신사|29cm|오늘의\s*집|컬리|알리|테무|온라인|인터넷/i],
    [/구독|콘텐츠|OTT|스트리밍/i, /넷플릭스|유튜브\s*프리미엄|티빙|웨이브|왓챠|디즈니|쿠팡\s*플레이|멜론|지니|스포티파이|애플\s*뮤직|구독/i], [/멤버십/, /멤버십|와우|플러스\s*멤버십|유니버스|프라임/i],
    [/편의점/, /GS25|지에스25|CU|씨유|세븐\s*일레븐|이마트\s*24|편의점/i], [/주유|기름/, /SK\s*에너지|GS\s*칼텍스|S-?OIL|에쓰오일|현대\s*오일뱅크|알뜰\s*주유|주유/i], [/마트|장보기/, /이마트|홈플러스|롯데\s*마트|코스트코|트레이더스|하나로\s*마트|마트/i],
    [/영화/, /CGV|롯데\s*시네마|메가박스|영화/i], [/택시/, /카카오\s*T|타다|우티|택시/i], [/통신|휴대폰/, /SKT|KT|LG\s*U\+|유플러스|알뜰폰|통신/i], [/커피|카페/, /스타벅스|스벅|이디야|투썸|메가\s*커피|빽다방|컴포즈|폴바셋|커피|카페/i]];
  function benSyn(w, memo) { if (!memo) return false; for (var i = 0; i < BEN_SYN.length; i++) if (BEN_SYN[i][0].test(w) && BEN_SYN[i][1].test(String(memo))) return true; return false; }
  function pmAiWords(list, cats) {
    var w = [], c = [], vague = false;
    (Array.isArray(list) ? list : []).forEach(function (x) {
      /* 괄호 속 덧말(「(온라인 포함)」)은 빼고, 묶음 말로 못 읽으면 띄어쓰기로 나눠 가게 이름을 가계부(2026-11-23 「쿠팡 로켓배송」 · 「올리브영(온라인 포함)」을 못 읽던 것) */
      String(x || '').replace(/[(\[（【][^)\]）】]*[)\]）】]/g, ' ').split(/[\/,·|+]|\s및\s|\s또는\s/).forEach(function (p0) {
        var one = function (p) {
          p = p.replace(/[<>]/g, '').replace(/(결제일|청구)?\s*(할인|적립|캐시백)$/, '').replace(/\s*(업종|영역|가맹점|서비스|분야|이용|결제|업체|전체|앱|어플)$/, '').trim();
          if (!p) return true; var m = PMAI_MAP.find(function (k) { return k[0].test(p); });
          if (m && m[1] === null) { vague = true; return true; }
          if (m && typeof m[1] === 'string') { if (cats.indexOf(m[1]) >= 0 || PMAI_CATS.some(function (k) { return k[0] === m[1]; })) c.push(m[1]); return true; }
          if (m) { m[1].forEach(function (q) { w.push(q); }); return true; }
          if (p.length >= 2 && p.length <= 8 && !/\s/.test(p)) { w.push(p); return true; }
          return false;
        };
        if (!one(p0)) String(p0).split(/\s+/).forEach(function (q) { if (!/^(포함|제외|등|및|이용|결제|할인|적립|전|온|오프라인)$/.test(q)) one(q); });
      });
    });
    var u = function (A) { return A.filter(function (x, i) { return A.indexOf(x) === i; }); };
    return { words: u(w).slice(0, 20), cats: u(c), vague: vague };
  }
  function pmAiLabel(t, r) {
    t = String(t || '').replace(/[<>]/g, '').replace(/\d+(\.\d+)?\s*%|\d[\d,]*\s*원/g, '').replace(/(결제일|청구)?\s*(할인|적립|캐시백)|혜택|서비스|영역|업종|가맹점/g, '').replace(/\s*[\/|]\s*/g, ' · ').replace(/\s+/g, ' ').replace(/^[\s·]+|[\s·]+$/g, '').trim();
    t = t.split(' · ').map(function (q) { return q.replace(/(앱|어플|몰)$/, '').replace(/^디지털\s*/, '').trim(); }).filter(Boolean).join(' · ');
    while (t.length > 16 && t.indexOf(' · ') > 0) t = t.slice(0, t.lastIndexOf(' · ')); t = t.slice(0, 16);
    if (t.length < 2 || /^(전|모든|국내|해외)$/.test(t)) t = '';
    return t || (r.match === 'rest' ? '나머지 모든 결제' : r.match === 'all' ? '모든 결제' : '') || (r.words[0] || (r.cats[0] && (PMAI_CATS.find(function (c) { return c[0] === r.cats[0]; }) || [])[1]) || '혜택');
  }
  function pmAiParse(txt) {
    var t = String(txt || '').replace(/```(?:json)?/gi, '').replace(/[\u201C\u201D\u201E\u201F\u2033\uFF02]/g, '"').replace(/[\u2018\u2019\u201A\u201B\u2032]/g, "'").replace(/[\u00A0\u2000-\u200B\u3000\uFEFF]/g, ' ').replace(/,(\s*[}\]])/g, '$1').trim(), a = t.indexOf('{'), z = t.lastIndexOf('}'); if (a < 0 || z <= a) throw new Error('JSON 을 찾지 못했습니다. AI 도구가 돌려준 글 전체를 붙여 넣으시길 바랍니다');
    var j; try { j = JSON.parse(t.slice(a, z + 1)); } catch (e) { throw new Error('JSON 형식이 맞지 않습니다. 중괄호 { } 안의 글만 다시 붙여 넣으시길 바랍니다'); }
    var N = function (v) { var n = Math.round(+String(v == null ? '' : v).replace(/[^0-9.]/g, '')); return isFinite(n) && n > 0 ? Math.min(n, 1e9) : 0; };
    var keys = PMAI_CATS.map(function (c) { return c[0]; }), names = {}; PMAI_CATS.forEach(function (c) { names[c[1]] = c[0]; });
    var cats = function (L) { return (Array.isArray(L) ? L : []).map(function (x) { x = String(x || '').trim(); return keys.indexOf(x) >= 0 ? x : names[x] || ''; }).filter(Boolean).filter(function (x, i, A) { return A.indexOf(x) === i; }).slice(0, 14); };
    var words = function (L) { return (Array.isArray(L) ? L : []).map(function (x) { return String(x || '').replace(/[<>]/g, '').trim().slice(0, 20); }).filter(Boolean).slice(0, 20); };
    var rules = (Array.isArray(j.rules) ? j.rules : []).slice(0, 20).map(function (r) {
      r = r || {}; var kind = r.kind === 'fix' ? 'fix' : 'pct', val = kind === 'pct' ? Math.min(100, Math.max(0, +r.val || 0)) : N(r.val);
      var c = cats(r.cats), nw = pmAiWords(words(r.words), c), w = nw.words, match = ['all', 'rest', 'cats', 'words'].indexOf(r.match) >= 0 ? r.match : (c.length ? 'cats' : w.length ? 'words' : 'all');
      /* 낱말이 있으면 AI가 짐작해 붙인 분류는 빼고(분류 전체가 혜택이 되지 않게), 낱말이 가리키는 분류만 남김. 낱말이 두루뭉술해 다 빠지면 원래 분류를 그대로 씀 */
      if (match === 'cats' || match === 'words') { if (w.length || nw.cats.length) c = nw.cats; }
      if (match === 'words') match = 'cats'; if (match === 'cats' && !c.length && !w.length) match = 'all';
      return { label: pmAiLabel(r.label, { words: w, cats: c, match: match }), kind: kind, val: val, match: match, cats: c, words: w, minAmt: N(r.minAmt), maxPer: N(r.maxPer), cap: N(r.cap), cnt: N(r.cnt), dayCnt: N(r.dayCnt), days: r.days === 'weekday' || r.days === 'weekend' ? r.days : '' };
    }).filter(function (r) { return r.val > 0; });
    if (!rules.length) throw new Error('혜택 줄을 찾지 못했습니다. 혜택 화면이 잘 보이는 사진으로 다시 해 보시길 바랍니다');
    var tiers = (Array.isArray(j.tiers) ? j.tiers : []).map(function (x) { return { min: N(x && x.min), cap: N(x && x.cap) }; }).filter(function (x) { return x.min > 0; }).sort(function (p, q) { return p.min - q.min; }).slice(0, 6);
    return { name: String(j.name || '').replace(/[<>]/g, '').trim().slice(0, 30), ben: { type: j.type === 'point' ? 'point' : 'discount', rules: rules, cap: N(j.cap), minPrev: tiers.length ? 0 : N(j.minPrev), tiers: tiers, excl: cats(j.excl), exInst: !!j.exInst } };
  }
  document.addEventListener('paste', function (e) { var t = e.target; if (!t || t.id !== 'pmAiIn') return; setTimeout(function () { if (/\}\s*(```)?\s*$/.test(t.value || '')) { var g = document.querySelector('[data-pmaigo]'); g && g.click(); } }, 0); });
  function pmAiSheet() {
    openSheet('<span class="grip"></span><div class="sh-h"><b>AI로 혜택 한 번에 입력</b>' + XB + '</div>'
      + '<span class="sub">① 아래 「요청문 복사」를 누르고, 쓰시는 AI 도구에 카드 혜택 화면 사진과 함께 붙여 넣습니다. ② AI 도구가 돌려준 글을 아래 칸에 붙여 넣으면 바로 채워집니다. ③ 「저장」을 누릅니다.</span>'
      + '<button type="button" class="btn ghost" data-pmaicp="1">요청문 복사</button>'
      + F('pmAiIn', 'AI 도구가 돌려준 글', '<textarea id="pmAiIn" rows="7" placeholder="{ &quot;name&quot;: ... }" style="font-family:var(--mono,monospace);font-size:13px"></textarea>')
      + '<div class="note" data-ds-new="2026-11-23"><span>가게 이름이 붙은 할인(예: ○○몰 5%)은 그 가게 이름이 메모 낱말로 들어갑니다. 지출 메모에 가게 이름을 함께 적어야 그 할인으로 셉니다.</span></div>'
      + '<span class="sub">사진은 가록으로 보내지 않습니다. 붙여 넣은 글에서 혜택 조건만 읽고, 카드 번호 같은 정보는 넣지 않으시길 바랍니다. AI가 잘못 읽을 수 있으니 채워진 칸을 꼭 확인하시길 바랍니다.</span>'
      + '<div class="row" style="gap:8px"><button type="button" class="btn ghost" data-pmaiback="1">돌아가기</button><button type="button" class="btn" data-pmaigo="1">채우기</button></div>');
  }
  function pmDraw() {
    var m = S.pm, b = m.ben;
    if (S.pmr >= 0) return ruleDraw();
    openSheet('<span class="grip"></span><div class="sh-h"><b>' + (m.id ? '결제 수단 수정' : '결제 수단 추가') + '</b>' + XB + '</div>'
      + F('pmName', '이름', '<input id="pmName" type="text" maxlength="30" autocomplete="off" placeholder="예: 생활비 카드" value="' + esc(m.name) + '">')
      + pmGrp('종류', PAYS.filter(function (p) { return p[0] !== 'etc'; }).map(function (p) { return pmChip('data-pmpay', p[0], m.pay === p[0], p[1]); }).join(''))
      + (m.pay === 'card' && !SLIM ? pmGrp('카드 종류', CKIND.map(function (c) { return pmChip('data-pmck', c[0], m.ck === c[0], c[1]); }).join('')) : '')
      + '<label class="fld" style="flex-direction:row;align-items:center;gap:10px"><input type="checkbox" id="pmDef"' + (m.def ? ' checked' : '') + '> <span>지출을 기록할 때 기본으로 고르기</span></label>'
      + (m.pay === 'card' && !SLIM ? pmGrp('카드 혜택', pmChip('data-pmben', '', !b.type, '없음') + pmChip('data-pmben', 'discount', b.type === 'discount', '할인형') + pmChip('data-pmben', 'point', b.type === 'point', '적립형 · 캐시백'))
          + '<button type="button" class="btn ghost" data-pmai="1" data-ds-new="2026-11-22">AI로 혜택 한 번에 입력</button>'
          + (b.type ? '<div class="fld"><span style="font-size:14.5px;font-weight:700">혜택 줄</span><span class="sub">카드 설명서의 서비스마다 한 줄씩 넣습니다. 한 결제에 여러 줄이 맞으면 혜택이 가장 큰 한 줄만 셉니다.</span>'
              + (b.rules.length ? '<div class="list" style="margin-top:6px">' + b.rules.map(function (r, i) { return editBtn('data-pmrule', String(i), esc(r.label || ('혜택 ' + (i + 1))), esc(ruleText(Object.assign({}, r, { label: '' }))), '', ''); }).join('') + '</div>' : '')
              + '<div class="row" style="justify-content:flex-start;gap:8px;margin-top:6px"><button type="button" class="pill" data-pmrule="new">+ 혜택 줄</button>' + (b.rules.some(function (r) { return r.match === 'all' || r.match === 'rest'; }) ? '' : '<button type="button" class="pill" data-pmrule="rest">+ 나머지 모든 결제</button>') + '</div></div>'
            + pmAmt('pmCap', '모든 혜택 합친 한 달 최대(원, 없으면 비움)', b.cap, '예: 30,000')
            + '<div class="fld"><span style="font-size:14.5px;font-weight:700">전월 실적 조건</span><span class="sub">지난달 이 카드로 쓴 금액이 기준에 못 미치면 이번 달 혜택을 0으로 셉니다. 구간마다 한도가 다르면 구간을 더합니다.</span>'
              + (b.tiers.length ? b.tiers.map(function (t, i) { return '<div class="grid2">' + pmAmt('pmTmin' + i, '실적 ' + (i + 1) + ' 구간 이상(원)', t.min, '예: 300,000') + pmAmt('pmTcap' + i, '그때 한 달 최대(원)', t.cap, '예: 10,000') + '</div>'; }).join('') + '<button type="button" class="lnk" data-pmtier="-1" style="align-self:flex-start">마지막 구간 삭제</button>'
                  : pmAmt('pmMin', '지난달 최소 실적(원, 없으면 비움)', b.minPrev, '예: 300,000'))
              + '<button type="button" class="pill" data-pmtier="1" style="align-self:flex-start;margin-top:6px">+ 실적 구간</button></div>'
            + pmGrp('실적에서 빼는 분류', EXP.filter(function (c) { return c[0] !== 'bizexp'; }).map(function (c) { return pmChip('data-pmexcl', c[0], b.excl.indexOf(c[0]) >= 0, c[1]); }).join(''), '카드사가 실적으로 치지 않는 곳(예: 관리비 · 세금)이 가계부 분류로 있으면 고릅니다.')
            + '<label class="fld" style="flex-direction:row;align-items:center;gap:10px"><input type="checkbox" id="pmExInst"' + (b.exInst ? ' checked' : '') + '> <span>할부 결제는 혜택에서 제외</span></label>' : '') : '')
      + '<div class="row" style="gap:8px">' + (m.id ? '<button type="button" class="btn ghost" data-pmdel="' + esc(m.id) + '" style="color:var(--u-err)">삭제</button>' : '<button type="button" class="btn ghost" data-close="1">취소</button>') + '<button type="button" class="btn sp" data-pmsave="1">저장</button></div>');
  }
  function ruleDraw() {
    var r = S.pm.ben.rules[S.pmr] || S.pmRuleNew, isNew = !S.pm.ben.rules[S.pmr];
    openSheet('<span class="grip"></span><div class="sh-h"><b>' + (isNew ? '혜택 줄 추가' : '혜택 줄 수정') + '</b>' + XB + '</div>'
      + F('prLabel', '이름 (선택)', '<input id="prLabel" type="text" maxlength="30" autocomplete="off" placeholder="예: 서비스 2" value="' + esc(r.label || '') + '">')
      + pmGrp('어디에', pmChip('data-prmatch', 'all', r.match === 'all', '모든 결제') + pmChip('data-prmatch', 'rest', r.match === 'rest', '나머지 모든 결제') + pmChip('data-prmatch', 'cats', r.match === 'cats' || r.match === 'words', '선택한 곳만'),
          r.match === 'rest' ? '다른 혜택 줄의 대상이 아닌 결제에만 들어갑니다.' : '')
      + (r.match === 'cats' || r.match === 'words' ? pmGrp('분류', EXP.filter(function (c) { return c[0] !== 'bizexp'; }).map(function (c) { return pmChip('data-prcat', c[0], (r.cats || []).indexOf(c[0]) >= 0, c[1]); }).join(''), '고른 분류의 결제에 들어갑니다.')
        + F('prWords', '메모 낱말 (쉼표로 여러 개, 선택)', '<input id="prWords" type="text" maxlength="120" autocomplete="off" placeholder="예: 배달, 온라인, 쇼핑몰" value="' + esc((r.words || []).join(', ')) + '">')
        + '<span class="sub">배달앱 · 온라인 쇼핑 · 주유처럼 분류로 나눌 수 없는 곳은 메모 낱말로 고릅니다. 분류나 낱말 가운데 하나라도 맞으면 들어갑니다.</span>'
        + '<div class="note" data-ds-new="2026-11-23"><span><b>가게 할인(예: ○○몰 5%)</b>은 메모 낱말에 가게 이름을 넣으시길 바랍니다. 지출을 기록할 때 메모에 그 가게 이름이 들어 있어야 이 할인으로 셉니다(띄어쓰기 · 대소문자는 달라도 됩니다).</span></div>' : '')
      + pmGrp('방식', pmChip('data-prkind', 'pct', r.kind === 'pct', '비율(%)') + pmChip('data-prkind', 'fix', r.kind === 'fix', '건당 정액(원)'))
      + (r.kind === 'fix' ? pmAmt('prVal', '한 번 결제에 받는 금액(원)', r.val, '예: 3,000') : F('prVal', '비율(%)', '<input id="prVal" type="text" inputmode="decimal" placeholder="예: 0.7" value="' + esc(String(r.val || '')) + '">'))
      + '<div class="grid2">' + pmAmt('prMinAmt', '건당 최소 결제(원)', r.minAmt, '예: 10,000') + pmAmt('prMaxPer', '건당 최대 혜택(원)', r.maxPer, '예: 5,000') + '</div>'
      + '<div class="grid2">' + pmAmt('prCap', '이 줄 한 달 최대(원)', r.cap, '예: 10,000') + F('prCnt', '한 달 횟수', '<input id="prCnt" type="text" inputmode="numeric" placeholder="예: 4" value="' + (r.cnt || '') + '">') + '</div>'
      + '<div class="grid2">' + F('prDayCnt', '하루 횟수', '<input id="prDayCnt" type="text" inputmode="numeric" placeholder="예: 1" value="' + (r.dayCnt || '') + '">') + '<span></span></div>'
      + pmGrp('요일', pmChip('data-prdays', '', !r.days, '모든 날') + pmChip('data-prdays', 'weekday', r.days === 'weekday', '평일') + pmChip('data-prdays', 'weekend', r.days === 'weekend', '주말'))
      + '<span class="sub">비워 둔 칸은 조건이 없는 것으로 봅니다.</span>'
      + '<div class="row" style="gap:8px">' + (isNew ? '<button type="button" class="btn ghost" data-prback="1">돌아가기</button>' : '<button type="button" class="btn ghost" data-prdel="1" style="color:var(--u-err)">이 줄 삭제</button>') + '<button type="button" class="btn sp" data-prok="1">확인</button></div>');
  }
  function num0(id) { var e = $(id); if (!e) return null; var s = String(e.value || '').replace(/[^0-9.]/g, ''); return s === '' ? 0 : +s; }
  function ruleGrab() {
    var r = S.pm.ben.rules[S.pmr] || S.pmRuleNew; if (!r) return;
    if ($('prLabel')) r.label = val('prLabel').trim().slice(0, 30);
    if ($('prWords')) r.words = val('prWords').split(/[,，、]/).map(function (w) { return w.trim(); }).filter(Boolean).slice(0, 12);
    if ($('prVal')) r.val = num0('prVal');
    ['minAmt:prMinAmt', 'maxPer:prMaxPer', 'cap:prCap', 'cnt:prCnt', 'dayCnt:prDayCnt'].forEach(function (p) { var k = p.split(':'); var n = num0(k[1]); if (n !== null) r[k[0]] = Math.round(n); });
  }
  function ruleOk() {
    ruleGrab(); var r = S.pm.ben.rules[S.pmr] || S.pmRuleNew;
    if (!(+r.val > 0)) { toast(r.kind === 'fix' ? '받는 금액을 입력해 주시길 바랍니다' : '비율을 입력해 주시길 바랍니다'); return; }
    if (r.kind === 'pct' && r.val > 100) { toast('비율은 100 이하로 입력해 주시길 바랍니다'); return; }
    if ((r.match === 'cats' || r.match === 'words') && !(r.cats || []).length && !(r.words || []).length) { toast('분류를 고르거나 메모 낱말을 입력해 주시길 바랍니다'); return; }
    if (r.match === 'words') r.match = 'cats';
    if (!S.pm.ben.rules[S.pmr]) S.pm.ben.rules.push(r);
    S.pmr = -1; S.pmRuleNew = null; pmDraw();
  }
  function pmGrab() {
    var m = S.pm; if (!m || S.pmr >= 0) return; var b = m.ben;
    if ($('pmName')) m.name = val('pmName'); if ($('pmDef')) m.def = $('pmDef').checked;
    if ($('pmCap')) b.cap = num0('pmCap'); if ($('pmMin')) b.minPrev = num0('pmMin'); if ($('pmExInst')) b.exInst = $('pmExInst').checked;
    b.tiers.forEach(function (t, i) { if ($('pmTmin' + i)) t.min = num0('pmTmin' + i); if ($('pmTcap' + i)) t.cap = num0('pmTcap' + i); });
  }
  function pmCommit() {
    pmGrab(); var m = S.pm, nm = (m.name || '').trim().slice(0, 30); if (!nm) { toast('이름을 입력해 주시길 바랍니다'); return; }
    var b = m.ben, ben = null;
    if (m.pay === 'card' && b.type && b.rules.length) {
      var tiers = b.tiers.filter(function (t) { return +t.min > 0; }).sort(function (x, y) { return x.min - y.min; });
      ben = { type: b.type, rules: b.rules.slice(0, 20), cap: +b.cap || 0, minPrev: tiers.length ? 0 : (+b.minPrev || 0), tiers: tiers, excl: b.excl.slice(0, 20), exInst: !!b.exInst };
    }
    var old = m.id ? pmList().filter(function (x) { return x.id === m.id; })[0] : null, al = (old && old.alias || []).slice();
    if (old && old.name !== nm && al.indexOf(old.name) < 0) al.push(old.name);
    var out = { id: m.id || ('pm_' + Date.now().toString(36)), name: nm, pay: m.pay, ck: m.pay === 'card' ? (m.ck || '') : '', def: !!m.def, ben: ben };
    al = al.filter(function (x) { return x !== nm; }).slice(-5); if (al.length) out.alias = al;
    var L = pmList().filter(function (x) { return x.id !== out.id; }); if (out.def) L.forEach(function (x) { x.def = false; });
    L.push(out); pmSave(L); privPush(); S.pm = null; if (S.stk && S.stk.length) S.retPm = out.name; closeSheet(); render(); toast(psyncOn() ? '저장했습니다' : '이 기기에 저장했습니다');
  }
  /* 카드 혜택 확인(2026-11-23 대표 「메모 키워드로 유추 · 안 보고 저장할 때 한 번 더 묻기」 · 「최대한 자동화하되 최종 등록 전 한 번 확인」):
     카드 지출을 저장할 때, 그 카드의 혜택 줄(분류 · 낱말)에 하나도 걸리지 않으면 저장 전에 한 번 묻습니다 — 짐작한 혜택 줄을 먼저 보여 주고,
     이용자가 고르면 그 카드에 「메모 첫 낱말 → 혜택 줄」로 기억해(m.learn) 다음부터는 묻지 않고 저절로 셉니다. 「혜택 없음」도 기억합니다. 기록 내용은 바꾸지 않음 */
  function benTok(memo) { var k = String(memo || '').replace(/[0-9,.\-_()[\]·]/g, ' ').trim().split(/\s+/)[0] || ''; return k.toLowerCase().slice(0, 20); }
  function benRuleHit(r, x, m) {
    if (r.match === 'all') return true; if (r.match !== 'cats' && r.match !== 'words') return false;
    var low = function (s) { return String(s || '').toLowerCase().replace(/\s+/g, ''); }, t = benTok(x.memo), lr = m && m.learn && t ? m.learn[t] : null;
    if (lr && lr !== '-' && lr === r.label) return true;
    return (r.cats || []).indexOf(x.category) >= 0 || (r.words || []).some(function (w) { return low(x.memo).indexOf(low(w)) >= 0 || benSyn(w, x.memo); });
  }
  function benNeedAsk(x) {
    if (SLIM) return null;   /* 카드 혜택은 가계부 정리로 뺌 */
    if (x.pay !== 'card') return null; var m = pmByName(x.payFrom); if (!m) return null; var b = pmNorm(m.ben); if (!b || !b.rules.length) return null;
    var R = b.rules.filter(function (r) { return r.match === 'cats' || r.match === 'words'; }); if (!R.length || b.rules.some(function (r) { return r.match === 'all'; })) return null;
    var t = benTok(x.memo); if (t && m.learn && m.learn[t]) return null;
    if (R.some(function (r) { return benRuleHit(r, x, m); })) return null;
    /* 짐작: 한 줄 기록이 읽은 분류(DS_QA)가 혜택 줄 분류와 같거나, 혜택 낱말의 뜻 묶음(BEN_SYN)이 메모와 맞으면 그 줄을 앞에 */
    var g = ''; try { if (window.DS_QA && DS_QA.guessCat) g = DS_QA.guessCat(x.memo) || ''; } catch (e) {}
    var sug = -1; R.forEach(function (r, i) { if (sug < 0 && g && (r.cats || []).indexOf(g) >= 0) sug = i; });
    return { m: m, R: R, sug: sug, t: t };
  }
  function benAskBox(q) {
    var lab = function (r) { return esc(r.label || ((r.words || [])[0]) || '혜택'); };
    var order = q.R.map(function (r, i) { return i; }); if (q.sug > 0) { order.splice(q.sug, 1); order.unshift(q.sug); }
    return '<div id="benAsk" class="note" style="flex-direction:column;align-items:stretch;gap:8px" data-ds-new="2026-11-23"><b style="font-size:14.5px">「' + esc(q.m.name) + '」 혜택에 들어가는 지출입니까?</b>'
      + '<span class="sub">메모' + (q.t ? '의 「' + esc(q.t) + '」' : '') + '로는 이 카드의 혜택 줄을 찾지 못했습니다. 이대로 저장하면 카드 혜택 계산이 실제와 다를 수 있습니다. 혜택 줄을 고르면 ' + (q.t ? '함께 저장되고, 다음부터 「' + esc(q.t) + '」은(는) 묻지 않고 그 줄로 셉니다.' : '메모에 그 혜택 낱말을 붙여 함께 저장합니다.') + ' 아니면 「이대로 저장」을 누르시길 바랍니다.</span>'
      + '<div class="chips pays" role="group" aria-label="혜택 줄" style="flex-wrap:wrap;overflow:visible">' + order.map(function (i) { return '<button type="button" data-benpick="' + i + '"' + (i === q.sug ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + '>' + lab(q.R[i]) + (i === q.sug ? ' (짐작)' : '') + '</button>'; }).join('')
      + '<button type="button" data-benpick="-" aria-pressed="false">혜택 없음</button></div></div>';
  }
  function benPick(b) {
    var q = S.benQ, btn = S.benBtn; if (!q || !btn) return; var v = b.getAttribute('data-benpick');
    var r = v === '-' ? null : q.R[+v];
    if (q.t) { var L = pmList().map(function (m) { if (m.id !== q.m.id) return m; var n = Object.assign({}, m), lr = Object.assign({}, m.learn || {}); lr[q.t] = r ? (r.label || '') : '-'; var ks = Object.keys(lr); if (ks.length > 200) delete lr[ks[0]]; n.learn = lr; return n; }); pmSave(L); try { privPush(); } catch (e) {} }
    else if (r) { var me = $('fMemo'), w = (r.words || [])[0] || r.label || ''; if (me && w) me.value = (me.value ? me.value + ' ' : '') + w; }
    var box = $('benAsk'); if (box) box.remove(); btn.setAttribute('data-benok', '1'); S.benQ = null; S.benBtn = null; btn.click();
  }
  /* 한 달 혜택 계산 — 결제를 날짜순으로 보며, 맞는 줄 가운데 남은 한도 안에서 혜택이 가장 큰 한 줄을 고름 */
  function benCalc(m, ym, extra, skipId) {
    var b = pmNorm(m.ben); if (!b || !b.rules.length) return null;
    var mine = function (y) { var L = X.book.filter(function (r) { return r.id !== skipId && r.kind === 'expense' && r.pay === 'card' && pmMatch(m, r.payFrom) && inYM(r.date, y); }); if (extra && inYM(extra.date, y)) L.push(extra); return L; };
    var pv = monthStart(ym, 1).slice(0, 7), prev = mine(pv).filter(function (r) { return b.excl.indexOf(r.category) < 0; }).reduce(function (t, r) { return t + (+r.amount || 0); }, 0);
    var cap = b.cap || 0, ok = true, tier = -1;
    if (b.tiers && b.tiers.length) { b.tiers.forEach(function (t, i) { if (prev >= t.min) tier = i; }); ok = tier >= 0; if (ok && b.tiers[tier].cap) cap = cap ? Math.min(cap, b.tiers[tier].cap) : b.tiers[tier].cap; }
    else if (b.minPrev) ok = prev >= b.minPrev;
    var low = function (s) { return String(s || '').toLowerCase().replace(/\s+/g, ''); }; /* 띄어쓰기 · 대소문자 무시(「올리브 영」 · 「Olive Young」) */
    var hit = function (r, x) { return benRuleHit(r, x, m); };
    var st = b.rules.map(function () { return { sum: 0, got: 0, n: 0, day: {} }; }), total = 0, all = 0, pick = null;
    mine(ym).slice().sort(function (p, q) { return p.date < q.date ? -1 : p.date > q.date ? 1 : (p.createdAt < q.createdAt ? -1 : 1); }).forEach(function (x) {
      var amt = +x.amount || 0; all += amt; var isX = x === extra; if (isX) pick = { best: -1, bv: 0, hits: [], inst: !!(b.exInst && x.inst), noPrev: !ok };
      if (!ok || (b.exInst && x.inst)) return;
      var dw = new Date(x.date + 'T00:00:00').getDay(), wk = dw === 0 || dw === 6;
      var spec = b.rules.some(function (r) { return (r.match === 'cats' || r.match === 'words') && hit(r, x); });
      var best = -1, bv = 0;
      b.rules.forEach(function (r, i) {
        var s = st[i];
        if (!(r.match === 'rest' ? !spec : hit(r, x))) return;
        if (r.days === 'weekday' && wk || r.days === 'weekend' && !wk) return;
        if (isX) pick.hits.push(i);
        if (r.minAmt && amt < r.minAmt) return; if (r.cnt && s.n >= r.cnt) return; if (r.dayCnt && (s.day[x.date] || 0) >= r.dayCnt) return;
        var v = r.kind === 'fix' ? Math.min(+r.val || 0, amt) : Math.floor(amt * (+r.val || 0) / 100);
        if (r.maxPer) v = Math.min(v, r.maxPer); if (r.cap) v = Math.min(v, Math.max(0, r.cap - s.got)); if (cap) v = Math.min(v, Math.max(0, cap - total));
        if (v > bv) { bv = v; best = i; }
      });
      if (isX) { pick.best = best; pick.bv = bv; }
      if (best >= 0) { var s2 = st[best]; s2.sum += amt; s2.got += bv; s2.n++; s2.day[x.date] = (s2.day[x.date] || 0) + 1; total += bv; }
    });
    var cur = mine(ym).filter(function (r) { return b.excl.indexOf(r.category) < 0; }).reduce(function (t, r) { return t + (+r.amount || 0); }, 0);   /* 이번 달 실적(다음 달 구간을 정함) */
    return { pick: pick, b: b, prev: prev, ok: ok, tier: tier, cap: cap, total: total, all: all, st: st, cur: cur };
  }
  /* 이번 달 실적 막대(2026-11-22 대표 「카드 실적 — 카드사 앱처럼 구간 · 혜택 · 남은 금액」): 이번 달 이 카드 결제(실적 제외 분류 뺌)로 다음 달 몇 구간인지, 다음 구간까지 얼마 남았는지 */
  function tierBar(c, ym) {
    var b = c.b, T = (b.tiers && b.tiers.length) ? b.tiers : (b.minPrev ? [{ min: b.minPrev, cap: b.cap || 0 }] : []); if (!T.length) return '';
    var top = T[T.length - 1].min, mx = Math.max(top, 1), cur = c.cur || 0, got = -1; T.forEach(function (t, i) { if (cur >= t.min) got = i; });
    var nx = got < T.length - 1 ? T[got + 1] : null, multi = T.length > 1, nm = ym ? +ym.slice(5, 7) % 12 + 1 : 0;
    var short = function (v) { return v >= 10000 && v % 10000 === 0 ? (v / 10000).toLocaleString('ko-KR') + '만' : W(v); };
    return '<div style="display:flex;flex-direction:column;gap:6px;padding:10px 12px;border-radius:14px;background:var(--u-soft)" data-ds-new="2026-11-22">'
      + '<div class="row"><span style="font-size:13.5px;font-weight:700">이번 달 실적' + (nm ? ' · ' + nm + '월 혜택 기준' : '') + '</span><b style="font-size:16px">' + W(cur) + '</b></div>'
      + '<div style="position:relative;height:10px;border-radius:999px;background:var(--u-hair)" role="img" aria-label="실적 ' + W(cur) + ', ' + (got >= 0 ? (multi ? (got + 1) + '구간' : '조건') + ' 달성' : '조건 전') + '"><i style="position:absolute;left:0;top:0;bottom:0;border-radius:999px;width:' + Math.min(100, cur / mx * 100) + '%;background:var(--u-acc)"></i>'
      + T.slice(0, -1).map(function (t) { return '<span style="position:absolute;top:2px;width:6px;height:6px;border-radius:50%;background:var(--u-surf);left:calc(' + (t.min / mx * 100) + '% - 3px)"></span>'; }).join('') + '</div>'
      + '<div style="position:relative;height:16px;font-size:11.5px;color:var(--u-mid)"><span style="position:absolute;left:0">0</span>' + T.map(function (t, i) { var x = t.min / mx * 100; return '<span style="position:absolute;' + (i === T.length - 1 ? 'right:0' : 'left:' + x + '%;transform:translateX(-50%)') + (i === got ? ';color:var(--u-acc);font-weight:700' : '') + '">' + short(t.min) + '</span>'; }).join('') + '</div>'
      + '<span class="sub" style="color:' + (got >= 0 ? 'var(--u-ok)' : 'var(--u-ink2)') + ';font-weight:700">' + (got >= 0 ? (multi ? (got + 1) + '구간 달성' : '전월 실적 조건 달성') + (T[got].cap ? ' · 다음 달 한도 ' + W(T[got].cap) : '') : '아직 조건 전') + (nx ? ' · 다음 구간까지 ' + W(nx.min - cur) + ' 남음' : '') + '</span></div>';
  }
  /* 카드 혜택 현황(보고서, 이번 달) — 카드사 기준과 다를 수 있음 */
  function benefitCard() {
    if (SLIM || S.sp === 'fam' || S.sp === 'store') return '';   /* 카드 혜택은 가계부 정리로 뺌(SLIM) */
    var L = pmList().filter(function (m) { var b = pmNorm(m.ben); return b && b.rules.length; }); if (!L.length) return '';
    var ym = S.mym || YM;
    return '<div class="card" style="gap:12px" data-ds-new="2026-11-22"><div class="row"><b style="font-size:15px">' + mLabel(ym) + ' 카드 혜택 현황</b><span class="sub">참고용</span></div>'
      + L.map(function (m) {
          var c = benCalc(m, ym), b = c.b, word = b.type === 'point' ? '적립' : '할인';
          var tierTxt = b.tiers && b.tiers.length ? b.tiers.map(function (t, i) { return (i === c.tier ? '<b>' : '') + W(t.min) + ' 이상 → ' + (t.cap ? W(t.cap) : '한도 없음') + (i === c.tier ? '</b>' : ''); }).join(' · ') : '';
          var nextT = b.tiers && b.tiers.length && c.tier < b.tiers.length - 1 ? b.tiers[c.tier + 1] : null;
          return '<div style="display:flex;flex-direction:column;gap:6px;border-top:1px dashed var(--u-hair2);padding-top:10px">'
            + '<div class="row"><b>' + esc(m.name) + '</b><span class="sub">' + word + ' 혜택 ' + b.rules.length + '줄</span></div>'
            + '<div class="kpi" style="display:flex;flex-direction:column;gap:2px"><span class="k">이번 달 받을 ' + word + ' (예상)</span><span style="display:flex;align-items:baseline;gap:8px;flex-wrap:wrap"><b class="v" style="font-size:24px;color:' + (c.ok ? 'var(--u-acc)' : 'var(--u-mid)') + '">' + W(c.total) + '</b>' + (c.cap ? '<span class="sub">' + (c.total >= c.cap ? '한 달 최대 ' + W(c.cap) + ' 다 받음' : '/ 한 달 최대 ' + W(c.cap)) + '</span>' : '') + '</span><span class="sub">이 카드 이번 달 결제 ' + W(c.all) + '</span></div>'
            + tierBar(c, ym)
            /* 한 달 최대 막대는 금액 옆 글자로(2026-11-23 대표 「시각화는 좋은데 너무 번잡함」) */
            + (function () { /* 혜택 줄 · 결제 나눔을 그림으로(2026-11-23 대표 「시각화」) */
                var COL = ['var(--u-acc)', 'var(--u-mid2)', 'var(--u-ink2)', 'var(--u-soft2)'], col = function (i) { return COL[i % COL.length]; };
                var rest = Math.max(0, c.all - c.st.reduce(function (t, s) { return t + s.sum; }, 0)), tot = c.all || 1;
                var rows = b.rules.map(function (r, i) {
                  var s = c.st[i], lim = r.cap || 0, w = lim ? Math.min(100, s.got / lim * 100) : (c.total ? s.got / c.total * 100 : 0), full = lim && s.got >= lim;
                  return '<div style="display:flex;flex-direction:column;gap:5px;padding:10px 12px;border-radius:14px;background:var(--u-bg)">'
                    + '<div class="row" style="gap:8px;align-items:center"><span style="display:inline-flex;align-items:center;gap:7px;min-width:0;flex:1"><i style="flex:0 0 10px;width:10px;height:10px;border-radius:50%;background:' + col(i) + '"></i><b style="font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(r.label || ruleText(r)) + '</b><span class="chip" style="font-size:12px;padding:2px 8px;background:var(--u-soft);color:var(--u-ink)">' + (r.kind === 'fix' ? '건당 ' + W(r.val) : (+r.val) + '%') + '</span></span><b style="font-size:16px;color:' + (s.got ? 'var(--u-acc)' : 'var(--u-mid)') + '">' + W(s.got) + '</b></div>'
                    + '<div class="bar" style="height:8px" role="img" aria-label="' + (lim ? '이 줄 한 달 최대의 ' + Math.round(w) + '퍼센트' : '받은 혜택 가운데 ' + Math.round(w) + '퍼센트') + '"><i style="width:' + w + '%;background:' + col(i) + '"></i></div>'
                    + '<div class="row" style="font-size:12.5px;color:var(--u-ink2)"><span>' + (s.n ? s.n + '건 · ' + W(s.sum) + ' 결제' : '해당 결제 없음') + (r.cnt ? ' · ' + s.n + '/' + r.cnt + '회' : '') + '</span><span>' + (lim ? (full ? '이 줄 최대 다 받음' : '최대 ' + W(lim) + '까지 ' + W(lim - s.got)) : '한도 없음') + '</span></div></div>';
                }).join('');
                return '<div style="display:flex;flex-direction:column;gap:8px">' + rows + '</div>' + (rest ? '<span class="sub">혜택이 붙지 않은 결제 ' + W(rest) + '</span>' : '');
              })()
            + (b.tiers && b.tiers.length ? '<span class="sub" style="color:' + (c.ok ? 'var(--u-ok)' : 'var(--u-err)') + '">전월 실적 ' + W(c.prev) + (c.ok ? '' : ' · 첫 구간에 못 미쳐 이번 달 혜택이 없을 수 있습니다') + '</span><span class="sub">구간: ' + tierTxt + (nextT ? ' · 이번 달 ' + W(Math.max(0, nextT.min - c.all)) + ' 더 쓰면 다음 달은 다음 구간' : '') + '</span>'
              : b.minPrev ? '<span class="sub" style="color:' + (c.ok ? 'var(--u-ok)' : 'var(--u-err)') + '">전월 실적 ' + W(c.prev) + ' / 조건 ' + W(b.minPrev) + (c.ok ? ' · 충족' : ' · 모자라 이번 달 혜택이 없을 수 있습니다') + '</span>' : '')
            + '</div>';
        }).join('')
      + '<span class="sub">「어느 카드 · 통장」에 이 이름을 고른 기록으로 계산했습니다. 한 결제에 여러 줄이 맞으면 혜택이 가장 큰 한 줄만 셉니다. 제외 가맹점 · 결제 시간 같은 카드사 기준에 따라 실제와 다를 수 있습니다.</span></div>';
  }
  var TAXK = 'semteo.taxgross';
  /* 연도별 카드 공제 기준(2026-11-22 확인 — 정책브리핑 2026.10.23 · 법령 개정 · 카드사 · 언론 3곳 이상 교차). 표에 없는 해는 한도 · 예상 공제를 보이지 않음(옛 기준을 보여 주지 않게).
     기준이 바뀌면 이 표만 고치고 docs/POLICY-WATCH.md 에 남긴다. base: 기본 한도[자녀 0 · 1 · 2명 이상](만 원), add: 추가 한도(만 원), cut: 총급여 기준(만 원) */
  var TAXR = { '2026': { cut: 7000, base: [[300, 350, 400], [250, 275, 300]], add: [300, 200], cr: 0.15, ck: 0.30, src: '2026년 사용분 기준(2026년 11월 확인)' } };
  function taxKids() { try { return Math.min(2, +(localStorage.getItem('semteo.taxkids') || 0) || 0); } catch (e) { return 0; } }
  function taxGross() { try { return +(localStorage.getItem(TAXK) || 0) || 0; } catch (e) { return 0; } }
  function taxCard() {
    if (SLIM || S.sp === 'fam' || S.sp === 'store') return '';   /* 연말정산 카드 사용은 가계부 정리로 뺌(SLIM) */
    var Y = String(new Date().getFullYear()), g = taxGross(), cr = 0, ch = 0, un = 0, skip = { housing: 1, bizexp: 1, fixed: 1 };
    X.book.forEach(function (r) { if (r.kind !== 'expense' || r.pay !== 'card' || skip[r.category] || String(r.date || '').slice(0, 4) !== Y) return; var a = +r.amount || 0; if (r.cardKind === 'credit') cr += a; else if (r.cardKind === 'check') ch += a; else un += a; });
    var head = '<div class="row"><span class="dsq-row" style="flex:1;min-width:0"><b style="font-size:15px">' + Y + '년 연말정산 카드 사용</b>' + '<details class="dsq"><summary aria-label="설명 보기">?</summary><div>총급여(세전 연봉 − 비과세 급여)를 넣으면 올해 카드로 쓴 금액이 공제 기준선(총급여의 25%)까지 얼마 남았는지 보여 드립니다. 총급여는 ' + (psyncOn() ? '이 기기와 내 계정(본인만)에 저장합니다.' : '이 기기에만 저장하고 서버로 보내지 않습니다.') + '</div></details>' + '</span><span class="sub">참고용</span></div>';
    if (!g || S.taxEdit) return '<div class="card" style="gap:10px" data-ds-new="2026-11-22">' + head
      + '<span class="sub">총급여를 넣으면 기준선까지 남은 돈을 봅니다.</span>'   /* 2026-11-23 대표 「이쁘게」: 설명은 제목 옆 ? 안으로, 칸과 저장 단추를 한 줄로 */
      + '<div class="taxrow"><span class="amtw"><input id="taxGross" data-krw type="text" inputmode="numeric" autocomplete="off" data-cm placeholder="올해 총급여 예: 40,000,000" aria-label="올해 총급여" value="' + (g ? commaStr(String(g)) : '') + '"></span><button type="button" class="btn sp" data-taxsave>저장</button></div>'
      + (g ? '<button type="button" class="lnk" data-taxcancel style="align-self:flex-end">취소</button>' : '') + '</div>';
    var th = Math.round(g * 0.25), tot = cr + ch + un, pc = th ? Math.min(100, Math.round(tot / th * 100)) : 0, over = tot - th;
    var seg = function (v, col) { return v > 0 ? '<i style="width:' + (tot ? v / Math.max(tot, th) * 100 : 0) + '%;background:' + col + '"></i>' : ''; };
    return '<div class="card" style="gap:10px" data-ds-new="2026-11-22">' + head
      + '<div class="kpi" style="display:flex;flex-direction:column;gap:2px"><span class="k">' + (over >= 0 ? '기준선 초과 금액' : '기준선까지 남은 금액') + '</span><b class="v" style="font-size:26px;color:' + (over >= 0 ? 'var(--u-acc)' : 'var(--u-ink)') + '">' + W(Math.abs(over)) + '</b></div>'
      + '<div style="position:relative;padding-top:22px"><span style="position:absolute;top:0;left:' + (th / Math.max(tot, th) * 100) + '%;transform:translateX(-50%);font-size:12px;font-weight:700;color:var(--u-ink2);white-space:nowrap">기준선</span><span style="position:absolute;top:18px;bottom:-4px;left:' + (th / Math.max(tot, th) * 100) + '%;width:2px;background:var(--u-ink);border-radius:1px"></span>'
      + '<div class="bar" style="height:14px;display:flex" role="img" aria-label="공제 기준선의 ' + pc + '퍼센트">' + seg(cr, 'var(--u-mid2)') + seg(un, 'var(--u-hair2)') + seg(ch, 'var(--u-acc)') + '</div></div>'
      + '<span class="sub">올해 카드 ' + W(tot) + ' · 기준선 ' + W(th) + '(총급여 ' + W(g) + '의 25%)</span>'
      + (function () { /* 신용 · 체크를 칸으로(2026-11-23 대표 「시각화」): 문턱을 채운 몫과 공제 대상이 된 몫 */
          var R0 = TAXR[Y], left = th, cu0 = cr + un, cf = Math.min(cu0, left); left -= cf; var kf = Math.min(ch, left);
          var T = [['신용카드', cu0, cf, R0 ? Math.round(R0.cr * 100) : 0, 'var(--u-mid2)', un ? '구분 안 함 ' + W(un) + ' 포함' : ''], ['체크카드', ch, kf, R0 ? Math.round(R0.ck * 100) : 0, 'var(--u-acc)', '']];
          return '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">' + T.map(function (q) {
            var amt = q[1], fill = q[2], over = Math.max(0, amt - fill), share = tot ? Math.round(amt / tot * 100) : 0;
            return '<div style="display:flex;flex-direction:column;gap:5px;padding:10px 12px;border-radius:14px;background:var(--u-bg);border-top:4px solid ' + q[4] + '">'
              + '<div class="row" style="font-size:13px"><b>' + q[0] + '</b><span class="sub">' + share + '%</span></div>'
              + '<b style="font-size:17px">' + W(amt) + '</b>'
              + '<div class="bar" style="height:8px;display:flex" role="img" aria-label="' + q[0] + ' 가운데 공제 대상 ' + (amt ? Math.round(over / amt * 100) : 0) + '퍼센트">' + (fill ? '<i style="width:' + (amt ? fill / amt * 100 : 0) + '%;background:var(--u-hair2)"></i>' : '') + (over ? '<i style="width:' + (over / amt * 100) + '%;background:' + q[4] + '"></i>' : '') + '</div>'
              + '<span style="font-size:12px;color:var(--u-ink2)">' + (over ? '공제 대상 ' + W(over) + (q[3] ? ' · ' + q[3] + '%' : '') : '문턱 채우는 데 쓰임') + '</span>'
              + (q[5] ? '<span class="sub" style="font-size:11.5px">' + q[5] + '</span>' : '') + '</div>';
          }).join('') + '</div><span class="sub" style="font-size:12px">회색은 문턱을 채운 몫, 색은 문턱을 넘어 공제 대상이 된 몫입니다.</span>';
        })()
      + (function () {
          var R = TAXR[Y]; if (!R) return '<div class="note"><span>' + Y + '년 공제 한도 기준은 확인한 뒤 반영합니다. 지금은 문턱까지의 흐름만 보여 드립니다.</span></div>';
          var hi = g > R.cut * 10000 ? 1 : 0, kids = taxKids(), lim = R.base[hi][kids] * 10000;
          var rem = th, cu = cr + un, c1 = Math.min(cu, rem); rem -= c1; var k1 = Math.min(ch, rem);
          var est = Math.round((cu - c1) * R.cr + (ch - k1) * R.ck), shown = Math.min(est, lim);
          var kc = function (n, l) { return '<button type="button" data-taxkids="' + n + '"' + (kids === n ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + '>' + l + '</button>'; };
          return '<div style="display:flex;flex-direction:column;gap:8px;border-top:1px dashed var(--u-hair2);padding-top:10px" data-ds-new="2026-11-22">'
            + '<div class="row"><span class="k" style="font-weight:700">자녀 수</span><div class="chips" role="group" aria-label="자녀 수" style="margin:0">' + kc(0, '없음') + kc(1, '1명') + kc(2, '2명 이상') + '</div></div>'
            + '<div class="kpi" style="display:flex;flex-direction:column;gap:2px"><span class="k">예상 카드 공제 (참고)</span><b class="v" style="font-size:26px;color:var(--u-acc)">' + W(shown) + '</b><span class="sub">기본 한도 ' + W(lim) + (est > lim ? ' · 한도에 닿았습니다' : ' · 한도까지 ' + W(lim - shown)) + '</span></div>'
            + '<div class="bar" style="height:12px" role="img" aria-label="기본 한도의 ' + Math.round(shown / lim * 100) + '퍼센트"><i style="width:' + Math.min(100, shown / lim * 100) + '%;background:var(--u-acc)"></i></div>'
            + '<span class="sub">계산: 문턱은 신용카드(구분 안 함 포함) 사용분부터 채우고, 넘은 금액에 신용카드 ' + Math.round(R.cr * 100) + '% · 체크카드 ' + Math.round(R.ck * 100) + '%를 곱했습니다. 소득공제액이라 실제로 줄어드는 세금은 이보다 작습니다.</span>'
            + '<span class="sub">전통시장 · 대중교통 · 도서 · 공연 등은 기본 한도와 따로 추가 한도(총급여 7,000만 원 이하 ' + W(R.add[0] * 10000) + ', 초과 ' + W(R.add[1] * 10000) + ')가 있습니다. 가계부에서는 따로 세지 않습니다. ' + R.src + '이며, 정부 세제개편안에 따라 2027년 사용분부터 바뀔 수 있습니다.</span></div>';
        })()
      + '<div class="note"><span>' + (over >= 0 ? '문턱을 넘은 뒤에는 체크카드 · 현금영수증의 공제율(30%)이 신용카드(15%)보다 높습니다.' : '문턱까지는 어떤 카드로 써도 공제가 없습니다. 문턱은 공제율이 낮은 신용카드 사용분부터 채웁니다.') + ' 주거 · 관리, 고정비, 사업 경비 분류와 현금 · 간편결제 기록은 넣지 않았습니다. 정확한 금액은 홈택스 연말정산 미리보기에서 확인하시길 바랍니다.</span></div>'
      + (un ? '<span class="sub">「구분 안 함」은 카드 종류를 고르지 않은 기록입니다. 기록을 열어 신용 · 체크를 고를 수 있습니다.</span>' : '')
      + '<div class="row" style="justify-content:flex-end"><button type="button" class="btn ghost" data-taxedit>총급여 바꾸기</button></div></div>';
  }
  /* 통계 「어디에 썼나」(2026-11-23): 「나」의 고른 달 지출을 분류별 막대로. 누르면 「내 지출 자세히」 */
  function whereCard() {
    if (S.sp !== 'me') return '';
    var by = {};
    X.book.forEach(function (r) { if (r.kind === 'expense' && !NOSPEND[r.category] && inYM(r.date)) by[r.category] = (by[r.category] || 0) + +r.amount; });
    var fxs = fixedSum(); if (fxs) by.fixed = fxs;
    var ks = Object.keys(by).sort(function (a, b) { return by[b] - by[a]; }); if (!ks.length) return '';
    var mx = by[ks[0]] || 1, tot = ks.reduce(function (t, k) { return t + by[k]; }, 0);
    return '<div class="card" data-no-report data-ds-new="2026-11-23"><button type="button" class="sdopen" data-sd="me" aria-label="' + mLabel(YM) + ' 분류별 지출 자세히 보기" style="gap:6px"><div class="row"><b style="font-size:15px">' + mLabel(YM) + ' 어디에 썼나</b><span class="sub">' + W(tot) + '</span></div>'
      + ks.slice(0, 6).map(function (k, i) { var c = CATC[i] || CATC[4]; return '<div class="whr"><span>' + esc(CATN[k] || k) + '</span><i><em style="width:' + Math.max(3, Math.round(by[k] / mx * 100)) + '%;background:' + c + '"></em></i><b>' + W(by[k]) + '</b></div>'; }).join('')
      + (ks.length > 6 ? '<span class="sub">외 ' + (ks.length - 6) + '가지 분류</span>' : '') + '</button></div>';
  }
  function vReport() {
    var ms = []; for (var i = 5; i >= 0; i--) ms.push(monthStart(YM, i).slice(0, 7));
    /* 2026-11-23 대표 「이게 왜 리즈네랑 탄비네에도 보이는 걸까」: 가족 공간 보고서가 예전 방식(내 가계부 + 가족이 보여 준 가계부)으로 셈 → 어느 공간이든 내 지출이 똑같이 보였음.
       이제 그 공간 가계부(최근 6개월 불러온 기록)의 지출 + 그 공간으로 옮긴 고정비로 셉니다 — 공간 대시보드 · 「전체」와 같은 기준 */
    var spc = curSpace(), mine = !spc || ledOf(spc) === X.pid;
    var val1 = function (ym) { return S.sp === 'me' ? mySpend(ym) : !mine ? 0 : (S.sp === 'fam' ? bizSum(ym, ['expense', 'cogs']) : bizCost(ym)) + (S.spid ? fixedSum(ym, S.spid) : 0); };
    var val2 = function (ym) { return S.sp === 'store' ? bizRev(ym) : S.sp === 'me' ? myIncome(ym) : 0; };
    var mx = Math.max.apply(null, ms.map(function (m) { return Math.max(val1(m), val2(m)); }).concat([1]));
    var l1 = S.sp === 'store' ? '비용' : '지출', l2 = S.sp === 'store' ? '매출' : S.sp === 'me' ? '수입' : '';
    var CHART = '<div class="card"><b style="font-size:15px">최근 6개월 ' + (S.sp === 'store' ? '매출과 비용' : l2 ? '지출과 수입' : esc(spc ? spc.name : '가족') + ' 지출') + '</b>'
      + '<div role="img" aria-label="최근 6개월 비교" style="display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px;align-items:end;height:140px;border-bottom:1px solid var(--u-hair);padding:0 4px">'
      + ms.map(function (m) { return '<div style="display:flex;gap:3px;align-items:flex-end;justify-content:center;height:100%"><span style="width:12px;height:' + PCT(val1(m), mx) + '%;background:var(--sp);border-radius:4px 4px 0 0"></span>' + (l2 ? '<span style="width:12px;height:' + PCT(val2(m), mx) + '%;background:var(--sp-soft);border:1px solid var(--sp);border-bottom:0;border-radius:4px 4px 0 0;box-sizing:border-box"></span>' : '') + '</div>'; }).join('') + '</div>'
      + '<div style="display:grid;grid-template-columns:repeat(6,minmax(0,1fr));font-size:12px;color:var(--u-ink2);text-align:center">' + ms.map(function (m) { return '<span>' + mLabel(m) + '</span>'; }).join('') + '</div>'
      + '<div class="legend" style="grid-template-columns:auto auto;justify-content:start;gap:4px 14px"><span><b style="background:var(--sp)"></b>' + l1 + '</span>' + (l2 ? '<span><b style="background:var(--sp-soft);border:1px solid var(--sp)"></b>' + l2 + '</span>' : '') + '</div></div>'
    ;
    /* 2026-11-25 리디자인(시안 「통계」): 대표 숫자 + 6개월 흐름 그래프 → 분류 순위 막대 → 기록 달력 → 흐름 · 세금 · 혜택. 칸을 누르면 그 달 자세히(data-sd) */
    if (window.GR) {
      var cur = val1(YM), prev = ms.slice(0, 5).map(val1).filter(function (v) { return v > 0; }), avg = prev.length ? prev.reduce(function (t, v) { return t + v; }, 0) / prev.length : 0, dif = Math.round(cur - avg);
      var sdA = 'data-sd="' + (S.sp === 'me' ? 'me' : 'sp') + '" data-sdym="' + YM + '"';
      CHART = GR.hero({ k: mLabel(YM) + ' ' + l1, v: W(cur), chip: avg ? (dif >= 0 ? '▲ ' : '▼ ') + W(Math.abs(dif)) + ' · 6개월 평균 대비' : '', chipC: dif >= 0 ? 'var(--s-me)' : 'var(--u-ok)', chart: GR.area(ms.map(val1), 'var(--sp)', ms.map(mLabel)), attrs: sdA });
      if (S.sp === 'me') {
        var by = {}; X.book.forEach(function (r) { if (r.kind === 'expense' && !NOSPEND[r.category] && inYM(r.date)) by[r.category] = (by[r.category] || 0) + +r.amount; });
        var fxs = fixedSum(); if (fxs) by.fixed = fxs;
        var ks = Object.keys(by).sort(function (a, b) { return by[b] - by[a]; }).slice(0, 6), tot = Object.keys(by).reduce(function (t, k) { return t + by[k]; }, 0);
        var cnt = {}; X.book.forEach(function (r) { if (r.kind === 'expense' && inYM(r.date)) cnt[r.date] = (cnt[r.date] || 0) + 1; });
        return CHART + GR.rank(mLabel(YM) + ' 분류별 지출', W(tot), ks.map(function (k, i) { return { n: CATN[k] || k, v: by[k], t: W(by[k]), c: CATC[i] || CATC[4], attrs: sdA }; }))
          + GR.heat(mLabel(YM) + ' 지출 기록 달력', YM, function (d) { return cnt[d] || 0; }, 'var(--sp)', function () { return sdA; })
          + (window.GR && !OFF.year ? GR.ins([{ i: 'spark', c: 'var(--s-me)', t: (+TODAY.slice(5, 7) <= 1 ? +TODAY.slice(0, 4) - 1 : +TODAY.slice(0, 4)) + ' 우리 가족 결산 — 한 해 기록을 한 장으로', attrs: 'data-goyear="' + (+TODAY.slice(5, 7) <= 1 ? +TODAY.slice(0, 4) - 1 : +TODAY.slice(0, 4)) + '" data-ds-new="2026-11-27"' }]) : '')
          + flowCard() + taxCard() + benefitCard()
          + '<div class="list rpl">' + ms.slice().reverse().map(function (m, i, arr) {
          var v1 = val1(m), v2 = l2 ? val2(m) : 0, pm = arr[i + 1], pv = pm ? val1(pm) : 0, df = pm && pv ? Math.round((v1 - pv) / pv * 100) : null;
          return RPM(m, v1, v2, df);
        }).join('') + '</div>';
      }
    }
    /* 2026-11-23 UI 개선(통계): 6개월 막대 · 어디에 썼나를 맨 위로, 기록으로 본 흐름 · 세금 · 혜택은 그 아래 */
    function RPM(m, v1, v2, df) { return '<button type="button" class="rpm" data-sd="' + (S.sp === 'me' ? 'me' : 'sp') + '" data-sdym="' + m + '" aria-label="' + (+m.slice(5, 7)) + '월 ' + l1 + ' 자세히 보기"><div class="row"><b>' + mLabel(m) + ' <span class="sub">' + m.slice(0, 4) + '</span></b>' + (df == null || !isFinite(df) || df === 0 ? '' : '<span class="rpd ' + (df > 0 ? 'up' : df < 0 ? 'dn' : '') + '">' + (df > 0 ? '▲ ' : df < 0 ? '▼ ' : '') + Math.abs(df) + '%</span>') + '</div>'
            + '<div class="rpb"><span>' + l1 + '</span><i><em style="width:' + Math.max(v1 ? 3 : 0, PCT(v1, mx)) + '%;background:var(--sp)"></em></i><b>' + W(v1) + '</b></div>'
            + (l2 ? '<div class="rpb"><span>' + l2 + '</span><i><em style="width:' + Math.max(v2 ? 3 : 0, PCT(v2, mx)) + '%;background:var(--u-ok)"></em></i><b class="pos">' + W(v2) + '</b></div>' : '') + '<span class="sub" style="display:block;text-align:right;font-size:12.5px;margin-top:2px">자세히 ›</span></button>'; }
    /* 시안 「통계」(2026-11-27 대표 「시안대로」): 「전체」는 공간별 몫 원형, 공간은 이번 달 기록 달력 — 숫자는 대시보드와 같은 셈(spSpend · bizSum) */
    var EXTRA = '';
    try { if (window.GR && X.loaded) {
      if (S.sp === 'all') { var SPR = spaces().filter(function (x) { return !(SLIM && x.kind === 'store'); }).map(function (sp) { return [sp, spSpend(sp)]; }), TT = SPR.reduce(function (t, r) { return t + r[1]; }, 0) || 1;
        SPR.sort(function (a, b) { return b[1] - a[1]; });
        EXTRA = GR.rings(SPR.slice(0, 3).map(function (r) { var k = r[0].kind; return { n: r[0].name || (k === 'me' ? '나' : k === 'store' ? '사업' : '가족'), p: Math.round(r[1] / TT * 100), c: k === 'me' ? 'var(--s-me)' : k === 'store' ? 'var(--s-store,#8A6416)' : 'var(--s-fam)', label: Math.round(r[1] / TT * 100) + '%', s: W(r[1]), attrs: 'data-sp="' + k + '"' + (r[0].id ? ' data-spid="' + esc(r[0].id) + '"' : '') }; })); }
      var hc = {}; (S.sp === 'all' || S.sp === 'me' ? X.book.filter(function (r) { return r.kind === 'expense' && inYM(r.date); }).map(function (r) { return r.date; }) : X.biz.filter(function (e) { return inYM(e.entry_date); }).map(function (e) { return e.entry_date; })).forEach(function (d) { hc[d] = (hc[d] || 0) + 1; });
      if (S.sp !== 'me') EXTRA += GR.heat(mLabel(YM) + ' 기록 달력', YM, function (d) { return hc[d] || 0; }, 'var(--sp)', function () { return 'data-sd="sp" data-sdym="' + YM + '"'; });
    } } catch (eX) { EXTRA = ''; }
    return CHART + EXTRA + whereCard() + flowCard() + taxCard() + benefitCard()
      + '<div class="list rpl">' + ms.slice().reverse().map(function (m, i, arr) {
          var v1 = val1(m), v2 = l2 ? val2(m) : 0, pm = arr[i + 1], pv = pm ? val1(pm) : 0, df = pm && pv ? Math.round((v1 - pv) / pv * 100) : null;
          return RPM(m, v1, v2, df);
        }).join('') + '</div>';
  }
  /* 위쪽 그림 요소(2026-11-19 대표 지적 「시각적인 요소가 다 빠졌더라」 — 처음 시안의 공간 칩 줄과 그림 단추 넷을 되가계부) */
  var QIC = { list: '<path d="M8 6h12M8 12h12M8 18h12"/><path d="M4 6h.01M4 12h.01M4 18h.01"/>', repeat: '<path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>', pen: '<path d="M14.500 4.500 19.500 9.500 9 20H4v-5Z"/><path d="m13 6 5 5"/>', gift: '<path d="M4 11h16v9H4z"/><path d="M3 7.500h18V11H3z"/><path d="M12 7.500V20"/><path d="M12 7.500C10.500 4 7 4.500 7.500 6.500 8 8 12 7.500 12 7.500Zm0 0C13.500 4 17 4.500 16.500 6.500 16 8 12 7.500 12 7.500Z"/>', cal: '<path d="M4 6.500h16V20H4z"/><path d="M4 11h16M8 4v4M16 4v4"/>', flag: '<path d="M6 21V4"/><path d="M6 5h11l-2.500 3.500L17 12H6"/>', coin: '<circle cx="12" cy="12" r="8"/><path d="M12 8v8M9.500 10h5M9.500 14h5"/>', box: '<path d="M4 8l8-4 8 4v8l-8 4-8-4Z"/><path d="M4 8l8 4 8-4M12 12v8"/>', spark: '<path d="M12 3l1.800 5.200L19 10l-5.200 1.800L12 17l-1.800-5.200L5 10l5.200-1.800Z"/><path d="M19 15l.700 2.300L22 18l-2.300.700L19 21l-.700-2.300L16 18l2.300-.700Z"/>', shop: '<path d="M4 10h16v10H4z"/><path d="M3 10l2-5h14l2 5M10 20v-5h4v5"/>' };
  /* 이 공간의 물건(2026-11-20 대표 「물건도 나 · 가족 · 사업 중 어디 것인지」): 가족 · 사업 대시보드 아래에 그 공간으로 고른 물건만 */
  function spThings() {
    if (OFF.asset) return '';
    if ((S.sp !== 'fam' && S.sp !== 'store') || !S.spid) return '';
    var list = X.assets.filter(function (a) { return !isFixed(a) && held(a) && a.ledgerSpace === S.spid; }).sort(function (x, y) { return (y.purchaseDate || '') < (x.purchaseDate || '') ? -1 : 1; });
    spOthers('asset', S.spid).forEach(function (r) { var d = r.data || {}; list.push({ id: null, _o: memName(r.owner_id), name: d.n || '물건', category: d.c || 'other', purchaseDate: d.d || null, purchasePrice: +d.p || 0 }); });
    var sp = spById(S.spid), sum = list.reduce(function (t, a) { return t + (+a.purchasePrice || 0); }, 0);
    return '<div class="card" style="gap:8px" data-ds-new="2026-11-20"><div class="row"><b style="font-size:15px">' + esc(sp ? sp.name : '') + '의 물건</b><span class="sub">' + list.length + '개 · ' + W(sum) + '</span></div>'
      + (list.length ? '<div class="list">' + list.slice(0, 8).map(function (a) { var cn = nameIn(ASSET_CATS, a.category === 'clothing' ? 'fashion' : a.category); var sub0 = esc(cn) + (a.purchaseDate ? ' · ' + esc(String(a.purchaseDate).replace(/-/g, '.')) : '') + (a._o ? ' · ' + esc(a._o) + '의 물건' : ''); return a._o ? '<div class="li">' + badge(cn || '기타', a.category) + '<span class="t"><b style="font-size:15px">' + esc(a.name) + '</b><span class="sub">' + sub0 + '</span></span><b style="flex:none">' + W(a.purchasePrice || 0) + '</b></div>' : editBtn('data-vasset', a.id, esc(a.name), sub0, '<b style="flex:none">' + W(a.purchasePrice || 0) + '</b>', badge(cn || '기타', a.category)); }).join('') + '</div>' + (list.length > 8 ? '<span class="sub">나머지 ' + (list.length - 8) + '개는 「나 › 기록 › 자산」에서 공간을 골라 보실 수 있습니다.</span>' : '')
        : '<span class="sub">내 물건을 열어 「어느 공간의 물건입니까?」에서 이 공간을 고르면 여기에 모입니다. 가계부를 만든 공간이면 함께 쓰는 사람에게도 보입니다.</span>') + '</div>';
  }
  var TOPBAR = '', QUICKINPUT = '', QUICKMENU = '';
  function topVisual() {
    /* 어느 공간인지 헷갈리지 않게(2026-11-20 대표 「지금 어느 모드인지 헷갈려 — 모드별로 선택 후 해당 페이지」): 첫 줄은 형태(전체 · 나 · 가족 · 사업) 고르기,
       둘째 줄은 고른 형태의 공간들(하나여도 이름이 보이게). 공간 그림은 공간마다 따로 */
    var SPL = spaces().filter(function (x) { return !(SLIM && x.kind === 'store'); }), MODES = [['all', '전체'], ['me', '내 기록'], ['fam', '가족'], ['store', '사업']].filter(function (m) { return m[0] === 'all' || ((!SLIM || m[0] !== 'store') && SPL.some(function (x) { return x.kind === m[0]; })); });
    /* 고르기 줄 단추 모양은 가계부 · 다이어리 공통(datasmith-pickbar.js) */
    var mode = '<div class="spmode" role="tablist" aria-label="공간 형태">' + DS_PICKBAR.html({ role: 'tab', items: MODES.map(function (m) { return { label: m[1], on: S.sp === m[0], attrs: 'data-sp="' + m[0] + '"', color: SP[m[0]].c }; }), add: { cls: 'spadd', attrs: 'data-spmanage="1"', aria: '공간 관리 — 만들기 · 이름 · 순서 · 구성원' } }) + '</div>';
    var mine = S.sp === 'all' || S.sp === 'me' ? [] : SPL.filter(function (x) { return x.kind === S.sp; });
    var chips = mine.map(function (x) { var k = x.kind, c = SP[k], on = curSpace() && curSpace().id === x.id, lk = lookOf(k, x.id);
      return '<button type="button" data-sp="' + k + '" data-spid="' + esc(x.id) + '"' + (on ? ' class="on" aria-current="true"' : '') + ' style="--sp:' + c.c + ';--sp-soft:' + c.s + '">' + ((lk.photo || lk.icon) ? avatar(k, 30, x.id) : '<span class="spm" style="background:var(--sp-soft);color:var(--sp)">' + spAbbr(k, spClub(x)) + '</span>') + '<span>' + esc(x.name) + '</span>' + (on && mine.length > 1 ? '<span class="spnow">보는 중</span>' : '') + '</button>'; }).join('');
    var famL = S.sp === 'fam' && curSpace() && curSpace().led && curSpace().led === X.pid;
    var q = [famL ? ['data-famrec="expense"', 'pen', '지출 기록', 'var(--s-me)', 'var(--s-me-soft)', true] : ['data-form="book:expense"', 'pen', '지출 기록', 'var(--s-me)', 'var(--s-me-soft)', true], ['data-give="1"', 'gift', '주고받은 돈', 'var(--s-give)', 'var(--s-give-soft,var(--u-soft))', ACC.envelope], ['data-cal="1"', 'cal', '캘린더', 'var(--s-plan)', 'var(--s-plan-soft)', true], ['data-newplan="1"', 'flag', '새 계획', 'var(--s-store)', 'var(--s-store-soft)', ACC.project], ['data-newplan="shop"', 'list', '장보기 목록', 'var(--s-store)', 'var(--s-store-soft)', ACC.project], ['data-form="book:income"', 'coin', '수입 기록', 'var(--s-me)', 'var(--s-me-soft)', true], ['data-newasset="1"', 'box', '물건 등록', 'var(--s-plan)', 'var(--s-plan-soft)', true], ['data-form="plancost"', 'flag', '계획 지출', 'var(--s-plan)', 'var(--s-plan-soft)', ACC.project], ['data-form="biz"', 'shop', '사업 매출', 'var(--s-store)', 'var(--s-store-soft)', ACC.business && !SLIM], ['data-bulk="1"', 'spark', 'AI로 한꺼번에', 'var(--u-acc)', 'var(--u-soft)', true], ['data-sd="me"', 'list', '지출 자세히', 'var(--s-me)', 'var(--s-me-soft)', true], ['data-mgo="fixed"', 'repeat', '고정비', 'var(--s-me)', 'var(--s-me-soft)', true], ['data-mgo="asset"', 'box', '내 물건', 'var(--s-plan)', 'var(--s-plan-soft)', true],
      /* 고를 수 있는 다른 기능(2026-11-23 대표 「있는 기능을 묶음별로 고르게」) — 기본값에는 없음 */
      ['data-addgive="1"', 'gift', '주고받은 돈 기록', 'var(--s-me)', 'var(--s-me-soft)', ACC.envelope], ['data-fixinc=""', 'coin', '고정 수입 등록', 'var(--s-me)', 'var(--s-me-soft)', true],
      ['data-newfixed="fixedcost"', 'repeat', '고정비 등록', 'var(--s-plan)', 'var(--s-plan-soft)', true], ['data-pmed=""', 'list', '결제 수단 추가', 'var(--s-plan)', 'var(--s-plan-soft)', true],
      ['data-newcal="1"', 'cal', '일정 추가', 'var(--s-store)', 'var(--s-store-soft)', true], ['data-goalnew="1"', 'flag', '목표 만들기', 'var(--s-store)', 'var(--s-store-soft)', true],
      ['data-mgo="book"', 'list', '가계부 기록 목록', 'var(--s-fam)', 'var(--s-fam-soft)', true]].filter(function (x) { return x[5] && OFFK.indexOf(x[0]) < 0; });
    /* 2026-11-23 대표 「이건 다 동일해야 하는 거 아녀?」: 공간(나 · 가족 · 사업)마다 단추 수와 자리가 달랐음 → 모든 공간에서 같은 단추 · 같은 차례.
       「지출 자세히 · 고정비 · 내 물건」은 「나」 것이라 다른 공간에서 누르면 「나」로 옮겨 엶(data-mgo 가 원래 그렇게 함). 가족 공간의 「지출 기록」은 이 공간 지출 창을 열되 누른 횟수는 같은 단추로 셈. */
    var qKey = function (x) { return x[0] === 'data-famrec="expense"' ? 'data-form="book:expense"' : x[0]; };
    /* 자주 찾는 순서(2026-11-20 대표 「여기 자주 찾는 넣어 주라」): 이 기기에서 많이 누른 단추가 앞으로(같으면 원래 차례). 누른 횟수는 이 기기에만 */
    q = window.DS_QUICK ? DS_QUICK.order('semteo.quick.use', q, qKey) : q;   /* 가계부 · 다이어리 공통(datasmith-quick.js) */
    /* 대시보드 맨 위 「가족 · 사업 구성원 추가」 단추는 없앴습니다(2026-11-20 대표 지시) — 사람 추가는 「함께 쓰는 사람」 카드의 「+ 추가하기」 하나로 */
    var addm = '';
    /* 공간 고르기는 탭 줄 위(2026-11-20 대표 「프로필이 가장 위, 그다음 대시보드 — 그래야 안 헷갈림」) — #spbar 에 따로 그립니다 */
    TOPBAR = mode + (chips ? '<div class="spchips" role="group" aria-label="' + esc(SP[S.sp].name) + ' 공간 선택">' + chips + '</div>' : '');
    /* 2026-11-25 리디자인: 프로필 카드(그림 · 이름 · 소개 · 수정 + 아래 고르기 줄) — 네 탭 같은 자리. 「수정」은 공간 관리(만들기 · 이름 · 순서 · 구성원 · 삭제) */
    if (window.DS_PICKBAR && DS_PICKBAR.card) {
      var csp = S.sp === 'all' ? null : curSpace(), nmP = S.sp === 'all' ? '전체' : (csp ? csp.name : SP[S.sp].name);
      var fgP = famGroupName(), subP = S.sp === 'all' ? (fgP === '모임' ? '내 기록 · 모임' : fgP === '가족' ? '내 기록 · 가족' : '내 기록 · 가족 · 모임') + (SLIM ? '' : ' · 사업') + ' 합계' : S.sp === 'me' ? '개인 가계부' : S.sp === 'fam' ? (spClub(csp) ? '모임 가계부' : '가족 가계부') + (csp && csp.members ? ' · 구성원 ' + csp.members.length + '명' : '') : '사업 가계부';
      var tgP = []; if (S.sp === 'me') tgP.push(mLabel(YM) + ' 지출 ' + W(mySpend(YM))); tgP.push(window.DS_LANG === 'en' ? SPL.length + (SPL.length === 1 ? ' space' : ' spaces') : '공간 ' + SPL.length + '개');   /* 영어판 「Space 3」→「3 spaces」 */
      /* 가계부의 나 · 가족을 다른 화면의 프로필 모듈에도 보이게 이 기기에 남김(이름 · 이번 달 지출 · 구성원 수만, 2026-11-28) */
      try { localStorage.setItem('ds.salim.sp', JSON.stringify({ at: Date.now(), list: SPL.filter(function (x) { return !x.all && (x.kind === 'me' || x.kind === 'fam'); }).map(function (x) { return { id: x.id, kind: x.kind, name: x.name || (x.kind === 'me' ? '나' : '가족'), club: x.kind === 'fam' && spClub(x) ? 1 : 0, who: x.kind === 'fam' ? (famWho(x.id) || undefined) : undefined, ppl: x.kind === 'fam' ? spPplNames(x) : undefined, pid: x.kind === 'fam' ? spPplIds(x) : undefined, line: x.kind === 'me' ? mLabel(YM) + ' 지출 ' + W(mySpend(YM)) : (x.members ? '구성원 ' + x.members.length + '명' : '함께 쓰는 가계부') }; }) })); } catch (eSS) {}
      var UNI = '';   /* 모든 화면 같은 프로필 모듈(2026-11-28 대표 「동그라미 친 모듈 하나만 · 가계부의 나 · 가족도 넣어 줘」) */
      try { if (window.DS_FAMILY && DS_FAMILY.photo) DS_FAMILY.photo.ledger = { can: function () { return false; } }; } catch (eH) {}
      try { if (window.DS_FAMILY && DS_FAMILY.topCard) UNI = DS_FAMILY.topCard({ cur: S.sp === 'all' ? 'ledger:all' : 'ledger:' + (csp ? csp.id : S.sp), view: S.view, edit: { attrs: 'data-spmanage="1"', aria: '공간 수정 · 추가 · 삭제', label: '수정' },
        same: function (m) { if (m.svc !== 'ledger') return null; var x = SPL.filter(function (y) { return 'ledger:' + y.id === m.key; })[0]; return x ? 'data-sp="' + x.kind + '" data-spid="' + esc(x.id) + '"' : null; },
        fallback: null }); } catch (eU) { UNI = ''; }   /* 「가계부 전체」 칩은 뺌(2026-11-29 대표 「어쩔 때 뜨고 어쩔 때 안 떠 — 없애 줘」) */
      if (UNI) TOPBAR = UNI; else TOPBAR = DS_PICKBAR.card({ av: S.sp === 'all' ? '<b style="font-size:20px">' + SPL.length + '</b>' : avatar(S.sp, 56), color: S.sp === 'all' ? 'var(--u-ink)' : SP[S.sp].c, name: nmP, sub: subP, tags: tgP, edit: { attrs: 'data-spmanage="1"', aria: '공간 수정 · 추가 · 삭제' }, bar: TOPBAR });
    }
    QUICKINPUT = '<div id="ds-qa-slot" data-ds-new="2026-11-19"></div>'
      + (window.DS_QUICK ? (DS_QUICK.head2 ? DS_QUICK.head2('semteo.quick.use') : DS_QUICK.head()) : '');
    QUICKMENU = (function () {   /* 2026-11-23 대표 「카테고리별로 정리」 · 「기본값 + 묶음마다 고르기 · 한 줄당 3개」: 묶음 차례 · 자리는 고정, 묶음 안에서만 자주 누른 순. 편집 단추로 묶음마다 고름(DS_QUICK.picked · 이 기기) */
          var QG = [['기록하기', 'var(--s-me)', ['data-form="book:expense"', 'data-form="book:income"', 'data-bulk="1"'], ['data-addgive="1"', 'data-fixinc=""']],
            ['고정비 · 물건', 'var(--s-plan)', ['data-mgo="fixed"', 'data-newasset="1"', 'data-mgo="asset"'], ['data-newfixed="fixedcost"', 'data-pmed=""']],
            ['계획 · 일정', 'var(--s-store)', ['data-newplan="1"', 'data-form="plancost"', 'data-cal="1"'], ['data-newcal="1"', 'data-goalnew="1"', 'data-newplan="shop"']],
            ['돈 흐름 보기', 'var(--s-fam)', ['data-sd="me"', 'data-give="1"', 'data-form="biz"'], ['data-mgo="book"']]].map(function (g) { return [g[0], g[1], g[2].filter(function (k) { return OFFK.indexOf(k) < 0; }), g[3].filter(function (k) { return OFFK.indexOf(k) < 0; })]; });
          QG.forEach(function (g) { if (g[0] === '고정비 · 물건' && OFF.asset) g[0] = '고정비'; });
          var SOFT = { 'var(--s-me)': 'var(--s-me-soft)', 'var(--s-plan)': 'var(--s-plan-soft)', 'var(--s-store)': 'var(--s-store-soft)', 'var(--s-fam)': 'var(--s-fam-soft)' };
          var one = function (x) { return '<button type="button" data-qu="' + esc(qKey(x)) + '" ' + x[0] + '><span class="qi" style="background:' + x[4] + ';color:' + x[3] + '"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + QIC[x[1]] + '</svg></span><b>' + x[2] + '</b></button>'; };
          if (window.DS_QUICK && DS_QUICK.reg) DS_QUICK.reg('semteo.quick.use', { G: function () { return QG; }, list: function () { return q; }, keyOf: qKey, redraw: function () { render(); } });
          /* 2026-11-25 리디자인(대표 「사용자마다 원하는 대표 기능 4가지」): 묶음 머리 없이 한 줄 4칸, 「편집」으로 4개 선택(DS_QUICK.four · 이 기기) */
          var D4 = ['data-form="book:expense"', 'data-form="book:income"', 'data-mgo="fixed"', 'data-cal="1"'];
          if (window.DS_QUICK && DS_QUICK.four) { DS_QUICK.reg('semteo.quick.use', { G: function () { return QG; }, list: function () { return q; }, keyOf: qKey, four: true, D4: D4, redraw: function () { render(); } });
            var F4 = DS_QUICK.four('semteo.quick.use', q, QG, qKey, D4);
            return '<div class="quick qg gq4" role="group" aria-label="자주 찾는 기능">' + F4.map(function (o) { var y = o.x.slice(); y[3] = o.color; y[4] = SOFT[o.color] || 'var(--u-soft)'; return one(y); }).join('') + '</div>'
              + (DS_QUICK.moreBtn ? DS_QUICK.moreBtn('semteo.quick.use') + DS_QUICK.hidden('semteo.quick.use', F4.map(function (o) { return o.key; })) : '') + (DS_QUICK.now ? DS_QUICK.now('semteo.quick.use', F4.map(function (o) { return o.key; })) : ''); }
          var GR = window.DS_QUICK && DS_QUICK.picked ? DS_QUICK.picked('semteo.quick.use', q, QG, qKey) : QG.map(function (g) { return { name: g[0], color: g[1], items: q.filter(function (x) { return g[2].indexOf(qKey(x)) >= 0; }) }; });
          return GR.map(function (g) { var L = g.items.map(function (x) { var y = x.slice(); y[3] = g.color; y[4] = SOFT[g.color]; return y; });
            return (DS_QUICK.gh ? DS_QUICK.gh(g.name, g.color) : '') + '<div class="quick qg" role="group" aria-label="' + g.name + '">' + L.map(one).join('') + '</div>'; }).join('');
        })();
    return obCard() + finvBox() + addm + (S.sp === 'me' ? meHero() + surCard() : S.sp === 'fam' ? famHero() : '');
  }
  /* 경조사 계획 ↔ 주고받은 돈(2026-11-25 대표 「감사한 마음은 잊지 않고 · 경조사는 경조사 기능으로 바로 이어지고 서로 연동」):
     계획 줄(ds_proj_items) type 'note' · link_svc 'envelope' · note 'give:기록번호' 로 잇습니다 — 새 표 없음.
     금액 · 상대는 기록한 사람만 봅니다(다른 참여자의 연결은 건수만). 주고받은 돈을 지워도 연결 줄은 남고 화면에서 빠집니다(휴지통에서 되살리면 다시 보임). */
  var EVRX = /돌|백일|결혼|웨딩|약혼|상견례|장례|칠순|팔순|환갑|회갑|생신|집들이|개업|잔치|경조/;
  function pgLinks(pid) { return X.items.filter(function (i) { return i.proj_id === pid && i.link_svc === 'envelope' && /^give:/.test(i.note || ''); }); }
  function pgMine(pid) { var seen = {}; return pgLinks(pid).map(function (i) { var id = i.note.slice(5); if (seen[id]) return null; seen[id] = 1; return X.env.filter(function (r) { return r.id === id; })[0] || null; }).filter(Boolean); }
  function pgOthers(pid) { return pgLinks(pid).filter(function (i) { return UID && i.user_id && i.user_id !== UID; }).length; }
  function giveLinkOf(gid) { return X.items.filter(function (i) { return i.link_svc === 'envelope' && i.note === 'give:' + gid && (!i.user_id || i.user_id === UID); }); }
  function evPlan(p) { return !!p && (p.kind === 'wedding' || p.kind === 'baby' || EVRX.test(p.title || '') || pgLinks(p.id).length > 0); }
  function evKind(p) { var t = (p && p.title) || ''; if (/장례/.test(t)) return 'funeral'; if (/생신|환갑|회갑|칠순|팔순/.test(t)) return 'birthday'; if (/집들이|개업/.test(t)) return 'housewarm'; if (/돌|백일|출산/.test(t)) return 'baby'; if (/결혼|웨딩|약혼|상견례/.test(t)) return 'wedding'; return p && (p.kind === 'wedding' || p.kind === 'baby') ? p.kind : 'etc'; }
  function giveCard(p) {
    if (!evPlan(p)) return '';
    var rs = pgMine(p.id), oth = pgOthers(p.id), inn = 0, out = 0, ni = 0, no = 0, ro = !!((S.PMEM || {})[p.id] && S.PMEM[p.id].me === 'view');
    rs.forEach(function (r) { if (r.direction === 'in') { inn += +r.amount || 0; ni++; } else { out += +r.amount || 0; no++; } });
    var spent = planSpent(p.id);
    return '<div class="card" style="gap:12px" data-ds-new="2026-11-25"><div class="row"><b style="font-size:15px">주고받은 마음</b><button type="button" class="lnk" data-give="1" style="min-height:36px">주고받은 돈 ›</button></div>'
      + '<div class="grid2"><div style="background:var(--u-soft);border-radius:16px;padding:12px 14px;display:flex;flex-direction:column;gap:2px"><span class="sub">받은 마음 · ' + ni + '명</span><b class="pos" style="font-size:20px">' + W(inn) + '</b></div>'
      + '<div style="background:var(--u-hair);border-radius:16px;padding:12px 14px;display:flex;flex-direction:column;gap:2px"><span class="sub">보낸 마음 · ' + no + '명</span><b style="font-size:20px">' + W(out) + '</b></div></div>'
      + (inn && spent ? '<div class="fxbar" role="img" aria-label="행사 지출 가운데 받은 마음 ' + Math.min(100, Math.round(inn / spent * 100)) + '퍼센트"><i style="flex:' + Math.min(inn, spent) + ';background:var(--s-give)"></i>' + (spent > inn ? '<i style="flex:' + (spent - inn) + ';background:var(--u-hair2)"></i>' : '') + '</div><span class="sub">이 계획 지출 ' + W(spent) + ' 가운데 ' + Math.min(100, Math.round(inn / spent * 100)) + '%를 받은 마음으로 채웠습니다.</span>' : '')
      + (rs.length ? '<div class="list">' + rs.slice().sort(function (a, b) { return (+b.amount || 0) - (+a.amount || 0); }).slice(0, 5).map(function (r) { return giveRowBtn(r, p.id); }).join('') + '</div>' + (rs.length > 5 ? '<button type="button" class="lnk" data-pgivelist="' + p.id + '" style="align-self:center">' + rs.length + '명 모두 보기 ›</button>' : '') : '<span class="sub">받은 마음을 기록해 두면 잊지 않고 돌려드릴 수 있습니다.</span>')
      + (oth ? '<span class="sub">다른 참여자가 이은 기록 ' + oth + '건(금액은 기록한 분만 봅니다)</span>' : '')
      + (ro ? '' : '<div class="grid2"><button type="button" class="btn" style="background:var(--s-give);color:var(--u-on)" data-pgiveadd="' + p.id + '">+ 받은 마음 기록</button><button type="button" class="btn ghost" data-pgiveimp="' + p.id + '">기록 불러오기</button></div>')
      + '</div>';
  }
  function pgList(pid) {
    var p = X.proj.filter(function (x) { return x.id === pid; })[0], rs = pgMine(pid).slice().sort(function (a, b) { return a.person < b.person ? -1 : 1; }); if (!p) return;
    openSheet('<span class="grip"></span><div class="sh-h"><b>' + esc(p.title) + ' · 주고받은 마음</b>' + XB + '</div>' + '<div class="list">' + rs.map(function (r) { return giveRowBtn(r, pid); }).join('') + '</div><span class="sub">줄을 누르면 수정 · 삭제입니다.</span>');
  }
  /* 주고받은 돈에서 불러오기: 내 경조사 기록 가운데 아직 이 계획과 잇지 않은 것을, 계획 날짜와 가까운 순서로 */
  function pgImp(pid) {
    var p = X.proj.filter(function (x) { return x.id === pid; })[0]; if (!p) return;
    var have = {}; pgLinks(pid).forEach(function (i) { have[i.note.slice(5)] = 1; });
    var ref = p.due_on || TODAY, dist = function (d) { return Math.abs(dayDiff(d || TODAY) - dayDiff(ref)); };
    var rows = X.env.filter(function (r) { return !r._sh && gType(r) === '경조사'; }).sort(function (a, b) { return dist(a.event_date) - dist(b.event_date); }).slice(0, 200);
    S.pgimp = { pid: pid, sel: {} };
    openSheet('<span class="grip"></span><div class="sh-h"><b>주고받은 돈에서 불러오기</b>' + XB + '</div>'
      + '<span class="sub">이미 기록한 경조사를 골라 이 계획에 잇습니다. 기록을 새로 만들지 않습니다.</span>'
      + '<input id="pgQ" type="search" placeholder="검색 — 이름 · 메모" aria-label="불러올 기록 검색" style="width:100%;min-height:46px;border-radius:14px;border:1px solid var(--u-hair2);padding:0 14px;background:var(--u-surf);color:var(--u-ink);font:inherit;font-size:16px">'
      + '<div class="list">' + (rows.length ? rows.map(function (r) { var on = have[r.id];
          return '<button type="button" class="li" data-pgpick="' + esc(r.id) + '" data-q="' + esc(((r.person || '') + ' ' + (r.memo || '')).toLowerCase()) + '" aria-pressed="false"' + (on ? ' disabled' : '') + ' style="border:0;background:none;width:100%;text-align:left;cursor:pointer;color:inherit;font:inherit' + (on ? ';opacity:.55' : '') + '"><span class="bdg shck" aria-hidden="true" style="background:none;border:2px solid var(--u-hair2)"></span><span class="t"><b>' + esc(r.person) + '</b><span class="sub">' + esc(eKindName(r)) + ' · ' + (r.direction === 'in' ? '받음' : '보냄') + ' · ' + esc(r.event_date || '') + (on ? ' · 이미 이어짐' : '') + '</span></span><b class="' + (r.direction === 'in' ? 'pos' : '') + '">' + W(r.amount) + '</b></button>'; }).join('') : '<span class="sub">경조사 기록이 아직 없습니다.</span>') + '</div>'
      + '<button type="button" class="btn" data-pggo="1" disabled>선택한 기록 잇기</button>', true);
  }
  function pgImpPaint() {
    var n = Object.keys(S.pgimp.sel).length, b = document.querySelector('[data-pggo]'); if (b) { b.disabled = !n; b.textContent = n ? '고른 ' + n + '건 잇기' : '선택한 기록 잇기'; }
    [].forEach.call(document.querySelectorAll('[data-pgpick]'), function (x) { var on = !!S.pgimp.sel[x.getAttribute('data-pgpick')], ck = x.querySelector('.shck'); x.setAttribute('aria-pressed', on);
      if (ck) { ck.style.cssText = on ? 'background:var(--u-ink);color:var(--u-on);display:grid;place-items:center' : 'background:none;border:2px solid var(--u-hair2)'; ck.innerHTML = on ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg>' : ''; } });
  }
  document.addEventListener('input', function (e) { if (e.target && e.target.id === 'pgQ') { var q = (e.target.value || '').trim().toLowerCase(); [].forEach.call(document.querySelectorAll('[data-pgpick]'), function (x) { x.hidden = !!q && x.getAttribute('data-q').indexOf(q) < 0; }); } }, true);
  async function pgLink(pid, gids) {
    var base = planItems(pid).length, rows = gids.map(function (id, i) { return { proj_id: pid, type: 'note', title: '주고받은 돈 연결', link_svc: 'envelope', note: 'give:' + id, sort: base + i }; });
    if (!rows.length) return 0;
    var ri = await sb.from('ds_proj_items').insert(rows).select(); if (ri.error) throw ri.error; (ri.data || []).forEach(function (x) { X.items.push(x); }); return rows.length;
  }
  async function pgUnlink(gid) {
    var ls = giveLinkOf(gid); for (var i = 0; i < ls.length; i++) { var r = await sb.from('ds_proj_items').delete().eq('id', ls[i].id).select('id'); if (r.error) throw r.error; }
    var ids = ls.map(function (x) { return x.id; }); X.items = X.items.filter(function (x) { return ids.indexOf(x.id) < 0; });
  }
  /* 기록 창의 「계획에 잇기」 칸: 경조사일 때만. 경조사로 보이는 계획을 앞에 */
  function pgSelect(cur) {
    var ps = X.proj.filter(function (p) { return p.status !== 'archived'; }); if (!ps.length) return '';
    ps = ps.slice().sort(function (a, b) { return (evPlan(b) ? 1 : 0) - (evPlan(a) ? 1 : 0); });
    return F('fGPlan', '계획에 잇기 (선택)', '<select id="fGPlan" class="sel"><option value="">잇지 않음</option>' + ps.map(function (p) { return '<option value="' + esc(p.id) + '"' + (p.id === cur ? ' selected' : '') + '>' + esc(p.title) + (p.due_on ? ' · ' + esc(p.due_on) : '') + '</option>'; }).join('') + '</select>');
  }
  async function pgSync(gid, want) {   /* 기록 창에서 고른 계획으로 맞춤(바뀐 때만) */
    var cur = giveLinkOf(gid).map(function (i) { return i.proj_id; });
    if (want && cur.length === 1 && cur[0] === want) return '';
    if (!want && !cur.length) return '';
    await pgUnlink(gid); if (want) { await pgLink(want, [gid]); var p = X.proj.filter(function (x) { return x.id === want; })[0]; return p ? '「' + p.title + '」 계획에도 이었습니다' : ''; }
    return '계획과의 연결을 끊었습니다';
  }
