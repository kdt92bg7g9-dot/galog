/* 육아(돌봄 안의 두 번째 갈래) — 2026-11-20 대표 지시 「다이어리를 누르면 반려동물이랑 육아를 고를 수 있게」 「엄마들이 가장 필요한 기능」 「예비 엄마도」
   · 기록은 이 기기(IndexedDB)에만 저장합니다 — 서버로 보내지 않습니다(대표 결정 「기기에만 저장으로 먼저」). 처리방침 개정 · 별도 동의 뒤에 함께 쓰기 · 동기화를 켭니다.
   · 아기: 수유(모유 좌/우 타이머 · 분유 · 유축 · 이유식) · 기저귀 · 수면 · 체온 · 투약 · 병원 · 접종 · 성장(키 · 몸무게 · 머리둘레) · 일기(사진)
   · 예비 엄마: 임신 주차 · 몸 상태(체중 · 혈압 · 증상 · 기분) · 진료 기록 · 출산 준비 계획(가계부 계획서로 만듦)
   · 의학적 판단을 하지 않습니다. 약의 양 · 간격은 권하지 않고, 이용자가 약 상자 · 처방대로 적은 간격만 셉니다. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  var dk = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  var TODAY = dk(new Date());
  var tm = function (t) { var d = new Date(t); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  var dl = function (k) { var d = new Date(k + 'T12:00:00'); return (d.getMonth() + 1) + '월 ' + d.getDate() + '일'; };
  var dayDiff = function (a, b) { return Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5); };
  var addDays = function (k, n) { var d = new Date(k + 'T12:00:00'); d.setDate(d.getDate() + n); return dk(d); };
  var addMonths = function (k, n) { var d = new Date(k + 'T12:00:00'), day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); var last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); d.setDate(Math.min(day, last)); return dk(d); };
  var ago = function (t) { var m = Math.max(0, Math.round((Date.now() - t) / 60000)); if (m < 1) return '방금'; if (m < 60) return m + '분 전'; var h = Math.floor(m / 60); return h + '시간' + (m % 60 ? ' ' + (m % 60) + '분' : '') + ' 전'; };
  var dur = function (ms) { var m = Math.max(0, Math.round(ms / 60000)); var h = Math.floor(m / 60); return h ? h + '시간' + (m % 60 ? ' ' + (m % 60) + '분' : '') : m + '분'; };
  var clock = function (ms) { var s = Math.max(0, Math.floor(ms / 1000)); return pad(Math.floor(s / 60)) + ':' + pad(s % 60); };
  var num = function (v) { var n = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(n) ? n : null; };
  var uid0 = function () { return 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); };
  function toast(m) { var t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(t._t); t._t = setTimeout(function () { t.classList.remove('on'); }, 2600); }

  /* ---------- 로그인 확인(서버에 묻지 않음 — 이 기기의 로그인 정보로 계정만 구분) ---------- */
  var UID = '';
  try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (/^sb-.*-auth-token$/.test(k)) { var v = JSON.parse(localStorage.getItem(k) || 'null'); var u = v && (v.user || (v.currentSession && v.currentSession.user)); if (u && u.id) { UID = u.id; break; } } } } catch (e) {}
  if (!UID) { location.replace('/login.html?next=' + encodeURIComponent(location.pathname)); return; }

  /* ---------- 저장(이 기기 IndexedDB) ---------- */
  var DBN = 'galog-baby', KEY = 'state:' + UID, db = null;
  function idb() { return new Promise(function (ok, no) { if (db) return ok(db); var r = indexedDB.open(DBN, 1); r.onupgradeneeded = function () { r.result.createObjectStore('kv'); }; r.onsuccess = function () { db = r.result; ok(db); }; r.onerror = function () { no(r.error); }; }); }
  function iget() { return idb().then(function (d) { return new Promise(function (ok, no) { var q = d.transaction('kv').objectStore('kv').get(KEY); q.onsuccess = function () { ok(q.result || null); }; q.onerror = function () { no(q.error); }; }); }); }
  function iput(v) { v = noTmp(v); return idb().then(function (d) { return new Promise(function (ok, no) { var tx = d.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, KEY); tx.oncomplete = function () { ok(); }; tx.onerror = function () { no(tx.error); }; }); }); }
  var D = { kids: [], cur: '', ev: [] };   /* kids: {id,name,kind:'baby'|'preg',birth,due,sex,photo}  ev: {id,kid,t,type,...} */
  var saving = null;
  function save() { try { stamp(); } catch (e) {} if (D.sync && D.sync.on) upSoon(); clearTimeout(saving); saving = setTimeout(function () { iput(D).catch(function () { toast('이 기기에 저장하지 못했습니다. 저장 공간을 확인해 주시길 바랍니다'); }); }, 120); }
  function kid() { return D.kids.filter(function (x) { return x.id === D.cur; })[0] || D.kids[0] || null; }
  function evs(type) { var k = kid(); return D.ev.filter(function (e) { return k && e.kid === k.id && (!type || e.type === type); }).sort(function (a, b) { return b.t - a.t; }); }
  function addEv(e) { e.id = uid0(); e.kid = kid().id; D.ev.push(e); save(); return e; }

  /* ---------- 상태 ---------- */
  var S = { tab: 'dash', sub: '', edit: null, tick: null };
  /* 기능 도움말(help/ctx.js)이 읽기만 하는 창(2026-11-20) */
  window.DS_BABY = { scEv: function () { var k = kid(); return k ? D.ev.filter(function (e) { return e.kid === k.id && e.type === 'sc'; }).length : 0; }, sc: function () { var k = kid(); return k && k.sc ? JSON.parse(JSON.stringify(k.sc)) : null; }, payload: function () { return payload(); }, ready: function () { return !!$('view'); }, has: function () { return !!kid(); }, kind: function () { var k = kid(); return k ? k.kind : ''; },
    own: function () { var k = kid(); return !!k && !(roKid(k) || (k.own && k.own !== UID)); }, tab: function () { return S.tab; }, cur: function () { return kid(); }, ev: function () { var k = kid(); return k ? D.ev.filter(function (e) { return e.kid === k.id; }) : []; }, n: function (t) { var k = kid(); return k ? D.ev.filter(function (e) { return e.kid === k.id && (!t || e.type === t); }).length : 0; } };
  var TYPES = {
    breast: ['모유', '모'], bottle: ['분유', '분'], pump: ['유축', '유'], solid: ['이유식', '이'], diaper: ['기저귀', '기'], sleep: ['수면', '잠'],
    temp: ['체온', '열'], med: ['투약', '약'], clinic: ['병원', '병'], vax: ['예방접종', '접'], grow: ['성장', '키'], diary: ['일기', '일'],
    body: ['몸 상태', '몸'], kick: ['태동', '태'], visit: ['진료', '진'],
    bump: ['만삭 사진', '만'], scan: ['태아 사진', '초'], contr: ['진통', '통'], mom: ['엄마', '엄'], sc: ['특별한 돌봄', '특']   /* 2026-11-20 대표 지시: 만삭 · 태아 사진, 진통 간격, 출산 뒤 엄마 기록 */
  };
  function ageText(k) {
    if (!k) return '';
    if (k.kind === 'preg') { if (!k.due) return '출산 예정일이나 마지막 생리 시작일을 넣어 주시길 바랍니다'; var left = dayDiff(TODAY, k.due), g = 280 - left; var kn = k.knew ? ' · 알게 된 지 ' + (dayDiff(k.knew, TODAY) + 1) + '일' : ''; if (g < 0) return '출산 예정일까지 ' + left + '일' + kn; return '임신 ' + Math.floor(g / 7) + '주 ' + (g % 7) + '일 · 출산 예정일까지 ' + (left >= 0 ? left + '일' : (-left) + '일 지남') + kn; }
    if (!k.birth) return '';
    var dd = dayDiff(k.birth, TODAY) + 1, b = new Date(k.birth + 'T12:00:00'), n = new Date(TODAY + 'T12:00:00');
    var mo = (n.getFullYear() - b.getFullYear()) * 12 + n.getMonth() - b.getMonth(); if (n.getDate() < b.getDate()) mo--;
    var md = dayDiff(addMonths(k.birth, mo), TODAY);
    return 'D+' + dd + ' · ' + mo + '개월 ' + md + '일';
  }

  /* ---------- 화면 ---------- */
  function kidbar() {
    var b = $('kidbar');
    b.hidden = !D.kids.length; /* 기록장이 없을 때는 아래 「누구의 기록을 시작하시겠습니까?」가 같은 일을 함 — 빈 줄에 ＋ 만 보이던 것(2026-11-21 점검) */
    /* 고르기 줄 단추 모양은 가계부 · 다이어리 공통(datasmith-pickbar.js) */
    var bar0 = '<div class="spmode" role="group" aria-label="누구의 기록인지">' + DS_PICKBAR.html({ items: D.kids.map(function (x) { return { label: x.name, on: !!(kid() && x.id === kid().id), attrs: 'data-kid="' + esc(x.id) + '"', extra: x.own && x.own !== UID ? '<small style="font-size:11px;opacity:.7;margin-left:4px">함께</small>' : '' }; }).concat(DS_PICKBAR.others ? DS_PICKBAR.others('baby') : []), add: { attrs: 'data-newkid="1"', aria: '태아 · 영유아 더하기', style: 'flex:0 0 52px' } }) + '</div>';
    var k = kid();   /* 2026-11-25 리디자인: 프로필 카드(그림 · 이름 · 소개 · 수정 + 아래 고르기 줄) — 네 탭 같은 자리 */
    if (!k || !DS_PICKBAR.card) { b.innerHTML = bar0; return; }
    var own = !(roKid(k) || (k.own && k.own !== UID)), g = evs('grow').filter(function (e) { return e.kg || e.cm; })[0];
    if (window.DS_FAMILY && DS_FAMILY.photo) DS_FAMILY.photo.baby = { pic: function (key) { return (D.kids.filter(function (y) { return 'baby:' + y.id === key; })[0] || {}).photo || ''; }, can: function (key) { return D.kids.some(function (x) { return 'baby:' + x.id === key && !roKid(x) && !(x.own && x.own !== UID); }); },
      set: function (key, d) { var x = D.kids.filter(function (y) { return 'baby:' + y.id === key; })[0]; if (!x) return; x.photo = d; x.u = Date.now(); save(); render(); },
      del: function (key) { var x = D.kids.filter(function (y) { return 'baby:' + y.id === key; })[0]; if (!x) return; x.photo = ''; x.u = Date.now(); save(); render(); } };
    if (window.DS_FAMILY && DS_FAMILY.topCard) {   /* 모든 화면 같은 프로필 모듈(2026-11-28 대표 「이거 하나만 쓸 거야」) */
      var u = DS_FAMILY.topCard({ cur: 'baby:' + k.id, av: k.photo ? '<img src="' + esc(k.photo) + '" alt="">' : '', edit: own ? { attrs: 'data-editkid="1"', aria: k.name + ' 정보 수정 · 삭제', label: '수정' } : { attrs: 'data-fam-noop="1"', aria: k.name, label: '함께' },
        same: function (m) { return m.svc === 'baby' && D.kids.some(function (x) { return 'baby:' + x.id === m.key; }) ? 'data-kid="' + esc(m.key.slice(5)) + '"' : null; },
        local: D.kids.filter(function (x) { return x && x.id; }).map(function (x) { return { key: 'baby:' + x.id, svc: 'baby', name: x.name || '아기', pic: x.photo || '', kind: kLabel(x), line: ageText(x), href: '/baby/?kid=' + encodeURIComponent(x.id) }; }),
        fallback: { key: 'baby:' + k.id, svc: 'baby', name: k.name, pic: k.photo || '', kind: kLabel(k), line: ageText(k), href: '/baby/?kid=' + encodeURIComponent(k.id) } });
      if (u) { b.innerHTML = u; return; }
    }
    var tg = []; if (k.kind !== 'preg' && k.birth) tg.push('태어난 지 ' + (dayDiff(k.birth, TODAY) + 1).toLocaleString('ko-KR') + '일'); if (g) tg.push([g.cm ? g.cm + 'cm' : '', g.kg ? g.kg + 'kg' : ''].filter(Boolean).join(' · '));
    b.innerHTML = DS_PICKBAR.card({ av: k.photo ? '<img src="' + esc(k.photo) + '" alt="">' : (window.GR ? GR.icon(k.kind === 'preg' ? 'heart' : 'baby', 28) : ''), name: k.name, sub: kLabel(k) + ' · ' + ageText(k), tags: tg, edit: own ? { attrs: 'data-editkid="1"', aria: k.name + ' 정보 수정 · 삭제' } : null, bar: bar0 });
  }
  function localNote() { var n = $('bbLocal'); if (!n) return; if (Date.now() >= Date.parse('2026-12-20T00:00:00+09:00') && !n.getAttribute('data-d')) { n.setAttribute('data-d', '1'); n.textContent = '태아 · 영유아 기록은 지금 이 기기에만 저장되어 있습니다. 설정에서 따로 동의하시면 계정에도 저장해 여러 기기와 초대한 가족이 함께 보실 수 있습니다. 그 전까지는 「파일로 내려받기」로 정기적으로 백업하시길 바랍니다.'; } n.hidden = !!(D.sync && D.sync.on); }   /* 계정에 저장하는 분께는 「이 기기에만」 안내를 보이지 않음(2026-11-27 대표) */
  /* 가족 건강 수첩 · 가족 소식(2026-11-27 대표 지시): 지금 고른 기록장의 다가오는 검진 기간 · 접종 · 진료 예정과 사진 작은 그림을 이 기기 안 요약(DS_CROSS)에 남깁니다.
     홈(/datasmith-family.js)이 읽습니다. 서버로 보내지 않습니다. 접종 · 검진 이름만 — 진료 내용 · 증상 · 약 이름은 넣지 않습니다(진료는 「병원 진료」로만). */
  function babyFamSnap() {
    if (!window.DS_CROSS || !DS_CROSS.hb) return; try { if (DS_CROSS.keep && D.kids.length) DS_CROSS.keep('baby', D.kids.map(function (x) { return x.id; })); } catch (e) {} var k = kid(); if (!k) return;
    var L = [];
    if (k.kind !== 'preg' && k.birth) CHECK.forEach(function (c) { var st = c[1] ? addMonths(k.birth, c[1]) : addDays(k.birth, c[2]), en = c[3] ? addDays(addMonths(k.birth, c[3] + 1), -1) : addDays(k.birth, c[4]);
      if (en >= TODAY && L.filter(function (x) { return x.k === 'check'; }).length < 1) L.push({ d: st, e: en, k: 'check', t: '영유아 건강검진 ' + c[0] }); });
    evs('vax').forEach(function (e) { if (e.next && e.next >= TODAY) L.push({ d: e.next, k: 'vax', t: e.nextName || '다음 예방접종' }); });
    evs(k.kind === 'preg' ? 'visit' : 'clinic').forEach(function (e) { if (e.next && e.next >= TODAY) L.push({ d: e.next, k: 'visit', t: '병원 진료' }); });
    L.sort(function (a, b) { return a.d < b.d ? -1 : 1; });
    DS_CROSS.hb('baby', k.id, L);
    var dp = evs('diary').filter(function (e) { return e.photo; })[0];
    DS_CROSS.pics('baby', k.id, { pic: k.photo || '', lp: dp ? dp.photo : '', lpd: dp ? dk(new Date(dp.t)) : '' });
  }
  /* 홈 화면 위젯 요약(2026-11-25, datasmith-widget.js — 앱 안에서만): 지금 고른 기록장의 마지막 수유 시각 · 종류 · 오늘 기저귀 횟수 · 다가오는 검진 기간 · 접종 예정일.
     이 휴대폰 안(앱 · 위젯)에만 둠 — 서버로 보내지 않음(태아 · 영유아 기록은 기기 안 원칙 그대로). 증상 · 약 이름은 넣지 않음 */
  function babyWidgetSnap() {
    if (!window.DS_WIDGET) { if (!babyWidgetSnap.w) { babyWidgetSnap.w = 1; setTimeout(babyWidgetSnap, 2000); } return; }
    if (!DS_WIDGET.on()) return;
    var k = kid(); if (!k) return DS_WIDGET.put('baby', { none: 1 });
    if (k.kind === 'preg' || !k.birth) return DS_WIDGET.put('baby', { name: k.name || '', mom: 1 });
    var t0 = new Date(); t0.setHours(0, 0, 0, 0);
    var fd = D.ev.filter(function (e) { return e.kid === k.id && /^(breast|bottle|solid)$/.test(e.type) && !e.run; }).sort(function (a, b) { return b.t - a.t; })[0];
    var dp = D.ev.filter(function (e) { return e.kid === k.id && e.type === 'diaper' && e.t >= t0.getTime(); }).length;
    var up = [];
    CHECK.forEach(function (c) { var st = c[1] ? addMonths(k.birth, c[1]) : addDays(k.birth, c[2]), en = c[3] ? addDays(addMonths(k.birth, c[3] + 1), -1) : addDays(k.birth, c[4]);
      if (en >= TODAY) up.push({ dd: DS_WIDGET.dday(st), end: en, t: '영유아 검진 ' + c[0], go: 'baby' }); });
    evs('vax').forEach(function (e) { if (e.next && e.next >= TODAY) up.push({ dd: DS_WIDGET.dday(e.next), t: (e.nextName || '다음 접종') + ' 예정', go: 'baby' }); });
    up.sort(function (a, b) { return a.dd - b.dd; });
    var td0 = D.ev.filter(function (e) { return e.kid === k.id && e.t >= t0.getTime(); });
    var feeds = td0.filter(function (e) { return /^(breast|bottle|solid)$/.test(e.type) && !e.run; }).length, slH = Math.round(td0.filter(function (e) { return e.type === 'sleep' && !e.run; }).reduce(function (a, e) { return a + ((e.end || e.t) - e.t); }, 0) / 36e5 * 10) / 10;
    DS_WIDGET.put('baby', { name: k.name || '', id: k.id || '', lastFeed: fd ? fd.t : 0, feedTxt: fd ? feedText(fd) : '', diaper: dp, feeds: feeds, sleepH: slH, up: up.slice(0, 2) });   /* 위젯 「다이어리」에 오늘 수유 · 잠(2026-11-29) */
  }
  /* 새 틀(galog-shell.js) — 「오늘」 대상 칸 · 기록 탭이 읽는 이 기기 안 요약. 종류 · 시각 · 숫자만(메모 · 약 이름 · 일기 글 · 증상 넣지 않음) */
  function gsText(e) {
    switch (e.type) {
      case 'breast': case 'bottle': case 'pump': case 'solid': return feedText(e).replace(/^(모유|분유|유축|이유식)\s*/, '');
      case 'diaper': return diaperText(e);
      case 'sleep': return e.run ? '자는 중' : dur((e.end || e.t) - e.t);
      case 'temp': return e.c ? e.c + '℃' : '';
      case 'grow': return [e.cm ? e.cm + 'cm' : '', e.kg ? e.kg + 'kg' : ''].filter(Boolean).join(' · ');
      case 'kick': return e.run ? '세는 중' : (e.n || 0) + '번';
      case 'contr': return e.run ? '진통 중' : '';
    }
    return '';
  }
  function gsAgo(t) { var m = Math.max(0, Math.round((Date.now() - t) / 6e4)); return m < 1 ? '방금' : m < 60 ? m + '분 전' : m < 1440 ? Math.floor(m / 60) + '시간 전' : Math.floor(m / 1440) + '일 전'; }
  function gsPub() {
    try {
      if (!window.GS || !GS.pub) return;
      GS.keep('baby', D.kids.map(function (k) { return k.id; }));
      var T0 = new Date(TODAY + 'T00:00:00').getTime(), cur = kid();
      var GRP = { breast: 'f', bottle: 'f', pump: 'f', solid: 'f', sleep: 'f', diaper: 'f', temp: 'h', med: 'h', clinic: 'h', vax: 'h', mom: 'h', body: 'h', kick: 'h', visit: 'h', contr: 'h', grow: 'g', diary: 'g', bump: 'g', scan: 'g' };
      D.kids.forEach(function (k) {
        var E = D.ev.filter(function (e) { return e.kid === k.id && TYPES[e.type]; }).sort(function (a, b) { return b.t - a.t; }), td = E.filter(function (e) { return e.t >= T0; });
        var preg = k.kind === 'preg' || k.kind === 'pregdad', tiles;
        if (preg) {
          var w = E.filter(function (e) { return e.type === 'body' && e.kg; })[0] || E.filter(function (e) { return e.kg; })[0], vi = E.filter(function (e) { return e.type === 'visit' && e.next; })[0];
          tiles = [{ l: '몸 상태', v: td.filter(function (e) { return e.type === 'body'; }).length + '회', s: '오늘', q: 'body' }, { l: '몸무게', v: w ? w.kg + 'kg' : '—', s: w ? gsAgo(w.t) : '', q: 'weight' }, { l: '진료', v: vi && vi.next >= TODAY ? (function () { var n = dayDiff(TODAY, vi.next); return n ? 'D-' + n : '오늘'; })() : '—', s: vi ? '다음 진료' : '', q: 'visit' }, { l: '일기', v: E.filter(function (e) { return e.type === 'diary'; }).length + '편', s: '', q: 'diary' }];
        } else {
          var fd = E.filter(function (e) { return /^(breast|bottle|pump|solid)$/.test(e.type); }), dp = E.filter(function (e) { return e.type === 'diaper'; }), sl = E.filter(function (e) { return e.type === 'sleep'; }), tp = E.filter(function (e) { return e.type === 'temp'; })[0];
          var slMin = sl.filter(function (e) { return (e.end || Date.now()) >= T0; }).reduce(function (a, e) { return a + Math.max(0, ((e.run ? Date.now() : e.end || e.t) - Math.max(e.t, T0)) / 6e4); }, 0);
          tiles = [{ l: '수유', v: fd[0] ? gsAgo(fd[0].t) : '—', s: '오늘 ' + fd.filter(function (e) { return e.t >= T0; }).length + '회', q: 'feed' }, { l: '기저귀', v: dp[0] ? gsAgo(dp[0].t) : '—', s: '오늘 ' + dp.filter(function (e) { return e.t >= T0; }).length + '회', q: 'diaper' },
            { l: '잠', v: sl[0] && sl[0].run ? '자는 중' : Math.floor(slMin / 60) + '시간 ' + Math.round(slMin % 60) + '분', s: '오늘', q: 'sleep' }, { l: '체온', v: tp ? tp.c + '℃' : '—', s: tp ? gsAgo(tp.t) : '', q: 'temp' }];
        }
        var nx = (function () { var vx = E.filter(function (e) { return (e.type === 'vax' || e.type === 'visit') && e.next && e.next >= TODAY; }).sort(function (a, b) { return a.next < b.next ? -1 : 1; })[0]; return vx ? { d: vx.next, t: vx.type === 'vax' ? '다음 예방접종' : '다음 진료' } : null; })();
        var gD = GS.days, gT = function (e) { return e.t; }, gC = function () { return 1; }, ofT = function (re) { return E.filter(function (e) { return re.test(e.type); }); };
        var stats = !gD ? undefined : preg ? [
          { l: '몸 상태', u: '회', d: gD(ofT(/^body$/), gT, gC) }, { l: '몸무게', u: 'kg', a: 'last', d: gD(E.filter(function (e) { return e.kg; }), gT, function (e) { return +e.kg || null; }, 'last') },
          { l: '진료', u: '회', d: gD(ofT(/^visit$/), gT, gC) }, { l: '일기', u: '편', d: gD(ofT(/^diary$/), gT, gC) }
        ] : [
          { l: '수유', u: '회', d: gD(ofT(/^(breast|bottle|pump|solid)$/), gT, gC) }, { l: '기저귀', u: '회', d: gD(ofT(/^diaper$/), gT, gC) },
          { l: '잠', u: '분', d: gD(ofT(/^sleep$/).filter(function (e) { return !e.run && e.end; }), gT, function (e) { return Math.round((e.end - e.t) / 6e4); }) },
          { l: '체온', u: '℃', a: 'last', d: gD(ofT(/^temp$/), gT, function (e) { return +e.c || null; }, 'last') }
        ];
        GS.pub('baby', k.id, { stats: stats, cur: cur && k.id === cur.id, name: k.name || (preg ? '태아' : '아기'), kind: k.kind || 'baby', sub: ageText(k), ro: roKid(k) ? 1 : 0, tiles: tiles, next: nx,
          groups: preg ? [['h', '몸 · 진료'], ['g', '사진 · 일기']] : [['f', '먹고 자기'], ['h', '건강'], ['g', '성장 · 추억']],
          feed: E.filter(function (e) { return e.t >= Date.now() - 31 * 864e5; }).slice(0, 160).map(function (e) { return { t: e.t, l: tname(e), v: gsText(e), g: GRP[e.type] || '', a: 'data-ev="' + esc(e.id) + '"' }; }) });
      });
    } catch (e) {}
  }
  function render() { try { localNote(); } catch (e) {} try { babyWidgetSnap(); } catch (e) {} try { babyFamSnap(); } catch (e) {} try { gsPub(); } catch (e) {}
    clearInterval(S.tick); S.tick = null;
    kidbar();
    var k = kid(), v = $('view');
    $('tabs').hidden = !k;
    if (!k) { v.innerHTML = vStart(); return; }
    /* 탭은 가계부 · 반려동물과 같은 「대시보드 · 관리 · 보고서 · 설정」(2026-11-20 대표 지시 「통일 · 하위 카테고리도 상위 이름에 맞게」) */
    if (!/^(dash|manage|report|set)$/.test(S.tab)) S.tab = 'dash';
    [].forEach.call(document.querySelectorAll('#tabs button'), function (b) { var on = b.getAttribute('data-tab') === S.tab; b.classList.toggle('on', on); b.setAttribute('aria-current', on ? 'page' : 'false'); });
    v.innerHTML = S.tab === 'manage' ? vManage(k) : S.tab === 'report' ? vReport(k) : S.tab === 'set' ? vSet(k) : (k.kind === 'preg' ? vPregToday() : vToday());
    if (v.querySelector('[data-live]')) S.tick = setInterval(live, 1000);
    live();
  }
  function live() {
    [].forEach.call(document.querySelectorAll('[data-live]'), function (el) { var t = +el.getAttribute('data-live'); el.textContent = el.hasAttribute('data-clock') ? clock(Date.now() - t) : ago(t); });
    [].forEach.call(document.querySelectorAll('[data-next]'), function (el) { var t = +el.getAttribute('data-next'), r = t - Date.now(); el.textContent = r <= 0 ? '정한 간격이 지났습니다' : '정한 간격까지 ' + dur(r); });
  }
  /* 엄마 · 아빠 누구나 시작(2026-11-25 대표 「예비 아빠 · 아빠도 — 아빠가 시작할 수도 있다」): 기록장마다 「나는 엄마 · 아빠」(who)를 둡니다. 예비 기록장은 예비 엄마 · 예비 아빠로 부릅니다 */
  function kLabel(k) { return k && k.kind === 'preg' ? '태아' : '영유아'; }   /* 2026-11-29 대표 「태아 · 영유아로 일관화」 */
  function vStart() {
    /* 2026-11-29 대표 「태아 · 영유아로 남기자」: 고르기는 둘만 — 엄마 · 아빠 구분은 다음 창의 「나는」 칸에서 고름 */
    return '<div class="card" style="gap:12px"><b style="font-size:20px">누구의 기록을 시작하시겠습니까?</b><span class="sub">엄마 · 아빠 누구나 시작할 수 있습니다. 기록은 이 기기에만 저장됩니다.</span>'
      + '<button type="button" class="opt" data-newkid="preg"><i class="dot" style="background:var(--u-acc)"></i><span style="flex:1;display:flex;flex-direction:column"><b style="font-size:16.5px">태아</b><span class="sub">임신 주차 · 몸 상태 · 진료 · 출산 준비 계획</span></span></button>'
      + '<button type="button" class="opt" data-newkid="baby"><i class="dot" style="background:var(--sp)"></i><span style="flex:1;display:flex;flex-direction:column"><b style="font-size:16.5px">영유아</b><span class="sub">수유 · 기저귀 · 수면 · 체온 · 성장 · 일기</span></span></button></div>';
  }
  function hero(k) {
    if (window.DS_PICKBAR && DS_PICKBAR.card) return k.kind === 'preg' ? '<div class="card"><button type="button" class="btn sp" data-born="1" data-ds-new="2026-11-20">출산 · 영유아로 전환하기</button></div>' : '';   /* 2026-11-25 리디자인: 이름 · 나이 · 수정은 맨 위 프로필 카드로 옮김 */
    var f = k.photo ? '<img src="' + esc(k.photo) + '" alt="">' : esc(((k.name || '').replace(/\(예시\)\s*/g, '').replace(/[^0-9A-Za-z가-힣]/g, '') || '?').slice(0, 1));
    return '<div class="card"><div class="bb-hero"><span class="bb-face">' + f + '</span><span style="flex:1;min-width:0;display:flex;flex-direction:column"><b style="font-size:19px">' + esc(k.name) + '</b><span class="bb-age">' + esc(ageText(k)) + '</span>' + (k.own && k.own !== UID ? '<span class="sub" style="font-size:12.5px">' + esc(k.ownName || '함께 쓰는 분') + '님의 기록장 · ' + (k.mode === 'edit' ? '함께 기록' : k.mode === 'off' ? '공유가 끝나 이 기기의 사본만 보입니다' : '보기만') + '</span>' : '') + '</span>' + (roKid(k) || (k.own && k.own !== UID) ? '' : '<button type="button" class="lnk" data-editkid="1">수정</button>') + '</div>' + (k.kind === 'preg' ? '<button type="button" class="btn sp" data-born="1" data-ds-new="2026-11-20">출산 · 영유아로 전환하기</button>' : '') + '</div>';
  }
  var ICON = {
    check: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4h6v3H9zM9 14l2 2 4-4"/></svg>',
    down: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>',
    addkid: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="8" r="3.5"/><path d="M3.5 20a6.5 6.5 0 0 1 11.5-4M18 14v6M15 17h6"/></svg>',
    breast: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2"/></svg>',
    bottle: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 3h6M10 3v3l-2 3v11a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2V9l-2-3V3M8 13h8"/></svg>',
    diaper: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 7h18v3a9 9 0 0 1-18 0z"/></svg>',
    sleep: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M20 14A8 8 0 1 1 10 4a6 6 0 0 0 10 10z"/></svg>',
    temp: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M14 14V5a2 2 0 0 0-4 0v9a4 4 0 1 0 4 0z"/></svg>',
    med: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="9" width="18" height="6" rx="3" transform="rotate(-45 12 12)"/><path d="M9 9l6 6"/></svg>',
    solid: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 11h18a9 9 0 0 1-18 0zM12 3v4M8 5l1 2M16 5l-1 2"/></svg>',
    vax: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 2l4 4M17 7l-9 9-4 1 1-4 9-9zM14 6l4 4M3 21l3-3"/></svg>',
    grow: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="7" y="2" width="10" height="20" rx="2"/><path d="M7 6h4M7 10h3M7 14h4M7 18h3"/></svg>',
    diary: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 4h12a4 4 0 0 1 4 4v12H8a4 4 0 0 1-4-4z"/><path d="M8 9h8M8 13h6"/></svg>',
    plan: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/></svg>',
    baby: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="9" r="5"/><path d="M10 9h.01M14 9h.01M10.5 11.5c.9.7 2.1.7 3 0M6 21c1-3.5 3.3-5 6-5s5 1.5 6 5"/></svg>',
    more: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    body: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8z"/></svg>',
    kick: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>',
    camera: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
    scan: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 4h16v16H4z"/><path d="M12 8a4 4 0 1 0 0 8M12 8a4 4 0 0 1 0 8" stroke-dasharray="2 2"/></svg>',
    wave: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12h3l2-6 3 12 3-9 2 3h7"/></svg>',
    book: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 6c-2-1.5-5-2-8-1.5V19c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V4.5C17 4 14 4.5 12 6zM12 6v14.5"/></svg>',
    visit: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8v8M8 12h8"/></svg>'
  };
  function backupCard() {
    if (D.sync && D.sync.on) return '';   /* 계정 저장을 켠 분께는 「이 기기에만 저장」 백업 권유를 띄우지 않습니다(2026-11-25 대표 지적) */
    var last = +D.lastExport || 0; if (Date.now() - last < 7 * 864e5) return '';
    return '<div class="card bb-backup" style="gap:8px"><b style="font-size:15px">백업해 두시길 권합니다</b><span class="sub">태아 · 영유아 기록은 지금 이 기기에만 저장되어, 휴대폰을 바꾸거나 브라우저 기록을 지우면 사라질 수 있습니다. 파일로 내려받아 두시고, 다른 기기에서는 「파일에서 불러오기」로 옮기시길 바랍니다(지금 있는 기록과 합쳐지며 지워지지 않습니다). 2026년 12월 20일부터는 따로 동의하시면 계정에도 저장되어, 여러 기기와 초대한 가족이 함께 보실 수 있습니다.' + (last ? ' 마지막 백업: ' + esc(dl(dk(new Date(last)))) : '') + '</span><div class="grid2"><label class="btn ghost bb-up" data-ds-new="2026-11-20"><input id="fImport" type="file" accept="application/json,.json">파일에서 불러오기</label><button type="button" class="btn sp" data-export="1">파일로 내려받기</button></div></div>';
  }
  function running(type) { return evs(type).filter(function (e) { return e.run; })[0] || null; }
  function vToday() {
    var k = kid(), feed = D.ev.filter(function (e) { return e.kid === k.id && /^(breast|bottle|solid|pump)$/.test(e.type) && !e.run; }).sort(function (a, b) { return b.t - a.t; })[0];
    var dp = evs('diaper')[0], sl = evs('sleep').filter(function (e) { return !e.run; })[0], br = running('breast'), sr = running('sleep');
    var td = D.ev.filter(function (e) { return e.kid === k.id && dk(new Date(e.t)) === TODAY && !/^(body|visit|kick)$/.test(e.type); });
    var feeds = td.filter(function (e) { return /^(breast|bottle|solid)$/.test(e.type) && !e.run; }).length, ml = td.filter(function (e) { return e.type === 'bottle' || e.type === 'pump'; }).reduce(function (a, e) { return a + (+e.ml || 0); }, 0);
    var dpc = td.filter(function (e) { return e.type === 'diaper'; }).length, slm = td.filter(function (e) { return e.type === 'sleep' && !e.run; }).reduce(function (a, e) { return a + ((e.end || e.t) - e.t); }, 0);
    var last = function (lab, e, extra) { return '<div><span>' + lab + '</span><b>' + (e ? '<span data-live="' + (e.end || e.t) + '"></span>' : '-') + '</b><span>' + (e ? esc(extra(e)) : '아직 없음') + '</span></div>'; };
    return qlCard() + quickRow([
        ['feed', 'bottle', br ? '모유 중' : '수유', br ? '<span data-live="' + br.t + '" data-clock="1"></span>' : '', !!br],
        ['diaper', 'diaper', '기저귀'], ['sleep', 'sleep', sr ? '잠 종료' : '잠 시작', '', !!sr], ['temp', 'temp', '체온'], ['med', 'med', '투약'], ['clinic', 'visit', '병원'],
        ['vax', 'vax', '예방접종'], ['grow', 'grow', '키 · 몸무게'], ['diary', 'camera', '사진 · 일기'], ['mom', 'body', '엄마'], ['album', 'book', '타임라인 · 수첩'],
        ['checkup', 'check', '영유아 검진'], ['after', 'plan', '출생 뒤 할 일'], ['export', 'down', '내려받기'], ['newkid', 'addkid', '기록장 추가'],
        ['solid', 'solid', '이유식'], ['pump', 'bottle', '유축']])
      + hero(k)   /* 이번 달 이 아이에게 쓴 돈(2026-11-28 — /datasmith-who.js, 가계부 기록 기준 · 이 기기 요약) */
      + '<div class="bb-last">' + last('마지막 수유', feed, feedText) + last('마지막 기저귀', dp, function (e) { return diaperText(e); }) + (sr ? '<div style="border-color:var(--sp)"><span>자는 중</span><b data-live="' + sr.t + '" data-clock="1"></b><span>' + tm(sr.t) + '부터</span></div>' : last('마지막 잠 깸', sl, function (e) { return dur((e.end || e.t) - e.t) + ' 잠'; })) + '</div>'
      + dayBand(k)
      + (function () {
        var todayC = '<div class="card"><b style="font-size:15px">오늘</b><div class="bb-tot"><div><b>' + feeds + '</b><span>수유</span></div><div><b>' + ml + '</b><span>분유 · 유축 ml</span></div><div><b>' + dpc + '</b><span>기저귀</span></div><div><b>' + (slm ? dur(slm) : '0') + '</b><span>잠</span></div></div></div>';
        if (!window.DS_WG) return todayC + medCard(k) + planCard(k, 'after') + syncCard() + backupCard() + timeline(td, '오늘 기록');
        /* 대시보드 위젯 칸(2026-11-28 대표 「반려동물 · 육아 · 어르신 평준화 · 대시보드 구성 다 위젯화」): 칸을 누르면 그 줄 아래에 자세히 */
        if (!vToday.on) { vToday.on = 1; DS_WG.on('baby', function () { if (S.tab === 'dash') render(); }); }
        var g0 = evs('grow')[0], wk = 0; for (var i = 0; i < 7; i++) { var d0 = addDays(TODAY, -i); if (D.ev.some(function (e) { return e.kid === k.id && dk(new Date(e.t)) === d0; })) wk++; }
        var mc = medCard(k), pc = planCard(k, 'after'), cc = window.DS_WHO && k && k.id ? DS_WHO.costCard('baby:' + k.id) : '';
        return DS_WG.grid('baby', [
          { k: 'today', t: '오늘 기록', i: 'baby', c: '#8C4A5E', v: td.length + '건', s: '수유 ' + feeds + ' · 기저귀 ' + dpc + (slm ? ' · 잠 ' + dur(slm) : ''), html: todayC + dayBand(k) + timeline(td, '오늘 기록') },
          { k: 'week', t: '최근 7일', i: 'chart', c: '#3F4F86', v: wk + '/7', s: '기록한 날', html: weekCard(k) },
          { k: 'med', t: '투약', i: 'pill', c: '#A8432F', v: (mc.match(/class="row"/g) || []).length + '개', s: '다음 시각 확인', html: mc },
          { k: 'grow', t: '성장', i: 'ruler', c: '#5F6E1E', v: evs('grow').length + '회', s: g0 ? dl(dk(new Date(g0.t))) + ' 마지막 기록' : '키 · 몸무게 기록', html: vGrow() },
          { k: 'cost', t: '이번 달 비용', i: 'card', c: '#A8432F', v: (cc.match(/<b>([^<]*)<\/b>/) || ['', ''])[1], s: '이 아이를 위한 지출', html: cc },
          { k: 'plan', t: '출생 뒤 할 일', i: 'note', c: '#3C5A73', v: '보기', s: '출생신고 · 지원 · 준비', html: pc }
        ]) + syncCard() + backupCard();
      })();
  }
  /* 「자주 찾는」 줄(2026-11-20 대표 「봐봐 다르잖아」 — 가계부 · 반려동물과 같은 모양): 한 줄 기록 바로 아래, 이 기기에서 많이 누른 단추가 앞으로. 누른 횟수는 이 기기에만 */
  function quickRow(list) {
    var k0 = kid(), scL = window.DS_SC && k0 && k0.kind !== 'preg' ? DS_SC.active(k0.sc) : [];   /* 특별한 돌봄(2026-11-28) — 켠 기록장 · 고른 항목만 */
    if (scL.length && !list.some(function (x) { return x[0] === 'body'; })) list = list.concat(scL.map(function (o) { return ['sc:' + o.k, 'sc', o.n]; }));
    if (window.DS_QUICK) list = DS_QUICK.order('baby.quick.use', list);   /* 가계부 · 다이어리 공통(datasmith-quick.js) */
    var preg0 = list.some(function (x) { return x[0] === 'body'; });
    return (window.DS_QUICK ? (DS_QUICK.head2 ? DS_QUICK.head2('baby.quick.use' + (preg0 ? '.preg' : '')) : DS_QUICK.head()) : '')
      + (function () {   /* 2026-11-23 대표 「카테고리별로 정리」(가계부 · 반려동물과 같이): 묶음 차례 · 자리는 고정, 묶음 안에서만 자주 누른 순 */
          var one = function (x) { return '<button type="button" data-q="' + x[0] + '"' + (x[4] ? ' class="run"' : x[5] ? ' class="' + x[5] + '"' : '') + '><span class="qi">' + (ICON[x[1]] || ICON.more) + '</span><b>' + x[2] + '</b>' + (x[3] ? '<small>' + x[3] + '</small>' : '') + '</button>'; };
          var preg = list.some(function (x) { return x[0] === 'body'; });
          /* 2026-11-23 대표 「기본값 + 묶음마다 고르기 · 한 줄당 3개 · 묶음마다 색」: [이름, 색, 기본 3개, 고를 수 있는 다른 기능] */
          var G = preg ? [['몸 · 진료', 'var(--sp)', ['body', 'weight', 'visit'], []], ['사진 · 일기', 'var(--q-gold)', ['bump', 'scan', 'diary'], ['album']], ['준비 · 더 하기', 'var(--q-blue)', ['plan', 'born'], []]]
            : [['하루 기록', 'var(--sp)', ['feed', 'diaper', 'sleep'], ['solid', 'pump']], ['건강', 'var(--q-plum)', ['temp', 'med', 'clinic'], ['vax', 'checkup']], ['성장 · 보관', 'var(--q-gold)', ['grow', 'diary', 'album'], ['export']], ['엄마 · 더 하기', 'var(--q-blue)', ['mom', 'after'], ['newkid']]].concat(scL.length ? [['특별한 돌봄', 'var(--sp)', scL.slice(0, 3).map(function (o) { return 'sc:' + o.k; }), scL.slice(3).map(function (o) { return 'sc:' + o.k; })]] : []);
          var ST = 'baby.quick.use' + (preg ? '.preg' : '');
          if (DS_QUICK.reg) DS_QUICK.reg(ST, { G: function () { return G; }, list: function () { return list; }, redraw: function () { render(); } });   /* 2026-11-23 대표 「빈칸 채울 만한 것 · 겹치지 않는 걸로」: 체온은 하루 기록으로, 이미 있던 기능 넷(검진 · 출생 뒤 할 일 · 내려받기 · 기록장 추가)을 단추로 */
          if (!(window.DS_QUICK && DS_QUICK.groups)) return '<div class="quick bb-quick" role="group" aria-label="자주 찾는 단추">' + list.map(one).join('') + '</div>';
          if (DS_QUICK.four) {   /* 2026-11-25 리디자인: 대표 기능 4개 한 줄(「편집」으로 선택) */
            var D4 = preg ? ['body', 'weight', 'visit', 'diary'] : ['feed', 'diaper', 'sleep', 'temp'];
            DS_QUICK.reg(ST, { G: function () { return G; }, list: function () { return list; }, four: true, D4: D4, redraw: function () { render(); } });
            var F4 = DS_QUICK.four(ST, list, G, null, D4);
            return '<div class="quick bb-quick gq4" role="group" aria-label="자주 찾는 기능">' + F4.map(function (o) { return one(o.x).replace(/^<button /, '<button style="--qc:' + o.color + '" '); }).join('') + '</div>'
              + (DS_QUICK.moreBtn ? DS_QUICK.moreBtn(ST) + DS_QUICK.hidden(ST, F4.map(function (o) { return o.key; })).replace('class="gq-hide"', 'class="gq-hide bb-quick"') : '') + (DS_QUICK.now ? DS_QUICK.now(ST, F4.map(function (o) { return o.key; })) : '');
          }
          return (DS_QUICK.picked ? DS_QUICK.picked(ST, list, G) : DS_QUICK.groups(list, G)).map(function (g) { return DS_QUICK.gh(g.name, g.color) + '<div class="quick bb-quick bb-qg" role="group" aria-label="' + g.name + '" style="--qc:' + g.color + '">' + g.items.map(one).join('') + '</div>'; }).join('');
        })();
  }
  function qb(q, ic, label) { return '<button type="button" data-q="' + q + '"><i>' + (ICON[ic] || ICON.more) + '</i>' + label + '</button>'; }
  function vPregToday() {
    var k = kid(), td = D.ev.filter(function (e) { return e.kid === k.id && dk(new Date(e.t)) === TODAY; });
    var lastBody = evs('body')[0];
    return bornAsk(k) + qlCard() + quickRow([
        ['body', 'body', '몸 상태'], ['weight', 'grow', '몸무게'], ['visit', 'visit', '진료'], ['bump', 'camera', '만삭 사진'], ['scan', 'scan', '태아 사진'], ['diary', 'diary', '일기'],
        ['plan', 'plan', '출산 준비'], ['album', 'book', '타임라인 · 수첩'], ['born', 'baby', '출산 · 영유아 전환', '', false, 'conv']])
      + hero(k) + pregBar(k)
      + (function () {
        var cc = window.DS_WHO && k && k.id ? DS_WHO.costCard('baby:' + k.id) : '', bodyC = lastBody ? '<div class="card"><div class="row"><b style="font-size:15px">최근 몸 상태</b><span class="sub">' + esc(dl(dk(new Date(lastBody.t)))) + '</span></div><span class="sub">' + esc(bodyText(lastBody)) + '</span></div>' : '', pc = planCard(k, 'birth');
        var note = '<div class="card"><span class="bb-note">임신 주차는 출산 예정일(또는 마지막 생리 시작일)로 계산한 참고 값입니다. 평소와 다른 증상이 있으면 다니는 병원에 바로 문의하시길 바랍니다.</span></div>';
        if (!window.DS_WG) return cc + bodyC + pc + syncCard() + backupCard() + note + timeline(td, '오늘 기록');
        /* 대시보드 위젯 칸(2026-11-28 — 반려동물 · 아기 · 어르신과 같은 모양) */
        if (!vPregToday.on) { vPregToday.on = 1; DS_WG.on('baby', function () { if (S.tab === 'dash') render(); }); }
        var vs = evs('visit').filter(function (e) { return e.t >= Date.now() - 864e5; }).sort(function (a, b) { return a.t - b.t; })[0];
        return DS_WG.grid('baby', [
          { k: 'ptoday', t: '오늘 기록', i: 'heart', c: '#8C4A5E', v: td.length + '건', s: '몸 상태 · 몸무게 · 일기', html: timeline(td, '오늘 기록') + note },
          { k: 'pbody', t: '최근 몸 상태', i: 'note', c: '#B7862C', v: lastBody ? dl(dk(new Date(lastBody.t))) : '—', s: lastBody ? bodyText(lastBody) : '아직 기록 없음', html: bodyC || '<div class="card"><span class="sub">아직 몸 상태 기록이 없습니다.</span><button type="button" class="btn ghost" data-q="body">+ 몸 상태 기록</button></div>' },
          { k: 'pvisit', t: '진료', i: 'hosp', c: '#2F6F8F', v: evs('visit').length + '회', s: vs ? dl(dk(new Date(vs.t))) + ' 진료' : '진료 기록 · 다음 진료', html: '<div class="card" style="gap:2px">' + (evs('visit').slice(0, 5).map(row).join('') || '<span class="sub">아직 진료 기록이 없습니다.</span>') + '<button type="button" class="btn ghost" data-q="visit" style="margin-top:8px">+ 진료 기록</button></div>' },
          { k: 'cost', t: '이번 달 비용', i: 'card', c: '#A8432F', v: (cc.match(/<b>([^<]*)<\/b>/) || ['', ''])[1], s: '출산 준비 · 진료비', html: cc },
          { k: 'pplan', t: '출산 준비', i: 'note', c: '#3C5A73', v: '보기', s: '할 일 체크', html: pc }
        ]) + syncCard() + backupCard();
      })();
  }
  /* 출산 준비 계획(2026-11-20 대표 「가계부 > 계획 갈 필요 없이 여기서」): 가계부의 계획(ds_proj · ds_proj_items)을 이 화면에서 만들고 할 일을 체크합니다.
     계획은 가계부 기능이라 계정에 저장됩니다(태아 · 영유아 기록과 달리). 이용자가 「새 계획 만들기」를 누를 때만 만듭니다. */
  var TPL_BIRTH = [['임신 · 출산 진료비 지원 알아보기', -200], ['산후조리 장소 정하기', -150], ['출산휴가 · 육아휴직 일정 상의하기', -90], ['아기 옷 · 기저귀 · 젖병 준비', -42], ['아기 잠자리 준비', -42], ['카시트 준비', -28], ['출산 가방 싸기', -28], ['출생신고 (태어난 날부터 한 달 안)', 30]];
  /* 출생 뒤 할 일(2026-11-20 대표 지시 「1차 · 2차 한 번에」): 태어난 날에 맞춰 날짜를 넣습니다. 지원금 금액은 해마다 바뀌어 적지 않고 「알아보기」로만 둡니다 */
  var TPL_AFTER = [['출생신고 (태어난 날부터 한 달 안)', 7], ['예방접종 일정 확인 (예방접종도우미)', 7], ['첫만남이용권 · 부모급여 · 아동수당 신청 알아보기', 14], ['아기 건강보험 등록 확인', 14], ['영유아 건강검진 1차 기간 확인', 14], ['산후 진료 일정 확인', 28], ['육아휴직 · 복직 일정 정리', 60]];
  var PL = { birth: { key: 'planId', tpl: TPL_BIRTH, name: '출산 준비', title: '출산 준비 계획', base: 'due', baseLabel: '출산 예정일' }, after: { key: 'planAfter', tpl: TPL_AFTER, name: '출생 뒤 할 일', title: '출생 뒤 할 일', base: 'birth', baseLabel: '태어난 날' } };
  var SB = null, PLANS = {};
  function sb() { if (SB) return SB; if (!window.supabase || !window.supabase.createClient) return null; SB = window.supabase.createClient('https://rnyfvhttbqkuaixotloc.supabase.co', 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-'); return SB; }
  var ERRMSG = function (e, what) { return /42501|permission|JWT/.test((e && e.message) || '') ? '로그인이 끝났거나 2단계 인증이 필요합니다. 가계부를 한 번 연 뒤 다시 해 주시길 바랍니다' : what; };
  function planCard(k, slot) {
    var P = PL[slot], id = k[P.key], st = id ? PLANS[id] : null;
    if (slot === 'after' && !id && !(k.birth && dayDiff(k.birth, TODAY) <= 120)) return '';   /* 출생 뒤 할 일은 태어난 지 넉 달 안에만 권합니다 */
    if (id && !st) { st = PLANS[id] = { items: null, err: '' }; planLoad(id); }
    var body;
    if (!id) body = '<span class="sub">' + (slot === 'birth' ? '출산 가방 · 카시트 · 아기 용품 · 출생신고 같은 할 일 ' + P.tpl.length + '개를 출산 예정일에 맞춰 넣은 계획을 만듭니다.' : '출생신고 · 지원금 신청 · 첫 검진 같은 할 일 ' + P.tpl.length + '개를 태어난 날에 맞춰 넣은 계획을 만듭니다.') + ' 계획은 가계부의 「계획」과 같은 것이라, 할 일마다 「지출」을 누르면 지출도 함께 모입니다. 가계부에 이미 만든 계획이 있으면 불러와 이어 쓸 수 있습니다.</span><div class="grid2"><button type="button" class="btn ghost" data-pickplan="' + slot + '" data-ds-new="2026-11-20">기존 계획 불러오기</button><button type="button" class="btn sp" data-newplan="' + slot + '">새 계획 만들기</button></div>';
    else if (st.err) body = '<span class="sub">' + esc(st.err) + '</span><button type="button" class="btn ghost" data-pickplan="' + slot + '">다른 계획 불러오기</button>';
    else if (!st.items) body = (window.DS_LOADER ? DS_LOADER.lines(3) : '<span class="sub">불러오는 중입니다</span>');
    else { var done = st.items.filter(function (x) { return x.done; }).length;
      body = '<div class="row"><span class="sub">' + done + '/' + st.items.length + ' 완료</span><span style="display:flex;align-items:center;gap:12px"><button type="button" class="lnk" data-pickplan="' + slot + '" style="display:inline-flex;align-items:center;line-height:1.2;padding:0;margin:0">바꾸기</button><a class="lnk" href="/ledger/?plan=' + encodeURIComponent(id) + '" style="display:inline-flex;align-items:center;line-height:1.2;text-decoration:none">가계부에서 자세히</a></span></div>'
        + '<div class="bar" aria-hidden="true"><i style="width:' + (st.items.length ? Math.round(done / st.items.length * 100) : 0) + '%;background:var(--sp)"></i></div>'
        + st.items.map(function (x) { return '<div class="bb-trow"><button type="button" class="bb-task' + (x.done ? ' on' : '') + '" data-task="' + esc(x.id) + '" data-pid="' + esc(id) + '" aria-pressed="' + !!x.done + '"><i>' + (x.done ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg>' : '') + '</i><b>' + esc(x.title) + '</b><span>' + (x.due_on ? esc(dl(x.due_on)) : '') + '</span></button><a class="bb-spend" href="/ledger/?add=plancost&pid=' + encodeURIComponent(id) + '&title=' + encodeURIComponent(x.title) + '" aria-label="' + esc(x.title) + ' — 지출을 가계부에 남기기" data-ds-new="2026-11-20">지출</a></div>'; }).join('')
        + '<span class="bb-note">「지출」을 누르면 가계부의 계획 지출 창이 열립니다. 저장하면 이 계획과 내 가계부(분류 「육아」)에 함께 남습니다.</span>'; }
    return '<div class="card" id="bbPlan-' + slot + '" style="gap:8px" data-ds-new="2026-11-20"><b style="font-size:15px">' + P.title + '</b>' + body + '</div>';
  }
  async function planLoad(id) {
    var c = sb(), st = PLANS[id]; if (!c) { st.err = '계획을 불러오지 못했습니다'; return render(); }
    try { var r = await c.from('ds_proj_items').select('id,title,done,due_on,sort,type').eq('proj_id', id).eq('type', 'task').order('sort', { ascending: true });
      if (r.error) throw r.error; st.items = r.data || []; } catch (e) { st.err = ERRMSG(e, '계획을 불러오지 못했습니다. 가계부에서 지워졌을 수 있습니다.'); }
    render();
  }
  function planForm(slot) {
    var k = kid(), P = PL[slot]; S.edit = { plan: slot };
    var base = slot === 'birth' ? (k.due || '') : (k.birth || '');
    openSheet('새 계획 만들기', F('fPTitle', '계획 이름', '<input id="fPTitle" type="text" maxlength="60" value="' + esc(P.name) + '">') + F('fPDue', P.baseLabel, '<input id="fPDue" type="date" value="' + esc(base) + '">')
      + '<label class="ck"><input type="checkbox" id="fPCal"> ' + (slot === 'birth' ? '출산 예정일을 가계부 캘린더에도 넣기' : '할 일 날짜를 가계부 캘린더에도 넣기') + '</label>'
      + '<span class="bb-note">할 일 ' + P.tpl.length + '개를 ' + P.baseLabel + '에 맞춰 넣습니다. 계획과 캘린더 일정은 가계부 「나」 공간(계정)에 저장되며, 가계부에서 고치거나 지울 수 있습니다. 태아 · 영유아 기록 자체는 서버로 보내지 않습니다.</span><button type="button" class="btn sp" data-saveplan="' + slot + '">계획 만들기</button>');
  }
  /* 기존 계획 불러오기(2026-11-20 대표 지시 「이미 존재하는 계획이 있을 수 있으니」): 가계부에서 볼 수 있는 계획(보관한 것 제외) 가운데 하나를 이 기록장에 잇습니다. 계획 자체는 바꾸지 않습니다 */
  async function pickPlan(slot) {
    var P = PL[slot], k = kid(), c = sb(); S.edit = { pick: slot };
    openSheet('계획 불러오기', (window.DS_LOADER ? DS_LOADER.lines(3) : '<span class="sub">불러오는 중입니다</span>'));
    if (!c) return openSheet('계획 불러오기', '<span class="sub">지금은 불러올 수 없습니다. 잠시 뒤 다시 해 주시길 바랍니다.</span>');
    var list = [], err = '';
    try { var r = await c.from('ds_proj').select('id,title,due_on,status,created_at').neq('status', 'archived').order('created_at', { ascending: false }).limit(50); if (r.error) throw r.error; list = r.data || []; } catch (e) { err = ERRMSG(e, '계획을 불러오지 못했습니다'); }
    if (!S.edit || S.edit.pick !== slot) return;
    var cur = k[P.key];
    openSheet('계획 불러오기', (err ? '<span class="sub">' + esc(err) + '</span>'
      : list.length ? '<span class="sub">가계부에 있는 계획 가운데 하나를 고르면 이 기록장에서 할 일을 보고 체크할 수 있습니다. 계획 내용은 바뀌지 않습니다.</span>' + list.map(function (x) { return '<button type="button" class="opt" data-useplan="' + esc(x.id) + '" data-slot="' + slot + '"' + (x.id === cur ? ' aria-current="true" style="border-color:var(--sp)"' : '') + '><i class="dot" style="background:var(--sp)"></i><span style="flex:1;display:flex;flex-direction:column"><b style="font-size:16px">' + esc(x.title || '계획') + '</b><span class="sub">' + [x.due_on ? dl(x.due_on) + ' 목표' : '', x.status === 'done' ? '완료한 계획' : '', x.id === cur ? '지금 이어진 계획' : ''].filter(Boolean).join(' · ') + '</span></span></button>'; }).join('')
      : '<span class="sub">가계부에 아직 계획이 없습니다.</span>')
      + '<button type="button" class="btn sp" data-newplan="' + slot + '">새 계획 만들기</button>'
      + (cur ? '<button type="button" class="bb-del" data-unplan="' + slot + '" style="color:var(--u-ink2)">이 기록장에서 계획 연결 끊기 (계획은 가계부에 그대로 남습니다)</button>' : ''));
  }
  function usePlan(id, slot) { var k = kid(), P = PL[slot]; if (!k || !id) return; k[P.key] = id; delete PLANS[id]; save(); closeSheet(); render(); toast('계획을 불러왔습니다'); }
  var CALGO = function (day) { return '/ledger/?go=cal' + (day ? '&day=' + encodeURIComponent(day) : ''); };
  /* 넣은 뒤 바로가기(2026-11-20 대표 지시 「넣었으면 바로가기」): 알림 글 아래에 링크를 6초 동안 보입니다 */
  function toastLink(msg, label, href) { var t = $('toast'); t.innerHTML = esc(msg) + ' <a href="' + esc(href) + '" style="color:inherit;font-weight:800;text-decoration:underline;margin-left:6px">' + esc(label) + '</a>'; t.classList.add('on'); clearTimeout(t._t); t._t = setTimeout(function () { t.classList.remove('on'); }, 6000); }
  async function calAdd(day, title) {
    var c = sb(); if (!c || !day) return false;
    try { var r = await c.from('ds_calendar_items').insert({ day: day, at_time: null, title: String(title).slice(0, 80), kind: 'event' }).select('id'); return !r.error; } catch (e) { return false; }
  }
  async function planCreate(btn, slot) {
    var c = sb(), k = kid(), P = PL[slot], title = ($('fPTitle').value || '').trim() || P.name, base = $('fPDue').value || '', cal = $('fPCal') && $('fPCal').checked;
    if (!c) return toast('지금은 계획을 만들 수 없습니다. 잠시 뒤 다시 해 주시길 바랍니다');
    btn.disabled = true;
    try {
      var rp = await c.from('ds_proj').insert({ title: title.slice(0, 60), kind: 'etc', due_on: slot === 'birth' ? (base || null) : null }).select().single(); if (rp.error) throw rp.error;
      var rows = P.tpl.map(function (x, i) { var dd = base ? addDays(base, x[1]) : null; if (dd && dd < TODAY && slot === 'birth' && x[1] < 0) dd = null; return { proj_id: rp.data.id, type: 'task', title: x[0], due_on: dd, sort: i }; });
      var ri = await c.from('ds_proj_items').insert(rows); if (ri.error) throw ri.error;
      k[P.key] = rp.data.id; if (slot === 'birth' && base && !k.due) k.due = base; save(); closeSheet(); render();
      var calN = 0; if (cal && base) { if (slot === 'birth') calN += (await calAdd(base, '출산 예정일')) ? 1 : 0; else for (var j = 0; j < rows.length; j++) if (rows[j].due_on && rows[j].due_on >= TODAY) calN += (await calAdd(rows[j].due_on, rows[j].title)) ? 1 : 0; }
      if (calN) toastLink(P.title + ' 계획을 만들었습니다 · 캘린더에 ' + calN + '건 넣었습니다', '캘린더에서 보기', CALGO(slot === 'birth' ? base : (rows.filter(function (r) { return r.due_on && r.due_on >= TODAY; })[0] || {}).due_on)); else toast(P.title + ' 계획을 만들었습니다');
    } catch (e) { btn.disabled = false; toast(ERRMSG(e, '계획을 만들지 못했습니다')); }
  }
  async function taskToggle(id, pid) {
    var c = sb(), st = PLANS[pid], x = st && (st.items || []).filter(function (y) { return y.id === id; })[0]; if (!c || !x) return;
    var to = !x.done; x.done = to; render();
    var r = await c.from('ds_proj_items').update({ done: to, done_at: to ? new Date().toISOString() : null }).eq('id', id).select('id');
    if (r.error || !r.data || !r.data.length) { x.done = !to; render(); toast('바꾸지 못했습니다'); }
  }
  function feedText(e) { if (e.type === 'breast' && e.run) return '모유 수유 중'; if (e.type === 'breast') return '모유 ' + (e.side === 'L' ? '왼쪽' : e.side === 'R' ? '오른쪽' : '양쪽') + (e.end ? ' ' + dur(e.end - e.t) : ''); if (e.type === 'bottle') return '분유 ' + (e.ml || 0) + 'ml'; if (e.type === 'pump') return '유축 ' + (e.ml || 0) + 'ml'; if (e.type === 'solid') return '이유식' + (e.food ? ' · ' + e.food : '') + (e.g ? ' ' + e.g + 'g' : ''); return ''; }
  function diaperText(e) { return e.kindD === 'poo' ? '대변' : e.kindD === 'both' ? '소변 · 대변' : '소변'; }
  function bodyText(e) { var a = []; if (e.kg) a.push(e.kg + 'kg'); if (e.bp1 && e.bp2) a.push('혈압 ' + e.bp1 + '/' + e.bp2); if (e.sym && e.sym.length) a.push(e.sym.join(' · ')); if (e.mood) a.push('기분 ' + e.mood); if (e.memo) a.push(e.memo); return a.join(' · ') || '기록'; }
  function evText(e) {
    switch (e.type) {
      case 'breast': case 'bottle': case 'pump': case 'solid': return feedText(e);
      case 'diaper': return diaperText(e) + (e.memo ? ' · ' + e.memo : '');
      case 'sleep': return e.run ? '자는 중' : dur((e.end || e.t) - e.t) + ' 잠';
      case 'temp': return e.c + '℃' + (e.memo ? ' · ' + e.memo : '');
      case 'med': return (e.name || '약') + (e.amount ? ' · ' + e.amount : '');
      case 'clinic': return (e.where || '병원') + (e.memo ? ' · ' + e.memo : '');
      case 'vax': return (e.name || '예방접종') + (e.next ? ' · 다음 ' + dl(e.next) : '');
      case 'grow': return [e.cm ? e.cm + 'cm' : '', e.kg ? e.kg + 'kg' : '', e.head ? '머리 ' + e.head + 'cm' : ''].filter(Boolean).join(' · ');
      case 'diary': return e.title || '일기';
      case 'sc': return window.DS_SC ? DS_SC.text(e) : '';
      case 'body': return bodyText(e);
      case 'kick': return e.run ? '세는 중' : (e.n || 0) + '번 · ' + dur((e.end || e.t) - e.t);
      case 'visit': return (e.memo || '진료') + (e.next ? ' · 다음 ' + dl(e.next) : '');
      case 'bump': case 'scan': return (e.title || TYPES[e.type][0]) + (wkLabel(kid(), dk(new Date(e.t))) ? ' · ' + wkLabel(kid(), dk(new Date(e.t))) : '');
      case 'contr': return e.run ? '진통 중' : '길이 ' + clock((e.end || e.t) - e.t);
      case 'mom': return [e.sym && e.sym.length ? e.sym.join(' · ') : '', e.sleepH ? '잠 ' + e.sleepH + '시간' : '', e.mood ? '기분 ' + e.mood : '', e.memo || ''].filter(Boolean).join(' · ') || '기록';
    }
    return '';
  }
  function tname(e) { if (e && e.type === 'sc' && window.DS_SC) { var kk = D.kids.filter(function (x) { return x.id === e.kid; })[0] || kid() || {}; return DS_SC.name(e, kk.sc); } return TYPES[e.type][0]; }
  function row(e, wd) { return '<button type="button" class="bb-row" data-ev="' + esc(e.id) + '"><span class="ic" aria-hidden="true">' + TYPES[e.type][1] + '</span><span class="t"><b>' + esc(tname(e)) + '</b><span>' + esc(evText(e)) + '</span></span><span class="tm">' + (wd === true ? esc(dl(dk(new Date(e.t)))) : tm(e.t)) + '</span></button>'; }
  function timeline(list, title) { list = list.slice().sort(function (a, b) { return b.t - a.t; }); var multi = list.some(function (e) { return dk(new Date(e.t)) !== dk(new Date(list[0].t)); }); return '<div class="card" style="gap:2px"><b style="font-size:15px">' + title + '</b>' + (list.length ? list.map(function (e) { return row(e, multi); }).join('') : '<span class="sub">아직 기록이 없습니다. 위 단추를 누르면 바로 남습니다.</span>') + '</div>'; }
  function medCard(k) {
    var m = evs('med').filter(function (e) { return e.every > 0 && Date.now() - e.t < e.every * 3600000 * 3; }).slice(0, 2); if (!m.length) return '';
    return '<div class="card" style="gap:6px"><b style="font-size:15px">투약</b>' + m.map(function (e) { return '<div class="row"><span>' + esc(e.name || '약') + ' · ' + tm(e.t) + '</span><span class="sub" data-next="' + (e.t + e.every * 3600000) + '"></span></div>'; }).join('') + '<span class="bb-note">간격은 약 상자 · 처방대로 직접 적은 값입니다. 가록은 약의 양이나 간격을 권하지 않습니다.</span></div>';
  }

  /* ---------- 리디자인 그림(2026-11-25 — 시안 「가록 리디자인 시안」): 오늘 요약 4칸 + 하루 타임라인, 통계 대표 숫자 · 흐름 그래프 · 기록 달력. 판단은 말하지 않음 ---------- */
  var GRC = { breast: 'var(--sp)', bottle: 'var(--sp)', pump: 'var(--sp)', solid: 'var(--sp)', diaper: 'var(--q-gold,#8A6416)', sleep: 'var(--q-blue,#3F4F86)', temp: 'var(--q-plum,#8C4A5E)', med: 'var(--q-plum,#8C4A5E)', clinic: 'var(--q-plum,#8C4A5E)', vax: 'var(--q-plum,#8C4A5E)', grow: 'var(--s-fam,#3C5A73)' };
  var GRI = { sc: 'spark', breast: 'heart', bottle: 'bottle', pump: 'bottle', solid: 'bowl', diaper: 'drop', sleep: 'moon', temp: 'temp', med: 'pill', clinic: 'hosp', vax: 'hosp', grow: 'ruler', diary: 'note', body: 'heart', visit: 'hosp', bump: 'note', scan: 'note', mom: 'heart', kick: 'heart', contr: 'heart' };
  function grDay(d) { return evs().filter(function (e) { return dk(new Date(e.t)) === d; }); }
  function grToday(k) {
    if (!window.GR || !k || k.kind === 'preg') return '';
    var l = grDay(TODAY); if (!l.length) return '';
    var fd = l.filter(function (e) { return /^(breast|bottle|solid)$/.test(e.type) && !e.run; }), ml = l.filter(function (e) { return e.type === 'bottle' || e.type === 'pump'; }).reduce(function (a, e) { return a + (+e.ml || 0); }, 0);
    var sl = l.filter(function (e) { return e.type === 'sleep' && !e.run; }).reduce(function (a, e) { return a + ((e.end || e.t) - e.t); }, 0), tp = l.filter(function (e) { return e.type === 'temp'; })[0];
    var sm = GR.sum4([{ n: '수유', v: fd.length + '회', i: 'bottle', c: GRC.bottle, attrs: 'data-sub="log"' }, { n: '기저귀', v: l.filter(function (e) { return e.type === 'diaper'; }).length + '회', i: 'drop', c: GRC.diaper, attrs: 'data-sub="log"' },
      { n: '수면', v: sl ? dur(sl) : '0분', i: 'moon', c: GRC.sleep, attrs: 'data-sub="log"' }, { n: '체온', v: tp ? tp.c + '℃' : '-', i: 'temp', c: GRC.temp, attrs: 'data-sub="health"' }]);
    var L = l.slice().sort(function (a, b) { return b.t - a.t; }).slice(0, 12).map(function (e) {
      var d = e.type === 'sleep' && !e.run && e.end ? Math.min(100, (e.end - e.t) / (3 * 3600000) * 100) : 0;
      return { t: tm(e.t), ms: e.t, i: GRI[e.type] || 'note', c: GRC[e.type] || 'var(--sp)', title: (function (n, x) { return !x ? n : x.indexOf(n) === 0 ? x : n + ' · ' + x; })(TYPES[e.type] ? tname(e) : '', evText(e)), sub: e.type === 'bottle' && ml ? '오늘 누적 ' + ml + 'ml' : '', dur: d, attrs: 'data-ev="' + esc(e.id) + '"' };
    });
    return GR.card('오늘 · ' + dl(TODAY), '기록 ' + l.length + '건', sm + GR.tl(L));
  }
  function grReport(k) {
    if (!window.GR || !k || k.kind === 'preg') return '';
    var days = []; for (var i = 6; i >= 0; i--) days.push(addDays(TODAY, -i));
    var ml = days.map(function (d) { return grDay(d).filter(function (e) { return e.type === 'bottle' || e.type === 'pump'; }).reduce(function (a, e) { return a + (+e.ml || 0); }, 0); });
    var fc = days.map(function (d) { return grDay(d).filter(function (e) { return /^(breast|bottle|solid)$/.test(e.type) && !e.run; }).length; });
    var avg = function (L) { var n = L.filter(function (v) { return v > 0; }); return n.length ? Math.round(n.reduce(function (a, v) { return a + v; }, 0) / n.length) : 0; };
    var WD = ['일', '월', '화', '수', '목', '금', '토'], lab = days.map(function (d) { return WD[new Date(d + 'T12:00:00').getDay()]; });
    var useMl = ml.some(function (v) { return v > 0; });
    var h = GR.hero({ k: useMl ? '최근 7일 하루 평균 분유 · 유축' : '최근 7일 하루 평균 수유', v: useMl ? avg(ml) + 'ml' : avg(fc) + '회', chip: '기록한 날 ' + days.filter(function (d) { return grDay(d).length; }).length + ' / 7', chipC: 'var(--sp)', chart: (useMl ? ml : fc).some(function (v) { return v > 0; }) ? GR.area(useMl ? ml : fc, 'var(--sp)', lab) : '', attrs: 'data-tab="manage"' });
    /* 시안 「육아 통계」: 전주 대비 딱지 · 종류별 원형(기록한 날 · 하루 평균) — 판단 없이 기록한 숫자만(2026-11-27) */
    try { var pdays = []; for (var pi = 13; pi >= 7; pi--) pdays.push(addDays(TODAY, -pi));
      var pv = useMl ? avg(pdays.map(function (d) { return grDay(d).filter(function (e) { return e.type === 'bottle' || e.type === 'pump'; }).reduce(function (a, e) { return a + (+e.ml || 0); }, 0); })) : avg(pdays.map(function (d) { return grDay(d).filter(function (e) { return /^(breast|bottle|solid)$/.test(e.type) && !e.run; }).length; }));
      var cv = useMl ? avg(ml) : avg(fc), dd = cv - pv;
      if (pv > 0 && dd) h = h.replace(/(<span[^>]*class="[^"]*gr-chip[^"]*"[^>]*>)[^<]*/, '$1' + (dd > 0 ? '▲ ' : '▼ ') + Math.abs(dd) + (useMl ? 'ml' : '회') + ' · 전주 대비'); } catch (eD) {}
    var dayHas = function (re) { return days.filter(function (d) { return grDay(d).some(function (e) { return re.test(e.type); }); }).length; };
    var slH = days.map(function (d) { return grDay(d).filter(function (e) { return e.type === 'sleep' && e.end; }).reduce(function (a, e) { return a + Math.max(0, (e.end - e.t) / 36e5); }, 0); });
    var dpN = days.map(function (d) { return grDay(d).filter(function (e) { return e.type === 'diaper'; }).length; });
    var rg = GR.rings([
      { n: '수유', p: Math.round(dayHas(/^(breast|bottle|solid)$/) / 7 * 100), c: '#8C4A5E', label: dayHas(/^(breast|bottle|solid)$/) + '/7', s: '하루 평균 ' + avg(fc) + '회', attrs: 'data-tab="manage"' },
      { n: '수면', p: Math.round(dayHas(/^sleep$/) / 7 * 100), c: '#3F4F86', label: dayHas(/^sleep$/) + '/7', s: '하루 평균 ' + (Math.round(avg(slH.map(function (v) { return Math.round(v * 10); })) ) / 10) + '시간', attrs: 'data-tab="manage"' },
      { n: '기저귀', p: Math.round(dayHas(/^diaper$/) / 7 * 100), c: '#8A6416', label: dayHas(/^diaper$/) + '/7', s: '하루 평균 ' + avg(dpN) + '회', attrs: 'data-tab="manage"' }]);
    var ym = TODAY.slice(0, 7), cnt = {}; evs().forEach(function (e) { var d = dk(new Date(e.t)); if (d.slice(0, 7) === ym) cnt[d] = (cnt[d] || 0) + 1; });
    return h + rg + GR.heat(GR.mon(ym.slice(5, 7)) + ' 기록 달력', ym, function (d) { return cnt[d] || 0; }, 'var(--sp)', function () { return 'data-tab="manage"'; });
  }
  function vLog() {
    var k = kid(), all = evs(), by = {};
    all.forEach(function (e) { var d = dk(new Date(e.t)); (by[d] = by[d] || []).push(e); });
    var gt = grToday(k), days = Object.keys(by).sort().reverse().filter(function (d) { return !gt || d !== TODAY; }).slice(0, 30);
    return gt
      + (days.length ? days.map(function (d) { return '<div class="card" style="gap:2px"><div class="row"><b style="font-size:15px">' + dl(d) + '</b><span class="sub">' + by[d].length + '건</span></div>' + by[d].map(row).join('') + '</div>'; }).join('') : gt ? '' : '<div class="card"><span class="sub">아직 기록이 없습니다.</span></div>')
      + '<span class="bb-note" style="text-align:center">기록을 누르면 수정하거나 삭제할 수 있습니다. 최근 30일까지 보입니다.</span>' + (k ? '' : '');
  }
  /* 영유아 건강검진(국민건강보험공단 기준 1~8차 월령) — 생일로 기간을 계산해 보여 줍니다 */
  var CHECK = [['1차', 0, 14, 0, 35], ['2차', 4, 0, 6, 0], ['3차', 9, 0, 12, 0], ['4차', 18, 0, 24, 0], ['5차', 30, 0, 36, 0], ['6차', 42, 0, 48, 0], ['7차', 54, 0, 60, 0], ['8차', 66, 0, 71, 0]];
  function vHealth() {
    var k = kid(), rows = '';
    if (k.birth) rows = CHECK.map(function (c) { var s = c[1] ? addMonths(k.birth, c[1]) : addDays(k.birth, c[2]), e = c[3] ? addDays(addMonths(k.birth, c[3] + 1), -1) : addDays(k.birth, c[4]);
      var st = TODAY > e ? ['지남', ''] : TODAY >= s ? ['지금 받을 때', 'now'] : ['예정', ''];
      return '<div class="r"><span>' + c[0] + ' · ' + s.slice(2, 4) + '년 ' + dl(s) + ' ~ ' + (e.slice(0, 4) !== s.slice(0, 4) ? e.slice(2, 4) + '년 ' : '') + dl(e) + '</span><span style="display:flex;align-items:center;gap:6px">' + (st[1] === 'now' && !roKid() ? '<button type="button" class="lnk" data-chkdone="' + c[0] + '" data-ds-new="2026-11-26" style="font-size:12.5px">받았습니다</button>' : '') + (st[0] === '지남' ? '' : '<button type="button" class="lnk" data-calchk="' + (s >= TODAY ? s : TODAY) + '" data-ds-new="2026-11-20" style="font-size:12.5px">캘린더에</button>') + '<span class="bb-tag ' + st[1] + '">' + st[0] + '</span></span></div>'; }).join('');
    var vx = evs('vax'), nx = vx.filter(function (e) { return e.next && e.next >= TODAY; }).sort(function (a, b) { return a.next < b.next ? -1 : 1; })[0];
    return '<div class="bb-big"><button type="button" data-q="temp"><i>' + ICON.temp + '</i>체온</button><button type="button" data-q="med"><i>' + ICON.med + '</i>투약</button><button type="button" data-q="clinic"><i>' + ICON.visit + '</i>병원</button></div>'
      + medCard(k)
      + '<div class="card" style="gap:8px"><div class="row"><b style="font-size:15px">예방접종</b><span style="display:flex;gap:6px"><button type="button" class="lnk" data-vaxshow="1">모아 보기</button><button type="button" class="lnk" data-q="vax">+ 접종 기록</button></span></div>'
      + (nx ? '<span class="sub">다음 접종 예정: <b>' + esc(nx.next ? dl(nx.next) : '') + '</b>' + (nx.nextName ? ' · ' + esc(nx.nextName) : '') + '</span>' : '<span class="sub">접종한 날과 다음 접종 예정일을 적어 두면 여기서 알려 드립니다.</span>')
      + vx.slice(0, 6).map(function (e) { return row(e, true); }).join('')
      + '<span class="bb-note">접종 일정은 아기마다 다를 수 있습니다. 정확한 일정과 지난 기록은 질병관리청 예방접종도우미(nip.kdca.go.kr)와 접종한 병원에서 확인하시길 바랍니다.</span></div>'
      + '<div class="card" id="bbCheck" style="gap:4px"><b style="font-size:15px">영유아 건강검진</b>' + (k.birth ? '<div class="bb-chk">' + rows + '</div><span class="bb-note">국민건강보험공단 안내의 차수별 월령으로 계산한 참고 기간입니다. 정확한 기간은 공단 안내를 따르시길 바랍니다. 「캘린더에」를 누르면 그 기간 첫날이 가계부 캘린더에 「아기 병원 일정」으로 들어갑니다.</span>' : '<span class="sub">태어난 날을 넣으면 검진 기간을 계산해 드립니다.</span>') + '</div>'
      + timeline(D.ev.filter(function (e) { return e.kid === k.id && /^(temp|med|clinic)$/.test(e.type); }).slice(0, 20), '최근 건강 기록');
  }
  function chart(list, key, unit) {
    var p = list.filter(function (e) { return num(e[key]) != null; }).sort(function (a, b) { return a.t - b.t; }).slice(-24);
    if (p.length < 2) return '<span class="sub">' + (p.length ? '한 번 더 기록하면 그래프가 그려집니다.' : '아직 기록이 없습니다.') + '</span>';
    var xs = p.map(function (e) { return e.t; }), ys = p.map(function (e) { return +e[key]; }), x0 = Math.min.apply(0, xs), x1 = Math.max.apply(0, xs), y0 = Math.min.apply(0, ys), y1 = Math.max.apply(0, ys); if (y1 === y0) { y1 += 1; y0 -= 1; }
    var W = 320, H = 120, X = function (t) { return 10 + (W - 20) * (x1 === x0 ? .5 : (t - x0) / (x1 - x0)); }, Y = function (v) { return H - 18 - (H - 36) * (v - y0) / (y1 - y0); };
    var path = p.map(function (e, i) { return (i ? 'L' : 'M') + X(e.t).toFixed(1) + ' ' + Y(+e[key]).toFixed(1); }).join(' ');
    var last = p[p.length - 1];
    return '<svg class="bb-chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + unit + ' 변화"><path d="' + path + '" fill="none" stroke="var(--sp)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>'
      + p.map(function (e) { return '<circle cx="' + X(e.t).toFixed(1) + '" cy="' + Y(+e[key]).toFixed(1) + '" r="3.5" fill="var(--sp)"/>'; }).join('')
      + '<text x="10" y="' + (H - 2) + '" font-size="11" fill="var(--u-mid)">' + esc(dl(dk(new Date(x0)))) + '</text><text x="' + (W - 10) + '" y="' + (H - 2) + '" font-size="11" fill="var(--u-mid)" text-anchor="end">' + esc(dl(dk(new Date(x1)))) + '</text>'
      + '<text x="' + X(last.t).toFixed(1) + '" y="' + (Y(+last[key]) - 8).toFixed(1) + '" font-size="12" font-weight="700" fill="var(--u-ink)" text-anchor="end">' + esc(last[key] + unit) + '</text></svg>';
  }
  /* 또래 기준과 견주기(2026-11-27 대표 지시 「아이 성장 기록」): /baby/growstd.js(WHO 성장 기준 — 질병관리청 2017 소아청소년 성장도표의 0~35개월)로
     마지막 키 · 몸무게 · 머리둘레가 같은 개월 · 같은 성별 아기 100명 가운데 몇 번째쯤인지(백분위)만 보여 줍니다. 「작다 · 크다 · 정상」 같은 판단은 하지 않습니다.
     이 기기에서만 셉니다. 성별은 이 비교에만 쓰여 이 기기에만 둡니다(ds.baby.sex — 기록장 · 계정 저장 · 함께 쓰기로 보내지 않음). */
  var SEXK = 'ds.baby.sex', GSTD = [['cm', '키', 'cm', 'var(--s-fam,#3C5A73)'], ['kg', '몸무게', 'kg', 'var(--sp)'], ['head', '머리둘레', 'cm', 'var(--q-gold,#8A6416)']];
  function sexOf(k) { try { return (JSON.parse(localStorage.getItem(SEXK) || '{}') || {})[k.id] || ''; } catch (e) { return ''; } }
  function sexSet(id, v) { try { var o = JSON.parse(localStorage.getItem(SEXK) || '{}') || {}; if (v) o[id] = v; else delete o[id]; localStorage.setItem(SEXK, JSON.stringify(o)); } catch (e) {} }
  function pcText(p) { var r = Math.round(p); return r < 1 ? '1 미만' : r > 99 ? '99 넘음' : String(r); }
  function stdChart(k, sx, key, unit, col) {
    var G = window.GROWSTD, pts = evs('grow').filter(function (e) { return num(e[key]) != null; }).map(function (e) { return { a: dayDiff(k.birth, dk(new Date(e.t))), v: +e[key] }; }).filter(function (o) { return o.a >= 0 && o.a <= G.maxDays; }).sort(function (a, b) { return a.a - b.a; });
    if (!pts.length) return '<span class="sub">' + (key === 'head' ? '머리둘레' : key === 'kg' ? '몸무게' : '키') + ' 기록이 생기면 기준선과 함께 그려집니다.</span>';
    var a0 = Math.max(0, pts[0].a - 45), a1 = Math.min(G.maxDays, Math.max(pts[pts.length - 1].a + 45, a0 + 90)), N = 24, band = [];
    for (var i = 0; i <= N; i++) { var a = a0 + (a1 - a0) * i / N; band.push([a, G.val(sx, key, a, 3), G.val(sx, key, a, 50), G.val(sx, key, a, 97)]); }
    var ys = band.map(function (b) { return b[1]; }).concat(band.map(function (b) { return b[3]; }), pts.map(function (o) { return o.v; })), y0 = Math.min.apply(0, ys), y1 = Math.max.apply(0, ys);
    var W = 320, H = 150, X = function (a) { return 12 + (W - 24) * (a - a0) / (a1 - a0); }, Y = function (v) { return H - 20 - (H - 34) * (v - y0) / (y1 - y0); };
    var up = band.map(function (b, i) { return (i ? 'L' : 'M') + X(b[0]).toFixed(1) + ' ' + Y(b[3]).toFixed(1); }).join(' '), dn = band.slice().reverse().map(function (b) { return 'L' + X(b[0]).toFixed(1) + ' ' + Y(b[1]).toFixed(1); }).join(' ');
    var mid = band.map(function (b, i) { return (i ? 'L' : 'M') + X(b[0]).toFixed(1) + ' ' + Y(b[2]).toFixed(1); }).join(' ');
    var line = pts.map(function (o, i) { return (i ? 'L' : 'M') + X(o.a).toFixed(1) + ' ' + Y(o.v).toFixed(1); }).join(' '), last = pts[pts.length - 1];
    var mo = function (a) { return Math.floor(a / 30.4375) + '개월'; };
    return '<svg class="bb-chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(unit) + ' 기준선과 기록" style="color:' + col + '">'
      + '<path d="' + up + ' ' + dn + ' Z" fill="currentColor" fill-opacity=".10"/><path d="' + mid + '" fill="none" stroke="currentColor" stroke-opacity=".45" stroke-width="1.5" stroke-dasharray="4 4"/>'
      + (pts.length > 1 ? '<path d="' + line + '" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>' : '')
      + pts.map(function (o) { return '<circle cx="' + X(o.a).toFixed(1) + '" cy="' + Y(o.v).toFixed(1) + '" r="4" fill="currentColor" stroke="var(--u-surf)" stroke-width="1.5"/>'; }).join('')
      + '<text x="12" y="' + (H - 4) + '" font-size="11" fill="var(--u-mid)">' + mo(a0) + '</text><text x="' + (W - 12) + '" y="' + (H - 4) + '" font-size="11" fill="var(--u-mid)" text-anchor="end">' + mo(a1) + '</text>'
      + '<text x="' + Math.min(W - 12, X(last.a) + 0).toFixed(1) + '" y="' + (Y(last.v) - 9).toFixed(1) + '" font-size="12" font-weight="700" fill="var(--u-ink)" text-anchor="end">' + esc(last.v + unit) + '</text></svg>'
      + '<div class="bb-stdlg" aria-hidden="true" style="color:' + col + '"><span><i class="bd"></i>또래 3~97번째</span><span><i class="md"></i>가운데(50번째)</span><span><i class="pt"></i>우리 아기</span></div>';
  }
  function stdCard(k) {
    var G = window.GROWSTD; if (!G || !k || k.kind === 'preg' || !k.birth) return '';
    var age = dayDiff(k.birth, TODAY), sx = sexOf(k);
    var hd = '<div class="row"><b style="font-size:15px">또래 기준과 견주기</b></div>';
    if (age > G.maxDays) return '<div class="card" style="gap:8px" data-ds-new="2026-11-27">' + hd + '<span class="sub">36개월부터는 질병관리청 성장도표 계산기에서 견주어 볼 수 있습니다.</span><a class="lnk" href="https://knhanes.kdca.go.kr/knhanes/grtcht/clclt/measClclt.do" target="_blank" rel="noopener">성장도표 계산기 열기</a></div>';
    if (!sx) return '<div class="card" style="gap:10px" data-ds-new="2026-11-27">' + hd + '<span class="sub">기준이 남아 · 여아로 나뉘어 있어 먼저 골라 주시길 바랍니다.</span><div class="grid2"><button type="button" class="btn ghost" data-gsex="m">남아</button><button type="button" class="btn ghost" data-gsex="f">여아</button></div><span class="bb-note">고른 성별은 이 비교에만 쓰며 이 기기에만 저장됩니다.</span></div>';
    var g = evs('grow'), L = [];
    GSTD.forEach(function (x) {
      var e = g.filter(function (r) { return num(r[x[0]]) != null; })[0]; if (!e) return;
      var d = dk(new Date(e.t)), a = dayDiff(k.birth, d), r = a >= 0 ? G.at(sx, x[0], a, +e[x[0]]) : null; if (!r) return;
      L.push({ n: x[1], p: Math.max(2, Math.min(100, r.p)), c: x[3], label: pcText(r.p), s: e[x[0]] + x[2] + ' · ' + dl(d), attrs: 'data-gstd="' + x[0] + '"' });
    });
    var cur = S.gstd && GSTD.some(function (x) { return x[0] === S.gstd; }) ? S.gstd : (L[0] ? GSTD.filter(function (x) { return x[1] === L[0].n; })[0][0] : 'cm'), cx = GSTD.filter(function (x) { return x[0] === cur; })[0];
    return '<div class="card" style="gap:10px" data-ds-new="2026-11-27">' + hd
      + (L.length ? '<span class="sub">마지막 기록이 또래 100명 중 몇 번째쯤인지입니다.</span>' + GR.rings(L) : '<span class="sub">키 · 몸무게 · 머리둘레를 기록하면 또래 기준과 견주어 보여 드립니다.</span><button type="button" class="btn ghost" data-q="grow">+ 성장 기록</button>')
      + '<div class="bb-seg" role="group" aria-label="그래프 고르기">' + GSTD.map(function (x) { return '<button type="button" data-gstd="' + x[0] + '" aria-pressed="' + (x[0] === cur) + '"' + (x[0] === cur ? ' class="on"' : '') + '>' + x[1] + '</button>'; }).join('') + '</div>'
      + stdChart(k, sx, cur, cx[2], cx[3])
      + '<div class="row"><span class="bb-note" style="margin:0">판단이 아니라 위치입니다. 성장 평가는 영유아 건강검진에서 받으시길 바랍니다.</span><button type="button" class="lnk" data-gsex="' + (sx === 'm' ? 'f' : 'm') + '" style="white-space:nowrap;background:none;color:var(--u-mid);font-weight:600">' + (sx === 'm' ? '여아' : '남아') + ' 기준으로</button></div></div>';
  }
  function vGrow() {
    var g = evs('grow'), dia = evs('diary');
    return '<div class="card" style="gap:2px"><div class="row"><b style="font-size:15px">키 · 몸무게 기록</b><button type="button" class="lnk" data-q="grow">+ 키 · 몸무게</button></div>'
      + (g.length ? g.slice(0, 20).map(function (e) { return row(e, true); }).join('') : '<span class="sub">아직 기록이 없습니다. 위 단추를 누르면 바로 남습니다.</span>')
      + '<span class="bb-note">변화 그래프와 또래 기준은 「통계」에서 봅니다.</span></div>'
      + (evs('body').length || evs('visit').length ? '<div class="card" style="gap:2px"><b style="font-size:15px">임신 기간 기록</b><span class="sub">출산 전에 남긴 몸 상태 · 진료 기록입니다.</span>' + evs('visit').concat(evs('body')).sort(function (a, b) { return b.t - a.t; }).slice(0, 8).map(function (e) { return row(e, true); }).join('') + '</div>' : '')
      + '<div class="card" style="gap:10px"><div class="row"><b style="font-size:15px">성장 일기 · 첫 순간</b><button type="button" class="lnk" data-q="diary">+ 일기</button></div>'
      + (dia.length ? dia.slice(0, 20).map(function (e) { return '<button type="button" class="bb-diary card link" data-ev="' + esc(e.id) + '" style="border:0;padding:0;background:none">' + (e.photo ? '<img class="bb-photo" src="' + esc(e.photo) + '" alt="">' : '') + '<span class="row"><b style="font-size:15.5px">' + esc(e.title || '일기') + '</b><span class="sub">' + esc(dl(dk(new Date(e.t)))) + (kid().birth ? ' · D+' + (dayDiff(kid().birth, dk(new Date(e.t))) + 1) : '') + '</span></span>' + (e.memo ? '<span class="sub" style="text-align:left">' + esc(e.memo) + '</span>' : '') + '</button>'; }).join('') : '<span class="sub">첫 미소 · 첫 뒤집기 · 첫 걸음 같은 순간을 사진과 한 줄로 남겨 보시길 바랍니다.</span>')
      + '</div>';
  }
  function vBody() {
    var b = evs('body');
    return '<div class="card" style="gap:2px"><div class="row"><b style="font-size:15px">몸 상태 기록</b><button type="button" class="lnk" data-q="body">+ 몸 상태</button></div>'
      + (b.length ? b.slice(0, 20).map(function (e) { return row(e, true); }).join('') : '<span class="sub">아직 기록이 없습니다. 위 단추를 누르면 바로 남습니다.</span>')
      + '<span class="bb-note">몸무게 · 혈압 그래프는 「통계」에서 봅니다.</span></div>'
      + '<div class="card" style="gap:8px"><div class="row"><b style="font-size:15px">일기</b><button type="button" class="lnk" data-q="diary">+ 일기</button></div><span class="sub">초음파 사진 · 처음 느낀 태동 같은 순간을 남겨 보시길 바랍니다.</span>' + evs('diary').slice(0, 10).map(row).join('') + '</div>';
  }
  /* 관리: 상위 이름 「관리」 아래 기록 종류별로 나눕니다(아기 — 기록 · 건강 · 성장 · 타임라인 / 예비 엄마 — 기록 · 몸 상태 · 진료 · 타임라인) */
  var IPI = { log: ['#8C4A5E', 'M7 4h10v16H7zM10 8h4M10 12h4M10 16h2'], health: ['#A8432F', 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z'], grow: ['#5F6E1E', 'M5 20V10M12 20V4M19 20v-7'],
    album: ['#3C5A73', 'M4 5h16v14H4zM8 13l3-3 3 3 2-2 4 4'], body: ['#B7862C', 'M12 21s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.6-7 10-7 10zM9 12h6'], visit: ['#2F6F8F', 'M4 20V9l8-5 8 5v11zM12 10v6M9 13h6'] };
  function ipill(k, label, on, attr) { var ic = IPI[k] || ['#6E655B', 'M5 12h14']; return '<button type="button" class="ds-ip' + (on ? ' on' : '') + '" ' + attr + ' aria-pressed="' + !!on + '"><span class="ds-ipi" style="background:' + ic[0] + '"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + ic[1] + '"/></svg></span>' + label + '</button>'; }
  function vManage(k) {
    var L = k.kind === 'preg' ? [['log', '전체 기록'], ['body', '몸 상태'], ['visit', '진료'], ['album', '타임라인 · 수첩']] : [['log', '전체 기록'], ['health', '건강'], ['grow', '성장'], ['album', '타임라인 · 수첩']];
    if (!L.some(function (x) { return x[0] === S.sub; })) S.sub = 'log';
    /* 2026-11-26 대표 메뉴 시안 「B」(가계부 · 반려동물과 같은 그림 알약 — datasmith-fit.css .ds-ip) */
    /* 2026-11-28 대표 「반려동물처럼 맞춰 줘」: 묶음 머리를 붙임 */
    var P = function (x) { return ipill(x[0], x[1], S.sub === x[0], 'data-sub="' + x[0] + '"'); };
    var bar = '<div class="ds-ipm bb-sub">' + [[k.kind === 'preg' ? '몸 · 진료' : '몸 · 건강', L.slice(0, 3)], ['모아 보기', L.slice(3)]].map(function (g) { return '<div class="ds-ipg"><div class="ds-ipg-h"><span>' + g[0] + '</span></div><div class="ds-ipr" role="group" aria-label="' + g[0] + '">' + g[1].map(P).join('') + '</div></div>'; }).join('') + '</div>';
    var m = S.sub === 'album' ? vAlbum() : S.sub === 'health' ? vHealth() : S.sub === 'grow' ? vGrow() : S.sub === 'body' ? vBody() : S.sub === 'visit' ? vVisit() : vLog();
    return bar + m;
  }
  /* 보고서: 그래프 · 7일 요약만 모읍니다(판단은 말하지 않음) */
  function weekCard(k) {
    var days = []; for (var i = 6; i >= 0; i--) days.push(addDays(TODAY, -i));
    var by = {}; evs().forEach(function (e) { var d = dk(new Date(e.t)); if (days.indexOf(d) >= 0) (by[d] = by[d] || []).push(e); });
    var R = days.map(function (d) { var l = by[d] || []; return { d: d, f: l.filter(function (e) { return /^(breast|bottle|solid)$/.test(e.type) && !e.run; }).length, ml: l.filter(function (e) { return e.type === 'bottle' || e.type === 'pump'; }).reduce(function (a, e) { return a + (+e.ml || 0); }, 0), dp: l.filter(function (e) { return e.type === 'diaper'; }).length, sl: l.filter(function (e) { return e.type === 'sleep' && !e.run; }).reduce(function (a, e) { return a + ((e.end || e.t) - e.t); }, 0) }; });
    var mx = Math.max.apply(0, R.map(function (r) { return r.sl; }).concat([1]));
    return '<div class="card" style="gap:8px"><div class="row"><b style="font-size:15px">최근 7일</b><span class="sub">수유 · 분유 · 기저귀 · 잠</span></div>'
      + '<div class="bb-week"><div class="r h"><span></span><span class="n">수유</span><span class="n">분유</span><span class="n">기저귀</span><span>잠</span><span class="n">시간</span></div>' + R.map(function (r) { return '<div class="r"><span class="d">' + esc(dl(r.d)) + '</span><span class="n">' + r.f + '회</span><span class="n">' + r.ml + 'ml</span><span class="n">' + r.dp + '회</span><span class="bar" title="잠"><i style="width:' + Math.round(100 * r.sl / mx) + '%"></i></span><span class="n">' + (r.sl ? (r.sl / 3600000).toFixed(1) + '시간' : '-') + '</span></div>'; }).join('') + '</div>'
      + '<span class="bb-note">수유 횟수 · 분유와 유축 양 · 기저귀 횟수 · 잔 시간입니다. 기록한 것만 셉니다.</span></div>';
  }
  /* 기록으로 본 흐름(2026-11-21 대표 지시 — datasmith-signals.js · baby/signals.js, 이 기기 안에서만 계산) */
  function flowCard() { return window.DS_SIGNALS ? '<div class="row" style="margin:2px 2px -4px" data-ds-new="2026-11-21"><b style="font-size:15px" id="bbFlow">기록으로 본 흐름</b></div>' + window.DS_SIGNALS.cardHtml('baby') : ''; }
  function vReport(k) {
    if (k.kind === 'preg') {
      var b = evs('body');
      return flowCard() + pregBar(k)
        + '<div class="card" style="gap:8px"><b style="font-size:15px">몸무게</b>' + chart(b, 'kg', 'kg') + '</div>'
        + '<div class="card" style="gap:8px"><b style="font-size:15px">혈압(수축기)</b>' + chart(b, 'bp1', '') + '<span class="bb-note">집에서 잰 값의 기록입니다. 진료 때 보여 주시면 도움이 될 수 있습니다.</span></div>'
        + '<div class="card"><div class="bb-tot"><div><b>' + evs('visit').length + '</b><span>진료</span></div><div><b>' + b.length + '</b><span>몸 상태</span></div><div><b>' + evs('diary').length + '</b><span>일기</span></div><div><b>' + (evs('bump').length + evs('scan').length) + '</b><span>사진</span></div></div></div>';
    }
    var g = evs('grow');
    return grReport(k) + (window.DS_BABY_COND ? DS_BABY_COND.html() : '') + flowCard() + weekCard(k)
      + '<div class="card" style="gap:8px"><b style="font-size:15px">성장</b><span class="sub" style="font-weight:700">몸무게</span>' + chart(g, 'kg', 'kg') + '<span class="sub" style="font-weight:700">키</span>' + chart(g, 'cm', 'cm') + '<span class="sub" style="font-weight:700">머리둘레</span>' + chart(g, 'head', 'cm')
      + '<span class="bb-note">성장 속도는 아기마다 다릅니다. 걱정되는 점은 영유아 건강검진이나 다니는 병원에서 상담하시길 바랍니다.</span></div>'
      + stdCard(k)
      + '<div class="card" style="gap:8px"><b style="font-size:15px">체온</b>' + chart(evs('temp'), 'c', '℃') + '<span class="bb-note">집에서 잰 값의 기록입니다. 열이 나거나 걱정되면 병원에 문의하시길 바랍니다.</span></div>'
      + (evs('body').length ? '<div class="card" style="gap:8px"><b style="font-size:15px">임신 기간 몸무게</b>' + chart(evs('body'), 'kg', 'kg') + '</div>' : '');
  }
  /* 설정: 예전 「육아 설정」 창을 탭 화면으로 */
  function grSet(k) {
    if (!window.GR || !k) return '';
    var g = evs('grow').filter(function (e) { return e.kg || e.cm; }), lg = g[0], all = evs();
    var L = k.kind === 'preg' ? [{ i: 'heart', c: 'var(--sp)', t: '몸 상태', v: evs('body').length + '건', sub: '기록 보기', attrs: 'data-sub="body"' }, { i: 'hosp', c: 'var(--q-plum,#8C4A5E)', t: '진료', v: evs('visit').length + '건', sub: '다음 진료 · 기록', attrs: 'data-sub="visit"' }]
      : [{ i: 'ruler', c: 'var(--s-fam,#3C5A73)', t: '키', v: lg && lg.cm ? lg.cm + 'cm' : '-', sub: lg ? dl(dk(new Date(lg.t))) + ' 측정' : '성장 기록을 입력하시길 바랍니다', attrs: 'data-sub="grow"' }, { i: 'heart', c: 'var(--sp)', t: '몸무게', v: lg && lg.kg ? lg.kg + 'kg' : '-', sub: lg ? dl(dk(new Date(lg.t))) + ' 측정' : '성장 기록', attrs: 'data-sub="grow"' }];
    L.push({ i: 'note', c: 'var(--q-gold,#8A6416)', t: '타임라인 · 수첩', v: (evs('diary').length + evs('bump').length + evs('scan').length) + '건', sub: '사진 · 일기 · 인쇄', attrs: 'data-sub="album"' });
    L.push({ i: 'chart', c: 'var(--q-blue,#3F4F86)', t: '전체 기록', v: all.length + '건', sub: '기록 탭에서 보기', attrs: 'data-sub="log"' });
    return GR.head('기록장 한눈에') + GR.tiles(L) + (k.kind === 'preg' ? '' : '<button type="button" class="gr-edit" data-q="grow">+ 성장 기록 (키 · 몸무게 · 머리둘레)</button>');
  }
  /* 휴지통(2026-11-26 대표 「지운 내역 30일 뒤에 삭제」 — 가계부 · 반려동물과 같은 규칙): 지운 기록의 사본을 이 기기(D.trash)에만 30일 보관 · 지난 것은 저절로 지움 ·
     「복원」은 이용자가 누를 때만, 비우기는 두 번. 서버 · 파일 내려받기에는 넣지 않습니다. 기록장을 통째로 지운 경우(기록장이 없음)는 넣지 않습니다. */
  var TR_DAYS = 30;
  function trashList() { var L = Array.isArray(D.trash) ? D.trash : [], lim = Date.now() - TR_DAYS * 864e5, K = L.filter(function (x) { return x && x.at > lim && x.v && TYPES[x.v.type]; }); if (K.length !== L.length) D.trash = K; return K; }
  function trashPut(list) {
    list = (list || []).filter(function (e) { return e && e.kid && D.kids.some(function (k) { return k.id === e.kid; }); }); if (!list.length) return;
    var at = Date.now(), L = trashList(); list.forEach(function (e) { var c = (typeof PH !== 'undefined' && PH.tmp && PH.tmp[e.id]) ? strip(e) : e; try { L.unshift({ v: JSON.parse(JSON.stringify(c)), at: at }); } catch (x) {} }); D.trash = L.slice(0, 300);
  }
  function trashCard() {
    var n = trashList().length; if (!n) return '';
    return '<div class="card bs-card"><b class="bs-h">휴지통</b><button type="button" class="bs-row" data-btrash="open"><span class="bs-ic"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg></span><span class="bs-tx"><b>지운 기록 ' + n + '건</b><small>' + TR_DAYS + '일 동안 되살릴 수 있습니다</small></span><span class="bs-go" aria-hidden="true">›</span></button></div>';
  }
  function trashSheet() {
    var L = trashList();
    openSheet('휴지통', '<span class="sub">이 기기에서 지운 기록을 ' + TR_DAYS + '일 동안 보관합니다. 「복원」을 누르면 삭제하기 전 그대로 다시 저장합니다.</span>'
      + (L.length ? L.map(function (x, i) { var e = x.v, k = D.kids.filter(function (y) { return y.id === e.kid; })[0], left = Math.max(1, Math.ceil((x.at + TR_DAYS * 864e5 - Date.now()) / 864e5));
          return '<div class="bb-row" style="cursor:default"><span class="ic" aria-hidden="true">' + TYPES[e.type][1] + '</span><span class="t"><b>' + TYPES[e.type][0] + '</b><span>' + esc([k ? k.name : '', dl(dk(new Date(e.t))), evText(e), left + '일 남음'].filter(Boolean).join(' · ')) + '</span></span><button type="button" class="btn ghost" style="flex:none;min-height:40px;padding:0 14px" data-btrash="back" data-i="' + i + '">복원</button></div>'; }).join('')
        + '<button type="button" class="lnk" data-btrash="clear" style="align-self:center;color:var(--u-err,#B5473A);margin-top:8px">휴지통 비우기(이 기기)</button>'
        : '<span class="sub">비어 있습니다.</span>'));
  }
  function trashBack(i) {
    var L = trashList(), x = L[i]; if (!x) return; var e = JSON.parse(JSON.stringify(x.v));
    if (!D.kids.some(function (k) { return k.id === e.kid; })) { toast('그 기록장이 없어 복원할 수 없습니다'); return; }
    L.splice(i, 1); D.trash = L;
    if (D.ev.some(function (y) { return y.id === e.id; })) { toast('이미 기록에 있습니다'); save(); trashSheet(); return; }
    delete e.u; D.ev.push(e); if (D.del) delete D.del[e.id];
    save(); render(); trashSheet(); toast(TYPES[e.type][0] + ' 기록을 복원했습니다');
  }
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('[data-btrash]'); if (!b) return; var a = b.getAttribute('data-btrash');
    if (a === 'open') return trashSheet();
    if (a === 'back') return trashBack(+b.getAttribute('data-i'));
    if (a === 'clear') { if (b.getAttribute('data-armed') !== '1') { b.setAttribute('data-armed', '1'); b.textContent = '한 번 더 누르면 비웁니다 · 되살릴 수 없습니다'; return; } D.trash = []; save(); closeSheet(true); render(); toast('휴지통을 비웠습니다'); }
  });
  function vSet(k) {
    var own = !(roKid(k) || (k.own && k.own !== UID));
    /* 2026-11-25 대표 「버튼 크기 · 눈에 안 들어온다 · 이 버튼은 필요 없다」: 설정 목록 줄 · 보관 두 칸 · 반려동물로 가기 단추는 뺌(서비스 바꾸기는 로고에서) */
    var IC = function (d) { return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; };
    var LR = function (attr, ic, t, sub) { return '<button type="button" class="bs-row" ' + attr + '><span class="bs-ic">' + IC(ic) + '</span><span class="bs-tx"><b>' + t + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</span><span class="bs-go" aria-hidden="true">›</span></button>'; };
    var h = grSet(k) + '<div class="card bs-card"><b class="bs-h">기록장</b>'
      + (own ? LR('data-editkid="1"', '<path d="M4 20h4L19 9l-4-4L4 16z"/>', '이름 · 날짜 · 사진 수정', esc(k.name) + ' · ' + kLabel(k)) : '<span class="sub">함께 쓰는 분의 기록장이라 이 기기에서 고칠 수 없습니다.</span>')
      + LR('data-newkid="1"', '<path d="M12 5v14M5 12h14"/>', '기록장 더하기', '다른 태아 · 영유아 기록장')
      + LR('data-bulk="1" data-ds-new="2026-11-28"', '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6"/>', 'AI로 한 번에 입력', '엑셀 · 메모에 남긴 기록 옮기기') + '</div>'
      + '<div class="card bs-card"><b class="bs-h">기록 보관</b><span class="sub">' + (D.sync && D.sync.on ? '태아 · 영유아 기록은 이 기기와 계정에 저장됩니다(사진은 함께 보기를 켠 것만). 파일로도 정기적으로 백업하시길 바랍니다.' : '태아 · 영유아 기록은 이 기기에만 저장됩니다. 기기를 바꾸거나 브라우저 기록을 삭제하면 복구할 수 없으므로, 정기적으로 파일로 내려받아 백업하시길 바랍니다.') + '</span>'
      + '<div class="bs-two"><button type="button" class="bs-tile on" data-export="1">' + IC('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>') + '<b>파일로 내려받기</b><small>지금 기록을 파일 하나로</small></button>'
      + '<label class="bs-tile"><input id="fImport" type="file" accept="application/json,.json" hidden>' + IC('<path d="M12 20V9M7 14l5-5 5 5M5 4h14"/>') + '<b>파일 불러오기</b><small>지금 기록은 지워지지 않음</small></label></div></div>'
      + syncSettings() + trashCard() + (window.DS_CHAIN && own ? DS_CHAIN.settingsHtml() : '');
    if (D.sync && D.sync.on) setTimeout(shareLoad, 0);
    return h;
  }
  function vVisit() {
    var v = evs('visit'), nx = v.filter(function (e) { return e.next && e.next >= TODAY; }).sort(function (a, b) { return a.next < b.next ? -1 : 1; })[0];
    return '<div class="card" style="gap:8px"><div class="row"><b style="font-size:15px">진료</b><button type="button" class="lnk" data-q="visit">+ 진료 기록</button></div>'
      + (nx ? '<span class="sub">다음 진료: <b>' + esc(dl(nx.next)) + '</b> · ' + dayDiff(TODAY, nx.next) + '일 남음</span>' : '<span class="sub">진료 내용과 다음 진료일을 적어 두면 여기서 알려 드립니다.</span>')
      + v.slice(0, 20).map(function (e) { return row(e, true); }).join('') + '</div>'
      + (evs('kick').length ? timeline(evs('kick').slice(0, 10), '태동 기록') : '') + planCard(kid(), 'birth');
  }

  /* ---------- 주차 · 하루 띠 · 진통 (2026-11-20 대표 지시 「1차 · 2차 한 번에」) ---------- */
  function wkLabel(k, day) {
    if (!k) return '';
    if (k.birth && day >= k.birth) { var b = new Date(k.birth + 'T12:00:00'), n = new Date(day + 'T12:00:00'), mo = (n.getFullYear() - b.getFullYear()) * 12 + n.getMonth() - b.getMonth(); if (n.getDate() < b.getDate()) mo--; return 'D+' + (dayDiff(k.birth, day) + 1) + (mo >= 1 ? ' · ' + mo + '개월' : ''); }
    if (!k.due) return ''; var g = 280 - dayDiff(day, k.due); if (g < 0 || g > 300) return '';
    return '임신 ' + Math.floor(g / 7) + '주 ' + (g % 7) + '일';
  }
  /* 임신 주차 막대: 0~40주 중 지금 자리, 초기 · 중기 · 후기. 의학 설명은 붙이지 않고, 주차별 정보는 공공 누리집으로 안내합니다 */
  function pregBar(k) {
    if (!k.due) return ''; var g = 280 - dayDiff(TODAY, k.due); if (g < 0) return '';
    var w = Math.floor(g / 7), pc = Math.max(0, Math.min(100, g / 280 * 100)), stg = w < 14 ? '임신 초기' : w < 28 ? '임신 중기' : '임신 후기', left = Math.max(0, 280 - g);
    return '<div class="card" style="gap:10px" data-ds-new="2026-11-20"><div class="row"><b style="font-size:15px">' + stg + ' · ' + w + '주</b><span class="sub">' + (g >= 280 ? (g > 280 ? '출산 예정일이 ' + (g - 280) + '일 지났습니다' : '오늘이 출산 예정일입니다') : '출산 예정일까지 ' + Math.floor(left / 7) + '주 ' + (left % 7) + '일') + '</span></div>'
      + '<div class="bb-wk" role="img" aria-label="임신 40주 중 ' + w + '주"><i style="width:' + pc.toFixed(1) + '%"></i><span style="left:35%"></span><span style="left:70%"></span></div>'
      + '<div class="bb-wkl"><span>초기</span><span>중기</span><span>후기</span><span>40주</span></div>'
      + '<span class="bb-note">주차별 몸과 아기의 변화는 임신육아종합포털(아이사랑)에서 볼 수 있습니다. 만삭 · 태아 사진을 남기면 주차가 저절로 붙어 수첩으로 모입니다.</span></div>';
  }
  /* 최근 24시간 띠: 잠(칸) · 수유(세로선) · 기저귀(점). 시각만 보여 주고 좋다 · 나쁘다는 말하지 않습니다 */
  function dayBand(k) {
    return '';   /* 2026-11-28 대표 「덜어내기」: 대시보드의 24시간 띠를 뺌(기록은 그대로 — 다시 보이려면 이 줄만 지움) */
    var now = Date.now(), t0 = now - 864e5, W = 320, X = function (t) { return Math.max(0, Math.min(W, (t - t0) / 864e5 * W)); };
    var list = D.ev.filter(function (e) { return e.kid === k.id && ((e.end || e.t) >= t0) && /^(breast|bottle|solid|pump|sleep|diaper)$/.test(e.type); });
    if (!list.length) return '';
    var sl = list.filter(function (e) { return e.type === 'sleep'; }).map(function (e) { var a = X(e.t), b = X(e.run ? now : (e.end || e.t)); return '<rect x="' + a.toFixed(1) + '" y="10" width="' + Math.max(2, b - a).toFixed(1) + '" height="18" rx="4" fill="var(--sp)" opacity=".28"/>'; }).join('');
    var fd = list.filter(function (e) { return /^(breast|bottle|solid|pump)$/.test(e.type); }).map(function (e) { var a = X(e.t); return '<rect x="' + (a - 1.5).toFixed(1) + '" y="6" width="3" height="26" rx="1.5" fill="var(--sp)"/>'; }).join('');
    var dp = list.filter(function (e) { return e.type === 'diaper'; }).map(function (e) { return '<circle cx="' + X(e.t).toFixed(1) + '" cy="38" r="3" fill="var(--u-mid)"/>'; }).join('');
    var tk = ''; for (var h = 0; h <= 24; h += 6) { var tt = t0 + h * 36e5, d = new Date(tt); tk += '<text x="' + Math.min(W - 2, Math.max(2, h / 24 * W)).toFixed(1) + '" y="56" font-size="10" fill="var(--u-mid)" text-anchor="' + (h === 0 ? 'start' : h === 24 ? 'end' : 'middle') + '">' + (h === 24 ? '지금' : pad(d.getHours()) + ':' + pad(d.getMinutes())) + '</text>'; }
    return '<div class="card" style="gap:6px" data-ds-new="2026-11-20"><div class="row"><b style="font-size:15px">최근 24시간</b><span class="bb-lg"><i class="s"></i>잠<i class="f"></i>수유<i class="d"></i>기저귀</span></div>'
      + '<svg class="bb-chart" viewBox="0 0 ' + W + ' 60" role="img" aria-label="최근 24시간의 잠 · 수유 · 기저귀"><rect x="0" y="10" width="' + W + '" height="18" rx="4" fill="var(--u-hair)"/>' + sl + fd + dp + tk + '</svg></div>';
  }
  /* 출산 예정일이 되면 맨 위에 전환을 묻습니다(2026-11-20 대표 지시). 「나중에」를 누르면 그날은 다시 묻지 않습니다 */
  function bornAsk(k) {
    if (!k.due || TODAY < k.due || k.bornAskOff === TODAY) return '';
    var over = dayDiff(k.due, TODAY);
    return '<div class="card bb-ask" data-ds-new="2026-11-20"><b style="font-size:16px">' + (over ? '출산 예정일이 ' + over + '일 지났습니다' : '오늘이 출산 예정일입니다') + '</b><span class="sub">아기를 만나셨다면 이 기록장을 아기 기록장으로 바꾸시겠습니까? 지금까지의 사진 · 일기 · 기록은 그대로 이어집니다.</span><div class="grid2"><button type="button" class="btn ghost" data-asklater="1">나중에</button><button type="button" class="btn sp" data-born="1">전환하기</button></div></div>';
  }

  /* ---------- 사진 · 일기 타임라인과 수첩(PDF) (2026-11-20 대표 지시 「만삭 · 태아 사진 · 육아 일기를 그 시점 타임라인으로 쭉 · 프린트해서 바로 수첩이 되게 이쁘게」) ----------
     만삭 사진(bump) · 태아 사진(scan) · 일기(diary)와 알게 된 날 · 태어난 날을 날짜순으로 잇습니다. 출산 · 영유아로 전환해도 같은 기록장이라 그대로 이어집니다.
     수첩은 이 기기에서 인쇄 화면으로 만듭니다(「PDF로 저장」). 사진 · 글은 서버로 보내지 않습니다. */
  function albumItems(k, f) {
    var it = D.ev.filter(function (e) { return e.kid === k.id && (/^(bump|scan)$/.test(e.type) || (e.type === 'diary' && (e.photo || e.memo || e.title))); }).map(function (e) { return { t: e.t, day: dk(new Date(e.t)), e: e }; });
    if (k.knew) it.push({ t: new Date(k.knew + 'T09:00:00').getTime(), day: k.knew, ms: 'knew' });
    if (k.birth) it.push({ t: new Date(k.birth + 'T09:00:00').getTime(), day: k.birth, ms: 'born' });
    f = f || {};
    it = it.filter(function (x) { var born = k.birth && x.day >= k.birth; if (f.range === 'preg' && (born && x.ms !== 'born')) return false; if (f.range === 'born' && !born) return false; if (x.e && f.types && f.types.indexOf(x.e.type) < 0) return false; if (f.photo && x.e && !x.e.photo) return false; return true; });
    return it.sort(function (a, b) { return a.t - b.t; });
  }
  function msText(k, x) { return x.ms === 'born' ? esc(k.name) + ', 만났습니다' : '임신 확인한 날'; }
  function albumCard() {
    var k = kid(), n = albumItems(k).filter(function (x) { return x.e; }).length, ph = albumItems(k).filter(function (x) { return x.e && x.e.photo; }).slice(-3);
    return '<button type="button" class="card link bb-alc" data-q="album" data-ds-new="2026-11-20"><span class="bb-thumbs">' + (ph.length ? ph.map(function (x) { return '<img src="' + esc(x.e.photo) + '" alt="">'; }).join('') : '<i>' + ICON.book + '</i>') + '</span><span style="flex:1;min-width:0;display:flex;flex-direction:column;text-align:left"><b style="font-size:16px">타임라인 · 수첩 만들기</b><span class="sub">' + (n ? '사진 · 일기 ' + n + '개를 날짜순으로 봅니다. PDF 수첩으로도 만듭니다.' : '만삭 · 태아 사진과 일기를 남기면 날짜순으로 모입니다.') + '</span></span><span aria-hidden="true" style="color:var(--u-mid)">›</span></button>';
  }
  function vAlbum() {
    var k = kid(), f = S.af || 'all', it = albumItems(k, { range: f === 'preg' || f === 'born' ? f : '', photo: f === 'photo' });
    var chip = function (v, l) { return '<button type="button" data-af="' + v + '"' + (f === v ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + '>' + l + '</button>'; };
    var h = '<div class="row"><b style="font-size:15px">타임라인 · 수첩</b><button type="button" class="btn sp" data-bookopt="1" style="width:auto;padding:0 18px;min-height:44px">수첩 PDF 만들기</button></div>'
      + '<div class="chips">' + chip('all', '전체') + (k.due || k.kind === 'preg' ? chip('preg', '임신 기간') : '') + (k.birth ? chip('born', '태어난 뒤') : '') + chip('photo', '사진만') + '</div>'
      + (roKid(k) ? '' : '<button type="button" class="btn ghost" data-pbulk="1" data-ds-new="2026-11-20">사진 여러 장 한 번에 추가</button>');
    if (!it.length) return h + '<div class="card"><span class="sub">아직 모인 기록이 없습니다. ' + (k.kind === 'preg' ? '「만삭 사진」 · 「태아 사진」 · 「일기」' : '「사진 · 일기」') + '를 남기면 여기에 날짜순으로 쌓입니다.</span></div>';
    var mo = '';
    h += '<div class="bb-tl">' + it.map(function (x) {
      var ym = x.day.slice(0, 7), head = ''; if (ym !== mo) { mo = ym; head = '<div class="bb-tlm">' + (+ym.slice(0, 4)) + '년 ' + (+ym.slice(5)) + '월</div>'; }
      var lb = wkLabel(k, x.day);
      if (x.ms) return head + '<div class="bb-tli ms"><i></i><div class="c"><span class="d">' + esc(dl(x.day)) + '</span><b>' + msText(k, x) + '</b>' + (x.ms === 'born' && k.photo ? '<img class="bb-photo" src="' + esc(k.photo) + '" alt="">' : '') + '</div></div>';
      var e = x.e;
      return head + '<button type="button" class="bb-tli" data-ev="' + esc(e.id) + '"><i></i><span class="c"><span class="d">' + esc(dl(x.day)) + (lb ? ' · ' + esc(lb) : '') + ' · ' + TYPES[e.type][0] + '</span><b>' + esc(e.title || TYPES[e.type][0]) + '</b>' + (e.photo ? '<img class="bb-photo" src="' + esc(e.photo) + '" alt="" loading="lazy">' : '') + (e.memo ? '<span class="m">' + esc(e.memo) + '</span>' : '') + '</span></button>';
    }).join('') + '</div><span class="bb-note" style="text-align:center">기록을 누르면 수정할 수 있습니다. ' + (D.sync && D.sync.on ? '사진은 이 기기에 저장되고, 함께 보기를 켠 사진만 계정에 올립니다.' : '사진은 이 기기에만 저장됩니다.') + '</span>';
    return h;
  }
  function bookForm() {
    var k = kid(); S.edit = { book: 1 };
    openSheet('수첩 PDF 만들기', F('fBkTitle', '수첩 제목', '<input id="fBkTitle" type="text" maxlength="40" value="' + esc((k.name || '우리 아기') + '의 기록') + '">')
      + '<div class="fld"><span style="font-size:14.5px;font-weight:700">담을 기간</span>' + seg('bkr', [['all', '전체'], ['preg', '임신 기간'], ['born', '태어난 뒤']], 'all') + '</div>'
      + '<div class="fld"><span style="font-size:14.5px;font-weight:700">담을 것</span>' + multi('bkt', ['만삭 사진', '태아 사진', '일기', '성장 기록 표'], ['만삭 사진', '태아 사진', '일기', '성장 기록 표']) + '</div>'
      + '<div class="fld"><span style="font-size:14.5px;font-weight:700">종이 크기</span>' + seg('bks', [['A5', 'A5 수첩'], ['A4', 'A4']], 'A5') + '</div>'
      + '<span class="bb-note">다음 화면에서 미리 본 뒤 「PDF로 저장 · 인쇄」를 누르시길 바랍니다. 인쇄 창의 대상(프린터)에서 「PDF로 저장」을 고르면 파일이 되고, 인쇄소에 그대로 맡길 수 있습니다. 만드는 동안 사진과 글은 이 기기 밖으로 나가지 않습니다.</span>'
      + '<button type="button" class="btn sp" data-bookmake="1">미리 보기</button>');
  }
  function bookMake() {
    var k = kid(), title = ($('fBkTitle').value || '').trim() || (k.name + '의 기록'), range = segv('bkr') || 'all', inc = multiv('bkt'), size = segv('bks') || 'A5';
    var types = []; if (inc.indexOf('만삭 사진') >= 0) types.push('bump'); if (inc.indexOf('태아 사진') >= 0) types.push('scan'); if (inc.indexOf('일기') >= 0) types.push('diary');
    var it = albumItems(k, { range: range === 'all' ? '' : range, types: types });
    if (!it.filter(function (x) { return x.e; }).length) return toast('담을 기록이 없습니다. 기간이나 담을 것을 바꿔 보시길 바랍니다');
    closeSheet();
    var cover = k.photo || ((it.filter(function (x) { return x.e && x.e.photo; }).slice(-1)[0] || {}).e || {}).photo || '';
    var first = it[0].day, last = it[it.length - 1].day;
    var html = '<section class="bk-pg bk-cover"><div class="bk-ct"><span class="bk-kick">' + (range === 'preg' ? '기다림의 기록' : range === 'born' ? '자람의 기록' : '기다림과 자람의 기록') + '</span><h1>' + esc(title) + '</h1>' + (cover ? '<img class="bk-cimg" src="' + esc(cover) + '" alt="">' : '<div class="bk-cnone"></div>') + '<span class="bk-range">' + first.slice(0, 4) + '년 ' + esc(dl(first)) + ' — ' + (last.slice(0, 4) !== first.slice(0, 4) ? last.slice(0, 4) + '년 ' : '') + esc(dl(last)) + '</span></div><span class="bk-foot">가록 · 태아 · 영유아 기록</span></section>';
    var part = '', pn = 0;
    it.forEach(function (x) {
      var born = k.birth && x.day >= k.birth, np = born ? 'born' : 'preg';
      if (np !== part && range === 'all') { part = np; pn++;
        var msx = it.filter(function (y) { return y.ms === (np === 'preg' ? 'knew' : 'born'); })[0];
        html += '<section class="bk-div"><span class="bk-kick">Part ' + pn + '</span><h2>' + (np === 'preg' ? '기다림' : '만남과 자람') + '</h2>'
          + (np === 'born' && k.photo ? '<img class="bk-dimg" src="' + esc(k.photo) + '" alt="">' : '')
          + '<p>' + (np === 'preg' ? (msx ? esc(msx.day.slice(0, 4) + '년 ' + dl(msx.day)) + ', 너를 알게 된 날부터' : '배 속에서 자라던 날들') : esc(k.birth ? k.birth.slice(0, 4) + '년 ' + dl(k.birth) + ', 처음 만난 날부터' : '태어난 뒤의 날들')) + '</p></section>'; }
      var lb = wkLabel(k, x.day), dd = x.day.slice(0, 4) + '년 ' + dl(x.day);
      if (x.ms && range === 'all') return;
      if (x.ms) { html += '<article class="bk-en bk-ms"><span class="bk-d">' + esc(dd) + '</span><h3>' + msText(k, x) + '</h3>' + (x.ms === 'born' && k.photo ? '<img src="' + esc(k.photo) + '" alt="">' : '') + '</article>'; return; }
      var e = x.e; html += '<article class="bk-en' + (e.photo ? ' bk-ph' : ' bk-txt') + '"><span class="bk-d">' + esc(dd) + (lb ? ' · ' + esc(lb) : '') + '</span><h3>' + esc(e.title || TYPES[e.type][0]) + '</h3>' + (e.photo ? '<img src="' + esc(e.photo) + '" alt="">' : '') + (e.memo ? '<p>' + esc(e.memo).replace(/\n/g, '<br>') + '</p>' : '') + '</article>';
    });
    var g = evs('grow').slice().sort(function (a, b) { return a.t - b.t; });
    if (inc.indexOf('성장 기록 표') >= 0 && g.length && range !== 'preg') html += '<section class="bk-tbl"><h2>성장 기록</h2><table><thead><tr><th>날짜</th><th>나이</th><th>키</th><th>몸무게</th><th>머리둘레</th></tr></thead><tbody>' + g.map(function (e) { var d = dk(new Date(e.t)); return '<tr><td>' + esc(d.replace(/-/g, '.')) + '</td><td>' + esc(wkLabel(k, d)) + '</td><td>' + (e.cm ? e.cm + 'cm' : '') + '</td><td>' + (e.kg ? e.kg + 'kg' : '') + '</td><td>' + (e.head ? e.head + 'cm' : '') + '</td></tr>'; }).join('') + '</tbody></table></section>';
    html += '<section class="bk-end"><p>' + esc(title) + '</p><span>' + TODAY.replace(/-/g, '. ') + ' 만듦 · 가록</span></section>';
    var w = $('bookWrap'); if (!w) { w = document.createElement('div'); w.id = 'bookWrap'; document.body.appendChild(w); }
    var ps = document.getElementById('bkPage'); if (!ps) { ps = document.createElement('style'); ps.id = 'bkPage'; document.head.appendChild(ps); }
    ps.textContent = '@page{size:' + size + ';margin:' + (size === 'A5' ? '14mm 13mm 15mm' : '18mm 20mm 18mm') + '}';
    w.className = 'bk-' + size; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', '수첩 미리 보기');
    w.innerHTML = '<div class="bk-bar"><button type="button" class="btn ghost" data-bookclose="1" style="width:auto;padding:0 16px">닫기</button><span class="sub">미리 보기 · ' + size + '</span><button type="button" class="btn sp" data-bookprint="1" style="width:auto;padding:0 16px">PDF로 저장 · 인쇄</button></div><div class="bk-paper">' + html + '</div>';
    w.hidden = false; document.documentElement.classList.add('bk-on'); w.scrollTop = 0;
  }
  function bookClose() { var w = $('bookWrap'); if (w) { w.hidden = true; w.innerHTML = ''; } document.documentElement.classList.remove('bk-on'); }

  /* ---------- 창(시트) ---------- */
  var XB = '<button type="button" class="x" data-close="1" aria-label="닫기"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>';
  /* 창에서 다른 창으로 갔다가 돌아오기(2026-11-25 대표): 창 안의 기록 · 기록장 단추로 다른 창을 열면 지금 창을 노드째 쌓아 두고, 저장 · 닫기 때 돌아옵니다 */
  var STK = [], RET = false;
  document.addEventListener('click', function (e) { var b = e.target && e.target.closest && e.target.closest('#sheet button, #sheet a'); RET = !!(b && b.matches('[data-ret],[data-q],[data-newkid],[data-editkid],[data-bulk]')); if (b) setTimeout(function () { RET = false; }, 0); }, true);
  function openSheet(title, body) { var sh = $('sheet'), w = $('sheetWrap');
    if (w.hidden) STK = []; else if (RET) { var fr = document.createDocumentFragment(); while (sh.firstChild) fr.appendChild(sh.firstChild); STK.push({ fr: fr, edit: S.edit, y: sh.scrollTop }); }
    RET = false; sh.innerHTML = '<div class="sh-h"><b>' + title + '</b>' + XB + '</div>' + body; w.hidden = false; sh.scrollTop = 0; }
  function closeSheet(all) { if (all) STK = []; var st = STK.length ? STK.pop() : null; if (st) { var sh = $('sheet'); sh.innerHTML = ''; sh.appendChild(st.fr); S.edit = st.edit; sh.scrollTop = st.y || 0; return; }
    $('sheetWrap').hidden = true; S.edit = null; if (S.pb) { S.pb.rows.forEach(function (r) { if (r.url) try { URL.revokeObjectURL(r.url); } catch (e) {} }); S.pb = null; } }
  var F = function (id, label, input) { return '<div class="fld"><label for="' + id + '">' + label + '</label>' + input + '</div>'; };
  function nowIn(t) { var d = t ? new Date(t) : new Date(); return '<div class="grid2">' + F('fD', '날짜', '<input id="fD" type="date" value="' + dk(d) + '">') + F('fT', '시각', '<input id="fT" type="time" value="' + tm(d) + '">') + '</div>'; }
  function whenOf() { var d = $('fD') && $('fD').value, t = $('fT') && $('fT').value; if (!d) return Date.now(); var x = new Date(d + 'T' + (t || '12:00') + ':00'); return isNaN(x) ? Date.now() : x.getTime(); }
  function seg(name, opts, cur) { return '<div class="bb-seg" data-seg="' + name + '">' + opts.map(function (o) { return '<button type="button" data-v="' + o[0] + '"' + (o[0] === cur ? ' class="on"' : '') + '>' + o[1] + '</button>'; }).join('') + '</div>'; }
  function segv(name) { var b = document.querySelector('[data-seg="' + name + '"] .on'); return b ? b.getAttribute('data-v') : ''; }
  function multi(name, opts, cur) { cur = cur || []; return '<div class="bb-seg" data-multi="' + name + '">' + opts.map(function (o) { return '<button type="button" data-v="' + esc(o) + '"' + (cur.indexOf(o) >= 0 ? ' class="on"' : '') + '>' + esc(o) + '</button>'; }).join('') + '</div>'; }
  function multiv(name) { return [].map.call(document.querySelectorAll('[data-multi="' + name + '"] .on'), function (b) { return b.getAttribute('data-v'); }); }
  function fileIn(id, label, cur, accept, pick) { return '<div class="fld"><span style="font-size:14.5px;font-weight:700">' + label + '</span><label class="bb-file"><input id="' + id + '" type="file" accept="' + (accept || 'image/*') + '"><span class="pick">' + (pick || '사진 고르기') + '</span>' + (accept ? '' : '<img class="pv" alt=""' + (cur ? ' src="' + esc(cur) + '"' : ' hidden') + '>') + '<span class="nm">' + (cur ? '지금 사진이 있습니다' : '고른 ' + (accept ? '파일' : '사진') + ' 없음') + '</span></label></div>'; }
  var DEL = function (e) { var k0 = e && kid(); return e ? '<button type="button" class="bb-del" data-del="1">이 기록 삭제</button>' + (window.DS_CARENOTE && k0 ? DS_CARENOTE.btn('baby', k0.own || UID, e.id, ((TYPES[e.type] || ['기록'])[0]) + ' 기록', 'btn ghost') : '') : ''; };   /* 말풍선(2026-11-28 — 서버가 허락한 날부터 보임) */
  var MSYM = ['상처 통증', '젖몸살', '허리 · 손목 통증', '잠 부족', '피로', '부기', '우울함'];
  /* 다음 일정을 가계부 캘린더에도(2026-11-20, 고를 때만): 일정 이름은 뭉뚱그린 말만 보냅니다 — 진료 내용 · 접종 이름은 서버로 보내지 않습니다 */
  var CALCK = function (nm) { return '<label class="ck" data-ds-new="2026-11-20"><input type="checkbox" id="fCal"> 다음 날짜를 가계부 캘린더에도 넣기 (일정 이름: 「' + nm + '」)</label>'; };
  /* 한 번에 등록(2026-11-26 대표 지시 · /datasmith-chain.js): 새 병원 · 접종 · 예비 엄마 진료 기록에서 가계부 지출 · 캘린더 일정을 함께 남깁니다.
     가계부 · 캘린더로는 금액 · 날짜 · 뭉뚱그린 이름만(진료 내용 · 접종 이름은 넘기지 않음), 태아 · 영유아 기록 자체는 지금처럼 이 기기에만 */
  var CHN = { clinic: { cal: '아기 병원 일정', memo: '아기 병원비', next: true }, vax: { cal: '아기 병원 일정', memo: '아기 예방접종' }, visit: { cal: '병원 예약', memo: '병원비' }, med: { cal: '아기 병원 일정', memo: '아기 약값' } };   /* med: 약값도 가계부로(2026-11-27 「돌봄 위주 · 비용 붙이기」 — 약 이름은 보내지 않음) */
  function chainRows(type) {
    var D = window.DS_CHAIN, c = CHN[type], payN = function (k) { var p = D.PAYS.filter(function (x) { return x[0] === k; })[0]; return p ? p[1] : '결제 수단 고르기'; };
    var dayOf = function (v) { if (!c.next) { var n = $('fNext'); return n ? String(n.value || '') : ''; } var b = $('fD'); return D.nextDay(v, (b && b.value) || TODAY); };
    return [
      { k: 'ledger', ic: '장', color: '#A8432F', on: false, noKeep: true, def: { pay: 'card' }, keepV: ['pay'],
        t: function (v) { var a = D.num(v.amt); return '가계부 · 지출' + (a ? ' ' + D.won(a) : ''); }, s: function (v) { return '분류 「의료·건강」 · ' + payN(v.pay); },
        more: function (v) { return D.label('금액', D.input('amt', v.amt || '', 'type="text" inputmode="numeric" maxlength="13" placeholder="예: 15,000" data-dsc-comma')) + D.chips('ledger', 'pay', D.PAYS, v.pay || 'card'); } },
      { k: 'cal', ic: '캘', color: '#6B7A3A', on: !c.next, def: { after: '7' }, keepV: ['after'],
        need: c.next ? null : function () { var n = $('fNext'); return !!(n && /^\d{4}-\d{2}-\d{2}$/.test(n.value || '')); },
        t: function (v) { return D.calTitle(dayOf(v)); }, s: '「' + c.cal + '」으로 남깁니다',
        more: c.next ? function (v) { var b = $('fD'); return D.nextPick('cal', v, (b && b.value) || TODAY); } : null, day: dayOf }
    ];
  }
  var SYM = ['입덧 · 메스꺼움', '두통', '부종', '허리 통증', '변비', '속쓰림', '잠 못 듦', '피로', '배 뭉침', '다리 저림'];
  /* 지난번 양(2026-11-27 대표 「AI 없이 사용자 편의를 촘촘하게」): 분유 · 유축 · 이유식은 그 종류의 마지막 기록 양을 먼저 채움(이 기기 기록만). 이용자가 고치면 그대로 */
  function lastAmt(type) { if (!/^(bottle|pump|solid)$/.test(type || '')) return ''; var l = D.ev.filter(function (x) { return x.kid === kid().id && x.type === type && !x.run && ((+x.ml || 0) > 0 || (+x.g || 0) > 0); }).sort(function (a, b) { return b.t - a.t; })[0]; return l ? String(type === 'solid' ? (+l.g || +l.ml || '') : (+l.ml || '')) : ''; }
  document.addEventListener('input', function (e) { var t = e.target; if (t && t.id === 'fMl' && t.dataset.auto) { delete t.dataset.auto; var h = $('fMlHint'); if (h) h.hidden = true; } }, true);
  function form(type, e, pre) {
    S.edit = { type: type, id: e ? e.id : null, k: type === 'sc' ? (e ? e.k : pre) : '' };
    S.qlAt = null;
    var t = e ? e.t : null, h = '';
    /* 수유 한 단추(2026-11-20 대표 지시 「모유 · 분유 · 유축 · 이유식을 하나로, 맨 위에 모유」): 맨 위에서 종류를 고르고, 모유면 쪽 · 시간, 나머지는 양을 적습니다 */
    if (type === 'feed') { var lf = D.ev.filter(function (x) { return x.kid === kid().id && /^(breast|bottle|pump|solid)$/.test(x.type) && !x.run; }).sort(function (a, b) { return b.t - a.t; })[0], fk0 = lf ? lf.type : 'breast';
      var lb0 = evs('breast').filter(function (x) { return !x.run; })[0], nx0 = lb0 && lb0.side === 'L' ? 'R' : 'L';
      h = seg('fk', [['breast', '모유'], ['bottle', '분유'], ['pump', '유축'], ['solid', '이유식']], fk0)
        + '<div data-fg="breast"' + (fk0 === 'breast' ? '' : ' hidden') + ' style="display:flex;flex-direction:column;gap:12px"><span class="sub">' + (lb0 ? '지난번은 ' + (lb0.side === 'L' ? '왼쪽' : lb0.side === 'R' ? '오른쪽' : '양쪽') + '이었습니다. ' : '') + '시간은 적지 않아도 됩니다.</span>' + seg('side', [['L', '왼쪽'], ['R', '오른쪽'], ['B', '양쪽']], nx0) + F('fMin', '몇 분 (선택 · 모르면 비워 두셔도 됩니다)', '<input id="fMin" type="number" inputmode="numeric">') + '<div class="grid2"><button type="button" class="btn ghost" data-save="timer">타이머로 재기</button><button type="button" class="btn sp" data-save="1">지금 기록</button></div></div>'
        + '<div data-fg="other"' + (fk0 === 'breast' ? ' hidden' : '') + ' style="display:flex;flex-direction:column;gap:12px">' + F('fMl', '양 (ml · 이유식은 g)', '<input id="fMl" type="number" inputmode="numeric" placeholder="예: 120" value="' + esc(lastAmt(fk0)) + '"' + (lastAmt(fk0) ? ' data-auto="1"' : '') + '>') + '<span class="sub" id="fMlHint" role="status"' + (lastAmt(fk0) ? '' : ' hidden') + '>지난번 양으로 채웠습니다. 확인한 뒤 저장하시길 바랍니다.</span>' + '<div data-fg="solid"' + (fk0 === 'solid' ? '' : ' hidden') + '>' + F('fFood', '이유식 재료 (선택)', '<input id="fFood" type="text" maxlength="40" placeholder="예: 쌀 · 애호박">') + '</div>' + nowIn() + '<button type="button" class="btn sp" data-save="1">저장</button></div>';
      return openSheet('수유', h); }
    if (type === 'breast') { var ls = evs('breast').filter(function (x) { return !x.run; })[0], nx = ls && ls.side === 'L' ? 'R' : ls && ls.side === 'R' ? 'L' : 'L';
      h = (e ? '' : '<span class="sub">' + (ls ? '지난번은 ' + (ls.side === 'L' ? '왼쪽' : ls.side === 'R' ? '오른쪽' : '양쪽') + '이었습니다. ' : '') + '시간은 적지 않아도 됩니다.</span>') + seg('side', [['L', '왼쪽'], ['R', '오른쪽'], ['B', '양쪽']], e ? e.side : nx)
        + (e ? nowIn(t) : '') + F('fMin', '몇 분 (선택 · 모르면 비워 두셔도 됩니다)', '<input id="fMin" type="number" inputmode="numeric" value="' + (e && e.end ? Math.round((e.end - e.t) / 60000) : '') + '">'); }
    else if (type === 'bottle') h = seg('bk', [['bottle', '분유'], ['pump', '유축'], ['solid', '이유식']], e ? e.type : (pre || 'bottle')) + F('fMl', '양 (ml 또는 g)', '<input id="fMl" type="number" inputmode="numeric" placeholder="예: 120" value="' + esc(e ? (e.ml || e.g || '') : lastAmt(pre || 'bottle')) + '"' + (!e && lastAmt(pre || 'bottle') ? ' data-auto="1"' : '') + '>') + F('fFood', '이유식 재료 (선택)', '<input id="fFood" type="text" maxlength="40" placeholder="예: 쌀 · 애호박" value="' + esc(e && e.food || '') + '">') + nowIn(t);
    else if (type === 'diaper') h = seg('dk', [['pee', '소변'], ['poo', '대변'], ['both', '둘 다']], e ? e.kindD : 'pee') + F('fMemo', '특이사항 (선택)', '<input id="fMemo" type="text" maxlength="60" placeholder="예: 색이 평소와 다름" value="' + esc(e && e.memo || '') + '">') + nowIn(t);
    else if (type === 'sleep') h = nowIn(t) + F('fMin', '수면 시간(분)', '<input id="fMin" type="number" inputmode="numeric" value="' + (e ? Math.round(((e.end || e.t) - e.t) / 60000) : '') + '">');
    else if (type === 'temp') h = F('fC', '체온 (℃)', '<input id="fC" type="number" step="0.1" inputmode="decimal" placeholder="예: 37.5" value="' + esc(e ? e.c : '') + '">') + F('fMemo', '메모 (선택)', '<input id="fMemo" type="text" maxlength="60" placeholder="예: 겨드랑이로 잼" value="' + esc(e && e.memo || '') + '">') + nowIn(t) + '<span class="bb-note">열이 나거나 평소와 다르면 다니는 병원에 문의하시길 바랍니다.</span>';
    else if (type === 'med') h = F('fName', '약 이름', '<input id="fName" type="text" maxlength="40" placeholder="예: 처방받은 해열제" value="' + esc(e && e.name || '') + '">') + F('fAmt', '먹인 양 (처방 · 약 상자대로)', '<input id="fAmt" type="text" maxlength="30" placeholder="예: 3ml" value="' + esc(e && e.amount || '') + '">') + F('fEvery', '다음까지 간격 (시간, 선택)', '<input id="fEvery" type="number" step="0.5" inputmode="decimal" placeholder="약 상자 · 처방에 적힌 간격" value="' + esc(e && e.every || '') + '">') + nowIn(t) + '<span class="bb-note">가록은 약의 양이나 간격을 권하지 않습니다. 적어 주신 간격만 세어 드립니다.</span>';
    else if (type === 'clinic') h = F('fWhere', '어디', '<input id="fWhere" type="text" maxlength="40" placeholder="예: ○○소아과" value="' + esc(e && e.where || '') + '">') + F('fMemo', '진료 내용', '<input id="fMemo" type="text" maxlength="120" placeholder="예: 감기 · 약 처방" value="' + esc(e && e.memo || '') + '">') + nowIn(t);
    else if (type === 'vax') h = F('fName', '접종 이름', '<input id="fName" type="text" maxlength="40" placeholder="예: B형간염 2차" value="' + esc(e && e.name || '') + '">') + nowIn(t) + F('fWhere', '접종한 곳 (선택)', '<input id="fWhere" type="text" maxlength="40" placeholder="예: ○○소아청소년과" value="' + esc(e && e.where || '') + '">') + fileIn('fPhoto', '접종 증명서 · 수첩 사진 (선택 · 본인 보관용)', e && e.photo) + '<div class="grid2">' + F('fNext', '다음 접종 예정일 (선택)', '<input id="fNext" type="date" value="' + esc(e && e.next || '') + '">') + F('fNextName', '다음 접종 (선택)', '<input id="fNextName" type="text" maxlength="40" value="' + esc(e && e.nextName || '') + '">') + '</div>' + CALCK('아기 병원 일정');
    else if (type === 'grow') h = '<div class="grid2">' + F('fCm', '키 (cm)', '<input id="fCm" type="number" step="0.1" inputmode="decimal" value="' + esc(e && e.cm || '') + '">') + F('fKg', '몸무게 (kg)', '<input id="fKg" type="number" step="0.01" inputmode="decimal" value="' + esc(e && e.kg || '') + '">') + '</div>' + F('fHead', '머리둘레 (cm, 선택)', '<input id="fHead" type="number" step="0.1" inputmode="decimal" value="' + esc(e && e.head || '') + '">') + nowIn(t);
    else if (type === 'diary') h = '<div class="chips" data-ttl>' + (kid().kind === 'preg' ? ['첫 초음파', '처음 느낀 태동', '성별을 알게 된 날', '오늘의 배'] : ['첫 미소', '첫 뒤집기', '첫 이유식', '첫 이', '첫 걸음', '첫 말']).map(function (x) { return '<button type="button">' + x + '</button>'; }).join('') + '</div>'
      + F('fTitle', '제목', '<input id="fTitle" type="text" maxlength="40" value="' + esc(e && e.title || '') + '">') + F('fMemo', '한 줄', '<textarea id="fMemo" maxlength="400">' + esc(e && e.memo || '') + '</textarea>') + fileIn('fPhoto', '사진 (선택)', e && e.photo) + (e ? phBtn(e, e.id) : '') + nowIn(t);
    else if (type === 'body' && pre === 'weight') h = F('fKg', '몸무게 (kg)', '<input id="fKg" type="number" step="0.1" inputmode="decimal">') + nowIn(t);
    else if (type === 'body') h = '<div class="grid2">' + F('fKg', '몸무게 (kg)', '<input id="fKg" type="number" step="0.1" inputmode="decimal" value="' + esc(e && e.kg || '') + '">') + F('fBp', '혈압 (선택)', '<input id="fBp" type="text" inputmode="numeric" placeholder="예: 115/75" value="' + esc(e && e.bp1 ? e.bp1 + '/' + e.bp2 : '') + '">') + '</div>'
      + '<div class="fld"><span style="font-size:14.5px;font-weight:700">오늘 몸 상태 (여러 개)</span>' + multi('sym', SYM, e && e.sym) + '</div>'
      + '<div class="fld"><span style="font-size:14.5px;font-weight:700">기분</span>' + seg('mood', [['좋음', '좋음'], ['보통', '보통'], ['힘듦', '힘듦']], e ? e.mood : '') + '</div>'
      + F('fMemo', '메모 (선택)', '<input id="fMemo" type="text" maxlength="120" value="' + esc(e && e.memo || '') + '">') + nowIn(t) + '<span class="bb-note">기록용 참고 값입니다. 평소와 다른 증상이 있으면 다니는 병원에 바로 문의하시길 바랍니다.</span>';
    else if (type === 'visit') h = F('fMemo', '진료 내용', '<input id="fMemo" type="text" maxlength="120" placeholder="예: 정기 검진 · 초음파" value="' + esc(e && e.memo || '') + '">') + nowIn(t) + F('fNext', '다음 진료일 (선택)', '<input id="fNext" type="date" value="' + esc(e && e.next || '') + '">') + CALCK('병원 예약');
    else if (type === 'bump' || type === 'scan') h = fileIn('fPhoto', '사진', e && e.photo) + (e ? phBtn(e, e.id) : '') + F('fTitle', '제목 (선택)', '<input id="fTitle" type="text" maxlength="40" placeholder="' + (type === 'bump' ? '예: 30주 만삭 사진' : '예: 12주 초음파') + '" value="' + esc(e && e.title || '') + '">') + F('fMemo', '한 줄 (선택)', '<textarea id="fMemo" maxlength="400">' + esc(e && e.memo || '') + '</textarea>') + nowIn(t) + '<span class="bb-note">사진은 이 기기에만 저장됩니다. 주차는 사진을 찍은 날로 저절로 붙습니다. 「타임라인 · 수첩」에서 모아 보고 PDF 수첩으로 만들 수 있습니다.</span>';
    else if (type === 'contr') h = nowIn(t) + F('fSec', '길이 (초)', '<input id="fSec" type="number" inputmode="numeric" value="' + (e ? Math.round(((e.end || e.t) - e.t) / 1000) : '') + '">');
    else if (type === 'mom') h = '<div class="fld"><span style="font-size:14.5px;font-weight:700">오늘 몸 상태 (여러 개)</span>' + multi('msym', MSYM, e && e.sym) + '</div>'
      + '<div class="grid2">' + F('fSleepH', '잔 시간 (선택)', '<input id="fSleepH" type="number" step="0.5" inputmode="decimal" placeholder="예: 4" value="' + esc(e && e.sleepH || '') + '">') + '<div class="fld"><span style="font-size:14.5px;font-weight:700">기분</span>' + seg('mood', [['좋음', '좋음'], ['보통', '보통'], ['힘듦', '힘듦']], e ? e.mood : '') + '</div></div>'
      + F('fMemo', '메모 (선택)', '<input id="fMemo" type="text" maxlength="120" value="' + esc(e && e.memo || '') + '">') + nowIn(t) + '<span class="bb-note">출산 뒤 엄마의 몸과 마음을 남기는 기록입니다. 평소와 다른 증상이나 힘든 마음이 이어지면 다니는 병원이나 가까운 사람에게 꼭 이야기하시길 바랍니다.</span>';
    else if (type === 'sc') h = (window.DS_SC ? DS_SC.formHTML(S.edit.k, e, (kid() || {}).sc) : '') + nowIn(t);
    else if (type === 'kick') h = F('fN', '횟수', '<input id="fN" type="number" inputmode="numeric" value="' + esc(e ? e.n || 0 : '') + '">') + nowIn(t);
    if (!e && CHN[type] && window.DS_CHAIN && !roKid()) { h = h.replace(CALCK(CHN[type].cal), ''); DS_CHAIN.setSb(sb); DS_CHAIN.start('baby.' + type, chainRows(type)); h += DS_CHAIN.block('baby.' + type); S.chain = type; } else S.chain = null;
    openSheet((e ? '수정 · ' : '') + (pre === 'weight' ? '몸무게' : type === 'mom' ? '엄마 몸 상태' : type === 'sc' ? esc(tname({ type: 'sc', k: S.edit.k, kid: (kid() || {}).id })) + ' 기록' : TYPES[type][0]), h + (type === 'breast' && !e ? '<div class="grid2"><button type="button" class="btn ghost" data-save="timer">타이머로 재기</button><button type="button" class="btn sp" data-save="1">지금 기록</button></div>' : '<button type="button" class="btn sp" data-save="1">저장</button>') + DEL(e));
  }
  function compress(file) {
    return new Promise(function (ok) { var r = new FileReader(); r.onload = function () { var im = new Image(); im.onload = function () { var s = Math.min(1, 1400 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', .78)); }; im.onerror = function () { ok(''); }; im.src = r.result; }; r.onerror = function () { ok(''); }; r.readAsDataURL(file); });
  }
  async function doSave(how) {
    var ed = S.edit; if (!ed) return; if (roKid()) return toast('보기 전용 기록장입니다'); var type = ed.type, e = ed.id ? D.ev.filter(function (x) { return x.id === ed.id; })[0] : null, isNew = !e; if (!e) e = { type: type };
    if (type === 'feed') { var fkv = segv('fk') || 'breast'; type = fkv === 'breast' ? 'breast' : 'bottle'; e.type = fkv; }
    var t = whenOf(), v = function (id) { var el = $(id); return el ? String(el.value || '').trim() : ''; };
    if (type === 'breast') { e.side = segv('side') || 'L'; var mn = num(v('fMin'));
      if (isNew && how === 'timer') { e.t = Date.now(); e.run = true; }
      else { e.t = isNew ? (S.qlAt || Date.now() - Math.max(0, mn || 0) * 60000) : t; e.run = false; e.end = mn > 0 ? e.t + mn * 60000 : null; } }
    else if (type === 'bottle') { var bk = segv('bk') || segv('fk') || 'bottle'; e.type = bk; var q = num(v('fMl')); if (bk === 'solid') { e.g = q; e.ml = null; } else { e.ml = q; e.g = null; } e.food = v('fFood'); e.t = t; if (bk !== 'solid' && !(q > 0)) return toast('양을 적어 주시길 바랍니다'); }
    else if (type === 'diaper') { e.kindD = segv('dk') || 'pee'; e.memo = v('fMemo'); e.t = t; }
    else if (type === 'sleep') { var sm = num(v('fMin')); e.t = t; e.end = t + Math.max(0, sm || 0) * 60000; e.run = false; }
    else if (type === 'temp') { var c = num(v('fC')); if (!(c > 30 && c < 45)) return toast('체온을 다시 확인해 주시길 바랍니다'); e.c = c; e.memo = v('fMemo'); e.t = t; }
    else if (type === 'med') { e.name = v('fName'); if (!e.name) return toast('약 이름을 적어 주시길 바랍니다'); e.amount = v('fAmt'); var ev2 = num(v('fEvery')); e.every = ev2 > 0 && ev2 <= 48 ? ev2 : null; e.t = t; }
    else if (type === 'clinic') { e.where = v('fWhere'); e.memo = v('fMemo'); e.t = t; }
    else if (type === 'vax') { e.name = v('fName'); if (!e.name) return toast('접종 이름을 적어 주시길 바랍니다'); e.next = v('fNext') || null; e.nextName = v('fNextName'); e.where = v('fWhere'); var vp = $('fPhoto') && $('fPhoto').files && $('fPhoto').files[0]; if (vp) e.photo = await compress(vp); if (!isNew) e.ec = (e.ec || 0) + 1; e.t = t; }
    else if (type === 'grow') { e.cm = num(v('fCm')); e.kg = num(v('fKg')); e.head = num(v('fHead')); if (e.cm == null && e.kg == null && e.head == null) return toast('하나 이상 적어 주시길 바랍니다'); e.t = t; }
    else if (type === 'diary') { e.title = v('fTitle'); e.memo = v('fMemo'); e.t = t; var f = $('fPhoto') && $('fPhoto').files && $('fPhoto').files[0]; if (f) e.photo = await compress(f); if (!e.title && !e.memo && !e.photo) return toast('제목이나 한 줄을 적어 주시길 바랍니다'); }
    else if (type === 'body' && !$('fBp')) { e.kg = num(v('fKg')); if (!(e.kg > 20 && e.kg < 250)) return toast('몸무게를 다시 확인해 주시길 바랍니다'); e.sym = []; e.t = t; }
    else if (type === 'body') { e.kg = num(v('fKg')); var bp = /^(\d{2,3})\s*\/\s*(\d{2,3})$/.exec(v('fBp')); e.bp1 = bp ? +bp[1] : null; e.bp2 = bp ? +bp[2] : null; e.sym = multiv('sym'); e.mood = segv('mood'); e.memo = v('fMemo'); e.t = t; }
    else if (type === 'visit') { e.memo = v('fMemo') || '진료'; e.next = v('fNext') || null; e.t = t; }
    else if (type === 'bump' || type === 'scan') { var fp = $('fPhoto') && $('fPhoto').files && $('fPhoto').files[0]; if (fp) e.photo = await compress(fp); if (!e.photo) return toast('사진을 골라 주시길 바랍니다'); e.title = v('fTitle'); e.memo = v('fMemo'); e.t = t; }
    else if (type === 'contr') { var sec = num(v('fSec')); e.t = t; e.end = t + Math.max(0, sec || 0) * 1000; e.run = false; }
    else if (type === 'mom') { e.sym = multiv('msym'); var sh = num(v('fSleepH')); e.sleepH = sh > 0 && sh <= 24 ? sh : null; e.mood = segv('mood'); e.memo = v('fMemo'); e.t = t; if (!e.sym.length && !e.sleepH && !e.mood && !e.memo) return toast('하나 이상 골라 주시길 바랍니다'); }
    else if (type === 'sc') { var scr = window.DS_SC ? DS_SC.read(ed.k) : { err: '잠시 뒤 다시 시도해 주시길 바랍니다' }; if (scr.err) return toast(scr.err); Object.keys(scr).forEach(function (kk) { e[kk] = scr[kk]; }); e.t = t; }
    else if (type === 'kick') { e.n = Math.max(0, Math.round(num(v('fN')) || 0)); e.t = t; if (e.end && e.end < e.t) e.end = e.t; }
    var chP = null;   /* 함께 처리하기: 빈칸 확인과 날짜는 창이 닫히기 전에 */
    if (isNew && S.chain === type && CHN[type] && window.DS_CHAIN) {
      chP = DS_CHAIN.collect('baby.' + type);
      if (chP.ledger && !DS_CHAIN.num(chP.ledger.amt)) return toast('가계부에 남길 금액을 입력해 주시길 바랍니다');
      if (chP.cal) { if (chP.cal.after === 'day' && CHN[type].next && !/^\d{4}-\d{2}-\d{2}$/.test(chP.cal.day || '')) return toast('캘린더에 넣을 날짜를 골라 주시길 바랍니다'); var rc = chainRows(type)[1]; chP.cal._day = rc.day(chP.cal); if (DS_CHAIN.pastErr(chP.cal._day)) return toast(DS_CHAIN.pastErr(chP.cal._day)); }
    }
    var calOn = $('fCal') && $('fCal').checked && e.next, calNm = type === 'visit' ? '병원 예약' : '아기 병원 일정';
    if (isNew) addEv(e); else save();
    if (chP) {
      var DC = DS_CHAIN, c0 = CHN[type], day0 = dk(new Date(e.t || Date.now())), T = [];
      if (chP.ledger) { var am = DC.num(chP.ledger.amt), pay = chP.ledger.pay; T.push({ ic: '장', color: '#A8432F', label: '가계부 지출 ' + DC.won(am), go: function () { return DC.ledger({ date: day0, amount: am, cat: 'health', memo: c0.memo, pay: pay, who: e.kid ? 'baby:' + e.kid : '' }); } }); }
      if (chP.cal && chP.cal._day) { var cd = chP.cal._day; T.push({ ic: '캘', color: '#6B7A3A', label: '캘린더 ' + DC.mdLabel(cd), go: function () { return DC.calendar({ day: cd, title: c0.cal }); } }); }
      DC.run(T, { src: '태아 · 영유아 기록' }); S.chain = null;
    }
    if (calOn) calAdd(e.next, calNm).then(function (ok) { if (ok) toastLink('캘린더에도 넣었습니다', '캘린더에서 보기', CALGO(e.next)); else toast('캘린더에는 넣지 못했습니다. 가계부를 한 번 연 뒤 다시 해 주시길 바랍니다'); });
    closeSheet(); render(); toast(isNew ? (type === 'breast' && e.run ? '수유 타이머를 시작했습니다. 끝나면 「수유」를 다시 누르시길 바랍니다' : '기록했습니다') : '수정했습니다');
  }
  function quick(q) {
    if (roKid() && !/^(album|plan|checkup|export|newkid)$/.test(q)) return toast('보기 전용 기록장입니다. 기록은 이 기록장을 만든 분이 남길 수 있습니다');
    var k = kid(); if (!k) return;
    if (String(q).indexOf('sc:') === 0) return form('sc', null, q.slice(3));
    if (q === 'breast') { var r = running('breast'); if (r) { r.end = Date.now(); r.run = false; save(); render(); return toast('모유 ' + dur(r.end - r.t) + ' 기록했습니다'); } return form('breast'); }
    if (q === 'sleep') { var s = running('sleep'); if (s) { s.end = Date.now(); s.run = false; save(); render(); return toast(dur(s.end - s.t) + ' 잤습니다'); } addEv({ type: 'sleep', t: Date.now(), run: true }); render(); return toast('잠든 시각을 기록했습니다. 깨면 다시 누르시길 바랍니다'); }
    if (q === 'pump' || q === 'solid') return form('bottle', null, q);
    if (q === 'feed') { var rb = running('breast'); if (rb) return quick('breast'); return form('feed'); }
    if (q === 'weight') return form('body', null, 'weight');
    if (q === 'born') return bornForm();
    if (q === 'plan') { var pc = $('bbPlan-birth'); if (pc) pc.scrollIntoView({ behavior: 'smooth', block: 'center' }); if (!kid().planId) planForm('birth'); return; }
    if (q === 'bulk') return bulkForm();
    if (q === 'checkup') { S.tab = 'manage'; S.sub = 'health'; render(); setTimeout(function () { var c = $('bbCheck'); if (c) c.scrollIntoView({ behavior: 'smooth', block: 'start' }); else window.scrollTo(0, 0); }, 60); return; }
    if (q === 'after') { var pa = $('bbPlan-after'); if (pa) pa.scrollIntoView({ behavior: 'smooth', block: 'center' }); if (!kid().planAfter) planForm('after'); return; }
    if (q === 'export') return doExport();
    if (q === 'newkid') { var nb = document.createElement('button'); nb.setAttribute('data-newkid', '1'); nb.hidden = true; document.body.appendChild(nb); nb.click(); nb.remove(); return; }
    if (q === 'album') { S.tab = 'manage'; S.sub = 'album'; S.af = 'all'; render(); window.scrollTo(0, 0); return; }
    if (q === 'kick') { var kr = running('kick'); if (kr) { kr.n = (kr.n || 0) + 1; save(); render(); return; } addEv({ type: 'kick', t: Date.now(), run: true, n: 0 }); render(); return toast('태동이 느껴질 때마다 「태동 세기」를 누르시길 바랍니다'); }
    if (q === 'more') return openSheet('무엇을 기록하시겠습니까?', [['bottle', '이유식 · 유축', '양과 재료'], ['med', '투약', '약 이름 · 먹인 양 · 간격'], ['clinic', '병원', '진료 내용'], ['vax', '예방접종', '접종 · 다음 예정일'], ['grow', '성장', '키 · 몸무게 · 머리둘레'], ['diary', '일기', '사진과 한 줄']].map(function (x) { return '<button type="button" class="opt" data-q="' + x[0] + '"><i class="dot" style="background:var(--sp)"></i><span style="flex:1;display:flex;flex-direction:column"><b style="font-size:16px">' + x[1] + '</b><span class="sub">' + x[2] + '</span></span></button>'; }).join(''));
    form(q);
  }
  function kidForm(kind, k, who) {
    S.edit = { kid: k ? k.id : null, kind: k ? k.kind : kind };
    kind = S.edit.kind; who = k ? (k.who || 'mom') : (who || 'mom');
    openSheet(k ? '정보 수정' : (kind === 'preg' ? '태아' : '영유아'), '<div class="fld"><span style="font-size:14.5px;font-weight:700">나는</span>' + seg('who', [['mom', kind === 'preg' ? '예비 엄마' : '엄마'], ['dad', kind === 'preg' ? '예비 아빠' : '아빠']], who) + '</div>' + F('fName', kind === 'preg' ? '부를 이름 (태명 등)' : '이름 (별명도 됩니다)', '<input id="fName" type="text" maxlength="20" value="' + esc(k ? k.name : '') + '">')
      + (kind === 'preg' ? '<div class="fld"><span style="font-size:14.5px;font-weight:700">임신 주차 계산 기준</span>' + seg('base', [['due', '출산 예정일'], ['lmp', '마지막 생리 시작일']], k && k.lmp && !k.dueSet ? 'lmp' : 'due') + '</div>'
          + F('fDue', '날짜', '<input id="fDue" type="date" value="' + esc(k ? (k.lmp && !k.dueSet ? k.lmp : k.due) || '' : '') + '">')
          + '<span class="bb-note">임신 주차는 보통 마지막 생리 시작일로 세고, 병원에서 알려 준 출산 예정일이 있으면 그 날짜로 셉니다. 임신 확인한 날로는 주차를 정확히 셀 수 없습니다.</span>'
          + F('fKnew', '임신 확인한 날 (선택)', '<input id="fKnew" type="date" value="' + esc(k && k.knew || '') + '">')
        : F('fBirth', '태어난 날', '<input id="fBirth" type="date" value="' + esc(k && k.birth || '') + '">'))
      + fileIn('fPhoto', '사진 (선택)', k && k.photo) + (k ? phBtn(k, 'kid:' + k.id) : '')
      + (kind === 'preg' ? '' : '<div class="fld"><span style="font-size:14.5px;font-weight:700">지병 (선택)</span><div class="dc-chips" id="kConds">' + kcondChips(S.condTmp = (k && k.conds || []).slice()) + '</div><button type="button" class="btn ghost" data-kcond="1">지병 고르기</button><span class="bb-note">고른 지병과 관련된 기록의 흐름을 통계에서 참고로 보여 드립니다. 진단하지 않습니다.</span></div>')
      + (kind === 'preg' || !window.DS_SC ? '' : DS_SC.profHTML(k && k.sc))
      + (D.sync && D.sync.on ? '<span class="bb-note">계정 저장이 켜져 있어 이 기기와 계정에 함께 저장됩니다. 사진은 함께 보기를 켠 것만 올립니다.</span>' : '<span class="bb-note">이 정보와 기록은 지금 이 기기에만 저장됩니다. 가록 서버로 보내지 않습니다.</span>')
      + '<button type="button" class="btn sp" data-savekid="1">' + (k ? '저장' : '시작하기') + '</button>' + (k ? '<button type="button" class="bb-del" data-delkid="1">이 기록장 삭제</button>' : ''));
  }
  function kcondChips(L) { return (L || []).length ? L.map(function (n) { return '<span>' + esc(n) + '</span>'; }).join('') : '<span style="background:transparent;color:var(--u-mid);font-weight:500;padding:0">고른 지병이 없습니다</span>'; }
  async function saveKid() {
    var ed = S.edit, name = ($('fName').value || '').trim(); if (!name) return toast('이름을 적어 주시길 바랍니다');
    var k = ed.kid ? D.kids.filter(function (x) { return x.id === ed.kid; })[0] : { id: uid0(), kind: ed.kind };
    k.name = name.slice(0, 20); k.who = segv('who') === 'dad' ? 'dad' : 'mom';
    if (ed.kind === 'preg') { var dv = $('fDue').value || '', base = segv('base') || 'due'; if (base === 'lmp' && dv) { k.lmp = dv; k.due = addDays(dv, 280); k.dueSet = false; } else { k.due = dv; k.dueSet = true; } k.knew = $('fKnew').value || ''; }
    else { k.birth = $('fBirth').value || ''; k.conds = (S.condTmp || []).slice(0, 30); var scv = window.DS_SC ? DS_SC.profRead(k.sc) : k.sc; if (scv) k.sc = scv; }
    var f = $('fPhoto').files && $('fPhoto').files[0]; if (f) k.photo = await compress(f);
    if (!ed.kid) D.kids.push(k); D.cur = k.id; save(); closeSheet(); S.tab = 'dash'; S.sub = ''; render(); toast(ed.kid ? '저장했습니다' : '기록장을 만들었습니다');
  }
  function bornForm() {
    S.edit = { born: kid().id };
    openSheet('출산 · 영유아로 전환하기', '<span class="sub">축하합니다. 이 기록장을 아기 기록장으로 바꿉니다. 지금까지의 몸 상태 · 진료 · 일기 기록과 출산 준비 계획은 그대로 가져가, 「기록 › 성장」의 「임신 기간 기록」에서 볼 수 있습니다.</span>' + F('fName', '아기 이름', '<input id="fName" type="text" maxlength="20" value="' + esc(kid().name) + '">') + F('fBirth', '태어난 날', '<input id="fBirth" type="date" value="' + TODAY + '">') + '<button type="button" class="btn sp" data-saveborn="1">아기 기록 시작</button>');
  }

  /* ---------- 계정 저장 · 함께 쓰기(2026-12-20부터 · 선택) ----------
     2026-11-20 대표 지시 「12월 20일에 육아 함께 쓰기를 저절로 — 기능에는 문제 없이」. 처리방침 12월 16일판 제2조 3-2.
     · 12월 20일 전에는 아무것도 보이지 않고 서버로 아무것도 보내지 않습니다(날짜는 서버도 한 번 더 막음 — sql/1224 · 1225).
     · 켜려면 일반 · 건강 정보(민감정보) · 보호자 확인 세 가지에 따로 동의해야 합니다. 사진은 올리지 않고 이 기기에만 둡니다.
     · 각자 자기 줄에만 쓰고, 받는 쪽이 합칩니다. 내 기록장에 대한 상대의 수정은 내가 「함께 기록」을 준 사람 것만 받습니다.
     · 끄면 계정에 저장된 내 태아 · 영유아 기록을 지우고(처리방침대로), 이 기기의 기록은 그대로 둡니다. */
  var SYNC_FROM = '2026-12-20', CONSENT_V = 'baby-2026-12-16';
  /* 시험 계정은 날짜 전에도(2026-11-24 대표 — datasmith-early.js · sql/1247, 서버도 같은 기준으로 막음) */
  function syncOpen() { return TODAY >= SYNC_FROM || !!(window.DS_EARLY && DS_EARLY.on()); }
  window.addEventListener('ds-early', function () { try { render(); syncBoot(); } catch (e) {} });
  setTimeout(function () { try { if (window.DS_EARLY && sb()) DS_EARLY.check(sb()); } catch (e) {} }, 1500);
  var LASTH = null, SY = { up: null, busy: false, partners: [], links: null, err: '' };
  function hk(o) { var c = {}; for (var k in o) if (k !== 'u' && k !== 'photo' && k !== 'mode' && k !== 'ownName') c[k] = o[k]; return JSON.stringify(c); }
  var EVO = {};   /* 휴지통(2026-11-26): 지난 저장 때의 기록 — 지운 기록을 휴지통에 넣으려고 기억 */
  function evoMap() { EVO = {}; D.ev.forEach(function (e) { EVO[e.id] = e; }); }
  function rebase() { evoMap(); LASTH = {}; D.ev.forEach(function (e) { LASTH['e:' + e.id] = hk(e); }); D.kids.forEach(function (k) { LASTH['k:' + k.id] = hk(k); }); }
  /* 저장할 때마다 바뀐 기록에 시각(u)을 찍고, 사라진 기록은 지운 표시(del · delk)로 남깁니다 — 다른 기기 · 함께 쓰는 사람에게 같은 결과가 가도록 */
  function stamp() {
    if (!LASTH) return rebase();
    var now = Date.now(), seen = {}; D.del = D.del || {}; D.delk = D.delk || {};
    D.ev.forEach(function (e) { var key = 'e:' + e.id, h = hk(e); if (LASTH[key] !== h) { e.u = now; LASTH[key] = h; } seen[key] = 1; });
    D.kids.forEach(function (k) { var key = 'k:' + k.id, h = hk(k); if (LASTH[key] !== h) { k.u = now; LASTH[key] = h; } seen[key] = 1; });
    var gone = [];
    Object.keys(LASTH).forEach(function (key) { if (seen[key]) return; var id = key.slice(2); if (key.charAt(0) === 'e') { D.del[id] = now; if (EVO[id]) gone.push(EVO[id]); } else D.delk[id] = now; delete LASTH[key]; });
    try { trashPut(gone); } catch (e) {} evoMap();
    var old = now - 120 * 864e5; ['del', 'delk'].forEach(function (f) { Object.keys(D[f]).forEach(function (id) { if (D[f][id] < old) delete D[f][id]; }); });
  }
  function roKid(k) { k = k || kid(); return !!(k && k.own && k.own !== UID && k.mode !== 'edit'); }
  function ownerOf(kidId) { var k = D.kids.filter(function (x) { return x.id === kidId; })[0]; return k ? (k.own || UID) : ''; }
  function strip(o) { var c = {}; for (var k in o) if (k !== 'photo') c[k] = o[k]; return c; }
  function payload() { var ks = D.kids.filter(function (k) { return !k.own || k.own === UID || k.mode === 'edit'; }).map(function (k) { var c = strip(k); delete c.mode; delete c.ownName; return c; }), es = D.ev.filter(function (e) { var o = ownerOf(e.kid); return o === UID || (D.kids.filter(function (k) { return k.id === e.kid && k.mode === 'edit'; }).length > 0); }).map(strip);
    /* 특별한 돌봄(2026-11-28)은 시행일 뒤 · 따로 동의한 분만 계정에 */
    var scOk = !!(D.sync && D.sync.sc), st = window.DS_SC ? DS_SC.strip(ks, es, scOk) : { ppl: ks.map(function (k) { var q = Object.assign({}, k); delete q.sc; return q; }), ev: es.filter(function (e) { return e.type !== 'sc'; }) };
    var out = { v: 1, kids: st.ppl, ev: st.ev, del: D.del || {}, delk: D.delk || {} }; if (scOk && window.DS_SC && DS_SC.open()) out.scc = D.sync.sc; return out; }
  /* 합치기: who = 이 줄을 쓴 사람, may(kidOwner) = 그 사람의 수정을 받아도 되는 기록장인지 */
  function mergeIn(pl, who, may, meta) {
    if (!pl || typeof pl !== 'object') return 0;
    var n = 0, kidsById = {}; D.kids.forEach(function (k) { kidsById[k.id] = k; });
    (Array.isArray(pl.kids) ? pl.kids : []).forEach(function (tk) {
      if (!tk || !tk.id) return; var owner = tk.own || who; if (owner === UID && who !== UID) return;   /* 내 기록장의 정보는 내가 정합니다 */
      if (owner !== who && who !== UID) return;   /* 제3자의 기록장은 받지 않습니다 */
      var lk = kidsById[tk.id];
      if (!lk) { lk = Object.assign({}, tk); if (owner !== UID) { lk.own = owner; lk.ownName = meta && meta.name || ''; lk.mode = meta && meta.mode || 'view'; } D.kids.push(lk); kidsById[tk.id] = lk; n++; }
      else if ((+tk.u || 0) > (+lk.u || 0)) { var keep = { photo: lk.photo, own: lk.own, ownName: lk.ownName, mode: lk.mode }; Object.assign(lk, tk); if (keep.photo && !tk.photo) lk.photo = keep.photo; if (keep.own) { lk.own = keep.own; lk.ownName = keep.ownName; } n++; }
      if (owner !== UID && meta) { lk.mode = meta.mode || lk.mode; lk.ownName = meta.name || lk.ownName; }
    });
    var byId = {}; D.ev.forEach(function (e) { byId[e.id] = e; });
    (Array.isArray(pl.ev) ? pl.ev : []).forEach(function (te) {
      if (!te || !te.id || !kidsById[te.kid] || !may(ownerOf(te.kid))) return;
      if ((D.del || {})[te.id] && D.del[te.id] >= (+te.u || +te.t || 0)) return;   /* 이 기기에서 더 늦게 지운 기록은 되살리지 않습니다 */
      var le = byId[te.id];
      if (!le) { var ne = Object.assign({}, te); D.ev.push(ne); byId[te.id] = ne; n++; }
      else if ((+te.u || 0) > (+le.u || 0)) { var ph = le.photo; Object.assign(le, te); if (ph && !te.photo) le.photo = ph; n++; }
    });
    var dl0 = pl.del || {}; Object.keys(dl0).forEach(function (id) { var e = byId[id]; if (!e || !may(ownerOf(e.kid))) return; if (+dl0[id] > (+e.u || +e.t || 0)) { D.ev = D.ev.filter(function (x) { return x.id !== id; }); D.del = D.del || {}; D.del[id] = Math.max(+D.del[id] || 0, +dl0[id]); n++; } });
    var dk0 = pl.delk || {}; Object.keys(dk0).forEach(function (id) { var k = kidsById[id]; if (!k || (k.own || UID) !== who) return; if (+dk0[id] > (+k.u || 0)) { D.kids = D.kids.filter(function (x) { return x.id !== id; }); D.ev = D.ev.filter(function (x) { return x.kid !== id; }); n++; } });
    return n;
  }
  function upSoon() { clearTimeout(SY.up); SY.up = setTimeout(syncUp, 2500); }
  async function syncUp() {
    var c = sb(); if (!c || !(D.sync && D.sync.on) || !syncOpen()) return;
    var pl = payload(), sz = JSON.stringify(pl).length; if (sz > 15e6) { SY.err = '기록이 너무 커서 계정에 저장하지 못했습니다'; return; }
    try { var r = await c.from('ds_baby_state').update({ payload: pl, updated_at: new Date().toISOString() }).eq('user_id', UID).select('user_id'); if (r.error) throw r.error; if (!r.data || !r.data.length) { D.sync.on = false; iput(D); SY.err = '계정 저장이 꺼져 있습니다'; render(); } else SY.err = ''; }
    catch (e) { SY.err = ERRMSG(e, '계정에 저장하지 못했습니다. 이 기기에는 저장되어 있습니다'); }
  }
  async function syncPull(quiet) {
    var c = sb(); if (!c || !(D.sync && D.sync.on) || !syncOpen() || SY.busy) return; SY.busy = true;
    try {
      var ms = function () { return D.kids.map(function (k) { return k.id + ':' + (k.mode || '') + ':' + (k.ownName || ''); }).join(','); }, m0 = ms();
      var n = 0, own = await c.from('ds_baby_state').select('payload').eq('user_id', UID).maybeSingle();
      if (own.error) throw own.error;
      if (!own.data) { D.sync.on = false; iput(D); SY.busy = false; render(); return; }
      n += mergeIn(own.data.payload, UID, function () { return true; }, null);
      var r = await c.rpc('ds_baby_partner_states'); if (r.error) throw r.error;
      var list = Array.isArray(r.data) ? r.data : [], live = {};
      list.forEach(function (p) {
        if (!p || !p.owner_id) return; live[p.owner_id] = p;
        n += mergeIn(p.payload, p.owner_id, function (owner) { return owner === p.owner_id ? (p.mode === 'view' || p.mode === 'edit') : owner === UID ? p.my_mode === 'edit' : false; }, { name: p.name, mode: p.mode });
      });
      D.kids.forEach(function (k) { if (k.own && k.own !== UID && !(live[k.own] && live[k.own].mode)) k.mode = 'off'; });   /* 공유가 끝난 기록장: 이 기기의 사본은 지우지 않고 보기만 */
      SY.partners = list; SY.err = '';
      rebase(); iput(D); if (n || !quiet || ms() !== m0) render();
      setTimeout(phSync, 300);
    } catch (e) { SY.err = ERRMSG(e, '함께 쓰는 기록을 불러오지 못했습니다'); }
    SY.busy = false;
  }
  var SYBOOT = false;
  function syncBoot() {
    if (SYBOOT || !syncOpen() || !(D.sync && D.sync.on)) return; SYBOOT = true;
    syncPull(true); setInterval(function () { if (!document.hidden) syncPull(true); }, 60000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) syncPull(true); });
  }
  function syncCard() {
    if (!syncOpen() || (D.sync && D.sync.on) || (D.sync && D.sync.hideUntil > Date.now())) return '';
    return '<div class="card" style="gap:8px" data-ds-new="' + SYNC_FROM + '"><b style="font-size:15px">태아 · 영유아 기록 저장 · 함께 쓰기 (선택)</b><span class="sub">원하시면 태아 · 영유아 기록을 계정에도 저장해 다른 기기에서 보고, 「내 계정 → 함께 쓰기」로 연결한 가족과 함께 쓸 수 있습니다. 켜지 않아도 지금처럼 이 기기에서 쓰실 수 있습니다.</span><div class="grid2"><button type="button" class="btn ghost" data-synclater="1">나중에</button><button type="button" class="btn sp" data-syncon="1">자세히 보고 켜기</button></div></div>';
  }
  function consentForm() {
    S.edit = { consent: 1 };
    var ck = function (id, title, body) { return '<label class="ck" style="align-items:flex-start;gap:10px"><input type="checkbox" id="' + id + '" style="margin-top:4px"><span style="display:flex;flex-direction:column;gap:4px"><b style="font-size:14.5px">' + title + '</b><span class="sub" style="font-size:13px;line-height:1.6">' + body + '</span></span></label>'; };
    openSheet('태아 · 영유아 기록 저장 · 함께 쓰기', '<span class="sub">아래 세 가지에 모두 동의하시면 태아 · 영유아 기록을 계정에도 저장합니다. 동의하지 않아도 이 기기에 저장해 지금처럼 쓰실 수 있습니다. 자세한 내용은 <a class="lnk" href="/policies/privacy.html" target="_blank" rel="noopener">개인정보 처리방침</a> 「3-2. 태아 · 영유아 기록 저장」에 있습니다.</span>'
      + ck('fC1', '[필수] 태아 · 영유아 기록 저장을 위한 개인정보 수집 · 이용 동의', '저장하는 정보: 아기 · 예비 엄마 · 예비 아빠 기록장의 이름(별명) · 쓰는 사람 구분(엄마 · 아빠) · 태어난 날 · 출산 예정일, 수유 · 기저귀 · 수면 기록, 일기 글, 출산 준비 계획 연결. 목적: 계정에 저장해 여러 기기에서 보고 함께 쓰기. 보유 기간: 저장을 끄거나 회원 탈퇴할 때까지. 저장 위치: 아일랜드에 있는 서버(개인정보 처리방침 제10조). 동의를 거부할 수 있으며, 거부해도 이 기기 저장으로 계속 쓰실 수 있습니다.')
      + ck('fC2', '[필수] 건강에 관한 정보(민감정보) 처리 동의', '저장하는 정보: 아기의 체온 · 투약(약 이름 · 먹인 양 · 직접 적은 간격) · 병원 · 예방접종 · 키 · 몸무게 · 머리둘레, 예비 엄마의 몸 상태 · 몸무게 · 진료 기록, 출산 뒤 엄마 기록. 목적과 보유 기간은 위와 같으며, 광고 · 분석 · AI 학습에 쓰지 않고 운영자도 관리 화면에서 열어 볼 수 없습니다. 동의를 거부할 수 있습니다.')
      + ck('fC3', '[필수] 보호자 확인', '아기의 정보는 법정대리인인 제가 직접 입력하며, 이에 동의합니다.')
      + '<span class="bb-note">사진은 이 기기에만 둡니다. 사진마다 「이 사진 함께 보기」를 켜거나 내 계정 「함께 쓰기」에서 자동으로 켠 사진만, 따로 동의를 받아 올립니다. 함께 쓰기는 켠 뒤 설정에서 사람마다 「보기만」 · 「함께 기록」으로 고를 수 있습니다.</span>'
      + '<button type="button" class="btn sp" data-syncgo="1">동의하고 켜기</button>');
  }
  async function syncEnable(btn) {
    if (!($('fC1').checked && $('fC2').checked && $('fC3').checked)) return toast('세 가지 모두 동의해 주셔야 켤 수 있습니다');
    var c = sb(); if (!c) return toast('지금은 켤 수 없습니다. 잠시 뒤 다시 해 주시길 바랍니다');
    btn.disabled = true;
    try {
      stamp(); var now = new Date().toISOString();
      var r = await c.from('ds_baby_state').upsert({ user_id: UID, payload: payload(), consent_basic_at: now, consent_health_at: now, consent_version: CONSENT_V, updated_at: now }, { onConflict: 'user_id' }).select('user_id');
      if (r.error) throw r.error;
      D.sync = { on: true, at: Date.now() }; iput(D); closeSheet(); toast('켰습니다. 이제 계정에도 저장됩니다'); syncBoot(); syncPull(false);
    } catch (e) { btn.disabled = false; toast(ERRMSG(e, '켜지 못했습니다. 잠시 뒤 다시 해 주시길 바랍니다')); }
  }
  async function syncDisable() {
    var c = sb(); if (!c) return toast('지금은 끌 수 없습니다. 잠시 뒤 다시 해 주시길 바랍니다');
    try {
      var L = await c.rpc('ds_link_list'); (Array.isArray(L.data) ? L.data : []).forEach(function (l) { if (l && l.my && l.my.baby) c.rpc('ds_link_set_share', { p_link: l.id, p_service: 'baby', p_enabled: false, p_scope: null }); });
      try { await c.rpc('ds_share_auto_set', { p_key: 'baby_photo', p_on: false }); await c.from('ds_baby_photos').delete().eq('owner_id', UID); } catch (eP) {}
      D.kids.concat(D.ev).forEach(function (o) { if (o.pby === UID) { delete o.psh; delete o.pby; } });
      var r = await c.from('ds_baby_state').delete().eq('user_id', UID); if (r.error) throw r.error;
      D.sync = { on: false, hideUntil: Date.now() + 30 * 864e5 }; iput(D); closeSheet(); render(); toast('껐습니다. 계정에 저장된 태아 · 영유아 기록을 지웠고, 이 기기의 기록은 그대로 있습니다');
    } catch (e) { toast(ERRMSG(e, '끄지 못했습니다. 잠시 뒤 다시 해 주시길 바랍니다')); }
  }
  function syncSettings() {
    if (!syncOpen()) return '';
    if (!(D.sync && D.sync.on)) return '<button type="button" class="btn ghost" data-syncon="1" data-ds-new="' + SYNC_FROM + '">태아 · 영유아 기록 저장 · 함께 쓰기 켜기</button>';
    var scBox = window.DS_SC && DS_SC.open() && !D.sync.sc && D.kids.some(function (k) { return DS_SC.on(k.sc); }) ? DS_SC.cardHTML('data-scsync="1"') : '';
    return scBox + '<div class="card" style="gap:8px"><b style="font-size:15px">계정 저장 켜짐</b><span class="sub">' + (SY.err ? esc(SY.err) : '이 기기와 계정에 함께 저장됩니다(사진은 함께 보기를 켠 것만).') + '</span><div id="bbShare"><span class="sub">함께 쓰는 사람을 불러오는 중입니다</span></div><button type="button" class="bb-del" data-syncoff="1" style="color:var(--u-mid);font-weight:600;font-size:13.5px;align-self:center">계정 저장 끄기</button><span class="bb-note" style="text-align:center;margin-top:-6px">끄면 계정의 태아 · 영유아 기록을 지우며, 이 기기의 기록은 그대로입니다.</span></div>';
  }
  /* 보여 줄 기록 고르기(sql/1279, 2026-11-29 대표 「다 마무리해놔」 — 가계부 · 반려동물의 구성원별 보는 범위와 같은 규칙): 함께 쓰는 사람마다 가릴 기록 종류(scope.hide) · 기록장(scope.hk).
     서버(ds_baby_partner_states · ds_baby_shared_photos)가 가린 것을 빼고 내려 줌 — 화면에서만 숨기지 않음. 이미 그분 기기에 받은 사본은 지우지 않음 */
  var BBSCOPE = false; try { if (localStorage.getItem('qa.bbscope') === '1') BBSCOPE = true; } catch (eBS) {}
  var BBG = [['feed', '수유 · 이유식', ['breast', 'bottle', 'pump', 'solid']], ['diaper', '기저귀', ['diaper']], ['sleep', '수면', ['sleep']], ['temp', '체온', ['temp']], ['med', '투약', ['med']],
    ['clinic', '병원 · 진료', ['clinic', 'visit']], ['vax', '예방접종', ['vax']], ['grow', '성장', ['grow']], ['diary', '일기', ['diary']], ['body', '몸 상태', ['body', 'kick', 'contr', 'mom']], ['photo', '만삭 · 태아 사진', ['bump', 'scan']], ['sc', '특별한 돌봄', ['sc']]];
  var BBS = { open: '', sc: {} };
  function bbScopeOf(l) { var sc = (l.my_scope && l.my_scope.baby) || {}; return { mode: sc.mode || 'view', hide: Array.isArray(sc.hide) ? sc.hide.slice() : [], hk: Array.isArray(sc.hk) ? sc.hk.slice() : [] }; }
  function bbScopeBox(l) {
    var sc = BBS.sc[l.id] = bbScopeOf(l), n = BBG.filter(function (g) { return g[2].some(function (t) { return sc.hide.indexOf(t) >= 0; }); }).length + sc.hk.length;
    var mine = D.kids.filter(function (k) { return !k.own || k.own === UID; });
    var chip = function (kind, key, label, on) { return '<button type="button" data-bbsc="' + kind + '" data-link="' + esc(l.id) + '" data-key="' + esc(key) + '" role="switch" aria-checked="' + !!on + '"' + (on ? ' class="on"' : '') + '>' + esc(label) + '</button>'; };
    return '<button type="button" class="btn ghost" data-bbscopen="' + esc(l.id) + '" aria-expanded="' + (BBS.open === l.id) + '" style="min-height:44px">보여 줄 기록 고르기' + (n ? ' · ' + n + '개 가림' : '') + ' ›</button>'
      + (BBS.open === l.id ? '<div class="bb-seg" data-multi="1">' + BBG.map(function (g) { return chip('t', g[0], g[1], !g[2].some(function (t) { return sc.hide.indexOf(t) >= 0; })); }).join('') + '</div>'
        + (mine.length > 1 ? '<span class="sub" style="font-weight:700">기록장</span><div class="bb-seg" data-multi="1">' + mine.map(function (k) { return chip('k', k.id, k.name || '기록장', sc.hk.indexOf(k.id) < 0); }).join('') + '</div>' : '')
        + '<span class="bb-note">끈 것은 이분께 보내지 않습니다. 이미 받은 사본은 그분 기기에 남습니다.</span>' : '');
  }
  async function bbScopeTap(b) {
    var c = sb(), link = b.getAttribute('data-link'), sc = BBS.sc[link], kind = b.getAttribute('data-bbsc'), key = b.getAttribute('data-key'); if (!c || !sc) return;
    if (kind === 't') { var g = BBG.filter(function (x) { return x[0] === key; })[0]; if (!g) return; var off = g[2].some(function (t) { return sc.hide.indexOf(t) >= 0; });
      sc.hide = sc.hide.filter(function (t) { return g[2].indexOf(t) < 0; }); if (!off) sc.hide = sc.hide.concat(g[2]); }
    else { var i = sc.hk.indexOf(key); if (i >= 0) sc.hk.splice(i, 1); else sc.hk.push(key); }
    try { var r = await c.rpc('ds_link_set_share', { p_link: link, p_service: 'baby', p_enabled: true, p_scope: { mode: sc.mode, hide: sc.hide, hk: sc.hk } }); if (r.error) throw r.error; toast('저장했습니다'); }
    catch (e) { toast(ERRMSG(e, '바꾸지 못했습니다')); }
    shareLoad();
  }
  async function shareLoad() {
    var box = $('bbShare'), c = sb(); if (!box || !c) return;
    try {
      var r = await c.rpc('ds_link_list'); if (r.error) throw r.error;
      var L = (Array.isArray(r.data) ? r.data : []).filter(function (l) { return l && l.status === 'accepted'; });
      if (!L.length) { box.innerHTML = '<span class="sub">함께 쓸 사람을 먼저 연결해 주시길 바랍니다. <a class="lnk" href="/account.html#share">내 계정 → 함께 쓰기</a></span>'; return; }
      box.innerHTML = '<b style="font-size:14px">함께 쓰기</b>' + L.map(function (l) { var on = l.my && l.my.baby, mode = on ? ((l.my_scope && l.my_scope.baby && l.my_scope.baby.mode) || 'view') : 'off';
        return '<div class="fld" style="gap:6px"><span style="font-size:14.5px;font-weight:700">' + esc(l.name || '연결한 사람') + '</span><div class="bb-seg" data-seg="bbs-' + esc(l.id) + '">' + [['off', '끔'], ['view', '보기만'], ['edit', '함께 기록']].map(function (o) { return '<button type="button" data-shmode="' + o[0] + '" data-link="' + esc(l.id) + '"' + (mode === o[0] ? ' class="on"' : '') + '>' + o[1] + '</button>'; }).join('') + '</div>' + (BBSCOPE && mode !== 'off' ? bbScopeBox(l) : '') + '</div>'; }).join('')
        + '<span class="bb-note">「보기만」은 내 기록장을 볼 수만 있고, 「함께 기록」은 기록을 더하고 고치고 지울 수 있습니다. 끄면 그 사람에게 더 보이지 않으며, 그 사람 기기에 이미 있는 사본은 지워지지 않습니다.</span>';
    } catch (e) { box.innerHTML = '<span class="sub">' + esc(ERRMSG(e, '함께 쓰는 사람을 불러오지 못했습니다')) + '</span>'; }
  }
  async function shareSet(btn) {
    var c = sb(), link = btn.getAttribute('data-link'), m = btn.getAttribute('data-shmode'); if (!c) return;
    try { var r = await c.rpc('ds_link_set_share', { p_link: link, p_service: 'baby', p_enabled: m !== 'off', p_scope: m === 'off' ? null : Object.assign({}, BBSCOPE && BBS.sc[link] ? { hide: BBS.sc[link].hide, hk: BBS.sc[link].hk } : {}, { mode: m }) }); if (r.error) throw r.error; toast(m === 'off' ? '함께 쓰기를 껐습니다' : m === 'edit' ? '함께 기록하도록 켰습니다' : '보기 전용으로 설정했습니다'); }
    catch (e) { toast(/NOT_YET/.test((e && e.message) || '') ? '2026년 12월 20일부터 켤 수 있습니다' : ERRMSG(e, '바꾸지 못했습니다')); }
    shareLoad();
  }

  /* ---------- 사진 함께 보기(sql/1226, 2026-11-20 대표 지시 「산책 코스 함께 보기처럼」) ----------
     · 사진마다 「이 사진 함께 보기」로 켜거나, 내 계정 「함께 쓰기」의 「태아 · 영유아 사진 자동으로 함께 보기」로 모두 켭니다(자동일 때 끄기는 그곳에서만).
     · 올린 사진(psh = 사진 표식)만 계정에 두고, 받는 쪽은 사진을 이 기기에 저장하지 않습니다(PH.tmp — 상대가 끄면 다시 안 보이게). */
  var PH = { auto: false, tmp: {}, busy: false };
  function noTmp(v) {
    if (typeof PH === 'undefined' || !v || !v.ev || !Object.keys(PH.tmp).length) return v;
    return Object.assign({}, v, { kids: v.kids.map(function (k) { return PH.tmp['kid:' + k.id] ? strip(k) : k; }), ev: v.ev.map(function (e) { return PH.tmp[e.id] ? strip(e) : e; }) });
  }
  function phSig(u) { return u ? u.length + ':' + u.slice(-24) : ''; }
  function phFind(id) { if (id.indexOf('kid:') === 0) { var kk = id.slice(4); return D.kids.filter(function (k) { return k.id === kk; })[0]; } return D.ev.filter(function (e) { return e.id === id; })[0]; }
  function phMine() {   /* 내가 올릴 수 있는 사진: 이 기기에 있는 내 사진(받은 사진 제외), 내가 고칠 수 있는 기록장 것만 */
    var out = [], can = {}; D.kids.forEach(function (k) { can[k.id] = !k.own || k.own === UID || k.mode === 'edit'; });
    D.kids.forEach(function (k) { if (k.photo && !PH.tmp['kid:' + k.id] && (!k.own || k.own === UID)) out.push({ id: 'kid:' + k.id, kid: k.id, o: k }); });
    D.ev.forEach(function (e) { if (e.photo && !PH.tmp[e.id] && can[e.kid]) out.push({ id: e.id, kid: e.kid, o: e }); });
    return out;
  }
  function shrink(u) {
    return new Promise(function (ok) { var im = new Image(); im.onload = function () { var go = function (mx, q) { var sc = Math.min(1, mx / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * sc); c.height = Math.round(im.height * sc); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', q); }; var r = go(1000, .72); if (r.length > 390000) r = go(800, .6); ok(r.length > 390000 ? '' : r); }; im.onerror = function () { ok(''); }; im.src = u; });
  }
  async function phUp(it) {
    var c = sb(); if (!c) return false; var img = await shrink(it.o.photo); if (!img) return false;
    var r = await c.from('ds_baby_photos').upsert({ owner_id: UID, photo_id: it.id, kid_id: it.kid, img: img, updated_at: new Date().toISOString() }, { onConflict: 'owner_id,photo_id' }).select('photo_id');
    if (r.error || !r.data || !r.data.length) return false;
    it.o.psh = phSig(it.o.photo); it.o.pby = UID; return true;
  }
  async function phSync() {
    var c = sb(); if (!c || PH.busy || !(D.sync && D.sync.on) || !syncOpen()) return; PH.busy = true; var ch = 0;
    try {
      var a = await c.rpc('ds_share_auto_get'); if (a.error) return; PH.auto = !!(a.data && a.data.baby_photo);
      var mine = phMine(), up = 0;
      if (!PH.auto && D.sync.phAuto) mine.forEach(function (it) { if (it.o.psh) { delete it.o.psh; delete it.o.pby; ch++; } });   /* 자동을 끄면 서버가 모두 지웠으므로 표식도 지웁니다 */
      D.sync.phAuto = PH.auto;
      for (var i = 0; i < mine.length && up < 8; i++) { var it = mine[i], want = PH.auto || !!it.o.psh; if (want && it.o.psh !== phSig(it.o.photo)) { up++; if (await phUp(it)) ch++; } }
      /* 계정에 남은 내 사진 가운데 이 기기에서 지웠거나 끈 것은 지웁니다 */
      var keep = {}; mine.forEach(function (it) { if (it.o.psh) keep[it.id] = 1; });
      var q = await c.from('ds_baby_photos').select('photo_id').eq('owner_id', UID);
      if (!q.error) { var gone = (q.data || []).map(function (r) { return r.photo_id; }).filter(function (x) { return !keep[x]; }); if (gone.length) await c.from('ds_baby_photos').delete().eq('owner_id', UID).in('photo_id', gone.slice(0, 100)); }
      /* 함께 쓰는 분이 올린 사진 받기(이 기기에 저장하지 않음) */
      var want2 = {}, objs = D.kids.map(function (k) { return ['kid:' + k.id, k]; }).concat(D.ev.map(function (e) { return [e.id, e]; }));
      objs.forEach(function (p) { var o = p[1]; if (o.pby && o.pby !== UID && o.psh) { if (!o.photo || PH.tmp[p[0]]) (want2[o.pby] = want2[o.pby] || []).push(p[0]); } else if (PH.tmp[p[0]]) { delete o.photo; delete PH.tmp[p[0]]; ch++; } });
      for (var who in want2) {
        var ids = want2[who].filter(function (x) { var o = phFind(x); return !(PH.tmp[x] && PH.tmp[x] === o.psh); }).slice(0, 40); if (!ids.length) continue;
        var rr = await c.rpc('ds_baby_shared_photos', { p_owner: who, p_ids: ids }); if (rr.error) continue; var seen = {};
        (rr.data || []).forEach(function (row) { var o = phFind(row.photo_id); if (o && typeof row.img === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(row.img)) { o.photo = row.img; PH.tmp[row.photo_id] = o.psh; seen[row.photo_id] = 1; ch++; } });
        ids.forEach(function (x) { if (!seen[x] && PH.tmp[x]) { var o = phFind(x); if (o) delete o.photo; delete PH.tmp[x]; ch++; } });
      }
    } catch (e) {} finally { PH.busy = false; }
    if (ch) { save(); render(); }
  }
  function phBtn(o, id) {
    if (!syncOpen() || !(D.sync && D.sync.on) || !o || !o.photo) return '';
    if (PH.tmp[id]) return '<span class="bb-note">함께 쓰는 분이 함께 보기로 올린 사진입니다. 이 기기에는 저장되지 않습니다.</span>';
    if (PH.auto) return '<div class="fld"><button type="button" class="btn ghost" data-phgo="1">자동으로 함께 보는 중 · 끄기는 함께 쓰기에서</button></div>';
    return '<div class="fld"><button type="button" class="btn ' + (o.psh ? 'sp' : 'ghost') + '" data-phsh="' + esc(id) + '" data-ds-new="' + SYNC_FROM + '">' + (o.psh ? '함께 보는 중 · 끄기' : '이 사진 함께 보기 켜기') + '</button><span class="bb-note">' + (o.psh ? '내 태아 · 영유아 기록을 함께 보는 분도 이 사진을 봅니다. 끄면 계정에서 지우고 나만 봅니다.' : '켜면 내 태아 · 영유아 기록을 함께 보는 분도 이 사진을 볼 수 있습니다. 모두 한 번에 켜려면 내 계정 「함께 쓰기」의 「태아 · 영유아 사진 자동으로 함께 보기」를 쓰시길 바랍니다.') + '</span></div>';
  }
  async function phToggle(btn) {
    var id = btn.getAttribute('data-phsh'), o = phFind(id), c = sb(); if (!o || !c) return;
    if (!o.psh) {
      if (!D.sync.phOk) {
        if (!confirm('[선택] 태아 · 영유아 사진 저장 동의\n\n저장하는 정보: 함께 보기를 켠 태아 · 영유아 기록장 사진(초음파 사진처럼 건강에 관한 정보가 담길 수 있습니다)\n목적: 내 태아 · 영유아 기록을 함께 보는 분께 보여 주기\n보유 기간: 함께 보기를 끄거나 회원 탈퇴할 때까지(끄면 바로 지움)\n저장 위치: 아일랜드에 있는 서버\n\n동의하지 않아도 이 기기에서는 지금처럼 쓰실 수 있습니다. 동의하고 켜시겠습니까?')) return;
        var cr = await c.from('ds_baby_state').update({ consent_photo_at: new Date().toISOString() }).eq('user_id', UID).select('user_id');
        if (cr.error || !cr.data || !cr.data.length) return toast(ERRMSG(cr.error, '지금은 켤 수 없습니다. 잠시 뒤 다시 해 주시길 바랍니다'));
        D.sync.phOk = Date.now();
      }
      btn.disabled = true; var it = { id: id, kid: id.indexOf('kid:') === 0 ? id.slice(4) : o.kid, o: o };
      if (!(await phUp(it))) { btn.disabled = false; return toast('올리지 못했습니다. 사진이 너무 크거나(100장까지) 잠시 연결이 끊겼습니다'); }
      save(); toast('이 사진을 함께 봅니다');
    } else {
      btn.disabled = true; var r = await c.from('ds_baby_photos').delete().eq('owner_id', UID).eq('photo_id', id);
      if (r.error) { btn.disabled = false; return toast('끄지 못했습니다. 잠시 뒤 다시 해 주시길 바랍니다'); }
      delete o.psh; delete o.pby; save(); toast('함께 보기를 껐습니다. 이제 나만 봅니다');
    }
    var fl = btn.closest('.fld'); if (fl) fl.outerHTML = phBtn(o, id);
  }

  /* ---------- 사진 한꺼번에 넣기(2026-11-20 대표 지시 「사진첨부 · 일자 · 메모를 한 페이지에서 여러 줄 한 번에」) ----------
     · 여러 장을 한 번에 고르면 줄이 생기고, 줄마다 날짜(사진 파일의 날짜로 미리 채움) · 종류 · 제목 · 한 줄을 고칩니다. 「+ 한 줄 더하기」로 하나씩도 더합니다.
     · 저장하면 줄마다 만삭 · 태아 사진 · 일기 기록이 생겨 타임라인 · 수첩에 날짜순으로 들어갑니다. 사진은 이 기기에만(함께 보기는 따로). */
  var PB_MAX = 30;
  function pbForm() {
    var k = kid(); if (!k) return; if (roKid(k)) return toast('보기 전용 기록장입니다');
    S.pb = { rows: [] }; pbDraw();
  }
  function pbTypes(k) { return k.kind === 'preg' ? [['bump', '만삭 사진'], ['scan', '태아 사진'], ['diary', '일기']] : [['diary', '일기 · 사진']]; }
  function pbRow(r, i, k) {
    var types = pbTypes(k);
    return '<div class="card" data-pbi="' + i + '" style="gap:10px;padding:14px">'
      + '<div style="display:flex;gap:12px;align-items:center"><label class="bb-file" style="flex:none;cursor:pointer"><input type="file" accept="image/*" data-pbfile="' + i + '">'
      + (r.url ? '<img src="' + esc(r.url) + '" alt="" style="width:72px;height:72px;object-fit:cover;border-radius:12px;display:block">' : '<span class="pick" style="width:72px;height:72px;padding:0;display:grid;place-items:center;font-size:12.5px;text-align:center;line-height:1.3">사진<br>고르기</span>') + '</label>'
      + '<div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:8px"><input type="date" data-pbk="day" data-pbr="' + i + '" value="' + esc(r.day) + '" max="' + TODAY + '" aria-label="날짜" style="width:100%">'
      + (types.length > 1 ? '<div class="bb-seg" style="flex-wrap:wrap">' + types.map(function (o) { return '<button type="button" data-pbtype="' + o[0] + '" data-pbr="' + i + '"' + (r.type === o[0] ? ' class="on"' : '') + '>' + o[1] + '</button>'; }).join('') + '</div>' : '') + '</div>'
      + '<button type="button" class="x" data-pbdel="' + i + '" aria-label="이 줄 빼기" style="flex:none;align-self:flex-start;width:36px;height:36px;border-radius:50%;border:1px solid var(--u-hair2);background:var(--u-surf);color:var(--u-ink2);font-size:16px;cursor:pointer">✕</button></div>'
      + '<input type="text" data-pbk="title" data-pbr="' + i + '" maxlength="40" placeholder="제목 (선택) 예: 첫 미소" value="' + esc(r.title) + '" aria-label="제목">'
      + '<textarea data-pbk="memo" data-pbr="' + i + '" maxlength="400" rows="2" placeholder="한 줄 (선택)" aria-label="한 줄">' + esc(r.memo) + '</textarea></div>';
  }
  function pbDraw() {
    var k = kid(), R0 = S.pb.rows, sc = $('sheet') ? $('sheet').scrollTop : 0;
    openSheet('사진 한꺼번에 넣기', '<span class="sub">사진을 여러 장 고르면 한 장씩 줄이 생깁니다. 날짜는 사진 파일의 날짜로 미리 채워 두니, 다르면 고쳐 주시길 바랍니다. 저장하면 타임라인 · 수첩에 날짜순으로 들어갑니다.</span>'
      + '<label class="btn sp" style="display:flex;align-items:center;justify-content:center;cursor:pointer"><input id="pbMany" type="file" accept="image/*" multiple style="position:absolute;width:1px;height:1px;opacity:0">사진 여러 장 고르기</label>'
      + (R0.length ? R0.map(function (r, i) { return pbRow(r, i, k); }).join('') : '<span class="sub" style="text-align:center">아직 고른 사진이 없습니다.</span>')
      + (R0.length < PB_MAX ? '<button type="button" class="btn ghost" data-pbadd="1">+ 한 줄 더하기</button>' : '<span class="sub">한 번에 ' + PB_MAX + '장까지 넣을 수 있습니다.</span>')
      + '<span class="bb-note">사진은 이 기기에만 저장됩니다' + (D.sync && D.sync.on ? '(함께 보기는 사진마다 또는 내 계정 「함께 쓰기」에서 따로 켭니다)' : '') + '.</span>'
      + '<button type="button" class="btn sp" data-pbgo="1"' + (R0.length ? '' : ' disabled') + '>' + (R0.length ? R0.length + '건 저장' : '저장') + '</button>');
    if ($('sheet')) $('sheet').scrollTop = sc;
  }
  function pbNew(file) {
    var k = kid(), d = TODAY;
    if (file && file.lastModified) { var fd = dk(new Date(file.lastModified)); if (fd <= TODAY) d = fd; }
    return { file: file || null, url: file ? URL.createObjectURL(file) : '', day: d, type: pbTypes(k)[0][0], title: '', memo: '' };
  }
  document.addEventListener('change', function (e) {
    var t = e.target; if (!S.pb || !t) return;
    if (t.id === 'pbMany' && t.files) { [].slice.call(t.files, 0, PB_MAX - S.pb.rows.length).forEach(function (f) { S.pb.rows.push(pbNew(f)); }); if (t.files.length > PB_MAX) toast('한 번에 ' + PB_MAX + '장까지 넣을 수 있습니다'); pbDraw(); }
    else if (t.hasAttribute && t.hasAttribute('data-pbfile') && t.files && t.files[0]) { var r = S.pb.rows[+t.getAttribute('data-pbfile')]; if (r) { if (r.url) URL.revokeObjectURL(r.url); r.file = t.files[0]; r.url = URL.createObjectURL(r.file); var fd = dk(new Date(r.file.lastModified || Date.now())); if (fd <= TODAY) r.day = fd; pbDraw(); } }
  }, true);
  document.addEventListener('input', function (e) {
    var t = e.target; if (!S.pb || !t || !t.getAttribute) return; var k = t.getAttribute('data-pbk'), r = S.pb.rows[+t.getAttribute('data-pbr')]; if (k && r) r[k] = t.value;
  }, true);
  async function pbGo(btn) {
    var k = kid(); if (!k || !S.pb) return; var rows = S.pb.rows.filter(function (r) { return r.file || (r.title || '').trim() || (r.memo || '').trim(); });
    if (!rows.length) return toast('사진을 고르거나 한 줄을 적어 주시길 바랍니다');
    var bad = rows.filter(function (r) { return (r.type === 'bump' || r.type === 'scan') && !r.file; }).length; if (bad) return toast('만삭 · 태아 사진 줄에는 사진을 골라 주시길 바랍니다');
    if (rows.some(function (r) { return !/^\d{4}-\d{2}-\d{2}$/.test(r.day) || r.day > TODAY; })) return toast('날짜를 다시 확인해 주시길 바랍니다');
    btn.disabled = true; var n = 0;
    try {
      for (var i = 0; i < rows.length; i++) {
        var r = rows[i]; btn.textContent = (i + 1) + ' / ' + rows.length + ' 저장 중';
        var e = { id: uid0(), kid: k.id, type: r.type, t: r.day === TODAY ? Date.now() - (rows.length - i) * 1000 : new Date(r.day + 'T12:00:00').getTime() + i * 1000, title: (r.title || '').trim().slice(0, 40), memo: (r.memo || '').trim().slice(0, 400) };
        if (r.file) { e.photo = await compress(r.file); if (!e.photo) continue; }
        D.ev.push(e); n++;
      }
    } finally { save(); }
    S.pb.rows.forEach(function (r) { if (r.url) URL.revokeObjectURL(r.url); }); S.pb = null;
    closeSheet(); render(); toast(n + '건을 넣었습니다. 타임라인에서 날짜순으로 보실 수 있습니다');
  }

  /* ---------- 내려받기 · 불러오기 · 설정 ---------- */
  /* 서버 저장 전 백업 안내(2026-11-25 대표 「육아에 들어가면 메시지 하나 — 12월 20일 당일 자동으로 없애 줘」):
     2026-12-19 까지 하루 한 번 창으로 알리고, 12월 20일(SYNC_FROM)부터는 저절로 띄우지 않습니다. 「확인」은 그날만 다시 띄우지 않음(이 기기). */
  /* 공동 보호자 연결 권하기(2026-11-25 대표 「아빠가 가입하고 함께 쓰기가 열린 뒤 연동이 안 돼 있으면 들어올 때 물어봐 줘」):
     함께 쓰기를 쓸 수 있는 날(SYNC_FROM, 시험 계정은 먼저)부터, 계정 저장을 켜지 않았거나 연결한 사람이 없으면 하루 한 번 창으로 묻습니다. 누르는 것은 이용자가 직접. */
  async function coNotice() {
    if (!syncOpen() || !D.kids.length || !$('sheetWrap') || !$('sheetWrap').hidden) return;
    try { if (localStorage.getItem('ds.baby.conote') === TODAY) return; } catch (e) {}
    var on = !!(D.sync && D.sync.on), n = 0, c = sb();
    if (on && c) { try { var r = await c.rpc('ds_link_list'); n = (Array.isArray(r && r.data) ? r.data : []).filter(function (l) { return l && l.status === 'accepted'; }).length; } catch (e) { return; } }
    if (on && n) return;
    if (!$('sheetWrap').hidden) return;
    var k = kid(), other = k && k.who === 'dad' ? '엄마' : '아빠';
    openSheet('공동 보호자와 함께 쓰시겠습니까?', '<div class="card bb-bknote" style="gap:10px"><span style="font-size:15px;line-height:1.6">' + other + ' 등 함께 돌보는 분과 연결하면 같은 기록장을 함께 보고 기록할 수 있습니다.</span>'
      + '<span class="sub">' + (on ? '계정 저장은 켜져 있습니다. 내 계정 「함께 쓰기」에서 연결할 분께 초대를 보내시길 바랍니다.' : '먼저 태아 · 영유아 기록 계정 저장(동의 3가지)을 켜고, 연결할 분께 초대를 보냅니다.') + '</span></div>'
      + '<div class="grid2"><button type="button" class="btn ghost" data-conote="1">나중에</button>' + (on ? '<a class="btn sp" data-conote="1" href="/account.html#share" style="text-decoration:none;display:grid;place-items:center">함께 쓰기 연결</a>' : '<button type="button" class="btn sp" data-conote="1" data-syncon="1">계정 저장 켜기</button>') + '</div>');
  }
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-conote]'); if (!b) return; try { localStorage.setItem('ds.baby.conote', TODAY); } catch (x) {} if (!b.hasAttribute('data-syncon') && b.tagName !== 'A') closeSheet(); }, true);
  function syncNotice() {
    if (TODAY >= SYNC_FROM || (window.DS_EARLY && DS_EARLY.on())) return coNotice();
    if (!$('sheetWrap') || !$('sheetWrap').hidden) return;
    try { if (localStorage.getItem('ds.baby.bknote') === TODAY) return; } catch (e) {}
    openSheet('기록을 꼭 백업해 두시길 바랍니다', '<div class="card bb-bknote" style="gap:10px"><span style="font-size:15px;line-height:1.6">태아 · 영유아 기록은 <b>2026년 12월 19일까지 이 기기에만</b> 저장됩니다. 기기나 브라우저가 바뀌면 기록이 보이지 않고 처음 시작 화면으로 이동할 수 있습니다.</span>'
      + '<span class="sub">12월 20일부터는 동의하시면 계정에도 저장되어 다른 기기에서도 이어서 쓰실 수 있습니다.</span></div>'
      + '<div class="grid2"><button type="button" class="btn ghost" data-bknote="1">확인</button><button type="button" class="btn sp" data-export="1" data-bknote="1">파일로 내려받기</button></div>');
  }
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-bknote]'); if (!b) return; try { localStorage.setItem('ds.baby.bknote', TODAY); } catch (x) {} if (!b.hasAttribute('data-export')) closeSheet(); });
  function doExport() {
    var blob = new Blob([JSON.stringify({ app: 'galog-baby', v: 1, at: new Date().toISOString(), data: (function (x) { x = Object.assign({}, x); delete x.trash; return x; })(noTmp(D)) })], { type: 'application/json' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'galog-육아-' + TODAY + '.json'; D.lastExport = Date.now(); save(); setTimeout(render, 300); document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500); toast('파일로 내려받았습니다');
  }
  function doImport(file) {
    var r = new FileReader(); r.onload = function () {
      try { var o = JSON.parse(r.result), d = o && o.data; if (!d || !Array.isArray(d.kids) || !Array.isArray(d.ev)) throw 0;
        var ids = {}; D.kids.forEach(function (k) { ids[k.id] = 1; }); d.kids.forEach(function (k) { if (k && k.id && !ids[k.id]) D.kids.push(k); });
        var eids = {}; D.ev.forEach(function (e) { eids[e.id] = 1; }); var n = 0; d.ev.forEach(function (e) { if (e && e.id && !eids[e.id] && TYPES[e.type]) { D.ev.push(e); n++; } });
        if (!D.cur && D.kids[0]) D.cur = D.kids[0].id; save(); closeSheet(); render(); toast(n + '건을 불러왔습니다');
      } catch (e) { toast('가록 태아 · 영유아 기록 파일이 아닙니다'); } };
    r.readAsText(file);
  }

  /* ---------- 서비스 바꾸기 ---------- */
  function sheetSvc() {
    openSheet('어디로 가시겠습니까?', (window.GR && GR.svc ? '<a class="opt gsw-glance" href="/ledger/?go=glance" style="text-decoration:none;color:inherit">' + GR.svc('glance', '오늘', '돌봄 소식 · 할 일 · 건강 수첩', false) + '</a>' : '') + [['/pet/', '다이어리 · 반려동물', '건강 · 산책 · 투약 기록', 'ㄷㅇㅇㄹ', '반려동물'], ['', '다이어리 · 태아 · 영유아', '지금 보고 있는 화면', 'ㄷㅇㅇㄹ', '태아 · 영유아'], ['/ledger/', '가계부', '돌봄 비용 · 수입 · 지출 · 일정', 'ㄱㄱㅂ']].filter(function (x) { return !(x[0] === '/ledger/' && window.DS_WHO && DS_WHO.salimHidden()); }).map(function (x) {
      var gk = /ledger/.test(x[0]) ? 'asset' : /pet/.test(x[0]) ? 'pet' : /senior/.test(x[0]) ? 'senior' : 'baby';   /* 2026-11-25 대표 「여기 디자인도 이쁘게」 */
      var inner = window.GR && GR.svc ? GR.svc(gk, x[4] || x[1], x[2], !x[0]) : '<span style="flex:1;display:flex;flex-direction:column"><b style="font-size:16.5px">' + x[1] + '</b><span class="sub">' + x[2] + '</span></span>';
      return x[0] ? '<a class="opt" href="' + x[0] + '" style="text-decoration:none;color:inherit">' + inner + '</a>' : '<div class="opt on">' + inner + '</div>'; }).join('')
      + '<button type="button" class="btn ghost" data-settings="1">태아 · 영유아 설정 · 내려받기</button>');
  }

  /* ---------- 누르기 ---------- */
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('button,a'); if (!b) { if (ev.target.id === 'sheetWrap') closeSheet(); return; }
    if (window.DS_SC && (DS_SC.click(b) || DS_SC.formClick(b))) return;
    if (b.hasAttribute('data-close')) return closeSheet();
    if (b.id === 'svBtn') { location.href = '/ledger/?go=glance'; return; }   /* 2026-11-29 대표 「로고 누르면 홈으로」 */
    if (b.id === 'acBtn') { if (window.DS_ACCOUNT_SHEET) DS_ACCOUNT_SHEET(); else location.href = '/account.html'; return; }
    if (b.hasAttribute('data-settings')) { closeSheet(); S.tab = 'set'; window.scrollTo(0, 0); return render(); }
    if (b.hasAttribute('data-export')) return doExport();
    if (b.hasAttribute('data-tab')) { S.tab = b.getAttribute('data-tab'); window.scrollTo(0, 0); return render(); }
    if (b.hasAttribute('data-sub')) { S.tab = 'manage'; S.sub = b.getAttribute('data-sub'); if (S.sub === 'album') S.af = S.af || 'all'; return render(); }
    if (b.hasAttribute('data-kid')) { D.cur = b.getAttribute('data-kid'); save(); S.tab = 'dash'; S.sub = ''; return render(); }
    if (b.hasAttribute('data-newkid')) { var nk = b.getAttribute('data-newkid'); if (nk === '1') return openSheet('누구의 기록장을 추가하시겠습니까?', '<button type="button" class="opt" data-newkid="preg"><i class="dot" style="background:var(--u-acc)"></i><b style="font-size:16px;flex:1">태아</b></button><button type="button" class="opt" data-newkid="baby"><i class="dot" style="background:var(--sp)"></i><b style="font-size:16px;flex:1">영유아</b></button>'); return nk === 'pregdad' ? kidForm('preg', null, 'dad') : kidForm(nk); }
    if (b.hasAttribute('data-editkid')) return kidForm(null, kid());
    if (b.hasAttribute('data-kcond')) { if (window.DS_COND) DS_COND.picker('child', S.condTmp || [], function (L) { S.condTmp = L; var c = $('kConds'); if (c) c.innerHTML = kcondChips(L); }); return; }
    if (b.hasAttribute('data-savekid')) return saveKid();
    if (b.hasAttribute('data-gsex')) { sexSet(kid().id, b.getAttribute('data-gsex')); return render(); }
    if (b.hasAttribute('data-gstd')) { S.gstd = b.getAttribute('data-gstd'); return render(); }
    if (b.hasAttribute('data-vaxshow') && window.DS_PROOF) { var vk = kid(); return DS_PROOF.open({ who: vk.name, sub: kLabel(vk) + ' · ' + ageText(vk), photo: vk.photo || '', color: '#8C4A5E',
      rows: evs('vax').map(function (e) { var ts = /^b([0-9a-z]+)/.exec(e.id || ''), at = ts ? parseInt(ts[1].slice(0, 8), 36) : null; return { name: e.name, dose: '', date: dk(new Date(e.t)), place: e.where || '', photo: e.photo || '', recAt: at && at > 1.6e12 ? at : null, edits: e.ec || 0, note: '' }; }),
      foot: '증명이 필요하면 질병관리청 예방접종도우미에서 공식 증명서를 받으실 수 있습니다.', link: ['https://nip.kdca.go.kr', '예방접종도우미 열기'] }); }
    if (b.hasAttribute('data-delkid') && kid() && kid().own && kid().own !== UID) return toast('함께 쓰는 기록장은 만든 분만 삭제할 수 있습니다');
    if (b.hasAttribute('data-delkid')) { if (b.getAttribute('data-armed') !== '1') { b.setAttribute('data-armed', '1'); b.textContent = '한 번 더 누르면 이 기록장과 모든 기록을 삭제합니다 · 되돌릴 수 없습니다'; return; } var id = S.edit.kid; D.kids = D.kids.filter(function (x) { return x.id !== id; }); D.ev = D.ev.filter(function (x) { return x.kid !== id; }); D.cur = D.kids[0] ? D.kids[0].id : ''; save(); closeSheet(); render(); return toast('삭제했습니다'); }
    if (b.hasAttribute('data-born')) return bornForm();
    if (b.hasAttribute('data-asklater')) { kid().bornAskOff = TODAY; save(); return render(); }
    if (b.hasAttribute('data-saveborn')) { var k0 = kid(); k0.kind = 'baby'; k0.name = ($('fName').value || k0.name).trim().slice(0, 20); k0.birth = $('fBirth').value || TODAY; save(); closeSheet(); S.tab = 'dash'; S.sub = ''; render(); return toast('아기 기록을 시작합니다'); }
    if (b.hasAttribute('data-kickend')) { var kr = running('kick'); if (kr) { kr.end = Date.now(); kr.run = false; save(); render(); toast((kr.n || 0) + '번 · ' + dur(kr.end - kr.t) + ' 기록했습니다'); } return; }
    if (b.hasAttribute('data-syncon')) return consentForm();
    if (b.hasAttribute('data-scsync') && window.DS_SC) return openSheet('특별한 돌봄 기록 저장', DS_SC.consentHTML('data-scsyncgo="1"'));
    if (b.hasAttribute('data-scsyncgo') && window.DS_SC) { if (!DS_SC.consentOk()) return toast('두 가지 모두 동의해 주셔야 켤 수 있습니다'); if (!DS_SC.open()) return toast('아직 켤 수 없습니다'); D.sync.sc = { at: new Date().toISOString(), v: DS_SC.V }; save(); closeSheet(); render(); return toast('켰습니다. 특별한 돌봄 기록도 계정에 저장됩니다'); }
    if (b.hasAttribute('data-syncgo')) return syncEnable(b);
    if (b.hasAttribute('data-synclater')) { D.sync = D.sync || {}; D.sync.hideUntil = Date.now() + 14 * 864e5; iput(D); return render(); }
    if (b.hasAttribute('data-syncoff')) { if (b.getAttribute('data-armed') !== '1') { b.setAttribute('data-armed', '1'); b.textContent = '한 번 더 누르면 계정의 태아 · 영유아 기록을 지우고 함께 쓰기도 끕니다'; return; } return syncDisable(); }
    if (b.hasAttribute('data-shmode')) return shareSet(b);
    if (b.hasAttribute('data-bbscopen')) { var bl = b.getAttribute('data-bbscopen'); BBS.open = BBS.open === bl ? '' : bl; return shareLoad(); }
    if (b.hasAttribute('data-bbsc')) return bbScopeTap(b);
    if (b.hasAttribute('data-phsh')) return phToggle(b);
    if (b.hasAttribute('data-phgo')) { toast('자동으로 함께 보는 중입니다. 끄기는 내 계정 「함께 쓰기」에서 합니다'); return setTimeout(function () { location.href = '/account.html#share'; }, 900); }
    if (b.hasAttribute('data-pickplan')) return pickPlan(b.getAttribute('data-pickplan') === 'after' ? 'after' : 'birth');
    if (b.hasAttribute('data-useplan')) return usePlan(b.getAttribute('data-useplan'), b.getAttribute('data-slot') === 'after' ? 'after' : 'birth');
    if (b.hasAttribute('data-unplan')) { var uk = kid(), us = b.getAttribute('data-unplan') === 'after' ? 'after' : 'birth'; delete uk[PL[us].key]; save(); closeSheet(); render(); return toast('연결을 끊었습니다. 계획은 가계부에 그대로 있습니다'); }
    if (b.hasAttribute('data-newplan')) return planForm(b.getAttribute('data-newplan') === 'after' ? 'after' : 'birth');
    if (b.hasAttribute('data-saveplan')) return planCreate(b, b.getAttribute('data-saveplan') === 'after' ? 'after' : 'birth');
    if (b.hasAttribute('data-task')) return taskToggle(b.getAttribute('data-task'), b.getAttribute('data-pid'));
    if (b.hasAttribute('data-af')) { S.af = b.getAttribute('data-af'); return render(); }
    if (b.hasAttribute('data-back')) { S.tab = 'dash'; return render(); }
    if (b.hasAttribute('data-bookopt')) return bookForm();
    if (b.hasAttribute('data-pbulk')) return pbForm();
    if (b.hasAttribute('data-pbadd')) { if (S.pb && S.pb.rows.length < PB_MAX) { S.pb.rows.push(pbNew(null)); pbDraw(); } return; }
    if (b.hasAttribute('data-pbdel')) { var pr = S.pb && S.pb.rows.splice(+b.getAttribute('data-pbdel'), 1)[0]; if (pr && pr.url) URL.revokeObjectURL(pr.url); return pbDraw(); }
    if (b.hasAttribute('data-pbtype')) { var pt = S.pb && S.pb.rows[+b.getAttribute('data-pbr')]; if (pt) { pt.type = b.getAttribute('data-pbtype'); pbDraw(); } return; }
    if (b.hasAttribute('data-pbgo')) return pbGo(b);
    if (b.hasAttribute('data-bookmake')) return bookMake();
    if (b.hasAttribute('data-bookprint')) { try { window.print(); } catch (e) {} return; }
    if (b.hasAttribute('data-bookclose')) return bookClose();
    if (b.hasAttribute('data-chkdone')) { form('clinic'); var fm = $('fMemo'); if (fm) fm.value = '영유아 건강검진 ' + b.getAttribute('data-chkdone'); return; }   /* 2026-11-26 한 번에 등록: 검진을 받았으면 병원 기록 창(함께 처리하기 — 가계부 · 다음 일정)으로 */
    if (b.hasAttribute('data-calchk')) { var cb = b; cb.disabled = true; var cday = cb.getAttribute('data-calchk'); calAdd(cday, '아기 병원 일정').then(function (ok) { if (ok) { var a = document.createElement('a'); a.className = 'lnk'; a.href = CALGO(cday); a.textContent = '캘린더에서 보기 ›'; a.style.fontSize = '12.5px'; cb.replaceWith(a); return; } cb.textContent = '넣지 못했습니다'; if (!ok) { cb.disabled = false; toast('로그인이 끝났거나 2단계 인증이 필요합니다. 가계부를 한 번 연 뒤 다시 해 주시길 바랍니다'); } }); return; }
    if (b.hasAttribute('data-ql')) return qlGo();
    if (b.hasAttribute('data-qhow')) return qlHow();
    if (b.hasAttribute('data-qex')) { closeSheet(); var qi = $('ds-qa-in'); if (qi) { qi.value = b.getAttribute('data-qex'); qlPreview(qi.value); try { qi.focus(); } catch (e) {} } return; }
    if (b.hasAttribute('data-qrc')) { var qi2 = $('ds-qa-in'); if (qi2) { qi2.value = b.getAttribute('data-qrc'); qlPreview(qi2.value); try { qi2.focus(); } catch (e) {} } return; }
    if (b.hasAttribute('data-qrc-edit')) { S.qrcEdit = !S.qrcEdit; return render(); }
    if (b.hasAttribute('data-qrc-del')) { var dt = b.getAttribute('data-qrc-del'); try { localStorage.setItem(QRK, JSON.stringify(qlRecent().filter(function (x) { return x !== dt; }))); } catch (e) {} if (!qlRecent().length) S.qrcEdit = false; return render(); }
    if (b.hasAttribute('data-bulk')) return bulkForm();
    if (b.hasAttribute('data-bulkcopy')) return copyText(bulkPrompt());
    if (b.hasAttribute('data-bulkcheck')) return bulkCheck();
    if (b.hasAttribute('data-bulkput')) return bulkPut();
    if (b.hasAttribute('data-q')) { if (b.closest('.bb-quick') && window.DS_QUICK) DS_QUICK.bump('baby.quick.use', b.getAttribute('data-q')); closeSheet(); return quick(b.getAttribute('data-q')); }
    if (b.hasAttribute('data-ev')) { var e = D.ev.filter(function (x) { return x.id === b.getAttribute('data-ev'); })[0]; if (!e) return; if (e.run) { if (e.type === 'kick') return quick('kick'); return quick(e.type); } if (e.type === 'contr') return form('contr', e); var ft = /^(bottle|pump|solid)$/.test(e.type) ? 'bottle' : e.type; return form(ft, e); }
    if (b.hasAttribute('data-save')) return doSave(b.getAttribute('data-save'));
    if (b.hasAttribute('data-del')) { if (b.getAttribute('data-armed') !== '1') { b.setAttribute('data-armed', '1'); b.textContent = '한 번 더 누르면 삭제합니다'; return; } var did = S.edit && S.edit.id; D.ev = D.ev.filter(function (x) { return x.id !== did; }); save(); closeSheet(); render(); return toast('삭제했습니다'); }
    var sg = b.parentNode && b.parentNode.getAttribute && b.parentNode.getAttribute('data-seg'); if (sg) { [].forEach.call(b.parentNode.children, function (x) { x.classList.toggle('on', x === b); }); if (sg === 'fk') { var fv = b.getAttribute('data-v'); [].forEach.call(document.querySelectorAll('[data-fg]'), function (g) { var w = g.getAttribute('data-fg'); g.hidden = w === 'breast' ? fv !== 'breast' : w === 'other' ? fv === 'breast' : fv !== 'solid'; }); var ml0 = $('fMl'); if (ml0 && (ml0.dataset.auto || !ml0.value)) { var la = lastAmt(fv); ml0.value = la; if (la) ml0.dataset.auto = '1'; else delete ml0.dataset.auto; var hh = $('fMlHint'); if (hh) hh.hidden = !la; } } return; }
    var mu = b.parentNode && b.parentNode.getAttribute && b.parentNode.getAttribute('data-multi'); if (mu) { b.classList.toggle('on'); return; }
    if (b.parentNode && b.parentNode.hasAttribute && b.parentNode.hasAttribute('data-ttl')) { var ti = $('fTitle'); if (ti) ti.value = b.textContent; return; }
  });
  document.addEventListener('change', function (ev) {
    var el = ev.target; if (window.DS_SC && DS_SC.change(el)) return; if (el.id === 'fImport' && el.files && el.files[0]) return doImport(el.files[0]);
    var w = el.closest && el.closest('.bb-file'); if (!w || !el.files || !el.files[0]) return;
    var pv = w.querySelector('.pv'), nm = w.querySelector('.nm'); if (nm) nm.textContent = '사진을 골랐습니다';
    if (pv) { try { pv.src = URL.createObjectURL(el.files[0]); pv.hidden = false; } catch (e) {} }
  });
  document.addEventListener('keydown', function (ev) { if (ev.key !== 'Escape') return; if ($('bookWrap') && !$('bookWrap').hidden) return bookClose(); if (!$('sheetWrap').hidden) closeSheet(); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { TODAY = dk(new Date()); render(); } });


  /* ---------- 한 줄 기록 · AI로 한 번에 입력 (2026-11-20 대표 지시 「돌봄(육아)에도 넣어야지」 — 가계부 · 반려동물과 같은 방식) ----------
     한 줄: 알맞은 기록 창을 칸을 채운 채로 엽니다. 저장은 이용자가 누릅니다(「잠 시작」만 큰 단추와 같이 바로 시작).
     한꺼번에: AI가 돌려준 결과를 붙여 넣으면 종류마다 세어 보여 주고, 「넣기」를 눌러야 이 기기에 저장합니다. 있던 기록은 바꾸지 않고 같은 기록은 빼고 넣습니다. */
  /* 가계부 · 반려동물의 한 줄 기록(datasmith-qa.js mount)과 같은 모양 · 같은 크기 — id · 글 · 순서를 그대로 씁니다(2026-11-20 대표 지시 「가계부 기준으로 버튼 크기까지 동일하게」). 모양은 baby/app.css 의 #ds-qa 묶음 */
  var QRK = 'bb.qa.recent';
  function qlRecent() { try { var a = JSON.parse(localStorage.getItem(QRK) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function qlRecentPut(t) { var a = qlRecent().filter(function (x) { return x !== t; }); a.unshift(t); try { localStorage.setItem(QRK, JSON.stringify(a.slice(0, 8))); } catch (e) {} }
  function qlRecentHTML() { var a = qlRecent(); if (!a.length) return ''; return '<div id="ds-qa-recent"><div class="lh"><span class="lb">최근 기록</span><button type="button" class="ed" data-qrc-edit="1">' + (S.qrcEdit ? '완료' : '수정') + '</button></div><div class="cs">' + a.map(function (x) { return '<button type="button" ' + (S.qrcEdit ? 'data-qrc-del="' + esc(x) + '" aria-label="' + esc(x) + ' 삭제">' + esc(x) + ' ×' : 'data-qrc="' + esc(x) + '">' + esc(x)) + '</button>'; }).join('') + '</div></div>'; }
  function qlCard() {
    var pg = kid() && kid().kind === 'preg';
    return '<div id="ds-qa-slot" data-ds-new="2026-11-20"><p id="ds-qa-head"><b>한 줄 기록</b><span>' + (pg ? '예: 몸무게 58.4 · 입덧 · 정기 검진' : '예: 분유 120 · 기저귀 대변 · 잠 시작') + '</span></p>'
      + '<form id="ds-qa" data-v="2" role="search" aria-label="한 줄로 바로 기록"><input id="ds-qa-in" type="text" maxlength="80" autocomplete="off" enterkeyhint="done" placeholder="' + (pg ? '예: 몸무게 58.4' : '예: 분유 120') + '" aria-label="한 줄로 바로 기록" aria-describedby="ds-qa-msg"><button type="submit">기록</button></form>'
      + '<p id="ds-qa-msg" role="status" aria-live="polite"><button type="button" class="ds-qa-how" data-qhow="1">사용법 보기</button></p>'
      + qlRecentHTML() + '</div>';
  }
  function qlHow() {
    var pg = kid() && kid().kind === 'preg';
    var ex = pg ? [['몸무게 58.4', '몸무게'], ['입덧 심함', '몸 상태'], ['혈압 115/75', '몸 상태'], ['정기 검진', '진료'], ['16주 초음파', '태아 사진'], ['오늘의 배 사진', '만삭 사진'], ['처음 느낀 태동 일기', '일기']]
      : [['분유 120', '수유 · 분유'], ['새벽 3시 모유 왼쪽', '수유 · 모유'], ['유축 80', '수유 · 유축'], ['이유식 쌀미음 50g', '수유 · 이유식'], ['기저귀 대변', '기저귀'], ['잠들었어', '잠 시작'], ['2시간 잤어', '수면'], ['열 37.8', '체온'], ['해열제 3ml', '투약'], ['B형간염 2차 접종', '예방접종'], ['키 62.1 몸무게 6.4', '키 · 몸무게'], ['첫 뒤집기 일기', '일기']];
    openSheet('한 줄 기록 사용법', '<span class="sub">누르면 입력칸에 넣어 드립니다. 「새벽 3시」 「30분 전」처럼 시각을 함께 적으면 그 시각으로 채웁니다. 열린 창에서 확인하고 저장하시면 됩니다.</span>'
      + '<div class="bb-qex">' + ex.map(function (x) { return '<button type="button" data-qex="' + esc(x[0]) + '"><b>' + esc(x[0]) + '</b><small>' + esc(x[1]) + '</small></button>'; }).join('') + '</div>'
      + '<div class="card" style="gap:6px"><b style="font-size:15px">쓰던 기록이 많으면</b><span class="sub">엑셀 · 메모에 남겨 둔 기록은 「AI로 한 번에 입력」으로 한 번에 옮길 수 있습니다.</span><button type="button" class="btn ghost" data-bulk="1">AI로 한 번에 입력</button></div>');
  }
  function qlPreview(v) { var m = $('ds-qa-msg'); if (!m) return; var o = v && v.trim() ? qlParse(v) : null; m.innerHTML = !v || !v.trim() ? '<button type="button" class="ds-qa-how" data-qhow="1">사용법 보기</button>' : o ? '<span class="fx">→ ' + esc(o.quick ? (running('sleep') ? '잠 깸' : '잠 시작') : o.pre === 'weight' ? '몸무게' : o.type === 'bottle' ? '수유' : o.type === 'sc' ? esc(tname({ type: 'sc', k: o.pre, kid: (kid() || {}).id })) : TYPES[o.type][0]) + '</span> 창을 엽니다. 확인하고 저장하시면 됩니다.' : '무엇을 기록할지 아직 알아보지 못했습니다. 예: 분유 120'; }
  function qlTime(t) {
    var now = Date.now(), m;
    if ((m = /(\d{1,3})\s*분\s*전/.exec(t))) return { at: now - (+m[1]) * 60000, raw: m[0] };
    if ((m = /(\d{1,2})\s*시간\s*전/.exec(t))) return { at: now - (+m[1]) * 3600000, raw: m[0] };
    if ((m = /(새벽|오전|오후|아침|낮|저녁|밤)?\s*(\d{1,2})\s*시(?!간)(?:\s*(반)|\s*(\d{1,2})\s*분)?/.exec(t))) {
      var h = +m[2], mi = m[3] ? 30 : m[4] ? +m[4] : 0, ap = m[1] || '';
      if (h > 23 || mi > 59) return null;
      if (/오후|저녁|밤/.test(ap) && h < 12) h += 12; if (/새벽|오전|아침/.test(ap) && h === 12) h = 0;
      var d = new Date(); d.setHours(h, mi, 0, 0);
      if (!ap && h <= 12 && d.getTime() > now + 300000 && h + 12 < 24) { var d2 = new Date(d); d2.setHours(h + 12); if (d2.getTime() <= now + 300000) d = d2; }
      if (!ap && h < 12 && d.getTime() <= now - 12 * 3600000) d.setHours(h + 12);
      if (d.getTime() > now + 300000) d.setDate(d.getDate() - 1);
      return { at: d.getTime(), raw: m[0] };
    }
    return null;
  }
  function qlParse(raw) {
    var t = String(raw || '').replace(/\s+/g, ' ').trim(), pg = kid() && kid().kind === 'preg';
    if (!t) return null;
    var w = qlTime(t), r = w ? t.replace(w.raw, ' ') : t, o = { fill: {}, seg: {}, at: w ? w.at : null };
    var n = function (re) { var m = re.exec(r); return m ? m[1] : ''; }, num1 = n(/(\d+(?:\.\d+)?)/);
    var mins = (function () { var h = n(/(\d+(?:\.\d+)?)\s*시간/), mm = n(/(\d+)\s*분/); var v = (h ? +h * 60 : 0) + (mm ? +mm : 0); return v ? String(Math.round(v)) : ''; })();
    var scK = !pg && window.DS_SC ? DS_SC.guess(r, (kid() || {}).sc) : null;   /* 특별한 돌봄(켠 기록장 · 고른 항목만) */
    if (scK) { var sf = DS_SC.fill(scK, r); return { type: 'sc', pre: scK, fill: sf.fill, seg: sf.seg, multi: sf.multi, at: o.at }; }
    if (pg) {
      if (/만삭|배\s*사진/.test(r)) { o.type = 'bump'; o.fill.fTitle = r.trim(); return o; }
      if (/초음파|태아\s*사진/.test(r)) { o.type = 'scan'; o.fill.fTitle = r.trim(); return o; }
      if (/진료|검진|병원|산부인과/.test(r)) { o.type = 'visit'; o.fill.fMemo = r.trim(); return o; }
      if (/일기|첫\s/.test(r)) { o.type = 'diary'; o.fill.fTitle = r.replace(/일기/, '').trim(); return o; }
      if (/몸무게|체중|kg|키로/.test(r) && num1) { o.type = 'body'; o.pre = 'weight'; o.fill.fKg = num1; return o; }
      if (/입덧|부종|붓|두통|피곤|기분|몸\s*상태|혈압|어지/.test(r)) { o.type = 'body'; o.fill.fMemo = r.trim(); var bp = /(\d{2,3})\s*\/\s*(\d{2,3})/.exec(r); if (bp) o.fill.fBp = bp[1] + '/' + bp[2]; return o; }
      return null;
    }
    if (/모유|젖|직수/.test(r) && !/유축/.test(r)) { o.type = 'breast'; var sd = /왼/.test(r) ? 'L' : /오른/.test(r) ? 'R' : /양/.test(r) ? 'B' : ''; if (sd) o.seg.side = sd; if (mins) o.fill.fMin = mins; return o; }
    if (/유축/.test(r)) { o.type = 'bottle'; o.pre = 'pump'; if (num1) o.fill.fMl = num1; return o; }
    if (/이유식/.test(r)) { o.type = 'bottle'; o.pre = 'solid'; var g = n(/(\d+)\s*(?:g|그램)/); if (g) o.fill.fMl = g; var fd = r.replace(/이유식|\d+\s*(?:g|그램)?/g, ' ').replace(/\s+/g, ' ').trim(); if (fd) o.fill.fFood = fd; return o; }
    if (/분유|젖병|우유/.test(r)) { o.type = 'bottle'; o.pre = 'bottle'; var ml = n(/(\d+)\s*(?:ml|mL|cc|씨씨|미리)?/); if (ml) o.fill.fMl = ml; return o; }
    if (/기저귀|소변|대변|응가|똥|쉬(?!었)/.test(r)) { o.type = 'diaper'; var poo = /대변|응가|똥/.test(r), pee = /소변|쉬(?!었)/.test(r); o.seg.dk = poo && pee ? 'both' : poo ? 'poo' : 'pee'; return o; }
    if (/잠들|재웠|자기\s*시작|잠\s*시작/.test(r) && !mins) { o.quick = 'sleep'; return o; }
    if (/깼|일어났/.test(r) && !mins && running('sleep')) { o.quick = 'sleep'; return o; }
    if (/잠|잤|수면|낮잠/.test(r)) { o.type = 'sleep'; if (mins) o.fill.fMin = mins; return o; }
    var tc = n(/(3[4-9](?:\.\d)?|4[0-2](?:\.\d)?)\s*(?:도|℃)?/);
    if (/체온|(?<!해)열|℃|미열/.test(r) && !/해열제|시럽|약/.test(r) || (/^\s*3[4-9]\.\d\s*(?:도|℃)?\s*$/.test(r))) { o.type = 'temp'; if (tc) o.fill.fC = tc; return o; }
    if (/약|시럽|해열제|투약|연고/.test(r)) { o.type = 'med'; var am = /(\d+(?:\.\d+)?)\s*(ml|mL|cc|정|포|방울)/.exec(r); if (am) o.fill.fAmt = am[1] + am[2]; var nm = r.replace(am ? am[0] : '', ' ').replace(/투약|먹였(?:어|음|다)?|먹임/g, ' ').replace(/\s+/g, ' ').trim(); if (nm) o.fill.fName = nm; return o; }
    if (/접종|예방|주사/.test(r)) { o.type = 'vax'; o.fill.fName = r.replace(/예방\s*접종|접종|맞았(?:어|음|다)?|맞음/g, ' ').replace(/\s+/g, ' ').trim() || r.trim(); return o; }
    if (/병원|소아과|진료|검진/.test(r)) { o.type = 'clinic'; o.fill.fMemo = r.trim(); return o; }
    if (/키|cm|센치|몸무게|체중|kg|키로|머리\s*둘레/.test(r)) { o.type = 'grow';
      var cm = n(/키\s*(\d+(?:\.\d+)?)/) || n(/(\d+(?:\.\d+)?)\s*(?:cm|센치)/), kg = n(/(?:몸무게|체중)\s*(\d+(?:\.\d+)?)/) || n(/(\d+(?:\.\d+)?)\s*(?:kg|키로)/), hd = n(/머리\s*둘레\s*(\d+(?:\.\d+)?)/);
      if (cm) o.fill.fCm = cm; if (kg) o.fill.fKg = kg; if (hd) o.fill.fHead = hd; return o; }
    if (/일기|첫\s|처음/.test(r)) { o.type = 'diary'; o.fill.fTitle = r.replace(/일기/, '').trim(); return o; }
    return null;
  }
  function qlGo() {
    var inp = $('ds-qa-in'); if (!inp) return; var v = inp.value.trim(); if (!v) { inp.focus(); return toast('한 줄로 적어 주시길 바랍니다. 예: 분유 120'); }
    var o = qlParse(v); if (!o) return toast('무엇을 기록할지 알아보지 못했습니다. 아래 큰 단추로 기록하시길 바랍니다');
    inp.value = ''; qlRecentPut(v); qlPreview('');
    if (o.quick) return quick(o.quick);
    form(o.type, null, o.pre);
    Object.keys(o.fill).forEach(function (id) { var el = $(id); if (el && o.fill[id] !== '') el.value = o.fill[id]; });
    Object.keys(o.seg).forEach(function (nm) { var b = document.querySelector('[data-seg="' + nm + '"] [data-v="' + o.seg[nm] + '"]'); if (b) [].forEach.call(b.parentNode.children, function (x) { x.classList.toggle('on', x === b); }); });
    Object.keys(o.multi || {}).forEach(function (nm) { o.multi[nm].forEach(function (v2) { var b = document.querySelector('[data-multi="' + nm + '"] [data-v="' + v2 + '"]'); if (b) b.classList.add('on'); }); });
    if (o.at) { var d = new Date(o.at); if ($('fD')) $('fD').value = dk(d); if ($('fT')) $('fT').value = tm(d); }
    if (o.at && !$('fD')) { S.qlAt = o.at; var sh = document.querySelector('#sheet .sh-h'); if (sh) sh.insertAdjacentHTML('afterend', '<span class="sub">' + esc(dl(dk(new Date(o.at))) + ' ' + tm(o.at)) + '에 시작한 것으로 기록합니다.</span>'); }
  }
  var BULK = { baby: [['수유 기록', '시각(YYYY-MM-DD HH:MM, 필수) · 종류(모유 · 분유 · 유축 · 이유식 중 하나, 필수) · 양(숫자, ml 또는 g) · 쪽(왼쪽 · 오른쪽 · 양쪽, 모유만) · 분(숫자, 모유만) · 재료(이유식만)'],
      ['기저귀 기록', '시각(필수) · 종류(소변 · 대변 · 둘 다 중 하나, 필수) · 메모'], ['수면 기록', '시작(시각, 필수) · 분(숫자, 잔 시간, 필수)'], ['체온 기록', '시각(필수) · 체온(숫자, ℃, 필수) · 메모'],
      ['투약 기록', '시각(필수) · 약 이름(필수) · 양(예: 3ml)'], ['병원 기록', '날짜(필수) · 병원 · 내용'], ['예방접종 기록', '날짜(필수) · 접종 이름(필수)'],
      ['성장 기록', '날짜(필수) · 키cm · 몸무게kg · 머리둘레cm (숫자, 하나 이상)'], ['일기', '날짜(필수) · 제목 · 내용 (하나 이상)']],
    preg: [['몸 상태 기록', '날짜(필수) · 몸무게kg(숫자) · 혈압(예: 115/75) · 메모'], ['진료 기록', '날짜(필수) · 내용(필수) · 다음 진료일(YYYY-MM-DD)'], ['일기', '날짜(필수) · 제목 · 내용 (하나 이상)']] };
  function bulkPrompt() {
    var pg = kid().kind === 'preg', L = [];
    L.push('함께 올린 자료(엑셀 · CSV · 사진 · 메모 · 문서)에서 ' + (pg ? '임신 중 기록' : '아기 태아 · 영유아 기록') + '을 찾아, 아래 형식의 JSON 하나로만 답해 주시길 바랍니다. 설명 없이 JSON만, 코드 블록 하나로 답합니다.');
    L.push(''); L.push('[형식] 기록 종류 이름을 키로, 그 종류의 기록 배열을 값으로 둡니다. 자료에 없는 종류는 빼도 됩니다.');
    L.push(pg ? '{ "몸 상태 기록": [ { "날짜": "2026-11-01", "몸무게kg": 58.4 } ] }' : '{ "수유 기록": [ { "시각": "2026-11-01 03:20", "종류": "분유", "양": 120 } ], "기저귀 기록": [ { "시각": "2026-11-01 04:00", "종류": "소변" } ] }');
    L.push(''); L.push('[기록 종류와 칸] 칸 이름은 아래 그대로 씁니다. 「필수」 칸이 없는 기록은 넣지 않습니다.');
    BULK[pg ? 'preg' : 'baby'].forEach(function (x) { L.push('■ ' + x[0] + ': ' + x[1]); });
    L.push(''); L.push('[규칙]');
    L.push('1. 자료에 실제로 있는 값만 옮깁니다. 없는 값을 짐작해서 채우지 않습니다.');
    L.push('2. 시각을 모르면 그날 12:00으로 적습니다. 날짜만 있는 칸은 YYYY-MM-DD 로 적습니다.');
    L.push('3. 숫자에는 단위 · 쉼표를 붙이지 않습니다(예: 120, 37.8).');
    L.push('4. 전화번호 · 주소 · 이메일 · 주민등록번호 같은 개인 정보는 옮기지 않습니다.');
    return L.join('\n');
  }
  function bulkForm() {
    var pg = kid().kind === 'preg';
    openSheet('AI로 한 번에 입력', '<span class="sub">' + (pg ? '몸 상태 · 진료 · 일기' : '수유 · 기저귀 · 수면 · 체온 · 투약 · 병원 · 예방접종 · 성장 · 일기') + '를 한 번에 넣습니다. 사진은 넣지 않습니다.</span>'
      + '<ol class="bb-steps"><li><b>명령어 복사</b><span>아래 단추를 누릅니다</span></li><li><b>AI 도구에 첨부</b><span>쓰던 엑셀 · 메모 · 사진과 복사한 명령어를 함께 AI 도구에 첨부합니다</span></li><li><b>결과 붙여 넣기</b><span>AI가 돌려준 결과를 붙여 넣고 「확인 후 입력」을 누릅니다</span></li></ol>'
      + '<button type="button" class="btn ghost" data-bulkcopy="1">명령어 복사</button>'
      + '<div class="fld"><textarea id="bbBulk" rows="6" placeholder="AI가 돌려준 결과를 여기에 붙여 넣습니다" style="font-size:13px"></textarea></div>'
      + '<div id="bbBulkSum"></div><button type="button" class="btn sp" data-bulkcheck="1">확인 후 입력</button>'
      + '<span class="bb-note">붙여 넣으면 종류마다 세어 보여 드리고, 「넣기」를 눌러야 이 기기에 저장됩니다. 있던 기록은 바꾸지 않고, 같은 기록이 이미 있으면 빼고 넣습니다. 복사한 명령어와 올린 파일은 가록이 아니라 내가 고른 AI 서비스로 보내지며 그 서비스의 정책을 따릅니다. 건강 기록이 담긴 파일은 올리기 전에 한 번 더 살펴보시길 바랍니다.</span>');
  }
  function bulkTime(s, dateOnly) {
    s = String(s == null ? '' : s).trim(); var m = /^(\d{4})[-.\/](\d{1,2})[-.\/](\d{1,2})(?:[ T](\d{1,2}):(\d{2}))?/.exec(s); if (!m) return null;
    var d = new Date(+m[1], +m[2] - 1, +m[3], m[4] != null ? +m[4] : 12, m[5] != null ? +m[5] : 0); if (isNaN(d) || d.getTime() > Date.now() + 864e5) return null; return d.getTime();
  }
  function bulkRead(txt) {
    var s = String(txt || '').replace(/^[\s\S]*?```(?:json)?/i, '').replace(/```[\s\S]*$/, '').trim() || String(txt || '').trim(), j;
    try { j = JSON.parse(s); } catch (e) { var a = s.indexOf('{'), b = s.lastIndexOf('}'); try { j = JSON.parse(s.slice(a, b + 1)); } catch (e2) { return null; } }
    if (!j || typeof j !== 'object' || Array.isArray(j)) return null;
    var pg = kid().kind === 'preg', out = [], skip = 0, g = function (r, ks) { for (var i = 0; i < ks.length; i++) if (r[ks[i]] != null && r[ks[i]] !== '') return r[ks[i]]; return ''; }, nv = function (v) { var x = num(v); return x == null ? null : x; };
    Object.keys(j).forEach(function (key) { var rows = Array.isArray(j[key]) ? j[key] : []; var k = String(key).replace(/\s/g, '');
      rows.forEach(function (r) { if (!r || typeof r !== 'object') { skip++; return; } var e = null, t;
        if (!pg && /수유/.test(k)) { t = bulkTime(g(r, ['시각', '시간', '날짜'])); var kd = String(g(r, ['종류'])); var ty = /모유/.test(kd) ? 'breast' : /유축/.test(kd) ? 'pump' : /이유식/.test(kd) ? 'solid' : /분유/.test(kd) ? 'bottle' : '';
          if (t && ty) { e = { type: ty, t: t }; var q = nv(g(r, ['양', '양ml', 'ml'])); if (ty === 'breast') { var sd = String(g(r, ['쪽'])); e.side = /왼/.test(sd) ? 'L' : /오른/.test(sd) ? 'R' : 'B'; var mn = nv(g(r, ['분', '시간(분)'])); e.run = false; e.end = mn > 0 ? t + mn * 60000 : null; } else if (ty === 'solid') { e.g = q; e.food = String(g(r, ['재료']) || '').slice(0, 40); } else { if (!(q > 0)) e = null; else e.ml = q; } } }
        else if (!pg && /기저귀/.test(k)) { t = bulkTime(g(r, ['시각', '시간', '날짜'])); var dk2 = String(g(r, ['종류'])); if (t) e = { type: 'diaper', t: t, kindD: /둘|소변\s*·?\s*대변/.test(dk2) ? 'both' : /대변|응가/.test(dk2) ? 'poo' : 'pee', memo: String(g(r, ['메모']) || '').slice(0, 60) }; }
        else if (!pg && /수면|잠/.test(k)) { t = bulkTime(g(r, ['시작', '시각', '시간'])); var sm = nv(g(r, ['분', '잔시간'])); if (t && sm > 0) e = { type: 'sleep', t: t, end: t + sm * 60000, run: false }; }
        else if (!pg && /체온/.test(k)) { t = bulkTime(g(r, ['시각', '시간', '날짜'])); var c = nv(g(r, ['체온'])); if (t && c > 30 && c < 45) e = { type: 'temp', t: t, c: c, memo: String(g(r, ['메모']) || '').slice(0, 60) }; }
        else if (!pg && /투약|약/.test(k)) { t = bulkTime(g(r, ['시각', '시간', '날짜'])); var mnm = String(g(r, ['약이름', '약 이름', '이름']) || '').slice(0, 40); if (t && mnm) e = { type: 'med', t: t, name: mnm, amount: String(g(r, ['양']) || '').slice(0, 30) }; }
        else if (!pg && /병원/.test(k)) { t = bulkTime(g(r, ['날짜', '시각'])); if (t) e = { type: 'clinic', t: t, where: String(g(r, ['병원']) || '').slice(0, 40), memo: String(g(r, ['내용', '메모']) || '').slice(0, 120) }; }
        else if (!pg && /접종/.test(k)) { t = bulkTime(g(r, ['날짜', '시각'])); var vn = String(g(r, ['접종이름', '접종 이름', '이름']) || '').slice(0, 40); if (t && vn) e = { type: 'vax', t: t, name: vn }; }
        else if (!pg && /성장/.test(k)) { t = bulkTime(g(r, ['날짜', '시각'])); var cm = nv(g(r, ['키cm', '키'])), kg = nv(g(r, ['몸무게kg', '몸무게'])), hd = nv(g(r, ['머리둘레cm', '머리둘레'])); if (t && (cm != null || kg != null || hd != null)) e = { type: 'grow', t: t, cm: cm, kg: kg, head: hd }; }
        else if (pg && /몸/.test(k)) { t = bulkTime(g(r, ['날짜', '시각'])); var bk = nv(g(r, ['몸무게kg', '몸무게'])), bp = /(\d{2,3})\s*\/\s*(\d{2,3})/.exec(String(g(r, ['혈압']) || '')); var bm = String(g(r, ['메모']) || '').slice(0, 120); if (t && (bk || bp || bm)) e = { type: 'body', t: t, kg: bk, bp1: bp ? +bp[1] : null, bp2: bp ? +bp[2] : null, sym: [], memo: bm }; }
        else if (pg && /진료/.test(k)) { t = bulkTime(g(r, ['날짜', '시각'])); var vm = String(g(r, ['내용', '메모']) || '').slice(0, 120); var nx = String(g(r, ['다음진료일', '다음 진료일']) || ''); if (t && vm) e = { type: 'visit', t: t, memo: vm, next: /^\d{4}-\d{2}-\d{2}$/.test(nx) ? nx : null }; }
        else if (/일기/.test(k)) { t = bulkTime(g(r, ['날짜', '시각'])); var ti = String(g(r, ['제목']) || '').slice(0, 40), me = String(g(r, ['내용', '메모']) || '').slice(0, 400); if (t && (ti || me)) e = { type: 'diary', t: t, title: ti, memo: me }; }
        if (e) out.push(e); else skip++; }); });
    var have = {}; D.ev.forEach(function (x) { if (x.kid === kid().id) have[x.type + '|' + x.t] = 1; });
    var fresh = out.filter(function (e) { var key = e.type + '|' + e.t; if (have[key]) return false; have[key] = 1; return true; });
    return { add: fresh, dup: out.length - fresh.length, skip: skip };
  }
  function bulkCheck() {
    var r = bulkRead($('bbBulk') && $('bbBulk').value); var box = $('bbBulkSum'); if (!box) return;
    if (!r) { box.innerHTML = '<span class="bb-note" style="color:var(--u-err)">결과를 읽지 못했습니다. AI가 돌려준 JSON을 그대로 붙여 넣으시길 바랍니다.</span>'; return; }
    S.bulk = r.add; var by = {}; r.add.forEach(function (e) { var nm = TYPES[e.type][0]; by[nm] = (by[nm] || 0) + 1; });
    box.innerHTML = '<div class="card" style="gap:6px"><b style="font-size:15px">넣을 기록 ' + r.add.length + '건</b>' + Object.keys(by).map(function (k) { return '<span class="sub">' + esc(k) + ' ' + by[k] + '건</span>'; }).join('')
      + (r.dup ? '<span class="sub">이미 있어 뺀 기록 ' + r.dup + '건</span>' : '') + (r.skip ? '<span class="sub">필수 칸이 없어 뺀 기록 ' + r.skip + '건</span>' : '')
      + (r.add.length ? '<button type="button" class="btn sp" data-bulkput="1">' + r.add.length + '건 등록</button>' : '') + '</div>';
  }
  function bulkPut() {
    var list = S.bulk || []; if (!list.length) return; var k = kid();
    list.forEach(function (e) { e.id = uid0(); e.kid = k.id; e.src = 'ai'; D.ev.push(e); }); save(); S.bulk = null;
    closeSheet(); render(); toast(list.length + '건을 넣었습니다');
  }
  function copyText(t) {
    var done = function () { toast('명령어를 복사했습니다. AI에 파일과 함께 붙여 넣으시길 바랍니다'); };
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t).then(done, function () { fb(); });
    fb(); function fb() { var a = document.createElement('textarea'); a.value = t; a.style.position = 'fixed'; a.style.opacity = '0'; document.body.appendChild(a); a.select(); try { document.execCommand('copy'); done(); } catch (e) { toast('복사하지 못했습니다'); } a.remove(); }
  }
  document.addEventListener('submit', function (ev) { if (ev.target && ev.target.id === 'ds-qa') { ev.preventDefault(); qlGo(); } });
  document.addEventListener('input', function (ev) { if (ev.target && ev.target.id === 'ds-qa-in') { clearTimeout(S.qpt); var v = ev.target.value; S.qpt = setTimeout(function () { qlPreview(v); }, 180); } });

  /* 머리줄(가계부와 같게): 내 계정 동그라미에 이름 첫 글자, 읽지 않은 알림 점 */
  try { for (var li = 0; li < localStorage.length; li++) { var lk = localStorage.key(li); if (/^sb-.*-auth-token$/.test(lk)) { var lv = JSON.parse(localStorage.getItem(lk) || 'null'), lu = lv && (lv.user || (lv.currentSession && lv.currentSession.user)); if (lu) { var md = lu.user_metadata || {}, nm = String(md.display_name || md.full_name || md.name || (lu.email || '').split('@')[0] || '·'); $('acBtn').textContent = nm.charAt(0).toUpperCase(); } } } } catch (e) {}
  setTimeout(function () { try { var c = sb(); if (c) c.rpc('my_notifications').then(function (r) { if ((r && !r.error ? (r.data || []) : []).filter(function (n) { return !n.read_at && !/칭호|크레딧|공방|챌린지|이용 권한이 추가됐습니다|무료 체험|체험이 (시작|끝)|DATASMITH에 오신 것을 환영|플랜/.test(String(n.title || '')) && !/^\/(workshop|community)(\/|$)/.test(String(n.href || '')); }).length > 0 && $('bellDot')) $('bellDot').hidden = false; }, function () {});   /* 보이는 안 읽은 알림만(2026-11-20) */ } catch (e) {} }, 1200);
  /* ---------- 시작 ---------- */
  var ADD0 = ''; try { ADD0 = new URLSearchParams(location.search).get('add') || ''; } catch (e) {}   /* ?kid= 처리가 주소를 지우기 전에 읽어 둠 */
  iget().then(function (v) { if (v && Array.isArray(v.kids)) { D = v; D.cur = v.cur || ''; D.ev = Array.isArray(v.ev) ? v.ev : []; D.lastExport = v.lastExport || 0; } }, function () {})
    .then(function () { try { var qk = new URLSearchParams(location.search).get('kid'); if (qk && D.kids.some(function (x) { return x.id === qk; })) { D.cur = qk; history.replaceState(null, '', location.pathname + location.hash); } } catch (e) {}   /* ?kid= : 「오늘」 · 반려동물 고르기 줄에서 이 아이로 바로(2026-11-27) */
      if (D.kids.length && !kid()) D.cur = D.kids[0].id; rebase(); $('gate').hidden = true; $('app').hidden = false; render(); syncBoot(); widgetAdd(); homeQl(); setTimeout(syncNotice, 600); });
  /* 홈(가계부 「홈」) 한 줄 기록에서 넘어온 글(2026-11-26 대표 「홈 한 줄 — 가계부 · 반려동물 · 태아 · 영유아 모두」): 2분 안의 글만, 한 번만 읽고 지웁니다.
     칸을 채운 창만 열고 저장은 이용자가 누릅니다. 잠 시작처럼 누르면 바로 기록되는 것은 입력 칸에만 채워 둡니다. */
  function homeQl() {
    var v = null; try { v = JSON.parse(localStorage.getItem('ds.baby.ql') || 'null'); localStorage.removeItem('ds.baby.ql'); } catch (e) {}
    if (!v || !v.t || !(Date.now() - (+v.at || 0) < 120000)) return;
    if (!kid()) return toast('먼저 기록장을 만들어 주시길 바랍니다. 「' + String(v.t).slice(0, 30) + '」은 그 뒤에 다시 기록하시면 됩니다');
    if (roKid()) return toast('보기 전용 기록장입니다. 기록은 이 기록장을 만든 분이 남길 수 있습니다');
    setTimeout(function () {
      var inp = $('ds-qa-in'); if (!inp) return; inp.value = String(v.t).slice(0, 80); qlPreview(inp.value);
      var o = qlParse(inp.value); if (o && !o.quick) qlGo(); else { try { inp.focus(); } catch (e) {} if (!o) toast('무엇을 기록할지 알아보지 못했습니다. 아래 큰 단추로 기록하시길 바랍니다'); }
    }, 300);
  }
  /* 홈 화면 위젯 · 바로가기(2026-11-25): ?add=feed · diaper · sleep → 그 기록 창만 엶(잠 타이머를 저절로 켜지 않음, 저장은 이용자) */
  function widgetAdd() {
    var a = ADD0; try { a = new URLSearchParams(location.search).get('add') || ADD0; } catch (e) {}
    if (!/^(feed|diaper|sleep|clinic|newkid)$/.test(a)) return;
    try { history.replaceState(null, '', location.pathname); } catch (e) {}
    if (a === 'newkid') return setTimeout(function () { var nb = document.createElement('button'); nb.type = 'button'; nb.hidden = true; nb.setAttribute('data-newkid', kid() ? '1' : 'baby'); document.body.appendChild(nb); if (!kid()) { nb.remove(); return; } nb.click(); setTimeout(function () { nb.remove(); }, 0); }, 400);   /* 「누구를 돌보시나요? › 아이」 = 새 기록장 고르기(2026-11-29 — 기록장이 없으면 첫 화면이 바로 고르기) */
    if (!kid()) return;
    if (roKid()) return toast('보기 전용 기록장입니다. 기록은 이 기록장을 만든 분이 남길 수 있습니다');
    setTimeout(function () { if (a === 'feed') quick('feed'); else if (a === 'clinic') form(kid().kind === 'preg' || kid().kind === 'pregdad' ? 'visit' : 'clinic'); else form(a); }, 300);   /* clinic: 「오늘」 가족 건강 수첩 「+ 일정 추가」(2026-11-28) */
  }
})();
