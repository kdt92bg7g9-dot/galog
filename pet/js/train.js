/* 돌봄 · 훈련 기록(2026-11-26 대표 「강아지 훈련 기록도 기록해 놓을 수 있게」)
   · 한 번 연습할 때마다 「무엇을 · 몇 분 · 어떻게 됐는지(잘함 · 보통 · 다시)」를 남깁니다. 보상 · 장소 · 메모는 고르거나 적지 않아도 됩니다.
   · 화면: 이번 주 훈련 횟수 · 시간 큰 숫자, 이어서 한 날, 훈련마다 최근 10번 결과 막대(잘함 비율)와 마지막 날, 날짜별 목록.
   · 결과는 보호자가 본 그대로의 참고 기록입니다. 훈련 방법을 권하거나 행동 문제를 진단하지 않습니다.
   · 기록은 반려동물마다 S.trains(동기화 · 함께 쓰기 · 내보내기 목록에 포함). 저장 · 삭제는 이용자가 누를 때만, 삭제는 두 번. */
window.PetTrain = (function () {
  'use strict';
  var SK = [   /* [키, 이름, 그림 색, 아이콘 길] — 직접 입력한 이름은 그대로 하나의 훈련이 됩니다 */
    ['sit', '앉아', '#3C5A73', 'M8 20v-6l4-3 4 3v6M9 8a3 3 0 1 0 6 0 3 3 0 0 0-6 0'],
    ['stay', '기다려', '#5F6E1E', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2'],
    ['down', '엎드려', '#8A5A3C', 'M3 17h18M5 17v-3h9l3-3h2v6'],
    ['come', '이리 와', '#A8432F', 'M5 12h14M13 6l6 6-6 6'],
    ['paw', '손', '#B7862C', 'M8 9.5a1.5 1.5 0 1 0 0 .01M16 9.5a1.5 1.5 0 1 0 0 .01M5 13a1.5 1.5 0 1 0 0 .01M19 13a1.5 1.5 0 1 0 0 .01M12 14c-3 0-5 2.5-5 4.5 0 1 1 1.5 2 1.5h6c1 0 2-.5 2-1.5 0-2-2-4.5-5-4.5z'],
    ['house', '하우스', '#4F7A6A', 'M4 11l8-7 8 7v9H4zM9 20v-5h6v5'],
    ['potty', '배변 훈련', '#8A5A3C', 'M5 19c0-8 6-14 14-14 0 8-6 14-14 14zM5 19l7-7'],
    ['leash', '줄 당기지 않기', '#2F6F8F', 'M4 20c4-4 4-12 12-12M16 8l4-4M14 4h6v6'],
    ['bark', '짖음 줄이기', '#7A5BA8', 'M4 10v4h4l5 4V6L8 10zM17 9a4 4 0 0 1 0 6'],
    ['alone', '혼자 있기', '#8C4A5E', 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM5 21c0-4 3-6 7-6s7 2 7 6'],
    ['social', '사회화', '#5F6E1E', 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM17 11a3 3 0 1 0 0-6M3 20c0-3 3-5 6-5s6 2 6 5M15 15c3 0 6 2 6 5'],
    ['trick', '개인기', '#B7862C', 'M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6-5.3-3-5.3 3 1.2-6L3.4 9.3l6-.7z']
  ];
  var BY = {}; SK.forEach(function (x) { BY[x[0]] = x; });
  var RES = [['good', '잘함', '#5F6E1E'], ['ok', '보통', '#B7862C'], ['try', '다시', '#B5473A']];
  var REW = ['간식', '칭찬', '장난감', '클리커'];
  var MINS = [3, 5, 10, 15, 20];
  function arr() { return Array.isArray(S.trains) ? S.trains : (S.trains = []); }
  function T(x) { var t = new Date(x).getTime(); return isFinite(t) ? t : NaN; }
  function p2(n) { return String(n).padStart(2, '0'); }
  function dk(t) { var d = new Date(t); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
  function skName(r) { return r.skill && BY[r.skill] ? BY[r.skill][1] : (r.skillName || '기타'); }
  function skKey(r) { return r.skill && BY[r.skill] ? r.skill : 'c:' + (r.skillName || '기타'); }
  function icon(k, s) { var x = BY[k] || ['', '', '#6E655B', 'M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6-5.3-3-5.3 3 1.2-6L3.4 9.3l6-.7z']; return '<span class="tr-ic" style="background:' + x[2] + ';width:' + (s || 34) + 'px;height:' + (s || 34) + 'px"><svg viewBox="0 0 24 24" width="' + Math.round((s || 34) * .5) + '" height="' + Math.round((s || 34) * .5) + '" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + x[3] + '"/></svg></span>'; }
  /* 내 훈련 메뉴(2026-11-27 대표 「메뉴 등록 가능하게」): 직접 만든 훈련을 아이 프로필(S.pet.trainSk)에 단추로 남김 — 처음엔 지난 기록의 직접 입력 이름으로 채움. 단추를 빼도 기록은 그대로 */
  function mySk() {
    var p = S.pet || {}; if (!Array.isArray(p.trainSk)) { var seen = {}; p.trainSk = arr().filter(function (r) { return !r.skill && r.skillName && !seen[r.skillName] && (seen[r.skillName] = 1); }).map(function (r) { return r.skillName; }).slice(0, 24); }
    return p.trainSk;
  }
  function addSk(nm) { nm = String(nm || '').trim().replace(/\s+/g, ' ').slice(0, 20); if (!nm) return ''; var hit = SK.filter(function (x) { return x[1] === nm; })[0]; if (hit) return 'k:' + hit[0]; var L = mySk(); if (L.indexOf(nm) < 0) { L.push(nm); if (L.length > 24) L.shift(); } return nm; }
  function cTile(nm, on) { return '<span class="tr-cw"><button type="button" class="tr-pk tr-pc' + (on ? ' on' : '') + '" data-trc="' + esc(nm) + '" aria-pressed="' + !!on + '">' + icon('', 30) + '<span>' + esc(nm) + '</span></button><button type="button" class="tr-cx" data-trx="' + esc(nm) + '" aria-label="' + esc(nm) + ' 메뉴에서 빼기">×</button></span>'; }
  function who() { try { var u = S.user || {}; if (u.name && u.name !== '보호자') return u.name; if (u.email) return String(u.email).split('@')[0]; } catch (e) {} return '나'; }

  function stats() {
    var now = Date.now(), wk = now - 7 * 864e5, L = arr().slice().sort(function (a, b) { return T(b.ts) - T(a.ts); });
    var week0 = L.filter(function (r) { return T(r.ts) >= wk; }), seen = {}, week = week0.filter(function (r) { var g = r.grp || r.id; if (seen[g]) return false; seen[g] = 1; return true; }), min = week.reduce(function (s, r) { return s + (+r.mins || 0); }, 0);   /* 여러 훈련을 한 번에 기록하면 같은 grp — 횟수 · 시간은 한 번으로 셈(2026-11-27) */
    var days = {}; L.forEach(function (r) { days[dk(T(r.ts))] = 1; });
    var streak = 0, d = new Date(); if (!days[dk(d.getTime())]) d.setDate(d.getDate() - 1);
    while (days[dk(d.getTime())]) { streak++; d.setDate(d.getDate() - 1); }
    var by = {}; L.forEach(function (r) { var k = skKey(r); (by[k] = by[k] || []).push(r); });
    var skills = Object.keys(by).map(function (k) { var rs = by[k], last10 = rs.slice(0, 10), good = last10.filter(function (r) { return r.result === 'good'; }).length; return { k: k, name: skName(rs[0]), key: rs[0].skill, n: rs.length, last: rs[0], last10: last10, good: good, pct: Math.round(good / last10.length * 100) }; })
      .sort(function (a, b) { return T(b.last.ts) - T(a.last.ts); });
    return { L: L, week: week.length, min: min, streak: streak, skills: skills };
  }
  function ago(t) { var d = Math.floor((Date.now() - t) / 864e5); return d <= 0 ? '오늘' : d === 1 ? '어제' : d + '일 전'; }
  function view() {
    css(); var st = stats(), name = esc((S.pet && S.pet.name) || '');
    var h = '<div class="page-head"><div><div class="eyebrow">Training · ' + name + '</div><h1>훈련</h1></div></div>'
      + '<button class="btn btn-primary" data-tr="add" style="width:100%;margin:4px 0 6px">＋ 훈련 기록</button>';
    if (!st.L.length) return h + '<div class="card tr-empty"><div class="tr-ei">' + icon('sit', 46) + '</div><div><b>연습할 때마다 한 줄씩 남기시길 바랍니다</b><span>앉아 · 기다려 · 배변 훈련 · 산책 줄</span></div></div>';
    h += '<div class="tr-kpi"><div class="card"><span>이번 주</span><b>' + st.week + '<small>번</small></b></div><div class="card"><span>이번 주 시간</span><b>' + st.min + '<small>분</small></b></div><div class="card"><span>이어서 한 날</span><b>' + st.streak + '<small>일</small></b></div></div>';
    h += '<div class="sec-head"><h2>훈련별</h2><span class="rule"></span></div><div class="tr-sk">' + st.skills.map(function (s) {
      var dots = s.last10.slice().reverse().map(function (r) { var c = (RES.filter(function (x) { return x[0] === r.result; })[0] || ['', '', '#C9C0B4'])[2]; return '<i style="background:' + c + '"></i>'; }).join('');
      return '<button type="button" class="card tr-skc" data-tr="add" data-k="' + esc(s.key || '') + '" data-n="' + esc(s.key ? '' : s.name) + '" aria-label="' + esc(s.name) + ' 기록 추가">' + icon(s.key, 38)
        + '<span class="tr-skt"><b>' + esc(s.name) + '</b><small>' + s.n + '번 · 마지막 ' + ago(T(s.last.ts)) + '</small><span class="tr-dots" aria-hidden="true">' + dots + '</span></span>'
        + '<span class="tr-pct"><b>' + s.pct + '<small>%</small></b><small>최근 ' + s.last10.length + '번 잘함</small></span></button>';
    }).join('') + '</div>';
    var days = {}; st.L.forEach(function (r) { var k = dk(T(r.ts)); (days[k] = days[k] || []).push(r); });
    h += '<div class="sec-head"><h2>기록</h2><span class="rule"></span></div><div class="card tr-list">' + Object.keys(days).slice(0, 30).map(function (k) {
      var d = new Date(k + 'T00:00:00');
      return '<div class="tr-dh">' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 · ' + '일월화수목금토'[d.getDay()] + '</div>' + days[k].map(function (r) {
        var rs = RES.filter(function (x) { return x[0] === r.result; })[0];
        return '<button type="button" class="tr-row" data-tr="edit" data-v="' + esc(r.id) + '">' + icon(r.skill, 30) + '<span class="tr-rt"><b>' + esc(skName(r)) + '</b><small>' + [new Date(T(r.ts)).getHours() + ':' + p2(new Date(T(r.ts)).getMinutes()), r.mins ? r.mins + '분' : '', r.reps ? r.reps + '번 연습' : '', (r.rew || []).join(' · '), r.place || '', r.memo || ''].filter(Boolean).map(esc).join(' · ') + '</small></span>'
          + (rs ? '<em style="color:' + rs[2] + '">' + rs[1] + '</em>' : '') + '<span class="tr-chev" aria-hidden="true">›</span></button>';
      }).join('');
    }).join('') + '</div>';
    h += '<p class="tiny muted" style="margin:10px 2px 0">보호자가 본 그대로의 참고 기록입니다. 행동 문제가 이어지면 수의사 · 전문 훈련사와 상담하시길 바랍니다.</p>';
    return h;
  }
  /* 대시보드 한 줄(soft.js 자주 찾는 · 오늘 요약에서 씀) */
  function todayCount() { var k = dk(Date.now()); return arr().filter(function (r) { return dk(T(r.ts)) === k; }).length; }

  var D = null;
  function form(id, preKey, preName) {
    css();
    var r = id ? arr().filter(function (x) { return x.id === id; })[0] : null;
    D = { id: r ? r.id : null, del: 0 };
    var key = r ? r.skill || '' : preKey || '', custom = r ? (r.skill ? '' : r.skillName || '') : preName || '';
    var now = r ? new Date(T(r.ts)) : new Date(), dv = dk(now.getTime()), tv = p2(now.getHours()) + ':' + p2(now.getMinutes());
    var mins = r ? +r.mins || 0 : 5, res = r ? r.result || '' : '', rew = r ? (r.rew || []) : [];
    openModal('<div class="m-head"><div><h3>' + (r ? '훈련 기록 수정' : '훈련 기록') + '</h3><div class="s">' + esc((S.pet && S.pet.name) || '') + '</div></div><button class="icon-btn x" data-act="close-modal" aria-label="닫기">✕</button></div><div class="m-body">'
      + '<div class="field"><label>무엇을 연습했나요 <small style="font-weight:400;color:var(--u-mid,#6E655B)">여러 개 고를 수 있습니다</small></label><div class="tr-pick" id="trSk">' + SK.map(function (x) { return '<button type="button" class="tr-pk' + (x[0] === key ? ' on' : '') + '" data-trk="' + x[0] + '" aria-pressed="' + (x[0] === key) + '">' + icon(x[0], 30) + '<span>' + x[1] + '</span></button>'; }).join('') + (custom ? (addSk(custom), '') : '') + mySk().map(function (n) { return cTile(n, n === custom); }).join('') + '</div>'
      + '<div class="tr-add"><input class="input" id="trName" maxlength="20" placeholder="새 훈련 이름(예: 빵 하면 눕기)" value=""><button type="button" class="btn btn-line" data-trn="1">＋ 메뉴에 등록</button></div></div>'
      + '<div class="field" style="margin-top:12px"><label>어떻게 됐나요</label><div class="tr-res" id="trRes">' + RES.map(function (x) { return '<button type="button" class="tr-rb' + (x[0] === res ? ' on' : '') + '" data-trr="' + x[0] + '" style="--c:' + x[2] + '" aria-pressed="' + (x[0] === res) + '">' + x[1] + '</button>'; }).join('') + '</div></div>'
      + '<div class="field" style="margin-top:12px"><label>몇 분</label><div class="chip-wrap" id="trMin">' + MINS.map(function (m) { return '<button type="button" class="chip' + (m === mins ? ' on' : '') + '" data-trm="' + m + '" aria-pressed="' + (m === mins) + '">' + m + '분</button>'; }).join('') + '<input class="input" id="trMinIn" type="number" inputmode="numeric" min="0" max="240" value="' + (MINS.indexOf(mins) < 0 && mins ? mins : '') + '" placeholder="직접" style="width:76px;min-height:40px"></div></div>'
      + '<div class="tr-2"><div class="field"><label for="trDay">날짜</label><input class="input" type="date" id="trDay" value="' + dv + '"></div><div class="field"><label for="trTime">시각</label><input class="input" type="time" id="trTime" value="' + tv + '"></div></div>'
      + '<details class="tr-more"' + (r && (r.reps || (r.rew || []).length || r.place || r.memo) ? ' open' : '') + '><summary>보상 · 횟수 · 장소 · 메모 (선택) ›</summary>'
      + '<div class="field" style="margin-top:10px"><label>보상</label><div class="chip-wrap" id="trRew">' + REW.map(function (w) { var on = rew.indexOf(w) >= 0; return '<button type="button" class="chip' + (on ? ' on' : '') + '" data-trw="' + w + '" aria-pressed="' + on + '">' + w + '</button>'; }).join('') + '</div></div>'
      + '<div class="tr-2"><div class="field"><label for="trReps">연습 횟수</label><input class="input" id="trReps" type="number" inputmode="numeric" min="0" max="500" value="' + (r && r.reps ? r.reps : '') + '" placeholder="예: 10"></div><div class="field"><label for="trPlace">장소</label><input class="input" id="trPlace" maxlength="20" value="' + esc(r && r.place || '') + '" placeholder="예: 거실 · 공원"></div></div>'
      + '<div class="field" style="margin-top:10px"><label for="trMemo">메모</label><input class="input" id="trMemo" maxlength="120" value="' + esc(r && r.memo || '') + '" placeholder="예: 손 신호로는 잘함"></div></details>'
      + '</div><div class="m-foot">' + (r ? '<button class="btn btn-line" data-tr="del" style="color:#B5473A">삭제</button>' : '<button class="btn btn-line" data-act="close-modal">취소</button>') + '<button class="btn btn-primary" style="flex:1" data-tr="save">' + (r ? '수정 저장' : '저장') + '</button></div>', true);
  }
  function regName() {
    var inp = document.getElementById('trName'), nm = ((inp || {}).value || '').trim(); if (!nm) { if (inp) inp.focus(); toast('새 훈련 이름을 입력해 주시길 바랍니다'); return; }
    var a = addSk(nm), box = document.getElementById('trSk'); if (inp) inp.value = '';
    if (/^k:/.test(a)) { var b = box && box.querySelector('[data-trk="' + a.slice(2) + '"]'); if (b) { b.classList.add('on'); b.setAttribute('aria-pressed', 'true'); } toast('이미 있는 훈련이라 그 단추를 골랐습니다'); return; }
    var ex = box && [].filter.call(box.querySelectorAll('[data-trc]'), function (x) { return x.getAttribute('data-trc') === a; })[0];
    if (ex) { ex.classList.add('on'); ex.setAttribute('aria-pressed', 'true'); }
    else if (box) { box.insertAdjacentHTML('beforeend', cTile(a, true)); }
    if (typeof window.save === 'function') window.save(); toast('「' + a + '」을 메뉴에 등록했습니다');
  }
  function pick(box, sel) { [].forEach.call(document.querySelectorAll('#' + box + ' ' + sel), function (x) { x.classList.remove('on'); x.setAttribute('aria-pressed', 'false'); }); }
  function saveRec() {
    /* 여러 개 고르기(2026-11-27 대표 「중복 선택 가능해야지」): 고른 훈련마다 한 줄씩 · 직접 입력한 이름도 한 줄 · 같은 grp 로 묶음 */
    var keys = [].map.call(document.querySelectorAll('#trSk .tr-pk.on'), function (b) { return b.getAttribute('data-trk'); }), nm = ((document.getElementById('trName') || {}).value || '').trim().slice(0, 20);
    if (!keys.length && !nm && !document.querySelector('#trSk .tr-pc.on')) { toast('무엇을 연습했는지 고르시길 바랍니다'); return; }
    var items = keys.map(function (k) { return { skill: k, skillName: '' }; });
    [].forEach.call(document.querySelectorAll('#trSk .tr-pc.on'), function (b) { items.push({ skill: '', skillName: b.getAttribute('data-trc') }); });
    if (nm) { var a0 = addSk(nm); if (/^k:/.test(a0)) { if (keys.indexOf(a0.slice(2)) < 0) items.push({ skill: a0.slice(2), skillName: '' }); } else if (!items.some(function (x) { return x.skillName === a0; })) items.push({ skill: '', skillName: a0 }); }
    var rb = document.querySelector('#trRes .tr-rb.on');
    var mi = parseInt((document.getElementById('trMinIn') || {}).value, 10), mb = document.querySelector('#trMin .chip.on'), mins = mi > 0 ? Math.min(240, mi) : mb ? +mb.getAttribute('data-trm') : 0;
    var day = (document.getElementById('trDay') || {}).value, tm = (document.getElementById('trTime') || {}).value || '12:00';
    var ts = new Date((day || dk(Date.now())) + 'T' + tm + ':00'); if (!isFinite(ts.getTime())) ts = new Date();
    if (ts.getTime() > Date.now() + 60000) { toast('앞으로의 시각은 기록할 수 없습니다'); return; }
    var reps = parseInt((document.getElementById('trReps') || {}).value, 10);
    var L = arr(), old = D && D.id ? L.filter(function (x) { return x.id === D.id; })[0] : null;
    var grp = items.length > 1 ? (old && old.grp) || 'tg' + uid() : (old && old.grp) || '';
    var base = { ts: ts.toISOString(), result: rb ? rb.getAttribute('data-trr') : '', mins: mins || 0,
      reps: reps > 0 ? Math.min(500, reps) : 0, rew: [].map.call(document.querySelectorAll('#trRew .chip.on'), function (x) { return x.getAttribute('data-trw'); }),
      place: ((document.getElementById('trPlace') || {}).value || '').trim().slice(0, 20), memo: ((document.getElementById('trMemo') || {}).value || '').trim().slice(0, 120), by: who(), _u: Date.now() };
    var edited = false;
    items.forEach(function (it, n) {
      var rec = Object.assign({ id: n === 0 && old ? old.id : 'tr' + uid() }, base, it); if (grp) rec.grp = grp;
      var i = L.findIndex(function (x) { return x.id === rec.id; });
      if (i >= 0) { L[i] = rec; edited = true; } else L.push(rec);
    });
    if (L.length > 5000) S.trains = L.slice(-5000);
    try { closeModal(); } catch (e) {} if (typeof window.save === 'function') window.save(); render();
    toast(edited ? (items.length > 1 ? '수정하고 ' + (items.length - 1) + '개를 더 기록했습니다' : '수정했습니다') : (items.length > 1 ? '훈련 ' + items.length + '개를 한 번에 기록했습니다' : '훈련을 기록했습니다'));
  }
  function del() {
    if (!D || !D.id) return; var b = document.querySelector('[data-tr="del"]');
    if (!D.del) { D.del = 1; if (b) b.textContent = '한 번 더 누르면 삭제'; return; }
    S.trains = arr().filter(function (x) { return x.id !== D.id; });
    try { closeModal(); } catch (e) {} if (typeof window.save === 'function') window.save(); render(); toast('삭제했습니다');
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-tr],[data-trk],[data-trr],[data-trm],[data-trw],[data-trc],[data-trx],[data-trn]'); if (!t) return;
    if (t.hasAttribute('data-trc')) { var on2 = !t.classList.contains('on'); t.classList.toggle('on', on2); t.setAttribute('aria-pressed', String(on2)); return; }
    if (t.hasAttribute('data-trn')) { regName(); return; }
    if (t.hasAttribute('data-trx')) {   /* 메뉴에서 빼기 — 지난 기록은 그대로 */
      var nx = t.getAttribute('data-trx'); S.pet.trainSk = mySk().filter(function (x) { return x !== nx; }); if (typeof window.save === 'function') window.save();
      var w = t.closest('.tr-cw'); if (w) w.remove(); toast('「' + nx + '」을 메뉴에서 뺐습니다. 지난 기록은 그대로입니다'); return;
    }
    if (t.hasAttribute('data-trk')) { var on1 = !t.classList.contains('on'); t.classList.toggle('on', on1); t.setAttribute('aria-pressed', String(on1)); return; }   /* 여러 개 고르기 */
    if (t.hasAttribute('data-trr')) { var w2 = t.classList.contains('on'); pick('trRes', '.tr-rb'); if (!w2) { t.classList.add('on'); t.setAttribute('aria-pressed', 'true'); } return; }
    if (t.hasAttribute('data-trm')) { pick('trMin', '.chip'); t.classList.add('on'); t.setAttribute('aria-pressed', 'true'); var mi = document.getElementById('trMinIn'); if (mi) mi.value = ''; return; }
    if (t.hasAttribute('data-trw')) { var on = !t.classList.contains('on'); t.classList.toggle('on', on); t.setAttribute('aria-pressed', String(on)); return; }
    var a = t.getAttribute('data-tr');
    if (a === 'add') { try { closeModal(); } catch (er) {} return form(null, t.getAttribute('data-k') || '', t.getAttribute('data-n') || ''); }
    if (a === 'edit') return form(t.getAttribute('data-v'));
    if (a === 'save') return saveRec();
    if (a === 'del') return del();
  });
  document.addEventListener('keydown', function (e) { if (e.target && e.target.id === 'trName' && e.key === 'Enter' && !e.isComposing) { e.preventDefault(); regName(); } });
  document.addEventListener('input', function (e) {
    if (e.target && e.target.id === 'trMinIn' && e.target.value) pick('trMin', '.chip');
  });

  var CSS = false;
  function css() {
    if (CSS) return; CSS = true;
    var s = document.createElement('style');
    s.textContent = '.tr-ic{display:inline-flex;align-items:center;justify-content:center;border-radius:30%;flex:none}'
      + '.tr-empty{display:flex;align-items:center;gap:14px;padding:16px}.tr-empty b{display:block;font-size:15px;line-height:1.4}.tr-empty span{font-size:12.5px;color:var(--u-mid,#6E655B)}'
      + '.tr-kpi{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:10px 0 4px}.tr-kpi .card{padding:12px 12px 10px;margin:0}.tr-kpi span{font-size:12px;color:var(--u-mid,#6E655B)}.tr-kpi b{display:block;font-size:28px;font-weight:800;line-height:1.15;color:var(--u-acc,#A8432F)}.tr-kpi small{font-size:13px;font-weight:700;color:var(--u-ink,#2B2622);margin-left:2px}'
      + '.tr-sk{display:flex;flex-direction:column;gap:8px}.tr-skc{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:12px;width:100%;padding:12px 14px;border-radius:18px;background:var(--u-surf,#fff);border:1px solid var(--u-hair,rgba(127,127,127,.18));cursor:pointer}.tr-skc:focus-visible{outline:2px solid var(--u-acc,#A8432F)}'
      + '.tr-skt{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}.tr-skt b{font-size:15px}.tr-skt small{font-size:12px;color:var(--u-mid,#6E655B)}.tr-dots{display:flex;gap:3px;margin-top:3px}.tr-dots i{width:12px;height:8px;border-radius:3px;display:block}'
      + '.tr-pct{text-align:right;flex:none}.tr-pct b{display:block;font-size:22px;font-weight:800;line-height:1.1}.tr-pct b small{font-size:12px}.tr-pct>small{font-size:11px;color:var(--u-mid,#6E655B)}'
      + '.tr-list{padding:6px 14px 10px}.tr-dh{font-size:12.5px;font-weight:800;color:var(--u-mid,#6E655B);margin:12px 0 4px}.tr-row{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:10px;width:100%;min-height:52px;padding:6px 0;border-top:1px solid var(--u-hair,rgba(127,127,127,.15));cursor:pointer}.tr-row:focus-visible{outline:2px solid var(--u-acc,#A8432F)}'
      + '.tr-rt{flex:1;min-width:0;display:flex;flex-direction:column}.tr-rt b{font-size:14px}.tr-rt small{font-size:12px;color:var(--u-mid,#6E655B);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.tr-row em{font-style:normal;font-size:13px;font-weight:800;flex:none}.tr-chev{color:var(--u-mid,#6E655B);flex:none}'
      + '.tr-pick{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}.tr-pk{all:unset;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;gap:5px;padding:8px 2px 7px;border-radius:14px;border:1.5px solid transparent;cursor:pointer;text-align:center}.tr-pk span{font-size:12px;font-weight:700;line-height:1.25;word-break:keep-all}.tr-pk.on{border-color:var(--u-acc,#A8432F);background:var(--u-soft,rgba(168,67,47,.08))}.tr-pk:focus-visible{outline:2px solid var(--u-acc,#A8432F)}'
      + '.tr-res{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.tr-rb{min-height:48px;border-radius:14px;border:1.5px solid var(--u-hair2,rgba(127,127,127,.3));background:var(--u-surf,#fff);color:var(--u-ink,#2B2622);font:inherit;font-size:15px;font-weight:800;cursor:pointer}.tr-rb.on{background:var(--c);border-color:var(--c);color:#fff}'
      + '.tr-2{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px;margin-top:12px}.tr-2 .field{min-width:0}.tr-2 .input{width:100%;min-width:0;box-sizing:border-box}'
      + '.tr-cw{position:relative;display:flex}.tr-cw .tr-pk{width:100%}.tr-cx{position:absolute;top:-2px;right:2px;width:22px;height:22px;border-radius:50%;border:1px solid var(--u-hair2,rgba(127,127,127,.3));background:var(--u-surf,#fff);color:var(--u-mid,#6E655B);font:inherit;font-size:13px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0}'
      + '.tr-add{display:flex;gap:8px;margin-top:10px}.tr-add .input{flex:1;min-width:0}.tr-add .btn{flex:none;white-space:nowrap}'
      + '.tr-more{margin-top:12px}.tr-more>summary{cursor:pointer;list-style:none;font-size:13.5px;font-weight:700;min-height:40px;display:flex;align-items:center}.tr-more>summary::-webkit-details-marker{display:none}';
    document.head.appendChild(s);
  }
  return { view: view, open: form, stats: stats, today: todayCount, SK: SK };
})();
