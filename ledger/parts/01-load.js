  /* ---------- 상태 ---------- */
  var sb = null, UID = null, ME = { name: '', email: '' };
  window.DS_SIGNOUT = function () { var out = function () { location.replace('/login.html'); }; try { sb.auth.signOut().then(out, out); } catch (x) { out(); } };
  var S = { sp: 'all', spid: null, view: 'dash', giveType: '전체', plan: null, busy: false, mtab: null, mym: null, edit: null };
  var X = { spsh: [], iplan: {}, calsp: {}, bud: {}, spaces: null, sharedAll: [], bizCostBy: {}, market: [], disp: [], tx: [], rev: {}, shares: [], wsId: null, assets: [], book: [], shared: [], house: { members: [], joined: [] }, env: [], proj: [], items: [], profiles: [], pid: null, cats: [], biz: [], bizMem: [], cal: [], err: {}, loaded: false };
  var C = { y: NOW.getFullYear(), m: NOW.getMonth(), sel: TODAY, on: { me: true, fam: true, store: true } };
  var LOOK = lsGet('semteo.look.v1', {}); ['me', 'fam', 'store'].forEach(function (k) { LOOK[k] = LOOK[k] || { icon: '', photo: '', color: '' }; });
  var PSPACE = lsGet('semteo.planSpace.v1', {});
  var AS = function () { return sb.schema('datasmith_asset'); };

  /* ---------- 불러오기 ---------- */
  async function loadBook() {
    var r = await AS().from('account_sync_state').select('entries').eq('user_id', UID).maybeSingle();
    if (r.error) throw r.error;
    var e = (r.data && r.data.entries) || {}, out = [], as = [], mk = [], dsp = [], txs = []; X.bud = {};
    Object.keys(e).forEach(function (k) { var v = e[k]; if (v && v.revision) X.rev[k] = v.revision; if (k.indexOf('workspace/') === 0 && v && v.value && v.value.id) X.wsId = v.value.id; if (!v || v.deleted || !v.value) return; if (k === 'prefs/ledger-badges' && v.value.map && typeof v.value.map === 'object') CLOOK = v.value.map; else if (k === 'prefs/ledger-famwho' && v.value.map && typeof v.value.map === 'object') X.famwho = v.value.map; else if (k === 'prefs/ledger-loanplan' && v.value.map && typeof v.value.map === 'object') X.lplan = v.value.map; else if (k === 'prefs/ledger-calspace' && v.value.map && typeof v.value.map === 'object') { X.calsp = v.value.map; X.calmore = (v.value.more && typeof v.value.more === 'object') ? v.value.more : {}; } else if (k === 'prefs/ledger-instplan' && v.value.map && typeof v.value.map === 'object') X.iplan = v.value.map; else if (k === 'prefs/ledger-looks' && v.value.map && typeof v.value.map === 'object') X.looksSrv = v.value.map; else if (k === 'prefs/ledger-goals' && v.value.map && typeof v.value.map === 'object') X.goals = v.value.map; else if (k === 'prefs/ledger-surplus' && v.value.done && typeof v.value.done === 'object') X.sur = v.value; else if (k === 'prefs/ledger-fixinc' && Array.isArray(v.value.list)) X.fixinc = v.value.list.filter(function (f) { return f && f.id && +f.amount > 0; }).slice(0, 20); else if (k === 'prefs/ledger-private' && v.value.consentAt) privAdopt(v.value); else if (k === 'prefs/ledger-spaces' && Array.isArray(v.value.list)) X.spaces = v.value.list.filter(spOk).slice(0, SPMAX); else if (k.indexOf('book/') === 0 && v.value.type === 'entry') out.push(v.value); else if (k.indexOf('book/spbudget:') === 0 && v.value.type === 'spacebudget' && typeof v.value.space === 'string' && v.value.space.length < 40 && +v.value.amount > 0) X.bud[v.value.space] = Math.round(+v.value.amount); else if (k.indexOf('assets/') === 0 && v.value.id) as.push(v.value); else if (k.indexOf('market/') === 0) mk.push(v.value); else if (k.indexOf('disposals/') === 0) dsp.push(v.value); else if (k.indexOf('tx/') === 0) txs.push(v.value); });
    X.book = out; X.assets = as; X.market = mk; X.disp = dsp; X.tx = txs; if (!X.spacesLoaded) X.spacesLoaded = true;
  }
  async function loadShared() {
    var r = await AS().rpc('book_shared_snapshot'); if (r.error) throw r.error;
    X.sharedAll = (r.data || []).map(function (x) { return { id: x.owner_id, email: x.owner_email || '', rows: (x.rows || []).filter(function (v) { return v && v.type === 'entry'; }) }; });
    X.shared = famFilter(curSpace());
  }
  async function loadHouse() {
    var r = await AS().rpc('household_list'); if (r.error) throw r.error;
    var d = r.data || {}; X.house = { members: d.members || [], joined: d.joined || [] };
    var g = await AS().rpc('book_share_get'); X.shares = (g && !g.error && Array.isArray(g.data)) ? g.data : [];
  }
  async function loadEnv() {
    var r = await sb.from('envelope_entries').select('*').order('event_date', { ascending: false }).limit(3000); if (r.error) throw r.error; X.env = r.data || [];
    /* 주고받은 돈 함께 보기(2026-11-19 대표 지시, sql/1217): 연결된 계정 · 받은 요청 · 승인해 함께 보는 기록 · 내 기록을 함께 보는 사람. 함수가 없으면 조용히 건너뜀 */
    var gq = await Promise.all(['ds_give_people', 'ds_give_requests', 'ds_give_shared', 'ds_give_my_links'].map(function (fn) { return sb.rpc(fn).then(function (x) { return x && !x.error && Array.isArray(x.data) ? x.data : []; }, function () { return []; }); }));
    X.gpeople = gq[0]; X.greq = gq[1]; X.glinks = gq[3];
    /* 함께 보는 기록은 「내 쪽」으로 바꿔 담습니다(2026-11-20 수식 점검): 상대가 「빌려준 돈 · 빌려줌」이면 나는 「빌린 돈 · 빌림」.
       예전에는 상대 쪽 그대로 담아, 내가 갚을 돈이 「받을 돈」에 더해졌습니다. 요청 카드의 「내 쪽 기록」과 같은 규칙입니다 */
    var MIR = { '빌린 돈': '빌려준 돈', '빌려준 돈': '빌린 돈', '대신 낸 돈': '빌린 돈' };
    gq[2].forEach(function (x) { var g0 = gType(x), g1 = MIR[g0] || g0; X.env.push({ id: 'sh:' + x.entry_id, _sh: x.owner_name || '연결된 계정', direction: x.direction === 'in' ? 'out' : 'in', kind: g1 === '경조사' ? x.kind : 'etc', kind_label: g1 === '경조사' ? x.kind_label : g1, amount: x.amount, event_date: x.event_date, person: x.owner_name || '연결된 계정', memo: x.memo }); });
    X.env.sort(function (a, b) { return a.event_date < b.event_date ? 1 : a.event_date > b.event_date ? -1 : 0; });
  }
  async function loadProj() {
    /* 계획 함께하기 요청(sql/1181 · 1219) — 화면을 막지 않게 따로 불러옴 */
    sb.rpc('ds_proj_invites_mine').then(function (q) { X.pinv = (q && !q.error && Array.isArray(q.data)) ? q.data : []; if (X.pinv.length) render(); }, function () { X.pinv = []; });
    var r = await sb.from('ds_proj').select('*').neq('status', 'archived').order('created_at', { ascending: false }); if (r.error) throw r.error; X.proj = r.data || [];
    var ids = X.proj.map(function (p) { return p.id; });
    if (!ids.length) { X.items = []; return; }
    var i = await sb.from('ds_proj_items').select('*').in('proj_id', ids).order('sort').order('created_at'); if (i.error) throw i.error; X.items = i.data || [];
  }
  async function loadBiz() {
    if (!X.claimed) { X.claimed = true; try { await sb.rpc('biz_family_claim'); } catch (eC) {} }
    /* 가족 공간 초대 「수락 · 거절」(sql/1221): 가족 공간 초대는 저절로 참여하지 않고 여기서 묻습니다. 함수가 아직 없으면 조용히 넘어감 */
    sb.rpc('biz_family_invites_mine').then(function (q) { X.finv = (q && !q.error && Array.isArray(q.data)) ? q.data : []; if (X.finv.length) render(); }, function () { X.finv = []; });   /* 메일로 초대받은 공간에 참여(초대받은 이메일로 로그인한 사람만 — 서버 함수가 확인) */
    var r = await sb.from('biz_profiles').select('id,name,user_id,template_key,link_settings').order('created_at'); if (r.error) throw r.error; X.profiles = r.data || [];
    /* 가족 가계부에 실제로 들어와 있는 사람(2026-11-29 대표 「왜 아무도 안 보여 · 가록이 떠야 하지 않아」): 초대 링크로 들어온 구성원은 공간에 따로 고른 사람 목록(sp.members)에 없어 가족 칸에 안 보였음.
       가족 가계부들의 구성원(이름 · 계정 번호)을 한 번에 읽어 가족 칸이 함께 보이게 함 — 읽기만, 서버 규칙이 허락한 줄만 */
    try { var fpIds = X.profiles.filter(isFamP).map(function (p) { return p.id; });
      if (fpIds.length) sb.from('biz_members').select('profile_id,user_id,display_name').in('profile_id', fpIds).then(function (q) {
        if (!q || q.error) return; var M = {}; (q.data || []).forEach(function (m) { if (m.user_id) (M[m.profile_id] = M[m.profile_id] || []).push({ id: m.user_id, name: m.display_name || '' }); });
        var was = JSON.stringify(X.famppl || {}); X.famppl = M; if (JSON.stringify(M) !== was) render(); }, function () {}); } catch (eFP) {}
    var saved = lsGet('semteo.pid', null);
    X.pid = (X.profiles.filter(function (p) { return p.id === saved; })[0] || X.profiles.filter(function (p) { return !isFamP(p); })[0] || X.profiles[0] || {}).id || null;
    if (!X.pid) { X.cats = []; X.biz = []; X.bizMem = []; return; }
    var res = await Promise.all([
      sb.from('biz_categories').select('id,kind,name,archived,sort').eq('profile_id', X.pid).order('sort'),
      (function () { var q = function (cols) { return sb.from('biz_entries').select(cols).eq('profile_id', X.pid).gte('entry_date', monthStart(YM, 5)).lte('entry_date', monthEnd(YM)).limit(5000); };
        return q('id,category_id,entry_date,amount,memo,created_by,source_ref').then(function (rr) { if (rr.error && /source_ref/.test(rr.error.message || '')) { X.srcOk = false; return q('id,category_id,entry_date,amount,memo,created_by'); } X.srcOk = !rr.error; return rr; }); })(),
      sb.from('biz_members').select('id,user_id,display_name,perms').eq('profile_id', X.pid)
    ]);
    if (res[0].error) throw res[0].error; if (res[1].error) throw res[1].error;
    X.cats = res[0].data || []; X.biz = res[1].data || []; X.bizMem = (res[2] && !res[2].error && res[2].data) || [];
    try { ehLoad(); } catch (eH) {}   /* 내가 가려 둔 기록 표시(sql/1271 — 꺼져 있으면 아무것도 안 함) */
    /* 사업 공간이 여럿일 때 「전체」 화면에 공간마다 이번 달 비용을 보이려고, 다른 사업장의 이번 달 비용만 합계로 읽어 둡니다 */
    X.bizCostBy = {};
    var others = X.profiles.filter(function (p) { return p.id !== X.pid; }).map(function (p) { return p.id; });
    if (others.length) { try {
      var oc = await sb.from('biz_categories').select('id,kind').in('profile_id', others), oe = await sb.from('biz_entries').select('profile_id,category_id,amount').in('profile_id', others).gte('entry_date', monthStart(YM, 0)).lte('entry_date', monthEnd(YM)).limit(5000);
      var kd = {}; ((oc && oc.data) || []).forEach(function (c) { kd[c.id] = c.kind; });
      ((oe && oe.data) || []).forEach(function (e) { if (kd[e.category_id] === 'cogs' || kd[e.category_id] === 'expense') X.bizCostBy[e.profile_id] = (X.bizCostBy[e.profile_id] || 0) + (+e.amount || 0); });
    } catch (eO) {} }
  }
  /* ---------- 공간 여러 개(2026-11-19 대표 지시 「가족 공간을 따로 — 우리 가족 · 본가처럼, 최대 5개, 형태는 나 · 가족 · 사업, 구성원 · 이름은 공간마다」) ----------
     · 공간 목록은 내 계정의 설정 한 줄(prefs/ledger-spaces)에 둡니다 — 나만 보는 정리 방법이며, 가족에게 보이지 않습니다.
     · 「나」는 늘 하나. 가족 공간은 연결된 가족 가운데 고른 사람의 가계부만 모아 보고, 사람마다 이 공간에서 부를 이름을 정할 수 있습니다.
     · 사업 공간은 사업장 하나와 이어집니다.
     · 목록을 한 번도 저장하지 않은 회원은 지금 쓰는 모습 그대로(나 + 가족이 있으면 가족 + 사업장이 있으면 사업)를 보여 줄 뿐 저장하지 않습니다. 새 회원은 「나」만. */
  var SPMAX = 5, SPKIND = { me: '나', fam: '가족', store: '사업' };
  /* 공간 동그라미에 넣는 짧은 글자 — 영어판은 Business 가 넘쳐 「usines」로 잘렸음(2026-11-25) */
  function spAbbr(k, club) { return window.DS_LANG === 'en' ? (club ? 'Club' : { me: 'Me', fam: 'Fam', store: 'Biz' }[k] || '') : (club ? '모임' : SPKIND[k]); }
  function spOk(x) { return x && typeof x.id === 'string' && x.id.length < 40 && SPKIND[x.kind] && typeof x.name === 'string'; }
  /* ---------- 공간마다 따로 쓰는 가계부(2026-11-20 대표 지시 「각 공간은 완전히 새로운 가계부 · 초대해서 수락하면 공동으로 · 내 가계부에서 고른 건만 공유」) ----------
     · 가족 공간도 사업 공간과 같은 서버 가계부(biz_profiles · template_key 'family')를 씁니다. 공간 목록의 led 가 그 가계부 번호.
     · 그 공간에서 기록한 건은 그 공간에만 남고, 초대받아 참여한 구성원과 함께 씁니다(권한은 사업 공간과 같은 biz_can).
     · 내 가계부 기록은 「공유」로 고른 건만 복사해 올리고(source_ref 'book:번호'), 내가 내 가계부에서 수정 · 삭제하면 올린 것도 따라갑니다.
     · 예전 「내 가계부 보여 주기」(가계부 전체 보이기)는 가족 공간 화면에서 쓰지 않습니다 — 켜 둔 설정은 지우지 않고 둡니다.
     · 초대받아 참여한 가계부가 내 공간 목록에 없으면, 목록을 바꾸지 않고 화면에서만 공간으로 보여 줍니다. */
  function bizProfs() { return X.profiles.filter(function (p) { return !isFamP(p); }); }
  function isFamP(p) { return !!p && p.template_key === 'family'; }
  /* 모임 공간(2026-11-23 대표 「가족은 그대로 두고 모임을 더하기」): 가족 공간과 같은 가계부 틀을 쓰고, 모임인지는 서버 가계부의 link_settings.club(만든 사람이 정함) — 초대받은 사람에게도 모임으로 보입니다. 가계부를 만들기 전에는 공간 목록의 sub 'club' */
  function isClubP(p) { return isFamP(p) && !!(p.link_settings && p.link_settings.club === true); }
  function spClub(sp) { if (!sp || sp.kind !== 'fam') return false; var p = sp.led && X.profiles.filter(function (x) { return x.id === sp.led; })[0]; return p ? isClubP(p) : sp.sub === 'club'; }
  function spKindName(sp) { return sp ? (spClub(sp) ? '모임' : SPKIND[sp.kind]) : ''; }
  function famWord(sp) { return spClub(sp) ? '구성원' : '가족'; }   /* 예전 이름 famWho — 아래 「가족마다 프로필」의 famWho(번호)와 이름이 겹쳐 「null과 함께 씁니다」로 나오던 것을 바로잡음(2026-11-29) */
  function famGroupName() { var F = spaces().filter(function (x) { return x.kind === 'fam'; }), c = F.filter(spClub).length; return !F.length || !c ? '가족' : c === F.length ? '모임' : '가족 · 모임'; }
  function ledOf(sp) { return !sp ? null : sp.kind === 'store' ? (sp.biz || null) : sp.kind === 'fam' ? (sp.led || null) : null; }
  function withJoined(L) {
    var used = {}; L.forEach(function (x) { var l = ledOf(x); if (l) used[l] = 1; });
    return L.concat(X.profiles.filter(function (p) { return !used[p.id] && (isFamP(p) || p.user_id !== UID); }).map(function (p) { return { id: 'p:' + p.id.slice(0, 30), kind: isFamP(p) ? 'fam' : 'store', name: p.name, led: isFamP(p) ? p.id : undefined, sub: isClubP(p) ? 'club' : undefined, biz: isFamP(p) ? undefined : p.id, virt: true }; }));
  }
  /* 사업 공간은 화면에서 뺌(2026-11-28 대표 「내 사업이 아직 남아 있어 — 말끔히 없애」) — 저장된 공간 목록 · 기록은 그대로(saveSpaces 가 다시 붙임) */
  /* 「나」 공간은 화면에서 「내 기록」으로 부름(2026-12-03 — 「나」 칸을 없애고 첫 가족 안에서 보임. 저장된 이름 · 기록은 그대로) */
  function spaces() { var L = spacesAll().map(function (x) { return x.kind === 'me' && (!x.name || x.name === '나') ? Object.assign({}, x, { name: '내 기록' }) : x; }); return SLIM ? L.filter(function (x) { return x.kind !== 'store'; }) : L; }
  function spacesAll() {
    if (X.spaces && X.spaces.length) return withJoined(X.spaces);
    var L = [{ id: 'me', kind: 'me', name: '나' }];
    if (hasFamAll()) L.push({ id: 'fam', kind: 'fam', name: '우리 가족', all: true });
    var mine = X.profiles.filter(function (p) { return !isFamP(p) && p.user_id === UID; })[0];
    if (mine) L.push({ id: 'store', kind: 'store', name: '내 사업', biz: mine.id });
    return withJoined(L);
  }
  function hasFamAll() { return X.house.members.length + X.house.joined.length > 0 || X.sharedAll.length > 0; }
  function curSpace() { var L = spaces(); return L.filter(function (x) { return x.id === S.spid; })[0] || L.filter(function (x) { return x.kind === S.sp; })[0] || null; }
  function famFilter(sp) {
    if (!sp || sp.kind !== 'fam' || sp.all) return X.sharedAll.slice();
    var ids = (sp.members || []).map(function (m) { return m.id; });
    return X.sharedAll.filter(function (o) { return ids.indexOf(o.id) >= 0; });
  }
  /* 이 공간에서 부르는 이름(정하지 않았으면 이메일 앞부분) */
  function pName(id, email) { var sp = curSpace(), m = sp && sp.kind === 'fam' && (sp.members || []).filter(function (x) { return x.id === id; })[0]; return (m && m.name) || nameOfEmail(email || ''); }
  function spSpend(sp) {
    if (sp.kind === 'me') return mySpend();
    if (sp.kind === 'fam') return (sp.led ? (sp.led === X.pid ? bizSum(YM, ['expense']) : (X.bizCostBy[sp.led] || 0)) : 0) + fixedSum(YM, sp.id);
    if (sp.kind === 'store') {   /* 2026-11-22 대표 「이거 이상해」: 가족 공간을 보고 있을 때 사업 예산 알림이 가족 지출(1,777,900)로 셈 — 사업 가계부 번호가 없거나 지금 가계부가 가족이면 bizCost() 를 쓰지 않음 */
      var bid = sp.biz || (X.profiles.filter(function (p) { return !isFamP(p) && p.user_id === UID; })[0] || {}).id;
      if (!bid) return 0;
      var cur = X.profiles.filter(function (p) { return p.id === X.pid; })[0];
      return (bid === X.pid && cur && !isFamP(cur) ? bizCost() : (X.bizCostBy[bid] || 0)) + fixedSum(YM, sp.id);
    }
    return 0;
  }
  async function applySpace(sp) {
    if (!sp) return;
    SP[sp.kind].name = sp.name || SPKIND[sp.kind];
    if (sp.kind === 'fam') X.shared = famFilter(sp);
    var lp = ledOf(sp);
    if (!lp && sp.kind === 'store') { var mp = X.profiles.filter(function (p) { return !isFamP(p); })[0]; lp = mp && mp.id; }
    if (lp && lp !== X.pid && X.profiles.some(function (p) { return p.id === lp; })) { lsSet('semteo.pid', lp); await load(['biz']); }
  }
  /* 가족마다 프로필(2026-11-29 대표 「가족 아래에 프로필 — 해당 가족에 속한 프로필에 엮인 것만」): 가족 공간 번호 → 그 가족에 넣은 다이어리 프로필 키(pet:번호 · baby:번호) 목록.
     내 계정 설정 한 줄(prefs/ledger-famwho)에 저장 — 나만 보는 정리 방법이며, 기록 자체는 옮기거나 바꾸지 않음. 고른 적 없는 가족은 모든 프로필이 보임 */
  window.DS_LEDGER_SPNEW = function () { return true; };
  /* 「나」 칸을 없애고 가장 먼저 만든 가족이 기본(2026-12-03 대표 「나 코너는 없애고 가장 처음에 만든 가족을 디폴트로 · 최초 가입자는 가족 생성」): 「나」 공간과 그 기록은 그대로 두고(지우지 않음),
     화면에서는 첫 가족 안의 「내 기록」으로 보임. 가족이 하나도 없으면 가족 만들기(galog-onboard.js)가 이 함수를 불러 가족 공간 하나를 만듦 — 저장은 지금까지의 공간 목록(prefs/ledger-spaces) 그대로 */
  function famFirst() { return spaces().filter(function (x) { return x.kind === 'fam' && !x.all; })[0] || null; }
  window.DS_LEDGER_FAMFIRST = function () { var f = famFirst(); return f ? { id: f.id, name: f.name || '가족' } : null; };
  window.DS_LEDGER_READY = function () { return !!X.loaded; };
  window.DS_LEDGER_FAMNEW = async function (nm, role) {
    nm = String(nm || '').trim().slice(0, 20); if (!nm) throw new Error('가족 이름을 입력하시길 바랍니다');
    var L = spaces().map(function (x) { return JSON.parse(JSON.stringify(x)); });
    if (L.length >= SPMAX) throw new Error('공간은 ' + SPMAX + '개까지 만들 수 있습니다');
    var sp = { id: 's' + Date.now().toString(36), kind: 'fam', name: nm, members: [] }; L.push(sp);
    await saveSpaces(L, '');
    try { localStorage.setItem('ds.today.who', 'ledger:' + sp.id); localStorage.setItem('ds.h4.fam', 'ledger:' + sp.id);
      role = String(role || '').trim().slice(0, 8); if (role && UID) { var M = JSON.parse(localStorage.getItem('ds.fam.role') || '{}') || {}; M[UID + '|ledger:' + sp.id] = role; localStorage.setItem('ds.fam.role', JSON.stringify(M)); }   /* 내 호칭은 이 기기에만 */
    } catch (e) {}
    try { topVisual(); } catch (e2) {}
    try { render(); } catch (e3) {}
    return sp.id;
  };
  window.DS_LEDGER_FAMINVITE = function (id) { try { return famInvitePick(id); } catch (e) {} };
  /* 가족 홈으로(2026-11-29 「‹ ○○ 홈」 · 다른 화면의 가족 카드): 맨 위 가족 선택은 datasmith-family 가 이 기기에 적어 둠 */
  window.DS_LEDGER_HOME = function () { try { closeSheet(true); } catch (e) {} C.sel = TODAY; C.on = { me: true, fam: true, store: true }; go('glance'); try { window.scrollTo(0, 0); } catch (e2) {} };
  /* 가족에 넣어 둔 프로필을 구성원에게도(2026-11-29 대표 「참여한 분 화면에 그 가족의 프로필이 따라 보이게」, sql/1277 — ds_space_share kind 'who'):
     가족 가계부를 만든 사람이 고른 반려동물 프로필의 번호 · 이름 목록 한 줄을 그 가계부 구성원이 읽음. 내가 직접 고른 적이 있으면 내 고르기가 먼저.
     받는 쪽은 같은 번호(없으면 같은 이름)의 내 기기 프로필과 맞춤 — 함께 쓰지 않는 프로필은 그대로 안 보임. 태아 · 영유아는 올리지 않음(기기에만 있는 기록) */
  var FAMWHOSH = true; try { if (localStorage.getItem('qa.famwhosh') === '1') FAMWHOSH = true; } catch (eFW) {}
  function famWhoShared(id) {
    if (!FAMWHOSH) return null; var sp = spById(id), pid = sp ? ledOf(sp) : null, prof = pid ? X.profiles.filter(function (p) { return p.id === pid; })[0] : null;
    if (!prof || prof.user_id === UID) return null;
    var row = (X.spsh || []).filter(function (r) { return r.kind === 'who' && r.profile_id === pid && r.owner_id === prof.user_id; })[0];
    var L = row && row.data && Array.isArray(row.data.list) ? row.data.list : null; if (!L) return null;
    var M = []; try { M = window.DS_FAMILY && DS_FAMILY.members ? DS_FAMILY.members().filter(function (m) { return m.svc === 'pet'; }) : []; } catch (e) { M = []; }
    /* 이 기기에 아직 그 프로필의 기록이 없어도(새로 로그인한 기기 · 반려동물 화면을 안 연 기기) 이름 칸은 만든 사람 화면과 같게 보임(2026-11-29 대표 「화면 같아야 하는 거 아니야」):
       이름만 있는 칸(DS_FAM_GHOST)으로 두고, 반려동물 화면을 보이지 않는 틀로 한 번 열어 함께 쓰는 기록을 받아 오면 사진 · 오늘 숫자가 채워짐(famPetPull) */
    var out = [], G = window.DS_FAM_GHOST = window.DS_FAM_GHOST || {}, miss = 0;
    L.forEach(function (x) { if (!x || !x.k) return; var hit = M.filter(function (m) { return m.key === x.k && !m.ghost; })[0] || M.filter(function (m) { return !m.ghost && x.n && String(m.name).trim() === String(x.n).trim(); })[0];
      if (hit) { delete G[x.k]; if (out.indexOf(hit.key) < 0) out.push(hit.key); return; }
      if (/^pet:[\w-]{1,40}$/.test(x.k)) miss++; });
    /* 받아 오는 동안에만 「불러오는 중」 칸(이름은 적지 않음 — 만든 사람이 이 구성원에게 가려 둔 아이일 수 있음). 받아 온 뒤에도 없는 프로필은 칸을 두지 않음 */
    if (miss) famPetPull();
    Object.keys(G).forEach(function (k) { delete G[k]; });
    if (miss && FPP === 1) L.forEach(function (x) { if (!x || !/^pet:[\w-]{1,40}$/.test(x.k || '') || out.indexOf(x.k) >= 0) return; if (M.some(function (m) { return !m.ghost && m.key === x.k; })) return; G[x.k] = '불러오는 중'; out.push(x.k); });
    return out;
  }
  /* 만든 사람이 함께 올려 둔 것: 만든 사람의 표시 이름 · 그 가족에 넣어 둔 사람 이름(구성원 화면도 같은 사람들이 보이게) */
  function famWhoRow(pid) { var prof = pid ? X.profiles.filter(function (p) { return p.id === pid; })[0] : null; if (!FAMWHOSH || !prof || prof.user_id === UID) return null;
    var row = (X.spsh || []).filter(function (r) { return r.kind === 'who' && r.profile_id === pid && r.owner_id === prof.user_id; })[0]; return row && row.data ? row.data : null; }
  var FPP = 0;
  function famPetPull() {
    try {
      if (FPP) return;
      if (window.top !== window.self || navigator.onLine === false || (navigator.webdriver && !window.DS_FPP_TEST) || sessionStorage.getItem('ds.fpp') === '1') { FPP = 2; return; }
      FPP = 1; sessionStorage.setItem('ds.fpp', '1');
      var f = document.createElement('iframe'); f.src = '/pet/?gsbg=1'; f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1; f.title = '';
      f.style.cssText = 'position:fixed;left:-9999px;top:0;width:390px;height:700px;border:0;visibility:hidden;pointer-events:none';
      var gone = false, end = function () { if (gone) return; gone = true; FPP = 2; try { f.remove(); } catch (e) {} try { render(); } catch (e2) {} };
      f.onload = function () { setTimeout(end, 9000); }; setTimeout(end, 25000);
      setTimeout(function () { try { document.body.appendChild(f); } catch (e) {} }, 1500);
    } catch (e) {}
  }
  window.addEventListener('storage', function (e) { try { if (e && e.key === 'ds.cross.v1' && window.DS_FAM_GHOST && Object.keys(window.DS_FAM_GHOST).length) { clearTimeout(famPetPull.t); famPetPull.t = setTimeout(function () { try { render(); } catch (x) {} }, 600); } } catch (x2) {} });
  /* 내가 고른 적이 있어도 비어 있으면(초대받은 가족을 열어만 본 경우) 만든 사람이 넣어 둔 프로필을 따름 — 구성원 화면이 비어 보이지 않게(2026-11-29) */
  /* 지운 뒤 되살린 반려동물 프로필은 번호가 바뀜(2026-11-29 리즈 — 가족에 넣어 둔 번호 p1 은 없어지고 되살린 아이는 새 번호라 어느 가족에도 안 보였음):
     넣어 둔 번호가 이 기기에서 삭제 표시가 난 번호이고, 그 뒤에 생긴 프로필 가운데 어느 가족에도 안 들어간 것이 딱 하나면 그 아이로 이어 줌(한 번 저장).
     이 기기에 아직 그 아이가 없으면 반려동물 화면을 보이지 않는 틀로 한 번 열어 계정의 기록을 받아 옴 */
  var FWH = { at: 0, map: {}, saved: 0 };
  function famWhoHeal() {
    try {
      if (Date.now() - FWH.at < 4000) return FWH.map; FWH.at = Date.now(); FWH.map = {};
      var m = X.famwho || {}, used = {}; Object.keys(m).forEach(function (id) { (Array.isArray(m[id]) ? m[id] : []).forEach(function (k) { used[k] = 1; }); });
      var pk = Object.keys(used).filter(function (k) { return /^pet:/.test(k); }); if (!pk.length) return FWH.map;
      var raw = localStorage.getItem('pet.v1.' + UID); if (!raw) { famPetPull(); return FWH.map; }
      if (FWH.len === raw.length && !FWH.hit) return FWH.map; FWH.len = raw.length; FWH.hit = 0;   /* 기록이 그대로면 다시 풀지 않음(큰 기록) */
      var st = JSON.parse(raw) || {}, P = Array.isArray(st.pets) ? st.pets.filter(function (p) { return p && p.id && String(p.name || '').trim(); }) : [], tb = st.tomb || {};
      var miss = pk.filter(function (k) { return !P.some(function (p) { return p.id === k.slice(4); }) && tb['pets:' + k.slice(4)]; });
      if (!miss.length) return FWH.map;
      var free = P.filter(function (p) { return !used['pet:' + p.id]; });
      if (miss.length === 1 && free.length === 1 && (+free[0]._u || 0) > (+tb['pets:' + miss[0].slice(4)] || 0)) { FWH.map[miss[0]] = 'pet:' + free[0].id; FWH.hit = 1; }
      else if (!free.length) famPetPull();
      if (FWH.map[miss[0]] && !FWH.saved) { FWH.saved = 1; setTimeout(famWhoHealSave, 1200); }
    } catch (e) {}
    return FWH.map;
  }
  async function famWhoHealSave() {
    try {
      var H = FWH.map, m = JSON.parse(JSON.stringify(X.famwho || {})), n = 0;
      Object.keys(m).forEach(function (id) { if (!Array.isArray(m[id])) return; m[id] = m[id].map(function (k) { if (H[k]) { n++; return H[k]; } return k; }).filter(function (k, i, a) { return a.indexOf(k) === i; }); });
      if (!n) return;
      await syncOp('prefs', 'ledger-famwho', { map: m, updatedAt: new Date().toISOString() }); X.famwho = m; FWH.at = 0;
      Object.keys(m).forEach(function (id) { try { famWhoPush(id); } catch (e) {} }); try { render(); } catch (e2) {}
    } catch (e) { FWH.saved = 0; }
  }
  function famWho(id) { var m = X.famwho || {}, own = Array.isArray(m[id]) ? m[id] : null; if (own && own.length) { var H = famWhoHeal(); if (Object.keys(H).length) own = own.map(function (k) { return H[k] || k; }); return own; } var sh = famWhoShared(id); return sh && sh.length ? sh : (own || sh); }
  /* 만든 사람 쪽: 고르기를 저장했거나, 예전에 고른 것이 아직 안 올라가 있으면 한 줄 올림(이름 · 번호만) */
  async function famWhoPush(id) {
    try {
      if (!FAMWHOSH || !X.spshOk) return; var sp = spById(id), pid = sp ? ledOf(sp) : null, prof = pid ? X.profiles.filter(function (p) { return p.id === pid; })[0] : null;
      if (!prof || prof.user_id !== UID || sp.kind !== 'fam') return; var keys = (X.famwho || {})[id]; if (!Array.isArray(keys)) return;
      var M = window.DS_FAMILY && DS_FAMILY.members ? DS_FAMILY.members() : [], list = [];
      keys.forEach(function (k) { if (!/^pet:/.test(k)) return; var m = M.filter(function (x) { return x.key === k; })[0]; list.push({ k: k, n: m ? String(m.name || '').slice(0, 30) : '' }); });
      list = list.slice(0, 20);
      var ppl = (sp.members || []).filter(function (m) { return m && m.name; }).slice(0, 12).map(function (m) { return { id: String(m.id || ''), n: String(m.name).slice(0, 20) }; });
      var data = { list: list, me: String((ME && ME.name) || '').slice(0, 20), ppl: ppl };
      var cur = (X.spsh || []).filter(function (r) { return r.kind === 'who' && r.profile_id === pid && r.owner_id === UID; })[0];
      if (cur && JSON.stringify({ list: (cur.data || {}).list || [], me: (cur.data || {}).me || '', ppl: (cur.data || {}).ppl || [] }) === JSON.stringify(data)) return;
      var r = await sb.from('ds_space_share').upsert({ profile_id: pid, owner_id: UID, kind: 'who', ref_id: 'famwho', data: data, updated_at: new Date().toISOString() }, { onConflict: 'profile_id,owner_id,kind,ref_id' }).select().single();
      if (!r.error && r.data) { X.spsh = (X.spsh || []).filter(function (x) { return x.id !== r.data.id; }); X.spsh.push(r.data); }
    } catch (e) {}
  }

  /* 가족 초대 링크(2026-11-29 대표 「구성원 초대하기 → 가입 링크 공유 → 그 링크로 가입하면 해당 가족 구성원으로 바로 참여 · 같은 링크로 여러 명」, sql/1268):
     가계부를 만든 사람만 링크를 만듦(7일 · 여러 사람). 받은 사람은 링크를 누르고 가입 · 로그인하면 바로 구성원이 됨(이미 가입한 사람도 같음). 가록이 메일을 보내지 않고 이용자가 직접 링크를 보냄 */
  var FAMLINK_ON = true;   /* sql/1268 운영 실행함(2026-11-29) */
  var FAMINV_KEY = 'ds.faminv', FAML = null;
  /* 초대할 때 함께 쓰는 것 고르기(2026-11-29 대표 「다 같이 연결과 동시에 켜지게 · 연결할 때 연결하고자 하는 걸 물어보던지」, sql/1272): 가계부는 늘, 반려동물 기록은 고를 때.
     링크로 참여하는 순간 두 사람의 반려동물 함께 쓰기가 양쪽 모두 켜짐(끄는 곳은 내 계정 「함께 쓰기」). 영유아 기록은 건강 정보라 넣지 않음 */
  var FAMALSO = true;   /* sql/1272 운영 실행함(2026-11-29) */
  try { if (localStorage.getItem('qa.famalso') === '1') FAMALSO = true; } catch (eQ2) {}   /* 자동 시험(가짜 서버)에서만 미리 켬 */
  var FAMPICK = null;
  /* 초대할 때 세부 권한도 함께 고름(2026-11-29 대표 「여기도 누르면 세분화된 권한 설정」): 줄을 누르면 그 아래로 펼침.
     가계부 = 보기 · 입력 · 수정 · 삭제 · 일정 보기(biz_join_links.perms — 권한 창과 같은 값), 반려동물 기록 = 종류마다(also.pet_hide — sql/1276 뒤 FAMPKH) */
  var FAMPKH = true; try { if (localStorage.getItem('qa.fampkh') === '1') FAMPKH = true; } catch (ePH) {}
  function famPickLedTx(L) { return !L.view ? '보지 않음' : (L.add && L.edit && L.del && L.cal) ? '모두 허용' : (!L.add && !L.edit && !L.del) ? '보기만' : '일부 허용'; }
  function famInvitePick(id) {
    var sp = spaces().filter(function (x) { return x.id === id; })[0]; if (!sp || !famOwn(sp)) return;
    /* 덜어내기(2026-12-02 대표 「이제 최종 반영」): 먼저 「보기만 · 함께 기록 · 모두」 셋 중 하나만 고르고, 세부 권한은 「자세히 정하기」 안에 그대로. 처음 값은 「보기만」 */
    if (!FAMPICK || FAMPICK.id !== id) FAMPICK = { id: id, pet: true, led: { view: true, add: false, edit: false, del: false, cal: true }, kinds: {}, open: '', more: false };
    var P = FAMPICK, hidN = PKG.filter(function (g) { return P.kinds[g[0]] === false; }).length;
    var head = function (on, t, sub, at, open) { return '<button type="button" class="opt' + (on ? ' on' : '') + '" ' + at + ' style="justify-content:space-between;opacity:1' + (on ? ';border-color:var(--u-acc);background:var(--u-soft)' : '') + '"><b>' + t + '</b><span class="sub" style="margin:0;display:inline-flex;align-items:center;gap:6px' + (on ? ';color:var(--u-acc);font-weight:700' : '') + '">' + sub + (open === null ? '' : '<span aria-hidden="true" style="display:inline-block;transform:rotate(' + (open ? '90' : '0') + 'deg)">›</span>') + '</span></button>'; };
    var ck = function (k, t, on) { return '<button type="button" class="opt' + (on ? ' on' : '') + '" data-fampd="' + k + '" role="switch" aria-checked="' + !!on + '" style="flex:1 1 calc(50% - 4px);min-width:0;justify-content:space-between"><b>' + t + '</b><span class="sub">' + (on ? '켜짐' : '꺼짐') + '</span></button>'; };
    var box = function (h) { return '<div style="display:flex;flex-wrap:wrap;gap:8px;padding:2px 0 6px">' + h + '</div>'; };
    var L = P.led, now = !L.view ? '' : (L.add && L.edit && L.del) ? 'all' : (L.add && !L.edit && !L.del) ? 'write' : (!L.add && !L.edit && !L.del) ? 'view' : '';
    var pre = function (k, t, d) { var on = now === k; return '<button type="button" class="opt' + (on ? ' on' : '') + '" data-fampre="' + k + '" role="radio" aria-checked="' + on + '" style="justify-content:space-between;opacity:1;min-height:60px' + (on ? ';border-color:var(--u-acc);background:var(--u-soft)' : '') + '"><span style="display:flex;flex-direction:column;align-items:flex-start;gap:2px;min-width:0"><b>' + t + '</b><span class="sub" style="margin:0">' + d + '</span></span><span aria-hidden="true" style="flex:none;width:22px;height:22px;border-radius:50%;box-sizing:border-box;border:' + (on ? '7px solid var(--u-acc)' : '2px solid var(--u-mid)') + '"></span></button>'; };
    openSheet('<span class="grip"></span><div class="sh-h"><b>구성원 초대하기</b>' + XB + '</div>'
      + '<span class="sub">「' + esc(sp.name || '가족') + '」 가계부를 어디까지 함께 하시겠습니까?</span>'
      + '<div style="display:flex;flex-direction:column;gap:8px" role="radiogroup" aria-label="가계부 권한">'
      + pre('view', '보기만', '기록을 볼 수 있습니다') + pre('write', '함께 기록', '보고, 새 기록을 남깁니다') + pre('all', '모두', '수정 · 삭제까지 함께 합니다')
      + '</div>'
      + '<div style="display:flex;flex-direction:column;gap:8px">'
      + head(P.pet, '반려동물 기록', P.pet ? (hidN ? '함께 씀 · ' + hidN + '종류 가림' : '함께 씀') : '함께 쓰지 않음', 'data-fampk="pet" role="switch" aria-checked="' + !!P.pet + '"', null)
      + '<button type="button" class="lnk" data-fampmore="1" aria-expanded="' + !!P.more + '" style="align-self:flex-start;min-height:44px;padding:0 4px">' + (P.more ? '자세히 접기' : '자세히 정하기 ›') + '</button>'
      + (P.more ? head(true, '가계부', famPickLedTx(L), 'data-fampx="led" aria-expanded="' + (P.open === 'led') + '"', P.open === 'led')
        + (P.open === 'led' ? box(ck('led:view', '보기', L.view) + ck('led:add', '입력', L.add) + ck('led:edit', '수정', L.edit) + ck('led:del', '삭제', L.del) + (PERMCAL ? ck('led:cal', '일정 보기', L.cal) : '')) : '')
        + (P.pet && FAMPKH ? '<button type="button" class="lnk" data-fampx="pet" aria-expanded="' + (P.open === 'pet') + '" style="align-self:flex-end;min-height:44px;padding:0 4px">' + (P.open === 'pet' ? '종류 접기' : '반려동물 기록 종류마다 고르기 ›') + '</button>' : '')
        + (P.pet && FAMPKH && P.open === 'pet' ? box(PKG.map(function (g) { return ck('pet:' + g[0], g[1], P.kinds[g[0]] !== false); }).join('')) : '') : '')
      + '</div>'
      + '<span class="sub" id="famPickOnly">「' + esc(sp.name || '가족') + '」의 가계부만 함께 씁니다. 내 개인 가계부(「나」)는 초대받은 분께 보이지 않습니다.</span>'
      + '<span class="sub">참여한 뒤에도 가족 수정의 「권한」에서 바꿀 수 있습니다.</span>'
      + '<button type="button" class="btn" data-fammk="' + esc(id) + '">초대 링크 만들기</button>');
  }
  function famPickTap(b) {
    var P = FAMPICK; if (!P) return;
    if (b.hasAttribute('data-fampmore')) { P.more = !P.more; if (!P.more) P.open = ''; return famInvitePick(P.id); }
    if (b.hasAttribute('data-fampre')) { var k = b.getAttribute('data-fampre'), L0 = P.led; L0.view = true; L0.add = k !== 'view'; L0.edit = L0.del = k === 'all'; return famInvitePick(P.id); }
    if (b.hasAttribute('data-fampx')) { var o = b.getAttribute('data-fampx'); P.open = P.open === o ? '' : o; return famInvitePick(P.id); }
    var a = String(b.getAttribute('data-fampd')).split(':');
    if (a[0] === 'led') { var L = P.led; L[a[1]] = !L[a[1]]; if (a[1] === 'view' && !L.view) L.add = L.edit = L.del = false; if (/^(add|edit|del)$/.test(a[1]) && L[a[1]]) L.view = true; }
    else P.kinds[a[1]] = P.kinds[a[1]] === false;
    famInvitePick(P.id);
  }
  /* 고른 값을 서버 권한 모양으로(권한 창 famPermSave 와 같은 규칙) */
  function famPickPerms() {
    var pm = {}; ['report', 'entry', 'inv', 'fix', 'asset', 'tax', 'ar', 'goal', 'cats'].forEach(function (k) { pm[k] = 'edit'; });
    var L = FAMPICK && FAMPICK.led; if (!FAMALSO || !L) return pm;
    var any = L.add || L.edit || L.del;
    if (!L.view) { delete pm.entry; delete pm.report; }
    else { pm.entry = any ? 'edit' : 'view'; if (!any) Object.keys(pm).forEach(function (k) { pm[k] = 'view'; });   /* 「보기만」은 고정비 · 분류 등 다른 칸도 보기만(2026-12-02) */ if (any) { if (!L.add) pm.entry_add = 'no'; if (!L.edit) pm.entry_edit = 'no'; if (!L.del) pm.entry_del = 'no'; } }
    if (PERMCAL && !L.cal) pm.cal = 'no';
    return pm;
  }
  /* 보낸 초대 링크(2026-11-29 대표 「내가 보낸 초대 링크 내역은 어디서」 — sql/1281 biz_join_links_mine · biz_join_link_revoke_one, 2026-11-29 운영 실행함):
     가족 수정 창 「보낸 초대 링크」 → 만든 날 · 남은 기간 · 쓴 횟수 · 권한 · 「끊기」(두 번). 링크 주소는 서버에 암호처럼 바꿔 두어 다시 보여 줄 수 없음 */
  var LINKLIST = true;   /* sql/1281 운영 실행함(2026-11-29) */
  function famLinkPermTx(pm, also) {
    pm = pm || {}; var led = !pm.entry ? '가계부 보지 않음' : pm.entry === 'view' ? '가계부 보기만' : (pm.entry_add === 'no' || pm.entry_edit === 'no' || pm.entry_del === 'no') ? '가계부 일부 허용' : '가계부 모두 허용';
    var pet = also && also.pet ? ' · 반려동물 기록' + ((also.pet_hide || []).length ? '(일부 가림)' : '') : '';
    return led + (pm.cal === 'no' ? ' · 일정 가림' : '') + pet;
  }
  async function sheetFamLinks(id) {
    var sp = spaces().filter(function (x) { return x.id === id; })[0]; if (!sp || !sp.led || !famOwn(sp)) return;
    var hd = '<span class="grip"></span><div class="sh-h"><button type="button" class="x" data-famwho="' + esc(id) + '" aria-label="가족 수정으로 돌아가기">‹</button><b>보낸 초대 링크</b>' + XB + '</div>';
    openSheet(hd + (window.DS_LOADER ? DS_LOADER.lines(3) : '<span class="sub">불러오는 중입니다</span>'));
    var r = await sb.rpc('biz_join_links_mine', { p_profile: sp.led });
    if (r.error) { closeSheet(); return toast('초대 링크를 불러오지 못했습니다'); }
    var L = r.data || [], md = function (d) { var x = new Date(d); return (x.getMonth() + 1) + '월 ' + x.getDate() + '일'; };
    var live = L.filter(function (l) { return l.live; }), old = L.filter(function (l) { return !l.live; });
    var row = function (l) { var left = Math.max(0, Math.ceil((new Date(l.until) - Date.now()) / 864e5));
      return '<div class="li" style="align-items:center;gap:10px' + (l.live ? '' : ';opacity:.6') + '"><span class="bdg" aria-hidden="true" style="background:var(--s-fam-soft);color:var(--s-fam);font-size:13px;font-weight:800">' + (+l.uses || 0) + '</span><span style="flex:1;min-width:0;display:flex;flex-direction:column"><b style="font-size:14.5px">' + md(l.at) + ' 만듦 · ' + (l.live ? left + '일 남음' : l.revoked ? '끊음' : '기간 끝남') + '</b><span class="sub" style="margin:0">' + (+l.uses || 0) + '번 참여 · ' + esc(famLinkPermTx(l.perms, l.also)) + '</span></span>'
        + (l.live ? '<button type="button" class="pill" data-famlinkx="' + esc(l.id) + '" data-fsp="' + esc(id) + '">끊기</button>' : '') + '</div>'; };
    openSheet(hd + '<span class="sub">「' + esc(sp.name || '가족') + '」에 만든 초대 링크입니다. 링크 하나를 여러 분이 쓸 수 있고, 만든 날부터 7일 동안 열립니다.</span>'
      + (live.length ? '<b class="fw-t">열려 있는 링크 ' + live.length + '개</b><div class="list">' + live.map(row).join('') + '</div>' : '<span class="sub" style="text-align:center;padding:14px 0">지금 열려 있는 초대 링크가 없습니다.</span>')
      + (old.length ? '<b class="fw-t">끝난 링크</b><div class="list">' + old.slice(0, 10).map(row).join('') + '</div>' : '')
      + '<span class="sub">끊어도 이미 참여한 구성원은 그대로입니다. 링크 주소는 보안을 위해 다시 보여 드리지 않으니, 필요하면 새로 만드시길 바랍니다.</span>'
      + '<button type="button" class="btn ghost" data-faminvite="' + esc(id) + '">새 초대 링크 만들기</button>');
  }
  async function famLinkX(btn) {
    if (!btn._sure) { btn._sure = 1; btn.textContent = '한 번 더'; return; } if (S.busy) return;
    S.busy = true; var r = await sb.rpc('biz_join_link_revoke_one', { p_id: btn.getAttribute('data-famlinkx') }); S.busy = false;
    if (r.error) return toast('끊지 못했습니다. 잠시 뒤 다시 해 주시길 바랍니다');
    toast('초대 링크를 끊었습니다'); sheetFamLinks(btn.getAttribute('data-fsp'));
  }
  function famOwn(sp) { if (!sp || sp.virt) return false; if (!sp.led) return true; var p = X.profiles.filter(function (q) { return q.id === sp.led; })[0]; return !!p && p.user_id === UID; }
  async function famInvite(id, btn, picked) {
    var sp = spaces().filter(function (x) { return x.id === id; })[0]; if (!sp || S.busy || !famOwn(sp)) return;
    if (FAMALSO && !picked) return famInvitePick(id);
    var also = FAMALSO && FAMPICK && FAMPICK.id === id && FAMPICK.pet ? { pet: true } : {};
    if (also.pet && FAMPKH) { var hk = []; PKG.forEach(function (g) { if (FAMPICK.kinds[g[0]] === false) hk = hk.concat(g[2]); }); if (hk.length) also.pet_hide = hk; }
    S.busy = true; if (btn) btn.disabled = true;
    try {
      var led = sp.led; if (!led) { var mk = await famLedMake(sp); led = mk.id; X.profiles.push(mk); }
      var pf0 = X.profiles.filter(function (q) { return q.id === led; })[0], nm0 = String(sp.name || '').trim().slice(0, 60);   /* 초대받는 분에게 보일 이름을 지금 가족 이름으로 */
      if (pf0 && nm0 && pf0.name !== nm0) { var ru0 = await sb.from('biz_profiles').update({ name: nm0 }).eq('id', led); if (!ru0.error) pf0.name = nm0; }
      var pm = famPickPerms();
      var r = FAMALSO ? await sb.rpc('biz_join_link_make', { p_profile: led, p_perms: pm, p_also: also }) : await sb.rpc('biz_join_link_create', { p_profile: led, p_perms: pm }); if (r.error) throw r.error;
      S.busy = false; FAML = { id: id, led: led, name: sp.name || '가족', pet: !!also.pet, url: location.origin + '/login.html?fam=' + encodeURIComponent(r.data) };
      sheetFamInvite();
    } catch (e) { S.busy = false; if (btn) btn.disabled = false; var m = (e && e.message) || '';
      toast(/TOO_MANY_MEMBERS/.test(m) ? '구성원은 30명까지 함께할 수 있습니다' : /TOO_MANY_REQUESTS/.test(m) ? '오늘 만들 수 있는 초대 링크를 모두 만들었습니다. 내일 다시 해 주시길 바랍니다' : /NOT_MASTER/.test(m) ? '이 가족 가계부를 만든 분만 초대할 수 있습니다' : '초대 링크를 만들지 못했습니다. 잠시 뒤 다시 해 주시길 바랍니다'); }
  }
  function sheetFamInvite() {
    var F = FAML; if (!F) return;
    openSheet('<span class="grip"></span><div class="sh-h"><b>구성원 초대하기</b>' + XB + '</div>'
      + '<span class="sub">이 링크를 누르고 가입하거나 로그인한 분은 바로 「' + esc(F.name) + '」의 구성원이 됩니다.</span>'
      + (FAMALSO ? '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><span class="sub" style="margin:0">함께 쓰는 것</span><span class="tag">가계부</span>' + (F.pet ? '<span class="tag">반려동물 기록</span>' : '') + '<button type="button" class="lnk" data-fampkback="' + esc(F.id) + '" style="min-height:44px;margin-left:auto">바꾸기</button></div>' : '')
      + '<div id="famLinkBox" role="textbox" aria-readonly="true" aria-label="가족 초대 링크" style="padding:12px 14px;border-radius:14px;border:1px solid var(--u-hair2);background:var(--u-bg);font-size:13px;line-height:1.5;word-break:break-all;overflow-wrap:anywhere;user-select:all;-webkit-user-select:all;text-align:left">' + esc(F.url) + '</div>'
      + '<button type="button" class="btn" data-famshare="1">초대 링크 보내기</button>'
      + '<button type="button" class="btn ghost" data-famcopy="1">링크 복사</button>'
      + '<span class="sub">같은 링크로 여러 분이 참여할 수 있고, 7일 동안 쓸 수 있습니다. 링크를 아는 사람은 참여할 수 있으니 가족에게만 보내시길 바랍니다.</span>'
      + '<span class="sub">참여한 분은 이 가족의 가계부를 함께 기록합니다. 권한은 「가족 수정」에서 구성원을 눌러 바꿉니다.</span>'
      + '<button type="button" class="lnk" data-famrevoke="1" style="align-self:center;min-height:44px;color:var(--u-mid);text-decoration:underline">이 가족의 초대 링크 모두 끄기</button>');
  }
  function famCopy() { var F = FAML; if (!F) return; var done = function () { toast('초대 링크를 복사했습니다'); };
    try { if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(F.url).then(done, sel); } catch (e) {}
    sel(); function sel() { var i = $('famLinkBox'); if (!i) return; try { var rg = document.createRange(); rg.selectNodeContents(i); var sl = getSelection(); sl.removeAllRanges(); sl.addRange(rg); } catch (e0) {} try { if (document.execCommand('copy')) done(); else toast('링크를 길게 눌러 복사해 주시길 바랍니다'); } catch (e2) { toast('링크를 길게 눌러 복사해 주시길 바랍니다'); } } }
  function famShare() { var F = FAML; if (!F) return;
    if (navigator.share) { try { navigator.share({ title: '가록 가족 초대', text: '가록에서 「' + F.name + '」 ' + (F.pet ? '가계부와 반려동물 기록을' : '가계부를') + ' 함께 쓰려고 초대합니다. 아래 링크를 누르고 가입하거나 로그인하시면 바로 참여됩니다.', url: F.url }).catch(function () {}); return; } catch (e) {} }
    famCopy(); }
  async function famRevoke(btn) { var F = FAML; if (!F || S.busy) return;
    if (!btn._sure) { btn._sure = 1; btn.textContent = '한 번 더 누르면 지금까지 만든 초대 링크가 모두 꺼집니다'; return; }
    S.busy = true; var r = await sb.rpc('biz_join_link_revoke', { p_profile: F.led }); S.busy = false;
    if (r.error) return toast('끄지 못했습니다. 잠시 뒤 다시 해 주시길 바랍니다');
    FAML = null; closeSheet(); toast('초대 링크를 모두 껐습니다. 이미 참여한 구성원은 그대로입니다'); }
  /* 초대 링크로 들어온 분: 로그인 화면이 기기에 남긴 표(ds.faminv)로 그 가족의 구성원으로 바로 참여 */
  var FAMJ = null;
  function famJoinTok() { var t = ''; try { t = localStorage.getItem(FAMINV_KEY) || ''; } catch (e) {} return /^[A-Za-z0-9]{32,64}$/.test(t) ? t : ''; }
  function famJoinDrop() { try { localStorage.removeItem(FAMINV_KEY); } catch (e) {} FAMJ = null; }
  async function famJoinOpen() {
    var t = famJoinTok(); if (!t || !FAMLINK_ON) return;
    var r; try { r = await sb.rpc('biz_join_link_info', { p_token: t }); } catch (e) { return; }
    if (!r || r.error || !r.data) return;   /* 연결이 안 됐을 때는 표를 남겨 두고 다음에 다시 */
    var d = r.data;
    if (!d.ok) { famJoinDrop();
      if (d.why === 'MEMBER' && FAMALSO) { FAMJ = { t: t, name: d.name || '가족', by: '', edit: false }; return famJoinDo(true); }   /* 이미 구성원이어도 새 링크의 「함께 쓰는 것」은 이어 줌(서버가 가계부 권한은 그대로 둠) */
      if (d.why === 'MEMBER') return toast('이미 「' + (d.name || '가족') + '」의 구성원입니다');
      if (d.why === 'SELF') return;
      return toast(d.why === 'EXPIRED' ? '초대 링크의 기간(7일)이 지났습니다. 새 링크를 받아 주시길 바랍니다' : d.why === 'REVOKED' ? '초대한 분이 이 링크를 껐습니다. 새 링크를 받아 주시길 바랍니다' : d.why === 'TOO_MANY' ? '잠시 뒤 다시 해 주시길 바랍니다' : '초대 링크를 찾을 수 없습니다. 받은 링크를 다시 확인해 주시길 바랍니다'); }
    FAMJ = { t: t, name: d.name || '가족', by: d.by || '', edit: !!d.edit };
    return famJoinDo(true);   /* 링크를 누른 것이 참여 의사 — 묻지 않고 바로 구성원으로(2026-11-29 대표 「링크 누르면 바로 등록」). 참여한 가족 화면으로 옮기고 알림 한 줄 */
  }
  async function famJoinDo(yes, btn) {
    var J = FAMJ; if (!J || S.busy) return;
    if (!yes) { famJoinDrop(); closeSheet(); return toast('참여하지 않았습니다'); }
    S.busy = true; if (btn) btn.disabled = true;
    var r = await sb.rpc('biz_join_link_accept', { p_token: J.t }); S.busy = false;
    if (r.error || !r.data) { if (btn) btn.disabled = false; return toast('참여하지 못했습니다. 잠시 뒤 다시 해 주시길 바랍니다'); }
    var d = r.data; famJoinDrop(); closeSheet();
    if (!d.ok) return toast(d.why === 'FULL' ? '이 가족은 구성원이 가득 찼습니다(30명)' : d.why === 'EXPIRED' ? '초대 링크의 기간(7일)이 지났습니다' : d.why === 'REVOKED' ? '초대한 분이 이 링크를 껐습니다' : '참여하지 못했습니다. 받은 링크를 다시 확인해 주시길 바랍니다');
    await load(['biz']); var sp = d.profile ? spaces().filter(function (x) { return ledOf(x) === d.profile; })[0] : null;
    toast(d.already ? (d.pet ? '「' + (d.name || J.name) + '」 · 반려동물 기록도 함께 씁니다' : '이미 「' + (d.name || J.name) + '」의 구성원입니다') : '「' + (d.name || J.name) + '」에 참여했습니다' + (d.pet ? ' · 반려동물 기록도 함께 씁니다' : '')); if (sp) { try { localStorage.setItem('ds.today.who', 'ledger:' + sp.id); localStorage.setItem('ds.h4.fam', 'ledger:' + sp.id); } catch (e) {} return setSpace(sp.kind, sp.id); } render();
  }
  function sheetFamWho(id) {
    var sp = spaces().filter(function (x) { return x.id === id; })[0]; if (!sp) return;
    var M = []; try { M = (window.DS_FAMILY && DS_FAMILY.members ? DS_FAMILY.members() : []).filter(function (m) { return m.svc === 'pet' || m.svc === 'baby'; }); } catch (e) { M = []; }
    var cur = famWho(id); S.fwho = { id: id, on: {} }; M.forEach(function (m) { if (!cur || cur.indexOf(m.key) >= 0) S.fwho.on[m.key] = 1; });
    var ppl = []; try { ppl = spPplNames(sp); } catch (eP) { ppl = []; }
    var col = function (m) { return m.svc === 'pet' ? '#3C5A73' : '#8C4A5E'; }, ini = function (n) { return esc(String(n || '').replace(/^\([^)]*\)\s*/, '').slice(0, 1)); };
    var av = function (m) { return '<i class="fw-av" style="--c:' + col(m) + '" aria-hidden="true">' + (m.pic ? '<img src="' + esc(m.pic) + '" alt="">' : ini(m.name)) + '</i>'; };
    openSheet('<span class="grip"></span><div class="sh-h"><b>' + esc(sp.name || '가족') + ' 수정</b>' + XB + '</div>'
      + '<b class="fw-t">프로필</b><span class="sub fw-s">이 가족에 보일 프로필을 누르면 들어가고, 다시 누르면 빠집니다. 기록은 바뀌지 않습니다.</span>'
      + (M.length ? '<div class="fw-g" role="group" aria-label="이 가족의 프로필">' + M.map(function (m) { var on = !!S.fwho.on[m.key]; return '<button type="button" class="fw-p' + (on ? ' on' : '') + '" data-fwhok="' + esc(m.key) + '" aria-pressed="' + on + '">' + av(m) + '<b>' + esc(m.name) + '</b><small>' + (m.svc === 'pet' ? '반려동물' : (m.kind === '태아' ? '태아' : '영유아')) + '</small><span class="fw-ck" aria-hidden="true">✓</span></button>'; }).join('') + '</div>'
        : '<span class="sub">아직 프로필이 없습니다.</span>')
      + '<button type="button" class="btn ghost" data-fam-who="1">＋ 새 프로필 만들기</button>'
      + '<b class="fw-t">구성원</b>'
      /* 사람마다 권한(함께 기록 · 보기 전용 — 04-view famLv · sheetFamPerm): 이 가족 가계부를 만든 사람이 지금 그 공간을 보고 있을 때는 구성원을 누르면 권한 창이 열림 */
      + (function () { var prof = X.profiles.filter(function (q) { return q.id === X.pid; })[0] || {}, mine = sp.led && sp.led === X.pid, own = mine && prof.user_id === UID;
          var BM = mine ? (X.bizMem || []).filter(function (m) { return m.user_id && m.user_id !== prof.user_id; }) : [];
          if (BM.length) return '<div class="fw-g" aria-label="이 가족의 구성원">' + BM.map(function (m) { var n = m.display_name || '구성원', lv = famLvText(m);
            return own ? '<button type="button" class="fw-p on" data-famperm="' + esc(m.id) + '" aria-label="' + esc(n) + ' 권한 바꾸기 · 지금 ' + lv + '"><i class="fw-av" style="--c:var(--u-acc)" aria-hidden="true">' + ini(n) + '</i><b>' + esc(n) + '</b><small>' + lv + '</small></button>'
              : '<span class="fw-p on hu"><i class="fw-av" style="--c:var(--u-acc)" aria-hidden="true">' + ini(n) + '</i><b>' + esc(n) + '</b><small>' + lv + '</small></span>'; }).join('') + '</div>' + (own ? '<span class="sub fw-s">구성원을 누르면 권한(기록 입력 · 수정 · 삭제, 가족 이야기)을 바꿀 수 있습니다.</span>' : '');
          var pids = []; try { pids = spPplIds(sp); } catch (eI) { pids = []; }
          return ppl.length ? '<div class="fw-g" aria-label="이 가족의 구성원">' + ppl.map(function (n, i) { return pids[i] && PERM4 ? '<button type="button" class="fw-p on" data-memperm="' + esc(pids[i]) + '" data-nm="' + esc(n) + '" aria-label="' + esc(n) + ' 권한 보기 · 바꾸기"><i class="fw-av" style="--c:var(--u-acc)" aria-hidden="true">' + ini(n) + '</i><b>' + esc(n) + '</b><small>구성원</small></button>' : '<span class="fw-p on hu"><i class="fw-av" style="--c:var(--u-acc)" aria-hidden="true">' + ini(n) + '</i><b>' + esc(n) + '</b><small>구성원</small></span>'; }).join('') + '</div>' + (PERM4 ? '<span class="sub fw-s">구성원을 누르면 권한을 보고 바꿀 수 있습니다.</span>' : '') : '<span class="sub fw-s">아직 함께 쓰는 구성원이 없습니다.</span>'; })()
      + (function () { try { return sp.led && sp.led === X.pid && famOwn(sp) ? pendRows() : ''; } catch (eR) { return ''; } })()   /* 아직 수락하지 않은 초대 · 재전송(예전 「함께 쓰는 사람」 카드에 있던 줄) */
      + (FAMLINK_ON && sp.kind === 'fam' && !sp.all && famOwn(sp) ? '<button type="button" class="btn ghost" data-faminvite="' + esc(id) + '" data-ds-new="2026-11-29">구성원 초대하기</button><span class="sub fw-s">초대 링크를 보내면, 그 링크로 가입 · 로그인한 분이 이 가족의 구성원으로 참여합니다.</span>' : '')
      + (LINKLIST && FAMLINK_ON && sp.kind === 'fam' && !sp.all && sp.led && famOwn(sp) ? '<button type="button" class="lnk" data-famlinks="' + esc(id) + '" data-ds-new="2026-11-29" style="align-self:center;min-height:44px">보낸 초대 링크 보기 ›</button>' : '')
      + '<button type="button" class="btn ghost" data-spedit="' + esc(id) + '">구성원 넣고 빼기 · 가족 이름</button>'
      + '<button type="button" class="btn" data-fwhosave="1">저장</button>');
  }
  async function famWhoSave(btn) {
    var F = S.fwho; if (!F || S.busy) return; S.busy = true; btn.disabled = true;
    var m = Object.assign({}, X.famwho || {}); m[F.id] = Object.keys(F.on).filter(function (k) { return F.on[k]; });
    try { await syncOp('prefs', 'ledger-famwho', { map: m, updatedAt: new Date().toISOString() }); X.famwho = m; famWhoPush(F.id); S.busy = false; closeSheet(); render(); toast('저장했습니다'); }
    catch (e) { S.busy = false; btn.disabled = false; toast('저장하지 못했습니다'); }
  }
  async function saveSpaces(list, msg) {
    if (SLIM) (X.spaces || []).forEach(function (x) { if (x && x.kind === 'store' && !list.some(function (y) { return y.id === x.id; })) list = list.concat([x]); });
    var v = { list: list.slice(0, SPMAX + (SLIM ? 1 : 0)), updatedAt: new Date().toISOString() };
    await syncOp('prefs', 'ledger-spaces', v); X.spaces = v.list; if (msg) toast(msg);
    famNameSync();
  }
  /* 가족 이름을 바꾸면 함께 쓰는 가계부 이름도 같이(2026-11-29 대표 「탄비네로 초대했는데 왜 탄이네로 가?」): 가족 이름은 내 설정(공간 목록)에, 구성원 · 초대받은 분에게 보이는 이름은
     가계부(biz_profiles.name)에 따로 있어 이름을 바꾼 뒤에도 예전 이름이 보였음. 내가 만든 가족 가계부만, 이름이 다를 때만 맞춤(기록은 건드리지 않음) */
  var FNS = {};
  function famNameSync() {
    try { (X.spaces || []).forEach(function (sp) {
      if (!sp || sp.kind !== 'fam' || !sp.led || !sp.name) return; var nm = String(sp.name).trim().slice(0, 60); if (!nm) return;
      var p = (X.profiles || []).filter(function (q) { return q.id === sp.led; })[0]; if (!p || p.user_id !== UID || p.name === nm || FNS[p.id] === nm) return;
      FNS[p.id] = nm; sb.from('biz_profiles').update({ name: nm }).eq('id', p.id).then(function (r) { if (r && !r.error) p.name = nm; else delete FNS[p.id]; }, function () { delete FNS[p.id]; });
    }); } catch (e) {}
  }
  /* 「+ 사업」은 모두에게 뺌(2026-11-27 대표 「사업 이제 없애기로 한 거 아녀?」) — 있던 사업 공간 · 기록은 그대로. 사업 공간은 새 회원에게 숨김(2026-11-27 대표 결정 「돌봄 위주 서비스」): 이미 사업 공간 · 사업장 · 사업 기록이 있는 회원에게만 「+ 사업」과 사업 줄을 보입니다. 기록 · 기능은 그대로 */
  /* 가계부 정리(2026-11-28 대표 「외화는 두고 나머지 걷어내」 — 돌봄 위주 서비스에 맞지 않는 기능): 중고 시세 · 투자 · 예금 자산 · 현재 가치(감가) · 처분 · 남은 돈 정리 · 연말정산 · 카드 혜택 · 카드 종류 · 사업 공간을 화면에서 뺌.
     저장된 기록은 바꾸거나 지우지 않음(서버 · 백업에 그대로 — 처분 기록 · 「현금 · 예금 · 투자」 물건처럼 이미 있는 것은 보기만 남김). 다시 열려면 SLIM = false */
  var SLIM = true;
  /* 걷어낸 기능(2026-11-28 대표 「내 자산 · 할부 · 함께 모으기 · 목표 걷어내」): 화면 입구만 닫음 — 저장된 물건 · 할부 · 모으기 · 목표 기록과 서버 표는 그대로(OPERATING_RULES 18).
     이미 있는 할부의 회차 기록은 결제일에 지금처럼 남습니다(돈이 실제로 나가는 기록이라). OFFK 의 단추는 어느 목록에서도 그리지 않습니다. */
  var OFF = { asset: true, inst: true, pool: true, goal: true, year: true, pay: true, lp: true, plan: false, club: true };   /* plan: 2026-11-29 대표 「저렇게 진행」 — 「오늘」에 계획 칸을 두고 새 계획을 다시 엶 */   /* year: 우리 가족 올해 결산(2026-11-28 대표 「굳이 필요할까」) · pay · lp · plan · club: 같은 날 대표 「결제 수단 · 나눠 갚기 걷어내 · 새 계획 · 모임 가계부 감추기」 — 입구만 닫음, 저장된 값(pay · payFrom · 나눠 갚기 계획 · 계획 · 모임 공간)은 그대로 */
  var OFFK = ['data-newasset="1"', 'data-mgo="asset"', 'data-goalnew="1"', 'data-poolnew="1"', 'data-form="biz"', 'data-pmed=""'];
  function bizOn() { if (SLIM) return false; try { return spaces().some(function (x) { return x.kind === 'store'; }) || !!X.pid || (X.biz || []).length > 0; } catch (e) { return true; } }
  function sheetSpaceList() {
    var L = spaces();
    openSheet('<span class="grip"></span><div class="sh-h"><b>공간 관리</b>' + XB + '</div>'
      + '<span class="sub">공간은 ' + SPMAX + '개까지 만들 수 있습니다. 「나」는 하나이고, 가족 · 모임 공간은 여러 개 둘 수 있습니다(예: 본가 · 독서 모임).' + (bizOn() ? ' 새 사업 공간은 더 만들 수 없으며, 지금 있는 사업 공간과 기록은 그대로 쓰실 수 있습니다.' : '') + '</span>'
      + '<div class="list" data-sporder="1">' + L.map(function (x, i) { var mv = function (d, lab, path) { var off = (d < 0 && i === 0) || (d > 0 && i === L.length - 1); return '<button type="button" class="spmv" data-spmv="' + esc(x.id) + '" data-d="' + d + '" aria-label="' + esc(x.name) + ' ' + lab + '"' + (off ? ' disabled' : '') + '><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + path + '"/></svg></button>'; };
        return '<div class="sprow" data-spid="' + esc(x.id) + '"' + (SLIM && x.kind === 'store' ? ' hidden' : '') + ' style="display:flex;align-items:center;gap:4px">' + (L.length > 1 ? '<span class="spgrip" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg></span><span class="spmvs">' + mv(-1, '위로', 'M6 15l6-6 6 6') + mv(1, '아래로', 'M6 9l6 6 6-6') + '</span>' : '') + '<button type="button" class="li" data-spedit="' + esc(x.id) + '" style="border:0;background:none;flex:1;min-width:0;text-align:left;cursor:pointer;color:inherit;font:inherit"><span class="bdg" aria-hidden="true" style="background:' + SP[x.kind].s + ';color:' + SP[x.kind].c + ';font-size:13px">' + spKindName(x) + '</span><span class="t"><b style="font-size:15px">' + esc(x.name) + '</b><span class="sub">' + (x.kind === 'fam' ? (x.all ? '연결된 가족 모두' : (x.members || []).length + '명') : x.kind === 'store' ? esc(((X.profiles.filter(function (p) { return p.id === x.biz; })[0]) || {}).name || '사업장 선택 전') : '내 가계부') + '</span></span><span aria-hidden="true" style="color:var(--u-mid)">›</span></button></div>'; }).join('') + '</div>' + (L.length > 1 ? '<span class="sub">꾹 누른 채 위아래로 옮기면 순서가 바뀝니다.</span>' : '')
      + (L.length < SPMAX ? (OFF.club ? '<button type="button" class="btn" data-spnew="fam" style="background:var(--s-fam);color:var(--u-on)">+ 가족</button>' : '<div style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px"><button type="button" class="btn" data-spnew="fam" style="background:var(--s-fam);color:var(--u-on)">+ 가족</button><button type="button" class="btn" data-spnew="fam" data-sub="club" data-ds-new="2026-11-23" style="background:var(--s-fam);color:var(--u-on)">+ 모임</button></div>') : '<span class="sub" style="text-align:center">공간을 ' + SPMAX + '개까지 만들었습니다.</span>'), true);
  }
  function sheetSpaceEdit(id, kind, sub) {
    var L = spaces(), sp = id ? L.filter(function (x) { return x.id === id; })[0] : { id: '', kind: kind, name: '', members: [], sub: sub === 'club' ? 'club' : undefined }; if (!sp) return;
    var club = spClub(sp), lp = sp.led && X.profiles.filter(function (x) { return x.id === sp.led; })[0], canSub = sp.kind === 'fam' && !sp.virt && (!lp || lp.user_id === UID);
    S.spEdit = { id: sp.id, kind: sp.kind, sub: club ? 'club' : '' };
    var body = F('fName', '공간 이름', '<input id="fName" type="text" maxlength="20" autocomplete="off" value="' + esc(sp.name || '') + '" placeholder="' + (sp.kind === 'fam' ? (club ? '예: 독서 모임 · 동창 모임' : '예: 우리 가족 · 본가') : sp.kind === 'store' ? '예: 동네 가게' : '나') + '">');
    if (canSub && (!OFF.club || club)) body += '<div class="fld" data-ds-new="2026-11-23"><span style="font-size:14.5px;font-weight:700">종류</span><div class="segx" role="group" aria-label="공간 종류">' + [['', '가족'], ['club', '모임']].map(function (o) { return '<button type="button" class="' + ((club ? 'club' : '') === o[0] ? 'on' : '') + '" data-spsub="' + o[0] + '" aria-pressed="' + ((club ? 'club' : '') === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div></div>';
    if (sp.kind === 'fam') {
      var ppl = {}; famPeople().forEach(function (p) { ppl[p.id] = p.email; }); X.sharedAll.forEach(function (o) { if (!(o.id in ppl)) ppl[o.id] = o.email; });
      var ids = Object.keys(ppl), mem = {}; (sp.members || []).forEach(function (m) { mem[m.id] = m; });
      body += '<b style="font-size:15px">이 공간의 구성원</b>'
        + (ids.length ? ids.map(function (u) { var on = sp.all || !!mem[u], nm = (mem[u] && mem[u].name) || ''; return '<div class="row" style="gap:10px;border-top:1px solid var(--u-hair);padding-top:10px"><label style="display:flex;align-items:center;gap:10px;flex:none;min-height:44px;cursor:pointer"><input type="checkbox" data-spm="' + esc(u) + '"' + (on ? ' checked' : '') + ' style="width:22px;height:22px;accent-color:var(--s-fam)"><span class="sub" style="max-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(nameOfEmail(ppl[u] || '')) + '</span></label><input type="text" data-spn="' + esc(u) + '" maxlength="12" value="' + esc(nm) + '" placeholder="부를 이름 예: 엄마" aria-label="이 공간에서 부를 이름" style="flex:1;min-width:0;min-height:44px;border-radius:12px;border:1px solid var(--u-hair2);padding:0 12px;background:var(--u-surf);color:var(--u-ink);font:inherit;font-size:15px"></div>'; }).join('')
          : '<span class="sub">아직 연결된 ' + famWord(sp) + '이 없습니다. 공간을 만든 뒤 「함께 쓰는 사람」의 「+ 추가하기」로 사람을 더하시길 바랍니다.</span>')
        + '<span class="sub">고른 사람이 「내 가계부 보여 주기」를 켠 가계부만 이 공간에 모입니다. 내 가계부는 「나」에 그대로 있습니다.</span>';
    } else if (sp.kind === 'store') {
      body += bizProfs().length ? F('fBizP', '연결할 사업장', '<select id="fBizP" class="sel">' + bizProfs().map(function (p) { return '<option value="' + esc(p.id) + '"' + (p.id === sp.biz ? ' selected' : '') + '>' + esc(p.name || '사업장') + '</option>'; }).join('') + '</select>') : '<span class="sub">아직 사업장이 없습니다. 공간을 만든 뒤 사업장을 만들 수 있습니다.</span>';
    }
    openSheet('<span class="grip"></span><div class="sh-h"><b>' + (id ? spKindName(sp) + ' 공간 수정' : spKindName(sp) + ' 공간 만들기') + '</b>' + XB + '</div>' + body
      + '<button type="button" class="btn" data-spsave="1">' + (id ? '저장' : '만들기') + '</button>'
      + (id && sp.kind !== 'me' ? '<button type="button" class="lnk" data-spdel="1" style="align-self:center;color:var(--u-err)">이 공간 삭제 (기록은 지워지지 않음)</button>' : ''));
  }
  document.addEventListener('input', function (ev) { var t = ev.target; if (t && t.hasAttribute && t.hasAttribute('data-spn') && String(t.value || '').trim()) { var c = document.querySelector('[data-spm="' + t.getAttribute('data-spn') + '"]'); if (c) c.checked = true; } }, true);   /* 이름을 적으면 그 사람을 구성원으로 */
  async function spaceSave(btn) {
    if (S.busy || !S.spEdit) return; var e = S.spEdit, L = spaces().map(function (x) { return JSON.parse(JSON.stringify(x)); });
    var nm = val('fName').slice(0, 20) || (e.kind === 'me' ? '나' : '');
    if (!nm) { toast('공간 이름을 입력하시길 바랍니다'); return; }
    var sp = e.id ? L.filter(function (x) { return x.id === e.id; })[0] : { id: 's' + Date.now().toString(36), kind: e.kind };
    if (!e.id) { if (L.length >= SPMAX) { toast('공간은 ' + SPMAX + '개까지 만들 수 있습니다'); return; } L.push(sp); }
    sp.name = nm;
    if (e.kind === 'fam') { if (e.sub === 'club') sp.sub = 'club'; else delete sp.sub; }
    var subProf = e.kind === 'fam' && sp.led && X.profiles.filter(function (x) { return x.id === sp.led && x.user_id === UID; })[0];
    if (e.kind === 'fam') { var ms = []; document.querySelectorAll('[data-spm]').forEach(function (c) { if (c.checked) { var u = c.getAttribute('data-spm'), n = document.querySelector('[data-spn="' + u + '"]'); ms.push({ id: u, name: n ? String(n.value || '').trim().slice(0, 12) : '' }); } }); sp.members = ms; delete sp.all; }
    if (e.kind === 'store') { var bp = $('fBizP'); sp.biz = bp ? bp.value : (sp.biz || null); }
    S.busy = true; btn.disabled = true;
    try {
      if (subProf && isClubP(subProf) !== (e.sub === 'club')) {   /* 가계부가 있는 공간은 서버 가계부에도 모임 여부를 남겨, 함께 쓰는 사람에게도 같게 보입니다 */
        var ls = Object.assign({}, subProf.link_settings || {}); if (e.sub === 'club') ls.club = true; else delete ls.club;
        var ru = await sb.from('biz_profiles').update({ link_settings: ls }).eq('id', subProf.id); if (ru.error) throw ru.error; subProf.link_settings = ls;
      }
      await saveSpaces(L, e.id ? '공간을 저장했습니다' : '「' + nm + '」 공간을 만들었습니다'); S.busy = false; closeSheet(); S.spid = sp.id; S.sp = sp.kind; await applySpace(sp); setSpace(sp.kind, sp.id); }
    catch (er) { S.busy = false; btn.disabled = false; toast((er && er.message && /[가-힣]/.test(er.message)) ? er.message : '저장하지 못했습니다'); }
  }
  async function spaceDel(btn) {
    if (!btn.getAttribute('data-sure')) { btn.setAttribute('data-sure', '1'); btn.textContent = '한 번 더 누르면 공간을 삭제합니다'; return; }
    if (S.busy || !S.spEdit) return; var id = S.spEdit.id, L = spaces().filter(function (x) { return x.id !== id; });
    S.busy = true; btn.disabled = true;
    try { await saveSpaces(L, '공간을 삭제했습니다. 기록은 그대로입니다'); S.busy = false; closeSheet(); setSpace('all'); }
    catch (er) { S.busy = false; btn.disabled = false; toast('삭제하지 못했습니다'); }
  }
  async function loadCal() {
    var r = await sb.from('ds_calendar_items').select('id,day,at_time,title,kind,done').gte('day', monthStart(YM, 2)).lte('day', addDays(TODAY, 200)).limit(2000); if (r.error) throw r.error; X.cal = r.data || [];
  }
  var LOADERS = { spsh: function () { return loadSpsh().catch(function () { X.spsh = []; }); }, book: loadBook, shared: loadShared, house: loadHouse, env: loadEnv, proj: loadProj, biz: loadBiz, cal: loadCal };
  async function load(names) {
    names = names || Object.keys(LOADERS);
    await Promise.all(names.map(function (n) { return LOADERS[n]().then(function () { delete X.err[n]; }, function (e) { X.err[n] = (e && e.message) || '불러오지 못했습니다'; }); }));
    X.loaded = true;
    famNameSync();
    try { if (FAMWHOSH) setTimeout(function () { Object.keys(X.famwho || {}).forEach(function (id) { famWhoPush(id); }); }, 2500); } catch (eWP) {}
    /* 앱을 처음 열 때 머리줄 대신 스켈레톤 화면(datasmith-loader.js — 2026-11-28 로고 그림에서 바꿈)을 보이다가, 기록을 다 불러오면 걷음(2026-11-27 대표) */
    setTimeout(function () { try { if (window.DS_LOADER) DS_LOADER.hide(); } catch (e) {} }, 60);
    if (names.indexOf('book') >= 0 && !X.err.book) { obMerge(); setTimeout(obFlush, 1500); }
    if (names.indexOf('book') >= 0 && !X.err.book && !X.lookPulled) { X.lookPulled = true; lookPull(); }
    if (names.indexOf('book') >= 0 && !X.err.book && !X.ipDueRan) { X.ipDueRan = true; ipDue().then(function (n) { if (n) { render(); toast('결제일이 된 할부 ' + n + '회차를 가계부에 기록했습니다'); } }, function () { X.ipDueRan = false; }); }
  }

