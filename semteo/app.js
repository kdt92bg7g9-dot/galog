/* 셈터 — 최고관리자 전용 운영 화면(2026-11-19 대표 지시: 실제로 작동하게).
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
  var W = function (n) { return '₩' + Math.round(n || 0).toLocaleString('ko-KR'); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var PCT = function (a, b) { return b > 0 ? Math.max(0, Math.min(100, Math.round(a / b * 100))) : 0; };
  var pad = function (n) { return ('0' + n).slice(-2); };
  var dk = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  var NOW = new Date(), TODAY = dk(NOW), YM = TODAY.slice(0, 7);
  var addDays = function (k, n) { var d = new Date(k + 'T12:00:00'); d.setDate(d.getDate() + n); return dk(d); };
  var dayDiff = function (k) { return Math.round((new Date(k + 'T12:00:00') - new Date(TODAY + 'T12:00:00')) / 864e5); };
  var monthStart = function (ym, back) { var d = new Date(+ym.slice(0, 4), +ym.slice(5, 7) - 1 - (back || 0), 1); return dk(d); };
  var monthEnd = function (ym) { var d = new Date(+ym.slice(0, 4), +ym.slice(5, 7), 0); return dk(d); };
  var mLabel = function (ym) { return (+ym.slice(5, 7)) + '월'; };
  var dLabel = function (k) { var d = new Date(k + 'T12:00:00'); return (d.getMonth() + 1) + '/' + d.getDate(); };
  var uuid = function () { return (crypto.randomUUID && crypto.randomUUID()) || ('x' + Date.now() + Math.random().toString(36).slice(2)); };
  var lsGet = function (k, f) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? f : v; } catch (e) { return f; } };
  var lsSet = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };

  var SP = {
    all: { name: '전체', c: 'var(--u-ink)', s: 'var(--u-soft)' },
    me: { name: '나', c: 'var(--s-me)', s: 'var(--s-me-soft)' },
    fam: { name: '우리 가족', c: 'var(--s-fam)', s: 'var(--s-fam-soft)' },
    store: { name: '내 가게', c: 'var(--s-store)', s: 'var(--s-store-soft)' }
  };
  /* 가계부 분류(가계부 앱 lib/book.ts 와 같은 값 — 저장 값이라 바꾸지 않음) */
  var EXP = [['food', '식비'], ['cafe', '카페·간식'], ['transport', '교통'], ['housing', '주거·관리'], ['living', '생활용품'], ['health', '의료·건강'], ['education', '교육'], ['leisure', '문화·여가'], ['beauty', '의류·미용'], ['event', '경조사'], ['pet', '반려동물'], ['bizexp', '사업 경비(가게 돈)'], ['etc', '기타']];
  var INC = [['salary', '급여'], ['side', '부수입'], ['biz', '사업소득'], ['allowance', '용돈'], ['finance', '이자·배당'], ['etc_in', '기타 수입']];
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
  var S = { sp: 'all', view: 'dash', giveType: '전체', plan: null, busy: false };
  var X = { assets: [], book: [], shared: [], house: { members: [], joined: [] }, env: [], proj: [], items: [], profiles: [], pid: null, cats: [], biz: [], bizMem: [], cal: [], err: {}, loaded: false };
  var C = { y: NOW.getFullYear(), m: NOW.getMonth(), sel: TODAY, on: { me: true, fam: true, store: true } };
  var LOOK = lsGet('semteo.look.v1', {}); ['me', 'fam', 'store'].forEach(function (k) { LOOK[k] = LOOK[k] || { icon: '', photo: '', color: '' }; });
  var PSPACE = lsGet('semteo.planSpace.v1', {});
  var AS = function () { return sb.schema('datasmith_asset'); };

  /* ---------- 불러오기 ---------- */
  async function loadBook() {
    var r = await AS().from('account_sync_state').select('entries').eq('user_id', UID).maybeSingle();
    if (r.error) throw r.error;
    var e = (r.data && r.data.entries) || {}, out = [], as = [];
    Object.keys(e).forEach(function (k) { var v = e[k]; if (!v || v.deleted || !v.value) return; if (k.indexOf('book/') === 0 && v.value.type === 'entry') out.push(v.value); else if (k.indexOf('assets/') === 0 && v.value.id) as.push(v.value); });
    X.book = out; X.assets = as;
  }
  async function loadShared() {
    var r = await AS().rpc('book_shared_snapshot'); if (r.error) throw r.error;
    X.shared = (r.data || []).map(function (x) { return { id: x.owner_id, email: x.owner_email || '', rows: (x.rows || []).filter(function (v) { return v && v.type === 'entry'; }) }; });
  }
  async function loadHouse() {
    var r = await AS().rpc('household_list'); if (r.error) throw r.error;
    var d = r.data || {}; X.house = { members: d.members || [], joined: d.joined || [] };
  }
  async function loadEnv() {
    var r = await sb.from('envelope_entries').select('*').order('event_date', { ascending: false }).limit(3000); if (r.error) throw r.error; X.env = r.data || [];
  }
  async function loadProj() {
    var r = await sb.from('ds_proj').select('*').neq('status', 'archived').order('created_at', { ascending: false }); if (r.error) throw r.error; X.proj = r.data || [];
    var ids = X.proj.map(function (p) { return p.id; });
    if (!ids.length) { X.items = []; return; }
    var i = await sb.from('ds_proj_items').select('*').in('proj_id', ids).order('sort').order('created_at'); if (i.error) throw i.error; X.items = i.data || [];
  }
  async function loadBiz() {
    var r = await sb.from('biz_profiles').select('id,name,user_id').order('created_at'); if (r.error) throw r.error; X.profiles = r.data || [];
    var saved = lsGet('semteo.pid', null);
    X.pid = (X.profiles.filter(function (p) { return p.id === saved; })[0] || X.profiles[0] || {}).id || null;
    if (!X.pid) { X.cats = []; X.biz = []; X.bizMem = []; return; }
    var res = await Promise.all([
      sb.from('biz_categories').select('id,kind,name,archived,sort').eq('profile_id', X.pid).order('sort'),
      sb.from('biz_entries').select('id,category_id,entry_date,amount,memo').eq('profile_id', X.pid).gte('entry_date', monthStart(YM, 5)).lte('entry_date', monthEnd(YM)).limit(5000),
      sb.from('biz_members').select('id,user_id,display_name,perms').eq('profile_id', X.pid)
    ]);
    if (res[0].error) throw res[0].error; if (res[1].error) throw res[1].error;
    X.cats = res[0].data || []; X.biz = res[1].data || []; X.bizMem = (res[2] && !res[2].error && res[2].data) || [];
  }
  async function loadCal() {
    var r = await sb.from('ds_calendar_items').select('id,day,at_time,title,kind,done').gte('day', monthStart(YM, 2)).lte('day', addDays(TODAY, 200)).limit(2000); if (r.error) throw r.error; X.cal = r.data || [];
  }
  var LOADERS = { book: loadBook, shared: loadShared, house: loadHouse, env: loadEnv, proj: loadProj, biz: loadBiz, cal: loadCal };
  async function load(names) {
    names = names || Object.keys(LOADERS);
    await Promise.all(names.map(function (n) { return LOADERS[n]().then(function () { delete X.err[n]; }, function (e) { X.err[n] = (e && e.message) || '불러오지 못했습니다'; }); }));
    X.loaded = true;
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
  /* 그 달 지출에 함께 넣는 고정비 — 올해의 달만, 시작일이 그 달보다 뒤인 항목과 끝난 항목은 빼고 */
  function fixedLines(ym) {
    ym = ym || YM; var y = +ym.slice(0, 4), m = +ym.slice(5, 7); if (y !== NOW.getFullYear()) return [];
    return X.assets.filter(function (a) { return isFixed(a) && held(a) && !(typeof a.purchaseDate === 'string' && a.purchaseDate.slice(0, 7) > ym); })
      .map(function (a) { return { a: a, name: a.name || '고정비', amount: fixedMonth(a, y, m), loan: a.category === 'loan' }; })
      .filter(function (l) { return l.amount > 0; }).sort(function (p, q) { return q.amount - p.amount; });
  }
  function fixedSum(ym) { return fixedLines(ym).reduce(function (s, l) { return s + l.amount; }, 0); }
  function holdings() {
    var r = { cash: 0, invest: 0, loans: 0, things: 0, thingsCost: 0, fixed: 0 };
    X.assets.forEach(function (a) {
      if (!held(a)) return;
      if (a.category === 'loan') { r.loans += Math.max(0, +(a.remainingPrincipal != null ? a.remainingPrincipal : a.purchasePrice) || 0); return; }
      if (a.category === 'fixedcost' || a.category === 'subscription') { r.fixed++; return; }
      if (a.category === 'cash') { r.cash += +a.purchasePrice || 0; return; }
      if (a.category === 'investment') { r.invest += +(a.marketValue != null ? a.marketValue : a.purchasePrice) || 0; return; }
      r.things++; r.thingsCost += (+a.purchasePrice || 0) * Math.max(1, +a.quantity || 1);
    });
    return r;
  }

  /* ---------- 계산 ---------- */
  var inYM = function (d, ym) { return d && d.slice(0, 7) === (ym || YM); };
  function myEntrySpend(ym) { return X.book.reduce(function (s, r) { return s + (r.kind === 'expense' && r.category !== 'bizexp' && inYM(r.date, ym) ? +r.amount : 0); }, 0); }
  function mySpend(ym) { return myEntrySpend(ym) + fixedSum(ym); }
  function myIncome(ym) { return X.book.reduce(function (s, r) { return s + (r.kind === 'income' && inYM(r.date, ym) ? +r.amount : 0); }, 0); }
  function sharedSpend(rows, ym) { return rows.reduce(function (s, r) { return s + (r.kind === 'expense' && r.category !== 'bizexp' && inYM(r.date, ym) ? +r.amount : 0); }, 0); }
  function othersSpend(ym) { return X.shared.reduce(function (s, o) { return s + sharedSpend(o.rows, ym); }, 0); }
  function hasFam() { return X.house.members.length + X.house.joined.length > 0 || X.shared.length > 0; }
  function famPeople() { var m = {}; X.house.members.forEach(function (p) { m[p.member_id] = p.email; }); X.house.joined.forEach(function (p) { m[p.owner_id] = p.email; }); return Object.keys(m).map(function (k) { return { id: k, email: m[k] || '' }; }); }
  var nameOfEmail = function (e) { return (e || '').split('@')[0] || '가족'; };
  function catKind(id) { for (var i = 0; i < X.cats.length; i++) if (X.cats[i].id === id) return X.cats[i].kind; return null; }
  function bizSum(ym, kinds) { return X.biz.reduce(function (s, e) { return s + (inYM(e.entry_date, ym) && kinds.indexOf(catKind(e.category_id)) >= 0 ? +e.amount : 0); }, 0); }
  function bizRev(ym) { return bizSum(ym, ['revenue']); }
  function bizCost(ym) { return bizSum(ym, ['cogs', 'expense']); }
  function drawTaken(ym) { return X.book.reduce(function (s, r) { return s + (r.link && X.pid && r.link.indexOf('biz:' + X.pid + ':' + (ym || YM)) === 0 ? +r.amount : 0); }, 0); }
  function planSpace(p) { if (PSPACE[p.id]) return PSPACE[p.id]; return p.user_id !== UID ? 'fam' : 'me'; }
  function planItems(id) { return X.items.filter(function (i) { return i.proj_id === id; }); }
  function planSpent(id) { return planItems(id).reduce(function (s, i) { return s + (i.type === 'cost' && i.paid ? +i.amount || 0 : 0); }, 0); }
  function plansOf(sp) { return X.proj.filter(function (p) { return p.status === 'on' && (sp === 'all' || planSpace(p) === sp); }); }
  function envSpace() { return hasFam() ? 'fam' : 'me'; }

  /* 캘린더 · 다가오는 일에 쓰는 일정(실제 기록에서 만듦) */
  function events() {
    var ev = [];
    var ym0 = monthStart(YM, 1); for (var mi = 0; mi < 8; mi++) { var dd0 = new Date(+ym0.slice(0, 4), +ym0.slice(5, 7) - 1 + mi, 1), last = new Date(dd0.getFullYear(), dd0.getMonth() + 1, 0).getDate(), ymx = dk(dd0).slice(0, 7);
      X.assets.forEach(function (a) { var bd = Math.round(+a.billingDay || 0); if (!isFixed(a) || !held(a) || bd < 1 || bd > 31) return; if (typeof a.purchaseDate === 'string' && a.purchaseDate.slice(0, 7) > ymx) return; var amt1 = fixedMonth(a, dd0.getFullYear(), dd0.getMonth() + 1); ev.push({ d: ymx + '-' + pad(Math.min(bd, last)), sp: 'me', t: (a.name || '고정비') + ' 결제', when: amt1 ? W(amt1) : '금액 미입력', k: a.category === 'loan' ? '대출' : '고정비' }); }); }
    X.cal.forEach(function (c) { if (c.kind === 'event' || c.kind === 'memo') ev.push({ d: c.day, sp: 'me', t: c.title || '(제목 없음)', when: c.at_time || '종일', k: '캘린더' }); });
    X.env.forEach(function (r) { if (!r.event_date || r.event_date < monthStart(YM, 2)) return; var g = gType(r); ev.push({ d: r.event_date, sp: envSpace(), t: r.person + ' · ' + eKindName(r), when: (DIRN[g] || DIRN['경조사'])[r.direction === 'in' ? 0 : 1] + ' ' + W(r.amount), k: '주고받은 돈', give: 1 }); });
    X.proj.forEach(function (p) { if (p.due_on && p.status === 'on') ev.push({ d: p.due_on, sp: planSpace(p), t: p.title, when: '목표일', k: '계획', plan: p.id }); });
    X.items.forEach(function (i) { if (!i.due_on || i.done) return; var p = X.proj.filter(function (x) { return x.id === i.proj_id; })[0]; if (!p) return; ev.push({ d: i.due_on, sp: planSpace(p), t: i.title, when: p.title, k: '할 일', plan: p.id }); });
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
      var base = LOOK[k].color;
      if (!base) { st.removeProperty('--s-' + k); st.removeProperty('--s-' + k + '-soft'); if (k === 'store') st.removeProperty('--s-store-2'); return; }
      var c = fit(base, dkm), r = hexRgb(c);
      st.setProperty('--s-' + k, c);
      st.setProperty('--s-' + k + '-soft', 'rgba(' + r.join(',') + ',' + (dkm ? 0.18 : 0.12) + ')');
      if (k === 'store') st.setProperty('--s-store-2', 'rgba(' + r.join(',') + ',' + (dkm ? 0.45 : 0.38) + ')');
    });
  }
  new MutationObserver(applyColors).observe(document.documentElement, { attributes: true, attributeFilter: ['data-ds-theme'] });
  function saveLook() { if (!lsSet('semteo.look.v1', LOOK)) toast('이 기기에 저장할 공간이 모자라 이번 화면에서만 바뀝니다'); }
  function avatar(k, size) {
    var L = LOOK[k], c = SP[k], r = Math.round(size * 0.28);
    if (L.photo) return '<span class="av" style="width:' + size + 'px;height:' + size + 'px;border-radius:' + r + 'px;background:center/cover no-repeat url(' + L.photo + ');flex:none" aria-hidden="true"></span>';
    var inner = L.icon ? '<svg width="' + Math.round(size * 0.52) + '" height="' + Math.round(size * 0.52) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + ICONS[L.icon] + '"/></svg>'
      : '<span style="font-size:' + Math.max(11, Math.round(size * 0.32)) + 'px">' + c.name.slice(-2) + '</span>';
    return '<span class="av" style="width:' + size + 'px;height:' + size + 'px;border-radius:' + r + 'px;background:' + c.s + ';color:' + c.c + ';display:flex;align-items:center;justify-content:center;font-weight:800;flex:none" aria-hidden="true">' + inner + '</span>';
  }
  function topMark() {
    var d = $('spDot');
    if (S.sp !== 'all' && (LOOK[S.sp].photo || LOOK[S.sp].icon)) { d.className = ''; d.style.cssText = 'display:flex'; d.innerHTML = avatar(S.sp, 26); }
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
  function setSpace(k) {
    S.sp = k; S.view = 'dash';
    $('spName').textContent = SP[k].name; topMark();
    document.documentElement.style.setProperty('--sp', k === 'all' ? 'var(--u-acc)' : SP[k].c);
    document.documentElement.style.setProperty('--sp-soft', k === 'all' ? 'var(--u-soft)' : SP[k].s);
    $('tabs').hidden = k === 'all'; tabOn('dash');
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
  function upcoming(filter) {
    var xs = events().filter(function (e) { return e.d >= TODAY && dayDiff(e.d) <= 30 && (!filter || e.sp === filter); }).sort(function (a, b) { return a.d < b.d ? -1 : 1; }).slice(0, 6);
    return '<div class="card"><div class="row"><b class="mid" style="font-size:15px">다가오는 일 · 30일</b>' + calHead() + '</div>'
      + (xs.length ? xs.map(function (u) { var dd = dayDiff(u.d), tag = dd === 0 ? '오늘' : 'D-' + dd;
        return '<div class="row"><span class="tag" style="min-width:46px;flex:none;text-align:center;color:' + SP[u.sp].c + ';background:' + SP[u.sp].s + '">' + tag + '</span><span style="flex:1;font-size:14.5px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(u.t) + '</span><span class="sub" style="font-weight:700;flex:none">' + esc(SP[u.sp].name + ' · ' + u.k) + '</span></div>'; }).join('')
        : '<span class="sub">앞으로 30일 안에 적어 둔 일정이 없습니다.</span>') + '</div>';
  }
  function entryRow(r, who) {
    var inc = r.kind === 'income';
    return '<div class="row" style="border-top:1px solid var(--u-hair);padding-top:9px"><span style="display:flex;flex-direction:column;min-width:0;flex:1"><b style="font-size:14.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(r.memo || CATN[r.category] || '기록') + '</b><span class="sub">' + dLabel(r.date) + ' · ' + esc(CATN[r.category] || r.category) + (who ? ' · ' + esc(who) : '') + '</span></span><b class="' + (inc ? 'pos' : '') + '" style="font-size:15px;flex:none">' + (inc ? '+' : '') + W(r.amount) + '</b></div>';
  }
  function planTile(p) {
    var sp = planSpent(p.id), its = planItems(p.id).filter(function (i) { return i.type === 'task'; }), dn = its.filter(function (i) { return i.done; }).length, dd = p.due_on ? dayDiff(p.due_on) : null;
    var pc = p.budget ? PCT(sp, +p.budget) : PCT(dn, its.length);
    return '<button type="button" class="tile" data-plan="' + p.id + '">' + ring(pc, 48, 'var(--s-plan)', p.budget ? '예산 ' + pc + '퍼센트 사용' : '할 일 ' + pc + '퍼센트') + '<span style="display:flex;flex-direction:column;min-width:0"><b style="font-size:14.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(p.title) + '</b><span class="sub">' + (dd != null ? (dd >= 0 ? 'D-' + dd : '지남') + ' · ' : '') + (p.budget ? '예산 ' + pc + '%' : '할 일 ' + dn + '/' + its.length) + '</span></span></button>';
  }
  function plansBlock(sp) {
    var ps = plansOf(sp);
    return '<div class="row" style="margin-top:2px"><b style="font-size:15px">계획</b><button type="button" class="lnk" data-newplan="1">새 계획</button></div>'
      + (ps.length ? '<div class="grid2">' + ps.slice(0, 6).map(planTile).join('') + '</div>' : '<span class="sub">이 공간의 계획이 없습니다. 「새 계획」으로 만들 수 있습니다.</span>');
  }
  function giveTile() {
    var n = X.env.filter(function (r) { return r.event_date >= TODAY; }).length, b = giveBalance();
    return '<button type="button" class="tile" data-give="1"><span class="ic" style="background:var(--s-give-soft);color:var(--s-give)">' + X.env.length + '건</span><span style="display:flex;flex-direction:column"><b style="font-size:14.5px">주고받은 돈</b><span class="sub">' + (b.owe ? '갚을 돈 ' + W(b.owe) : b.get ? '받을 돈 ' + W(b.get) : n ? '다가오는 일 ' + n + '건' : '경조사 · 빌린 돈 등') + '</span></span></button>';
  }

  /* ---------- 화면 ---------- */
  function vAll() {
    var me = mySpend(), fo = othersSpend(), st = bizCost(), tot = me + fo + st;
    var rows = [['me', me, '내 가계부 ' + X.book.filter(function (r) { return inYM(r.date); }).length + '줄' + (fixedSum() ? ' · 고정비 ' + W(fixedSum()) + ' 포함' : '')], ['fam', fo, hasFam() ? '가족이 보여 준 가계부 · ' + X.shared.length + '명 (내 지출은 「나」에)' : '함께 쓰는 가족이 아직 없습니다'], ['store', st, X.pid ? '매출 ' + W(bizRev()) + ' · 가게 비용' : '연결된 사업장이 없습니다']];
    var mx = Math.max(me, fo, st, 1);
    return '<div class="card" style="flex-direction:row;align-items:center;gap:16px">' + donut([['나', me, 'var(--s-me)'], ['우리 가족', fo, 'var(--s-fam)'], ['내 가게', st, 'var(--s-store)']])
      + '<div style="display:flex;flex-direction:column;gap:4px;min-width:0"><span class="k">' + mLabel(YM) + ' 전체 지출</span><b class="big" style="font-size:27px">' + W(tot) + '</b><span class="sub">세 공간을 겹치지 않게 합쳤습니다</span></div></div>'
      + rows.map(function (r, i) { var c = SP[r[0]];
        return '<button type="button" class="card link" data-go="' + r[0] + '"><div class="row"><span class="mid" style="display:flex;align-items:center;gap:8px">' + avatar(r[0], 24) + c.name + '</span><b class="mid">' + W(r[1]) + '</b></div>'
          + '<div class="bar"><i style="width:' + PCT(r[1], mx) + '%;background:' + c.c + ';animation-delay:' + (i * 0.1) + 's"></i></div><span class="sub">' + esc(r[2]) + '</span></button>'; }).join('')
      + upcoming() + errNote(['book', 'shared', 'biz', 'env', 'proj', 'cal']);
  }
  function vMe() {
    var sp = mySpend(), inc = myIncome(), by = {};
    X.book.forEach(function (r) { if (r.kind === 'expense' && r.category !== 'bizexp' && inYM(r.date)) by[r.category] = (by[r.category] || 0) + +r.amount; });
    var fx = fixedLines(), fxs = fx.reduce(function (s, l) { return s + l.amount; }, 0); if (fxs) by.fixed = fxs;
    var ks = Object.keys(by).sort(function (a, b) { return by[b] - by[a]; }), parts = ks.slice(0, 4).map(function (k, i) { return [CATN[k] || k, by[k], CATC[i]]; });
    var rest = ks.slice(4).reduce(function (s, k) { return s + by[k]; }, 0); if (rest) parts.push(['그 밖', rest, CATC[4]]);
    var recent = X.book.slice().sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : (a.createdAt < b.createdAt ? 1 : -1); }).slice(0, 5);
    return '<div class="card"><div class="row"><span class="k">' + mLabel(YM) + ' 내 지출</span><span class="chip" style="background:var(--u-hair);color:var(--u-ink2)">나만 봅니다</span></div><b class="big">' + W(sp) + '</b>'
      + (sp ? stack(parts, sp) + legend(parts) : '<span class="sub">이번 달 적은 지출이 없습니다. 아래 ＋ 적기로 적을 수 있습니다.</span>')
      + '<div class="row" style="font-size:14px"><span>수입 <b class="pos">' + W(inc) + '</b></span><a class="lnk" href="/asset/book/" style="text-decoration:none">가계부 열기 ›</a></div></div>'
      + fixedCard(fx, fxs) + assetCard()
      + (recent.length ? '<div class="card" style="gap:4px"><b style="font-size:15px">최근 기록</b>' + recent.map(function (r) { return entryRow(r); }).join('') + '</div>' : '')
      + plansBlock('me') + '<div class="grid2">' + giveTile() + '</div>' + upcoming('me') + errNote(['book', 'proj']);
  }
  function fixedCard(fx, total) {
    var cnt = X.assets.filter(function (a) { return isFixed(a) && held(a); }).length;
    if (!cnt) return '<div class="card"><div class="row"><b style="font-size:15px">고정비</b><a class="lnk" href="/asset/assets/" style="text-decoration:none">적으러 가기 ›</a></div><span class="sub">통신비 · 관리비 · 구독 · 대출처럼 매달 나가는 돈을 자산 화면에 적으면, 이번 달 지출에 함께 들어갑니다.</span></div>';
    return '<div class="card" style="gap:6px"><div class="row"><b style="font-size:15px">' + mLabel(YM) + ' 고정비</b><b>' + W(total) + '</b></div>'
      + (fx.length ? fx.slice(0, 6).map(function (l) { return '<div class="row" style="border-top:1px solid var(--u-hair);padding-top:8px"><span style="display:flex;flex-direction:column;min-width:0;flex:1"><b style="font-size:14.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(l.name) + '</b><span class="sub">' + (l.loan ? '대출 · 매달 갚는 돈' : (l.a.billingDay ? '매달 ' + l.a.billingDay + '일' : '고정비')) + '</span></span><b style="font-size:14.5px;flex:none">' + W(l.amount) + '</b></div>'; }).join('') + (fx.length > 6 ? '<span class="sub">외 ' + (fx.length - 6) + '개</span>' : '') : '<span class="sub">이번 달에 금액이 적힌 고정비가 없습니다.</span>')
      + '<div class="row"><span class="sub">위 지출 합계에 들어 있습니다</span><a class="lnk" href="/asset/assets/" style="text-decoration:none">자산 화면 ›</a></div></div>';
  }
  function assetCard() {
    var h = holdings(), rows = [['현금 · 예금', h.cash, 'var(--u-ok)'], ['투자', h.invest, 'var(--s-plan)'], ['물건 ' + h.things + '개 · 산 값', h.thingsCost, 'var(--s-me)']].filter(function (r) { return r[1] > 0; });
    if (!X.assets.length) return '<div class="card"><div class="row"><b style="font-size:15px">내 자산</b><a class="lnk" href="/asset/" style="text-decoration:none">적으러 가기 ›</a></div><span class="sub">가진 물건 · 통장 · 투자 · 대출을 자산 화면에 적으면 여기에 모입니다.</span></div>';
    var tot = rows.reduce(function (s, r) { return s + r[1]; }, 0);
    return '<div class="card" style="gap:8px"><div class="row"><b style="font-size:15px">내 자산</b><a class="lnk" href="/asset/" style="text-decoration:none">자산 화면 ›</a></div>'
      + (rows.length ? stack(rows, tot) + legend(rows) : '<span class="sub">금액이 적힌 자산이 없습니다.</span>')
      + (h.loans ? '<div class="row" style="font-size:14px"><span>갚을 대출</span><b class="neg">' + W(h.loans) + '</b></div>' : '')
      + '<span class="sub">물건은 산 값 기준입니다. 지금 값(감가)과 순자산은 자산 화면에서 봅니다.</span></div>';
  }
  function vFam() {
    if (!hasFam()) return empty('함께 쓰는 가족이 아직 없습니다', '가계부의 「함께 쓰기」로 가족을 초대하고, 가족이 「가계부 함께 보기」를 켜면 여기에 가족 지출이 모입니다.', '<a class="btn" href="/asset/settings/" style="text-decoration:none;margin-top:6px">가족 초대하러 가기</a>')
      + plansBlock('fam') + '<div class="grid2">' + giveTile() + '</div>' + upcoming('fam') + errNote(['house', 'shared']);
    var me = mySpend(), parts = [['나', me, 'var(--s-me)']].concat(X.shared.map(function (o, i) { return [nameOfEmail(o.email), sharedSpend(o.rows), ['var(--s-fam)', 'var(--s-give)', 'var(--s-plan)', 'var(--u-mid2)'][i % 4]]; }));
    var tot = parts.reduce(function (s, p) { return s + p[1]; }, 0), recent = [];
    X.shared.forEach(function (o) { o.rows.forEach(function (r) { if (inYM(r.date)) recent.push([r, nameOfEmail(o.email)]); }); });
    recent.sort(function (a, b) { return a[0].date < b[0].date ? 1 : -1; });
    var people = famPeople();
    return '<div class="card"><div class="row"><span class="k">' + mLabel(YM) + ' 가족 지출</span><span class="sub">' + (people.length + 1) + '명</span></div><b class="big">' + W(tot) + '</b>' + stack(parts, tot) + legend(parts)
      + (X.shared.length ? '' : '<span class="sub">가족이 아직 「가계부 함께 보기」를 켜지 않아 내 지출만 보입니다.</span>') + '</div>'
      + (recent.length ? '<div class="card" style="gap:4px"><b style="font-size:15px">가족이 최근 적은 기록 <span class="sub">(보기만)</span></b>' + recent.slice(0, 5).map(function (x) { return entryRow(x[0], x[1]); }).join('') + '</div>' : '')
      + plansBlock('fam') + '<div class="grid2">' + giveTile() + '</div>' + upcoming('fam') + errNote(['house', 'shared', 'env', 'proj']);
  }
  function weeks(ym) {
    var out = [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0]];
    X.biz.forEach(function (e) { if (!inYM(e.entry_date, ym)) return; var w = Math.min(4, Math.floor((+e.entry_date.slice(8, 10) - 1) / 7)), k = catKind(e.category_id); if (k === 'revenue') out[w][0] += +e.amount; else if (k) out[w][1] += +e.amount; });
    if (!out[4][0] && !out[4][1]) out.pop();
    return out;
  }
  function vStore() {
    if (X.err.biz && !X.profiles.length) return errNote(['biz']);
    if (!X.pid) return empty('연결된 사업장이 없습니다', '매출·손익에서 사업장을 만들면 여기에 매출과 비용이 보입니다.', '<a class="btn" href="/business/" style="text-decoration:none;margin-top:6px">매출·손익 열기</a>') + plansBlock('store');
    var rv = bizRev(), cs = bizCost(), wk = weeks(YM), mx = Math.max.apply(null, wk.map(function (w) { return Math.max(w[0], w[1]); }).concat([1]));
    var bars = wk.map(function (w) { return '<div style="display:flex;gap:4px;align-items:flex-end;justify-content:center;height:100%"><span style="width:14px;height:' + PCT(w[0], mx) + '%;background:var(--s-store);border-radius:4px 4px 0 0"></span><span style="width:14px;height:' + PCT(w[1], mx) + '%;background:var(--s-store-2);border-radius:4px 4px 0 0"></span></div>'; }).join('');
    var prof = X.profiles.filter(function (p) { return p.id === X.pid; })[0] || {}, taken = drawTaken();
    return '<div class="card"><div class="row"><b style="font-size:15px">' + esc(prof.name || '내 가게') + '</b><span class="sub">' + mLabel(YM) + '</span></div><div class="grid2" style="grid-template-columns:repeat(3,minmax(0,1fr))"><span style="display:flex;flex-direction:column"><span class="sub">매출</span><b class="mid">' + W(rv) + '</b></span><span style="display:flex;flex-direction:column"><span class="sub">비용</span><b class="mid">' + W(cs) + '</b></span><span style="display:flex;flex-direction:column"><span class="sub">남은 돈</span><b class="mid" style="color:' + (rv - cs < 0 ? 'var(--u-err)' : 'var(--s-store)') + '">' + W(rv - cs) + '</b></span></div>'
      + '<div role="img" aria-label="주별 매출과 비용" style="display:grid;grid-template-columns:repeat(' + wk.length + ',minmax(0,1fr));gap:10px;align-items:end;height:110px;border-bottom:1px solid var(--u-hair);padding:0 6px">' + bars + '</div>'
      + '<div style="display:grid;grid-template-columns:repeat(' + wk.length + ',minmax(0,1fr));font-size:12px;color:var(--u-ink2);text-align:center">' + wk.map(function (w, i) { return '<span>' + (i + 1) + '주</span>'; }).join('') + '</div>'
      + '<div class="legend" style="grid-template-columns:auto auto;justify-content:start;gap:4px 14px"><span><b style="background:var(--s-store)"></b>매출</span><span><b style="background:var(--s-store-2)"></b>비용</span></div>'
      + '<span class="sub">영업이익 · 세금 계산은 매출·손익 화면에서 봅니다.</span></div>'
      + '<div class="card" style="border:2px solid var(--s-fam)"><b class="mid">생활비로 가져간 돈</b><div class="row"><span>이번 달 가계부에 옮겨 적은 돈</span><b>' + W(taken) + '</b></div>'
      + '<span class="sub">가게 비용으로 세지 않고, 내 가계부 수입으로 한 번만 남깁니다. 옮겨 적기는 매출·손익 화면에서 합니다.</span><a class="btn" href="/business/" style="text-decoration:none;background:var(--s-fam);color:var(--u-on)">매출·손익 열기</a></div>'
      + plansBlock('store') + upcoming('store') + errNote(['biz']);
  }
  function giveBalance() {
    var per = {}, owe = 0, get = 0;
    X.env.forEach(function (r) { var g = gType(r); if (['빌린 돈', '빌려준 돈', '대신 낸 돈'].indexOf(g) < 0) return; var k = g + '|' + r.person; per[k] = per[k] || { g: g, p: r.person, inn: 0, out: 0 }; per[k][r.direction === 'in' ? 'inn' : 'out'] += +r.amount; });
    var list = Object.keys(per).map(function (k) { var x = per[k]; x.left = x.g === '빌린 돈' ? x.inn - x.out : x.out - x.inn; if (x.left > 0) { if (x.g === '빌린 돈') owe += x.left; else get += x.left; } return x; });
    return { list: list, owe: owe, get: get };
  }
  function vGive() {
    var types = ['전체'].concat(GTYPES), b = giveBalance();
    var rows = X.env.filter(function (r) { return S.giveType === '전체' || gType(r) === S.giveType; }).slice(0, 60);
    var loans = b.list.filter(function (x) { return x.left > 0 && (S.giveType === '전체' || S.giveType === x.g); });
    return head('주고받은 돈', '<button type="button" class="lnk" data-addgive="1">+ 적기</button>')
      + '<div class="chips">' + types.map(function (t) { return '<button type="button" data-gt="' + t + '"' + (t === S.giveType ? ' class="on"' : '') + '>' + t + '</button>'; }).join('') + '</div>'
      + '<div class="grid2"><div class="card" style="gap:2px"><span class="sub">받을 돈</span><b class="mid pos" style="font-size:21px">' + W(b.get) + '</b><span class="sub">빌려준 돈 · 대신 낸 돈</span></div><div class="card" style="gap:2px"><span class="sub">갚을 돈</span><b class="mid neg" style="font-size:21px">' + W(b.owe) + '</b><span class="sub">빌린 돈</span></div></div>'
      + loans.map(function (x) { var whole = x.g === '빌린 돈' ? x.inn : x.out, done = whole - x.left, p = PCT(done, whole);
        return '<div class="card hl"><div class="row" style="justify-content:flex-start"><span class="tag" style="color:' + GCOL[x.g] + ';background:var(--u-soft)">' + x.g + '</span><b class="mid">' + esc(x.p) + '</b></div>'
          + '<div class="row" style="font-size:14px"><span>' + (x.g === '빌린 돈' ? '빌린 돈' : '준 돈') + ' <b>' + W(whole) + '</b></span><span>' + (x.g === '빌린 돈' ? '갚은 돈' : '돌려받은 돈') + ' <b>' + W(done) + '</b></span></div>'
          + '<div class="bar" style="height:12px" role="img" aria-label="' + p + '퍼센트 정리됨"><i style="width:' + p + '%;background:var(--u-ink)"></i></div>'
          + '<div class="row" style="font-size:13.5px"><span>남은 돈 <b class="' + (x.g === '빌린 돈' ? 'neg' : 'pos') + '">' + W(x.left) + '</b></span><button type="button" class="lnk" data-addgive="' + esc(x.g) + '" data-person="' + esc(x.p) + '" data-setdir="' + (x.g === '빌린 돈' ? 'out' : 'in') + '">' + (x.g === '빌린 돈' ? '갚은 돈 적기' : '받은 돈 적기') + '</button></div></div>'; }).join('')
      + (rows.length ? '<div class="card" style="gap:4px"><b style="font-size:15px">기록</b>' + rows.map(function (r) { var g = gType(r), dn = (DIRN[g] || DIRN['경조사'])[r.direction === 'in' ? 0 : 1];
        return '<div class="row" style="border-top:1px solid var(--u-hair);padding-top:9px;gap:10px"><span class="tag" style="color:' + GCOL[g] + ';background:var(--u-soft);flex:none">' + esc(g === '경조사' ? eKindName(r) : g) + '</span><span style="flex:1;display:flex;flex-direction:column;min-width:0"><b style="font-size:14.5px">' + esc(r.person) + '</b><span class="sub">' + esc(r.event_date) + ' · ' + dn + '</span></span><b class="' + (r.direction === 'in' ? 'pos' : '') + '" style="flex:none">' + (r.direction === 'in' ? '+' : '−') + W(r.amount) + '</b></div>'; }).join('') + '</div>'
        : empty('이 종류의 기록이 없습니다', '오른쪽 위 「+ 적기」로 적을 수 있습니다.'))
      + '<div class="note"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex:none;margin-top:1px"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg><span>경조사 장부와 같은 기록입니다. 빌린 돈 · 용돈 같은 종류는 경조사 장부에서 「기타」로 보입니다. 빌린 돈 기록은 참고용이며 법적 증빙이 아닙니다.</span></div>'
      + '<a class="lnk" href="/envelope/" style="align-self:center;text-decoration:none">경조사 장부 열기 ›</a>' + errNote(['env']);
  }
  function vPlan() {
    var p = X.proj.filter(function (x) { return x.id === S.plan; })[0];
    if (!p) return head('계획') + empty('계획을 찾지 못했습니다', '');
    var its = planItems(p.id), tasks = its.filter(function (i) { return i.type === 'task'; }), costs = its.filter(function (i) { return i.type === 'cost'; });
    var dn = tasks.filter(function (i) { return i.done; }).length, spent = planSpent(p.id), sp = planSpace(p), dd = p.due_on ? dayDiff(p.due_on) : null;
    var parts = costs.filter(function (c) { return c.paid && +c.amount; }).slice(0, 5).map(function (c, i) { return [c.title, +c.amount, ['var(--s-plan)', 'var(--s-plan-2)', 'var(--s-give)', 'var(--s-me)', 'var(--u-mid2)'][i]]; });
    return head(p.title)
      + '<div class="card" style="flex-direction:row;align-items:center;gap:16px">' + ring(PCT(dn, tasks.length), 96, 'var(--s-plan)', '할 일 ' + tasks.length + '개 중 ' + dn + '개 끝남', dn + '/' + tasks.length, '할 일')
      + '<div style="display:flex;flex-direction:column;gap:6px;min-width:0">' + (dd != null ? '<span class="chip" style="align-self:flex-start;color:var(--s-plan);background:var(--s-plan-soft)">' + (dd >= 0 ? 'D-' + dd : '목표일 지남') + ' · ' + esc(p.due_on) + '</span>' : '') + '<span class="sub">어느 공간의 계획입니까?</span><span class="seg3">' + ['me', 'fam', 'store'].map(function (k) { return '<button type="button" data-pspace="' + k + '"' + (sp === k ? ' class="on"' : '') + ' style="--c:' + SP[k].c + ';--cs:' + SP[k].s + '">' + SP[k].name + '</button>'; }).join('') + '</span></div></div>'
      + '<div class="card"><div class="row"><b style="font-size:15px">' + (p.budget ? '예산' : '쓴 돈') + '</b><span style="font-size:14px"><b>' + W(spent) + '</b>' + (p.budget ? ' / ' + W(p.budget) : '') + '</span></div>' + (parts.length ? stack(parts, Math.max(+p.budget || 0, spent)) + legend(parts) : '<span class="sub">아직 쓴 돈이 없습니다.</span>') + '</div>'
      + (tasks.length ? '<div class="list">' + tasks.map(function (x) {
        return '<button type="button" class="li" data-task="' + x.id + '" aria-pressed="' + !!x.done + '" style="border:0;background:none;width:100%;text-align:left;cursor:pointer;color:inherit;font:inherit"><span style="width:22px;height:22px;border-radius:50%;flex:none;' + (x.done ? 'background:var(--s-plan);display:flex;align-items:center;justify-content:center' : 'border:2px solid var(--u-hair2)') + '">' + (x.done ? '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>' : '') + '</span>'
          + '<span class="t"><span style="font-size:15.5px' + (x.done ? ';text-decoration:line-through;color:var(--u-mid)' : '') + '">' + esc(x.title) + '</span>' + (x.amount ? '<span class="sub" style="font-weight:700">' + W(x.amount) + '</span>' : '') + '</span>' + (x.due_on ? '<span class="chip" style="background:var(--u-hair);color:var(--u-ink2)">' + dLabel(x.due_on) + '</span>' : '') + '</button>';
      }).join('') + '</div>' : '<span class="sub">할 일이 없습니다. 계획서에서 더할 수 있습니다.</span>')
      + '<button type="button" class="btn" style="background:var(--s-plan);color:var(--u-on)" data-plancost="' + p.id + '">쓴 돈 적기</button>'
      + '<a class="lnk" href="/project/" style="align-self:center;text-decoration:none">계획서에서 할 일 더하기 · 고치기 ›</a>'
      + (p.user_id === UID ? '' : '<span class="sub" style="text-align:center">함께 쓰는 계획입니다. 할 일 체크는 계획서의 권한을 따릅니다.</span>');
  }
  function vCal() {
    var first = new Date(C.y, C.m, 1), days = new Date(C.y, C.m + 1, 0).getDate(), pd = first.getDay(), ev = events().filter(function (e) { return C.on[e.sp]; });
    var key = function (d) { return C.y + '-' + pad(C.m + 1) + '-' + pad(d); }, cells = '';
    for (var i = 0; i < pd; i++) cells += '<span></span>';
    for (var d = 1; d <= days; d++) {
      var k = key(d), dow = (pd + d - 1) % 7, evs = ev.filter(function (e) { return e.d === k; }), sps = {};
      evs.forEach(function (e) { sps[e.sp] = 1; });
      cells += '<button type="button" class="cd' + (k === C.sel ? ' sel' : k === TODAY ? ' today' : '') + (dow === 0 ? ' sun' : dow === 6 ? ' sat' : '') + '" data-day="' + k + '" aria-label="' + (C.m + 1) + '월 ' + d + '일' + (evs.length ? ', 일정 ' + evs.length + '건' : '') + '"><span class="n">' + d + '</span><span class="ds">' + Object.keys(sps).map(function (s) { return '<i style="background:' + SP[s].c + '"></i>'; }).join('') + '</span></button>';
    }
    var chips = ['me', 'fam', 'store'].map(function (k) {
      return '<button type="button" class="cchip' + (C.on[k] ? ' on' : '') + '" data-con="' + k + '" aria-pressed="' + C.on[k] + '" style="--c:' + SP[k].c + ';--cs:' + SP[k].s + '">' + (C.on[k] ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>' : '<i class="dot" style="background:' + SP[k].c + '"></i>') + SP[k].name + '</button>';
    }).join('');
    var sd = new Date(C.sel + 'T12:00:00'), list = ev.filter(function (e) { return e.d === C.sel; }), mo = key(1).slice(0, 7), cnt = ev.filter(function (e) { return e.d.slice(0, 7) === mo; }).length;
    return head('캘린더', '<button type="button" class="x" data-mon="-1" aria-label="지난달" style="font-size:22px">‹</button><b style="font-size:16px;min-width:96px;text-align:center">' + C.y + '년 ' + (C.m + 1) + '월</b><button type="button" class="x" data-mon="1" aria-label="다음 달" style="font-size:22px">›</button>')
      + '<div class="cchips">' + chips + '</div>'
      + '<div class="card" style="padding:12px 10px 8px;gap:6px"><div class="cw"><span class="sun">일</span><span>월</span><span>화</span><span>수</span><span>목</span><span>금</span><span class="sat">토</span></div><div class="cg">' + cells + '</div><span class="sub" style="text-align:center">이번 달 골라 본 일정 ' + cnt + '건</span></div>'
      + '<div class="card"><div class="row"><b style="font-size:16px">' + (sd.getMonth() + 1) + '월 ' + sd.getDate() + '일 ' + '일월화수목금토'.charAt(sd.getDay()) + '요일</b><span class="sub">' + list.length + '건</span></div>'
      + (list.length ? list.map(function (e) { var c = SP[e.sp];
        return '<div class="row" style="border-top:1px solid var(--u-hair);padding-top:10px;gap:12px"><span style="width:4px;align-self:stretch;border-radius:4px;background:' + c.c + '"></span><span style="flex:1;display:flex;flex-direction:column;gap:2px;min-width:0"><b style="font-size:15px">' + esc(e.t) + '</b><span class="sub">' + esc(e.when) + ' · <b style="color:' + c.c + '">' + esc(c.name + ' · ' + e.k) + '</b></span></span>'
          + (e.plan ? '<button type="button" class="tag" data-plan="' + e.plan + '" style="border:0;cursor:pointer;min-height:36px;padding:0 12px;color:' + c.c + ';background:' + c.s + '">열기</button>' : e.give ? '<button type="button" class="tag" data-give="1" style="border:0;cursor:pointer;min-height:36px;padding:0 12px;color:' + c.c + ';background:' + c.s + '">열기</button>' : '') + '</div>'; }).join('')
        : '<span class="sub">고른 공간에는 이날 일정이 없습니다.</span>') + '</div>'
      + '<div class="note"><span>캘린더 · 경조사 장부 · 계획서에 적은 날짜를 모아 보여 줍니다. 일정은 <a href="/calendar.html">캘린더</a>에서 더합니다.</span></div>' + errNote(['cal', 'env', 'proj']);
  }
  function memAv(t) { return '<span style="width:38px;height:38px;border-radius:50%;background:var(--sp-soft);color:var(--sp);font-weight:800;display:flex;align-items:center;justify-content:center;flex:none">' + esc(t) + '</span>'; }
  function vSet() {
    var k = S.sp, c = SP[k], L = LOOK[k];
    var icons = Object.keys(ICONS).map(function (n) { return '<button type="button" class="ib' + (!L.photo && L.icon === n ? ' on' : '') + '" data-icon="' + n + '" aria-label="그림 ' + ICON_NAME[n] + '"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + ICONS[n] + '"/></svg></button>'; }).join('')
      + '<button type="button" class="ib' + (!L.photo && !L.icon ? ' on' : '') + '" data-icon="" aria-label="글자로"><b style="font-size:14px">' + c.name.slice(-2) + '</b></button>';
    var cur = (L.color || '').toLowerCase(), inSw = SWATCH.some(function (h) { return h.toLowerCase() === cur; });
    var sw = SWATCH.map(function (h) { var on = cur === h.toLowerCase(); return '<button type="button" class="sw' + (on ? ' on' : '') + '" data-color="' + h + '" style="background:' + h + '" aria-label="색 ' + h + '" aria-pressed="' + on + '">' + (on ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>' : '') + '</button>'; }).join('')
      + '<label class="sw pick' + (cur && !inSw ? ' on' : '') + '" aria-label="색 직접 고르기"><input type="color" id="colorIn" value="' + (L.color || '#2b4c7e') + '"><span>+</span></label>';
    var mem;
    if (k === 'me') mem = '<div class="card"><b style="font-size:16px">함께 쓰는 사람</b><span class="sub">「나」는 나만 쓰는 공간이라 다른 사람이 볼 수 없습니다.</span></div>';
    else if (k === 'fam') {
      var ppl = famPeople(), shares = {}; X.shared.forEach(function (o) { shares[o.id] = 1; });
      mem = '<div class="card" style="gap:0"><div class="row" style="padding-bottom:8px"><b style="font-size:16px">함께 쓰는 사람</b><a class="lnk" href="/asset/settings/" style="text-decoration:none;min-height:36px;padding:4px">초대 · 권한 ›</a></div>'
        + '<div class="row" style="border-top:1px solid var(--u-hair);padding:10px 0;gap:12px">' + memAv(initial()) + '<span style="flex:1;display:flex;flex-direction:column;min-width:0"><b>' + esc(ME.name || '나') + '</b><span class="sub" style="overflow-wrap:anywhere">' + esc(ME.email) + '</span></span><span class="chip" style="color:var(--s-fam);background:var(--s-fam-soft)">나</span></div>'
        + (ppl.length ? ppl.map(function (p) { return '<div class="row" style="border-top:1px solid var(--u-hair);padding:10px 0;gap:12px">' + memAv(nameOfEmail(p.email).charAt(0).toUpperCase()) + '<span style="flex:1;display:flex;flex-direction:column;min-width:0"><b>' + esc(nameOfEmail(p.email)) + '</b><span class="sub" style="overflow-wrap:anywhere">' + esc(p.email) + '</span></span><span class="chip" style="background:var(--u-hair);color:var(--u-ink2)">' + (shares[p.id] ? '가계부 보여 줌' : '연결됨') + '</span></div>'; }).join('') : '<span class="sub" style="padding:8px 0">아직 함께 쓰는 가족이 없습니다.</span>')
        + '<span class="sub" style="padding-top:8px;border-top:1px solid var(--u-hair)">가계부는 각자 「함께 보기」를 켠 사람만 보이고, 남의 가계부는 보기만 합니다.</span></div>';
    } else {
      mem = '<div class="card" style="gap:0"><div class="row" style="padding-bottom:8px"><b style="font-size:16px">함께 쓰는 사람</b><a class="lnk" href="/business/" style="text-decoration:none;min-height:36px;padding:4px">초대 · 권한 ›</a></div>'
        + (X.profiles.length > 1 ? '<div class="fld" style="padding-bottom:10px"><label for="pidSel">사업장</label><select id="pidSel" class="sel">' + X.profiles.map(function (p) { return '<option value="' + p.id + '"' + (p.id === X.pid ? ' selected' : '') + '>' + esc(p.name) + '</option>'; }).join('') + '</select></div>' : '')
        + (X.bizMem.length ? X.bizMem.map(function (m) { var pm = m.perms || {}, n = Object.keys(pm).filter(function (x) { return pm[x]; }).length; return '<div class="row" style="border-top:1px solid var(--u-hair);padding:10px 0;gap:12px">' + memAv((m.display_name || '멤').charAt(0)) + '<b style="flex:1">' + esc(m.display_name || '멤버') + (m.user_id === UID && m.display_name !== '나' ? ' (나)' : '') + '</b><span class="chip" style="background:var(--u-hair);color:var(--u-ink2)">' + (n ? '메뉴 ' + n + '개 권한' : '보기만') + '</span></div>'; }).join('') : '<span class="sub" style="padding:8px 0">' + (X.pid ? '나 혼자 쓰는 사업장입니다.' : '연결된 사업장이 없습니다.') + '</span>')
        + '<span class="sub" style="padding-top:8px;border-top:1px solid var(--u-hair)">직원마다 볼 수 있는 메뉴를 매출·손익에서 정합니다.</span></div>';
    }
    return '<div class="card" style="gap:12px"><div class="row" style="justify-content:flex-start;gap:14px">' + avatar(k, 72)
      + '<span style="display:flex;flex-direction:column;gap:8px"><b style="font-size:16px">' + c.name + ' 공간 그림</b><span style="display:flex;gap:6px;flex-wrap:wrap"><label class="pill">사진 고르기<input type="file" id="photoIn" accept="image/*" hidden></label>' + (L.photo ? '<button type="button" class="pill" data-nophoto="1">사진 빼기</button>' : '') + '</span></span></div>'
      + '<div style="display:flex;gap:8px;flex-wrap:wrap">' + icons + '</div><span class="sub">공간 그림과 색은 이 기기에만 저장되고, 서버로 보내지 않습니다.</span></div>'
      + '<div class="card" style="gap:12px"><div class="row"><b style="font-size:16px">공간 색</b><span class="sub">막대 · 단추 · 캘린더 점</span></div><div style="display:flex;flex-wrap:wrap;gap:10px">' + sw + '</div>'
      + (L.color ? '<button type="button" class="lnk" data-color="" style="align-self:flex-start;min-height:36px;padding:4px 0">처음 색으로</button>' : '') + '</div>' + mem;
  }
  function vManage() {
    var L = [['/asset/book/', '가계부', '수입 · 지출 · 예산', 'var(--s-me)'], ['/envelope/', '경조사 장부', '주고받은 돈 · 사람별 정리', 'var(--s-give)'], ['/project/', '계획서', '할 일 · 예산 · 함께 쓰기', 'var(--s-plan)'], ['/business/', '매출 · 손익', '매출 · 비용 · 직원 권한', 'var(--s-store)'], ['/calendar.html', '캘린더', '일정 더하기', 'var(--u-ink2)']];
    return '<div class="card" style="gap:0"><b style="font-size:16px;padding-bottom:8px">원래 화면에서 자세히</b>' + L.map(function (x) { return '<a class="ac-row" href="' + x[0] + '"><i class="dot" style="background:' + x[3] + '"></i><span style="flex:1;display:flex;flex-direction:column"><b>' + x[1] + '</b><span class="sub">' + x[2] + '</span></span><span aria-hidden="true">›</span></a>'; }).join('') + '</div>'
      + '<span class="sub" style="text-align:center">셈터에서 적은 기록은 위 화면에도 그대로 보입니다.</span>';
  }
  function vReport() {
    var ms = []; for (var i = 5; i >= 0; i--) ms.push(monthStart(YM, i).slice(0, 7));
    var val1 = function (ym) { return S.sp === 'me' ? mySpend(ym) : S.sp === 'fam' ? mySpend(ym) + othersSpend(ym) : bizCost(ym); };
    var val2 = function (ym) { return S.sp === 'store' ? bizRev(ym) : S.sp === 'me' ? myIncome(ym) : 0; };
    var mx = Math.max.apply(null, ms.map(function (m) { return Math.max(val1(m), val2(m)); }).concat([1]));
    var l1 = S.sp === 'store' ? '비용' : '지출', l2 = S.sp === 'store' ? '매출' : S.sp === 'me' ? '수입' : '';
    return '<div class="card"><b style="font-size:15px">최근 6개월 ' + (S.sp === 'store' ? '매출과 비용' : l2 ? '지출과 수입' : '가족 지출') + '</b>'
      + '<div role="img" aria-label="최근 6개월 비교" style="display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px;align-items:end;height:140px;border-bottom:1px solid var(--u-hair);padding:0 4px">'
      + ms.map(function (m) { return '<div style="display:flex;gap:3px;align-items:flex-end;justify-content:center;height:100%"><span style="width:12px;height:' + PCT(val1(m), mx) + '%;background:var(--sp);border-radius:4px 4px 0 0"></span>' + (l2 ? '<span style="width:12px;height:' + PCT(val2(m), mx) + '%;background:var(--sp-soft);border:1px solid var(--sp);border-bottom:0;border-radius:4px 4px 0 0;box-sizing:border-box"></span>' : '') + '</div>'; }).join('') + '</div>'
      + '<div style="display:grid;grid-template-columns:repeat(6,minmax(0,1fr));font-size:12px;color:var(--u-ink2);text-align:center">' + ms.map(function (m) { return '<span>' + mLabel(m) + '</span>'; }).join('') + '</div>'
      + '<div class="legend" style="grid-template-columns:auto auto;justify-content:start;gap:4px 14px"><span><b style="background:var(--sp)"></b>' + l1 + '</span>' + (l2 ? '<span><b style="background:var(--sp-soft);border:1px solid var(--sp)"></b>' + l2 + '</span>' : '') + '</div></div>'
      + '<div class="list">' + ms.slice().reverse().map(function (m) { return '<div class="li"><span class="t"><b>' + m.slice(0, 4) + '년 ' + mLabel(m) + '</b></span><span style="text-align:right">' + l1 + ' <b>' + W(val1(m)) + '</b>' + (l2 ? '<br><span class="sub">' + l2 + ' ' + W(val2(m)) + '</span>' : '') + '</span></div>'; }).join('') + '</div>';
  }
  function render() {
    var v;
    if (!X.loaded) v = '<div class="card" style="align-items:center;padding:28px"><span class="sub">기록을 불러오는 중입니다</span></div>';
    else if (S.view === 'give') v = vGive();
    else if (S.view === 'plan') v = vPlan();
    else if (S.view === 'cal') v = vCal();
    else if (S.view === 'settings') v = vSet();
    else if (S.view === 'manage') v = vManage();
    else if (S.view === 'report') v = vReport();
    else v = ({ all: vAll, me: vMe, fam: vFam, store: vStore })[S.sp]();
    $('view').innerHTML = v;
    $('fab').hidden = S.view !== 'dash';
  }

  /* ---------- 창 ---------- */
  var XB = '<button type="button" class="x" data-close="1" aria-label="닫기"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>';
  function openSheet(html, top) { $('sheet').innerHTML = html; var w = $('sheetWrap'); w.classList.toggle('top', !!top); w.hidden = false; var f = $('sheet').querySelector('input:not([type=hidden]),select'); if (f && !top) f.focus(); }
  function closeSheet() { $('sheetWrap').hidden = true; }
  function sheetSpaces() {
    var rows = [['all', mySpend() + othersSpend() + bizCost(), '세 공간을 합쳐서'], ['me', mySpend(), '나만 봅니다'], ['fam', othersSpend(), hasFam() ? (famPeople().length + 1) + '명이 함께 씁니다' : '가족 초대 전'], ['store', bizCost(), X.pid ? Math.max(1, X.bizMem.length) + '명이 함께 씁니다' : '사업장 없음']];
    openSheet('<div class="sh-h"><b>어느 공간을 보시겠습니까?</b>' + XB + '</div>' + rows.map(function (r) { var c = SP[r[0]];
      return '<button type="button" class="opt' + (S.sp === r[0] ? ' on' : '') + '" data-sp="' + r[0] + '" style="--sp:' + c.c + ';--sp-soft:' + c.s + '">' + (r[0] === 'all' ? '<span class="ic" style="width:44px;height:44px;border-radius:12px;background:conic-gradient(var(--s-me) 0 33%,var(--s-fam) 33% 66%,var(--s-store) 66% 100%);flex:none"></span>' : avatar(r[0], 44))
        + '<span style="flex:1;display:flex;flex-direction:column"><b style="font-size:17px">' + c.name + '</b><span class="sub">' + esc(r[2]) + '</span></span><b style="font-size:15px">' + W(r[1]) + '</b></button>'; }).join('')
      + '<p class="sub" style="text-align:center;margin:0">공간마다 기록은 섞이지 않고, 「전체」에서만 합쳐 봅니다.</p><button type="button" class="lnk" data-look="1" style="align-self:center;color:var(--u-ink);text-decoration:underline">공간 그림 · 색 · 함께 쓰는 사람 ›</button>', true);
  }
  function sheetAdd() {
    var o = [['book:expense', '지출', '내 가계부에 남습니다', 'var(--s-me)'], ['book:income', '수입', '월급 · 용돈 · 환급', 'var(--u-ok)'], ['give', '주고받은 돈', '경조사 · 빌린 돈 · 대신 낸 돈 · 용돈 · 선물', 'var(--s-give)'], ['plancost', '계획에 쓴 돈', '고른 계획의 쓴 돈으로', 'var(--s-plan)'], ['biz', '가게 매출 · 비용', X.pid ? '매출·손익 장부에 남습니다' : '사업장이 있어야 합니다', 'var(--s-store)']];
    openSheet('<span class="grip"></span><div class="sh-h"><b>무엇을 적으시겠습니까?</b>' + XB + '</div>' + o.map(function (x) {
      return '<button type="button" class="opt" data-form="' + x[0] + '"><i class="dot" style="background:' + x[3] + '"></i><span style="flex:1;display:flex;flex-direction:column"><b style="font-size:16.5px">' + x[1] + '</b><span class="sub">' + x[2] + '</span></span></button>'; }).join(''));
  }
  var F = function (id, label, input) { return '<div class="fld"><label for="' + id + '">' + label + '</label>' + input + '</div>'; };
  var amountIn = function () { return '<input id="fAmt" type="text" inputmode="numeric" autocomplete="off" placeholder="예: 30000">'; };
  var dateIn = function () { return '<input id="fDate" type="date" value="' + TODAY + '">'; };
  function formBook(kind) {
    var cats = kind === 'income' ? INC : EXP.filter(function (c) { return c[0] !== 'bizexp'; });
    openSheet('<span class="grip"></span><div class="sh-h"><b>' + (kind === 'income' ? '수입' : '지출') + ' 적기</b>' + XB + '</div>'
      + F('fAmt', '금액', amountIn()) + '<div class="grid2">' + F('fDate', '날짜', dateIn()) + F('fCat', '분류', '<select id="fCat" class="sel">' + cats.map(function (c) { return '<option value="' + c[0] + '">' + c[1] + '</option>'; }).join('') + '</select>') + '</div>'
      + F('fMemo', '메모 (선택)', '<input id="fMemo" type="text" maxlength="80" autocomplete="off" placeholder="예: 동네 마트 장보기">')
      + '<button type="button" class="btn" data-save="book" data-kind="' + kind + '">저장</button><span class="sub" style="text-align:center">내 가계부에 저장되고, 가계부 화면에도 그대로 보입니다.</span>');
  }
  function formGive(type, person, dir) {
    type = GTYPES.indexOf(type) >= 0 ? type : '경조사'; dir = dir || (type === '빌린 돈' ? 'in' : 'out');
    var dn = DIRN[type];
    openSheet('<span class="grip"></span><div class="sh-h"><b>주고받은 돈 적기</b>' + XB + '</div>'
      + '<div class="chips" style="flex-wrap:wrap;overflow:visible">' + GTYPES.map(function (t) { return '<button type="button" data-gtype="' + t + '"' + (t === type ? ' class="on"' : '') + '>' + t + '</button>'; }).join('') + '</div>'
      + (type === '경조사' ? F('fKind', '경조사 종류', '<select id="fKind" class="sel">' + EKIND.map(function (k) { return '<option value="' + k[0] + '">' + k[1] + '</option>'; }).join('') + '</select>') : '')
      + '<div class="fld"><span style="font-size:14.5px;font-weight:700">어느 쪽입니까?</span><div class="seg2"><button type="button" data-dir="out"' + (dir === 'out' ? ' class="on"' : '') + '>' + dn[1] + '</button><button type="button" data-dir="in"' + (dir === 'in' ? ' class="on"' : '') + '>' + dn[0] + '</button></div></div>'
      + F('fPerson', '누구와', '<input id="fPerson" type="text" maxlength="30" autocomplete="off" placeholder="이름 또는 모임 이름" value="' + esc(person || '') + '">')
      + '<div class="grid2">' + F('fAmt', '금액', amountIn()) + F('fDate', '날짜', dateIn()) + '</div>'
      + F('fMemo', '메모 (선택)', '<input id="fMemo" type="text" maxlength="200" autocomplete="off">')
      + '<label class="ck"><input type="checkbox" id="fBook"' + (type === '경조사' && dir === 'out' ? ' checked' : '') + '> 내 가계부에도 남기기</label>'
      + '<input type="hidden" id="fType" value="' + esc(type) + '"><input type="hidden" id="fDir" value="' + dir + '">'
      + '<button type="button" class="btn" data-save="give">저장</button><span class="sub" style="text-align:center">경조사 장부에 저장됩니다.</span>');
  }
  function formPlanCost(pid) {
    var ps = plansOf('all');
    if (!ps.length) { openSheet('<div class="sh-h"><b>계획에 쓴 돈</b>' + XB + '</div><span class="sub">진행 중인 계획이 없습니다.</span><button type="button" class="btn" data-newplan="1">새 계획 만들기</button>'); return; }
    openSheet('<span class="grip"></span><div class="sh-h"><b>계획에 쓴 돈</b>' + XB + '</div>'
      + F('fPlan', '계획', '<select id="fPlan" class="sel">' + ps.map(function (p) { return '<option value="' + p.id + '"' + (p.id === pid ? ' selected' : '') + '>' + esc(p.title) + '</option>'; }).join('') + '</select>')
      + F('fTitle', '어디에 썼습니까?', '<input id="fTitle" type="text" maxlength="120" autocomplete="off" placeholder="예: 숙소 예약">')
      + '<div class="grid2">' + F('fAmt', '금액', amountIn()) + F('fDate', '날짜', dateIn()) + '</div>'
      + '<label class="ck"><input type="checkbox" id="fBook" checked> 내 가계부에도 지출로 남기기</label>'
      + '<button type="button" class="btn" data-save="plancost">저장</button>');
  }
  function formBiz() {
    var go = '<a class="btn" href="/business/" style="text-decoration:none">매출·손익 열기</a>';
    if (!X.pid) { openSheet('<div class="sh-h"><b>가게 매출 · 비용</b>' + XB + '</div><span class="sub">연결된 사업장이 없습니다. 매출·손익에서 사업장을 먼저 만들어 주시길 바랍니다.</span>' + go); return; }
    var cats = X.cats.filter(function (c) { return !c.archived; }), KN = { revenue: '매출', cogs: '원가', expense: '비용' };
    if (!cats.length) { openSheet('<div class="sh-h"><b>가게 매출 · 비용</b>' + XB + '</div><span class="sub">사업장에 분류가 없습니다. 매출·손익에서 분류를 먼저 만들어 주시길 바랍니다.</span>' + go); return; }
    openSheet('<span class="grip"></span><div class="sh-h"><b>가게 매출 · 비용</b>' + XB + '</div>'
      + F('fCat', '분류', '<select id="fCat" class="sel">' + ['revenue', 'cogs', 'expense'].map(function (k) { var cs = cats.filter(function (c) { return c.kind === k; }); return cs.length ? '<optgroup label="' + KN[k] + '">' + cs.map(function (c) { return '<option value="' + c.id + '">' + esc(c.name) + '</option>'; }).join('') + '</optgroup>' : ''; }).join('') + '</select>')
      + '<div class="grid2">' + F('fAmt', '금액', amountIn()) + F('fDate', '날짜', dateIn()) + '</div>'
      + F('fMemo', '메모 (선택)', '<input id="fMemo" type="text" maxlength="200" autocomplete="off">')
      + '<button type="button" class="btn" data-save="biz">저장</button><span class="sub" style="text-align:center">매출·손익 장부에 저장됩니다.</span>');
  }
  function sheetNewPlan(sp) {
    sp = sp && sp !== 'all' ? sp : 'me';
    var seg = ['me', 'fam', 'store'].map(function (k) { return '<button type="button" data-psp="' + k + '"' + (k === sp ? ' class="on"' : '') + ' style="--c:' + SP[k].c + ';--cs:' + SP[k].s + '"><i class="dot" style="background:' + SP[k].c + '"></i><b style="font-size:15px">' + SP[k].name + '</b></button>'; }).join('');
    openSheet('<span class="grip"></span><div class="sh-h"><b>새 계획</b>' + XB + '</div>'
      + '<div class="fld"><span style="font-size:14.5px;font-weight:700">어느 공간의 계획입니까?</span><div class="seg">' + seg + '</div></div>'
      + F('fTitle', '어떤 계획입니까?', '<input id="fTitle" type="text" maxlength="60" autocomplete="off" placeholder="계획 이름을 직접 적습니다">')
      + '<div class="grid2">' + F('fDue', '목표일 (선택)', '<input id="fDue" type="date">') + F('fAmt', '예산 (선택)', amountIn()) + '</div>'
      + '<input type="hidden" id="fSp" value="' + sp + '"><button type="button" class="btn" data-save="plan">계획 만들기</button><span class="sub" style="text-align:center">계획서에 저장되고, 할 일은 계획서에서 더합니다.</span>');
  }

  /* ---------- 저장 (새 기록만 더함) ---------- */
  function val(id) { var e = $(id); return e ? String(e.value || '').trim() : ''; }
  function amt() { var n = Number(val('fAmt').replace(/[^0-9]/g, '')); return Number.isSafeInteger(n) && n > 0 ? n : 0; }
  function okDate(d) { return /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= '1990-01-01' && d <= '2100-12-31'; }
  async function addBook(kind, date, amount, category, memo) {
    var id = 'bk_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
    var row = { id: id, type: 'entry', kind: kind, date: date, amount: Math.round(amount), category: category, createdAt: new Date().toISOString() };
    memo = (memo || '').slice(0, 80); if (memo) row.memo = memo;
    var r = await AS().rpc('sync_account_changes', { ops: [{ collection: 'book', id: id, value: row, deleted: false, base: 0, change_id: uuid() }] });
    if (r.error) throw r.error;
    if (r.data && r.data.conflicts && r.data.conflicts.length) throw new Error('가계부에 같은 기록이 있어 저장하지 않았습니다');
    X.book.push(row);
  }
  function fail(btn, e) { btn.disabled = false; btn.textContent = '저장'; toast((e && e.message && /[가-힣]/.test(e.message)) ? e.message : '저장하지 못했습니다. 잠시 뒤 다시 해 주시길 바랍니다'); }
  async function save(kind, btn) {
    if (S.busy) return;
    var a = amt(), d = val('fDate');
    if (kind !== 'plan' && !a) return toast('금액을 숫자로 적어 주시길 바랍니다');
    if (kind !== 'plan' && !okDate(d)) return toast('날짜를 골라 주시길 바랍니다');
    S.busy = true; btn.disabled = true; btn.textContent = '저장하는 중입니다';
    var note = '저장했습니다';
    try {
      if (kind === 'book') {
        if (a > 100000000000) throw new Error('금액이 너무 큽니다');
        await addBook(btn.getAttribute('data-kind'), d, a, val('fCat'), val('fMemo'));
      } else if (kind === 'give') {
        var type = val('fType'), dir = val('fDir'), person = val('fPerson');
        if (!person) throw new Error('누구와 주고받았는지 적어 주시길 바랍니다');
        if (a > 1000000000) throw new Error('금액이 너무 큽니다');
        var row = { direction: dir, kind: type === '경조사' ? (val('fKind') || 'wedding') : 'etc', event_date: d, person: person.slice(0, 30), relation: 'etc', amount: a, gift: 'cash', attended: true, memo: val('fMemo') || null, kind_label: type === '경조사' ? null : type };
        var r = await sb.from('envelope_entries').insert(row).select().single(); if (r.error) throw r.error; X.env.unshift(r.data);
        if ($('fBook') && $('fBook').checked) {
          try { await addBook(dir === 'out' ? 'expense' : 'income', d, a, dir === 'out' ? (type === '경조사' ? 'event' : 'etc') : 'etc_in', '[' + (type === '경조사' ? eKindName(r.data) : type) + '] ' + person); }
          catch (e2) { note = '경조사 장부에는 저장했지만 가계부에는 남기지 못했습니다'; }
        }
      } else if (kind === 'plancost') {
        var pid = val('fPlan'), t = val('fTitle'); if (!t) throw new Error('어디에 썼는지 적어 주시길 바랍니다');
        var p = X.proj.filter(function (x) { return x.id === pid; })[0];
        var ri = await sb.from('ds_proj_items').insert({ proj_id: pid, type: 'cost', title: t.slice(0, 120), amount: a, paid: true, due_on: d, sort: planItems(pid).length }).select().single(); if (ri.error) throw ri.error; X.items.push(ri.data);
        if ($('fBook') && $('fBook').checked) {
          try { await addBook('expense', d, a, 'etc', ('[' + (p ? p.title : '계획') + '] ' + t).slice(0, 80)); }
          catch (e3) { note = '계획에는 저장했지만 가계부에는 남기지 못했습니다'; }
        }
      } else if (kind === 'biz') {
        if (a >= 1000000000000) throw new Error('금액이 너무 큽니다');
        var prof = X.profiles.filter(function (x) { return x.id === X.pid; })[0];
        var rb = await sb.from('biz_entries').insert({ user_id: prof ? prof.user_id : UID, profile_id: X.pid, category_id: val('fCat'), entry_date: d, amount: a, memo: val('fMemo') || null }).select('id,category_id,entry_date,amount,memo').single(); if (rb.error) throw rb.error; X.biz.push(rb.data);
      } else if (kind === 'plan') {
        var title = val('fTitle'), due = val('fDue'); if (!title) throw new Error('계획 이름을 적어 주시길 바랍니다');
        if (due && !okDate(due)) throw new Error('목표일을 다시 골라 주시길 바랍니다');
        var rp = await sb.from('ds_proj').insert({ title: title.slice(0, 60), kind: 'etc', due_on: due || null, budget: a || null }).select().single(); if (rp.error) throw rp.error;
        X.proj.unshift(rp.data); PSPACE[rp.data.id] = val('fSp') || 'me'; lsSet('semteo.planSpace.v1', PSPACE);
        S.busy = false; closeSheet(); S.plan = rp.data.id; go('plan'); toast('계획을 만들었습니다'); return;
      }
      S.busy = false; closeSheet(); render(); toast(note);
    } catch (e) { S.busy = false; fail(btn, e); }
  }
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
    var I = { user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0', bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0', sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2M12 20v2M4 12H2M22 12h-2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5', help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17h.01', doc: 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6', out: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10' };
    var ic = function (d) { return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>'; };
    var row = function (href, d, t, sub) { return '<a class="ac-row" href="' + href + '">' + ic(d) + '<span style="flex:1;display:flex;flex-direction:column"><b>' + t + '</b>' + (sub ? '<span class="sub">' + sub + '</span>' : '') + '</span><span aria-hidden="true">›</span></a>'; };
    var seg = [['light', '밝게'], ['dark', '어둡게'], ['system', '기기대로']].map(function (m) { return '<button type="button" data-theme="' + m[0] + '"' + (mode === m[0] ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + '>' + m[1] + '</button>'; }).join('');
    openSheet('<div class="sh-h" style="align-items:flex-start"><span style="display:flex;gap:14px;align-items:center;min-width:0"><span class="ac-av big">' + esc(initial()) + '</span><span style="display:flex;flex-direction:column;gap:3px;min-width:0"><b style="font-size:18px">' + esc(ME.name || '이름 없음') + '</b><span class="sub" style="overflow-wrap:anywhere">' + esc(ME.email) + '</span><span class="tag" style="align-self:flex-start;color:var(--u-acc);background:var(--u-soft)">최고관리자</span></span></span>' + XB + '</div>'
      + '<div class="ac-list">' + row('/account.html', I.user, '내 계정', '이름 · 이메일 · 비밀번호 · 탈퇴') + row('/account.html#notif', I.bell, '알림 설정', '받을 알림 고르기')
      + '<div class="ac-row" style="cursor:default">' + ic(I.sun) + '<b style="flex:1">화면</b><span class="ac-seg">' + seg + '</span></div>'
      + row('/support.html', I.help, '도움말 · 문의') + row('/policies/terms.html', I.doc, '이용약관') + row('/policies/privacy.html', I.doc, '개인정보 처리방침')
      + '</div><button type="button" class="btn" id="logoutBtn" style="background:var(--u-surf);color:var(--u-ink);border:1.5px solid var(--u-hair2);gap:8px">' + ic(I.out) + '로그아웃</button>', true);
  }

  /* ---------- 누르기 ---------- */
  function go(view) { S.view = view; render(); window.scrollTo(0, 0); }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) { if (e.target === $('sheetWrap')) closeSheet(); return; }
    if (b.disabled) return;
    if (b.id === 'spBtn') return sheetSpaces();
    if (b.id === 'acBtn') return sheetAccount();
    if (b.id === 'fab') return sheetAdd();
    if (b.id === 'logoutBtn') { b.disabled = true; b.textContent = '로그아웃하는 중입니다'; var out = function () { location.replace('/welcome.html'); }; try { sb.auth.signOut().then(out, out); } catch (x) { out(); } return; }
    if (b.hasAttribute('data-theme')) { if (window.DS_THEME) DS_THEME.set(b.getAttribute('data-theme')); [].forEach.call(b.parentNode.children, function (x) { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); return; }
    if (b.hasAttribute('data-close')) return closeSheet();
    if (b.hasAttribute('data-sp')) { closeSheet(); return setSpace(b.getAttribute('data-sp')); }
    if (b.hasAttribute('data-go')) return setSpace(b.getAttribute('data-go'));
    if (b.hasAttribute('data-tab')) { tabOn(b.getAttribute('data-tab')); return go(b.getAttribute('data-tab')); }
    if (b.hasAttribute('data-back')) { tabOn('dash'); return go('dash'); }
    if (b.hasAttribute('data-give')) { S.giveType = '전체'; return go('give'); }
    if (b.hasAttribute('data-gt')) { S.giveType = b.getAttribute('data-gt'); return render(); }
    if (b.hasAttribute('data-plan')) { S.plan = b.getAttribute('data-plan'); return go('plan'); }
    if (b.hasAttribute('data-pspace')) { PSPACE[S.plan] = b.getAttribute('data-pspace'); lsSet('semteo.planSpace.v1', PSPACE); toast(SP[PSPACE[S.plan]].name + ' 공간의 계획으로 봅니다'); return render(); }
    if (b.hasAttribute('data-task')) return toggleTask(b.getAttribute('data-task'));
    if (b.hasAttribute('data-plancost')) return formPlanCost(b.getAttribute('data-plancost'));
    if (b.hasAttribute('data-newplan')) return sheetNewPlan(S.sp);
    if (b.hasAttribute('data-psp')) { [].forEach.call(b.parentNode.children, function (x) { x.classList.toggle('on', x === b); }); $('fSp').value = b.getAttribute('data-psp'); return; }
    if (b.hasAttribute('data-addgive')) { var t = b.getAttribute('data-addgive'); return formGive(t === '1' ? (S.giveType === '전체' ? '경조사' : S.giveType) : t, b.getAttribute('data-person'), b.getAttribute('data-setdir')); }
    if (b.hasAttribute('data-gtype')) return formGive(b.getAttribute('data-gtype'), val('fPerson'));
    if (b.hasAttribute('data-dir')) { $('fDir').value = b.getAttribute('data-dir'); [].forEach.call(b.parentNode.children, function (x) { x.classList.toggle('on', x === b); }); var bk = $('fBook'); if (bk && val('fType') === '경조사') bk.checked = b.getAttribute('data-dir') === 'out'; return; }
    if (b.hasAttribute('data-form')) { var f = b.getAttribute('data-form'); if (f === 'book:expense') return formBook('expense'); if (f === 'book:income') return formBook('income'); if (f === 'give') return formGive(S.giveType !== '전체' ? S.giveType : '경조사'); if (f === 'plancost') return formPlanCost(S.view === 'plan' ? S.plan : null); if (f === 'biz') return formBiz(); return; }
    if (b.hasAttribute('data-save')) return save(b.getAttribute('data-save'), b);
    if (b.hasAttribute('data-cal')) { C.on = S.sp === 'all' ? { me: true, fam: true, store: true } : { me: S.sp === 'me', fam: S.sp === 'fam', store: S.sp === 'store' }; return go('cal'); }
    if (b.hasAttribute('data-con')) { var ck = b.getAttribute('data-con'); C.on[ck] = !C.on[ck]; return render(); }
    if (b.hasAttribute('data-mon')) { C.m += +b.getAttribute('data-mon'); if (C.m < 0) { C.m = 11; C.y--; } if (C.m > 11) { C.m = 0; C.y++; } return render(); }
    if (b.hasAttribute('data-day')) { C.sel = b.getAttribute('data-day'); return render(); }
    if (b.hasAttribute('data-look')) { closeSheet(); if (S.sp === 'all') setSpace('fam'); tabOn('settings'); return go('settings'); }
    if (b.hasAttribute('data-icon')) { LOOK[S.sp].icon = b.getAttribute('data-icon'); LOOK[S.sp].photo = ''; saveLook(); topMark(); return render(); }
    if (b.hasAttribute('data-nophoto')) { LOOK[S.sp].photo = ''; saveLook(); topMark(); return render(); }
    if (b.hasAttribute('data-color')) { LOOK[S.sp].color = b.getAttribute('data-color'); saveLook(); applyColors(); topMark(); return render(); }
  });
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.id === 'photoIn' && t.files && t.files[0]) {
      if (!/^image\//.test(t.files[0].type)) return toast('그림 파일만 고를 수 있습니다');
      var k = S.sp; shrink(t.files[0]).then(function (u) { LOOK[k].photo = u; saveLook(); topMark(); render(); }, function (er) { toast(er.message); });
      return;
    }
    if (t.id === 'colorIn') { LOOK[S.sp].color = t.value; saveLook(); applyColors(); topMark(); return render(); }
    if (t.id === 'pidSel') { lsSet('semteo.pid', t.value); X.loaded = false; render(); load(['biz']).then(render); }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('sheetWrap').hidden) closeSheet(); });
  /* 다른 화면(가계부 등)에서 적고 돌아오면 다시 불러옵니다 */
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && X.loaded && !S.busy && $('sheetWrap').hidden) load().then(render); });

  /* ---------- 최고관리자만 ---------- */
  function deny() { location.replace('/'); }
  (async function () {
    try {
      if (!window.supabase) return deny();
      sb = window.supabase.createClient('https://rnyfvhttbqkuaixotloc.supabase.co', 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-');
      var s = await sb.auth.getSession();
      if (!(s && s.data && s.data.session)) return location.replace('/login.html?next=' + encodeURIComponent(location.pathname));
      var a = await sb.rpc('datasmith_is_super_admin');
      if (!(a && a.data === true)) return deny();
      var u = s.data.session.user || {}, md = u.user_metadata || {};
      UID = u.id; ME.email = u.email || ''; ME.name = String(md.display_name || md.full_name || md.name || ME.email.split('@')[0] || '');
      $('acBtn').textContent = initial();
      applyColors();
      $('gate').hidden = true; $('app').hidden = false; setSpace('all');
      await load(); render();
    } catch (err) { deny(); }
  })();
})();
