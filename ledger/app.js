/* 묶은 가계부(만들 때 이름 「셈터」) — 가계부 · 경조사 · 계획서 · 매출·손익 · 캘린더를 한 화면에서(2026-11-19 대표 지시: 가록 안에서 하나로, 회원에게 엶).
   새 서버 표를 만들지 않고, 지금 있는 기록을 그대로 읽고 씁니다.
   · 나: 가계부(datasmith_asset.account_sync_state 의 book) — 새 줄은 가계부 앱과 같은 자동 저장 함수로 더함
   · 우리 가족: 가계부 「함께 보기」로 가족이 보여 준 가계부(보기만) · 함께 쓰기로 연결된 사람
   · 내 가게: 매출·손익(biz_profiles · biz_categories · biz_entries · biz_members)
   · 주고받은 돈: 경조사 장부(envelope_entries) — 빌린 돈 · 빌려준 돈 · 대신 낸 돈 · 용돈 · 선물은 「기타」 종류 이름으로
   · 계획: 계획서(ds_proj · ds_proj_items) · 캘린더(ds_calendar_items)
   이미 있는 기록은 바꾸거나 지우지 않습니다. 새 기록은 이용자가 「저장」을 눌렀을 때만, 할 일 체크는 이용자가 직접 눌렀을 때만 바꿉니다.
   공간 그림 · 색 · 계획의 공간은 이 기기에만 저장합니다(서버로 보내지 않음). */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  /* 금액 표시: 기록은 원화(₩)로 저장 · 계산하고, 내 계정 「기본 통화」가 원화가 아니면 그 통화로 보여 줌(datasmith-fx.js, 2026-11-24) */
  var W = function (n) { if (window.DS_FX && DS_FX.on()) return DS_FX.fmt(n); n = Math.round(n || 0); return (n < 0 ? '−' : '') + '₩' + Math.abs(n).toLocaleString('ko-KR'); };
  var WK = function (n) { return window.DS_FX && DS_FX.on() ? '<span class="fxk">≈ ' + DS_FX.krw(n) + '</span>' : ''; };   /* 큰 숫자 아래 원화 환산 */
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var PCT = function (a, b) { return b > 0 ? Math.max(0, Math.min(100, Math.round(a / b * 100))) : 0; };
  var pad = function (n) { return ('0' + n).slice(-2); };
  var dk = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  var NOW = new Date(), TODAY = dk(NOW), YM = TODAY.slice(0, 7);
  var addDays = function (k, n) { var d = new Date(k + 'T12:00:00'); d.setDate(d.getDate() + n); return dk(d); };
  var dayDiff = function (k) { return Math.round((new Date(k + 'T12:00:00') - new Date(TODAY + 'T12:00:00')) / 864e5); };
  var monthStart = function (ym, back) { var d = new Date(+ym.slice(0, 4), +ym.slice(5, 7) - 1 - (back || 0), 1); return dk(d); };
  var monthEnd = function (ym) { var d = new Date(+ym.slice(0, 4), +ym.slice(5, 7), 0); return dk(d); };
  var mLabel = function (ym) { return window.DS_LANG === 'en' ? 'JanFebMarAprMayJunJulAugSepOctNovDec'.substr((+ym.slice(5, 7) - 1) * 3, 3) : (+ym.slice(5, 7)) + '월'; };   /* 영어판은 Nov 처럼(2026-11-25 — 숫자만 나와 「11 2026」으로 보였음) */
  var dLabel = function (k) { var d = new Date(k + 'T12:00:00'); return (d.getMonth() + 1) + '/' + d.getDate(); };
  var uuid = function () { return (crypto.randomUUID && crypto.randomUUID()) || ('x' + Date.now() + Math.random().toString(36).slice(2)); };
  var lsGet = function (k, f) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? f : v; } catch (e) { return f; } };
  var lsSet = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };

  var SP = {
    all: { name: '전체', c: 'var(--u-ink)', s: 'var(--u-soft)' },
    me: { name: '나', c: 'var(--s-me)', s: 'var(--s-me-soft)' },
    fam: { name: '우리 가족', c: 'var(--s-fam)', s: 'var(--s-fam-soft)' },
    store: { name: '내 사업', c: 'var(--s-store)', s: 'var(--s-store-soft)' }
  };
  /* 가계부 분류(가계부 앱 lib/book.ts 와 같은 값 — 저장 값이라 바꾸지 않음) */
  var EXP = [['food', '식비'], ['cafe', '카페·간식'], ['transport', '교통'], ['housing', '주거·관리'], ['living', '생활용품'], ['health', '의료·건강'], ['education', '교육'], ['leisure', '문화·여가'], ['beauty', '의류·미용'], ['event', '경조사'], ['baby', '육아'], ['pet', '반려동물'], ['saving', '저축'], ['bizexp', '사업 경비'], ['etc', '기타']];
  var INC = [['salary', '급여'], ['side', '부수입'], ['biz', '사업소득'], ['allowance', '용돈'], ['finance', '이자·배당'], ['support', '지원금·수당'], ['etc_in', '기타 수입']];
  /* 고르는 칸에서는 사업소득 · 이자·배당을 뺌(2026-11-28 대표 「사업소득 · 이자 배당 없애도 돼」) — 이미 그 분류로 적은 기록은 이름 그대로 보이고, 고칠 때는 그 분류도 남음 */
  function incPick(cur) { return INC.filter(function (c) { return (c[0] !== 'biz' && c[0] !== 'finance') || c[0] === cur; }); }
  /* 지원금 · 수당(2026-11-23 대표 지시): 부모급여 · 아동수당처럼 통장으로 들어오는 돈. 「○○로 샀음」(이용권 · 지원금으로 쓴 지출)은 수입으로 읽지 않습니다.
     한 줄 기록(datasmith-qa.js INC) · 가계부 앱(datasmith-asset-src/lib/bookBulk.ts GUESS)과 같은 낱말 — 한쪽을 고치면 다른 쪽도. 제도 이름은 docs/POLICY-WATCH.md 에서 지켜봅니다. */
  var SUP_RE = /(?:부모\s*급여|아동\s*(?:기본\s*)?수당|(?:가정\s*)?양육\s*수당|육아\s*휴직\s*급여|육휴\s*급여|출산\s*(?:전후\s*)?휴가\s*급여|출산\s*(?:축하|장려|지원)\s*금|아이\s*맞이\s*지원금|첫\s*만남\s*(?:이용권|바우처)|장려금|보조금|지원금)(?!\s*(?:으로|로)(?:\s|$|[^가-힣]))/;
  /* 지출 합계 · 예산에서 빼는 분류: 사업 경비(가게 돈) · 저축(2026-11-23 — 적금 · 저축 통장으로 옮긴 돈은 쓴 돈이 아님) */
  var NOSPEND = { bizexp: 1, saving: 1 };
  var CATN = { fixed: '고정비' }; EXP.concat(INC).forEach(function (c) { CATN[c[0]] = c[1]; });
  var CATC = ['var(--s-me)', 'var(--s-plan-2)', 'var(--s-plan)', 'var(--s-give)', 'var(--u-mid2)'];
  /* 경조사 종류(경조사 장부와 같은 값) */
  var EKIND = [['wedding', '결혼'], ['funeral', '장례'], ['baby', '돌잔치·출산'], ['birthday', '생신·환갑'], ['housewarm', '집들이·개업'], ['etc', '기타']];
  var GTYPES = ['경조사', '빌린 돈', '빌려준 돈', '대신 낸 돈', '용돈', '선물'];
  var GCOL = { '경조사': 'var(--s-give)', '빌린 돈': 'var(--u-err)', '빌려준 돈': 'var(--u-ok)', '대신 낸 돈': 'var(--u-ok)', '용돈': 'var(--s-me)', '선물': 'var(--s-plan)' };
  /* 방향 이름: 종류마다 「in · out」이 뜻하는 말 */
  var DIRN = { '경조사': ['받음', '보냄'], '빌린 돈': ['빌림', '갚음'], '빌려준 돈': ['돌려받음', '빌려줌'], '대신 낸 돈': ['돌려받음', '대신 냄'], '용돈': ['받음', '드림'], '선물': ['받음', '보냄'] };
  function gType(r) { if (r.kind === 'etc' && GTYPES.indexOf(r.kind_label) > 0) return r.kind_label; return '경조사'; }
  function eKindName(r) { if (r.kind === 'etc') return r.kind_label || '기타'; for (var i = 0; i < EKIND.length; i++) if (EKIND[i][0] === r.kind) return EKIND[i][1]; return '경조사'; }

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

  /* ---------- 공간 그림 · 색 (이 기기에만) ---------- */
  var ICONS = {
    home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z',
    heart: 'M12 21s-7-4.6-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.4-7 10-7 10z',
    bag: 'M4 9h16l-1 11H5zM8 9V6a4 4 0 0 1 8 0v3',
    star: 'M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z',
    leaf: 'M5 19c0-8 6-14 15-14 0 9-6 15-14 15M5 19l7-7'
  };
  var ICON_NAME = { home: '집', heart: '하트', bag: '가방', star: '별', leaf: '잎' };
  var SWATCH = ['#6E58B8', '#2B4C7E', '#8A5F10', '#94506A', '#3B4699', '#2E7D5B', '#B4532A', '#0F766E', '#52525B'];
  function hexRgb(h) { h = h.replace('#', ''); return [0, 2, 4].map(function (i) { return parseInt(h.substr(i, 2), 16); }); }
  function rgbHex(c) { return '#' + c.map(function (v) { return ('0' + Math.max(0, Math.min(255, Math.round(v))).toString(16)).slice(-2); }).join(''); }
  function lum(c) { var a = c.map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; }
  function ratio(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  /* 고른 색이 바탕에서 잘 안 보이면 글자가 읽히도록 밝은 화면에서는 진하게, 어두운 화면에서는 밝게 맞춥니다 */
  function fit(hex, dark) {
    var c = hexRgb(hex), bg = dark ? [26, 26, 30] : [255, 255, 255], to = dark ? [255, 255, 255] : [0, 0, 0];
    for (var i = 0; i < 24 && ratio(c, bg) < 4.5; i++) c = c.map(function (v, k) { return v + (to[k] - v) * 0.12; });
    return rgbHex(c);
  }
  function isDark() { return document.documentElement.getAttribute('data-ds-theme') === 'dark'; }
  function applyColors() {
    var st = document.documentElement.style, dkm = isDark();
    ['me', 'fam', 'store'].forEach(function (k) {
      var base = (S.sp === k && S.spid ? lookOf(k, S.spid) : LOOK[k]).color;
      if (!base) { st.removeProperty('--s-' + k); st.removeProperty('--s-' + k + '-soft'); if (k === 'store') st.removeProperty('--s-store-2'); return; }
      var c = fit(base, dkm), r = hexRgb(c);
      /* 'important' — 가록 기본색(garok-colors.css)이 !important 라 이렇게 써야 고른 공간 색이 실제로 입혀집니다(2026-11-20 대표 「이거 작동하는 거 맞아?」) */
      st.setProperty('--s-' + k, c, 'important');
      st.setProperty('--s-' + k + '-soft', 'rgba(' + r.join(',') + ',' + (dkm ? 0.18 : 0.12) + ')', 'important');
      if (k === 'store') st.setProperty('--s-store-2', 'rgba(' + r.join(',') + ',' + (dkm ? 0.45 : 0.38) + ')', 'important');
    });
  }
  new MutationObserver(applyColors).observe(document.documentElement, { attributes: true, attributeFilter: ['data-ds-theme'] });
  /* 공간 그림 · 색은 공간마다 따로(2026-11-20 대표 「탄이네 프사 바꿨는데 리즈도 바뀌어?」 — 예전에는 형태(가족)마다 하나라 가족 공간끼리 같이 바뀜).
     처음 만든 공간의 번호는 me · fam · store 라서 예전에 정한 그림은 그 공간에 그대로 남습니다 */
  function lookOf(k, id) { var key = id || k; if (!LOOK[key]) LOOK[key] = { icon: '', photo: '', color: '' }; return LOOK[key]; }
  function curLook() { return lookOf(S.sp, S.spid); }
  /* 공간 그림 · 색을 계정에 저장(2026-11-20 대표 「모바일에서 바꾼 프로필이 PC 에 연동이 안 된다」): 내 계정 동기화 칸 prefs/ledger-looks 에 {공간: {icon, photo(160px 작은 그림), color}}.
     이 기기에도 함께 남겨 두고, 다른 기기에서 열면 계정 쪽 값을 받아 씁니다 */
  var lookT = 0;
  function saveLook() { lsSet('semteo.look.v1', LOOK); clearTimeout(lookT); lookT = setTimeout(function () { syncOp('prefs', 'ledger-looks', { map: LOOK }).catch(function () { toast('공간 그림을 계정에 저장하지 못했습니다. 잠시 뒤 다시 바꿔 주시길 바랍니다'); }); }, 600); }
  function lookPull() {
    var srv = X.looksSrv; if (!srv) { if (Object.keys(LOOK).some(function (k) { var l = LOOK[k]; return l && (l.icon || l.photo || l.color); })) saveLook(); return; }
    var changed = false; Object.keys(srv).forEach(function (k) { var a = srv[k] || {}, b = LOOK[k] || {}; if (a.icon !== b.icon || a.photo !== b.photo || a.color !== b.color) { LOOK[k] = { icon: a.icon || '', photo: a.photo || '', color: a.color || '' }; changed = true; } });
    if (changed) { lsSet('semteo.look.v1', LOOK); try { applyColors(); topMark(); } catch (e) {} }
    return changed;
  }
  function avatar(k, size, id) {
    var L = lookOf(k, id || (k === S.sp ? S.spid : null)), c = SP[k], r = Math.round(size * 0.28);
    if (L.photo) return '<span class="av" style="width:' + size + 'px;height:' + size + 'px;border-radius:' + r + 'px;background:center/cover no-repeat url(' + L.photo + ');flex:none" aria-hidden="true"></span>';
    var inner = L.icon ? '<svg width="' + Math.round(size * 0.52) + '" height="' + Math.round(size * 0.52) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + ICONS[L.icon] + '"/></svg>'
      : '<span style="font-size:' + Math.max(11, Math.round(size * 0.32)) + 'px">' + (spAbbr(k, k === 'fam' && spClub(spaces().filter(function (x) { return x.id === (id || (k === S.sp ? S.spid : null)); })[0])) || c.name.slice(-2)) + '</span>';
    return '<span class="av" style="width:' + size + 'px;height:' + size + 'px;border-radius:' + r + 'px;background:' + c.s + ';color:' + c.c + ';display:flex;align-items:center;justify-content:center;font-weight:800;flex:none" aria-hidden="true">' + inner + '</span>';
  }
  function topMark() {
    var d = $('spDot');
    if (S.sp !== 'all' && (curLook().photo || curLook().icon)) { d.className = ''; d.style.cssText = 'display:flex'; d.innerHTML = avatar(S.sp, 26, S.spid); }
    else { d.className = 'dot'; d.innerHTML = ''; d.style.cssText = 'background:' + SP[S.sp].c; }
  }
  /* 사진은 작게 줄여 이 기기에만 둡니다 */
  function shrink(file) {
    return new Promise(function (ok, no) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () { var n = 160, c = document.createElement('canvas'), s = Math.min(img.width, img.height); c.width = c.height = n; c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, n, n); URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', 0.82)); };
      img.onerror = function () { URL.revokeObjectURL(url); no(new Error('그림을 읽지 못했습니다')); };
      img.src = url;
    });
  }

  /* ---------- 공통 그림 ---------- */
  function toast(m) { var t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(t._t); t._t = setTimeout(function () { t.classList.remove('on'); }, 2600); }
  function tabOn(t) { [].forEach.call($('tabs').querySelectorAll('button'), function (x) { x.classList.toggle('on', x.getAttribute('data-tab') === t); }); }
  function setSpace(k, id) {
    if (SLIM && k === 'store') { k = 'me'; id = null; }
    if (k !== 'all') { var L0 = spaces(), inst = id ? L0.filter(function (x) { return x.id === id; })[0] : null;
      if (!inst) inst = (S.spid && L0.filter(function (x) { return x.id === S.spid && x.kind === k; })[0]) || L0.filter(function (x) { return x.kind === k; })[0];
      if (inst) { S.spid = inst.id; var pend = applySpace(inst); if (pend && pend.then) pend.then(function () { if (S.spid === inst.id) render(); }); } }
    else { S.spid = null; X.shared = X.sharedAll.slice(); }
    S.sp = k; S.view = ['manage', 'report', 'settings'].indexOf(S.view) >= 0 ? S.view : 'dash';
    $('spName').textContent = SP[k].name; applyColors(); topMark();
    document.documentElement.style.setProperty('--sp', k === 'all' ? 'var(--u-acc)' : SP[k].c);
    document.documentElement.style.setProperty('--sp-soft', k === 'all' ? 'var(--u-soft)' : SP[k].s);
    $('tabs').hidden = false; tabOn(S.view);   /* 전체도 하단바(2026-11-28 대표 「모든 화면 하단바」) */
    render(); window.scrollTo(0, 0);
  }
  function stack(parts, total) {
    return '<div class="stack" role="img" aria-label="' + esc(parts.map(function (p) { return p[0] + ' ' + PCT(p[1], total) + '퍼센트'; }).join(', ')) + '">'
      + parts.map(function (p, i) { return '<i style="width:' + PCT(p[1], total) + '%;background:' + p[2] + ';animation-delay:' + (i * 0.08) + 's"></i>'; }).join('') + '</div>';
  }
  function legend(parts) { return '<div class="legend">' + parts.map(function (p) { return '<span><b style="background:' + p[2] + '"></b>' + esc(p[0]) + ' ' + W(p[1]) + '</span>'; }).join('') + '</div>'; }
  function ring(pct, size, color, label, center, under) {
    var r = size / 2 - 7, Cc = 2 * Math.PI * r;
    return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '" role="img" aria-label="' + esc(label) + '" style="flex:none">'
      + '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="var(--u-hair)" stroke-width="10"/>'
      + '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="' + color + '" stroke-width="10" stroke-linecap="round" stroke-dasharray="' + (Cc * pct / 100).toFixed(1) + ' ' + Cc.toFixed(1) + '" transform="rotate(-90 ' + size / 2 + ' ' + size / 2 + ')"/>'
      + (center ? '<text x="50%" y="' + (under ? '47%' : '55%') + '" text-anchor="middle" font-size="' + (size > 80 ? 19 : 13) + '" font-weight="800" fill="var(--u-ink)">' + esc(center) + '</text>' : '')
      + (under ? '<text x="50%" y="66%" text-anchor="middle" font-size="11.5" fill="var(--u-ink2)">' + esc(under) + '</text>' : '') + '</svg>';
  }
  function donut(parts) {
    var tot = parts.reduce(function (s, p) { return s + p[1]; }, 0), r = 48, Cc = 2 * Math.PI * r, off = 0, segs = '';
    if (tot > 0) parts.forEach(function (p) { var len = Cc * p[1] / tot; segs += '<circle cx="60" cy="60" r="48" fill="none" stroke="' + p[2] + '" stroke-width="16" stroke-dasharray="' + len.toFixed(1) + ' ' + Cc.toFixed(1) + '" stroke-dashoffset="' + (-off).toFixed(1) + '"/>'; off += len; });
    return '<svg width="120" height="120" viewBox="0 0 120 120" role="img" aria-label="' + esc(parts.map(function (p) { return p[0] + ' ' + PCT(p[1], tot) + '퍼센트'; }).join(', ')) + '" style="flex:none"><g transform="rotate(-90 60 60)"><circle cx="60" cy="60" r="48" fill="none" stroke="var(--u-hair)" stroke-width="16"/>' + segs + '</g></svg>';
  }
  var BACK = '<button type="button" class="x" data-back="1" aria-label="뒤로"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>';
  function head(t, right) { return '<div class="row" style="justify-content:flex-start">' + BACK + '<b style="font-size:19px;flex:1">' + esc(t) + '</b>' + (right || '') + '</div>'; }
  function errNote(names) { var e = names.filter(function (n) { return X.err[n]; }); return e.length ? '<div class="note" style="color:var(--u-err)">일부 기록을 불러오지 못했습니다. 잠시 뒤 다시 열어 주시길 바랍니다.</div>' : ''; }
  function calHead() {
    return '<button type="button" class="lnk" data-cal="1" style="display:flex;align-items:center;gap:4px;padding:6px 2px;min-height:36px;color:var(--u-ink)"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/></svg>캘린더 ›</button>';
  }
  function empty(t, sub, btn) { return '<div class="card" style="align-items:center;text-align:center;padding:24px 16px"><b class="mid">' + esc(t) + '</b>' + (sub ? '<span class="sub">' + sub + '</span>' : '') + (btn || '') + '</div>'; }
  var UPD = [30, 60, 90, 180, 365];
  function upDays() { var n = 30; try { n = +localStorage.getItem('ds.sem.updays') || 30; } catch (e) {} return UPD.indexOf(n) >= 0 ? n : 30; }
  function upcoming(filter) {
    var nd = upDays(), fid = filter && filter === S.sp && S.spid ? S.spid : null, f0 = filter ? firstSp(filter) : null, all = events().filter(function (e) { return e.d >= TODAY && dayDiff(e.d) <= nd && (!filter || (e.spids ? evInSp(e, filter, fid) : (e.sp === filter && (!fid || (e.spid || (f0 && f0.id)) === fid)))); }).sort(function (a, b) { return a.d < b.d ? -1 : 1; }), xs = all.slice(0, nd > 30 ? 10 : 6);
    return '<div class="card"><div class="row"><b class="mid" style="font-size:15px">다가오는 일</b>' + calHead() + '</div>'
      + '<div class="chips upd" role="group" aria-label="볼 기간">' + UPD.map(function (n) { return '<button type="button" data-upd-days="' + n + '"' + (n === nd ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + '>' + n + '일</button>'; }).join('') + '</div>'
      + (xs.length ? xs.map(function (u) { var dd = dayDiff(u.d), tag = dd === 0 ? '오늘' : 'D-' + dd;
        /* 줄을 누르면 그 일의 자세한 창(2026-11-19 대표 지시 「상세 볼 수 있게」): 고정비 · 주고받은 돈 · 할 일은 수정 창, 계획은 계획 화면, 일정은 일정 창 */
        var at = u.fx ? 'data-efixed="' + esc(u.fx) + '"' : u.gid ? 'data-egive="' + esc(u.gid) + '"' : u.item ? 'data-eitem="' + esc(u.item) + '"' : u.plan ? 'data-plan="' + esc(u.plan) + '"' : u.cal ? 'data-vcal="' + esc(u.cal) + '"' : '';
        return '<' + (at ? 'button type="button" ' + at + ' aria-label="' + esc(u.t) + ' 자세히 보기"' : 'div') + ' class="row" style="' + (at ? 'border:0;background:none;width:100%;padding:0;text-align:left;cursor:pointer;color:inherit;font:inherit;min-height:44px' : '') + '"><span class="tag" style="min-width:46px;flex:none;text-align:center;color:' + SP[u.sp].c + ';background:' + SP[u.sp].s + '">' + tag + '</span><span style="flex:1;font-size:14.5px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(u.t) + '</span><span class="sub" style="font-weight:700;flex:none">' + esc(spName(u.spid || (u.sp === 'me' && firstSp('me') ? firstSp('me').id : null), u.sp) + ' · ' + u.k) + '</span>' + (at ? '<span aria-hidden="true" style="color:var(--u-mid);flex:none">›</span>' : '') + '</' + (at ? 'button' : 'div') + '>'; }).join('')
        + (all.length > xs.length ? '<button type="button" class="lnk" data-cal="1" style="align-self:flex-start">외 ' + (all.length - xs.length) + '건 · 캘린더에서 보기 ›</button>' : '')
        : '<span class="sub">앞으로 ' + nd + '일 안에 등록한 일정이 없습니다.</span>') + '</div>';
  }

  /* 날마다 쓴 돈 막대(2026-11-23 대표 「UI 개선안 — 다 해줘」): 기록 탭 달 요약 아래. 가계부에 적은 지출만(고정비 · 저축 제외), 가장 많이 쓴 3일은 진하게. 막대를 누르면 그날 줄로 */
  function dayBars(ym) {
    var y = +ym.slice(0, 4), m = +ym.slice(5, 7), n = new Date(y, m, 0).getDate(), v = [];
    for (var d = 1; d <= n; d++) v.push(0);
    X.book.forEach(function (r) { if (r.kind === 'expense' && !NOSPEND[r.category] && String(r.date || '').slice(0, 7) === ym) { var dd = +String(r.date).slice(8, 10); if (dd >= 1 && dd <= n) v[dd - 1] += +r.amount || 0; } });
    var mx = Math.max.apply(null, v.concat([1])), top = v.slice().sort(function (a, b) { return b - a; })[2] || 0, tot = v.reduce(function (a, b) { return a + b; }, 0);
    if (!tot) return '';
    var fut = ym === YM ? +TODAY.slice(8, 10) : n + 1;
    return '<div class="card dbar" data-no-report data-ds-new="2026-11-23"><div class="row"><b style="font-size:14px">일별 지출</b><span class="sub">하루 평균 ' + W(Math.round(tot / Math.min(n, fut))) + '</span></div>'
      + '<div class="dbar-g" role="img" aria-label="' + (+ym.slice(5, 7)) + '월 일별 지출 막대">' + v.map(function (x, i) {
          var dk2 = ym + '-' + String(i + 1).padStart(2, '0');
          return '<button type="button" data-dbar="' + dk2 + '" aria-label="' + (i + 1) + '일 ' + W(x) + '" class="' + (i + 1 > fut ? 'f' : x && x >= top ? 'hi' : '') + '"><i style="height:' + (x ? Math.max(6, Math.round(x / mx * 100)) : 3) + '%"></i></button>'; }).join('') + '</div>'
      + '<div class="dbar-x"><span>1일</span><span>' + Math.ceil(n / 2) + '일</span><span>' + n + '일</span></div></div>';
  }
  /* 줄 앞머리 동그라미: 분류(또는 이름)의 첫 글자와 색 — 목록이 글만 이어지지 않게(2026-11-19 대표 지시) */
  /* 분류 동그라미 꾸미기(2026-11-19 대표 지시 「이런 것도 사용자가 직접 꾸밀 수 있게」): 분류마다 글자(이모지 가능) · 색. 내 계정 설정(prefs/ledger-badges)에 저장 */
  var CLOOK = {};
  function badgeCol(seed) { var k = String(seed || ''), n = 0; for (var i = 0; i < k.length; i++) n = (n * 31 + k.charCodeAt(i)) >>> 0; var lk = CLOOK[k] || {}; return /^#[0-9a-f]{6}$/i.test(lk.c || '') ? lk.c : SWATCH[n % SWATCH.length]; }
  function badge(label, seed) {
    var t = String(label || '').trim() || '·', k = String(seed || t), n = 0; for (var i = 0; i < k.length; i++) n = (n * 31 + k.charCodeAt(i)) >>> 0;
    var lk = CLOOK[k] || {}, c = /^#[0-9a-f]{6}$/i.test(lk.c || '') ? lk.c : SWATCH[n % SWATCH.length], tx = lk.t ? Array.from(lk.t).slice(0, 2).join('') : Array.from(t.replace(/^\s*\(예시\)\s*/, '').replace(/^[^0-9A-Za-z가-힣]+/, '') || t)[0];   /* 2026-11-25: 「(예시) 동생」 「(주)○○」처럼 괄호로 시작하면 동그라미에 「(」만 보이던 것 */
    return '<span class="bdg" aria-hidden="true" style="color:' + c + ';background:color-mix(in srgb,' + c + ' 14%,transparent)' + (lk.t && Array.from(lk.t).length > 1 ? ';font-size:13px' : '') + '">' + esc(tx) + '</span>';
  }
  /* 날짜 묶음: 같은 날의 줄을 모으고 그날 합계를 머리에 — 가계부 · 주고받은 돈 · 사업 목록이 같은 모양(2026-11-19 대표 지시 「같은 모양으로」) */
  function dayGroups(rows, key, rowFn, sumFn) {
    var days = [], by = {}; rows.forEach(function (r) { var d = r[key] || ''; if (!by[d]) { by[d] = []; days.push(d); } by[d].push(r); });
    return days.map(function (d) {
      var wd = okDate(d) ? '일월화수목금토'.charAt(new Date(d + 'T12:00:00').getDay()) : '';
      return '<div class="dayh"><b>' + (okDate(d) ? dLabel(d) : '날짜 없음') + ' <span>' + wd + '</span></b><span class="sub">' + sumFn(by[d]) + '</span></div><div class="list">' + by[d].map(rowFn).join('') + '</div>';
    }).join('');
  }
  function inOut(out, inn) { return (out ? W(out) : '') + (inn ? (out ? ' · ' : '') + '<span class="pos">+' + W(inn) + '</span>' : ''); }
  /* 두 갈래 비중 막대(받은 돈 · 보낸 돈, 매출 · 비용) */
  function splitBar(a, b, la, lb, ca, cb) {
    if (!(a + b)) return '';
    var pa = Math.round(a / (a + b) * 100);
    return '<div class="card" style="gap:8px"><div class="fxbar" role="img" aria-label="' + la + ' ' + pa + '퍼센트, ' + lb + ' ' + (100 - pa) + '퍼센트">' + (a ? '<i style="flex:' + a + ';background:' + ca + '"></i>' : '') + (b ? '<i style="flex:' + b + ';background:' + cb + '"></i>' : '') + '</div>'
      + '<div class="row" style="font-size:13px"><span><i class="dot" style="background:' + ca + '"></i> ' + la + ' <b>' + W(a) + '</b></span><span><i class="dot" style="background:' + cb + '"></i> ' + lb + ' <b>' + W(b) + '</b></span></div></div>';
  }
  function giveRowBtn(r, inPlan) { var g = gType(r), kn = g === '경조사' ? eKindName(r) : g;
    var lk = r._sh ? ' · ' + esc(r._sh) + ' 님 기록 · 보기 전용' : (function () { var ps = (X.glinks || []).filter(function (l) { return l.entry_id === r.id && l.status !== 'declined'; }); return ps.length ? ' · ' + ps.map(function (l) { return esc(l.peer_name) + (l.status === 'pending' ? ' 승인 대기' : ' 함께 봄'); }).join(', ') : ''; })();
    var lpn = (function () { var l = (X.items || []).filter(function (i) { return i.link_svc === 'envelope' && i.note === 'give:' + r.id; })[0], p = l && l.proj_id !== inPlan && (X.proj || []).filter(function (x) { return x.id === l.proj_id; })[0]; return p ? ' · ' + esc(p.title) : ''; })();
    return editBtn('data-egive', r.id, esc(r.person), esc(kn) + ' · ' + (DIRN[g] || DIRN['경조사'])[r.direction === 'in' ? 0 : 1] + lpn + lk, '<b class="' + (r.direction === 'in' ? 'pos' : '') + '" style="flex:none">' + (r.direction === 'in' ? '+' : '−') + W(r.amount) + '</b>', badge(r.person, r.person)); }
  function giveSum(rs) { var o = 0, i = 0; rs.forEach(function (r) { if (r.direction === 'in') i += +r.amount || 0; else o += +r.amount || 0; }); return inOut(o, i); }
  function giveSplit(rs) { var o = 0, i = 0; rs.forEach(function (r) { if (r.direction === 'in') i += +r.amount || 0; else o += +r.amount || 0; }); return splitBar(i, o, '받은 돈', '보낸 돈', 'var(--u-ok)', 'var(--s-give)'); }
  function entryRow(r, who, owner) {
    var inc = r.kind === 'income', nb = noteBtn('book', owner || UID, null, r.id, r.memo || CATN[r.category]);
    var open = !who && r.id, tg = open ? 'button type="button" data-ebook="' + esc(r.id) + '" aria-label="' + esc(r.memo || CATN[r.category] || '기록') + ' 자세히 보기"' : 'div';
    var row = '<' + tg + ' class="row" style="' + (open ? 'border-left:0;border-right:0;border-bottom:0;background:none;width:100%;text-align:left;cursor:pointer;color:inherit;font:inherit;' : '') + 'border-top:1px solid var(--u-hair);padding-top:9px;padding-bottom:1px">' + badge(CATN[r.category] || r.category, r.category) + '<span style="display:flex;flex-direction:column;min-width:0;flex:1"><b style="font-size:14.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(r.memo || CATN[r.category] || '기록') + '</b><span class="sub">' + dLabel(r.date) + ' · ' + esc(CATN[r.category] || r.category) + (r.pay ? ' · ' + esc(r.payFrom || payLabel(r.pay, r.cardKind)) : '') + (who ? ' · ' + esc(who) : '') + '</span></span><b class="' + (inc ? 'pos' : '') + '" style="font-size:15px;flex:none">' + (inc ? '+' : '') + W(r.amount) + '</b></' + (open ? 'button' : 'div') + '>';
    return nb ? '<div class="nrow">' + row + nb + '</div>' : row;
  }
  /* ---------- 기록 말풍선(2026-11-19 대표 지시 「가족 · 사업은 항목마다 말풍선으로 @태그 → 알림 → 답변 → 해결」, sql/1215) ----------
     · 가족: 가계부 한 줄(기록 주인 + 주인이 가계부를 보여 준 사람만), 사업: 매출 · 비용 한 줄(사업장 주인 + 구성원만).
     · 줄에 마우스를 올리면 말풍선 단추가 보이고(휴대폰은 늘 흐리게 보임), 글이 있으면 개수가 늘 보입니다.
     · 서버 준비 전(함수가 없을 때)에는 말풍선을 보이지 않습니다. */
  var NOTE = { on: null, cnt: {}, at: 0 };
  function nKey(scope, owner, profile) { return scope + ':' + (owner || '') + ':' + (profile || ''); }
  function noteVisible(scope, owner) {
    if (NOTE.on !== true) return false;
    if (scope === 'proj') return NOTE.proj === true;   /* 계획 할 일 · 지출 말풍선(sql/1219) — 서버가 준비됐을 때만 */
    if (scope === 'biz') return !!X.pid;
    if (owner && owner !== UID) return true;                  /* 가족이 보여 준 가계부 */
    return true;                                              /* 내 가계부: 혼자 쓸 때도 「왜 샀는지」 같은 메모를 남김(2026-11-19 대표 「코멘트 기능 어디 갔어」 — 예전에는 보여 주는 사람이 있을 때만) */
  }
  function noteBtn(scope, owner, profile, rec, label) {
    if (!rec || !noteVisible(scope, owner)) return '';
    var nk0 = nKey(scope, owner, profile);
    /* 2026-11-22 대표 「1이 안 뜸」: 처음 열 때 본 공간의 개수만 불러와, 다른 공간으로 옮기면 그 공간 가계부의 말풍선 개수가 비어 있었음 — 처음 보는 가계부면 한 번 더 불러옴 */
    if (NOTE.on !== false && !NOTE.cnt[nk0]) { NOTE.tried = NOTE.tried || {}; if (!NOTE.tried[nk0]) { NOTE.tried[nk0] = 1; setTimeout(function () { noteCounts(true).then(function () { if (NOTE.cnt[nk0]) render(); }); }, 30); } }
    var c = ((NOTE.cnt[nk0] || {})[rec]) || null, op = c ? +c.open || 0 : 0, al = c ? +c.all || 0 : 0;
    return '<button type="button" class="nbub' + (al ? ' has' : '') + (op ? ' open' : '') + '" data-note="' + esc([scope, owner || '', profile || '', rec].join('|')) + '" data-nlabel="' + esc(String(label || '기록').slice(0, 40)) + '" aria-label="' + esc(String(label || '기록')) + ' 댓글' + (al ? ' ' + al + '개' + (op ? ', 해결 전 ' + op + '건' : '') : ' 남기기') + '">'
      + '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/></svg>' + (al ? '<b>' + al + '</b>' : '') + '</button>';
  }
  /* 화면에 댓글 남기기(2026-11-29 대표 「+ 단추에 · 어디든 눌러서 태그 · 멘션을 남길 수 있게」): 「댓글 남기기」 → 테두리가 보이는 칸을 누름 → 그 칸에 댓글(기록 말풍선과 같은 창 · 같은 서버 함수 ds_note_* — 새 표 · 새 함수 없음).
     자리는 화면의 점이 아니라 「칸」(data-fold-label)에 붙임 — 기기마다 화면 크기가 달라도 같은 칸에 보이게. 기록 번호 자리에 'pin:<화면>:<칸 이름>' 을 씀.
     함께 보는 사람: 가족 공간 가계부를 보고 있으면 그 공간 구성원, 아니면 내 가계부를 함께 보는 사람(없으면 나만) */
  function pinTarget() { var sp = curSpace(); if (S.sp === 'fam' && X.pid && sp && sp.led === X.pid) return { scope: 'biz', owner: '', profile: X.pid }; return { scope: 'book', owner: UID, profile: '' }; }
  function pinStop() { S.pin = false; try { document.body.removeAttribute('data-pinmode'); var b = document.getElementById('pinBar'); if (b) b.remove(); } catch (e) {} }
  function pinStart() {
    if (!X.loaded || NOTE.on === false) return toast('지금은 댓글을 남길 수 없습니다. 잠시 뒤 다시 해 주시길 바랍니다');
    if (!document.querySelector('#view [data-fold-label]')) return toast('이 화면에는 댓글을 남길 칸이 없습니다');
    pinStop(); S.pin = true; document.body.setAttribute('data-pinmode', '1');
    document.body.insertAdjacentHTML('beforeend', '<div id="pinBar" role="status"><b>댓글을 남길 칸을 누르시길 바랍니다</b><button type="button" data-pinx="1">취소</button></div>');
  }
  /* 공통 하단 ＋에서 댓글 남기기 모드를 호출합니다. */
  window.DS_LEDGER_PIN = {
    can: function () { return !!(X.loaded && NOTE.on === true && document.querySelector('#view [data-fold-label]')); },
    start: pinStart
  };
  document.addEventListener('ds:pin-start', pinStart);
  function pinPaint() {
    try { var vw = $('view'), old = document.getElementById('pinLay'); if (old) old.remove(); if (!vw || !X.loaded || NOTE.on !== true) return;
      var t = pinTarget(), m = NOTE.cnt[nKey(t.scope, t.owner, t.profile)] || {}, pre = 'pin:' + (S.view || '') + ':', h = '', vr = vw.getBoundingClientRect();
      Object.keys(m).forEach(function (rec) { var c = m[rec] || {}, n = +c.all || 0; if (rec.indexOf(pre) !== 0 || !n) return;
        var lab = rec.slice(pre.length), el = null; [].some.call(vw.querySelectorAll('[data-fold-label]'), function (x) { if (x.getAttribute('data-fold-label') === lab && x.offsetParent) { el = x; return true; } return false; }); if (!el) return;
        var r = el.getBoundingClientRect();
        h += '<button type="button" class="pinb' + (+c.open ? ' open' : '') + '" data-note="' + esc([t.scope, t.owner, t.profile, rec].join('|')) + '" data-nlabel="' + esc(lab) + '" aria-label="' + esc(lab) + ' 댓글 ' + n + '개' + (+c.open ? ', 해결 전 ' + (+c.open) + '건' : '') + '" style="top:' + Math.round(r.top - vr.top - 10) + 'px;left:' + Math.max(0, Math.round(r.right - vr.left - 30)) + 'px">' + n + '</button>'; });
      if (h) vw.insertAdjacentHTML('beforeend', '<div id="pinLay">' + h + '</div>'); } catch (e) {}
  }
  document.addEventListener('click', function (e) {
    if (!S.pin) return; var tg = e.target && e.target.closest ? e.target : null; if (!tg) return;
    e.preventDefault(); e.stopPropagation();
    if (tg.closest('#pinBar')) { if (tg.closest('[data-pinx]')) pinStop(); return; }
    var el = tg.closest('#view [data-fold-label]'); if (!el) return toast('테두리가 보이는 칸을 눌러 주시길 바랍니다');
    var lab = el.getAttribute('data-fold-label'), t = pinTarget(), v = S.view || ''; pinStop();
    sheetNote([t.scope, t.owner, t.profile, ('pin:' + v + ':' + lab).slice(0, 180)].join('|'), lab);
  }, true);
  document.addEventListener('keydown', function (e) { if (S.pin && e.key === 'Escape') pinStop(); });
  window.addEventListener('resize', function () { clearTimeout(S.pinT); S.pinT = setTimeout(pinPaint, 200); });
  function noteWrap(nb, row) { return nb ? '<div class="nrow">' + row + nb + '</div>' : row; }
  async function noteCounts(force) {
    if (!sb || (!force && Date.now() - NOTE.at < 30000)) return; NOTE.at = Date.now();
    var reqs = [['book', UID, null]];
    X.sharedAll.forEach(function (o) { reqs.push(['book', o.id, null]); });
    if (X.pid) reqs.push(['biz', null, X.pid]);
    if (NOTE.proj == null && X.proj && X.proj.length) { try { var pq = await sb.rpc('ds_note_people', { p_scope: 'proj', p_owner: null, p_profile: X.proj[0].id }); NOTE.proj = !pq.error && Array.isArray(pq.data) && pq.data.length > 0; } catch (eP) { NOTE.proj = false; } }
    if (NOTE.proj === true) (X.proj || []).forEach(function (pp) { reqs.push(['proj', null, pp.id]); });
    try {
      var rs = await Promise.all(reqs.map(function (q) { return sb.rpc('ds_note_counts', { p_scope: q[0], p_owner: q[1], p_profile: q[2] }); }));
      if (rs.some(function (r) { return r.error && /function|schema cache|does not exist|PGRST202/i.test(r.error.message || ''); })) { NOTE.on = false; return; }
      NOTE.on = true; rs.forEach(function (r, i) { if (!r.error) NOTE.cnt[nKey(reqs[i][0], reqs[i][1], reqs[i][2])] = r.data || {}; });
    } catch (e) { NOTE.on = false; }
  }
  function nParse(v) { var a = String(v || '').split('|'); return { scope: a[0], owner: a[1] || null, profile: a[2] || null, rec: a[3] }; }
  function nHref(t) { return '/ledger/?note=' + encodeURIComponent([t.scope, t.owner || '', t.profile || '', t.rec].join('|')); }
  /* 댓글 신고 · 차단(2026-11-23 앱 심사 1.2 대비): 차단은 이 기기에만(작성자 번호 목록), 신고는 운영자에게 접수(오류 · 의견 접수함과 같은 길 — 새 서버 표 없음) */
  function noteBlocked() { try { var a = JSON.parse(localStorage.getItem('semteo.noteblock.v1') || '[]'); return Array.isArray(a) ? a.map(String) : []; } catch (e) { return []; } }
  function noteBlockSet(a) { try { localStorage.setItem('semteo.noteblock.v1', JSON.stringify(a.slice(0, 200))); } catch (e) {} }
  async function noteReport(id, btn) {
    if (btn.getAttribute('data-sure') !== '1') { btn.setAttribute('data-sure', '1'); btn.textContent = '한 번 더 누르면 신고합니다'; return; }
    var n = ((S.note && S.note.list) || []).filter(function (x) { return String(x.id) === String(id); })[0]; if (!n) return;
    btn.disabled = true;
    try {
      var r = await sb.rpc('ds_error_report', { p_service: 'ledger', p_page: '댓글 신고', p_version: '', p_message: ('[댓글 신고] ' + (n.author_label || '') + ': ' + String(n.body || '')).slice(0, 300), p_code: JSON.stringify({ note: n.id, author: n.author, scope: S.note.t.scope, record: S.note.t.rec }).slice(0, 1800), p_request: null, p_env: null });
      if (r.error) throw r.error;
      btn.textContent = '신고를 접수했습니다'; toast('신고를 접수했습니다. 운영자가 확인한 뒤 조치합니다');
    } catch (e) { btn.disabled = false; btn.removeAttribute('data-sure'); btn.textContent = '신고'; toast('신고하지 못했습니다. hello@galog.kr 로 알려 주시길 바랍니다'); }
  }
  function noteBlock(uid, name, btn) {
    if (!uid) return;
    if (btn.getAttribute('data-sure') !== '1') { btn.setAttribute('data-sure', '1'); btn.textContent = '한 번 더 누르면 차단합니다'; return; }
    var a = noteBlocked(); if (a.indexOf(uid) < 0) a.push(uid); noteBlockSet(a);
    toast((name || '이 사람') + ' 님의 댓글을 이 기기에서 숨깁니다'); if (S.note) sheetNote(S.note.v, S.note.label);
  }
  async function sheetNote(v, label) {
    var t = nParse(v); if (!t.rec) return; var isPool = /^pool:/.test(t.rec), pl = isPool && typeof poolOf === 'function' ? poolOf(t.rec.slice(5)) : null;   /* 함께 모으기 말풍선(2026-11-23) — 알림으로 열면 이름이 없어 모으기 이름을 씀 */
    S.note = { t: t, v: v, label: label || (pl && pl.name) || S.note && S.note.label || '기록', men: [], pool: isPool };
    openSheet('<span class="grip"></span><div class="sh-h"><b>댓글</b>' + XB + '</div>' + (window.DS_LOADER ? DS_LOADER.lines(3) : '<span class="sub">불러오는 중입니다</span>'));
    var q = await Promise.all([sb.rpc('ds_note_list', { p_scope: t.scope, p_owner: t.owner, p_profile: t.profile, p_record: t.rec }), sb.rpc('ds_note_people', { p_scope: t.scope, p_owner: t.owner, p_profile: t.profile })]);
    if (q[0].error) { closeSheet(); toast('댓글을 불러오지 못했습니다'); return; }
    var L0 = q[0].data || [], blk = noteBlocked(), L = L0.filter(function (n) { return n.mine || blk.indexOf(String(n.author)) < 0; }), hidN = L0.length - L.length, ppl = (q[1].data || []).filter(function (p) { return !p.me; }); S.note.ppl = ppl;   /* 차단한 사람의 댓글은 이 기기에서 숨김(2026-11-23 앱 심사 1.2 — 신고 · 차단) */
    var roots = L.filter(function (n) { return !n.parent; }).sort(function (a, b) { return (a.resolved_at ? 1 : 0) - (b.resolved_at ? 1 : 0) || (a.created_at < b.created_at ? 1 : -1); });
    var when = function (d) { try { var x = new Date(d); return (x.getMonth() + 1) + '.' + x.getDate() + ' ' + pad(x.getHours()) + ':' + pad(x.getMinutes()); } catch (e) { return ''; } };
    var body = function (n) { var tx = esc(n.body); (q[1].data || []).forEach(function (p) { tx = tx.split('@' + esc(p.label)).join('<b style="color:var(--sp)">@' + esc(p.label) + '</b>'); }); return tx.replace(/(^|\s)#([^\s#@<&]{1,20})/g, '$1<b class="ntag">#$2</b>'); };   /* #태그는 글 안의 낱말을 딱지로만 보여 줌(따로 저장하지 않음) */
    var msg = function (n) { return '<div class="nmsg' + (n.mine ? ' me' : '') + '"><span class="nh"><b>' + esc(n.author_label || '') + '</b><span class="sub">' + when(n.created_at) + '</span>' + (n.mine ? '<button type="button" class="lnk" data-ndel="' + n.id + '" style="min-height:32px;padding:0 4px;color:var(--u-mid);font-size:12.5px">삭제</button>' : '<button type="button" class="lnk" data-nrep="' + n.id + '" style="min-height:32px;padding:0 4px;color:var(--u-mid);font-size:12.5px">신고</button><button type="button" class="lnk" data-nblock="' + esc(String(n.author || '')) + '" data-nbname="' + esc(n.author_label || '') + '" style="min-height:32px;padding:0 4px;color:var(--u-mid);font-size:12.5px">차단</button>') + '</span><span class="nb">' + body(n) + '</span></div>'; };
    /* 메신저처럼(2026-11-28 대표 「말풍선을 메신저처럼 — 입력하러 가기가 불편 · 단순하게」): 이 기록의 글을 시간순 말풍선으로, 맨 아래 입력 줄 하나.
       새 글은 지금 열린 대화(해결 전인 첫 글)의 답글로 이어 붙고, 열린 대화가 없으면 새 대화가 됩니다. 해결 · 다시 열기 · 삭제 · 신고 · 차단은 그대로 */
    var open = roots.filter(function (r) { return !r.resolved_at; })[0] || null;
    var all = L.slice().sort(function (a, b) { return a.created_at < b.created_at ? -1 : 1; });
    var rootOf = {}; roots.forEach(function (r) { rootOf[r.id] = r; });
    var day0 = '', chat = all.map(function (n) {
      var d = (function () { try { var x = new Date(n.created_at); return x.getFullYear() + '-' + pad(x.getMonth() + 1) + '-' + pad(x.getDate()); } catch (e) { return ''; } })(), hd = d !== day0 ? '<div class="nday">' + esc((+d.slice(5, 7)) + '월 ' + (+d.slice(8, 10)) + '일') + '</div>' : ''; day0 = d;
      var r = !n.parent ? n : rootOf[n.parent], endDone = r && r.resolved_at && !n.parent ? '' : '';
      var act = n.mine ? '<button type="button" class="lnk" data-ndel="' + n.id + '">삭제</button>' : '<button type="button" class="lnk" data-nrep="' + n.id + '">신고</button><button type="button" class="lnk" data-nblock="' + esc(String(n.author || '')) + '" data-nbname="' + esc(n.author_label || '') + '">차단</button>';
      return hd + '<div class="nbub' + (n.mine ? ' me' : '') + '">' + (n.mine ? '' : '<b class="nwho">' + esc(n.author_label || '') + '</b>') + '<div class="ntx">' + body(n) + '</div><span class="nmeta">' + esc(when(n.created_at).split(' ').pop()) + act + '</span></div>' + endDone;
    }).join('');
    var doneN = roots.filter(function (r) { return r.resolved_at; }).length;
    var head = '<div class="ntop">' + (open ? '<span class="tag" style="color:var(--sp);background:var(--sp-soft)">대화 중</span><button type="button" class="pill" data-nres="' + open.id + '" data-ndone="1">해결로 표시</button>'
      : (doneN ? '<span class="tag" style="color:var(--u-ok);background:color-mix(in srgb,var(--u-ok) 14%,transparent)">해결됨</span>' + (roots[0] && roots[0].resolved_at ? '<button type="button" class="pill" data-nres="' + roots[0].id + '" data-ndone="0">다시 열기</button>' : '') : '')) + '</div>';
    var empty = '<div class="nempty">' + (S.note.pool ? '구성원끼리 함께 보는 대화입니다. @로 부르면 알림이 갑니다.' : ppl.length ? '이 기록을 함께 보는 사람과 이야기합니다. @로 부르면 알림이 갑니다.' : '나만 보는 메모로 남습니다. 「왜 샀는지」처럼 짧게 남겨 두시길 바랍니다.') + '</div>';
    var html = '<div class="nchat" id="nChat">' + (all.length ? chat : empty) + '</div>';
    if (hidN) html += '<div class="row"><span class="sub">차단한 사람의 댓글 ' + hidN + '개를 숨겼습니다</span><button type="button" class="pill" data-nunblock="1">차단 해제</button></div>';
    S.note.list = L0;
    openSheet('<span class="grip"></span><div class="sh-h"><b>' + esc(S.note.label) + '</b>' + XB + '</div>' + (all.length ? head : '') + html
      + (ppl.length ? '<div class="chips nppl" role="group" aria-label="알릴 사람">' + ppl.map(function (p) { return '<button type="button" data-nmen="' + p.id + '" aria-pressed="false">@' + esc(p.label) + '</button>'; }).join('') + '</div>' : '')
      + '<div class="nbar"><textarea id="nNew" maxlength="500" rows="1" placeholder="' + (ppl.length ? '메시지 · @로 부르기' : '메모 남기기') + '" aria-label="메시지"></textarea><button type="button" class="nsend" data-nsend="' + (open ? open.id : 'new') + '" aria-label="보내기"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6"/></svg></button></div>');
    setTimeout(function () { var c = document.getElementById('nChat'); if (c) c.scrollTop = c.scrollHeight; }, 30);
  }
  /* 말풍선 @ 부르기 — 「@」를 치면 부를 수 있는 사람이 바로 아래에 뜹니다(2026-11-20 대표 지적 「아무도 안 떠」). 부를 사람이 없으면 그 까닭을 한 줄로 알립니다. */
  function noteAtBox(inp) {
    var old = document.getElementById('nSug'); if (!inp || !S.note) { if (old) old.remove(); return; }
    var pos = inp.selectionStart == null ? inp.value.length : inp.selectionStart, m = /(^|\s)@([^\s@]*)$/.exec(inp.value.slice(0, pos));
    if (!m) { if (old) old.remove(); return; }
    var q = m[2].toLowerCase(), ppl = S.note.ppl || [], hit = ppl.filter(function (p) { return !q || String(p.label).toLowerCase().indexOf(q) >= 0; });
    var box = old || document.createElement('div'); box.id = 'nSug'; box.setAttribute('role', 'listbox'); box.setAttribute('aria-label', '알릴 사람');
    box.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;padding:10px;border-radius:14px;border:1px solid var(--u-hair2);background:var(--u-bg)';
    box.innerHTML = hit.length ? hit.map(function (p) { return '<button type="button" class="pill" role="option" data-nsug="' + esc(p.label) + '">@' + esc(p.label) + '</button>'; }).join('')
      : '<span class="sub" style="margin:0">' + (ppl.length ? '「' + esc(m[2]) + '」에 맞는 사람이 없습니다.' : (S.note.t.scope === 'proj' ? '이 계획을 함께 쓰는 사람이 없어 알릴 사람이 없습니다. 계획에 사람을 초대하면 @로 알릴 수 있습니다.' : '이 가계부를 함께 보는 사람이 없어 알릴 사람이 없습니다. 가족 · 모임 공간에 사람을 초대하면 @로 알릴 수 있습니다.')) + '</span>';
    box._inp = inp; if (!old) { var nb0 = inp.closest && inp.closest('.nbar'); if (nb0) nb0.insertAdjacentElement('beforebegin', box); else inp.insertAdjacentElement('afterend', box); }
  }
  /* 메신저 입력 줄: 글이 길어지면 칸이 늘고(4줄까지), 엔터는 보내기 · 쉬프트+엔터는 줄 바꿈 */
  document.addEventListener('input', function (e) { var t = e.target; if (t && t.id === 'nNew' && t.closest('.nbar')) { t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 120) + 'px'; } });
  document.addEventListener('keydown', function (e) { var t = e.target; if (!t || t.id !== 'nNew' || !t.closest('.nbar') || e.key !== 'Enter' || e.shiftKey || e.isComposing || e.keyCode === 229) return; e.preventDefault(); var sb0 = t.closest('.nbar').querySelector('[data-nsend]'); if (sb0) sb0.click(); });
  document.addEventListener('input', function (e) { var t = e.target; if (t && (t.id === 'nNew' || (t.hasAttribute && t.hasAttribute('data-nreply')))) noteAtBox(t); });
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-nsug]'), box = document.getElementById('nSug');
    if (!b) { if (box && !(e.target.closest && e.target.closest('#nNew,[data-nreply],#nSug'))) box.remove(); return; }
    var inp = box && box._inp; if (!inp) return; var lb = b.getAttribute('data-nsug'), pos = inp.selectionStart == null ? inp.value.length : inp.selectionStart, before = inp.value.slice(0, pos).replace(/@([^\s@]*)$/, '@' + lb + ' ');
    inp.value = before + inp.value.slice(pos); box.remove();
    var ch = document.querySelector('[data-nmen]') && Array.prototype.filter.call(document.querySelectorAll('[data-nmen]'), function (c) { return c.textContent === '@' + lb; })[0]; if (ch) { ch.setAttribute('aria-pressed', 'true'); ch.classList.add('on'); }
    try { inp.focus(); inp.setSelectionRange(before.length, before.length); } catch (x) {}
  });
  async function noteSend(btn) {
    if (S.busy || !S.note) return; var t = S.note.t, pid = btn.getAttribute('data-nsend'), isNew = pid === 'new';
    var inp = $('nNew') && btn.closest && btn.closest('.nbar') ? $('nNew') : isNew ? $('nNew') : document.querySelector('[data-nreply="' + pid + '"]'), txt = String(inp && inp.value || '').trim();
    if (!txt) { toast('내용을 입력하시길 바랍니다'); return; }
    var men = (S.note.ppl || []).filter(function (p) { return txt.indexOf('@' + p.label) >= 0; }).map(function (p) { return p.id; });
    S.busy = true; btn.disabled = true;
    var r = await sb.rpc('ds_note_add', { p_scope: t.scope, p_owner: t.owner, p_profile: t.profile, p_record: t.rec, p_parent: isNew ? null : pid, p_body: txt, p_mentions: men, p_href: nHref(t) });
    S.busy = false; btn.disabled = false;
    if (r.error) { toast(/too_many/.test(r.error.message || '') ? '이 기록에는 더 남길 수 없습니다' : '남기지 못했습니다'); return; }
    toast(men.length ? men.length + '명에게 알림을 보냈습니다' : '남겼습니다'); await noteCounts(true); sheetNote(t.scope + '|' + (t.owner || '') + '|' + (t.profile || '') + '|' + t.rec); render();
  }
  async function noteResolve(btn) {
    if (S.busy || !S.note) return; var t = S.note.t; S.busy = true; btn.disabled = true;
    var r = await sb.rpc('ds_note_resolve', { p_id: btn.getAttribute('data-nres'), p_done: btn.getAttribute('data-ndone') === '1', p_href: nHref(t) });
    S.busy = false; if (r.error) { btn.disabled = false; toast('바꾸지 못했습니다'); return; }
    toast(btn.getAttribute('data-ndone') === '1' ? '해결로 표시했습니다' : '다시 열었습니다'); await noteCounts(true); sheetNote(t.scope + '|' + (t.owner || '') + '|' + (t.profile || '') + '|' + t.rec); render();
  }
  async function noteDel(btn) {
    if (!btn.getAttribute('data-sure')) { btn.setAttribute('data-sure', '1'); btn.textContent = '한 번 더 누르면 삭제'; return; }
    if (S.busy || !S.note) return; var t = S.note.t; S.busy = true;
    var r = await sb.rpc('ds_note_delete', { p_id: btn.getAttribute('data-ndel') }); S.busy = false;
    if (r.error) { toast('삭제하지 못했습니다'); return; } await noteCounts(true); sheetNote(t.scope + '|' + (t.owner || '') + '|' + (t.profile || '') + '|' + t.rec); render();
  }
  /* 장보기 · 할 일 목록(2026-11-27 대표 지시 「가족 공동 장보기 · 할 일 목록」): 계획 하나를 「목록」으로 씁니다.
     계획 줄 가운데 숨은 표식 줄(type 'note', note 'list:shop' | 'list:todo') 하나로 구분합니다 — 새 표 · 새 서버 함수 없음, 함께 쓰는 사람 · 권한 · 말풍선은 계획 그대로 */
  function listKind(pid) { var m = (X.items || []).filter(function (i) { return i.proj_id === pid && i.type === 'note' && /^list:(shop|todo)$/.test(i.note || ''); })[0]; return m ? m.note.slice(5) : ''; }
  function planTile(p) {
    var lk0 = listKind(p.id);
    if (lk0) { var li = planItems(p.id).filter(function (i) { return i.type === 'task'; }), ln = li.filter(function (i) { return !i.done; }).length;
      return '<button type="button" class="tile" data-plan="' + p.id + '">' + ring(PCT(li.length - ln, li.length), 48, 'var(--s-plan)', (lk0 === 'shop' ? '장보기 ' : '할 일 ') + '남은 ' + ln + '개') + '<span style="display:flex;flex-direction:column;min-width:0"><b style="font-size:14.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(p.title) + '</b><span class="sub">' + (lk0 === 'shop' ? '살 것 ' : '남은 일 ') + ln + '개</span></span></button>'; }
    var sp = planSpent(p.id), its = planItems(p.id).filter(function (i) { return i.type === 'task'; }), dn = its.filter(function (i) { return i.done; }).length, dd = p.due_on ? dayDiff(p.due_on) : null;
    var pc = p.budget ? PCT(sp, +p.budget) : PCT(dn, its.length);
    return '<button type="button" class="tile" data-plan="' + p.id + '"' + (evPlan(p) ? ' data-ev="1"' : '') + '>' + ring(pc, 48, 'var(--s-plan)', p.budget ? '예산 ' + pc + '퍼센트 사용' : '할 일 ' + pc + '퍼센트') + '<span style="display:flex;flex-direction:column;min-width:0"><b style="font-size:14.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(p.title) + '</b><span class="sub">' + (dd != null ? (dd >= 0 ? 'D-' + dd : '경과') + ' · ' : '') + (p.budget ? '예산 ' + pc + '%' : '할 일 ' + dn + '/' + its.length) + '</span></span></button>';
  }

  /* ---------- 계획 함께하기(2026-11-20 대표 지시 「계획 함께 관리 · 계획 말풍선 구현」 — 서버 함수는 sql/1181 · 1183 그대로) ---------- */
  function finvBox() {
    var L = X.finv || []; if (!L.length) return '';
    return '<div class="card hl" style="gap:10px" data-ds-new="2026-11-20"><b style="font-size:15px">' + (L.every(function (x) { return x.kind === 'store'; }) ? '사업 공간 초대' : L.some(function (x) { return x.kind === 'store'; }) ? '공간 초대' : '공간 초대') + '</b>' + L.map(function (x) {
      return '<div style="display:flex;flex-direction:column;gap:6px"><span><b>' + esc(x.name || (x.kind === 'store' ? '사업 공간' : '함께 쓰는 공간')) + '</b>' + (x.kind === 'store' ? ' <span class="chip" style="background:var(--s-store-soft);color:var(--s-store)">사업</span>' : '') + '</span><span class="sub">' + esc(x.from || '구성원') + ' 님이 초대했습니다' + (x.at ? ' · ' + esc(String(x.at).slice(0, 10).replace(/-/g, '.')) : '') + '</span>'
        + '<div class="grid2"><button type="button" class="btn ghost" data-finv="' + esc(x.id) + '" data-ok="0">거절</button><button type="button" class="btn" style="background:var(--s-fam);color:var(--u-on)" data-finv="' + esc(x.id) + '" data-ok="1">수락</button></div></div>';
    }).join('') + '<span class="sub">수락하면 그 공간의 가계부를 함께 씁니다. 내 가계부는 「내 가계부에서 공유」로 고른 건만 올라갑니다.</span></div>';
  }
  async function finvAnswer(id, ok) {
    if (S.busy) return; S.busy = true;
    var r = await sb.rpc('biz_family_invite_answer', { p_id: id, p_yes: ok }); S.busy = false;
    if (r.error) { toast(/NOT_FOUND/.test(r.error.message || '') ? '이미 처리했거나 기간이 지난 초대입니다' : '처리하지 못했습니다. 잠시 뒤 다시 해 주시길 바랍니다'); X.finv = (X.finv || []).filter(function (x) { return x.id !== id; }); return render(); }
    X.finv = (X.finv || []).filter(function (x) { return x.id !== id; });
    if (!ok) { render(); return toast('초대를 거절했습니다'); }
    await load(['biz']); var pid = r.data && r.data.profile, sp = pid ? spaces().filter(function (x) { return ledOf(x) === pid; })[0] : null;
    toast('공간에 참여했습니다'); if (sp) return setSpace(sp.kind, sp.id); render();
  }
  function pinvBox() {
    var L = X.pinv || []; if (!L.length) return '';
    return '<div class="card hl" style="gap:10px" data-ds-new="2026-11-20"><b style="font-size:15px">참여 요청된 계획</b>' + L.map(function (x) {
      return '<div style="display:flex;flex-direction:column;gap:6px"><span><b>' + esc(x.title) + '</b></span><span class="sub">' + esc(x.from) + ' 님이 초대했습니다 · ' + (x.role === 'view' ? '보기만' : '함께 수정') + (x.due_on ? ' · ' + esc(x.due_on) : '') + '</span>'
        + '<div class="grid2"><button type="button" class="btn ghost" data-pinv="' + esc(x.id) + '" data-ok="0">거절</button><button type="button" class="btn" style="background:var(--s-plan);color:var(--u-on)" data-pinv="' + esc(x.id) + '" data-ok="1">참여</button></div></div>';
    }).join('') + '<span class="sub">참여하면 그 계획의 할 일 · 지출 · 댓글을 함께 봅니다. 언제든 나갈 수 있습니다.</span></div>';
  }
  async function pinvAnswer(id, ok) {
    if (S.busy) return; S.busy = true;
    var r = await sb.rpc('ds_proj_invite_answer', { p_id: id, p_accept: ok }); S.busy = false;
    if (r.error) { toast('처리하지 못했습니다. 잠시 뒤 다시 해 주시길 바랍니다'); return; }
    X.pinv = (X.pinv || []).filter(function (x) { return x.id !== id; });
    await load(['proj']); NOTE.proj = null; noteCounts(true);
    if (ok && r.data && r.data.proj_id && X.proj.some(function (x) { return x.id === r.data.proj_id; })) { S.plan = r.data.proj_id; go('plan'); toast('계획에 참여했습니다'); }
    else { render(); toast(ok ? '계획에 참여했습니다' : '거절했습니다'); }
  }
  function pmemLoad(pid, force) {
    S.PMEM = S.PMEM || {};
    if (S.PMEM[pid] && !force) return;
    S.PMEM[pid] = S.PMEM[pid] || { wait: 1 };
    sb.rpc('ds_proj_members_list', { p_proj: pid }).then(function (r) { S.PMEM[pid] = r.error || !r.data ? { err: 1 } : r.data; render(); if (pplOpen(pid)) sheetPlanPeople(pid); }, function () { S.PMEM[pid] = { err: 1 }; });
  }
  function pmemBox(p) {
    pmemLoad(p.id); var M = S.PMEM[p.id];
    if (!M || M.err) return '';
    if (M.wait) return '<div class="card"><b style="font-size:15px">참여자</b>' + (window.DS_LOADER ? DS_LOADER.lines(3) : '<span class="sub">불러오는 중입니다</span>') + '</div>';
    var own = M.me === 'owner', L = (M.members || []), mine = L.filter(function (m) { return m.self; })[0];
    var chip = function (name, sub) { return '<span class="chip" style="display:inline-flex;flex-direction:column;align-items:flex-start;gap:0;padding:8px 12px;background:var(--s-plan-soft);color:var(--u-ink)"><b style="font-size:14px">' + esc(name) + '</b><span class="sub" style="font-size:12px">' + sub + '</span></span>'; };
    return '<div class="card" style="gap:10px" data-ds-new="2026-11-20"><div class="row"><b style="font-size:15px">참여자</b>' + (own ? '<button type="button" class="lnk" data-ppeople="' + p.id + '">+ 참여자 추가</button>' : '') + '</div>'
      + '<div style="display:flex;flex-wrap:wrap;gap:8px">' + chip(M.owner + (own ? ' (나)' : ''), '만든 사람')
      + L.map(function (m) { return chip(m.name + (m.self ? ' (나)' : ''), m.status === 'pending' ? '답을 기다리는 중' : m.role === 'view' ? '보기만' : '함께 수정'); }).join('') + '</div>'
      + (L.length ? '<span class="sub">참여자는 이 계획의 할 일 · 지출 · 댓글을 함께 봅니다.</span>' : (own ? '<span class="sub">가족 · 모임처럼 함께 준비하는 사람을 부르면 할 일과 지출을 같이 챙길 수 있습니다.</span>' : ''))
      + (!own && mine ? '<button type="button" class="lnk" data-pleave="' + esc(mine.id) + '" style="align-self:flex-start;color:var(--u-mid)">이 계획에서 나가기</button>' : '') + '</div>';
  }
  function pplOpen(pid) { var w = $('sheetWrap'); return S.ppl === pid && w && !w.hidden && !!$('pplS'); }
  function sheetPlanPeople(pid) {
    S.ppl = pid; var M = (S.PMEM || {})[pid] || {}, L = M.members || [], inP = {};
    L.forEach(function (m) { if (m.uid) inP[m.uid] = 1; });
    if (!S.LINK) { S.LINK = []; sb.rpc('ds_link_list').then(function (r) { S.LINK = ((r && !r.error && r.data) || []).filter(function (x) { return x.status === 'accepted' && x.other_id; }).map(function (x) { return { id: x.other_id, name: x.name || '연결된 계정' }; }); if (pplOpen(pid)) sheetPlanPeople(pid); }, function () {}); }
    var cand = (S.LINK || []).filter(function (x) { return !inP[x.id]; }), own = M.me === 'owner';
    /* 2026-11-26 대표 「누가 연결된 거고 안 된 건지 모르겠다 — 직관적이지 않다」: 두 묶음을 「참여 중」 · 「아직 참여 안 함」으로 나누고,
       사람마다 동그라미 · 이름 · 상태 딱지(공통 DS_PEOPLE.row). 권한은 지금 값이 켜진 두 칸 단추로, 추가는 「+ 추가」 하나 → 누르면 권한 고르기 */
    var seg = function (m) { return '<span class="ppl-seg" role="group" aria-label="권한">' + [['view', '보기만'], ['edit', '함께 수정']].map(function (r) { var on = (m.role === 'view' ? 'view' : 'edit') === r[0]; return '<button type="button" class="pill' + (on ? ' on' : '') + '"' + (on ? ' aria-pressed="true" disabled' : ' data-prole="' + esc(m.id) + '" data-v="' + r[0] + '"') + '>' + r[1] + '</button>'; }).join('') + '</span>'; };
    var pr = function (o) { var r = o.right; o.right = ''; return '<div class="ppl-r">' + (window.DS_PEOPLE ? DS_PEOPLE.row(o) : '<div class="row"><b>' + esc(o.name) + '</b></div>') + (r ? '<div class="ppl-act">' + r + '</div>' : '') + '</div>'; };   /* 단추는 이름 아래 줄로(좁은 화면에서 이름이 세로로 깨지지 않게) */
    var inRows = (M.owner ? [pr({ name: M.owner, me: own, tag: '만든 사람', tone: 'acc' })] : []).concat(L.map(function (m) {
      var wait = m.status === 'pending';
      return pr({ name: m.name, me: !!m.self, tag: wait ? '답 기다리는 중' : '참여 중', tone: wait ? 'mid' : 'ok', sub: wait ? '' : (m.role === 'view' ? '보기만 합니다' : '할 일 · 지출을 함께 고칩니다'),
        right: own ? '<span style="display:flex;flex-wrap:wrap;gap:6px;justify-content:flex-end">' + (wait ? '' : seg(m)) + '<button type="button" class="pill" data-pout="' + esc(m.id) + '">' + (wait ? '초대 취소' : '빼기') + '</button></span>' : '' }); }));
    openSheet('<span class="grip"></span><div class="sh-h"><b>함께할 사람</b>' + XB + '</div>'
      + '<div class="card" id="pplS" style="gap:2px"><div class="row"><b style="font-size:15px">참여 중</b><span class="sub">' + inRows.length + '명</span></div>' + inRows.join('') + '</div>'
      + (own ? '<div class="card" style="gap:2px"><div class="row"><b style="font-size:15px">아직 참여 안 함</b><span class="sub">연결된 계정 ' + cand.length + '명</span></div>'
        + (!(S.LINK || []).length ? '<span class="sub">서로 연결한 계정이 아직 없습니다. <a href="/account.html#share" style="color:inherit;text-decoration:underline">내 계정 › 함께 쓰기</a>에서 먼저 연결하시길 바랍니다.</span>'
          : cand.length ? cand.map(function (x) { return pr({ name: x.name, tag: '참여 안 함', tone: 'mid', right: '<span class="ppl-add" style="display:flex;gap:6px"><button type="button" class="pill" data-paddask="' + esc(x.id) + '" style="font-weight:700">+ 추가</button></span>' }); }).join('')
          : '<span class="sub">연결된 계정은 모두 이 계획에 함께하고 있습니다.</span>') + '</div>' : ''));
  }
  async function pmemRun(q, okMsg, pid) {
    if (S.busy) return; S.busy = true; var r = await q; S.busy = false;
    if (r.error) { var m = String(r.error.message || ''); toast(/MEMBER_LIMIT/.test(m) ? '계획마다 10명까지 함께할 수 있습니다' : /RATE_LIMIT/.test(m) ? '오늘은 더 부를 수 없습니다. 내일 다시 해 주시길 바랍니다' : /INVALID_EMAIL/.test(m) ? '메일 주소를 다시 확인해 주시길 바랍니다' : /SELF/.test(m) ? '본인은 초대할 수 없습니다' : '처리하지 못했습니다'); return false; }
    toast(okMsg); if (pid) pmemLoad(pid, true); NOTE.proj = null; noteCounts(true); return true;
  }
  function plansBlock(sp) {
    var ps = plansOf(sp);
    if (OFF.plan && !ps.length) return pinvBox();   /* 새 계획 감춤(2026-11-28) — 계획 · 목록이 있는 회원만 이 칸이 보임, 장보기 목록은 「전체 기능 보기」에서 */
    return pinvBox() + '<div class="plansb" data-fold-label="계획" style="display:flex;flex-direction:column;gap:10px"><div class="row" style="margin-top:2px"><b style="font-size:15px">계획</b><span style="display:flex;gap:4px"><button type="button" class="lnk" data-newplan="shop" data-ds-new="2026-11-27">장보기 · 할 일</button>' + (OFF.plan ? '' : '<button type="button" class="lnk" data-newplan="1">새 계획</button>') + '</span></div>'
      + (ps.length ? '<div class="grid2">' + ps.slice(0, 6).map(planTile).join('') + '</div>' : '<span class="sub">이 공간의 계획이 없습니다.' + (OFF.plan ? '' : ' 「새 계획」으로 만들 수 있습니다.') + '</span>') + '</div>';
  }
  function giveTile() {
    var n = X.env.filter(function (r) { return r.event_date >= TODAY; }).length, b = giveBalance();
    return '<button type="button" class="tile" data-give="1"><span class="ic" style="background:var(--s-give-soft);color:var(--s-give)">' + X.env.length + '건</span><span style="display:flex;flex-direction:column"><b style="font-size:14.5px">주고받은 돈</b><span class="sub">' + (b.owe ? '갚을 금액 ' + W(b.owe) : b.get ? '받을 금액 ' + W(b.get) : n ? '다가오는 일 ' + n + '건' : '경조사 · 빌린 돈 등') + '</span></span></button>';
  }

  /* ---------- 화면 ---------- */
  function vAll() {
    /* 공간마다 따로 쓰는 가계부(2026-11-20): 나 + 가족 공간 가계부들의 지출 + 사업 공간 가계부들의 비용. 공유해 올린 내 기록은 「나」와 공간에 같이 있으므로 공간 쪽에서 빼고 셉니다(중복 제외) */
    var pc = function (p) { if (p.id === X.pid) return isFamP(p) ? X.biz.reduce(function (t, e) { var c = X.cats.filter(function (x) { return x.id === e.category_id; })[0]; return t + (inYM(e.entry_date) && c && c.kind !== 'revenue' && !(e.source_ref && e.created_by === UID) ? +e.amount || 0 : 0); }, 0) : bizCost(); return X.bizCostBy[p.id] || 0; };
    var me = mySpend(), fo = 0, st = 0; X.profiles.forEach(function (p) { if (isFamP(p)) fo += pc(p); else st += pc(p); });
    spaces().forEach(function (x) { if (x.kind === 'fam') fo += fixedSum(YM, x.id); else if (x.kind === 'store') st += fixedSum(YM, x.id); });   /* 공간으로 옮긴 고정비 */
    if (SLIM) st = 0;   /* 사업 공간은 화면에서 뺌(가계부 정리) */
    var tot = me + fo + st;
    /* 공간마다 한 장(공간이 여럿이면 그만큼 — 2026-11-19) */
    var rows = spaces().filter(function (sp) { return !SLIM || sp.kind !== 'store'; }).map(function (sp) { var v = spSpend(sp);
      return [sp.kind, v, sp.kind === 'me' ? '내 가계부 ' + X.book.filter(function (r) { return inYM(r.date); }).length + '줄' + (fixedSum() ? ' · 고정비 ' + W(fixedSum()) + ' 포함' : '')
        : sp.kind === 'fam' ? (sp.led ? '이 공간 가계부의 이번 달 지출' : '아직 이 공간 가계부를 만들지 않았습니다')
        : (sp.biz || X.pid) ? ((sp.biz && sp.biz !== X.pid) ? '사업 비용' : '매출 ' + W(bizRev()) + ' · 사업 비용') : '연결된 사업장이 없습니다', sp]; });
    var mx = Math.max.apply(null, rows.map(function (r) { return r[1]; }).concat([1]));
    /* 2026-11-25 대표 「파이 그래프를 누르면 상세가 뜨게 — 겹치는 내용」: 공간별 예산 카드는 그래프를 누르면 창으로(대시보드에서는 뺌) */
    window.__allbHtml = function () { return allbHtml(rows, mx); };
    /* 2026-11-29 대표 「이 디자인도 저 디자인이랑 통일」: 「나」의 이번 달 지출 카드와 같은 모양 — 큰 숫자 · 나눔 막대 · 아래 칸(나 · 가족 · 예산) */
    var fgN = famGroupName() === '가족' ? '가족' : famGroupName();
    var aParts = [['나', me, 'var(--s-me)'], [fgN, fo, 'var(--s-fam)']].concat(SLIM ? [] : [['사업', st, 'var(--s-store)']]).filter(function (x) { return x[1] > 0; });
    var aCells = [['나', W(me), ' data-sp="me"']].concat(spaces().some(function (y) { return y.kind === 'fam'; }) ? [[fgN, W(fo), ' data-sp="fam"']] : []).concat([['예산', '보기 ›', ' data-allbud="1"']]);
    return heroCard({ label: mLabel(YM) + ' 전체 지출', total: tot, sub: '나 · ' + famGroupName() + (SLIM ? '' : ' · 사업') + ' 합계 (중복 제외)', parts: aParts, cells: aCells, open: ' data-allbud="1"', aria: '공간별 이번 달 · 예산 보기' })
      + (fo || st ? '' : '<span class="sub">가족 · 모임' + (SLIM ? '' : ' · 사업') + ' 공간에 「내 가계부에서 공유」한 기록은 「나」에 들어 있어 두 번 세지 않습니다.</span>')
      + upcoming() + errNote(['book', 'shared', 'biz', 'env', 'proj', 'cal']);
  }
  function allbHtml(rows, mx) {
    return '<div class="allb" style="display:flex;flex-direction:column;gap:0">'
      + rows.map(function (r, i) { var c = SP[r[0]], sp = r[3], bd = X.bud[sp.id] || 0, pc = bd ? Math.round(r[1] / bd * 100) : 0, over = bd && r[1] > bd, lk = lookOf(r[0], sp.id);
        return '<div class="allb-r"' + (i ? ' style="border-top:1px solid var(--u-hair)"' : '') + '>'
          + '<button type="button" class="allb-go" data-sp="' + r[0] + '" data-spid="' + esc(sp.id) + '" aria-label="' + esc(sp.name) + ' 공간 열기">'
          + ((lk.photo || lk.icon) ? avatar(r[0], 28, sp.id) : '<span class="spm" style="background:' + c.s + ';color:' + c.c + '">' + spAbbr(r[0]) + '</span>')
          + '<span class="allb-n">' + esc(sp.name) + '</span><b class="allb-v">' + W(r[1]) + '</b></button>'
          + '<div class="bar"' + (bd ? ' role="img" aria-label="예산의 ' + pc + '퍼센트 사용"' : '') + '><i style="width:' + (bd ? Math.min(100, pc) : PCT(r[1], mx)) + '%;background:' + (over ? 'var(--u-err)' : c.c) + ';animation-delay:' + (i * 0.1) + 's"></i></div>'
          + '<div class="allb-s"><span class="' + (over ? 'neg' : 'sub') + '">' + (bd ? pc + '% 사용 · ' + (over ? W(r[1] - bd) + ' 초과' : W(bd - r[1]) + ' 남음') : '예산 없음') + '</span>'
          + '<button type="button" class="lnk" data-spbud="' + esc(sp.id) + '">' + (bd ? '예산 수정' : '+ 예산') + '</button></div></div>'; }).join('') + '</div>';
  }
  /* 전체 공간의 최근 내 기록 — 기존 가계부 목록·수정 동작(entryRow)을 그대로 씁니다. */
  function allRecentCard() {
    var recent = recentSort(X.book, 'date', 4);
    if (!recent.length) return '';
    return '<div class="card all-recent" data-no-fold><div class="row"><b style="font-size:16px">최근 기록</b><button type="button" class="lnk" data-mgo="book">더 보기 ›</button></div>'
      + recent.map(function (r) { return entryRow(r); }).join('') + '</div>';
  }
  /* 이번 달 육아비(2026-11-20 대표 지시 「가계부 · 캘린더 · 계획이 서로 이어져야」): 분류 「육아」 지출이 있는 달에만 보입니다. 누르면 태아 · 영유아 화면으로 */
  function babyCard(v) {
    if (!v) return '';
    var pm = (function () { var d = new Date(YM + '-15T12:00:00'); d.setMonth(d.getMonth() - 1); var k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); return X.book.reduce(function (s, r) { return s + (r.kind === 'expense' && r.category === 'baby' && String(r.date || '').slice(0, 7) === k ? +r.amount || 0 : 0); }, 0); })();
    return '<a class="card link" href="/baby/" data-care-direct="1" data-ds-new="2026-11-20" style="text-decoration:none;color:inherit;flex-direction:row;align-items:center;gap:12px"><i class="dot" style="background:var(--u-acc)"></i><span style="flex:1;display:flex;flex-direction:column"><span class="k">' + mLabel(YM) + ' 육아비</span><b style="font-size:20px">' + W(v) + '</b><span class="sub">' + (pm ? '지난달 ' + W(pm) : '분류 「육아」 지출의 합계입니다') + ' · 태아 · 영유아 기록 열기</span></span><span aria-hidden="true" style="color:var(--u-mid)">›</span></a>';
  }
  /* 대시보드 맨 위 「이번 달 쓴 돈」(2026-11-23 대표 「UI 개선안 ㄱㄱ」 — 공통 법칙 1: 핵심 숫자를 맨 위에, 설명 대신 막대 · 숫자)
     큰 숫자 + 지난달과 견줌 + 분류 막대 + 오늘 · 들어온 돈 · 남은 돈. 누르면 「내 지출 자세히」. 접지 않음(data-no-fold) */
  /* 이번 달 지출 카드 한 가지 모양(2026-11-29 대표 「통일」): 나 · 가족 · 전체가 같은 카드 — o.label · total · prev(지난달) · sub · parts([이름, 금액, 색]) · cells([이름, 값, 속성, 글자 class]) · open(카드 누름 속성) */
  function heroCard(o) {
    var df = (o.total || 0) - (o.prev || 0);
    var cmp = o.prev && o.total ? '<span class="hero-cmp ' + (df > 0 ? 'up' : 'dn') + '" aria-label="전월 대비 ' + W(Math.abs(df)) + (df > 0 ? ' 많이' : ' 적게') + ' 지출했습니다">'
      + '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="' + (df > 0 ? 'M12 19V5M6 11l6-6 6 6' : 'M12 5v14M6 13l6 6 6-6') + '"/></svg>전월 대비 ' + W(Math.abs(df)) + '</span>' : '';
    var cell = function (c) { var cls = ((c[3] || '') + (String(c[1]).length > 9 ? ' long' : '')).trim(); return '<button type="button" class="hero-c"' + (c[2] || '') + '><span>' + c[0] + '</span><b' + (cls ? ' class="' + cls + '"' : '') + ' title="' + c[1] + '">' + c[1] + '</b></button>'; };
    return '<div class="card hero" data-no-fold data-no-report data-fold-label="이번 달 지출"><button type="button" class="sdopen"' + (o.open || '') + ' aria-label="' + esc(o.aria || o.label) + '">'
      + '<div class="row"><span class="k">' + esc(o.label) + '</span>' + cmp + '</div><b class="big">' + W(o.total || 0) + '</b>' + WK(o.total || 0) + (o.sub ? '<span class="sub">' + esc(o.sub) + '</span>' : '')
      + (o.total ? stack(o.parts, o.total) + legend(o.parts.slice(0, 3)) : '<span class="sub">이번 달 지출 기록이 없습니다.</span>') + '</button>'
      + '<div class="hero-cs">' + o.cells.map(cell).join('') + '</div></div>';
  }
  function meHero() {
    var sp = mySpend(), inc = myIncome(), by = {};
    X.book.forEach(function (r) { if (r.kind === 'expense' && !NOSPEND[r.category] && inYM(r.date)) by[r.category] = (by[r.category] || 0) + +r.amount; });
    var fx = fixedLines(), fxs = fx.reduce(function (s, l) { return s + l.amount; }, 0); if (fxs) by.fixed = fxs;
    var ks = Object.keys(by).sort(function (a, b) { return by[b] - by[a]; }), parts = ks.slice(0, 4).map(function (k, i) { return [CATN[k] || k, by[k], CATC[i]]; });
    var rest = ks.slice(4).reduce(function (s, k) { return s + by[k]; }, 0); if (rest) parts.push(['기타', rest, CATC[4]]);
    var pd = new Date(YM + '-15T12:00:00'); pd.setMonth(pd.getMonth() - 1);
    var pym = pd.getFullYear() + '-' + String(pd.getMonth() + 1).padStart(2, '0'), prev = mySpend(pym), df = sp - prev;
    var cmp = prev && sp ? '<span class="hero-cmp ' + (df > 0 ? 'up' : 'dn') + '" aria-label="전월 대비 ' + W(Math.abs(df)) + (df > 0 ? ' 많이' : ' 적게') + ' 지출했습니다">'
      + '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="' + (df > 0 ? 'M12 19V5M6 11l6-6 6 6' : 'M12 5v14M6 13l6 6 6-6') + '"/></svg>전월 대비 ' + W(Math.abs(df)) + '</span>' : '';
    var cur = YM === TODAY.slice(0, 7), td = X.book.reduce(function (t, r) { return t + (r.kind === 'expense' && !NOSPEND[r.category] && r.date === TODAY ? +r.amount || 0 : 0); }, 0);
    var n = X.book.filter(function (r) { return inYM(r.date); }).length, left = inc - sp;
    var cell = function (k, v, cls, at) { cls = ((cls || '') + (String(v).length > 9 ? ' long' : '')).trim(); return '<button type="button" class="hero-c"' + (at || '') + '><span>' + k + '</span><b' + (cls ? ' class="' + cls + '"' : '') + ' title="' + v + '">' + v + '</b></button>'; };   /* 긴 금액(−₩2,091,182 등)은 글자를 줄여 잘리지 않게(2026-11-26 실제 기록 점검) */
    return '<div class="card hero" data-no-fold data-no-report data-ds-new="2026-11-23" data-fold-label="이번 달 지출"><button type="button" class="sdopen" data-sd="me" aria-label="' + mLabel(YM) + ' 지출 자세히 보기">'
      + '<div class="row"><span class="k">' + mLabel(YM) + ' 지출</span>' + cmp + '</div><b class="big">' + W(sp) + '</b>' + WK(sp)
      + (sp ? stack(parts, sp) + legend(parts.slice(0, 3)) : '<span class="sub">이번 달 지출 기록이 없습니다.</span>') + '</button>'
      + '<div class="hero-cs">' + (cur ? cell('오늘', W(td), '', ' data-mgo="book"') : cell('기록', n + '줄', '', ' data-mgo="book"'))
      + cell('수입', W(inc), 'pos', ' data-mgo="book"') + cell('남은 돈', W(left), left < 0 ? 'neg' : '', ' data-mgo="book"') + '</div></div>';
  }
  /* 가계부를 이미 쓰는 회원인지(기록 10건 이상 · 자산 · 고정비 · 사업 공간) — 이 기기에 남겨 다른 화면의 서비스 바꾸기 창이 가계부 줄을 그대로 보이게(DS_WHO.salimUsed) */
  function salimMark() {
    try { if (!window.DS_WHO) return true; if (DS_WHO.salimUsed()) return true;
      var n = X.book.filter(function (r) { return r && (r.kind === 'expense' || r.kind === 'income'); }).length;
      if (n >= 10 || (X.assets || []).length > 0 || bizOn()) { DS_WHO.salimUsed(true); return true; } } catch (e) {}
    return false;
  }
  /* 「이번 달 지출 · 대상별」 카드(2026-11-28): 대상마다 막대 · 금액, 누르면 그 대상의 이번 달 지출 목록 */
  function whoCard() {
    var s; try { s = DS_WHO.publish(X.book); } catch (e) { return ''; }
    var tot = Object.keys(s.by).reduce(function (t, k) { return t + s.by[k]; }, 0) + s.un;
    return '<div class="card" data-ds-new="2026-11-28" data-fold-label="지출" data-no-fold style="gap:10px"><div class="row"><b style="font-size:15px">' + mLabel(YM) + ' 지출</b><span class="sub">대상별</span></div>'
      + (tot ? '<b style="font-size:24px;letter-spacing:-.02em">' + W(tot) + '</b>' + DS_WHO.bars(s)
        : '<span class="sub">지출을 기록할 때 「누구를 위한 지출」을 고르면 반려동물 · 아이별로 모입니다.</span><button type="button" class="pill" data-form="book:expense" style="align-self:flex-start">＋ 지출 기록</button>') + '</div>';
  }
  /* 대상의 이번 달 지출 목록(줄을 누르면 수정 창 — 대상도 그 창에서 바꿈) */
  function whoSheet(k) {
    if (!window.DS_WHO) return; k = k || '';
    var L = DS_WHO.rows(X.book, k).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; }), sum = L.reduce(function (t, r) { return t + (+r.amount || 0); }, 0);
    var nm = k ? (DS_WHO.nameOf(k) || '돌봄 대상') : '대상을 고르지 않은 돌봄 지출';
    openSheet('<span class="grip"></span><div class="sh-h"><b>' + esc(nm) + ' · ' + mLabel(TODAY.slice(0, 7)) + '</b>' + XB + '</div>'
      + '<b style="font-size:24px;letter-spacing:-.02em">' + W(sum) + '</b><span class="sub">' + (k ? L.length + '건 · 줄을 누르면 고치거나 대상을 바꿀 수 있습니다.' : '반려동물 · 육아 · 의료·건강 분류에서 대상을 고르지 않은 지출입니다. 줄을 눌러 대상을 고를 수 있습니다.') + '</span>'
      + (L.length ? '<div class="list">' + L.map(function (r) { return entryRow(r); }).join('') + '</div>' : '<span class="sub">이번 달 기록이 없습니다.</span>')
      + (k ? '<button type="button" class="btn" data-whoadd="' + esc(k) + '">＋ ' + esc(nm) + ' 지출 기록</button>' : ''));
  }
  function vMe() {
    var sp = mySpend(), inc = myIncome(), by = {};
    X.book.forEach(function (r) { if (r.kind === 'expense' && !NOSPEND[r.category] && inYM(r.date)) by[r.category] = (by[r.category] || 0) + +r.amount; });
    var fx = fixedLines(), fxs = fx.reduce(function (s, l) { return s + l.amount; }, 0); if (fxs) by.fixed = fxs;
    var ks = Object.keys(by).sort(function (a, b) { return by[b] - by[a]; }), parts = ks.slice(0, 4).map(function (k, i) { return [CATN[k] || k, by[k], CATC[i]]; });
    var rest = ks.slice(4).reduce(function (s, k) { return s + by[k]; }, 0); if (rest) parts.push(['기타', rest, CATC[4]]);
    var recent = recentSort(X.book, 'date', 5);
    /* 「이번 달 쓴 돈」은 대시보드 맨 위 큰 숫자 카드(meHero, 2026-11-23)로 옮겼습니다 */
    /* 돌봄 중심 가계부(2026-11-28 대표 결정 — /datasmith-who.js): 대상별 지출을 맨 위에. 가계부를 아직 많이 쓰지 않는 회원은 고정비 · 최근 기록 · 계획(장보기)을 먼저,
       할부 · 자산은 아래로(기능은 그대로 — 보이는 순서만). 12월 16일부터 모두, 그 전에는 시험 계정만 */
    var WO = !!(window.DS_WHO && DS_WHO.open());
    if (WO && !salimMark()) return whoCard() + dupSameCard() + upcoming('me') + fixedCard(fx, fxs)
      + (recent.length ? '<div class="card" style="gap:4px"><b style="font-size:15px">최근 기록</b>' + recentChips() + recent.map(function (r) { return entryRow(r); }).join('') + '</div>' : '')
      + plansBlock('me') + '<div class="grid2">' + giveTile() + '</div>' + ipCard() + assetCard() + errNote(['book', 'proj']);
    return (WO ? whoCard() : '') + dupSameCard() + upcoming('me')   /* 「곧 나갈 돈」(다가오는 일 — 고정비 D-day)을 위로 */
      + fixedCard(fx, fxs) + (WO ? '' : babyCard(by.baby || 0)) + ipCard() + assetCard()
      + (recent.length ? '<div class="card" style="gap:4px"><b style="font-size:15px">최근 기록</b>' + recentChips() + recent.map(function (r) { return entryRow(r); }).join('') + '</div>' : '')
      + plansBlock('me') + '<div class="grid2">' + giveTile() + '</div>' + errNote(['book', 'proj']);
  }
  function fixedCard(fx, total) {
    var cnt = X.assets.filter(function (a) { return isFixed(a) && held(a); }).length;
    if (!cnt) return '<div class="card"><div class="row"><b style="font-size:15px">고정비</b><button type="button" class="lnk" data-newfixed="fixedcost">+ 고정비</button></div><span class="sub">통신비 · 관리비 · 구독 · 대출처럼 매달 나가는 금액을 등록하면, 이번 달 지출에 함께 들어갑니다.</span></div>';
    return '<div class="card" style="gap:6px"><div class="row"><b style="font-size:15px">' + mLabel(YM) + ' 고정비</b><b>' + W(total) + '</b></div>'
      + (fx.length ? fx.slice(0, 6).map(function (l) { return '<button type="button" class="row" data-efixed="' + esc(l.a.id) + '" aria-label="' + esc(l.name) + ' 자세히 보기" style="border-left:0;border-right:0;border-bottom:0;background:none;width:100%;text-align:left;cursor:pointer;color:inherit;font:inherit;border-top:1px solid var(--u-hair);padding-top:8px;padding-bottom:1px"><span class="fxd sm" style="color:' + (l.loan ? 'var(--s-fam)' : 'var(--s-me)') + ';border-color:' + (l.loan ? 'var(--s-fam)' : 'var(--s-me)') + '">' + (l.a.billingDay ? '<b>' + esc(l.a.billingDay) + '</b><small>일</small>' : '<small>' + (l.loan ? '대출' : '매달') + '</small>') + '</span><span style="display:flex;flex-direction:column;min-width:0;flex:1"><b style="font-size:14.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(l.name) + '</b><span class="sub">' + (l.loan ? '대출 · 월 상환액' : (l.a.billingDay ? '매달 ' + l.a.billingDay + '일' : '고정비')) + '</span></span><b style="font-size:14.5px;flex:none">' + W(l.amount) + '</b></button>'; }).join('') + (fx.length > 6 ? '<button type="button" class="lnk" data-mgo="fixed" style="align-self:flex-start">외 ' + (fx.length - 6) + '개 전체 보기 ›</button>' : '') : '<span class="sub">이번 달 금액을 입력한 고정비가 없습니다.</span>')
      + '<div class="row"><span class="sub">위 지출 합계에 들어 있습니다</span><button type="button" class="lnk" data-mgo="fixed">고정비 관리 ›</button></div></div>';
  }
  function assetCard() {
    if (OFF.asset) return '';
    var h = holdings(), rows = [['현금 · 예금', h.cash, 'var(--u-ok)'], ['투자', h.invest, 'var(--s-plan)'], ['물건 ' + h.things + '개 · 구매 가격', h.thingsCost, 'var(--s-me)']].filter(function (r) { return r[1] > 0; });
    if (!X.assets.length) return '<div class="card"><div class="row"><b style="font-size:15px">' + (SLIM ? '내 물건' : '내 자산') + '</b><button type="button" class="lnk" data-newasset="1">+ ' + (SLIM ? '물건' : '자산') + '</button></div><span class="sub">' + (SLIM ? '오래 쓰는 물건(유모차 · 가전 등)을 등록하면 여기에 모입니다.' : '통장 · 투자 · 보유 물건을 등록하면 여기에 모입니다.') + '</span></div>';
    var tot = rows.reduce(function (s, r) { return s + r[1]; }, 0);
    return '<div class="card" style="gap:8px"><div class="row"><b style="font-size:15px">' + (SLIM && !(h.cash || h.invest) ? '내 물건' : '내 자산') + '</b><button type="button" class="lnk" data-mgo="asset">' + (SLIM ? '물건' : '자산') + ' 관리 ›</button></div>'
      + (rows.length ? stack(rows, tot) + legend(rows) : '<span class="sub">금액을 입력한 자산이 없습니다.</span>')
      + (h.loans ? '<div class="row" style="font-size:14px"><span>갚을 대출</span><b class="neg">' + W(h.loans) + '</b></div>' : '')
      + '<span class="sub">물건은 구매 가격 기준입니다' + (SLIM ? '.' : '(감가상각은 빼지 않음).') + '</span></div>';
  }
  /* 가족 이번 달 지출 카드 — 「나」와 같은 자리(대시보드 맨 위) · 같은 모양(2026-11-29 대표 「나 기준으로 가족도 동일한 레이아웃 순서로」) */
  function famHero(sp) {
    sp = sp || curSpace(); if (!sp || sp.kind !== 'fam' || !sp.led || sp.led !== X.pid) return '';
    var cats = {}; X.cats.forEach(function (c) { cats[c.id] = c; });
    var mon = X.biz.filter(function (e) { return inYM(e.entry_date); }), out = 0, inn = 0, by = {};
    mon.forEach(function (e) { var c = cats[e.category_id]; if (!c) return; if (c.kind === 'revenue') inn += +e.amount || 0; else { out += +e.amount || 0; by[c.name] = (by[c.name] || 0) + (+e.amount || 0); } });
    var spFx = fixedSum(YM, sp.id); if (spFx) { out += spFx; by['고정비'] = (by['고정비'] || 0) + spFx; }
    var ks = Object.keys(by).sort(function (x, y) { return by[y] - by[x]; }), parts = ks.slice(0, 4).map(function (k, i) { return [k, by[k], CATC[i]]; }), rest = ks.slice(4).reduce(function (t, k) { return t + by[k]; }, 0); if (rest) parts.push(['기타', rest, CATC[4]]);
    var pdF = new Date(YM + '-15T12:00:00'); pdF.setMonth(pdF.getMonth() - 1); var pymF = pdF.getFullYear() + '-' + String(pdF.getMonth() + 1).padStart(2, '0');
    var prevF = X.biz.reduce(function (t, e) { var c = cats[e.category_id]; return t + (c && c.kind !== 'revenue' && inYM(e.entry_date, pymF) ? +e.amount || 0 : 0); }, 0) + fixedSum(pymF, sp.id);
    var WCF = ['#A8592F', '#8E97CF', '#3F4F86', '#8C4A5E', '#6B6358'];
    var tdF = X.biz.reduce(function (t, e) { var c = cats[e.category_id]; return t + (c && c.kind !== 'revenue' && e.entry_date === TODAY ? +e.amount || 0 : 0); }, 0), leftF = inn - out;
    if (!ledNoView()) try { var FC = JSON.parse(localStorage.getItem('ds.w.fam') || '{}') || {}; FC[sp.id] = { ym: YM, total: out, prev: prevF, parts: parts.slice(0, 4).map(function (p, i) { return [p[0], p[1], WCF[i]]; }), today: tdF, inc: inn }; localStorage.setItem('ds.w.fam', JSON.stringify(FC)); } catch (eW) {}   /* 위젯 「이번 달 지출 · 가족」(이 기기에만, 2026-11-29) */
        return heroCard({ label: mLabel(YM) + ' 지출', total: out, prev: prevF, parts: parts, open: ' data-fgo="1"', aria: (sp.name || '가족') + ' 기록 보기',
        cells: [[YM === TODAY.slice(0, 7) ? '오늘' : '기록', YM === TODAY.slice(0, 7) ? W(tdF) : mon.length + '줄', ' data-fgo="1"'], ['수입', W(inn), ' data-fgo="1"', 'pos'], ['남은 돈', W(leftF), ' data-fgo="1"', leftF < 0 ? 'neg' : '']] });
  }
  function vFam() {
    var sp = curSpace();
    if (!sp || sp.kind !== 'fam') return '';
    if (!sp.led) return famStartCard(sp) + plansBlock('fam') + upcoming('fam') + errNote(['biz', 'proj']);
    if (sp.led !== X.pid) return '<div class="card" style="padding:20px">' + (window.DS_LOADER ? DS_LOADER.lines(3) : '<span class="sub">불러오는 중입니다</span>') + '</div>';
    var prof = X.profiles.filter(function (p) { return p.id === X.pid; })[0] || {}, owner = prof.user_id === UID;
    var cats = {}; X.cats.forEach(function (c) { cats[c.id] = c; });
    var mon = X.biz.filter(function (e) { return inYM(e.entry_date); }), out = 0, inn = 0, by = {};
    mon.forEach(function (e) { var c = cats[e.category_id]; if (!c) return; if (c.kind === 'revenue') inn += +e.amount || 0; else { out += +e.amount || 0; by[c.name] = (by[c.name] || 0) + (+e.amount || 0); } });
    var spFx = fixedSum(YM, sp.id); if (spFx) { out += spFx; by['고정비'] = (by['고정비'] || 0) + spFx; }
    var ks = Object.keys(by).sort(function (x, y) { return by[y] - by[x]; }), parts = ks.slice(0, 4).map(function (k, i) { return [k, by[k], CATC[i]]; }), rest = ks.slice(4).reduce(function (t, k) { return t + by[k]; }, 0); if (rest) parts.push(['기타', rest, CATC[4]]);
    var mem = [{ uid: prof.user_id, n: prof.user_id === UID ? (ME.name || '나') : '만든 분' }].concat((X.bizMem || []).filter(function (m) { return m.user_id && m.user_id !== prof.user_id; }).map(function (m) { return { uid: m.user_id, n: m.display_name || '구성원' }; }));
    var who = function (uid) { if (uid === UID) return '나'; var m = mem.filter(function (x) { return x.uid === uid; })[0]; return m ? m.n : '구성원'; };
    var selOn = !!S.fselOn && !OFF.asset, recent = selOn ? recentSort(X.biz.filter(function (e) { var c = cats[e.category_id] || {}; return c.kind !== 'revenue'; }), 'entry_date', 40) : recentSort(X.biz, 'entry_date', 8);
    return '<div class="grid2"><button type="button" class="btn ghost" data-famshare="1" data-ds-new="2026-11-20">내 가계부에서 공유</button><button type="button" class="btn" data-famrec="expense" style="background:var(--s-fam);color:var(--u-on)">+ 이 공간 지출</button></div>'
      + poolCard(sp) + moveAllCard() + dupCard() + dupSameCard()
      + '<div class="card" style="gap:4px"><div class="row"><b style="font-size:15px">최근 기록</b><span style="display:flex;gap:12px">' + (OFF.asset ? '' : '<button type="button" class="lnk" data-fsel="toggle" data-ds-new="2026-11-22">' + (selOn ? '선택 완료' : '자산으로 등록') + '</button>') + (selOn ? '' : '<button type="button" class="lnk" data-famrec="revenue">+ 수입</button>') + '</span></div>' + (selOn ? '<span class="sub">' + esc(sp.name) + '의 물건으로 넘길 지출을 여러 개 고를 수 있습니다. 기록은 그대로 두고 물건만 새로 남깁니다.</span>' : recentChips())
      + (recent.length ? recent.map(function (e) { var c = cats[e.category_id] || {}, inc = c.kind === 'revenue', sh = e.source_ref ? (e.created_by === UID ? '내 가계부에서 공유' : who(e.created_by) + ' 님 가계부에서 공유') : who(e.created_by) + ' 기록';
          if (selOn) { var dn = famThingDone(e), on0 = !!(S.fsel || {})[e.id];
            return '<button type="button" class="li" data-fsel="' + esc(e.id) + '" aria-pressed="' + on0 + '"' + (dn ? ' disabled' : '') + ' style="border:0;background:none;width:100%;text-align:left;cursor:pointer;color:inherit;font:inherit;display:flex;align-items:center;gap:12px;padding:10px 0;border-top:1px solid var(--u-hair)' + (dn ? ';opacity:.5' : '') + '"><span aria-hidden="true" style="flex:none;width:24px;height:24px;border-radius:8px;display:grid;place-items:center;' + (on0 ? 'background:var(--u-ink);color:var(--u-on)' : 'border:2px solid var(--u-hair2)') + '">' + (on0 ? '✓' : '') + '</span><span style="flex:1;min-width:0;display:flex;flex-direction:column"><b style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(e.memo || c.name || '기록') + '</b><span class="sub">' + dLabel(e.entry_date) + ' · ' + esc(c.name || '') + (dn ? ' · 이미 물건으로 넘김' : '') + '</span></span><b style="flex:none">' + W(e.amount) + '</b></button>'; }
          return noteWrap(noteBtn('biz', null, X.pid, e.id, e.memo || c.name), editBtn('data-efam', e.id, esc(e.memo || c.name || '기록'), dLabel(e.entry_date) + ' · ' + esc(c.name || '분류 없음') + ' · ' + esc(sh), '<b class="' + (inc ? 'pos' : '') + '" style="flex:none">' + (inc ? '+' : '') + W(e.amount) + '</b>', badge(c.name || '기타', e.category_id))); }).join('')
        : '<span class="sub">아직 기록이 없습니다. 「+ 이 공간 지출」로 기록하거나, 「내 가계부에서 공유」로 내 기록을 골라 올릴 수 있습니다.</span>')
      + (selOn ? (function () { var n = Object.keys(S.fsel || {}).length; return '<button type="button" class="btn" data-fselgo="1"' + (n ? '' : ' disabled') + ' style="margin-top:10px">' + (n ? '고른 ' + n + '개를 ' + esc(sp.name) + '의 물건으로' : '넘길 지출을 고르시길 바랍니다') + '</button>'; })() : '') + '</div>'
      + plansBlock('fam') + upcoming('fam') + errNote(['biz', 'proj']);
  }
  /* 공간마다 「함께 쓰는 사람」(2026-11-20 대표 「가족 공간 B 대상자는 누구고 가족 공간 A 대상자는 누구인지 모르겠어」):
     가족 공간의 사람은 그 공간 가계부(biz_members)로만 보여 줍니다 — 대시보드 · 관리 · 설정 모두 같은 카드. 예전 「내 가계부 보여 주기」(계정 전체)는 「나 › 설정」으로 옮김 */
  /* 「공간 초대」와 「계정 연결의 가계부 스위치」 차이(2026-11-20 대표 「이 설명을 시스템 안에 i 버튼으로」) — 내 계정 › 함께 쓰기의 ⓘ 와 같은 글 */
  var SHTIP = '<b>공간 초대 · 가계부의 가족 · 모임 · 사업 공간</b><br>「우리 가족」 · 「독서 모임」 같은 공간 하나에 사람을 초대해 그 공간 가계부만 함께 기록합니다. 내 「나」 가계부는 「내 가계부에서 공유」로 고른 기록만 올라갑니다.<br><br><b>계정 연결의 가계부 스위치 · 내 계정 › 함께 쓰기</b><br>예전 방식입니다. 켜면 내 가계부 전체를 그 사람에게 보여 주고(보기 전용), 공간과는 상관이 없습니다. 다이어리 함께 쓰기 · 주고받은 돈 공유는 이 연결을 씁니다.';
  var SHTIP_BTN = '<button type="button" data-shtip="1" aria-label="공간 초대와 계정 연결의 차이 설명 보기" style="width:24px;height:24px;min-width:24px;border-radius:50%;border:1.5px solid var(--u-hair2);background:var(--u-surf);color:var(--u-ink2);font:700 13px/1 inherit;font-style:italic;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:0;position:relative" data-ds-new="2026-11-20">i</button>';
  function shTip() { openSheet('<div class="sh-h"><b>함께 쓰는 방법 두 가지</b>' + XB + '</div><div class="card" style="gap:6px;font-size:14.5px;line-height:1.6">' + SHTIP + '</div><a class="btn ghost" href="/account.html#share" style="text-align:center">내 계정 › 함께 쓰기 열기</a>'); }
  /* 가족 공간 사람마다 권한(2026-11-23 대표 「개선 다」 — 돌봄처럼 가계부 공간도): 서버에 이미 있는 구성원 권한(biz_members.perms · biz_can · biz_member_set_perms)을 씀 — 새 SQL 없음.
     「함께 기록」(가계부 보기 · 추가 · 수정 · 삭제) 또는 「보기 전용」. 만든 사람만 바꾸고, 창에서 고른 뒤 「저장」을 눌러야 바뀝니다 */
  var FAMLV = { edit: '함께 기록', view: '보기 전용', none: '가계부 안 보임' };
  var PERMCAL = true;   /* 일정 보기 범위 — sql/1271 운영 실행함(2026-11-29) */
  /* 보는 범위(2026-11-29 대표 「구성원별로 가족 안에서 조회할 수 있는 정보의 범위를 제어」 · 「아예 안 보이게」): 만든 사람이 이 구성원의 가계부 보기를 끄면
     서버가 금액 · 내역을 내주지 않고(biz_can view), 이 화면도 가계부 칸 · 「기록」 · 「통계」 탭을 아예 그리지 않음 */
  function ledNoView() { try { var sp = curSpace(); if (S.sp !== 'fam' || !sp || !sp.led || sp.led !== X.pid) return false; var prof = X.profiles.filter(function (q) { return q.id === X.pid; })[0]; if (!prof || prof.user_id === UID) return false;
    var me = (X.bizMem || []).filter(function (m) { return m.user_id === UID; })[0]; return !!me && famLv(me) === 'none'; } catch (e) { return false; } }
  function famLvText(m) { var p = (m && m.perms) || {}, lv = famLv(m); if (lv !== 'edit') return FAMLV[lv] || '구성원'; var off = [['entry_add', '입력'], ['entry_edit', '수정'], ['entry_del', '삭제']].filter(function (x) { return p[x[0]] === 'no'; }); return off.length ? '보기 · ' + [['entry_add', '입력'], ['entry_edit', '수정'], ['entry_del', '삭제']].filter(function (x) { return p[x[0]] !== 'no'; }).map(function (x) { return x[1]; }).join(' · ') : FAMLV.edit; }
  function famLv(m) { var p = (m && m.perms) || {}; return p.entry === 'edit' ? 'edit' : (p.entry === 'view' || p.report === 'view' || p.report === 'edit') ? 'view' : 'none'; }
  /* 구성원 권한 세분화(2026-11-29 대표 「기록 입력 · 수정 · 삭제 · 보기 + 가족 이야기 보기 · 작성 · 수정 · 삭제」 — sql/1270):
     가계부 기록 = 이 가족 가계부(biz_members.perms: entry + entry_add · entry_edit · entry_del 'no'), 가족 이야기 = 이 가족에 이은 가족 이야기(ds_fam_members.perms).
     바꾸는 것은 만든 사람만, 저장은 「저장」을 누를 때만. 권한을 줄여도 이미 남긴 기록은 지우지 않음. mid = 가계부 구성원 번호, uid = 계정 번호(가계부 구성원이 아니어도 가족 이야기 권한은 줄 수 있음) */
  var PERM4 = true;   /* sql/1270 운영 실행함(2026-11-29) — 입력 · 수정 · 삭제 · 가족 이야기 권한을 칸마다 따로 */
  function fpRoom() { try { var sp = curSpace(), M = JSON.parse(localStorage.getItem('ds.fh.sp') || '{}') || {}; return sp && !sp.all && M[sp.id] ? String(M[sp.id]) : ''; } catch (e) { return ''; } }
  /* 반려동물 기록을 종류마다 가리기(2026-11-29 대표 「진짜 하나하나 다 · 산책 기록 같은 것도 못 보게」, sql/1274 — ds_share_perms.hide_kinds).
     내 반려동물 기록 가운데 이분에게 내주지 않을 종류를 고름. 서버(household_partner_states)가 그 종류를 빼고 내려 줌 — 화면에서만 숨기지 않음.
     이미 그분 기기에 받아 둔 기록은 지우지 않음. 묶음 하나 = 서버 종류 이름 하나 이상(pet/js/app.js HH_LISTS) */
  var PETKINDS = true; try { if (localStorage.getItem('qa.petkinds') === '1') PETKINDS = true; } catch (ePK) {}
  var PKG = [['walks', '산책', ['walks', 'signs']], ['logs', '급여', ['logs']], ['waters', '물', ['waters']], ['poops', '대변', ['poops']], ['pees', '소변', ['pees', 'utests']], ['weights', '몸무게', ['weights']],
    ['visits', '병원', ['visits', 'checkups']], ['vax', '접종', ['vax']], ['meds', '약', ['meds', 'medLogs']], ['grooms', '그루밍', ['grooms']], ['trains', '훈련', ['trains']], ['behaviors', '행동', ['behaviors']], ['acts', '외부 활동', ['acts']], ['scans', '성분 분석', ['scans']]];
  /* 아이마다 가리기(sql/1278, 2026-11-29 대표 「다 마무리해놔」): 내 기록 속 반려동물 가운데 이분에게 내주지 않을 아이. 서버가 그 아이의 프로필 · 기록 묶음을 빼고 내려 줌 */
  var PETPETS = true; try { if (localStorage.getItem('qa.petpets') === '1') PETPETS = true; } catch (ePP) {}
  var PKHEALTH = ['visits', 'vax', 'meds'];   /* 건강 수첩에 나오는 기록 묶음 — 한 번에 켜고 끔 */
  function fpPetList() { var M = window.DS_FAMILY && DS_FAMILY.members ? DS_FAMILY.members() : []; return M.filter(function (m) { return m.svc === 'pet'; }).map(function (m) { return { id: String(m.key).slice(4), name: m.name }; }); }
  function fpPetLoad(F) {
    if (!PETKINDS || !F.uid || F.uid === UID) { F.petState = 'off'; return; }
    F.petState = 'load';
    sb.rpc('ds_share_kinds_get', { p_member: F.uid }).then(function (r) {
      if (S.fperm !== F) return; var d = r && !r.error && r.data;
      if (!d || !d.partner) F.petState = 'none'; else { var h = {}; (d.hide || []).forEach(function (k) { h[k] = 1; }); F.pet = {}; PKG.forEach(function (g) { F.pet[g[0]] = !g[2].some(function (k) { return h[k]; }); }); F.petState = 'ok'; F.pet0 = JSON.stringify(F.pet);
        if (PETPETS && Array.isArray(d.hide_pets)) { F.ppL = fpPetList(); F.ppKeep = d.hide_pets.filter(function (x) { return !F.ppL.some(function (q) { return q.id === x; }); }); F.pp = {}; F.ppL.forEach(function (q) { F.pp[q.id] = d.hide_pets.indexOf(q.id) < 0; }); F.pp0 = JSON.stringify(F.pp); } }
      if (document.querySelector('[data-fpermsave]') || $('fpHead')) fpPaint();
    }, function () { if (S.fperm === F) { F.petState = 'none'; fpPaint(); } });
  }
  function sheetFamPerm(mid, uid, nm) {
    var m = mid ? (X.bizMem || []).filter(function (x) { return x.id === mid; })[0] : null; if (mid && !m) return;
    var p = (m && m.perms) || {}, ed = p.entry === 'edit';
    S.fperm = { id: mid || '', uid: (m && m.user_id) || uid || '', name: (m && m.display_name) || nm || '구성원', room: fpRoom(),
      led: m ? { view: !!p.entry || !!p.report, cal: p.cal !== 'no', add: ed && p.entry_add !== 'no', edit: ed && p.entry_edit !== 'no', del: ed && p.entry_del !== 'no' } : null, fam: null, famState: 'load' };
    fpPetLoad(S.fperm);
    fpPaint();
    var F = S.fperm; if (!PERM4) { F.famState = 'off'; return fpPaint(); } if (!F.room || !F.uid) { F.famState = 'none'; return fpPaint(); }
    sb.rpc('ds_fam_perms', { p_room: F.room }).then(function (r) {
      if (S.fperm !== F) return; var d = r && !r.error && r.data, row = d && d.owner ? (d.list || []).filter(function (x) { return x.id === F.uid; })[0] : null;
      F.famState = !d ? 'none' : !d.owner ? 'notowner' : !row ? 'notin' : 'ok'; if (row) F.fam = { view: !!row.view, write: !!row.write, edit: !!row.edit, del: !!row.del };
      if (document.querySelector('[data-fpermsave]')) fpPaint();
    }, function () { if (S.fperm === F) { F.famState = 'none'; if (document.querySelector('[data-fpermsave]')) fpPaint(); } });
  }
  function fpPaint() {
    var F = S.fperm; if (!F) return;
    var ck = function (g, k, t, on, fix) { return '<button type="button" class="opt' + (on ? ' on' : '') + '" data-fpk="' + g + ':' + k + '" role="switch" aria-checked="' + !!on + '"' + (fix ? ' disabled' : '') + ' style="flex:1 1 calc(50% - 4px);min-width:0;justify-content:space-between"><b>' + t + '</b><span class="sub">' + (fix ? '늘 켜짐' : on ? '켜짐' : '꺼짐') + '</span></button>'; };
    var led = F.led ? '<b style="font-size:15px">가계부 기록</b><div style="display:flex;flex-wrap:wrap;gap:8px">' + ck('led', 'view', '보기', F.led.view) + ck('led', 'add', '입력', F.led.add) + ck('led', 'edit', '수정', F.led.edit) + ck('led', 'del', '삭제', F.led.del) + '</div><span class="sub">보기를 끄면 이분 화면에는 이 가족의 가계부 금액 · 내역이 나오지 않습니다.</span>'+ (PERMCAL ? '<b style="font-size:15px;margin-top:6px">일정</b><div style="display:flex;flex-wrap:wrap;gap:8px">' + ck('led', 'cal', '보기', F.led.cal) + '</div><span class="sub">이 가족 공간에 올린 일정입니다. 끄면 이분 화면에는 다른 사람이 올린 일정이 나오지 않습니다.</span>' : '')
      : '<b style="font-size:15px">가계부 기록</b><span class="sub">이 가족은 각자 자기 가계부를 보여 주는 공간이라, 다른 사람의 기록을 입력 · 수정 · 삭제하는 권한이 따로 없습니다.</span>';
    var fam = F.famState === 'off' ? '<span class="sub">입력 · 수정 · 삭제는 지금은 함께 켜지고 꺼집니다.</span>' : '<b style="font-size:15px;margin-top:6px">가족 이야기</b>' + (F.famState === 'load' ? '<span class="sub">불러오는 중입니다</span>'
      : F.famState === 'ok' ? '<div style="display:flex;flex-wrap:wrap;gap:8px">' + ck('fam', 'view', '보기', F.fam.view) + ck('fam', 'write', '작성', F.fam.write) + ck('fam', 'edit', '수정', F.fam.edit) + ck('fam', 'del', '삭제', F.fam.del) + '</div><span class="sub">수정 · 삭제는 그분이 쓴 글과 댓글에 해당합니다. 보기를 끄면 작성도 함께 꺼집니다.</span>'
      : F.famState === 'notowner' ? '<span class="sub">가족 이야기를 만든 사람만 바꿀 수 있습니다.</span>'
      : F.famState === 'notin' ? '<span class="sub">이분은 아직 이 가족 이야기에 들어오지 않았습니다. 들어온 뒤에 정할 수 있습니다.</span>'
      : '<span class="sub">이 가족에 이은 가족 이야기가 없습니다. 가족 이야기를 시작한 뒤에 정할 수 있습니다.</span>');
    var pet = F.petState === 'ok' ? '<b style="font-size:15px;margin-top:6px" data-ds-new="2026-11-29">반려동물 기록 · 보기</b><div style="display:flex;flex-wrap:wrap;gap:8px">' + ck('petg', 'health', '건강 수첩 기록', PKHEALTH.every(function (k) { return F.pet[k]; })).replace('flex:1 1 calc(50% - 4px)', 'flex:1 1 100%') + PKG.map(function (g) { return ck('pet', g[0], g[1], F.pet[g[0]]); }).join('') + '</div><span class="sub">「건강 수첩 기록」은 병원 · 접종 · 약을 한 번에 켜고 끕니다. 끈 종류는 이분께 보내지 않아 그분의 건강 수첩에도 나오지 않습니다. 이미 받은 기록은 그분 기기에 남습니다.</span>'
        + (F.pp && F.ppL && F.ppL.length ? '<b style="font-size:15px;margin-top:6px" data-ds-new="2026-11-29">반려동물마다 · 보기</b><div style="display:flex;flex-wrap:wrap;gap:8px">' + F.ppL.map(function (q) { return ck('pp', q.id, esc(q.name), F.pp[q.id]); }).join('') + '</div><span class="sub">끈 아이는 프로필과 기록을 이분께 보내지 않습니다.</span>' : '')
      : F.petState === 'load' ? '<b style="font-size:15px;margin-top:6px">반려동물 기록 · 보기</b><span class="sub">불러오는 중입니다</span>'
      : F.petState === 'none' ? '<b style="font-size:15px;margin-top:6px">반려동물 기록 · 보기</b><span class="sub">이분과 반려동물 기록을 함께 쓰고 있지 않습니다.</span>' : '';
    openSheet('<span class="grip"></span><div class="sh-h" id="fpHead"><b>' + esc(F.name) + ' · 권한</b>' + XB + '</div>' + led + pet + fam
      + '<span class="sub">권한을 줄여도 그 사람이 이미 남긴 기록은 지우지 않습니다.</span>'
      + (F.led || F.famState === 'ok' || F.petState === 'ok' ? '<button type="button" class="btn" data-fpermsave="1">저장</button>' : ''));
  }
  function fpToggle(b) {
    var F = S.fperm; if (!F) return; var a = String(b.getAttribute('data-fpk')).split(':'); if (a.length > 2) a = [a[0], a.slice(1).join(':')];
    if (a[0] === 'petg') { if (!F.pet) return; var hv = !PKHEALTH.every(function (k) { return F.pet[k]; }); PKHEALTH.forEach(function (k) { F.pet[k] = hv; }); return fpPaint(); }
    var g = a[0] === 'led' ? F.led : a[0] === 'pet' ? F.pet : a[0] === 'pp' ? F.pp : F.fam; if (!g) return;
    g[a[1]] = !g[a[1]];
    if (a[0] === 'led') { if (a[1] === 'view' && !g.view) g.add = g.edit = g.del = false; if (/^(add|edit|del)$/.test(a[1]) && g[a[1]]) g.view = true; }
    if (!PERM4 && a[0] === 'led') { g.add = g.edit = g.del = g[a[1]]; }
    if (a[0] === 'fam') { if (a[1] === 'view' && !g.view) g.write = false; if (a[1] === 'write' && g.write) g.view = true; }
    fpPaint();
  }
  async function famPermSave(btn) {
    var F = S.fperm; if (!F || S.busy) return; S.busy = true; btn.disabled = true;
    try {
      if (F.led && F.id) {
        var m = (X.bizMem || []).filter(function (x) { return x.id === F.id; })[0], p = Object.assign({}, (m && m.perms) || {}), any = F.led.add || F.led.edit || F.led.del;
        delete p.entry_add; delete p.entry_edit; delete p.entry_del; delete p.cal;
        if (!F.led.view) { delete p.entry; delete p.report; any = false; }   /* 보기 끔 — 금액 · 내역 · 통계를 서버가 내주지 않음(biz_can view) */
        else { p.entry = any ? 'edit' : 'view'; if (!p.report) p.report = 'view'; }
        if (PERMCAL && !F.led.cal) p.cal = 'no';
        if (any) { if (!F.led.add) p.entry_add = 'no'; if (!F.led.edit) p.entry_edit = 'no'; if (!F.led.del) p.entry_del = 'no'; }
        var r = await sb.rpc('biz_member_set_perms', { p_member: F.id, p_perms: p, p_name: null }); if (r.error) throw r.error; if (m) m.perms = p;
      }
      if (F.famState === 'ok' && F.fam) { var r2 = await sb.rpc('ds_fam_perm_set', { p_room: F.room, p_user: F.uid, p_view: F.fam.view, p_write: F.fam.write, p_edit: F.fam.edit, p_del: F.fam.del }); if (r2.error) throw r2.error; }
      if (F.petState === 'ok' && F.pet && JSON.stringify(F.pet) !== F.pet0) { var hk = []; PKG.forEach(function (g) { if (!F.pet[g[0]]) hk = hk.concat(g[2]); }); var r3 = await sb.rpc('ds_share_kinds_set', { p_member: F.uid, p_hide: hk }); if (r3.error) throw r3.error; }
      if (F.petState === 'ok' && F.pp && JSON.stringify(F.pp) !== F.pp0) { var hp = (F.ppKeep || []).slice(); Object.keys(F.pp).forEach(function (k) { if (!F.pp[k]) hp.push(k); }); var r4 = await sb.rpc('ds_share_pets_set', { p_member: F.uid, p_pets: hp }); if (r4.error) throw r4.error; }
      S.busy = false; closeSheet(); render(); toast(F.name + '님 권한을 저장했습니다');
    } catch (er) { S.busy = false; btn.disabled = false; toast(/NOT_MASTER|NOT_ALLOWED/.test((er && er.message) || '') ? '만든 사람만 바꿀 수 있습니다' : '바꾸지 못했습니다'); }
  }
  /* 「함께 쓰는 사람」 카드는 뺌(2026-11-29 대표 「기능이 파편화 — 이건 없애고 가족 프로필에서 모두 제어」): 구성원 · 권한 · 초대 · 넣고 빼기는 가족 칸의 「수정」 창(sheetFamWho) 한 곳.
     설정 탭 · 한 줄 기록(「구성원」)이 오던 자리에는 그 창을 여는 단추 한 줄만 남김 */
  function famMemCard(sp) {
    if (!sp || sp.kind !== 'fam') return '';
    var n = 0; try { n = spPpl(sp).length + 1; } catch (e) { n = 0; }
    return '<div class="card" style="gap:10px"><div class="row"><b style="font-size:15px">' + esc(sp.name) + ' · 구성원' + (n > 1 ? ' ' + n + '명' : '') + '</b></div>'
      + '<button type="button" class="btn ghost" data-famwho="' + esc(sp.id) + '">구성원 · 권한 · 초대</button></div>';
  }
  function famStartCard(sp) {
    var nm = sp ? sp.name : (spClub(sp) ? '우리 모임' : '우리 가족');
    return '<div class="card hl" style="gap:10px" data-ds-new="2026-11-20"><b style="font-size:17px">「' + esc(nm) + '」 가계부 시작하기</b>'
      + '<span class="sub">이 공간은 따로 쓰는 가계부입니다. 여기서 기록한 건은 이 공간에만 남고, 초대해서 참여한 ' + famWord(sp) + '과 함께 씁니다. 내 가계부의 기록은 「내 가계부에서 공유」로 고른 건만 올라옵니다.</span>'
      + '<button type="button" class="btn" data-famstart="1" style="background:var(--s-fam);color:var(--u-on)">이 공간 가계부 만들기</button></div>';
  }
  var FAMCATS = [['expense', '식비'], ['expense', '생활용품'], ['expense', '주거 · 관리비'], ['expense', '공과금'], ['expense', '교통'], ['expense', '의료'], ['expense', '교육 · 육아'], ['expense', '경조사'], ['expense', '여가'], ['expense', '기타'], ['revenue', '수입']];
  /* 가족 · 모임 공간의 가계부(서버)를 만듦 — 「이 공간 가계부 만들기」와 「구성원 초대하기」가 함께 씀 */
  async function famLedMake(sp) {
    var club0 = spClub(sp), rp = await sb.from('biz_profiles').insert(Object.assign({ user_id: UID, name: String(sp.name || (club0 ? '우리 모임' : '우리 가족')).slice(0, 60), template_key: 'family' }, club0 ? { link_settings: { club: true } } : {})).select('id,name,user_id,template_key,link_settings').single(); if (rp.error) throw rp.error;
    var rc = await sb.from('biz_categories').insert(FAMCATS.map(function (c, i) { return { user_id: UID, profile_id: rp.data.id, kind: c[0], name: c[1], behavior: 'variable', sort: i }; })); if (rc.error) throw rc.error;
    var L = spaces().filter(function (x) { return !x.virt; }).map(function (x) { return x.id === sp.id ? Object.assign({}, x, { led: rp.data.id, all: undefined }) : x; });
    await saveSpaces(L);
    return rp.data;
  }
  async function famStart(btn) {
    var sp = curSpace(); if (!sp || sp.kind !== 'fam' || sp.led || S.busy) return;
    S.busy = true; btn.disabled = true;
    try {
      var rp = { data: await famLedMake(sp) };
      X.profiles.push(rp.data); lsSet('semteo.pid', rp.data.id); await load(['biz']);
      S.busy = false; render(); toast('「' + sp.name + '」 가계부를 만들었습니다. 아래 「+ 추가하기」로 ' + famWord(sp) + '을 더할 수 있습니다');
    } catch (e) { S.busy = false; btn.disabled = false; toast((e && e.message && /[가-힣]/.test(e.message)) ? e.message : '가계부를 만들지 못했습니다'); }
  }
  /* ---------- 함께 모으기(2026-11-23 대표 「곗돈처럼 모임이나 가족이 돈 모을 때」, sql/1243) ----------
     · 가족 · 모임 공간의 가계부(biz_profiles)마다. 모으기를 만들고 고치는 것은 공간을 만든 사람, 「냈음」은 본인 것은 본인이 · 모두의 것은 만든 사람이 표시합니다.
     · 가록은 기록만 합니다 — 돈을 맡거나 옮기지 않고, 순번 · 이자는 셈하지 않습니다. 서버 함수가 아직 없으면 카드를 보이지 않습니다.
     · 저장은 이용자가 「저장」 · 「냈음」을 누를 때만. 정한 날 알림은 서버(ds_pool_due_notifications)가 구성원 모두에게 한 번 보냅니다. */
  function poolLoad(pid, force) {
    if (!pid || !sb) return; X.pool = X.pool || {}; if (X.pool[pid] && !force) return; X.pool[pid] = X.pool[pid] || { loading: true };
    sb.rpc('ds_pool_list', { p_profile: pid }).then(function (r) {
      X.pool[pid] = (r && !r.error && r.data) ? r.data : { off: true };
      if (S.poolOpen && !X.pool[pid].off) { var a = (X.pool[pid].pools || []).filter(function (p) { return !p.ended; })[0]; S.poolOpen = false; if (a) return sheetPool(a.id); }
      render(); if (S.pool && S.pool.pid === pid && !$('sheetWrap').hidden && $('poolSheet')) sheetPool(S.pool.id, S.pool.ym);
    }, function () { X.pool[pid] = { off: true }; });
  }
  function poolOf(id) { var d = (X.pool || {})[X.pid] || {}; return (d.pools || []).filter(function (p) { return p.id === id; })[0] || null; }
  function poolPaid(id, ym) { var d = (X.pool || {})[X.pid] || {}; return (d.paid || []).filter(function (x) { return x.pool === id && (!ym || x.ym === ym); }); }
  function poolSum(id) { return poolPaid(id).reduce(function (t, x) { return t + (+x.amt || 0); }, 0); }
  function poolMem() { var d = (X.pool || {})[X.pid] || {}; return (d.members || []).slice().sort(function (a, b) { return (b.owner ? 1 : 0) - (a.owner ? 1 : 0); }); }
  function poolCard(sp) {
    if (OFF.pool) return '';
    if (!sp || sp.kind !== 'fam' || !sp.led || sp.led !== X.pid) return '';
    var d = (X.pool || {})[X.pid]; if (!d) { poolLoad(X.pid); return ''; } if (d.off || d.loading) return '';
    var act = (d.pools || []).filter(function (p) { return !p.ended; }), ended = (d.pools || []).filter(function (p) { return p.ended; }), mem = poolMem(), n = mem.length || 1;
    if (!act.length && !ended.length && !d.owner) return '';
    return '<div class="card" style="gap:10px" data-ds-new="2026-11-23"><div class="row"><b style="font-size:16px" data-fold-label="함께 모으기">함께 모으기</b>' + (d.owner ? '<button type="button" class="pill" data-poolnew="1">+ 새로 모으기</button>' : '') + '</div>'
      + (act.length ? act.map(function (p) {
          var paid = poolPaid(p.id, YM).length, tot = poolSum(p.id), g = +p.goal || 0;
          /* 말풍선(2026-11-23 대표 「저기에도 말풍선」): 모으기마다 구성원끼리 댓글 · @부르기 — 가족 · 모임 기록과 같은 길(scope biz · 이 공간 가계부, 기록 번호 pool:모으기) */
          return noteWrap(noteBtn('biz', null, X.pid, 'pool:' + p.id, p.name), '<button type="button" class="li" data-pool="' + esc(p.id) + '" style="border:0;background:none;width:100%;text-align:left;cursor:pointer;color:inherit;font:inherit;display:flex;flex-direction:column;gap:6px;padding:10px 0;border-top:1px solid var(--u-hair)">'
            + '<span class="row" style="width:100%"><span style="display:flex;align-items:center;gap:10px">' + badge(p.name, 'pool:' + p.id) + '<b>' + esc(p.name) + '</b></span><b>' + W(tot) + (g ? '<span class="sub" style="font-weight:600"> / ' + W(g) + '</span>' : '') + '</b></span>'
            + '<span class="bar" style="display:block;width:100%" role="img" aria-label="' + mLabel(YM) + ' ' + n + '명 가운데 ' + paid + '명 냈음"><i style="width:' + PCT(paid, n) + '%;background:var(--s-fam)"></i></span>'
            + '<span class="row sub" style="width:100%"><span>' + mLabel(YM) + ' ' + paid + ' / ' + n + '명 냈음</span><span>매달 ' + p.day + '일 · 한 사람 ' + W(p.per) + '</span></span></button>');
        }).join('') : '<span class="sub">회비 · 여행 자금처럼 함께 모을 돈을 정해 두면, 누가 냈는지 함께 봅니다.</span>')
      /* 끝낸 모으기(2026-11-23 대표 「기록 삭제가 없다」): 끝낸 것도 열어 보고, 만든 사람은 수정 창에서 삭제 */
      + (ended.length ? '<button type="button" class="lnk" data-poolended="1" aria-expanded="' + !!S.poolEnded + '" style="align-self:flex-start">끝낸 모으기 ' + ended.length + '개 ' + (S.poolEnded ? '접기' : '보기') + '</button>'
        + (S.poolEnded ? ended.map(function (p) { return '<button type="button" class="li" data-pool="' + esc(p.id) + '" style="border:0;background:none;width:100%;text-align:left;cursor:pointer;color:var(--u-ink2);font:inherit;display:flex;align-items:center;gap:10px;padding:8px 0;border-top:1px solid var(--u-hair)">' + badge(p.name, 'pool:' + p.id) + '<b style="flex:1;min-width:0">' + esc(p.name) + '</b><span class="sub">끝냄 · ' + W(poolSum(p.id)) + '</span></button>'; }).join('') : '') : '')
      + '</div>';
  }
  /* 모으기 삭제: 만든 사람만, 두 번 눌러야(첫 번째는 무엇이 지워지는지 보여 줌). 「냈음」 표시도 함께 지워짐(sql/1244) */
  async function poolDelete(btn) {
    var id = btn.getAttribute('data-pooldel'), p = poolOf(id); if (!p || S.busy) return;
    if (btn.getAttribute('data-sure') !== '1') { btn.setAttribute('data-sure', '1'); btn.textContent = '한 번 더 누르면 「' + p.name + '」와 「냈음」 표시 ' + poolPaid(id).length + '건을 지웁니다'; return; }
    S.busy = true; btn.disabled = true;
    try {
      var r = await sb.rpc('ds_pool_delete', { p_pool: id }); if (r.error) throw r.error;
      S.busy = false; var d = X.pool[X.pid]; d.pools = (d.pools || []).filter(function (x) { return x.id !== id; }); d.paid = (d.paid || []).filter(function (x) { return x.pool !== id; });
      S.pool = null; closeSheet(); render(); toast('「' + p.name + '」를 삭제했습니다');
    } catch (e) { S.busy = false; btn.disabled = false; var m = (e && e.message) || ''; toast(/not_owner/.test(m) ? '공간을 만든 사람만 삭제할 수 있습니다' : /does not exist|function/.test(m) ? '삭제 기능을 준비하고 있습니다. 잠시 뒤 다시 해 주시길 바랍니다' : '삭제하지 못했습니다'); }
  }
  function sheetPool(id, ym) {
    var p = poolOf(id); if (!p) return; ym = ym || YM; S.pool = { id: id, ym: ym, pid: X.pid };
    var d = (X.pool || {})[X.pid] || {}, mem = poolMem(), paid = poolPaid(id, ym), by = {}; paid.forEach(function (x) { by[x.uid] = x; });
    var tot = poolSum(id), g = +p.goal || 0, n = mem.length || 1, cnt = paid.length, before = ym < p.start;
    var nm = function (uid) { if (uid === UID) return '나'; var m = mem.filter(function (x) { return x.uid === uid; })[0]; return m ? m.name : '구성원'; };
    var mv = function (dlt, lab, path) { var y = monthStart(ym, -dlt).slice(0, 7); return '<button type="button" class="x" data-poolm="' + y + '" aria-label="' + lab + '"' + (dlt > 0 && ym >= YM ? ' disabled' : '') + '><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + path + '"/></svg></button>'; };
    openSheet('<span class="grip"></span><div class="sh-h" id="poolSheet"><b>' + esc(p.name) + '</b>' + XB + '</div>'
      + '<div class="card" style="gap:8px"><div class="row"><span class="k">지금까지 모인 돈</span>' + (g ? '<span class="sub">목표 ' + W(g) + '</span>' : '') + '</div><b class="big">' + W(tot) + '</b>'
      + (g ? '<div class="bar" role="img" aria-label="목표의 ' + PCT(tot, g) + '퍼센트"><i style="width:' + PCT(tot, g) + '%;background:var(--s-fam)"></i></div>' : '')
      + '<span class="sub">매달 ' + p.day + '일 · 한 사람 ' + W(p.per) + '</span></div>'
      + '<div class="row" style="justify-content:center;gap:12px">' + mv(-1, '지난달', 'M15 6l-6 6 6 6') + '<b style="font-size:16px">' + ym.slice(0, 4) + '년 ' + mLabel(ym) + ' · ' + cnt + ' / ' + n + '명</b>' + mv(1, '다음 달', 'M9 6l6 6-6 6') + '</div>'
      + (before ? '<span class="sub" style="text-align:center">이 달은 모으기를 시작하기 전입니다.</span>' : '<div class="list">' + mem.map(function (m) {
          var x = by[m.uid], can = !!d.owner || m.uid === UID, on = !!x;
          return '<div class="row" style="gap:10px;padding:10px 0;border-top:1px solid var(--u-hair)"><span style="display:flex;align-items:center;gap:10px;min-width:0">' + badge(m.name, 'pm:' + m.uid) + '<span style="display:flex;flex-direction:column;min-width:0"><b>' + esc(nm(m.uid)) + (m.owner ? ' <span class="sub" style="font-weight:600">만든 사람</span>' : '') + '</b>'
            + (on ? '<span class="sub">' + dLabel(String(x.at || '').slice(0, 10) || TODAY) + ' · ' + esc(nm(x.by)) + ' 표시 · ' + W(x.amt) + '</span>' : '') + '</span></span>'
            + '<button type="button" class="pill" data-poolck="' + esc(m.uid) + '" data-on="' + (on ? '0' : '1') + '" aria-pressed="' + on + '"' + (can ? '' : ' disabled') + ' style="flex:none;min-height:44px;padding:0 16px' + (on ? ';background:var(--s-fam);color:var(--u-on);border-color:var(--s-fam)' : '') + '">' + (on ? '기록 완료' : '기록하기') + '</button></div>';   /* 2026-11-23 대표 「기록하기 · 기록완료로」 */
        }).join('') + '</div>')
      + '<span class="sub">낸 사람은 「기록하기」를 누릅니다. 내 것은 내가, 모두의 것은 만든 사람이 기록합니다.</span>'
      + (d.owner ? '<button type="button" class="btn ghost" data-pooledit="' + esc(id) + '">이 모으기 수정</button>' : '')
      + '<span class="sub">가록은 기록만 합니다. 돈을 맡거나 옮기지 않습니다.</span>');
  }
  function sheetPoolEdit(id) {
    var p = id ? poolOf(id) : null; S.poolEdit = { id: id || null };
    var days = []; for (var i = 1; i <= 31; i++) days.push([String(i), i + '일']);
    openSheet('<span class="grip"></span><div class="sh-h"><b>' + (p ? '모으기 수정' : '새로 모으기') + '</b>' + XB + '</div>'
      + F('fPoolName', '이름', '<input id="fPoolName" type="text" maxlength="30" autocomplete="off" placeholder="예: 모임 회비 · 여름 여행" value="' + esc(p ? p.name : '') + '">')
      + '<div class="grid2">' + F('fPoolPer', '한 사람 매달', numIn('fPoolPer', p ? p.per : '', '예: 30,000')) + F('fPoolDay', '매달 며칠', sel('fPoolDay', days, String(p ? p.day : 25))) + '</div>'
      + F('fPoolGoal', '목표 금액 (선택)', numIn('fPoolGoal', p && p.goal ? p.goal : '', '예: 1,000,000'))
      + F('fPoolStart', '시작하는 달', '<input id="fPoolStart" type="month" value="' + esc(p ? p.start : YM) + '">')
      + (p ? '<label class="ck" style="display:flex;align-items:center;gap:10px"><input type="checkbox" id="fPoolEnd"' + (p.ended ? ' checked' : '') + '> 모으기를 끝냈습니다(기록은 남습니다)</label>' : '')
      + '<span class="sub">정한 날 아침, 함께 쓰는 사람 모두에게 알림이 한 번 갑니다.</span>'
      + '<button type="button" class="btn" data-poolsave="1">' + (p ? '저장' : '만들기') + '</button>'
      + (p ? '<button type="button" class="lnk" data-pooldel="' + esc(p.id) + '" style="align-self:center;color:var(--u-err)" data-ds-new="2026-11-23">이 모으기 삭제</button>' : ''));
  }
  async function poolSave(btn) {
    if (S.busy || !S.poolEdit) return; var nm = val('fPoolName').slice(0, 30), per = Number(val('fPoolPer').replace(/[^0-9]/g, '')), day = +val('fPoolDay') || 25, goal = Number(val('fPoolGoal').replace(/[^0-9]/g, '')) || 0, st = val('fPoolStart') || YM;
    if (!nm) return toast('이름을 입력하시길 바랍니다');
    if (!(per > 0 && per < 100000000)) return toast('한 사람이 매달 낼 금액을 입력하시길 바랍니다');
    if (!/^\d{4}-\d{2}$/.test(st)) st = YM;
    S.busy = true; btn.disabled = true;
    try {
      var r = await sb.rpc('ds_pool_save', { p_profile: X.pid, p_id: S.poolEdit.id, p_name: nm, p_per: per, p_day: day, p_goal: goal, p_start: st, p_ended: !!($('fPoolEnd') && $('fPoolEnd').checked) }); if (r.error) throw r.error;
      S.busy = false; var nid = r.data && r.data.id; closeSheet(); toast(S.poolEdit.id ? '저장했습니다' : '「' + nm + '」를 만들었습니다'); S.pool = nid ? { id: nid, ym: YM, pid: X.pid } : null; poolLoad(X.pid, true);
      setTimeout(function () { if (nid && poolOf(nid) && !poolOf(nid).ended) sheetPool(nid); }, 700);
    } catch (e) { S.busy = false; btn.disabled = false; var m = (e && e.message) || ''; toast(/too_many/.test(m) ? '모으기는 한 공간에 10개까지 둘 수 있습니다' : /not_owner/.test(m) ? '공간을 만든 사람만 만들 수 있습니다' : '저장하지 못했습니다'); }
  }
  async function poolCheck(btn) {
    var P = S.pool; if (!P || S.busy) return; var uid = btn.getAttribute('data-poolck'), on = btn.getAttribute('data-on') === '1', p = poolOf(P.id); if (!p) return;
    S.busy = true; btn.disabled = true;
    try {
      var r = await sb.rpc('ds_pool_check', { p_pool: P.id, p_member: uid, p_ym: P.ym, p_on: on }); if (r.error) throw r.error;
      var d = X.pool[X.pid]; d.paid = (d.paid || []).filter(function (x) { return !(x.pool === P.id && x.uid === uid && x.ym === P.ym); });
      if (on) d.paid.push({ pool: P.id, uid: uid, ym: P.ym, amt: p.per, by: UID, at: new Date().toISOString() });
      S.busy = false; sheetPool(P.id, P.ym); render();
    } catch (e) { S.busy = false; btn.disabled = false; toast(/not_allowed/.test((e && e.message) || '') ? '내 것만 표시할 수 있습니다' : '표시하지 못했습니다'); }
  }
  /* 2026-11-22 대표 지시 「빌린 돈이라 이쪽에도 상환 기록 버튼」: 내 가계부에서 공유한 「[빌린 돈] 이름」 · 「[빌려준 돈] 이름」 줄이면 주고받은 돈의 상환 · 돌려받기 기록 창을 바로 엽니다(남은 금액을 채움 — 저장은 이용자) */
  function famLoanBtn(e) {
    try {
      if (!e || e.created_by !== UID) return '';
      var m = /^\[(빌린 돈|빌려준 돈|대신 낸 돈)\]\s*(.+)$/.exec(String(e.memo || '').trim()); if (!m) return '';
      var g = m[1], p = m[2].trim(), x = giveBalance().list.filter(function (y) { return y.g === g && y.p === p; })[0];
      var left = x ? x.left : 0, lab = g === '빌린 돈' ? '상환 기록' : '돌려받은 돈 기록';
      return '<div class="card hl" style="gap:8px" data-ds-new="2026-11-22"><div class="row"><span class="sub">' + esc(p) + ' · ' + g + '</span><span class="sub">' + (x ? (left > 0 ? '잔액 <b class="' + (g === '빌린 돈' ? 'neg' : 'pos') + '">' + W(left) + '</b>' : '모두 정리했습니다') : '주고받은 돈에 기록이 없습니다') + '</span></div>'
        + (x && left > 0 ? '<button type="button" class="btn ghost" data-addgive="' + esc(g) + '" data-person="' + esc(p) + '" data-setdir="' + (g === '빌린 돈' ? 'out' : 'in') + '" data-amt="' + left + '">' + lab + '</button><span class="sub">주고받은 돈에 저장됩니다. 금액은 남은 금액으로 채워 두었으니 실제 금액으로 바꿔 주시길 바랍니다.</span>' : '') + '</div>';
    } catch (er) { return ''; }
  }
  /* 최근 기록 줄 세우기(2026-11-22 대표 지시 「최신순을 기본으로 · 높은 · 낮은 지출순」): 최신순은 오늘까지의 날짜 중 최근 것부터(할부처럼 앞날짜 줄은 뒤로),
     금액순은 최근 30일(오늘까지) 기록에서. 고른 것은 이 기기에 기억 */
  function recentMode() { var m = S.rsort; if (!m) { try { m = localStorage.getItem('semteo.rsort') || 'new'; } catch (e) { m = 'new'; } } return ['new', 'hi', 'lo'].indexOf(m) >= 0 ? m : 'new'; }
  function recentSort(arr, dk, n) {
    var m = recentMode(), td = TODAY, from = addDays(TODAY, -30);
    var A = (arr || []).slice(), ca = function (x) { return String(x.createdAt || x.created_at || ''); };
    if (m === 'new') return A.sort(function (a, b) { var fa = a[dk] > td, fb = b[dk] > td; if (fa !== fb) return fa ? 1 : -1; if (fa) return a[dk] < b[dk] ? -1 : a[dk] > b[dk] ? 1 : 0; return a[dk] < b[dk] ? 1 : a[dk] > b[dk] ? -1 : (ca(a) < ca(b) ? 1 : -1); }).slice(0, n);
    A = A.filter(function (x) { return x[dk] >= from && x[dk] <= td; });
    return A.sort(function (a, b) { return m === 'hi' ? (+b.amount || 0) - (+a.amount || 0) : (+a.amount || 0) - (+b.amount || 0); }).slice(0, n);
  }
  function recentChips() { var m = recentMode(); return '<div class="chips" role="group" aria-label="최근 기록 줄 세우기" data-ds-new="2026-11-22">' + [['new', '최신순'], ['hi', '금액 큰 순'], ['lo', '금액 작은 순']].map(function (o) { return '<button type="button" data-rsort="' + o[0] + '" aria-pressed="' + (m === o[0]) + '"' + (m === o[0] ? ' class="on"' : '') + '>' + o[1] + '</button>'; }).join('') + '</div>' + (m === 'new' ? '' : '<span class="sub">최근 30일 기록에서 골랐습니다.</span>'); }
  /* 가족 · 사업 공간의 지출 → 그 공간의 물건으로(2026-11-22 대표 지시 「가족방에 물건으로도 · 체크 복수로」): 고른 줄마다 내 물건을 하나씩 새로 만들고(ledgerSpace = 이 공간),
     가계부를 만든 공간이면 함께 쓰는 사람에게도 보이게 공유(spShare). 내 가계부에서 공유한 줄은 원래 지출로 계산(할부는 묶음 총액 — assetSrc), 이미 넘긴 줄은 건너뜀. 지출 기록은 그대로 둡니다 */
  function famBook(e) { var m = /^book:(.+)$/.exec(e.source_ref || ''); return m && e.created_by === UID ? X.book.filter(function (x) { return x.id === m[1]; })[0] : null; }
  function famThingDone(e) { var r = famBook(e); return X.assets.some(function (a) { return a.srcBiz === e.id || (r && a.srcBook === r.id); }); }
  async function famToThings(btn) {
    if (S.busy) return; var ids = Object.keys(S.fsel || {}); if (!ids.length) return;
    var now = new Date().toISOString(), ops = [], made = [];
    ids.forEach(function (id) { var e = X.biz.filter(function (x) { return x.id === id; })[0]; if (!e || famThingDone(e)) return;
      var r = famBook(e), src = r ? assetSrc(r) : { name: String(e.memo || '물건').slice(0, 60), price: +e.amount || 0, date: e.entry_date };
      var v = { id: 'asset_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8), srcBiz: e.id, workspaceId: wsId(), name: src.name, category: 'other', quantity: 1, status: 'in_use', isPackage: false, purchasePrice: src.price, purchaseDate: src.date, ledgerSpace: S.spid, createdAt: now, updatedAt: now, createdBy: UID, updatedBy: UID };
      if (r) v.srcBook = r.id; ops.push(['assets', v.id, v]); made.push(v); });
    if (!made.length) { S.fsel = {}; render(); return toast('고른 지출은 이미 물건으로 넘겼습니다'); }
    S.busy = true; btn.disabled = true;
    try {
      await syncOps(ops); made.forEach(function (v) { X.assets.push(v); });
      for (var i = 0; i < made.length; i++) { try { await spShare('asset', made[i].id, S.spid, { n: made[i].name, c: made[i].category, d: made[i].purchaseDate || null, p: made[i].purchasePrice || 0 }); } catch (e2) {} }
      S.busy = false; S.fsel = {}; S.fselOn = false; render(); toast(made.length + '개를 물건으로 남겼습니다. 아래 「이 공간의 물건」에서 분류 · 내용연수를 수정할 수 있습니다');
    } catch (er) { S.busy = false; btn.disabled = false; toast('저장하지 못했습니다'); }
  }
  /* 기록 하나하나 보는 사람(2026-11-29 대표 「특정 내역들 안에도 권한 설정」 — sql/1271 biz_entry_vis): 그 기록을 남긴 사람 · 가계부를 만든 사람이 정함.
     「고른 사람만 보기」를 켜면 고른 사람 + 남긴 사람 + 만든 사람에게만 서버가 내줌(나중에 들어오는 사람에게도 안 보임 — 2026-11-29 대표 「아버지를 초대할 건데 이 내역은 어머니만」). 저장은 「저장」을 누를 때만 */
  var ENTHIDE = true;   /* sql/1271 운영 실행함(2026-11-29) */
  try { if (localStorage.getItem('qa.enthide') === '1') ENTHIDE = true; } catch (eQ) {}   /* 자동 시험(가짜 서버)에서만 미리 켬 */
  function ehCan(e) { var prof = X.profiles.filter(function (q) { return q.id === X.pid; })[0] || {}; return S.sp === 'fam' && (prof.user_id === UID || e.created_by === UID); }
  function ehBtn(e) { return ENTHIDE && e && ehCan(e) ? '<button type="button" class="btn ghost" data-ehide="' + esc(e.id) + '" data-ds-new="2026-11-29">이 기록을 볼 수 있는 사람' + ((X.ehide || {})[e.id] != null ? ' · 고른 사람만' : ' · 모두') + '</button>' : ''; }
  function ehLoad() { if (!ENTHIDE || !X.pid) return; sb.rpc('biz_entry_vis_mine', { p_profile: X.pid }).then(function (r) { X.ehide = (r && !r.error && r.data) || {}; }, function () { X.ehide = {}; }); }
  function sheetEntHide(id) {
    var e = X.biz.filter(function (x) { return x.id === id; })[0]; if (!e) return;
    S.eh = { id: id, st: 'load', ppl: [], on: false, ok: {} }; ehPaint();
    var H = S.eh; sb.rpc('biz_entry_vis_get', { p_entry: id }).then(function (r) {
      if (S.eh !== H) return; var d = r && !r.error && r.data; if (!d) { H.st = 'err'; return ehPaint(); }
      H.ppl = d.people || []; H.on = !!d.on; (d.users || []).forEach(function (u) { H.ok[u] = 1; }); H.st = 'ok'; ehPaint();
    }, function () { if (S.eh === H) { H.st = 'err'; ehPaint(); } });
  }
  function ehPaint() {
    var H = S.eh; if (!H) return; var e = X.biz.filter(function (x) { return x.id === H.id; })[0] || {};
    var sw = function (k, t, sub, on) { return '<button type="button" class="opt' + (on ? ' on' : '') + '" data-ehk="' + esc(k) + '" role="switch" aria-checked="' + !!on + '" style="justify-content:space-between"><b>' + esc(t) + '</b><span class="sub">' + sub + '</span></button>'; };
    var body = H.st === 'load' ? '<span class="sub">불러오는 중입니다</span>' : H.st === 'err' ? '<span class="sub">불러오지 못했습니다. 잠시 뒤 다시 열어 주시길 바랍니다.</span>'
      : sw('*', '고른 사람만 보기', H.on ? '켜짐' : '꺼짐 · 모두 보임', H.on)
        + (H.on ? (H.ppl.length ? '<b style="font-size:15px;margin-top:6px">볼 수 있는 사람</b><div style="display:flex;flex-direction:column;gap:8px">' + H.ppl.map(function (m) { var on = !!H.ok[m.id]; return sw(m.id, m.name, on ? '보임' : '안 보임', on); }).join('') + '</div>' : '<span class="sub">아직 다른 구성원이 없습니다. 지금 켜 두면 나중에 들어오는 분에게도 보이지 않습니다.</span>')
          + '<span class="sub">나중에 초대받아 들어오는 분에게는 보이지 않습니다. 보여 드리려면 여기서 켜 주시길 바랍니다.</span>' : '');
    openSheet('<span class="grip"></span><div class="sh-h"><b>이 기록을 볼 수 있는 사람</b>' + XB + '</div>'
      + '<span class="sub">' + esc((e.memo || '기록') + ' · ' + W(e.amount || 0)) + '</span>' + body
      + '<span class="sub">안 보이는 분의 화면에는 이 기록과 댓글이 나오지 않고, 합계에도 들어가지 않습니다. 기록을 남긴 사람과 가계부를 만든 사람에게는 늘 보입니다.</span>'
      + (H.st === 'ok' ? '<button type="button" class="btn" data-ehsave="1">저장</button>' : ''));
  }
  function ehToggle(k) { var H = S.eh; if (!H || H.st !== 'ok') return; if (k === '*') H.on = !H.on; else H.ok[k] = H.ok[k] ? 0 : 1; ehPaint(); }
  async function ehSave(btn) {
    var H = S.eh; if (!H || S.busy) return; S.busy = true; btn.disabled = true;
    try { var u = H.ppl.map(function (m) { return m.id; }).filter(function (k) { return H.ok[k]; }); var r = await sb.rpc('biz_entry_vis_set', { p_entry: H.id, p_on: H.on, p_users: u }); if (r.error) throw r.error;
      X.ehide = X.ehide || {}; if (H.on) X.ehide[H.id] = u.length; else delete X.ehide[H.id];
      S.busy = false; closeSheet(); toast(H.on ? (u.length ? '고른 ' + u.length + '명에게만 보이게 했습니다' : '나와 가계부를 만든 사람에게만 보이게 했습니다') : '모두에게 보이게 했습니다');
    } catch (er) { S.busy = false; btn.disabled = false; toast(/NOT_ALLOWED/.test((er && er.message) || '') ? '기록을 남긴 사람과 가계부를 만든 사람만 정할 수 있습니다' : '저장하지 못했습니다'); }
  }
  /* 새 기록을 저장하기 전에 볼 사람 고르기(2026-11-29 대표 「기록 저장 전에 볼 사람 고르기 — ㄱㄱ」, sql/1277 biz_entry_add_vis):
     저장하는 순간부터 고른 사람에게만 보이고, 알림도 고른 사람에게만 감(예전: 저장한 뒤에 정해서 올리는 순간의 알림은 이미 갔음) */
  var NEWVIS = true; try { if (localStorage.getItem('qa.newvis') === '1') NEWVIS = true; } catch (eNV) {}
  function nvPeople() { var prof = X.profiles.filter(function (p) { return p.id === X.pid; })[0] || {}; return (X.bizMem || []).filter(function (m) { return m.user_id && m.user_id !== UID && m.user_id !== prof.user_id; }).map(function (m) { return { id: m.user_id, name: m.display_name || '구성원' }; }); }
  function nvBox() {
    var N = S.nv || (S.nv = { on: false, ok: {} }), P = nvPeople(), prof = X.profiles.filter(function (p) { return p.id === X.pid; })[0] || {};
    var sw = function (k, t, sub, on) { return '<button type="button" class="opt' + (on ? ' on' : '') + '" data-nvk="' + esc(k) + '" role="switch" aria-checked="' + !!on + '" style="justify-content:space-between"><b>' + esc(t) + '</b><span class="sub">' + sub + '</span></button>'; };
    return sw('*', '고른 사람만 보기', N.on ? '켜짐' : '꺼짐 · 모두 보임', N.on)
      + (N.on ? (P.length ? '<div style="display:flex;flex-direction:column;gap:8px">' + P.map(function (m) { var on = !!N.ok[m.id]; return sw(m.id, m.name, on ? '보임' : '안 보임', on); }).join('') + '</div>' : '')
        + '<span class="sub">' + (prof.user_id === UID ? '고르지 않은 분께는 이 기록과 알림이 가지 않습니다.' : '고르지 않은 분께는 이 기록과 알림이 가지 않습니다. 가계부를 만든 분께는 늘 보입니다.') + '</span>' : '');
  }
  function nvToggle(k) { var N = S.nv || (S.nv = { on: false, ok: {} }); if (k === '*') N.on = !N.on; else N.ok[k] = N.ok[k] ? 0 : 1; var b = $('nvBox'); if (b) b.innerHTML = nvBox(); }
  function famForm(kind, e) {
    var cats = X.cats.filter(function (c) { return (kind === 'revenue' ? c.kind === 'revenue' : c.kind !== 'revenue') && (!c.archived || (e && c.id === e.category_id)); });
    if (!cats.length) return toast('이 공간에 분류가 없습니다');
    S.edit = e ? e.id : null;
    openSheet('<span class="grip"></span><div class="sh-h"><b>' + esc(curSpace() ? curSpace().name : '') + ' · ' + (kind === 'revenue' ? '수입' : '지출') + (e ? ' 수정' : ' 기록') + '</b>' + XB + '</div>'
      /* 「나」 기록 창과 같은 차례 · 모양(2026-11-29 대표 「가족이랑 나의 지출 수입 모듈이 달라」): 금액 → 날짜 → 분류(알약) → 메모, 아래 「취소 · 저장」 */
      + F('fAmt', '금액', e ? numIn('fAmt', e.amount) : amountIn())
      + '<div class="grid2">' + F('fDate', '날짜', e ? '<input id="fDate" type="date" value="' + esc(e.entry_date) + '">' : dateIn())
      + F('fCat', '분류', '<select id="fCat" class="sel">' + cats.map(function (c) { return '<option value="' + c.id + '"' + (e && c.id === e.category_id ? ' selected' : '') + '>' + esc(c.name) + '</option>'; }).join('') + '</select>') + '</div>'
      + F('fMemo', '메모 (선택)', '<input id="fMemo" type="text" maxlength="200" autocomplete="off" placeholder="' + (kind === 'revenue' ? '예: 이번 달 월급' : '예: 동네 마트 장보기') + '" value="' + esc(e && e.memo || '') + '">')
      + (e && e.source_ref ? '<span class="sub">' + (e.created_by === UID ? '내 가계부에서 공유한 기록입니다. 내 가계부에서 수정하면 여기도 함께 바뀝니다.' : '다른 분의 가계부에서 공유된 기록입니다.') + '</span>' : '')
      + (e && e.source_ref && e.created_by === UID && /^book:/.test(e.source_ref) ? '<button type="button" class="btn ghost" data-moveone="' + esc(e.source_ref.slice(5)) + '" data-ds-new="2026-11-22">내 가계부에서 빼고 이 공간으로 이전</button>' : '')
      + famLoanBtn(e)
      + ehBtn(e)
      + (!e && NEWVIS && ENTHIDE && X.loaded ? (function () { S.nv = { on: false, ok: {} }; return '<div class="fld" data-ds-new="2026-11-29"><span style="font-size:14.5px;font-weight:700">이 기록을 볼 수 있는 사람</span><div id="nvBox" style="display:flex;flex-direction:column;gap:8px">' + nvBox() + '</div></div>'; })() : '')
      + '<button type="button" class="btn" data-famsave="' + kind + '">저장</button>'
      + (e && !e.source_ref ? mvBtn('biz:' + e.id) : '')
      + (e ? '<div class="shrow"><button type="button" class="shact del" data-famdel="1"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/></svg><span>' + (e.source_ref && e.created_by === UID ? '이 공간에서 공유 취소' : '삭제') + '</span></button></div>' : '')
      + '<span class="sub" style="text-align:center">이 공간의 가계부에만 저장됩니다.</span>');
  }
  async function famSave(btn) {
    if (S.busy) return; var a = +String(val('fAmt') || '').replace(/[^0-9]/g, '') || 0, d = val('fDate');
    if (!a) return toast('금액을 숫자로 입력해 주시길 바랍니다'); if (!okDate(d)) return toast('날짜를 선택해 주시길 바랍니다');
    S.busy = true; btn.disabled = true;
    try {
      var prof = X.profiles.filter(function (x) { return x.id === X.pid; })[0], ch = { category_id: val('fCat'), entry_date: d, amount: a, memo: val('fMemo') || null };
      var cols = 'id,category_id,entry_date,amount,memo,created_by' + (X.srcOk ? ',source_ref' : '');
      if (S.edit) { var e = X.biz.filter(function (x) { return x.id === S.edit; })[0]; var ru = await sb.from('biz_entries').update(ch).eq('id', S.edit).select(cols).single(); if (ru.error) throw ru.error; Object.assign(e, ru.data); }
      else if (NEWVIS && S.nv && S.nv.on && $('nvBox')) {   /* 고른 사람만: 넣기와 볼 사람 정하기를 서버에서 한 번에 */
        var nu = nvPeople().map(function (m) { return m.id; }).filter(function (k) { return S.nv.ok[k]; });
        var rv = await sb.rpc('biz_entry_add_vis', { p_profile: X.pid, p_category: ch.category_id, p_date: ch.entry_date, p_amount: ch.amount, p_memo: ch.memo || '', p_users: nu }); if (rv.error) throw rv.error;
        X.biz.push(rv.data); X.ehide = X.ehide || {}; X.ehide[rv.data.id] = nu.length; S.busy = false; closeSheet(); render(); return toast(nu.length ? '저장했습니다. 고른 ' + nu.length + '명에게만 보입니다' : '저장했습니다. 나와 가계부를 만든 사람에게만 보입니다');
      }
      else { var ri = await sb.from('biz_entries').insert(Object.assign({ user_id: prof ? prof.user_id : UID, profile_id: X.pid, created_by: UID }, ch)).select(cols).single(); if (ri.error) throw ri.error; X.biz.push(ri.data); }
      S.busy = false; closeSheet(); render(); toast('저장했습니다');
    } catch (er) { S.busy = false; btn.disabled = false; toast(/row-level|permission|42501/.test((er && er.message) || '') ? '이 공간에 기록할 권한이 없습니다' : '저장하지 못했습니다'); }
  }
  async function famDel(btn) {
    if (!btn.getAttribute('data-sure')) { btn.setAttribute('data-sure', '1'); btn.textContent = '한 번 더 누르면 이 공간에서 삭제합니다'; return; }
    if (S.busy) return; S.busy = true; btn.disabled = true;
    try { var tf0 = X.biz.filter(function (x) { return x.id === S.edit; }); var r = await sb.from('biz_entries').delete().eq('id', S.edit).select('id'); if (r.error) throw r.error; if (!r.data || !r.data.length) throw new Error('삭제할 권한이 없습니다'); trashPut('biz', tf0, curSpace() ? curSpace().name : '', X.pid);
      X.biz = X.biz.filter(function (x) { return x.id !== S.edit; }); S.busy = false; closeSheet(); render(); toast('이 공간에서 삭제했습니다. 내 가계부의 기록은 그대로입니다'); }
    catch (er) { S.busy = false; btn.disabled = false; toast((er && er.message && /[가-힣]/.test(er.message)) ? er.message : '삭제하지 못했습니다'); }
  }
  /* 내 가계부에서 공유: 고른 기록만 그 공간 가계부에 복사해 올립니다. 분류는 이름이 같은 분류, 없으면 「기타」(수입은 「수입」) */
  function sharePick(pid) {
    var sp = spaces().filter(function (x) { return ledOf(x) === pid; })[0];
    if (!X.srcOk) return toast('공유 기능을 준비하고 있습니다. 서버 준비가 끝나면 쓸 수 있습니다');
    var done = {}; if (pid === X.pid) X.biz.forEach(function (e) { if (e.source_ref) done[e.source_ref.slice(5)] = 1; });
    var from = monthStart(YM, 2), rows = X.book.filter(function (r) { return r.date >= from && r.category !== 'bizexp'; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    S.share = { pid: pid, sel: {}, mode: 'copy' };
    openSheet('<span class="grip"></span><div class="sh-h"><b>' + esc(sp ? sp.name : '공간') + '에 공유</b>' + XB + '</div>'
      + '<span class="sub">내 가계부에서 이 공간에 보일 기록만 고릅니다. 고른 기록은 이 공간 사람들이 봅니다. 내 가계부에서 수정 · 삭제하면 여기도 함께 바뀝니다.</span>'
      + '<div class="seg2" role="group" aria-label="공유 또는 이전"><button type="button" data-shmode="copy" class="on">공간에 함께 기록 (내 가계부 유지)</button><button type="button" data-shmode="move">공간으로 이전 (내 가계부에서 제외)</button></div>'
      + '<input id="shQ" type="search" placeholder="검색 — 메모 · 분류" aria-label="공유할 기록 검색" style="width:100%;min-height:46px;border-radius:14px;border:1px solid var(--u-hair2);padding:0 14px;background:var(--u-surf);color:var(--u-ink);font:inherit;font-size:16px">'
      + '<div id="shList" class="list">' + (rows.length ? rows.map(function (r) { var inc = r.kind === 'income', on = done[r.id];
          return '<button type="button" class="li" data-shpick="' + esc(r.id) + '" data-q="' + esc(((r.memo || '') + ' ' + (CATN[r.category] || '')).toLowerCase()) + '" aria-pressed="false"' + (on ? ' disabled' : '') + ' style="border:0;background:none;width:100%;text-align:left;cursor:pointer;color:inherit;font:inherit' + (on ? ';opacity:.55' : '') + '"><span class="bdg shck" aria-hidden="true" style="background:none;border:2px solid var(--u-hair2)"></span><span class="t"><b style="font-size:15px">' + esc(r.memo || CATN[r.category] || '기록') + '</b><span class="sub">' + dLabel(r.date) + ' · ' + esc(CATN[r.category] || '') + (on ? ' · 이미 공유함' : '') + '</span></span><b class="' + (inc ? 'pos' : '') + '" style="flex:none">' + (inc ? '+' : '') + W(r.amount) + '</b></button>'; }).join('') : '<span class="sub">최근 3개월 내 가계부 기록이 없습니다.</span>') + '</div>'
      + '<button type="button" class="btn" data-shgo="1" disabled>선택한 기록 공유</button>', true);
  }
  function sharePaint() {
    var n = Object.keys(S.share.sel).length, b = document.querySelector('[data-shgo]'); if (b) { b.disabled = !n; var mv = S.share.mode === 'move'; b.textContent = n ? '고른 ' + n + '건 ' + (mv ? '이전' : '공유') : (mv ? '선택한 기록 이전' : '선택한 기록 공유'); }
    [].forEach.call(document.querySelectorAll('[data-shpick]'), function (x) { var on = !!S.share.sel[x.getAttribute('data-shpick')], ck = x.querySelector('.shck'); x.setAttribute('aria-pressed', on);
      if (ck) { ck.style.cssText = on ? 'background:var(--u-ink);color:var(--u-on);display:grid;place-items:center' : 'background:none;border:2px solid var(--u-hair2)'; ck.innerHTML = on ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg>' : ''; } });
  }
  document.addEventListener('input', function (e) { if (e.target && e.target.id === 'shQ') { var q = (e.target.value || '').trim().toLowerCase(); [].forEach.call(document.querySelectorAll('[data-shpick]'), function (x) { x.hidden = !!q && x.getAttribute('data-q').indexOf(q) < 0; }); } }, true);
  /* ---------- 다른 공간으로 옮기기(2026-11-23 대표 「나 · 가족 · 모임 · 사업 모두 내가 잘못 입력한 경우 이동할 수 있게」) ----------
     기록 수정 창의 「다른 공간으로 옮기기」 → 옮길 공간 고르기 → 같은 단추를 한 번 더 눌러야 옮김.
     옮길 곳에 먼저 새로 만들고, 그다음 원래 자리에서 지웁니다(지우기가 안 되면 새로 만든 것을 되돌려 두 번 남지 않게). 원래 줄은 휴지통에 보관.
     할부 · 계획과 이어진 줄 · 사업 생활비 인출 · 공유로 올라온 줄은 옮기지 않습니다(그쪽에서 고쳐야 어긋나지 않음). */
  function mvRo(nm) { nm = String(nm || ''); var cc = nm.charCodeAt(nm.length - 1) - 0xAC00, j = cc >= 0 && cc < 11172 ? cc % 28 : 0; return nm + (j === 0 || j === 8 ? '로' : '으로'); }
  function mvBtn(src) { return '<div class="shrow"><button type="button" class="shact" data-mvrec="' + esc(src) + '"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h13M13 7l5 5-5 5"/><path d="M4 6v12" opacity=".5"/></svg><span>다른 공간으로 옮기기</span><i aria-hidden="true">›</i></button></div>'; }   /* 2026-11-23 대표 「디자인 개선」: 떠 있던 알약 단추 → 창 아래 줄 단추(.shact) */
  function mvTargets(src) {
    var here = src.indexOf('book:') === 0 ? 'me' : X.pid, seen = {};
    return spaces().filter(function (x) {
      if (x.all) return false;
      if (x.kind === 'me') return here !== 'me' && !seen.me && (seen.me = 1);
      var l = ledOf(x); if (!l || l === here || seen[l]) return false; seen[l] = 1; return true;
    });
  }
  function mvWhy(src) {
    var id = src.slice(src.indexOf(':') + 1);
    if (src.indexOf('book:') === 0) {
      var r = X.book.filter(function (x) { return x.id === id; })[0]; if (!r) return '기록을 찾지 못했습니다';
      if (r.inst) return '할부로 남긴 기록은 옮길 수 없습니다. 할부를 지우고 그 공간에서 다시 기록해 주시길 바랍니다';
      if (r.link) return '사업 생활비 인출 기록은 옮길 수 없습니다';
      if (planLinked(r.id).length) return '계획과 이어진 기록은 옮길 수 없습니다. 계획에서 연결을 끊은 뒤 옮겨 주시길 바랍니다';
      return '';
    }
    var e = X.biz.filter(function (x) { return x.id === id; })[0]; if (!e) return '기록을 찾지 못했습니다';
    if (e.source_ref) return '내 가계부에서 공유한 기록은 내 가계부 쪽에서 옮기거나 공유를 취소해 주시길 바랍니다';
    if (X.items.some(function (i) { return i.note === 'biz:' + e.id; })) return '계획과 이어진 기록은 옮길 수 없습니다. 계획에서 연결을 끊은 뒤 옮겨 주시길 바랍니다';
    return '';
  }
  function mvSheet(src) {
    var why = mvWhy(src); if (why) return toast(why);
    var T = mvTargets(src); if (!T.length) return toast('옮길 수 있는 다른 공간이 없습니다');
    S.mvsrc = src;
    openSheet('<span class="grip"></span><div class="sh-h"><b>어느 공간으로 옮깁니까?</b>' + XB + '</div>'
      + T.map(function (x) { return '<button type="button" class="opt" data-mvrecto="' + esc(x.id) + '">' + avatar(x.kind, 36, x.id) + '<span style="flex:1;display:flex;flex-direction:column;text-align:left"><b>' + esc(x.name) + '</b>' + (spKindName(x) !== x.name ? '<span class="sub">' + esc(spKindName(x)) + '</span>' : '') + '</span><span aria-hidden="true">›</span></button>'; }).join('')
      + '<span class="sub" style="text-align:center">원래 공간의 기록은 휴지통에 보관됩니다.</span>');
  }
  async function mvCats(pid) { var rc = await sb.from('biz_categories').select('id,kind,name,archived').eq('profile_id', pid); if (rc.error) throw rc.error; return (rc.data || []).filter(function (c) { return !c.archived; }); }
  function mvPick(cs, inc, nm) {
    var ok = function (c) { return inc ? c.kind === 'revenue' : c.kind !== 'revenue'; };
    return cs.filter(function (c) { return ok(c) && c.name === nm; })[0] || cs.filter(function (c) { return ok(c) && c.name === '기타'; })[0] || cs.filter(ok)[0] || null;
  }
  async function mvDo(sid, btn) {
    var src = S.mvsrc, sp = spById(sid); if (!src || !sp || S.busy) return;
    if (btn.getAttribute('data-ok') !== '1') { [].forEach.call(document.querySelectorAll('[data-mvrecto][data-ok]'), function (x) { x.removeAttribute('data-ok'); var m = x.querySelector('.mvok'); if (m) m.remove(); }); btn.setAttribute('data-ok', '1'); var bb = btn.querySelector('b'); if (bb) bb.parentNode && !bb.parentNode.querySelector('.mvok') && bb.insertAdjacentHTML('afterend', '<span class="mvok">한 번 더 누르면 옮깁니다</span>'); return; }
    var why = mvWhy(src); if (why) return toast(why);
    var isBook = src.indexOf('book:') === 0, id = src.slice(src.indexOf(':') + 1);
    var r = isBook ? X.book.filter(function (x) { return x.id === id; })[0] : null, e = isBook ? null : X.biz.filter(function (x) { return x.id === id; })[0];
    var inc = isBook ? r.kind === 'income' : catKind(e.category_id) === 'revenue';
    var catName = isBook ? (CATN[r.category] || '') : ((X.cats.filter(function (c) { return c.id === e.category_id; })[0] || {}).name || '');
    var amount = Math.round(+(isBook ? r.amount : e.amount) || 0), date = String(isBook ? r.date : e.entry_date).slice(0, 10), memo = (isBook ? r.memo : e.memo) || '';
    S.busy = true; btn.disabled = true;
    var made = null;
    try {
      /* 1) 옮길 곳에 새로 만들기 */
      if (sp.kind === 'me') {
        var L = inc ? INC : EXP, hit = L.filter(function (c) { return c[1] === catName; })[0];
        made = { book: await addBook(inc ? 'income' : 'expense', date, amount, hit ? hit[0] : (inc ? 'etc_in' : 'etc'), memo || catName) };
      } else {
        var pid = ledOf(sp), cs = await mvCats(pid), c = mvPick(cs, inc, catName); if (!c) throw new Error('옮길 공간에 맞는 분류가 없습니다');
        var pf = X.profiles.filter(function (p) { return p.id === pid; })[0];
        var ri = await sb.from('biz_entries').insert({ user_id: pf ? pf.user_id : UID, profile_id: pid, category_id: c.id, entry_date: date, amount: amount, memo: (memo || catName).slice(0, 200) || null, created_by: UID }).select('id'); if (ri.error) throw ri.error;
        made = { biz: ri.data && ri.data[0] && ri.data[0].id };
      }
      /* 2) 원래 자리에서 지우기(휴지통에 보관) */
      if (isBook) { await syncOp('book', id, null, true); trashPut('book', [r], '다른 공간으로 옮김'); X.book = X.book.filter(function (x) { return x.id !== id; }); await shareFollow(id, null, true); }
      else { var rd = await sb.from('biz_entries').delete().eq('id', id).select('id,profile_id,category_id,entry_date,amount,memo,created_by,source_ref'); if (rd.error) throw rd.error; if (!rd.data || !rd.data.length) throw new Error('원래 공간에서 지울 권한이 없습니다'); trashPut('biz', rd.data, '다른 공간으로 옮김', rd.data[0].profile_id); X.biz = X.biz.filter(function (x) { return x.id !== id; }); }
      S.busy = false; S.mvsrc = null; closeSheet(); render();
      toast(mvRo(sp.name) + ' 옮겼습니다');
    } catch (er) {
      /* 새로 만든 것은 되돌림 — 두 번 남지 않게 */
      try { if (made && made.book) { await syncOp('book', made.book.id, null, true); X.book = X.book.filter(function (x) { return x.id !== made.book.id; }); } if (made && made.biz) await sb.from('biz_entries').delete().eq('id', made.biz); } catch (eR) {}
      S.busy = false; btn.disabled = false; btn.removeAttribute('data-ok');
      toast((er && er.message && /[가-힣]/.test(er.message)) ? er.message : '옮기지 못했습니다. 잠시 뒤 다시 해 주시길 바랍니다');
    }
  }
  async function shareTo(pid, ids) {
    var rc = await sb.from('biz_categories').select('id,kind,name,archived').eq('profile_id', pid); if (rc.error) throw rc.error;
    var cs = (rc.data || []).filter(function (c) { return !c.archived; }), pf = X.profiles.filter(function (p) { return p.id === pid; })[0];
    var pick = function (r) { var inc = r.kind === 'income', nm = CATN[r.category] || '', same = cs.filter(function (c) { return c.name === nm && (inc ? c.kind === 'revenue' : c.kind !== 'revenue'); })[0];
      return same || cs.filter(function (c) { return inc ? c.kind === 'revenue' : c.name === '기타' && c.kind !== 'revenue'; })[0] || cs.filter(function (c) { return inc ? c.kind === 'revenue' : c.kind !== 'revenue'; })[0]; };
    var rows = ids.map(function (id) { var r = X.book.filter(function (x) { return x.id === id; })[0]; if (!r) return null; var c = pick(r); if (!c) return null;
      return { user_id: pf ? pf.user_id : UID, profile_id: pid, category_id: c.id, entry_date: r.date, amount: Math.round(+r.amount || 0), memo: (r.memo || CATN[r.category] || '').slice(0, 200) || null, created_by: UID, source_ref: 'book:' + r.id }; }).filter(Boolean);
    if (!rows.length) throw new Error('공유할 기록의 분류를 이 공간에서 찾지 못했습니다');
    var ex = await sb.from('biz_entries').select('source_ref').eq('profile_id', pid).in('source_ref', rows.map(function (x) { return x.source_ref; })); if (ex.error) throw ex.error;
    var have = {}; (ex.data || []).forEach(function (x) { have[x.source_ref] = 1; }); rows = rows.filter(function (x) { return !have[x.source_ref]; }); if (!rows.length) return 0;
    var ri = await sb.from('biz_entries').insert(rows).select('id,category_id,entry_date,amount,memo,created_by,source_ref'); if (ri.error) throw ri.error;
    if (pid === X.pid) (ri.data || []).forEach(function (e) { if (!X.biz.some(function (x) { return x.id === e.id; })) X.biz.push(e); });
    return (ri.data || []).length;
  }
  /* 이전(2026-11-22 대표 「공유면 복제, 이전은 내 기록에서 아예 가족 기록으로」): 공간 가계부의 내 공유 줄을 공간 기록으로 바꾸고(source_ref 비움 — 더는 내 가계부를 따라가지 않음),
     내 가계부의 원래 줄은 지웁니다. 그래서 「나」와 공간에 같은 돈이 두 번 보이지 않습니다. 이용자가 「이전」을 직접 눌렀을 때만 */
  async function moveShared(pid, bookIds) {
    bookIds = (bookIds || []).filter(Boolean); if (!bookIds.length) return 0;
    var refs = bookIds.map(function (id) { return 'book:' + id; });
    var rs = await sb.from('biz_entries').select('id,source_ref').eq('profile_id', pid).eq('created_by', UID).in('source_ref', refs); if (rs.error) throw rs.error;
    var have = rs.data || []; if (!have.length) return 0;
    var ru = await sb.from('biz_entries').update({ source_ref: null }).in('id', have.map(function (x) { return x.id; })).eq('created_by', UID).select('id'); if (ru.error) throw ru.error;
    var moved = {}; (ru.data || []).forEach(function (x) { moved[x.id] = 1; });
    X.biz.forEach(function (e) { if (moved[e.id]) e.source_ref = null; });
    /* 공간 쪽 바꾸기가 된 줄만 내 가계부에서 지웁니다(안 된 줄은 그대로 둠) */
    var gone = have.filter(function (x) { return moved[x.id]; }).map(function (x) { return x.source_ref.slice(5); });
    if (!gone.length) return 0;
    for (var i = 0; i < gone.length; i += 40) { await syncOps(gone.slice(i, i + 40).map(function (id) { return ['book', id, null, true]; })); }
    X.book = X.book.filter(function (r) { return gone.indexOf(r.id) < 0; });
    /* 계획 항목이 옮긴 줄과 이어져 있었으면 공간 가계부 줄로 다시 이어 둠(2026-11-23 — 안 그러면 계획에서 「지출에도 기록하기」가 다시 떠 두 번 남을 수 있음) */
    for (var j = 0; j < have.length; j++) { var hv = have[j]; if (!moved[hv.id]) continue;
      var its = X.items.filter(function (it) { return it.note === hv.source_ref; }); if (!its.length) continue;
      try { var rr = await sb.from('ds_proj_items').update({ note: 'biz:' + hv.id }).eq('note', hv.source_ref).select('id'); if (!rr.error) its.forEach(function (it) { it.note = 'biz:' + hv.id; }); } catch (eR) {} }
    return (ru.data || []).length;
  }
  function myShared(pid) { return (pid === X.pid ? X.biz : []).filter(function (e) { return e.source_ref && /^book:/.test(e.source_ref) && e.created_by === UID && X.book.some(function (r) { return 'book:' + r.id === e.source_ref; }); }); }
  /* 공간 대시보드 위: 내 가계부와 겹치는(공유한) 줄이 있으면 한 번에 이전 — 두 번 눌러야 실행 */
  /* 중복으로 보이는 기록(2026-11-23 대표 「개선 필요한 건 다」): 이 공간 가계부의 지출과 내 가계부(「나」)의 지출이 같은 날 · 같은 금액이고 서로 이어져 있지 않으면 알려 줌.
     「내 가계부에서 제외」(두 번 눌러야 · 휴지통에 보관) 또는 「중복 아님」(이 기기에서 다시 묻지 않음). 저절로 지우지 않음 */
  function dupIgnKey() { return 'semteo.dupign.' + (UID || 'x'); }
  function dupIgn() { try { return JSON.parse(localStorage.getItem(dupIgnKey()) || '{}') || {}; } catch (e) { return {}; } }
  function dupPairs() {
    if (!X.pid) return []; var ign = dupIgn(), from = monthStart(YM, 2), linked = {}, used = {};
    X.biz.forEach(function (e) { if (e.source_ref && /^book:/.test(e.source_ref)) linked[e.source_ref.slice(5)] = 1; });
    var out = [];
    X.biz.forEach(function (e) {
      var k = catKind(e.category_id); if (k !== 'expense' && k !== 'cogs') return; if (e.source_ref || !e.entry_date || String(e.entry_date) < from || !(+e.amount > 0)) return;
      var r = X.book.filter(function (b) { return b.kind === 'expense' && !linked[b.id] && !used[b.id] && b.date === String(e.entry_date).slice(0, 10) && +b.amount === +e.amount && !ign[b.id + '|' + e.id]; })[0];
      if (r) { used[r.id] = 1; out.push({ b: r, e: e }); }
    });
    return out;
  }
  function dupCard() {
    var L = dupPairs(); if (!L.length) return '';
    return '<div class="card" style="gap:8px" data-ds-new="2026-11-23"><b style="font-size:15px">중복으로 보이는 기록 ' + L.length + '건</b><span class="sub">이 공간 가계부와 내 가계부(「나」)에 같은 날 · 같은 금액 지출이 따로 있습니다. 같은 지출이면 「내 가계부에서 제외」를 누르시길 바랍니다(지운 기록은 휴지통에서 30일 동안 복원할 수 있습니다).</span>'
      + '<div class="list">' + L.slice(0, 8).map(function (p) {
        return '<div class="li" style="gap:8px;flex-wrap:wrap"><span class="t" style="flex:1 1 100%"><b style="font-size:14.5px">' + esc(p.b.memo || CATN[p.b.category] || '지출') + ' · ' + W(+p.b.amount) + '</b><span class="sub">' + dLabel(p.b.date) + ' · 이 공간: ' + esc(p.e.memo || (X.cats.filter(function (c) { return c.id === p.e.category_id; })[0] || {}).name || '기록') + '</span></span>'
          + '<span style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;width:100%"><button type="button" class="pill" data-dupign="' + esc(p.b.id + '|' + p.e.id) + '">중복 아님</button><button type="button" class="pill" data-dupdel="' + esc(p.b.id) + '">내 가계부에서 제외</button></span></div>'; }).join('') + '</div></div>';
  }
  async function dupDel(btn) {
    var id = btn.getAttribute('data-dupdel'); if (S.busy) return;
    if (btn.getAttribute('data-armed') !== '1') { btn.setAttribute('data-armed', '1'); btn.textContent = '한 번 더 누르면 제외합니다'; return; }
    var r0 = X.book.filter(function (r) { return r.id === id; }); if (!r0.length) return;
    S.busy = true; btn.disabled = true;
    try { await syncOp('book', id, null, true); trashPut('book', r0, '중복 기록'); X.book = X.book.filter(function (r) { return r.id !== id; }); await shareFollow(id, null, true); S.busy = false; render(); toast('내 가계부에서 뺐습니다. 휴지통에서 되살릴 수 있습니다'); }
    catch (er) { S.busy = false; btn.disabled = false; toast((er && er.message && /[가-힣]/.test(er.message)) ? er.message : '제외하지 못했습니다'); }
  }
  /* 같은 가계부 안의 중복(2026-11-29 대표 「중복된 기록이 생기면 메시지를 띄워 하나만 남길지 · 그대로 둘지 선택」):
     같은 날 · 같은 금액 · 같은 분류인 두 줄 — 적은 사람이 다르면 그것만으로, 같은 사람이면 메모까지 같을 때만 묻습니다(할부 · 공유해 올린 줄은 빼고).
     창(sheetDup)은 하루에 한 번, 고르지 않고 닫으면 대시보드의 「중복으로 보이는 기록」 칸에 남습니다. 저절로 지우지 않고, 「하나만 남기기」는 두 번 눌러야 · 휴지통 30일 */
  function dupSame() {
    var ign = dupIgn(), from = monthStart(YM, 2), out = [], seen = {}, nm = function (v) { return String(v || '').replace(/\s+/g, '').toLowerCase(); };
    var push = function (k, a, b) { var key = k + ':' + [a.id, b.id].sort().join('|'); if (ign[key] || seen[a.id] || seen[b.id]) return; seen[a.id] = seen[b.id] = 1; out.push({ k: k, key: key, a: a, b: b }); };
    if (S.sp !== 'me' && X.pid) {
      var L = X.biz.filter(function (e) { return e.entry_date && String(e.entry_date) >= from && +e.amount > 0 && !e.source_ref && !/\(할부/.test(e.memo || ''); }), g = {};
      L.forEach(function (e) { var k = String(e.entry_date).slice(0, 10) + '|' + (+e.amount) + '|' + e.category_id; (g[k] = g[k] || []).push(e); });
      Object.keys(g).forEach(function (k) { var a = g[k]; for (var i = 0; i < a.length; i++) for (var j = i + 1; j < a.length; j++) { if (a[i].created_by !== a[j].created_by || nm(a[i].memo) === nm(a[j].memo)) { var mineI = a[i].created_by === UID && a[j].created_by !== UID; push('biz', mineI ? a[j] : a[i], mineI ? a[i] : a[j]); } }   /* a = 남는 줄, b = 빼는 줄 — 한쪽만 내 기록이면 내 기록을 뺌(남의 기록은 삭제 권한이 있을 때만 서버가 허락) */ });
    } else if (S.sp === 'me') {
      var B = X.book.filter(function (r) { return r.date && r.date >= from && +r.amount > 0 && (r.kind === 'expense' || r.kind === 'income') && !/\(할부/.test(r.memo || ''); }), h = {};
      B.forEach(function (r) { var k = r.date + '|' + (+r.amount) + '|' + r.kind + '|' + (r.category || ''); (h[k] = h[k] || []).push(r); });
      Object.keys(h).forEach(function (k) { var a = h[k]; for (var i = 0; i < a.length; i++) for (var j = i + 1; j < a.length; j++) { if (nm(a[i].memo) === nm(a[j].memo)) push('book', a[i], a[j]); } });
    }
    return out;
  }
  function dupWho(uid) { if (!uid || uid === UID) return '내 기록'; var m = (X.bizMem || []).filter(function (x) { return x.user_id === uid; })[0]; return (m && m.display_name ? m.display_name : '구성원') + ' 님 기록'; }
  function dupRowTx(p, r) {
    if (p.k === 'biz') return '<span class="t"><b style="font-size:14.5px">' + esc(r.memo || (X.cats.filter(function (c) { return c.id === r.category_id; })[0] || {}).name || '기록') + ' · ' + W(+r.amount) + '</b><span class="sub">' + dLabel(String(r.entry_date).slice(0, 10)) + ' · ' + esc(dupWho(r.created_by)) + '</span></span>';
    return '<span class="t"><b style="font-size:14.5px">' + esc(r.memo || CATN[r.category] || (r.kind === 'income' ? '수입' : '지출')) + ' · ' + W(+r.amount) + '</b><span class="sub">' + dLabel(r.date) + ' · ' + esc(CATN[r.category] || '') + '</span></span>';
  }
  function dupSameList(L) {
    return L.slice(0, 6).map(function (p) {
      return '<div class="li" style="gap:8px;flex-wrap:wrap;align-items:flex-start" data-dupsrow="' + esc(p.key) + '"><span style="flex:1 1 100%;display:flex;flex-direction:column;gap:6px"><span style="display:flex;gap:8px;align-items:center"><span class="tag" style="flex:none;background:var(--u-soft);color:var(--u-acc)">남김</span>' + dupRowTx(p, p.a) + '</span><span style="display:flex;gap:8px;align-items:center;opacity:.72"><span class="tag" style="flex:none;background:var(--u-bg);color:var(--u-mid)">뺄 기록</span>' + dupRowTx(p, p.b) + '</span></span>'
        + '<span style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;width:100%"><button type="button" class="pill" data-dupskeep="' + esc(p.key) + '">그대로 두기</button><button type="button" class="pill" data-dupsone="' + esc(p.key) + '">하나만 남기기</button></span></div>'; }).join('');
  }
  function dupSameCard() {
    var L = dupSame(); if (!L.length) return '';
    return '<div class="card" style="gap:8px" data-ds-new="2026-11-29" data-no-fold="1"><b style="font-size:15px">중복으로 보이는 기록 ' + L.length + '건</b><span class="sub">같은 날 · 같은 금액 · 같은 분류로 두 번 남은 기록입니다.</span><div class="list">' + dupSameList(L) + '</div></div>';
  }
  function dupAskKey() { return 'semteo.dupask.' + (UID || 'x'); }
  function dupAsk() {
    try {
      if (!X.loaded || !UID || window.top !== window || ledNoView()) return;
      var L = dupSame(); if (!L.length) return;
      var sig = TODAY + '|' + (S.spid || S.sp); if (localStorage.getItem(dupAskKey()) === sig) return;
      if (!$('sheetWrap').hidden || document.querySelector('.ds-help-intro,#ds-help-intro,.dsq[open],#fam-sh,#ds-load,#gr-pick,.dsv-ov,#ds-acsh,#t1-ov,.t1-ov')) return;
      localStorage.setItem(dupAskKey(), sig); sheetDup();
    } catch (e) {}
  }
  function sheetDup() {
    var L = dupSame(); if (!L.length) { if ($('dupSheet')) closeSheet(); return; }
    openSheet('<span class="grip"></span><div class="sh-h"><b>중복으로 보이는 기록 ' + L.length + '건</b>' + XB + '</div><span class="sub" id="dupSheet">같은 기록이 두 번 남은 것으로 보입니다. 하나만 남길지, 그대로 둘지 골라 주시길 바랍니다. 뺀 기록은 휴지통에서 30일 동안 복원할 수 있습니다.</span><div class="list">' + dupSameList(L) + '</div><button type="button" class="btn ghost" data-close="1">나중에 고르기</button>');
  }
  function dupAfter() { render(); if ($('dupSheet')) sheetDup(); }
  function dupKeep(key) { var ig = dupIgn(); ig[key] = 1; try { localStorage.setItem(dupIgnKey(), JSON.stringify(ig)); } catch (e) {} dupAfter(); toast('그대로 두었습니다. 다시 묻지 않습니다'); }
  async function dupOne(btn) {
    var key = btn.getAttribute('data-dupsone'), p = dupSame().filter(function (x) { return x.key === key; })[0]; if (!p || S.busy) return;
    if (btn.getAttribute('data-armed') !== '1') { btn.setAttribute('data-armed', '1'); btn.textContent = '한 번 더 누르면 하나만 남깁니다'; return; }
    S.busy = true; btn.disabled = true;
    try {
      if (p.k === 'biz') {
        var gone = p.b;
        var r = await sb.from('biz_entries').delete().eq('id', gone.id).select('id'); if (r.error) throw r.error;
        if (!r.data || !r.data.length) throw new Error('이 기록을 삭제할 권한이 없습니다. 기록한 분께 부탁하시길 바랍니다');
        trashPut('biz', [gone], curSpace() ? curSpace().name : '', X.pid); X.biz = X.biz.filter(function (x) { return x.id !== gone.id; });
      } else {
        await syncOp('book', p.b.id, null, true); trashPut('book', [p.b], '중복 기록'); X.book = X.book.filter(function (x) { return x.id !== p.b.id; }); await shareFollow(p.b.id, null, true);
      }
      S.busy = false; dupAfter(); toast('하나만 남겼습니다. 휴지통에서 되살릴 수 있습니다');
    } catch (er) { S.busy = false; btn.disabled = false; btn.removeAttribute('data-armed'); btn.textContent = '하나만 남기기'; toast((er && er.message && /[가-힣]/.test(er.message)) ? er.message : '빼지 못했습니다'); }
  }
  function moveAllCard() {
    var L = myShared(X.pid); if (!L.length || !X.pid) return '';
    var sum = L.reduce(function (t, e) { return t + (+e.amount || 0); }, 0);
    return '<div class="card hl" style="gap:8px" data-ds-new="2026-11-22"><b style="font-size:15px">내 가계부와 중복된 기록 ' + L.length + '건 · ' + W(sum) + '</b><span class="sub">「내 가계부에서 공유」로 올린 기록은 「나」와 이 공간에 함께 보여 합계가 두 번 셀 수 있습니다. 이전하면 내 가계부에서 빠지고 이 공간 기록으로만 남습니다.</span><button type="button" class="btn ghost" data-moveall="' + esc(X.pid) + '">모두 이 공간으로 이전</button></div>';
  }
  /* 내 가계부에서 수정 · 삭제하면 내가 공유해 올린 것도 따라갑니다(내가 올린 줄만) */
  /* 계획에 불러온 지출도 따라 바뀜(2026-11-20 대표 「ㅇㅇ」): 가계부 줄을 고치면 그 줄을 불러온 계획 지출(note 'book:번호')의 이름 · 금액 · 날짜도 같이,
     가계부 줄을 삭제하면 계획의 그 줄도 함께 뺍니다(이용자가 가계부에서 직접 두 번 눌러 삭제했을 때만) */
  /* 계획 항목 ↔ 가계부 줄 따라가기(2026-11-23 대표 「연동된 게 많아서 한쪽에서 처리하면 다른 쪽은 막아 줘야」):
     ref 는 'book:번호'(내 가계부) 또는 'biz:번호'(공간 가계부). 가계부에서 불러온 줄(link_svc asset)은 이름 · 금액 · 날짜를 함께 바꾸고, 지우면 계획에서도 지움.
     계획에서 직접 만든 항목은 금액 · 날짜만 맞추고, 가계부 줄이 지워지면 항목은 남기고 이음만 풂(다시 「지출에도 기록하기」를 할 수 있게) */
  function planLinked(id) { return X.items.filter(function (i) { return i.note === 'book:' + id; }); }
  async function itemFollow(ref, r, gone) {
    var ls = X.items.filter(function (i) { return i.note === ref; }); if (!ls.length) return 0;
    var n = 0;
    for (var k = 0; k < ls.length; k++) { var it = ls[k];
      try {
        if (gone) {
          if (it.link_svc === 'asset') { var d0 = await sb.from('ds_proj_items').delete().eq('id', it.id).select('id'); if (d0.error) throw d0.error; if (d0.data && d0.data.length) { X.items = X.items.filter(function (x) { return x.id !== it.id; }); n++; } }
          else { var c0 = await sb.from('ds_proj_items').update({ note: null }).eq('id', it.id).select('id'); if (c0.error) throw c0.error; if (c0.data && c0.data.length) { it.note = null; n++; } }
        } else {
          var up = { amount: Math.round(+r.amount || 0), due_on: r.date }; if (it.link_svc === 'asset' && r.title) up.title = String(r.title).slice(0, 120);
          if (+it.amount === up.amount && it.due_on === up.due_on && (!up.title || up.title === it.title)) continue;
          var u0 = await sb.from('ds_proj_items').update(up).eq('id', it.id).select('id'); if (u0.error) throw u0.error; if (u0.data && u0.data.length) { Object.assign(it, up); n++; }
        }
      } catch (e) { toast('계획에 이어진 항목은 바꾸지 못했습니다. 계획 화면에서 확인해 주시길 바랍니다'); }
    }
    return n;
  }
  function planFollow(id, r, gone) { return itemFollow('book:' + id, gone ? null : { amount: r.amount, date: r.date, title: r.memo || CATN[r.category] || '지출' }, gone); }
  async function shareFollow(id, r, gone) {
    await planFollow(id, r, gone);
    if (!X.srcOk || !id) return;
    try {
      var q = sb.from('biz_entries'); var ref = 'book:' + id;
      if (gone) await q.delete().eq('source_ref', ref).eq('created_by', UID);
      else await q.update({ entry_date: r.date, amount: Math.round(+r.amount || 0), memo: (r.memo || CATN[r.category] || '').slice(0, 200) || null }).eq('source_ref', ref).eq('created_by', UID);
      X.biz.forEach(function (e) { if (e.source_ref === ref && e.created_by === UID && !gone) { e.entry_date = r.date; e.amount = r.amount; e.memo = r.memo || CATN[r.category] || null; } });
      if (gone) X.biz = X.biz.filter(function (e) { return !(e.source_ref === ref && e.created_by === UID); });
    } catch (e) {}
  }
  function weeks(ym) {
    var out = [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0]];
    X.biz.forEach(function (e) { if (!inYM(e.entry_date, ym)) return; var w = Math.min(4, Math.floor((+e.entry_date.slice(8, 10) - 1) / 7)), k = catKind(e.category_id); if (k === 'revenue') out[w][0] += +e.amount; else if (k) out[w][1] += +e.amount; });
    if (!out[4][0] && !out[4][1]) out.pop();
    return out;
  }
  function vStore() {
    if (X.err.biz && !X.profiles.length) return errNote(['biz']);
    if (!X.pid) return noBiz() + plansBlock('store');
    var rv = bizRev(), cs = bizCost(), wk = weeks(YM), mx = Math.max.apply(null, wk.map(function (w) { return Math.max(w[0], w[1]); }).concat([1]));
    var bars = wk.map(function (w) { return '<div style="display:flex;gap:4px;align-items:flex-end;justify-content:center;height:100%"><span style="width:14px;height:' + PCT(w[0], mx) + '%;background:var(--s-store);border-radius:4px 4px 0 0"></span><span style="width:14px;height:' + PCT(w[1], mx) + '%;background:var(--s-store-2);border-radius:4px 4px 0 0"></span></div>'; }).join('');
    var prof = X.profiles.filter(function (p) { return p.id === X.pid; })[0] || {}, taken = drawTaken();
    return moveAllCard() + dupCard() + '<div class="card" data-fold-label="이번 달 매출 · 비용"><div class="row"><b style="font-size:15px">' + esc(prof.name || '내 사업') + '</b><span class="sub">' + mLabel(YM) + '</span></div><div class="grid2 kv3" style="grid-template-columns:repeat(3,minmax(0,1fr))"><span style="display:flex;flex-direction:column"><span class="sub">매출</span><b class="mid">' + W(rv) + '</b></span><span style="display:flex;flex-direction:column"><span class="sub">비용</span><b class="mid">' + W(cs) + '</b></span><span style="display:flex;flex-direction:column"><span class="sub">손익</span><b class="mid" style="color:' + (rv - cs < 0 ? 'var(--u-err)' : 'var(--s-store)') + '">' + W(rv - cs) + '</b></span></div>'
      + '<div role="img" aria-label="주별 매출과 비용" style="display:grid;grid-template-columns:repeat(' + wk.length + ',minmax(0,1fr));gap:10px;align-items:end;height:110px;border-bottom:1px solid var(--u-hair);padding:0 6px">' + bars + '</div>'
      + '<div style="display:grid;grid-template-columns:repeat(' + wk.length + ',minmax(0,1fr));font-size:12px;color:var(--u-ink2);text-align:center">' + wk.map(function (w, i) { return '<span>' + (i + 1) + '주</span>'; }).join('') + '</div>'
      + '<div class="legend" style="grid-template-columns:auto auto;justify-content:start;gap:4px 14px"><span><b style="background:var(--s-store)"></b>매출</span><span><b style="background:var(--s-store-2)"></b>비용</span></div>'
      + '<button type="button" class="lnk" data-mgo="biz" style="align-self:flex-start">기록 전체 보기 ›</button></div>' + profitCard()
      + (function () { var dl = drawList(YM);   /* 인출은 할 때마다 한 줄씩 쌓입니다(2026-11-20 대표 「인출 내역도 쌓이는 거 맞지」) */
        return '<div class="card"><b class="mid">생활비 인출 <details class="dsq"><summary aria-label="설명 보기">?</summary><div>사업 비용으로 세지 않고, 내 가계부 수입(사업소득)으로 한 번만 남깁니다. 인출 창에서 「함께 보기」를 고른 인출만 이 사업 공간 사람에게 날짜 · 금액이 보입니다.</div></details></b><div class="row"><span>이번 달 내 가계부 반영액</span><b>' + W(taken) + '</b></div>'
          + (dl.length ? '<div class="list" data-ds-new="2026-11-20">' + dl.map(function (r) { return '<button type="button" class="li" data-drawed="' + esc(r.id) + '" style="border:0;background:none;width:100%;text-align:left;cursor:pointer;color:inherit;font:inherit"><span class="t"><span style="font-size:15px">' + esc(dLabel(r.date)) + ' 인출</span><span class="sub">내 가계부 수입 · 사업소득' + (drawShared(r.id) ? ' · 함께 보기' : '') + '</span></span><b>' + W(r.amount) + '</b></button>'; }).join('') + '</div>' : '')
          + (function () { var ot = drawOthers(YM); if (!ot.length) return ''; var sum = ot.reduce(function (t, r) { return t + (+r.data.a || 0); }, 0);
            return '<div class="row" style="border-top:1px solid var(--u-hair);padding-top:8px"><span>함께 쓰는 사람의 인출</span><b>' + W(sum) + '</b></div><div class="list" data-ds-new="2026-11-25">' + ot.map(function (r) { return '<div class="li"><span class="t"><span style="font-size:15px">' + esc(dLabel(r.data.d)) + ' · ' + esc(memName(r.owner_id)) + '</span><span class="sub">그 사람의 내 가계부 수입</span></span><b>' + W(r.data.a) + '</b></div>'; }).join('') + '</div>'; })()
          + '<span class="sub">내 가계부 수입으로 남는 기록이며, 실제 계좌의 돈은 움직이지 않습니다.</span><button type="button" class="btn" data-draw="1">인출 기록</button></div>'; })()
      + plansBlock('store') + upcoming('store') + errNote(['biz']);
  }
  /* 영업이익: 매출 − 원가 − 비용(매출·손익과 같은 나눔) */
  function profitCard() {
    var rv = bizRev(), cg = bizSum(YM, ['cogs']), ex = bizSum(YM, ['expense']), gp = rv - cg, op = gp - ex;
    var row = function (l, v, b, c) { return '<div class="row" style="border-top:1px solid var(--u-hair);padding-top:8px"><span' + (b ? ' style="font-weight:800"' : '') + '>' + l + '</span><b style="' + (c ? 'color:' + c : '') + '">' + W(v) + '</b></div>'; };
    var by = {}; X.biz.forEach(function (e) { if (!inYM(e.entry_date)) return; var c = X.cats.filter(function (x) { return x.id === e.category_id; })[0]; if (!c || c.kind === 'revenue') return; by[c.name] = (by[c.name] || 0) + +e.amount; });
    var top = Object.keys(by).sort(function (a, b) { return by[b] - by[a]; }).slice(0, 4);
    return '<div class="card" style="gap:6px"><b style="font-size:15px">' + mLabel(YM) + ' 영업이익</b>' + row('매출', rv) + row('원가', -cg) + row('매출총이익', gp, true) + row('비용', -ex) + row('영업이익', op, true, op < 0 ? 'var(--u-err)' : 'var(--s-store)')
      + (rv ? '<span class="sub">영업이익률 ' + Math.round(op / rv * 100) + '%</span>' : '')
      + (top.length ? '<span class="sub" style="margin-top:4px">지출 상위 분류: ' + top.map(function (k) { return esc(k) + ' ' + W(by[k]); }).join(' · ') + '</span>' : '')
      + '<span class="sub">세금은 넣지 않은 금액입니다(참고용).</span></div>';
  }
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
  /* ---------- 목표(2026-11-20 대표 「예산 정하기 전에 목표 — 내 집 마련 · 여행 … · 직접 입력, 금액 · 기간을 넣으면 수입 대비 지출을 보고 달마다 모을 돈 · 줄이면 좋을 지출을 추천」
     「사업 목표는 다르게 — 지점 늘리기 · 이익 극대화 등 사업자가 좋아할 것으로」)
     · 저장: 내 계정 동기화 칸 prefs/ledger-goals {공간 번호: [목표…]}. 나만 봅니다(함께 쓰는 사람에게 보이지 않음).
     · 분석: 지난 세 달(기록이 있는 달만, 없으면 이번 달) 평균. 나 = 내 가계부 수입 · 지출(고정비 포함), 가족 = 이 공간 가계부, 사업 = 매출 · 원가 · 비용.
     · 추천은 참고용 계산입니다(금융 · 세무 자문 아님). 저장된 기록은 바꾸지 않습니다. 「이 예산으로 정하기」를 누를 때만 예산을 저장합니다. */
  var GOALS_P = [['home', '내 집 마련'], ['trip', '여행'], ['emergency', '비상금'], ['wedding', '결혼'], ['car', '차 마련'], ['study', '교육 · 자기계발'], ['retire', '노후 준비'], ['custom', '직접 입력']];
  var GOALS_B = [['profit', '이익 키우기', '목표 월 이익'], ['branch', '지점 늘리기', '필요한 자금'], ['sales', '매출 키우기', '목표 월 매출'], ['cost', '비용 줄이기', '목표 월 비용'], ['reserve', '운영 자금 쌓기', '모을 금액'], ['custom', '직접 입력', '목표 금액']];
  function goalsOf(sid) { var m = X.goals || {}; return Array.isArray(m[sid]) ? m[sid] : []; }
  function ymBack(n) { return monthStart(YM, n).slice(0, 7); }
  function monthsSince(ym0) { if (!ym0) return 0; return Math.max(0, (+YM.slice(0, 4) - +ym0.slice(0, 4)) * 12 + (+YM.slice(5, 7) - +ym0.slice(5, 7))); }
  function r1k(n) { return Math.ceil(n / 1000) * 1000; }
  /* 달마다 실제로 모은 돈(2026-11-23 대표 「이번 달 실 저축금액 버튼 · 로직은 그에 맞게」): g.dep = { 'YYYY-MM': 원 } — 이용자가 넣은 값만.
     모은 돈 = 처음에 모아 둔 돈(g.saved) + 달마다 넣은 돈. 이번 달 목표(need)는 이번 달 넣기 전 금액으로 셈해 한 달 안에서는 바뀌지 않게 하고, 다음 달부터 남은 금액 ÷ 남은 개월로 다시 셈 */
  function goalDep(g, ym) { var d = g && g.dep || {}; return ym ? Math.max(0, +d[ym] || 0) : Object.keys(d).reduce(function (t, k) { return t + Math.max(0, +d[k] || 0); }, 0); }
  function goalTotal(g) { return (+g.saved || 0) + goalDep(g); }
  function goalBefore(g) { return goalTotal(g) - goalDep(g, YM); }
  /* 지난 세 달 평균: {inc, spend, n, cats:[[이름, 달 평균]], fixed} — 사업은 inc=매출, spend=원가+비용 */
  function goalStats(sp) {
    var yms = [1, 2, 3].map(ymBack), rows = [];
    function pick(fn) { var r = yms.map(function (y) { return fn(y); }).filter(function (o) { return o.inc || o.spend; }); return r.length ? r : [fn(YM)]; }
    var cats = {};
    if (sp.kind === 'me') {
      rows = pick(function (y) { return { y: y, inc: myIncome(y), spend: mySpend(y) }; });
      var use = rows.map(function (o) { return o.y; });
      X.book.forEach(function (r) { if (r.kind === 'expense' && !NOSPEND[r.category] && use.indexOf(String(r.date).slice(0, 7)) >= 0) cats[CATN[r.category] || '기타'] = (cats[CATN[r.category] || '기타'] || 0) + (+r.amount || 0); });
      var fx = use.reduce(function (t, y) { return t + fixedSum(y); }, 0); if (fx) cats['고정비'] = fx;
    } else if (ledOf(sp) && ledOf(sp) === X.pid) {
      var catNm = function (id) { var c = X.cats.filter(function (x) { return x.id === id; })[0]; return c ? (c.name || '기타') : '기타'; };
      rows = pick(function (y) { return { y: y, inc: bizSum(y, ['revenue']), spend: bizSum(y, sp.kind === 'store' ? ['cogs', 'expense'] : ['expense', 'cogs']) }; });
      var use2 = rows.map(function (o) { return o.y; });
      X.biz.forEach(function (e) { var k = catKind(e.category_id); if ((k === 'expense' || k === 'cogs') && use2.indexOf(String(e.entry_date).slice(0, 7)) >= 0) { var nm = catNm(e.category_id); cats[nm] = (cats[nm] || 0) + (+e.amount || 0); } });
    } else return null;
    var n = rows.length, inc = rows.reduce(function (t, o) { return t + o.inc; }, 0) / n, spend = rows.reduce(function (t, o) { return t + o.spend; }, 0) / n;
    var list = Object.keys(cats).map(function (k) { return [k, cats[k] / n]; }).sort(function (a, b) { return b[1] - a[1]; });
    return { inc: Math.round(inc), spend: Math.round(spend), n: n, cats: list, months: rows.map(function (o) { return o.y; }) };
  }
  var GOAL_KEEP = /고정비|주거|관리|보험|대출|의료|교육|공과금|월세|임대|급여|인건비|세금|이자/;
  function cutTips(st, gap, rate) {
    var out = [], left = gap; st.cats.filter(function (c) { return !GOAL_KEEP.test(c[0]) && c[1] >= 10000; }).slice(0, 4).forEach(function (c) { if (left <= 0) return; var cut = Math.min(r1k(c[1] * rate), r1k(left)); if (cut < 1000) return; out.push([c[0], c[1], cut]); left -= cut; });
    return { list: out, total: out.reduce(function (t, x) { return t + x[2]; }, 0) };
  }
  /* 목표 계획 그림(2026-11-22 대표 지시 「달마다 ○원씩 모으면 ○개월 뒤 — 시각화」): 달마다 쌓이는 막대 + 지금 · 도착 연월, 필요한 달 저축 대 현재 여유 자금 */
  function goalViz(g, pl) {
    var tg = +g.target || 0, sv = goalTotal(g), m = pl.mLeft || 1; if (!(tg > goalBefore(g))) return '';
    var need = r1k((tg - goalBefore(g)) / m), n = Math.min(m, 36), step = m / n, now = new Date(), end = new Date(now.getFullYear(), now.getMonth() + m, 1);
    var endL = end.getFullYear() + '.' + String(end.getMonth() + 1).padStart(2, '0'), bw = 300 / n;
    var bars = ''; for (var i = 1; i <= n; i++) { var v = Math.min(tg, sv + need * step * i), h = Math.max(2, v / tg * 84); bars += '<rect x="' + ((i - 1) * bw + bw * 0.14).toFixed(1) + '" y="' + (96 - h).toFixed(1) + '" width="' + (bw * 0.72).toFixed(1) + '" height="' + h.toFixed(1) + '" rx="' + Math.min(3, bw * 0.3).toFixed(1) + '" fill="' + (i === n ? 'var(--u-ok)' : 'var(--u-hair2)') + '"/>'; }
    var sh = sv / tg * 84;
    var out = '<div style="display:flex;flex-direction:column;gap:6px" data-ds-new="2026-11-22">'
      + '<div class="row" style="align-items:baseline"><span class="k" style="font-weight:700">달마다 <b style="color:var(--u-ok)">' + W(need) + '</b></span><span class="sub">' + m + '개월 뒤 · ' + endL + ' 도착</span></div>'
      + '<svg viewBox="0 0 300 112" width="100%" role="img" aria-label="달마다 ' + W(need) + '씩 모으면 ' + endL + '에 목표 ' + W(tg) + '에 닿는 그래프" style="display:block">'
      + '<line x1="0" y1="12" x2="300" y2="12" stroke="var(--u-ok)" stroke-width="1.2" stroke-dasharray="4 3"/>'
      + bars + (sv > 0 ? '<rect x="0" y="' + (96 - sh).toFixed(1) + '" width="300" height="' + sh.toFixed(1) + '" fill="var(--u-ok)" opacity=".18"/>' : '')
      + '<text x="0" y="110" font-size="10" fill="var(--u-mid)">지금 ' + W(sv) + '</text><text x="300" y="110" font-size="10" text-anchor="end" fill="var(--u-ok)" font-weight="700">' + endL + ' ' + W(tg) + '</text></svg>';
    if (pl.st && pl.st.inc > 0) {
      var sur = Math.max(0, pl.st.inc - pl.st.spend), mx = Math.max(need, sur, 1), ok = sur >= need;
      var hb = function (lab, v, col) { return '<div style="display:grid;grid-template-columns:92px 1fr auto;gap:8px;align-items:center;font-size:13px"><span class="sub">' + lab + '</span><span class="bar" style="height:10px"><i style="width:' + Math.max(2, v / mx * 100) + '%;background:' + col + '"></i></span><b>' + W(v) + '</b></div>'; };
      out += hb('필요한 달 저축', need, 'var(--u-ok)') + hb('현재 여유 자금', sur, ok ? 'var(--u-ok)' : 'var(--u-err)');
    }
    return out + '</div>';
  }
  /* 목표 하나의 계획(글 줄 · 추천 예산) */
  function goalPlan(sp, g) {
    var st = goalStats(sp), biz = sp.kind === 'store', el = monthsSince(g.start), mLeft = Math.max(1, (+g.months || 1) - el), lines = [], budget = 0, need = 0, got = 0;
    if (!st) { need = r1k(Math.max(0, (+g.target || 0) - goalBefore(g)) / mLeft); return { lines: ['이 공간 가계부를 열면 지난 기록으로 계획을 계산합니다.'], st: null, mLeft: mLeft, need: need, got: goalDep(g, YM) }; }
    var basis = '지난 ' + st.n + '달 평균 ' + (biz ? '매출 ' + W(st.inc) + ' · 비용 ' + W(st.spend) + ' · 이익 ' + W(st.inc - st.spend) : '수입 ' + W(st.inc) + ' · 지출 ' + W(st.spend)) + ' 기준';
    var surplus = st.inc - st.spend;
    if (!biz || g.kind === 'branch' || g.kind === 'reserve' || g.kind === 'custom') {
      need = r1k(Math.max(0, (+g.target || 0) - goalBefore(g)) / mLeft); got = goalDep(g, YM);
      if (goalTotal(g) >= (+g.target || 0) && +g.target) { lines.push('목표 금액을 모두 모았습니다.'); return { lines: lines, basis: basis, st: st, mLeft: mLeft, budget: 0, need: 0, got: got }; }
      lines.push('달마다 ' + W(need) + '씩 모으면 ' + mLeft + '개월 뒤 목표에 닿습니다.');
      if (got >= need) lines.push('이번 달 목표액을 달성했습니다.' + (got > need && mLeft > 1 ? ' 더 모은 ' + W(got - need) + '을 남은 달에 나누면 다음 달부터 달마다 ' + W(r1k(Math.max(0, (+g.target || 0) - goalTotal(g)) / (mLeft - 1))) + '씩 모으면 됩니다.' : ''));
      else if (got > 0) lines.push('이번 달 ' + W(need - got) + '을 더 모으면 이번 달 목표액을 채웁니다.');
      if (!st.inc) lines.push(biz ? '매출 기록이 없어 이익으로 견주지 못했습니다.' : '수입 기록이 없어 수입 대비로 견주지 못했습니다. 수입을 기록하면 더 정확해집니다.');
      else if (surplus >= need) { lines.push((biz ? '지금 이익' : '현재 여유 자금') + '(달 평균 ' + W(surplus) + ')으로 충분합니다. ' + (biz ? '이익의 ' + Math.round(need / Math.max(1, surplus) * 100) + '%를' : W(need) + '을') + ' 먼저 따로 모아 두시길 권합니다.'); budget = biz ? 0 : r1k(st.inc - need); }
      else {
        var gap = need - Math.max(0, surplus), tip = cutTips(st, gap, biz ? 0.1 : 0.2);
        lines.push((biz ? '지금 이익' : '현재 여유 자금') + '은 달 평균 ' + W(Math.max(0, surplus)) + '이라 달마다 ' + W(gap) + '이 모자랍니다.');
        tip.list.forEach(function (x) { lines.push('· ' + x[0] + ' 달 평균 ' + W(x[1]) + ' → ' + W(x[2]) + ' 줄이기'); });
        var rest = gap - tip.total;
        if (rest > 0) { var can = Math.max(0, surplus) + tip.total; lines.push(can > 0 ? '이만큼 줄여도 ' + W(rest) + '이 모자랍니다. 기간을 ' + Math.ceil((((+g.target || 0) - goalTotal(g)) / can)) + '개월로 늘리거나 ' + (biz ? '매출을 늘리는 방법' : '수입을 늘리는 방법') + '을 함께 보시길 바랍니다.' : '지금은 지출이 수입보다 많습니다. 먼저 지출을 수입 아래로 맞추는 것부터 권합니다.'); }
        budget = biz ? r1k(st.spend - tip.total) : r1k(Math.max(0, st.inc - need));
      }
    } else if (g.kind === 'profit') {
      var T = +g.target || 0, now = st.inc - st.spend, gp = T - now, mg = st.inc ? now / st.inc : 0;
      if (gp <= 0) lines.push('지금 이익(달 평균 ' + W(now) + ')이 이미 목표를 넘습니다. 목표를 올려 보셔도 좋습니다.');
      else {
        lines.push('달마다 이익을 ' + W(gp) + ' 더 늘려야 합니다.');
        if (mg > 0) lines.push('· 지금 이익률 ' + Math.round(mg * 100) + '%라면 매출을 ' + W(r1k(gp / mg)) + ' 더 늘리면 됩니다.');
        var tp = cutTips(st, gp, 0.1); tp.list.forEach(function (x) { lines.push('· 비용 ' + x[0] + ' 달 평균 ' + W(x[1]) + ' → ' + W(x[2]) + ' 줄이기'); });
        if (mLeft > 1) lines.push('· ' + mLeft + '개월 동안 나누면 달마다 이익을 ' + W(r1k(gp / mLeft)) + '씩 올려 가면 됩니다.');
        budget = r1k(st.spend - tp.total);
      }
    } else if (g.kind === 'sales') {
      var Ts = +g.target || 0, gr = st.inc ? Ts / st.inc : 0;
      if (!st.inc) lines.push('매출 기록이 없어 지금과 견주지 못했습니다.');
      else if (gr <= 1) lines.push('지금 매출(달 평균 ' + W(st.inc) + ')이 이미 목표를 넘습니다.');
      else { lines.push('지금보다 매출을 ' + Math.round((gr - 1) * 100) + '% 늘려야 합니다(달 평균 ' + W(st.inc) + ' → ' + W(Ts) + ').'); lines.push('· ' + mLeft + '개월 동안이면 달마다 약 ' + (Math.round((Math.pow(gr, 1 / mLeft) - 1) * 1000) / 10) + '%씩 늘리면 됩니다.'); var mg2 = st.inc ? (st.inc - st.spend) / st.inc : 0; if (mg2 > 0) lines.push('· 이익률이 지금(' + Math.round(mg2 * 100) + '%)과 같다면 달 이익은 약 ' + W(r1k(Ts * mg2)) + '가 됩니다.'); }
    } else if (g.kind === 'cost') {
      var Tc = +g.target || 0, gc = st.spend - Tc;
      if (gc <= 0) lines.push('지금 비용(달 평균 ' + W(st.spend) + ')이 이미 목표 아래입니다.');
      else { lines.push('달마다 비용을 ' + W(gc) + ' 줄여야 합니다.'); var tc = cutTips(st, gc, 0.15); tc.list.forEach(function (x) { lines.push('· ' + x[0] + ' 달 평균 ' + W(x[1]) + ' → ' + W(x[2]) + ' 줄이기'); }); if (st.inc) lines.push('· 목표대로면 이익률이 ' + Math.round((st.inc - Tc) / st.inc * 100) + '%가 됩니다.'); budget = r1k(Tc); }
    }
    return { lines: lines, basis: basis, st: st, mLeft: mLeft, budget: budget, need: need, got: got };
  }
  /* 이번 달 실제 저축 줄: 이번 달 목표액 대비 막대 + 「이번 달 실 저축」 단추, 지난달 결과 한 줄 */
  function goalMonth(g, pl) {
    var tg = +g.target || 0; if (!tg) return '';
    var need = pl.need || 0, got = goalDep(g, YM), pm = ymBack(1), pg = goalDep(g, pm), mo = +YM.slice(5, 7), pc = need ? Math.min(100, Math.round(got / need * 100)) : (got ? 100 : 0);
    return '<div style="display:flex;flex-direction:column;gap:6px;padding:10px 12px;border:1px solid var(--u-hair);border-radius:14px;background:var(--u-bg)" data-ds-new="2026-11-23">'
      + '<div class="row" style="align-items:center"><span style="font-size:14px;font-weight:700">' + mo + '월 실제 저축 <b style="color:var(--u-ok)">' + W(got) + '</b>' + (need ? '<span class="sub" style="font-weight:400"> / 이번 달 목표액 ' + W(need) + '</span>' : '') + '</span>'
      + '<button type="button" class="lnk" data-goaldep="' + esc(g.id) + '">' + (got ? '이번 달 저축 수정' : '이번 달 저축 입력') + '</button></div>'
      + (need ? '<div class="bar" role="img" aria-label="이번 달 목표액의 ' + pc + '퍼센트"><i style="width:' + pc + '%;background:' + (got >= need ? 'var(--u-ok)' : 'var(--u-acc)') + '"></i></div>' : '')
      + (pg || (g.dep && pm in g.dep) ? '<span class="sub">지난달(' + (+pm.slice(5, 7)) + '월) 실제 저축 ' + W(pg) + '</span>' : '')
      + '</div>';
  }
  function sheetGoalDep(gid) {
    var sp = spById(S.spid); if (!sp) return; var g = goalsOf(sp.id).filter(function (x) { return x.id === gid; })[0]; if (!g) return;
    var pm = ymBack(1), canPrev = !g.start || g.start <= pm;
    S.gdep = { sid: sp.id, id: g.id, ym: S.gdep && S.gdep.id === g.id && S.gdep.ym ? S.gdep.ym : YM };
    var ym = S.gdep.ym, pl = goalPlan(sp, g), mo = function (y) { return (+y.slice(5, 7)) + '월'; };
    var hint = '';
    var svb = sp.kind === 'me' ? mySaving(ym) : 0;
    if (svb > 0) hint += '<span class="sub">가계부에 「저축」 분류로 기록한 ' + mo(ym) + ' 금액: ' + W(svb) + '</span><button type="button" class="pill" data-gdepfill="' + svb + '" style="align-self:flex-start">' + W(svb) + ' 그대로 입력</button>';
    if (sp.kind === 'me' && ym === YM) { var inc = myIncome(YM), sp0 = mySpend(YM); if (inc > 0) hint += '<span class="sub">참고: 이번 달 가계부의 수입 ' + W(inc) + ' − 지출 ' + W(sp0) + ' = 남은 금액 ' + W(inc - sp0) + '</span>' + (inc - sp0 > 0 ? '<button type="button" class="pill" data-gdepfill="' + (inc - sp0) + '" style="align-self:flex-start">남은 금액 ' + W(inc - sp0) + ' 그대로 입력</button>' : ''); }
    openSheet('<span class="grip"></span><div class="sh-h"><b>' + esc(goalName(sp, g)) + ' · 실제 저축</b>' + XB + '</div>'
      + (canPrev ? '<div class="chips" role="group" aria-label="어느 달">' + [YM, pm].map(function (y) { return '<button type="button" data-gdepm="' + y + '"' + (y === ym ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + '>' + (y === YM ? '이번 달' : '지난달') + '(' + mo(y) + ')</button>'; }).join('') + '</div>' : '')
      + F('gDep', mo(ym) + '에 이 목표로 실제로 모은 돈', numIn('gDep', goalDep(g, ym) || '', '예: 2,723,000'))
      + (ym === YM && pl.need ? '<span class="sub">이번 달 목표액은 ' + W(pl.need) + '입니다.</span>' : '')
      + hint
      + '<span class="sub">적금 · 저축 통장에 실제로 옮긴 금액을 넣습니다. 넣은 금액만큼 모은 돈에 더해지고, 다음 달부터 달마다 모을 돈을 다시 계산합니다. 0을 넣으면 그 달 기록을 삭제합니다.</span>'
      + '<button type="button" class="btn" data-gdepsave="1">저장</button>');
  }
  async function goalDepSave(btn) {
    var D = S.gdep; if (!D || S.busy) return; var raw = val('gDep'), n = Math.round(numv('gDep') || 0);
    if (String(raw || '').trim() === '' ) return toast('금액을 입력하시길 바랍니다');
    if (!(n >= 0) || n > 1e11) return toast('금액을 다시 확인하시길 바랍니다');
    var M = Object.assign({}, X.goals || {}), L = goalsOf(D.sid).map(function (x) {
      if (x.id !== D.id) return x; var dep = Object.assign({}, x.dep || {}); if (n > 0) dep[D.ym] = n; else delete dep[D.ym];
      return Object.assign({}, x, { dep: dep, updated: new Date().toISOString() }); });
    M[D.sid] = L; S.busy = true; btn.disabled = true;
    try { await syncOp('prefs', 'ledger-goals', { map: M }); X.goals = M; S.busy = false; closeSheet(); render(); toast(n > 0 ? (+D.ym.slice(5, 7)) + '월 실제 저축 ' + W(n) + '을 저장했습니다' : (+D.ym.slice(5, 7)) + '월 저축 기록을 삭제했습니다'); }
    catch (er) { S.busy = false; btn.disabled = false; toast('저장하지 못했습니다'); }
  }
  function goalName(sp, g) { var L = sp.kind === 'store' ? GOALS_B : GOALS_P, k = L.filter(function (x) { return x[0] === g.kind; })[0]; return g.kind === 'custom' ? (g.name || '나의 목표') : (k ? k[1] : '목표'); }
  function goalCard() {
    if (OFF.goal) return '';
    if (S.sp === 'all' || !S.spid) return ''; var sp = spById(S.spid); if (!sp) return '';
    var L = goalsOf(sp.id), biz = sp.kind === 'store';
    if (!L.length) return '<div class="card" style="gap:10px" data-ds-new="2026-11-20"><div class="row"><b style="font-size:15px">' + (biz ? '사업 목표' : '모으고 싶은 목표') + '</b></div><span class="sub">' + (biz ? '이익 키우기 · 지점 늘리기처럼 목표를 정하면, 매출과 비용을 보고 달마다 할 일과 줄이면 좋을 비용을 계산해 드립니다.' : '내 집 마련 · 여행처럼 목표 금액과 기간을 정하면, 수입과 지출을 보고 달마다 모을 돈과 줄이면 좋을 지출을 계산해 드립니다.') + '</span><button type="button" class="btn ghost" data-goalnew="1">+ 목표 정하기</button></div>';
    return '<div class="card" style="gap:12px" data-ds-new="2026-11-20"><div class="row"><b style="font-size:15px">' + (biz ? '사업 목표' : '목표') + '</b><button type="button" class="lnk" data-goalnew="1">+ 목표</button></div>'
      + L.map(function (g) { var pl = goalPlan(sp, g), money = !biz || g.kind === 'branch' || g.kind === 'reserve' || g.kind === 'custom', pc = money && +g.target ? Math.min(100, Math.round(goalTotal(g) / +g.target * 100)) : 0;
        return '<div class="lpc" style="gap:8px"><div class="row"><b style="font-size:15px">' + esc(goalName(sp, g)) + '</b><button type="button" class="lnk" data-goaled="' + esc(g.id) + '">수정</button></div>'
          + '<span class="sub">' + (money ? W(+g.target || 0) + ' · ' + (+g.months || 0) + '개월 · 남은 ' + pl.mLeft + '개월' : (GOALS_B.filter(function (x) { return x[0] === g.kind; })[0] || ['', '', '목표'])[2] + ' ' + W(+g.target || 0) + ((+g.months) ? ' · ' + g.months + '개월 안에' : '')) + '</span>'
          + (money ? '<div class="bar" role="img" aria-label="목표의 ' + pc + '퍼센트 모음"><i style="width:' + pc + '%;background:var(--u-ok)"></i></div><span class="sub">모은 돈 ' + W(goalTotal(g)) + ' (' + pc + '%)' + (goalDep(g) ? ' · 처음 ' + W(+g.saved || 0) + ' + 달마다 넣은 돈 ' + W(goalDep(g)) : '') + '</span>' + goalMonth(g, pl) : '')
          + (money ? goalViz(g, pl) : '')
          + '<div style="display:flex;flex-direction:column;gap:4px;font-size:14px;line-height:1.6">' + pl.lines.map(function (t) { return '<span>' + esc(t) + '</span>'; }).join('') + '</div>'
          + (pl.basis ? '<span class="sub">' + esc(pl.basis) + '. 참고용 계산이며 금융 · 세무 자문이 아닙니다.</span>' : '')
          + (pl.budget > 0 ? '<button type="button" class="pill" data-goalbud="' + esc(sp.id) + '" data-amt="' + pl.budget + '" style="align-self:flex-start">이 공간 한 달 ' + (biz ? '비용 ' : '') + '예산을 ' + W(pl.budget) + '으로 정하기</button>' : '')
          + '</div>'; }).join('') + '</div>';
  }
  function sheetGoal(gid) {
    var sp = spById(S.spid); if (!sp) return; var biz = sp.kind === 'store', g = goalsOf(sp.id).filter(function (x) { return x.id === gid; })[0] || null, L = biz ? GOALS_B : GOALS_P, k0 = g ? g.kind : L[0][0];
    S.goal = { sid: sp.id, id: g ? g.id : null, kind: k0 };
    openSheet('<span class="grip"></span><div class="sh-h"><b>' + (g ? '목표 수정' : biz ? '사업 목표 정하기' : '목표 정하기') + '</b>' + XB + '</div>'
      + '<div class="fld"><span style="font-size:14.5px;font-weight:700">어떤 목표입니까?</span><div class="chips" role="group" aria-label="목표 종류" style="flex-wrap:wrap;overflow:visible">' + L.map(function (x) { return '<button type="button" data-goalk="' + x[0] + '"' + (x[0] === k0 ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + '>' + x[1] + '</button>'; }).join('') + '</div></div>'
      + '<div id="goalNameW"' + (k0 === 'custom' ? '' : ' hidden') + '>' + F('gName', '목표 이름', '<input id="gName" type="text" maxlength="30" autocomplete="off" placeholder="예: 새 노트북" value="' + esc(g && g.name || '') + '">') + '</div>'
      + F('gAmt', '<span id="gAmtL">' + goalAmtLabel(biz, k0) + '</span>', numIn('gAmt', g ? g.target : '', '예: 10,000,000'))
      + F('gMon', '몇 개월 안에', '<input id="gMon" type="text" inputmode="numeric" autocomplete="off" placeholder="예: 24" value="' + esc(g ? g.months || '' : '') + '">')
      + '<div id="goalSavedW"' + (biz && /profit|sales|cost/.test(k0) ? ' hidden' : '') + '>' + F('gSaved', '처음에 모아 둔 돈 (선택)', numIn('gSaved', g ? g.saved || '' : '', '예: 2,000,000')) + '</div>'
      + '<span class="sub">지난 세 달의 ' + (biz ? '매출 · 비용' : '수입 · 지출') + '을 보고 계산합니다. 목표는 나만 봅니다.</span>'
      + '<button type="button" class="btn" data-goalsave="1">저장</button>' + (g ? '<button type="button" class="lnk" data-goaldel="' + esc(g.id) + '" style="align-self:center;color:var(--u-err)">이 목표 삭제</button>' : ''));
  }
  function goalAmtLabel(biz, k) { if (!biz) return '목표 금액'; var x = GOALS_B.filter(function (y) { return y[0] === k; })[0]; return x ? x[2] : '목표 금액'; }
  async function goalSave(btn) {
    var G = S.goal; if (!G || S.busy) return; var amt = Math.round(numv('gAmt') || 0), mon = parseInt(String(val('gMon') || '').replace(/[^0-9]/g, ''), 10) || 0, nm = (val('gName') || '').trim().slice(0, 30);
    if (!(amt > 0)) return toast('금액을 입력하시길 바랍니다');
    var needMon = !(spById(G.sid).kind === 'store' && /profit|cost/.test(G.kind));
    if (needMon && !(mon >= 1 && mon <= 600)) return toast('기간을 1~600개월로 입력하시길 바랍니다');
    if (G.kind === 'custom' && !nm) return toast('목표 이름을 입력하시길 바랍니다');
    var M = Object.assign({}, X.goals || {}), L = goalsOf(G.sid).slice(), old = L.filter(function (x) { return x.id === G.id; })[0];
    var g = Object.assign({}, old || { id: 'g_' + Date.now().toString(36), start: YM, created: new Date().toISOString() }, { kind: G.kind, name: G.kind === 'custom' ? nm : '', target: amt, months: mon || 0, saved: Math.round(numv('gSaved') || 0), updated: new Date().toISOString() });
    if (old) L = L.map(function (x) { return x.id === g.id ? g : x; }); else { if (L.length >= 5) return toast('공간마다 목표는 5개까지 정할 수 있습니다'); L.push(g); }
    M[G.sid] = L; S.busy = true; btn.disabled = true;
    try { await syncOp('prefs', 'ledger-goals', { map: M }); X.goals = M; S.busy = false; closeSheet(); render(); toast('목표를 저장했습니다'); }
    catch (er) { S.busy = false; btn.disabled = false; toast('저장하지 못했습니다'); }
  }
  async function goalDel(btn) {
    if (btn.getAttribute('data-armed') !== '1') { btn.setAttribute('data-armed', '1'); btn.textContent = '한 번 더 누르면 삭제합니다'; return; }
    var G = S.goal, M = Object.assign({}, X.goals || {}); M[G.sid] = goalsOf(G.sid).filter(function (x) { return x.id !== btn.getAttribute('data-goaldel'); });
    try { await syncOp('prefs', 'ledger-goals', { map: M }); X.goals = M; closeSheet(); render(); toast('목표를 삭제했습니다'); } catch (er) { toast('삭제하지 못했습니다'); }
  }
  async function goalBudget(btn) {
    var sid = btn.getAttribute('data-goalbud'), n = +btn.getAttribute('data-amt'); if (!(n > 0) || S.busy) return;
    if (btn.getAttribute('data-armed') !== '1') { btn.setAttribute('data-armed', '1'); btn.textContent = '한 번 더 누르면 한 달 예산을 ' + W(n) + '으로 저장합니다'; return; }
    S.busy = true; var id = 'spbudget:' + sid;
    try { await syncOp('book', id, { id: id, type: 'spacebudget', space: sid, amount: n, updatedAt: new Date().toISOString() }); X.bud[sid] = n; S.busy = false; render(); toast('한 달 예산을 ' + W(n) + '으로 정했습니다'); }
    catch (er) { S.busy = false; toast('저장하지 못했습니다'); }
  }
  /* 예산 구간 알림(2026-11-20 대표 「예산 대비 지출이 구간별로 도달하면 알림」): 이번 달 공간별 지출이 예산의 50 · 80 · 100%를 처음 넘을 때
     알림 센터에 한 번 남기고(서버의 같은 열쇠는 한 번만 — 두 기기에서 열어도 한 번), 지금 화면에도 짧게 알립니다. 지난 달 · 예산 없는 공간은 보지 않습니다 */
  var BUD_STEPS = [50, 80, 100], budT = 0;
  function budCheck() {
    if (!X.loaded || !X.bud) return; clearTimeout(budT);
    budT = setTimeout(function () {
      S.budSeen = S.budSeen || {}; var newest = null;
      spaces().forEach(function (sp) {
        var bd = +X.bud[sp.id] || 0; if (!bd) return; var spent = 0; try { spent = spSpend(sp) || 0; } catch (e) { return; }
        var pc = Math.floor(spent / bd * 100);
        BUD_STEPS.forEach(function (st) {
          if (pc < st) return; var key = 'budget:' + sp.id + ':' + YM + ':' + st; if (S.budSeen[key]) return; S.budSeen[key] = 1;
          var seenL = lsGet('semteo.bud.seen', {}) || {}, first = !seenL[key]; seenL[key] = 1; Object.keys(seenL).forEach(function (k) { if (k.indexOf(':' + YM + ':') < 0) delete seenL[k]; }); lsSet('semteo.bud.seen', seenL);
          var title = sp.name + ' · ' + mLabel(YM) + ' 예산의 ' + st + '%' + (st >= 100 ? '를 넘었습니다' : '에 이르렀습니다');
          var body = '지출 ' + W(spent) + ' / 예산 ' + W(bd) + (st >= 100 ? ' · ' + W(spent - bd) + ' 넘음' : ' · 남은 예산 ' + W(Math.max(0, bd - spent)));
          sb.rpc('push_service_notification', { p_svc: 'asset', p_type: 'budget', p_title: title, p_body: body, p_href: '/ledger/', p_dedupe: key, p_important: st >= 100 }).then(function () {}, function () {});
          if (first && (!newest || st > newest.st)) newest = { st: st, t: title };
        });
      });
      if (newest) toast(newest.t);
    }, 800);
  }
  /* 홈 화면 위젯 요약(2026-11-25, datasmith-widget.js — 앱 안에서만): 「나」 가계부의 이번 달 지출 · 전월 · 최근 7일 · 다가오는 갚을 날 · 모으는 날. 숫자 · 날짜만 */
  function widgetSnap() {
    if (!window.DS_WIDGET) { if (!widgetSnap.w) { widgetSnap.w = 1; setTimeout(widgetSnap, 2000); } return; }   /* 화면이 위젯 다리(datasmith-widget.js)보다 먼저 그려졌을 때 한 번 더 */
    if (!DS_WIDGET.on()) return;
    try {
      var cym = TODAY.slice(0, 7), pd = new Date(cym + '-15T12:00:00'); pd.setMonth(pd.getMonth() - 1);
      var pym = pd.getFullYear() + '-' + String(pd.getMonth() + 1).padStart(2, '0'), days = [];
      for (var i = 6; i >= 0; i--) { var d = new Date(TODAY + 'T12:00:00'); d.setDate(d.getDate() - i); var k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
        days.push(X.book.reduce(function (t, r) { return t + (r.kind === 'expense' && !NOSPEND[r.category] && r.date === k ? +r.amount || 0 : 0); }, 0)); }
      var up = [];
      ((window.DS_LEDGER && DS_LEDGER.sig && DS_LEDGER.sig().loans) || []).forEach(function (l) { up.push({ dd: DS_WIDGET.dday(l.d), t: '「' + l.p + '」 ' + l.g + ' ' + l.k + '/' + l.n + '회', amt: l.amt, go: 'give' }); });
      Object.keys(X.pool || {}).forEach(function (pid) { ((X.pool[pid] || {}).pools || []).forEach(function (p) { if (p.ended || !p.day) return;
        var t = new Date(TODAY + 'T12:00:00'), y = t.getFullYear(), m = t.getMonth() + (t.getDate() > p.day ? 1 : 0), due = new Date(y, m, Math.min(p.day, new Date(y, m + 1, 0).getDate()), 12);
        up.push({ dd: Math.round((due - t) / 864e5), t: '「' + p.name + '」 모으는 날', amt: +p.per || 0, go: 'ledger' }); }); });
      up = up.filter(function (u) { return u.dd >= -7 && u.dd <= 60; }).sort(function (a, b) { return a.dd - b.dd; }).slice(0, 3);
      /* 새 위젯(2026-11-29 대표 「위젯 이걸로」): 이번 달 지출 카드(나 · 가족 — 가족은 그 가족 화면을 열었을 때 남긴 숫자) · 이번 주 · 다가오는 일정 */
      var WC = ['#A8592F', '#8E97CF', '#3F4F86', '#8C4A5E', '#6B6358'], byc = {}; X.book.forEach(function (r) { if (r.kind === 'expense' && !NOSPEND[r.category] && inYM(r.date, cym)) byc[r.category] = (byc[r.category] || 0) + (+r.amount || 0); });
      var fxs = fixedLines(cym).reduce(function (t, l) { return t + l.amount; }, 0); if (fxs) byc.fixed = fxs;
      var mparts = Object.keys(byc).sort(function (a, b) { return byc[b] - byc[a]; }).slice(0, 4).map(function (k, i) { return [CATN[k] || k, byc[k], WC[i]]; });
      var tdm = X.book.reduce(function (t, r) { return t + (r.kind === 'expense' && !NOSPEND[r.category] && r.date === TODAY ? +r.amount || 0 : 0); }, 0);
      var spl = [{ id: 'me', name: '나', total: mySpend(cym), prev: mySpend(pym), parts: mparts, today: tdm, inc: myIncome(cym) }];
      try { var FC = JSON.parse(localStorage.getItem('ds.w.fam') || '{}') || {}; spaces().forEach(function (x) { var f = FC[x.id]; if (x.kind === 'fam' && f && f.ym === cym) spl.push({ id: x.id, name: x.name || '가족', total: f.total, prev: f.prev, parts: f.parts, today: f.today, inc: f.inc }); }); } catch (eF) {}
      var w0 = new Date(TODAY + 'T12:00:00'); w0.setDate(w0.getDate() - w0.getDay()); var EV = events(), wk = [];
      for (var wi = 0; wi < 7; wi++) { var wd = new Date(w0); wd.setDate(w0.getDate() + wi); var wkd = wd.getFullYear() + '-' + String(wd.getMonth() + 1).padStart(2, '0') + '-' + String(wd.getDate()).padStart(2, '0'); wk.push({ d: wd.getDate(), on: wkd === TODAY ? 1 : 0, has: EV.some(function (e) { return e.d === wkd; }) ? 1 : 0 }); }
      var ev = EV.filter(function (e) { return e.d >= TODAY && DS_WIDGET.dday(e.d) <= 14; }).sort(function (a, b) { return a.d < b.d ? -1 : 1; }).slice(0, 3).map(function (e) { return { dd: DS_WIDGET.dday(e.d), t: String(e.t || '').slice(0, 40) }; });
      DS_WIDGET.put('ledger', { month: +cym.slice(5), spend: mySpend(cym), prev: mySpend(pym), days: days, up: up, sp: spl, wk: wk, ev: ev });
    } catch (e) {}
  }
  function render() {
    var v;
    if (SLIM && S.sp === 'store') { S.sp = 'me'; S.spid = 'me'; }   /* 사업 공간은 화면에서 뺌(가계부 정리) — 저장된 곳이 사업이면 「나」로 */
    budCheck();
    if (X.loaded && (S.view === 'dash' || S.view === 'glance' || !S.view)) { clearTimeout(S.dupT); S.dupT = setTimeout(dupAsk, 2600); }   /* 중복으로 보이는 기록 묻기(하루 한 번) */
    var NOV = X.loaded && ledNoView(); if (NOV && (S.view === 'manage' || S.view === 'report')) S.view = 'dash';
    try { document.body.setAttribute('data-lview', S.view || ''); document.body.setAttribute('data-lnov', NOV ? '1' : ''); } catch (eV) {}   /* 지금 화면 이름 — 자동 시험(qa-oneline)이 읽음 */
    if (!X.loaded) v = '<div class="card" style="padding:20px">' + (window.DS_LOADER ? DS_LOADER.lines(3) : '<span class="sub">불러오는 중입니다</span>') + '</div><div class="card" style="padding:20px">' + (window.DS_LOADER ? DS_LOADER.lines(3) : '<span class="sub">불러오는 중입니다</span>') + '</div>';
    else if (S.view === 'give') v = vGive();
    else if (S.view === 'plan') v = vPlan();
    else if (S.view === 'asset' && !OFF.asset) v = vAsset();
    else if (S.view === 'cal') v = vCal();
    else if (S.view === 'glance') v = vGlance();
    else if (S.view === 'year') v = vYear();
    else if (S.view === 'settings') v = vSet();
    else if (S.view === 'report' && S.sp === 'fam' && curSpace() && !curSpace().led) v = famStartCard(curSpace());   /* 가계부가 아직 없는 가족: 0원 그래프 · 빈 목록 대신 만들기 단추 */
    else if (S.view === 'manage') v = vManage();
    else if (S.view === 'report') v = vReport();
    else if (NOV) { try { var FC0 = JSON.parse(localStorage.getItem('ds.w.fam') || '{}') || {}, sid0 = (curSpace() || {}).id; if (sid0 && FC0[sid0]) { delete FC0[sid0]; localStorage.setItem('ds.w.fam', JSON.stringify(FC0)); } } catch (eN) {}   /* 이 기기에 남아 있던 이 가족 지출 합계(가족 카드 · 위젯용)도 지움 — 기록이 아니라 화면용 숫자 */
      topVisual(); v = plansBlock('fam') + upcoming('fam') + spThings(); if (!v) v = '<div class="card"><span class="sub">이 가족 공간에 올라온 일정 · 계획이 아직 없습니다.</span></div>'; }
    else if (S.sp === 'all') v = topVisual() + QUICKINPUT + QUICKMENU + vAll() + allRecentCard() + goalCard() + spThings();   /* 한 줄 기록 · 자주 찾는 단추는 예전처럼 맨 위(2026-11-24 대표 「예전처럼 맨 위로 · 다시 돌려놔」) */
    else v = topVisual() + QUICKINPUT + QUICKMENU + goalCard() + ({ me: vMe, fam: vFam, store: vStore })[S.sp]() + spThings();
    if (X.loaded && S.view === 'dash') { /* topVisual 이 TOPBAR 를 채움 */ } else if (X.loaded && ['manage', 'report', 'settings'].indexOf(S.view) >= 0) topVisual();
    var sb0 = $('spbar'), showBar = X.loaded && ['dash', 'manage', 'report', 'settings'].indexOf(S.view) >= 0;
    if (sb0) { sb0.innerHTML = showBar ? TOPBAR : ''; sb0.hidden = !showBar; }
    /* 홈(한눈에 보기)에는 가계부의 탭 줄(대시보드 · 기록 · 통계 · 설정)을 두지 않음 — 홈은 가계부 화면이 아니라서, 「통계」가 켜진 채 보이던 것(2026-11-26 대표 「홈 화면에 이게 필요할까?」) */
    try { $('tabs').hidden = S.view === 'year'; if (S.view !== 'year') tabOn(S.view === 'glance' ? 'dash' : S.view); } catch (e) {}   /* 2026-11-29 대표 「그대로 진행해」 — 「대시보드」 = 지금 고른 곳의 첫 화면(가족 홈에서도 켜짐) */   /* 2026-11-29 대표 「하단바 전체 메뉴에」 — 「오늘」에서도 보임(고른 칸 없음) */
    $('view').innerHTML = v;
    try { $('view').setAttribute('data-ldv', X.loaded ? S.view : ''); window.DS_LEDGER_RERENDER = render; } catch (eV) {}   /* 홈 편집(datasmith-dashedit.js)이 「오늘」인지 알고 다시 그리게(2026-11-27) */
    $('fab').hidden = S.view !== 'dash' || NOV;
    setTimeout(pinPaint, 80); clearTimeout(S.pinT2); S.pinT2 = setTimeout(pinPaint, 900);   /* 칸에 남긴 댓글 딱지(늦게 그려지는 칸까지 한 번 더) */
    if (X.loaded) { widgetSnap(); devcalSync(); }
    /* 홈(한눈에 보기)에서는 가로형 로고 「家 | LOG」(2026-11-25 대표 — 「家 | 홈.」에서 바꿈) */
    try { var nm = document.querySelector('#svBtn .gl-nm'), gl = document.querySelector('#svBtn .glogo'), home = S.view === 'glance'; var wasHome = document.documentElement.getAttribute('data-gl-home') === '1'; if (nm && (home ? nm.textContent !== 'LOG' || !nm.querySelector('.gl-l') : nm.textContent !== '가계부')) nm.innerHTML = home ? '<span class="gl-l">L</span><span class="gl-l">O</span><span class="gl-l">G</span>' : '가계부'; if (home && !wasHome) logoPlay(); if (!document.querySelector('#svBtn .gl-full')) { var im = document.createElement('img'); im.className = 'gl-full'; im.src = '/brand/datasmith-on-light.svg'; im.alt = ''; im.setAttribute('aria-hidden', 'true'); $('svBtn').appendChild(im); } if (gl) gl.style.setProperty('--gl-c', home ? '#2B2622' : ''); document.documentElement.setAttribute('data-gl-home', home ? '1' : '0'); $('svBtn').setAttribute('aria-label', (home ? '가록' : '가계부') + ' — 다른 서비스로 바꾸기'); } catch (e) {}
  }

  /* 홈 로고 움직임(2026-11-26 대표 「홈페이지에 가록 로고 애니메이션 효과」): 홈으로 들어올 때 한 번 — 家 가 도장처럼 찍히고(인주색 테두리가 퍼짐) · 가운데 줄이 자라고 · L O G 가 차례로 떠오릅니다.
     galog-redesign.css 「홈 로고 움직임」. 기기의 「동작 줄이기」면 하지 않습니다. 글자 · 자리는 그대로라 누르는 곳은 바뀌지 않습니다. */
  function logoPlay() {
    try {
      if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      var h = document.documentElement; h.classList.remove('gl-play'); void h.offsetWidth; h.classList.add('gl-play');
      clearTimeout(logoPlay.t); logoPlay.t = setTimeout(function () { h.classList.remove('gl-play'); }, 2200);
    } catch (e) {}
  }

  /* ---------- 남은 돈 정리(2026-11-24 대표 지시 「수입과 지출에 차액이 있으면 나머지를 어떻게 할지 묻기 — 현금 · 투자 등. 그 뒤 지출이 생기면 현금에서 뺄지 묻고, 「다음부터 묻지 않기」 · 설정에서 바꾸기」) ----------
     · 지난달 「나」의 들어온 돈 − 쓴 돈(고정 수입 · 고정비 포함)이 남았고 아직 정하지 않았으면, 대시보드에 「○월 남은 돈 어떻게 할까요?」 한 줄.
     · 고르기: 현금으로 모으기 · 투자로 옮기기 · 저축(예금)으로 옮기기 · 그대로 두기. 금액 · 넣을 자산을 확인하고 「이대로 저장」을 눌러야 저장합니다(저절로 저장하지 않음).
     · 현금으로 모은 뒤 지출을 기록하면 「모아 둔 현금에서 뺄까요?」를 묻고, 「다음부터 묻지 않기」를 체크하면 그 선택을 기억합니다(설정 「남은 돈 정리」에서 다시 바꿈).
     · 저장: 내 계정 동기화 칸 prefs/ledger-surplus { done: {YYYY-MM: {to, amt, asset, at}}, cash: 모아 둔 현금 자산 번호, deduct: 'ask' | 'always' | 'never' } — 나만 봅니다. */
  var SUR_TO = [['cash', '현금으로 모으기', '현금 · 예금 자산에 더합니다'], ['invest', '투자로 옮기기', '투자자산에 더합니다'], ['save', '저축(예금)으로 옮기기', '예금 자산에 더합니다'], ['keep', '그대로 두기', '기록만 하고 자산은 바꾸지 않습니다']];
  function surP() { var P = X.sur && typeof X.sur === 'object' ? X.sur : {}; return { done: Object.assign({}, P.done || {}), cash: P.cash || '', deduct: P.deduct || 'ask' }; }
  function surPrev() { var d = new Date(TODAY.slice(0, 7) + '-15T12:00:00'); d.setMonth(d.getMonth() - 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }
  function surLeft(ym) { return Math.round(myIncome(ym) - mySpend(ym)); }
  function surCash() { var P = surP(); if (!P.cash) return null; var a = X.assets.filter(function (x) { return x.id === P.cash; })[0]; return a && a.status !== 'disposed' ? a : null; }
  function surCard() {
    if (SLIM || S.sp !== 'me' || !X.loaded) return '';   /* 남은 돈 정리는 가계부 정리로 뺌(SLIM) — 모아 둔 현금에서 빼기 물음은 이미 쓰던 분만 그대로 */
    var ym = surPrev(), left = surLeft(ym), P = surP();
    if (left <= 0 || P.done[ym] || !X.book.some(function (r) { return inYM(r.date, ym); })) return '';
    return '<button type="button" class="card link" data-sur="' + ym + '" data-ds-new="2026-11-24" style="flex-direction:row;align-items:center;gap:12px"><span style="flex:1;display:flex;flex-direction:column;gap:2px"><span class="k">' + mLabel(ym) + ' 남은 돈</span><b style="font-size:20px">' + W(left) + '</b><span class="sub">어떻게 할까요? 현금 · 투자 · 저축으로 옮길 수 있습니다</span></span><span class="sub" aria-hidden="true">›</span></button>';
  }
  function sheetSurplus(ym) {
    ym = ym || surPrev(); var P = surP(), d0 = P.done[ym], left = surLeft(ym);
    S.surTo = d0 ? d0.to : 'cash'; S.surYm = ym;
    openSheet('<span class="grip"></span><div class="sh-h"><b>' + mLabel(ym) + ' 남은 돈 정리</b>' + XB + '</div>'
      + '<div class="row"><span class="sub">수입 ' + W(myIncome(ym)) + ' − 지출 ' + W(mySpend(ym)) + '</span><b>' + W(left) + '</b></div>'
      + F('fAmt', '옮길 금액', numIn('fAmt', d0 ? d0.amt : Math.max(0, left)))
      + '<div class="chips pays" role="group" aria-label="남은 돈을 어떻게 할까요" style="flex-wrap:wrap;overflow:visible">' + SUR_TO.map(function (t) { var on = S.surTo === t[0]; return '<button type="button" data-surto="' + t[0] + '" aria-pressed="' + on + '"' + (on ? ' class="on"' : '') + '>' + t[1] + '</button>'; }).join('') + '</div>'
      + '<div id="surA">' + surAssetPick() + '</div>'
      + '<button type="button" class="btn" data-sursave="' + ym + '">이대로 저장</button>');
  }
  function surAssetPick() {
    var to = S.surTo, t = SUR_TO.filter(function (x) { return x[0] === to; })[0];
    if (to === 'keep') return '<span class="sub">' + t[2] + '.</span>';
    var cat = to === 'invest' ? 'investment' : 'cash', P = surP();
    var L = X.assets.filter(function (a) { return a.category === cat && a.status !== 'disposed'; });
    var def = to === 'cash' && P.cash && L.some(function (a) { return a.id === P.cash; }) ? P.cash : (L[0] ? L[0].id : 'new');
    return F('fSurA', '넣을 자산', sel('fSurA', L.map(function (a) { return [a.id, a.name + ' · ' + W(+a.purchasePrice || 0)]; }).concat([['new', '새로 만들기 — ' + (to === 'invest' ? '투자 (남은 돈)' : to === 'save' ? '예금 (남은 돈)' : '모아 둔 현금')]]), def))
      + '<span class="sub">' + t[2] + '.' + (to === 'cash' ? ' 이 돈은 지출을 기록할 때 빼 쓸 수 있습니다.' : '') + '</span>';
  }
  async function surSave(btn) {
    if (S.busy) return; var ym = btn.getAttribute('data-sursave'), to = S.surTo || 'cash', a = numv('fAmt') || 0, now = new Date().toISOString();
    if (to !== 'keep' && !(a > 0)) return toast('옮길 금액을 입력해 주시길 바랍니다');
    S.busy = true; btn.disabled = true; var P = surP(), aid = null, nm = '';
    try {
      if (to !== 'keep') {
        var cat = to === 'invest' ? 'investment' : 'cash', pick = val('fSurA'), o = pick && pick !== 'new' ? X.assets.filter(function (x) { return x.id === pick; })[0] : null, v;
        if (o) { v = JSON.parse(JSON.stringify(o)); v.purchasePrice = Math.round((+v.purchasePrice || 0) + a); if (cat === 'investment' && v.marketValue != null) { v.marketValue = Math.round(+v.marketValue + a); v.marketValueAt = TODAY; } v.updatedAt = now; v.updatedBy = UID; }
        else v = { id: 'asset_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8), workspaceId: wsId(), quantity: 1, status: 'in_use', isPackage: false, createdAt: now, createdBy: UID, updatedAt: now, updatedBy: UID,
          name: to === 'invest' ? '투자 (남은 돈)' : to === 'save' ? '예금 (남은 돈)' : '모아 둔 현금', category: cat, purchasePrice: Math.round(a), purchaseDate: TODAY };
        await syncOp('assets', v.id, v); if (o) { Object.keys(o).forEach(function (k) { delete o[k]; }); Object.assign(o, v); } else X.assets.push(v);
        aid = v.id; nm = v.name; if (to === 'cash') P.cash = v.id;
      }
      P.done[ym] = { to: to, amt: Math.round(a), asset: aid, at: now };
      await syncOp('prefs', 'ledger-surplus', P); X.sur = P; S.busy = false; closeSheet(); render();
      toast(to === 'keep' ? mLabel(ym) + ' 남은 돈은 그대로 두었습니다' : '「' + nm + '」에 ' + W(a) + '을 더했습니다');
    } catch (e) { S.busy = false; btn.disabled = false; toast((e && e.message) || '저장하지 못했습니다'); }
  }
  /* 지출을 기록할 때: 모아 둔 현금에서 뺄지(설정 'ask'면 묻고, 'always'면 빼고, 'never'면 안 뺌) */
  function cashNeed() { if (OFF.asset) return null; var c = surCash(); if (!c || !(+c.purchasePrice > 0)) return null; var m = surP().deduct; return m === 'never' ? null : { a: c, m: m }; }
  function cashAskBox(c) {
    return '<div id="cashAsk" class="note" style="flex-direction:column;align-items:stretch;gap:8px" data-ds-new="2026-11-24"><b style="font-size:14.5px">「' + esc(c.name) + '」에서 이 지출을 뺄까요?</b>'
      + '<span class="sub">지금 ' + W(+c.purchasePrice || 0) + ' 남아 있습니다.</span>'
      + '<div class="chips pays" role="group" aria-label="모아 둔 현금에서 빼기" style="flex-wrap:wrap;overflow:visible"><button type="button" data-cashpick="1" aria-pressed="false">빼기</button><button type="button" data-cashpick="0" aria-pressed="false">빼지 않기</button></div>'
      + '<label class="chk" style="display:flex;gap:8px;align-items:center;font-size:13.5px"><input type="checkbox" id="cashRem"> 다음부터 묻지 않기 <span class="sub">(설정 › 남은 돈 정리에서 바꿈)</span></label></div>';
  }
  function cashPick(b) {
    var btn = S.cashBtn; if (!btn) return; var use = b.getAttribute('data-cashpick') === '1';
    if ($('cashRem') && $('cashRem').checked) { var P = surP(); P.deduct = use ? 'always' : 'never'; X.sur = P; syncOp('prefs', 'ledger-surplus', P).catch(function () { toast('「다음부터 묻지 않기」를 저장하지 못했습니다'); }); }
    var box = $('cashAsk'); if (box) box.remove(); btn.setAttribute('data-cashok', '1'); btn.setAttribute('data-cashuse', use ? '1' : '0'); S.cashBtn = null; btn.click();
  }
  /* 모아 둔 현금 잔액 바꾸기(+더하기 / −빼기) */
  async function cashMove(id, delta) {
    var o = X.assets.filter(function (x) { return x.id === id; })[0]; if (!o) return false;
    var v = JSON.parse(JSON.stringify(o)); v.purchasePrice = Math.max(0, Math.round((+v.purchasePrice || 0) + delta)); v.updatedAt = new Date().toISOString(); v.updatedBy = UID;
    await syncOp('assets', v.id, v); Object.keys(o).forEach(function (k) { delete o[k]; }); Object.assign(o, v); return true;
  }
  /* 설정 「남은 돈 정리」 */
  function surSetCard() {
    if (SLIM && !surCash()) return '';
    var P = surP(), c = surCash(), ym = surPrev();
    var M = [['ask', '매번 묻기'], ['always', '늘 빼기'], ['never', '빼지 않기']];
    return '<div class="card" style="gap:10px" data-ds-new="2026-11-24"><div class="row"><b style="font-size:16px">남은 돈 정리</b><button type="button" class="lnk" data-sur="' + ym + '">' + mLabel(ym) + ' 정리하기</button></div>'
      + '<span class="sub">지출을 기록할 때 ' + (c ? '「' + esc(c.name) + '」(' + W(+c.purchasePrice || 0) + ')' : '모아 둔 현금') + '에서 빼기</span>'
      + '<div class="chips pays" role="group" aria-label="모아 둔 현금에서 빼기" style="flex-wrap:wrap;overflow:visible">' + M.map(function (m) { var on = P.deduct === m[0]; return '<button type="button" data-cashmode="' + m[0] + '" aria-pressed="' + on + '"' + (on ? ' class="on"' : '') + '>' + m[1] + '</button>'; }).join('') + '</div></div>';
  }
  async function cashMode(b) {
    var P = surP(); P.deduct = b.getAttribute('data-cashmode'); var keep = X.sur; X.sur = P; render();
    try { await syncOp('prefs', 'ledger-surplus', P); toast('바꿨습니다'); } catch (e) { X.sur = keep; render(); toast('저장하지 못했습니다'); }
  }

  /* ---------- 기본 통화 처음 한 번 묻기(2026-11-24 대표 지시 「모든 이용자에게 최초 1회 — 저장하면 계정 설정에서 바꿀 수 있다고 알리고 3초 뒤 사라지게」) ----------
     · 계정에 고른 통화가 없을 때만, 다른 창이 떠 있지 않을 때 한 번. 「이 통화로 시작」을 눌러야 저장(내 계정 「기본 통화」와 같은 값).
     · 닫으면 이 기기에서는 다시 묻지 않고 원화 그대로(저장하지 않음). */
  function fxAsk() {
    try {
      if (!window.DS_FX || !DS_FX.needAsk() || !UID) return;
      if (!$('sheetWrap').hidden || document.querySelector('.ds-help-intro,#ds-help-intro,.dsq[open],#fam-sh,#ds-load,#gr-pick,.dsv-ov,#ds-acsh')) return setTimeout(fxAsk, 3000);
      /* 이 기기에서는 한 번만 묻기 — 이용자가 이 창을 닫거나 저장한 뒤에만 「물었음」으로 둠(2026-11-29 대표 「예전처럼 최초 1회」: 다른 안내 창에 덮여 못 보고 지나가던 것) */
      try { var w0 = $('sheetWrap'), mo = new MutationObserver(function () { if (w0.hidden || !$('fxFirst')) { mo.disconnect(); DS_FX.skip(); } }); mo.observe(w0, { attributes: true, attributeFilter: ['hidden'], childList: true, subtree: true }); } catch (e) { DS_FX.skip(); }
      var opts = DS_FX.list.map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === 'KRW' ? ' selected' : '') + '>' + esc(x[1]) + ' (' + x[0] + ')</option>'; }).join('');
      openSheet('<span class="grip"></span><div class="sh-h"><b>기본 통화 고르기</b>' + XB + '</div>'
        + '<span class="sub">가계부의 금액을 이 통화로 보여 드립니다. 원화가 아니면 원화 환산 금액도 함께 보입니다.</span>'
        + '<div class="fld"><select id="fxFirst" class="fxsel" aria-label="기본 통화" style="width:100%;min-height:48px;font:inherit;font-size:16px;padding:0 12px;border-radius:12px;border:1px solid var(--u-hair2);background:var(--u-surf);color:var(--u-ink)">' + opts + '</select></div>'
        + '<button type="button" class="btn" data-fxfirst="1">이 통화로 시작</button>');
    } catch (e) {}
  }
  function fxFirstSave() {
    var c = val('fxFirst') || 'KRW', b = document.querySelector('[data-fxfirst]'); if (b) b.disabled = true;
    DS_FX.save(sb, c).then(function () {
      closeSheet(); render();
      var t = $('toast'); t.textContent = '통화는 내 계정 › 기본 통화에서 언제든 바꿀 수 있습니다'; t.classList.add('on'); clearTimeout(t._t); t._t = setTimeout(function () { t.classList.remove('on'); }, 3000);
    }).catch(function () { if (b) b.disabled = false; toast('저장하지 못했습니다. 잠시 뒤 다시 해 주시길 바랍니다'); });
  }
  /* ---------- 관리 (2026-11-19 대표 지시: 다른 화면으로 보내지 않고 셈터 안에서) ---------- */
  /* 「기록」 탭(2026-11-23 대표 「관리 > 기록(기록 내역에 관한 모든 것)」): 기록 목록만. 함께 쓰는 사람 · 분류는 「설정」으로 옮김(mBody 를 vSet 이 함께 씀) */
  var MT = { me: [['book', '가계부 기록'], ['fixed', '고정비']].concat(OFF.asset ? [] : [['asset', '자산']]), fam: [['biz', '가계부 기록'], ['give', '주고받은 돈']], store: [['biz', '매출 · 비용'], ['give', '주고받은 돈']] };
  var ASSET_CATS = [['electronics', '전자기기'], ['fashion', '패션잡화'], ['appliance', '가전제품'], ['furniture', '가구'], ['cash', '현금·예금'], ['investment', '투자자산'], ['stationery', '문구류'], ['other', '기타']];
  var STATUS = [['in_use', '사용 중'], ['stored', '보관 중'], ['repairing', '수리 중'], ['lent', '대여 중'], ['selling', '판매 준비'], ['sold', '판매 완료'], ['gifted', '증여'], ['disposed', '폐기']];
  var CYCLES = [['monthly', '매월'], ['quarterly', '분기'], ['yearly', '매년'], ['weekly', '매주']];
  var nameIn = function (arr, k) { for (var i = 0; i < arr.length; i++) if (arr[i][0] === k) return arr[i][1]; return k || ''; };
  function mtabs() {
    var list = (MT[S.sp] || []).slice(); if (!list.some(function (t) { return t[0] === S.mtab; })) S.mtab = list[0] && list[0][0];
    /* 2026-11-26 대표 메뉴 시안 「B」(반려동물 · 육아와 같은 그림 알약 — datasmith-fit.css .ds-ip) */
    return '<div class="ds-ipm"><div class="ds-ipr" role="group" aria-label="기록 메뉴">' + list.map(function (t) { return ipill(t[0], t[1], t[0] === S.mtab, 'data-mtab="' + t[0] + '"'); }).join('') + '</div></div>';
  }
  var IPI = { book: ['#A8432F', 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11'], fixed: ['#3C5A73', 'M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3M18 3v4h-4M6 21v-4h4'], asset: ['#5F6E1E', 'M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8'],
    biz: ['#B7862C', 'M5 20V10M12 20V4M19 20v-7'], give: ['#8C4A5E', 'M4 10h16v10H4zM3 7h18v3H3zM12 7v13M12 7c-2-4-6-3-6-1s4 1 6 1c2 0 6 1 6-1s-4-3-6 1'] };
  function ipill(k, label, on, attr) { var ic = IPI[k] || ['#6E655B', 'M5 12h14']; return '<button type="button" class="ds-ip' + (on ? ' on' : '') + '" ' + attr + ' aria-pressed="' + !!on + '"><span class="ds-ipi" style="background:' + ic[0] + '"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + ic[1] + '"/></svg></span>' + label + '</button>'; }
  /* ---------- 지출 자세히(2026-11-20 대표 지시 「저거 누르면 상세 필터링해서 볼 수 있게」) ----------
     · 내 지출 · 가족 지출 카드를 누르면 열림. 달 · 사람(가족) · 분류 · 고정비 포함 · 검색 · 정렬로 걸러 봅니다.
     · 읽기만 합니다. 내 기록 줄을 누르면 그 기록 창(수정 · 삭제)이 열립니다. 가족 기록은 보기만. */
  function sdLines() {
    var D = S.sd, ym = D.ym, out = [];
    if (D.scope === 'sp') {   /* 공간 가계부(2026-11-23 대표 「보고서 달을 누르면 상세 필터링」): 그 공간 가계부의 지출 · 비용 + 그 공간으로 옮긴 고정비. 줄을 누르면 그 기록 창 */
      var cs = {}; X.cats.forEach(function (c) { cs[c.id] = c; });
      (sdOld(ym) ? (sdOldC[X.pid + ym] || []) : X.biz).forEach(function (e) { var c = cs[e.category_id]; if (!c || c.kind === 'revenue' || !inYM(e.entry_date, ym)) return; out.push({ who: e.created_by || 'x', wn: e.created_by === UID ? '나' : memName(e.created_by), cat: c.id, cn: c.name || '기타', amt: +e.amount || 0, date: String(e.entry_date).slice(0, 10), memo: e.memo || '', biz: e.id, pay: '' }); });
      if (S.spid) fixedLines(ym, S.spid).forEach(function (l) { out.push({ who: UID, wn: '나', cat: 'fixed', cn: l.loan ? '대출 상환' : '고정비', amt: l.amount, date: '', memo: l.name, fx: l.a.id, pay: '' }); });
      return out;
    }
    X.book.forEach(function (r) { if (r.kind === 'expense' && !NOSPEND[r.category] && inYM(r.date, ym)) out.push({ who: 'me', wn: '나', cat: r.category, cn: CATN[r.category] || r.category || '기타', amt: +r.amount || 0, date: r.date, memo: r.memo || '', id: r.id, pay: r.pay || '', ck: r.cardKind || '' }); });
    fixedLines(ym).forEach(function (l) { out.push({ who: 'me', wn: '나', cat: 'fixed', cn: l.loan ? '대출 상환' : '고정비', amt: l.amount, date: '', memo: l.name, fx: l.a.id, pay: '' }); });
    if (D.scope === 'fam') X.shared.forEach(function (o) { var wn = pName(o.id, o.email); o.rows.forEach(function (r) { if (r.kind === 'expense' && !NOSPEND[r.category] && inYM(r.date, ym)) out.push({ who: o.id, wn: wn, cat: r.category, cn: CATN[r.category] || r.category || '기타', amt: +r.amount || 0, date: r.date, memo: r.memo || '', pay: r.pay || '' }); }); });
    return out;
  }
  /* 6개월보다 앞선 달(2026-11-23 대표 「최근 6개월만 볼 수 있다」): 공간 가계부는 처음에 6개월만 불러오므로, 그 앞 달을 고르면 그 달 기록만 서버에서 읽어 이 창에서만 씀(저장 · 변경 없음) */
  var sdOldC = {};
  function sdOld(ym) { return S.sd && S.sd.scope === 'sp' && ym < monthStart(YM, 5).slice(0, 7); }
  function sdPaint() {
    var D = S.sd, box = $('sdBody'); if (!D || !box) return;
    if (sdOld(D.ym) && !sdOldC[X.pid + D.ym]) {
      var key = X.pid + D.ym, ym0 = D.ym; box.innerHTML = '<div class="row"><button type="button" class="x" data-sdm="-1" aria-label="지난달" style="font-size:22px">‹</button><b style="font-size:16px">' + ym0.slice(0, 4) + '년 ' + mLabel(ym0) + '</b><button type="button" class="x" data-sdm="1" aria-label="다음 달" style="font-size:22px">›</button></div><span class="sub" style="text-align:center">이 달의 기록을 불러오는 중입니다</span>';
      sb.from('biz_entries').select('id,category_id,entry_date,amount,memo,created_by,source_ref').eq('profile_id', X.pid).gte('entry_date', ym0 + '-01').lte('entry_date', monthEnd(ym0)).limit(5000)
        .then(function (r) { sdOldC[key] = (r && !r.error && r.data) || []; if (S.sd && S.sd.ym === ym0) sdPaint(); }, function () { sdOldC[key] = []; if (S.sd && S.sd.ym === ym0) sdPaint(); });
      return;
    }
    var all = sdLines(), q = (D.q || '').trim().toLowerCase();
    var byWho = all.filter(function (l) { return D.who === 'all' || l.who === D.who; });
    var byPay0 = byWho.filter(function (l) { return D.fixed || !l.fx; });
    var pays = {}; byPay0.forEach(function (l) { var k = l.pay || 'none'; pays[k] = (pays[k] || 0) + l.amt; });
    if (OFF.pay || (D.pay && !pays[D.pay])) D.pay = '';
    var byFix = byPay0.filter(function (l) { return !D.pay || (l.pay || 'none') === D.pay; });
    var cats = {}; byFix.forEach(function (l) { var k = l.fx ? (l.cn === '대출 상환' ? 'loan' : 'fixed') : l.cat; if (!cats[k]) cats[k] = { n: l.cn, s: 0, c: 0 }; cats[k].s += l.amt; cats[k].c++; });
    var ck = Object.keys(cats).sort(function (a, b) { return cats[b].s - cats[a].s; });
    if (D.cat && !cats[D.cat]) D.cat = '';
    var rows = byFix.filter(function (l) { var k = l.fx ? (l.cn === '대출 상환' ? 'loan' : 'fixed') : l.cat; return (!D.cat || k === D.cat) && (!q || (l.memo + ' ' + l.cn + ' ' + l.wn).toLowerCase().indexOf(q) >= 0); });
    var tot = rows.reduce(function (s, l) { return s + l.amt; }, 0), base = byFix.reduce(function (s, l) { return s + l.amt; }, 0);
    var parts = ck.slice(0, 5).map(function (k, i) { return [cats[k].n, cats[k].s, CATC[i]]; }), rest = ck.slice(5).reduce(function (s, k) { return s + cats[k].s; }, 0); if (rest) parts.push(['기타', rest, CATC[5] || 'var(--u-mid2)']);
    var chip = function (attr, v, on, label) { return '<button type="button" ' + attr + '="' + esc(v) + '"' + (on ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + '>' + label + '</button>'; };
    var line = function (l) {
      var right = '<b style="flex:none">' + W(l.amt) + '</b>', sub = esc(l.cn) + (l.pay ? ' · ' + esc(payLabel(l.pay, l.ck)) : '') + (D.scope !== 'me' ? ' · ' + esc(l.wn) : '') + (l.date ? '' : ' · 매달');
      var lead = badge(l.cn, l.fx ? 'fixed' : l.cat);
      if (l.id) return editBtn('data-ebook', l.id, esc(l.memo || l.cn), sub, right, lead);
      if (l.biz && !sdOld(D.ym)) return editBtn('data-ebiz', l.biz, esc(l.memo || l.cn), sub, right, lead);
      if (l.fx) return editBtn('data-efixed', l.fx, esc(l.memo), sub, right, lead);
      return '<div class="li">' + lead + '<span class="t"><b style="font-size:15px">' + esc(l.memo || l.cn) + '</b><span class="sub">' + sub + ' · 보기만</span></span>' + right + '</div>';
    };
    var list;
    if (!rows.length) list = (D.scope === 'me' && !D.pay && !D.cat && (D.who === 'all' || D.who === 'me') && ipPend(D.ym, q).length) ? '' : empty(q || D.cat || D.who !== 'all' ? '조건에 맞는 지출이 없습니다' : '이 달의 지출이 없습니다', q || D.cat || D.who !== 'all' ? '위의 조건을 바꿔 보시길 바랍니다.' : '');
    else if (D.sort === 'amt') list = '<div class="list">' + rows.slice().sort(function (a, b) { return b.amt - a.amt; }).map(line).join('') + '</div>';
    else {
      var fx = rows.filter(function (l) { return !l.date; }), dd = rows.filter(function (l) { return l.date; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; }), days = [], by = {};
      dd.forEach(function (l) { if (!by[l.date]) { by[l.date] = []; days.push(l.date); } by[l.date].push(l); });
      list = (fx.length ? '<div class="dayh"><b>매달 나가는 돈</b><span class="sub">' + W(fx.reduce(function (s, l) { return s + l.amt; }, 0)) + '</span></div><div class="list">' + fx.map(line).join('') + '</div>' : '')
        + days.map(function (d) { var sm = by[d].reduce(function (s, l) { return s + l.amt; }, 0), wd = '일월화수목금토'.charAt(new Date(d + 'T12:00:00').getDay());
            return '<div class="dayh"><b>' + dLabel(d) + ' <span>' + wd + '</span></b><span class="sub">' + W(sm) + '</span></div><div class="list">' + by[d].map(line).join('') + '</div>'; }).join('');
    }
    box.innerHTML = '<div class="row"><button type="button" class="x" data-sdm="-1" aria-label="지난달" style="font-size:22px">‹</button><b style="font-size:16px">' + D.ym.slice(0, 4) + '년 ' + mLabel(D.ym) + '</b><button type="button" class="x" data-sdm="1" aria-label="다음 달" style="font-size:22px">›</button></div>'
      + '<div class="card" style="gap:8px"><div class="row"><span class="k">' + (D.cat || D.pay || q || D.who !== 'all' ? '선택한 조건의 지출' : (D.scope === 'sp' ? sdName() + sdWord() : '내 지출')) + '</span><span class="sub">' + rows.length + '건</span></div><b class="big">' + W(tot) + '</b>'
      + (base && tot !== base ? '<span class="sub">전체 ' + W(base) + ' 가운데 ' + PCT(tot, base) + '%</span>' : '')
      + (base ? stack(parts, base) + legend(parts) : '') + '</div>'
      + (D.scope === 'sp' ? (function () { var ws = {}; all.forEach(function (l) { ws[l.who] = l.wn; }); var ks = Object.keys(ws); if (ks.length < 2) return '';
          return '<div class="chips" role="group" aria-label="누가 기록했나">' + chip('data-sdwho', 'all', D.who === 'all', '모두') + ks.map(function (k) { return chip('data-sdwho', k, D.who === k, esc(ws[k])); }).join('') + '</div>'; })() : '')
      + (ck.length > 1 ? '<div class="chips" role="group" aria-label="분류">' + chip('data-sdcat', '', !D.cat, '전체') + ck.map(function (k) { return chip('data-sdcat', k, D.cat === k, esc(cats[k].n) + ' ' + cats[k].c); }).join('') + '</div>' : '')
      + (!OFF.pay && Object.keys(pays).length > 1 ? '<div class="chips" role="group" aria-label="결제 수단">' + chip('data-sdpay', '', !D.pay, '모든 수단') + PAYS.concat([['none', '미입력']]).filter(function (p) { return pays[p[0]]; }).map(function (p) { return chip('data-sdpay', p[0], D.pay === p[0], p[1] + ' ' + W(pays[p[0]])); }).join('') + '</div>' : '')
      + '<div class="chips" role="group" aria-label="보기 방식">' + chip('data-sdsort', 'date', D.sort !== 'amt', '날짜순') + chip('data-sdsort', 'amt', D.sort === 'amt', '금액 큰 순') + chip('data-sdfix', D.fixed ? '0' : '1', D.fixed, '고정비 포함') + '</div>'
      + list + (D.scope === 'me' && (D.who === 'all' || D.who === 'me') && !D.pay && !D.cat ? ipPendHtml(D.ym, q) : '')
      + (sdOld(D.ym) ? '<div class="note"><span>6개월보다 앞선 달의 기록은 보기만 할 수 있습니다.</span></div>' : '');
  }
  function sdName() { var sp = curSpace(); return esc(sp && sp.kind !== 'me' ? sp.name : '이 공간'); }
  function sdWord() { var sp = curSpace(); return sp && sp.kind === 'store' ? ' 비용' : ' 지출'; }
  function sheetSpend(scope, ym) {
    if (scope !== 'me') scope = 'sp';
    if (scope === 'sp' && (!curSpace() || ledOf(curSpace()) !== X.pid)) { if (curSpace() && ledOf(curSpace())) return toast('이 공간 가계부를 불러오는 중입니다. 잠시 뒤 다시 눌러 주시길 바랍니다'); if (S.sp === 'fam' && curSpace()) return openSheet('<span class="grip"></span><div class="sh-h"><b>가계부 만들기</b>' + XB + '</div>' + famStartCard(curSpace())); return toast('아직 이 공간 가계부가 없습니다'); }   /* 없으면 만들기 단추(2026-11-29 대표 「없으면 만들기 버튼 만들어 줘야지」) */
    S.sd = { scope: scope, ym: (ym && /^\d{4}-\d{2}$/.test(ym)) ? ym : (S.mym || YM), who: 'all', cat: '', pay: '', q: '', sort: 'date', fixed: true };
    openSheet('<span class="grip"></span><div class="sh-h"><b>' + (scope === 'sp' ? sdName() + sdWord() + ' 자세히' : '내 지출 자세히') + '</b>' + XB + '</div>'
      + '<input id="sdQ" type="search" maxlength="40" autocomplete="off" placeholder="검색 — 메모 · 분류' + (scope === 'sp' ? ' · 이름' : '') + '" aria-label="지출 검색" style="width:100%;min-height:46px;border-radius:14px;border:1px solid var(--u-hair2);padding:0 14px;background:var(--u-surf);color:var(--u-ink);font:inherit;font-size:16px">'
      + '<div id="sdBody" style="display:flex;flex-direction:column;gap:12px"></div>', true);
    sdPaint();
  }
  document.addEventListener('input', function (e) { if (e.target && e.target.id === 'sdQ' && S.sd) { S.sd.q = e.target.value || ''; sdPaint(); } }, true);
  function monthNav() { return '<div class="row"><button type="button" class="x" data-mym="-1" aria-label="지난달" style="font-size:22px">‹</button><b style="font-size:16px">' + S.mym.slice(0, 4) + '년 ' + mLabel(S.mym) + '</b><button type="button" class="x" data-mym="1" aria-label="다음 달" style="font-size:22px">›</button></div>'; }
  var editBtn = function (attr, id, inner, sub, right, lead) { return '<button type="button" class="li" ' + attr + '="' + esc(id) + '" style="border:0;background:none;width:100%;text-align:left;cursor:pointer;color:inherit;font:inherit">' + (lead || '') + '<span class="t"><b style="font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + inner + '</b>' + (sub ? '<span class="sub">' + sub + '</span>' : '') + '</span>' + (right || '') + '<span aria-hidden="true" style="color:var(--u-mid)">›</span></button>'; };
  function vManage() {
    if (S.sp === 'all') return '<div class="card"><b style="font-size:16px">어느 공간을 관리하시겠습니까?</b>' + ['me', 'fam'].concat(bizOn() ? ['store'] : []).map(function (k) { return '<button type="button" class="opt" data-go="' + k + '">' + avatar(k, 36) + '<b style="flex:1">' + SP[k].name + '</b><span aria-hidden="true">›</span></button>'; }).join('') + '</div>';
    var t = mtabs();
    return t + mBody(S.mtab) + errNote(['book', 'env', 'biz', 'house']);
  }
  /* 리디자인(2026-11-25 — 시안 「기록」): 이 달 요약 4칸(지출 · 수입 · 건수 · 고정비). 칸을 누르면 그 달 자세히 */
  function bookSum4(sp, inc, rows) {
    var sdA = 'data-sd="me" data-sdym="' + S.mym + '"';
    return GR.sum4([{ n: '지출', v: W(sp), i: 'card', c: 'var(--s-me)', attrs: sdA }, { n: '수입', v: W(inc), i: 'in', c: 'var(--u-ok,#3C7A5A)', attrs: sdA },
      { n: '기록', v: rows.length + '건', i: 'note', c: 'var(--s-plan)', attrs: sdA }, { n: '고정비', v: W(fixedSum(S.mym)), i: 'cal', c: 'var(--s-store)', attrs: 'data-mgo="fixed"' }]);
  }
  /* 분류별 지출(2026-11-28 대표 디자인 메모 「이것도 더 시각화」): 이 달 지출을 분류 색 막대 하나로 + 분류 칩(색 점 · 비중 % · 금액). 칩을 누르면 그 분류 줄만 보임(S.bcat), 다시 누르면 전체 */
  function catCard(rows) {
    var by = {}, tot = 0; rows.forEach(function (r) { if (r.kind !== 'expense' || NOSPEND[r.category]) return; var a = +r.amount || 0; by[r.category] = (by[r.category] || 0) + a; tot += a; });
    var ks = Object.keys(by).sort(function (a, b) { return by[b] - by[a]; }); if (!tot) return '';
    var pc = function (k) { return Math.max(1, Math.round(by[k] / tot * 100)); };
    return '<div class="card bk-cat" data-ds-new="2026-11-28" style="gap:12px"><div class="row"><b style="font-size:15px">분류별 지출</b>' + (S.bcat ? '<button type="button" class="pill" data-bcat="">전체 보기</button>' : '<span class="sub">' + ks.length + '개 분류 · 누르면 골라 보기</span>') + '</div>'
      + '<span class="bk-cbar" aria-hidden="true">' + ks.map(function (k) { return '<i style="flex:' + by[k] + ';background:' + badgeCol(k) + (S.bcat && S.bcat !== k ? ';opacity:.25' : '') + '"></i>'; }).join('') + '</span>'
      + '<div class="bk-cchips">' + ks.map(function (k) { var on = S.bcat === k;
          return '<button type="button" class="bk-cc' + (on ? ' on' : '') + '" data-bcat="' + esc(k) + '" aria-pressed="' + on + '" style="--c:' + badgeCol(k) + '"><i aria-hidden="true"></i><span>' + esc(CATN[k] || k) + '</span><b>' + pc(k) + '%</b><small>' + W(by[k]) + '</small></button>'; }).join('') + '</div></div>';
  }
  function mBody(tab) {
    var body = '';
    if (tab === 'book') {
      var rows = X.book.filter(function (r) { return inYM(r.date, S.mym); }).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : (a.createdAt < b.createdAt ? 1 : -1); });
      var sp = mySpend(S.mym), inc = myIncome(S.mym), allRows = rows;
      if (S.bcat) { rows = rows.filter(function (r) { return r.category === S.bcat; }); if (!rows.length) { S.bcat = ''; rows = allRows; } }
      var dmax = 0, dsum = {}; rows.forEach(function (r) { if (r.kind === 'expense') { dsum[r.date] = (dsum[r.date] || 0) + (+r.amount || 0); if (dsum[r.date] > dmax) dmax = dsum[r.date]; } });
      body = monthNav() + (window.GR ? bookSum4(sp, inc, rows) : '<div class="grid2"><div class="card" style="gap:2px"><span class="sub">지출 (고정비 포함)</span><b class="mid">' + W(sp) + '</b>' + (mySaving(S.mym) ? '<span class="sub">저축 ' + W(mySaving(S.mym)) + '은 제외하고 계산</span>' : '') + '</div><div class="card" style="gap:2px"><span class="sub">수입' + (fixIncSum(S.mym) ? ' (고정 수입 포함)' : '') + '</span><b class="mid pos">' + W(inc) + '</b></div></div>') + fixIncCard()
        + dayBars(S.mym) + catCard(allRows)
        + (function () {
            /* 선택 · 일괄 변경(2026-11-22 대표 지시 「이미 기록해 둔 사람을 위해 — 선택 › 일괄 변경 › 결제 수단」). 이용자가 고른 줄만, 「바꾸기」를 눌렀을 때만 저장 */
            var on = !!S.bsel, n = on ? Object.keys(S.bsel).length : 0;
            return '<div class="row"><b style="font-size:15px">' + (on ? n + '줄 선택' : (S.bcat ? esc(CATN[S.bcat] || S.bcat) + ' ' : '') + rows.length + '줄')+ '</b><span style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end">'
              + (on ? '<button type="button" class="pill" data-bselx="1">취소</button><button type="button" class="pill" data-bselall="1">이 달 모두</button><button type="button" class="pill" data-bbulk="1"' + (n ? '' : ' disabled style="opacity:.45"') + '>일괄 변경</button>'
                    : (rows.length ? '<button type="button" class="pill" data-bselon="1" data-ds-new="2026-11-22">선택</button>' : '') + '<button type="button" class="pill" data-form="book:expense">+ 지출</button><button type="button" class="pill" data-form="book:income">+ 수입</button>') + '</span></div>'
              + (on ? '<span class="sub">줄을 고른 뒤 「일괄 변경」에서 결제 수단 · 분류를 한꺼번에 바꿀 수 있습니다.</span>' : '');
          })()
        + (rows.length ? (function () {
            var days = [], by = {}; rows.forEach(function (r) { if (!by[r.date]) { by[r.date] = []; days.push(r.date); } by[r.date].push(r); });
            return days.map(function (d) {
              var rs = by[d], out = 0, inn = 0; rs.forEach(function (r) { if (r.kind === 'income') inn += +r.amount || 0; else out += +r.amount || 0; });
              var wd = '일월화수목금토'.charAt(new Date(d + 'T12:00:00').getDay());
              return '<div class="dayh" data-dayh="' + esc(d) + '"><b>' + dLabel(d) + ' <span>' + wd + '</span></b><span class="sub">' + (out ? W(out) : '') + (inn ? (out ? ' · ' : '') + '<span class="pos">+' + W(inn) + '</span>' : '') + '</span></div>'
                + (out && dmax ? '<span class="bk-dbar" aria-hidden="true"><i style="width:' + Math.max(3, Math.round(out / dmax * 100)) + '%"></i></span>' : '') + '<div class="list">'
                + rs.map(function (r) { var inc2 = r.kind === 'income';
                  if (S.bsel) { var yy = !!S.bsel[r.id]; return editBtn('aria-pressed="' + yy + '" data-bsel', r.id, esc(r.memo || CATN[r.category] || '기록'), esc(CATN[r.category] || r.category) + (r.pay ? ' · ' + esc(payLabel(r.pay, r.cardKind)) : ' · 결제 수단 없음'), '<b class="' + (inc2 ? 'pos' : '') + '" style="flex:none">' + (inc2 ? '+' : '') + W(r.amount) + '</b>', '<span class="bdg" aria-hidden="true" style="' + (yy ? 'background:var(--u-ink);color:var(--u-on)' : 'background:none;border:2px solid var(--u-hair2)') + '">' + (yy ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg>' : '') + '</span>'); }
                  return noteWrap(noteBtn('book', UID, null, r.id, r.memo || CATN[r.category]), editBtn('data-ebook', r.id, esc(r.memo || CATN[r.category] || '기록'), esc(CATN[r.category] || r.category) + (r.pay ? ' · ' + esc(r.payFrom || payLabel(r.pay, r.cardKind)) : '') + (r.link ? ' · 내 사업에서' : ''), '<b class="' + (inc2 ? 'pos' : '') + '" style="flex:none">' + (inc2 ? '+' : '') + W(r.amount) + '</b>', badge(CATN[r.category] || r.category, r.category))); }).join('') + '</div>';
            }).join('');
          })() : (ipPend(S.mym).length ? '' : empty('이 달의 기록이 없습니다', ''))) + ipPendHtml(S.mym);
    } else if (tab === 'fixed') {
      var fx = X.assets.filter(function (a) { return isFixed(a) && held(a); }), y = NOW.getFullYear(), m = NOW.getMonth() + 1;
      var fon = !!S.fxsel, fn0 = fon ? Object.keys(S.fxsel).length : 0;
      body = '<div class="row"><b style="font-size:15px">' + (fon ? fn0 + '개 선택' : '고정 지출 ' + fx.length + '건') + '</b><span style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end">'
        + (fon ? '<button type="button" class="pill" data-fxselx="1">취소</button><button type="button" class="pill" data-mvopen="fixed"' + (fn0 ? '' : ' disabled style="opacity:.45"') + '>공간으로 이전</button><button type="button" class="pill" data-fxseldel="1"' + (fn0 ? '' : ' disabled') + ' style="color:var(--u-err);border-color:var(--u-err)' + (fn0 ? '' : ';opacity:.45') + '">삭제' + (fn0 ? ' ' + fn0 + '개' : '') + '</button>'
          : (fx.length ? '<button type="button" class="pill" data-fxselon="1" data-ds-new="2026-11-22">선택</button>' : '') + '<button type="button" class="pill" data-newfixed="fixedcost">+ 고정비</button>') + '</span></div>'
        + (fon ? '<span class="sub">줄을 골라 「공간으로 이전」(가족 · 모임 · 사업 지출로) 또는 「삭제」를 누릅니다. 끝난 고정비는 삭제보다 줄을 열어 「종료」하면 기록이 남습니다.</span>' : (S.sp === 'me' ? fxHintCard() : ''))
        + (fx.length ? fixedBoard(fx, y, m) : empty('등록한 고정비가 없습니다', '통신비 · 관리비 · 구독 · 보험료 · 대출처럼 매달 나가는 금액을 등록하면 이번 달 지출에 함께 들어갑니다.'))
        + '<span class="sub">종료된 고정비는 수정에서 「종료」를 선택하면 합계에서 제외되고 기록은 남습니다.</span>';
    } else if (tab === 'asset') {
      var as = X.assets.filter(function (a) { return !isFixed(a); }).sort(function (a, b) { return held(b) - held(a); }), h = holdings();
      body = (SLIM && !(h.cash + h.invest) ? '<div class="card" style="gap:2px"><span class="sub">물건 ' + h.things + '개 · 구매 가격</span><b class="mid">' + W(h.thingsCost) + '</b></div>'
        : '<div class="grid2"><div class="card" style="gap:2px"><span class="sub">현금 · 예금 · 투자</span><b class="mid">' + W(h.cash + h.invest) + '</b></div><div class="card" style="gap:2px"><span class="sub">물건 ' + h.things + '개 · 구매 가격</span><b class="mid">' + W(h.thingsCost) + '</b></div></div>')
        + (function () {
            /* 선택 · 삭제(2026-11-19 대표 지시): 「선택」을 누르면 줄마다 동그라미가 생기고, 고른 줄을 한꺼번에 삭제합니다. 삭제는 「삭제」를 두 번 눌렀을 때만 */
            var on = !!S.asel, n = on ? Object.keys(S.asel).length : 0;
            var catK = function (a) { return a.category === 'clothing' ? 'fashion' : (a.category || 'other'); };
            var catN = function (a) { return nameIn(ASSET_CATS, catK(a)); };
            /* 분류별로 골라 보기(2026-11-19 대표 지시): 가진 분류만 칩으로, 개수와 함께 */
            /* 공간별로 보기(2026-11-20): 물건마다 「어느 공간 것」인지(ledgerSpace) — 비어 있으면 「나」 */
            var spOf = function (a) { var sp0 = a.ledgerSpace && spById(a.ledgerSpace); return sp0 ? sp0.id : ((firstSp('me') || {}).id || 'me'); };
            var spc = {}; as.forEach(function (a) { var k = spOf(a); spc[k] = (spc[k] || 0) + 1; });
            if (S.aspf && !spc[S.aspf]) S.aspf = '';
            var spChips = Object.keys(spc).length > 1 ? '<div class="chips" role="group" aria-label="공간"><button type="button" data-aspf=""' + (S.aspf ? '' : ' class="on"') + '>모든 공간 ' + as.length + '</button>' + spaces().filter(function (x) { return spc[x.id]; }).map(function (x) { return '<button type="button" data-aspf="' + esc(x.id) + '"' + (S.aspf === x.id ? ' class="on"' : '') + '>' + esc(x.name) + ' ' + spc[x.id] + '</button>'; }).join('') + '</div>' : '';
            if (S.aspf) as = as.filter(function (a) { return spOf(a) === S.aspf; });
            var cnt = {}, all = as; all.forEach(function (a) { var k = catK(a); cnt[k] = (cnt[k] || 0) + 1; });
            var cks = ASSET_CATS.map(function (c) { return c[0]; }).filter(function (k) { return cnt[k]; }); Object.keys(cnt).forEach(function (k) { if (cks.indexOf(k) < 0) cks.push(k); });
            if (S.acat && !cnt[S.acat]) S.acat = '';
            if (S.acat) as = all.filter(function (a) { return catK(a) === S.acat; });
            var chips = cks.length > 1 ? '<div class="chips"><button type="button" data-acat=""' + (S.acat ? '' : ' class="on"') + '>전체 ' + all.length + '</button>' + cks.map(function (k) { return '<button type="button" data-acat="' + esc(k) + '"' + (S.acat === k ? ' class="on"' : '') + '>' + esc(nameIn(ASSET_CATS, k) || '기타') + ' ' + cnt[k] + '</button>'; }).join('') + '</div>' : '';
            var ck = function (y) { return '<span class="bdg" aria-hidden="true" style="' + (y ? 'background:var(--u-ink);color:var(--u-on)' : 'background:none;border:2px solid var(--u-hair2)') + '">' + (y ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg>' : '') + '</span>'; };
            return spChips + chips + '<div class="row"><b style="font-size:15px">' + (on ? n + '개 선택' : (S.acat ? esc(nameIn(ASSET_CATS, S.acat) || '기타') + ' ' : '자산 ') + as.length + '개') + '</b><span style="display:flex;gap:6px">'
              + (on ? '<button type="button" class="pill" data-aselx="1">취소</button><button type="button" class="pill" data-mvopen="asset"' + (n ? '' : ' disabled style="opacity:.45"') + '>공간으로 이전</button><button type="button" class="pill" data-aseldel="1"' + (n ? '' : ' disabled') + ' style="color:var(--u-err);border-color:var(--u-err)' + (n ? '' : ';opacity:.45') + '">삭제' + (n ? ' ' + n + '개' : '') + '</button>'
                    : (as.length ? '<button type="button" class="pill" data-aselon="1">선택</button>' : '') + '<button type="button" class="pill" data-newasset="1">+ 자산</button>') + '</span></div>'
              + (on ? '<span class="sub">줄을 골라 「공간으로 이전」(가족 · 모임 · 사업 물건으로) 또는 「삭제」를 누릅니다. 삭제하면 되돌릴 수 없습니다. 팔았거나 정리한 물건은 삭제하지 말고 상태를 바꾸면 기록이 남습니다.</span>' : '')
              + (as.length ? (function () {
                  /* 물건 목록 정리(2026-11-20 대표 「내 물건 리스트가 제대로 보이게」): 돈(현금 · 예금 · 투자) · 쓰는 물건 · 정리한 물건으로 나누고, 고른 순서(최근 구매 · 가격 · 이름)로 줄 세움 */
                  var srt = S.asort || 'date', vOf = function (a) { return a.category === 'investment' && a.marketValue != null ? +a.marketValue : +a.purchasePrice || 0; };
                  var cmp = srt === 'amt' ? function (x, y) { return vOf(y) - vOf(x); } : srt === 'name' ? function (x, y) { return String(x.name || '').localeCompare(String(y.name || ''), 'ko'); } : function (x, y) { var dx = x.purchaseDate || '', dy = y.purchaseDate || ''; return dx < dy ? 1 : dx > dy ? -1 : String(y.createdAt || '').localeCompare(String(x.createdAt || '')); };
                  var isMoney = function (a) { return a.category === 'cash' || a.category === 'investment'; };
                  var G = [['돈 · 현금 · 예금 · 투자', as.filter(function (a) { return isMoney(a) && held(a); })], ['쓰는 물건', as.filter(function (a) { return !isMoney(a) && held(a); })], ['정리한 물건 · 판매 · 폐기 · 증여', as.filter(function (a) { return !held(a); })]];
                  var row1 = function (a) { var v = vOf(a), y = on && S.asel[a.id], spn = a.ledgerSpace && spById(a.ledgerSpace) ? spById(a.ledgerSpace).name : '';
                    return editBtn(on ? 'aria-pressed="' + !!y + '" data-asel' : 'data-vasset', a.id, esc(a.name) + (held(a) ? '' : ' <span class="sub">(' + esc(nameIn(STATUS, a.status) || '처분 완료') + ')</span>'), esc(catN(a)) + (a.purchaseDate ? ' · ' + esc(a.purchaseDate.replace(/-/g, '.')) : '') + (spn ? ' · ' + esc(spn) : ''), '<b style="flex:none">' + (v ? W(v) : '-') + '</b>', on ? ck(y) : badge(catN(a) || '기타', a.category)); };
                  return '<div class="chips" role="group" aria-label="줄 세우기">' + [['date', '최근 구매순'], ['amt', '가격 큰 순'], ['name', '이름순']].map(function (o) { return '<button type="button" data-asort="' + o[0] + '"' + (srt === o[0] ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + '>' + o[1] + '</button>'; }).join('') + '</div>'
                    + G.filter(function (g) { return g[1].length; }).map(function (g) { var sum = g[1].reduce(function (t, a) { return t + vOf(a); }, 0);
                        return '<div class="dayh"><b>' + g[0] + ' <span>' + g[1].length + '개</span></b><span class="sub">' + W(sum) + '</span></div><div class="list">' + g[1].slice().sort(cmp).map(row1).join('') + '</div>'; }).join('');
                })()
                : (SLIM ? empty('등록한 물건이 없습니다', '유모차 · 가전처럼 오래 쓰는 물건을 등록하면 「나」 화면에 모입니다.') : empty('등록한 자산이 없습니다', '통장 · 투자 · 보유 물건을 등록하면 「나」 화면에 모입니다.')));
          })();
    } else if (tab === 'people' && S.sp === 'fam') {
      body = famMemCard(curSpace());
    } else if (tab === 'people') {
      var mine = X.house.members, joined = X.house.joined, on = {}; (X.shares || []).forEach(function (id) { on[id] = 1; });
      body = '<div class="card" style="gap:0"><div class="row" style="padding-bottom:8px"><b style="font-size:16px">연결한 사람 · 예전 방식</b></div><span class="sub" style="padding-bottom:8px">공간이 생기기 전에 연결한 사람입니다. 새로 함께 쓰려면 가족 · 모임 공간에서 초대하시길 바랍니다.</span>'
        + '<div class="row" style="border-top:1px solid var(--u-hair);padding:10px 0;gap:12px">' + memAv(initial()) + '<span style="flex:1;display:flex;flex-direction:column;min-width:0"><b>' + esc(ME.name || '나') + '</b><span class="sub" style="overflow-wrap:anywhere">' + esc(ME.email) + '</span></span></div>'
        + mine.map(function (p) { return '<div class="row" style="border-top:1px solid var(--u-hair);padding:10px 0;gap:12px">' + memAv(nameOfEmail(p.email).charAt(0).toUpperCase()) + '<span style="flex:1;display:flex;flex-direction:column;min-width:0"><b>' + esc(nameOfEmail(p.email)) + '</b><span class="sub" style="overflow-wrap:anywhere">' + esc(p.email) + ' · 내가 초대함</span><label class="ck" style="font-size:14px;min-height:40px"><input type="checkbox" data-share="' + esc(p.member_id) + '"' + (on[p.member_id] ? ' checked' : '') + '> 내 가계부 보여 주기</label></span></div>'; }).join('')
        + joined.map(function (p) { var sh = X.shared.some(function (o) { return o.id === p.owner_id; }); return '<div class="row" style="border-top:1px solid var(--u-hair);padding:10px 0;gap:12px">' + memAv(nameOfEmail(p.email).charAt(0).toUpperCase()) + '<span style="flex:1;display:flex;flex-direction:column;min-width:0"><b>' + esc(nameOfEmail(p.email)) + '</b><span class="sub" style="overflow-wrap:anywhere">' + esc(p.email) + ' · 나를 초대함</span></span><span class="chip" style="background:var(--u-hair);color:var(--u-ink2)">' + (sh ? '가계부를 보여 줌' : '가계부 안 보여 줌') + '</span></div>'; }).join('')
        + (mine.length + joined.length ? '' : '<span class="sub" style="padding:8px 0">아직 함께 쓰는 사람이 없습니다.</span>') + '</div>'
        + '<div class="note"><span>가계부는 각자 「내 가계부 보여 주기」를 켠 사람의 것만 보이고, 남의 가계부는 보기만 합니다. 언제든 끌 수 있습니다.</span></div>';
    } else if (tab === 'give') {
      var gs = X.env.filter(function (r) { return inYM(r.event_date, S.mym); });
      /* 2026-11-22 대표 지적 「가족 공간 B 것인데 왜 가족 공간 A에도 보여?」: 주고받은 돈은 내 개인 기록이라, 가족 · 사업 공간에서는 이 공간에 공유한 것(「[종류] 이름」 줄이 이 공간 가계부에 있는 것)만 보입니다 */
      var spOnly = S.sp === 'fam' || S.sp === 'store';
      if (spOnly) gs = gs.filter(function (r) { var g = gType(r), tag = '[' + (g === '경조사' ? eKindName(r) : g) + '] ' + String(r.person || '').trim();
        return (X.biz || []).some(function (e) { return e.created_by === UID && String(e.memo || '').trim() === tag && e.entry_date === r.event_date; }); });
      body = monthNav() + '<div class="row"><b style="font-size:15px">' + gs.length + '건</b><button type="button" class="pill" data-addgive="1">+ 기록</button></div>'
        + (spOnly ? '<span class="sub">이 공간에 공유한 주고받은 돈만 보입니다. 모든 기록은 「나」에서 볼 수 있습니다.</span>' : '')
        + (gs.length ? giveSplit(gs) + dayGroups(gs.slice().sort(function (x, y) { return x.event_date < y.event_date ? 1 : x.event_date > y.event_date ? -1 : 0; }), 'event_date', giveRowBtn, giveSum) : empty('이 달의 기록이 없습니다', ''));
    } else if (tab === 'biz') {
      var FM = S.sp === 'fam', fsp = FM ? curSpace() : null;
      if (FM && fsp && !fsp.led) return famStartCard(fsp);
      if (FM && fsp && fsp.led !== X.pid) return '<div class="card" style="padding:20px">' + (window.DS_LOADER ? DS_LOADER.lines(3) : '<span class="sub">불러오는 중입니다</span>') + '</div>';
      if (!X.pid) return noBiz();
      var es = X.biz.filter(function (e) { return inYM(e.entry_date, S.mym); }).sort(function (a, b) { return a.entry_date < b.entry_date ? 1 : -1; });
      var L1 = '수입', L2 = '지출', c2 = FM ? 'var(--s-fam)' : 'var(--s-store)';
      body = monthNav() + '<div class="grid2"><div class="card" style="gap:2px"><span class="sub">' + L1 + '</span><b class="mid">' + W(bizRev(S.mym)) + '</b></div><div class="card" style="gap:2px"><span class="sub">' + L2 + '</span><b class="mid">' + W(bizCost(S.mym)) + '</b></div></div>'
        + splitBar(bizRev(S.mym), bizCost(S.mym), L1, L2, 'var(--u-ok)', c2)
        + '<div class="row"><b style="font-size:15px">' + es.length + '건</b>' + (FM ? '<span style="display:flex;gap:6px"><button type="button" class="pill" data-famrec="expense">+ 지출</button><button type="button" class="pill" data-famrec="revenue">+ 수입</button></span>' : '<button type="button" class="pill" data-form="biz">+ 기록</button>') + '</div>'
        + (es.length ? (function () {
            var catOf = function (e) { return X.cats.filter(function (x) { return x.id === e.category_id; })[0] || {}; }, KN = { revenue: '수입', cogs: '지출', expense: '지출' };
            return dayGroups(es, 'entry_date', function (e) { var c = catOf(e), rv = c.kind === 'revenue';
              return noteWrap(noteBtn('biz', null, X.pid, e.id, e.memo || c.name), editBtn('data-ebiz', e.id, esc(e.memo || c.name || '분류 없음'), (e.memo ? esc(c.name || '분류 없음') + (KN[c.kind] ? ' · ' : '') : '') + (KN[c.kind] || (e.memo ? '' : '분류 없음')), '<b class="' + (rv ? 'pos' : '') + '" style="flex:none">' + (rv ? '+' : '') + W(e.amount) + '</b>', badge(c.name || '분류', c.id || 'x')));
            }, function (rs) { var o = 0, i = 0; rs.forEach(function (e) { if (catOf(e).kind === 'revenue') i += +e.amount || 0; else o += +e.amount || 0; }); return inOut(o, i); });
          })() : empty('이 달의 기록이 없습니다', '')) + (S.mym < monthStart(YM, 5).slice(0, 7) ? '<span class="sub">최근 6개월 기록만 불러옵니다.</span>' : '');
    } else if (tab === 'cats') {
      if (!X.pid) return noBiz();
      var KN = { revenue: '수입', cogs: '기타 지출', expense: '지출' };   /* 사업 공간을 걷어내 매출 · 원가라는 말을 쓰지 않음(2026-11-29 대표) — 「기타 지출」 묶음은 분류가 있을 때만 */
      body = '<div class="row"><b style="font-size:15px">분류 ' + X.cats.filter(function (c) { return !c.archived; }).length + '개</b><button type="button" class="pill" data-newcat="1">+ 분류</button></div>'
        + ['revenue', 'cogs', 'expense'].map(function (k) { var cs = X.cats.filter(function (c) { return c.kind === k && !c.archived; }); if (k === 'cogs' && !cs.length) return ''; return '<div class="card" style="gap:6px"><b style="font-size:15px">' + KN[k] + '</b>' + (cs.length ? cs.map(function (c) { return '<span style="font-size:14.5px;border-top:1px solid var(--u-hair);padding-top:6px">' + esc(c.name) + '</span>'; }).join('') : '<span class="sub">없음</span>') + '</div>'; }).join('');
    } else if (tab === 'staff') {
      if (!X.pid) return noBiz();
      body = (bizProfs().length > 1 ? '<div class="fld"><label for="pidSel">사업장</label><select id="pidSel" class="sel">' + bizProfs().map(function (p) { return '<option value="' + p.id + '"' + (p.id === X.pid ? ' selected' : '') + '>' + esc(p.name) + '</option>'; }).join('') + '</select></div>' : '')
        + '<div class="card" style="gap:0"><div class="row" style="padding-bottom:8px"><b style="font-size:16px">함께 쓰는 사람</b>' + (((X.profiles.filter(function (p) { return p.id === X.pid; })[0] || {}).user_id === UID) ? '<button type="button" class="pill" data-addmem="store" data-ds-new="2026-11-20">+ 추가하기</button>' : '') + '</div>' + (((X.profiles.filter(function (p) { return p.id === X.pid; })[0] || {}).user_id === UID) ? pendRows() : '') + (X.bizMem.length ? X.bizMem.map(function (m) { var pm = m.perms || {}, n = Object.keys(pm).filter(function (x) { return pm[x]; }).length; return '<div class="row" style="border-top:1px solid var(--u-hair);padding:10px 0;gap:12px">' + memAv((m.display_name || '멤').charAt(0)) + '<b style="flex:1">' + esc(m.display_name || '멤버') + '</b><span class="chip" style="background:var(--u-hair);color:var(--u-ink2)">' + (m.user_id === UID ? '나' : n ? '메뉴 ' + n + '개' : '보기만') + '</span></div>'; }).join('') : '<span class="sub">나 혼자 쓰는 사업장입니다.</span>') + '</div>';
    }
    return body;
  }
  function noBiz() { if (!ACC.business) return empty('매출 · 손익은 전용 코드가 있는 계정에서 쓸 수 있습니다', '사업을 하고 계시면 문의해 주시길 바랍니다.', '<a class="btn" href="/consulting.html" style="margin-top:6px;text-decoration:none;display:inline-flex;align-items:center;justify-content:center">문의하기</a>');
    return empty('사업장이 없습니다', '사업장을 만들면 매출과 비용을 기록할 수 있습니다.', '<button type="button" class="btn" data-newbiz="1" style="margin-top:6px">사업장 만들기</button>'); }

  /* ---------- 수정 창 ---------- */
  var DEL = function (kind) { return '<div class="shrow"><button type="button" class="shact del" data-del="' + kind + '"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/></svg><span>' + (kind === 'plan' ? '계획 삭제 (할 일 · 지출 포함)' : '삭제') + '</span></button></div>'; };
  var sel = function (id, arr, cur) { return '<select id="' + id + '" class="sel">' + arr.map(function (c) { return '<option value="' + c[0] + '"' + (c[0] === cur ? ' selected' : '') + '>' + c[1] + '</option>'; }).join('') + '</select>'; };
  /* 금액 칸이면(날짜 · 개월 · 연수 칸이 아니면) 천 단위 쉼표를 붙입니다 — 읽을 때는 numv 가 숫자만 남깁니다 */
  var NOCM = { fDay: 1, fLife: 1, fTerm: 1, rCycle: 1 };
  var numIn = function (id, v, ph) { var cm = !NOCM[id], n = (v != null && v !== '') ? Math.round(v) : ''; return '<input id="' + id + '" type="text" inputmode="numeric" autocomplete="off"' + (cm ? ' data-cm="1"' : '') + ' placeholder="' + (ph || '') + '" value="' + (cm && n !== '' ? commaStr(n) : n) + '">'; };
  function editBook(id) {
    var r = X.book.filter(function (x) { return x.id === id; })[0]; if (!r) return;
    var cats = r.kind === 'income' ? incPick(r.category) : EXP; S.edit = id; S.editRow = r;
    openSheet('<span class="grip"></span><div class="sh-h"><b>' + (r.kind === 'income' ? '수입' : '지출') + ' 수정</b>' + XB + '</div>'
      + F('fAmt', '금액', numIn('fAmt', r.amount)) + '<div class="grid2">' + F('fDate', '날짜', '<input id="fDate" type="date" value="' + esc(r.date) + '">') + F('fCat', '분류', sel('fCat', cats, r.category)) + '</div>'
      + F('fMemo', '메모', '<input id="fMemo" type="text" maxlength="80" autocomplete="off" value="' + esc(r.memo || '') + '">')
      + (r.kind === 'income' ? supNote('bk', r.category) : (window.DS_WHO ? DS_WHO.chips(DS_WHO.get(r.id), true) : ''))
      + payFields(r.kind, r)
      + (function () { var ls = planLinked(r.id); if (!ls.length) return ''; var pn = ls.map(function (i) { var p = X.proj.filter(function (x) { return x.id === i.proj_id; })[0]; return p ? p.title : ''; }).filter(Boolean); return '<div class="note"><span>계획 「' + esc(pn.join(' · ')) + '」에 불러온 지출입니다. 고치면 계획에도 함께 바뀌고, 삭제하면 계획에서도 빠집니다.</span></div>'; })()
      + '<button type="button" class="btn" data-upd="book">저장</button>' + (spaces().some(function (x) { return ledOf(x); }) ? '<div class="shrow"><button type="button" class="shact" data-shareone="' + esc(r.id) + '"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="7" cy="12" r="2.5"/><circle cx="17" cy="6" r="2.5"/><circle cx="17" cy="18" r="2.5"/><path d="M9.2 10.8l5.6-3.4M9.2 13.2l5.6 3.4"/></svg><span>가족 · 모임 · 사업 공간에 공유</span><i aria-hidden="true">›</i></button></div>' : '') + (r.kind === 'expense' ? '<div class="shrow"><button type="button" class="shact" data-toasset="1"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8l8-4 8 4-8 4z"/><path d="M4 8v8l8 4 8-4V8M12 12v8"/></svg><span>이 지출을 물건으로 남기기</span><i aria-hidden="true">›</i></button></div>' : '') + (spaces().some(function (x) { return !x.all && ledOf(x); }) ? mvBtn('book:' + r.id) : '') + DEL('book'));
  }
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

  /* ---------- 자산 하나 자세히 (가계부 앱의 현재 가치 · 반복 구매 · 중고 시세 · 처분을 옮겨 옴) ---------- */
  /* 계산식은 가계부 앱 lib/depreciation.ts · lib/disposal.ts 와 같습니다 */
  function depOf(a, asOf) {
    var P = +a.purchasePrice || 0, m = a.depMethod === 'rate' || a.depMethod === 'manual' ? a.depMethod : 'straight';
    if (P <= 0) return { ok: false, why: '구매 가격을 입력하면 현재 가치를 계산합니다.' };
    if (m === 'manual') { var mv = +a.marketValue; return mv >= 0 && a.marketValue != null ? { ok: true, m: m, value: Math.round(mv), acc: Math.max(0, P - mv), daily: 0, days: a.purchaseDate ? Math.max(0, dayDiffFrom(a.purchaseDate, asOf)) : 0, P: P, R: 0 } : { ok: false, why: '현재 시세를 입력하면 계산합니다.' }; }
    if (!a.purchaseDate || !/^\d{4}-\d{2}-\d{2}$/.test(a.purchaseDate)) return { ok: false, why: '구매일을 입력하면 현재 가치를 계산합니다.' };
    var R = Math.max(0, +a.residualValue || 0); if (R > P) return { ok: false, why: '잔존가치가 구매 가격보다 큽니다.' };
    var days = Math.max(0, dayDiffFrom(a.purchaseDate, asOf));
    if (m === 'rate') { var rt = +a.depRate; if (!(rt > 0 && rt < 100)) return { ok: false, why: '연 감가율을 입력하면 계산합니다.' }; var v = Math.max(R, P * Math.pow(1 - rt / 100, days / 365)); return { ok: true, m: m, value: Math.round(v), acc: Math.round(P - v), daily: Math.round((P - v) / Math.max(1, days)), days: days, P: P, R: R }; }
    var L = +a.usefulLifeYears; if (!(L > 0)) return { ok: false, why: '내용연수를 입력하면 현재 가치를 계산합니다.' };
    var yr = (P - R) / L, dl = yr / 365, acc = Math.min(P - R, dl * days);
    return { ok: true, m: m, value: Math.round(Math.max(R, P - acc)), acc: Math.round(acc), daily: Math.round(dl), yearly: Math.round(yr), days: days, P: P, R: R };
  }
  function dayDiffFrom(a, b) { return Math.round((new Date((b || TODAY) + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5); }
  var MARKETS = [['당근', '동네 매물', 'https://www.daangn.com/search/'], ['번개장터', '전국 매물', 'https://m.bunjang.co.kr/keywords/'], ['중고나라', '전국 매물', 'https://web.joongna.com/search?keyword='], ['후르츠패밀리', '패션·명품', 'https://fruitsfamily.com/search/'], ['헬로마켓', '전국 매물', 'https://www.hellomarket.com/search?q='], ['아이디어스', '공예·핸드메이드', 'https://www.idus.com/search?keyword='], ['필웨이', '명품·패션', 'https://www.feelway.com/search.php?keyword='], ['알라딘', '중고 도서', 'https://www.aladin.co.kr/search/wsearchresult.aspx?SearchTarget=Used&SearchWord='], ['YES24', '중고 도서', 'https://www.yes24.com/product/search?domain=USED&query=']];
  function searchQ(a) { var b = (a.brand || '').trim(), md = (a.model || '').trim(), n = (a.name || '').trim(); if (md) return [b, md].filter(Boolean).join(' '); if (b && n && n.indexOf(b) < 0) return b + ' ' + n; return n || b; }
  var DMETH = [['sell', '중고 판매', 'sold', 'paid'], ['private_transfer', '지인 양도', 'gifted', 'transfer'], ['donation', '기부', 'donated', 'free'], ['trade_in', '보상판매 · 교환', 'traded_in', 'paid'], ['lend', '대여 · 임대', 'lent', 'lend'], ['recycle', '재활용 · 수리 후 재사용', 'disposed', 'free'], ['discard', '폐기 · 대형폐기물', 'disposed', 'free'], ['return_refund', '반품 · 환불', 'returned', 'refund']];
  function marketOf(id) { return (X.market || []).filter(function (s) { return s.assetId === id && !s.excluded; }); }
  function median(xs) { var s = xs.slice().sort(function (a, b) { return a - b; }), m = Math.floor(s.length / 2); return s.length ? (s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2)) : 0; }
  function vAsset() {
    var a = X.assets.filter(function (x) { return x.id === S.asset; })[0]; if (!a) return head('자산') + empty('자산을 찾지 못했습니다', '');
    var dp = depOf(a), money = a.category === 'cash' || a.category === 'investment';
    var ds = (X.disp || []).filter(function (d) { return d.assetId === a.id; }), txs = (X.tx || []).filter(function (t) { return t.assetId === a.id; });
    var out = head(a.name, '<button type="button" class="lnk" data-easset="' + esc(a.id) + '">수정</button>')
      + '<div class="card" style="gap:4px"><span class="sub">' + esc(nameIn(ASSET_CATS, a.category === 'clothing' ? 'fashion' : a.category)) + ' · ' + esc(nameIn(STATUS, a.status) || a.status) + (a.purchaseDate ? ' · ' + esc(a.purchaseDate) : '') + '</span>'
      + '<div class="row"><span>구매 가격' + (Math.max(1, +a.quantity || 1) > 1 ? ' (' + a.quantity + '개)' : '') + '</span><b>' + (a.purchasePrice ? W(a.purchasePrice) : '-') + '</b></div>' + (a.brand || a.model ? '<span class="sub">' + esc([a.brand, a.model].filter(Boolean).join(' · ')) + '</span>' : '') + '</div>'
      + repHist(a) + assetSpendCard(a, money);
    if (!money && !SLIM) {   /* 현재 가치 · 감가는 가계부 정리로 뺌(SLIM) */
      if (dp.ok) {
        var proj = [[182, '6개월 후'], [365, '1년 후'], [730, '2년 후']].map(function (p) { var d2 = depOf(a, addDays(TODAY, p[0])); return [p[1], d2.ok ? d2.value : 0]; });
        out += '<div class="card" style="gap:8px"><span class="sub">' + (dp.m === 'manual' ? '직접 입력한 시세' : dp.m === 'rate' ? '현재 가치 (정률법)' : '현재 가치 (정액법)') + '</span><b class="big">' + W(dp.value) + '</b>'
          + '<div class="row" style="border-top:1px solid var(--u-hair);padding-top:8px"><span>감가상각 누계</span><b>' + W(dp.acc) + '</b></div>'
          + (dp.daily ? '<div class="row"><span>하루 감가상각</span><b>' + W(dp.daily) + '</b></div>' : '')
          + '<span class="sub">구매 가격 ' + W(dp.P) + '의 ' + PCT(dp.value, dp.P) + '% · ' + dp.days + '일 경과</span>'
          + (dp.m === 'manual' ? '' : '<b style="font-size:14px;margin-top:6px">예상 현재 가치</b>' + proj.map(function (p) { return '<div class="row" style="gap:10px"><span style="width:64px;flex:none;font-size:14px">' + p[0] + '</span><div class="bar" style="flex:1"><i style="width:' + PCT(p[1], dp.P) + '%;background:var(--sp)"></i></div><b style="width:96px;text-align:right;flex:none">' + W(p[1]) + '</b></div>'; }).join(''))
          + '<span class="sub">참고용 추정치이며 세무상 감가상각이나 실제 중고 거래가와 다릅니다.</span></div>';
      } else out += '<div class="card"><b style="font-size:15px">현재 가치</b><span class="sub">' + esc(dp.why) + '</span><button type="button" class="pill" data-easset="' + esc(a.id) + '" style="align-self:flex-start">입력하기</button></div>';
    }
    if (held(a) && !money) {
      out += '<div class="card" style="gap:8px" id="repCard"><b style="font-size:15px">반복 구매</b><span class="sub">자주 사는 물건은 새 구매 내역을 만들어 교체 기록을 모아 둡니다. 새 내역을 만들면 현재 기록은 「사용 완료」로 바뀌고 보유 중 집계에서 빠집니다.</span>'
        + '<div class="grid2">' + F('rPrice', '구매 가격', numIn('rPrice', a.purchasePrice)) + F('rDate', '구매일', '<input id="rDate" type="date" value="' + TODAY + '">') + '</div>'
        + F('rCycle', '교체 주기(개월) · 선택', numIn('rCycle', a.repeatCycleMonths, '예: 6'))
        + (a.repeatCycleMonths && a.purchaseDate ? '<span class="sub">다음 교체 예정: ' + esc(addMonths(a.purchaseDate, a.repeatCycleMonths)) + '</span>' : '')
        + '<button type="button" class="btn" data-repeat="1">새 구매 내역 만들기 · 현재 기록은 사용 완료</button></div>';
      var q = searchQ(a), ms = marketOf(a.id), md = median(ms.map(function (s) { return +s.price; }));
      if (!SLIM) out += '<div class="card" style="gap:8px"><div class="row"><b style="font-size:15px">중고 시세</b><span class="sub">' + ms.length + '건 기록</span></div>'
        + (ms.length ? '<div class="row"><span>기록한 시세의 중앙값</span><b>' + W(md) + '</b></div>' : '')
        + '<div class="mk">' + MARKETS.map(function (m) { return '<a href="' + m[2] + encodeURIComponent(q) + '" target="_blank" rel="noopener noreferrer"><b>' + m[0] + '</b><span>' + m[1] + '</span></a>'; }).join('') + '</div>'
        + '<span class="sub">검색어: ' + esc(q) + ' · 새 창으로 열립니다</span>'
        + '<div class="grid2">' + F('mPrice', '확인한 시세', numIn('mPrice', '', '예: 150,000')) + F('mSrc', '출처', '<input id="mSrc" type="text" maxlength="30" placeholder="예: 중고 앱">') + '</div>'
        + '<button type="button" class="pill" data-market="1" style="align-self:flex-start">+ 시세 기록</button>'
        + (ms.length ? ms.slice(-5).reverse().map(function (s) { return '<div class="row" style="border-top:1px solid var(--u-hair);padding-top:6px;font-size:14px"><span>' + esc(s.sourceLabel) + ' · ' + esc((s.collectedAt || '').slice(0, 10)) + '</span><b>' + W(s.price) + '</b></div>'; }).join('') : '') + '</div>';
      if (!SLIM) out += '<div class="card" style="gap:8px"><b style="font-size:15px">처분</b><span class="sub">판매 · 양도 · 기부 · 보상판매 · 대여 · 재활용 · 폐기 · 반품의 8가지 방법으로 정리할 수 있습니다.</span><button type="button" class="btn" data-dispose="1">처분하기</button></div>';
    }
    if (ds.length) out += '<div class="card" style="gap:6px"><b style="font-size:15px">처분 기록</b>' + ds.map(function (d) { var t = txs.filter(function (x) { return x.disposalId === d.id; })[0], mt = DMETH.filter(function (m) { return m[0] === d.method; })[0]; return '<div class="row" style="border-top:1px solid var(--u-hair);padding-top:6px;font-size:14px"><span>' + esc(mt ? mt[1] : d.method) + ' · ' + esc((d.completedAt || d.createdAt || '').slice(0, 10)) + (d.stage !== 'complete' ? ' · 진행 중' : '') + '</span><b>' + (t ? (t.realizedKind === 'gain' ? '이익 ' : t.realizedKind === 'loss' ? '손실 ' : '') + W(Math.abs(t.realizedAmount != null ? t.realizedAmount : t.net)) : '-') + '</b></div>'; }).join('') + '</div>';
    return out;
  }
  function addMonths(d, n) { var x = new Date(d + 'T12:00:00'); x.setMonth(x.getMonth() + +n); return dk(x); }
  function sheetDispose(method) {
    var a = X.assets.filter(function (x) { return x.id === S.asset; })[0]; if (!a) return; method = method || 'sell';
    var mt = DMETH.filter(function (m) { return m[0] === method; })[0], kind = mt[3];
    var f = '';
    if (kind === 'paid' || kind === 'transfer') f += '<div class="grid2">' + F('dIn', method === 'trade_in' ? '보상(할인) 받은 금액' : kind === 'transfer' ? '받은 금액 (무상이면 비워 둠)' : '실제 받은 금액', numIn('dIn', '')) + F('dCost', method === 'trade_in' ? '추가로 낸 금액' : '부대 비용 (배송비 · 수수료)', numIn('dCost', '')) + '</div>';
    else if (kind === 'lend') f += '<div class="grid2">' + F('dIn', '받은 대여료', numIn('dIn', '')) + F('dDep', '보증금 (반환 예정)', numIn('dDep', '')) + '</div>' + F('dCost', '부대 비용 (선택)', numIn('dCost', ''));
    else if (kind === 'refund') f += '<div class="grid2">' + F('dRef', '환불받은 금액', numIn('dRef', '')) + F('dCost', '반품 배송비', numIn('dCost', '')) + '</div>';
    else f += F('dCost', method === 'discard' ? '폐기 수수료 (무상이면 비움)' : method === 'recycle' ? '수리 · 처리 비용' : '전달 비용 (선택)', numIn('dCost', ''));
    openSheet('<span class="grip"></span><div class="sh-h"><b>' + esc(a.name) + ' 처분</b>' + XB + '</div>'
      + F('dMethod', '어떤 방법입니까?', '<select id="dMethod" class="sel">' + DMETH.map(function (m) { return '<option value="' + m[0] + '"' + (m[0] === method ? ' selected' : '') + '>' + m[1] + '</option>'; }).join('') + '</select>')
      + f + '<div class="grid2">' + F('dWho', '상대 (선택)', '<input id="dWho" type="text" maxlength="40">') + F('dDate', '날짜', '<input id="dDate" type="date" value="' + TODAY + '">') + '</div>'
      + (kind === 'paid' ? '<label class="ck"><input type="checkbox" id="dBook" checked> 받은 돈을 내 가계부 수입으로도 남기기</label>' : '')
      + '<span class="sub">완료하면 상태가 「' + esc(nameIn(STATUS, mt[2]) || mt[2]) + '」로 바뀌고 보유 중 집계에서 빠집니다. 기록은 남습니다.</span>'
      + '<button type="button" class="btn" data-dodispose="1">처분 완료</button>');
  }
  /* 반복 구매 이력(2026-11-20 대표 「재구매 항목들도 모듈 있었는데」 — 가계부 앱 RepeatPurchasePanel 을 옮겨 옴): 같은 묶음의 구매를 날짜순으로, 합계 · 평균 간격 · 다음 교체 예정 */
  function repGroup(a) { if (!a || !a.repeatGroupKey) return []; return X.assets.filter(function (x) { return x.repeatGroupKey === a.repeatGroupKey; }).sort(function (x, y) { return String(x.purchaseDate || '') < String(y.purchaseDate || '') ? -1 : 1; }); }
  function repHist(a) {
    var g = repGroup(a); if (g.length < 2) return '';
    var tot = g.reduce(function (s, x) { return s + (+x.purchasePrice || 0) * Math.max(1, +x.quantity || 1); }, 0), gaps = [];
    for (var i = 1; i < g.length; i++) if (g[i].purchaseDate && g[i - 1].purchaseDate) gaps.push(dayDiffFrom(g[i - 1].purchaseDate, g[i].purchaseDate) / 30.44);
    var avg = gaps.length ? gaps.reduce(function (s, x) { return s + x; }, 0) / gaps.length : 0, cur = g.filter(function (x) { return held(x); }).pop(), nx = cur && cur.repeatCycleMonths && cur.purchaseDate ? addMonths(cur.purchaseDate, cur.repeatCycleMonths) : '';
    return '<div class="card" style="gap:8px" data-ds-new="2026-11-20" data-no-report><b style="font-size:15px">구매 이력 · ' + g.length + '번</b>'
      + '<div class="row"><span>지금까지 지출</span><b>' + W(tot) + '</b></div>'
      + (avg ? '<div class="row"><span>평균 교체 간격</span><b>약 ' + (Math.round(avg * 10) / 10) + '개월</b></div>' : '')
      + (nx ? '<div class="row"><span>다음 교체 예정</span><b>' + esc(nx) + '</b></div>' : '')
      + g.slice().reverse().map(function (x) { var on = x.id === a.id; return '<button type="button" class="row" data-rgo="' + esc(x.id) + '" style="border:0;border-top:1px solid var(--u-hair);background:none;padding:8px 0 2px;font:inherit;color:inherit;text-align:left;width:100%;cursor:pointer"><span>' + (+x.repeatIndex || '') + (x.repeatIndex ? '번째 · ' : '') + esc(x.purchaseDate || '-') + (held(x) ? ' · 사용 중' : '') + '</span><b' + (on ? ' style="color:var(--u-acc)"' : '') + '>' + (x.purchasePrice ? W(x.purchasePrice) : '-') + '</b></button>'; }).join('')
      + '</div>';
  }
  /* 한 줄 기록 「지갑 재구매 3만원」: 이름이 가장 비슷한 물건(사용 중인 기록 먼저)을 찾음 */
  function lcBigram(x) { var o = {}; for (var i = 0; i < x.length - 1; i++) o[x.slice(i, i + 2)] = 1; return o; }
  function lcLike(q) {
    var k = lcNorm(q); if (k.length < 1) return null; var best = null;
    X.assets.forEach(function (a) {
      if (isFixed(a) || !a.name) return; var n = lcNorm(a.name), sc = 0;
      if (n === k) sc = 3; else if (n.indexOf(k) >= 0 || (k.length >= 2 && k.indexOf(n) >= 0 && n.length >= 2)) sc = 2 + Math.min(n.length, k.length) / Math.max(n.length, k.length) * 0.5;
      else if (k.length >= 2 && n.length >= 2) { var A = lcBigram(k), B = lcBigram(n), c = 0, na = Object.keys(A).length, nb = Object.keys(B).length; Object.keys(A).forEach(function (x) { if (B[x]) c++; }); var d = 2 * c / (na + nb); if (d >= 0.5) sc = 1 + d; }
      if (!sc) return; if (held(a)) sc += 0.4; sc += (String(a.purchaseDate || '') > String(best && best.a.purchaseDate || '') ? 0.01 : 0);
      if (!best || sc > best.sc) best = { a: a, sc: sc };
    });
    return best && best.a;
  }
  function lcRepeatOpen(a, amt, t) {
    var g = repGroup(a), cur = held(a) ? a : (g.filter(function (x) { return held(x); }).pop() || a);
    S.asset = cur.id; go('asset');
    setTimeout(function () { if (amt) fillV('rPrice', String(amt)); var c = $('repCard'); if (c) { c.scrollIntoView({ block: 'center' }); c.classList.add('flash'); } toast(held(cur) ? '「새 구매 내역 만들기」를 누르면 「' + cur.name + '」 아래에 쌓입니다' : '이 물건은 이미 사용 완료입니다. 「수정」에서 상태를 바꾼 뒤 이어서 기록할 수 있습니다'); }, 60);
  }
  async function doRepeat(btn) {
    var a = X.assets.filter(function (x) { return x.id === S.asset; })[0]; if (!a || S.busy) return;
    var price = numv('rPrice'), d = val('rDate'), cyc = numv('rCycle');
    if (price == null || price < 0) return toast('구매 가격을 입력해 주시길 바랍니다'); if (!okDate(d)) return toast('구매일을 선택해 주시길 바랍니다');
    if (cyc != null && (cyc < 1 || cyc > 600 || cyc % 1)) return toast('교체 주기는 1~600 사이의 개월 수로 입력해 주시길 바랍니다');
    S.busy = true; btn.disabled = true;
    var now = new Date().toISOString(), grp = a.repeatGroupKey || ('rgroup_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8));
    var maxI = X.assets.filter(function (x) { return x.repeatGroupKey === grp; }).reduce(function (m, x) { return Math.max(m, +x.repeatIndex || 0); }, 0);
    var old = JSON.parse(JSON.stringify(a)); old.status = 'used_up'; old.repeatGroupKey = grp; old.repeatIndex = a.repeatIndex || 1; if (cyc != null) old.repeatCycleMonths = cyc; old.updatedAt = now; old.updatedBy = UID;
    var nx = JSON.parse(JSON.stringify(a)); nx.id = 'asset_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8); nx.purchaseDate = d; nx.purchasePrice = Math.round(price); nx.status = 'in_use'; nx.repeatGroupKey = grp; nx.repeatIndex = Math.max(maxI, +a.repeatIndex || 1) + 1; if (cyc != null) nx.repeatCycleMonths = cyc; nx.useStartDate = d;
    ['warrantyEndDate', 'memo', 'closedAt', 'closedMethod', 'closeLog', 'remainingPrincipal', 'costHistory'].forEach(function (k) { delete nx[k]; }); nx.createdAt = now; nx.updatedAt = now; nx.createdBy = UID; nx.updatedBy = UID;
    try {
      await syncOps([['assets', old.id, old], ['assets', nx.id, nx]]);
      Object.keys(a).forEach(function (k) { delete a[k]; }); Object.assign(a, old); X.assets.push(nx); S.asset = nx.id; S.busy = false; render(); window.scrollTo(0, 0); toast('새 구매 내역을 만들었습니다');
    } catch (er) { S.busy = false; btn.disabled = false; toast(er.message && /[가-힣]/.test(er.message) ? er.message : '저장하지 못했습니다'); }
  }
  async function addMarket(btn) {
    var a = X.assets.filter(function (x) { return x.id === S.asset; })[0], p = numv('mPrice'), src = val('mSrc');
    if (!a || !(p > 0)) return toast('확인한 시세를 숫자로 입력해 주시길 바랍니다'); if (S.busy) return;
    S.busy = true; btn.disabled = true;
    var s = { id: 'mk_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8), assetId: a.id, basis: 'asking_price', price: Math.round(p), sourceLabel: (src || '직접 확인').slice(0, 30), collectedAt: new Date().toISOString() };
    try { await syncOps([['market', s.id, s]]); X.market.push(s); S.busy = false; render(); toast('시세를 기록했습니다'); }
    catch (er) { S.busy = false; btn.disabled = false; toast('저장하지 못했습니다'); }
  }
  async function doDispose(btn) {
    var a = X.assets.filter(function (x) { return x.id === S.asset; })[0]; if (!a || S.busy) return;
    var method = val('dMethod'), mt = DMETH.filter(function (m) { return m[0] === method; })[0], d = val('dDate');
    if (!okDate(d)) return toast('날짜를 선택해 주시길 바랍니다');
    var inn = numv('dIn'), cost = numv('dCost'), dep = numv('dDep'), ref = numv('dRef');
    if ((method === 'sell' || method === 'trade_in') && !(inn > 0)) return toast('받은 금액을 입력해 주시길 바랍니다');
    if (method === 'return_refund' && !(ref > 0)) return toast('환불받은 금액을 입력해 주시길 바랍니다');
    var money = {}; if (inn != null) money.incomeActual = Math.round(inn); if (cost != null) money.costActual = Math.round(cost); if (dep != null) money.deposit = Math.round(dep); if (ref != null) money.refund = Math.round(ref);
    var tk = method === 'private_transfer' ? (inn > 0 ? 'paid' : 'free') : undefined;
    var now = new Date().toISOString(), id = 'disp_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
    var rec = { id: id, assetId: a.id, workspaceId: a.workspaceId || wsId(), method: method, stage: 'complete', approvedByUser: true, approvedAt: now, completedAt: now, createdAt: now, updatedAt: now };
    if (tk) rec.transferKind = tk; if (Object.keys(money).length) rec.money = money; if (val('dWho')) rec.recipientName = val('dWho').slice(0, 40); if (inn > 0) rec.recoveredAt = d;
    var I = money.incomeActual || 0, Cc = money.costActual || 0, Dp = money.deposit || 0, Rf = money.refund || 0, net = I - Cc, P = +a.purchasePrice || 0, rk, ra;
    if (method === 'return_refund') { if (P > 0) { ra = Rf - Cc - P; rk = ra < 0 ? 'loss' : ra > 0 ? 'gain' : 'break_even'; } else rk = 'unknown'; }
    else if (method === 'sell' || method === 'trade_in' || tk === 'paid') { if (P > 0) { ra = net - P; rk = ra > 0 ? 'gain' : ra < 0 ? 'loss' : 'break_even'; } else rk = 'unknown'; }
    else { rk = 'expense_only'; ra = -Cc; }
    var tx = { id: 'tx_' + id, disposalId: id, assetId: a.id, workspaceId: rec.workspaceId, method: method, occurredAt: now, income: I, cost: Cc, deposit: Dp, refund: Rf, net: net, purchasePrice: a.purchasePrice, purchaseDate: a.purchaseDate, realizedKind: rk };
    if (tk) tx.transferKind = tk; if (rk !== 'unknown') tx.realizedAmount = ra; if (rec.recoveredAt) tx.recoveredAt = rec.recoveredAt;
    var na = JSON.parse(JSON.stringify(a)); na.status = mt[2]; na.updatedAt = now; na.updatedBy = UID;
    S.busy = true; btn.disabled = true; btn.textContent = '저장하는 중입니다';
    try {
      await syncOps([['disposals', id, rec], ['tx', tx.id, tx], ['assets', a.id, na]]);
      X.disp.push(rec); X.tx.push(tx); Object.keys(a).forEach(function (k) { delete a[k]; }); Object.assign(a, na);
      var note = '처분을 완료했습니다';
      if ($('dBook') && $('dBook').checked && I - Cc > 0) { try { await addBook('income', d, I - Cc, 'side', ('[처분] ' + a.name).slice(0, 80)); } catch (e2) { note = '처분은 저장했지만 가계부에는 남기지 못했습니다'; } }
      S.busy = false; closeSheet(); render(); toast(note);
    } catch (er) { S.busy = false; btn.disabled = false; btn.textContent = '처분 완료'; toast(er.message && /[가-힣]/.test(er.message) ? er.message : '저장하지 못했습니다'); }
  }
  /* 가계부의 지출 한 줄을 물건(자산)으로 */
  /* 지출 → 물건으로 넘길 때의 이름 · 구매 가격 · 구매일(2026-11-19 대표 지시 「할부 한 달 치가 아니라 총금액으로」).
     할부로 나눠 적은 줄(메모 끝 「(할부 2/3)」)은 그 묶음 전체로 봅니다: 이름은 표시를 뗀 메모, 구매 가격은 묶음 합계, 구매일은 첫 달 날짜.
     묶음 = 같은 분류 · 같은 메모 · 같은 개월 수이고 달이 차례로 이어지는 줄(예전 가계부 화면 lib/book.ts assetSource 와 같은 규칙). */
  var INST_TAG = /\s*\(할부 (\d+)\/(\d+)\)$/;
  function assetSrc(r) {
    var m = INST_TAG.exec(r.memo || ''), plain = function (x) { return String(x || '').replace(INST_TAG, '').trim(); };
    if (!m) return { name: (r.memo || CATN[r.category] || '물건').slice(0, 60), price: r.amount, date: r.date, n: 0 };
    var i = +m[1], n = +m[2], base = plain(r.memo);
    var mon = function (d, add) { var y = +d.slice(0, 4), mo = +d.slice(5, 7) - 1 + add; y += Math.floor(mo / 12); mo = ((mo % 12) + 12) % 12; return y + '-' + pad(mo + 1); };
    var first = mon(r.date, -(i - 1));
    var set = X.book.filter(function (x) {
      if (x.kind !== 'expense' || x.category !== r.category || plain(x.memo) !== base) return false;
      var t = INST_TAG.exec(x.memo || ''); return !!t && +t[2] === n && String(x.date || '').slice(0, 7) === mon(first + '-01', +t[1] - 1);
    });
    if (!set.length) set = [r];
    return { name: (base || CATN[r.category] || '물건').slice(0, 60), price: set.reduce(function (a, x) { return a + (+x.amount || 0); }, 0), date: set.reduce(function (a, x) { return x.date < a ? x.date : a; }, set[0].date), n: n, got: set.length };
  }
  /* 물건 → 지출로 남기기(2026-11-20 대표 「이 물건을 지출로 남기기도 만들어 주라」): 구매 가격 · 구매일 · 이름을 채운 「지출 기록」 창을 열고,
     이용자가 분류 · 결제 수단(할부 포함)을 확인해 저장할 때만 가계부에 남깁니다. 남긴 줄에는 fromAsset 을 달아 두 번 남기지 않게 합니다.
     지출에서 넘어온 물건(asset.srcBook)은 이미 가계부에 있으므로 단추 대신 안내만 */
  var ACAT2EXP = { electronics: 'living', appliance: 'living', furniture: 'living', stationery: 'living', fashion: 'beauty', clothing: 'beauty', other: 'etc' };
  function assetBooked(a) {
    if (a.srcBook || X.book.some(function (r) { return r.fromAsset === a.id; }) || assetPlan(a)) return true;
    /* 예전에 지출에서 넘긴 물건(표시가 없던 때): 같은 이름 · 구매일 · 금액의 지출이 있으면 이미 있는 것으로 봄 */
    var nm = String(a.name || '').trim(); if (!nm || !a.purchaseDate) return false;
    return X.book.some(function (r) { if (r.kind !== 'expense' || String(r.memo || CATN[r.category] || '').replace(INST_TAG, '').trim().slice(0, 60) !== nm) return false; var src = assetSrc(r); return src.date === a.purchaseDate && Math.round(src.price) === Math.round(+a.purchasePrice || 0); });
  }
  /* 물건 → 지출을 할부로 남겼는데 첫 결제일이 아직이면 가계부에는 줄이 없고 할부 계획(X.iplan)에만 있습니다(2026-11-20 대표 「전환해 놓은 물건이 지출 불러오기에 안 떠」).
     예전에 표시 없이 남긴 할부는 이름 · 산 날 · 총액이 같으면 같은 것으로 봅니다 */
  function assetPlan(a) {
    var M = X.iplan || {}, nm = String(a.name || '').trim(), pr = Math.round(+a.purchasePrice || 0);
    for (var g in M) { var P = M[g]; if (!P) continue; if (P.fromAsset === a.id || (nm && P.name === nm.slice(0, 60) && P.buy === a.purchaseDate && Math.abs(Math.round(+P.p || 0) - pr) <= 1)) return { g: g, P: P }; }
    return null;
  }
  function assetSpendCard(a, money) {
    if (money || !(+a.purchasePrice > 0)) return '';
    var ap = assetPlan(a);
    if (ap && !X.book.some(function (r) { return r.fromAsset === a.id || (r.inst && r.inst.g === ap.g); })) { var nx = (ap.P.rows || []).filter(function (x) { return x.d > TODAY; })[0];
      return '<div class="card" style="gap:6px"><b style="font-size:15px">지출 기록</b><span class="sub">이 물건은 ' + (ap.P.n || '') + '개월 할부 지출로 남겼습니다(총 ' + W(ap.P.p || 0) + ').' + (nx ? ' 첫 결제일 ' + esc(dLabel(nx.d)) + '부터 결제일마다 가계부에 기록됩니다.' : '') + ' 계획에는 「내 지출에서 불러오기 ▸ 할부로 산 것」에서 불러올 수 있습니다.</span></div>'; }
    if (assetBooked(a)) { var r0 = X.book.filter(function (r) { return r.fromAsset === a.id; })[0]; return '<div class="card" style="gap:6px"><b style="font-size:15px">지출 기록</b><span class="sub">이 물건은 가계부에 지출로 남아 있습니다' + (r0 ? ' (' + esc(dLabel(r0.date)) + ' · ' + W(r0.amount) + ')' : '') + '.</span>' + (r0 ? '<button type="button" class="lnk" data-ebook="' + esc(r0.id) + '" style="align-self:flex-start">그 지출 열기 ›</button>' : '') + '</div>'; }
    return '<div class="card" style="gap:8px" data-ds-new="2026-11-20"><b style="font-size:15px">지출로 남기기</b><span class="sub">가계부에 아직 이 물건을 산 지출이 없다면, 구매 가격 · 구매일로 지출 기록 창을 채워 드립니다. 분류 · 결제 수단(카드 할부 포함)을 확인한 뒤 저장하시길 바랍니다.</span><button type="button" class="btn ghost" data-a2b="' + esc(a.id) + '">지출로 남기기</button></div>';
  }
  function assetToBook(id) {
    var a = X.assets.filter(function (x) { return x.id === id; })[0]; if (!a) return;
    if (assetBooked(a)) return toast('이미 가계부에 지출로 남아 있습니다');
    formBook('expense');
    qaFill({ amt: +a.purchasePrice || 0, date: okDate(a.purchaseDate) ? a.purchaseDate : TODAY, memo: a.name });
    setSel('fCat', ACAT2EXP[a.category] || 'etc');
    var sv = document.querySelector('[data-save="book"]'); if (sv) sv.setAttribute('data-from-asset', a.id);
    var hd = document.querySelector('#sheet .sh-h b'); if (hd) hd.textContent = '물건을 지출로 남기기';
  }
  async function bookToAsset(btn) {
    var r = X.book.filter(function (x) { return x.id === S.edit; })[0]; if (!r || S.busy) return;
    var src = assetSrc(r);
    var now = new Date().toISOString(), v = { id: 'asset_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8), srcBook: r.id, workspaceId: wsId(), name: src.name, category: 'other', quantity: 1, status: 'in_use', isPackage: false, purchasePrice: src.price, purchaseDate: src.date, createdAt: now, updatedAt: now, createdBy: UID, updatedBy: UID };
    S.busy = true; btn.disabled = true;
    try { await syncOps([['assets', v.id, v]]); X.assets.push(v); S.busy = false; closeSheet(); S.asset = v.id; go('asset'); toast(src.n ? '할부 ' + src.got + '회분을 합친 ' + W(src.price) + '으로 남겼습니다. 분류 · 내용연수를 수정하시길 바랍니다' : '물건으로 남겼습니다. 분류 · 내용연수를 수정하시길 바랍니다'); }
    catch (er) { S.busy = false; btn.disabled = false; toast('저장하지 못했습니다'); }
  }
  async function syncOps(list) {
    var ops = list.map(function (x) { var key = x[0] + '/' + x[1]; return { collection: x[0], id: x[1], value: x[3] ? null : x[2], deleted: !!x[3], base: X.rev[key] || 0, change_id: uuid() }; });
    var r = await AS().rpc('sync_account_changes', { ops: ops });
    if (r.error) throw r.error;
    if (r.data && r.data.conflicts && r.data.conflicts.length) { await load(['book']); throw new Error('다른 기기에서 먼저 바뀌어 저장하지 않았습니다. 새로 불러왔으니 다시 해 주시길 바랍니다'); }
    ops.forEach(function (o) { var k = o.collection + '/' + o.id, e = r.data && r.data.entries && r.data.entries[k]; if (e) X.rev[k] = e.revision; });
  }

  /* ---------- 창 ---------- */
  var XB = '<button type="button" class="x" data-close="1" aria-label="닫기"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>';
  function openSheet(html, top) { if ($('sheetWrap').hidden) S.stk = []; $('sheet').innerHTML = html; var w = $('sheetWrap'); w.classList.toggle('top', !!top); w.hidden = false; var sh = $('sheet');
    /* 닫기가 늘 보이게(2026-11-19 대표 지적 「뒤로가기 또는 닫기가 없다」): 머리줄이 없는 창에는 닫기 줄을 넣고, 머리줄은 스크롤해도 위에 붙어 있습니다(app.css .sh-h). 열 때 맨 위에서 시작합니다 */
    if (!sh.querySelector('.sh-h')) sh.insertAdjacentHTML('afterbegin', '<div class="sh-h"><b></b>' + XB + '</div>');
    var f = sh.querySelector('input:not([type=hidden]),select'); if (f && !top && !(window.matchMedia && matchMedia('(pointer:coarse)').matches)) { try { f.focus({ preventScroll: true }); } catch (e) { f.focus(); } }
    try { dressSheet(sh); } catch (e) {}
    sh.scrollTop = 0; }
  /* 창 꾸미기(2026-11-19 대표 지시 「돌봄 창처럼 · 하나라도 밋밋하지 않게」): 저장 방식은 그대로 두고 겉모습만 —
     · 고르기(목록 10개 이하)는 알약 묶음으로(원래 목록은 숨겨 두고 값만 함께 바꿈)
     · 금액 칸은 ₩ 표시와 「+1만」 같은 빠른 더하기, 날짜 칸은 「오늘 · 어제」
     · 머리줄에 오늘 날짜, 맨 아래 저장 단추는 「취소」와 나란히 */
  function dressSheet(sh) {
    var hd = sh.querySelector('.sh-h');
    if (hd && !hd.querySelector('.now') && sh.querySelector('.fld')) { var nw = new Date(); var nowEl = document.createElement('span'); nowEl.className = 'now'; nowEl.textContent = (nw.getMonth() + 1) + '.' + nw.getDate() + ' ' + '일월화수목금토'.charAt(nw.getDay()); var xb = hd.querySelector('.x'); hd.insertBefore(nowEl, xb || null); }
    sh.querySelectorAll('select.sel').forEach(function (se) {
      if (se.multiple || se.options.length < 1 || se.options.length > 16 || se.nextElementSibling && se.nextElementSibling.classList.contains('segx')) return;
      var g = document.createElement('div'); g.className = 'segx'; g.setAttribute('role', 'radiogroup'); if (se.id) g.setAttribute('aria-labelledby', se.id);
      Array.prototype.forEach.call(se.options, function (o) { var b = document.createElement('button'); b.type = 'button'; b.textContent = o.textContent; b.setAttribute('role', 'radio'); b.dataset.v = o.value; if (o.value === se.value) { b.className = 'on'; b.setAttribute('aria-checked', 'true'); } else b.setAttribute('aria-checked', 'false');
        b.addEventListener('click', function (ev) { ev.stopPropagation(); se.value = o.value; g.querySelectorAll('button').forEach(function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-checked', on ? 'true' : 'false'); }); se.dispatchEvent(new Event('change', { bubbles: true })); se.dispatchEvent(new Event('input', { bubbles: true })); }); g.appendChild(b); });
      se.style.display = 'none'; se.parentNode.insertBefore(g, se.nextSibling);
      /* 리디자인(2026-11-25 — 대표 「분류는 아래 더 보기 해서 펼칠 수 있게」): 분류가 8개를 넘으면 많이 쓴 4개(+ 지금 고른 것)만 먼저, 나머지는 「분류 더 보기」 */
      var lb0 = se.closest('.fld') && se.closest('.fld').querySelector('label');
      if (se.options.length > 8 && lb0 && /분류/.test(lb0.textContent)) {
        var use = {}; (X.book || []).forEach(function (r) { if (r.category) use[r.category] = (use[r.category] || 0) + 1; });
        var bs = Array.prototype.slice.call(g.querySelectorAll('button')).map(function (b, i) { return [b, i]; });
        bs.sort(function (a, b) { return ((use[b[0].dataset.v] || 0) - (use[a[0].dataset.v] || 0)) || (a[1] - b[1]); });
        bs.forEach(function (x, i) { g.appendChild(x[0]); if (i >= 4 && !x[0].classList.contains('on')) x[0].classList.add('gr-more'); });
        var hid = g.querySelectorAll('.gr-more').length;
        if (hid) { var mb = document.createElement('button'); mb.type = 'button'; mb.className = 'gr-morebtn'; mb.setAttribute('aria-expanded', 'false'); mb.textContent = '분류 더 보기 (' + hid + '개) ▾';
          mb.addEventListener('click', function (ev) { ev.stopPropagation(); var op = g.classList.toggle('gr-open'); mb.setAttribute('aria-expanded', op ? 'true' : 'false'); mb.textContent = op ? '접기 ▴' : '분류 더 보기 (' + hid + '개) ▾'; });
          g.parentNode.insertBefore(mb, g.nextSibling); }
      }
    });
    sh.querySelectorAll('input[inputmode=numeric]').forEach(function (inp) {
      if (inp.closest('.amtw')) return;
      var lb = inp.closest('.fld') && inp.closest('.fld').querySelector('label'); var t = lb ? lb.textContent : '';
      if (!/금액|돈|매출|비용|가격|값|예산/.test(t) && inp.id !== 'fAmt') return;
      var w = document.createElement('div'); w.className = 'amtw'; inp.parentNode.insertBefore(w, inp); w.appendChild(inp); w.insertAdjacentHTML('afterbegin', '<i aria-hidden="true">₩</i>');
      var q = document.createElement('div'); q.className = 'qchips'; q.setAttribute('aria-label', '빠른 입력');
      var fxq = window.DS_FX && DS_FX.on(); (fxq ? [['+1', 1], ['+10', 10], ['+50', 50], ['+100', 100]] : [['+1천', 1000], ['+1만', 10000], ['+5만', 50000], ['+10만', 100000]]).forEach(function (x) { var b = document.createElement('button'); b.type = 'button'; b.textContent = x[0]; b.addEventListener('click', function (ev) { ev.stopPropagation(); var cur = inp.dataset.fx === '1' ? (parseFloat(String(inp.value || '').replace(/[^0-9.]/g, '')) || 0) : (+String(inp.value || '').replace(/[^0-9]/g, '') || 0); var nv = cur + x[1]; inp.value = String(inp.dataset.fx === '1' ? Math.round(nv * 100) / 100 : nv); inp.dispatchEvent(new Event('input', { bubbles: true })); }); q.appendChild(b); });
      w.parentNode.insertBefore(q, w.nextSibling); commaIn(inp);
    });
    sh.querySelectorAll('.amtw input').forEach(function (inp) { fxPrep(inp); commaIn(inp); });   /* 기본 통화(2026-11-24) */
    sh.querySelectorAll('input[type=date]').forEach(function (inp) {
      if (inp.dataset.dq) return; inp.dataset.dq = '1';
      var q = document.createElement('div'); q.className = 'qchips';
      [['오늘', 0], ['어제', -1], ['그저께', -2]].forEach(function (x) { var b = document.createElement('button'); b.type = 'button'; b.textContent = x[0]; var k = addDays(TODAY, x[1]); if (inp.value === k) b.className = 'on';
        b.addEventListener('click', function (ev) { ev.stopPropagation(); inp.value = k; q.querySelectorAll('button').forEach(function (y) { y.classList.toggle('on', y === b); }); inp.dispatchEvent(new Event('change', { bubbles: true })); }); q.appendChild(b); });
      inp.addEventListener('change', function () { q.querySelectorAll('button').forEach(function (y, i) { y.classList.toggle('on', inp.value === addDays(TODAY, -i)); }); });
      inp.parentNode.insertBefore(q, inp.nextSibling);
    });
    Array.prototype.forEach.call(sh.querySelectorAll('.fld'), function (fl) { var row = fl.parentNode; if (row && row !== sh && getComputedStyle(row).display === 'grid') row.style.gridTemplateColumns = '1fr'; });
    var pbs = Array.prototype.filter.call(sh.querySelectorAll('.btn[data-upd],.btn[data-save],.btn[data-famsave]'), function (b) { return b.parentNode === sh && !b.classList.contains('ghost'); }), pb = pbs[pbs.length - 1];
    if (pb && !pb.closest('.sh-f')) {
      var f = document.createElement('div'); f.className = 'sh-f'; sh.insertBefore(f, pb);
      f.insertAdjacentHTML('afterbegin', '<button type="button" class="btn ghost" data-close="1">취소</button>'); f.appendChild(pb);
      var nx = f.nextElementSibling; if (nx && nx.classList.contains('sub')) { f.parentNode.insertBefore(nx, f); }
    }
  }
  /* 타고 들어간 창에서 돌아오기(2026-11-25 대표 「타고>타고 들어가면 타고<타고로 돌아가게」): data-ret 단추로 다른 창을 열면 지금 창(입력한 값 포함)을 쌓아 두고,
     그 창을 저장하거나 닫으면 쌓아 둔 창으로 돌아옵니다. 맨 처음 창을 닫으면 그대로 닫힙니다. */
  function sheetPush() {
    var sh = $('sheet'), w = $('sheetWrap'); if (!sh || !w || w.hidden) return;
    var fr = document.createDocumentFragment(); while (sh.firstChild) fr.appendChild(sh.firstChild);   /* 노드를 그대로 옮겨 두어 입력값 · 단추 동작이 그대로 남습니다 */
    (S.stk = S.stk || []).push({ fr: fr, edit: S.edit, top: w.classList.contains('top'), y: sh.scrollTop });
  }
  function closeSheet(all) {
    var w = $('sheetWrap'), st = S.stk && S.stk.length && !all ? S.stk.pop() : null;
    if (all) S.stk = [];
    if (!st) { w.hidden = true; S.gPlan = null; S.gPlanFilled = 0; return; }
    var sh = $('sheet'); sh.innerHTML = ''; sh.appendChild(st.fr); w.classList.toggle('top', !!st.top); w.hidden = false; S.edit = st.edit;
    if (S.retPm) { pmReturn(sh, S.retPm); S.retPm = ''; }
    sh.scrollTop = st.y || 0;
  }
  /* 새로 등록한 카드 · 통장을 돌아온 창에 바로 보이게(2026-11-26 대표 「저장한 카드가 바로 안 뜸」): 쌓아 둔 창은 열 때의 결제 수단 줄을 그대로 갖고 있어
     「내 결제 수단」 칩이 없었음 — 결제 수단 묶음을 지금 목록으로 다시 그리고, 새 카드를 골라 둡니다(입력한 금액 · 메모는 그대로) */
  function pmReturn(sh, name) {
    var pf = sh.querySelector('#fPayFrom'), payBtn = sh.querySelector('[data-pay]');
    if (!pf || !payBtn) return;
    var end = sh.querySelector('#pfWrap') || pf.closest('.fld'), start = sh.querySelector('[data-pmpick]'), st = start ? start.closest('.fld') : payBtn.closest('.fld');
    if (end && st && st.parentNode === end.parentNode) {
      var kind = sh.querySelector('[data-save="income"],[data-upd="income"]') ? 'income' : 'expense', tmp = document.createElement('div'); tmp.innerHTML = payFields(kind, null);
      var par = end.parentNode, n = st, nx; while (n) { nx = n.nextSibling; var last = n === end; n.parentNode.removeChild(n); if (last) break; n = nx; }
      var frag = document.createDocumentFragment(); while (tmp.firstChild) frag.appendChild(tmp.firstChild);
      if (nx && nx.parentNode === par) par.insertBefore(frag, nx); else par.appendChild(frag);
    }
    var m = pmByName(name), pk = m && sh.querySelector('[data-pmpick="' + m.id + '"]');
    if (pk) { if (!pk.classList.contains('on')) pk.click(); }
    else { var pf2 = sh.querySelector('#fPayFrom'); if (pf2) pf2.value = name; var pb = sh.querySelector('[data-pay="' + ((m && m.pay) || 'card') + '"]'); if (pb && !pb.classList.contains('on')) pb.click(); }
    var f2 = sh.querySelector('#fPayFrom'); if (f2 && !f2.value) f2.value = name;
  }
  function sheetSpaces() {
    var rows = [['all', mySpend() + othersSpend() + bizCost(), '세 공간을 합쳐서'], ['me', mySpend(), '나만 봅니다'], ['fam', othersSpend(), hasFam() ? (famPeople().length + 1) + '명이 함께 씁니다' : '가족 초대 전'], ['store', bizCost(), X.pid ? Math.max(1, X.bizMem.length) + '명이 함께 씁니다' : '사업장 없음']];
    if (!bizOn()) rows = rows.filter(function (r) { return r[0] !== 'store'; });
    openSheet('<div class="sh-h"><b>어느 공간을 보시겠습니까?</b>' + XB + '</div>' + rows.map(function (r) { var c = SP[r[0]];
      return '<button type="button" class="opt' + (S.sp === r[0] ? ' on' : '') + '" data-sp="' + r[0] + '" style="--sp:' + c.c + ';--sp-soft:' + c.s + '">' + (r[0] === 'all' ? '<span class="ic" style="width:44px;height:44px;border-radius:12px;background:conic-gradient(var(--s-me) 0 33%,var(--s-fam) 33% 66%,var(--s-store) 66% 100%);flex:none"></span>' : avatar(r[0], 44))
        + '<span style="flex:1;display:flex;flex-direction:column"><b style="font-size:17px">' + c.name + '</b><span class="sub">' + esc(r[2]) + '</span></span><b style="font-size:15px">' + W(r[1]) + '</b></button>'; }).join('')
      + '<p class="sub" style="text-align:center;margin:0">공간마다 기록은 섞이지 않고, 「전체」에서만 합쳐 봅니다.</p><button type="button" class="lnk" data-look="1" style="align-self:center;color:var(--u-ink);text-decoration:underline">공간 그림 · 색 · 함께 쓰는 사람 ›</button>', true);
  }
  /* 서비스 바꾸기(2026-11-19 대표 지시: 위쪽 「가계부 by 가록」을 누르면 다른 서비스로) */
  function sheetSvc() {
    var o = [['/pet/', '다이어리 · 반려동물', '건강 · 산책 · 투약 기록', 'var(--u-acc)', 'ㄷㅇㅇㄹ', '반려동물'], ['/baby/', '다이어리 · 태아 · 영유아', '임신 주차 · 수유 · 성장 기록', 'var(--u-acc)', 'ㄷㅇㅇㄹ', '태아 · 영유아'], ['', '가계부', '지금 보고 있는 화면 · 돌봄 비용 · 가계', 'var(--s-me)', 'ㄱㄱㅂ'], ['/cv/#/admin', '이력서', '경력 · 포트폴리오 기록', '#5F6E1E', 'ㅇㄹㅅ'], ['/workout/', '스포츠', '운동 · 식사 · 몸 상태 기록', '#9A3D2B', 'ㅅㅍㅊ']];
    openSheet('<span class="grip"></span><div class="sh-h"><b>어디로 가시겠습니까?</b>' + XB + '</div>' + (window.GR && GR.svc ? '<button type="button" class="opt gsw-glance" data-glance="1">' + GR.svc('glance', '오늘', '돌봄 소식 · 할 일 · 건강 수첩', false) + '</button>' : '') + o.filter(function (x) { if (x[0] === '' && S.view === 'glance' && window.DS_WHO && DS_WHO.salimHidden()) return false; var em = /^\/(cv|workout)\//.exec(x[0]); return !(em && ((Date.now() >= Date.parse('2026-12-19T00:00:00+09:00')) || !(window.DS_ENDING && window.DS_ENDING.ok(em[1])))); }).map(function (x) {
      var gk = x[0] === '' ? 'asset' : /pet/.test(x[0]) ? 'pet' : /baby/.test(x[0]) ? 'baby' : /senior/.test(x[0]) ? 'senior' : /cv/.test(x[0]) ? 'cv' : 'workout';   /* 2026-11-25 대표 「여기 디자인도 이쁘게」 */
      var inner = window.GR && GR.svc ? GR.svc(gk, x[5] || x[1], x[0] || S.view !== 'glance' ? x[2] : '돌봄 비용 · 가계 · 기록', !x[0] && S.view !== 'glance') : '<span style="flex:1;display:flex;flex-direction:column"><b style="font-size:16.5px">' + x[1] + '</b><span class="sub">' + x[2] + '</span></span>';
      return (/^\/cv\//.test(x[0]) ? '<p class="sub" style="margin:8px 2px -2px;font-weight:700">종료 예정 서비스 · 2026년 12월 19일</p>' : '') + (x[0] ? '<a class="opt" data-care-direct="1" href="' + x[0] + '" style="text-decoration:none;color:inherit">' + inner + '</a>' : (S.view === 'glance' || S.view === 'year' ? '<button type="button" class="opt" data-sp="me">' + inner + '</button>' : '<button type="button" class="opt" data-close="1" aria-current="page">' + inner + '</button>')); }).join(''));
  }
  function sheetAdd() {
    var o = [['book:expense', '지출', '내 가계부에 남습니다', 'var(--s-me)'], ['book:income', '수입', '월급 · 용돈 · 환급', 'var(--u-ok)'], ['give', '주고받은 돈', '경조사 · 빌린 돈 · 대신 낸 돈 · 용돈 · 선물', 'var(--s-give)'], ['newasset', '물건 · 자산 등록', '보유 물건 · 통장 · 고정비', 'var(--s-me)'], ['plancost', '계획 지출', '선택한 계획의 지출로', 'var(--s-plan)'], ['biz', '사업 매출 · 비용', X.pid ? '사업 가계부에 남습니다' : '사업장이 있어야 합니다', 'var(--s-store)']].filter(function (x) { return x[0] === 'give' ? ACC.envelope : x[0] === 'plancost' ? ACC.project : x[0] === 'biz' ? ACC.business : true; });
    o = o.filter(function (x) { return !(OFF.asset && x[0] === 'newasset') && !(SLIM && x[0] === 'biz'); });
    openSheet('<span class="grip"></span><div class="sh-h"><b>무엇을 기록하시겠습니까?</b>' + XB + '</div><button type="button" class="opt" data-bulk="1"><i class="dot" style="background:var(--u-acc)"></i><span style="flex:1;display:flex;flex-direction:column"><b style="font-size:16.5px">AI로 한 번에 입력</b><span class="sub">가진 파일과 명령어를 AI 도구에 첨부하고 결과를 붙여 넣기</span></span></button>' + o.map(function (x) {
      return '<button type="button" class="opt" ' + (x[0] === 'newasset' ? 'data-newasset="1"' : 'data-form="' + x[0] + '"') + '><i class="dot" style="background:' + x[3] + '"></i><span style="flex:1;display:flex;flex-direction:column"><b style="font-size:16.5px">' + x[1] + '</b><span class="sub">' + x[2] + '</span></span></button>'; }).join('')
      + '<button type="button" class="opt" data-pinnote="1" data-ds-new="2026-11-29"><i class="dot" style="background:var(--s-plan)"></i><span style="flex:1;display:flex;flex-direction:column"><b style="font-size:16.5px">댓글 남기기</b><span class="sub">화면의 칸을 눌러 가족에게 말을 남깁니다</span></span></button>');
  }
  var F = function (id, label, input) { return '<div class="fld"><label for="' + id + '">' + label + '</label>' + input + '</div>'; };
  var amountIn = function () { return '<input id="fAmt" type="text" inputmode="numeric" autocomplete="off" placeholder="예: 30,000">'; };
  var dateIn = function () { return '<input id="fDate" type="date" value="' + TODAY + '">'; };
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

  /* ---------- 내 계정 ---------- */
  function initial() { var n = ME.name || ME.email || '·'; return n.charAt(0).toUpperCase(); }
  function sheetAccount() {
    var mode = (window.DS_THEME && DS_THEME.get()) || 'dark';
    var I = { gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z', user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0', bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0', sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2M12 20v2M4 12H2M22 12h-2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5', help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17h.01', doc: 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6', out: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10' };
    var ic = function (d) { return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>'; };
    var row = function (href, d, t, sub) { return '<a class="ac-row" href="' + href + '">' + ic(d) + '<span style="flex:1;display:flex;flex-direction:column"><b>' + t + '</b>' + (sub ? '<span class="sub">' + sub + '</span>' : '') + '</span><span aria-hidden="true">›</span></a>'; };
    var seg = [['light', '밝게'], ['dark', '어둡게'], ['system', '기기대로']].map(function (m) { return '<button type="button" data-theme="' + m[0] + '"' + (mode === m[0] ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + '>' + m[1] + '</button>'; }).join('');
    openSheet('<div class="sh-h" style="align-items:flex-start"><span style="display:flex;gap:14px;align-items:center;min-width:0;flex:1"><span class="ac-av big">' + esc(initial()) + '</span><span style="display:flex;flex-direction:column;gap:3px;min-width:0"><b style="font-size:18px">' + esc(ME.name || '이름 없음') + '</b><span class="sub" style="overflow-wrap:anywhere">' + esc(ME.email) + '</span>' + (function () { try { var v = JSON.parse(sessionStorage.getItem('ds-is-super') || 'null'); return v && v.ok ? '<span class="tag" style="align-self:flex-start;color:var(--u-acc);background:var(--u-soft)">최고관리자</span>' : ''; } catch (e) { return ''; } })() + '</span></span>' + XB + '</div>'
      + '<div class="ac-list">' + row('/account.html', I.gear, '계정 설정', '이메일 · 글자 크기 · 백업 · 함께 쓰기') + (window.DS_GUIDE ? row('#ds-guide', I.help, '사용법', '처음 쓰는 법부터 단계별 안내') : '') + row('/account.html#pw-card', I.user, '비밀번호 바꾸기', '가록 로그인 비밀번호') + row('/account.html#notif', I.bell, '알림 설정', '받을 알림 선택')
      + (window.DS_EN_OPEN ? '<a class="ac-row" href="#" data-ds-lang-to="' + (window.DS_LANG === 'en' ? 'kr' : 'en') + '" data-ds-new="2026-11-25">' + ic(I.gear) + '<span style="flex:1;display:flex;flex-direction:column"><b>Language \u00b7 \uc5b8\uc5b4</b><span class="sub">' + (window.DS_LANG === 'en' ? 'English \u2192 \ud55c\uad6d\uc5b4' : '\ud55c\uad6d\uc5b4 \u2192 English') + '</span></span><span aria-hidden="true">›</span></a>' : '')   /* 2026-11-25 언어 바꾸기 */
      + row('/support.html', I.help, '문의하기', 'hello@galog.kr') + row('/policies/terms.html', I.doc, '이용약관') + row('/policies/privacy.html', I.doc, '개인정보 처리방침')
      + row('/account.html#wd-box', I.doc, '회원 탈퇴', '절차를 확인한 뒤 계정과 기록을 삭제합니다')
      + '</div><button type="button" class="btn" id="logoutBtn" style="background:var(--u-surf);color:var(--u-ink);border:1.5px solid var(--u-hair2);gap:8px">' + ic(I.out) + '로그아웃</button>', true);
  }

  window.DS_GUIDE_CLOSE = function () { try { closeSheet(); } catch (e) {} };
  /* ---------- 누르기 ---------- */
  function go(view) { S.view = view; render(); window.scrollTo(0, 0); }
  if (window.DS_QUICK) DS_QUICK.bind('semteo.quick.use', 'data-qu');
  /* 해야 할 일 팝업(2026-12-03 대표 「해야 할 일은 팝업으로 대신 띄우고, 닫더라도 한 번씩 보여줘 · 시간은 추천 · 지정해도 됨」):
     가족 홈 「전체」에서 챙길 일이 있으면 아래에서 올라오는 창으로. 닫으면 30분 뒤에 다시(5분은 글 쓰는 중에 자주 끼어들어 30분으로 정함) · 「오늘은 그만 보기」면 그날은 안 띄움.
     다른 창이 떠 있거나 글을 쓰는 중이면 건너뜀. 창을 열 뿐 기록을 바꾸지 않음 */
  var TODO_GAP = 30 * 60000;
  function todoPop(now) { try {
    if (S.view !== 'glance' || !S.glTodoN || S.glOpen || document.hidden || window.top !== window) return;
    if (!document.getElementById('gl-feedonly') || localStorage.getItem('ds.todo.pop.skip') === '1' || localStorage.getItem('ds.todo.pop.off') === TODAY) return;
    var sw = $('sheetWrap'); if ((sw && !sw.hidden) || document.querySelector('#ds-onb, #fh, #fam-sh, #ds-acsh, #ds-cnpop, #one-more, #ds-load, [data-ds-tour-on]')) return;
    var ae = document.activeElement; if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) return;
    if (Date.now() - (+localStorage.getItem('ds.todo.pop.at') || 0) < TODO_GAP) return;
    if (now !== true && window.DS_NUDGE && DS_NUDGE.who && DS_NUDGE.who() && DS_NUDGE.who() !== 'todo' && performance.now() < 60000) return;   /* 들어오자마자 다른 안내가 차례를 잡았으면 한 차례 쉼 */
    if (window.DS_NUDGE) DS_NUDGE.take('todo');
    localStorage.setItem('ds.todo.pop.at', String(Date.now())); S.glOpen = 'todo'; render();
  } catch (eTp) {} }
  setTimeout(todoPop, 2600); setInterval(todoPop, 60000); window.DS_LEDGER_TODOPOP = todoPop;
  /* 넓은 화면: 가족 홈 「전체」의 창은 바깥을 누르거나 Esc 로 닫음(좁은 화면은 galog-onescreen 이 함) */
  document.addEventListener('click', function (e) { try { if (innerWidth <= 760 || !S.glOpen || !document.getElementById('gl-feedonly')) return; var t = e.target; if (t.closest && (t.closest('.gl-wopen') || t.closest('[data-glw]') || t.closest('#sheetWrap') || t.closest('.gl-foot'))) return; S.glOpen = ''; render(); } catch (eC) {} });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && innerWidth > 760 && S.glOpen && document.getElementById('gl-feedonly')) { S.glOpen = ''; render(); } });
  document.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) { if (e.target === $('sheetWrap')) closeSheet(); return; }
    if (b.disabled) return;
    if (b.hasAttribute('data-dbar')) { var dh = document.querySelector('[data-dayh="' + b.getAttribute('data-dbar') + '"]'); if (dh) { dh.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; } return toast('이날은 기록이 없습니다'); }
    if (b.id === 'spBtn') return sheetSpaces();
    if (b.id === 'acBtn') return window.DS_ACCOUNT_SHEET ? DS_ACCOUNT_SHEET() : sheetAccount();   /* 2026-11-27 시안 「내 계정 창」 — 공통 창(datasmith-acsheet.js) */
    if (b.id === 'svBtn') { closeSheet(true); C.sel = TODAY; C.on = { me: true, fam: true, store: true }; return go('glance'); }   /* 2026-11-29 대표 「서비스 바꾸기 창은 없애고 로고 누르면 홈으로」 */
    if (b.id === 'fab') return sheetAdd();
    if (b.id === 'logoutBtn') { b.disabled = true; b.textContent = '로그아웃하는 중입니다'; var out = function () { location.replace('/login.html'); };   /* 닫음(2026-11-19): 다시 열 때 /welcome.html */ try { sb.auth.signOut().then(out, out); } catch (x) { out(); } return; }
    if (b.hasAttribute('data-theme')) { if (window.DS_THEME) DS_THEME.set(b.getAttribute('data-theme')); [].forEach.call(b.parentNode.children, function (x) { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); return; }
    if (b.hasAttribute('data-close')) return closeSheet();
    /* 창 안에서 다른 기록 창을 열면 지금 창을 쌓아 두었다가, 그 창을 저장하거나 닫으면 돌아옵니다(2026-11-25 대표) */
    if (b.closest('#sheet') && (b.hasAttribute('data-ret') || b.matches('[data-pmed],[data-newasset],[data-newplan],[data-newcal],[data-fixinc],[data-newfixed],[data-goalnew]'))) sheetPush();
    if (b.hasAttribute('data-href')) { location.href = b.getAttribute('data-href'); return; }
    /* 우리 가족 올해 결산(2026-11-27) */
    if (b.hasAttribute('data-goyear')) { YR.from = S.view === 'report' ? 'report' : 'glance'; var gy = +b.getAttribute('data-goyear'); if (gy >= 2026 && gy <= +TODAY.slice(0, 4)) { if (gy !== YR.y) YR.img = ''; YR.y = gy; } return go('year'); }
    if (b.hasAttribute('data-yback')) { if (YR.from === 'report') { tabOn('report'); return go('report'); } C.sel = TODAY; C.on = { me: true, fam: true, store: true }; return go('glance'); }
    if (b.hasAttribute('data-yy')) { YR.y = +b.getAttribute('data-yy'); YR.img = ''; return render(); }
    if (b.hasAttribute('data-ymake')) { try { YR.img = yearImg(); } catch (e) { return toast('그림을 만들지 못했습니다'); } return render(); }
    if (b.hasAttribute('data-yshare')) { (async function () { try { var bl = await (await fetch(YR.img)).blob(), fl = new File([bl], 'galog-' + YR.y + '.png', { type: 'image/png' }); if (navigator.canShare && navigator.canShare({ files: [fl] })) await navigator.share({ files: [fl], title: YR.y + ' 우리 가족 결산' }); else toast('이 기기에서는 바로 공유할 수 없습니다. 「그림 저장」 뒤 보내 주시길 바랍니다'); } catch (e) {} })(); return; }
    if (b.hasAttribute('data-goyearto')) { if (S.sp !== 'me') setSpace('me'); S.giveType = '전체'; return go('give'); }
    if (b.hasAttribute('data-gl-all')) { var am = document.querySelector('#ds-sf-bot .ds-sf-more'); if (am) am.click(); return; }
    if (b.hasAttribute('data-todo-off')) { try { localStorage.setItem('ds.todo.pop.off', TODAY); } catch (eO) {} S.glOpen = ''; render(); return toast('오늘은 다시 띄우지 않습니다. 맨 아래 「해야 할 일」에서 언제든 볼 수 있습니다'); }
    if (b.hasAttribute('data-glw')) { var gw = b.getAttribute('data-glw'); S.glOpen = S.glOpen === gw ? '' : gw; render(); if (S.glOpen) setTimeout(function () { var o = document.querySelector('.gl-wopen'); if (o && o.getBoundingClientRect().top > innerHeight - 120) try { o.scrollIntoView({ block: 'start', behavior: 'smooth' }); scrollBy(0, -90); } catch (e) {} }, 60); return; }   /* 「오늘」 위젯 펼치기(2026-11-28) */
    if (b.hasAttribute('data-easyall')) { S.easyAll = true; return render(); }   /* 조부모 보기: 나머지 홈 펼치기(2026-11-27) */
    if (b.hasAttribute('data-glance')) { closeSheet(true); C.sel = TODAY; C.on = { me: true, fam: true, store: true }; return go('glance'); }
    if (b.hasAttribute('data-allbud') && window.__allbHtml) return openSheet('<span class="grip"></span><div class="sh-h"><b>공간별 이번 달 · 예산</b>' + XB + '</div>' + window.__allbHtml());
    if (b.hasAttribute('data-sp')) { closeSheet(); return setSpace(b.getAttribute('data-sp'), b.getAttribute('data-spid')); }
    if (b.hasAttribute('data-famlinks')) return sheetFamLinks(b.getAttribute('data-famlinks'));
    if (b.hasAttribute('data-famlinkx')) return famLinkX(b);
    if (b.hasAttribute('data-pinnote')) { closeSheet(true); return pinStart(); }
    if (b.hasAttribute('data-note')) return sheetNote(b.getAttribute('data-note'), b.getAttribute('data-nlabel'));
    if (b.hasAttribute('data-nsend')) return noteSend(b);
    if (b.hasAttribute('data-nres')) return noteResolve(b);
    if (b.hasAttribute('data-ndel')) return noteDel(b);
    if (b.hasAttribute('data-nmen')) { var ta = $('nNew'); if (ta) { var lb = b.textContent; if (ta.value.indexOf(lb) < 0) ta.value = (lb + ' ' + ta.value).trim() + ' '; b.setAttribute('aria-pressed', 'true'); b.classList.add('on'); try { ta.focus(); } catch (e) {} } return; }
    if (b.hasAttribute('data-greq')) { var gid = b.getAttribute('data-greq'), gok = b.getAttribute('data-ok') === '1'; b.disabled = true;
      sb.rpc('ds_give_respond', { p_id: gid, p_accept: gok }).then(function (x) { if (x && x.error) { b.disabled = false; return toast('처리하지 못했습니다. 잠시 뒤 다시 해 주시길 바랍니다'); } toast(gok ? '추가했습니다. 내 주고받은 돈에서 함께 봅니다' : '거절했습니다'); loadEnv().then(render, render); }, function () { b.disabled = false; toast('처리하지 못했습니다'); }); return; }
    if (b.hasAttribute('data-pick')) { var pi = $('fPerson'), pp = $('fPeer'); if (pp) pp.value = b.getAttribute('data-peer') || ''; if (pi) { pi.value = b.getAttribute('data-pick'); pListPaint(false); var fa = $('fAmt'); if (fa) try { fa.focus(); } catch (e) {} } return; }
    if (b.hasAttribute('data-spmanage')) return sheetSpaceList();
    if (b.hasAttribute('data-bdgset')) return sheetBadges();
    if (b.hasAttribute('data-bdsave')) return bdgSave(b, false);
    if (b.hasAttribute('data-bdreset')) return bdgSave(b, true);
    if (b.hasAttribute('data-spmv')) { if (S.busy) return; var L2 = spaces().slice(), ix = L2.findIndex(function (x) { return x.id === b.getAttribute('data-spmv'); }), to = ix + (+b.getAttribute('data-d') || 0);
      if (ix < 0 || to < 0 || to >= L2.length) return; var it = L2.splice(ix, 1)[0]; L2.splice(to, 0, it); S.busy = true;
      saveSpaces(L2).then(function () { S.busy = false; render(); sheetSpaceList(); setTimeout(function () { var nb = document.querySelector('[data-spmv="' + it.id + '"][data-d="' + (to < ix ? -1 : 1) + '"]:not([disabled])') || document.querySelector('[data-spedit="' + it.id + '"]'); if (nb) try { nb.focus(); } catch (e) {} }, 60); toast('순서를 바꿨습니다'); }, function () { S.busy = false; toast('순서를 바꾸지 못했습니다. 잠시 뒤 다시 해 주시길 바랍니다'); }); return; }
    if (b.hasAttribute('data-spedit')) return sheetSpaceEdit(b.getAttribute('data-spedit'));
    if (b.hasAttribute('data-pool')) return sheetPool(b.getAttribute('data-pool'));
    if (b.hasAttribute('data-poolnew')) return sheetPoolEdit(null);
    if (b.hasAttribute('data-pooledit')) return sheetPoolEdit(b.getAttribute('data-pooledit'));
    if (b.hasAttribute('data-poolm')) { if (S.pool) sheetPool(S.pool.id, b.getAttribute('data-poolm')); return; }
    if (b.hasAttribute('data-poolck')) return poolCheck(b);
    if (b.hasAttribute('data-poolsave')) return poolSave(b);
    if (b.hasAttribute('data-pooldel')) return poolDelete(b);
    if (b.hasAttribute('data-poolended')) { S.poolEnded = !S.poolEnded; return render(); }
    if (b.hasAttribute('data-famwho')) return sheetFamWho(b.getAttribute('data-famwho'));
    if (b.hasAttribute('data-fwhok')) { var fk = b.getAttribute('data-fwhok'); if (S.fwho) { S.fwho.on[fk] = !S.fwho.on[fk]; b.classList.toggle('on', !!S.fwho.on[fk]); b.setAttribute('aria-pressed', String(!!S.fwho.on[fk])); } return; }
    if (b.hasAttribute('data-fwhosave')) return famWhoSave(b);
    if (b.hasAttribute('data-faminvite')) return famInvite(b.getAttribute('data-faminvite'), b);
    if (b.hasAttribute('data-fampx') || b.hasAttribute('data-fampd') || b.hasAttribute('data-fampre') || b.hasAttribute('data-fampmore')) return famPickTap(b);
    if (b.hasAttribute('data-nvk')) return nvToggle(b.getAttribute('data-nvk'));
    if (b.hasAttribute('data-fampk')) { if (FAMPICK) { FAMPICK.pet = !FAMPICK.pet; famInvitePick(FAMPICK.id); } return; }
    if (b.hasAttribute('data-fammk')) return famInvite(b.getAttribute('data-fammk'), b, true);
    if (b.hasAttribute('data-fampkback')) return famInvitePick(b.getAttribute('data-fampkback'));
    if (b.hasAttribute('data-famshare')) return famShare();
    if (b.hasAttribute('data-famcopy')) return famCopy();
    if (b.hasAttribute('data-famrevoke')) return famRevoke(b);
    if (b.hasAttribute('data-famjoin')) return famJoinDo(b.getAttribute('data-famjoin') === '1', b);
    if (b.hasAttribute('data-spnew')) return sheetSpaceEdit(null, b.getAttribute('data-spnew'), b.getAttribute('data-sub'));
    if (b.hasAttribute('data-spsub')) { if (S.spEdit) S.spEdit.sub = b.getAttribute('data-spsub'); b.parentNode.querySelectorAll('[data-spsub]').forEach(function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); }); var fn = $('fName'); if (fn) fn.placeholder = S.spEdit && S.spEdit.sub === 'club' ? '예: 독서 모임 · 동창 모임' : '예: 우리 가족 · 본가'; return; }
    if (b.hasAttribute('data-spsave')) return spaceSave(b);
    if (b.hasAttribute('data-spdel')) return spaceDel(b);
    if (b.hasAttribute('data-go')) return setSpace(b.getAttribute('data-go'));
    if (b.hasAttribute('data-godash')) { closeSheet(true); tabOn('dash'); go('dash'); try { window.scrollTo(0, 0); } catch (eS) {} return; }   /* 가족 홈 「지출」 칸의 「가계부 열기」 */
    if (b.getAttribute('data-tab') === 'dash') { if (S.view === 'glance') { try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (eT) { window.scrollTo(0, 0); } return; } return window.DS_LEDGER_HOME(); }   /* 「대시보드」 = 가족 홈(2026-11-29) — 가계부 대시보드는 홈 「지출」 칸에서 */
    if (b.hasAttribute('data-tab')) { tabOn(b.getAttribute('data-tab')); return go(b.getAttribute('data-tab')); }
    if (b.hasAttribute('data-back')) { if (S.view === 'asset') { S.mtab = 'asset'; tabOn('manage'); return go('manage'); } tabOn('dash'); return go('dash'); }
    if (b.hasAttribute('data-give')) { S.giveType = '전체'; S.gKind = ''; return go('give'); }
    if (b.hasAttribute('data-gt')) { S.giveType = b.getAttribute('data-gt'); return render(); }
    if (b.hasAttribute('data-gkind')) { S.gKind = b.getAttribute('data-gkind'); S.gQ = ''; S.gYear = ''; window.scrollTo(0, 0); return render(); }
    if (b.hasAttribute('data-gkback')) { S.gKind = ''; S.gQ = ''; return render(); }
    if (b.hasAttribute('data-gyear')) { S.gYear = b.getAttribute('data-gyear'); return render(); }
    if (b.hasAttribute('data-plan')) { S.plan = b.getAttribute('data-plan'); return go('plan'); }
    if (b.hasAttribute('data-finv')) return finvAnswer(b.getAttribute('data-finv'), b.getAttribute('data-ok') === '1');
    if (b.hasAttribute('data-pinv')) return pinvAnswer(b.getAttribute('data-pinv'), b.getAttribute('data-ok') === '1');
    if (b.hasAttribute('data-ppeople')) { pmemLoad(b.getAttribute('data-ppeople')); return sheetPlanPeople(b.getAttribute('data-ppeople')); }
    if (b.hasAttribute('data-paddask')) { var pid0 = b.getAttribute('data-paddask'), box0 = b.parentNode; box0.innerHTML = '<button type="button" class="pill" data-padd="' + esc(pid0) + '" data-role="view">보기만</button><button type="button" class="pill on" data-padd="' + esc(pid0) + '" data-role="edit">함께 수정</button>'; return; }   /* 「+ 추가」 → 권한 고르기(2026-11-26) */
    if (b.hasAttribute('data-padd')) return pmemRun(sb.rpc('ds_proj_add_linked', { p_proj: S.ppl, p_user: b.getAttribute('data-padd'), p_role: b.getAttribute('data-role') }), '계획에 참여했습니다. 상대에게 알림을 보냈습니다', S.ppl);
    if (b.hasAttribute('data-prole')) return pmemRun(sb.rpc('ds_proj_member_set', { p_id: b.getAttribute('data-prole'), p_role: b.getAttribute('data-v') }), '권한을 바꿨습니다', S.ppl);
    if (b.hasAttribute('data-pout')) { if (!window.confirm('이 사람을 계획에서 빼시겠습니까? 그 사람이 남긴 할 일과 지출은 그대로 남습니다.')) return; return pmemRun(sb.rpc('ds_proj_member_set', { p_id: b.getAttribute('data-pout'), p_role: null }), '계획에서 뺐습니다', S.ppl); }
    if (b.hasAttribute('data-pleave')) { if (!window.confirm('이 계획에서 나오시겠습니까? 내가 남긴 할 일과 지출은 계획에 그대로 남습니다.')) return; return pmemRun(sb.rpc('ds_proj_member_set', { p_id: b.getAttribute('data-pleave'), p_role: null }), '계획에서 나왔습니다', null).then(function (ok) { if (ok) { load(['proj']).then(function () { go('dash'); }); } }); }
    if (b.hasAttribute('data-pspedit')) { S.pspEdit = S.plan; return render(); }
    if (b.hasAttribute('data-pspace')) { S.pspEdit = 0; PSPACE[S.plan] = b.getAttribute('data-pspace'); lsSet('semteo.planSpace.v1', PSPACE); toast(spName(PSPACE[S.plan]) + ' 공간의 계획으로 봅니다'); return render(); }
    if (b.hasAttribute('data-task')) return toggleTask(b.getAttribute('data-task'));
    if (b.hasAttribute('data-plancost')) return formPlanCost(b.getAttribute('data-plancost'));
    if (b.hasAttribute('data-newplan')) return sheetNewPlan(S.sp, b.getAttribute('data-newplan'));
    if (b.hasAttribute('data-pk')) { var pkv = b.getAttribute('data-pk'), pk0 = $('fPk'), ti0 = $('fTitle'); if (!pk0) return; var pv0 = pk0.value; pk0.value = pkv;
      [].forEach.call(b.parentNode.children, function (x) { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); });
      var DEF = { shop: '장보기', todo: '우리 집 할 일', plan: '' }; if (ti0 && (!ti0.value || ti0.value === DEF[pv0])) ti0.value = DEF[pkv];
      var mo = $('fPlanMore'); if (mo) mo.hidden = pkv !== 'plan'; var sv = document.querySelector('#sheet [data-save="plan"]'); if (sv) sv.textContent = pkv === 'plan' ? '계획 만들기' : '목록 만들기'; return; }
    if (b.hasAttribute('data-qadd')) return listAdd(b.getAttribute('data-qadd'));
    if (b.hasAttribute('data-ldone')) { var ld = b.getAttribute('data-ldone'); S.ldone = S.ldone === ld ? null : ld; return render(); }
    if (b.hasAttribute('data-psp')) { [].forEach.call(b.parentNode.children, function (x) { x.classList.toggle('on', x === b); }); $('fSp').value = b.getAttribute('data-psp'); return; }
    if (b.hasAttribute('data-addgive')) { var t = b.getAttribute('data-addgive'); formGive(t === '1' ? (S.giveType === '전체' ? '경조사' : S.giveType) : t, b.getAttribute('data-person'), b.getAttribute('data-setdir')); var pa = b.getAttribute('data-amt'); if (pa && $('fAmt')) fillV('fAmt', pa); lpPreview(); return; }
    if (b.hasAttribute('data-gtype')) return formGive(b.getAttribute('data-gtype'), val('fPerson'));
    if (b.hasAttribute('data-dir')) { $('fDir').value = b.getAttribute('data-dir'); [].forEach.call(b.parentNode.children, function (x) { x.classList.toggle('on', x === b); }); lpToggle(); var bk = $('fBook'); if (bk && val('fType') === '경조사') bk.checked = b.getAttribute('data-dir') === 'out'; return; }
    if (b.hasAttribute('data-form')) { var f = b.getAttribute('data-form'); if (f === 'book:expense') return formBook('expense'); if (f === 'book:income') return formBook('income'); if (f === 'give') return formGive(S.giveType !== '전체' ? S.giveType : '경조사'); if (f === 'plancost') return formPlanCost(S.view === 'plan' ? S.plan : null); if (f === 'biz') return formBiz(); return; }
    if (b.hasAttribute('data-save')) return save(b.getAttribute('data-save'), b);
    if (b.hasAttribute('data-bulk')) return sheetBulk();
    if (b.hasAttribute('data-bkcopy')) { var pt = bulkPrompt(); try { navigator.clipboard.writeText(pt).then(function () { toast('명령어를 복사했습니다. 가진 파일과 함께 AI에 붙여 넣으시길 바랍니다'); }, function () { $('bkText').value = pt; toast('복사하지 못해 아래 칸에 명령어를 넣었습니다. 길게 눌러 복사하시길 바랍니다'); }); } catch (x2) { $('bkText').value = pt; } return; }
    if (b.hasAttribute('data-bkfile')) { var fi = $('bkFile'); if (fi) fi.click(); return; }
    if (b.hasAttribute('data-bkcheck')) return bulkCheck();
    if (b.hasAttribute('data-bkgo')) return bulkGo(b);
    if (b.hasAttribute('data-upd-days')) { try { localStorage.setItem('ds.sem.updays', b.getAttribute('data-upd-days')); } catch (e2) {} return render(); }
    if (b.hasAttribute('data-mtab')) { S.mtab = b.getAttribute('data-mtab'); return render(); }
    if (b.hasAttribute('data-mym')) { var dm = new Date(+S.mym.slice(0, 4), +S.mym.slice(5, 7) - 1 + +b.getAttribute('data-mym'), 1); S.mym = dk(dm).slice(0, 7); return render(); }
    if (b.hasAttribute('data-fgo')) { closeSheet(); tabOn('manage'); return go('manage'); }   /* 가족 이번 달 카드 → 그 가족의 기록(공간을 바꾸지 않음) */
    if (b.hasAttribute('data-mgo')) { var mg = b.getAttribute('data-mgo'), spx = { book: 'me', fixed: 'me', asset: 'me', people: 'fam', give: 'fam', biz: 'store', cats: 'store', staff: 'store' }[mg]; closeSheet(); if (S.sp !== spx) setSpace(spx); if (setGo(mg)) return; S.mtab = mg; tabOn('manage'); return go('manage'); }
    if (b.hasAttribute('data-ebook')) return editBook(b.getAttribute('data-ebook'));
    if (b.hasAttribute('data-whosh')) return whoSheet(b.getAttribute('data-whosh'));
    if (b.hasAttribute('data-bcat')) { var bc = b.getAttribute('data-bcat'); S.bcat = bc && S.bcat !== bc ? bc : ''; return render(); }
    if (b.hasAttribute('data-whoadd')) { var wa = b.getAttribute('data-whoadd'); closeSheet(); formBook('expense'); return setTimeout(function () { try { DS_WHO.pickSet(wa, true); } catch (e) {} }, 30); }
    if (b.hasAttribute('data-efixed')) return editFixed(b.getAttribute('data-efixed'));
    if (b.hasAttribute('data-newfixed')) return editFixed(null, b.getAttribute('data-newfixed'));
    if (b.hasAttribute('data-easset')) return editAsset(b.getAttribute('data-easset'));
    if (b.hasAttribute('data-vasset')) { S.asset = b.getAttribute('data-vasset'); return go('asset'); }
    if (b.hasAttribute('data-iprate')) { $('ipR').value = b.getAttribute('data-iprate'); [].forEach.call(b.parentNode.children, function (x) { x.classList.toggle('on', x === b); }); return ipPreview(); }
    if (b.hasAttribute('data-planimp')) return planImp(b.getAttribute('data-planimp'));
    if (b.hasAttribute('data-pgiveadd')) { S.gPlan = b.getAttribute('data-pgiveadd'); S.gPlanFilled = 0; return formGive('경조사', '', 'in'); }
    if (b.hasAttribute('data-pgiveimp')) return pgImp(b.getAttribute('data-pgiveimp'));
    if (b.hasAttribute('data-pgivelist')) return pgList(b.getAttribute('data-pgivelist'));
    if (b.hasAttribute('data-pgpick')) { var gk = b.getAttribute('data-pgpick'); if (S.pgimp.sel[gk]) delete S.pgimp.sel[gk]; else S.pgimp.sel[gk] = 1; return pgImpPaint(); }
    if (b.hasAttribute('data-pggo')) { if (S.busy) return; S.busy = true; b.disabled = true; var gpid = S.pgimp.pid;
      return pgLink(gpid, Object.keys(S.pgimp.sel)).then(function (n) { S.busy = false; closeSheet(); render(); toast(n + '건을 이 계획에 이었습니다'); }, function (er) { S.busy = false; b.disabled = false; toast(/row-level|permission|42501/.test((er && er.message) || '') ? '이 계획에 더할 권한이 없습니다' : '잇지 못했습니다'); }); }
    if (b.hasAttribute('data-pipick') && S.pimp) { var pk = b.getAttribute('data-pipick'); if (S.pimp.sel[pk]) delete S.pimp.sel[pk]; else S.pimp.sel[pk] = 1; return planImpPaint(); }
    if (b.hasAttribute('data-pigo') && S.pimp) return planImpGo(b);
    if (b.hasAttribute('data-taxsave')) { var gv = +String(val('taxGross') || '').replace(/[^0-9]/g, ''); if (!(gv >= 1000000)) { toast('총급여를 원 단위로 입력해 주시길 바랍니다'); return; } try { localStorage.setItem(TAXK, String(gv)); } catch (e) {} S.taxEdit = 0; privPush(); render(); toast(psyncOn() ? '저장했습니다' : '이 기기에 저장했습니다'); return; }
    if (b.hasAttribute('data-psync')) {
      if (b.getAttribute('data-psync') === 'on') return psyncSheet();
      if (!b.getAttribute('data-sure')) { b.setAttribute('data-sure', '1'); b.textContent = '한 번 더 누르면 끔'; return; }
      syncOp('prefs', 'ledger-private', null, true).then(function () { try { localStorage.setItem('semteo.psync', '0'); localStorage.removeItem('semteo.psync.ca'); } catch (e) {} render(); toast('껐습니다. 계정의 사본을 지우고 이 기기 것은 그대로 두었습니다'); }).catch(function () { toast('끄지 못했습니다. 잠시 뒤 다시 해 주시길 바랍니다'); });
      return;
    }
    if (b.hasAttribute('data-psyncok')) {
      if (!psyncOpen()) return; var ca0 = new Date().toISOString();
      try { localStorage.setItem('semteo.psync', '1'); localStorage.setItem('semteo.psync.ca', ca0); } catch (e) {}
      var pv0 = privVal(ca0); try { localStorage.setItem('semteo.psync.at', String(pv0.at)); } catch (e) {}
      syncOp('prefs', 'ledger-private', pv0).then(function () { closeSheet(); render(); toast('켰습니다. 다른 기기에서도 같게 보입니다'); }).catch(function () { try { localStorage.setItem('semteo.psync', '0'); } catch (e) {} toast('켜지 못했습니다. 잠시 뒤 다시 해 주시길 바랍니다'); });
      return;
    }
    if (b.hasAttribute('data-pmed')) { return pmSheet(b.getAttribute('data-pmed')); }
    if (b.hasAttribute('data-pmpay')) { pmGrab(); S.pm.pay = b.getAttribute('data-pmpay'); if (S.pm.pay !== 'card') { S.pm.ck = ''; S.pm.ben.type = ''; } else if (!S.pm.ck) S.pm.ck = 'credit'; return pmDraw(); }
    if (b.hasAttribute('data-pmck')) { pmGrab(); S.pm.ck = b.getAttribute('data-pmck'); return pmDraw(); }
    if (b.hasAttribute('data-pmben')) { pmGrab(); S.pm.ben.type = b.getAttribute('data-pmben'); return pmDraw(); }
    if (b.hasAttribute('data-pmexcl')) { pmGrab(); var ex0 = b.getAttribute('data-pmexcl'), xs = S.pm.ben.excl, xi = xs.indexOf(ex0); if (xi >= 0) xs.splice(xi, 1); else xs.push(ex0); return pmDraw(); }
    if (b.hasAttribute('data-pmai')) { pmGrab(); return pmAiSheet(); }
    if (b.hasAttribute('data-pmaiback')) return pmDraw();
    if (b.hasAttribute('data-pmaicp')) { var tx = pmAiPrompt(); try { navigator.clipboard.writeText(tx).then(function () { toast('요청문을 복사했습니다. AI 도구에 사진과 함께 붙여 넣으시길 바랍니다'); }, function () { prompt('아래 글을 복사하시길 바랍니다', tx); }); } catch (e) { prompt('아래 글을 복사하시길 바랍니다', tx); } return; }
    if (b.hasAttribute('data-pmaigo')) { try { var pr = pmAiParse(($('pmAiIn') || {}).value); S.pm.ben = pr.ben; if (!String(S.pm.name || '').trim()) S.pm.name = pr.name || '내 카드'; S.pm.pay = 'card'; S.pmr = -1; pmDraw(); toast('혜택 ' + pr.ben.rules.length + '줄' + (pr.ben.tiers.length ? ' · 실적 ' + pr.ben.tiers.length + '구간' : '') + '을 채웠습니다. 「저장」을 누르면 반영됩니다'); } catch (er) { toast(er.message || '읽지 못했습니다'); } return; }
    if (b.hasAttribute('data-pmtier')) { pmGrab(); var tb = S.pm.ben; if (b.getAttribute('data-pmtier') === '1') { if (!tb.tiers.length && tb.minPrev) tb.tiers.push({ min: tb.minPrev, cap: tb.cap || 0 }); tb.tiers.push({ min: 0, cap: 0 }); } else tb.tiers.pop(); return pmDraw(); }
    if (b.hasAttribute('data-pmrule')) { pmGrab(); var rv = b.getAttribute('data-pmrule'); if (rv === 'new' || rv === 'rest') { S.pmRuleNew = newRule(rv === 'rest' ? 'rest' : 'cats'); S.pmr = S.pm.ben.rules.length; } else { S.pmRuleNew = null; S.pmr = +rv; } return ruleDraw(); }
    if (b.hasAttribute('data-prmatch')) { ruleGrab(); (S.pm.ben.rules[S.pmr] || S.pmRuleNew).match = b.getAttribute('data-prmatch'); return ruleDraw(); }
    if (b.hasAttribute('data-prcat')) { ruleGrab(); var rr = S.pm.ben.rules[S.pmr] || S.pmRuleNew, rc = b.getAttribute('data-prcat'), rcs = rr.cats || (rr.cats = []), ri = rcs.indexOf(rc); if (ri >= 0) rcs.splice(ri, 1); else rcs.push(rc); return ruleDraw(); }
    if (b.hasAttribute('data-prkind')) { ruleGrab(); var rk = S.pm.ben.rules[S.pmr] || S.pmRuleNew; if (rk.kind !== b.getAttribute('data-prkind')) { rk.kind = b.getAttribute('data-prkind'); rk.val = ''; } return ruleDraw(); }
    if (b.hasAttribute('data-prdays')) { ruleGrab(); (S.pm.ben.rules[S.pmr] || S.pmRuleNew).days = b.getAttribute('data-prdays'); return ruleDraw(); }
    if (b.hasAttribute('data-prok')) return ruleOk();
    if (b.hasAttribute('data-prback')) { S.pmr = -1; S.pmRuleNew = null; return pmDraw(); }
    if (b.hasAttribute('data-prdel')) { if (!b.getAttribute('data-sure')) { b.setAttribute('data-sure', '1'); b.textContent = '한 번 더 누르면 삭제'; return; } S.pm.ben.rules.splice(S.pmr, 1); S.pmr = -1; return pmDraw(); }
    if (b.hasAttribute('data-pmsave')) return pmCommit();
    if (b.hasAttribute('data-pmdel')) { if (!b.getAttribute('data-sure')) { b.setAttribute('data-sure', '1'); b.textContent = '한 번 더 누르면 삭제'; return; } var di = b.getAttribute('data-pmdel'); pmSave(pmList().filter(function (x) { return x.id !== di; })); privPush(); S.pm = null; closeSheet(); render(); toast('삭제했습니다'); return; }
    if (b.hasAttribute('data-pfopen')) { var pw = $('pfWrap'); if (pw) { pw.hidden = false; var pfi = $('fPayFrom'); if (pfi) { var onp = document.querySelector('[data-pmpick].on'); if (onp) { onp.classList.remove('on'); onp.setAttribute('aria-pressed', 'false'); pfi.value = ''; } try { pfi.focus(); } catch (e) {} } } var pfr = b.closest('.pm-more'); if (pfr) b.remove(); return; }
    if (b.hasAttribute('data-pmpick') && b.classList.contains('on') && $('pfWrap') && $('pfWrap').hidden) { b.classList.remove('on'); b.setAttribute('aria-pressed', 'false'); if ($('fPayFrom')) $('fPayFrom').value = ''; if ($('pmHint')) $('pmHint').textContent = ''; return; }   /* 고른 카드를 다시 누르면 선택 해제 */
    if (b.hasAttribute('data-pfopen')) { var pw = $('pfWrap'); if (pw) { pw.hidden = false; var onp = document.querySelector('[data-pmpick].on'); if (onp) { onp.classList.remove('on'); onp.setAttribute('aria-pressed', 'false'); } var pfi = $('fPayFrom'); if (pfi) { pfi.value = ''; try { pfi.focus(); } catch (e) {} } } b.remove(); return; }   /* 2026-11-26 목록에 없는 카드 · 통장만 직접 입력 */
    if (b.hasAttribute('data-pmpick') && b.classList.contains('on') && $('pfWrap') && $('pfWrap').hidden) { b.classList.remove('on'); b.setAttribute('aria-pressed', 'false'); if ($('fPayFrom')) $('fPayFrom').value = ''; if ($('pmHint')) $('pmHint').textContent = ''; return; }   /* 고른 카드를 다시 누르면 선택 해제 */
    if (b.hasAttribute('data-pmpick')) { var pm0 = pmList().filter(function (x) { return x.id === b.getAttribute('data-pmpick'); })[0]; if (pm0) { var pb0 = document.querySelector('[data-pay="' + pm0.pay + '"]'); if (pb0) { pb0.setAttribute('data-pmsync', '1'); pb0.click(); pb0.removeAttribute('data-pmsync'); } if (pm0.pay === 'card' && pm0.ck) { var cb0 = document.querySelector('[data-ckind="' + pm0.ck + '"]'); if (cb0) cb0.click(); } if ($('fPayFrom')) $('fPayFrom').value = pm0.name; if ($('pmHint')) $('pmHint').textContent = pmWordHint(pm0); [].forEach.call(b.parentNode.children, function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }); } return; }
    if (b.hasAttribute('data-taxkids')) { try { localStorage.setItem('semteo.taxkids', b.getAttribute('data-taxkids')); } catch (e) {} privPush(); return render(); }
    if (b.hasAttribute('data-taxedit')) { S.taxEdit = 1; render(); return; }
    if (b.hasAttribute('data-taxcancel')) { S.taxEdit = 0; render(); return; }
    if (b.hasAttribute('data-ckind')) { var pon2 = document.querySelector('[data-pmpick].on'), pmo2 = pon2 ? pmList().filter(function (x) { return x.id === pon2.getAttribute('data-pmpick'); })[0] : null;
      if (pmo2 && pmo2.ck && pmo2.ck !== b.getAttribute('data-ckind')) { pon2.classList.remove('on'); pon2.setAttribute('aria-pressed', 'false'); if ($('fPayFrom') && pmMatch(pmo2, $('fPayFrom').value)) $('fPayFrom').value = ''; } }
    if (b.hasAttribute('data-ckind')) { $('fCardKind').value = b.getAttribute('data-ckind'); try { localStorage.setItem('semteo.ckind.last', b.getAttribute('data-ckind')); } catch (e) {} [].forEach.call(b.parentNode.children, function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }); return; }
    if (b.hasAttribute('data-pay') && !b.hasAttribute('data-pmsync')) { var npy = b.getAttribute('data-pay'), pon = document.querySelector('[data-pmpick].on'), pmo = pon ? pmList().filter(function (x) { return x.id === pon.getAttribute('data-pmpick'); })[0] : null;
      if (pmo && pmo.pay !== npy) { pon.classList.remove('on'); pon.setAttribute('aria-pressed', 'false'); if ($('fPayFrom') && pmMatch(pmo, $('fPayFrom').value)) $('fPayFrom').value = ''; } }
    if (b.hasAttribute('data-pay')) { var ckr = $('ckRow'); if (ckr) ckr.style.display = b.getAttribute('data-pay') === 'card' && !ckr.hasAttribute('data-slim') ? '' : 'none'; $('fPay').value = b.getAttribute('data-pay'); [].forEach.call(b.parentNode.children, function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }); return ipPreview(); }
    if (b.hasAttribute('data-sd')) return sheetSpend(b.getAttribute('data-sd'), b.getAttribute('data-sdym'));
    if (b.hasAttribute('data-famstart')) return famStart(b);
    if (b.hasAttribute('data-famrec')) return famForm(b.getAttribute('data-famrec'));
    if (b.hasAttribute('data-efam')) { var fe = X.biz.filter(function (x) { return x.id === b.getAttribute('data-efam'); })[0]; if (!fe) return; var fc = X.cats.filter(function (c) { return c.id === fe.category_id; })[0]; return famForm(fc && fc.kind === 'revenue' ? 'revenue' : 'expense', fe); }
    if (b.hasAttribute('data-famsave')) return famSave(b);
    if (b.hasAttribute('data-famdel')) return famDel(b);
    if (b.hasAttribute('data-fsel')) { var fv = b.getAttribute('data-fsel'); if (fv === 'toggle') { S.fselOn = !S.fselOn; S.fsel = {}; } else { S.fsel = S.fsel || {}; if (S.fsel[fv]) delete S.fsel[fv]; else S.fsel[fv] = 1; } render(); return; }
    if (b.hasAttribute('data-fselgo')) return famToThings(b);
    if (b.hasAttribute('data-rsort')) { S.rsort = b.getAttribute('data-rsort'); try { localStorage.setItem('semteo.rsort', S.rsort); } catch (e) {} render(); return; }
    if (b.hasAttribute('data-bkmode')) { [].forEach.call(b.parentNode.children, function (x) { x.classList.toggle('on', x === b); }); return; }
    if (b.hasAttribute('data-bkto')) { var bon = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', bon); b.classList.toggle('on', bon); b.textContent = (bon ? '✓ ' : '') + b.textContent.replace(/^✓ /, ''); bkHintPaint(); return; }
    if (b.hasAttribute('data-shmode') && S.share) { S.share.mode = b.getAttribute('data-shmode'); [].forEach.call(b.parentNode.children, function (x) { x.classList.toggle('on', x === b); }); return sharePaint(); }
    if (b.hasAttribute('data-moveall')) { if (S.busy) return; if (b.getAttribute('data-ok') !== '1') { b.setAttribute('data-ok', '1'); b.textContent = '한 번 더 누르면 이전합니다 (내 가계부에서 빠집니다)'; return; }
      var Lm = myShared(b.getAttribute('data-moveall')).map(function (e) { return e.source_ref.slice(5); }); S.busy = true; b.disabled = true;
      return moveShared(b.getAttribute('data-moveall'), Lm).then(function (n) { S.busy = false; render(); toast(n + '건을 이 공간으로 이전했습니다. 내 가계부에서는 빠졌습니다'); }, function (er) { S.busy = false; b.disabled = false; toast((er && er.message && /[가-힣]/.test(er.message)) ? er.message : '이전하지 못했습니다'); }); }
    if (b.hasAttribute('data-moveone')) { if (S.busy) return; if (b.getAttribute('data-ok') !== '1') { b.setAttribute('data-ok', '1'); b.textContent = '한 번 더 누르면 이전합니다'; return; }
      S.busy = true; b.disabled = true; return moveShared(X.pid, [b.getAttribute('data-moveone')]).then(function (n) { S.busy = false; closeSheet(); render(); toast(n ? '이 공간으로 이전했습니다. 내 가계부에서는 빠졌습니다' : '이전하지 못했습니다'); }, function (er) { S.busy = false; b.disabled = false; toast('이전하지 못했습니다'); }); }
    if (b.hasAttribute('data-famshare')) return sharePick(X.pid);
    if (b.hasAttribute('data-shpick') && S.share) { var sk = b.getAttribute('data-shpick'); if (S.share.sel[sk]) delete S.share.sel[sk]; else S.share.sel[sk] = 1; return sharePaint(); }
    if (b.hasAttribute('data-shgo') && S.share) { var ids0 = Object.keys(S.share.sel); if (!ids0.length || S.busy) return; S.busy = true; b.disabled = true;
      var mv0 = S.share.mode === 'move', pid0 = S.share.pid;
      return shareTo(pid0, ids0).then(function (n) { return mv0 ? moveShared(pid0, ids0) : n; }).then(function (n) { S.busy = false; closeSheet(); render(); toast(n ? n + '건을 ' + (mv0 ? '이 공간으로 이전했습니다. 내 가계부에서는 빠졌습니다' : '공유했습니다') : '이미 공유한 기록입니다'); }, function (er) { S.busy = false; b.disabled = false; toast((er && er.message && /[가-힣]/.test(er.message)) ? er.message : '공유하지 못했습니다'); }); }
    if (b.hasAttribute('data-shareone')) { var rid = b.getAttribute('data-shareone'), Ls = spaces().filter(function (x) { return ledOf(x); });
      if (!X.srcOk) return toast('공유 기능을 준비하고 있습니다. 서버 준비가 끝나면 쓸 수 있습니다');
      return openSheet('<span class="grip"></span><div class="sh-h"><b>어느 공간에 공유합니까?</b>' + XB + '</div><span class="sub">고른 공간 사람들이 이 기록을 봅니다. 내 가계부에서 수정 · 삭제하면 그 공간에서도 함께 바뀝니다.</span>' + Ls.map(function (x) { return '<button type="button" class="opt" data-shto="' + esc(ledOf(x)) + '" data-rid="' + esc(rid) + '">' + avatar(x.kind, 36, x.id) + '<b style="flex:1">' + esc(x.name) + '</b><span aria-hidden="true">›</span></button>'; }).join('')); }
    if (b.hasAttribute('data-shto')) { if (S.busy) return; S.busy = true; return shareTo(b.getAttribute('data-shto'), [b.getAttribute('data-rid')]).then(function (n) { S.busy = false; closeSheet(); render(); toast(n ? '공유했습니다' : '이미 공유한 기록입니다'); }, function (er) { S.busy = false; toast((er && er.message && /[가-힣]/.test(er.message)) ? er.message : '공유하지 못했습니다'); }); }
    if (b.hasAttribute('data-sdm') && S.sd) { var sm = new Date(+S.sd.ym.slice(0, 4), +S.sd.ym.slice(5, 7) - 1 + +b.getAttribute('data-sdm'), 1); S.sd.ym = dk(sm).slice(0, 7); return sdPaint(); }
    if (b.hasAttribute('data-sdwho') && S.sd) { S.sd.who = b.getAttribute('data-sdwho'); S.sd.cat = ''; return sdPaint(); }
    if (b.hasAttribute('data-sdcat') && S.sd) { S.sd.cat = b.getAttribute('data-sdcat'); return sdPaint(); }
    if (b.hasAttribute('data-sdpay') && S.sd) { S.sd.pay = b.getAttribute('data-sdpay'); return sdPaint(); }
    if (b.hasAttribute('data-sdsort') && S.sd) { S.sd.sort = b.getAttribute('data-sdsort'); return sdPaint(); }
    if (b.hasAttribute('data-sdfix') && S.sd) { S.sd.fixed = b.getAttribute('data-sdfix') === '1'; return sdPaint(); }
    if (b.hasAttribute('data-acat')) { S.acat = b.getAttribute('data-acat') || ''; return render(); }
    if (b.hasAttribute('data-asort')) { S.asort = b.getAttribute('data-asort'); return render(); }
    if (b.hasAttribute('data-aspf')) { S.aspf = b.getAttribute('data-aspf') || ''; return render(); }
    if (b.hasAttribute('data-aspace')) { $('fASp').value = b.getAttribute('data-aspace'); [].forEach.call(b.parentNode.children, function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }); return; }
    if (b.hasAttribute('data-i2bsp')) { [].forEach.call(b.parentNode.children, function (x) { var o = x === b; x.classList.toggle('on', o); x.setAttribute('aria-pressed', o); }); return; }
    if (b.hasAttribute('data-fxselon')) { S.fxsel = {}; return render(); }
    if (b.hasAttribute('data-fxselx')) { S.fxsel = null; return render(); }
    if (b.hasAttribute('data-fxsel')) { var fxi = b.getAttribute('data-fxsel'); if (S.fxsel) { if (S.fxsel[fxi]) delete S.fxsel[fxi]; else S.fxsel[fxi] = 1; } return render(); }
    if (b.hasAttribute('data-fxseldel')) return delFixed(b);
    if (b.hasAttribute('data-mvrec')) return mvSheet(b.getAttribute('data-mvrec'));
    if (b.hasAttribute('data-mvrecto')) return mvDo(b.getAttribute('data-mvrecto'), b);
    if (b.hasAttribute('data-mvopen')) return moveSheet(b.getAttribute('data-mvopen'));
    if (b.hasAttribute('data-mvto')) return moveTo(b.getAttribute('data-mvto'), b);
    if (b.hasAttribute('data-bselon')) { S.bsel = {}; return render(); }
    if (b.hasAttribute('data-bselx')) { S.bsel = null; return render(); }
    if (b.hasAttribute('data-bselall')) { if (S.bsel) X.book.forEach(function (r) { if (inYM(r.date, S.mym)) S.bsel[r.id] = 1; }); return render(); }
    if (b.hasAttribute('data-bsel')) { var bi = b.getAttribute('data-bsel'); if (S.bsel) { if (S.bsel[bi]) delete S.bsel[bi]; else S.bsel[bi] = 1; } return render(); }
    if (b.hasAttribute('data-bbulk')) { S.bk = { pay: '', ck: '', pm: '', cat: '' }; return bulkSheet(); }
    if (b.hasAttribute('data-bkpm')) { var bm = pmList().filter(function (x) { return x.id === b.getAttribute('data-bkpm'); })[0]; if (bm) { if (S.bk.pm === bm.id) { S.bk.pm = ''; } else { S.bk.pm = bm.id; S.bk.pay = bm.pay; S.bk.ck = bm.ck || ''; } } return bulkSheet(); }
    if (b.hasAttribute('data-bkpay')) { S.bk.pm = ''; S.bk.pay = b.getAttribute('data-bkpay'); if (S.bk.pay !== 'card') S.bk.ck = ''; return bulkSheet(); }
    if (b.hasAttribute('data-bkcat')) { S.bk.cat = b.getAttribute('data-bkcat'); return bulkSheet(); }
    if (b.hasAttribute('data-bkck')) { S.bk.pm = ''; S.bk.ck = b.getAttribute('data-bkck'); return bulkSheet(); }
    if (b.hasAttribute('data-bkapply')) return bulkApply(b);
    if (b.hasAttribute('data-aselon')) { S.asel = {}; return render(); }
    if (b.hasAttribute('data-aselx')) { S.asel = null; return render(); }
    if (b.hasAttribute('data-asel')) { var ai = b.getAttribute('data-asel'); if (S.asel) { if (S.asel[ai]) delete S.asel[ai]; else S.asel[ai] = 1; } return render(); }
    if (b.hasAttribute('data-aseldel')) return delAssets(b);
    if (b.hasAttribute('data-repeat')) return doRepeat(b);
    if (b.hasAttribute('data-rgo')) { S.asset = b.getAttribute('data-rgo'); render(); window.scrollTo(0, 0); return; }
    if (b.hasAttribute('data-market')) return addMarket(b);
    if (b.hasAttribute('data-dispose')) return sheetDispose();
    if (b.hasAttribute('data-dodispose')) return doDispose(b);
    if (b.hasAttribute('data-toasset')) return bookToAsset(b);
    if (b.hasAttribute('data-a2b')) return assetToBook(b.getAttribute('data-a2b'));
    if (b.hasAttribute('data-shtip')) return shTip();
    if (b.hasAttribute('data-goalfirst')) { var gs = spById(b.getAttribute('data-goalfirst')); if (gs) { closeSheet(); setSpace(gs.kind, gs.id); setTimeout(function () { sheetGoal(null); }, 60); } return; }
    if (b.hasAttribute('data-goalnew')) return OFF.goal ? null : sheetGoal(null);
    if (b.hasAttribute('data-goaled')) return sheetGoal(b.getAttribute('data-goaled'));
    if (b.hasAttribute('data-goaldep')) { S.gdep = null; return sheetGoalDep(b.getAttribute('data-goaldep')); }
    if (b.hasAttribute('data-gdepm')) { S.gdep.ym = b.getAttribute('data-gdepm'); return sheetGoalDep(S.gdep.id); }
    if (b.hasAttribute('data-gdepsave')) return goalDepSave(b);
    if (b.hasAttribute('data-fxfirst')) return fxFirstSave();
    if (b.hasAttribute('data-gdepfill')) { var gi = $('gDep'); if (gi) { fillV('gDep', b.getAttribute('data-gdepfill')); gi.focus(); } return; }
    if (b.hasAttribute('data-goalsave')) return goalSave(b);
    if (b.hasAttribute('data-goaldel')) return goalDel(b);
    if (b.hasAttribute('data-trash')) return sheetTrash();
    if (b.hasAttribute('data-famperm')) return sheetFamPerm(b.getAttribute('data-famperm'));
    if (b.hasAttribute('data-memperm')) return sheetFamPerm('', b.getAttribute('data-memperm'), b.getAttribute('data-nm') || '');
    if (b.hasAttribute('data-fpk')) return fpToggle(b);
    if (b.hasAttribute('data-ehide')) return sheetEntHide(b.getAttribute('data-ehide'));
    if (b.hasAttribute('data-ehk')) return ehToggle(b.getAttribute('data-ehk'));
    if (b.hasAttribute('data-ehsave')) return ehSave(b);
    if (b.hasAttribute('data-fpermv')) { S.fperm.lv = b.getAttribute('data-fpermv'); [].forEach.call(b.parentNode.querySelectorAll('[data-fpermv]'), function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false'); }); return; }
    if (b.hasAttribute('data-fpermsave')) return famPermSave(b);
    if (b.hasAttribute('data-benpick')) return benPick(b);
    if (b.hasAttribute('data-cashpick')) return cashPick(b);
    if (b.hasAttribute('data-cashmode')) return cashMode(b);
    if (b.hasAttribute('data-sur')) return sheetSurplus(b.getAttribute('data-sur'));
    if (b.hasAttribute('data-sursave')) return surSave(b);
    if (b.hasAttribute('data-surto')) { S.surTo = b.getAttribute('data-surto'); document.querySelectorAll('[data-surto]').forEach(function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }); var sa = $('surA'); if (sa) sa.innerHTML = surAssetPick(); return; }
    if (b.hasAttribute('data-obgo')) return obFlush();
    if (b.hasAttribute('data-fxhgo')) return fxHintGo(b.getAttribute('data-fxhgo'));
    if (b.hasAttribute('data-fxhno')) { var fi0 = {}; try { fi0 = JSON.parse(localStorage.getItem(fxHintIgnKey()) || '{}') || {}; } catch (e) {} fi0[b.getAttribute('data-fxhno')] = 1; try { localStorage.setItem(fxHintIgnKey(), JSON.stringify(fi0)); } catch (e) {} render(); return toast('다시 묻지 않습니다'); }
    if (b.hasAttribute('data-dupdel')) return dupDel(b);
    if (b.hasAttribute('data-dupsone')) return dupOne(b);
    if (b.hasAttribute('data-dupskeep')) return dupKeep(b.getAttribute('data-dupskeep'));
    if (b.hasAttribute('data-dupign')) { var ig = dupIgn(); ig[b.getAttribute('data-dupign')] = 1; try { localStorage.setItem(dupIgnKey(), JSON.stringify(ig)); } catch (e) {} render(); return toast('다시 묻지 않습니다'); }
    if (b.hasAttribute('data-untrash')) return untrash(b);
    if (b.hasAttribute('data-trashclr')) { if (b.getAttribute('data-armed') !== '1') { b.setAttribute('data-armed', '1'); b.textContent = '한 번 더 누르면 비웁니다 · 되살릴 수 없습니다'; return; } trashSave([]); closeSheet(); render(); return toast('휴지통을 비웠습니다'); }
    if (b.hasAttribute('data-fixinc')) return sheetFixInc(b.getAttribute('data-fixinc'));
    if (b.hasAttribute('data-fik') || b.hasAttribute('data-fisave') || b.hasAttribute('data-fiend') || b.hasAttribute('data-fidel')) return fixIncAct(b);
    if (b.hasAttribute('data-goalbud')) return goalBudget(b);
    if (b.hasAttribute('data-goalk')) { S.goal.kind = b.getAttribute('data-goalk'); [].forEach.call(b.parentNode.children, function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }); var bz = spById(S.goal.sid).kind === 'store'; $('goalNameW').hidden = S.goal.kind !== 'custom'; $('gAmtL').textContent = goalAmtLabel(bz, S.goal.kind); $('goalSavedW').hidden = bz && /profit|sales|cost/.test(S.goal.kind); return; }
    if (b.hasAttribute('data-newasset')) return OFF.asset ? null : editAsset(null);
    if (b.hasAttribute('data-egive')) return editGive(b.getAttribute('data-egive'));
    if (b.hasAttribute('data-ebiz')) return editBiz(b.getAttribute('data-ebiz'));
    if (b.hasAttribute('data-eitem')) return editItem(b.getAttribute('data-eitem'));
    if (b.hasAttribute('data-item2book')) return item2book(b);
    if (b.hasAttribute('data-newtask')) return newTask(b.getAttribute('data-newtask'));
    if (b.hasAttribute('data-eplan')) return editPlan(b.getAttribute('data-eplan'));
    if (b.hasAttribute('data-planstatus')) return planStatus(b.getAttribute('data-planstatus'));
    if (b.hasAttribute('data-newcal')) return newCal();
    if (b.hasAttribute('data-lockcal')) return lockOpen();
    if (b.hasAttribute('data-lksave')) return lockSave();
    if (b.hasAttribute('data-lkos')) return lkOs(b.getAttribute('data-lkos'));
    if (b.hasAttribute('data-lkset')) { var lv = b.getAttribute('data-v'); return lockSet(b.getAttribute('data-lkset'), /^\d+$/.test(lv) ? +lv : lv); }
    if (b.hasAttribute('data-vcal')) return viewCal(b.getAttribute('data-vcal'));
    if (b.hasAttribute('data-calsp')) {   /* 누를 때마다 그 공간을 넣고 뺌(하나는 남김) — 창은 닫지 않음 */
      var cid = S.edit, sid = b.getAttribute('data-calsp'), cc0 = X.cal.filter(function (x) { return x.id === cid; })[0]; if (!cc0) return;
      var cur = calSpaces(cc0).slice(), ix = cur.indexOf(sid), add = ix < 0; if (add) cur.push(sid); else { if (cur.length < 2) return toast('한 곳은 골라 두어야 합니다'); cur.splice(ix, 1); }
      b.disabled = true; calSet(cid, cur).then(function () { if (C.on) C.on[calSpace(cc0)] = true; render(); if (S.edit === cid && !$('sheetWrap').hidden) viewCal(cid); toast(add ? spName(sid) + ' 공간에도 보입니다' : spName(sid) + ' 공간에서 뺐습니다'); }).catch(function () { b.disabled = false; toast('바꾸지 못했습니다. 잠시 뒤 다시 시도해 주시길 바랍니다'); }); return; }
    if (b.hasAttribute('data-newcalsp')) { var f0 = $('fCalSp'), L0 = String(f0.value || '').split(',').filter(Boolean), s0 = b.getAttribute('data-newcalsp'), i0 = L0.indexOf(s0); if (i0 < 0) L0.push(s0); else { if (L0.length < 2) return toast('한 곳은 골라 두어야 합니다'); L0.splice(i0, 1); } f0.value = L0.join(','); [].forEach.call(b.parentNode.children, function (x) { var on = L0.indexOf(x.getAttribute('data-newcalsp')) >= 0; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }); return; }
    if (b.hasAttribute('data-spbud-save')) return saveSpBudget(b.getAttribute('data-spbud-save'), b);
    if (b.hasAttribute('data-spbud')) return sheetSpBudget(b.getAttribute('data-spbud'));
    if (b.hasAttribute('data-calday')) { var cd = b.getAttribute('data-calday'); closeSheet(); if (okDate(cd)) { C.sel = cd; C.y = +cd.slice(0, 4); C.m = +cd.slice(5, 7) - 1; } C.on = { me: true, fam: true, store: true }; return go('cal'); }
    if (b.hasAttribute('data-delcal')) { S.edit = b.getAttribute('data-delcal'); return del('cal', b); }
    if (b.hasAttribute('data-invite')) return sheetInvite();
    if (b.hasAttribute('data-addok')) return addLinked(b);
    if (b.hasAttribute('data-addinv')) return inviteLinked(b);
    if (b.hasAttribute('data-binvrs')) return invResend(b);
    if (b.hasAttribute('data-addmem')) { if (b.getAttribute('data-addmem') === 'store' || (S.sp === 'fam' && curSpace() && curSpace().led)) return sheetAddMember(); return toast('먼저 그 공간에서 「이 공간 가계부 만들기」를 누르시길 바랍니다'); }
    if (b.hasAttribute('data-newbiz')) return sheetNewBiz();
    if (b.hasAttribute('data-newcat')) { S.catBack = b.getAttribute('data-newcat') === 'back'; return sheetNewCat(); }
    if (b.hasAttribute('data-draw')) return sheetDraw();
    if (b.hasAttribute('data-drawed')) return sheetDraw(b.getAttribute('data-drawed'));
    if (b.hasAttribute('data-drawdel')) return drawDel(b);
    if (b.hasAttribute('data-upd')) return upd(b.getAttribute('data-upd'), b);
    if (b.hasAttribute('data-delplan')) { if (!b.getAttribute('data-sure')) { b.setAttribute('data-sure', '1'); b.textContent = '한 번 더 누르면 할 일 · 지출과 함께 삭제'; return; } S.edit = b.getAttribute('data-delplan'); return del('plan', b); }   /* 계획 화면 밖에서 바로 삭제(2026-11-20 대표 「삭제를 밖에다가 빼 줘」) — 두 번 눌러야 */
    if (b.hasAttribute('data-ipdel')) return ipDel(b);
    if (b.hasAttribute('data-ipopen')) return sheetIp(b.getAttribute('data-ipopen'));
    if (b.hasAttribute('data-iplater')) return ipLater(b);
    if (b.hasAttribute('data-del')) return del(b.getAttribute('data-del'), b);
    if (b.hasAttribute('data-nrep')) return noteReport(b.getAttribute('data-nrep'), b);
    if (b.hasAttribute('data-nblock')) return noteBlock(b.getAttribute('data-nblock'), b.getAttribute('data-nbname'), b);
    if (b.hasAttribute('data-nunblock')) { noteBlockSet([]); toast('차단을 해제했습니다'); if (S.note) sheetNote(S.note.v, S.note.label); return; }
    if (b.hasAttribute('data-endfixed')) return endFixed(b);
    if (b.hasAttribute('data-hadd')) return histAdd(b);
    if (b.hasAttribute('data-hdel')) return histDel(b);
    if (b.hasAttribute('data-hsame')) return histToSame(b);
    if (b.hasAttribute('data-hconv')) return histConvert(b);
    if (b.hasAttribute('data-hall')) { var ha = X.assets.filter(function (x) { return x.id === b.getAttribute('data-hall'); })[0]; S.histAll = S.histAll === b.getAttribute('data-hall') ? null : b.getAttribute('data-hall'); if (ha) histReopen(ha); return; }
    if (b.hasAttribute('data-copy')) { var lk = b.getAttribute('data-copy'); try { navigator.clipboard.writeText(lk).then(function () { toast('링크를 복사했습니다'); }, function () { toast('복사하지 못했습니다. 링크를 길게 눌러 복사해 주시길 바랍니다'); }); } catch (x) { toast('복사하지 못했습니다'); } return; }
    if (b.hasAttribute('data-cal')) { C.on = S.sp === 'all' ? { me: true, fam: true, store: true } : { me: S.sp === 'me', fam: S.sp === 'fam', store: S.sp === 'store' }; return go('cal'); }
    if (b.hasAttribute('data-con')) { var ck = b.getAttribute('data-con'); C.on[ck] = !C.on[ck]; return render(); }
    if (b.hasAttribute('data-mon')) { C.m += +b.getAttribute('data-mon'); if (C.m < 0) { C.m = 11; C.y--; } if (C.m > 11) { C.m = 0; C.y++; } return render(); }
    if (b.hasAttribute('data-day')) { C.sel = b.getAttribute('data-day'); return render(); }
    if (b.hasAttribute('data-look')) { closeSheet(); if (S.sp === 'all') setSpace('fam'); tabOn('settings'); return go('settings'); }
    if (b.hasAttribute('data-icon')) { curLook().icon = b.getAttribute('data-icon'); curLook().photo = ''; saveLook(); topMark(); return render(); }
    if (b.hasAttribute('data-nophoto')) { curLook().photo = ''; saveLook(); topMark(); return render(); }
    if (b.hasAttribute('data-color')) { curLook().color = b.getAttribute('data-color'); saveLook(); applyColors(); topMark(); return render(); }
  });
  document.addEventListener('paste', function (e) { if (e.target && e.target.id === 'bkText') setTimeout(function () { if (val('bkText')) bulkCheck(); }, 60); });
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.hasAttribute && t.hasAttribute('data-lkmoney')) { lockSet('money', t.checked ? 1 : 0); return; }
    if (t.id === 'bkFile' && t.files && t.files[0]) { var f0 = t.files[0]; t.value = ''; f0.text().then(function (tx) { $('bkText').value = tx; bulkCheck(); }); return; }
    if (t.id === 'photoIn' && t.files && t.files[0]) {
      if (!/^image\//.test(t.files[0].type)) return toast('그림 파일만 고를 수 있습니다');
      var lk0 = curLook(); shrink(t.files[0]).then(function (u) { lk0.photo = u; saveLook(); topMark(); render(); }, function (er) { toast(er.message); });
      return;
    }
    if (t.id === 'colorIn') { curLook().color = t.value; saveLook(); applyColors(); topMark(); return render(); }
    if (t.hasAttribute && t.hasAttribute('data-share')) return setShare(t);
    if (t.id === 'dMethod') return sheetDispose(t.value);
    if (t.id === 'pidSel') { lsSet('semteo.pid', t.value); X.loaded = false; render(); load(['biz']).then(render); }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('sheetWrap').hidden) closeSheet(); });
  /* 다른 화면(가계부 등)에서 적고 돌아오면 다시 불러옵니다 */
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && X.loaded && !S.busy && $('sheetWrap').hidden) load().then(render); });

  /* ---------- 들어오기 (2026-11-19 대표 지시: 가계부 · 계획서 · 매출·손익 · 캘린더를 가록 안에서 하나로 — 회원에게 엶) ----------
     · 가계부를 쓸 수 있는 계정만 들어옵니다(다른 서비스 화면과 같은 기준 my_service_access). 기록 자체는 서버가 계정별로 한 번 더 지킵니다.
     · 매출·손익 · 경조사 · 계획서는 그 서비스를 쓸 수 있는 계정에만 적는 길을 보여 줍니다(ACC). */
  var ACC = { asset: true, business: true, envelope: true, project: true };
  /* 기능 도움말(help/ctx.js)이 읽기만 하는 창 — 지금 공간 · 화면 · 권한 · 기록 수(2026-11-20) */
  window.DS_LEDGER = { ready: function () { return !!X.loaded && !$('app').hidden; }, evPlans: function () { return (X.proj || []).filter(evPlan).length; }, sp: function () { return S.sp; }, view: function () { return S.view; }, acc: function () { return ACC; },
    n: function (k) { return ({ book: X.book.length, assets: X.assets.length, proj: X.proj.length, biz: X.biz.length, give: X.env.length, cal: X.cal.length })[k] || 0; },
    spaces: function () { try { return spaces().map(function (x) { return { id: x.id, kind: x.kind, led: !!ledOf(x) }; }); } catch (e) { return []; } },
    /* 기록 신호(ledger/signals.js)가 읽기만 하는 창 — 나의 가계부 줄 · 이번 달 고정비(이름 · 금액 · 결제일) · 분류 이름 */
    /* 카드 실적 신호용(읽기만): 구간이 있는 카드마다 이번 달 실적 · 다음 구간 */
    cardTiers: function () { try { if (OFF.pay) return []; return pmList().map(function (m) { var c = benCalc(m, YM); if (!c) return null; var b = c.b, T = (b.tiers && b.tiers.length) ? b.tiers : (b.minPrev ? [{ min: b.minPrev, cap: b.cap || 0 }] : []); if (!T.length) return null; var got = -1; T.forEach(function (t, i) { if (c.cur >= t.min) got = i; }); var nx = got < T.length - 1 ? T[got + 1] : null; return { name: m.name, cur: c.cur, got: got, n: T.length, next: nx ? nx.min : 0, nextCap: nx ? nx.cap || 0 : 0 }; }).filter(Boolean); } catch (e) { return []; } },
    sig: function () { var y = NOW.getFullYear(), m = NOW.getMonth() + 1; return { book: X.book, fixed: (function () { try { return fixedLines().map(function (l) { var cyc = l.a.billingCycle || 'monthly'; return { name: l.name, amount: l.loan ? 0 : fixedMonth(l.a, y, m), day: +l.a.billingDay || 0, yearly: cyc === 'yearly' || l.a.amountVariability === 'yearly' }; }); } catch (e) { return []; } })(),
      /* 나눠 갚기 · 나눠 받기의 다음 회차(2026-11-23 대표 「빌린 돈 상환 알림」) — 사람마다 아직 끝나지 않은 가장 이른 회차 하나 */
      loans: (function () { try { if (OFF.lp) return []; var seen = {}, out = []; X.env.forEach(function (r) { var g = gType(r); if (r._sh || !(X.lplan || {})[r.id] || LOANG.indexOf(g) < 0) return; var key = g + '|' + r.person; if (seen[key]) return; seen[key] = 1; var P = lpPerson(g, r.person); if (!P || !P.next) return; out.push({ g: g, p: r.person, k: P.next.k, n: P.next.n, d: P.next.d, amt: +P.next.amt || 0, late: P.next.d < TODAY }); }); return out; } catch (e) { return []; } })() }; },
    goGive: function () { S.giveType = '전체'; S.gKind = ''; go('give'); },
    /* 새 틀(galog-shell.js): 하단바 「일정」 · 기록 탭 「돈」이 가계부 화면을 엶 */
    show: function (v) { if (!X.loaded) return; if (v === 'cal') { C.sel = TODAY; C.on = C.on || { me: true, fam: true, store: true }; return go('cal'); } if (v === 'give') { S.giveType = '전체'; S.gKind = ''; return go('give'); }
      if (v === 'money') v = 'manage'; if (['manage', 'report', 'settings'].indexOf(v) >= 0) { if (S.sp !== 'me') setSpace('me'); tabOn(v); go(v); } },
    catName: function (k) { return nameIn(EXP.concat(INC), k) || k; } };
  function deny() { location.replace('/account.html'); }
  async function mfaNeed() {
    try { if (!sb.auth.mfa) return false; var r = await sb.auth.mfa.getAuthenticatorAssuranceLevel(); var d = r && r.data; return !!(d && d.nextLevel === 'aal2' && d.currentLevel !== 'aal2'); } catch (e) { return false; }
  }
  function mfaAsk() {
    var g = $('gate'); if (g) g.hidden = true;
    var ov = document.createElement('div'); ov.id = 'mfaGate'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', '2단계 인증');
    ov.style.cssText = 'position:fixed;inset:0;z-index:2147483600;background:var(--u-bg);color:var(--u-ink);display:flex;align-items:center;justify-content:center;padding:20px';
    ov.innerHTML = '<div class="card" style="width:100%;max-width:380px;gap:10px;padding:26px 22px">'
      + '<b style="font-size:18px">2단계 인증</b><span class="sub">이 계정은 2단계 인증이 켜져 있습니다. 인증 앱에 보이는 6자리 숫자를 입력하시면 기록이 열립니다.</span>'
      + '<input id="mfaCode" inputmode="numeric" autocomplete="one-time-code" maxlength="6" aria-label="인증 코드 6자리" style="width:100%;font:inherit;font-size:24px;letter-spacing:.4em;text-align:center;padding:12px;border-radius:14px;border:1px solid var(--u-hair2);background:var(--u-surf);color:var(--u-ink)">'
      + '<span id="mfaMsg" role="alert" class="sub" style="min-height:1.4em"></span>'
      + '<div class="grid2"><button type="button" class="btn ghost" id="mfaOut">로그아웃</button><button type="button" class="btn" id="mfaOk">확인</button></div></div>';
    document.body.appendChild(ov);
    var inp = $('mfaCode'), msg = $('mfaMsg'), busy = false; try { inp.focus(); } catch (e) {}
    async function ok() {
      var c = String(inp.value || '').replace(/\D/g, ''); if (busy) return;
      if (c.length !== 6) { msg.textContent = '6자리 숫자를 입력해 주시길 바랍니다.'; return; }
      busy = true; msg.textContent = '확인하는 중입니다';
      try {
        var f = await sb.auth.mfa.listFactors(), l = ((f && f.data && f.data.totp) || []).filter(function (x) { return x.status === 'verified'; });
        if (!l.length) throw new Error('nofactor');
        var ch = await sb.auth.mfa.challenge({ factorId: l[0].id }); if (ch.error) throw ch.error;
        var v = await sb.auth.mfa.verify({ factorId: l[0].id, challengeId: ch.data.id, code: c }); if (v.error) throw v.error;
        msg.textContent = '확인했습니다'; setTimeout(function () { location.reload(); }, 250);
      } catch (e) { busy = false; inp.value = ''; try { inp.focus(); } catch (e2) {} msg.textContent = e && e.message === 'nofactor' ? '등록된 인증 앱을 찾지 못했습니다. 로그아웃한 뒤 다시 로그인해 주시길 바랍니다.' : '코드가 맞지 않습니다. 다시 입력해 주시길 바랍니다.'; }
    }
    $('mfaOk').onclick = ok; inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') ok(); }); inp.addEventListener('input', function () { if (String(inp.value).replace(/\D/g, '').length === 6) ok(); });
    $('mfaOut').onclick = function () { sb.auth.signOut().catch(function () {}).then(function () { location.replace('/login.html'); }); };
  }
  (async function () {
    try {
      if (!window.supabase) return deny();
      sb = window.supabase.createClient('https://rnyfvhttbqkuaixotloc.supabase.co', 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-');
      var s = await sb.auth.getSession();
      if (!(s && s.data && s.data.session)) return location.replace('/login.html?next=' + encodeURIComponent(location.pathname + location.search));
      /* 2단계 인증을 켠 계정인데 이번 로그인이 코드 입력 전이면, 서버가 기록을 내주지 않아 빈 화면처럼 보입니다(2026-11-20 대표 「2단계 인증 창부터 띄워야지」).
         그래서 기록을 읽기 전에 코드 입력 창부터 띄우고, 맞으면 새로 엽니다 */
      if (await mfaNeed()) return mfaAsk();
      var pAcc = sb.rpc('my_service_access');   /* 2026-11-28 대표 「로딩 시간이 길다」: 이용 권한 확인을 기다리지 않고 화면 · 기록 불러오기와 함께 */
      var accOk = function (a) {
      if (a && !a.error && Array.isArray(a.data)) {
        var m = {}; a.data.forEach(function (r) { if (r && r.service_key) m[r.service_key] = r.allowed === true; });
        ACC = { asset: m.asset === true, business: m.business === true, envelope: m.envelope === true, project: m.project === undefined ? (m.asset === true) : m.project === true };
        if (!ACC.asset) { deny(); return false; }
      }
      return true; };
      var u = s.data.session.user || {}, md = u.user_metadata || {};
      UID = u.id; ME.email = u.email || ''; ME.name = String(md.display_name || md.full_name || md.name || ME.email.split('@')[0] || '');
      $('acBtn').textContent = initial();
      try { if (window.DS_FX) { window.addEventListener('ds-fx', function () { try { render(); } catch (e) {} }); DS_FX.pull(sb).then(function () { setTimeout(fxAsk, 1800); return DS_FX.load(); }); } } catch (e) {}   /* 기본 통화(2026-11-24) */
      try { if (window.DS_EARLY) { window.addEventListener('ds-early', function () { try { render(); } catch (e) {} }); DS_EARLY.check(sb); } } catch (e) {}   /* 12월 기능 시험 계정(2026-11-24) */
      /* 빨간 점은 화면에 보이는 안 읽은 알림만 셉니다 — 감춘 예전 알림(체험 · 플랜 등)까지 세어 점만 뜨고 목록은 비던 것(2026-11-20 대표 지적, global-nav POP_OLD 와 같은 기준) */
      try { sb.rpc('my_notifications').then(function (r) { if ((r && !r.error ? (r.data || []) : []).filter(function (n) { return !n.read_at && !/칭호|크레딧|공방|챌린지|이용 권한이 추가됐습니다|무료 체험|체험이 (시작|끝)|DATASMITH에 오신 것을 환영|플랜/.test(String(n.title || '')) && !/^\/(workshop|community)(\/|$)/.test(String(n.href || '')); }).length > 0) $('bellDot').hidden = false; }, function () {}); } catch (e2) {}
      applyColors();
      S.mym = YM; $('gate').hidden = true; $('app').hidden = false; setSpace('all');
      window.DS_HOME = Object.assign(window.DS_HOME || {}, { sb: sb, uid: UID, access: ACC });
      window.__dsA2hsUid = UID; try { if (window.__dsA2hs) window.__dsA2hs(UID); } catch (e3) {}   /* 홈 화면 추가 · 즐겨찾기 안내(install-prompt.js)는 로그인한 뒤에만 */   /* 한 줄 기록(datasmith-qa.js)이 일정 · 메모를 바로 남기고 내 기록 이름을 읽게 */
      var pLoad = load();
      if (!accOk(await pAcc)) return;
      window.DS_HOME.access = ACC;
      await pLoad; render(); qaHandoff(); tplOpen(); addOpen(); inviteOpen(); famJoinOpen();
      noteCounts(true).then(function () { if (NOTE.on) render();
        var nq = null; try { nq = new URLSearchParams(location.search).get('note'); } catch (e) {}
        var pq2 = null; try { pq2 = new URLSearchParams(location.search).get('plan'); } catch (e) {}
        if (pq2 && X.proj.some(function (x) { return x.id === pq2; })) { S.plan = pq2; go('plan'); try { history.replaceState(null, '', location.pathname); } catch (e) {} }
        if (nq && NOTE.on) { var nt = nParse(nq); if (nt.scope === 'proj') { S.plan = nt.profile; S.view = 'plan'; render(); } else if (nt.scope === 'biz') { var nsp = spaces().filter(function (x) { return x.led === nt.profile; })[0]; if (nsp) setSpace(nsp.kind, nsp.id); else setSpace('store'); }   /* 가족 · 모임 공간의 말풍선 알림은 그 공간으로(예전에는 늘 사업 공간) */ else if (nt.owner && nt.owner !== UID) setSpace('fam'); sheetNote(nq); try { history.replaceState(null, '', location.pathname); } catch (e) {} } });
    } catch (err) { location.replace('/'); }
  })();
  /* 공간 순서: 꾹 눌러 위아래로 옮기기(2026-11-23 대표 「꾹 눌러서 위아래 배치」 — 화살표 단추 대신).
     0.35초 누르면 줄이 떠오르고, 손가락을 따라 다른 줄과 자리를 바꿈. 놓으면 바뀐 순서만 저장(saveSpaces). 화살표 단추는 화면 읽기 · 키보드용으로 숨겨 둠. */
  (function () {
    var D = null, T = null, sx = 0, sy = 0, eat = false;
    function rows(list) { return [].slice.call(list.querySelectorAll(':scope > .sprow')); }
    function end(save) {
      clearTimeout(T); T = null; if (!D) return; var d = D; D = null;
      d.row.classList.remove('spdrag'); d.row.style.transform = ''; d.list.classList.remove('spdragging');
      var ids = rows(d.list).map(function (r) { return r.getAttribute('data-spid'); });
      if (!save || ids.join() === d.before) return;
      var L0 = spaces(), L2 = ids.map(function (id) { return L0.filter(function (x) { return x.id === id; })[0]; }).filter(Boolean);
      if (L2.length !== L0.length || S.busy) { sheetSpaceList(); return; }
      S.busy = true;
      saveSpaces(L2).then(function () { S.busy = false; render(); sheetSpaceList(); toast('순서를 바꿨습니다'); }, function () { S.busy = false; sheetSpaceList(); toast('순서를 바꾸지 못했습니다. 잠시 뒤 다시 해 주시길 바랍니다'); });
    }
    document.addEventListener('pointerdown', function (e) {
      var row = e.target.closest && e.target.closest('[data-sporder] > .sprow'); if (!row || e.button > 0) return;
      var list = row.parentNode; if (rows(list).length < 2) return;
      sx = e.clientX; sy = e.clientY; clearTimeout(T);
      T = setTimeout(function () {
        D = { row: row, list: list, y0: sy, before: rows(list).map(function (r) { return r.getAttribute('data-spid'); }).join() };
        row.classList.add('spdrag'); list.classList.add('spdragging'); eat = true;
        try { navigator.vibrate && navigator.vibrate(12); } catch (x) {}
      }, 350);
    });
    document.addEventListener('pointermove', function (e) {
      if (T && !D && (Math.abs(e.clientX - sx) > 8 || Math.abs(e.clientY - sy) > 8)) { clearTimeout(T); T = null; return; }
      if (!D) return;
      var dy = e.clientY - D.y0; D.row.style.transform = 'translateY(' + dy + 'px)';
      var R = rows(D.list), i = R.indexOf(D.row), r = D.row.getBoundingClientRect(), mid = r.top + r.height / 2;
      var prev = R[i - 1], next = R[i + 1];
      if (prev && mid < prev.getBoundingClientRect().top + prev.getBoundingClientRect().height / 2) { var h = prev.getBoundingClientRect().height; D.list.insertBefore(D.row, prev); D.y0 -= h; D.row.style.transform = 'translateY(' + (e.clientY - D.y0) + 'px)'; }
      else if (next && mid > next.getBoundingClientRect().top + next.getBoundingClientRect().height / 2) { var h2 = next.getBoundingClientRect().height; D.list.insertBefore(next, D.row); D.y0 += h2; D.row.style.transform = 'translateY(' + (e.clientY - D.y0) + 'px)'; }
    });
    document.addEventListener('touchmove', function (e) { if (D) e.preventDefault(); }, { passive: false });
    document.addEventListener('pointerup', function () { if (T && !D) { clearTimeout(T); T = null; } end(true); if (eat) setTimeout(function () { eat = false; }, 80); });   /* 놓은 직후의 누름만 막고, 다음 누름은 그대로 */
    document.addEventListener('pointercancel', function () { end(false); });
    document.addEventListener('contextmenu', function (e) { if (e.target.closest && e.target.closest('[data-sporder] > .sprow')) e.preventDefault(); });
    document.addEventListener('click', function (e) { if (eat) { eat = false; if (e.target.closest && e.target.closest('[data-sporder]')) { e.preventDefault(); e.stopPropagation(); } } }, true);
  })();
  /* 주고받은 돈 · 종류 화면의 이름 찾기(2026-11-28) — 적는 대로 걸러 보이고 칸은 그대로 */
  document.addEventListener('input', function (e) { var t = e.target; if (!t || t.id !== 'fGq') return; S.gQ = t.value; var pos = t.selectionStart; render(); var n = document.getElementById('fGq'); if (n) { try { n.focus(); n.setSelectionRange(pos, pos); } catch (x) {} } });
})();
