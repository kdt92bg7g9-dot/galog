/* 셈터 미리 보기 — 최고관리자 전용 · 예시 데이터 · 저장 없음(기존 기록을 읽지도 쓰지도 않음) */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var W = function (n) { return '₩' + Math.round(n).toLocaleString('ko-KR'); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var PCT = function (a, b) { return b > 0 ? Math.round(a / b * 100) : 0; };

  /* ---------- 예시 데이터 ---------- */
  var SP = {
    all: { name: '전체', c: 'var(--u-ink)', s: 'var(--u-soft)' },
    me: { name: '나', c: 'var(--s-me)', s: 'var(--s-me-soft)' },
    fam: { name: '우리 가족', c: 'var(--s-fam)', s: 'var(--s-fam-soft)' },
    store: { name: '내 가게', c: 'var(--s-store)', s: 'var(--s-store-soft)' }
  };
  var D = {
    me: { spend: 612000, cats: [['식비', 240000], ['교통', 98000], ['자격증 준비', 180000], ['그 밖', 94000]], plan: { name: '자격증 준비(예시)', dday: 52, budget: 400000, used: 180000 } },
    fam: { income: 4200000, fromStore: 1500000, cats: [['생활비', 2620000, 'var(--s-fam)'], ['경조사비', 450000, 'var(--s-give)'], ['계획', 288000, 'var(--s-plan)']], members: ['나', '배'] },
    store: { sales: [1400000, 1700000, 1500000, 1800000], cost: [900000, 1100000, 950000, 1030000], staff: 1 },
    upcoming: [
      { d: '토', t: '친구 결혼식(예시)', sp: 'fam', k: '주고받은 돈', c: 'var(--s-give)', cs: 'var(--s-give-soft)' },
      { d: 'D-13', t: '매장 장비 구입(예시)', sp: 'store', k: '계획', c: 'var(--s-store)', cs: 'var(--s-store-soft)' },
      { d: 'D-34', t: '가을 가족 여행(예시)', sp: 'fam', k: '계획', c: 'var(--s-plan)', cs: 'var(--s-plan-soft)' }
    ],
    give: [
      { type: '빌린 돈', title: '가족에게 빌린 돈(예시)', borrowed: 2000000, paid: 800000, next: '12월 10일', c: 'var(--u-err)' },
      { type: '경조사', title: '친구 결혼식(예시) · 토요일', sub: '그때 받은 돈 ₩100,000 · 참고', act: '보낸 돈 적기', c: 'var(--s-give)' },
      { type: '대신 낸 돈', title: '모임 저녁(예시)', sub: '4명 중 3명 받음 · ₩90,000 남음', act: '받은 돈 적기', c: 'var(--u-ok)' },
      { type: '용돈', title: '부모님 용돈(예시)', sub: '매달 1일 · 이번 달 보냄', act: '보낸 돈 적기', c: 'var(--s-me)' },
      { type: '선물', title: '조카 생일 선물(예시)', sub: '다음 주 수요일 · 작년에 ₩50,000', act: '보낸 돈 적기', c: 'var(--s-plan)' }
    ],
    trip: { name: '가을 가족 여행(예시)', dday: 34, date: '12월 22일', budget: 760000, items: [['숙소', 180000, 'var(--s-plan)'], ['교통', 108000, 'var(--s-plan-2)']],
      todos: [{ t: '숙소 예약', done: true, s: '₩180,000 · 가족 장부에 남김' }, { t: '여행자 보험 들기', s: '₩24,000 예정 · 가족 장부로', d: '12/1' }, { t: '기차표 사기', s: '날짜는 캘린더에도 보입니다', d: '12/8' }] }
  };
  D.fam.spend = D.fam.cats.reduce(function (a, c) { return a + c[1]; }, 0);
  D.store.cst = D.store.cost.reduce(function (a, b) { return a + b; }, 0);
  D.store.sl = D.store.sales.reduce(function (a, b) { return a + b; }, 0);
  var TOTAL = D.me.spend + D.fam.spend + D.store.cst;

  var S = { sp: 'all', view: 'dash', giveType: '전체' };

  /* ---------- 캘린더 · 공간 꾸미기 (예시 · 이 화면에서만 바뀌고 저장하지 않음) ---------- */
  var EV = [
    ['2026-11-01', 'fam', '부모님 용돈(예시)', '종일', '주고받은 돈', '보낸 돈 적기'],
    ['2026-11-05', 'store', '재료 대금(예시)', '오전', '가게 비용', '비용 적기'],
    ['2026-11-08', 'me', '모임 저녁(예시)', '저녁 7시', '대신 낸 돈', '받은 돈 적기'],
    ['2026-11-12', 'me', '자격증 시험 접수(예시)', '오전 10시', '계획', '쓴 돈 적기'],
    ['2026-11-14', 'store', '주말 매출 정리(예시)', '저녁', '가게 매출', '매출 적기'],
    ['2026-11-19', 'fam', '관리비 납부(예시)', '종일', '가족 장부', '지출 적기'],
    ['2026-11-21', 'fam', '친구 결혼식(예시)', '오후 1시', '주고받은 돈', '보낸 돈 적기'],
    ['2026-11-21', 'store', '주말 매출 정리(예시)', '저녁', '가게 매출', '매출 적기'],
    ['2026-11-25', 'me', '월급날(예시)', '종일', '수입', '수입 적기'],
    ['2026-11-25', 'fam', '카드 대금(예시)', '종일', '가족 장부', '지출 적기'],
    ['2026-11-27', 'me', '구독 결제(예시)', '종일', '고정비', '지출 적기'],
    ['2026-11-30', 'store', '직원 급여(예시)', '종일', '가게 비용', '비용 적기'],
    ['2026-12-01', 'store', '매장 장비 구입(예시)', '종일', '계획', '쓴 돈 적기'],
    ['2026-12-01', 'fam', '여행자 보험 들기(예시)', '종일', '계획', '쓴 돈 적기'],
    ['2026-12-08', 'fam', '기차표 사기(예시)', '종일', '계획', '쓴 돈 적기'],
    ['2026-12-10', 'fam', '빌린 돈 갚는 날(예시)', '종일', '주고받은 돈', '갚은 돈 적기'],
    ['2026-12-22', 'fam', '가을 가족 여행(예시)', '종일', '계획', '쓴 돈 적기']
  ];
  var NOW = new Date(), TODAY = NOW.getFullYear() + '-' + ('0' + (NOW.getMonth() + 1)).slice(-2) + '-' + ('0' + NOW.getDate()).slice(-2);
  var C = { y: 2026, m: 10, sel: '2026-11-21', on: { me: true, fam: true, store: true } };
  if (NOW.getFullYear() === 2026 && NOW.getMonth() >= 10) C.m = NOW.getMonth();
  var ICONS = {
    home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z',
    heart: 'M12 21s-7-4.6-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.4-7 10-7 10z',
    bag: 'M4 9h16l-1 11H5zM8 9V6a4 4 0 0 1 8 0v3',
    star: 'M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z',
    leaf: 'M5 19c0-8 6-14 15-14 0 9-6 15-14 15M5 19l7-7'
  };
  var ICON_NAME = { home: '집', heart: '하트', bag: '가방', star: '별', leaf: '잎' };
  var SWATCH = ['#6E58B8', '#2B4C7E', '#8A5F10', '#94506A', '#3B4699', '#2E7D5B', '#B4532A', '#0F766E', '#52525B'];
  var LOOK = { me: { icon: '', photo: '', color: '' }, fam: { icon: '', photo: '', color: '' }, store: { icon: '', photo: '', color: '' } };
  var ROLES = ['관리', '쓰기', '보기만'];
  var ROLE_SUB = { '관리': '사람 초대 · 권한 바꾸기 · 기록 적기', '쓰기': '기록을 적고 고칠 수 있습니다', '보기만': '장부와 캘린더를 보기만 합니다' };
  var MEM = {
    fam: [{ n: '나', av: '나', role: '관리', me: true }, { n: '배우자(예시)', av: '배', role: '쓰기' }, { n: '첫째(예시)', av: '첫', role: '보기만' }],
    store: [{ n: '나', av: '나', role: '관리', me: true }, { n: '직원(예시)', av: '직', role: '쓰기' }]
  };
  function hexRgb(h) { h = h.replace('#', ''); return [0, 2, 4].map(function (i) { return parseInt(h.substr(i, 2), 16); }); }
  function rgbHex(c) { return '#' + c.map(function (v) { return ('0' + Math.max(0, Math.min(255, Math.round(v))).toString(16)).slice(-2); }).join(''); }
  function lum(c) { var a = c.map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; }
  function ratio(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  /* 고른 색이 바탕에서 잘 안 보이면 글자가 읽히도록 조금 진하게(밝은 화면) · 밝게(어두운 화면) 맞춥니다 */
  function fit(hex, dark) {
    var c = hexRgb(hex), bg = dark ? [26, 26, 30] : [255, 255, 255], to = dark ? [255, 255, 255] : [0, 0, 0];
    for (var i = 0; i < 24 && ratio(c, bg) < 4.5; i++) c = c.map(function (v, k) { return v + (to[k] - v) * 0.12; });
    return rgbHex(c);
  }
  function isDark() { return document.documentElement.getAttribute('data-ds-theme') === 'dark'; }
  function applyColors() {
    var st = document.documentElement.style, dk = isDark();
    ['me', 'fam', 'store'].forEach(function (k) {
      var base = LOOK[k].color;
      if (!base) { st.removeProperty('--s-' + k); st.removeProperty('--s-' + k + '-soft'); if (k === 'store') st.removeProperty('--s-store-2'); return; }
      var c = fit(base, dk), r = hexRgb(c);
      st.setProperty('--s-' + k, c);
      st.setProperty('--s-' + k + '-soft', 'rgba(' + r.join(',') + ',' + (dk ? 0.18 : 0.12) + ')');
      if (k === 'store') st.setProperty('--s-store-2', 'rgba(' + r.join(',') + ',' + (dk ? 0.45 : 0.38) + ')');
    });
  }
  new MutationObserver(applyColors).observe(document.documentElement, { attributes: true, attributeFilter: ['data-ds-theme'] });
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
  function tabOn(t) { [].forEach.call($('tabs').querySelectorAll('button'), function (x) { x.classList.toggle('on', x.getAttribute('data-tab') === t); }); }

  function calHead() {
    return '<button type="button" class="lnk" data-cal="1" style="display:flex;align-items:center;gap:4px;padding:6px 2px;min-height:36px;color:var(--u-ink)"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/></svg>캘린더 ›</button>';
  }
  function vCal() {
    var first = new Date(C.y, C.m, 1), days = new Date(C.y, C.m + 1, 0).getDate(), pad = first.getDay();
    var on = function (e) { return C.on[e[1]]; };
    var key = function (d) { return C.y + '-' + ('0' + (C.m + 1)).slice(-2) + '-' + ('0' + d).slice(-2); };
    var cells = '';
    for (var i = 0; i < pad; i++) cells += '<span></span>';
    for (var d = 1; d <= days; d++) {
      var k = key(d), dow = (pad + d - 1) % 7, evs = EV.filter(function (e) { return e[0] === k && on(e); });
      var cls = k === C.sel ? ' sel' : (k === TODAY ? ' today' : '');
      cells += '<button type="button" class="cd' + cls + (dow === 0 ? ' sun' : dow === 6 ? ' sat' : '') + '" data-day="' + k + '" aria-label="' + (C.m + 1) + '월 ' + d + '일' + (evs.length ? ', 일정 ' + evs.length + '건' : '') + '"><span class="n">' + d + '</span><span class="ds">'
        + evs.map(function (e) { return '<i style="background:' + SP[e[1]].c + '"></i>'; }).join('') + '</span></button>';
    }
    var chips = ['me', 'fam', 'store'].map(function (k) {
      return '<button type="button" class="cchip' + (C.on[k] ? ' on' : '') + '" data-con="' + k + '" aria-pressed="' + C.on[k] + '" style="--c:' + SP[k].c + ';--cs:' + SP[k].s + '">'
        + (C.on[k] ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>' : '<i class="dot" style="background:' + SP[k].c + '"></i>') + SP[k].name + '</button>';
    }).join('');
    var sd = C.sel.split('-'), sdate = new Date(+sd[0], +sd[1] - 1, +sd[2]);
    var list = EV.filter(function (e) { return e[0] === C.sel && on(e); });
    var month = EV.filter(function (e) { return e[0].slice(0, 7) === key(1).slice(0, 7) && on(e); }).length;
    return '<div class="row" style="justify-content:flex-start"><button type="button" class="x" data-back="1" aria-label="뒤로"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><b style="font-size:19px;flex:1">캘린더</b>'
      + '<button type="button" class="x" data-mon="-1" aria-label="지난달" style="font-size:22px">‹</button><b style="font-size:16px;min-width:96px;text-align:center">' + C.y + '년 ' + (C.m + 1) + '월</b><button type="button" class="x" data-mon="1" aria-label="다음 달" style="font-size:22px">›</button></div>'
      + '<div class="cchips">' + chips + '</div>'
      + '<div class="card" style="padding:12px 10px 8px;gap:6px"><div class="cw"><span class="sun">일</span><span>월</span><span>화</span><span>수</span><span>목</span><span>금</span><span class="sat">토</span></div><div class="cg">' + cells + '</div>'
      + '<span class="sub" style="text-align:center">이번 달 골라 본 일정 ' + month + '건</span></div>'
      + '<div class="card"><div class="row"><b style="font-size:16px">' + (+sd[1]) + '월 ' + (+sd[2]) + '일 ' + '일월화수목금토'.charAt(sdate.getDay()) + '요일</b><span class="sub">' + list.length + '건</span></div>'
      + (list.length ? list.map(function (e) { var c = SP[e[1]];
        return '<div class="row" style="border-top:1px solid var(--u-hair);padding-top:10px;gap:12px"><span style="width:4px;align-self:stretch;border-radius:4px;background:' + c.c + '"></span><span style="flex:1;display:flex;flex-direction:column;gap:2px;min-width:0"><b style="font-size:15px">' + esc(e[2]) + '</b><span class="sub">' + esc(e[3]) + ' · <b style="color:' + c.c + '">' + esc(c.name + ' · ' + e[4]) + '</b></span></span>'
          + '<button type="button" class="tag" data-nosave="1" style="border:0;cursor:pointer;min-height:36px;padding:0 12px;color:' + c.c + ';background:' + c.s + '">' + esc(e[5]) + '</button></div>'; }).join('')
        : '<span class="sub">고른 공간에는 이날 일정이 없습니다.</span>')
      + '</div>'
      + '<div class="note"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex:none;margin-top:1px"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg><span>위의 공간 단추로 골라 봅니다. 가족에게는 우리 가족 일정만, 직원에게는 내 가게 일정만 보이고 「나」 일정은 나만 봅니다.</span></div>';
  }
  function vSet() {
    var k = S.sp, c = SP[k], L = LOOK[k];
    var icons = Object.keys(ICONS).map(function (n) { return '<button type="button" class="ib' + (!L.photo && L.icon === n ? ' on' : '') + '" data-icon="' + n + '" aria-label="그림 ' + ICON_NAME[n] + '"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + ICONS[n] + '"/></svg></button>'; }).join('')
      + '<button type="button" class="ib' + (!L.photo && !L.icon ? ' on' : '') + '" data-icon="" aria-label="글자로"><b style="font-size:14px">' + c.name.slice(-2) + '</b></button>';
    var cur = (L.color || '').toLowerCase(), inSw = SWATCH.some(function (h) { return h.toLowerCase() === cur; });
    var sw = SWATCH.map(function (h) { var on = cur === h.toLowerCase(); return '<button type="button" class="sw' + (on ? ' on' : '') + '" data-color="' + h + '" style="background:' + h + '" aria-label="색 ' + h + '" aria-pressed="' + on + '">' + (on ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>' : '') + '</button>'; }).join('')
      + '<label class="sw pick' + (cur && !inSw ? ' on' : '') + '" aria-label="색 직접 고르기"><input type="color" id="colorIn" value="' + (L.color || '#2b4c7e') + '"><span>+</span></label>';
    var mem;
    if (k === 'me') mem = '<div class="card"><b style="font-size:16px">함께 쓰는 사람</b><span class="sub">「나」는 나만 쓰는 공간이라 다른 사람을 초대하지 않습니다. 함께 쓰려면 우리 가족이나 내 가게 공간을 쓰시길 바랍니다.</span></div>';
    else mem = '<div class="card" style="gap:0"><div class="row" style="padding-bottom:8px"><b style="font-size:16px">함께 쓰는 사람</b><button type="button" class="lnk" data-nosave="1" style="min-height:36px;padding:4px">+ 초대하기</button></div>'
      + MEM[k].map(function (m, i) {
        return '<div class="row" style="border-top:1px solid var(--u-hair);padding:10px 0;gap:12px"><span style="width:38px;height:38px;border-radius:50%;background:' + c.s + ';color:' + c.c + ';font-weight:800;display:flex;align-items:center;justify-content:center;flex:none">' + esc(m.av) + '</span>'
          + '<span style="flex:1;display:flex;flex-direction:column;min-width:0"><b style="font-size:15px">' + esc(m.n) + '</b><span class="sub">' + ROLE_SUB[m.role] + '</span></span>'
          + '<select class="role r-' + ROLES.indexOf(m.role) + '" data-mem="' + i + '" aria-label="' + esc(m.n) + ' 권한">' + ROLES.map(function (r) { return '<option' + (r === m.role ? ' selected' : '') + '>' + r + '</option>'; }).join('') + '</select></div>';
      }).join('')
      + '<div class="grid2" style="grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;padding-top:10px;border-top:1px solid var(--u-hair)"><span class="sub"><b>관리</b><br>사람 초대 · 권한 바꾸기</span><span class="sub"><b>쓰기</b><br>기록 적기 · 고치기</span><span class="sub"><b>보기만</b><br>장부 · 캘린더 보기</span></div></div>';
    return '<div class="card" style="gap:12px"><div class="row" style="justify-content:flex-start;gap:14px">' + avatar(k, 72)
      + '<span style="display:flex;flex-direction:column;gap:8px"><b style="font-size:16px">' + c.name + ' 공간 그림</b><span style="display:flex;gap:6px;flex-wrap:wrap"><label class="pill">사진 고르기<input type="file" id="photoIn" accept="image/*" hidden></label>' + (L.photo ? '<button type="button" class="pill" data-nophoto="1">사진 빼기</button>' : '') + '</span></span></div>'
      + '<div style="display:flex;gap:8px;flex-wrap:wrap">' + icons + '</div><span class="sub">미리 보기에서는 고른 사진이 이 화면에만 잠시 보이고, 어디에도 올라가지 않습니다.</span></div>'
      + '<div class="card" style="gap:12px"><div class="row"><b style="font-size:16px">공간 색</b><span class="sub">막대 · 단추 · 캘린더 점에 쓰입니다</span></div><div style="display:flex;flex-wrap:wrap;gap:10px">' + sw + '</div>'
      + (L.color ? '<button type="button" class="lnk" data-color="" style="align-self:flex-start;min-height:36px;padding:4px 0">처음 색으로</button>' : '') + '</div>'
      + mem;
  }


  /* ---------- 공통 ---------- */
  function toast(m) { var t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(t._t); t._t = setTimeout(function () { t.classList.remove('on'); }, 2200); }
  function nosave() { toast('미리 보기에서는 저장하지 않습니다'); }
  function setSpace(k) {
    S.sp = k; S.view = 'dash';
    var c = SP[k]; $('spName').textContent = c.name; topMark();
    document.documentElement.style.setProperty('--sp', k === 'all' ? 'var(--u-acc)' : c.c);
    document.documentElement.style.setProperty('--sp-soft', k === 'all' ? 'var(--u-soft)' : c.s);
    $('tabs').hidden = k === 'all';
    [].forEach.call($('tabs').querySelectorAll('button'), function (b) { b.classList.toggle('on', b.getAttribute('data-tab') === 'dash'); });
    render(); window.scrollTo(0, 0);
  }
  function stack(parts, total) {
    return '<div class="stack" role="img" aria-label="' + esc(parts.map(function (p) { return p[0] + ' ' + PCT(p[1], total) + '퍼센트'; }).join(', ')) + '">'
      + parts.map(function (p, i) { return '<i style="width:' + PCT(p[1], total) + '%;background:' + p[2] + ';animation-delay:' + (i * 0.08) + 's"></i>'; }).join('') + '</div>';
  }
  function legend(parts) { return '<div class="legend">' + parts.map(function (p) { return '<span><b style="background:' + p[2] + '"></b>' + esc(p[0]) + ' ' + W(p[1]) + '</span>'; }).join('') + '</div>'; }
  function ring(pct, size, color, label, center, under) {
    var r = size / 2 - 7, C = 2 * Math.PI * r;
    return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '" role="img" aria-label="' + esc(label) + '" style="flex:none">'
      + '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="var(--u-hair)" stroke-width="10"/>'
      + '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="' + color + '" stroke-width="10" stroke-linecap="round" stroke-dasharray="' + (C * pct / 100).toFixed(1) + ' ' + C.toFixed(1) + '" transform="rotate(-90 ' + size / 2 + ' ' + size / 2 + ')"/>'
      + (center ? '<text x="50%" y="' + (under ? '47%' : '55%') + '" text-anchor="middle" font-size="' + (size > 80 ? 19 : 13) + '" font-weight="800" fill="var(--u-ink)">' + esc(center) + '</text>' : '')
      + (under ? '<text x="50%" y="66%" text-anchor="middle" font-size="11.5" fill="var(--u-ink2)">' + esc(under) + '</text>' : '') + '</svg>';
  }
  function donut() {
    var parts = [['나', D.me.spend, 'var(--s-me)'], ['우리 가족', D.fam.spend, 'var(--s-fam)'], ['내 가게', D.store.cst, 'var(--s-store)']];
    var r = 48, C = 2 * Math.PI * r, off = 0, segs = '';
    parts.forEach(function (p) { var len = C * p[1] / TOTAL; segs += '<circle cx="60" cy="60" r="48" fill="none" stroke="' + p[2] + '" stroke-width="16" stroke-dasharray="' + len.toFixed(1) + ' ' + C.toFixed(1) + '" stroke-dashoffset="' + (-off).toFixed(1) + '"/>'; off += len; });
    return '<svg width="120" height="120" viewBox="0 0 120 120" role="img" aria-label="' + esc(parts.map(function (p) { return p[0] + ' ' + PCT(p[1], TOTAL) + '퍼센트'; }).join(', ')) + '" style="flex:none"><g transform="rotate(-90 60 60)"><circle cx="60" cy="60" r="48" fill="none" stroke="var(--u-hair)" stroke-width="16"/>' + segs + '</g></svg>';
  }
  function upcoming(filter) {
    var xs = D.upcoming.filter(function (u) { return !filter || u.sp === filter; });
    if (!xs.length) return '';
    return '<div class="card"><div class="row"><b class="mid" style="font-size:15px">다가오는 돈 쓸 일</b>' + calHead() + '</div>' + xs.map(function (u) {
      return '<div class="row"><span class="tag" style="min-width:46px;flex:none;text-align:center;color:' + u.c + ';background:' + u.cs + '">' + esc(u.d) + '</span><span style="flex:1;font-size:14.5px">' + esc(u.t) + '</span><span class="sub" style="font-weight:700">' + esc(SP[u.sp].name + ' · ' + u.k) + '</span></div>';
    }).join('') + '</div>';
  }

  /* ---------- 화면 ---------- */
  function vAll() {
    var rows = [['me', D.me.spend, '내 장부 · 계획 1개'], ['fam', D.fam.spend, '가족 장부 · 주고받은 돈 · 계획 1개 · 2명'], ['store', D.store.cst, '매출 ' + W(D.store.sl) + ' · 가게 비용 기준']];
    var mx = Math.max(D.me.spend, D.fam.spend, D.store.cst);
    return '<div class="card" style="flex-direction:row;align-items:center;gap:16px">' + donut()
      + '<div style="display:flex;flex-direction:column;gap:4px;min-width:0"><span class="k">이번 달 전체 지출</span><b class="big" style="font-size:27px">' + W(TOTAL) + '</b><span class="sub">세 공간을 겹치지 않게 합쳤습니다</span></div></div>'
      + rows.map(function (r, i) { var c = SP[r[0]];
        return '<button type="button" class="card link" data-go="' + r[0] + '"><div class="row"><span class="mid" style="display:flex;align-items:center;gap:8px"><i class="dot" style="background:' + c.c + '"></i>' + c.name + '</span><b class="mid">' + W(r[1]) + '</b></div>'
          + '<div class="bar"><i style="width:' + PCT(r[1], mx) + '%;background:' + c.c + ';animation-delay:' + (i * 0.1) + 's"></i></div><span class="sub">' + esc(r[2]) + '</span></button>'; }).join('')
      + upcoming();
  }
  function vMe() {
    var p = D.me.plan, parts = D.me.cats.map(function (c, i) { return [c[0], c[1], ['var(--s-me)', 'var(--s-plan-2)', 'var(--s-plan)', 'var(--u-mid2)'][i]]; });
    return '<div class="card"><div class="row"><span class="k">11월 내 지출</span><span class="chip" style="background:var(--u-hair);color:var(--u-ink2)">나만 봅니다</span></div><b class="big">' + W(D.me.spend) + '</b>' + stack(parts, D.me.spend) + legend(parts) + '</div>'
      + '<button type="button" class="tile" data-plan="me">' + ring(PCT(p.used, p.budget), 52, 'var(--s-plan)', '예산 ' + PCT(p.used, p.budget) + '퍼센트 사용') + '<span style="display:flex;flex-direction:column"><b style="font-size:15px">' + esc(p.name) + '</b><span class="sub">D-' + p.dday + ' · 예산 ' + W(p.budget) + ' 중 ' + W(p.used) + '</span></span></button>'
      + widgets('me');
  }
  function vFam() {
    var f = D.fam, left = f.income - f.spend, parts = f.cats.slice();
    return '<div class="card"><div class="row"><span class="k">11월 남은 돈</span><span class="sub">수입 ' + W(f.income) + '</span></div><b class="big">' + W(left) + '</b>'
      + stack(parts.concat([['남은 돈', left, 'transparent']]), f.income) + legend(parts)
      + '<div class="row" style="background:var(--s-store-soft);border-radius:10px;padding:8px 10px;font-size:13px;justify-content:flex-start"><b style="color:var(--s-store);white-space:nowrap;flex:none">내 가게에서</b><span>생활비로 옮긴 ' + W(f.fromStore) + '이 수입에 들어 있습니다</span></div></div>'
      + '<div class="card"><div class="row"><b style="font-size:15px">이번 달 가족 일정과 돈</b>' + calHead() + '</div><div class="tl"><span class="rail"></span><span class="now"></span>'
      + '<span class="pt" style="left:30%;background:var(--s-fam)"></span><span class="pt" style="left:56%;background:var(--s-give)"></span>'
      + '<span class="lb" style="left:4px">오늘</span><span class="lb" style="left:22%;color:var(--s-fam)">목 · 관리비 납부</span><span class="lb" style="left:52%;color:var(--s-give)">토 · 친구 결혼식</span></div></div>'
      + widgets('fam');
  }
  function widgets(sp) {
    var w = '<div class="row" style="margin-top:2px"><b style="font-size:15px">내 위젯</b><button type="button" class="lnk" data-nosave="1">위젯 편집</button></div><div class="grid2">';
    if (sp === 'fam') w += '<button type="button" class="tile" data-plan="fam">' + ring(38, 44, 'var(--s-plan)', '가을 여행 예산 38퍼센트') + '<span style="display:flex;flex-direction:column"><b style="font-size:14.5px">가을 여행</b><span class="sub">D-34 · 예산 38%</span></span></button>';
    w += '<button type="button" class="tile" data-give="1"><span class="ic" style="background:var(--s-give-soft);color:var(--s-give)">' + (sp === 'fam' ? '3건' : '2건') + '</span><span style="display:flex;flex-direction:column"><b style="font-size:14.5px">주고받은 돈</b><span class="sub">' + (sp === 'fam' ? '갚을 돈 1건 · 경조사 1건' : '용돈 · 선물') + '</span></span></button>';
    if (sp === 'me') w += '<button type="button" class="tile" data-nosave="1"><span class="ic" style="background:var(--s-me-soft);color:var(--s-me)">₩</span><span style="display:flex;flex-direction:column"><b style="font-size:14.5px">고정비</b><span class="sub">구독 3개 · ₩41,000</span></span></button>';
    w += '<button type="button" class="add" data-nosave="1"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>위젯 더하기 · 고정비 · 분류별 예산 · 납부일</button></div>';
    return w;
  }
  function vStore() {
    var s = D.store, mx = Math.max.apply(null, s.sales), prof = s.sl - s.cst;
    var bars = s.sales.map(function (v, i) { return '<div style="display:flex;gap:4px;align-items:flex-end;justify-content:center;height:100%"><span style="width:16px;height:' + PCT(v, mx) + '%;background:var(--s-store);border-radius:4px 4px 0 0"></span><span style="width:16px;height:' + PCT(s.cost[i], mx) + '%;background:var(--s-store-2);border-radius:4px 4px 0 0"></span></div>'; }).join('');
    return '<div class="card"><div class="grid2" style="grid-template-columns:repeat(3,minmax(0,1fr))"><span style="display:flex;flex-direction:column"><span class="sub">매출</span><b class="mid">' + W(s.sl) + '</b></span><span style="display:flex;flex-direction:column"><span class="sub">비용</span><b class="mid">' + W(s.cst) + '</b></span><span style="display:flex;flex-direction:column"><span class="sub">영업이익</span><b class="mid" style="color:var(--s-store)">' + W(prof) + '</b></span></div>'
      + '<div role="img" aria-label="주별 매출과 비용" style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;align-items:end;height:120px;border-bottom:1px solid var(--u-hair);padding:0 6px">' + bars + '</div>'
      + '<div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));font-size:12px;color:var(--u-ink2);text-align:center"><span>1주</span><span>2주</span><span>3주</span><span>4주</span></div>'
      + '<div class="legend" style="grid-template-columns:auto auto;justify-content:start;gap:4px 14px"><span><b style="background:var(--s-store)"></b>매출</span><span><b style="background:var(--s-store-2)"></b>비용</span></div></div>'
      + '<div class="card" style="border:2px solid var(--s-fam)"><b class="mid">생활비로 가져가기</b><div class="row"><span style="flex:1;background:var(--s-store-soft);border-radius:12px;padding:10px;text-align:center;font-size:13px"><b style="color:var(--s-store)">내 가게</b><br>가져간 돈</span>'
      + '<svg width="34" height="16" viewBox="0 0 34 16" aria-hidden="true"><path d="M2 8h26" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M22 2l8 6-8 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'
      + '<span style="flex:1;background:var(--s-fam-soft);border-radius:12px;padding:10px;text-align:center;font-size:13px"><b style="color:var(--s-fam)">우리 가족</b><br>수입</span></div>'
      + '<span class="sub">가게 비용으로 세지 않고, 가족 장부 수입으로 한 번만 남깁니다. 이번 달 ' + W(D.fam.fromStore) + '.</span><button type="button" class="btn" style="background:var(--s-fam);color:var(--u-on)" data-nosave="1">가져간 돈 적기</button></div>'
      + upcoming('store');
  }
  function vGive() {
    var types = ['전체', '경조사', '빌린 돈', '대신 낸 돈', '용돈', '선물'];
    var xs = D.give.filter(function (g) { return S.giveType === '전체' || g.type === S.giveType; });
    var debt = D.give[0];
    var head = '<div class="row" style="justify-content:flex-start"><button type="button" class="x" data-back="1" aria-label="뒤로"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><b style="font-size:19px">주고받은 돈</b></div>'
      + '<div class="chips">' + types.map(function (t) { return '<button type="button" data-gt="' + t + '"' + (t === S.giveType ? ' class="on"' : '') + '>' + t + '</button>'; }).join('') + '</div>'
      + '<div class="grid2"><div class="card" style="gap:2px"><span class="sub">받을 돈</span><b class="mid pos" style="font-size:21px">₩90,000</b><span class="sub">1명 · 대신 낸 돈</span></div><div class="card" style="gap:2px"><span class="sub">갚을 돈</span><b class="mid neg" style="font-size:21px">' + W(debt.borrowed - debt.paid) + '</b><span class="sub">1건 · 빌린 돈</span></div></div>';
    var body = xs.map(function (g) {
      if (g.borrowed) {
        var p = PCT(g.paid, g.borrowed);
        return '<div class="card hl"><div class="row" style="justify-content:flex-start"><span class="tag" style="color:' + g.c + ';background:var(--u-soft)">' + g.type + '</span><b class="mid">' + esc(g.title) + '</b></div>'
          + '<div class="row" style="font-size:14px"><span>빌린 돈 <b>' + W(g.borrowed) + '</b></span><span>갚은 돈 <b>' + W(g.paid) + '</b></span></div>'
          + '<div class="bar" style="height:12px" role="img" aria-label="빌린 돈의 ' + p + '퍼센트를 갚음"><i style="width:' + p + '%;background:var(--u-ink)"></i></div>'
          + '<div class="row" style="font-size:13.5px"><span>남은 돈 <b>' + W(g.borrowed - g.paid) + '</b></span><b class="neg">다음 갚을 날 ' + esc(g.next) + '</b></div>'
          + '<button type="button" class="btn" data-nosave="1">갚은 돈 적기 → 가족 장부로</button></div>';
      }
      return '<div class="card" style="flex-direction:row;align-items:center;gap:12px;padding:14px 16px"><span class="tag" style="color:' + g.c + ';background:var(--u-soft)">' + g.type + '</span><span style="flex:1;display:flex;flex-direction:column;min-width:0"><b style="font-size:15px">' + esc(g.title) + '</b><span class="sub">' + esc(g.sub) + '</span></span><button type="button" class="lnk" data-nosave="1">' + esc(g.act) + '</button></div>';
    }).join('');
    return head + body + '<div class="note"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex:none;margin-top:1px"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg><span>사람 이름·계좌는 가족 공간에서도 나만 봅니다. 빌린 돈 기록은 참고용이며 법적 증빙이 아닙니다.</span></div>';
  }
  function vPlan() {
    var t = D.trip, used = t.items.reduce(function (a, b) { return a + b[1]; }, 0), done = t.todos.filter(function (x) { return x.done; }).length;
    return '<div class="row" style="justify-content:flex-start"><button type="button" class="x" data-back="1" aria-label="뒤로"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><b style="font-size:19px">' + esc(t.name) + '</b></div>'
      + '<div class="card" style="flex-direction:row;align-items:center;gap:16px">' + ring(PCT(done, t.todos.length), 96, 'var(--s-plan)', '할 일 ' + t.todos.length + '개 중 ' + done + '개 끝남', done + '/' + t.todos.length, '할 일')
      + '<div style="display:flex;flex-direction:column;gap:6px"><span class="chip" style="align-self:flex-start;color:var(--s-plan);background:var(--s-plan-soft)">D-' + t.dday + ' · ' + esc(t.date) + '</span><span class="sub">공간</span><b style="display:flex;align-items:center;gap:6px;font-size:15px"><i class="dot" style="width:10px;height:10px;background:var(--s-fam)"></i>우리 가족 · 2명</b></div></div>'
      + '<div class="card"><div class="row"><b style="font-size:15px">예산</b><span style="font-size:14px"><b>' + W(used) + '</b> / ' + W(t.budget) + '</span></div>' + stack(t.items, t.budget) + legend(t.items) + '</div>'
      + '<div class="list">' + t.todos.map(function (x) {
        return '<div class="li"><span style="width:22px;height:22px;border-radius:50%;flex:none;' + (x.done ? 'background:var(--s-plan);display:flex;align-items:center;justify-content:center' : 'border:2px solid var(--u-hair2)') + '">' + (x.done ? '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>' : '') + '</span>'
          + '<span class="t"><span style="font-size:15.5px">' + esc(x.t) + '</span><span class="sub" style="font-weight:700">' + esc(x.s) + '</span></span>' + (x.d ? '<span class="chip" style="background:var(--u-hair);color:var(--u-ink2)">' + x.d + '</span>' : '') + '</div>';
      }).join('') + '</div>'
      + '<button type="button" class="btn" style="background:var(--s-plan);color:var(--u-on)" data-nosave="1">쓴 돈 적기 → 가족 장부로</button>'
      + '<button type="button" class="lnk" data-newplan="1" style="align-self:center">새 계획 만들기</button>';
  }
  function vTab(name) {
    return '<div class="card" style="align-items:center;text-align:center;padding:32px 16px"><b class="mid">' + esc(name) + '</b><span class="sub">미리 보기에서는 대시보드만 볼 수 있습니다.</span></div>';
  }

  function render() {
    var v;
    if (S.view === 'give') v = vGive();
    else if (S.view === 'plan') v = vPlan();
    else if (S.view === 'cal') v = vCal();
    else if (S.view === 'settings') v = vSet();
    else if (S.view !== 'dash') v = vTab({ manage: '관리', report: '보고서', settings: '설정' }[S.view]);
    else v = ({ all: vAll, me: vMe, fam: vFam, store: vStore })[S.sp]();
    $('view').innerHTML = v;
    $('fab').hidden = S.view !== 'dash';
  }

  /* ---------- 시트 ---------- */
  function openSheet(html, top) { $('sheet').innerHTML = html; var w = $('sheetWrap'); w.classList.toggle('top', !!top); w.hidden = false; var f = $('sheet').querySelector('button,input'); if (f) f.focus(); }
  function closeSheet() { $('sheetWrap').hidden = true; }
  var X = '<button type="button" class="x" data-close="1" aria-label="닫기"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>';
  function sheetSpaces() {
    var rows = [['all', TOTAL, '세 공간을 합쳐서'], ['me', D.me.spend, '나만 봅니다'], ['fam', D.fam.spend, MEM.fam.length + '명이 함께 씁니다'], ['store', D.store.cst, MEM.store.length + '명이 함께 씁니다']];
    openSheet('<div class="sh-h"><b>어느 공간을 보시겠습니까?</b>' + X + '</div>' + rows.map(function (r) { var c = SP[r[0]];
      return '<button type="button" class="opt' + (S.sp === r[0] ? ' on' : '') + '" data-sp="' + r[0] + '" style="--sp:' + c.c + ';--sp-soft:' + c.s + '">' + (r[0] === 'all' ? '<span class="ic" style="width:44px;height:44px;border-radius:12px;background:conic-gradient(var(--s-me) 0 8%,var(--s-fam) 8% 50%,var(--s-store) 50% 100%);flex:none"></span>' : avatar(r[0], 44))
        + '<span style="flex:1;display:flex;flex-direction:column"><b style="font-size:17px">' + c.name + '</b><span class="sub">' + esc(r[2]) + '</span></span><b style="font-size:15px">' + W(r[1]) + '</b></button>'; }).join('')
      + '<button type="button" class="add" style="grid-column:auto" data-nosave="1">공간 더하기</button><p class="sub" style="text-align:center;margin:0">공간마다 기록은 섞이지 않고, 「전체」에서만 합쳐 봅니다.</p><button type="button" class="lnk" data-look="1" style="align-self:center;color:var(--u-ink);text-decoration:underline">공간 그림 · 색 · 함께 쓰는 사람 바꾸기 ›</button>', true);
  }
  function sheetAdd() {
    var o = [['지출', '장보기·외식·관리비', 'var(--s-fam)'], ['수입', '월급·용돈·환급', 'var(--u-ok)'], ['주고받은 돈', '경조사·빌린 돈·대신 낸 돈', 'var(--s-give)'], ['계획에 쓴 돈', '고른 계획의 예산에서 빠집니다', 'var(--s-plan)'], ['가게 매출·비용', '내 가게 공간에 남습니다', 'var(--s-store)']];
    openSheet('<span class="grip"></span><div class="sh-h"><b>무엇을 적으시겠습니까?</b>' + X + '</div>' + o.map(function (x) {
      return '<button type="button" class="opt" data-nosave="1"><i class="dot" style="background:' + x[2] + '"></i><span style="flex:1;display:flex;flex-direction:column"><b style="font-size:16.5px">' + x[0] + '</b><span class="sub">' + x[1] + '</span></span></button>'; }).join('')
      + '<p class="sub" style="text-align:center;margin:2px 0 0">홈의 한 줄 기록으로 적어도 같은 곳에 들어갑니다</p>');
  }
  function sheetNewPlan(sp) {
    sp = sp || 'fam';
    var seg = ['me', 'fam', 'store'].map(function (k) { var c = SP[k], to = { me: '내 장부로', fam: '가족 장부로', store: '가게 비용으로' }[k];
      return '<button type="button" data-psp="' + k + '"' + (k === sp ? ' class="on"' : '') + ' style="--c:' + c.c + ';--cs:' + c.s + '"><i class="dot" style="background:' + c.c + '"></i><b style="font-size:15px">' + c.name + '</b><span class="sub" style="font-size:12px">' + to + '</span></button>'; }).join('');
    openSheet('<span class="grip"></span><div class="sh-h"><b>새 계획</b>' + X + '</div>'
      + '<div class="fld"><span style="font-size:14.5px;font-weight:700">어느 공간의 계획입니까?</span><div class="seg">' + seg + '</div></div>'
      + '<div class="fld"><label for="pn">어떤 계획입니까?</label><input id="pn" type="text" placeholder="계획 이름을 직접 적습니다" autocomplete="off"><span class="sub">할 일과 예산 항목은 만든 뒤 원하는 만큼 직접 더합니다.</span></div>'
      + '<div class="grid2"><div class="fld"><label for="pd">목표일</label><input id="pd" type="text" placeholder="예: 12월 22일"></div><div class="fld"><label for="pb">예산</label><input id="pb" type="text" inputmode="numeric" placeholder="예: 760000"></div></div>'
      + '<button type="button" class="btn" data-nosave="1">계획 만들기</button>');
  }

  /* ---------- 내 계정 · 로그아웃 (실제로 작동) ---------- */
  var ME = { name: '', email: '' }, SB = null;
  function initial() { var n = ME.name || ME.email || '·'; return n.charAt(0).toUpperCase(); }
  function sheetAccount() {
    var mode = (window.DS_THEME && DS_THEME.get()) || 'dark';
    var I = {
      user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
      bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0',
      sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2M12 20v2M4 12H2M22 12h-2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5',
      help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17h.01',
      doc: 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6',
      out: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10'
    };
    var ic = function (d) { return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>'; };
    var row = function (href, d, t, sub) { return '<a class="ac-row" href="' + href + '">' + ic(d) + '<span style="flex:1;display:flex;flex-direction:column"><b>' + t + '</b>' + (sub ? '<span class="sub">' + sub + '</span>' : '') + '</span><span aria-hidden="true">›</span></a>'; };
    var seg = [['light', '밝게'], ['dark', '어둡게'], ['system', '기기대로']].map(function (m) { return '<button type="button" data-theme="' + m[0] + '"' + (mode === m[0] ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + '>' + m[1] + '</button>'; }).join('');
    openSheet('<div class="sh-h" style="align-items:flex-start"><span style="display:flex;gap:14px;align-items:center;min-width:0"><span class="ac-av big">' + esc(initial()) + '</span><span style="display:flex;flex-direction:column;gap:3px;min-width:0"><b style="font-size:18px">' + esc(ME.name || '이름 없음') + '</b><span class="sub" style="overflow-wrap:anywhere">' + esc(ME.email) + '</span><span class="tag" style="align-self:flex-start;color:var(--u-acc);background:var(--u-soft)">최고관리자</span></span></span>' + X + '</div>'
      + '<div class="ac-list">'
      + row('/account.html', I.user, '내 계정', '이름 · 이메일 · 비밀번호 · 탈퇴')
      + row('/account.html#notif', I.bell, '알림 설정', '받을 알림 고르기')
      + '<div class="ac-row" style="cursor:default">' + ic(I.sun) + '<b style="flex:1">화면</b><span class="ac-seg">' + seg + '</span></div>'
      + row('/support.html', I.help, '도움말 · 문의')
      + row('/policies/terms.html', I.doc, '이용약관')
      + row('/policies/privacy.html', I.doc, '개인정보 처리방침')
      + '</div><button type="button" class="btn" id="logoutBtn" style="background:var(--u-surf);color:var(--u-ink);border:1.5px solid var(--u-hair2);gap:8px">' + ic(I.out) + '로그아웃</button>', true);
  }

  /* ---------- 누르기 ---------- */
  document.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) { if (e.target === $('sheetWrap')) closeSheet(); return; }
    if (b.id === 'spBtn') return sheetSpaces();
    if (b.id === 'acBtn') return sheetAccount();
    if (b.hasAttribute('data-theme')) { if (window.DS_THEME) DS_THEME.set(b.getAttribute('data-theme')); [].forEach.call(b.parentNode.children, function (x) { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); return; }
    if (b.id === 'logoutBtn') { b.disabled = true; b.textContent = '로그아웃하는 중입니다'; var go = function () { location.replace('/welcome.html'); }; try { SB.auth.signOut().then(go, go); } catch (x) { go(); } return; }
    if (b.id === 'fab') return sheetAdd();
    if (b.hasAttribute('data-close')) return closeSheet();
    if (b.hasAttribute('data-sp')) { closeSheet(); return setSpace(b.getAttribute('data-sp')); }
    if (b.hasAttribute('data-go')) return setSpace(b.getAttribute('data-go'));
    if (b.hasAttribute('data-tab')) { S.view = b.getAttribute('data-tab'); [].forEach.call($('tabs').querySelectorAll('button'), function (x) { x.classList.toggle('on', x === b); }); return render(); }
    if (b.hasAttribute('data-give')) { S.view = 'give'; S.giveType = '전체'; render(); return window.scrollTo(0, 0); }
    if (b.hasAttribute('data-gt')) { S.giveType = b.getAttribute('data-gt'); return render(); }
    if (b.hasAttribute('data-plan')) { if (b.getAttribute('data-plan') === 'fam') { S.view = 'plan'; render(); return window.scrollTo(0, 0); } return nosave(); }
    if (b.hasAttribute('data-back')) { S.view = 'dash'; tabOn('dash'); return render(); }
    if (b.hasAttribute('data-cal')) { C.on = S.sp === 'all' ? { me: true, fam: true, store: true } : { me: S.sp === 'me', fam: S.sp === 'fam', store: S.sp === 'store' }; S.view = 'cal'; render(); return window.scrollTo(0, 0); }
    if (b.hasAttribute('data-con')) { var ck = b.getAttribute('data-con'); C.on[ck] = !C.on[ck]; return render(); }
    if (b.hasAttribute('data-mon')) { C.m += +b.getAttribute('data-mon'); if (C.m < 0) { C.m = 11; C.y--; } if (C.m > 11) { C.m = 0; C.y++; } return render(); }
    if (b.hasAttribute('data-day')) { C.sel = b.getAttribute('data-day'); return render(); }
    if (b.hasAttribute('data-look')) { closeSheet(); if (S.sp === 'all') setSpace('fam'); S.view = 'settings'; tabOn('settings'); render(); return window.scrollTo(0, 0); }
    if (b.hasAttribute('data-icon')) { LOOK[S.sp].icon = b.getAttribute('data-icon'); LOOK[S.sp].photo = ''; topMark(); return render(); }
    if (b.hasAttribute('data-nophoto')) { LOOK[S.sp].photo = ''; topMark(); return render(); }
    if (b.hasAttribute('data-color')) { LOOK[S.sp].color = b.getAttribute('data-color'); applyColors(); topMark(); return render(); }
    if (b.hasAttribute('data-newplan')) return sheetNewPlan(S.sp === 'all' ? 'fam' : S.sp);
    if (b.hasAttribute('data-psp')) { [].forEach.call(b.parentNode.children, function (x) { x.classList.toggle('on', x === b); }); return; }
    if (b.hasAttribute('data-nosave')) { if (!$('sheetWrap').hidden && b.classList.contains('btn')) closeSheet(); return nosave(); }
  });
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.id === 'photoIn' && t.files && t.files[0]) {
      if (!/^image\//.test(t.files[0].type)) return toast('그림 파일만 고를 수 있습니다');
      LOOK[S.sp].photo = URL.createObjectURL(t.files[0]); topMark(); return render();
    }
    if (t.id === 'colorIn') { LOOK[S.sp].color = t.value; applyColors(); topMark(); return render(); }
    if (t.hasAttribute && t.hasAttribute('data-mem')) {
      var list = MEM[S.sp], i = +t.getAttribute('data-mem'), was = list[i].role;
      list[i].role = t.value;
      if (!list.some(function (m) { return m.role === '관리'; })) { list[i].role = was; render(); return toast('관리하는 사람이 한 명은 있어야 합니다'); }
      render(); return toast(list[i].n + ': ' + t.value + ' · 미리 보기라 저장하지 않습니다');
    }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('sheetWrap').hidden) closeSheet(); });

  /* ---------- 최고관리자만 ---------- */
  function deny() { location.replace('/'); }
  function show() { $('gate').hidden = true; $('app').hidden = false; setSpace('all'); }
  (async function () {
    try {
      if (!window.supabase) return deny();
      var sb = window.supabase.createClient('https://rnyfvhttbqkuaixotloc.supabase.co', 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-');
      SB = sb;
      var s = await sb.auth.getSession();
      if (!(s && s.data && s.data.session)) return location.replace('/login.html?next=' + encodeURIComponent(location.pathname));
      var a = await sb.rpc('datasmith_is_super_admin');
      if (!(a && a.data === true)) return deny();
      var u = s.data.session.user || {}, md = u.user_metadata || {};
      ME.email = u.email || ''; ME.name = String(md.display_name || md.full_name || md.name || (ME.email.split('@')[0]) || '');
      $('acBtn').textContent = initial();
      show();
    } catch (err) { deny(); }
  })();
})();
