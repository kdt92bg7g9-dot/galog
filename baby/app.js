/* 육아(돌봄 안의 두 번째 갈래) — 2026-11-20 대표 지시 「돌봄을 누르면 반려동물이랑 육아를 고를 수 있게」 「엄마들이 가장 필요한 기능」 「예비 엄마도」
   · 기록은 이 기기(IndexedDB)에만 저장합니다 — 서버로 보내지 않습니다(대표 결정 「기기에만 저장으로 먼저」). 처리방침 개정 · 별도 동의 뒤에 함께 쓰기 · 동기화를 켭니다.
   · 아기: 수유(모유 좌/우 타이머 · 분유 · 유축 · 이유식) · 기저귀 · 수면 · 체온 · 투약 · 병원 · 접종 · 성장(키 · 몸무게 · 머리둘레) · 일기(사진)
   · 예비 엄마: 임신 주차 · 몸 상태(체중 · 혈압 · 증상 · 기분) · 태동 세기 · 진료 기록 · 출산 준비 계획(장부 계획서로 만듦)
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
  function iput(v) { return idb().then(function (d) { return new Promise(function (ok, no) { var tx = d.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, KEY); tx.oncomplete = function () { ok(); }; tx.onerror = function () { no(tx.error); }; }); }); }
  var D = { kids: [], cur: '', ev: [] };   /* kids: {id,name,kind:'baby'|'preg',birth,due,sex,photo}  ev: {id,kid,t,type,...} */
  var saving = null;
  function save() { clearTimeout(saving); saving = setTimeout(function () { iput(D).catch(function () { toast('이 기기에 저장하지 못했습니다. 저장 공간을 확인해 주시길 바랍니다'); }); }, 120); }
  function kid() { return D.kids.filter(function (x) { return x.id === D.cur; })[0] || D.kids[0] || null; }
  function evs(type) { var k = kid(); return D.ev.filter(function (e) { return k && e.kid === k.id && (!type || e.type === type); }).sort(function (a, b) { return b.t - a.t; }); }
  function addEv(e) { e.id = uid0(); e.kid = kid().id; D.ev.push(e); save(); return e; }

  /* ---------- 상태 ---------- */
  var S = { tab: 'today', edit: null, tick: null };
  var TYPES = {
    breast: ['모유', '모'], bottle: ['분유', '분'], pump: ['유축', '유'], solid: ['이유식', '이'], diaper: ['기저귀', '기'], sleep: ['수면', '잠'],
    temp: ['체온', '열'], med: ['투약', '약'], clinic: ['병원', '병'], vax: ['예방접종', '접'], grow: ['성장', '키'], diary: ['일기', '일'],
    body: ['몸 상태', '몸'], kick: ['태동', '태'], visit: ['진료', '진']
  };
  function ageText(k) {
    if (!k) return '';
    if (k.kind === 'preg') { if (!k.due) return '출산 예정일을 정해 주시길 바랍니다'; var left = dayDiff(TODAY, k.due), g = 280 - left; if (g < 0) return '출산 예정일까지 ' + left + '일'; return '임신 ' + Math.floor(g / 7) + '주 ' + (g % 7) + '일 · 출산 예정일까지 ' + (left >= 0 ? left + '일' : (-left) + '일 지남'); }
    if (!k.birth) return '';
    var dd = dayDiff(k.birth, TODAY) + 1, b = new Date(k.birth + 'T12:00:00'), n = new Date(TODAY + 'T12:00:00');
    var mo = (n.getFullYear() - b.getFullYear()) * 12 + n.getMonth() - b.getMonth(); if (n.getDate() < b.getDate()) mo--;
    var md = dayDiff(addMonths(k.birth, mo), TODAY);
    return 'D+' + dd + ' · ' + mo + '개월 ' + md + '일';
  }

  /* ---------- 화면 ---------- */
  function kidbar() {
    var b = $('kidbar');
    b.innerHTML = '<div class="spmode" role="group" aria-label="누구의 기록인지">' + D.kids.map(function (x) { return '<button type="button" data-kid="' + esc(x.id) + '"' + (kid() && x.id === kid().id ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + '><i></i>' + esc(x.name) + '</button>'; }).join('') + '<button type="button" data-newkid="1" aria-label="아기 · 예비 엄마 더하기" style="flex:0 0 52px">+</button></div>';
  }
  function render() {
    clearInterval(S.tick); S.tick = null;
    kidbar();
    var k = kid(), v = $('view');
    $('tabs').hidden = !k;
    if (!k) { v.innerHTML = vStart(); return; }
    [].forEach.call(document.querySelectorAll('#tabs button'), function (b) { b.classList.toggle('on', b.getAttribute('data-tab') === S.tab); });
    var labels = k.kind === 'preg' ? { today: '오늘', log: '기록', health: '진료', grow: '몸 변화' } : { today: '오늘', log: '기록', health: '건강', grow: '성장' };
    [].forEach.call(document.querySelectorAll('#tabs button'), function (b) { b.textContent = labels[b.getAttribute('data-tab')]; });
    v.innerHTML = S.tab === 'log' ? vLog() : S.tab === 'health' ? (k.kind === 'preg' ? vVisit() : vHealth()) : S.tab === 'grow' ? (k.kind === 'preg' ? vBody() : vGrow()) : (k.kind === 'preg' ? vPregToday() : vToday());
    if (v.querySelector('[data-live]')) S.tick = setInterval(live, 1000);
    live();
  }
  function live() {
    [].forEach.call(document.querySelectorAll('[data-live]'), function (el) { var t = +el.getAttribute('data-live'); el.textContent = el.hasAttribute('data-clock') ? clock(Date.now() - t) : ago(t); });
    [].forEach.call(document.querySelectorAll('[data-next]'), function (el) { var t = +el.getAttribute('data-next'), r = t - Date.now(); el.textContent = r <= 0 ? '정한 간격이 지났습니다' : '정한 간격까지 ' + dur(r); });
  }
  function vStart() {
    return '<div class="card" style="gap:12px"><b style="font-size:20px">누구의 기록을 시작할까요?</b><span class="sub">아기의 하루와 예비 엄마의 몸 변화를 기록합니다. 기록은 이 기기에만 저장됩니다.</span>'
      + '<button type="button" class="opt" data-newkid="baby"><i class="dot" style="background:var(--sp)"></i><span style="flex:1;display:flex;flex-direction:column"><b style="font-size:16.5px">아기</b><span class="sub">수유 · 기저귀 · 수면 · 체온 · 성장 · 일기</span></span></button>'
      + '<button type="button" class="opt" data-newkid="preg"><i class="dot" style="background:var(--u-acc)"></i><span style="flex:1;display:flex;flex-direction:column"><b style="font-size:16.5px">예비 엄마</b><span class="sub">임신 주차 · 몸 상태 · 태동 · 진료 · 출산 준비 계획</span></span></button></div>';
  }
  function hero(k) {
    var f = k.photo ? '<img src="' + esc(k.photo) + '" alt="">' : esc(((k.name || '').replace(/\(예시\)\s*/g, '').replace(/[^0-9A-Za-z가-힣]/g, '') || '?').slice(0, 1));
    return '<div class="card"><div class="bb-hero"><span class="bb-face">' + f + '</span><span style="flex:1;min-width:0;display:flex;flex-direction:column"><b style="font-size:19px">' + esc(k.name) + '</b><span class="bb-age">' + esc(ageText(k)) + '</span></span><button type="button" class="lnk" data-editkid="1">수정</button></div></div>';
  }
  var ICON = {
    breast: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2"/></svg>',
    bottle: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 3h6M10 3v3l-2 3v11a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2V9l-2-3V3M8 13h8"/></svg>',
    diaper: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 7h18v3a9 9 0 0 1-18 0z"/></svg>',
    sleep: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M20 14A8 8 0 1 1 10 4a6 6 0 0 0 10 10z"/></svg>',
    temp: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M14 14V5a2 2 0 0 0-4 0v9a4 4 0 1 0 4 0z"/></svg>',
    med: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="9" width="18" height="6" rx="3" transform="rotate(-45 12 12)"/><path d="M9 9l6 6"/></svg>',
    more: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    body: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8z"/></svg>',
    kick: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>',
    visit: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8v8M8 12h8"/></svg>'
  };
  function running(type) { return evs(type).filter(function (e) { return e.run; })[0] || null; }
  function vToday() {
    var k = kid(), feed = D.ev.filter(function (e) { return e.kid === k.id && /^(breast|bottle|solid|pump)$/.test(e.type) && !e.run; }).sort(function (a, b) { return b.t - a.t; })[0];
    var dp = evs('diaper')[0], sl = evs('sleep').filter(function (e) { return !e.run; })[0], br = running('breast'), sr = running('sleep');
    var td = D.ev.filter(function (e) { return e.kid === k.id && dk(new Date(e.t)) === TODAY; });
    var feeds = td.filter(function (e) { return /^(breast|bottle|solid)$/.test(e.type) && !e.run; }).length, ml = td.filter(function (e) { return e.type === 'bottle' || e.type === 'pump'; }).reduce(function (a, e) { return a + (+e.ml || 0); }, 0);
    var dpc = td.filter(function (e) { return e.type === 'diaper'; }).length, slm = td.filter(function (e) { return e.type === 'sleep' && !e.run; }).reduce(function (a, e) { return a + ((e.end || e.t) - e.t); }, 0);
    var last = function (lab, e, extra) { return '<div><span>' + lab + '</span><b>' + (e ? '<span data-live="' + (e.end || e.t) + '"></span>' : '-') + '</b><span>' + (e ? esc(extra(e)) : '아직 없음') + '</span></div>'; };
    return hero(k)
      + '<div class="bb-last">' + last('마지막 수유', feed, feedText) + last('마지막 기저귀', dp, function (e) { return diaperText(e); }) + (sr ? '<div style="border-color:var(--sp)"><span>자는 중</span><b data-live="' + sr.t + '" data-clock="1"></b><span>' + tm(sr.t) + '부터</span></div>' : last('마지막 잠 깸', sl, function (e) { return dur((e.end || e.t) - e.t) + ' 잠'; })) + '</div>'
      + '<div class="bb-big">'
      + '<button type="button" data-q="breast"' + (br ? ' class="run"' : '') + '><i>' + ICON.breast + '</i>' + (br ? '<span data-live="' + br.t + '" data-clock="1"></span><small>' + (br.side === 'L' ? '왼쪽' : br.side === 'R' ? '오른쪽' : '') + ' 수유 중</small>' : '모유') + '</button>'
      + '<button type="button" data-q="bottle"><i>' + ICON.bottle + '</i>분유 · 유축</button>'
      + '<button type="button" data-q="diaper"><i>' + ICON.diaper + '</i>기저귀</button>'
      + '<button type="button" data-q="sleep"' + (sr ? ' class="run"' : '') + '><i>' + ICON.sleep + '</i>' + (sr ? '깼어요' : '잠들었어요') + '</button>'
      + '<button type="button" data-q="temp"><i>' + ICON.temp + '</i>체온</button>'
      + '<button type="button" data-q="more"><i>' + ICON.more + '</i>더 보기<small>투약 · 이유식 · 일기</small></button></div>'
      + '<div class="card"><b style="font-size:15px">오늘</b><div class="bb-tot"><div><b>' + feeds + '</b><span>수유</span></div><div><b>' + ml + '</b><span>분유 · 유축 ml</span></div><div><b>' + dpc + '</b><span>기저귀</span></div><div><b>' + (slm ? dur(slm) : '0') + '</b><span>잠</span></div></div></div>'
      + medCard(k) + timeline(td, '오늘 기록');
  }
  function vPregToday() {
    var k = kid(), td = D.ev.filter(function (e) { return e.kid === k.id && dk(new Date(e.t)) === TODAY; }), kr = running('kick');
    var lastBody = evs('body')[0];
    return hero(k)
      + '<div class="bb-big">'
      + '<button type="button" data-q="body"><i>' + ICON.body + '</i>몸 상태</button>'
      + '<button type="button" data-q="kick"' + (kr ? ' class="run"' : '') + '><i>' + ICON.kick + '</i>' + (kr ? '<span>' + (kr.n || 0) + '번</span><small>누를 때마다 한 번</small>' : '태동 세기') + '</button>'
      + '<button type="button" data-q="visit"><i>' + ICON.visit + '</i>진료</button></div>'
      + (kr ? '<div class="card" style="gap:8px"><div class="row"><b>태동 세는 중</b><span class="sub"><span data-live="' + kr.t + '" data-clock="1"></span></span></div><button type="button" class="btn sp" data-kickend="1">끝내기 · ' + (kr.n || 0) + '번 저장</button></div>' : '')
      + (lastBody ? '<div class="card"><div class="row"><b style="font-size:15px">최근 몸 상태</b><span class="sub">' + esc(dl(dk(new Date(lastBody.t)))) + '</span></div><span class="sub">' + esc(bodyText(lastBody)) + '</span></div>' : '')
      + planCard(k)
      + '<div class="card"><span class="bb-note">임신 주차는 출산 예정일로 계산한 참고 값입니다. 평소와 다른 증상이 있으면 다니는 병원에 바로 문의하시길 바랍니다.</span><button type="button" class="btn ghost" data-born="1">아기가 태어났어요</button></div>'
      + timeline(td, '오늘 기록');
  }
  function planCard(k) {
    var u = '/semteo/?tpl=birth' + (k.due ? '&due=' + encodeURIComponent(k.due) : '');
    return '<div class="card" style="gap:8px"><b style="font-size:15px">출산 준비 계획</b><span class="sub">장부의 「계획」에 출산 준비 할 일(출산 가방 · 카시트 · 아기 용품 · 출생신고 등)을 출산 예정일에 맞춰 넣어 드립니다. 준비물 지출도 그 계획에 함께 모입니다.</span><a class="btn sp" href="' + u + '" style="text-decoration:none">장부에서 출산 준비 계획 만들기</a></div>';
  }
  function feedText(e) { if (e.type === 'breast' && e.run) return '모유 수유 중'; if (e.type === 'breast') return '모유 ' + (e.side === 'L' ? '왼쪽 ' : e.side === 'R' ? '오른쪽 ' : '') + dur((e.end || e.t) - e.t); if (e.type === 'bottle') return '분유 ' + (e.ml || 0) + 'ml'; if (e.type === 'pump') return '유축 ' + (e.ml || 0) + 'ml'; if (e.type === 'solid') return '이유식' + (e.food ? ' · ' + e.food : '') + (e.g ? ' ' + e.g + 'g' : ''); return ''; }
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
      case 'body': return bodyText(e);
      case 'kick': return e.run ? '세는 중' : (e.n || 0) + '번 · ' + dur((e.end || e.t) - e.t);
      case 'visit': return (e.memo || '진료') + (e.next ? ' · 다음 ' + dl(e.next) : '');
    }
    return '';
  }
  function row(e) { return '<button type="button" class="bb-row" data-ev="' + esc(e.id) + '"><span class="ic" aria-hidden="true">' + TYPES[e.type][1] + '</span><span class="t"><b>' + TYPES[e.type][0] + '</b><span>' + esc(evText(e)) + '</span></span><span class="tm">' + tm(e.t) + '</span></button>'; }
  function timeline(list, title) { list = list.slice().sort(function (a, b) { return b.t - a.t; }); return '<div class="card" style="gap:2px"><b style="font-size:15px">' + title + '</b>' + (list.length ? list.map(row).join('') : '<span class="sub">아직 기록이 없습니다. 위 단추를 누르면 바로 남습니다.</span>') + '</div>'; }
  function medCard(k) {
    var m = evs('med').filter(function (e) { return e.every > 0 && Date.now() - e.t < e.every * 3600000 * 3; }).slice(0, 2); if (!m.length) return '';
    return '<div class="card" style="gap:6px"><b style="font-size:15px">투약</b>' + m.map(function (e) { return '<div class="row"><span>' + esc(e.name || '약') + ' · ' + tm(e.t) + '</span><span class="sub" data-next="' + (e.t + e.every * 3600000) + '"></span></div>'; }).join('') + '<span class="bb-note">간격은 약 상자 · 처방대로 직접 적은 값입니다. 가록은 약의 양이나 간격을 권하지 않습니다.</span></div>';
  }
  function vLog() {
    var k = kid(), all = evs(), by = {};
    all.forEach(function (e) { var d = dk(new Date(e.t)); (by[d] = by[d] || []).push(e); });
    var days = Object.keys(by).sort().reverse().slice(0, 30);
    return (days.length ? days.map(function (d) { return '<div class="card" style="gap:2px"><div class="row"><b style="font-size:15px">' + dl(d) + '</b><span class="sub">' + by[d].length + '건</span></div>' + by[d].map(row).join('') + '</div>'; }).join('') : '<div class="card"><span class="sub">아직 기록이 없습니다.</span></div>')
      + '<span class="bb-note" style="text-align:center">기록을 누르면 수정하거나 삭제할 수 있습니다. 최근 30일까지 보입니다.</span>' + (k ? '' : '');
  }
  /* 영유아 건강검진(국민건강보험공단 기준 1~8차 월령) — 생일로 기간을 계산해 보여 줍니다 */
  var CHECK = [['1차', 0, 14, 0, 35], ['2차', 4, 0, 6, 0], ['3차', 9, 0, 12, 0], ['4차', 18, 0, 24, 0], ['5차', 30, 0, 36, 0], ['6차', 42, 0, 48, 0], ['7차', 54, 0, 60, 0], ['8차', 66, 0, 71, 0]];
  function vHealth() {
    var k = kid(), rows = '';
    if (k.birth) rows = CHECK.map(function (c) { var s = c[1] ? addMonths(k.birth, c[1]) : addDays(k.birth, c[2]), e = c[3] ? addDays(addMonths(k.birth, c[3] + 1), -1) : addDays(k.birth, c[4]);
      var st = TODAY > e ? ['지남', ''] : TODAY >= s ? ['지금 받을 때', 'now'] : ['예정', ''];
      return '<div class="r"><span>' + c[0] + ' · ' + dl(s) + ' ~ ' + dl(e) + '</span><span class="bb-tag ' + st[1] + '">' + st[0] + '</span></div>'; }).join('');
    var vx = evs('vax'), nx = vx.filter(function (e) { return e.next && e.next >= TODAY; }).sort(function (a, b) { return a.next < b.next ? -1 : 1; })[0];
    return '<div class="bb-big"><button type="button" data-q="temp"><i>' + ICON.temp + '</i>체온</button><button type="button" data-q="med"><i>' + ICON.med + '</i>투약</button><button type="button" data-q="clinic"><i>' + ICON.visit + '</i>병원</button></div>'
      + medCard(k)
      + '<div class="card" style="gap:8px"><div class="row"><b style="font-size:15px">예방접종</b><button type="button" class="lnk" data-q="vax">+ 접종 기록</button></div>'
      + (nx ? '<span class="sub">다음 접종 예정: <b>' + esc(nx.next ? dl(nx.next) : '') + '</b>' + (nx.nextName ? ' · ' + esc(nx.nextName) : '') + '</span>' : '<span class="sub">접종한 날과 다음 접종 예정일을 적어 두면 여기서 알려 드립니다.</span>')
      + vx.slice(0, 6).map(row).join('')
      + '<span class="bb-note">접종 일정은 아기마다 다를 수 있습니다. 정확한 일정과 지난 기록은 질병관리청 예방접종도우미(nip.kdca.go.kr)와 접종한 병원에서 확인하시길 바랍니다.</span></div>'
      + '<div class="card" style="gap:4px"><b style="font-size:15px">영유아 건강검진</b>' + (k.birth ? '<div class="bb-chk">' + rows + '</div><span class="bb-note">국민건강보험공단 안내의 차수별 월령으로 계산한 참고 기간입니다. 정확한 기간은 공단 안내를 따르시길 바랍니다.</span>' : '<span class="sub">태어난 날을 넣으면 검진 기간을 계산해 드립니다.</span>') + '</div>'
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
  function vGrow() {
    var g = evs('grow'), dia = evs('diary');
    return '<div class="card" style="gap:8px"><div class="row"><b style="font-size:15px">성장</b><button type="button" class="lnk" data-q="grow">+ 키 · 몸무게</button></div>'
      + '<span class="sub" style="font-weight:700">몸무게</span>' + chart(g, 'kg', 'kg') + '<span class="sub" style="font-weight:700">키</span>' + chart(g, 'cm', 'cm') + '<span class="sub" style="font-weight:700">머리둘레</span>' + chart(g, 'head', 'cm')
      + '<span class="bb-note">성장 속도는 아기마다 다릅니다. 걱정되는 점은 영유아 건강검진이나 다니는 병원에서 상담하시길 바랍니다.</span></div>'
      + '<div class="card" style="gap:10px"><div class="row"><b style="font-size:15px">성장 일기 · 첫 순간</b><button type="button" class="lnk" data-q="diary">+ 일기</button></div>'
      + (dia.length ? dia.slice(0, 20).map(function (e) { return '<button type="button" class="bb-diary card link" data-ev="' + esc(e.id) + '" style="border:0;padding:0;background:none">' + (e.photo ? '<img class="bb-photo" src="' + esc(e.photo) + '" alt="">' : '') + '<span class="row"><b style="font-size:15.5px">' + esc(e.title || '일기') + '</b><span class="sub">' + esc(dl(dk(new Date(e.t)))) + (kid().birth ? ' · D+' + (dayDiff(kid().birth, dk(new Date(e.t))) + 1) : '') + '</span></span>' + (e.memo ? '<span class="sub" style="text-align:left">' + esc(e.memo) + '</span>' : '') + '</button>'; }).join('') : '<span class="sub">첫 미소 · 첫 뒤집기 · 첫 걸음 같은 순간을 사진과 한 줄로 남겨 보시길 바랍니다.</span>')
      + '</div>';
  }
  function vBody() {
    var b = evs('body');
    return '<div class="card" style="gap:8px"><div class="row"><b style="font-size:15px">몸무게</b><button type="button" class="lnk" data-q="body">+ 몸 상태</button></div>' + chart(b, 'kg', 'kg') + '</div>'
      + '<div class="card" style="gap:8px"><b style="font-size:15px">혈압(수축기)</b>' + chart(b, 'bp1', '') + '<span class="bb-note">집에서 잰 값의 기록입니다. 진료 때 보여 주시면 도움이 될 수 있습니다.</span></div>'
      + timeline(b.slice(0, 20), '몸 상태 기록')
      + '<div class="card" style="gap:8px"><div class="row"><b style="font-size:15px">일기</b><button type="button" class="lnk" data-q="diary">+ 일기</button></div><span class="sub">초음파 사진 · 처음 느낀 태동 같은 순간을 남겨 보시길 바랍니다.</span>' + evs('diary').slice(0, 10).map(row).join('') + '</div>';
  }
  function vVisit() {
    var v = evs('visit'), nx = v.filter(function (e) { return e.next && e.next >= TODAY; }).sort(function (a, b) { return a.next < b.next ? -1 : 1; })[0];
    return '<div class="card" style="gap:8px"><div class="row"><b style="font-size:15px">진료</b><button type="button" class="lnk" data-q="visit">+ 진료 기록</button></div>'
      + (nx ? '<span class="sub">다음 진료: <b>' + esc(dl(nx.next)) + '</b> · ' + dayDiff(TODAY, nx.next) + '일 남음</span>' : '<span class="sub">진료 내용과 다음 진료일을 적어 두면 여기서 알려 드립니다.</span>')
      + v.slice(0, 20).map(row).join('') + '</div>'
      + timeline(evs('kick').slice(0, 10), '태동 기록') + planCard(kid());
  }

  /* ---------- 창(시트) ---------- */
  var XB = '<button type="button" class="x" data-close="1" aria-label="닫기"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>';
  function openSheet(title, body) { $('sheet').innerHTML = '<div class="sh-h"><b>' + title + '</b>' + XB + '</div>' + body; $('sheetWrap').hidden = false; $('sheet').scrollTop = 0; }
  function closeSheet() { $('sheetWrap').hidden = true; S.edit = null; }
  var F = function (id, label, input) { return '<div class="fld"><label for="' + id + '">' + label + '</label>' + input + '</div>'; };
  function nowIn(t) { var d = t ? new Date(t) : new Date(); return '<div class="grid2">' + F('fD', '날짜', '<input id="fD" type="date" value="' + dk(d) + '">') + F('fT', '시각', '<input id="fT" type="time" value="' + tm(d) + '">') + '</div>'; }
  function whenOf() { var d = $('fD') && $('fD').value, t = $('fT') && $('fT').value; if (!d) return Date.now(); var x = new Date(d + 'T' + (t || '12:00') + ':00'); return isNaN(x) ? Date.now() : x.getTime(); }
  function seg(name, opts, cur) { return '<div class="bb-seg" data-seg="' + name + '">' + opts.map(function (o) { return '<button type="button" data-v="' + o[0] + '"' + (o[0] === cur ? ' class="on"' : '') + '>' + o[1] + '</button>'; }).join('') + '</div>'; }
  function segv(name) { var b = document.querySelector('[data-seg="' + name + '"] .on'); return b ? b.getAttribute('data-v') : ''; }
  function multi(name, opts, cur) { cur = cur || []; return '<div class="bb-seg" data-multi="' + name + '">' + opts.map(function (o) { return '<button type="button" data-v="' + esc(o) + '"' + (cur.indexOf(o) >= 0 ? ' class="on"' : '') + '>' + esc(o) + '</button>'; }).join('') + '</div>'; }
  function multiv(name) { return [].map.call(document.querySelectorAll('[data-multi="' + name + '"] .on'), function (b) { return b.getAttribute('data-v'); }); }
  var DEL = function (e) { return e ? '<button type="button" class="bb-del" data-del="1">이 기록 삭제</button>' : ''; };
  var SYM = ['입덧 · 메스꺼움', '두통', '부종', '허리 통증', '변비', '속쓰림', '잠 못 듦', '피로', '배 뭉침', '다리 저림'];
  function form(type, e) {
    S.edit = { type: type, id: e ? e.id : null };
    var t = e ? e.t : null, h = '';
    if (type === 'breast') h = (e ? '' : '<span class="sub">왼쪽 · 오른쪽을 고르면 타이머가 시작됩니다. 끝나면 「오늘」에서 다시 누르시길 바랍니다.</span>') + seg('side', [['L', '왼쪽'], ['R', '오른쪽'], ['B', '양쪽']], e ? e.side : 'L') + (e ? nowIn(t) + F('fMin', '몇 분', '<input id="fMin" type="number" inputmode="numeric" value="' + Math.round(((e.end || e.t) - e.t) / 60000) + '">') : '');
    else if (type === 'bottle') h = seg('bk', [['bottle', '분유'], ['pump', '유축'], ['solid', '이유식']], e ? e.type : 'bottle') + F('fMl', '양 (ml 또는 g)', '<input id="fMl" type="number" inputmode="numeric" placeholder="예: 120" value="' + esc(e ? (e.ml || e.g || '') : '') + '">') + F('fFood', '이유식 재료 (선택)', '<input id="fFood" type="text" maxlength="40" placeholder="예: 쌀 · 애호박" value="' + esc(e && e.food || '') + '">') + nowIn(t);
    else if (type === 'diaper') h = seg('dk', [['pee', '소변'], ['poo', '대변'], ['both', '둘 다']], e ? e.kindD : 'pee') + F('fMemo', '특이사항 (선택)', '<input id="fMemo" type="text" maxlength="60" placeholder="예: 색이 평소와 다름" value="' + esc(e && e.memo || '') + '">') + nowIn(t);
    else if (type === 'sleep') h = nowIn(t) + F('fMin', '몇 분 잤나요', '<input id="fMin" type="number" inputmode="numeric" value="' + (e ? Math.round(((e.end || e.t) - e.t) / 60000) : '') + '">');
    else if (type === 'temp') h = F('fC', '체온 (℃)', '<input id="fC" type="number" step="0.1" inputmode="decimal" placeholder="예: 37.5" value="' + esc(e ? e.c : '') + '">') + F('fMemo', '메모 (선택)', '<input id="fMemo" type="text" maxlength="60" placeholder="예: 겨드랑이로 잼" value="' + esc(e && e.memo || '') + '">') + nowIn(t) + '<span class="bb-note">열이 나거나 평소와 다르면 다니는 병원에 문의하시길 바랍니다.</span>';
    else if (type === 'med') h = F('fName', '약 이름', '<input id="fName" type="text" maxlength="40" placeholder="예: 처방받은 해열제" value="' + esc(e && e.name || '') + '">') + F('fAmt', '먹인 양 (처방 · 약 상자대로)', '<input id="fAmt" type="text" maxlength="30" placeholder="예: 3ml" value="' + esc(e && e.amount || '') + '">') + F('fEvery', '다음까지 간격 (시간, 선택)', '<input id="fEvery" type="number" step="0.5" inputmode="decimal" placeholder="약 상자 · 처방에 적힌 간격" value="' + esc(e && e.every || '') + '">') + nowIn(t) + '<span class="bb-note">가록은 약의 양이나 간격을 권하지 않습니다. 적어 주신 간격만 세어 드립니다.</span>';
    else if (type === 'clinic') h = F('fWhere', '어디', '<input id="fWhere" type="text" maxlength="40" placeholder="예: ○○소아과" value="' + esc(e && e.where || '') + '">') + F('fMemo', '진료 내용', '<input id="fMemo" type="text" maxlength="120" placeholder="예: 감기 · 약 처방" value="' + esc(e && e.memo || '') + '">') + nowIn(t);
    else if (type === 'vax') h = F('fName', '접종 이름', '<input id="fName" type="text" maxlength="40" placeholder="예: B형간염 2차" value="' + esc(e && e.name || '') + '">') + nowIn(t) + '<div class="grid2">' + F('fNext', '다음 접종 예정일 (선택)', '<input id="fNext" type="date" value="' + esc(e && e.next || '') + '">') + F('fNextName', '다음 접종 (선택)', '<input id="fNextName" type="text" maxlength="40" value="' + esc(e && e.nextName || '') + '">') + '</div>';
    else if (type === 'grow') h = '<div class="grid2">' + F('fCm', '키 (cm)', '<input id="fCm" type="number" step="0.1" inputmode="decimal" value="' + esc(e && e.cm || '') + '">') + F('fKg', '몸무게 (kg)', '<input id="fKg" type="number" step="0.01" inputmode="decimal" value="' + esc(e && e.kg || '') + '">') + '</div>' + F('fHead', '머리둘레 (cm, 선택)', '<input id="fHead" type="number" step="0.1" inputmode="decimal" value="' + esc(e && e.head || '') + '">') + nowIn(t);
    else if (type === 'diary') h = '<div class="chips" data-ttl>' + (kid().kind === 'preg' ? ['첫 초음파', '처음 느낀 태동', '성별을 알게 된 날', '오늘의 배'] : ['첫 미소', '첫 뒤집기', '첫 이유식', '첫 이', '첫 걸음', '첫 말']).map(function (x) { return '<button type="button">' + x + '</button>'; }).join('') + '</div>'
      + F('fTitle', '제목', '<input id="fTitle" type="text" maxlength="40" value="' + esc(e && e.title || '') + '">') + F('fMemo', '한 줄', '<textarea id="fMemo" maxlength="400">' + esc(e && e.memo || '') + '</textarea>') + F('fPhoto', '사진 (선택)', '<input id="fPhoto" type="file" accept="image/*">') + (e && e.photo ? '<img class="bb-photo" src="' + esc(e.photo) + '" alt="">' : '') + nowIn(t);
    else if (type === 'body') h = '<div class="grid2">' + F('fKg', '몸무게 (kg)', '<input id="fKg" type="number" step="0.1" inputmode="decimal" value="' + esc(e && e.kg || '') + '">') + F('fBp', '혈압 (선택)', '<input id="fBp" type="text" inputmode="numeric" placeholder="예: 115/75" value="' + esc(e && e.bp1 ? e.bp1 + '/' + e.bp2 : '') + '">') + '</div>'
      + '<div class="fld"><span style="font-size:14.5px;font-weight:700">오늘 몸 상태 (여러 개)</span>' + multi('sym', SYM, e && e.sym) + '</div>'
      + '<div class="fld"><span style="font-size:14.5px;font-weight:700">기분</span>' + seg('mood', [['좋음', '좋음'], ['보통', '보통'], ['힘듦', '힘듦']], e ? e.mood : '') + '</div>'
      + F('fMemo', '메모 (선택)', '<input id="fMemo" type="text" maxlength="120" value="' + esc(e && e.memo || '') + '">') + nowIn(t) + '<span class="bb-note">기록용 참고 값입니다. 평소와 다른 증상이 있으면 다니는 병원에 바로 문의하시길 바랍니다.</span>';
    else if (type === 'visit') h = F('fMemo', '진료 내용', '<input id="fMemo" type="text" maxlength="120" placeholder="예: 정기 검진 · 초음파" value="' + esc(e && e.memo || '') + '">') + nowIn(t) + F('fNext', '다음 진료일 (선택)', '<input id="fNext" type="date" value="' + esc(e && e.next || '') + '">');
    else if (type === 'kick') h = F('fN', '횟수', '<input id="fN" type="number" inputmode="numeric" value="' + esc(e ? e.n || 0 : '') + '">') + nowIn(t);
    openSheet((e ? '수정 · ' : '') + TYPES[type][0], h + '<button type="button" class="btn sp" data-save="1">' + (type === 'breast' && !e ? '시작' : '저장') + '</button>' + DEL(e));
  }
  function compress(file) {
    return new Promise(function (ok) { var r = new FileReader(); r.onload = function () { var im = new Image(); im.onload = function () { var s = Math.min(1, 900 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', .72)); }; im.onerror = function () { ok(''); }; im.src = r.result; }; r.onerror = function () { ok(''); }; r.readAsDataURL(file); });
  }
  async function doSave() {
    var ed = S.edit; if (!ed) return; var type = ed.type, e = ed.id ? D.ev.filter(function (x) { return x.id === ed.id; })[0] : null, isNew = !e; if (!e) e = { type: type };
    var t = whenOf(), v = function (id) { var el = $(id); return el ? String(el.value || '').trim() : ''; };
    if (type === 'breast') { e.side = segv('side') || 'L'; if (isNew) { e.t = Date.now(); e.run = true; } else { e.t = t; var mn = num(v('fMin')); e.end = e.t + Math.max(0, mn || 0) * 60000; } }
    else if (type === 'bottle') { var bk = segv('bk') || 'bottle'; e.type = bk; var q = num(v('fMl')); if (bk === 'solid') { e.g = q; e.ml = null; } else { e.ml = q; e.g = null; } e.food = v('fFood'); e.t = t; if (bk !== 'solid' && !(q > 0)) return toast('양을 적어 주시길 바랍니다'); }
    else if (type === 'diaper') { e.kindD = segv('dk') || 'pee'; e.memo = v('fMemo'); e.t = t; }
    else if (type === 'sleep') { var sm = num(v('fMin')); e.t = t; e.end = t + Math.max(0, sm || 0) * 60000; e.run = false; }
    else if (type === 'temp') { var c = num(v('fC')); if (!(c > 30 && c < 45)) return toast('체온을 다시 확인해 주시길 바랍니다'); e.c = c; e.memo = v('fMemo'); e.t = t; }
    else if (type === 'med') { e.name = v('fName'); if (!e.name) return toast('약 이름을 적어 주시길 바랍니다'); e.amount = v('fAmt'); var ev2 = num(v('fEvery')); e.every = ev2 > 0 && ev2 <= 48 ? ev2 : null; e.t = t; }
    else if (type === 'clinic') { e.where = v('fWhere'); e.memo = v('fMemo'); e.t = t; }
    else if (type === 'vax') { e.name = v('fName'); if (!e.name) return toast('접종 이름을 적어 주시길 바랍니다'); e.next = v('fNext') || null; e.nextName = v('fNextName'); e.t = t; }
    else if (type === 'grow') { e.cm = num(v('fCm')); e.kg = num(v('fKg')); e.head = num(v('fHead')); if (e.cm == null && e.kg == null && e.head == null) return toast('하나 이상 적어 주시길 바랍니다'); e.t = t; }
    else if (type === 'diary') { e.title = v('fTitle'); e.memo = v('fMemo'); e.t = t; var f = $('fPhoto') && $('fPhoto').files && $('fPhoto').files[0]; if (f) e.photo = await compress(f); if (!e.title && !e.memo && !e.photo) return toast('제목이나 한 줄을 적어 주시길 바랍니다'); }
    else if (type === 'body') { e.kg = num(v('fKg')); var bp = /^(\d{2,3})\s*\/\s*(\d{2,3})$/.exec(v('fBp')); e.bp1 = bp ? +bp[1] : null; e.bp2 = bp ? +bp[2] : null; e.sym = multiv('sym'); e.mood = segv('mood'); e.memo = v('fMemo'); e.t = t; }
    else if (type === 'visit') { e.memo = v('fMemo') || '진료'; e.next = v('fNext') || null; e.t = t; }
    else if (type === 'kick') { e.n = Math.max(0, Math.round(num(v('fN')) || 0)); e.t = t; if (e.end && e.end < e.t) e.end = e.t; }
    if (isNew) addEv(e); else save();
    closeSheet(); render(); toast(isNew ? (type === 'breast' ? '수유 타이머를 시작했습니다' : '기록했습니다') : '수정했습니다');
  }
  function quick(q) {
    var k = kid(); if (!k) return;
    if (q === 'breast') { var r = running('breast'); if (r) { r.end = Date.now(); r.run = false; save(); render(); return toast('모유 ' + dur(r.end - r.t) + ' 기록했습니다'); } return form('breast'); }
    if (q === 'sleep') { var s = running('sleep'); if (s) { s.end = Date.now(); s.run = false; save(); render(); return toast(dur(s.end - s.t) + ' 잤습니다'); } addEv({ type: 'sleep', t: Date.now(), run: true }); render(); return toast('잠든 시각을 기록했습니다. 깨면 다시 누르시길 바랍니다'); }
    if (q === 'kick') { var kr = running('kick'); if (kr) { kr.n = (kr.n || 0) + 1; save(); render(); return; } addEv({ type: 'kick', t: Date.now(), run: true, n: 0 }); render(); return toast('태동이 느껴질 때마다 「태동 세기」를 누르시길 바랍니다'); }
    if (q === 'more') return openSheet('무엇을 기록할까요?', [['bottle', '이유식 · 유축', '양과 재료'], ['med', '투약', '약 이름 · 먹인 양 · 간격'], ['clinic', '병원', '진료 내용'], ['vax', '예방접종', '접종 · 다음 예정일'], ['grow', '성장', '키 · 몸무게 · 머리둘레'], ['diary', '일기', '사진과 한 줄']].map(function (x) { return '<button type="button" class="opt" data-q="' + x[0] + '"><i class="dot" style="background:var(--sp)"></i><span style="flex:1;display:flex;flex-direction:column"><b style="font-size:16px">' + x[1] + '</b><span class="sub">' + x[2] + '</span></span></button>'; }).join(''));
    form(q);
  }
  function kidForm(kind, k) {
    S.edit = { kid: k ? k.id : null, kind: k ? k.kind : kind };
    kind = S.edit.kind;
    openSheet(k ? '정보 수정' : (kind === 'preg' ? '예비 엄마' : '아기'), F('fName', kind === 'preg' ? '부를 이름 (태명 등)' : '이름 (별명도 됩니다)', '<input id="fName" type="text" maxlength="20" value="' + esc(k ? k.name : '') + '">')
      + (kind === 'preg' ? F('fDue', '출산 예정일', '<input id="fDue" type="date" value="' + esc(k && k.due || '') + '">') : F('fBirth', '태어난 날', '<input id="fBirth" type="date" value="' + esc(k && k.birth || '') + '">'))
      + F('fPhoto', '사진 (선택)', '<input id="fPhoto" type="file" accept="image/*">')
      + '<span class="bb-note">이 정보와 기록은 이 기기에만 저장됩니다. 가록 서버로 보내지 않습니다.</span>'
      + '<button type="button" class="btn sp" data-savekid="1">' + (k ? '저장' : '시작하기') + '</button>' + (k ? '<button type="button" class="bb-del" data-delkid="1">이 기록장 삭제</button>' : ''));
  }
  async function saveKid() {
    var ed = S.edit, name = ($('fName').value || '').trim(); if (!name) return toast('이름을 적어 주시길 바랍니다');
    var k = ed.kid ? D.kids.filter(function (x) { return x.id === ed.kid; })[0] : { id: uid0(), kind: ed.kind };
    k.name = name.slice(0, 20); if (ed.kind === 'preg') k.due = $('fDue').value || ''; else k.birth = $('fBirth').value || '';
    var f = $('fPhoto').files && $('fPhoto').files[0]; if (f) k.photo = await compress(f);
    if (!ed.kid) D.kids.push(k); D.cur = k.id; save(); closeSheet(); S.tab = 'today'; render(); toast(ed.kid ? '저장했습니다' : '기록장을 만들었습니다');
  }
  function bornForm() {
    S.edit = { born: kid().id };
    openSheet('축하합니다', '<span class="sub">아기 기록장으로 바꿉니다. 지금까지의 몸 상태 · 진료 기록은 그대로 남습니다.</span>' + F('fName', '아기 이름', '<input id="fName" type="text" maxlength="20" value="' + esc(kid().name) + '">') + F('fBirth', '태어난 날', '<input id="fBirth" type="date" value="' + TODAY + '">') + '<button type="button" class="btn sp" data-saveborn="1">아기 기록 시작</button>');
  }

  /* ---------- 내려받기 · 불러오기 · 설정 ---------- */
  function settings() {
    openSheet('설정', '<span class="sub">육아 기록은 이 기기에만 저장됩니다. 휴대폰을 바꾸거나 브라우저 기록을 지우면 사라질 수 있으니, 가끔 파일로 내려받아 보관하시길 바랍니다.</span>'
      + '<button type="button" class="btn sp" data-export="1">파일로 내려받기</button>'
      + F('fImport', '파일에서 불러오기 (이 기기의 기록과 합칩니다)', '<input id="fImport" type="file" accept="application/json,.json">')
      + '<a class="btn ghost" href="/pet/" style="text-decoration:none">반려동물 돌봄으로 가기</a>');
  }
  function doExport() {
    var blob = new Blob([JSON.stringify({ app: 'galog-baby', v: 1, at: new Date().toISOString(), data: D })], { type: 'application/json' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'galog-육아-' + TODAY + '.json'; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500); toast('파일로 내려받았습니다');
  }
  function doImport(file) {
    var r = new FileReader(); r.onload = function () {
      try { var o = JSON.parse(r.result), d = o && o.data; if (!d || !Array.isArray(d.kids) || !Array.isArray(d.ev)) throw 0;
        var ids = {}; D.kids.forEach(function (k) { ids[k.id] = 1; }); d.kids.forEach(function (k) { if (k && k.id && !ids[k.id]) D.kids.push(k); });
        var eids = {}; D.ev.forEach(function (e) { eids[e.id] = 1; }); var n = 0; d.ev.forEach(function (e) { if (e && e.id && !eids[e.id] && TYPES[e.type]) { D.ev.push(e); n++; } });
        if (!D.cur && D.kids[0]) D.cur = D.kids[0].id; save(); closeSheet(); render(); toast(n + '건을 불러왔습니다');
      } catch (e) { toast('가록 육아 기록 파일이 아닙니다'); } };
    r.readAsText(file);
  }

  /* ---------- 서비스 바꾸기 ---------- */
  function sheetSvc() {
    openSheet('어디로 가시겠습니까?', [['/semteo/', '장부', '수입 · 지출 · 일정 기록', 'ㅈㅂ'], ['/pet/', '돌봄 · 반려동물', '건강 · 산책 · 투약 기록', 'ㄷㅂ'], ['', '돌봄 · 육아', '지금 보고 있는 화면', 'ㅇㅇ']].map(function (x) {
      var inner = '<span style="flex:1;display:flex;flex-direction:column"><b style="font-size:16.5px">' + x[1] + '</b><span class="sub">' + x[2] + '</span></span><span class="logo" aria-hidden="true" style="font-size:24px;padding:0;pointer-events:none">' + x[3] + '<i></i></span>';
      return x[0] ? '<a class="opt" href="' + x[0] + '" style="text-decoration:none;color:inherit">' + inner + '</a>' : '<div class="opt on">' + inner + '</div>'; }).join('')
      + '<button type="button" class="btn ghost" data-settings="1">육아 설정 · 내려받기</button>');
  }

  /* ---------- 누르기 ---------- */
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('button,a'); if (!b) { if (ev.target.id === 'sheetWrap') closeSheet(); return; }
    if (b.hasAttribute('data-close')) return closeSheet();
    if (b.id === 'svBtn') return sheetSvc();
    if (b.hasAttribute('data-settings')) return settings();
    if (b.hasAttribute('data-export')) return doExport();
    if (b.hasAttribute('data-tab')) { S.tab = b.getAttribute('data-tab'); return render(); }
    if (b.hasAttribute('data-kid')) { D.cur = b.getAttribute('data-kid'); save(); S.tab = 'today'; return render(); }
    if (b.hasAttribute('data-newkid')) { var nk = b.getAttribute('data-newkid'); if (nk === '1') return openSheet('누구의 기록장을 더할까요?', '<button type="button" class="opt" data-newkid="baby"><i class="dot" style="background:var(--sp)"></i><b style="font-size:16px;flex:1">아기</b></button><button type="button" class="opt" data-newkid="preg"><i class="dot" style="background:var(--u-acc)"></i><b style="font-size:16px;flex:1">예비 엄마</b></button>'); return kidForm(nk); }
    if (b.hasAttribute('data-editkid')) return kidForm(null, kid());
    if (b.hasAttribute('data-savekid')) return saveKid();
    if (b.hasAttribute('data-delkid')) { if (b.getAttribute('data-armed') !== '1') { b.setAttribute('data-armed', '1'); b.textContent = '한 번 더 누르면 이 기록장과 모든 기록을 삭제합니다 · 되돌릴 수 없습니다'; return; } var id = S.edit.kid; D.kids = D.kids.filter(function (x) { return x.id !== id; }); D.ev = D.ev.filter(function (x) { return x.kid !== id; }); D.cur = D.kids[0] ? D.kids[0].id : ''; save(); closeSheet(); render(); return toast('삭제했습니다'); }
    if (b.hasAttribute('data-born')) return bornForm();
    if (b.hasAttribute('data-saveborn')) { var k0 = kid(); k0.kind = 'baby'; k0.name = ($('fName').value || k0.name).trim().slice(0, 20); k0.birth = $('fBirth').value || TODAY; save(); closeSheet(); S.tab = 'today'; render(); return toast('아기 기록을 시작합니다'); }
    if (b.hasAttribute('data-kickend')) { var kr = running('kick'); if (kr) { kr.end = Date.now(); kr.run = false; save(); render(); toast((kr.n || 0) + '번 · ' + dur(kr.end - kr.t) + ' 기록했습니다'); } return; }
    if (b.hasAttribute('data-q')) { closeSheet(); return quick(b.getAttribute('data-q')); }
    if (b.hasAttribute('data-ev')) { var e = D.ev.filter(function (x) { return x.id === b.getAttribute('data-ev'); })[0]; if (!e) return; if (e.run) { if (e.type === 'kick') return quick('kick'); return quick(e.type); } var ft = /^(bottle|pump|solid)$/.test(e.type) ? 'bottle' : e.type; return form(ft, e); }
    if (b.hasAttribute('data-save')) return doSave();
    if (b.hasAttribute('data-del')) { if (b.getAttribute('data-armed') !== '1') { b.setAttribute('data-armed', '1'); b.textContent = '한 번 더 누르면 삭제합니다'; return; } var did = S.edit && S.edit.id; D.ev = D.ev.filter(function (x) { return x.id !== did; }); save(); closeSheet(); render(); return toast('삭제했습니다'); }
    var sg = b.parentNode && b.parentNode.getAttribute && b.parentNode.getAttribute('data-seg'); if (sg) { [].forEach.call(b.parentNode.children, function (x) { x.classList.toggle('on', x === b); }); return; }
    var mu = b.parentNode && b.parentNode.getAttribute && b.parentNode.getAttribute('data-multi'); if (mu) { b.classList.toggle('on'); return; }
    if (b.parentNode && b.parentNode.hasAttribute && b.parentNode.hasAttribute('data-ttl')) { var ti = $('fTitle'); if (ti) ti.value = b.textContent; return; }
  });
  document.addEventListener('change', function (ev) { if (ev.target.id === 'fImport' && ev.target.files && ev.target.files[0]) doImport(ev.target.files[0]); });
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && !$('sheetWrap').hidden) closeSheet(); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { TODAY = dk(new Date()); render(); } });

  /* ---------- 시작 ---------- */
  iget().then(function (v) { if (v && Array.isArray(v.kids)) D = { kids: v.kids, cur: v.cur || '', ev: Array.isArray(v.ev) ? v.ev : [] }; }, function () {})
    .then(function () { if (D.kids.length && !kid()) D.cur = D.kids[0].id; $('gate').hidden = true; $('app').hidden = false; render(); });
})();
