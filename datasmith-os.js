/* ============================================================
   가록 엔진 — 홈 위젯 · Dock · 앱 런처 · 통합 알림 · 통합 검색 · 개인화 설정
   · 모든 데이터는 로그인한 회원 본인 것만 조회합니다 (RLS + security invoker RPC).
   · 앱 실행 권한은 서버 함수(my_service_access)로 판정하고, 없는 앱은 잠금 상태로 표시합니다.
   · 개인 설정/실행 기록은 datasmith_user_prefs 에 회원별로 저장되어 기기와 관계없이 유지됩니다.
   ============================================================ */
(function () {
  var SB_URL = 'https://rnyfvhttbqkuaixotloc.supabase.co';
  var SB_KEY = 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-';
  var APPS = [
    { key: 'asset', ti: '가계부', kw: ['가계부', '자산관리', '감가상각'], kwx: ['수입·지출', '한 달 예산', '처분 손익', '구독·고정비', '중고 시세', '영수증 보관'], name: '가계부', ko: '가계부', lbl: '가계부 · 자산관리', cd: '#D2694F', cl: '#A8432F', desc: '함께 사용하는 가계부', url: '/ledger/' },
    { key: 'pet', ti: '다이어리', kw: ['건강기록', '예방접종', '산책'], kwx: ['체중', '사료·급여', '함께 쓰기', '통계'], name: '다이어리', ko: '다이어리', lbl: '반려동물 · 건강기록', cd: '#D2694F', cl: '#A8432F', desc: '반려동물 라이프 · 케어 기록', url: '/pet/' },
    { key: 'cv', ti: '이력서', kw: ['이력서', '포트폴리오', 'PDF 저장'], kwx: ['영문 번역', '공유 코드', '조회 기록'], name: '이력서', ko: '이력서·포트폴리오', lbl: '이력서 · 포트폴리오', cd: '#C0CE7A', cl: '#5F6E1E', desc: '이력서 · 포트폴리오', url: '/cv/#/admin' },
    { key: 'workout', ti: '스포츠', kw: ['운동기록', '루틴', '분석'], kwx: ['동작 영상', '체성분'], name: '스포츠', ko: '스포츠', lbl: '운동기록 · 분석', cd: '#F0A58F', cl: '#9A3D2B', desc: '종합 운동 기록 · 분석', url: '/workout/' },
    { key: 'envelope', ti: '경조사', kw: ['경조사', '축의금', '부의금'], kwx: ['주소록', '답례', '분석', '한 번에 불러오기'], name: 'Envelope', ko: 'Envelope', lbl: '경조사 · 축의·부의', cd: '#D79AAE', cl: '#94506A', desc: '경조사 장부 · 주고받은 경조사비', url: '/ledger/' },
    { key: 'business', ti: '매출·손익', kw: ['매출', '손익', '재고'], kwx: ['고정비', '세금 계산', '거래처', '보고서'], name: 'Business', ko: 'Business', lbl: '매출 · 손익 관리', cd: '#E8B04B', cl: '#8A5F10', desc: '매출 · 손익 · 업종별 관리', url: '/ledger/' },
    /* 계획서(2026-11-16): 플랜과 관계없이 모든 회원 · 한국어판만(아래에서 영어판이면 뺍니다) */
    { key: 'project', ti: '계획서', kw: ['계획서', '여행 준비', '이사 준비'], kwx: ['출산 준비', '결혼 준비', '이직 준비', '함께 계획하기'], name: 'Project', ko: '계획서', lbl: '계획서 · 큰 일 준비', cd: '#9AA6F2', cl: '#3B4699', desc: '여행 · 이사 · 결혼 준비 같은 큰 일의 할 일 · 예산', url: '/ledger/' }
  ];
  var MERGED = { business: 1, project: 1, envelope: 1 };   /* 2026-11-19 대표 지시: 가계부 · 계획서 · 매출·손익 · 캘린더를 하나로 묶음 — 홈과 메뉴에는 가계부 하나만(묶은 화면 /ledger/). 계획서 · 매출·손익 화면은 지우지 않고 메뉴에서만 뺌 */
  var WIDGETS_ON = false;
  var OPEN_APPS = {};
  var TIER_KO = { free: '입문', plus: '견습', premium: '숙련', elite: '달인', master: '명장', business: 'Business', super: '장인' };
  var WIDGETS = [
    { key: 'clock', tag: '시계 · 날짜' },
    { key: 'today', tag: '오늘 할 일' },
    { key: 'member', tag: '플랜 상태' },
    { key: 'notif', tag: '알림 요약' },
    { key: 'fav', tag: '즐겨찾는 앱' },
    { key: 'recent', tag: '최근 연 앱' }
  ];
  var DEFAULTS = {
    theme: 'system', accent: '#E3C98F', dock: true, tz: 'Asia/Seoul',
    widgets: { clock: true, today: true, member: true, notif: true, fav: true, recent: true },
    widgetOrder: ['clock', 'today', 'fav', 'member', 'notif', 'recent'],
    favs: [], dockHide: [], recent: {}
  };
  var N_OLD = /칭호|크레딧|공방|챌린지|이용 권한이 추가됐습니다|무료 체험|체험이 (시작|끝)|DATASMITH에 오신 것을 환영|플랜/;   /* 2026-11-20 대표 「저거 왜 뜨는 거야」: 플랜 · 체험 · 옛 DATASMITH 환영 알림도 화면에서만 감춤 */
  function oldUnread(a) { return (a || []).filter(function (n) { return !n.read_at && hideOld([n]).length === 0; }).length; }   /* 2026-11-19 대표 지시: 걷어낸 기능의 옛 알림은 화면에서만 감춤(저장된 알림은 그대로) */
  function hideOld(a) { return (a || []).filter(function (n) { return !N_OLD.test(String(n.title || '')) && !/^\/(workshop|community)(\/|$)/.test(String(n.href || '')); }); }
  function fixN(a) { var f = window.DS_NAME_FIX; return f ? a.map(function (n) { n.title = f(n.title); n.body = f(n.body); return n; }) : a; }
  var uid = '', TODAY = { done: false, items: [] };
  var sb = null, P = null, mem = null, access = {}, notifs = [], unread = 0, email = '';
  var SVC_KO = { asset: '가계부', pet: '다이어리', cv: '이력서', business: '매출·손익 (Business)', workout: '스포츠', envelope: '경조사 (Envelope)', project: '계획서 (Project)', os: '가록' };
  var nfilter = 'all';
  var SVC6 = ['asset', 'pet', 'cv', 'workout', 'business', 'envelope', 'project'];
  var KO_ONLY = true;   /* 2026-11-16: 계획서도 영어판에 엽니다 */
  if (!KO_ONLY) APPS = APPS.filter(function (a) { return a.key !== 'project'; });
  var NF_IN = { envelope: 'asset', business: 'asset', project: 'asset' }, NF_KO = { asset: '가계부', pet: '다이어리', cv: '이력서', workout: '스포츠' };   /* 2026-11-19: 주고받은 돈 · 매출 · 계획 알림은 가계부로 묶어 보여 줍니다(저장된 알림은 그대로) */
  function nkey(n) { var k = NF_IN[n.svc] || n.svc; return NF_KO[k] ? k : 'os'; }
  function nmatch(n, k) { return k === 'all' || nkey(n) === k; }   /* 가록 = 공통 알림(가입 알림·공지 등, 서비스 구분이 없는 것 포함) */
  function toast(msg) {
    var t = document.getElementById('os-toast'); if (!t) return;
    t.textContent = msg; t.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.hidden = true; }, 4000);
  }
  function toggleFav(key) {
    var f = (P.favs || []).slice(); var i = f.indexOf(key);
    if (i >= 0) f.splice(i, 1); else f.push(key);
    P.favs = f; renderAll();                    // 즉시 반영
    sb.rpc('upsert_os_prefs', { p_prefs: P }).then(function (r) {
      if (r && r.error) toast('즐겨찾기를 저장하지 못했습니다 — ' + r.error.message);
    }).catch(function () { toast('즐겨찾기를 저장하지 못했습니다. 연결 상태를 확인해 주시길 바랍니다.'); });
  }
  var ICO = {
    pin: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z"/></svg>',
    play: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><polygon points="6 3 20 12 6 21 6 3"/></svg>',
    dot: '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" stroke="none"><circle cx="12" cy="12" r="4"/></svg>',
    grid: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>',
    gear: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h0a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h0a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v0a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>'
  };
  var $ = function (id) { return document.getElementById(id); };
  var booted = false, loadSeq = 0;
  function hideOv() { var ov = $('ov'); if (ov) ov.classList.add('hide'); }
  function ovError(kind, detail) {        // 무한 로딩 금지 — 원인별 안내 + 재시도
    var ov = $('ov'); if (!ov) return;
    var sp = $('ov-spin'); if (sp) sp.style.display = 'none';
    $('ov-msg').textContent = kind === 'auth' ? '로그인 상태를 확인하지 못했습니다' : '가록을 열지 못했습니다';
    var e = $('ov-err'); if (e) e.hidden = false;
    var d = $('ov-errdetail');
    if (d) d.textContent = detail || (kind === 'auth' ? '다시 로그인해 주시길 바랍니다.' : '인터넷 연결을 확인해 주시길 바랍니다.');
    var r = $('ov-retry'); if (r) r.onclick = function () { location.reload(); };
  }
  function errKind(err) {                 // 네트워크 오류와 인증·서버 오류를 구분
    var m = String((err && (err.message || err.error_description || err)) || '');
    if (/Failed to fetch|NetworkError|network|fetch/i.test(m)) return 'net';
    if (/PGRST202|404|Not Found|schema cache/i.test(m)) return 'rpc';
    if (/JWT|401|403|auth|token/i.test(m)) return 'auth';
    return 'generic';
  }
  function showDataError(err) {           // 초기화 후 데이터 조회 실패 — 화면 위 배너로 안내
    var b = $('os-err'); if (!b) return;
    var k = errKind(err), m = String((err && err.message) || '');
    /* 2단계 인증 코드를 넣기 전(MFA_REQUIRED)에는 오류 띠를 띄우지 않고, 코드를 넣은 뒤 저절로 다시 불러옵니다(2026-11-20) */
    if (/MFA_REQUIRED/i.test(m)) { b.hidden = true; showDataError.n = (showDataError.n || 0) + 1; if (showDataError.n < 60) setTimeout(load, 3000); return; }
    $('os-errtxt').textContent =
      k === 'net' ? '네트워크 문제로 서비스 정보를 불러오지 못했습니다. 연결 상태를 확인해 주시길 바랍니다.' :
      k === 'rpc' ? '필요한 기능이 아직 준비되지 않았습니다. 잠시 뒤 다시 시도해 주시길 바랍니다.' :
      k === 'auth' ? '로그인이 만료됐습니다. 다시 로그인해 주시길 바랍니다.' :
      '서비스 정보를 불러오지 못했습니다 — ' + m;
    b.hidden = false;
    $('os-errretry').onclick = function () { b.hidden = true; load(); };
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function merge(a, b) { var r = clone(a); Object.keys(b || {}).forEach(function (k) { r[k] = b[k]; }); return r; }

  /* ---------- 설정 적용 · 저장 ---------- */
  function applyTheme() { /* 홈의 OS 설정(화면 모드·Dock 표시)은 없앴습니다. 화면 모드는 공통 DS_THEME(기본 다크) 한 곳만 따릅니다. 저장돼 있던 P.theme 값은 지우지 않고 쓰지만 않습니다 */ }
  /* v2.74.3: 설정 저장 — 순간적인 네트워크 끊김(iPhone "Load failed")이면 잠시 뒤 두 번까지 다시 시도하고, 그래도 안 되면 쉬운 말로 안내합니다. (같은 값을 덮어쓰는 저장이라 반복해도 안전) */
  function pushPrefs(n) {
    var netErr = function (m) { return /Load failed|Failed to fetch|NetworkError|network/i.test(String(m || '')); };
    var again = function () { if (n < 2) setTimeout(function () { pushPrefs(n + 1); }, 1200 * (n + 1)); else toast('설정을 저장하지 못했습니다. 연결이 안정되면 다시 해 주시길 바랍니다.'); };
    sb.rpc('upsert_os_prefs', { p_prefs: P }).then(function (r) {
      if (r && r.error) { if (netErr(r.error.message)) again(); else toast('설정을 저장하지 못했습니다 — ' + r.error.message); }
    }).catch(function () { again(); });
  }
  function savePrefs(patch) {
    P = merge(P, patch);
    applyTheme();
    renderAll();
    pushPrefs(0);
  }

  /* ---------- 시간 표시 ---------- */
  function rel(ts) {
    if (!ts) return '';
    var d = Date.now() - new Date(ts).getTime(), m = Math.floor(d / 60000);
    if (m < 1) return '방금';
    if (m < 60) return m + '분 전';
    if (m < 1440) return Math.floor(m / 60) + '시간 전';
    return Math.floor(m / 1440) + '일 전';
  }
  /* 시간대: 계정 설정(P.tz)에 저장되어 바꾸기 전까지 유지됩니다. 기본 KST. 'auto' 는 기기 시간대. */
  var TZS = [['Asia/Seoul', 'KST', '한국 표준시', '+9'], ['Asia/Tokyo', 'JST', '일본 표준시', '+9'], ['Asia/Shanghai', 'CST', '중국 표준시', '+8'], ['Asia/Singapore', 'SGT', '싱가포르 표준시', '+8'],
    ['Asia/Dubai', 'GST', '걸프 표준시', '+4'], ['UTC', 'UTC', '협정 세계시 (GMT)', '+0'], ['Europe/London', 'GMT/BST', '영국', '+0/+1'], ['Europe/Paris', 'CET/CEST', '중부 유럽', '+1/+2'],
    ['America/New_York', 'EST/EDT', '미국 동부', '-5/-4'], ['America/Chicago', 'CST/CDT', '미국 중부', '-6/-5'], ['America/Los_Angeles', 'PST/PDT', '미국 서부', '-8/-7'], ['Australia/Sydney', 'AEST/AEDT', '시드니', '+10/+11']];
  function tzId() { var t = P && P.tz; if (t === 'auto') { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Seoul'; } catch (e) { return 'Asia/Seoul'; } } return t && TZS.some(function (x) { return x[0] === t; }) ? t : 'Asia/Seoul'; }
  function tzShort() { var id = tzId(), r = TZS.filter(function (x) { return x[0] === id; })[0]; return r ? r[1] : id; }
  function tzParts(ts) {
    try {
      var f = new Intl.DateTimeFormat('en-GB', { timeZone: tzId(), hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' }), o = {};
      f.formatToParts(ts ? new Date(ts) : new Date()).forEach(function (x) { o[x.type] = x.value; }); return o;
    } catch (e) { var d = ts ? new Date(ts) : new Date(); return { year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate(), weekday: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()], hour: d.getHours(), minute: d.getMinutes(), second: d.getSeconds() }; }
  }
  var WKK = { Sun: '일', Mon: '월', Tue: '화', Wed: '수', Thu: '목', Fri: '금', Sat: '토' };
  function clockTxt() { var o = tzParts(), z = function (n) { n = String(n); return n.length < 2 ? '0' + n : n; }; return z(o.hour) + ':' + z(o.minute) + ':' + z(o.second); }
  function dateTxt() { var o = tzParts(); return o.year + '년 ' + (+o.month) + '월 ' + (+o.day) + '일 (' + (WKK[o.weekday] || '') + ') · ' + tzShort(); }

  /* ---------- 앱 상태 판정 ---------- */
  function appState(key) {
    var st = { ok: access[key] === true, label: '', cls: 'lk' };
    if (st.ok) { st.label = '이용 가능'; st.cls = 'ok'; return st; }
    if (mem && mem.status === 'revoked') { st.label = '관리자가 사용 중지함'; return st; }
    if (mem && mem.tier && mem.tier !== 'free' && mem.status !== 'active' && mem.status !== 'grandfathered') { st.label = '이용이 제한됨'; return st; }
    st.label = '플랜 업그레이드 필요'; return st;
  }
  function launch(key) {
    var app = APPS.filter(function (a) { return a.key === key; })[0];
    if (!app) return;
    function proceed() {
      var rec = clone(P.recent || {}); rec[key] = new Date().toISOString();
      P.recent = rec;
      pushPrefs(0);
      location.href = app.url;
    }
    function denied() {   // 무반응 금지 — 런처를 열고 이유를 반드시 안내한다
      openPanel('os-launcher');
      try { var q = $('os-q'); if (q) { q.value = ''; renderLauncher(''); } } catch (e) {}
      toast(app.name + ' — 이용 권한이 없습니다. 플랜을 업그레이드하거나 이용 코드를 입력해 주시길 바랍니다.');
    }
    /* v3.33.0: 소개 박스 없이 바로 들어갑니다. 구독 중이 아니면 「구독 중인 서비스가 아닙니다」 창(service-intro.js) */
    if (window.DS_intro && !launch._intro) { launch._intro = true; setTimeout(function () { launch._intro = false; }, 400); window.DS_intro.open(key, { onGo: proceed, access: access[key] === true ? true : (access[key] === false && key !== 'business' && !(mem && mem.status === 'revoked') ? false : undefined), tier: mem && mem.tier ? (TIER_KO[mem.tier] || mem.tier) : '' }); return; }
    if (!sb) { openPanel('os-launcher'); toast('연결 상태를 확인하고 다시 해 주시길 바랍니다.'); return; }
    if (access[key] === true) { proceed(); return; }
    if (launch._busy) return; launch._busy = true;
    // 권한 판정이 없거나 실패했으면 서버에 다시 확인 — 클릭이 조용히 죽는 일이 없게 한다
    sb.rpc('has_service_access', { p_service: key }).then(function (r) {
      launch._busy = false;
      if (r && r.error) { proceed(); return; }   // 네트워크·서버 오류는 '권한 없음'이 아님 — 서비스 화면의 권한 검사가 재시도·안내를 담당
      access[key] = (r && r.data) === true;
      if (access[key] === true) proceed(); else denied();
    }).catch(function () { launch._busy = false; proceed(); });
  }

  /* ---------- 렌더링 ---------- */
  function renderBar() {
    var t = mem && mem.tier ? (TIER_KO[mem.tier] || mem.tier) : '-';
    $('os-tierbadge').textContent = t;
    $('os-bmail').textContent = email;
    $('os-unread').textContent = unread > 99 ? '99+' : unread;
    $('os-unread').className = 'dot' + (unread > 0 ? ' on' : '');
  }
  function wRow(icon, label, meta, href) {
    return '<button type="button" class="wrow" data-href="' + esc(href) + '"><em>' + icon + ' ' + esc(label) + '</em><small>' + esc(meta) + '</small></button>';
  }
  function renderWidgets() {
    var order = P.widgetOrder || DEFAULTS.widgetOrder;
    var html = '';
    order.forEach(function (k) {
      if (P.widgets && P.widgets[k] === false) return;
      if (k === 'clock') {
        html += '<div class="os-w" data-w="clock"><span class="wtag">지금</span><div class="clock" id="os-clock">' + clockTxt() + '</div><div class="wsub" id="os-date">' + esc(dateTxt()) + '</div>'
          + ctl(k) + '</div>';
      } else if (k === 'today') {
        var trows = TODAY.items.slice(0, 6).map(function (it) { return wRow(it.ico, it.label, it.meta, it.href); }).join('');
        html += '<div class="os-w" data-w="today"><span class="wtag">오늘 할 일</span>'
          + (TODAY.done ? (trows || '<div class="empty">오늘은 챙길 일이 없습니다.</div>') : '<div class="empty">챙길 일을 확인하고 있습니다…</div>')
          + ctl(k) + '</div>';
      } else if (k === 'member') {
        var stTxt = !mem ? '정보 없음' : mem.status === 'grandfathered' ? '기존 이용자 · 전체 서비스' : mem.status === 'revoked' ? '권한 회수됨' : mem.status === 'canceled' ? '해지됨' : '활성';
        html += '<div class="os-w" data-w="member"><span class="wtag">플랜</span><div class="wbig">' + esc(mem && mem.tier ? (TIER_KO[mem.tier] || mem.tier) : '-') + '</div>'
          + '<div class="wsub">' + esc(stTxt) + ' · 이용 가능 앱 ' + APPS.filter(function (a) { return access[a.key]; }).length + '/' + APPS.length + '</div>'
          + '<button type="button" class="wrow" data-href="/account.html"><em>플랜 관리</em><small>→</small></button>'
          + ctl(k) + '</div>';
      } else if (k === 'notif') {
        var rows = notifs.slice(0, 4).map(function (n) {
          return wRow(n.read_at ? '' : ICO.dot, n.title, rel(n.created_at), 'n:' + n.id);
        }).join('');
        html += '<div class="os-w" data-w="notif"><span class="wtag">알림</span>'
          + (rows || '<div class="empty">새 알림이 없습니다.</div>')
          + '<button type="button" class="wrow" data-href="#notif"><em>알림 보기</em><small>' + unread + '건 안 읽음</small></button>'
          + ctl(k) + '</div>';
      } else if (k === 'fav') {
        var frows = (P.favs || []).map(function (key) {
          var a = APPS.filter(function (x) { return x.key === key; })[0]; if (!a) return '';
          return '<div class="wrowwrap">' + wRow(ICO.pin, a.name, appState(key).ok ? '열기' : '잠김', 'a:' + key)
            + '<button type="button" class="pinbtn on" data-fav="' + key + '" aria-label="' + a.name + ' 즐겨찾기 해제">' + ICO.pin + '</button></div>';
        }).join('');
        html += '<div class="os-w" data-w="fav"><span class="wtag">즐겨찾는 앱</span>'
          + (frows || '<div class="empty">즐겨찾기에 추가한 앱이 여기에 보입니다.</div>') + ctl(k) + '</div>';
      } else if (k === 'recent') {
        var rkeys = Object.keys(P.recent || {}).sort(function (a, b) { return new Date(P.recent[b]) - new Date(P.recent[a]); }).slice(0, 4);
        var rrows = rkeys.map(function (key) {
          var a = APPS.filter(function (x) { return x.key === key; })[0]; if (!a) return '';
          return wRow(ICO.play, a.name, rel(P.recent[key]), 'a:' + key);
        }).join('');
        html += '<div class="os-w" data-w="recent"><span class="wtag">최근 연 앱</span>'
          + (rrows || '<div class="empty">아직 연 앱이 없습니다.</div>') + ctl(k) + '</div>';
      }
    });
    $('os-widgets').innerHTML = html;
    $('os-widgets').classList.toggle('editing', $('os-widgets').classList.contains('editing'));
  }
  /* 오늘 할 일 — 이용 중인 서비스의 내 데이터만 읽기 전용으로 조회(각 서비스 앱이 쓰는 방식·RLS 그대로). 항목별 실패는 그 항목만 생략하고, 화면 밖으로 보내지 않습니다. */
  function ymd(d) { var z = function (n) { return (n < 10 ? '0' : '') + n; }; return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()); }
  function dLeft(s) { var a = String(s).slice(0, 10).split('-'); if (a.length < 3) return NaN; var t = new Date(); t.setHours(0, 0, 0, 0); return Math.round((new Date(+a[0], +a[1] - 1, +a[2]) - t) / 864e5); }
  function dTxt(n) { return n < 0 ? (-n) + '일 지남' : n === 0 ? '오늘' : 'D-' + n; }
  function won0(n) { return Math.round(n).toLocaleString('ko-KR') + '원'; }
  function appUrl(key) { var a = APPS.filter(function (x) { return x.key === key; })[0]; return a ? a.url : '/'; }
  function loadToday() {
    var seq = ++loadSeq2, out = [], jobs = [];
    var now = new Date(), t0 = ymd(now), t7 = ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 7));
    function job(key, fn) { if (access[key] !== true) return; jobs.push(Promise.resolve().then(fn).catch(function (e) { try { console.warn('[today:' + key + ']', e && e.message || e); } catch (x) {} })); }
    function add(order, ico, label, meta, key) { out.push({ o: order, ico: ico, label: label, meta: meta, href: appUrl(key) }); }
    job('business', function () {
      return sb.from('biz_bills').select('direction,title,amount,paid_amount,due_date').lte('due_date', t7).order('due_date').limit(200).then(function (r) {
        if (r.error) throw r.error;
        var g = { payable: [], receivable: [] };
        (r.data || []).forEach(function (b) { var rest = (+b.amount || 0) - (+b.paid_amount || 0); if (rest > 0 && g[b.direction]) g[b.direction].push({ rest: rest, days: dLeft(b.due_date) }); });
        [['payable', '줄 돈'], ['receivable', '받을 돈']].forEach(function (d, i) {
          var a = g[d[0]]; if (!a.length) return;
          var sum = a.reduce(function (x, y) { return x + y.rest; }, 0), late = a.filter(function (y) { return y.days < 0; }).length;
          add(10 + i, ICO.dot, d[1] + ' ' + a.length + '건 · ' + won0(sum), late ? '기한 지난 ' + late + '건' : '7일 안', 'business');
        });
      });
    });
    job('pet', function () {
      return sb.schema('datasmith_pet').from('user_state').select('payload').eq('user_id', uid).maybeSingle().then(function (r) {
        if (r.error) throw r.error;
        var pl = r.data && r.data.payload; if (!pl) return;
        var pets = Array.isArray(pl.pets) ? pl.pets : [], st = pl.store || {};
        pets.forEach(function (p) {
          var b = st[p.id] || (p.id === pl.activePetId ? pl : null), vax = b && Array.isArray(b.vax) ? b.vax : [];
          vax.forEach(function (v) {
            if (!v || !v.date) return;
            var nx = v.nextDue ? new Date(v.nextDue) : (v.months ? new Date(v.date) : null); if (!nx) return;
            if (!v.nextDue) nx.setMonth(nx.getMonth() + (+v.months || 0));
            if (isNaN(nx.getTime())) return;
            var d = dLeft(ymd(nx)); if (isNaN(d) || d > 7) return;
            add(20 + d / 1000, ICO.dot, (p.name || '반려동물') + ' · ' + (v.name || '예방접종'), dTxt(d), 'pet');
          });
        });
      });
    });
    job('workout', function () {
      var key = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][now.getDay()], st = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
      return Promise.all([sb.from('wk_plans').select('split').maybeSingle(), sb.from('wk_sessions').select('id').gte('started_at', st).limit(1)]).then(function (rs) {
        if (rs[0].error) throw rs[0].error;
        var pl = ((rs[0].data && rs[0].data.split) || []).filter(function (x) { return x.day === key && x.parts && x.parts.length; })[0];
        if (!pl || (!rs[1].error && rs[1].data && rs[1].data.length)) return;   /* 오늘 이미 기록했으면 생략 */
        add(30, ICO.play, '오늘 운동 · ' + pl.parts.join('/'), '계획', 'workout');
      });
    });
    job('envelope', function () {
      return sb.from('envelope_entries').select('person,kind,kind_label,event_date,direction').gte('event_date', t0).lte('event_date', t7).order('event_date').limit(50).then(function (r) {
        if (r.error) throw r.error;
        var K = { wedding: '결혼', funeral: '장례', baby: '돌잔치·출산', birthday: '생신·환갑', housewarm: '집들이·개업', etc: '기타' };
        (r.data || []).slice(0, 3).forEach(function (e) { add(40 + dLeft(e.event_date) / 1000, ICO.dot, String(e.person || '') + ' ' + (e.kind === 'etc' && e.kind_label ? e.kind_label : (K[e.kind] || '경조사')), dTxt(dLeft(e.event_date)), 'envelope'); });
      });
    });
    job('cv', function () {
      return sb.schema('datasmith_cv').from('info_requests').select('id', { count: 'exact', head: true }).eq('owner_id', uid).neq('status', 'resolved').then(function (r) {
        if (r.error) throw r.error;
        if (r.count > 0) add(50, ICO.dot, '정보 요청 ' + r.count + '건 대기', '확인하기', 'cv');
      });
    });
    return Promise.all(jobs).then(function () {
      if (seq !== loadSeq2) return;
      out.sort(function (a, b) { return a.o - b.o; });
      TODAY = { done: true, items: out }; renderWidgets();
    });
  }
  var loadSeq2 = 0;
  function ctl(k) {
    return '<div class="wctl"><button type="button" data-wup="' + k + '">↑ 위로</button><button type="button" data-wdown="' + k + '">↓ 아래로</button><button type="button" data-whide="' + k + '">숨기기</button></div>';
  }
  var APPICO = {
    asset: '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><rect x="4" y="12.5" width="4.4" height="8" rx="1"/><rect x="9.8" y="8" width="4.4" height="12.5" rx="1"/><rect x="15.6" y="3.5" width="4.4" height="17" rx="1"/></svg>',
    pet: '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><ellipse cx="12" cy="15.8" rx="4.6" ry="3.9"/><circle cx="6.2" cy="11.2" r="2"/><circle cx="9.9" cy="8.2" r="2.1"/><circle cx="14.1" cy="8.2" r="2.1"/><circle cx="17.8" cy="11.2" r="2"/></svg>',
    cv: '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M6 2h8l5 5v15H6V2zm2.5 10.2h7v1.8h-7v-1.8zm0 3.6h7v1.8h-7v-1.8z"/></svg>',
    workout: '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M3 9.5h2V7h2v10H5v-2.5H3zm18 0h-2V7h-2v10h2v-2.5h2zM8 11h8v2H8z"/></svg>',
    envelope: '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zm1.6 2.3L12 12.1l6.4-4.8H5.6z"/></svg>',
    business: '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M9 3h6a1 1 0 0 1 1 1v2h4a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h4V4a1 1 0 0 1 1-1zm1 2v1h4V5h-4zm-6 7v6h16v-6h-7v1.5h-2V12H4z"/></svg>'
  };
  /* 앱 바로가기 칸: 서비스 이름 대신 대표 키워드 3개, 나머지는 「+n」을 누르면 펼쳐져요(펼친 상태는 이 화면에서만 기억) */
  var kwOpen = {};
  function kwHtml(a) {
    var k = a.kw || [], x = a.kwx || [], open = !!kwOpen[a.key];
    if (!k.length) return '<span class="lbl">' + esc(a.name) + '</span><span class="kl">' + esc(a.lbl || '') + '</span>';
    return '<span class="kws">' + k.map(function (t) { return '<span class="kw">' + esc(t) + '</span>'; }).join('')
      + (open ? x.map(function (t) { return '<span class="kw x">' + esc(t) + '</span>'; }).join('') : '')
      + (x.length ? '<span class="kw more" data-kwmore="' + a.key + '" title="' + (open ? '접기' : '키워드 더 보기') + '">' + (open ? '접기' : '+' + x.length) + '</span>' : '') + '</span>';
  }
  var dockEdit = false;
  /* 넓은 화면(960px 이상)에서 캘린더가 보이면, 서비스 바로가기를 인사말 아래 왼쪽 칸으로 옮깁니다(대표 지시 2026-11-12).
     좁은 화면이거나 캘린더가 없으면 원래 자리(인사말·캘린더 아래 가운데)로 돌려놓습니다. */
  function placeDock() {
    try {
      var d = $('os-dock'), l = document.querySelector('.os-hero-l'), h = document.querySelector('.os-hero'), c = $('ds-cal');
      if (!d || !l || !h) return;
      var side = window.matchMedia('(min-width:960px)').matches && c && !c.hidden && !c.classList.contains('ds-cal-away') && !c.classList.contains('ds-cal-sheet');   /* v3.28.0: 캘린더가 벽 달력 속에 있으면 홈은 공방만 */
      if (side && d.parentNode !== l) l.appendChild(d);
      else if (!side && d.parentNode === l) h.parentNode.insertBefore(d, h.nextSibling);
      d.classList.toggle('side', !!side);
    } catch (e) {}
  }
  try {
    window.addEventListener('resize', placeDock);
    document.addEventListener('DOMContentLoaded', function () { var c = $('ds-cal'); if (c && window.MutationObserver) new MutationObserver(placeDock).observe(c, { attributes: true, attributeFilter: ['hidden', 'class'] }); placeDock(); });
  } catch (e) {}
  function renderDock() {
    placeDock();
    /* 모바일 「편집」 단추를 인사 문장 줄에 맞추기 위한 위치값 */
    try { var ld = $('os-lede'), mn = $('os-main'); if (ld && mn) mn.style.setProperty('--lede-top', Math.max(0, ld.offsetTop + (ld.offsetHeight - 30) / 2) + 'px'); } catch (e) {}
    var d = $('os-dock');
    d.classList.toggle('hide', P.dock === false);
    var cur = location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '');
    var hid = P.dockHide || [];
    d.classList.toggle('editing', !!dockEdit);
    /* 화면 가운데 큼직한 서비스 마크 줄: 올리면 그 마크만 떠오르고 빛이 번지며 나머지는 물러나요(자체 디자인 — 특정 OS 의 독 모양·확대 방식을 따라 하지 않습니다) */
    var tile = function (a) {
      var st = appState(a.key), isH = hid.indexOf(a.key) >= 0, ti = esc(a.ti || a.name);
      var mk = '<span class="mi">' + ((window.DS_LOGO && window.DS_LOGO.mark ? window.DS_LOGO.mark(a.key, 56) : '') || APPICO[a.key] || esc(a.ko.charAt(0))) + '</span><span class="tip">' + ti + '</span>';
      if (dockEdit) return '<button type="button" class="dk mc ed' + (isH ? ' off' : '') + '" data-dkedit="' + a.key + '" aria-label="' + ti + (isH ? ' 바로가기에 추가' : ' 바로가기에서 빼기') + '" style="--scd:' + a.cd + ';--scl:' + a.cl + '">' + mk + '<span class="bdg">' + (isH ? '+' : '−') + '</span></button>';
      var pinned = (P.favs || []).indexOf(a.key) >= 0;
      var ran = P.recent && P.recent[a.key] && (Date.now() - new Date(P.recent[a.key]).getTime() < 30 * 60000);
      return '<button type="button" class="dk mc' + (st.ok ? '' : ' lk') + (pinned ? ' pinned' : '') + (ran ? ' running' : '') + '" data-app="' + a.key + '" aria-label="' + ti + ' — ' + esc((a.kw || []).join(', ')) + '" style="--scd:' + a.cd + ';--scl:' + a.cl + '">' + mk + '<span class="run"></span></button>';
    };
    var shown = APPS.filter(function (a) { return !MERGED[a.key] && (dockEdit || hid.indexOf(a.key) < 0); }), catOf = {};
    (window.DS_SERVICES || []).forEach(function (x) { if (x.cat) catOf[x.key] = x.cat; });
    var groups = (window.DS_CATS || []).map(function (c) { return shown.filter(function (a) { return catOf[a.key] === c.key; }); }).filter(function (g) { return g.length; });
    var rest = shown.filter(function (a) { return !catOf[a.key]; }); if (rest.length) groups.push(rest);
    groups = shown.length ? [shown] : [];   /* 서비스 순서는 어디서나 A·P·C·W·E·B(운영 규칙) — 분류별로 묶으면 순서가 달라져 한 줄로 둡니다 */
    d.classList.remove('grouped', 'g1', 'g2'); d.classList.add('mac');
    d.innerHTML = '<div class="shelf">' + groups.map(function (g) { return g.map(tile).join(''); }).join('<i class="sep" aria-hidden="true"></i>')
      + '</div>'
      /* 바로가기 편집 단추: 타일 줄과 겹치지 않게 그 아래 따로 둔 작은 알약(v3.14.55) */
      + (dockEdit ? '<button type="button" class="dkx on" data-dkdone="1"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>완료</button>'
        : '<button type="button" class="dkx" data-dkpen="1" aria-label="바로가기 편집"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>바로가기 편집</button>');

  }
  /* 튜토리얼에서 「바로가기 직접 정하기」를 누르면 편집 모드를 바로 켜 줘요(고른 즉시 내 계정에 저장, 「완료」로 마침) */
  window.DS_dockEdit = function () {
    if (P.dock === false) savePrefs({ dock: true });
    dockEdit = true; renderDock();
    var d = $('os-dock'); if (d) try { d.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {}
    toast('홈에 두고 싶은 서비스를 눌러 켜고 꺼 보시길 바랍니다. 누르는 즉시 저장되고, 다 정했으면 「완료」를 눌러 주시길 바랍니다.');
  };
  function renderLauncher(q) {
    q = (q || '').toLowerCase();
    var rows = APPS.filter(function (a) { return !MERGED[a.key]; }).filter(function (a) { return !q || (a.name + ' ' + a.ko + ' ' + a.desc).toLowerCase().indexOf(q) >= 0; }).map(function (a) {
      var st = appState(a.key);
      return '<button type="button" class="app ' + st.cls + '" data-app="' + a.key + '">'
        + '<span class="an">' + esc(a.name) + '</span><span class="ad">' + esc(a.desc) + '</span>'
        + '<span class="st">' + esc(st.label) + '</span>'
        + '<span class="pinbtn card' + ((P.favs || []).indexOf(a.key) >= 0 ? ' on' : '') + '" data-fav="' + a.key + '" role="button" aria-label="' + a.name + ' 즐겨찾기">' + ICO.pin + '</span>'
        + (st.ok ? '' : '<span class="ad"><a href="/account.html#plans" style="color:inherit">플랜 업그레이드 →</a></span>')
        + '</button>';
    }).join('');
    $('os-apps').innerHTML = rows || '<div class="empty" style="color:var(--mid);font-size:12.5px">검색 결과가 없습니다.</div>';
  }
  /* 브라우저 알림 — 알림 센터 맨 위 한 줄 + 가입 직후 한 번 묻기 (datasmith-webpush.js) */
  function pushRow() {
    var box = $('os-nfilter'); if (!box || !window.DS_WEBPUSH) return;
    var row = $('os-pushrow');
    if (!row) {
      row = document.createElement('div'); row.id = 'os-pushrow'; row.className = 'os-pushrow'; box.parentNode.insertBefore(row, box);
      row.addEventListener('click', function (e) {
        if (!e.target.closest('[data-pushon]')) return;
        var b = e.target.closest('[data-pushon]'); b.disabled = true; b.textContent = '켜는 중…';
        window.DS_WEBPUSH.enable(sb, uid).then(function (r) {
          toast(r.ok ? '브라우저 알림을 켰습니다. 알림 종류는 알림 설정에서 바꿀 수 있습니다.' : r.why === 'denied' ? '브라우저에서 알림이 허용되지 않았습니다.' : '알림을 켜지 못했습니다. 잠시 뒤 다시 해 주시길 바랍니다.');
          pushRow();
        });
      });
    }
    window.DS_WEBPUSH.status().then(function (st) {
      /* 홈 화면에 따로 추가한 앱(예: 홈과 Pet)은 휴대폰이 서로 다른 앱으로 보아 알림 허용도 따로입니다.
         그래도 알림은 계정으로 보내므로 한 곳만 켜 두면 모든 서비스 알림을 그 앱으로 받습니다 — 이미 받는 곳이 있으면 그렇게 알려 줍니다(2026-11-13 대표 지시) */
      /* 예전 키로 켜 둔 기기: 이미 허용해 둔 상태라 다시 묻지 않고 새 키로 조용히 다시 켭니다. 안 되면 「다시 켜기」 단추가 남습니다 */
      if (st === 'stale' && !pushRow._renew) { pushRow._renew = 1; window.DS_WEBPUSH.enable(sb, uid).then(function (r) { if (r && r.ok) pushRow(); }, function () {}); }
      if (st === 'off') {
        sb.from('datasmith_push_subs').select('endpoint', { count: 'exact', head: true }).eq('user_id', uid).then(function (q) {
          if (q && !q.error && q.count > 0 && row.querySelector('[data-pushon]')) {
            row.innerHTML = '<span>이미 다른 곳(이 휴대폰의 다른 가록 앱이나 다른 기기)에서 알림을 받고 있습니다. 모든 서비스의 알림이 그곳으로 가므로 여기서는 켜지 않아도 됩니다. 같은 휴대폰에서 또 켜면 알림이 두 번 올 수 있습니다</span><button type="button" data-pushon>이 앱에서도 켜기</button>';
          }
        }, function () {});
      }
      row.innerHTML = st === 'on' ? '<span>브라우저 알림이 켜져 있습니다. 새 알림은 조금 늦게 올 수 있습니다</span>'
        : st === 'stale' ? '<span>알림을 보내는 방식이 바뀌어, 이 기기에서 알림을 한 번 다시 켜야 합니다. 다시 켜기 전에는 이 기기로 알림이 오지 않습니다</span><button type="button" data-pushon>알림 다시 켜기</button>'
        : st === 'off' ? '<span>브라우저 알림을 켜면 새 알림을 이 기기로도 받습니다. 조금 늦게 올 수 있습니다</span><button type="button" data-pushon>알림 켜기</button>'
        : '<span>' + esc(window.DS_WEBPUSH.hint(st)) + '</span>';
    });
  }
  function askPush() {
    try {
      if (!window.DS_WEBPUSH || !uid) return;
      /* 예전 알림 키로 켜 둔 기기는 화면을 열 때 새 키로 조용히 다시 켭니다(이미 허용한 기기라 다시 묻지 않음, 2026-11-13) */
      try { window.DS_WEBPUSH.status().then(function (st0) { if (st0 === 'stale') window.DS_WEBPUSH.enable(sb, uid); }, function () {}); } catch (e0) {}
      var key = 'ds.push.ask.' + uid, created = Date.parse(window.DS_user && window.DS_user.created_at);
      if (localStorage.getItem(key) || !created || Date.now() - created > 14 * 864e5) return;   // 가입한 지 2주 안 된 계정에게만, 한 번만
      var tries = 0, quiet = 0;
      (function wait() {
        if (++tries > 160) return;
        var busy = window.__dsNotice === 'pending' || window.__dsNotice === 'shown' || document.getElementById('ds-tour') || document.querySelector('.os-panel.show');
        quiet = busy ? 0 : quiet + 1;
        if (quiet < 3) { setTimeout(wait, 1500); return; }   // 공지·튜토리얼이 끝나고 잠시 조용할 때
        window.DS_WEBPUSH.status().then(function (st) {
          if (st !== 'off' || Notification.permission !== 'default') { try { localStorage.setItem(key, 'skip'); } catch (e) {} return; }
          var c = document.createElement('div'); c.id = 'os-pushask'; c.className = 'os-pushask'; c.setAttribute('role', 'dialog'); c.setAttribute('aria-label', '브라우저 알림 안내');
          c.innerHTML = '<b>브라우저 알림을 받아 보시겠습니까?</b><p>공지, 기록 알림, 이번 주 목표 같은 새 알림이 오면 브라우저 알림으로 알려드립니다. 알림 종류는 알림 설정에서 언제든 바꾸거나 끌 수 있습니다.</p><div><button type="button" class="pri" data-ok>알림 받기</button><button type="button" data-no>나중에</button></div>';
          document.body.appendChild(c);
          function done(v) { try { localStorage.setItem(key, v); } catch (e) {} c.remove(); }
          c.querySelector('[data-no]').onclick = function () { done('later'); };
          c.querySelector('[data-ok]').onclick = function () {
            window.DS_WEBPUSH.enable(sb, uid).then(function (r) { done(r.ok ? 'on' : 'tried'); toast(r.ok ? '브라우저 알림을 켰습니다.' : r.why === 'denied' ? '알림을 허용하지 않았습니다. 알림 센터에서 다시 켤 수 있습니다.' : '알림을 켜지 못했습니다. 알림 센터에서 다시 해 볼 수 있습니다.'); pushRow(); });
          };
        });
      })();
    } catch (e) {}
  }
  /* 알림 본문은 첫 문장만 — 「더 보기」를 누르면 전체가 펼쳐집니다 */
  /* 알림의 서비스 표시: 홈 바로가기와 같은 한글 이름 + 마크(A/·B/…), 공통 알림은 「/」 */
  function nfApp(k) { for (var i = 0; i < APPS.length; i++) if (APPS[i].key === k) return APPS[i]; return null; }
  function nfName(k) { k = NF_IN[k] || k; return NF_KO[k] || '공통'; }
  function nfMark(k) { if (k === 'all') return ''; k = NF_IN[k] || k; var a = NF_KO[k] ? nfApp(k) : null; return '<span class="nmk nmk-dot" style="background:' + ((a && a.cl) || '#1A1A1D') + '" aria-hidden="true"></span>'; }
  var nOpen = {};
  function firstSentence(t) { t = String(t || '').replace(/\s+/g, ' ').trim(); var m = /^.{6,}?(?:[.!?。](?=\s|$)|(?:요|다|죠)\.(?=\s|$))/.exec(t); var o = m ? m[0] : t; return o.length > 70 ? o.slice(0, 68).trim() + '…' : o; }
  function renderNotifs() {
    pushRow();
    var fbox = $('os-nfilter');
    if (fbox) {
      fbox.innerHTML = ['all', 'os', 'asset', 'pet', 'cv', 'workout'].filter(function (k) { return k === 'all' || k === 'asset' || k === 'pet' || notifs.some(function (n) { return nmatch(n, k); }); })   /* 가계부 · 다이어리 칩은 알림이 없어도 늘 보입니다(2026-11-19 대표 지적 「가계부 알림이 없어」) */.map(function (k) {
        var cnt = notifs.filter(function (n) { return !n.read_at && nmatch(n, k); }).length;  /* 읽지 않은 알림 수 */
        return '<button type="button" class="nf' + (nfilter === k ? ' on' : '') + (cnt > 0 ? ' has' : '') + '" data-nf="' + k + '"' + (k === 'all' ? '' : ' aria-label="' + esc(nfName(k)) + ' 알림" title="' + esc(nfName(k)) + '"') + '>' + nfMark(k, 28) + '<span class="nfl">' + (k === 'all' ? '전체' : nfName(k)) + '</span>' + (cnt > 0 ? '<i>' + cnt + '</i>' : '') + '</button>';
      }).join('');
    }
    var list = notifs.filter(function (n) { return nmatch(n, nfilter); });
    var rows = list.map(function (n) {
      return '<button type="button" class="nrow' + (n.read_at ? '' : ' unread') + '" data-notif="' + n.id + '" data-href="' + esc(n.href || '/') + '">'
        + '<div class="nb"><div class="nt">' + esc(n.title) + '</div>'
        + (n.body ? (function () { var full = String(n.body), one = firstSentence(full), more = one.length < full.trim().length, op = !!nOpen[n.id]; return '<div class="nbody' + (op ? '' : ' one') + '">' + esc(op || !more ? full : one) + (more ? ' <span class="nmore" data-nmore="' + n.id + '">' + (op ? '접기' : '더 보기') + '</span>' : '') + '</div>'; })() : '')
        + '<div class="nmeta"><span class="nsvc">' + nfMark(n.svc || 'os', 16) + esc(nfName(n.svc || 'os')) + '</span>' + (n.important ? '<span class="imp">중요</span>' : '') + '<span>' + esc(dateTxt2(n.created_at)) + ' · ' + rel(n.created_at) + '</span></div>' + (String(n.href || '').indexOf('ds-link:') === 0 ? '<div class="nact"><span class="nac" data-linkres="1" data-id="' + esc(String(n.href).slice(8)) + '">수락</span><span class="nrj" data-linkres="0" data-id="' + esc(String(n.href).slice(8)) + '">거절</span></div>' : '') + '</div>'
        + '<span class="ndel" data-del="' + n.id + '" role="button" aria-label="이 알림 삭제" title="삭제"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg></span></button>';
    }).join('');
    $('os-nlist').innerHTML = rows || '<div class="empty" style="color:var(--mid);font-size:12.5px;padding:10px 0">아직 알림이 없습니다.</div>';
  }
  function dateTxt2(ts) {
    var o = tzParts(ts), z = function (n) { n = String(n); return n.length < 2 ? '0' + n : n; };
    return (+o.month) + '.' + (+o.day) + ' ' + z(o.hour) + ':' + z(o.minute);
  }
  function renderSettings() {
    $('os-themes').querySelectorAll('.opt').forEach(function (b) { b.classList.toggle('on', b.dataset.theme === (P && P.theme)); });
    $('os-dockopt').querySelectorAll('.opt').forEach(function (b) { b.classList.toggle('on', String(P.dock !== false) === b.dataset.dock); });
    var tz = $('os-tz'); if (tz) { if (!tz.options.length) tz.innerHTML = '<option value="auto">내 기기 시간대 (자동)</option>' + TZS.map(function (x) { return '<option value="' + x[0] + '">' + x[1] + ' · ' + x[2] + ' (UTC' + x[3] + ')</option>'; }).join(''); tz.value = P.tz === 'auto' ? 'auto' : tzId(); }
  }
  function renderSearch(q) {
    q = (q || '').trim().toLowerCase();
    var out = '';
    if (!q) { $('os-slist').innerHTML = '<div class="empty" style="color:var(--mid);font-size:12.5px;padding:8px 0">하고 싶은 일(예: 접종, 축의금), 일정·메모지, 앱·알림·설정을 찾을 수 있습니다.</div>'; return; }
    APPS.forEach(function (a) {
      if (MERGED[a.key]) return;
      if ((a.name + ' ' + a.ko + ' ' + a.desc).toLowerCase().indexOf(q) >= 0)
        out += '<button type="button" class="srow" data-app="' + a.key + '"><em>APP</em><b>' + esc(a.name) + ' — ' + esc(a.desc) + '</b><small style="color:var(--mid)">' + esc(appState(a.key).label) + '</small></button>';
    });
    [['플랜 관리', '/account.html'], ['커뮤니티', '/community/'], ['BI/CI 소개', '/brand.html'], ['개인정보 처리방침', '/policies/privacy.html'], ['이용약관', '/policies/terms.html'], ['커뮤니티 정책', '/policies/community.html'], ['버전 관리', '/version.html']].filter(function (p) { return !(window.DS_CLOSED && window.DS_CLOSED[p[1]]); }).forEach(function (p) {
      if (p[0].toLowerCase().indexOf(q) >= 0) out += '<button type="button" class="srow" data-href="' + p[1] + '"><em>PAGE</em><b>' + esc(p[0]) + '</b></button>';
    });
    notifs.forEach(function (n) {
      if ((n.title + ' ' + n.body).toLowerCase().indexOf(q) >= 0)
        out += '<button type="button" class="srow" data-href="' + esc(n.href || '/') + '"><em>NOTI</em><b>' + esc(n.title) + '</b><small style="color:var(--mid)">' + rel(n.created_at) + '</small></button>';
    });
    /* 기능 찾기(2026-11-15 대표 지시): 「접종」「축의금」처럼 하고 싶은 일로 찾으면 그 서비스로 */
    APPS.forEach(function (a) {
      if (MERGED[a.key]) return;
      var hit = (a.kw || []).concat(a.kwx || []).filter(function (w) { return w.toLowerCase().indexOf(q) >= 0; })[0];
      if (hit && out.indexOf('data-app="' + a.key + '"') < 0) out += '<button type="button" class="srow" data-app="' + a.key + '"><em>기능</em><b>' + esc(hit) + ' — ' + esc(a.ti || a.name) + '</b></button>';
    });
    $('os-slist').innerHTML = out + '<div id="os-srec"></div>';
    if (!out) $('os-srec').innerHTML = '<div class="empty" style="color:var(--mid);font-size:12.5px;padding:8px 0">찾는 중입니다</div>';
    /* 내 기록 찾기: 캘린더 일정·메모지·다이어리 한 줄(본인 것만, 서버 권한으로 걸러짐) */
    clearTimeout(renderSearch.t); var qq = q;
    renderSearch.t = setTimeout(function () {
      if (!sb || q.length < 1) return; var pat = '%' + q.replace(/[%_\\]/g, '') + '%', rows = [];
      Promise.all([
        sb.from('ds_calendar_items').select('id,day,kind,title,body').or('title.ilike.' + pat + ',body.ilike.' + pat).order('day', { ascending: false }).limit(8).then(function (r) { (r.data || []).forEach(function (x) { rows.push('<button type="button" class="srow" data-href="' + (x.kind === 'memo' ? '/diary/?tab=memo' : '/?cal=1') + '"><em>' + (x.kind === 'memo' ? '메모지' : '일정') + '</em><b>' + esc(x.kind === 'memo' ? x.body : x.title) + '</b><small style="color:var(--mid)">' + esc(x.day) + '</small></button>'); }); }, function () {}),
        /* 다이어리 찾기는 뺐습니다(2026-11-16, 운영에서 다이어리 걷어냄) */
      ]).then(function () {
        var box = $('os-srec'); if (!box || ($('os-sq') && $('os-sq').value.trim().toLowerCase() !== qq)) return;
        box.innerHTML = rows.join('') || (out ? '' : '<div class="empty" style="color:var(--mid);font-size:12.5px;padding:8px 0">검색 결과가 없습니다.</div>');
      });
    }, 250);
  }
  /* v2.7.0: 위젯 추가 — 기존 WIDGETS 목록과 P.widgets 저장 구조만 그대로 사용하는 선택 UI */
  function renderWidgetPick() {
    var box = $('os-wopts'); if (!box) return;
    box.innerHTML = WIDGETS.map(function (w) {
      var on = !(P.widgets && P.widgets[w.key] === false);
      return '<button type="button" class="opt' + (on ? ' on' : '') + '" data-wpick="' + w.key + '" aria-pressed="' + on + '" style="display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:44px;width:100%;box-sizing:border-box"><span>' + esc(w.tag) + '</span><span style="font-size:10.5px;color:' + (on ? 'var(--os-accent,#E3C98F)' : 'var(--mid)') + '">' + (on ? '보이는 중 — 누르면 숨깁니다' : '숨김 — 누르면 추가됩니다') + '</span></button>';
    }).join('');
  }
  function renderAll() { renderBar(); renderWidgets(); renderDock(); renderLauncher($('os-q') ? $('os-q').value : ''); renderNotifs(); renderSettings(); }

  /* ---------- 패널 열기/닫기 ---------- */
  /* 알림 말풍선의 자리·너비 — 종을 눌러 열 때뿐 아니라 다른 길(알림 전체 보기 · 화면 돌리기)로 열려도 화면 안에 들어오게 */
  function placeNotif() {
    var np = $('os-notif'), bell = $('os-bell'); if (!np || !bell) return;
    /* 이 화면의 종 단추가 숨어 있으면(홈 머리줄 등) 눈에 보이는 종 단추를 기준으로 — 안 그러면 꼭지가 왼쪽 위 구석에 붙음(2026-11-20 QA) */
    var vis = function (e) { var q = e && e.getBoundingClientRect(); return !!(q && q.width > 0 && q.height > 0); };
    if (!vis(bell)) { var alt = [].filter.call(document.querySelectorAll('#bellBtn,#cb-bell,[aria-label="알림"],[aria-label="알림 센터로 이동"]'), vis)[0]; if (alt) bell = alt; }
    try { var r = bell.getBoundingClientRect(), W = Math.min(420, window.innerWidth - 24), right = Math.max(12, window.innerWidth - r.right - 60); if (window.innerWidth - right - W < 12) right = window.innerWidth - W - 12; np.style.setProperty('--nb-top', (r.bottom + 14) + 'px'); np.style.setProperty('--nb-right', right + 'px'); np.style.setProperty('--nb-w', W + 'px'); np.style.setProperty('--nb-tail', Math.max(18, Math.min(W - 30, window.innerWidth - right - (r.left + r.width / 2) - 9)) + 'px'); } catch (e) {}
  }
  function openPanel(id) { closePanels(); var p = $(id); if (p) { if (id === 'os-notif') placeNotif(); p.classList.add('show'); } }
  try { window.addEventListener('resize', function () { var n = $('os-notif'); if (n && n.classList.contains('show')) placeNotif(); }); } catch (e) {}
  function closePanels() { ['os-launcher', 'os-notif', 'os-settings', 'os-search', 'os-wpick'].forEach(function (id) { var p = $(id); if (p) p.classList.remove('show'); }); }

  /* ---------- 데이터 로드 ---------- */
  var healTried = false;
  function load() {
    var seq = ++loadSeq;
    function part(p) { return p.then(function (v) { return { d: v && v.data, err: v && v.error || null }; }).catch(function (e) { return { d: null, err: e }; }); }
    return Promise.all([
      part(sb.rpc('my_membership')), part(sb.rpc('my_service_access')),
      part(sb.rpc('my_os_prefs')), part(sb.rpc('my_notifications')), part(sb.rpc('my_unread_count'))
    ]).then(function (rs) {
      if (seq !== loadSeq) return;
      mem = rs[0].d || null;
      access = {};
      (rs[1].d || []).forEach(function (r) { if (r && r.service_key) access[r.service_key] = r.allowed; });
      if (access.workout === undefined) access.workout = true;
      if (KO_ONLY && access.project === undefined) access.project = ['asset', 'pet', 'cv', 'workout', 'envelope', 'business'].some(function (k) { return access[k] === true; }) || !!rs[1].err;   /* 계획서: 7일 무료 체험·플랜 이용 중에만(2026-11-17 대표 지시 — 체험이 끝나면 못 씀). 확인이 안 되면 열어 두고 계획서 입구가 다시 확인 */   /* 플랜 개편(SQL 1020) 적용 전에는 Workout을 기존처럼 모든 회원에게 엽니다 */
      var fb = APPS.filter(function (a) { return access[a.key] === undefined && !OPEN_APPS[a.key]; });
      /* Business 패밀리: 마스터가 초대한 멤버는 Business 플랜이 없어도 초대받은 사업장에 들어갑니다(메일 초대는 여기서 멤버로 바뀜) */
      if (!rs[1].err && !fb.length && access.business === false) {
        Promise.resolve(sb.rpc('biz_family_claim')).catch(function () {}).then(function () { return part(sb.rpc('biz_is_member')); }).then(function (x) { if (seq !== loadSeq) return; if (x && x.d === true) access.business = true; finishLoad(seq, rs); }).catch(function () { if (seq === loadSeq) finishLoad(seq, rs); });
        return;
      }
      if (!rs[1].err && !fb.length) { finishLoad(seq, rs); return; }
      // my_service_access 가 실패했거나 일부 판정이 비어 있으면 — 앱별 has_service_access 로 서버 권한을 다시 확인합니다.
      Promise.all(fb.map(function (a) {
        return part(sb.rpc('has_service_access', { p_service: a.key })).then(function (x) {
          if (x.err) throw x.err;
          access[a.key] = x.d === true;
        });
      })).then(function () { finishLoad(seq, rs); })
        .catch(function (e) { if (seq === loadSeq) showDataError(e); });
    });
  }
  /* 가입 직후 「관심 분야」 고르기 → 고른 서비스만 앱 바로가기에 두고 → 이어서 홈 튜토리얼.
     · 가입한 지 7일 안이고 아직 안 본 계정에만 한 번 떠요(기존 회원의 바로가기는 건드리지 않습니다).
     · 저장하는 것은 「봤다」 표시(onb), 바로가기에서 뺄 서비스(dockHide), 고른 관심 서비스(interests·onbAt — 2026-11-15 대표 지시, 관심 서비스별 탈퇴 분석용).
     · 열려 있는 동안 window.__dsOnb='shown' 이라 튜토리얼(tutorial.js)이 기다렸다가 닫힌 뒤 시작합니다. */
  var onbDone = false;
  function maybeOnboard() {
    if (onbDone || document.getElementById('os-onb')) return;
    /* 닫음(2026-11-20 대표 지시 「당장 없애」): 가계부 · 다이어리 두 서비스만 남아 관심 분야 고르기가 필요 없음 — 띄우지 않고 바로 지나갑니다. 다시 열 때 이 한 줄만 지우면 됩니다 */
    window.__dsOnb = 'done'; return;
    if (P.onb) { window.__dsOnb = 'done'; return; }
    var created = Date.parse(window.DS_user && window.DS_user.created_at), force = /[?&]onboard=1\b/.test(location.search);
    if (!force && (!created || Date.now() - created > 7 * 864e5 || (P.dockHide && P.dockHide.length))) { window.__dsOnb = 'done'; return; }
    onbDone = true; window.__dsOnb = 'shown';
    /* 한 화면: 대표 키워드를 쭉 늘어놓고 고르면, 아래에 맞는 서비스 마크(A/·B/…)가 하나씩 떠오릅니다 */
    var chips = [], mx = 0;
    APPS.forEach(function (a) { mx = Math.max(mx, (a.kw || []).length); });
    for (var r = 0; r < mx; r++) APPS.forEach(function (a) { if (a.kw && a.kw[r]) chips.push({ t: a.kw[r], k: a.key }); });   /* 서비스가 섞이도록 한 줄씩 번갈아 */
    var pick = {};
    var ov = document.createElement('div'); ov.id = 'os-onb'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-labelledby', 'os-onb-h');
    ov.innerHTML = '<div class="bx"><div class="ot"><img src="/brand/mark.svg" alt="가록" width="32" height="32"><span>시작하기</span></div>'
      + '<h2 id="os-onb-h">가장 관심 있는 분야는?</h2><p class="sub">끌리는 키워드를 모두 골라 주시길 바랍니다. 고른 내용에 맞춰 홈을 준비해 드립니다.</p>'
      + '<div class="kc" role="group" aria-label="관심 키워드">' + chips.map(function (c, n) { return '<button type="button" class="kq" aria-pressed="false" data-q="' + n + '" style="--i:' + n + '">' + esc(c.t) + '</button>'; }).join('') + '</div></div>'
      + '<div class="ob2"><div class="tray" id="os-onb-tray" hidden><p class="tc" id="os-onb-tc" aria-live="polite"></p><div class="tm" id="os-onb-tm"></div></div>'
      + '<div class="ob"><button type="button" class="sk" data-o="skip">나중에 하겠습니다</button><button type="button" class="pri" data-o="done" disabled>시작하기</button></div></div>';
    function picked() { var m = {}; chips.forEach(function (c, n) { if (pick[n]) m[c.k] = 1; }); return APPS.filter(function (a) { return m[a.key]; }); }
    function sync() {
      var list = picked(), tm = ov.querySelector('#os-onb-tm'), tray = ov.querySelector('#os-onb-tray'), have = {};
      Array.prototype.forEach.call(tm.children, function (el) { var k = el.getAttribute('data-k'); if (list.some(function (a) { return a.key === k; }) && !el.classList.contains('out')) have[k] = 1; else if (!el.classList.contains('out')) { el.classList.add('out'); setTimeout(function () { el.remove(); }, 220); } });
      list.forEach(function (a) {
        if (have[a.key]) return;
        var el = document.createElement('span'); el.className = 'mk'; el.setAttribute('data-k', a.key); el.setAttribute('role', 'img'); el.setAttribute('aria-label', a.name);
        el.innerHTML = (window.DS_LOGO && window.DS_LOGO.mark ? window.DS_LOGO.mark(a.key, 46) : '') || '<b>' + esc(a.name.charAt(0)) + '/</b>';
        tm.appendChild(el);
      });
      tray.hidden = !list.length;
      ov.querySelector('#os-onb-tc').textContent = list.length ? '선택하신 관심사에 맞춰 서비스 ' + list.length + '개를 구성했습니다.' : '';
      var b = ov.querySelector('[data-o=done]'); b.disabled = !list.length;
    }
    function close(patch) { ov.remove(); window.__dsOnb = 'done'; savePrefs(patch); }
    ov.addEventListener('click', function (e) {
      var t = e.target, q = t.closest && t.closest('[data-q]');
      if (q) { var n = +q.getAttribute('data-q'); pick[n] = !pick[n]; q.classList.toggle('on', !!pick[n]); q.setAttribute('aria-pressed', String(!!pick[n])); sync(); return; }
      var o = t.closest && t.closest('[data-o]'); if (!o || o.disabled) return;
      if (o.getAttribute('data-o') === 'skip') close({ onb: 1 });
      else { var keep = {}; picked().forEach(function (a) { keep[a.key] = 1; }); try { localStorage.setItem('ds.interests', JSON.stringify(picked().map(function (a) { return a.key; }))); } catch (e) {} close({ onb: 1, interests: picked().map(function (a) { return a.key; }), onbAt: new Date().toISOString(), dock: true, dockHide: APPS.filter(function (a) { return !keep[a.key]; }).map(function (a) { return a.key; }) }); toast('관심사에 맞춰 앱 바로가기를 구성했습니다.'); }
    });
    function draw() {}
    draw(); document.body.appendChild(ov);
  }
  function finishLoad(seq, rs) {
    if (seq !== loadSeq) return;
    var saved = rs[2].d || {};
    P = merge(merge(DEFAULTS, saved), { widgets: merge(DEFAULTS.widgets, saved.widgets || {}) });
    delete P.widgets.apps; P.widgetOrder = (P.widgetOrder || []).filter(function (k) { return k !== 'apps'; });  /* 「설치된 앱」 위젯 제거 */
    notifs = hideOld(fixN(rs[3].d || [])); unread = Math.max(0, (rs[4].d || 0) - oldUnread(rs[3].d));
    if ((P.widgetOrder || []).indexOf('today') < 0) { var wo = (P.widgetOrder || []).slice(); wo.splice(Math.min(1, wo.length), 0, 'today'); P.widgetOrder = wo; }   /* 기존 회원의 저장된 순서에도 새 위젯을 시계 다음에 넣습니다 */
    applyTheme(); renderAll();
    /* 홈 캘린더(datasmith-calendar.js)에 이용 권한·연결을 넘겨 줍니다 — 서비스 기록은 캘린더가 읽기만 합니다 */
    try {
      var urls = {}; APPS.forEach(function (a) { urls[a.key] = a.url; });
      window.DS_HOME = { sb: sb, uid: uid, access: access, urls: urls };
      window.dispatchEvent(new CustomEvent('ds:home-ready', { detail: window.DS_HOME }));
    } catch (e) {}
    try { var dk0 = $('os-dock'); if (dk0 && !dk0.dataset.intro) { dk0.dataset.intro = '1'; dk0.classList.add('intro'); setTimeout(function () { dk0.classList.remove('intro'); }, 1500); } } catch (e) {}   /* 첫 등장 때만 차례로 떠오르는 움직임 */
    maybeOnboard();
    /* 자가 복구: 가입 직후 7일 무료 이용이 시작되지 못한 계정(인스타그램 등 앱 안 브라우저에서 가입 메일 확인 등)을 한 번 시작해 줍니다.
       이미 쓴 계정·유료 계정·관리자가 중지한 계정에는 서버가 거절하므로 아무 일도 일어나지 않습니다 */
    try {
      if (!healTried && !rs[0].err && !rs[1].err && (!mem || !mem.tier || mem.tier === 'free') && !(mem && mem.status === 'revoked')
          && APPS.every(function (a) { return access[a.key] !== true; })) {
        healTried = true;
        Promise.resolve(sb.rpc('start_free_trial', { p_service: null })).then(function (r) {
          if (r && !r.error) { toast('7일 무료 이용을 시작했습니다'); load(); }
        }).catch(function () {});
      }
    } catch (e) {}
    /* 위젯은 v3.13.2 부터 화면에서 뺐습니다 → 보이지 않는 「오늘」 위젯을 위해 여러 서비스 기록을 읽던 조회도 멈춰요(위젯을 되살리면 WIDGETS_ON 을 true 로). */
    if (WIDGETS_ON && !(P.widgets && P.widgets.today === false)) loadToday().catch(function () {});
    if (rs[0].err || rs[1].err) showDataError(rs[0].err || rs[1].err);
  }
  /* 최고관리자 전용: 새 알림(신규 가입 등)을 기다리지 않고 바로 알림 센터에 반영합니다.
     실시간 연결(SQL 1062가 알림 표를 실시간 목록에 넣습니다)이 안 되면 15초마다 확인하는 방식으로 대신합니다. 일반 회원은 기존대로 1분 주기입니다. */
  function watchLive() {
    try {
      Promise.resolve(sb.rpc('datasmith_is_super_admin')).then(function (r) {
        if (!(r && r.data === true)) return;
        setInterval(refreshNotifs, 15000);
        try {
          sb.channel('ds-notif-' + uid).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'datasmith_notifications', filter: 'user_id=eq.' + uid }, function (m) {
            var n = (m && m.new) || {}; refreshNotifs();
            if (/^\[신규 가입\]/.test(String(n.title || ''))) toast(String(n.title).slice(0, 60) + ' — 새 회원이 가입했습니다');
          }).subscribe();
        } catch (e) {}
      }).catch(function () {});
    } catch (e) {}
  }

  function refreshNotifs() {
    Promise.all([sb.rpc('my_notifications'), sb.rpc('my_unread_count')]).then(function (rs) {
      notifs = hideOld(fixN(rs[0] && rs[0].data ? rs[0].data : []));
      unread = Math.max(0, (rs[1] && rs[1].data || 0) - oldUnread(rs[0] && rs[0].data));
      renderBar(); renderWidgets(); renderNotifs();
    }).catch(function () {});
  }

  /* ---------- 이벤트 ---------- */
  function bind() {
    $('os-bell').onclick = function () {   /* 알림은 종 아이콘 아래 말풍선으로 — 다시 누르거나 바깥을 누르면 접힙니다 */
      var np = $('os-notif'), bell = $('os-bell');
      if (np.classList.contains('show')) { np.classList.remove('show'); bell.setAttribute('aria-expanded', 'false'); return; }
      openPanel('os-notif'); bell.setAttribute('aria-expanded', 'true');
    };
    if ($('os-gear')) $('os-gear').onclick = function () {};
    $('os-searchbtn').onclick = function () {   /* 검색은 위쪽 띠 자리에서 바로 열려요(띠의 위치·폭을 그대로 따라감) */
      var sp = $('os-search'), bar = $('os-bar');
      if (sp.classList.contains('show')) { sp.classList.remove('show'); return; }
      try { var r = bar.getBoundingClientRect(); sp.style.setProperty('--sb-top', Math.max(8, r.top) + 'px'); sp.style.setProperty('--sb-left', r.left + 'px'); sp.style.setProperty('--sb-w', r.width + 'px'); sp.style.setProperty('--sb-h', r.height + 'px'); } catch (e) {}
      openPanel('os-search'); var q = $('os-sq'); q.value = ''; renderSearch(''); try { q.focus(); } catch (e) {}
    };
    $('os-acct').onclick = function () { location.href = '/account.html'; };
    $('os-logout').onclick = async function () { await sb.auth.signOut(); location.replace('/login.html'); };   /* 닫음(2026-11-19): 소개 화면을 닫아 둔 동안 로그인 화면으로 — 다시 열 때 /welcome.html */
    document.querySelectorAll('.os-panel').forEach(function (p) {
      p.addEventListener('click', function (e) { if (e.target === p) closePanels(); });
      p.querySelectorAll('.x').forEach(function (x) { x.onclick = closePanels; });
    });
    $('os-widgets').addEventListener('click', function (e) {
      var f = e.target.closest('[data-fav]'); if (f) { toggleFav(f.dataset.fav); return; }
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.href) { go(b.dataset.href); return; }
      var order = (P.widgetOrder || []).slice();
      if (b.dataset.whide) { var w = clone(P.widgets); w[b.dataset.whide] = false; savePrefs({ widgets: w }); }
      if (b.dataset.wup || b.dataset.wdown) {
        var k = b.dataset.wup || b.dataset.wdown, i = order.indexOf(k), j = b.dataset.wup ? i - 1 : i + 1;
        if (i >= 0 && j >= 0 && j < order.length) { order.splice(j, 0, order.splice(i, 1)[0]); savePrefs({ widgetOrder: order }); }
      }
    });
    /* v2.7.0: 편집 모드의 대표 액션 — 편집 완료. 변경(순서·숨김)은 누를 때마다 즉시 저장되므로 별도 저장 버튼은 없습니다. */
    $('os-wedit').onclick = function () {
      var on = $('os-widgets').classList.toggle('editing');
      this.textContent = on ? '편집 완료' : '위젯 편집';
      this.setAttribute('aria-pressed', String(on));
      this.classList.toggle('on', on);
    };
    $('os-wadd').onclick = function () { renderWidgetPick(); openPanel('os-wpick'); };
    $('os-wpick').addEventListener('click', function (e) {
      var p = e.target.closest('[data-wpick]'); if (!p) return;
      var wgt = clone(P.widgets); wgt[p.dataset.wpick] = wgt[p.dataset.wpick] === false;
      savePrefs({ widgets: wgt }); renderWidgetPick();
      if (WIDGETS_ON && p.dataset.wpick === 'today' && wgt.today !== false) loadToday().catch(function () {});
    });
    $('os-dock').addEventListener('click', function (e) {
      var km = e.target.closest && e.target.closest('[data-kwmore]'); if (km) { e.preventDefault(); e.stopPropagation(); var kk = km.getAttribute('data-kwmore'); kwOpen[kk] = !kwOpen[kk]; renderDock(); return; }
      var b = e.target.closest('.dk,.dkx'); if (!b) return;
      if (b.dataset.dkpen) { dockEdit = true; renderDock(); return; }
      if (b.dataset.dkdone) { dockEdit = false; renderDock(); return; }
      if (b.dataset.dkedit) {
        var k = b.dataset.dkedit, h = (P.dockHide || []).slice(), i = h.indexOf(k);
        if (i >= 0) h.splice(i, 1); else { h.push(k); toast('바로가기에서 뺐습니다. 서비스는 그대로 쓸 수 있고, 왼쪽 위 ☰ 메뉴나 전체 앱에서 들어가면 됩니다.'); }
        savePrefs({ dockHide: h }); renderDock(); return;
      }
      if (b.dataset.open) { openPanel(b.dataset.open); return; }
      if (b.classList.contains('pinned') && e.altKey) { savePrefs({ favs: (P.favs || []).filter(function (k) { return k !== b.dataset.app; }) }); return; }
      launch(b.dataset.app);
    });
    $('os-launcher').addEventListener('click', function (e) {
      var f = e.target.closest('[data-fav]'); if (f) { toggleFav(f.dataset.fav); return; }
      var b = e.target.closest('[data-app]'); if (b) { launch(b.dataset.app); return; }
    });
    $('os-q').addEventListener('input', function () { renderLauncher(this.value); });
    $('os-sq').addEventListener('input', function () { renderSearch(this.value); });
    $('os-nlist').addEventListener('click', function (e) {
      var nm = e.target.closest && e.target.closest('[data-nmore]'); if (nm) { e.preventDefault(); e.stopPropagation(); var nk = nm.getAttribute('data-nmore'); nOpen[nk] = !nOpen[nk]; renderNotifs(); return; }
      var del = e.target.closest('[data-del]');
      if (del) { e.stopPropagation(); sb.rpc('delete_notification', { p_id: del.dataset.del }).then(refreshNotifs); return; }
      var lr = e.target.closest('[data-linkres]');
      if (lr) { e.stopPropagation(); var acc = lr.dataset.linkres === '1'; sb.rpc('ds_link_respond', { p_link: lr.dataset.id, p_accept: acc }).then(function (r) { toast(r && r.error ? '처리하지 못했습니다. 잠시 뒤 다시 시도해 주시길 바랍니다.' : (r.data && r.data.ok === false ? '이미 처리됐거나 만료된 요청입니다.' : (acc ? '연결됐습니다. 내 계정 > 함께 쓰기에서 공유할 서비스를 정해 보시길 바랍니다.' : '요청을 거절했습니다.'))); try { document.dispatchEvent(new CustomEvent('datasmith:notif-changed')); } catch (e2) {} refreshNotifs(); }); return; }
      var b = e.target.closest('[data-notif]'); if (!b) return;
      /* 알림 누르기(2026-11-13 고침): 한 번만 처리하고, 읽음 표시는 화면에 바로 반영합니다. 홈·연결 요청처럼 이 화면 안의 알림은 이동하지 않고 내용을 펼칩니다.
         예전에는 이동이 두 번 실행되고(바깥 처리기와 겹침), 「ds-link:」 주소로 이동하려다 멈추는 일이 있었습니다. */
      e.preventDefault(); e.stopPropagation();
      if (b.dataset.busy) return; b.dataset.busy = '1';
      var nid = b.dataset.notif, href = String(b.dataset.href || '/');
      notifs.forEach(function (n) { if (String(n.id) === String(nid) && !n.read_at) { n.read_at = new Date().toISOString(); unread = Math.max(0, unread - 1); } });
      var stay = href.indexOf('ds-link:') === 0 || href === '/' || href === '#notif' || href.indexOf('/?panel=notif') === 0 || href.indexOf('/index.html') === 0;
      if (stay) nOpen[nid] = true;
      renderBar(); renderWidgets(); renderNotifs();
      var rp = Promise.resolve(sb.rpc('mark_notification_read', { p_id: nid })).then(function () { try { document.dispatchEvent(new CustomEvent('datasmith:notif-changed')); } catch (x) {} }).catch(function () {});
      if (stay) return;
      var left = false, leave = function () { if (left) return; left = true; go(href); };
      rp.then(leave); setTimeout(leave, 700);
    });
    $('os-nall').onclick = function () {
      var btn = this, now = new Date().toISOString(); btn.disabled = true;
      notifs.forEach(function (n) { if (!n.read_at) n.read_at = now; }); unread = 0; renderBar(); renderWidgets(); renderNotifs();
      function done() { btn.disabled = false; try { document.dispatchEvent(new CustomEvent('datasmith:notif-changed')); } catch (e) {} refreshNotifs(); }
      sb.rpc('mark_all_notifications_read').then(function (r) {
        if (!r || !r.error) return done();
        /* 함수 호출이 막힌 경우: 내 알림을 직접 읽음으로 바꿉니다(본인 알림만 수정 가능) */
        return sb.from('datasmith_notifications').update({ read_at: now }).is('read_at', null).then(function (r2) { if (r2 && r2.error) toast('모두 읽음으로 바꾸지 못했습니다 — ' + r2.error.message); done(); });
      }).catch(function () { toast('모두 읽음으로 바꾸지 못했습니다. 연결 상태를 확인해 주시길 바랍니다.'); done(); });
    };
    var nfx = $('os-nfilter');
    if (nfx) nfx.addEventListener('click', function (e) { var b = e.target.closest('[data-nf]'); if (b) { nfilter = b.dataset.nf; renderNotifs(); } });
    $('os-themes').addEventListener('click', function (e) { var b = e.target.closest('[data-theme]'); if (b) savePrefs({ theme: b.dataset.theme }); });
    if ($('os-tz')) $('os-tz').addEventListener('change', function () { savePrefs({ tz: this.value }); });
    $('os-slist').addEventListener('click', function (e) { var b = e.target.closest('[data-app]'); if (b) { closePanels(); launch(b.dataset.app); } });   /* 검색 결과의 앱·기능 줄 */
    $('os-dockopt').addEventListener('click', function (e) { var b = e.target.closest('[data-dock]'); if (b) savePrefs({ dock: b.dataset.dock === 'true' }); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closePanels(); });
    document.addEventListener('click', function (e) {
      var b = e.target.closest('[data-href]'); if (!b) return;
      if (b.closest('#os-nlist,#ds-cnpop')) return;   /* 알림 목록은 위에서 따로 처리(두 번 이동 방지) */
      go(b.dataset.href);
    });
    window.matchMedia('(prefers-color-scheme: light)').addEventListener && window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', function () { if (P && P.theme === 'system') applyTheme(); }   /* 설정을 불러오기 전에 기기 화면 모드가 바뀌면 P 가 비어 있어 오류가 났음(운영 오류 기록, 2026-11-20 QA) */);
  }
  function go(href) {
    if (!href || href === '#notif') { if (href === '#notif') openPanel('os-notif'); return; }
    if (href.indexOf('n:') === 0) {
      var n = notifs.filter(function (x) { return x.id === href.slice(2); })[0];
      if (!n) return;
      sb.rpc('mark_notification_read', { p_id: n.id }).then(refreshNotifs);
      closePanels(); location.href = n.href || '/'; return;
    }
    if (href.indexOf('a:') === 0) { closePanels(); launch(href.slice(2)); return; }
    closePanels(); location.href = href;
  }

  /* 로그인 후 홈에서도 서비스 어디서나 같은 자리에 있는 ＋ — 누르면 기록할 서비스를 고릅니다. */
  function installHomePlus() {
    if (!document.body || document.getElementById('ds-global-actions')) return;
    var nav = document.createElement('nav'); nav.id = 'ds-global-actions'; nav.setAttribute('aria-label', '기록');
    var b = document.createElement('button'); b.type = 'button'; b.className = 'ds-global-plus'; b.setAttribute('aria-label', '기록할 서비스 고르기');
    b.innerHTML = '<span aria-hidden="true"><svg width="27" height="27" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></span>';
    b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); homePlusMenu(); });
    nav.appendChild(b); document.body.appendChild(nav);
    var sp = document.createElement('div'); sp.id = 'ds-global-actions-spacer'; sp.setAttribute('aria-hidden', 'true'); document.body.appendChild(sp);
    if (!document.getElementById('ds-global-plus-css')) {
      var st = document.createElement('style'); st.id = 'ds-global-plus-css';
      st.textContent = '#ds-global-actions{position:fixed;left:0;right:0;bottom:0;z-index:80;height:calc(66px + env(safe-area-inset-bottom,0px));padding:0 max(8px,env(safe-area-inset-left,0px)) env(safe-area-inset-bottom,0px);box-sizing:border-box;display:flex;align-items:stretch;justify-content:center;background:var(--u-surf,#FBF8F2);border-top:1px solid var(--u-hair,rgba(31,27,22,.12))}'
        + '#ds-global-actions .ds-global-plus{all:unset;box-sizing:border-box;position:relative;flex:0 0 76px;min-width:76px;cursor:pointer}'
        + '#ds-global-actions .ds-global-plus>span{position:absolute;left:50%;top:-22px;transform:translateX(-50%);width:60px;height:60px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:var(--u-acc,#A8432F);color:#FBF8F2;box-shadow:0 8px 20px -8px rgba(31,27,22,.45)}'
        + '#ds-global-actions .ds-global-plus:focus-visible{outline:2px solid var(--u-ink);outline-offset:-4px;border-radius:50%}'
        + '#ds-global-actions-spacer{display:block;flex:0 0 auto;width:100%;height:calc(76px + env(safe-area-inset-bottom,0px));pointer-events:none}'
        + '#ds-home-plus-menu{position:fixed;left:50%;bottom:calc(82px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:2147482900;width:min(360px,calc(100vw - 28px));max-height:min(70vh,560px);overflow:auto;padding:14px;border:1px solid var(--u-hair,rgba(31,27,22,.16));border-radius:22px;background:var(--u-surf,#fff);color:var(--u-ink,#1A1A1D);box-shadow:0 12px 36px rgba(0,0,0,.24)}'
        + '#ds-home-plus-menu .hd{font-size:16px;font-weight:800;margin:2px 4px 10px}'
        + '#ds-home-plus-menu button{width:100%;display:flex;align-items:center;gap:10px;min-height:54px;padding:8px 12px;border:0;border-radius:13px;background:var(--u-bg,#F3EEE3);color:inherit;text-align:left;font:inherit;cursor:pointer;margin-top:6px}'
        + '#ds-home-plus-menu button b{flex:1;font-size:14px}#ds-home-plus-menu button small{display:block;font-size:11px;color:var(--u-mid,#685F56)}';
      document.head.appendChild(st);
    }
  }
  function homePlusMenu() {
    var old = document.getElementById('ds-home-plus-menu'); if (old) { old.remove(); return; }
    var list = APPS.filter(function (a) { return !MERGED[a.key]; }).map(function (a) { return { key: a.key, name: a.name, desc: a.desc, url: a.url }; });
    list.splice(2, 0, { key: 'baby', name: '육아', desc: '아이의 하루와 건강 기록', url: '/baby/' });
    var w = document.createElement('div'); w.id = 'ds-home-plus-menu'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-label', '기록할 서비스 고르기');
    w.innerHTML = '<div class="hd">어디에 기록할까요?</div>' + list.map(function (a) {
      var u = String(a.url || '/'), hash = '', ix = u.indexOf('#'); if (ix >= 0) { hash = u.slice(ix); u = u.slice(0, ix); }
      u += (u.indexOf('?') >= 0 ? '&' : '?') + 'gsplus=1' + hash;
      return '<button type="button" data-home-plus-url="' + esc(u) + '"><b>' + esc(a.name) + '<small>' + esc(a.desc || '') + '</small></b><span aria-hidden="true">›</span></button>';
    }).join('');
    document.body.appendChild(w);
    w.addEventListener('click', function (e) { var b = e.target.closest('[data-home-plus-url]'); if (b) { location.href = b.getAttribute('data-home-plus-url'); return; } });
    setTimeout(function () { function out(e) { if (!w.contains(e.target) && !e.target.closest('#ds-global-actions')) { w.remove(); document.removeEventListener('pointerdown', out, true); } } document.addEventListener('pointerdown', out, true); }, 0);
  }

  /* ---------- 시작 ---------- */
  function init(session) {
    if (booted) return;                   // 초기화 중복 실행 방지
    booted = true;
    if (!session) {
      /* 저장된 로그인 정보가 있는데 세션이 일시적으로 비어 보이면(로그인 직후 등) 소개 화면이 아니라 로그인 화면에서 재확인 — 단, 반복되면 소개로 */
      var stored = false, bounce = 0;
      try { for (var i = 0; i < localStorage.length; i++) { if (/^sb-.*-auth-token$/.test(localStorage.key(i))) { stored = true; break; } } bounce = +sessionStorage.getItem('ds_home_bounce') || 0; } catch (e) {}
      if (stored && bounce < 2) { try { sessionStorage.setItem('ds_home_bounce', String(bounce + 1)); } catch (e) {} location.replace('/login.html?next=' + encodeURIComponent('/')); return; }
      try { sessionStorage.removeItem('ds_home_bounce'); } catch (e) {}
      location.replace((/^\/(kr|en)(?=\/|$)/.exec(location.pathname) || [''])[0] + '/welcome.html'); return;   /* 2026-11-20 대표 「저 사이트를 메인으로」: 로그인 전 첫 화면 = 가록 소개(welcome.html) */
    }
    try { sessionStorage.removeItem('ds_home_bounce'); } catch (e) {}
    email = session.user.email || ''; uid = session.user.id || '';
    window.DS_user = { id: session.user.id || '', created_at: session.user.created_at || '' };
    window.__dsOnb = 'pending';            // 관심 분야 고르기를 띄울지 정해질 때까지 튜토리얼은 기다려요(finishLoad → maybeOnboard)
    (function () {   // 「안녕하십니까, 이름님!」 — 가입 때 적은 이름(display_name), 소셜 로그인은 name, 없으면 이메일 앞부분
      var md = session.user.user_metadata || {}, nm = String(md.display_name || md.full_name || md.name || '').trim() || String(email).split('@')[0];
      nm = nm.replace(/[<>]/g, '').slice(0, 30);
      /* 「반갑습니다, 홍길동님.」(2026-11-19 대표 지시: 호칭 「장인」을 없앰) — window.DS_HONOR 한 곳에서 관리해 다른 인사말도 같은 말을 씁니다 */
      var HON = (window.DS_HONOR = window.DS_HONOR || { title: '님', call: function (n) { return n ? n + '님' : ''; } });
      var g = $('os-greet'); g.textContent = nm ? '반갑습니다, ' : '반갑습니다';
      if (nm) { var sp = document.createElement('span'); sp.className = 'ds-me-name'; sp.textContent = nm; g.appendChild(sp); g.appendChild(document.createTextNode(HON.title + '.')); }
      try { if (window.DS_ME) window.DS_ME.fromUser(session.user); } catch (e) {}
    })();
    bind();
    installHomePlus();
    try { if (window.DS_RATELIMIT && window.DS_RATELIMIT.checkRole) window.DS_RATELIMIT.checkRole(sb); } catch (e) {}
    askPush();
    watchLive();
    try { if (new URLSearchParams(location.search).get('panel') === 'search') setTimeout(function () { var sbn = $('os-searchbtn'); if (sbn) sbn.click(); }, 250); } catch (e) {}
    try { if (new URLSearchParams(location.search).get('panel') === 'notif') setTimeout(function () { openPanel('os-notif'); }, 150); } catch (e) {}
    hideOv();                             // UI 준비 완료 — 오버레이 제거(데이터는 도착 대로 채움)
    // 휴면 계정: 접속 기록을 남기고, 휴면·삭제 안내 상태면 이메일 인증 해제 화면으로 이동(SQL 1031 미적용 시 조용히 건너뜀)
    try { Promise.resolve(sb.rpc('ds_touch')).then(function (t) { var st = t && !t.error && t.data && t.data.status; if (st === 'dormant' || st === 'delete_notice') location.replace('/dormant.html?next=' + encodeURIComponent(location.pathname + location.search)); }).catch(function () {}); } catch (e) {}
    load().catch(function () {});
    setInterval(function () { var c = $('os-clock'); if (c) { c.textContent = clockTxt(); var dd = $('os-date'); if (dd) dd.textContent = dateTxt(); } }, 1000);
    setInterval(refreshNotifs, 60000);
  }

  document.addEventListener('DOMContentLoaded', function () {
    try { sb = supabase.createClient(SB_URL, SB_KEY); }
    catch (e) { ovError('net', '앱을 불러오지 못했습니다. 연결 상태를 확인해 주시길 바랍니다.'); return; }
    setTimeout(function () {              // 감시자 — 12초 후에도 시작하지 못하면 무한 로딩 중단
      var ov = $('ov');
      if (ov && !ov.classList.contains('hide')) ovError('net', '응답이 늦어지고 있습니다. 연결 상태를 확인하고 다시 해 주시길 바랍니다.');
    }, 12000);
    sb.auth.getSession().then(function (r) { init(r && r.data && r.data.session); })
      .catch(function (e) { ovError('net', String(e && e.message || e)); });
  });
})();
