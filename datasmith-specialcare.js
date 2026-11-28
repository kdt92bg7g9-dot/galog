/* 특별한 돌봄(2026-11-28 대표 결정 「장애 · 특별한 돌봄이 필요함 — 어르신 · 육아 프로필에 선택 칸, 켜면 기록 단추가 더 보임 · 직접 추가도」)
   공통 부품 — 어르신(senior/app.js) · 육아(baby/app.js)가 같은 칸 · 같은 단추 · 같은 기록 창을 씁니다.
   · 장애 유형 · 등급은 묻지 않습니다(필요한 기록만 고름). 판단 · 진단 · 권유하는 말을 쓰지 않습니다(기록된 사실만).
   · 기록은 그 화면과 같이 이 기기(IndexedDB)에 저장합니다. 계정 저장 · 함께 쓰기는 FROM 날짜(처리방침 예고 30일 뒤)부터
     각 화면의 동기화 코드가 DS_SC.strip()으로 걸러 보냅니다 — 그 전에는 특별한 돌봄 칸 · 기록을 서버로 보내지 않습니다.
   · 프로필 값: p.sc = { on: true, items: ['act', 'hand', …, 'x:<id>'], custom: [{ id, name }] }
   · 기록 값: { type: 'sc', k: 'act' | 'hand' | 'rehab' | 'aid' | 'comm' | 'eat' | 'x:<id>', … } */
(function () {
  'use strict';
  var FROM = Date.parse('2026-12-29T00:00:00+09:00');
  var ITEMS = [
    { k: 'act', n: '행동 · 발작', i: 'spark' },
    { k: 'hand', n: '교대 인계', i: 'note' },
    { k: 'rehab', n: '재활 · 치료', i: 'walk' },
    { k: 'aid', n: '보조기기', i: 'gear' },
    { k: 'comm', n: '의사소통', i: 'chat' },
    { k: 'eat', n: '식사 도움', i: 'bowl' }
  ];
  var SIT = ['식사 중', '이동 중', '잠들기 전', '외출 중', '낯선 곳', '큰 소리'];
  var REH = ['재활 운동', '물리치료', '작업치료', '언어치료', '기타'];
  var AID = ['점검', '소모품 교체', '수리', '충전'];
  var COM = ['말', '그림 카드', '몸짓', '글', '기기'];
  var EATH = ['조금 도움', '많이 도움', '전부 도움'];
  var EATF = ['일반', '잘게 썬 음식', '갈아서', '죽 · 미음'];
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var $ = function (id) { return document.getElementById(id); };
  var num = function (v) { var n = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(n) ? n : null; };
  var tmp = null;   /* 프로필 창을 여는 동안 직접 추가한 항목 */

  function on(sc) { return !!(sc && sc.on); }
  function custom(sc) { return (sc && Array.isArray(sc.custom) ? sc.custom : []).filter(function (c) { return c && c.id && c.name; }); }
  /* 켜 둔 항목만 — [{ k, n, i }] (직접 추가한 것은 k = 'x:<id>') */
  function active(sc) {
    if (!on(sc)) return [];
    var sel = Array.isArray(sc.items) ? sc.items : [];
    var L = ITEMS.filter(function (o) { return sel.indexOf(o.k) >= 0; });
    custom(sc).forEach(function (c) { if (sel.indexOf('x:' + c.id) >= 0) L.push({ k: 'x:' + c.id, n: c.name, i: 'tag', x: 1 }); });
    return L;
  }
  function item(sc, k) {
    k = String(k || '');
    var b = ITEMS.filter(function (o) { return o.k === k; })[0]; if (b) return b;
    if (k.indexOf('x:') === 0) { var c = custom(sc).filter(function (o) { return 'x:' + o.id === k; })[0]; return { k: k, n: c ? c.name : '직접 추가한 기록', i: 'tag', x: 1 }; }
    return { k: k, n: '특별한 돌봄', i: 'spark' };
  }
  function name(e, sc) { return item(sc, e && e.k).n; }

  /* ---------- 프로필 창 칸 ---------- */
  function chip(k, n, selOn) { return '<button type="button" class="' + (selOn ? 'on' : '') + '" data-v="' + esc(k) + '" aria-pressed="' + (selOn ? 'true' : 'false') + '">' + esc(n) + '</button>'; }
  function chipsHTML(sc) {
    var sel = sc && Array.isArray(sc.items) ? sc.items : ['act', 'hand', 'rehab'];
    return ITEMS.map(function (o) { return chip(o.k, o.n, sel.indexOf(o.k) >= 0); }).join('')
      + tmp.map(function (c) { return chip('x:' + c.id, c.name, sel.indexOf('x:' + c.id) >= 0 || c.fresh); }).join('');
  }
  function profHTML(sc) {
    tmp = custom(sc).map(function (c) { return { id: c.id, name: c.name }; });
    var o = on(sc);
    return '<div class="fld ds-sc" data-sc-box="1"><span class="lbl">특별한 돌봄 (선택)</span>'
      + '<label class="ds-sc-sw"><input type="checkbox" id="scOn"' + (o ? ' checked' : '') + '><span><b>장애 · 특별한 돌봄이 필요함</b><small>켜면 고른 기록 단추가 더 보입니다</small></span></label>'
      + '<div id="scMore"' + (o ? '' : ' hidden') + '><span class="lbl" style="margin-top:10px">살필 것 · 여러 개 선택</span><div class="bb-seg ds-sc-chips" data-multi="scI" id="scChips">' + chipsHTML(sc) + '</div>'
      + '<div class="ds-sc-add"><input id="scNew" maxlength="20" placeholder="직접 추가 (예: 피부 살피기)" aria-label="살필 것 직접 추가"><button type="button" class="btn ghost" data-sc-add="1">추가</button></div>'
      + '<span class="bb-note">직접 추가한 것은 시각 · 횟수 · 메모로 기록합니다. 장애 유형이나 등급은 묻지 않습니다.</span></div></div>';
  }
  /* 프로필 창에서 쓰는 누르기 · 바꾸기(각 화면의 클릭 처리기가 먼저 불러 줍니다 — 처리했으면 true) */
  function click(b) {
    if (!b || !b.getAttribute) return false;
    if (b.getAttribute('data-sc-add')) {
      var inp = $('scNew'), v = inp ? String(inp.value || '').replace(/\s+/g, ' ').trim().slice(0, 20) : '';
      if (!v) { if (inp) inp.focus(); return true; }
      if (ITEMS.some(function (o) { return o.n === v; }) || tmp.some(function (c) { return c.name === v; })) { inp.value = ''; return true; }
      if (tmp.length >= 12) return true;
      var keep = multiv(); tmp.push({ id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name: v, fresh: 1 });
      var box = $('scChips'); if (box) { box.innerHTML = chipsHTML({ items: keep }); }
      inp.value = ''; return true;
    }
    return false;
  }
  function change(t) { if (t && t.id === 'scOn') { var m = $('scMore'); if (m) m.hidden = !t.checked; return true; } return false; }
  function multiv() { return [].map.call(document.querySelectorAll('#scChips .on'), function (b) { return b.getAttribute('data-v'); }); }
  /* 저장할 값 — 프로필 창에 칸이 없으면 예전 값을 그대로 */
  function profRead(prev) {
    if (!$('scOn')) return prev || null;
    var sel = multiv(), used = {};
    sel.forEach(function (k) { used[k] = 1; });
    var cs = tmp.filter(function (c) { return used['x:' + c.id]; }).map(function (c) { return { id: c.id, name: c.name }; });
    /* 고르지 않은 직접 추가 항목도 이름은 남겨 둡니다(다시 고를 수 있게) — 지운 것만 빠짐 */
    tmp.forEach(function (c) { if (!used['x:' + c.id]) cs.push({ id: c.id, name: c.name }); });
    return { on: $('scOn').checked, items: sel.filter(function (k) { return k.indexOf('x:') !== 0 || cs.some(function (c) { return 'x:' + c.id === k; }); }), custom: cs.slice(0, 12) };
  }

  /* ---------- 기록 창 ---------- */
  function seg(nm, opts, cur) { return '<div class="bb-seg" data-seg="' + nm + '">' + opts.map(function (o) { return '<button type="button" class="' + (o === cur ? 'on' : '') + '" data-v="' + esc(o) + '">' + esc(o) + '</button>'; }).join('') + '</div>'; }
  function multi(nm, opts, cur) { cur = cur || []; return '<div class="bb-seg" data-multi="' + nm + '">' + opts.map(function (o) { return '<button type="button" class="' + (cur.indexOf(o) >= 0 ? 'on' : '') + '" data-v="' + esc(o) + '">' + esc(o) + '</button>'; }).join('') + '</div>'; }
  function segv(nm) { var b = document.querySelector('[data-seg="' + nm + '"] .on'); return b ? b.getAttribute('data-v') : ''; }
  function mv(nm) { return [].map.call(document.querySelectorAll('[data-multi="' + nm + '"] .on'), function (b) { return b.getAttribute('data-v'); }); }
  var F = function (id, label, input) { return '<div class="fld"><label for="' + id + '">' + label + '</label>' + input + '</div>'; };
  var L = function (label, input) { return '<div class="fld"><span class="lbl">' + label + '</span>' + input + '</div>'; };
  var memo = function (x, lab) { return F('scMemo', lab || '메모 (선택)', '<textarea id="scMemo" rows="2" maxlength="500">' + esc(x.memo || '') + '</textarea>'); };
  var mins = function (x, lab) { return '<div class="fld"><label for="scMin">' + (lab || '시간 (분)') + '</label><div class="ds-sc-amt"><input id="scMin" inputmode="numeric" maxlength="4" value="' + esc(x.mins == null ? '' : x.mins) + '" placeholder="0"><span>분</span></div><div class="ds-sc-q">' + [1, 5, 10, 30].map(function (n) { return '<button type="button" data-sc-plus="' + n + '">+' + n + '분</button>'; }).join('') + '<button type="button" data-sc-plus="0">지우기</button></div></div>'; };
  /* 기록 창 몸통 — 저장 단추 · 날짜 칸은 각 화면이 붙임 */
  function formHTML(k, e, sc) {
    var x = e || {}, it = item(sc, k), b = '';
    if (k === 'act') b = L('종류', seg('scSub', ['행동', '발작'], x.sub || '행동')) + mins(x, '지속 시간 (분)') + L('그때 상황 (선택)', multi('scSit', SIT, x.sit)) + memo(x);
    else if (k === 'hand') b = F('scWho', '쓴 분 (선택)', '<input id="scWho" maxlength="30" value="' + esc(x.who || '') + '" placeholder="(예시) 활동지원사">') + F('scText', '인계 내용', '<textarea id="scText" rows="4" maxlength="800" placeholder="다음에 돌보실 분께 전할 내용을 적습니다">' + esc(x.text || '') + '</textarea>');
    else if (k === 'rehab') b = L('종류', seg('scKind', REH, x.kind || REH[0])) + mins(x) + F('scPlace', '장소 (선택)', '<input id="scPlace" maxlength="40" value="' + esc(x.place || '') + '" placeholder="(예시) 동네 복지관">') + memo(x);
    else if (k === 'aid') b = F('scName', '기기 이름', '<input id="scName" maxlength="30" value="' + esc(x.name || '') + '" placeholder="(예시) 휠체어 · 보청기">') + L('한 일', seg('scDid', AID, x.did || AID[0])) + F('scNext', '다음 교체 · 점검일 (선택)', '<input id="scNext" type="date" value="' + esc(x.next || '') + '">') + memo(x);
    else if (k === 'comm') b = L('방법', multi('scHow', COM, x.how)) + F('scText', '전한 · 들은 내용', '<textarea id="scText" rows="3" maxlength="500">' + esc(x.text || '') + '</textarea>');
    else if (k === 'eat') b = L('도움 정도', seg('scHelp', EATH, x.help || EATH[0])) + L('음식 형태', seg('scForm', EATF, x.form || EATF[0])) + memo(x);
    else b = '<div class="fld"><label for="scCnt">횟수</label><div class="ds-sc-amt"><input id="scCnt" inputmode="numeric" maxlength="3" value="' + esc(x.cnt == null ? 1 : x.cnt) + '"><span>회</span></div></div>' + memo(x);
    return '<div class="ds-sc-form" data-sc-k="' + esc(it.k) + '">' + b + '<span class="bb-note">기록만 남기며, 판단하거나 진단하지 않습니다.</span></div>';
  }
  /* 기록 창에서 쓰는 누르기(+분) */
  function formClick(b) {
    var p = b && b.getAttribute && b.getAttribute('data-sc-plus'); if (p == null) return false;
    var i = $('scMin'); if (!i) return true; var n = +p; i.value = n ? String((num(i.value) || 0) + n) : ''; return true;
  }
  /* 저장할 값 — 빠진 칸이 있으면 { err: '안내' } */
  function read(k) {
    var o = { type: 'sc', k: k }, v = function (id) { var el = $(id); return el ? String(el.value || '').trim() : ''; };
    if (k === 'act') { o.sub = segv('scSub') || '행동'; o.mins = num(v('scMin')); o.sit = mv('scSit'); o.memo = v('scMemo'); }
    else if (k === 'hand') { o.who = v('scWho'); o.text = v('scText'); if (!o.text) return { err: '인계 내용을 넣어 주시길 바랍니다.' }; }
    else if (k === 'rehab') { o.kind = segv('scKind') || REH[0]; o.mins = num(v('scMin')); o.place = v('scPlace'); o.memo = v('scMemo'); }
    else if (k === 'aid') { o.name = v('scName'); o.did = segv('scDid') || AID[0]; o.next = /^\d{4}-\d{2}-\d{2}$/.test(v('scNext')) ? v('scNext') : ''; o.memo = v('scMemo'); if (!o.name) return { err: '기기 이름을 넣어 주시길 바랍니다.' }; }
    else if (k === 'comm') { o.how = mv('scHow'); o.text = v('scText'); if (!o.text && !o.how.length) return { err: '방법이나 내용을 넣어 주시길 바랍니다.' }; }
    else if (k === 'eat') { o.help = segv('scHelp'); o.form = segv('scForm'); o.memo = v('scMemo'); }
    else { o.cnt = Math.max(1, Math.round(num(v('scCnt')) || 1)); o.memo = v('scMemo'); }
    return o;
  }
  /* 목록 한 줄 글 */
  function text(e) {
    if (!e) return '';
    var m = e.mins ? e.mins + '분' : '';
    switch (e.k) {
      case 'act': return [e.sub, m, (e.sit || []).join(', ')].filter(Boolean).join(' · ');
      case 'hand': return (e.who ? e.who + ' · ' : '') + String(e.text || '').slice(0, 40);
      case 'rehab': return [e.kind, m, e.place].filter(Boolean).join(' · ');
      case 'aid': return [e.name, e.did, e.next ? '다음 ' + e.next.slice(5).replace('-', '/') : ''].filter(Boolean).join(' · ');
      case 'comm': return [(e.how || []).join(', '), String(e.text || '').slice(0, 30)].filter(Boolean).join(' · ');
      case 'eat': return [e.help, e.form].filter(Boolean).join(' · ');
    }
    return (e.cnt ? e.cnt + '회' : '') + (e.memo ? (e.cnt ? ' · ' : '') + String(e.memo).slice(0, 30) : '');
  }
  /* 「오늘」 요약에 쓰는 숫자 글(메모 · 내용 없이) */
  function short(e) { if (!e) return ''; return e.k === 'act' ? [e.sub, e.mins ? e.mins + '분' : ''].filter(Boolean).join(' · ') : e.k === 'rehab' ? (e.mins ? e.mins + '분' : '') : e.k === 'x' ? '' : (e.cnt ? e.cnt + '회' : ''); }
  /* 다음 교체 · 점검일(보조기기) — 다가오는 일에 */
  function upcoming(ev) { return (ev || []).filter(function (e) { return e.type === 'sc' && e.k === 'aid' && e.next; }); }

  /* ---------- 한 줄 기록 — 고른 항목만 알아듣기 ---------- */
  var QW = [['act', /발작|경련|행동\s*(문제|기록)|자해|공격|소리\s*지름|흥분/], ['hand', /인계|교대|전달\s*사항/], ['rehab', /재활|물리\s*치료|작업\s*치료|언어\s*치료/], ['aid', /휠체어|보청기|보조\s*기기|보행기|기저귀\s*교체|흡인기|산소/], ['comm', /의사\s*소통|그림\s*카드|수어/], ['eat', /식사\s*도움|떠\s*먹|갈아서|죽\s*드|미음/]];
  function guess(t, sc) {
    var A = active(sc); if (!A.length || !t) return null; t = String(t);
    for (var i = 0; i < A.length; i++) if (A[i].x && t.indexOf(A[i].n) >= 0) return A[i].k;
    for (var j = 0; j < QW.length; j++) if (QW[j][1].test(t) && A.some(function (a) { return a.k === QW[j][0]; })) return QW[j][0];
    return null;
  }
  function fill(k, t) {   /* 한 줄에서 읽은 값 → 기록 창 칸 */
    var o = { fill: {}, seg: {}, multi: {} }, m = /(\d{1,3})\s*분/.exec(t);
    if (m && (k === 'act' || k === 'rehab')) o.fill.scMin = m[1];
    if (k === 'act' && /발작|경련/.test(t)) o.seg.scSub = '발작';
    if (k === 'act') { var s = SIT.filter(function (x) { return t.indexOf(x.split(' ')[0]) >= 0; }); if (s.length) o.multi.scSit = s; }
    if (k === 'rehab') { var r = REH.filter(function (x) { return t.indexOf(x) >= 0; })[0]; if (r) o.seg.scKind = r; }
    if (k === 'hand') o.fill.scText = String(t).replace(/^(교대\s*)?인계\s*(메모)?\s*/, '').trim();
    if (k.indexOf('x:') === 0) { var c = /(\d{1,3})\s*(회|번)/.exec(t); if (c) o.fill.scCnt = c[1]; }
    return o;
  }

  /* ---------- 계정 저장 · 함께 쓰기 날짜 걸이 ---------- */
  function open() { return Date.now() >= FROM; }
  /* 서버로 보낼 사본에서 특별한 돌봄 칸 · 기록을 뺍니다(동의 전 · 시행일 전). data = { ppl|kids: [...], ev: [...] } 의 복사본 */
  function strip(ppl, ev, ok) {
    if (ok && open()) return { ppl: ppl, ev: ev };
    return { ppl: (ppl || []).map(function (p) { if (!p || !p.sc) return p; var q = {}; Object.keys(p).forEach(function (k) { if (k !== 'sc') q[k] = p[k]; }); return q; }), ev: (ev || []).filter(function (e) { return !e || e.type !== 'sc'; }) };
  }

  /* 계정 저장 동의(육아 · 어르신 같은 글) — go: 「동의하고 켜기」 단추 속성 */
  function consentHTML(go) {
    var ck = function (id, t, b) { return '<label class="ck" style="align-items:flex-start;gap:10px"><input type="checkbox" id="' + id + '" style="margin-top:4px"><span style="display:flex;flex-direction:column;gap:4px"><b style="font-size:14.5px">' + t + '</b><span class="sub" style="font-size:13px;line-height:1.6">' + b + '</span></span></label>'; };
    return '<span class="sub">특별한 돌봄 기록은 건강 · 장애에 관한 정보일 수 있어 따로 동의를 받습니다. 동의하지 않아도 이 기기에서 지금처럼 쓰실 수 있고, 다른 기록의 계정 저장도 그대로입니다. 자세한 내용은 <a class="lnk" href="/policies/privacy.html" target="_blank" rel="noopener">개인정보 처리방침</a>에 있습니다.</span>'
      + ck('scC1', '[선택] 특별한 돌봄 기록(민감정보) 저장 · 함께 쓰기 동의', '저장하는 정보: 특별한 돌봄을 켰는지, 고른 살필 것과 직접 추가한 이름, 행동 · 발작 · 교대 인계 · 재활 · 치료 · 보조기기 · 의사소통 · 식사 도움 · 직접 추가한 기록. 목적: 계정에 저장해 여러 기기와 함께 쓰는 가족이 보기. 보유 기간: 이 동의를 끄거나 계정 저장을 끄거나 회원 탈퇴할 때까지. 광고 · 분석 · AI 학습에 쓰지 않습니다. 동의를 거부할 수 있습니다.')
      + ck('scC2', '[선택] 당사자 · 보호자 확인', '기록하는 분(당사자)께 알려 드렸거나, 제가 법정대리인(보호자)입니다.')
      + '<button type="button" class="btn sp" ' + go + '>동의하고 켜기</button>';
  }
  function consentOk() { var a = $('scC1'), b = $('scC2'); return !!(a && a.checked && b && b.checked); }
  function cardHTML(btn) { return '<div class="card" style="gap:8px" data-ds-new="2026-12-29"><b style="font-size:15px">특별한 돌봄 기록도 함께 저장 (선택)</b><span class="sub">특별한 돌봄 기록은 따로 동의하신 뒤에만 계정에 저장하고 가족과 함께 봅니다.</span><button type="button" class="btn sp" ' + btn + '>자세히 보고 켜기</button></div>'; }

  /* 모양(한 번만) — 공통 토큰만 */
  try {
    if (!document.getElementById('ds-sc-css')) {
      var st = document.createElement('style'); st.id = 'ds-sc-css';
      st.textContent = '.ds-sc-sw{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:16px;border:1px solid var(--u-hair,rgba(31,27,22,.10));background:var(--u-surf,#FBF8F2);cursor:pointer}.ds-sc-sw input{flex:none;width:22px;height:22px;margin:0;accent-color:var(--u-acc,#5E7A4C)}.ds-sc-sw span{display:flex;flex-direction:column;gap:2px;min-width:0}.ds-sc-sw b{font-size:15px}.ds-sc-sw small{font-size:12.5px;color:var(--u-mid,#685F56)}'
        + '.ds-sc-chips{flex-wrap:wrap}.ds-sc-add{display:flex;gap:8px;margin-top:10px}.ds-sc-add input{flex:1;min-width:0}.ds-sc-add .btn{flex:none;width:auto;padding:0 18px}'
        + '.ds-sc-amt{display:flex;align-items:center;gap:8px}.ds-sc-amt input{flex:1;min-width:0;font-size:22px;font-weight:800}.ds-sc-amt span{flex:none;color:var(--u-mid,#685F56)}.ds-sc-q{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.ds-sc-q button{all:unset;box-sizing:border-box;min-height:34px;padding:0 13px;border-radius:999px;background:var(--u-soft,rgba(94,122,76,.12));color:var(--u-ink,#1F1B16);font-size:13px;cursor:pointer;display:inline-flex;align-items:center}';
      (document.head || document.documentElement).appendChild(st);
    }
  } catch (e) {}

  /* 2026-11-29 대표 「특별한 돌봄 빼줘」 — 입구만 닫음(OFF). 프로필 칸 · 기록 단추 · 한 줄 기록 짐작 · 계정 저장 동의 카드가 보이지 않고,
     계정으로 보내지 않습니다(open() 거짓 → strip 이 뺌). 이미 남긴 특별한 돌봄 기록은 이 기기에 그대로 두고 목록에서 읽기 · 고치기 · 지우기만 됩니다.
     다시 켤 때는 OFF 를 false 로 + 처리방침(12월 16일판) 특별한 돌봄 줄을 되살린 뒤 30일 안내. */
  var OFF = true;
  if (OFF) { on = function () { return false; }; active = function () { return []; }; profHTML = function () { return ''; }; guess = function () { return null; }; open = function () { return false; }; cardHTML = function () { return ''; }; }
  window.DS_SC = { OFF: OFF, FROM: FROM, ITEMS: ITEMS, on: on, active: active, item: item, name: name, profHTML: profHTML, profRead: profRead, click: click, change: change, formHTML: formHTML, formClick: formClick, read: read, text: text, short: short, upcoming: upcoming, guess: guess, fill: fill, open: open, strip: strip, consentHTML: consentHTML, consentOk: consentOk, cardHTML: cardHTML, V: 'sc-2026-12-29' };
})();
