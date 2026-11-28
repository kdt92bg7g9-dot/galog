  /* ---------- AI로 한 번에 입력(2026-11-19 대표 지시: 지출 · 수입 · 주고받은 돈 · 물건 · 사업 매출 · 비용을 한 번에) ----------
     가진 파일 + 복사한 명령어를 AI에 올리고, AI가 돌려준 JSON 하나를 붙여 넣으면 종류마다 나눠 보여 주고 「넣기」 한 번으로 모두 새 기록으로 더합니다.
     있던 기록은 고치거나 지우지 않습니다. 같은 날짜 · 금액 · 내용의 기록이 이미 있으면 빼고 넣습니다. */
  var BK = { groups: null, flags: {} };
  var BKIND = [['expense', '지출'], ['income', '수입'], ['give', '주고받은 돈'], ['asset', '물건'], ['store', '사업 매출 · 비용']].filter(function (x) { return !(OFF.asset && x[0] === 'asset') && !(SLIM && x[0] === 'store'); });
  function bulkPrompt() {
    var L = [];
    L.push('함께 올린 자료(엑셀 · CSV · 통장 · 카드 내역 · 사진 · 메모)에서 돈 기록을 찾아, 아래 형식의 JSON 하나로만 답해 주시길 바랍니다. 설명 없이 JSON만, 코드 블록 하나로 답합니다.');
    L.push('');
    L.push('[형식] 자료에 없는 종류는 빼도 됩니다.');
    L.push('{');
    L.push('  "expense": [ { "date": "2026-11-01", "amount": 12000, "category": "식비", "memo": "마트 장보기" } ],');
    L.push('  "income":  [ { "date": "2026-11-25", "amount": 3000000, "category": "급여", "memo": "11월 월급" } ],');
    L.push('  "give":    [ { "date": "2026-11-08", "amount": 100000, "type": "경조사", "event": "결혼", "direction": "보냄", "person": "(예시) 친구", "memo": "" } ],');
    L.push('  "asset":   [ { "name": "노트북", "date": "2025-03-02", "price": 1500000, "category": "전자기기" } ]' + (SLIM ? '' : ','));
    if (!SLIM) L.push('  "store":   [ { "date": "2026-11-01", "amount": 450000, "kind": "매출", "category": "카드 매출", "memo": "" } ]');
    L.push('}');
    L.push('');
    L.push('[칸 설명]');
    L.push('- expense(지출) category: ' + EXP.filter(function (c) { return c[0] !== 'bizexp'; }).map(function (c) { return c[1]; }).join(' / ') + ' 중 하나');
    L.push('- income(수입) category: ' + incPick().map(function (c) { return c[1]; }).join(' / ') + ' 중 하나');
    L.push('- give(주고받은 돈) type: ' + GTYPES.join(' / ') + ' 중 하나. event(경조사일 때만): ' + EKIND.map(function (k) { return k[1]; }).join(' / ') + '. direction: 내가 낸 돈이면 "보냄", 내가 받은 돈이면 "받음". person: 상대 이름 또는 모임 이름');
    L.push('- asset(보유 물건 · 자산) category: ' + ASSET_CATS.map(function (c) { return c[1]; }).join(' / ') + ' 중 하나. date: 구매일, price: 구매 가격');
    if (!SLIM) L.push('- store(사업 가계부) kind: 매출 / 원가 / 비용 중 하나. category: 그 안의 분류 이름(예: 카드 매출 · 재료비 · 임대료)');
    L.push('');
    L.push('[규칙]');
    L.push('1. 자료에 실제로 있는 기록만 옮깁니다. 없는 값을 짐작해서 채우지 않습니다.');
    L.push('2. date 는 YYYY-MM-DD, amount · price 는 원 단위 숫자만(쉼표 · 원 · 마이너스 없이) 적습니다.');
    L.push('3. 카드 결제 · 이체로 나간 돈(지출)은 expense, 입금된 돈(수입)은 income 입니다. 경조사비 · 빌린 돈 · 빌려준 돈처럼 사람과 주고받은 돈은 give 에 적고 expense 에는 다시 적지 않습니다.');
    L.push('4. 내 통장 사이 이체, 카드 대금 결제처럼 같은 돈이 두 번 잡히는 줄은 뺍니다.');
    L.push('5. 카드 번호 · 계좌 번호 · 주민등록번호 · 전화번호는 옮기지 않습니다.');
    return L.join('\n');
  }
  function bkNum(v) { var n = Number(String(v == null ? '' : v).replace(/[^0-9.]/g, '')); return isFinite(n) && n > 0 ? Math.round(n) : 0; }
  function bkDate(v) { var m = String(v || '').trim().match(/^(\d{4})[.\-\/ 년]*(\d{1,2})[.\-\/ 월]*(\d{1,2})/); if (!m) return ''; var d = m[1] + '-' + pad(+m[2]) + '-' + pad(+m[3]); return okDate(d) ? d : ''; }
  function bkCat(list, v, dflt) { v = String(v || '').trim(); if (list === INC && SUP_RE.test(v)) return 'support'; var hit = list.filter(function (c) { return c[0] === v || c[1] === v; })[0] || list.filter(function (c) { return v && (c[1].indexOf(v) >= 0 || v.indexOf(c[1].split('·')[0]) >= 0); })[0]; return hit ? hit[0] : dflt; }
  var BKEY = { expense: ['expense', '지출'], income: ['income', '수입'], give: ['give', '주고받은 돈', '주고받은돈', '경조사'], asset: ['asset', '물건', '자산'], store: ['store', '가게', '사업 매출', '매출']};
  function bulkParse(text) {
    var t = String(text || '').trim(), fm = t.match(/```(?:json)?\s*([\s\S]*?)```/i); if (fm) t = fm[1].trim();
    var a = t.indexOf('{'), b = t.lastIndexOf('}'); if (a < 0 || b <= a) return null;
    var obj; try { obj = JSON.parse(t.slice(a, b + 1)); } catch (e) { return null; }
    var G = { expense: [], income: [], give: [], asset: [], store: [] }, unknown = [];
    Object.keys(obj || {}).forEach(function (k) {
      var arr = obj[k]; if (!Array.isArray(arr)) return;
      var g = Object.keys(BKEY).filter(function (x) { return BKEY[x].indexOf(String(k).trim()) >= 0; })[0]; if (!g) { unknown.push(k); return; }
      arr.slice(0, 2000).forEach(function (r) { if (r && typeof r === 'object') G[g].push(bkRow(g, r)); });
    });
    return { G: G, unknown: unknown };
  }
  function bkRow(g, r) {
    var o = { g: g, raw: r, err: '', dup: false };
    if (g === 'expense' || g === 'income') {
      o.date = bkDate(r.date || r['날짜']); o.amount = bkNum(r.amount != null ? r.amount : r['금액']); o.memo = String(r.memo || r['메모'] || '').slice(0, 80);
      o.cat = bkCat(g === 'income' ? INC : EXP.filter(function (c) { return c[0] !== 'bizexp'; }), r.category || r['분류'], g === 'income' ? 'etc_in' : 'etc');
      if (!o.date) o.err = '날짜'; else if (!o.amount || o.amount > 100000000000) o.err = '금액';
      if (!o.err) o.dup = X.book.some(function (x) { return x.kind === g && x.date === o.date && +x.amount === o.amount && (x.memo || '') === o.memo; });
      o.label = (CATN[o.cat] || '') + (o.memo ? ' · ' + o.memo : '');
    } else if (g === 'give') {
      o.date = bkDate(r.date || r['날짜']); o.amount = bkNum(r.amount != null ? r.amount : r['금액']); o.memo = String(r.memo || r['메모'] || '').slice(0, 200);
      o.type = GTYPES.indexOf(String(r.type || r['종류'] || '').trim()) >= 0 ? String(r.type || r['종류']).trim() : '경조사';
      o.kind = o.type === '경조사' ? bkCat(EKIND, r.event || r['경조사'], 'etc') : 'etc';
      var dv = String(r.direction || r['방향'] || '').trim(), dn = DIRN[o.type] || DIRN['경조사'];
      o.dir = /^(in|받음|빌림|돌려받음)$/.test(dv) || dv === dn[0] ? 'in' : /^(out|보냄|드림|갚음|빌려줌|대신 냄|냄)$/.test(dv) || dv === dn[1] ? 'out' : '';
      o.person = String(r.person || r['누구'] || r['상대'] || '').trim().slice(0, 30);
      if (!ACC.envelope) o.err = '주고받은 돈을 쓸 수 없는 계정'; else if (!o.date) o.err = '날짜'; else if (!o.amount || o.amount > 1000000000) o.err = '금액'; else if (!o.person) o.err = '상대방'; else if (!o.dir) o.err = '보냄 · 받음';
      if (!o.err) o.dup = X.env.some(function (x) { return x.event_date === o.date && +x.amount === o.amount && x.person === o.person && x.direction === o.dir; });
      o.label = o.person + ' · ' + o.type + ' ' + (o.dir === 'in' ? dn[0] : dn[1]);
    } else if (g === 'asset') {
      o.name = String(r.name || r['이름'] || '').trim().slice(0, 60); o.date = bkDate(r.date || r['산 날'] || r['구매일']); o.price = bkNum(r.price != null ? r.price : r['가격']);
      o.cat = bkCat(ASSET_CATS, r.category || r['분류'], 'other');
      if (!o.name) o.err = '이름'; else if (o.price > 100000000000) o.err = '가격';
      if (!o.err) o.dup = X.assets.some(function (x) { return x.name === o.name && (x.purchaseDate || '') === (o.date || '') && (+x.purchasePrice || 0) === (o.price || 0); });
      o.amount = o.price; o.label = o.name;
    } else {
      o.date = bkDate(r.date || r['날짜']); o.amount = bkNum(r.amount != null ? r.amount : r['금액']); o.memo = String(r.memo || r['메모'] || '').slice(0, 200);
      var kv = String(r.kind || r['구분'] || '').trim(); o.kind = /매출|revenue/.test(kv) ? 'revenue' : /원가|재료|cogs/.test(kv) ? 'cogs' : 'expense';
      o.catName = String(r.category || r['분류'] || '').trim().slice(0, 40) || ({ revenue: '매출', cogs: '재료비', expense: '운영비' })[o.kind];
      if (!ACC.business) o.err = '사업 가계부를 쓸 수 없는 계정'; else if (!X.pid) o.err = '사업장이 없음(먼저 사업장을 만드시길 바랍니다)'; else if (!o.date) o.err = '날짜'; else if (!o.amount || o.amount >= 1000000000000) o.err = '금액';
      if (!o.err) { var cat = X.cats.filter(function (c) { return !c.archived && c.kind === o.kind && c.name === o.catName; })[0]; o.dup = !!cat && X.biz.some(function (x) { return x.category_id === cat.id && x.entry_date === o.date && +x.amount === o.amount && (x.memo || '') === (o.memo || ''); }); }
      o.label = o.catName + (o.memo ? ' · ' + o.memo : '');
    }
    return o;
  }
  function sheetBulk(text) {
    BK.groups = null;
    openSheet('<span class="grip"></span><div class="sh-h"><b>AI로 한 번에 입력</b>' + XB + '</div>'
      + '<span class="sub">지출 · 수입 · 주고받은 돈 · 물건' + (SLIM ? '' : ' · 사업 매출 · 비용') + '을 한 번에 넣습니다.</span>'
      + '<ol class="bk-steps"><li><b>명령어 복사</b><span>아래 단추를 누릅니다</span></li><li><b>AI 도구에 첨부</b><span>가지고 있는 파일(엑셀 · 카드 내역 · 사진 · 메모)과 복사한 명령어를 함께 AI 도구에 첨부합니다</span></li><li><b>결과 붙여 넣기</b><span>AI가 돌려준 결과(.json)를 붙여 넣고 「등록」을 누르면 완료됩니다</span></li></ol>'
      + '<div class="grid2"><button type="button" class="btn ghost" data-bkcopy="1">명령어 복사</button><button type="button" class="btn" data-bkfile="1">결과 파일 선택</button></div><input type="file" id="bkFile" accept=".json,.txt,application/json,text/plain" hidden>'
      + '<textarea id="bkText" rows="5" placeholder="AI가 돌려준 결과를 여기에 붙여 넣습니다" style="font-family:ui-monospace,Menlo,monospace;font-size:12.5px">' + esc(text || '') + '</textarea>'
      + '<button type="button" class="btn" data-bkcheck="1">확인하기</button>'
      + '<div id="bkOut"></div>'
      + '<span class="sub">붙여 넣기만으로는 저장되지 않고, 확인한 뒤 「넣기」를 눌러야 저장됩니다. 있던 기록은 수정하거나 삭제하지 않습니다. 복사한 명령어와 올린 파일은 가록이 아니라 내가 선택한 AI 서비스로 보내지며 그 서비스의 정책을 따릅니다. 카드 · 계좌 · 주민등록번호는 삭제하고 올리시길 바랍니다.</span>', true);
    if (text) bulkCheck();
  }
  function bulkCheck() {
    var p = bulkParse(val('bkText')), out = $('bkOut'); if (!out) return;
    if (!p) { out.innerHTML = '<div class="note"><span>AI의 답에서 JSON을 찾지 못했습니다. 답 전체를 복사해 붙여 넣어 주시길 바랍니다.</span></div>'; return; }
    if (SLIM && p.G) p.G.store = [];   /* 사업 매출 · 비용은 넣지 않음(가계부 정리) */
    BK.groups = p.G; var total = 0;
    var html = BKIND.filter(function (k) { return !SLIM || k[0] !== 'store'; }).map(function (k) {
      var rows = p.G[k[0]]; if (!rows.length) return '';
      var ok = rows.filter(function (r) { return !r.err && !r.dup; }), dup = rows.filter(function (r) { return !r.err && r.dup; }).length, bad = rows.filter(function (r) { return r.err; });
      total += ok.length; var sum = ok.reduce(function (s, r) { return s + (r.amount || 0); }, 0);
      return '<div class="bk-g"><div class="row"><b style="font-size:15px">' + k[1] + '</b><b class="bk-n">' + ok.length + '건' + (sum ? ' · ' + W(sum) : '') + '</b></div>'
        + ok.slice(0, 3).map(function (r) { return '<div class="bk-r"><span>' + esc(r.date ? dLabel(r.date) : '') + '</span><span class="bk-l">' + esc(r.label || '') + '</span><span>' + (r.amount ? W(r.amount) : '') + '</span></div>'; }).join('')
        + (ok.length > 3 ? '<span class="sub">외 ' + (ok.length - 3) + '건</span>' : '')
        + (dup ? '<span class="sub">이미 있는 기록과 같아 뺌 ' + dup + '건</span>' : '')
        + (bad.length ? '<span class="sub" style="color:var(--u-bad,var(--s-give))">읽지 못해 뺌 ' + bad.length + '건 — ' + esc(bad.slice(0, 3).map(function (r) { return r.err; }).join(' / ')) + '</span>' : '') + '</div>';
    }).join('');
    if (p.unknown.length) html += '<span class="sub">알 수 없는 종류라 뺌: ' + esc(p.unknown.join(', ')) + '</span>';
    out.innerHTML = (html || '<div class="note"><span>넣을 기록이 없습니다.</span></div>') + (total ? '<button type="button" class="btn" data-bkgo="1">' + total + '건 등록</button>' : '');
    try { out.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) {}
  }
  async function bulkGo(btn) {
    var G = BK.groups; if (!G || S.busy) return;
    var pick = function (g) { return G[g].filter(function (r) { return !r.err && !r.dup; }); };
    S.busy = true; btn.disabled = true; var done = 0, fails = [], now = new Date().toISOString();
    var prog = function () { btn.textContent = '넣는 중입니다 · ' + done + '건'; };
    try {
      var bk = pick('expense').concat(pick('income'));
      for (var i = 0; i < bk.length; i += 200) {
        var part = bk.slice(i, i + 200).map(function (r, j) { var id = 'bk_' + Date.now() + '_' + (i + j) + '_' + Math.random().toString(36).slice(2, 6), row = { id: id, type: 'entry', kind: r.g, date: r.date, amount: r.amount, category: r.cat, createdAt: now }; if (r.memo) row.memo = r.memo; return row; });
        try { var rr = await AS().rpc('sync_account_changes', { ops: part.map(function (row) { return { collection: 'book', id: row.id, value: row, deleted: false, base: 0, change_id: uuid() }; }) }); if (rr.error) throw rr.error; part.forEach(function (row) { X.book.push(row); var e = rr.data && rr.data.entries && rr.data.entries['book/' + row.id]; if (e) X.rev['book/' + row.id] = e.revision; }); done += part.length; prog(); }
        catch (e1) { fails.push('지출 · 수입'); break; }
      }
      var as = pick('asset');
      for (var a = 0; a < as.length; a += 200) {
        var ap = as.slice(a, a + 200).map(function (r, j) { var v = { id: 'asset_' + Date.now() + '_' + (a + j) + '_' + Math.random().toString(36).slice(2, 6), workspaceId: wsId(), name: r.name, category: r.cat, quantity: 1, status: 'in_use', isPackage: false, createdAt: now, updatedAt: now, createdBy: UID, updatedBy: UID }; if (r.price) v.purchasePrice = r.price; if (r.date) v.purchaseDate = r.date; return v; });
        try { await syncOps(ap.map(function (v) { return ['assets', v.id, v]; })); ap.forEach(function (v) { X.assets.push(v); }); done += ap.length; prog(); }
        catch (e2) { fails.push('물건'); break; }
      }
      var gv = pick('give');
      for (var k = 0; k < gv.length; k += 200) {
        try { var rg = await sb.from('envelope_entries').insert(gv.slice(k, k + 200).map(function (r) { return { direction: r.dir, kind: r.kind, event_date: r.date, person: r.person, relation: 'etc', amount: r.amount, gift: 'cash', attended: true, memo: r.memo || null, kind_label: r.type === '경조사' ? null : r.type }; })).select(); if (rg.error) throw rg.error; (rg.data || []).forEach(function (x) { X.env.unshift(x); }); done += (rg.data || []).length; prog(); }
        catch (e3) { fails.push('주고받은 돈'); break; }
      }
      var st = pick('store');
      if (st.length) {
        var prof = X.profiles.filter(function (x) { return x.id === X.pid; })[0], owner = prof ? prof.user_id : UID;
        try {
          for (var q = 0; q < st.length; q++) {
            var r0 = st[q], c0 = X.cats.filter(function (c) { return !c.archived && c.kind === r0.kind && c.name === r0.catName; })[0];
            if (!c0) { var rc = await sb.from('biz_categories').insert({ user_id: owner, profile_id: X.pid, kind: r0.kind, name: r0.catName, sort: X.cats.length }).select('id,kind,name,archived,sort').single(); if (rc.error) throw rc.error; X.cats.push(rc.data); c0 = rc.data; }
            r0.catId = c0.id;
          }
          for (var z = 0; z < st.length; z += 200) {
            var rz = await sb.from('biz_entries').insert(st.slice(z, z + 200).map(function (r) { return { user_id: owner, profile_id: X.pid, category_id: r.catId, entry_date: r.date, amount: r.amount, memo: r.memo || null }; })).select('id,category_id,entry_date,amount,memo'); if (rz.error) throw rz.error; (rz.data || []).forEach(function (x) { X.biz.push(x); }); done += (rz.data || []).length; prog();
          }
        } catch (e4) { fails.push('사업 매출 · 비용'); }
      }
    } finally { S.busy = false; }
    BK.groups = null; closeSheet(); render();
    toast(fails.length ? done + '건을 넣었고, ' + fails.join(' · ') + '은 넣지 못했습니다. 다시 하시면 이미 넣은 기록은 빼고 넣습니다' : done + '건을 넣었습니다');
  }

