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
  /* 「오늘」(살림 첫 화면) 돌봄 줄 · 가족 건강 수첩이 읽는 작은 요약(2026-11-27 — 어르신 돌봄 하나로 합침). 이름 · 숫자만, 이 기기에만(localStorage ds.senior.sum.<계정>) */
  /* 홈 화면 위젯 요약(2026-11-27 대표 「어르신 위젯」 · datasmith-widget.js): 이 휴대폰 안(앱 · 위젯 공간)에만 — 서버로 보내지 않음.
     오늘 복약 체크 수 · 최근 혈압 숫자 · 다가오는 병원 일정 날짜만(병원 이름 · 약 이름은 넣지 않음). 위젯은 숫자를 처음에 가림. */
  function widgetSnap() {
    try {
      if (!window.DS_WIDGET || !DS_WIDGET.on()) return;
      var p = who(); if (!p) return DS_WIDGET.put('senior', { none: 1 });
      var L = medSlots(p), done = L.filter(function (x) { return x.ev; }).length;
      var E = D.ev.filter(function (e) { return e.p === p.id; }).sort(function (a, b) { return b.t - a.t; });
      var bp = E.filter(function (e) { return e.type === 'bp' && e.sys; })[0];
      var T0 = new Date(TODAY + 'T00:00:00').getTime();
      var up = E.filter(function (e) { return e.type === 'clinic' && !e.done && e.t >= T0 && e.t < T0 + 60 * 864e5; }).sort(function (a, b) { return a.t - b.t; }).slice(0, 2)
        .map(function (e) { return { dd: DS_WIDGET.dday(dk(new Date(e.t))), t: (p.name || '어르신') + ' 병원 일정', go: 'senior' }; });
      DS_WIDGET.put('senior', { name: p.name || '어르신', medDone: done, medTotal: L.length, bp: bp ? bp.sys + '/' + bp.dia : '', bpAt: bp ? bp.t : 0, up: up });
    } catch (e) {}
  }
  /* 새 틀(galog-shell.js) — 「오늘」 대상 칸 · 기록 탭이 읽는 이 기기 안 요약. 종류 · 시각 · 숫자만(메모 · 약 이름 · 병원 이름 넣지 않음) */
  function gsText(e) {
    switch (e.type) {
      case 'med': return e.slot ? e.slot + ' 분' : '';
      case 'clinic': return e.dept || '';
      case 'bp': return e.sys + ' / ' + e.dia;
      case 'sugar': return e.mg + ' mg/dL' + (e.when ? ' · ' + e.when : '');
      case 'weight': return e.kg + ' kg';
      case 'meal': return [e.when, e.amt].filter(Boolean).join(' · ');
      case 'sleep': return e.h ? e.h + '시간' : '';
      case 'visit': return [e.mins ? e.mins + '분' : '', (e.acts || []).join(', ')].filter(Boolean).join(' · ');
      case 'sc': return window.DS_SC ? DS_SC.short(e) : '';
    }
    return '';
  }
  function gsPub() {
    try {
      if (!window.GS || !GS.pub) return;
      var T0 = new Date(TODAY + 'T00:00:00').getTime(), GR0 = { med: 'h', bp: 'h', sugar: 'h', weight: 'h', meal: 'l', sleep: 'l', note: 'l', clinic: 'c', visit: 'c', sc: 's' };
      GS.keep('senior', D.ppl.map(function (p) { return p.id; }));
      D.ppl.forEach(function (p) {
        var E = D.ev.filter(function (e) { return e.p === p.id; }).sort(function (a, b) { return b.t - a.t; }), td = E.filter(function (e) { return e.t >= T0 && e.t < T0 + 864e5; });
        var L = (p.meds || []).length ? (function () { var out = [], tk = td.filter(function (e) { return e.type === 'med'; }); (p.meds || []).forEach(function (m) { (m.times && m.times.length ? m.times : ['']).forEach(function (s) { out.push({ m: m, slot: s, ev: tk.filter(function (e) { return e.medId === m.id && (e.slot || '') === s; })[0] }); }); }); return out.sort(function (a, b) { return (a.slot || '99').localeCompare(b.slot || '99'); }); })() : [];
        var bp = E.filter(function (e) { return e.type === 'bp' && e.sys && e.t < T0 + 864e5; })[0], ml = td.filter(function (e) { return e.type === 'meal'; }), vs = E.filter(function (e) { return e.type === 'visit' && e.t < T0 + 864e5; })[0];
        var nx = E.filter(function (e) { return e.type === 'clinic' && !e.done && e.t >= T0; }).sort(function (a, b) { return a.t - b.t; })[0];
        var ago = function (t) { var n = Math.round((T0 - new Date(dk(new Date(t)) + 'T00:00:00').getTime()) / 864e5); return n <= 0 ? '오늘' : n === 1 ? '어제' : n + '일 전'; };
        var gD = GS.days, gT = function (e) { return e.t; }, gC = function () { return 1; }, ofT = function (t) { return E.filter(function (e) { return e.type === t; }); };
        var stats = !gD ? undefined : [
          { l: '복약', u: '회', d: gD(ofT('med'), gT, gC) }, { l: '혈압(수축기)', u: '', a: 'last', d: gD(ofT('bp'), gT, function (e) { return +e.sys || null; }, 'last') },
          { l: '혈당', u: 'mg/dL', a: 'last', d: gD(ofT('sugar'), gT, function (e) { return +e.mg || null; }, 'last') }, { l: '식사', u: '회', d: gD(ofT('meal'), gT, gC) },
          { l: '수면', u: '시간', d: gD(ofT('sleep'), gT, function (e) { return +e.h || 0; }) }, { l: '체중', u: 'kg', a: 'last', d: gD(ofT('weight'), gT, function (e) { return +e.kg || null; }, 'last') }
        ];
        GS.pub('senior', p.id, { stats: stats, cur: p.id === (who() || {}).id, name: p.name || '어르신', sub: [p.rel || '어르신', p.note || ''].filter(Boolean).join(' · '), ro: p.own && p.own !== UID && p.mode !== 'edit' ? 1 : 0,
          tiles: [{ l: '복약', v: L.length ? L.filter(function (x) { return x.ev; }).length + '/' + L.length : '—', s: L.length ? '오늘' : '약 등록 전', q: 'med' }, { l: '혈압', v: bp ? bp.sys + '/' + bp.dia : '—', s: bp ? ago(bp.t) : '', q: 'bp' }, { l: '식사', v: ml.length + '회', s: ml[0] ? [ml[0].when, ml[0].amt].filter(Boolean).join(' · ') : '', q: 'meal' }, { l: '방문', v: vs ? ago(vs.t) : '—', s: vs && vs.mins ? vs.mins + '분' : '', q: 'visit' }],
          chk: L.filter(function (x) { return !x.ev; }).slice(0, 2).map(function (x) { return { l: (x.slot || '시각 없음') + ' 복약', s: '누르면 드심으로 체크', a: 'data-mck="' + esc(x.m.id) + '|' + esc(x.slot) + '"' }; }),
          next: nx ? { d: dk(new Date(nx.t)), t: nx.dept || '병원 일정', a: nx.id ? 'data-ev="' + esc(nx.id) + '"' : '' } : null,
          groups: [['h', '복약 · 건강 수치'], ['l', '생활'], ['c', '병원 · 방문']].concat(window.DS_SC && DS_SC.on(p.sc) ? [['s', '특별한 돌봄']] : []),
          feed: E.filter(function (e) { return e.t >= Date.now() - 31 * 864e5 && e.t <= T0 + 864e5 && TYPES[e.type]; }).slice(0, 160).map(function (e) { return { t: e.t, l: e.type === 'sc' ? scName(e) : TYPES[e.type][0].replace(' · 돌봄 일지', ''), v: gsText(e), g: GR0[e.type] || '', a: 'data-ev="' + esc(e.id) + '"' }; }) });
      });
    } catch (e) {}
  }
  function sumPut() {
    gsPub();
    widgetSnap();
    try {
      var T0 = new Date(TODAY + 'T00:00:00').getTime(), w0 = T0 - 6 * 864e5;
      var L = D.ppl.map(function (p) {
        var E = D.ev.filter(function (e) { return e.p === p.id; }).sort(function (a, b) { return b.t - a.t; });
        var v = E.filter(function (e) { return e.type === 'visit' && e.t < T0 + 864e5; })[0], bp = E.filter(function (e) { return e.type === 'bp' && e.sys && e.t < T0 + 864e5; })[0];
        var nx = E.filter(function (e) { return e.type === 'clinic' && !e.done && e.t >= T0; }).map(function (e) { return { id: e.id, d: dk(new Date(e.t)), t: [e.place, e.dept].filter(Boolean).join(' · ') }; }).concat(window.DS_SC ? DS_SC.upcoming(E).filter(function (e) { return e.next >= TODAY; }).map(function (e) { return { id: e.id, d: e.next, t: '보조기기 점검 · 교체' }; }) : []).sort(function (a, b) { return a.d < b.d ? -1 : 1; }).slice(0, 5);
        return { id: p.id, name: p.name || '어르신', visit: v ? dk(new Date(v.t)) : '', bp: bp ? bp.sys + '/' + bp.dia : '', wk: E.filter(function (e) { return e.t >= w0 && e.t < T0 + 864e5; }).length, next: nx, own: p.own && p.own !== UID ? 1 : 0 };
      });
      localStorage.setItem('ds.senior.sum.' + UID, JSON.stringify({ at: Date.now(), ppl: L }));
      /* 휴대폰 알림용 작은 목록(이 기기에만 — 앱이 휴대폰 안에서 복약 시각 · 병원 일정 알림을 예약할 때 읽음, datasmith-native.js). 내가 모시는 분만 */
      var R = { at: Date.now(), meds: [], clinic: [] };
      D.ppl.filter(function (p) { return !p.own || p.own === UID; }).forEach(function (p) {
        (p.meds || []).forEach(function (m) { (m.times || []).forEach(function (t) { if (/^\d\d:\d\d$/.test(t)) R.meds.push({ p: p.id, who: p.name || '어르신', name: m.name || '약', t: t }); }); });
        D.ev.forEach(function (e) { if (e.p === p.id && e.type === 'clinic' && !e.done && e.t > Date.now() && e.t < Date.now() + 60 * 864e5) R.clinic.push({ p: p.id, id: e.id, who: p.name || '어르신', at: e.t, t: [e.place, e.dept].filter(Boolean).join(' · ') || '병원 일정' }); });
      });
      R.clinic.sort(function (a, b) { return a.at - b.at; }); R.clinic = R.clinic.slice(0, 20); R.meds = R.meds.slice(0, 40);
      var prev = localStorage.getItem('ds.senior.remind.' + UID), nxt = JSON.stringify({ meds: R.meds, clinic: R.clinic });
      localStorage.setItem('ds.senior.remind.' + UID, JSON.stringify(R));
      if (prev == null || JSON.stringify((function (o) { return { meds: o.meds, clinic: o.clinic }; })(JSON.parse(prev))) !== nxt) { clearTimeout(sumPut._r); sumPut._r = setTimeout(function () { try { if (window.DS_NATIVE && DS_NATIVE.resync) DS_NATIVE.resync(); } catch (eN) {} }, 800); }
    } catch (e) {}
  }
  function who() { return D.ppl.filter(function (x) { return x.id === D.cur; })[0] || D.ppl[0] || null; }
  function evs(type) { var p = who(); return D.ev.filter(function (e) { return p && e.p === p.id && (!type || e.type === type); }).sort(function (a, b) { return b.t - a.t; }); }
  function dayEv(d) { return evs().filter(function (e) { return dk(new Date(e.t)) === d; }); }

  /* ---------- 기록 종류 ---------- */
  var C = { med: 'var(--u-acc,#A8432F)', clinic: 'var(--q-plum,#8C4A5E)', bp: 'var(--q-blue,#3F4F86)', sugar: 'var(--q-gold,#8A6416)', weight: 'var(--s-fam,#3C5A73)', meal: 'var(--sp,#5E7A4C)', sleep: 'var(--q-blue,#3F4F86)', note: 'var(--u-mid,#6F6A60)', visit: 'var(--sp,#5E7A4C)', sc: 'var(--sp,#5E7A4C)' };
  var TYPES = { med: ['복약', 'pill'], clinic: ['병원 일정', 'hosp'], bp: ['혈압', 'heart'], sugar: ['혈당', 'drop'], weight: ['체중', 'ruler'], meal: ['식사', 'bowl'], sleep: ['수면', 'moon'], note: ['하루 메모', 'note'], visit: ['방문 · 돌봄 일지', 'home'], sc: ['특별한 돌봄', 'spark'] };
  var ORDER = ['med', 'bp', 'sugar', 'weight', 'meal', 'sleep', 'clinic', 'visit', 'note'];
  var GROUP = { all: ['전체', null], med: ['복약', ['med']], num: ['건강 수치', ['bp', 'sugar', 'weight']], clinic: ['병원', ['clinic']], life: ['생활', ['meal', 'sleep', 'note']], visit: ['방문', ['visit']], sc: ['특별한 돌봄', ['sc']] };
  var MEALW = ['아침', '점심', '저녁', '간식'], MEALA = ['다 드심', '절반', '조금', '안 드심'], SUGW = ['공복', '식전', '식후', '자기 전'], SLQ = ['잘 주무심', '뒤척임', '자주 깸'];
  var VACT = ['식사 도움', '목욕 · 위생', '청소 · 정리', '말벗', '병원 동행', '외출 · 산책', '복약 확인'];
  function pOf(e) { return D.ppl.filter(function (x) { return x.id === (e && e.p); })[0] || who() || {}; }
  function scName(e) { return window.DS_SC ? DS_SC.name(e, pOf(e).sc) : '특별한 돌봄'; }
  function ic(t, s) { return window.GR ? GR.icon((TYPES[t] || [0, 'note'])[1], s || 20) : ''; }
  function evText(e) {
    switch (e.type) {
      case 'med': return (e.name || '약') + (e.slot ? ' · ' + e.slot + ' 분' : '');
      case 'clinic': return ([e.place, e.dept].filter(Boolean).join(' · ') + (e.cost ? ' · ₩' + won(e.cost) : '') || '병원 일정') + (window.DS_SPLIT && e.split ? ' · ' + DS_SPLIT.line(e) : '');
      case 'bp': return e.sys + '/' + e.dia + ' mmHg' + (e.pulse ? ' · 맥박 ' + e.pulse : '');
      case 'sugar': return e.mg + ' mg/dL' + (e.when ? ' · ' + e.when : '');
      case 'weight': return e.kg + ' kg';
      case 'meal': return [e.when, e.amt].filter(Boolean).join(' · ') + (e.memo ? ' · ' + e.memo : '');
      case 'sleep': return (e.h ? e.h + '시간' : '') + (e.q ? (e.h ? ' · ' : '') + e.q : '') || '수면';
      case 'note': return e.text || '';
      case 'visit': return [e.who, e.mins ? e.mins + '분' : '', (e.acts || []).join(', ')].filter(Boolean).join(' · ');
      case 'sc': return window.DS_SC ? DS_SC.text(e) : '';
    }
    return '';
  }

  /* ---------- 상태 · 도움말 창 ---------- */
  var S = { tab: 'dash', f: 'all', edit: null };
  /* 계정 저장 · 함께 쓰기(senior/sync.js, 2026-12-28부터)가 쓰는 연결 고리 */
  window.DS_SENIOR_HOOK = { D: function () { return D; }, uid: function () { return UID; }, commit: function () { save(); render(); }, quiet: function () { sumPut(); iput(JSON.parse(JSON.stringify(D))).catch(function () {}); }, sheet: function (t, b) { openSheet(t, b); }, close: function () { closeSheet(); }, toast: function (m) { toast(m); }, render: function () { render(); } };
  window.DS_SENIOR = { ready: function () { return !!$('view'); }, has: function () { return !!who(); }, tab: function () { return S.tab; }, meds: function () { var p = who(); return p ? (p.meds || []).length : 0; } };

  /* 지병과 기록(2026-11-27 대표 「지병 지정 · 지병과 기록 분석으로 참고용 유의사항」 — /datasmith-conditions.js, 이 기기 안에서만 계산) */
  function condData(p) {
    var E = D.ev.filter(function (e) { return e.p === p.id; }), R = { bp: [], sugar: [], weight: [], meal: [], sleep: [] };
    E.forEach(function (e) {
      if (e.type === 'bp' && e.sys) R.bp.push({ t: e.t, s: +e.sys, d: +e.dia });
      else if (e.type === 'sugar' && e.mg) R.sugar.push({ t: e.t, v: +e.mg });
      else if (e.type === 'weight' && e.kg) R.weight.push({ t: e.t, v: +e.kg });
      else if (e.type === 'meal') R.meal.push({ t: e.t, low: e.amt === '조금' || e.amt === '안 드심' });
      else if (e.type === 'sleep') R.sleep.push({ t: e.t, bad: e.q === '자주 깸' || e.q === '뒤척임' });
    });
    var plan = 0; (p.meds || []).forEach(function (m) { plan += (m.times || []).length; });
    var days = {}; E.forEach(function (e) { if (e.type === 'med' && e.medId) { var d = new Date(e.t), k = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); days[k] = (days[k] || 0) + 1; } });
    R.med = { plan: plan, days: days };
    return R;
  }
  function condRes(p) { return window.DS_COND && (p.conds || []).length ? DS_COND.analyze('human', p.conds, condData(p), p.name) : null; }
  try { if (window.DS_SIGNALS) { DS_SIGNALS.register('senior', function () { var p = who(); if (!p) return []; var r = condRes(p); return r ? r.sig.map(function (x) { x.svc = 'senior'; x.who = p.name; x.key = 'senior:' + p.id + ':' + x.key; x.href = location.pathname; x.act = [{ label: '근거 기록 보기', run: function () { S.tab = 'report'; render(); } }]; return x; }) : []; });
    setTimeout(function () { try { DS_SIGNALS.start('senior', { ready: function () { return !!who(); }, report: function () { S.tab = 'report'; render(); } }); } catch (eS) {} }, 1500); } } catch (eR) {}

  /* ---------- 화면 ---------- */
  function pbar() {
    var b = $('kidbar'), p = who();
    b.hidden = !D.ppl.length;
    if (!p || !window.DS_PICKBAR) { b.innerHTML = ''; return; }
    if (window.DS_FAMILY && DS_FAMILY.photo) DS_FAMILY.photo.parent = { can: function () { return false; } };
    if (window.DS_FAMILY && DS_FAMILY.topCard) {   /* 모든 화면 같은 프로필 모듈(2026-11-28 대표 「이거 하나만 쓸 거야」) */
      var u = DS_FAMILY.topCard({ cur: 'parent:' + p.id, edit: { attrs: 'data-editp="1"', aria: '프로필 수정', label: '수정' },
        same: function (m) { return m.svc === 'parent' && D.ppl.some(function (x) { return 'parent:' + x.id === m.key; }) ? 'data-pp="' + esc(m.key.slice(7)) + '"' : null; },
        fallback: { key: 'parent:' + p.id, svc: 'parent', name: p.name, pic: '', kind: p.rel || '어르신', line: '', href: '/senior/?p=' + encodeURIComponent(p.id) } });
      if (u) { b.innerHTML = u; return; }
    }
    var age = p.birth ? (new Date().getFullYear() - +p.birth.slice(0, 4)) : 0, m = (p.meds || []).length, w = evs('weight')[0];
    var tg = []; if (age > 0) tg.push(age + '세'); if (m) tg.push('복용 약 ' + m + '가지'); if (w) tg.push(w.kg + 'kg'); if ((p.conds || []).length) tg.push('지병 ' + p.conds.length + '가지');
    var bar = D.ppl.length > 1 || true ? DS_PICKBAR.html({ items: D.ppl.map(function (x) { return { label: x.name, on: x.id === p.id, attrs: 'data-pp="' + esc(x.id) + '"' }; }), add: { attrs: 'data-newp="1"', aria: '모실 분 추가' } }) : '';
    b.innerHTML = DS_PICKBAR.card ? DS_PICKBAR.card({ av: window.GR ? GR.icon('heart', 28) : '', name: p.name, sub: (p.rel || '어르신') + (p.note ? ' · ' + p.note : ''), tags: tg, edit: { attrs: 'data-editp="1"', aria: '프로필 수정' }, bar: '<div class="spmode" role="group" aria-label="누구의 기록인지">' + bar + '</div>' }) : bar;
  }
  function localNote() { var n = $('bbLocal'); if (n && Date.now() >= Date.parse('2026-12-28T00:00:00+09:00') && !n.getAttribute('data-d')) { n.setAttribute('data-d', '1'); n.textContent = '어르신 기록은 지금 이 기기에만 저장되어 있습니다. 설정에서 따로 동의하시면 계정에도 저장해 여러 기기와 초대한 가족이 함께 보실 수 있습니다. 그 전까지는 「파일로 내려받기」로 정기적으로 백업하시길 바랍니다.'; } if (n) n.hidden = !!(window.DS_SENIOR_SYNC && DS_SENIOR_SYNC.on && DS_SENIOR_SYNC.on()); }   /* 계정에 저장하는 분께는 「이 기기에만」 안내를 보이지 않음(2026-11-27 대표) */
  function render() { try { localNote(); } catch (eL) {}
    pbar();
    var p = who(), v = $('view');
    $('tabs').hidden = !p;
    if (!p) { v.innerHTML = vStart(); return; }
    if (!/^(dash|manage|report|set)$/.test(S.tab)) S.tab = 'dash';
    [].forEach.call(document.querySelectorAll('#tabs button'), function (b) { var on = b.getAttribute('data-tab') === S.tab; b.classList.toggle('on', on); b.setAttribute('aria-current', on ? 'page' : 'false'); });
    v.innerHTML = S.tab === 'manage' ? vManage() : S.tab === 'report' ? vReport() : S.tab === 'set' ? vSet() : vDash();
    gsPub();
  }
  function vStart() {
    return '<div class="card" style="gap:12px"><b style="font-size:20px">어느 분의 기록을 시작하시겠습니까?</b><span class="sub">복약 · 병원 일정 · 혈압 · 혈당 · 식사 · 수면 · 방문 기록을 한곳에서 관리합니다.</span>'
      + '<button type="button" class="btn sp" data-newp="1">모실 분 등록하기</button>'
      + '<span class="bb-note">' + (Date.now() >= Date.parse('2026-12-28T00:00:00+09:00') ? '기록은 기본으로 이 기기에 저장됩니다. 따로 동의하시면 계정에도 저장할 수 있습니다.' : '기록은 이 기기에만 저장되며 서버로 보내지 않습니다.') + ' 건강 상태에 대한 판단은 하지 않습니다.</span></div>';   /* 2026-12-28 계정 저장 시작일에 문장이 저절로 바뀜(2026-11-27) */
  }
  function quickBtns() {
    var one = function (t, col) { if (String(t).indexOf('sc:') === 0) { var it = window.DS_SC ? DS_SC.item((who() || {}).sc, t.slice(3)) : { n: '특별한 돌봄', i: 'spark' }; return '<button type="button" data-q="' + esc(t) + '" style="--qc:' + C.sc + '"><span class="qi">' + (window.GR ? GR.icon(it.i, 22) : '') + '</span><b>' + esc(it.n) + '</b></button>'; } return '<button type="button" data-q="' + t + '" style="--qc:' + (col || C[t]) + '"><span class="qi">' + ic(t, 22) + '</span><b>' + TYPES[t][0].replace(' · 돌봄 일지', '') + '</b></button>'; };
    /* 2026-11-28 대표 「반려동물 · 육아와 평준화 · 큼직한 버튼」: 「자주 찾는」 대표 4개 + 「전체 기능 보기」(datasmith-quick.js — 반려동물 · 육아와 같은 모양, 「편집」으로 고름) */
    if (!(window.DS_QUICK && DS_QUICK.four && DS_QUICK.reg)) return '<div class="sn-quick" role="group" aria-label="기록 단추">' + ORDER.map(function (t) { return one(t); }).join('') + (window.DS_SC ? DS_SC.active((who() || {}).sc).map(function (o) { return '<button type="button" data-q="sc:' + esc(o.k) + '" style="--qc:' + C.sc + '"><span class="qi">' + (window.GR ? GR.icon(o.i, 22) : '') + '</span><b>' + esc(o.n) + '</b></button>'; }).join('') : '') + '</div>';
    var SCL = window.DS_SC ? DS_SC.active((who() || {}).sc) : [];
    var ST = 'senior.quick.use', list = ORDER.map(function (t) { return [t, t, TYPES[t][0].replace(' · 돌봄 일지', '')]; }).concat(SCL.map(function (o) { return ['sc:' + o.k, 'sc', o.n]; }));
    var G = [['복약 · 건강 수치', C.med, ['med', 'bp', 'sugar'], ['weight']], ['생활', C.meal, ['meal', 'sleep', 'note'], []], ['병원 · 방문', C.clinic, ['clinic', 'visit'], []]].concat(SCL.length ? [['특별한 돌봄', C.sc, SCL.map(function (o) { return 'sc:' + o.k; }), []]] : []);
    var D4 = ['med', 'bp', 'meal', 'visit'];
    DS_QUICK.reg(ST, { G: function () { return G; }, list: function () { return list; }, four: true, D4: D4, redraw: function () { render(); } });
    var F4 = DS_QUICK.four(ST, list, G, null, D4);
    return (DS_QUICK.head2 ? DS_QUICK.head2(ST) : '') + '<div class="quick sn-quick gq4" role="group" aria-label="자주 찾는 대표 기능">' + F4.map(function (o) { return one(o.key, o.color); }).join('') + '</div>'
      + (DS_QUICK.moreBtn ? DS_QUICK.moreBtn(ST) + DS_QUICK.hidden(ST, F4.map(function (o) { return o.key; })) : '');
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
      var due = !x.ev && x.slot && x.slot <= tm(Date.now());
      return '<button type="button" class="sn-med' + (x.ev ? ' on' : '') + (due ? ' due' : '') + '" data-mck="' + esc(x.m.id) + '|' + esc(x.slot) + '"><i aria-hidden="true">' + (x.ev ? '✓' : '') + '</i><span><b>' + esc(x.slot || '시각 없음') + '</b><small>' + esc(x.m.name) + '</small></span>' + (x.ev ? '<em>' + tm(x.ev.t) + '</em>' : '') + '</button>';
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
    return '<div class="card bb-backup" style="gap:8px" data-no-fold="1"><b style="font-size:15px">기록 백업을 권합니다</b><span class="sub">어르신 기록은 이 기기에만 저장됩니다(2026년 12월 28일부터 동의 후 계정 저장 · 가족과 함께 쓰기 가능). 기기 변경에 대비하여 정기적으로 백업하시길 바랍니다.' + (last ? ' 마지막 백업: ' + esc(dl(dk(new Date(last)))) : ' 아직 백업한 기록이 없습니다.') + '</span><div class="grid2"><button type="button" class="btn sp" data-export="1">파일로 내려받기</button><button type="button" class="btn ghost" data-import="1">파일 불러오기</button></div><input type="file" id="impFile" accept="application/json,.json" hidden></div>';
  }
  function vDash() {
    var p = who(), td = dayEv(TODAY), L = medSlots(p), bp = last('bp'), sg = last('sugar');
    var sm = window.GR ? GR.sum4([
      { n: '복약', v: L.length ? L.filter(function (x) { return x.ev; }).length + '/' + L.length : '-', i: 'pill', c: C.med, attrs: 'data-f="med"' },
      { n: '혈압', v: bp ? bp.sys + '/' + bp.dia : '-', i: 'heart', c: C.bp, attrs: 'data-f="num"' },
      { n: '혈당', v: sg ? sg.mg + '' : '-', i: 'drop', c: C.sugar, attrs: 'data-f="num"' },
      { n: '방문', v: td.filter(function (e) { return e.type === 'visit'; }).length + '회', i: 'home', c: C.visit, attrs: 'data-f="visit"' }]) : '';
    var tl = window.GR ? GR.tl(td.slice().sort(function (a, b) { return b.t - a.t; }).slice(0, 12).map(function (e) { return { t: tm(e.t), ms: e.t, i: TYPES[e.type][1], c: C[e.type], title: TYPES[e.type][0] + ' · ' + evText(e), sub: '', dur: 0, attrs: 'data-ev="' + esc(e.id) + '"' }; })) : '';
    var todayCard = window.GR ? GR.card('오늘 · ' + dl(TODAY), '기록 ' + td.length + '건', sm + (td.length ? tl : '<span class="sub" style="padding:4px 2px">아직 오늘 기록이 없습니다. 위 단추로 기록하시길 바랍니다.</span>')) : '';
    if (!window.DS_WG) return qlCard() + quickBtns() + backupCard() + clinicCard() + medCard(p) + todayCard;
    /* 대시보드 위젯 칸(2026-11-28 대표 「반려동물 · 육아 · 어르신 정보의 질을 평준화 — 어르신은 너무 뭐가 없어」 · 「대시보드 구성 다 위젯화」): 칸을 누르면 그 줄 아래에 자세히 */
    if (!vDash.on) { vDash.on = 1; DS_WG.on('senior', function () { if (S.tab === 'dash') render(); }); }
    var nx = evs('clinic').filter(function (e) { return !e.done && e.t >= new Date(TODAY + 'T00:00:00').getTime(); }).sort(function (a, b) { return a.t - b.t; })[0];
    var ndd = nx ? dayDiff(TODAY, dk(new Date(nx.t))) : null, done = L.filter(function (x) { return x.ev; }).length;
    var bpL = evs('bp').slice(0, 7), vL = evs('visit'), wk0 = new Date(TODAY + 'T00:00:00').getTime() - 6 * 864e5;
    var days = []; for (var i = 6; i >= 0; i--) days.push(dk(new Date(new Date(TODAY + 'T12:00:00').getTime() - i * 864e5)));
    var recD = days.filter(function (d) { return dayEv(d).length; }).length;
    var list = function (arr, empty, q) { return '<div class="card" style="gap:2px">' + (arr.length ? arr.map(row).join('') : '<span class="sub" style="padding:6px 2px">' + empty + '</span>') + '<button type="button" class="btn ghost" data-q="' + q + '" style="margin-top:8px">+ ' + TYPES[q][0].replace(' · 돌봄 일지', '') + ' 기록</button></div>'; };
    var W7 = ['일', '월', '화', '수', '목', '금', '토'], cc0 = window.DS_WHO && p && p.id ? DS_WHO.costCard('parent:' + p.id) : '';
    var wg = DS_WG.grid('senior', [
      { k: 'med', t: '오늘 복약', i: 'pill', c: C.med, v: L.length ? done + '/' + L.length : '등록', s: L.length ? (L.length - done ? '남은 복약 ' + (L.length - done) + '번' : '오늘 복약 모두 체크') : '복용 약을 등록하면 체크', hot: L.length && done < L.length && L.some(function (x) { return !x.ev && x.slot && x.slot <= tm(Date.now()); }), html: medCard(p) },
      { k: 'today', t: '오늘 기록', i: 'note', c: C.visit, v: td.length + '건', s: [bp ? '혈압 ' + bp.sys + '/' + bp.dia : '', sg ? '혈당 ' + sg.mg : ''].filter(Boolean).join(' · ') || '혈압 · 식사 · 수면', html: todayCard },
      { k: 'clinic', t: '병원 일정', i: 'hosp', c: C.clinic, v: nx ? (ndd ? 'D-' + ndd : 'D-DAY') : '없음', s: nx ? dl(dk(new Date(nx.t))) + ([nx.place, nx.dept].filter(Boolean).length ? ' · ' + [nx.place, nx.dept].filter(Boolean).join(' · ') : '') : '다가오는 일정 없음', html: (clinicCard() || '') + list(evs('clinic').slice(0, 5), '등록한 병원 일정이 없습니다.', 'clinic') },
      { k: 'bp', t: '혈압 기록', i: 'heart', c: C.bp, v: bp ? bp.sys + '/' + bp.dia : '—', s: bpL.length ? '최근 ' + bpL.length + '회 기록' : '아직 기록 없음', html: list(bpL, '아직 혈압 기록이 없습니다.', 'bp') },
      { k: 'visit', t: '방문 · 돌봄', i: 'home', c: C.visit, v: vL.filter(function (e) { return e.t >= wk0; }).length + '회', s: '최근 7일 방문', html: list(vL.slice(0, 7), '아직 방문 기록이 없습니다.', 'visit') },
      { k: 'cost', t: '이번 달 비용', i: 'card', c: '#A8432F', v: (cc0.match(/<b>([^<]*)<\/b>/) || ['', ''])[1], s: '이 분을 위한 지출', html: cc0 },
      { k: 'week', t: '최근 7일', i: 'chart', c: C.sugar, v: recD + '/7', s: '기록한 날', html: window.GR ? GR.hero({ k: '최근 7일 기록', v: days.reduce(function (a, d) { return a + dayEv(d).length; }, 0) + '건', chip: '기록한 날 ' + recD + ' / 7', chipC: C.med, chart: GR.area(days.map(function (d) { return dayEv(d).length; }), C.med, days.map(function (d) { return W7[new Date(d + 'T12:00:00').getDay()]; })), attrs: 'data-f="all"' }) : '' }]);
    return qlCard() + quickBtns() + wg + backupCard();
  }
  function row(e) { return '<button type="button" class="bb-row sn-row" data-ev="' + esc(e.id) + '"><span class="ic" aria-hidden="true" style="color:' + C[e.type] + '">' + ic(e.type, 18) + '</span><span class="t"><b>' + (e.type === 'sc' ? esc(scName(e)) : TYPES[e.type][0]) + '</b><span>' + esc(evText(e)) + '</span></span><span class="tm">' + tm(e.t) + '</span></button>'; }
  function vManage() {
    var g = GROUP[S.f] || GROUP.all, L = evs().filter(function (e) { return !g[1] || g[1].indexOf(e.type) >= 0; });
    /* 2026-11-28 대표 「반려동물처럼 맞춰 줘 — 카테고리 디자인」: 묶음 머리 + 색 동그라미 그림 알약(datasmith-fit.css .ds-ip, 반려동물 · 육아와 같은 모양) */
    var GI = { all: ['#6E655B', 'note', '전체 기록'], med: ['#A8432F', 'pill'], num: ['#3F4F86', 'heart'], clinic: ['#8C4A5E', 'hosp'], life: ['#5E7A4C', 'bowl'], visit: ['#3C5A73', 'home'], sc: ['#5E7A4C', 'spark'] };
    var pill = function (k) { var gi = GI[k]; return '<button type="button" class="ds-ip' + (S.f === k ? ' on' : '') + '" data-f="' + k + '" aria-pressed="' + (S.f === k) + '"><span class="ds-ipi" style="background:' + gi[0] + ';color:#fff">' + (window.GR ? GR.icon(gi[1], 16) : '') + '</span>' + (gi[2] || GROUP[k][0]) + '</button>'; };
    var chips = '<div class="ds-ipm sn-sub">' + [['몸 · 건강', ['all', 'med', 'num', 'clinic']], ['생활', ['life', 'visit']]].concat((window.DS_SC && DS_SC.on((who() || {}).sc)) || evs('sc').length ? [['특별한 돌봄', ['sc']]] : []).map(function (g) { return '<div class="ds-ipg"><div class="ds-ipg-h"><span>' + g[0] + '</span></div><div class="ds-ipr" role="group" aria-label="' + g[0] + '">' + g[1].map(pill).join('') + '</div></div>'; }).join('') + '</div>';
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
    var spc = window.DS_SPLIT ? DS_SPLIT.card(evs('clinic').filter(function (e) { return e.cost; }), p && p.name) : '';   /* 진료비 함께 나누기(2026-11-28) */
    return '<div style="display:flex;flex-direction:column;gap:12px">' + spc + h + rg + sg + rk
      + GR.heat(GR.mon(ym.slice(5, 7)) + ' 기록 달력', ym, function (d) { return cnt[d] || 0; }, C.med, function () { return 'data-f="all"'; })
      + (function () { var r = condRes(p); return r ? DS_COND.cardHtml(r, 'human') : '<button type="button" class="card dc-empty" data-editp="1" style="text-align:left"><b style="font-size:15px">지병을 등록하면 관련 기록을 함께 살펴봅니다</b><span class="sub">프로필 수정에서 지병을 고르시길 바랍니다 ›</span></button>'; })()
      + (window.DS_SIGNALS ? DS_SIGNALS.cardHtml('senior') : '')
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
      + tile('spark', C.visit, 'AI로 한 번에 입력', '옮기기', '엑셀 · 수첩 · 메모', 'data-bulk="1" data-ds-new="2026-11-27"')
      + tile('hosp', C.clinic, '지병', (p.conds || []).length + '가지', esc((p.conds || []).slice(0, 2).join(' · ') || '고르면 통계에서 참고'), 'data-editp="1" data-ds-new="2026-11-27"')
      + '</div>'
      + remCard()
      + '<div class="card" style="gap:8px"><b style="font-size:15px">모실 분 추가</b><span class="sub">어르신 두 분처럼 여러 분을 따로 기록할 수 있습니다.</span><button type="button" class="btn ghost" data-newp="1">모실 분 추가</button></div>'
      + (window.DS_SENIOR_SYNC ? DS_SENIOR_SYNC.box() : '<span class="bb-note" style="padding:0 4px">어르신 기록은 이 기기에만 저장되며 서버로 보내지 않습니다.</span>')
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
  var SAVE = function (e) { return '<button type="button" class="btn sp" data-save="1">' + (e ? '수정 저장' : '저장') + '</button>' + (e ? '<button type="button" class="bb-del" data-del="1">이 기록 삭제</button>' : '') + (e && window.DS_CARENOTE && UID ? DS_CARENOTE.btn('parent', UID, e.id, (TYPES[e.type] || ['기록'])[0] + ' 기록', 'btn ghost') : ''); };   /* 말풍선(2026-11-28 — 서버가 허락한 날부터 보임) */
  function form(type, e, k) {
    S.edit = { type: type, id: e ? e.id : null, k: type === 'sc' ? (e ? e.k : k) : '' };
    var p = who(), x = e || {}, b = '';
    if (type === 'med') {
      var M = p.meds || [];
      b = (M.length ? F('fMed', '약', '<select id="fMed">' + M.map(function (m) { return '<option value="' + esc(m.id) + '"' + (x.medId === m.id ? ' selected' : '') + '>' + esc(m.name) + '</option>'; }).join('') + '<option value=""' + (e && !x.medId ? ' selected' : '') + '>직접 입력</option></select>') : '')
        + F('fName', M.length ? '직접 입력(목록에 없는 약)' : '약 이름', inp('fName', x.medId ? '' : x.name, '(예시) 아침 약'))
        + F('fSlot', '복용 시각(처방대로)', '<input id="fSlot" type="time" value="' + esc(x.slot || '') + '">') + nowIn(x.t)
        + '<span class="bb-note">처방대로 드신 것을 체크하는 기록입니다. 약의 양 · 시각을 권하지 않습니다.</span>';
    } else if (type === 'clinic') {
      b = nowIn(x.t || (Date.now() + 864e5)) + F('fPlace', '병원 이름', inp('fPlace', x.place, '(예시) 동네 내과'))
        + F('fDept', '진료과 · 목적', inp('fDept', x.dept, '(예시) 정기 진료')) + F('fCost', '진료비 (선택)', inp('fCost', x.cost ? won(x.cost) : '', '0', 'numeric')) + (window.DS_SPLIT ? (DS_SPLIT.read.prev = x.split && x.split.ppl, DS_SPLIT.formHTML(x.split)) : '')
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
    else if (type === 'sc') { b = (window.DS_SC ? DS_SC.formHTML(S.edit.k, e, p.sc) : '') + nowIn(x.t); }
    openSheet((type === 'sc' ? esc(scName({ k: S.edit.k, p: p.id })) : TYPES[type][0]) + (e ? ' 수정' : ' 기록'), '<div class="fm">' + b + SAVE(e) + '</div>');
    if ($('fCost')) $('fCost').addEventListener('input', function () { var c = this.value.replace(/[^0-9]/g, ''); this.value = c ? won(+c) : ''; if (window.DS_SPLIT) DS_SPLIT.input(this); });
    if ($('spRows')) $('spRows').addEventListener('input', function (ev) { if (window.DS_SPLIT) DS_SPLIT.input(ev.target); });
  }
  function readForm() {
    var t = S.edit.type, o = { type: t, t: whenOf() }, p = who();
    var need = function (v, m) { if (v == null || v === '') { toast(m); throw 0; } return v; };
    if (t === 'med') { var mid = $('fMed') ? $('fMed').value : '', mm = (p.meds || []).filter(function (m) { return m.id === mid; })[0]; o.medId = mm ? mm.id : ''; o.name = mm ? mm.name : need(($('fName').value || '').trim(), '약 이름을 넣어 주시길 바랍니다.'); o.slot = $('fSlot').value || ''; }
    else if (t === 'clinic') { o.place = $('fPlace').value.trim(); o.dept = $('fDept').value.trim(); o.cost = num($('fCost').value) || 0; o.memo = $('fMemo').value.trim(); o.done = $('fDone').checked; if (!o.place && !o.dept) { toast('병원 이름이나 진료과를 넣어 주시길 바랍니다.'); throw 0; } if (window.DS_SPLIT) { var sp = DS_SPLIT.read(o.cost); if (sp && sp.err) { toast(sp.err); throw 0; } if (sp && !o.cost) { toast('나누려면 진료비를 넣어 주시길 바랍니다.'); throw 0; } o.split = sp; } }
    else if (t === 'bp') { o.sys = need(num($('fSys').value), '수축기 값을 넣어 주시길 바랍니다.'); o.dia = need(num($('fDia').value), '이완기 값을 넣어 주시길 바랍니다.'); o.pulse = num($('fPulse').value); }
    else if (t === 'sugar') { o.mg = need(num($('fMg').value), '혈당 값을 넣어 주시길 바랍니다.'); o.when = segv('when'); }
    else if (t === 'weight') { o.kg = need(num($('fKg').value), '체중을 넣어 주시길 바랍니다.'); }
    else if (t === 'meal') { o.when = segv('when'); o.amt = segv('amt'); o.memo = $('fMemo').value.trim(); }
    else if (t === 'sleep') { o.h = num($('fH').value); o.q = segv('q'); o.memo = $('fMemo').value.trim(); }
    else if (t === 'note') { o.text = need(($('fText').value || '').trim(), '메모를 넣어 주시길 바랍니다.'); }
    else if (t === 'visit') { o.who = $('fWho').value.trim(); o.mins = num($('fMins').value); o.acts = multiv('acts'); o.memo = $('fMemo').value.trim(); if (!o.who && !o.acts.length) { toast('다녀가신 분이나 한 일을 넣어 주시길 바랍니다.'); throw 0; } }
    else if (t === 'sc') { var r = window.DS_SC ? DS_SC.read(S.edit.k) : { err: '잠시 뒤 다시 시도해 주시길 바랍니다.' }; if (r.err) { toast(r.err); throw 0; } Object.keys(r).forEach(function (kk) { o[kk] = r[kk]; }); }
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
  function goLedger(o, ref) { try { var wp = o && o.p ? { id: o.p } : who(); localStorage.setItem('ds.qa.cmd', JSON.stringify({ t: '병원비 ' + won(o.cost) + '원', at: Date.now(), who: wp && wp.id ? 'parent:' + wp.id : '' })); } catch (e) {} if (ref) { ref.sentAt = Date.now(); save(); } location.href = '/ledger/'; }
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
      + '<div class="fld"><span class="lbl">지병 (선택)</span><div class="dc-chips" id="pConds">' + condChips(S.condTmp = (p.conds || []).slice()) + '</div><button type="button" class="btn ghost" data-pcond="1">지병 고르기</button><span class="bb-note">고른 지병과 관련된 기록의 흐름을 통계에서 참고로 보여 드립니다. 진단하지 않습니다.</span></div>'
      + (window.DS_SC ? DS_SC.profHTML(p.sc) : '')
      + '<button type="button" class="btn sp" data-psave="1">' + (p.id ? '수정 저장' : '등록') + '</button>' + (p.id ? '<button type="button" class="bb-del" data-pdel="1">이 분의 기록장 삭제</button>' : '') + '</div>');
  }
  function condChips(L) { return (L || []).length ? L.map(function (n) { return '<span>' + esc(n) + '</span>'; }).join('') : '<span style="background:transparent;color:var(--u-mid);font-weight:500;padding:0">고른 지병이 없습니다</span>'; }
  function personSave() {
    var nm = ($('pName').value || '').trim(); if (!nm) return toast('이름이나 호칭을 넣어 주시길 바랍니다.');
    var y = ($('pBirth').value || '').replace(/[^0-9]/g, ''), o = { name: nm, rel: $('pRel').value.trim(), birth: y.length === 4 ? y + '-01-01' : '', note: $('pNote').value.trim(), conds: (S.condTmp || []).slice(0, 30) };
    var p0 = S.edit.id ? D.ppl.filter(function (x) { return x.id === S.edit.id; })[0] : null, sc = window.DS_SC ? DS_SC.profRead(p0 && p0.sc) : (p0 && p0.sc); if (sc) o.sc = sc;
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
      } catch (e) { toast('가록 어르신 돌봄에서 내려받은 파일이 아닙니다.'); } };
    r.readAsText(file);
  }
  function sheetSvc() {   /* 2026-11-27 대표 「메뉴 디자인 통일」: 살림 · 육아 · 반려동물 화면과 같은 차례 · 같은 모양 */
    var L = [['/pet/', '반려동물', '건강 · 산책 · 투약 기록', 'pet'], ['/baby/', '육아', '아기 · 예비 엄마 기록', 'baby'], ['', '어르신', '지금 보고 있는 화면', 'senior'], ['/ledger/', '살림', '돌봄 비용 · 수입 · 지출 · 일정', 'asset']];
    openSheet('어디로 가시겠습니까?', (window.GR && GR.svc ? '<a class="opt gsw-glance" href="/ledger/?go=glance" style="text-decoration:none;color:inherit">' + GR.svc('glance', '오늘', '돌봄 소식 · 할 일 · 건강 수첩', false) + '</a>' : '') + L.filter(function (x) { return !(x[3] === 'asset' && window.DS_WHO && DS_WHO.salimHidden()); }).map(function (x) {
      var inner = window.GR && GR.svc ? GR.svc(x[3], x[1], x[2], !x[0]) : '<span style="flex:1;display:flex;flex-direction:column"><b style="font-size:16.5px">' + x[1] + '</b><span class="sub">' + x[2] + '</span></span>';
      return x[0] ? '<a class="opt" href="' + x[0] + '" style="text-decoration:none;color:inherit">' + inner + '</a>' : '<div class="opt on">' + inner + '</div>';
    }).join(''));
  }

  /* ---------- 한 줄 기록 · AI로 한 번에 입력(2026-11-27 대표 「어르신에도 한 줄 기록 · 한 번에 등록 · 연계될 수 있는 모든 기능」) ----------
     한 줄: 「혈압 130/85」 「어머니 아침 약 드심」 「내일 오후 2시 내과 진료」처럼 쓰면 칸을 채운 창을 엽니다. 저장은 이용자가 누릅니다(바로 저장하지 않음).
     이름 · 호칭(등록한 분)이 앞에 있으면 그 분의 기록장으로 바꿉니다. 진료비가 있으면 저장 뒤 「살림에 진료비 기록」으로 이어집니다.
     한 번에: AI가 돌려준 결과를 붙여 넣으면 종류마다 세어 보여 주고, 「넣기」를 눌러야 이 기기에 저장합니다. 있던 기록은 바꾸지 않고 같은 기록은 뺍니다.
     정상 · 위험 판단, 약의 양 · 시각 권유를 하지 않습니다. 모양은 육아와 같은 #ds-qa 묶음(baby/app.css). */
  var QRK = 'sn.qa.recent';
  function qlRecent() { try { var a = JSON.parse(localStorage.getItem(QRK) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function qlRecentPut(t) { var a = qlRecent().filter(function (x) { return x !== t; }); a.unshift(t); try { localStorage.setItem(QRK, JSON.stringify(a.slice(0, 8))); } catch (e) {} }
  function qlRecentHTML() { var a = qlRecent(); if (!a.length) return ''; return '<div id="ds-qa-recent"><div class="lh"><span class="lb">최근 기록</span><button type="button" class="ed" data-qrc-edit="1">' + (S.qrcEdit ? '완료' : '수정') + '</button></div><div class="cs">' + a.map(function (x) { return '<button type="button" ' + (S.qrcEdit ? 'data-qrc-del="' + esc(x) + '" aria-label="' + esc(x) + ' 삭제">' + esc(x) + ' ×' : 'data-qrc="' + esc(x) + '">' + esc(x)) + '</button>'; }).join('') + '</div></div>'; }
  function qlCard() {
    return '<div id="ds-qa-slot" data-ds-new="2026-11-27"><p id="ds-qa-head"><b>한 줄 기록</b><span>예: 혈압 130/85 · 아침 약 드심 · 점심 절반 드심</span></p>'
      + '<form id="ds-qa" data-v="2" role="search" aria-label="한 줄로 바로 기록"><input id="ds-qa-in" type="text" maxlength="80" autocomplete="off" enterkeyhint="done" placeholder="예: 혈압 130/85" aria-label="한 줄로 바로 기록" aria-describedby="ds-qa-msg"><button type="submit">기록</button></form>'
      + '<p id="ds-qa-msg" role="status" aria-live="polite"><button type="button" class="ds-qa-how" data-qhow="1">사용법 보기</button></p>'
      + qlRecentHTML() + '</div>';
  }
  var QEX = [['혈압 130/85 맥박 72', '혈압'], ['공복 혈당 110', '혈당'], ['식후 혈당 145', '혈당'], ['체중 58.2', '체중'], ['아침 약 드심', '복약'], ['저녁 8시 혈압약', '복약'],
    ['점심 절반 드심', '식사'], ['저녁 죽 조금 드심', '식사'], ['7시간 주무심', '수면'], ['밤에 자주 깸', '수면'], ['내일 오후 2시 내과 진료', '병원 일정'], ['정형외과 진료비 15,000원', '병원 일정'],
    ['요양보호사 3시간 방문 목욕', '방문 · 돌봄 일지'], ['큰딸 다녀감 병원 동행', '방문 · 돌봄 일지'], ['오후에 산책하시고 기분 좋으심', '하루 메모']];
  function qlHow() {
    openSheet('한 줄 기록 사용법', '<span class="sub">누르면 입력 칸에 넣어 드립니다. 「어머니 혈압 130/85」처럼 등록한 분의 이름 · 호칭을 앞에 쓰면 그 분의 기록장에 남깁니다. 「아침 7시」 「30분 전」 「어제」처럼 때를 함께 쓰면 그대로 채웁니다.</span>'
      + '<div class="bb-qex">' + QEX.map(function (x) { return '<button type="button" data-qex="' + esc(x[0]) + '"><b>' + esc(x[0]) + '</b><small>' + esc(x[1]) + '</small></button>'; }).join('') + '</div>'
      + '<div class="card" style="gap:6px"><b style="font-size:15px">쓰던 기록이 많으면</b><span class="sub">엑셀 · 수첩 · 메모에 남겨 둔 기록은 「AI로 한 번에 입력」으로 한 번에 옮길 수 있습니다.</span><button type="button" class="btn ghost" data-bulk="1">AI로 한 번에 입력</button></div>');
  }
  function qlName(o) { return o.type === 'sc' ? scName({ k: o.k, p: (o.pp || who() || {}).id }) : o.type ? TYPES[o.type][0] : ''; }
  function qlPreview(v) { var m = $('ds-qa-msg'); if (!m) return; var o = v && v.trim() ? qlParse(v) : null; m.innerHTML = !v || !v.trim() ? '<button type="button" class="ds-qa-how" data-qhow="1">사용법 보기</button>' : o ? '<span class="fx">→ ' + esc((o.pp ? o.pp.name + ' · ' : '') + qlName(o)) + '</span> 창을 엽니다. 확인하고 저장하시면 됩니다.' : '무엇을 기록할지 아직 알아보지 못했습니다. 예: 혈압 130/85'; }
  /* 때 읽기: 어제 · 그제 · 내일 · 모레 · N일 전/후 · 오전/오후 N시(반 · N분) · N분/시간 전 */
  function qlTime(t) {
    var now = new Date(), m, day = null, raw = [], fut = false;
    if ((m = /(\d{1,3})\s*분\s*전/.exec(t))) return { at: now.getTime() - (+m[1]) * 60000, raw: [m[0]] };
    if ((m = /(\d{1,2})\s*시간\s*전/.exec(t))) return { at: now.getTime() - (+m[1]) * 3600000, raw: [m[0]] };
    if ((m = /(그제|그저께|어제|오늘|내일|모레)/.exec(t))) { day = { 그제: -2, 그저께: -2, 어제: -1, 오늘: 0, 내일: 1, 모레: 2 }[m[1]]; raw.push(m[0]); fut = day > 0; }
    else if ((m = /(\d{1,2})\s*일\s*(전|뒤|후)/.exec(t))) { day = (m[2] === '전' ? -1 : 1) * +m[1]; raw.push(m[0]); fut = day > 0; }
    else if ((m = /(\d{1,2})\s*월\s*(\d{1,2})\s*일/.exec(t))) { var dd = new Date(now.getFullYear(), +m[1] - 1, +m[2], 12); day = Math.round((dd - new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12)) / 864e5); raw.push(m[0]); fut = day > 0; }
    var h = null, mi = 0;
    if ((m = /(새벽|오전|오후|아침|낮|저녁|밤)?\s*(\d{1,2})\s*시(?!간)(?:\s*(반)|\s*(\d{1,2})\s*분)?/.exec(t))) {
      h = +m[2]; mi = m[3] ? 30 : m[4] ? +m[4] : 0; var ap = m[1] || '';
      if (h > 23 || mi > 59) h = null; else { if (/오후|저녁|밤/.test(ap) && h < 12) h += 12; if (/새벽|오전|아침/.test(ap) && h === 12) h = 0; if (!ap && h >= 1 && h <= 6) h += 12; raw.push(m[0]); }
    }
    if (day == null && h == null) return null;
    var d = new Date(); d.setDate(d.getDate() + (day || 0)); if (h != null) d.setHours(h, mi, 0, 0); else d.setHours(day ? 12 : d.getHours(), day ? 0 : d.getMinutes(), 0, 0);
    if (day == null && h != null && d.getTime() > now.getTime() + 300000 && !fut) { /* 시각만 쓴 기록은 지난 시각으로(병원 일정은 아래에서 다시 봄) */ d.setDate(d.getDate() - 1); }
    return { at: d.getTime(), raw: raw, day: day, h: h };
  }
  function qlWho(r) {
    var hit = null; D.ppl.forEach(function (p) { [p.name, p.rel].forEach(function (n) { n = String(n || '').trim(); if (n && n.length >= 2 && !hit && r.indexOf(n) >= 0) hit = { p: p, raw: n }; }); });
    return hit;
  }
  function qlParse(raw) {
    var t = String(raw || '').replace(/\s+/g, ' ').trim(); if (!t || !who()) return null;
    var w = qlTime(t), r = t; (w ? w.raw : []).forEach(function (x) { r = r.replace(x, ' '); });
    var wp = qlWho(r); if (wp) r = r.replace(wp.raw, ' ');
    r = r.replace(/\s+/g, ' ').trim();
    var o = { fill: {}, seg: {}, multi: {}, at: w ? w.at : null, pp: wp ? wp.p : null }, n = function (re) { var m = re.exec(r); return m ? m[1] : ''; };
    var money = (function () { var m = /(\d[\d,]*)\s*(만\s*원|만|천\s*원|원)/.exec(r); if (!m) return 0; var v = +m[1].replace(/,/g, ''); return /만/.test(m[2]) ? v * 10000 : /천/.test(m[2]) ? v * 1000 : v; })();
    var scP = wp ? wp.p : who(), scK = window.DS_SC ? DS_SC.guess(r, scP && scP.sc) : null;   /* 특별한 돌봄(켠 분 · 고른 항목만) */
    if (scK) { var sf = DS_SC.fill(scK, r); o.type = 'sc'; o.k = scK; o.fill = sf.fill; o.seg = sf.seg; o.multi = sf.multi; return o; }
    var bp = /(\d{2,3})\s*\/\s*(\d{2,3})/.exec(r);
    if (/혈압/.test(r) || (bp && !/혈당/.test(r))) { o.type = 'bp'; if (bp) { o.fill.fSys = bp[1]; o.fill.fDia = bp[2]; } var pl = n(/(?:맥박|심박)\s*(\d{2,3})/); if (pl) o.fill.fPulse = pl; return o; }
    if (/혈당|당\s*수치/.test(r)) { o.type = 'sugar'; var mg = n(/(\d{2,3})/); if (mg) o.fill.fMg = mg; var sw = /공복/.test(r) ? '공복' : /식전/.test(r) ? '식전' : /식후|밥\s*먹고/.test(r) ? '식후' : /자기\s*전|취침/.test(r) ? '자기 전' : ''; if (sw) o.seg.when = sw; return o; }
    if (/체중|몸무게|kg|키로/.test(r)) { o.type = 'weight'; var kg = n(/(\d{2,3}(?:\.\d+)?)/); if (kg) o.fill.fKg = kg; return o; }
    if (/병원|진료|내과|외과|의원|치과|안과|한의원|검진|검사|예약|진료비|약국/.test(r) && !/약\s*(?:드심|드셨|먹)/.test(r)) {
      o.type = 'clinic'; var dept = /([가-힣]{0,6}(?:내과|외과|의학과|의원|치과|안과|이비인후과|피부과|비뇨의학과|정신건강의학과|한의원|병원))/.exec(r);
      if (dept) o.fill.fDept = dept[1]; var pur = /(정기\s*진료|검진|검사|재진|초진|진료)/.exec(r); if (pur && !o.fill.fDept) o.fill.fDept = pur[1];
      if (money) o.fill.fCost = won(money); var memo = r.replace(/(\d[\d,]*)\s*(만\s*원|만|천\s*원|원)/, ' ').replace(dept ? dept[1] : '', ' ').replace(/진료비/, ' ').replace(/\s+/g, ' ').trim(); if (memo && memo !== o.fill.fDept) o.fill.fMemo = memo;
      if (/마쳤|다녀왔|받았|끝/.test(r) || money) o.done = 1;
      if (w && w.day == null && w.h != null) { var d2 = new Date(); d2.setHours(w.h, 0, 0, 0); if (!o.done && d2.getTime() < Date.now()) d2.setDate(d2.getDate() + 1); o.at = d2.getTime(); }
      if (!o.at && !o.done) o.at = Date.now() + 864e5;
      return o; }
    if (/요양\s*보호사|방문|다녀감|다녀가|다녀갔|오셨|왔다\s*감|돌봄/.test(r)) { o.type = 'visit';
      var wh = /(요양\s*보호사|간병인|방문\s*간호사|큰딸|작은딸|큰아들|작은아들|딸|아들|며느리|사위|손주|손녀|손자|이웃)/.exec(r); if (wh) o.fill.fWho = wh[1];
      var mins = (+n(/(\d+(?:\.\d+)?)\s*시간/) || 0) * 60 + (+n(/(\d+)\s*분/) || 0); if (mins) o.fill.fMins = String(Math.round(mins));
      var acts = VACT.filter(function (a) { return a.split(' · ').some(function (k) { return r.indexOf(k) >= 0; }) || (a === '병원 동행' && /동행/.test(r)) || (a === '말벗' && /이야기|대화/.test(r)) || (a === '외출 · 산책' && /외출|산책/.test(r)) || (a === '식사 도움' && /식사/.test(r)) || (a === '복약 확인' && /약/.test(r)); });
      if (acts.length) o.multi.acts = acts; return o; }
    if (/약|복약|복용/.test(r)) { o.type = 'med'; var p = wp ? wp.p : who(), hitM = (p.meds || []).filter(function (m) { return m.name && r.indexOf(m.name) >= 0; })[0];
      if (hitM) o.fill.fMed = hitM.id; else { var mn = r.replace(/드심|드셨(?:어요|어|음|다|습니다)?|먹었(?:어요|어|음|다)?|드렸(?:어|음|다)?|(?:기록|체크)\s*(?:해\s*줘|해\s*주세요|해)?|해\s*줘|복용|복약|챙겨\s*드림/g, ' ').replace(/\s+/g, ' ').trim(); if (mn) { o.fill.fName = mn; o.fill.fMed = ''; } }
      if (w && w.h != null) o.fill.fSlot = pad(new Date(w.at).getHours()) + ':' + pad(new Date(w.at).getMinutes()); return o; }
    if (/식사|드심|드셨|아침|점심|저녁|간식|죽|밥|끼니/.test(r) && !/주무|잠|수면/.test(r)) { o.type = 'meal';
      var mw = /아침/.test(r) ? '아침' : /점심/.test(r) ? '점심' : /저녁/.test(r) ? '저녁' : /간식/.test(r) ? '간식' : ''; if (mw) o.seg.when = mw;
      var ma = /안\s*드|거르|못\s*드|안\s*먹/.test(r) ? '안 드심' : /절반|반\s*(?:그릇|공기)|반만/.test(r) ? '절반' : /조금|약간|몇\s*숟/.test(r) ? '조금' : /다\s*드|전부|한\s*그릇/.test(r) ? '다 드심' : ''; if (ma) o.seg.amt = ma;
      var mm = r.replace(/아침|점심|저녁|간식|식사|드심|드셨(?:어요|음|다)?|절반|조금|안\s*드심|다\s*드심|전부/g, ' ').replace(/\s+/g, ' ').trim(); if (mm) o.fill.fMemo = mm; return o; }
    if (/주무|잠|수면|깸|깨셨|뒤척/.test(r)) { o.type = 'sleep'; var hh = n(/(\d+(?:\.\d+)?)\s*시간/); if (hh) o.fill.fH = hh; var sq = /자주\s*깨|자주\s*깸|여러\s*번\s*깨/.test(r) ? '자주 깸' : /뒤척/.test(r) ? '뒤척임' : /잘\s*주무|푹/.test(r) ? '잘 주무심' : ''; if (sq) o.seg.q = sq; return o; }
    o.type = 'note'; o.fill.fText = r.replace(/메모|일지/g, '').trim() || t; return o;
  }
  function qlGo() {
    var inp = $('ds-qa-in'); if (!inp) return; var v = inp.value.trim(); if (!v) { inp.focus(); return toast('한 줄로 적어 주시길 바랍니다. 예: 혈압 130/85'); }
    var o = qlParse(v); if (!o) return toast('먼저 「모실 분 등록하기」로 기록장을 만드시길 바랍니다');
    inp.value = ''; qlRecentPut(v); qlPreview('');
    if (o.pp && o.pp.id !== D.cur) { D.cur = o.pp.id; save(); render(); }
    form(o.type, null, o.k);
    Object.keys(o.fill).forEach(function (id) { var el = $(id); if (el && o.fill[id] != null) el.value = o.fill[id]; });
    Object.keys(o.seg).forEach(function (nm) { var b = document.querySelector('[data-seg="' + nm + '"] [data-v="' + o.seg[nm] + '"]'); if (b) [].forEach.call(b.parentNode.children, function (x) { x.classList.toggle('on', x === b); }); });
    Object.keys(o.multi).forEach(function (nm) { o.multi[nm].forEach(function (v2) { var b = document.querySelector('[data-multi="' + nm + '"] [data-v="' + v2 + '"]'); if (b) b.classList.add('on'); }); });
    if (o.done && $('fDone')) $('fDone').checked = true;
    if (o.at) { var d = new Date(o.at); if ($('fD')) $('fD').value = dk(d); if ($('fT')) $('fT').value = tm(d); }
  }
  /* 홈(「오늘」) 한 줄 기록에서 넘어온 글(datasmith-qa.js — ds.senior.ql, 2분 안의 글만 한 번 읽고 지움). 칸을 채운 창만 열고 저장은 이용자가 누릅니다. */
  function homeQl() {
    var v = null; try { v = JSON.parse(localStorage.getItem('ds.senior.ql') || 'null'); localStorage.removeItem('ds.senior.ql'); } catch (e) {}
    if (!v || !v.t || !(Date.now() - (+v.at || 0) < 120000)) return;
    if (!who()) return toast('먼저 「모실 분 등록하기」로 기록장을 만드시길 바랍니다. 「' + String(v.t).slice(0, 30) + '」은 그 뒤에 다시 기록하시면 됩니다');
    setTimeout(function () { var inp = $('ds-qa-in'); if (!inp) return; inp.value = String(v.t).slice(0, 80); qlPreview(inp.value); qlGo(); }, 300);
  }
  var BULK = [['복약 기록', '시각(YYYY-MM-DD HH:MM, 필수) · 약 이름(필수)'], ['혈압 기록', '시각(필수) · 수축기(숫자, 필수) · 이완기(숫자, 필수) · 맥박(숫자)'],
    ['혈당 기록', '시각(필수) · 혈당(숫자, mg/dL, 필수) · 측정 때(공복 · 식전 · 식후 · 자기 전 중 하나)'], ['체중 기록', '날짜(필수) · 체중kg(숫자, 필수)'],
    ['식사 기록', '시각(필수) · 끼니(아침 · 점심 · 저녁 · 간식 중 하나) · 드신 양(다 드심 · 절반 · 조금 · 안 드심 중 하나) · 메모'], ['수면 기록', '날짜(필수) · 시간(숫자, 주무신 시간) · 잠(잘 주무심 · 뒤척임 · 자주 깸 중 하나) · 메모'],
    ['병원 일정', '날짜(필수, 시각이 있으면 YYYY-MM-DD HH:MM) · 병원 · 진료과 · 진료비(숫자) · 메모 · 마침(예 · 아니오) — 병원이나 진료과 중 하나는 필수'],
    ['방문 기록', '시각(필수) · 다녀가신 분 · 분(숫자, 머문 시간) · 한 일(식사 도움 · 목욕 · 위생 · 청소 · 정리 · 말벗 · 병원 동행 · 외출 · 산책 · 복약 확인 중에서, 쉼표로) · 메모 — 다녀가신 분이나 한 일 중 하나는 필수'],
    ['하루 메모', '날짜(필수) · 내용(필수)']];
  function bulkPrompt() {
    var L = [];
    L.push('함께 올린 자료(엑셀 · CSV · 사진 · 수첩 · 메모 · 문서)에서 어르신 돌봄 기록을 찾아, 아래 형식의 JSON 하나로만 답해 주시길 바랍니다. 설명 없이 JSON만, 코드 블록 하나로 답합니다.');
    L.push(''); L.push('[형식] 기록 종류 이름을 키로, 그 종류의 기록 배열을 값으로 둡니다. 자료에 없는 종류는 빼도 됩니다.');
    L.push('{ "혈압 기록": [ { "시각": "2026-11-01 08:10", "수축기": 132, "이완기": 84, "맥박": 70 } ], "복약 기록": [ { "시각": "2026-11-01 08:00", "약 이름": "아침 약" } ] }');
    L.push(''); L.push('[기록 종류와 칸] 칸 이름은 아래 그대로 씁니다. 「필수」 칸이 없는 기록은 넣지 않습니다.');
    BULK.forEach(function (x) { L.push('■ ' + x[0] + ': ' + x[1]); });
    L.push(''); L.push('[규칙]');
    L.push('1. 자료에 실제로 있는 값만 옮깁니다. 없는 값을 짐작해서 채우지 않습니다.');
    L.push('2. 시각을 모르면 그날 12:00으로 적습니다. 날짜만 있는 칸은 YYYY-MM-DD 로 적습니다.');
    L.push('3. 숫자에는 단위 · 쉼표를 붙이지 않습니다(예: 132, 58.2, 15000).');
    L.push('4. 정상 · 위험 같은 판단이나 진단을 덧붙이지 않습니다.');
    L.push('5. 전화번호 · 주소 · 이메일 · 주민등록번호 같은 개인 정보는 옮기지 않습니다.');
    return L.join('\n');
  }
  function bulkForm() {
    if (!who()) return toast('먼저 「모실 분 등록하기」로 기록장을 만드시길 바랍니다');
    openSheet('AI로 한 번에 입력', '<span class="sub">' + esc(who().name) + '님의 복약 · 혈압 · 혈당 · 체중 · 식사 · 수면 · 병원 일정 · 방문 · 하루 메모를 한 번에 넣습니다.</span>'
      + '<ol class="bb-steps"><li><b>명령어 복사</b><span>아래 단추를 누릅니다</span></li><li><b>AI 도구에 첨부</b><span>쓰던 엑셀 · 수첩 사진 · 메모와 복사한 명령어를 함께 AI 도구에 첨부합니다</span></li><li><b>결과 붙여 넣기</b><span>AI가 돌려준 결과를 붙여 넣고 「확인 후 입력」을 누릅니다</span></li></ol>'
      + '<button type="button" class="btn ghost" data-bulkcopy="1">명령어 복사</button>'
      + '<div class="fld"><textarea id="snBulk" rows="6" placeholder="AI가 돌려준 결과를 여기에 붙여 넣습니다" style="font-size:13px"></textarea></div>'
      + '<div id="snBulkSum"></div><button type="button" class="btn sp" data-bulkcheck="1">확인 후 입력</button>'
      + '<span class="bb-note">붙여 넣으면 종류마다 세어 보여 드리고, 「넣기」를 눌러야 이 기기에 저장됩니다. 있던 기록은 바꾸지 않고, 같은 기록이 이미 있으면 빼고 넣습니다. 복사한 명령어와 올린 파일은 가록이 아니라 내가 고른 AI 서비스로 보내지며 그 서비스의 정책을 따릅니다. 건강 기록이 담긴 파일은 올리기 전에 한 번 더 살펴보시길 바랍니다.</span>');
  }
  function bulkTime(s) {
    s = String(s == null ? '' : s).trim(); var m = /^(\d{4})[-.\/](\d{1,2})[-.\/](\d{1,2})(?:[ T](\d{1,2}):(\d{2}))?/.exec(s); if (!m) return null;
    var d = new Date(+m[1], +m[2] - 1, +m[3], m[4] != null ? +m[4] : 12, m[5] != null ? +m[5] : 0); return isNaN(d) ? null : d.getTime();
  }
  function bulkRead(txt) {
    var s = String(txt || '').replace(/^[\s\S]*?```(?:json)?/i, '').replace(/```[\s\S]*$/, '').trim() || String(txt || '').trim(), j;
    try { j = JSON.parse(s); } catch (e) { var a = s.indexOf('{'), b = s.lastIndexOf('}'); try { j = JSON.parse(s.slice(a, b + 1)); } catch (e2) { return null; } }
    if (!j || typeof j !== 'object' || Array.isArray(j)) return null;
    var out = [], skip = 0, soon = Date.now() + 864e5, p = who();
    var g = function (r, ks) { for (var i = 0; i < ks.length; i++) if (r[ks[i]] != null && r[ks[i]] !== '') return r[ks[i]]; return ''; };
    var str = function (r, ks, n) { return String(g(r, ks) || '').trim().slice(0, n); }, pick = function (v, L) { v = String(v || ''); return L.filter(function (x) { return v.indexOf(x) >= 0; })[0] || ''; };
    Object.keys(j).forEach(function (key) { var rows = Array.isArray(j[key]) ? j[key] : [], k = String(key).replace(/\s/g, '');
      rows.forEach(function (r) { if (!r || typeof r !== 'object') { skip++; return; } var e = null, t = bulkTime(g(r, ['시각', '시간', '날짜']));
        var past = t && t <= soon;
        if (/복약|약/.test(k) && !/병원/.test(k)) { var mn = str(r, ['약이름', '약 이름', '이름'], 40); if (past && mn) { var mm = (p.meds || []).filter(function (m) { return m.name === mn; })[0]; e = { type: 'med', t: t, medId: mm ? mm.id : '', name: mn, slot: '' }; } }
        else if (/혈압/.test(k)) { var sy = num(g(r, ['수축기'])), di = num(g(r, ['이완기'])); if (past && sy > 40 && sy < 300 && di > 20 && di < 200) e = { type: 'bp', t: t, sys: sy, dia: di, pulse: num(g(r, ['맥박'])) }; }
        else if (/혈당/.test(k)) { var mg = num(g(r, ['혈당'])); if (past && mg > 10 && mg < 1000) e = { type: 'sugar', t: t, mg: mg, when: pick(g(r, ['측정때', '측정 때']), SUGW) }; }
        else if (/체중|몸무게/.test(k)) { var kg = num(g(r, ['체중kg', '체중', '몸무게'])); if (past && kg > 10 && kg < 250) e = { type: 'weight', t: t, kg: kg }; }
        else if (/식사/.test(k)) { var mw = pick(g(r, ['끼니']), MEALW), ma = pick(g(r, ['드신양', '드신 양']), MEALA), me = str(r, ['메모'], 60); if (past && (mw || ma || me)) e = { type: 'meal', t: t, when: mw, amt: ma, memo: me }; }
        else if (/수면|잠/.test(k)) { var hh = num(g(r, ['시간'])), q = pick(g(r, ['잠']), SLQ), sm = str(r, ['메모'], 60); if (past && (hh > 0 && hh <= 24 || q || sm)) e = { type: 'sleep', t: t, h: hh > 0 && hh <= 24 ? hh : null, q: q, memo: sm }; }
        else if (/병원|진료/.test(k)) { var pl = str(r, ['병원'], 40), dp = str(r, ['진료과', '목적'], 40); if (t && (pl || dp)) { var dn = String(g(r, ['마침']) || ''); e = { type: 'clinic', t: t, place: pl, dept: dp, cost: Math.max(0, Math.round(num(g(r, ['진료비'])) || 0)), memo: str(r, ['메모', '내용'], 120), done: /예|네|o|y|true|마침/i.test(dn) || (t < Date.now() && !/아니/.test(dn)) }; } }
        else if (/방문|돌봄/.test(k)) { var wo = str(r, ['다녀가신분', '다녀가신 분', '방문자'], 40), ac = String(g(r, ['한일', '한 일']) || ''), acts = VACT.filter(function (a) { return a.split(' · ').some(function (x) { return ac.indexOf(x) >= 0; }); }); if (past && (wo || acts.length)) e = { type: 'visit', t: t, who: wo, mins: num(g(r, ['분', '머문시간'])), acts: acts, memo: str(r, ['메모'], 120) }; }
        else if (/메모|일지/.test(k)) { var tx = str(r, ['내용', '메모'], 400); if (past && tx) e = { type: 'note', t: t, text: tx }; }
        if (e) out.push(e); else skip++; }); });
    var have = {}; D.ev.forEach(function (x) { if (x.p === p.id) have[x.type + '|' + x.t] = 1; });
    var fresh = out.filter(function (e) { var key = e.type + '|' + e.t; if (have[key]) return false; have[key] = 1; return true; });
    return { add: fresh, dup: out.length - fresh.length, skip: skip };
  }
  function bulkCheck() {
    var r = bulkRead($('snBulk') && $('snBulk').value), box = $('snBulkSum'); if (!box) return;
    if (!r) { box.innerHTML = '<span class="bb-note" style="color:var(--u-err)">결과를 읽지 못했습니다. AI가 돌려준 JSON을 그대로 붙여 넣으시길 바랍니다.</span>'; return; }
    S.bulk = r.add; var by = {}; r.add.forEach(function (e) { var nm = TYPES[e.type][0]; by[nm] = (by[nm] || 0) + 1; });
    box.innerHTML = '<div class="card" style="gap:6px"><b style="font-size:15px">넣을 기록 ' + r.add.length + '건</b>' + Object.keys(by).map(function (k) { return '<span class="sub">' + esc(k) + ' ' + by[k] + '건</span>'; }).join('')
      + (r.dup ? '<span class="sub">이미 있어 뺀 기록 ' + r.dup + '건</span>' : '') + (r.skip ? '<span class="sub">필수 칸이 없어 뺀 기록 ' + r.skip + '건</span>' : '')
      + (r.add.length ? '<button type="button" class="btn sp" data-bulkput="1">' + r.add.length + '건 넣기</button>' : '') + '</div>';
  }
  function bulkPut() {
    var list = S.bulk || [], p = who(); if (!list.length || !p) return;
    list.forEach(function (e) { e.id = uid0(); e.p = p.id; e.src = 'ai'; D.ev.push(e); }); save(); S.bulk = null;
    var cost = list.filter(function (e) { return e.type === 'clinic' && e.cost; });
    closeSheet(); render();
    if (cost.length) toastLink(list.length + '건을 넣었습니다. 진료비가 있는 병원 일정 ' + cost.length + '건은 줄을 열어 살림에 기록할 수 있습니다.', '병원 기록 보기', function () { S.f = 'clinic'; S.tab = 'manage'; render(); scrollTo(0, 0); });
    else toast(list.length + '건을 넣었습니다');
  }
  function copyText(t) {
    var done = function () { toast('명령어를 복사했습니다. AI에 파일과 함께 붙여 넣으시길 바랍니다'); };
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t).then(done, function () { fb(); });
    fb(); function fb() { var a = document.createElement('textarea'); a.value = t; a.style.position = 'fixed'; a.style.opacity = '0'; document.body.appendChild(a); a.select(); try { document.execCommand('copy'); done(); } catch (e) { toast('복사하지 못했습니다'); } a.remove(); }
  }
  document.addEventListener('submit', function (ev) { if (ev.target && ev.target.id === 'ds-qa') { ev.preventDefault(); qlGo(); } });
  document.addEventListener('input', function (ev) { if (ev.target && ev.target.id === 'ds-qa-in') { clearTimeout(S.qpt); var v = ev.target.value; S.qpt = setTimeout(function () { qlPreview(v); }, 180); } });

  /* ---------- 복약 시각 알림(2026-11-27 대표 「어르신 투약 시간 알림 잘 가게」) ----------
     ① 화면 안: 이 화면이 열려 있으면 1분마다 보고, 등록한 시각이 지나고 아직 체크 전이면 한 번 알려 드립니다(「드심 체크」는 이용자가 누름).
     ② 앱: 휴대폰 안에서 매일 그 시각에 알림(datasmith-native.js — 내 계정 「휴대폰 알림」, 이 설정 카드에서 바로 켤 수 있음).
     ③ 계정 저장(2026-12-28 부터 · 동의 뒤): 서버가 5분마다 보고 알림 센터 · 휴대폰으로(sql/1258). 약의 양 · 시각을 권하지 않습니다. */
  var RK = 'sn.rem.' + TODAY;
  function remTick() {
    try {
      if (!D.ppl.length) return; var now = tm(Date.now()), seen = JSON.parse(sessionStorage.getItem(RK) || '{}'), shown = 0;
      D.ppl.filter(function (p) { return !p.own || p.own === UID; }).forEach(function (p) {
        var taken = D.ev.filter(function (e) { return e.p === p.id && e.type === 'med' && dk(new Date(e.t)) === TODAY; });
        (p.meds || []).forEach(function (m) { (m.times || []).forEach(function (t) {
          var key = p.id + '|' + m.id + '|' + t; if (seen[key] || t > now || shown) return;
          var mins = (+now.slice(0, 2) * 60 + +now.slice(3)) - (+t.slice(0, 2) * 60 + +t.slice(3)); if (mins > 60) { seen[key] = 1; return; }
          if (taken.some(function (e) { return e.medId === m.id && (e.slot || '') === t; })) { seen[key] = 1; return; }
          seen[key] = 1; shown = 1;
          toastLink(t + ' 복약 시각입니다 · ' + (p.name || '어르신') + ' · ' + m.name, '드심 체크', function () { if (D.cur !== p.id) { D.cur = p.id; } medCheck(m.id + '|' + t); });
          if (S.tab === 'dash' && $('sheetWrap').hidden) render();
        }); });
      });
      sessionStorage.setItem(RK, JSON.stringify(seen));
    } catch (e) {}
  }
  setInterval(remTick, 60000); setTimeout(remTick, 2500);
  function remCard() {
    var app = !!(window.DS_NATIVE && DS_NATIVE.resync), on = false; try { on = !!(JSON.parse(localStorage.getItem('ds.notify.v1') || '{}') || {}).meds; } catch (e) {}
    var acct = !!(window.DS_SENIOR_SYNC && DS_SENIOR_SYNC.on && DS_SENIOR_SYNC.on());
    var M = 0; D.ppl.forEach(function (p) { (p.meds || []).forEach(function (m) { M += (m.times || []).length; }); });
    return '<div class="card" style="gap:8px" data-ds-new="2026-11-27"><div class="gr-sec"><b>복약 · 병원 일정 알림</b><span>' + (M ? '하루 ' + M + '번' : '약 미등록') + '</span></div>'
      + '<span class="sub">「복용 약」에 적은 시각과 병원 일정 하루 전 · 1시간 전에 알려 드립니다.</span>'
      + '<div class="sn-rem"><span class="' + (app && on ? 'on' : '') + '"><b>휴대폰 알림</b><small>' + (app ? (on ? '켜짐 · 이 휴대폰에서' : '꺼짐') : '가록 앱에서 켤 수 있습니다') + '</small></span>'
      + '<span class="on"><b>화면 안 알림</b><small>이 화면을 열어 두면 시각에 알려 드립니다</small></span>'
      + '<span class="' + (acct ? 'on' : '') + '"><b>알림 센터</b><small>' + (acct ? '켜짐 · 계정 저장 중' : '계정 저장(2026년 12월 28일부터)을 켜면') + '</small></span></div>'
      + (app ? (on ? '<a class="btn ghost" href="/account.html#notify-card" style="text-decoration:none;text-align:center">휴대폰 알림 설정</a>' : '<button type="button" class="btn sp" data-remon="1">휴대폰 알림 켜기</button>') : '')
      + (M ? '' : '<button type="button" class="btn ghost" data-medset="1">복용 약 등록</button>') + '</div>';
  }
  async function remOn() {
    try {
      var L = window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.LocalNotifications; if (L && L.requestPermissions) { var pr = await L.requestPermissions(); if (!pr || pr.display !== 'granted') return toast('휴대폰 설정에서 가록 알림을 허용해 주시길 바랍니다.'); }
      var o = {}; try { o = JSON.parse(localStorage.getItem('ds.notify.v1') || '{}') || {}; } catch (e) {} o.meds = true; localStorage.setItem('ds.notify.v1', JSON.stringify(o));
      sumPut(); var ok = await DS_NATIVE.resync(); render(); toast(ok ? '휴대폰 알림을 켰습니다. 이 휴대폰에서만 알려 드립니다' : '알림을 예약하지 못했습니다. 잠시 뒤 다시 해 주시길 바랍니다');
    } catch (e) { toast('알림을 켜지 못했습니다'); }
  }

  /* ---------- 누르기 ---------- */
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('button, a'); if (!b) return;
    var g = function (a) { return b.getAttribute(a); };
    if (window.DS_SC && (DS_SC.click(b) || DS_SC.formClick(b))) return;
    if (window.DS_SPLIT && DS_SPLIT.click(b)) return;
    if (g('data-sp-share') && window.DS_SPLIT) { var pp = who(); return DS_SPLIT.share(evs('clinic').filter(function (e) { return e.split; }).slice(0, 12), pp && pp.name, toast); }
    if (b.id === 'svBtn') return sheetSvc();
    if (b.id === 'acBtn') { if (window.DS_ACCOUNT_SHEET) DS_ACCOUNT_SHEET(); else location.href = '/account.html'; return; }
    if (g('data-tl') && $('toast')._act) { var f = $('toast')._act; $('toast')._act = null; $('toast').classList.remove('on'); return f(); }
    if (g('data-close')) return closeSheet();
    if (b.closest('#tabs') && g('data-tab')) { S.tab = g('data-tab'); render(); scrollTo(0, 0); return; }
    if (g('data-pp')) { D.cur = g('data-pp'); save(); render(); return; }
    if (g('data-pcond')) { if (window.DS_COND) DS_COND.picker('human', S.condTmp || [], function (L) { S.condTmp = L; var c = $('pConds'); if (c) c.innerHTML = condChips(L); }); return; }
    if (g('data-newp')) return personForm(null);
    if (g('data-editp')) return personForm(who());
    if (g('data-psave')) return personSave();
    if (g('data-pdel')) return personDel();
    if (g('data-medset')) return medSet();
    if (g('data-madd')) return medAdd();
    if (g('data-mdel')) return medDel(g('data-mdel'));
    if (g('data-mck')) return medCheck(g('data-mck'));
    if (g('data-qhow')) return qlHow();
    if (g('data-qex')) { closeSheet(); var qi = $('ds-qa-in'); if (qi) { qi.value = g('data-qex'); qlPreview(qi.value); qi.focus(); } return; }
    if (g('data-qrc')) { var qi2 = $('ds-qa-in'); if (qi2) { qi2.value = g('data-qrc'); qlPreview(qi2.value); qi2.focus(); } return; }
    if (g('data-qrc-edit')) { S.qrcEdit = !S.qrcEdit; render(); return; }
    if (g('data-qrc-del')) { var qv = g('data-qrc-del'); try { localStorage.setItem(QRK, JSON.stringify(qlRecent().filter(function (x) { return x !== qv; }))); } catch (eR) {} render(); return; }
    if (g('data-remon')) return remOn();
    if (g('data-bulk')) return bulkForm();
    if (g('data-bulkcopy')) return copyText(bulkPrompt());
    if (g('data-bulkcheck')) return bulkCheck();
    if (g('data-bulkput')) return bulkPut();
    if (g('data-q') && String(g('data-q')).indexOf('sc:') === 0) return form('sc', null, g('data-q').slice(3));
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
  document.addEventListener('change', function (e) { if (window.DS_SC && DS_SC.change(e.target)) return; if (window.DS_SPLIT && DS_SPLIT.change(e.target)) return; if (e.target && e.target.id === 'impFile' && e.target.files[0]) { doImport(e.target.files[0]); e.target.value = ''; } });
  $('sheetWrap').addEventListener('click', function (e) { if (e.target === this) closeSheet(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('sheetWrap').hidden) closeSheet(); });

  /* ---------- 시작 ---------- */
  iget().then(function (v) { if (v && Array.isArray(v.ppl)) D = { ppl: v.ppl, cur: v.cur || '', ev: Array.isArray(v.ev) ? v.ev : [], lastExport: +v.lastExport || 0 }; })
    .catch(function () { toast('이 기기 저장 공간을 열지 못했습니다. 개인 정보 보호 모드인지 확인하시길 바랍니다.'); })
    .then(function () { try { var qp = new URLSearchParams(location.search).get('p'); if (qp && D.ppl.some(function (x) { return x.id === qp; })) D.cur = qp; if (qp && !new URLSearchParams(location.search).get('add')) history.replaceState(null, '', location.pathname); } catch (eQ) {}   /* 「오늘」 돌봄 줄에서 그 분으로 바로(?p=) */
      if (D.ppl.length && !who()) D.cur = D.ppl[0].id; if (!D.cur && D.ppl[0]) D.cur = D.ppl[0].id; $('gate').hidden = true; $('app').hidden = false; sumPut(); render(); try { if (window.DS_SENIOR_SYNC) DS_SENIOR_SYNC.boot(); } catch (eB) {} homeQl();
      /* 위젯 · 바로가기에서 기록 창 바로 열기(?add=med|bp|clinic) — 저장은 이용자가 창에서 */
      try { var qa = new URLSearchParams(location.search).get('add'); if (qa && /^(med|bp|clinic)$/.test(qa)) { history.replaceState(null, '', location.pathname); if (who()) form(qa); } } catch (eA) {}
      setTimeout(widgetSnap, 2500); });
})();
