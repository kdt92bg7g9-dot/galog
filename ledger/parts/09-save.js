  /* ---------- 수정 · 삭제 저장 ---------- */
  async function syncOp(col, id, value, deleted) {
    var key = col + '/' + id;
    var r = await AS().rpc('sync_account_changes', { ops: [{ collection: col, id: id, value: deleted ? null : value, deleted: !!deleted, base: X.rev[key] || 0, change_id: uuid() }] });
    if (r.error) throw r.error;
    if (r.data && r.data.conflicts && r.data.conflicts.length) { await load(['book']); throw new Error('다른 기기에서 먼저 바뀌어 저장하지 않았습니다. 새로 불러왔으니 다시 해 주시길 바랍니다'); }
    var e = r.data && r.data.entries && r.data.entries[key]; if (e) X.rev[key] = e.revision;
  }
  function wsId() { var a = X.assets.filter(function (x) { return x.workspaceId; })[0]; return (a && a.workspaceId) || X.wsId || 'ws_personal_demo'; }
  function numv(id) { var s = val(id).replace(/[^0-9.]/g, ''); if (s === '') return null; var n = Number(s); return Number.isFinite(n) ? n : null; }
  async function upd(kind, btn) {
    if (S.busy) return; S.busy = true; btn.disabled = true; var old = btn.textContent; btn.textContent = '저장하는 중입니다';
    var now = new Date().toISOString(), msg = '저장했습니다';
    try {
      if (kind === 'book') {
        var r = X.book.filter(function (x) { return x.id === S.edit; })[0] || (S.editRow && S.editRow.id === S.edit ? S.editRow : null), a = amt(), d = val('fDate');
        if (!r) { load(['book']); throw new Error('고치던 기록을 찾지 못했습니다. 목록을 새로 불러왔으니 다시 열어 고쳐 주시길 바랍니다'); }
        if (!a) throw new Error('금액을 숫자로 입력해 주시길 바랍니다'); if (!okDate(d)) throw new Error('날짜를 선택해 주시길 바랍니다');
        var nv = Object.assign({}, r, { amount: a, date: d, category: val('fCat'), updatedAt: now }); var mm = val('fMemo').slice(0, 80); if (mm) nv.memo = mm; else delete nv.memo; var py = payOf(); if (py.pay) nv.pay = py.pay; else delete nv.pay; if (py.payFrom) nv.payFrom = py.payFrom; else delete nv.payFrom; if (py.cardKind) nv.cardKind = py.cardKind; else delete nv.cardKind;
        await syncOp('book', r.id, nv); try { var pw = window.DS_WHO && DS_WHO.picked(); if (pw && pw.touched) DS_WHO.set(r.id, pw.k); } catch (eW) {} Object.assign(r, nv); if (!mm) delete r.memo; if (!nv.pay) delete r.pay; if (!nv.payFrom) delete r.payFrom; await shareFollow(r.id, r, false);
      } else if (kind === 'fixed' || kind === 'asset') {
        var old0 = S.edit ? X.assets.filter(function (x) { return x.id === S.edit; })[0] : null, nm = val('fName');
        if (!nm) throw new Error('이름을 입력해 주시길 바랍니다');
        var v = old0 ? JSON.parse(JSON.stringify(old0)) : { id: 'asset_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8), workspaceId: wsId(), quantity: 1, status: 'in_use', isPackage: false, createdAt: now, createdBy: UID };
        v.name = nm.slice(0, 60); v.updatedAt = now; v.updatedBy = UID;
        if (kind === 'asset' && $('fASp')) { var asp = val('fASp'); if (asp && spById(asp) && asp !== (firstSp('me') || {}).id) v.ledgerSpace = asp; else delete v.ledgerSpace; }
        var amount = numv('fAmt'), day = numv('fDay'), st = val('fStart');
        if (kind === 'fixed') {
          var ka = val('fKindA'), vr = val('fVar');
          if (!old0) v.category = ka === 'loan' ? 'loan' : 'fixedcost';
          if (day != null && (day < 1 || day > 31 || day % 1)) throw new Error('결제일은 1~31 사이로 입력해 주시길 바랍니다');
          if (day != null) v.billingDay = day; else delete v.billingDay;
          if (ka === 'loan') {
            if (!amount) throw new Error('대출 원금을 입력해 주시길 바랍니다');
            v.purchasePrice = Math.round(amount); var rm = numv('fRemain'); if (rm != null) v.remainingPrincipal = Math.round(rm); else delete v.remainingPrincipal;
            var rt = numv('fRate'), tm = numv('fTerm'); if (rt != null) v.annualRate = rt; if (tm != null) v.loanTermMonths = Math.round(tm); v.loanRepayment = val('fRepay');
          } else if (vr === 'variable') {
            var hA = amount || numv('hAmt'), hD = ($('hDate') && okDate(val('hDate')) && val('hDate') <= TODAY) ? val('hDate') : TODAY;   /* 2026-11-22: 「낸 금액」 칸에 넣고 「저장」을 눌러도 내역에 쌓이게 */
            if (hA) { v.amountHistory = Object.assign({}, v.amountHistory || {}); v.amountHistory[amount ? TODAY : hD] = Math.round(hA); }   /* 금액은 「낸 금액 내역」에서 날짜별로 쌓음 — 이 창의 저장은 이름 · 결제일만 */
          } else if (vr === 'yearly') {
            if (!amount) throw new Error('올해 결제 금액을 입력해 주시길 바랍니다');
            v.yearlyAmounts = Object.assign({}, v.yearlyAmounts || {}); v.yearlyAmounts[String(NOW.getFullYear())] = Math.round(amount);
          } else {
            if (!amount) throw new Error('금액을 입력해 주시길 바랍니다');
            v.purchasePrice = Math.round(amount); v.billingCycle = val('fCycle'); if (!v.amountVariability) v.amountVariability = 'same';
            if (!old0 && val('fVarNew') === 'variable') { v.amountVariability = 'variable'; v.billingCycle = 'monthly'; v.amountHistory = {}; v.amountHistory[TODAY] = Math.round(amount); }
            if (st && okDate(st)) v.purchaseDate = st; else if (!st) delete v.purchaseDate;
          }
        } else {
          v.category = val('fCatA'); v.status = val('fStatus');
          if (amount != null) v.purchasePrice = Math.round(amount); else delete v.purchasePrice;
          var mv = numv('fMv'); if (mv != null) { v.marketValue = Math.round(mv); v.marketValueAt = TODAY; }
          ['Brand', 'Model'].forEach(function (k) { var x = val('f' + k); if (x) v[k.toLowerCase()] = x.slice(0, 60); else delete v[k.toLowerCase()]; });
          var lf = numv('fLife'), rs = numv('fResid'), dm = val('fDep'), dr = numv('fRate2');
          if (lf != null) { if (!(lf > 0 && lf <= 100)) throw new Error('내용연수는 0보다 큰 햇수로 입력해 주시길 바랍니다'); v.usefulLifeYears = lf; } else delete v.usefulLifeYears;
          if (rs != null) v.residualValue = Math.round(rs); else delete v.residualValue;
          delete v.depMethod; delete v.depRate;
          if (dm === 'rate') { if (!(dr > 0 && dr < 100)) throw new Error('연 감가율은 0보다 크고 100보다 작게 입력해 주시길 바랍니다'); v.depMethod = 'rate'; v.depRate = dr; }
          else if (dm === 'manual') { if (v.marketValue == null) throw new Error('직접 입력 방식은 현재 시세를 함께 입력해 주시길 바랍니다'); v.depMethod = 'manual'; }
          if (st && okDate(st)) { v.purchaseDate = st; v.purchaseDateUnknown = false; } else if (!st) delete v.purchaseDate;
        }
        await syncOp('assets', v.id, v);
        if (kind === 'asset' && $('fASp')) await spShare('asset', v.id, v.ledgerSpace || (firstSp('me') || {}).id, v.ledgerSpace ? { n: v.name, c: v.category, d: v.purchaseDate || null, p: v.purchasePrice || 0 } : null);
        if (old0) { Object.keys(old0).forEach(function (k) { delete old0[k]; }); Object.assign(old0, v); } else X.assets.push(v);
      } else if (kind === 'give') {
        var g = X.env.filter(function (x) { return x.id === S.edit; })[0], a2 = amt(), d2 = val('fDate'), ps = val('fPerson');
        if (!a2) throw new Error('금액을 숫자로 입력해 주시길 바랍니다'); if (!okDate(d2)) throw new Error('날짜를 선택해 주시길 바랍니다'); if (!ps) throw new Error('상대방을 입력해 주시길 바랍니다');
        var ch = { direction: val('fDir'), person: ps.slice(0, 30), amount: a2, event_date: d2, memo: val('fMemo') || null };
        var rg = await sb.from('envelope_entries').update(ch).eq('id', g.id).select().single(); if (rg.error) throw rg.error; Object.assign(g, rg.data); await lpSave(g.id);
        if ($('fGPlan')) { try { await pgSync(g.id, val('fGPlan') || ''); } catch (eP) { toast('수정은 저장했지만 계획 연결은 바꾸지 못했습니다'); } }
      } else if (kind === 'biz') {
        var e = X.biz.filter(function (x) { return x.id === S.edit; })[0] || (S.editRow && S.editRow.id === S.edit ? S.editRow : null), a3 = amt(), d3 = val('fDate');
        if (!e) { load(['biz']); throw new Error('고치던 기록을 찾지 못했습니다. 목록을 새로 불러왔으니 다시 열어 고쳐 주시길 바랍니다'); }
        if (!a3) throw new Error('금액을 숫자로 입력해 주시길 바랍니다'); if (!okDate(d3)) throw new Error('날짜를 선택해 주시길 바랍니다');
        var rb = await sb.from('biz_entries').update({ category_id: val('fCat'), amount: a3, entry_date: d3, memo: val('fMemo') || null }).eq('id', e.id).select('id,category_id,entry_date,amount,memo').maybeSingle(); if (rb.error) throw rb.error; if (!rb.data) throw new Error('고칠 권한이 없거나 이미 지워진 기록입니다. 목록을 새로 불러온 뒤 다시 해 주시길 바랍니다'); if (X.biz.indexOf(e) < 0) X.biz.push(e); Object.assign(e, rb.data); await itemFollow('biz:' + e.id, { amount: e.amount, date: String(e.entry_date).slice(0, 10) });
      } else if (kind === 'item') {
        var it = X.items.filter(function (x) { return x.id === S.edit; })[0], t1 = val('fTitle'), du = val('fDue');
        if (!t1) throw new Error('이름을 입력해 주시길 바랍니다'); if (du && !okDate(du)) throw new Error('날짜를 다시 선택해 주시길 바랍니다');
        var ch1 = { title: t1.slice(0, 120), amount: numv('fAmt') != null ? Math.round(numv('fAmt')) : null, due_on: du || null };
        if (/^(book|biz|inst):/.test(it.note || '')) { delete ch1.amount; delete ch1.due_on; delete ch1.paid; }   /* 가계부와 이어진 항목은 금액 · 날짜를 가계부 쪽에서만 고침(두 곳이 어긋나지 않게) */
        if ($('fPaid')) ch1.paid = $('fPaid').checked; if ($('fDone') && $('fDone').checked !== !!it.done) { ch1.done = $('fDone').checked; ch1.done_at = ch1.done ? now : null; }
        var ri = await sb.from('ds_proj_items').update(ch1).eq('id', it.id).select().single(); if (ri.error) throw ri.error; Object.assign(it, ri.data);
      } else if (kind === 'task') {
        var t2 = val('fTitle'), du2 = val('fDue'); if (!t2) throw new Error('할 일을 입력해 주시길 바랍니다'); if (du2 && !okDate(du2)) throw new Error('기한을 다시 선택해 주시길 바랍니다');
        var rt2 = await sb.from('ds_proj_items').insert({ proj_id: S.edit, type: 'task', title: t2.slice(0, 120), due_on: du2 || null, amount: numv('fAmt') != null ? Math.round(numv('fAmt')) : null, sort: planItems(S.edit).length }).select().single(); if (rt2.error) throw rt2.error; X.items.push(rt2.data);
      } else if (kind === 'plan') {
        var p = X.proj.filter(function (x) { return x.id === S.edit; })[0], t3 = val('fTitle'), du3 = val('fDue');
        if (!t3) throw new Error('계획 이름을 입력해 주시길 바랍니다'); if (du3 && !okDate(du3)) throw new Error('목표일을 다시 선택해 주시길 바랍니다');
        var rp = await sb.from('ds_proj').update({ title: t3.slice(0, 60), due_on: du3 || null, budget: numv('fAmt') != null ? Math.round(numv('fAmt')) : null, updated_at: now }).eq('id', p.id).select().single(); if (rp.error) throw rp.error; Object.assign(p, rp.data);
      } else if (kind === 'cal') {
        var t4 = val('fTitle'), d4 = val('fDate'), tm4 = val('fTime'); if (!t4) throw new Error('일정 이름을 입력해 주시길 바랍니다'); if (!okDate(d4)) throw new Error('날짜를 선택해 주시길 바랍니다');
        var rc = await sb.from('ds_calendar_items').insert({ day: d4, at_time: /^\d{2}:\d{2}$/.test(tm4) ? tm4 : null, title: t4.slice(0, 80), kind: 'event' }).select('id,day,at_time,title,kind,done').single(); if (rc.error) throw rc.error; X.cal.push(rc.data); C.sel = d4; var cs4 = String(val('fCalSp') || '').split(',').filter(function (x) { return x && spById(x); }); if (cs4.length && !(cs4.length === 1 && cs4[0] === (firstSp('me') || {}).id)) { await calSet(rc.data.id, cs4); var k4 = calSpace(rc.data); if (C.on && !C.on[k4]) C.on[k4] = true; }
      } else if (kind === 'bizinv') {
        var be = val('fEmail').toLowerCase(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(be)) throw new Error('이메일을 다시 확인해 주시길 바랍니다');
        var lv = val('fPerm') === 'view' ? 'view' : 'edit', pm = {}; ['report', 'entry', 'inv', 'fix', 'asset', 'tax', 'ar', 'goal', 'cats'].forEach(function (k) { pm[k] = lv; });
        var rbi = await sb.rpc('biz_invite_email_create', { p_profile: X.pid, p_email: be, p_perms: pm, p_label: '' });
        if (rbi.error) { var mm = rbi.error.message || ''; if (/ALREADY_MASTER/.test(mm)) throw new Error('내 이메일로는 초대할 수 없습니다'); if (/TOO_MANY/.test(mm)) throw new Error('초대를 더 만들 수 없습니다. 쓰지 않는 초대를 정리해 주시길 바랍니다'); if (/ALREADY_PENDING/.test(mm)) throw new Error('이미 초대해 동의를 기다리는 중입니다. 「함께 쓰는 사람」의 「재전송」을 누르시길 바랍니다'); if (/ALREADY_MEMBER/.test(mm)) throw new Error('이미 이 공간에서 함께 쓰는 분입니다'); if (/DECLINED_RECENTLY/.test(mm)) throw new Error('최근 30일 안에 이 초대를 거절한 분입니다'); throw rbi.error; }
        var sent = false; try { var rm = await sb.functions.invoke('biz-invite-mail', { body: { invite_id: rbi.data } }); sent = !!(rm && !rm.error && rm.data && rm.data.ok); } catch (e2) { }
        closeSheet(); X.pend = null; render(); toast(sent ? '초대 메일을 보냈습니다. 상대가 동의하면 참여합니다' : '초대는 만들었지만 메일을 보내지 못했습니다. 「재전송」으로 다시 보낼 수 있습니다');
        S.busy = false; return;
      } else if (kind === 'invite') {
        var em = val('fEmail').toLowerCase(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) throw new Error('이메일을 다시 확인해 주시길 바랍니다');
        var ri2 = await AS().rpc('household_invite', { p_email: em }); if (ri2.error) throw ri2.error;
        var link = location.origin + '/ledger/?invite=' + encodeURIComponent((ri2.data && ri2.data.token) || '');
        $('invOut').innerHTML = '<div class="card" style="gap:8px"><b>초대 링크를 만들었습니다</b><span class="sub" style="overflow-wrap:anywhere">' + esc(link) + '</span><button type="button" class="btn" data-copy="' + esc(link) + '">링크 복사</button></div>';
        S.busy = false; btn.disabled = false; btn.textContent = old; load(['house']); return;
      } else if (kind === 'newbiz') {
        var nb = val('fName'); if (!nb) throw new Error('사업장 이름을 입력해 주시길 바랍니다');
        var rpf = await sb.from('biz_profiles').insert({ user_id: UID, name: nb.slice(0, 40) }).select('id,name,user_id').single(); if (rpf.error) throw rpf.error;
        await sb.from('biz_categories').insert([['revenue', '매출', 0], ['cogs', '재료비', 1], ['expense', '운영비', 2]].map(function (c) { return { user_id: UID, profile_id: rpf.data.id, kind: c[0], name: c[1], sort: c[2] }; }));
        lsSet('semteo.pid', rpf.data.id); await load(['biz']);
      } else if (kind === 'newcat') {
        var nc = val('fName'); if (!nc) throw new Error('분류 이름을 입력해 주시길 바랍니다');
        var prof = X.profiles.filter(function (x) { return x.id === X.pid; })[0];
        var rcat = await sb.from('biz_categories').insert({ user_id: prof ? prof.user_id : UID, profile_id: X.pid, kind: val('fKindC'), name: nc.slice(0, 40), sort: X.cats.length }).select('id,kind,name,archived,sort').single(); if (rcat.error) throw rcat.error; X.cats.push(rcat.data); if (S.catBack) S.catNew = rcat.data.id;
      } else if (kind === 'draw') {
        var a5 = amt(), d5 = val('fDate'); if (!a5) throw new Error('금액을 숫자로 입력해 주시길 바랍니다'); if (!okDate(d5)) throw new Error('날짜를 선택해 주시길 바랍니다');
        var sh5 = document.getElementById('fDrawSh'), shOn = sh5 ? sh5.checked : null;
        var link5 = 'biz:' + X.pid + ':' + d5.slice(0, 7) + ':draw';   /* 인출한 달 기준 · 같은 표식으로 한 줄씩 쌓임(기록 번호로 구분 — 가계부 앱의 표식 형식 그대로) */
        if (S.edit) { var ex = X.book.filter(function (x) { return x.id === S.edit; })[0], nv5 = Object.assign({}, ex, { amount: a5, date: d5, updatedAt: now }); if (!ex.link || ex.link.indexOf('biz:' + X.pid + ':' + d5.slice(0, 7) + ':draw') !== 0) nv5.link = link5;   /* 날짜를 다른 달로 옮기면 그 달 인출로 */ await syncOp('book', ex.id, nv5); Object.assign(ex, nv5); }
        else {
          var id5 = 'bk_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8), row5 = { id: id5, type: 'entry', kind: 'income', date: d5, amount: a5, category: 'biz', memo: '[내 사업] 생활비로 가져감', link: /^biz:[0-9a-f-]{36}:\d{4}-\d{2}:draw$/.test(link5) ? link5 : undefined, createdAt: now };
          if (!row5.link) delete row5.link;
          await syncOp('book', id5, row5); X.book.push(row5);
        }
        var did5 = S.edit || id5;
        if (shOn !== null) { lsSet('semteo.drawsh.' + X.pid, shOn ? 1 : 0); await drawShare(did5, shOn ? { a: a5, d: d5 } : null); }
        else if (drawShared(did5)) await drawShare(did5, { a: a5, d: d5 });   /* 함께 쓰는 사람이 없어져 칸이 안 보여도, 이미 올린 사본은 고친 값으로 맞춤 */
      }
      S.busy = false; closeSheet(); render(); toast(msg);
      if (kind === 'fixed' && v && v.id) { try { var fr2 = document.querySelector('.fxr[data-efixed="' + v.id + '"]'); if (fr2) { fr2.scrollIntoView({ block: 'center' }); fr2.classList.add('ds-saved'); } } catch (e) {} }
      if (kind === 'newcat' && S.catBack) { var nid = S.catNew; S.catBack = false; S.catNew = null; formBiz(); if (nid) fillV('fCat', nid); }   /* 매출 · 비용을 적다가 분류를 만들었으면 그 창으로 돌아가 새 분류를 골라 둡니다 */
    } catch (er) { S.busy = false; btn.disabled = false; btn.textContent = old; var em = String((er && (er.message || er.details)) || er || '');
      /* 한글 안내가 아닌 오류는 원인을 남겨 다음에 바로 고칠 수 있게(오류 알림 · 의견 보내기가 함께 받음 — 2026-11-27) */
      if (!/[가-힣]/.test(em)) { try { window.dispatchEvent(new ErrorEvent('error', { message: 'ledger save(' + kind + '): ' + em.slice(0, 160), error: er instanceof Error ? er : new Error(em) })); } catch (eR) {} }
      toast(/[가-힣]/.test(em) ? em : /failed to fetch|load failed|network|timeout|aborted/i.test(em) ? '인터넷 연결이 불안정해 저장하지 못했습니다. 연결을 확인한 뒤 다시 해 주시길 바랍니다' : '저장하지 못했습니다. 잠시 뒤 다시 해 주시길 바랍니다'); }
  }
  /* 삭제 · 끝내기: 이용자가 「삭제」를 두 번 눌렀을 때만 */
  /* 휴지통(2026-11-23 대표 「개선 필요한 건 다」 — 지운 기록을 되살릴 길): 이 기기에서 지운 기록의 사본을 이 기기에만 30일 보관(localStorage, 계정마다 따로).
     서버에는 따로 남기지 않음(처리방침의 「삭제하면 바로 지움」 그대로). 복원는 이용자가 누를 때만 — 같은 값으로 다시 저장 */
  var TRASH_DAYS = 30, TRASH_MAX = 200;
  function trashKey() { return 'semteo.trash.' + (UID || 'x'); }
  function trashList() { var L = []; try { L = JSON.parse(localStorage.getItem(trashKey()) || '[]') || []; } catch (e) {} var lim = Date.now() - TRASH_DAYS * 864e5, K = L.filter(function (x) { return x && x.at > lim && x.v; }); if (K.length !== L.length) trashSave(K); return K; }   /* 30일 지난 사본은 이 기기에서 바로 지움(2026-11-26) */
  function trashSave(L) { try { localStorage.setItem(trashKey(), JSON.stringify(L.slice(0, TRASH_MAX))); } catch (e) { try { localStorage.setItem(trashKey(), JSON.stringify(L.slice(0, 40))); } catch (e2) {} } }
  function trashPut(k, rows, ctx, pid) { rows = (rows || []).filter(Boolean); if (!rows.length) return; var at = Date.now(), L = trashList(); rows.forEach(function (v) { L.unshift({ k: k, v: JSON.parse(JSON.stringify(v)), at: at, ctx: ctx || '', pid: pid || null }); }); trashSave(L); }
  var TRASH_KN = { book: '내 가계부', asset: '자산 · 고정비', give: '주고받은 돈', biz: '공간 가계부', cal: '캘린더' };
  function trashLabel(x) { var v = x.v || {}; return esc(v.memo || v.name || v.title || v.note || v.person || CATN[v.category] || '기록'); }
  function trashAmt(x) { var v = x.v || {}; var a = +(v.amount != null ? v.amount : v.purchasePrice) || 0; return a ? W(a) : ''; }
  function trashCard() {
    var L = trashList(); if (!L.length) return '';
    return '<button type="button" class="card link" data-trash="1" data-ds-new="2026-11-23" style="flex-direction:row;align-items:center;gap:12px"><span style="flex:1;display:flex;flex-direction:column;gap:2px"><b style="font-size:15px">휴지통</b><span class="sub">이 기기에서 지운 기록 ' + L.length + '건 · ' + TRASH_DAYS + '일 동안 되살릴 수 있습니다</span></span><span aria-hidden="true">›</span></button>';
  }
  function sheetTrash() {
    var L = trashList();
    openSheet('<span class="grip"></span><div class="sh-h"><b>휴지통</b>' + XB + '</div>'
      + '<span class="sub">이 기기에서 지운 기록을 ' + TRASH_DAYS + '일 동안 보관합니다. 다른 기기에서 지운 기록은 그 기기의 휴지통에 있습니다. 「복원」을 누르면 삭제하기 전 그대로 다시 저장합니다.</span>'
      + (L.length ? '<div class="list">' + L.map(function (x, i) { var left = Math.max(1, Math.ceil((x.at + TRASH_DAYS * 864e5 - Date.now()) / 864e5)), v = x.v || {};
          return '<div class="li" style="gap:10px"><span class="t"><b style="font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + trashLabel(x) + '</b><span class="sub">' + (TRASH_KN[x.k] || '기록') + (x.ctx ? ' · ' + esc(x.ctx) : '') + (v.date || v.entry_date ? ' · ' + esc(String(v.date || v.entry_date).slice(0, 10)) : '') + ' · ' + left + '일 남음</span></span>'
            + (trashAmt(x) ? '<b style="flex:none">' + trashAmt(x) + '</b>' : '') + '<button type="button" class="pill" data-untrash="' + i + '" style="flex:none">복원</button></div>'; }).join('') + '</div>'
        + '<button type="button" class="lnk" data-trashclr="1" style="align-self:center;color:var(--u-err)">휴지통 비우기(이 기기)</button>'
        : '<span class="sub">비어 있습니다.</span>'));
  }
  async function untrash(btn) {
    var i = +btn.getAttribute('data-untrash'), L = trashList(), x = L[i]; if (!x || S.busy) return; var v = x.v;
    S.busy = true; btn.disabled = true;
    try {
      if (x.k === 'book') { if (X.book.some(function (r) { return r.id === v.id; })) throw new Error('이미 가계부에 있습니다'); await syncOp('book', v.id, v); X.book.push(v); }
      else if (x.k === 'asset') { if (X.assets.some(function (r) { return r.id === v.id; })) throw new Error('이미 있습니다'); await syncOp('assets', v.id, v); X.assets.push(v); }
      else { var T = { give: 'envelope_entries', biz: 'biz_entries', cal: 'ds_calendar_items' }[x.k]; if (!T) throw new Error('복원할 수 없는 기록입니다');
        var ins = v; if (x.k === 'biz') { if (!x.pid) throw new Error('복원할 수 없는 기록입니다'); var pf = X.profiles.filter(function (p) { return p.id === x.pid; })[0]; ins = { user_id: pf ? pf.user_id : UID, profile_id: x.pid, category_id: v.category_id, entry_date: v.entry_date, amount: v.amount, memo: v.memo || null }; }
        var r = await sb.from(T).insert(ins).select(x.k === 'biz' ? 'id,category_id,entry_date,amount,memo,created_by' : '*'); if (r.error) throw r.error; var row = (r.data && r.data[0]) || v;
        if (x.k === 'give') X.env.push(row); else if (x.k === 'biz') { if (x.pid === X.pid) X.biz.push(row); } else X.cal.push(row); }
      L.splice(i, 1); trashSave(L); S.busy = false; sheetTrash(); render(); toast('복원했습니다');
    } catch (er) { S.busy = false; btn.disabled = false; toast((er && er.message && /[가-힣]/.test(er.message)) ? er.message : /row-level|permission|42501/.test((er && er.message) || '') ? '이 공간에 기록할 권한이 없어 되살리지 못했습니다' : '되살리지 못했습니다'); }
  }
  async function del(kind, btn) {
    if (!btn.getAttribute('data-sure')) { btn.setAttribute('data-sure', '1'); btn.textContent = '한 번 더 누르면 삭제합니다'; return; }
    if (S.busy) return; S.busy = true; btn.disabled = true;
    try {
      if (kind === 'book') { var tb0 = X.book.filter(function (x) { return x.id === S.edit; }); await syncOp('book', S.edit, null, true); trashPut('book', tb0); X.book = X.book.filter(function (x) { return x.id !== S.edit; }); await shareFollow(S.edit, null, true);
        /* 모아 둔 현금에서 뺐던 지출을 지우면 그 돈을 되돌림(2026-11-24) */
        if (tb0[0] && tb0[0].cashFrom) { try { if (await cashMove(tb0[0].cashFrom, +tb0[0].amount || 0)) S.cashBack = W(+tb0[0].amount || 0); } catch (eB) {} } }
      else if (kind === 'asset') { var aid = S.edit, ta0 = X.assets.filter(function (x) { return x.id === aid; }); await syncOp('assets', aid, null, true); trashPut('asset', ta0); await spShare('asset', aid, null, null); X.assets = X.assets.filter(function (x) { return x.id !== aid; }); S.busy = false; closeSheet(); if (S.view === 'asset') { lcManage('asset'); } else render(); toast('삭제했습니다'); return; }
      else if (kind === 'give') { var tg0 = X.env.filter(function (x) { return x.id === S.edit; }); var r1 = await sb.from('envelope_entries').delete().eq('id', S.edit).select('id'); if (r1.error) throw r1.error; if (r1.data && r1.data.length) trashPut('give', tg0); if (r1.data && r1.data.length && X.lplan && X.lplan[S.edit]) { delete X.lplan[S.edit]; try { await syncOp('prefs', 'ledger-loanplan', { map: X.lplan }); } catch (eLp) {} } if (!r1.data || !r1.data.length) throw new Error('삭제하지 못했습니다'); X.env = X.env.filter(function (x) { return x.id !== S.edit; }); }
      else if (kind === 'biz') { var tz0 = X.biz.filter(function (x) { return x.id === S.edit; }); var r2 = await sb.from('biz_entries').delete().eq('id', S.edit).select('id'); if (r2.error) throw r2.error; if (!r2.data || !r2.data.length) throw new Error('삭제하지 못했습니다. 권한을 확인해 주시길 바랍니다'); trashPut('biz', tz0, curSpace() ? curSpace().name : '', X.pid); var gz = S.edit; X.biz = X.biz.filter(function (x) { return x.id !== gz; }); await itemFollow('biz:' + gz, null, true); }
      else if (kind === 'item') { var r3 = await sb.from('ds_proj_items').delete().eq('id', S.edit).select('id'); if (r3.error) throw r3.error; if (!r3.data || !r3.data.length) throw new Error('삭제하지 못했습니다. 권한을 확인해 주시길 바랍니다'); X.items = X.items.filter(function (x) { return x.id !== S.edit; }); }
      else if (kind === 'plan') {
        var withLed = $('fPlanLed') && $('fPlanLed').checked, LR = withLed ? planLedgerRefs(S.edit) : [], ledN = 0;
        var r5 = await sb.from('ds_proj').delete().eq('id', S.edit).select('id'); if (r5.error) throw r5.error; if (!r5.data || !r5.data.length) throw new Error('삭제하지 못했습니다. 내가 만든 계획만 지울 수 있습니다'); X.proj = X.proj.filter(function (x) { return x.id !== S.edit; }); X.items = X.items.filter(function (x) { return x.proj_id !== S.edit; });
        for (var li = 0; li < LR.length; li++) { var nt = LR[li].note, rid = nt.slice(nt.indexOf(':') + 1);
          try {
            if (nt.indexOf('book:') === 0) { var bk0 = X.book.filter(function (x) { return x.id === rid; }); if (!bk0.length) continue; await syncOp('book', rid, null, true); trashPut('book', bk0, '계획과 함께 삭제'); X.book = X.book.filter(function (x) { return x.id !== rid; }); await shareFollow(rid, null, true); ledN++; }
            else { var bz0 = await sb.from('biz_entries').delete().eq('id', rid).select('id,profile_id,category_id,entry_date,amount,memo,created_by,source_ref'); if (bz0.error) throw bz0.error; if (bz0.data && bz0.data.length) { trashPut('biz', bz0.data, '계획과 함께 삭제', bz0.data[0].profile_id); X.biz = X.biz.filter(function (x) { return x.id !== rid; }); ledN++; } }
          } catch (eL) {} }
        S.busy = false; closeSheet(); tabOn('dash'); go('dash'); toast(withLed ? (ledN === LR.length ? '계획과 이어진 가계부 기록 ' + ledN + '건을 삭제했습니다' : '계획은 삭제했지만 가계부 기록 ' + (LR.length - ledN) + '건은 남았습니다. 가계부에서 확인해 주시길 바랍니다') : '계획을 삭제했습니다'); return; }
      else if (kind === 'cal') { var tc0 = X.cal.filter(function (x) { return x.id === S.edit; }); var r4 = await sb.from('ds_calendar_items').delete().eq('id', S.edit).select('id'); if (r4.error) throw r4.error; if (r4.data && r4.data.length) trashPut('cal', tc0); await spShare('event', S.edit, null, null); X.cal = X.cal.filter(function (x) { return x.id !== S.edit; }); }
      S.busy = false; closeSheet(); render(); toast('삭제했습니다' + (S.cashBack ? ' · 모아 둔 현금에 ' + S.cashBack + '을 되돌렸습니다' : '')); S.cashBack = '';
    } catch (er) { S.busy = false; btn.disabled = false; toast((er && er.message && /[가-힣]/.test(er.message)) ? er.message : '삭제하지 못했습니다'); }
  }
  /* 고른 자산 · 고정비를 한꺼번에 다른 공간으로(2026-11-22): 공간을 고르면 ledgerSpace 를 바꿈(「나」를 고르면 비움). 물건은 가계부를 만든 공간이면 함께 쓰는 사람에게도 보이게(spShare) */
  function moveSheet(kind) {
    var ids = Object.keys((kind === 'fixed' ? S.fxsel : S.asel) || {}); if (!ids.length) return;
    S.mvk = kind;
    openSheet('<span class="grip"></span><div class="sh-h"><b>' + ids.length + '개를 어느 공간으로 옮깁니까?</b>' + XB + '</div><span class="sub">' + (kind === 'fixed' ? '옮긴 고정비는 그 공간의 지출로 셉니다(「나」 지출에서는 빠짐).' : '옮긴 자산은 그 공간의 물건으로 보입니다. 가계부를 만든 공간이면 함께 쓰는 사람에게도 보입니다.') + '</span>'
      + spaces().filter(function (x) { return !x.all; }).map(function (x) { return '<button type="button" class="opt" data-mvto="' + esc(x.id) + '">' + avatar(x.kind, 36, x.id) + '<b style="flex:1">' + esc(x.name) + '</b><span aria-hidden="true">›</span></button>'; }).join(''));
  }
  async function moveTo(sid, btn) {
    var kind = S.mvk, sel = (kind === 'fixed' ? S.fxsel : S.asel) || {}, sp = spById(sid), meId = (firstSp('me') || {}).id;
    var list = X.assets.filter(function (a) { return sel[a.id]; }); if (!list.length || S.busy) return;
    var now = new Date().toISOString(), vs = list.map(function (a) { var v = JSON.parse(JSON.stringify(a)); if (sp && sp.kind !== 'me' && sid !== meId) v.ledgerSpace = sid; else delete v.ledgerSpace; v.updatedAt = now; v.updatedBy = UID; return v; });
    S.busy = true; btn.disabled = true;
    try {
      for (var i = 0; i < vs.length; i += 40) await syncOps(vs.slice(i, i + 40).map(function (v) { return ['assets', v.id, v]; }));
      vs.forEach(function (v) { var a = X.assets.filter(function (x) { return x.id === v.id; })[0]; if (a) { Object.keys(a).forEach(function (k) { delete a[k]; }); Object.assign(a, v); } });
      if (kind !== 'fixed') for (var j = 0; j < vs.length; j++) { try { await spShare('asset', vs[j].id, vs[j].ledgerSpace || meId, vs[j].ledgerSpace ? { n: vs[j].name, c: vs[j].category, d: vs[j].purchaseDate || null, p: vs[j].purchasePrice || 0 } : null); } catch (e2) {} }
      S.busy = false; if (kind === 'fixed') S.fxsel = null; else S.asel = null; closeSheet(); render(); toast(vs.length + '개를 ' + (function (nm) { var c = nm.charCodeAt(nm.length - 1) - 0xAC00, j = c >= 0 && c < 11172 ? c % 28 : 0; return nm + (j === 0 || j === 8 ? '로' : '으로'); })(sp ? sp.name : '나') + ' 옮겼습니다');
    } catch (er) { S.busy = false; btn.disabled = false; toast((er && er.message && /[가-힣]/.test(er.message)) ? er.message : '옮기지 못했습니다'); }
  }
  async function delFixed(btn) {
    var ids = Object.keys(S.fxsel || {}).filter(function (id) { return X.assets.some(function (a) { return a.id === id; }); }); if (!ids.length) return;
    if (!btn.getAttribute('data-sure')) { btn.setAttribute('data-sure', '1'); btn.textContent = '한 번 더 누르면 ' + ids.length + '개를 삭제합니다'; return; }
    if (S.busy) return; S.busy = true; btn.disabled = true;
    try { var tab = X.assets.filter(function (a) { return ids.indexOf(a.id) >= 0; }); await syncOps(ids.map(function (id) { return ['assets', id, null, true]; })); trashPut('asset', tab); X.assets = X.assets.filter(function (a) { return ids.indexOf(a.id) < 0; }); S.busy = false; S.fxsel = null; render(); toast(ids.length + '개를 삭제했습니다'); }
    catch (er) { S.busy = false; btn.disabled = false; btn.removeAttribute('data-sure'); toast((er && er.message && /[가-힣]/.test(er.message)) ? er.message : '삭제하지 못했습니다'); }
  }
  /* 일괄 변경 창 — 결제 수단 · 분류(2026-11-23 대표 「개선 다」 — 예전에 「기타」로 적은 적금을 「저축」으로 한 번에) */
  function bulkSheet() {
    var ids = Object.keys(S.bsel || {}), rs = X.book.filter(function (r) { return S.bsel[r.id]; }), ex = rs.filter(function (r) { return r.kind === 'expense'; });
    S.bk = S.bk || { pay: '', ck: '', pm: '', cat: '' }; var PMB = OFF.pay ? [] : pmList();
    var chip = function (attr, v, on, label) { return '<button type="button" ' + attr + '="' + v + '"' + (on ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + '>' + label + '</button>'; };
    openSheet('<span class="grip"></span><div class="sh-h"><b>일괄 변경 · ' + ids.length + '줄</b>' + XB + '</div>'
      + (PMB.length ? '<div class="fld"><span style="font-size:14.5px;font-weight:700">내 결제 수단으로 바꾸기</span><span class="sub">고르면 결제 수단 · 카드 종류 · 「어느 카드 · 통장」이 함께 바뀌어 그 카드의 실적 · 혜택에 들어갑니다.</span><div class="chips pays" role="group" aria-label="내 결제 수단" style="flex-wrap:wrap;overflow:visible;margin-top:6px">' + PMB.map(function (m) { return chip('data-bkpm', m.id, S.bk.pm === m.id, esc(m.name)); }).join('') + '</div></div>' : '')
      + (OFF.pay ? '' : '<div class="fld"><span style="font-size:14.5px;font-weight:700">' + (PMB.length ? '또는 결제 수단만 바꾸기' : '결제 수단 바꾸기') + '</span><div class="chips pays" role="group" aria-label="결제 수단" style="flex-wrap:wrap;overflow:visible;margin-top:6px">' + PAYS.map(function (p) { return chip('data-bkpay', p[0], S.bk.pay === p[0], p[1]); }).join('') + '</div></div>')
      + (S.bk.pay === 'card' ? '<div class="fld"><span style="font-size:14.5px;font-weight:700">카드 종류</span><div class="chips pays" role="group" aria-label="카드 종류" style="flex-wrap:wrap;overflow:visible;margin-top:6px">' + CKIND.map(function (c) { return chip('data-bkck', c[0], S.bk.ck === c[0], c[1]); }).concat([chip('data-bkck', '', !S.bk.ck, '고르지 않음')]).join('') + '</div></div>' : '')
      + '<div class="fld" data-ds-new="2026-11-23"><span style="font-size:14.5px;font-weight:700">분류 바꾸기</span><div class="chips pays" role="group" aria-label="분류" style="flex-wrap:wrap;overflow:visible;margin-top:6px">' + EXP.filter(function (c) { return c[0] !== 'bizexp'; }).map(function (c) { return chip('data-bkcat', c[0], S.bk.cat === c[0], c[1]); }).concat([chip('data-bkcat', '', !S.bk.cat, '그대로')]).join('') + '</div></div>'
      + '<div class="note"><span>고른 줄 가운데 지출 ' + ex.length + '줄의 ' + (S.bk.pay && S.bk.cat ? '결제 수단 · 분류를' : S.bk.cat ? '분류를' : '결제 수단을') + ' 바꿉니다' + (ids.length > ex.length ? '(수입 ' + (ids.length - ex.length) + '줄은 그대로)' : '') + '. 할부로 남긴 줄은 카드에서 다른 수단으로 바꾸지 않습니다. 금액 · 날짜 · 메모는 그대로입니다.</span></div>'
      + '<div class="row" style="gap:8px"><button type="button" class="btn ghost" data-close="1">취소</button><button type="button" class="btn sp" data-bkapply="1"' + ((S.bk.pay || S.bk.cat) && ex.length ? '' : ' disabled style="opacity:.45"') + '>' + ex.length + '줄 바꾸기</button></div>');
  }
  async function bulkApply(btn) {
    if (S.busy || !S.bk || !(S.bk.pay || S.bk.cat)) return;
    var now = new Date().toISOString(), skip = 0, list = [];
    X.book.forEach(function (r) {
      if (!S.bsel[r.id] || r.kind !== 'expense') return;
      var nv = Object.assign({}, r, { updatedAt: now });
      if (S.bk.cat) nv.category = S.bk.cat;
      if (S.bk.pay && !(r.inst && S.bk.pay !== 'card')) {
        nv.pay = S.bk.pay;
        if (S.bk.pay === 'card' && ckName(S.bk.ck)) nv.cardKind = S.bk.ck; else delete nv.cardKind;
        var bpm = S.bk.pm ? pmList().filter(function (x) { return x.id === S.bk.pm; })[0] : null;
        if (bpm) nv.payFrom = bpm.name;
        else { var opm = pmByName(r.payFrom); if (opm && (opm.pay !== S.bk.pay || (opm.ck && S.bk.ck && opm.ck !== S.bk.ck))) delete nv.payFrom; }
      } else if (S.bk.pay) { skip++; if (!S.bk.cat) return; }
      list.push(['book', r.id, nv]);
    });
    if (!list.length) { toast(skip ? '할부 기록이라 바꾸지 않았습니다' : '바꿀 지출이 없습니다'); return; }
    S.busy = true; btn.disabled = true;
    try {
      for (var i = 0; i < list.length; i += 50) await syncOps(list.slice(i, i + 50));
      list.forEach(function (x) { for (var j = 0; j < X.book.length; j++) if (X.book[j].id === x[1]) X.book[j] = x[2]; });
      S.busy = false; S.bsel = null; S.bk = null; closeSheet(); render(); toast(list.length + '줄을 바꿨습니다' + (skip ? ' · 할부 ' + skip + '줄은 결제 수단 그대로' : ''));
    } catch (er) { S.busy = false; btn.disabled = false; toast((er && er.message && /[가-힣]/.test(er.message)) ? er.message : '바꾸지 못했습니다'); }
  }
  /* 고른 자산 한꺼번에 삭제 — 「삭제」를 한 번 더 눌러야 지웁니다. 이용자가 직접 고른 줄만 */
  async function delAssets(btn) {
    var ids = Object.keys(S.asel || {}).filter(function (id) { return X.assets.some(function (a) { return a.id === id; }); }); if (!ids.length) return;
    if (!btn.getAttribute('data-sure')) { btn.setAttribute('data-sure', '1'); btn.textContent = '한 번 더 누르면 ' + ids.length + '개를 삭제합니다'; return; }
    if (S.busy) return; S.busy = true; btn.disabled = true;
    try {
      var ops = ids.map(function (id) { return { collection: 'assets', id: id, value: null, deleted: true, base: X.rev['assets/' + id] || 0, change_id: uuid() }; });
      var r = await AS().rpc('sync_account_changes', { ops: ops });
      if (r.error) throw r.error;
      if (r.data && r.data.conflicts && r.data.conflicts.length) { await load(['book']); throw new Error('다른 기기에서 먼저 바뀌어 삭제하지 않았습니다. 새로 불러왔으니 다시 해 주시길 바랍니다'); }
      X.assets = X.assets.filter(function (a) { return ids.indexOf(a.id) < 0; });
      S.busy = false; S.asel = null; render(); toast(ids.length + '개를 삭제했습니다');
    } catch (er) { S.busy = false; btn.disabled = false; btn.removeAttribute('data-sure'); render(); toast((er && er.message && /[가-힣]/.test(er.message)) ? er.message : '삭제하지 못했습니다'); }
  }
  async function endFixed(btn) {
    if (!btn.getAttribute('data-sure')) { btn.setAttribute('data-sure', '1'); var sp0 = btn.querySelector('span'); (sp0 || btn).textContent = '한 번 더 누르면 합계에서 제외합니다'; return; }
    var a = X.assets.filter(function (x) { return x.id === S.edit; })[0]; if (!a || S.busy) return; S.busy = true;
    var v = JSON.parse(JSON.stringify(a)); v.status = 'closed'; v.closedAt = TODAY; v.closedMethod = a.category === 'loan' ? 'loan_payoff' : 'sub_end'; v.updatedAt = new Date().toISOString(); if (a.category === 'loan') v.remainingPrincipal = 0;
    try { await syncOp('assets', a.id, v); Object.assign(a, v); S.busy = false; closeSheet(); render(); toast('합계에서 제외했습니다'); }
    catch (er) { S.busy = false; toast((er && er.message && /[가-힣]/.test(er.message)) ? er.message : '저장하지 못했습니다'); }
  }
  async function setShare(input) {
    var ids = [].map.call(document.querySelectorAll('input[data-share]'), function (x) { return x.checked ? x.getAttribute('data-share') : null; }).filter(Boolean);
    var r = await AS().rpc('book_share_set', { p_members: ids });
    if (r.error) { input.checked = !input.checked; return toast('바꾸지 못했습니다'); }
    X.shares = Array.isArray(r.data) ? r.data : ids; toast(input.checked ? '내 가계부를 보여 줍니다' : '내 가계부를 보여 주지 않습니다');
  }
  async function planStatus(st) {
    var p = X.proj.filter(function (x) { return x.id === S.edit; })[0]; if (!p) return;
    var r = await sb.from('ds_proj').update({ status: st, done_at: st === 'done' ? new Date().toISOString() : null }).eq('id', p.id).select().single();
    if (r.error) return toast('바꾸지 못했습니다');
    Object.assign(p, r.data); closeSheet(); tabOn('dash'); go('dash'); toast('계획을 완료했습니다. 기록은 남습니다');
  }

