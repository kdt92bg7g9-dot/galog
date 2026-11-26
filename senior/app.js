/* 시니어(돌봄 안의 세 번째 갈래) — 2026-11-27 대표 지시 「시니어 기능 만들고」(복약 · 병원 일정 · 혈압 · 혈당 · 체중 · 식사 · 수면 · 하루 메모 · 방문 · 돌봄 일지)
   · 기록은 이 기기(IndexedDB)에만 저장합니다 — 서버로 보내지 않습니다(대표 결정 「이 기기에만」). 가족 공유 · 동기화는 처리방침 개정 · 민감정보 별도 동의 뒤에.
   · 의학적 판단을 하지 않습니다. 혈압 · 혈당은 숫자와 추이만 보이고 정상 · 위험을 말하지 않으며, 약의 양 · 시각은 이용자가 처방대로 적은 값만 씁니다.
   · 살림(장부)으로는 이용자가 고를 때만, 진료비 금액만 넘깁니다(진료 내용 · 약 이름은 보내지 않음). */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  var dk = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  var TODAY = dk(new Date());
  var tm = function (t) { var d = new Date(t); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  var dl = function (k) { var d = new Date(k + 'T12:00:00'); return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 (' + '일월화수목금토'.charAt(d.getDay()) + ')'; };
  var addDays = function (k, n) { var d = new Date(k + 'T12:00:00'); d.setDate(d.getDate() + n); return dk(d); };
  var dayDiff = function (a, b) { return Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5); };
  var num = function (v) { var n = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(n) ? n : null; };
  var won = function (n) { return Math.round(n).toLocaleString('ko-KR'); };
  var uid0 = function () { return 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); };
  function toast(m) { var t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(t._t); t._t = setTimeout(function () { t.classList.remove('on'); }, 2600); }
  function toastLink(msg, label, act) { var t = $('toast'); t.innerHTML = esc(msg) + ' <button type="button" data-tl="1" style="all:unset;cursor:pointer;font-weight:800;text-decoration:underline;margin-left:6px">' + esc(label) + '</button>'; t._act = act; t.classList.add('on'); clearTimeout(t._t); t._t = setTimeout(function () { t.classList.remove('on'); }, 6500); }

  /* ---------- 로그인 확인(서버에 묻지 않음 — 이 기기의 로그인 정보로 계정만 구분) ---------- */
  var UID = '';
  try { for (var i = 0; i < localStorage.length; i++) { var k0 = localStorage.key(i); if (/^sb-.*-auth-token$/.test(k0)) { var v0 = JSON.parse(localStorage.getItem(k0) || 'null'); var u0 = v0 && (v0.user || (v0.currentSession && v0.currentSession.user)); if (u0 && u0.id) { UID = u0.id; break; } } } } catch (e) {}
  if (!UID) { location.replace('/login.html?next=' + encodeURIComponent(location.pathname)); return; }

  /* ---------- 저장(이 기기 IndexedDB) ---------- */
  var DBN = 'galog-senior', KEY = 'state:' + UID, db = null;
  function idb() { return new Promise(function (ok, no) { if (db) return ok(db); var r = indexedDB.open(DBN, 1); r.onupgradeneeded = function () { r.result.createObjectStore('kv'); }; r.onsuccess = function () { db = r.result; ok(db); }; r.onerror = function () { no(r.error); }; }); }
  function iget() { return idb().then(function (d) { return new Promise(function (ok, no) { var q = d.transaction('kv').objectStore('kv').get(KEY); q.onsuccess = function () { ok(q.result || null); }; q.onerror = function () { no(q.error); }; }); }); }
  function iput(v) { return idb().then(function (d) { return new Promise(function (ok, no) { var tx = d.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, KEY); tx.oncomplete = function () { ok(); }; tx.onerror = function () { no(tx.error); }; }); }); }
  var D = { ppl: [], cur: '', ev: [] };   /* ppl: {id,name,rel,birth,note,meds:[{id,name,times:['08:00']}]}  ev: {id,p,t,type,...} */
  var saveT = null;
  function save() { sumPut(); try { if (window.DS_SENIOR_SYNC) DS_SENIOR_SYNC.changed(); } catch (eS) {} clearTimeout(saveT); saveT = setTimeout(function () { iput(JSON.parse(JSON.stringify(D))).catch(function () { toast('이 기기에 저장하지 못했습니다. 저장 공간을 확인하시길 바랍니다.'); }); }, 120); }
  /* 「오늘」(살림 첫 화면) 돌봄 줄 · 가족 건강 수첩이 읽는 작은 요약(2026-11-27 — 부모님 돌봄 하나로 합침). 이름 · 숫자만, 이 기기에만(localStorage ds.senior.sum.<계정>) */
  function sumPut() {
    try {
      var T0 = new Date(TODAY + 'T00:00:00').getTime(), w0 = T0 - 6 * 864e5;
      var L = D.ppl.map(function (p) {
        var E = D.ev.filter(function (e) { return e.p === p.id; }).sort(function (a, b) { return b.t - a.t; });
        var v = E.filter(function (e) { return e.type === 'visit' && e.t < T0 + 864e5; })[0], bp = E.filter(function (e) { return e.type === 'bp' && e.sys && e.t < T0 + 864e5; })[0];
        var nx = E.filter(function (e) { return e.type === 'clinic' && !e.done && e.t >= T0; }).map(function (e) { return { id: e.id, d: dk(new Date(e.t)), t: [e.place, e.dept].filter(Boolean).join(' · ') }; }).sort(function (a, b) { return a.d < b.d ? -1 : 1; }).slice(0, 5);
        return { id: p.id, name: p.name || '부모님', visit: v ? dk(new Date(v.t)) : '', bp: bp ? bp.sys + '/' + bp.dia : '', wk: E.filter(function (e) { return e.t >= w0 && e.t < T0 + 864e5; }).length, next: nx, own: p.own && p.own !== UID ? 1 : 0 };
      });
      localStorage.setItem('ds.senior.sum.' + UID, JSON.stringify({ at: Date.now(), ppl: L }));
    } catch (e) {}
  }
  function who() { return D.ppl.filter(function (x) { return x.id === D.cur; })[0] || D.ppl[0] || null; }
  function evs(type) { var p = who(); return D.ev.filter(function (e) { return p && e.p === p.id && (!type || e.type === type); }).sort(function (a, b) { return b.t - a.t; }); }
  function dayEv(d) { return evs().filter(function (e) { return dk(new Date(e.t)) === d; }); }

  /* ---------- 기록 종류 ---------- */
  var C = { med: 'var(--u-acc,#A8432F)', clinic: 'var(--q-plum,#8C4A5E)', bp: 'var(--q-blue,#3F4F86)', sugar: 'var(--q-gold,#8A6416)', weight: 'var(--s-fam,#3C5A73)', meal: 'var(--sp,#5E7A4C)', sleep: 'var(--q-blue,#3F4F86)', note: 'var(--u-mid,#6F6A60)', visit: 'var(--sp,#5E7A4C)' };
  var TYPES = { med: ['복약', 'pill'], clinic: ['병원 일정', 'hosp'], bp: ['혈압', 'heart'], sugar: ['혈당', 'drop'], weight: ['체중', 'ruler'], meal: ['식사', 'bowl'], sleep: ['수면', 'moon'], note: ['하루 메모', 'note'], visit: ['방문 · 돌봄 일지', 'home'] };
  var ORDER = ['med', 'bp', 'sugar', 'weight', 'meal', 'sleep', 'clinic', 'visit', 'note'];
  var GROUP = { all: ['전체', null], med: ['복약', ['med']], num: ['건강 수치', ['bp', 'sugar', 'weight']], clinic: ['병원', ['clinic']], life: ['생활', ['meal', 'sleep', 'note']], visit: ['방문', ['visit']] };
  var MEALW = ['아침', '점심', '저녁', '간식'], MEALA = ['다 드심', '절반', '조금', '안 드심'], SUGW = ['공복', '식전', '식후', '자기 전'], SLQ = ['잘 주무심', '뒤척임', '자주 깸'];
  var VACT = ['식사 도움', '목욕 · 위생', '청소 · 정리', '말벗', '병원 동행', '외출 · 산책', '복약 확인'];
  function ic(t, s) { return window.GR ? GR.icon((TYPES[t] || [0, 'note'])[1], s || 20) : ''; }
  function evText(e) {
    switch (e.type) {
      case 'med': return (e.name || '약') + (e.slot ? ' · ' + e.slot + ' 분' : '');
      case 'clinic': return [e.place, e.dept].filter(Boolean).join(' · ') + (e.cost ? ' · ₩' + won(e.cost) : '') || '병원 일정';
      case 'bp': return e.sys + '/' + e.dia + ' mmHg' + (e.pulse ? ' · 맥박 ' + e.pulse : '');
      case 'sugar': return e.mg + ' mg/dL' + (e.when ? ' · ' + e.when : '');
      case 'weight': return e.kg + ' kg';
      case 'meal': return [e.when, e.amt].filter(Boolean).join(' · ') + (e.memo ? ' · ' + e.memo : '');
      case 'sleep': return (e.h ? e.h + '시간' : '') + (e.q ? (e.h ? ' · ' : '') + e.q : '') || '수면';
      case 'note': return e.text || '';
      case 'visit': return [e.who, e.mins ? e.mins + '분' : '', (e.acts || []).join(', ')].filter(Boolean).join(' · ');
    }
    return '';
  }

  /* ---------- 상태 · 도움말 창 ---------- */
  var S = { tab: 'dash', f: 'all', edit: null };
  /* 계정 저장 · 함께 쓰기(senior/sync.js, 2026-12-28부터)가 쓰는 연결 고리 */
  window.DS_SENIOR_HOOK = { D: function () { return D; }, uid: function () { return UID; }, commit: function () { save(); render(); }, quiet: function () { sumPut(); iput(JSON.parse(JSON.stringify(D))).catch(function () {}); }, sheet: function (t, b) { openSheet(t, b); }, close: function () { closeSheet(); }, toast: function (m) { toast(m); }, render: function () { render(); } };
  window.DS_SENIOR = { ready: function () { return !!$('view'); }, has: function () { return !!who(); }, tab: function () { return S.tab; }, meds: function () { var p = who(); return p ? (p.meds || []).length : 0; } };

  /* ---------- 화면 ---------- */
  function pbar() {
    var b = $('kidbar'), p = who();
    b.hidden = !D.ppl.length;
    if (!p || !window.DS_PICKBAR) { b.innerHTML = ''; return; }
    var age = p.birth ? (new Date().getFullYear() - +p.birth.slice(0, 4)) : 0, m = (p.meds || []).length, w = evs('weight')[0];
    var tg = []; if (age > 0) tg.push(age + '세'); if (m) tg.push('복용 약 ' + m + '가지'); if (w) tg.push(w.kg + 'kg');
    var bar = D.ppl.length > 1 || true ? DS_PICKBAR.html({ items: D.ppl.map(function (x) { return { label: x.name, on: x.id === p.id, attrs: 'data-pp="' + esc(x.id) + '"' }; }), add: { attrs: 'data-newp="1"', aria: '모실 분 추가' } }) : '';
    b.innerHTML = DS_PICKBAR.card ? DS_PICKBAR.card({ av: window.GR ? GR.icon('heart', 28) : '', name: p.name, sub: (p.rel || '부모님') + (p.note ? ' · ' + p.note : ''), tags: tg, edit: { attrs: 'data-editp="1"', aria: '프로필 수정' }, bar: '<div class="spmode" role="group" aria-label="누구의 기록인지">' + bar + '</div>' }) : bar;
  }
  function localNote() { var n = $('bbLocal'); if (n) n.hidden = !!(window.DS_SENIOR_SYNC && DS_SENIOR_SYNC.on && DS_SENIOR_SYNC.on()); }   /* 계정에 저장하는 분께는 「이 기기에만」 안내를 보이지 않음(2026-11-27 대표) */
  function render() { try { localNote(); } catch (eL) {}
    pbar();
    var p = who(), v = $('view');
    $('tabs').hidden = !p;
    if (!p) { v.innerHTML = vStart(); return; }
    if (!/^(dash|manage|report|set)$/.test(S.tab)) S.tab = 'dash';
    [].forEach.call(document.querySelectorAll('#tabs button'), function (b) { var on = b.getAttribute('data-tab') === S.tab; b.classList.toggle('on', on); b.setAttribute('aria-current', on ? 'page' : 'false'); });
    v.innerHTML = S.tab === 'manage' ? vManage() : S.tab === 'report' ? vReport() : S.tab === 'set' ? vSet() : vDash();
  }
  function vStart() {
    return '<div class="card" style="gap:12px"><b style="font-size:20px">어느 분의 기록을 시작하시겠습니까?</b><span class="sub">복약 · 병원 일정 · 혈압 · 혈당 · 식사 · 수면 · 방문 기록을 한곳에서 관리합니다.</span>'
      + '<button type="button" class="btn sp" data-newp="1">모실 분 등록하기</button>'
      + '<span class="bb-note">기록은 이 기기에만 저장되며 서버로 보내지 않습니다. 건강 상태에 대한 판단은 하지 않습니다.</span></div>';
  }
  function quickBtns() {
    return '<div class="sn-quick" role="group" aria-label="기록 단추">' + ORDER.map(function (t) {
      return '<button type="button" data-q="' + t + '" style="--qc:' + C[t] + '"><span class="qi">' + ic(t, 22) + '</span><b>' + TYPES[t][0].replace(' · 돌봄 일지', '') + '</b></button>';
    }).join('') + '</div>';
  }
  /* 오늘 복약 체크(이용자가 「설정 › 복용 약」에 적은 약 · 시각만) */
  function medSlots(p, d) {
    var out = [], taken = dayEv(d || TODAY).filter(function (e) { return e.type === 'med'; });
    (p.meds || []).forEach(function (m) { (m.times && m.times.length ? m.times : ['']).forEach(function (s) {
      var hit = taken.filter(function (e) { return e.medId === m.id && (e.slot || '') === s; })[0];
      out.push({ m: m, slot: s, ev: hit });
    }); });
    return out.sort(function (a, b) { return (a.slot || '99').localeCompare(b.slot || '99'); });
  }
  function medCard(p) {
    var L = medSlots(p);
    if (!L.length) return '<div class="card"><div class="gr-sec"><b>오늘 복약</b><span></span></div><span class="sub">복용 약을 등록하면 시각별로 체크할 수 있습니다.</span><button type="button" class="btn ghost" data-medset="1">복용 약 등록</button></div>';
    var done = L.filter(function (x) { return x.ev; }).length;
    return '<div class="card"><div class="gr-sec"><b>오늘 복약</b><span>' + done + ' / ' + L.length + '</span></div><div class="sn-meds">' + L.map(function (x) {
      return '<button type="button" class="sn-med' + (x.ev ? ' on' : '') + '" data-mck="' + esc(x.m.id) + '|' + esc(x.slot) + '"><i aria-hidden="true">' + (x.ev ? '✓' : '') + '</i><span><b>' + esc(x.slot || '시각 없음') + '</b><small>' + esc(x.m.name) + '</small></span>' + (x.ev ? '<em>' + tm(x.ev.t) + '</em>' : '') + '</button>';
    }).join('') + '</div><span class="bb-note">약 이름 · 시각은 처방대로 직접 적은 값입니다. 가록은 약의 양이나 시각을 권하지 않습니다.</span></div>';
  }
  function clinicCard() {
    var nx = evs('clinic').filter(function (e) { return !e.done && e.t >= new Date(TODAY + 'T00:00:00').getTime(); }).sort(function (a, b) { return a.t - b.t; })[0];
    if (!nx) return '';
    var dd = dayDiff(TODAY, dk(new Date(nx.t)));
    return '<button type="button" class="card sn-next" data-ev="' + esc(nx.id) + '"><span class="sn-dd">' + (dd ? 'D-' + dd : 'D-DAY') + '</span><span style="flex:1;min-width:0;display:flex;flex-direction:column;gap:2px;text-align:left"><b>다가오는 병원 일정</b><small>' + esc(dl(dk(new Date(nx.t))) + ' ' + tm(nx.t) + (nx.place ? ' · ' + nx.place : '') + (nx.dept ? ' · ' + nx.dept : '')) + '</small></span><span aria-hidden="true">›</span></button>';
  }
  function last(type) { return evs(type).filter(function (e) { return e.type !== 'clinic'; })[0]; }
  /* 백업 권유(2026-11-27 대표 「일반 사용자들은 육아와 동일하게 파일로 내려받기 매번 잘 보여 줘야」): 기록이 있고 7일 넘게 내려받지 않았으면 대시보드에 보임. 계정에 저장하는 분께는 보이지 않음 */
  function backupCard() {
    if (!D.ev.length) return ''; try { if (window.DS_SENIOR_SYNC && DS_SENIOR_SYNC.on && DS_SENIOR_SYNC.on()) return ''; } catch (e) {}
    var last = +D.lastExport || 0; if (Date.now() - last < 7 * 864e5) return '';
    return '<div class="card bb-backup" style="gap:8px" data-no-fold="1"><b style="font-size:15px">기록 백업을 권합니다</b><span class="sub">부모님 기록은 이 기기에만 저장됩니다(2026년 12월 28일부터 동의 후 계정 저장 · 가족과 함께 쓰기 가능). 기기 변경에 대비하여 정기적으로 백업하시길 바랍니다.' + (last ? ' 마지막 백업: ' + esc(dl(dk(new Date(last)))) : ' 아직 백업한 기록이 없습니다.') + '</span><div class="grid2"><button type="button" class="btn sp" data-export="1">파일로 내려받기</button><button type="button" class="btn ghost" data-import="1">파일 불러오기</button></div><input type="file" id="impFile" accept="application/json,.json" hidden></div>';
  }
  function vDash() {
    var p = who(), td = dayEv(TODAY), L = medSlots(p), bp = last('bp'), sg = last('sugar');
    var sm = window.GR ? GR.sum4([
      { n: '복약', v: L.length ? L.filter(function (x) { return x.ev; }).length + '/' + L.length : '-', i: 'pill', c: C.med, attrs: 'data-f="med"' },
      { n: '혈압', v: bp ? bp.sys + '/' + bp.dia : '-', i: 'heart', c: C.bp, attrs: 'data-f="num"' },
      { n: '혈당', v: sg ? sg.mg + '' : '-', i: 'drop', c: C.sugar, attrs: 'data-f="num"' },
      { n: '방문', v: td.filter(function (e) { return e.type === 'visit'; }).length + '회', i: 'home', c: C.visit, attrs: 'data-f="visit"' }]) : '';
    var tl = window.GR ? GR.tl(td.slice().sort(function (a, b) { return b.t - a.t; }).slice(0, 12).map(function (e) { return { t: tm(e.t), ms: e.t, i: TYPES[e.type][1], c: C[e.type], title: TYPES[e.type][0] + ' · ' + evText(e), sub: '', dur: 0, attrs: 'data-ev="' + esc(e.id) + '"' }; })) : '';
    return quickBtns() + backupCard() + clinicCard() + medCard(p)
      + (window.GR ? GR.card('오늘 · ' + dl(TODAY), '기록 ' + td.length + '건', sm + (td.length ? tl : '<span class="sub" style="padding:4px 2px">아직 오늘 기록이 없습니다. 위 단추로 기록하시길 바랍니다.</span>')) : '');
  }
  function row(e) { return '<button type="button" class="bb-row sn-row" data-ev="' + esc(e.id) + '"><span class="ic" aria-hidden="true" style="color:' + C[e.type] + '">' + ic(e.type, 18) + '</span><span class="t"><b>' + TYPES[e.type][0] + '</b><span>' + esc(evText(e)) + '</span></span><span class="tm">' + tm(e.t) + '</span></button>'; }
  function vManage() {
    var g = GROUP[S.f] || GROUP.all, L = evs().filter(function (e) { return !g[1] || g[1].indexOf(e.type) >= 0; });
    var chips = '<div class="sn-chips" role="tablist">' + Object.keys(GROUP).map(function (k) { return '<button type="button" role="tab" data-f="' + k + '"' + (S.f === k ? ' class="on" aria-selected="true"' : ' aria-selected="false"') + '>' + GROUP[k][0] + '</button>'; }).join('') + '</div>';
    var by = {}, days = []; L.forEach(function (e) { var d = dk(new Date(e.t)); if (!by[d]) { by[d] = []; days.push(d); } by[d].push(e); });
    var body = days.length ? days.slice(0, 60).map(function (d) { return '<div class="dayh">' + esc(dl(d)) + (d === TODAY ? ' · 오늘' : '') + '<span>' + by[d].length + '건</span></div>' + by[d].map(row).join(''); }).join('') : '<span class="sub" style="padding:8px 2px">이 묶음에 기록이 없습니다.</span>';
    return chips + '<div class="card" style="gap:2px">' + body + '</div>';
  }
  function vReport() {
    if (!window.GR) return '';
    var days = []; for (var i = 6; i >= 0; i--) days.push(addDays(TODAY, -i));
    var WD = ['일', '월', '화', '수', '목', '금', '토'], lab = days.map(function (d) { return WD[new Date(d + 'T12:00:00').getDay()]; });
    var p = who(), slots = 0, took = 0; days.forEach(function (d) { var L = medSlots(p, d); slots += L.length; took += L.filter(function (x) { return x.ev; }).length; });
    var bpL = evs('bp').slice(0, 14).reverse(), sgL = evs('sugar').slice(0, 14).reverse();
    var h = bpL.length ? GR.hero({ k: '혈압 기록 추이 (최근 ' + bpL.length + '회)', v: bpL[bpL.length - 1].sys + '/' + bpL[bpL.length - 1].dia, chip: '수축기 값', chipC: C.bp, chart: bpL.length > 1 ? GR.area(bpL.map(function (e) { return +e.sys; }), C.bp, bpL.map(function (e) { return (new Date(e.t).getMonth() + 1) + '/' + new Date(e.t).getDate(); })) : '', attrs: 'data-f="num"' })
      : GR.hero({ k: '최근 7일 기록', v: days.reduce(function (a, d) { return a + dayEv(d).length; }, 0) + '건', chip: '기록한 날 ' + days.filter(function (d) { return dayEv(d).length; }).length + ' / 7', chipC: C.med, chart: GR.area(days.map(function (d) { return dayEv(d).length; }), C.med, lab), attrs: 'data-f="all"' });
    var ym = TODAY.slice(0, 7), cnt = {}; evs().forEach(function (e) { var d = dk(new Date(e.t)); if (d.slice(0, 7) === ym) cnt[d] = (cnt[d] || 0) + 1; });
    var recD = Object.keys(cnt).length, today = +TODAY.slice(8), visD = days.filter(function (d) { return dayEv(d).some(function (e) { return e.type === 'visit'; }); }).length;
    var rg = GR.rings([
      { n: '복약 체크', p: slots ? Math.round(took / slots * 100) : 0, c: C.med, label: slots ? took + '/' + slots : '-', s: '최근 7일', attrs: 'data-f="med"' },
      { n: '기록한 날', p: Math.round(recD / today * 100), c: C.bp, label: recD + '/' + today, s: '이번 달', attrs: 'data-f="all"' },
      { n: '방문한 날', p: Math.round(visD / 7 * 100), c: C.visit, label: visD + '/7', s: '최근 7일', attrs: 'data-f="visit"' }]);
    var sg = sgL.length > 1 ? GR.card('혈당 기록 추이', '최근 ' + sgL.length + '회 · mg/dL', GR.area(sgL.map(function (e) { return +e.mg; }), C.sugar, sgL.map(function (e) { return (new Date(e.t).getMonth() + 1) + '/' + new Date(e.t).getDate(); }))) : '';
    var mc = {}; evs('meal').forEach(function (e) { if (dk(new Date(e.t)) >= days[0] && e.amt) mc[e.amt] = (mc[e.amt] || 0) + 1; });
    var rk = Object.keys(mc).length ? GR.rank('식사량', '최근 7일', MEALA.filter(function (a) { return mc[a]; }).map(function (a, i) { return { n: a, v: mc[a], t: mc[a] + '회', c: [C.meal, C.sugar, C.med, C.note][i], attrs: 'data-f="life"' }; })) : '';
    return '<div style="display:flex;flex-direction:column;gap:12px">' + h + rg + sg + rk
      + GR.heat(GR.mon(ym.slice(5, 7)) + ' 기록 달력', ym, function (d) { return cnt[d] || 0; }, C.med, function () { return 'data-f="all"'; })
      + '<span class="bb-note" style="padding:0 4px">기록된 숫자와 추이만 보여 드립니다. 건강 상태는 의료진과 상의하시길 바랍니다.</span></div>';
  }
  function vSet() {
    var p = who(), M = p.meds || [];
    var tile = function (ico, col, t, v, s, attrs) { return '<button type="button" class="sn-tile" ' + attrs + ' style="--c:' + col + '"><span class="qi">' + (window.GR ? GR.icon(ico, 20) : '') + '</span><small>' + t + '</small><b>' + v + '</b><em>' + s + '</em></button>'; };
    return '<div class="sn-tiles">'
      + tile('pill', C.med, '복용 약', M.length + '가지', M.slice(0, 2).map(function (m) { return m.name; }).join(' · ') || '시각별 체크', 'data-medset="1"')
      + tile('heart', C.bp, '프로필', esc(p.name), esc(p.rel || '관계 미입력'), 'data-editp="1"')
      + tile('in', C.weight, '파일로 내려받기', '백업', D.lastExport ? '마지막 ' + esc(dl(dk(new Date(D.lastExport)))) : '아직 없음', 'data-export="1"')
      + tile('note', C.note, '파일 불러오기', '복원', '내려받은 파일로', 'data-import="1"')
      + '</div>'
      + '<div class="card" style="gap:8px"><b style="font-size:15px">모실 분 추가</b><span class="sub">부모님 두 분처럼 여러 분을 따로 기록할 수 있습니다.</span><button type="button" class="btn ghost" data-newp="1">모실 분 추가</button></div>'
      + (window.DS_SENIOR_SYNC ? DS_SENIOR_SYNC.box() : '<span class="bb-note" style="padding:0 4px">부모님 기록은 이 기기에만 저장되며 서버로 보내지 않습니다.</span>')
      + '<input type="file" id="impFile" accept="application/json,.json" hidden>';
  }

  /* ---------- 창(시트) ---------- */
  var XB = '<button type="button" class="x" data-close="1" aria-label="닫기"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>';
  function openSheet(title, body) { var sh = $('sheet'); sh.innerHTML = '<div class="sh-h"><b>' + title + '</b>' + XB + '</div>' + body; $('sheetWrap').hidden = false; sh.scrollTop = 0; }
  function closeSheet() { $('sheetWrap').hidden = true; S.edit = null; }
  var F = function (id, label, input) { return '<div class="fld"><label for="' + id + '">' + label + '</label>' + input + '</div>'; };
  function nowIn(t) { var d = t ? new Date(t) : new Date(); return '<div class="grid2">' + F('fD', '날짜', '<input id="fD" type="date" value="' + dk(d) + '">') + F('fT', '시각', '<input id="fT" type="time" value="' + tm(d) + '">') + '</div>'; }
  function whenOf() { var d = $('fD') && $('fD').value, t = $('fT') && $('fT').value; if (!d) return Date.now(); var x = new Date(d + 'T' + (t || '12:00') + ':00'); return isNaN(x) ? Date.now() : x.getTime(); }
  function seg(name, opts, cur) { return '<div class="bb-seg" data-seg="' + name + '">' + opts.map(function (o) { return '<button type="button" data-v="' + esc(o) + '"' + (o === cur ? ' class="on"' : '') + '>' + esc(o) + '</button>'; }).join('') + '</div>'; }
  function segv(name) { var b = document.querySelector('[data-seg="' + name + '"] .on'); return b ? b.getAttribute('data-v') : ''; }
  function multi(name, opts, cur) { cur = cur || []; return '<div class="bb-seg" data-multi="' + name + '">' + opts.map(function (o) { return '<button type="button" data-v="' + esc(o) + '"' + (cur.indexOf(o) >= 0 ? ' class="on"' : '') + '>' + esc(o) + '</button>'; }).join('') + '</div>'; }
  function multiv(name) { return [].map.call(document.querySelectorAll('[data-multi="' + name + '"] .on'), function (b) { return b.getAttribute('data-v'); }); }
  var inp = function (id, v, ph, mode) { return '<input id="' + id + '" value="' + esc(v == null ? '' : v) + '"' + (ph ? ' placeholder="' + esc(ph) + '"' : '') + (mode ? ' inputmode="' + mode + '"' : '') + '>'; };
  var SAVE = function (e) { return '<button type="button" class="btn sp" data-save="1">' + (e ? '수정 저장' : '저장') + '</button>' + (e ? '<button type="button" class="bb-del" data-del="1">이 기록 삭제</button>' : ''); };
  function form(type, e) {
    S.edit = { type: type, id: e ? e.id : null };
    var p = who(), x = e || {}, b = '';
    if (type === 'med') {
      var M = p.meds || [];
      b = (M.length ? F('fMed', '약', '<select id="fMed">' + M.map(function (m) { return '<option value="' + esc(m.id) + '"' + (x.medId === m.id ? ' selected' : '') + '>' + esc(m.name) + '</option>'; }).join('') + '<option value=""' + (e && !x.medId ? ' selected' : '') + '>직접 입력</option></select>') : '')
        + F('fName', M.length ? '직접 입력(목록에 없는 약)' : '약 이름', inp('fName', x.medId ? '' : x.name, '(예시) 아침 약'))
        + F('fSlot', '복용 시각(처방대로)', '<input id="fSlot" type="time" value="' + esc(x.slot || '') + '">') + nowIn(x.t)
        + '<span class="bb-note">처방대로 드신 것을 체크하는 기록입니다. 약의 양 · 시각을 권하지 않습니다.</span>';
    } else if (type === 'clinic') {
      b = nowIn(x.t || (Date.now() + 864e5)) + F('fPlace', '병원 이름', inp('fPlace', x.place, '(예시) 동네 내과'))
        + F('fDept', '진료과 · 목적', inp('fDept', x.dept, '(예시) 정기 진료')) + F('fCost', '진료비 (선택)', inp('fCost', x.cost ? won(x.cost) : '', '0', 'numeric'))
        + F('fMemo', '메모', '<textarea id="fMemo" rows="2" placeholder="준비물 · 동행하실 분 등">' + esc(x.memo || '') + '</textarea>')
        + '<label class="ck"><input type="checkbox" id="fDone"' + (x.done ? ' checked' : '') + '> 진료를 마쳤습니다</label>';
    } else if (type === 'bp') {
      b = '<div class="grid2">' + F('fSys', '수축기(높은 값)', inp('fSys', x.sys, '', 'numeric')) + F('fDia', '이완기(낮은 값)', inp('fDia', x.dia, '', 'numeric')) + '</div>' + F('fPulse', '맥박 (선택)', inp('fPulse', x.pulse, '', 'numeric')) + nowIn(x.t);
    } else if (type === 'sugar') {
      b = F('fMg', '혈당 (mg/dL)', inp('fMg', x.mg, '', 'numeric')) + '<div class="fld"><span class="lbl">측정 때</span>' + seg('when', SUGW, x.when || '공복') + '</div>' + nowIn(x.t);
    } else if (type === 'weight') {
      b = F('fKg', '체중 (kg)', inp('fKg', x.kg, '', 'decimal')) + nowIn(x.t);
    } else if (type === 'meal') {
      var hr = new Date().getHours();
      b = '<div class="fld"><span class="lbl">끼니</span>' + seg('when', MEALW, x.when || (hr < 10 ? '아침' : hr < 15 ? '점심' : hr < 21 ? '저녁' : '간식')) + '</div><div class="fld"><span class="lbl">드신 양</span>' + seg('amt', MEALA, x.amt || '다 드심') + '</div>'
        + F('fMemo', '메모 (선택)', inp('fMemo', x.memo, '(예시) 죽 반 그릇')) + nowIn(x.t);
    } else if (type === 'sleep') {
      b = F('fH', '주무신 시간 (시간)', inp('fH', x.h, '', 'decimal')) + '<div class="fld"><span class="lbl">잠</span>' + seg('q', SLQ, x.q || '잘 주무심') + '</div>' + F('fMemo', '메모 (선택)', inp('fMemo', x.memo, '')) + nowIn(x.t);
    } else if (type === 'note') {
      b = F('fText', '오늘 상태 · 메모', '<textarea id="fText" rows="4" placeholder="(예시) 오후에 산책하시고 기분이 좋으셨습니다">' + esc(x.text || '') + '</textarea>') + nowIn(x.t);
    } else if (type === 'visit') {
      b = F('fWho', '다녀가신 분', inp('fWho', x.who, '(예시) 큰딸 · 요양보호사')) + F('fMins', '머문 시간 (분)', inp('fMins', x.mins, '', 'numeric'))
        + '<div class="fld"><span class="lbl">한 일</span>' + multi('acts', VACT, x.acts) + '</div>' + F('fMemo', '메모 (선택)', '<textarea id="fMemo" rows="2">' + esc(x.memo || '') + '</textarea>') + nowIn(x.t);
    }
    openSheet((e ? '' : '') + TYPES[type][0] + (e ? ' 수정' : ' 기록'), '<div class="fm">' + b + SAVE(e) + '</div>');
    if ($('fCost')) $('fCost').addEventListener('input', function () { var c = this.value.replace(/[^0-9]/g, ''); this.value = c ? won(+c) : ''; });
  }
  function readForm() {
    var t = S.edit.type, o = { type: t, t: whenOf() }, p = who();
    var need = function (v, m) { if (v == null || v === '') { toast(m); throw 0; } return v; };
    if (t === 'med') { var mid = $('fMed') ? $('fMed').value : '', mm = (p.meds || []).filter(function (m) { return m.id === mid; })[0]; o.medId = mm ? mm.id : ''; o.name = mm ? mm.name : need(($('fName').value || '').trim(), '약 이름을 넣어 주시길 바랍니다.'); o.slot = $('fSlot').value || ''; }
    else if (t === 'clinic') { o.place = $('fPlace').value.trim(); o.dept = $('fDept').value.trim(); o.cost = num($('fCost').value) || 0; o.memo = $('fMemo').value.trim(); o.done = $('fDone').checked; if (!o.place && !o.dept) { toast('병원 이름이나 진료과를 넣어 주시길 바랍니다.'); throw 0; } }
    else if (t === 'bp') { o.sys = need(num($('fSys').value), '수축기 값을 넣어 주시길 바랍니다.'); o.dia = need(num($('fDia').value), '이완기 값을 넣어 주시길 바랍니다.'); o.pulse = num($('fPulse').value); }
    else if (t === 'sugar') { o.mg = need(num($('fMg').value), '혈당 값을 넣어 주시길 바랍니다.'); o.when = segv('when'); }
    else if (t === 'weight') { o.kg = need(num($('fKg').value), '체중을 넣어 주시길 바랍니다.'); }
    else if (t === 'meal') { o.when = segv('when'); o.amt = segv('amt'); o.memo = $('fMemo').value.trim(); }
    else if (t === 'sleep') { o.h = num($('fH').value); o.q = segv('q'); o.memo = $('fMemo').value.trim(); }
    else if (t === 'note') { o.text = need(($('fText').value || '').trim(), '메모를 넣어 주시길 바랍니다.'); }
    else if (t === 'visit') { o.who = $('fWho').value.trim(); o.mins = num($('fMins').value); o.acts = multiv('acts'); o.memo = $('fMemo').value.trim(); if (!o.who && !o.acts.length) { toast('다녀가신 분이나 한 일을 넣어 주시길 바랍니다.'); throw 0; } }
    return o;
  }
  function doSave() {
    var o; try { o = readForm(); } catch (e) { return; }
    var id = S.edit.id, prev = id ? D.ev.filter(function (e) { return e.id === id; })[0] : null;
    if (prev) { Object.keys(o).forEach(function (k) { prev[k] = o[k]; }); } else { o.id = uid0(); o.p = who().id; D.ev.push(o); }
    save(); closeSheet(); render();
    if (o.type === 'clinic' && o.cost && (!prev || prev.cost !== o.cost || !prev.sentAt)) toastLink('저장했습니다.', '살림에 진료비 기록', function () { goLedger(o, prev || o); });
    else toast(prev ? '수정했습니다' : '저장했습니다');
  }
  /* 살림(장부)으로: 진료비 금액만 한 줄로 넘김 — 장부가 입력 창을 열고, 저장은 이용자가 확인 */
  function goLedger(o, ref) { try { localStorage.setItem('ds.qa.cmd', JSON.stringify({ t: '병원비 ' + won(o.cost) + '원', at: Date.now() })); } catch (e) {} if (ref) { ref.sentAt = Date.now(); save(); } location.href = '/ledger/'; }
  function doDel() {
    var id = S.edit && S.edit.id; if (!id) return;
    var b = document.querySelector('#sheet [data-del]');
    if (b && !b._sure) { b._sure = 1; b.textContent = '한 번 더 누르면 삭제됩니다'; return; }
    D.ev = D.ev.filter(function (e) { return e.id !== id; }); save(); closeSheet(); render(); toast('삭제했습니다');
  }
  function medCheck(key) {
    var p = who(), a = key.split('|'), m = (p.meds || []).filter(function (x) { return x.id === a[0]; })[0]; if (!m) return;
    var hit = medSlots(p).filter(function (x) { return x.m.id === m.id && x.slot === a[1]; })[0];
    if (hit && hit.ev) return form('med', hit.ev);
    D.ev.push({ id: uid0(), p: p.id, type: 'med', t: Date.now(), medId: m.id, name: m.name, slot: a[1] }); save(); render(); toast(m.name + (a[1] ? ' ' + a[1] : '') + ' 복약을 체크했습니다');
  }
  /* 모실 분 · 복용 약 */
  function personForm(p) {
    S.edit = { type: 'person', id: p ? p.id : null }; p = p || {};
    openSheet(p.id ? '프로필 수정' : '모실 분 등록', '<div class="fm">' + F('pName', '이름 · 호칭', inp('pName', p.name, '(예시) 어머니')) + F('pRel', '관계 (선택)', inp('pRel', p.rel, '(예시) 어머니 · 아버지 · 할머니'))
      + F('pBirth', '태어난 해 (선택)', '<input id="pBirth" inputmode="numeric" maxlength="4" value="' + esc(p.birth ? p.birth.slice(0, 4) : '') + '" placeholder="(예시) 1950">') + F('pNote', '한 줄 메모 (선택)', inp('pNote', p.note, '(예시) 화요일 정기 진료'))
      + '<button type="button" class="btn sp" data-psave="1">' + (p.id ? '수정 저장' : '등록') + '</button>' + (p.id ? '<button type="button" class="bb-del" data-pdel="1">이 분의 기록장 삭제</button>' : '') + '</div>');
  }
  function personSave() {
    var nm = ($('pName').value || '').trim(); if (!nm) return toast('이름이나 호칭을 넣어 주시길 바랍니다.');
    var y = ($('pBirth').value || '').replace(/[^0-9]/g, ''), o = { name: nm, rel: $('pRel').value.trim(), birth: y.length === 4 ? y + '-01-01' : '', note: $('pNote').value.trim() };
    var id = S.edit.id, p = id ? D.ppl.filter(function (x) { return x.id === id; })[0] : null;
    if (p) Object.keys(o).forEach(function (k) { p[k] = o[k]; }); else { o.id = uid0(); o.meds = []; D.ppl.push(o); D.cur = o.id; }
    save(); closeSheet(); S.tab = 'dash'; render(); toast(p ? '수정했습니다' : '등록했습니다');
  }
  function personDel() {
    var b = document.querySelector('#sheet [data-pdel]'), id = S.edit.id;
    if (b && !b._sure) { b._sure = 1; b.textContent = '한 번 더 누르면 이 분의 기록이 모두 삭제됩니다'; return; }
    D.ppl = D.ppl.filter(function (x) { return x.id !== id; }); D.ev = D.ev.filter(function (e) { return e.p !== id; }); D.cur = D.ppl[0] ? D.ppl[0].id : ''; save(); closeSheet(); render(); toast('삭제했습니다');
  }
  function medSet() {
    var p = who(), M = p.meds || [];
    openSheet('복용 약', '<div class="fm"><span class="sub">처방대로 약 이름과 드시는 시각을 적어 두시면 대시보드에서 시각별로 체크할 수 있습니다.</span>'
      + (M.length ? M.map(function (m) { return '<div class="sn-mrow"><span><b>' + esc(m.name) + '</b><small>' + esc((m.times || []).join(' · ') || '시각 없음') + '</small></span><button type="button" class="btn ghost" data-mdel="' + esc(m.id) + '">삭제</button></div>'; }).join('') : '')
      + F('mName', '약 이름', inp('mName', '', '(예시) 아침 약 · 혈압약'))
      + F('mTimes', '드시는 시각 (쉼표로 여러 개)', inp('mTimes', '', '(예시) 08:00, 20:00'))
      + '<button type="button" class="btn sp" data-madd="1">약 추가</button><span class="bb-note">가록은 약의 양이나 시각을 권하지 않습니다.</span></div>');
  }
  function medAdd() {
    var nm = ($('mName').value || '').trim(); if (!nm) return toast('약 이름을 넣어 주시길 바랍니다.');
    var times = ($('mTimes').value || '').split(/[,\s]+/).map(function (s) { var m = /^(\d{1,2})(?::?(\d{2}))?$/.exec(s.trim()); return m && +m[1] < 24 && (!m[2] || +m[2] < 60) ? pad(+m[1]) + ':' + (m[2] || '00') : ''; }).filter(Boolean);
    var p = who(); (p.meds = p.meds || []).push({ id: uid0(), name: nm, times: times.filter(function (t, i) { return times.indexOf(t) === i; }).sort() }); save(); medSet(); render(); toast('추가했습니다');
  }
  function medDel(id) {
    var b = document.querySelector('#sheet [data-mdel="' + id + '"]');
    if (b && !b._sure) { b._sure = 1; b.textContent = '한 번 더'; return; }
    var p = who(); p.meds = (p.meds || []).filter(function (m) { return m.id !== id; }); save(); medSet(); render(); toast('목록에서 뺐습니다. 지난 복약 기록은 그대로 있습니다.');
  }
  /* 내려받기 · 불러오기(이 기기 기록 전체 — 파일은 이용자 기기에만) */
  function doExport() {
    var blob = new Blob([JSON.stringify({ app: 'galog-senior', v: 1, at: new Date().toISOString(), data: D }, null, 1)], { type: 'application/json' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'galog-senior-' + TODAY + '.json'; D.lastExport = Date.now(); save(); setTimeout(render, 300); document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 800); toast('파일로 내려받았습니다');
  }
  function doImport(file) {
    var r = new FileReader(); r.onload = function () {
      try { var j = JSON.parse(r.result); if (!j || j.app !== 'galog-senior' || !j.data || !Array.isArray(j.data.ppl)) throw 0;
        var have = {}; D.ppl.forEach(function (p) { have[p.id] = 1; }); var hev = {}; D.ev.forEach(function (e) { hev[e.id] = 1; });
        var np = 0, ne = 0; j.data.ppl.forEach(function (p) { if (!have[p.id]) { D.ppl.push(p); np++; } }); (j.data.ev || []).forEach(function (e) { if (!hev[e.id]) { D.ev.push(e); ne++; } });
        if (!D.cur && D.ppl[0]) D.cur = D.ppl[0].id; save(); render(); toast('불러왔습니다 · 모실 분 ' + np + ' · 기록 ' + ne + '건 추가');
      } catch (e) { toast('가록 부모님 돌봄에서 내려받은 파일이 아닙니다.'); } };
    r.readAsText(file);
  }
  function sheetSvc() {   /* 2026-11-27 대표 「메뉴 디자인 통일」: 살림 · 육아 · 반려동물 화면과 같은 차례 · 같은 모양 */
    var L = [['/pet/', '반려동물', '건강 · 산책 · 투약 기록', 'pet'], ['/baby/', '육아', '아기 · 예비 엄마 기록', 'baby'], ['', '부모님', '지금 보고 있는 화면', 'senior'], ['/ledger/', '살림', '돌봄 비용 · 수입 · 지출 · 일정', 'asset']];
    openSheet('어디로 가시겠습니까?', (window.GR && GR.svc ? '<a class="opt gsw-glance" href="/ledger/?go=glance" style="text-decoration:none;color:inherit">' + GR.svc('glance', '오늘', '돌봄 소식 · 할 일 · 건강 수첩', false) + '</a>' : '') + L.map(function (x) {
      var inner = window.GR && GR.svc ? GR.svc(x[3], x[1], x[2], !x[0]) : '<span style="flex:1;display:flex;flex-direction:column"><b style="font-size:16.5px">' + x[1] + '</b><span class="sub">' + x[2] + '</span></span>';
      return x[0] ? '<a class="opt" href="' + x[0] + '" style="text-decoration:none;color:inherit">' + inner + '</a>' : '<div class="opt on">' + inner + '</div>';
    }).join(''));
  }

  /* ---------- 누르기 ---------- */
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('button, a'); if (!b) return;
    var g = function (a) { return b.getAttribute(a); };
    if (b.id === 'svBtn') return sheetSvc();
    if (g('data-tl') && $('toast')._act) { var f = $('toast')._act; $('toast')._act = null; $('toast').classList.remove('on'); return f(); }
    if (g('data-close')) return closeSheet();
    if (b.closest('#tabs') && g('data-tab')) { S.tab = g('data-tab'); render(); scrollTo(0, 0); return; }
    if (g('data-pp')) { D.cur = g('data-pp'); save(); render(); return; }
    if (g('data-newp')) return personForm(null);
    if (g('data-editp')) return personForm(who());
    if (g('data-psave')) return personSave();
    if (g('data-pdel')) return personDel();
    if (g('data-medset')) return medSet();
    if (g('data-madd')) return medAdd();
    if (g('data-mdel')) return medDel(g('data-mdel'));
    if (g('data-mck')) return medCheck(g('data-mck'));
    if (g('data-q') && TYPES[g('data-q')]) return form(g('data-q'), null);
    if (g('data-ev')) { var e = D.ev.filter(function (x) { return x.id === g('data-ev'); })[0]; if (e) form(e.type, e); return; }
    if (g('data-f') && !b.closest('#sheet')) { S.f = GROUP[g('data-f')] ? g('data-f') : 'all'; S.tab = 'manage'; render(); scrollTo(0, 0); return; }
    if (g('data-save')) return doSave();
    if (g('data-del')) return doDel();
    if (g('data-export')) return doExport();
    if (g('data-import')) { var fi = $('impFile'); if (fi) fi.click(); return; }
    var sg = b.closest('[data-seg]'); if (sg && b.parentNode === sg) { [].forEach.call(sg.children, function (x) { x.classList.toggle('on', x === b); }); return; }
    var mu = b.closest('[data-multi]'); if (mu && b.parentNode === mu) { b.classList.toggle('on'); return; }
  });
  document.addEventListener('change', function (e) { if (e.target && e.target.id === 'impFile' && e.target.files[0]) { doImport(e.target.files[0]); e.target.value = ''; } });
  $('sheetWrap').addEventListener('click', function (e) { if (e.target === this) closeSheet(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('sheetWrap').hidden) closeSheet(); });

  /* ---------- 시작 ---------- */
  iget().then(function (v) { if (v && Array.isArray(v.ppl)) D = { ppl: v.ppl, cur: v.cur || '', ev: Array.isArray(v.ev) ? v.ev : [], lastExport: +v.lastExport || 0 }; })
    .catch(function () { toast('이 기기 저장 공간을 열지 못했습니다. 개인 정보 보호 모드인지 확인하시길 바랍니다.'); })
    .then(function () { try { var qp = new URLSearchParams(location.search).get('p'); if (qp && D.ppl.some(function (x) { return x.id === qp; })) D.cur = qp; if (qp) history.replaceState(null, '', location.pathname); } catch (eQ) {}   /* 「오늘」 돌봄 줄에서 그 분으로 바로(?p=) */
      if (D.ppl.length && !who()) D.cur = D.ppl[0].id; if (!D.cur && D.ppl[0]) D.cur = D.ppl[0].id; $('gate').hidden = true; $('app').hidden = false; sumPut(); render(); try { if (window.DS_SENIOR_SYNC) DS_SENIOR_SYNC.boot(); } catch (eB) {} });
})();
