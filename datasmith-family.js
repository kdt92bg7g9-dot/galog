/* 건강 수첩 · 가족 소식 · 조부모 보기 모드(2026-11-27 대표 지시 「가족 건강 · 예방접종 수첩(아이 · 반려동물 · 어른을 한곳에)」 「조부모 보기 모드」)
   - 홈(가계부 「홈」 화면 vGlance)이 부릅니다. 그리기 · 어른 일정 저장만 이 파일이 하고, 아이 · 반려동물 숫자는 각 화면이 이 기기에 남긴 요약(DS_CROSS)을 읽기만 합니다.
   - 아이(육아) · 반려동물: 각 화면이 남긴 다가오는 접종 · 검진 · 진료 예정(DS_CROSS hb). 접종 일정을 여기서 새로 계산하지 않습니다(기록한 예정일만).
   - 어른: 건강검진 · 예방접종 · 병원 진료 일정. 건강에 관한 정보라 이 기기에만 저장합니다(localStorage ds.hb.adult.<계정> — 서버 · 함께 쓰기로 보내지 않음).
     「캘린더에도 넣기」를 고를 때만 가계부 캘린더에 「건강검진」 「병원 진료」 「예방접종」처럼 뭉뚱그린 이름 · 날짜만 보냅니다(DS_FAMILY.calHook — 가계부가 넣어 줌).
   - 조부모 보기 모드: 이 기기 설정(localStorage ds.easy). 켜면 글자를 가장 크게(ds-fs 3) 하고, 홈 맨 위에 가족 소식(사진 · 오늘 숫자)과 건강 수첩만 먼저 보입니다.
     나머지 홈은 「전체 홈 보기」로 펼칩니다(기능을 지우지 않음). 끄면 원래 글자 크기로 돌아갑니다.
   - 사용자가 쓴 글자는 esc() 로 거릅니다. */
(function () {
  if (window.DS_FAMILY) return;
  var DAY = 864e5, EZ = 'ds.easy', EZF = 'ds.easy.fs';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function dk(t) { var d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function today() { return dk(Date.now()); }
  function diff(a, b) { return Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / DAY); }
  function md(d) { var t = new Date(d + 'T12:00:00'); if (window.DS_LANG === 'en') return t.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }); return t.toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'short' }).replace(/\((.)\)/, '($1)'); }
  function uid() {
    try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (/^sb-.*-auth-token$/.test(k)) { var v = JSON.parse(localStorage.getItem(k) || 'null'), u = v && (v.user || (v.currentSession && v.currentSession.user)); if (u && u.id) return u.id; } } } catch (e) {}
    return '';
  }
  function icon(k, s) { return window.GR ? GR.icon(k, s || 18) : ''; }
  var C = { baby: ['#8C4A5E', 'baby'], pet: ['#3C5A73', 'paw'], parent: ['#5E7A4C', 'heart'], adult: ['#A8432F', 'heart'], ledger: ['#A8432F', 'card'] };
  var KIND = { check: '건강검진', vax: '예방접종', visit: '병원 진료', etc: '건강 일정' };

  /* ---------- 조부모 보기 모드 ---------- */
  function easy() { try { return localStorage.getItem(EZ) === '1'; } catch (e) { return false; } }
  function setEasy(on) { if (window.DS_THEME && DS_THEME.easy) return DS_THEME.easy(!!on);
    try {
      var root = document.documentElement;
      if (on) { localStorage.setItem(EZF, localStorage.getItem('ds-fs') || '1'); localStorage.setItem('ds-fs', '3'); root.setAttribute('data-ds-fs', '3'); localStorage.setItem(EZ, '1'); }
      else { var f = localStorage.getItem(EZF) || '1'; localStorage.setItem('ds-fs', f); if (f === '1') root.removeAttribute('data-ds-fs'); else root.setAttribute('data-ds-fs', f); localStorage.removeItem(EZ); localStorage.removeItem(EZF); }
    } catch (e) {}
  }

  /* ---------- 어른 건강 일정(이 기기에만) ---------- */
  function akey() { return 'ds.hb.adult.' + (uid() || 'guest'); }
  function adults() { try { var a = JSON.parse(localStorage.getItem(akey()) || '[]'); return Array.isArray(a) ? a.filter(function (x) { return x && x.id && /^\d{4}-\d{2}-\d{2}$/.test(x.d || ''); }) : []; } catch (e) { return []; } }
  function adultsSave(a) { try { localStorage.setItem(akey(), JSON.stringify(a.slice(0, 300))); return true; } catch (e) { return false; } }

  /* ---------- 모으기 ---------- */
  function cross() { try { return (window.DS_CROSS && DS_CROSS.all) ? DS_CROSS.all() : JSON.parse(localStorage.getItem('ds.cross.v1') || '{}') || {}; } catch (e) { return {}; } }
  function freshRec(r) { var t = r ? Math.max(+r.at || 0, +r.hbAt || 0) : 0; return t && Date.now() - t < 60 * DAY; }
  /* 다가오는 건강 일정: 지난 30일 ~ 앞으로 400일, 가까운 순. 기간(영유아 검진)은 끝나기 전까지 */
  function items(withDone) {
    var o = cross(), T = today(), L = [];
    ['baby', 'pet'].forEach(function (svc) {
      var m = o[svc] || {}; Object.keys(m).forEach(function (id) { var r = m[id]; if (!freshRec(r) || !Array.isArray(r.hb)) return;
        r.hb.forEach(function (x) { var end = x.e || x.d; if (end < dk(Date.now() - 30 * DAY)) return; L.push({ src: svc, id: id, who: r.name || (svc === 'pet' ? '반려동물' : '아기'), k: x.k, t: x.t || KIND[x.k] || '건강 일정', d: x.d, e: x.e || '', pic: r.pic || '' }); }); });
    });
    try { if (window.DS_PARENT) DS_PARENT.upcoming().forEach(function (x) { L.push(x); }); } catch (e) {}   /* 어르신 돌봄의 다가오는 병원 진료(2026-11-27) */
    adults().forEach(function (a) { if (a.done && !withDone) return; if (!withDone && a.d < dk(Date.now() - 30 * DAY)) return; L.push({ src: 'adult', id: a.id, who: a.who || '나', k: a.k, t: a.name || KIND[a.k] || '건강 일정', d: a.d, e: '', done: !!a.done }); });
    L.forEach(function (x) { x.sort = x.e && x.d <= T && x.e >= T ? T : x.d; });   /* 기간 중인 검진은 오늘 자리에 */
    L.sort(function (a, b) { return (a.done ? 1 : 0) - (b.done ? 1 : 0) || (a.sort < b.sort ? -1 : a.sort > b.sort ? 1 : 0); });
    return L;
  }
  function ddText(x) {
    var T = today();
    if (x.done) return '다녀옴';
    if (x.e && x.d <= T && x.e >= T) return '기간 중';
    var n = diff(T, x.d); return n === 0 ? '오늘' : n > 0 ? 'D-' + n : (-n) + '일 지남';
  }
  function row(x) {
    var c = C[x.src] || C.adult, href = x.src === 'baby' ? '/baby/' : x.src === 'pet' ? '/pet/' : '';
    if (x.src === 'parent') return '<button type="button" class="fam-r" data-href="/senior/?p=' + encodeURIComponent(x.pid) + '" style="--c:' + c[0] + '"><span class="ic">' + icon(c[1], 17) + '</span><span class="tx"><b>' + esc(x.who) + ' · ' + esc(x.t) + '</b><small>' + esc(md(x.d)) + '</small></span><span class="dd' + (/^(오늘|D-[1-7])$/.test(ddText(x)) ? ' hot' : '') + '">' + esc(ddText(x)) + '</span></button>';
    var when = x.e ? md(x.d) + ' ~ ' + md(x.e) : md(x.d), dd = ddText(x), hot = !x.done && (dd === '오늘' || dd === '기간 중' || /^D-[1-7]$/.test(dd));
    return '<button type="button" class="fam-r' + (x.done ? ' done' : '') + '" ' + (href ? 'data-href="' + href + '"' : 'data-fam-ed="' + esc(x.id) + '"') + ' style="--c:' + c[0] + '">'
      + '<span class="ic">' + icon(c[1], 17) + '</span><span class="tx"><b>' + esc(x.who) + ' · ' + esc(x.t) + '</b><small>' + esc(when) + '</small></span>'
      + '<span class="dd' + (hot ? ' hot' : '') + '">' + esc(dd) + '</span></button>';
  }
  /* 「오늘」 위젯 칸(2026-11-28): 건수 · 가장 가까운 일정 하나 */
  /* 「오늘」에서 고른 가족(2026-11-28 대표 「프로필별 정보를 줘야지」): 위젯이 그 가족의 것만 보이도록 지금 고른 사람을 알려 줌 */
  function who() { try { var M = members(); if (!M.length) return null; var k0 = localStorage.getItem('ds.today.who') || ''; var m = M.filter(function (x) { return x.key === k0; })[0] || M[0]; if (m.svc === 'ledger') return null; var i = m.key.indexOf(':'); return { key: m.key, svc: m.svc, id: m.key.slice(i + 1), name: m.name }; } catch (e) { return null; } }
  function mine(x, w) { if (!w || x.src === 'adult') return true; return w.svc === 'parent' ? (x.src === 'parent' && String(x.pid) === String(w.id)) : (x.src === w.svc && String(x.id) === String(w.id)); }
  function healthSum(w) { var L = items(false).filter(function (x) { return mine(x, w); }); return { n: L.length, first: L[0] ? { t: L[0].who + ' · ' + L[0].t, dd: ddText(L[0]) } : null }; }
  /* 홈의 「건강 수첩」 카드 */
  function healthCard(w) {
    css();
    var L = items(false).filter(function (x) { return mine(x, w); }), show = L.slice(0, 5), n = { baby: 0, pet: 0, parent: 0, adult: 0 };
    L.forEach(function (x) { n[x.src]++; });
    var who = [['baby', '아이'], ['parent', '어르신'], ['pet', '반려동물'], ['adult', '어른']].filter(function (w) { return (w[0] !== 'parent' && w[0] !== 'adult') || n[w[0]]; }).map(function (w) { return '<span style="--c:' + C[w[0]][0] + '"><i></i>' + w[1] + ' ' + n[w[0]] + '</span>'; }).join('');
    return '<div class="card fam-card" id="fam-health" data-ds-new="2026-11-27"><div class="row"><b style="font-size:15px">건강 수첩</b></div>'
      + (L.length ? '<div class="fam-who" aria-hidden="true">' + who + '</div><div class="fam-list">' + show.map(row).join('') + '</div>'
        : '<span class="sub">아이 · 반려동물의 접종 · 검진 · 병원 예정일이 여기에 모입니다.</span>')
      + '<div class="fam-act"><button type="button" class="btn ghost" data-fam-add="1">+ 일정 추가</button>' + (L.length > 5 || adults().some(function (a) { return a.done; }) ? '<button type="button" class="btn ghost" data-fam-all="1">모두 보기 ' + L.length + '</button>' : '') + '</div></div>';
  }
  /* 조부모 보기의 「가족 소식」: 아이 · 반려동물마다 사진 · 오늘 숫자를 크게 */
  function newsCard() {
    css();
    var o = cross(), T = today(), w0 = dk(Date.now() - 6 * DAY), L = [];
    ['baby', 'pet'].forEach(function (svc) { var m = o[svc] || {}; Object.keys(m).forEach(function (id) { var r = m[id]; if (!r || !r.at || Date.now() - r.at > 14 * DAY) return; L.push({ svc: svc, id: id, r: r }); }); });
    if (!L.length) return '<div class="card fam-card fam-news" data-ds-new="2026-11-27"><b style="font-size:17px">가족 소식</b><span class="sub">아이 · 반려동물 기록이 이 기기에 생기면 사진과 오늘 소식을 크게 보여 드립니다. 가족이 함께 쓰기로 보여 준 기록도 여기에 모입니다.</span></div>';
    return L.map(function (x) {
      var r = x.r, d = (r.days || {})[T] || {}, c = C[x.svc], nm = r.name || (x.svc === 'pet' ? '반려동물' : '아기');
      var wk = Object.keys(r.days || {}).filter(function (k) { return k >= w0 && k <= T; }).length;
      var nums = x.svc === 'baby' ? (r.kind === 'preg' ? [['기록', String(d.n || 0)]] : [['수유', (d.f || 0) + '번'], ['잠', (d.sl || 0) + '시간'], ['기록', String(d.n || 0)]])
        : [['산책', (d.w || 0) + '분'], ['기록', String(d.n || 0)]];
      var photo = r.lp ? '<img class="fam-lp" src="' + esc(r.lp) + '" alt="' + esc(nm) + ' 최근 사진">' + (r.lpd ? '<small class="fam-lpd">' + esc(md(r.lpd)) + ' 사진</small>' : '') : '';
      return '<button type="button" class="card fam-card fam-news" data-href="' + (x.svc === 'baby' ? '/baby/' : '/pet/') + '" style="--c:' + c[0] + '" data-ds-new="2026-11-27">'
        + '<span class="fam-nh"><span class="av">' + (r.pic ? '<img src="' + esc(r.pic) + '" alt="">' : icon(c[1], 26)) + '</span><span class="tx"><b>' + esc(nm) + '</b><small>오늘 소식 · 이번 주 ' + wk + '일 기록</small></span><span class="go" aria-hidden="true">›</span></span>'
        + photo
        + '<span class="fam-nums" style="grid-template-columns:repeat(' + nums.length + ',minmax(0,1fr))">' + nums.map(function (q) { return '<span><b>' + esc(q[1]) + '</b><small>' + esc(q[0]) + '</small></span>'; }).join('') + '</span></button>';
    }).join('');
  }

  /* 「오늘」 맨 위 돌봄 대상 줄(2026-11-27 대표 결정 「돌봄 위주 서비스」): 아이 · 반려동물마다 사진 · 이름 · 오늘 숫자 한 줄, 누르면 그 대상 화면.
     각 화면이 이 기기에 남긴 요약(DS_CROSS)만 읽습니다. 대상이 없으면 무엇 · 왜 · 첫 행동을 보여 줍니다. */
  /* 맨 위는 반려동물 · 육아 · 어르신 화면과 같은 프로필 칸(2026-11-28 대표 「이 모듈 디폴트로」 — DS_PICKBAR.card):
     고른 가족의 그림 · 이름 · 오늘 한 줄 + 「열기」, 아래 줄에서 아이 · 반려동물 · 어르신을 고름(이 기기에 기억), ＋ 로 가족 추가 */
  function members() {
    var o = cross(), T = today(), L = [];
    ['baby', 'pet'].forEach(function (svc) { var m = o[svc] || {}; Object.keys(m).forEach(function (id) { var r = m[id]; if (!r || !r.at || Date.now() - r.at > 30 * DAY) return;
      var d = (r.days || {})[T] || {}, nm = r.name || (svc === 'pet' ? '반려동물' : '아기');
      L.push({ key: svc + ':' + id, svc: svc, name: nm, pic: r.pic || '', kind: svc === 'baby' ? (r.kind === 'preg' ? '태아' : '영유아') : (r.lab || '반려동물'),
        line: svc === 'baby' ? (r.kind === 'preg' ? '오늘 기록 ' + (d.n || 0) + '건' : '오늘 수유 ' + (d.f || 0) + '회 · 잠 ' + (d.sl || 0) + '시간') : '오늘 산책 ' + (d.w || 0) + '분 · 기록 ' + (d.n || 0) + '건',
        href: svc === 'baby' ? '/baby/?kid=' + encodeURIComponent(id) : '/pet/?pet=' + encodeURIComponent(id) }); }); });
    try { if (window.DS_PARENT) DS_PARENT.list().forEach(function (p) { L.push({ key: 'parent:' + p.id, svc: 'parent', name: p.name || '어르신', pic: '', kind: '어르신',
      line: p.bp ? '최근 혈압 ' + p.bp : p.wk ? '최근 7일 기록 ' + p.wk + '건' : '복약 · 병원 일정 · 건강 수치', href: '/senior/?p=' + encodeURIComponent(p.id) }); }); } catch (e) {}
    /* 가계부의 나 · 가족(2026-11-28 대표 「동그라미 친 모듈에 가계부의 가족과 나를 넣어 줘」): 가계부 화면이 이 기기에 남긴 공간 목록(ds.salim.sp — 이름 · 이번 달 지출만)을 읽음 */
    try { var SS = JSON.parse(localStorage.getItem('ds.salim.sp') || 'null'); if (SS && Array.isArray(SS.list)) SS.list.forEach(function (x) { if (!x || !x.id || (x.kind !== 'me' && x.kind !== 'fam')) return;
      L.push({ key: 'ledger:' + x.id, svc: 'ledger', name: x.name || (x.kind === 'me' ? '나' : '가족'), pic: '', kind: x.kind === 'me' ? '가계부 · 나' : (x.club ? '가계부 · 모임' : '가계부 · 가족'),
        line: x.line || '', href: '/ledger/?sp=' + encodeURIComponent(x.id) }); }); } catch (eS) {}
    /* 가족을 만든 사람이 넣어 둔 반려동물 가운데 이 기기에 아직 기록이 없는 것: 이름 칸만(가계부 화면이 DS_FAM_GHOST 에 적음 — 누르면 반려동물 화면이 열려 함께 쓰는 기록을 받음) */
    try { var GH = window.DS_FAM_GHOST || {}; Object.keys(GH).forEach(function (k) { if (L.some(function (m) { return m.key === k; })) return; L.push({ key: k, svc: 'pet', name: GH[k], pic: '', kind: '반려동물', line: '', href: '/pet/?pet=' + encodeURIComponent(k.slice(4)), ghost: true }); }); } catch (eG) {}
    if (!L.some(function (m) { return m.svc === 'ledger'; })) L.push({ key: 'ledger:me', svc: 'ledger', name: '나', pic: '', kind: '가계부 · 나', line: '', href: '/ledger/?sp=me' });   /* 이 기기에서 가계부를 아직 안 열었어도 「나」는 늘 */
    return L;
  }
  /* 모든 화면 맨 위의 프로필 모듈 하나(2026-11-28 대표 「동그라미 친 모듈 하나만 쓸 거야」): 「오늘」 · 반려동물 · 육아 · 어르신 · 가계부가 같은 칸 · 같은 고르기 줄을 씀.
     o.cur 지금 사람 키, o.edit 오른쪽 단추, o.same(m) → 같은 화면 안에서 바꿀 때의 단추 속성(없으면 그 사람 화면으로 이동), o.fallback 목록에 없을 때 보일 사람 */
  /* 고르기 줄을 「다이어리 · 가계부」 두 줄로(2026-11-28 대표 시안 B 「이걸로 하자」): 동그라미 안에 사진 또는 첫 글자, 고른 칸만 서비스 색으로 채움 */
  /* 가족 카드 + 큰 사진(2026-11-29 대표 시안 H4 「저걸로 하자」): 위에 가족(나 · 고른 가족) 큰 카드 — 프로필 사진 겹침 · 이번 달 지출,
     그 아래 고른 가족의 프로필을 큰 사진 동그라미 + 오늘 숫자로. 다른 가족은 아래 한 줄. 누르는 동작(itemOf 의 attrs)은 예전 고르기 줄과 같음 */
  /* 지금 위치 한 줄(2026-11-29 대표 「어떻게 하면 이 화면이고 저 화면인지 · 어떻게 돌아가는지」): 가족 칸 바로 아래 + 내려도 머리줄 아래에 남음.
     가족 홈: 「○○ 홈」(프로필을 골랐으면 · 이름 + 그 화면 열기) / 그 밖: 「‹ ○○ 홈 · 지금 화면」 — ‹ 는 가족 홈으로 */
  var LASTW = null, WTAB = { dash: '가계부', manage: '기록', report: '통계', settings: '설정' };
  /* 덜어내기(2026-12-02 대표 「이제 최종 반영」): 서비스 화면(반려동물 · 영유아 · 가계부)에서는 가족 · 프로필 고르기 칸을 접어 두고 「지금 위치 한 줄」의 「바꾸기」로 펼칩니다.
     가족 홈에서는 지금처럼 늘 펼쳐 둡니다. 펼친 상태는 이 화면을 떠나면 다시 접힙니다(저장하지 않음). */
  var FOPEN = false;
  function whereLine(ctx, view) {
    var w = LASTW; if (!w || !w.sel || !w.cur) return '';
    var home = (/^ledger:me$/.test(w.sel.key) || w.sel.name === '나' ? '' : esc(w.sel.name) + ' ') + '홈', c = w.cur;
    if (ctx === 'glance') return '<div class="fam-where" data-fam-where="1"><b class="fam-wh-sr">' + home + '</b>' + (c.svc === 'ledger' ? '' : '<span class="fam-wh-sr">· ' + esc(c.name) + '</span><button type="button" class="fam-wgo" data-fam-nav="' + esc(c.href) + '" aria-label="' + esc(c.name) + ' 화면 열기">' + esc(c.name) + ' 화면 ›</button>') + '</div>';
    var lab = ctx === 'ledger' ? (WTAB[view] || '') : c.name;
    return '<div class="fam-where" data-fam-where="1"><button type="button" class="fam-wb" data-fam-home="' + esc(w.sel.key) + '" aria-label="' + home + '으로 돌아가기"><i aria-hidden="true">‹</i>' + home + '</button>' + (lab ? '<span>· ' + esc(lab) + '</span>' : '') + '<button type="button" class="fam-wsw" data-fam-sw="1" aria-expanded="' + FOPEN + '" aria-label="가족 · 프로필 바꾸기">바꾸기<i aria-hidden="true">' + (FOPEN ? '⌃' : '⌄') + '</i></button></div>';
  }
  function whereBare() {   /* 프로필이 아직 없어 가족 칸이 없는 가족 홈에도 같은 한 줄 */
    var nm = '', f1 = ''; try { var t = localStorage.getItem('ds.today.who') || '', k = /^ledger:/.test(t) ? t : (localStorage.getItem('ds.h4.fam') || '');
      ((JSON.parse(localStorage.getItem('ds.salim.sp') || 'null') || {}).list || []).forEach(function (x) { if (x.kind !== 'fam') return; if (!f1) f1 = x.name || ''; if ('ledger:' + x.id === k && x.name) nm = x.name; }); } catch (e) {}
    nm = nm || f1;
    return '<div class="fam-where" data-fam-where="1"><b class="fam-wh-sr">' + (nm ? esc(nm) + ' ' : '') + '홈</b></div>';
  }
  function goHome(key) {
    try { localStorage.setItem('ds.today.who', key); localStorage.setItem('ds.h4.fam', key); } catch (e) {}
    if (typeof window.DS_LEDGER_HOME === 'function') return window.DS_LEDGER_HOME(key);
    location.href = '/ledger/?go=glance';
  }
  /* 가족 칸이 화면 밖으로 올라가면 같은 한 줄을 머리줄 아래에 붙여 둠 */
  function whereSync() {
    try {
      var src = document.querySelector('.fam-where[data-fam-where]'), fx = document.getElementById('fam-where-fx');
      var hd = document.querySelector('header.top') || document.querySelector('.topbar') || document.querySelector('header'), top = 0;
      if (hd) { var hr = hd.getBoundingClientRect(), ps = getComputedStyle(hd).position; if ((ps === 'sticky' || ps === 'fixed') && hr.bottom > 0) top = Math.round(hr.bottom); }
      var busy = document.querySelector('#sheetWrap:not([hidden]), .sheet-wrap.on, .sheet.on, .modal.on, #ds-t1, #fam-sh, #ds-acsh');
      var show = !!src && src.offsetParent !== null && src.getBoundingClientRect().bottom < top + 2 && !busy;
      if (!show) { if (fx) fx.hidden = true; return; }
      if (!fx) { fx = document.createElement('div'); fx.id = 'fam-where-fx'; fx.className = 'fam-where'; document.body.appendChild(fx); }
      if (fx._h !== src.innerHTML) { fx.innerHTML = src.innerHTML; fx._h = src.innerHTML; }
      fx.style.top = top + 'px'; fx.hidden = false;
    } catch (e) {}
  }
  if (window.top === window) { addEventListener('scroll', whereSync, { passive: true }); addEventListener('resize', whereSync); setInterval(whereSync, 700); }
  var EDITS = {};
  function editSheet(k) {
    var m = members().filter(function (x) { return x.key === k; })[0]; if (!m) return;
    /* 반려동물은 여기서 바로 숨기기 · 삭제(2026-11-29 대표 「삭제 버튼은 또 어딨어 · 쉽게 찾을 수 있게」): 반려동물 화면이 받아 처리(?pdo=) — 숨기기는 기록 그대로, 삭제는 두 번 확인 */
    var pid = m.svc === 'pet' ? k.slice(4) : '', more = pid ? '<button type="button" class="btn" data-fam-go="/pet/?pet=' + encodeURIComponent(pid) + '&pn=' + encodeURIComponent(m.name || '') + '&pdo=off">내 화면에서 숨기기</button><button type="button" class="btn" data-fam-go="/pet/?pet=' + encodeURIComponent(pid) + '&pn=' + encodeURIComponent(m.name || '') + '&pdo=del" style="color:#B5473A">프로필 삭제</button><span style="font-size:12.5px;color:var(--u-mid,#77706a);text-align:center;line-height:1.5">숨기기는 기록을 그대로 두고 내 화면에서만 뺍니다. 함께 쓰는 분의 반려동물도 내 화면에서만 빠집니다.</span>' : '';
    sheet(m.name + ' 수정', '<button type="button" class="btn" data-fam-photo="' + esc(k) + '">사진 바꾸기</button><button type="button" class="btn" data-fam-editgo="' + esc(k) + '">이름 · 정보 수정</button>' + more);
  }
  function editGo(k) {   /* 그 화면이 원래 하던 「수정」(프로필 화면 열기 등)을 그대로 누르고, 이미 그 화면이면 입력 칸으로 내려감 */
    var at = EDITS[k]; close(); if (!at) return;
    var h = document.createElement('div'); h.hidden = true; h.innerHTML = '<button type="button" ' + at + '></button>'; document.body.appendChild(h); try { h.firstChild.click(); } catch (e) {} h.remove();
    [450, 1100].forEach(function (ms) { setTimeout(function () { try { var f = document.getElementById('pName') || document.querySelector('#view form input, main form input'); if (f && !f.closest('#fam-sh') && f.getClientRects().length) { var r = f.getBoundingClientRect(); if (r.top > innerHeight * 0.7 || r.top < 60) window.scrollTo({ top: Math.max(0, window.scrollY + r.top - innerHeight * 0.35), behavior: 'smooth' }); } } catch (e) {} }, ms); });
  }
  function groupBar(M, cur, itemOf, add, edit) {
    var D = M.filter(function (m) { return m.svc !== 'ledger'; }), L = M.filter(function (m) { return m.svc === 'ledger' && m.key !== 'ledger:all'; });
    var SS = {}, FC = {}; try { ((JSON.parse(localStorage.getItem('ds.salim.sp') || 'null') || {}).list || []).forEach(function (x) { SS['ledger:' + x.id] = x; }); } catch (e) {}
    try { FC = JSON.parse(localStorage.getItem('ds.w.fam') || '{}') || {}; } catch (e) { FC = {}; }
    var isMe = function (f) { var x = SS[f.key]; return x ? x.kind === 'me' : f.key === 'ledger:me'; };
    var anyWho = L.some(function (f) { return SS[f.key] && Array.isArray(SS[f.key].who); });
    var profs = function (f) { var x = SS[f.key];
      if (isMe(f)) return !anyWho ? D : D.filter(function (m) { return !L.some(function (g) { var y = SS[g.key]; return y && Array.isArray(y.who) && y.who.indexOf(m.key) >= 0; }); });
      return x && Array.isArray(x.who) ? D.filter(function (m) { return x.who.indexOf(m.key) >= 0; }) : D; };
    /* 「나」 칸 없음(2026-12-03 대표): 가장 먼저 만든 가족이 기본. 「나」에 있던 프로필(어느 가족에도 넣지 않은 것)은 첫 가족에 함께 보임 */
    var Lf = L.filter(function (f) { return !isMe(f); }), meE = L.filter(isMe)[0] || null, first = Lf[0] || null, noFam = !first;
    var profs0 = profs; profs = function (f) { if (!f) return D; if (f !== first) return profs0(f); var x = SS[f.key]; if (!x || !Array.isArray(x.who)) return D; var a = profs0(f), u = meE ? profs0(meE) : []; return a.concat(u.filter(function (m) { return a.indexOf(m) < 0; })); };
    var me = first || meE || L[0], sel = null, k0 = ''; try { k0 = localStorage.getItem('ds.h4.fam') || ''; } catch (e) {}
    if (cur && cur.svc === 'ledger') sel = Lf.filter(function (f) { return f.key === cur.key; })[0] || me;
    else if (cur) { var has = function (f) { return f && profs(f).some(function (m) { return m.key === cur.key; }); };
      var st = Lf.filter(function (f) { return f.key === k0; })[0];
      sel = has(st) ? st : (Lf.filter(function (f) { return SS[f.key] && Array.isArray(SS[f.key].who) && has(f); })[0] || (has(me) ? me : Lf.filter(has)[0]) || me); }
    if (!sel) sel = me;
    LASTW = { sel: sel, cur: cur };
    try { if (sel && cur && cur.svc === 'ledger') localStorage.setItem('ds.h4.fam', sel.key); } catch (e) {}
    var ini = function (m) { return esc(String(m.name || '').replace(/^\([^)]*\)\s*/, '').slice(0, 1)); };
    var face = function (m) { return m.pic ? '<img src="' + esc(m.pic) + '" alt="">' : ini(m); };
    var col = function (m) { return (C[m.svc] || C.pet)[0]; };
    var won = function (n) { return '₩' + Math.round(n || 0).toLocaleString('ko-KR'); };
    var big = function (f) { var x = SS[f.key] || {}, c = FC[String(f.key).slice(7)], mm = /₩[\d,]+/.exec(x.line || f.line || '');
      return isMe(f) ? (mm ? mm[0] : '') : (c && typeof c.total === 'number' ? won(c.total) : ''); };
    var fcard = function (f) { var it = itemOf(f), on = f === sel, P = profs(f), bg = big(f);
      return '<button type="button" class="h4-f' + (on ? ' on' : '') + '" aria-pressed="' + on + '" ' + (it.attrs || '') + '><span class="h4-fh"><i aria-hidden="true">' + ini(f) + '</i><b>' + esc(f.name) + '</b></span>'
        + '<span class="h4-st" aria-hidden="true">' + (P.length ? P.slice(0, 4).map(function (m) { return '<i style="--c:' + col(m) + '">' + face(m) + '</i>'; }).join('') : '<i class="no"></i>') + '</span>'
        + '<span class="h4-n">' + (bg || '프로필 ' + P.length) + '</span><small>' + (bg ? '이번 달 · 프로필 ' + P.length : (isMe(f) ? '내 가계부' : '가족 가계부')) + '</small></button>'; };
    var P = sel && !noFam ? profs(sel) : D, fam = !!sel && !noFam, canPick = fam && typeof window.DS_LEDGER_SPNEW === 'function';
    var stat = function (m) { return esc(String(m.line || '').replace(/^오늘\s*/, '').split(' · ')[0] || ''); };
    var pbtn = function (m) { var it = itemOf(m), on = !!it.on, at = on && /data-fam-noop/.test(it.attrs || '') ? 'data-fam-photo="' + esc(m.key) + '"' : (it.attrs || '');
      return '<button type="button" class="h4-p' + (on ? ' on' : '') + '" aria-pressed="' + on + '" ' + at + ' style="--c:' + col(m) + '"><i aria-hidden="true">' + face(m) + '</i><b>' + esc(m.name) + '</b></button>'; };
    var PP = fam && SS[sel.key] && Array.isArray(SS[sel.key].ppl) ? SS[sel.key].ppl : [], sid = sel ? String(sel.key).slice(7) : '';
    var PID = fam && SS[sel.key] && Array.isArray(SS[sel.key].pid) ? SS[sel.key].pid : [];
    var hbtn = function (n, i) { var hu = String(PID[i] || ''), him = hu && AV.map[hu]; return '<button type="button" class="h4-p h4-hu" ' + (hu ? 'data-uid="' + esc(hu) + '" ' : '') + (typeof window.DS_LEDGER_SPNEW === 'function' ? 'data-famwho="' + esc(sid) + '"' : 'data-fam-nav="/ledger/?sp=' + encodeURIComponent(sid) + '"') + ' aria-label="' + esc(n) + ' · 구성원" style="--c:var(--u-acc,#A8432F)"><i aria-hidden="true">' + (him ? '<img src="' + esc(him) + '" alt="" style="width:100%;height:100%;object-fit:cover;display:block">' : esc(String(n).replace(/^\([^)]*\)\s*/, '').slice(0, 1))) + '</i><b>' + esc(n) + '</b></button>'; };
    /* 내 칸은 프로필 줄에서 뺌 — 내 프로필은 머리줄 오른쪽 내 계정 동그라미(2026-12-03 대표 「나는 상단 오른쪽 프로필로 · 저기서는 없애줘」) */
    var MI = meInfo(), RL = myRole(sel && sel.key), mbtn = false && MI.id ? '<button type="button" class="h4-p h4-hu h4-me" data-fam-me="1" aria-label="' + esc(MI.name) + ' · 내 프로필 수정" style="--c:var(--u-ink,#1F1B16)"><i aria-hidden="true">' + meFace(MI) + '</i><b>' + esc(RL ? '나 · ' + RL : MI.name) + '</b></button>' : '';
    try { setTimeout(avLoad, 0); } catch (eL) {}
    var addAt = canPick ? 'data-famwho="' + esc(sid) + '"' : ((add && add.attrs) || '');
    var famAdd = typeof window.DS_LEDGER_SPNEW === 'function' ? 'data-spnew="fam"' : 'data-fam-nav="/ledger/?spnew=fam"';
    var HOME = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/></svg>';
    var PLUS = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
    /* 가족은 한 번에 하나만 보이고 옆으로 밀어 바꿈(같은 날 대표 「슬라이딩해서 변경 · 보이는 건 하나만」) — 밀어서 멈춘 가족이 고른 가족이 됨(slideSync) */
    var fslide = function (f) { var it = itemOf(f), on = f === sel, Q = profs(f), x = SS[f.key] || {}, bg = big(f), np = Array.isArray(x.ppl) ? x.ppl.length + 1 : 1;
      return '<button type="button" class="h4-f h5-f' + (on ? ' on' : '') + '" aria-pressed="' + on + '" ' + (it.attrs || '') + '><span class="h5-ic" aria-hidden="true">' + HOME + '</span><span class="h5-tx"><b>' + esc(f.name) + '</b><small>' + (window.DS_LANG === 'en' ? np + (np === 1 ? ' member' : ' members') + ' · ' + Q.length + (Q.length === 1 ? ' profile' : ' profiles') : '구성원 ' + np + '명 · 프로필 ' + Q.length) + '</small></span>'
        + '<span class="h4-st" aria-hidden="true">' + Q.slice(0, 3).map(function (m) { return '<i style="--c:' + col(m) + '">' + face(m) + '</i>'; }).join('') + '</span>' + (bg ? '<span class="h4-n">' + bg + '</span>' : '') + '</button>'; };
    var addSlide = noFam
      ? '<button type="button" class="h4-f h5-f h5-new" data-fam-onb="1" aria-label="가족 만들기"><span class="h5-ic" aria-hidden="true">' + PLUS + '</span><span class="h5-tx"><b>가족 만들기</b><small>가족 이름을 정하고 시작합니다</small></span></button>'
      : '<button type="button" class="h4-f h4-fadd h5-f h5-new" ' + famAdd + ' aria-label="가족 추가"><span class="h5-ic" aria-hidden="true">' + PLUS + '</span><span class="h5-tx"><b>가족 추가</b><small>새 가족 만들기</small></span></button>';
    var nS = Lf.length + 1, si = Math.max(0, Lf.indexOf(sel));
    var dots = nS > 1 ? '<div class="h5-dots" aria-hidden="true">' + Lf.map(function (f, i) { return '<i' + (i === si ? ' class="on"' : '') + '></i>'; }).join('') + '<i></i></div>' : '';
    var allOn = !cur || cur.svc === 'ledger', allAt = fam ? (allOn && /data-fam-noop/.test(itemOf(sel).attrs || '') ? 'data-fam-noop="1"' : (itemOf(sel).attrs || '')) : '';
    var allBtn = fam ? '<button type="button" class="h4-p h5-all' + (allOn ? ' on' : '') + '" aria-pressed="' + allOn + '" ' + allAt + ' aria-label="' + esc(sel.name) + ' 전체 보기" style="--c:var(--u-acc,#A8432F)"><i aria-hidden="true">' + HOME + '</i><b>전체</b></button>' : '';
    var addBtn = '<button type="button" class="h4-p h5-add h4-lnk" ' + ((add && add.attrs) || addAt) + ' aria-label="새 프로필 추가"><i aria-hidden="true">' + PLUS + '</i><b>추가</b></button>';
    var editBtn = canPick ? '<button type="button" class="h4-lnk h5-edit" data-famwho="' + esc(sid) + '" aria-label="' + esc(sel.name) + ' 프로필 · 구성원 넣고 빼기">편집</button>'
      : (edit && edit.attrs && cur && cur.svc !== 'ledger' && (edit.label || '수정') === '수정' ? (function () { EDITS[cur.key] = edit.attrs; return '<button type="button" class="h4-lnk h5-edit" data-fam-edit="' + esc(cur.key) + '" aria-label="' + esc(cur.name) + ' 사진 · 정보 수정">편집</button>'; })() : '');
    setTimeout(slideFix, 0);
    return '<div class="h4 h5">'
      + '<div class="h5-sw"><button type="button" class="h5-nav pv" data-h5-nav="-1" aria-label="이전 가족">‹</button>'
      + '<div class="h4-fams h5-sl" role="group" aria-label="가족 고르기 · 옆으로 밀어 바꾸기">' + Lf.map(fslide).join('') + addSlide + '</div>'
      + '<button type="button" class="h5-nav nx" data-h5-nav="1" aria-label="다음 가족">›</button></div>' + dots
      + '<div class="h4-pan h5-pan"><div class="h4-ps h5-ps" role="group" aria-label="프로필 고르기">' + allBtn + mbtn + P.map(pbtn).join('') + PP.map(hbtn).join('') + addBtn + '</div>' + editBtn + '</div></div>';
  }
  /* 이 가족에서 쓰는 내 호칭(가족 만들기의 「나는 누구」 — 이 기기에만 둠, 서버로 보내지 않음) */
  function myRole(key) { try { var u = meUser(), M = JSON.parse(localStorage.getItem('ds.fam.role') || '{}') || {}, id = (u && u.id) || ''; if (!key) return ''; if (id && M[id + '|' + key]) return M[id + '|' + key]; var hit = ''; Object.keys(M).forEach(function (k) { if (!id && k.slice(k.indexOf('|') + 1) === key) hit = M[k]; }); return hit; } catch (e) { return ''; } }
  /* 밀어서 멈춘 가족을 고름 · 다시 그린 뒤에는 고른 가족 자리로(움직임 없이) */
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-fam-onb]'); if (!b) return; e.preventDefault(); if (window.DS_ONB && DS_ONB.open) DS_ONB.open(true); else location.href = '/ledger/?onb=1'; });
  var SLT = 0, SLQ = 0;
  function slideFix() { try { [].forEach.call(document.querySelectorAll('.h5-sl'), function (el) { var on = el.querySelector('.h5-f.on'); if (on) { var x = on.offsetLeft - el.offsetLeft; if (Math.abs(el.scrollLeft - x) > 2) { SLQ = Date.now() + 350; el.scrollLeft = x; } } navFix(el); }); } catch (e) {} }
  /* PC(마우스)에서는 양옆 화살표를 눌러 넘김(2026-12-03 대표) — 화살표는 마우스 기기에서만 보임(css) */
  function slideAt(el) { var K = el.querySelectorAll('.h5-f'), bi = 0, bd = 1e9; [].forEach.call(K, function (k, i) { var d = Math.abs((k.offsetLeft - el.offsetLeft) - el.scrollLeft); if (d < bd) { bd = d; bi = i; } }); return { K: K, i: bi }; }
  function navFix(el, at) { try { var w = el.parentNode; if (!w || !w.classList.contains('h5-sw')) return; var c = slideAt(el), i = at == null ? c.i : at, pv = w.querySelector('.h5-nav.pv'), nx = w.querySelector('.h5-nav.nx'); if (pv) pv.disabled = i <= 0; if (nx) nx.disabled = i >= c.K.length - 1; } catch (e) {} }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-h5-nav]'); if (!b) return; e.preventDefault(); e.stopPropagation();
    var el = b.parentNode.querySelector('.h5-sl'); if (!el) return;
    var c = slideAt(el), to = Math.max(0, Math.min(c.K.length - 1, c.i + (+b.getAttribute('data-h5-nav')))), k = c.K[to]; if (!k || to === c.i) return;
    var x = k.offsetLeft - el.offsetLeft, calm = false; try { calm = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (x2) {}
    navFix(el, to);
    try { el.scrollTo({ left: x, behavior: calm ? 'auto' : 'smooth' }); } catch (x3) { el.scrollLeft = x; }
  }, true);
  document.addEventListener('scroll', function (e) {
    var el = e.target; if (!el || !el.classList || !el.classList.contains('h5-sl') || Date.now() < SLQ) return;
    clearTimeout(SLT); SLT = setTimeout(function () { try {
      var K = el.querySelectorAll('.h5-f'), best = null, bd = 1e9; [].forEach.call(K, function (k) { var d = Math.abs((k.offsetLeft - el.offsetLeft) - el.scrollLeft); if (d < bd) { bd = d; best = k; } });
      var D2 = (el.closest('.h5') || el.parentNode).querySelectorAll('.h5-dots i'); navFix(el); [].forEach.call(D2, function (d, i) { d.classList.toggle('on', K[i] === best); });
      if (best && !best.classList.contains('on') && !best.classList.contains('h5-new')) { SLQ = Date.now() + 500; best.click(); }
    } catch (x) {} }, 160);
  }, true);
  function topCard(o) {
    css(); o = o || {};
    var M = members(); (o.local || []).forEach(function (f) { if (!f || !f.key) return; var i = -1; M.forEach(function (m, j) { if (m.key === f.key) i = j; }); if (i < 0) M.push(f); else M[i] = Object.assign({}, M[i], f, { pic: f.pic || M[i].pic, line: M[i].line || f.line }); });
    if (o.fallback && !M.some(function (m) { return m.key === o.fallback.key; })) M.push(o.fallback);   /* o.local: 그 화면이 아는 같은 서비스 대상(요약이 아직 없어도 보이게) */
    if (!M.length || !window.DS_PICKBAR || !DS_PICKBAR.card) return '';
    var cur = M.filter(function (m) { return m.key === o.cur; })[0] || M[0], c = C[cur.svc] || C.pet;
    var bar = groupBar(M, cur, function (m) { var sa = o.same ? o.same(m) : null;
        return { label: m.name, on: m.key === cur.key, color: (C[m.svc] || C.pet)[0], attrs: sa || (m.key === cur.key ? 'data-fam-noop="1"' : m.svc === 'ledger' ? 'data-fam-home="' + esc(m.key) + '"' : 'data-fam-nav="' + esc(m.href) + '"') }; },
      { attrs: window.DS_PARENT ? 'data-fam-who="1"' : 'data-fam-nav="/care/"', aria: '돌볼 가족 추가' }, o.edit || { attrs: 'data-fam-nav="' + esc(cur.href) + '"', aria: cur.name + ' 화면 열기', label: '열기' });
    return '<div class="fam-prof fam-h4 fam-min' + (FOPEN ? ' fam-open' : '') + '" data-no-fold="1">' + DS_PICKBAR.card({ avBtn: { attrs: 'data-fam-photo="' + esc(cur.key) + '"', aria: cur.name + ' 사진 보기 · 바꾸기' }, color: c[0], av: o.av || (cur.pic ? '<img src="' + esc(cur.pic) + '" alt="">' : icon(c[1], 28)), name: cur.name, sub: o.sub || (cur.kind + (cur.line ? ' · ' + cur.line : '')),
      edit: o.edit || { attrs: 'data-fam-nav="' + esc(cur.href) + '"', aria: cur.name + ' 화면 열기', label: '열기' }, bar: bar }) + whereLine(o.view || cur.svc === 'ledger' ? 'ledger' : 'prof', o.view) + '</div>';
  }
  /* 프로필 사진(2026-11-28 대표 「사진 누르면 사진 보기 · 사진 편집 · 사진 삭제」): 그림을 누르면 창. 바꾸기 · 지우기는 그 사람의 화면이 맡김(DS_FAMILY.photo[서비스]) — 다른 화면에서는 그 화면으로 보냄.
     사진은 기기에서 줄여(긴 변 620) 각 화면이 원래 저장하던 곳에 그대로 저장합니다(반려동물: 계정 기록, 육아: 이 기기). */
  var PHK = null, PHDEL = 0;
  function shrink(file, cb) { var r = new FileReader(); r.onload = function () { var im = new Image(); im.onload = function () { var mx = 620, sc = Math.min(1, mx / Math.max(im.width, im.height)), cv = document.createElement('canvas'); cv.width = Math.round(im.width * sc); cv.height = Math.round(im.height * sc); cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); cb(cv.toDataURL('image/jpeg', 0.72)); }; im.onerror = function () { toast('사진을 읽지 못했습니다'); }; im.src = r.result; }; r.readAsDataURL(file); }
  function photoSheet(key) {
    var M = members(), m = M.filter(function (x) { return x.key === key; })[0]; if (!m) return;
    var H = (DS_FAMILY.photo || {})[m.svc], own = H && H.can && H.can(key);
    if (H && H.pic) { try { m = Object.assign({}, m, { pic: H.pic(key) || '' }); } catch (eP) {} }
    PHK = key; PHDEL = 0;
    sheet(m.name + ' 사진', (m.pic ? '<img src="' + esc(m.pic) + '" alt="' + esc(m.name) + ' 사진" style="display:block;width:100%;max-height:52vh;object-fit:contain;border-radius:18px;background:var(--u-bg)">' : '<p class="note" style="text-align:center;padding:18px 0">아직 사진이 없습니다.</p>')
      + (own ? '<div class="two"><label class="btn ghost" style="display:flex;align-items:center;justify-content:center;cursor:pointer">' + (m.pic ? '사진 바꾸기' : '사진 추가') + '<input type="file" accept="image/*" data-fam-phin="1" hidden></label>'
        + (m.pic ? '<button type="button" class="btn ghost" data-fam-recrop="1">위치 · 크기 맞추기</button></div><div style="display:flex"><button type="button" class="btn ghost del" data-fam-phdel="1" style="flex:1">사진 삭제</button>' : '<button type="button" class="btn ghost" data-fam-x="1">닫기</button>') + '</div><p class="note">' + (m.svc === 'baby' ? '사진은 이 기기에만 저장됩니다.' : '사진은 기기에서 줄여 프로필에 저장됩니다.') + '</p>'
        : (H === undefined && m.href ? '<button type="button" class="btn ghost" data-fam-go="' + esc(m.href) + '">' + esc(m.name) + ' 화면에서 바꾸기</button>' : '')));
  }
  function profileCard(M) {
    var k0 = ''; try { k0 = localStorage.getItem('ds.today.who') || ''; } catch (e) {}
    var cur = M.filter(function (m) { return m.key === k0; })[0] || M.filter(function (m) { return m.svc === 'ledger' && m.key !== 'ledger:me' && m.key !== 'ledger:all'; })[0] || M.filter(function (m) { return m.svc === 'ledger'; })[0] || M[0], c = C[cur.svc] || C.pet;
    var bar = groupBar(M, cur, function (m) { return { label: m.name, on: m.key === cur.key, color: (C[m.svc] || C.pet)[0], attrs: 'data-fam-pick="' + esc(m.key) + '"' }; },
      { attrs: window.DS_PARENT ? 'data-fam-who="1"' : 'data-href="/care/"', aria: '돌볼 가족 추가' }, { attrs: 'data-href="' + esc(cur.href) + '"', aria: cur.name + ' 화면 열기', label: '열기' });
    return '<div class="fam-prof fam-h4" data-no-fold="1">' + DS_PICKBAR.card({ avBtn: { attrs: 'data-fam-photo="' + esc(cur.key) + '"', aria: cur.name + ' 사진 보기 · 바꾸기' }, color: c[0], av: cur.pic ? '<img src="' + esc(cur.pic) + '" alt="">' : icon(c[1], 28), name: cur.name, sub: cur.kind + ' · ' + cur.line,
      edit: { attrs: 'data-href="' + esc(cur.href) + '"', aria: cur.name + ' 화면 열기', label: '열기' }, bar: bar }) + whereLine('glance') + '</div>';
  }
  function careStrip() {
    css();
    try { if (window.DS_PICKBAR && DS_PICKBAR.card) { var M0 = members(); if (M0.some(function (m) { return m.svc !== 'ledger'; }) || M0.some(function (m) { return m.svc === 'ledger' && m.key !== 'ledger:me' && m.key !== 'ledger:all'; }) || typeof window.DS_LEDGER_FAMNEW === 'function') return profileCard(M0); } } catch (eP) {}   /* 가족 칸은 프로필이 없어도 늘(2026-12-03 — 가족이 기본) */   /* 가계부만 있으면 돌볼 가족 추가 안내 */
    var o = cross(), T = today(), L = [];
    ['baby', 'pet'].forEach(function (svc) { var m = o[svc] || {}; Object.keys(m).forEach(function (id) { var r = m[id]; if (!r || !r.at || Date.now() - r.at > 30 * DAY) return; L.push({ svc: svc, id: id, r: r }); }); });
    var PT = ''; try { PT = window.DS_PARENT ? DS_PARENT.stripTiles() : ''; } catch (e) { PT = ''; }
    if (!L.length && !PT) return '<div class="card fam-card fam-empty" data-ds-new="2026-11-27"><b style="font-size:16px">돌볼 가족을 추가해 보세요</b><span class="sub">반려동물 · 아이를 추가하면 오늘 소식이 여기에 모입니다.</span>'
      + '<div class="fam-act"><button type="button" class="btn ghost" data-href="/pet/" style="--c:' + C.pet[0] + '">' + icon('paw', 16) + ' 반려동물</button><button type="button" class="btn ghost" data-href="/baby/" style="--c:' + C.baby[0] + '">' + icon('baby', 16) + ' 아이</button>' + '</div></div>' + whereBare();
    return '<div class="fam-strip" data-ds-new="2026-11-27">' + L.map(function (x) {
      var r = x.r, d = (r.days || {})[T] || {}, c = C[x.svc], nm = r.name || (x.svc === 'pet' ? '반려동물' : '아기');
      var line = x.svc === 'baby' ? (r.kind === 'preg' ? '오늘 기록 ' + (d.n || 0) : '수유 ' + (d.f || 0) + ' · 잠 ' + (d.sl || 0) + '시간') : '산책 ' + (d.w || 0) + '분 · 기록 ' + (d.n || 0);
      var href = x.svc === 'baby' ? '/baby/?kid=' + encodeURIComponent(x.id) : '/pet/?pet=' + encodeURIComponent(x.id);
      return '<button type="button" class="fam-sc" data-href="' + esc(href) + '" style="--c:' + c[0] + '"><span class="av">' + (r.pic ? '<img src="' + esc(r.pic) + '" alt="">' : icon(c[1], 20)) + '</span><span class="tx"><b>' + esc(nm) + '</b><small>' + esc(line) + '</small></span></button>';
    }).join('') + PT + '<button type="button" class="fam-sc add" ' + (window.DS_PARENT ? 'data-fam-who="1"' : 'data-href="/care/"') + ' aria-label="돌볼 가족 추가"><span class="av"><b style="font-size:22px;line-height:1" aria-hidden="true">+</b></span><span class="tx"><b>추가</b><small>아이 · 어르신 · 반려동물</small></span></button></div>' + whereBare();
  }
  /* ---------- 창 ---------- */
  var ED = null;
  function close() { var w = document.getElementById('fam-sh'); if (w) w.remove(); ED = null; }
  /* 나(계정 주인)의 이름 · 사진(2026-11-29 대표 「맨 앞에 나도 표시 · 나도 프로필 사진이나 이름 설정」): 이름은 계정의 표시 이름(함께 쓰는 가족에게 보이는 그 이름),
     사진은 이 기기에만(ds.me.ph.<계정> — 서버로 보내지 않음). 저장은 이용자가 「저장」을 누를 때만 */
  var MENM = null;
  function meUser() { try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (/^sb-.*-auth-token$/.test(k)) { var v = JSON.parse(localStorage.getItem(k) || 'null'), u = v && (v.user || (v.currentSession && v.currentSession.user)); if (u && u.id) return u; } } } catch (e) {} return null; }
  function meInfo() {
    var u = meUser(), m = (u && u.user_metadata) || {}, nm = String(m.display_name || m.name || m.full_name || '').trim(), ph = '';
    if (MENM && u && MENM.id === u.id) nm = MENM.nm;   /* 방금 저장한 이름(로그인 정보가 새로 고쳐지기 전까지) */
    if (!nm && u && u.email) nm = String(u.email).split('@')[0].slice(0, 12);
    try { ph = u ? (localStorage.getItem('ds.me.ph.' + u.id) || '') : ''; } catch (e) {}
    if (!/^data:image\//.test(ph) && u && AV.map[u.id]) ph = AV.map[u.id];   /* 다른 기기에서 올린 내 사진 */
    return { id: u ? u.id : '', name: nm || '나', ph: /^data:image\//.test(ph) ? ph : '' };
  }
  var MECL = null, ME = null;
  /* 프로필 사진을 연결한 가족에게도(2026-11-29 대표 「프사는 가족 구성원들도 다 볼 수 있게」 — sql/1269, 처리방침 12월 16일판 3-6):
     이용자가 「가족에게도 보이게 하기」를 켠 사진만 계정에 저장하고, 함께 쓰기로 연결이 수락된 사람끼리만 봄. 2026-12-29 부터(그 전에는 시험 계정). 서버 함수가 없거나 닫혀 있으면 지금처럼 기기에만 */
  var AV = { open: false, map: {}, at: 0, busy: false };
  try { var av0 = JSON.parse(sessionStorage.getItem('ds.me.av') || 'null'); if (av0 && av0.map) { AV.map = av0.map; AV.open = !!av0.open; } } catch (eA) {}
  function avPaint() {
    try { [].forEach.call(document.querySelectorAll('.h4-hu[data-uid]'), function (b) { var im = AV.map[b.getAttribute('data-uid')], i = b.querySelector('i'); if (im && i && !i.querySelector('img')) i.innerHTML = '<img src="' + esc(im) + '" alt="" style="width:100%;height:100%;object-fit:cover;display:block">'; });
      accPaint(); var N = meInfo(); [].forEach.call(document.querySelectorAll('.h4-me > i'), function (i) { if (N.ph && !i.querySelector('img')) i.innerHTML = meFace(N); }); } catch (e) {}
  }
  /* 머리줄 오른쪽 내 계정 동그라미 = 내 프로필(사진이 있으면 사진, 없으면 이름 첫 글자는 원래대로) */
  function accPaint() { try { var N = meInfo(); [].forEach.call(document.querySelectorAll('#acBtn, #cb-acc'), function (b) {
      var im = b.querySelector('img.me-ph');
      if (!N.ph) { if (im) { im.remove(); b.removeAttribute('data-ini'); if (b.id === 'acBtn') b.textContent = String(N.name).replace(/^\([^)]*\)\s*/, '').slice(0, 1).toUpperCase(); } return; }
      if (im) { if (im.getAttribute('src') !== N.ph) im.setAttribute('src', N.ph); return; }
      b.style.overflow = 'hidden'; b.style.padding = '0';
      b.innerHTML = '<img class="me-ph" src="' + esc(N.ph) + '" alt="" style="width:100%;height:100%;object-fit:cover;display:block;border-radius:50%">';
    }); } catch (e) {} }
  (function () { var n = 0, t = setInterval(function () { accPaint(); if (++n > 16) clearInterval(t); }, 700); })();
  function avLoad(force) {
    if (AV.busy || (!force && AV.at && Date.now() - AV.at < 300000)) return; var c = meClient(); if (!c || !c.rpc || !meUser()) return;
    AV.busy = true;
    c.rpc('ds_me_avatars').then(function (r) { AV.busy = false; AV.at = Date.now(); if (!r || r.error || !r.data) return;
      var m = {}; (r.data.list || []).forEach(function (x) { if (x && x.id && /^data:image\/jpeg;base64,/.test(String(x.img || ''))) m[x.id] = x.img; });
      AV.map = m; AV.open = !!r.data.open; try { sessionStorage.setItem('ds.me.av', JSON.stringify({ open: AV.open, map: m })); } catch (e) {} avPaint(); }, function () { AV.busy = false; AV.at = Date.now(); });
  }
  function meClient() { var c = window.DS_FAMILY && DS_FAMILY.sb; if (c && c.auth) return c; if (MECL) return MECL; try { if (window.supabase && window.supabase.createClient) MECL = window.supabase.createClient('https://rnyfvhttbqkuaixotloc.supabase.co', 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-'); } catch (e) {} return MECL; }
  function meFace(I, big) { return I.ph ? '<img src="' + esc(I.ph) + '" alt="" style="width:100%;height:100%;object-fit:cover;display:block">' : esc(String(I.name).replace(/^\([^)]*\)\s*/, '').slice(0, 1)); }
  function meSheet() {
    var I = meInfo(); if (!I.id) return toast('로그인 정보를 확인하지 못했습니다');
    if (!ME) ME = { ph: I.ph, name: I.name === '나' ? '' : I.name, busy: false, share: !!AV.map[I.id], was: !!AV.map[I.id] };
    else { var sh0 = document.getElementById('fam-me-sh'); if (sh0) ME.share = sh0.checked; }
    sheet('내 프로필', '<div style="display:flex;flex-direction:column;align-items:center;gap:10px"><span id="fam-me-av" style="width:96px;height:96px;border-radius:50%;overflow:hidden;display:grid;place-items:center;background:color-mix(in srgb,var(--u-acc,#A8432F) 14%,#fff);color:var(--u-acc,#A8432F);font-size:34px;font-weight:800">' + meFace({ ph: ME.ph, name: ME.name || I.name }) + '</span>'
      + '<div class="two" style="width:100%"><label class="btn" style="flex:1;display:grid;place-items:center;cursor:pointer">사진 고르기<input type="file" accept="image/*" data-fam-mein="1" hidden></label>' + (ME.ph ? '<button type="button" class="btn del" data-fam-mephdel="1">사진 지우기</button>' : '') + '</div></div>'
      + '<label class="fld"><span>이름</span><input type="text" id="fam-me-nm" maxlength="20" autocomplete="off" placeholder="예: (예시) 엄마" value="' + esc(ME.name) + '"></label>'
      + (AV.open ? '<label class="ck"><input type="checkbox" id="fam-me-sh"' + (ME.share ? ' checked' : '') + '> 사진을 가족에게도 보이게 하기 <small>(선택)</small></label>'
          + '<p class="note">켜면 이 사진 1장을 계정에 저장하고, 내 계정 「함께 쓰기」로 연결된 분들에게만 보여 드립니다. 끄거나 탈퇴하면 계정에서 삭제합니다. 켜지 않아도 다른 기능에 제한이 없으며, 자세한 내용은 <a href="/policies/privacy.html" target="_blank" rel="noopener" style="color:var(--u-acc,#A8432F)">개인정보 처리방침</a>을 따릅니다. 이름은 함께 쓰는 가족에게 보입니다.</p>'
        : '<p class="note">이름은 함께 쓰는 가족에게 보입니다. 사진은 지금은 이 기기에만 저장하며, 2026년 12월 29일부터 원하시면 가족에게도 보이게 할 수 있습니다.</p>')
      + '<button type="button" class="btn pri" data-fam-mesave="1">저장</button>');
  }
  function meSave() {
    if (!ME || ME.busy) return; var I = meInfo(), el = document.getElementById('fam-me-nm'), nm = String(el ? el.value : ME.name).replace(/\s+/g, ' ').trim().slice(0, 20);
    if (!nm) { toast('이름을 입력해 주시길 바랍니다'); if (el) el.focus(); return; }
    var shEl = document.getElementById('fam-me-sh'), wantShare = !!(AV.open && shEl && shEl.checked && ME.ph), had = !!ME.was, phNow = ME.ph;
    function shareSync() {   /* 켰으면 올리고, 껐거나 사진을 지웠으면 계정 사본을 지움 — 실패해도 기기 저장은 그대로 */
      var c2 = meClient(); if (!c2 || !c2.rpc || !AV.open) return;
      if (wantShare) c2.rpc('ds_me_avatar_set', { p_img: phNow }).then(function (r) { if (r && r.error) return toast('가족에게 보이게 하지 못했습니다. 이 기기에는 저장했습니다'); avLoad(true); }, function () { toast('가족에게 보이게 하지 못했습니다. 이 기기에는 저장했습니다'); });
      else if (had) c2.rpc('ds_me_avatar_del').then(function () { avLoad(true); }, function () {});
    }
    function done() { try { if (ME.ph) localStorage.setItem('ds.me.ph.' + I.id, ME.ph); else localStorage.removeItem('ds.me.ph.' + I.id); } catch (e) { toast('사진이 커서 저장하지 못했습니다. 이름만 저장했습니다'); } shareSync(); ME = null; close(); setTimeout(accPaint, 0); setTimeout(accPaint, 900); toast('저장했습니다'); redraw(); try { var N = meInfo(); [].forEach.call(document.querySelectorAll('.h4-me'), function (b) { var rl0 = myRole(LASTW && LASTW.sel && LASTW.sel.key); b.innerHTML = '<i aria-hidden="true">' + meFace(N) + '</i><b>' + esc(rl0 ? '나 · ' + rl0 : N.name) + '</b>'; b.setAttribute('aria-label', N.name + ' · 내 프로필 수정'); }); } catch (e3) {} try { window.dispatchEvent(new Event('ds:me')); } catch (e2) {} }
    if (nm === I.name) return done();
    var c = meClient(); if (!c) return toast('지금은 이름을 바꿀 수 없습니다. 잠시 뒤 다시 해 주시길 바랍니다');
    ME.busy = true;
    c.auth.updateUser({ data: { display_name: nm } }).then(function (r) { if (ME) ME.busy = false; if (r && r.error) return toast('이름을 저장하지 못했습니다. 잠시 뒤 다시 해 주시길 바랍니다'); MENM = { id: I.id, nm: nm }; done(); }, function () { if (ME) ME.busy = false; toast('이름을 저장하지 못했습니다. 잠시 뒤 다시 해 주시길 바랍니다'); });
  }
  function mePick(f) {   /* 고른 사진은 바로 넣지 않고 「사진 맞추기」(위치 · 크기)를 거칩니다 — 2026-11-29 대표 「프사는 규격 · 크기 맞출 수 있게」 */
    var r = new FileReader(); r.onerror = function () { toast('사진을 읽지 못했습니다'); };
    r.onload = function () { if (!ME) return; var nmEl = document.getElementById('fam-me-nm'), shEl = document.getElementById('fam-me-sh'); if (nmEl) ME.name = nmEl.value; if (shEl) ME.share = shEl.checked; crop('@me', r.result); };
    r.readAsDataURL(f);
  }
  function sheet(title, body) {
    var o0 = document.getElementById('fam-sh'); if (o0) o0.remove(); css();
    var w = document.createElement('div'); w.id = 'fam-sh'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', title);
    w.innerHTML = '<div class="sh"><div class="hd"><b>' + esc(title) + '</b><button type="button" class="x" data-fam-x="1" aria-label="닫기"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>' + body + '</div>';
    document.body.appendChild(w);
    var f = w.querySelector('input,button'); if (f) try { f.focus(); } catch (e) {}
  }
  /* 「+ 일정 추가」(2026-11-28 대표 「존재하는 프로필만 고를 수 있게 — 충돌되잖아」): 이름을 새로 적지 않고 등록한 프로필(반려동물 · 아이 · 어르신) 가운데서만 고릅니다.
     고르면 그 프로필 화면의 병원 · 진료 기록 창을 엽니다(저장은 이용자가 그 창에서). 예전에 이 기기에 적어 둔 어른 일정은 그대로 보이고 고치거나 지울 수 있습니다. */
  function profiles() {
    var o = cross(), L = [];
    ['pet', 'baby'].forEach(function (svc) { var m = o[svc] || {}; Object.keys(m).forEach(function (id) { var r = m[id]; if (!r || !r.at || Date.now() - r.at > 120 * DAY) return;
      L.push({ svc: svc, name: r.name || (svc === 'pet' ? '반려동물' : '아기'), pic: r.pic || '', href: svc === 'pet' ? '/pet/?pet=' + encodeURIComponent(id) + '&add=visit' : '/baby/?kid=' + encodeURIComponent(id) + '&add=clinic' }); }); });
    try { if (window.DS_PARENT) DS_PARENT.list().forEach(function (p) { L.push({ svc: 'parent', name: p.name || '어르신', pic: '', href: '/senior/?p=' + encodeURIComponent(p.id) + '&add=clinic' }); }); } catch (e) {}
    return L;
  }
  function pick() {
    var L = profiles();
    if (!L.length) { close(); if (window.DS_PARENT && DS_PARENT.choose) { toast('먼저 돌볼 가족의 프로필을 추가해 주시길 바랍니다'); return DS_PARENT.choose(); } return toast('먼저 돌볼 가족의 프로필을 추가해 주시길 바랍니다'); }
    sheet('누구의 일정인가요?', '<div class="fam-list">' + L.map(function (x) { var c = C[x.svc];
      return '<button type="button" class="fam-r" data-fam-go="' + esc(x.href) + '" style="--c:' + c[0] + '"><span class="ic">' + (x.pic ? '<img src="' + esc(x.pic) + '" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:inherit">' : icon(c[1], 17)) + '</span><span class="tx"><b>' + esc(x.name) + '</b><small>' + (x.svc === 'pet' ? '반려동물 · 병원 기록' : x.svc === 'baby' ? '아이 · 병원 기록' : '어르신 · 병원 일정') + '</small></span><span class="dd" aria-hidden="true">›</span></button>'; }).join('') + '</div>'
      + '<p class="note">등록한 프로필만 고를 수 있습니다. 새 가족은 「오늘」 맨 위 「추가」에서 등록합니다.</p>');
  }
  function form(id) {
    var a = id ? adults().filter(function (x) { return x.id === id; })[0] : null;
    if (!a) return pick(); ED = { id: a ? a.id : '', k: a ? a.k : 'check', who: a ? a.who : '나', del: false };
    sheet(a ? '어른 일정 수정' : '어른 건강 일정',
      '<div class="fld"><span>누구</span><b style="font-size:16px">' + esc(ED.who) + '</b></div>'
      + '<div class="fld"><span>종류</span><div class="seg" data-fam-seg="k">' + ['check', 'vax', 'visit', 'etc'].map(function (k) { return '<button type="button" data-v="' + k + '"' + (ED.k === k ? ' class="on"' : '') + '>' + KIND[k] + '</button>'; }).join('') + '</div></div>'
      + '<label class="fld"><span>이름 (선택)</span><input id="famName" type="text" maxlength="40" placeholder="예: 국가건강검진" value="' + esc(a && a.name || '') + '"></label>'
      + '<label class="fld"><span>날짜</span><input id="famD" type="date" value="' + esc(a ? a.d : '') + '"></label>'
      + (DS_FAMILY.calHook && !a ? '<label class="ck"><input id="famCal" type="checkbox"> 캘린더에도 넣기 <small>(「' + KIND[ED.k] + '」 이름과 날짜만)</small></label>' : '')
      + '<p class="note">건강에 관한 일정이라 이 기기에만 저장합니다. 가록 서버로 보내지 않습니다.</p>'
      + '<button type="button" class="btn pri" data-fam-save="1">' + (a ? '저장' : '이대로 저장') + '</button>'
      + (a ? '<div class="two"><button type="button" class="btn ghost" data-fam-done="1">' + (a.done ? '다녀옴 취소' : '다녀옴으로 표시') + '</button><button type="button" class="btn ghost del" data-fam-del="1">삭제</button></div>' : ''));
  }
  function all() {
    var L = items(true);
    sheet('건강 수첩', (L.length ? '<div class="fam-list">' + L.map(row).join('') + '</div>' : '<p class="note">아직 모인 일정이 없습니다.</p>')
      + '<button type="button" class="btn ghost" data-fam-add="1">+ 일정 추가</button><p class="note">일정은 등록한 프로필 화면에서 기록 · 고칩니다. 줄을 누르면 그 화면으로 갑니다.</p>');
  }
  function save() {
    var d = (document.getElementById('famD') || {}).value || '', nm = String((document.getElementById('famName') || {}).value || '').trim().slice(0, 40);
    var who = ED.who;
    if (!ED.id) return;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return toast('날짜를 골라 주시길 바랍니다');
    var a = adults(), cur = ED.id ? a.filter(function (x) { return x.id === ED.id; })[0] : null;
    if (cur) { cur.who = who; cur.k = ED.k; cur.name = nm; cur.d = d; cur.at = Date.now(); }
    else a.push({ id: 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), who: who, k: ED.k, name: nm, d: d, at: Date.now() });
    if (!adultsSave(a)) return toast('이 기기에 저장하지 못했습니다. 저장 공간을 확인해 주시길 바랍니다');
    var cal = document.getElementById('famCal'), k = ED.k; close();
    if (cal && cal.checked && DS_FAMILY.calHook) { try { DS_FAMILY.calHook(d, KIND[k]); } catch (e) {} }
    toast(cur ? '저장했습니다' : '건강 수첩에 추가했습니다'); redraw();
  }
  function toast(m) { if (window.DS_TOAST) return window.DS_TOAST(m); var t = document.getElementById('toast'); if (t) { t.textContent = m; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(function () { t.classList.remove('on'); }, 2200); return; } try { alert(m); } catch (e) {} }
  function redraw() { try { if (typeof DS_FAMILY.onChange === 'function') DS_FAMILY.onChange(); } catch (e) {} }

  document.addEventListener('click', function (e) {
    var ed = e.target.closest && e.target.closest('[data-fam-edit],[data-fam-editgo]'); if (ed) { e.preventDefault(); e.stopPropagation(); return ed.hasAttribute('data-fam-edit') ? editSheet(ed.getAttribute('data-fam-edit')) : editGo(ed.getAttribute('data-fam-editgo')); }
    var mt = e.target.closest && e.target.closest('[data-fam-me],[data-fam-mesave],[data-fam-mephdel]');
    if (mt) { e.preventDefault(); e.stopPropagation(); if (mt.hasAttribute('data-fam-me')) { ME = null; return meSheet(); } if (mt.hasAttribute('data-fam-mesave')) return meSave(); if (ME) { var ne = document.getElementById('fam-me-nm'); if (ne) ME.name = ne.value; ME.ph = ''; return meSheet(); } return; }
    var ph = e.target.closest && e.target.closest('[data-fam-photo]'); if (ph) { e.preventDefault(); e.stopPropagation(); return photoSheet(ph.getAttribute('data-fam-photo')); }
    var pd = e.target.closest && e.target.closest('[data-fam-phdel]'); if (pd && PHK) { e.stopPropagation(); if (!PHDEL) { PHDEL = 1; pd.textContent = '한 번 더 누르면 삭제'; return; } var Hd = (DS_FAMILY.photo || {})[PHK.split(':')[0]]; close(); try { if (Hd) Hd.del(PHK); toast('사진을 삭제했습니다'); } catch (x) { toast('사진을 삭제하지 못했습니다'); } return; }
    var sw = e.target.closest && e.target.closest('[data-fam-sw]'); if (sw) { e.preventDefault(); e.stopPropagation(); FOPEN = !FOPEN;
      [].forEach.call(document.querySelectorAll('.fam-min'), function (x) { x.classList.toggle('fam-open', FOPEN); });
      [].forEach.call(document.querySelectorAll('[data-fam-sw]'), function (x) { x.setAttribute('aria-expanded', FOPEN); var i = x.querySelector('i'); if (i) i.textContent = FOPEN ? '⌃' : '⌄'; });
      if (FOPEN) { try { scrollTo({ top: 0, behavior: 'smooth' }); } catch (e1) { scrollTo(0, 0); } } whereSync(); return; }
    var hm = e.target.closest && e.target.closest('[data-fam-home]'); if (hm) { e.preventDefault(); e.stopPropagation(); return goHome(hm.getAttribute('data-fam-home')); }
    var nv = e.target.closest && e.target.closest('[data-fam-nav],[data-fam-noop]'); if (nv) { e.preventDefault(); e.stopPropagation(); var to2 = nv.getAttribute('data-fam-nav'); if (to2) location.href = to2; return; }
    var b = e.target.closest && e.target.closest('[data-fam-pick],[data-fam-go],[data-fam-add],[data-fam-all],[data-fam-ed],[data-fam-x],[data-fam-save],[data-fam-done],[data-fam-del],[data-fam-seg] button,#fam-sh');
    if (!b) return;
    if (b.id === 'fam-sh') { if (e.target === b) close(); return; }
    e.stopPropagation();
    if (b.hasAttribute('data-fam-x')) return close();
    if (b.hasAttribute('data-fam-pick')) { try { localStorage.setItem('ds.today.who', b.getAttribute('data-fam-pick')); } catch (x) {} return redraw(); }
    if (b.hasAttribute('data-fam-go')) { var to = b.getAttribute('data-fam-go'); close(); location.href = to; return; }
    if (b.hasAttribute('data-fam-add')) return form('');
    if (b.hasAttribute('data-fam-all')) return all();
    if (b.hasAttribute('data-fam-ed')) return form(b.getAttribute('data-fam-ed'));
    if (b.hasAttribute('data-fam-save')) return save();
    var sg = b.parentNode && b.parentNode.getAttribute && b.parentNode.getAttribute('data-fam-seg');
    if (sg && ED) { [].forEach.call(b.parentNode.children, function (x) { x.classList.toggle('on', x === b); }); ED[sg] = b.getAttribute('data-v'); 
      if (sg === 'k') { var sm = document.querySelector('#fam-sh .ck small'); if (sm) sm.textContent = '(「' + KIND[ED.k] + '」 이름과 날짜만)'; } return; }
    if (b.hasAttribute('data-fam-done') && ED) { var a = adults(), x = a.filter(function (y) { return y.id === ED.id; })[0]; if (x) { x.done = !x.done; adultsSave(a); } close(); toast(x && x.done ? '다녀옴으로 표시했습니다' : '다시 예정으로 돌렸습니다'); return redraw(); }
    if (b.hasAttribute('data-fam-del') && ED) {
      if (!ED.del) { ED.del = true; b.textContent = '한 번 더 누르면 삭제'; return; }
      adultsSave(adults().filter(function (y) { return y.id !== ED.id; })); close(); toast('삭제했습니다'); return redraw();
    }
  }, true);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && document.getElementById('fam-sh')) close(); });

  /* 다가오는 건강 일정 알림(기기 안 알림 센터 — /datasmith-signals.js): 사흘 안 · 오늘인 일정 한 번씩 */
  function rules() {
    var T = today(), out = [];
    items(false).forEach(function (x) {
      var n = diff(T, x.d); if (x.e && x.d <= T) return; if (n < 0 || n > 3) return;
      var href = x.src === 'baby' ? '/baby/' : x.src === 'pet' ? '/pet/' : x.src === 'parent' ? '/senior/' : '/ledger/?go=health';
      out.push({ svc: 'os', key: 'fam:hb:' + x.src + ':' + x.id + ':' + x.d + ':' + x.t, type: 'family.health', kind: 'watch', level: 'n', notify: true, who: x.who,
        title: (n === 0 ? '오늘' : n + '일 뒤(' + md(x.d) + ')') + ' ' + x.who + ' · ' + x.t + ' 일정이 있습니다.',
        body: '기록해 둔 예정일입니다. 정확한 일정은 다니는 병원에서 확인하시길 바랍니다.', href: href, act: [{ label: '건강 수첩 보기', href: '/ledger/?go=health' }] });
    });
    return out;
  }
  (function reg(n) { if (window.DS_SIGNALS && window.DS_SIGNALS.register) return window.DS_SIGNALS.register('family', rules); if (n < 20) setTimeout(function () { reg(n + 1); }, 300); })(0);

  var CSSOK = false;
  function css() {
    if (CSSOK || document.getElementById('fam-css')) return; CSSOK = true;
    var st = document.createElement('style'); st.id = 'fam-css';
    st.textContent = 'html:not([data-ds-tour]) .fam-min:not(.fam-open)>.gpc{display:none!important}html:not([data-ds-tour]) .fam-min:not(.fam-open)>.fam-where{margin-top:0}.fam-wsw{all:unset;box-sizing:border-box;cursor:pointer;margin-left:auto;flex:none;min-height:40px;padding:0 14px;border-radius:999px;border:1px solid var(--u-hair2,rgba(31,27,22,.18));background:var(--u-surf,#FBF8F2);color:var(--u-ink,#1F1B16);font-size:13px;font-weight:700;display:inline-flex;align-items:center;gap:4px;white-space:nowrap}.fam-wsw i{font-style:normal;font-size:12px;color:var(--u-mid,#685F56)}.fam-wsw:focus-visible{outline:2px solid var(--u-ink,#1F1B16);outline-offset:2px}.fam-where{display:flex;align-items:center;gap:8px;min-height:44px;margin:8px 4px 0;font-size:14.5px;color:var(--u-ink,#1F1B16);min-width:0}.fam-where b{font-weight:800;white-space:nowrap}.fam-where span{color:var(--u-mid,#6B6358);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}.fam-where button{all:unset;box-sizing:border-box;cursor:pointer;display:inline-flex;align-items:center;gap:4px;min-height:40px;padding:0 14px;border-radius:999px;font-size:14px;font-weight:800;white-space:nowrap;-webkit-tap-highlight-color:transparent}.fam-where .fam-wb{background:var(--u-surf,#FBF8F2);border:1px solid var(--u-hair,rgba(31,27,22,.12));color:var(--u-ink,#1F1B16)}.fam-where .fam-wb i{font-style:normal;font-size:18px;line-height:1;margin-top:-2px}.fam-where .fam-wgo{margin-left:auto;color:var(--u-acc,#A8432F);padding:0 6px}.fam-where button:focus-visible{outline:2px solid var(--u-acc,#A8432F);outline-offset:2px}#fam-where-fx{position:fixed;left:0;right:0;z-index:30;margin:0;padding:4px max(16px,calc((100vw - 720px)/2));background:var(--u-bg,#F3EEE3);border-bottom:1px solid var(--u-hair,rgba(31,27,22,.10));box-shadow:0 6px 14px rgba(31,27,22,.05)}#fam-where-fx[hidden]{display:none}@media print{#fam-where-fx{display:none}}.fam-prof .gpc-bar>div{display:flex!important;flex-wrap:wrap!important;gap:6px!important;overflow:visible!important}.fam-prof .gpc-bar button{all:unset;box-sizing:border-box;cursor:pointer;display:inline-flex!important;align-items:center;gap:6px;min-height:38px;padding:0 12px!important;border-radius:999px!important;background:transparent;color:var(--u-ink2,#3D362E);font-size:15px;font-weight:700;white-space:nowrap;-webkit-tap-highlight-color:transparent}.fam-prof .gpc-bar button i{display:block;flex:none;width:8px;height:8px;border-radius:50%;background:var(--sp,var(--u-acc))}.fam-prof .gpc-bar button.on,.fam-prof .gpc-bar button[aria-pressed=true]{background:var(--u-surf,#FBF8F2);color:var(--u-ink,#1F1B16);box-shadow:inset 0 0 0 1.5px var(--sp,var(--u-acc))}.fam-prof .gpc-bar button:focus-visible{outline:2px solid var(--u-ink,#1F1B16);outline-offset:2px}.fam-prof .gpc-bar .gpb-lab{font-size:11.5px;font-weight:600;color:var(--u-mid,#6B6359);margin-left:0}.fam-prof .gpc-bar button:not([aria-pressed]){font-size:20px;font-weight:600;padding:0 10px!important;color:var(--u-mid,#6B6359)}.fam-card{gap:10px}.fam-who{display:flex;flex-wrap:wrap;gap:6px 12px;font-size:12.5px;color:var(--u-mid)}.fam-who span{display:inline-flex;align-items:center;gap:5px}.fam-who i{width:8px;height:8px;border-radius:50%;background:var(--c)}'
      + '.fam-list{display:flex;flex-direction:column;gap:6px}.fam-r{display:flex;align-items:center;gap:12px;width:100%;min-height:58px;padding:9px 12px;border-radius:14px;border:1px solid var(--u-hair);background:var(--u-surf);color:var(--u-ink);font:inherit;text-align:left;cursor:pointer}'
      + '.fam-r .ic{flex:none;width:36px;height:36px;border-radius:11px;display:grid;place-items:center;background:var(--c);color:#fff}.fam-r .tx{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}.fam-r .tx b{font-size:15px;font-weight:700;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;word-break:keep-all}.fam-r .tx small{font-size:12.5px;color:var(--u-mid)}'
      + '.fam-r .dd{flex:none;font-size:13px;font-weight:800;color:var(--u-ink2);padding:4px 9px;border-radius:999px;background:var(--u-hair)}.fam-r .dd.hot{color:#fff;background:var(--c)}.fam-r.done{opacity:.55}.fam-r.done .tx b{text-decoration:line-through}'
      + '.fam-act{display:flex;gap:8px}.fam-act .btn{flex:1;display:inline-flex;align-items:center;justify-content:center;gap:6px}'
      + '.fam-strip{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.fam-sc{display:flex;align-items:center;gap:10px;min-height:64px;padding:10px 12px;border-radius:18px;border:1px solid var(--u-hair);background:var(--u-surf);color:var(--u-ink);font:inherit;text-align:left;cursor:pointer}'
      + '.fam-sc .av{flex:none;width:42px;height:42px;border-radius:50%;overflow:hidden;display:grid;place-items:center;background:var(--c);color:#fff}.fam-sc .av img{width:100%;height:100%;object-fit:cover}.fam-sc .tx{display:flex;flex-direction:column;gap:2px;min-width:0}.fam-sc .tx b{font-size:15px;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.fam-sc .tx small{font-size:12.5px;color:var(--u-mid);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
      + '.fam-sc.add{border-style:dashed;grid-column:1/-1;min-height:48px;justify-content:center}.fam-sc.add .av{width:30px;height:30px}.fam-sc.add .av{background:var(--u-hair);color:var(--u-ink2)}.fam-sc:focus-visible{outline:2px solid var(--u-ink);outline-offset:2px}'
      + '.fam-news{display:flex;flex-direction:column;gap:12px;width:100%;text-align:left;font:inherit;color:var(--u-ink);cursor:pointer}.fam-nh{display:flex;align-items:center;gap:14px}.fam-nh .av{flex:none;width:60px;height:60px;border-radius:50%;overflow:hidden;display:grid;place-items:center;background:var(--c);color:#fff}.fam-nh .av img{width:100%;height:100%;object-fit:cover}'
      + '.fam-nh .tx{flex:1;display:flex;flex-direction:column;gap:3px;min-width:0}.fam-nh .tx b{font-size:20px;font-weight:800}.fam-nh .tx small{font-size:13.5px;color:var(--u-mid)}.fam-nh .go{font-size:22px;color:var(--u-mid)}'
      + '.fam-lp{display:block;width:100%;max-height:320px;object-fit:cover;border-radius:16px}.fam-lpd{font-size:12.5px;color:var(--u-mid);margin-top:-6px}'
      + '.fam-nums{display:grid;grid-template-columns:repeat(auto-fit,minmax(80px,1fr));gap:8px}.fam-nums span{display:flex;flex-direction:column;align-items:center;gap:2px;padding:12px 6px;border-radius:14px;background:color-mix(in srgb,var(--c) 10%,var(--u-surf))}.fam-nums b{font-size:22px;white-space:nowrap;font-weight:800;color:var(--c)}.fam-nums small{font-size:13px;color:var(--u-ink2)}'
      + '#fam-sh{position:fixed;inset:0;z-index:2147483100;background:rgba(10,10,11,.45);display:flex;align-items:flex-end;justify-content:center}'
      + '#fam-sh .sh{width:100%;max-width:480px;max-height:90vh;max-height:90dvh;overflow:auto;background:var(--u-surf,#FBF8F2);color:var(--u-ink,#1F1B16);border-radius:24px 24px 0 0;padding:0 20px calc(22px + env(safe-area-inset-bottom));box-sizing:border-box;display:flex;flex-direction:column;gap:14px}'
      + '#fam-sh .hd{position:sticky;top:0;z-index:1;display:flex;align-items:center;justify-content:space-between;padding:20px 0 6px;background:var(--u-surf,#FBF8F2)}#fam-sh .hd b{font-size:18px;font-weight:800}'
      + '#fam-sh .x{width:40px;height:40px;border-radius:50%;border:1.5px solid var(--u-hair2);background:none;color:inherit;display:grid;place-items:center;cursor:pointer}'
      + '#fam-sh .fld{display:flex;flex-direction:column;gap:8px}#fam-sh .fld>span{font-size:14.5px;font-weight:700}#fam-sh input[type=text],#fam-sh input[type=date]{min-height:50px;border-radius:14px;border:1.5px solid var(--u-hair2);background:var(--u-surf);color:var(--u-ink);font:inherit;font-size:16px;padding:0 14px}'
      + '#fam-sh .seg{display:flex;flex-wrap:wrap;gap:8px}#fam-sh .seg button{flex:1 1 auto;min-height:46px;padding:0 12px;border-radius:14px;border:1.5px solid var(--u-hair2);background:var(--u-surf);color:var(--u-ink);font:inherit;font-size:15px;font-weight:700;cursor:pointer}#fam-sh .seg button.on{border-color:#A8432F;background:#F0E2DB;color:#A8432F}'
      + '#fam-sh .ck{display:flex;align-items:center;gap:8px;font-size:15px;min-height:44px}#fam-sh .ck input{width:22px;height:22px}#fam-sh .ck small{color:var(--u-mid)}#fam-sh .note{margin:0;font-size:13px;line-height:1.6;color:var(--u-mid)}'
      + '#fam-sh .btn{min-height:52px;border-radius:14px;font:inherit;font-size:16px;font-weight:800;cursor:pointer;border:1.5px solid var(--u-hair2);background:var(--u-surf);color:var(--u-ink)}#fam-sh .btn.pri{background:#A8432F;border-color:#A8432F;color:#fff}#fam-sh .two{display:flex;gap:8px}#fam-sh .two .btn{flex:1}#fam-sh .del{color:var(--u-err,#B5473A)}'
      + '#fam-sh :is(button,input):focus-visible,.fam-r:focus-visible,.fam-news:focus-visible{outline:2px solid var(--u-ink);outline-offset:2px}';
    document.head.appendChild(st);
  }

  document.addEventListener('change', function (e) { var t = e.target; if (t && t.hasAttribute && t.hasAttribute('data-fam-mein')) { var f0 = t.files && t.files[0]; if (f0) mePick(f0); } });
  document.addEventListener('change', function (e) { var t = e.target; if (!t || !t.hasAttribute || !t.hasAttribute('data-fam-phin') || !PHK) return; var f = t.files && t.files[0]; if (!f) return; var k = PHK, Hs = (DS_FAMILY.photo || {})[k.split(':')[0]];
    var r = new FileReader(); r.onload = function () { crop(k, r.result); }; r.onerror = function () { toast('사진을 읽지 못했습니다'); }; r.readAsDataURL(f); });
  /* 사진 비율 맞추기(2026-11-28 대표 「프로필 사진 그리드 비율 설정할 수 있게」): 고른 사진을 정사각 칸에 넣고 끌어서 위치 · 막대로 크기를 맞춘 뒤 저장.
     칸에 보이는 부분만 620×620 으로 잘라 그 화면이 원래 저장하던 곳에 둡니다. 저장은 이용자가 「이대로 저장」을 누를 때만. */
  var CR = null;
  function crop(k, src) {
    var im = new Image(); im.onload = function () {
      var me = k === '@me', M = me ? { name: '내' } : (members().filter(function (x) { return x.key === k; })[0] || { name: '' });
      CR = { k: k, im: im, z: 1, x: 0, y: 0 };
      sheet((M.name ? M.name + ' ' : '') + '사진 맞추기', '<div class="fam-crop' + (me ? ' fam-crop-rd' : '') + '" id="fam-crop" aria-label="끌어서 위치를 맞춥니다"><img src="' + esc(src) + '" alt="" draggable="false"></div>'
        + '<label class="fam-cz"><span>크기</span><input type="range" min="1" max="4" step="0.01" value="1" data-fam-cz="1" aria-label="사진 크기"></label>'
        + '<p class="note" style="text-align:center">사진을 끌어서 위치를, 막대로 크기를 맞춥니다.</p>'
        + '<div class="two">' + (me ? '<label class="btn ghost" style="display:grid;place-items:center;cursor:pointer">다시 고르기<input type="file" accept="image/*" data-fam-mein="1" hidden></label>' : '<button type="button" class="btn ghost" data-fam-photo="' + esc(k) + '">다시 고르기</button>') + '<button type="button" class="btn pri" data-fam-crsave="1" style="background:var(--u-ink,#1F1B16);color:var(--u-surf,#FBF8F2);border-color:transparent">이대로 저장</button></div>');
      cropCss(); cropDraw(); cropDrag();
    }; im.onerror = function () { toast('사진을 읽지 못했습니다'); }; im.src = src;
  }
  function cropCss() { if (document.getElementById('fam-crop-css')) return; var s = document.createElement('style'); s.id = 'fam-crop-css';
    s.textContent = '.fam-crop{position:relative;width:min(280px,72vw);aspect-ratio:1;margin:4px auto 0;border-radius:24px;overflow:hidden;background:var(--u-bg,#F3EFE7);touch-action:none;cursor:grab;box-shadow:inset 0 0 0 1.5px var(--u-hair,rgba(31,27,22,.12))}'
      + '.fam-crop.fam-crop-rd{border-radius:50%}'
      + '.fam-crop img{position:absolute;left:50%;top:50%;max-width:none;user-select:none;-webkit-user-drag:none;pointer-events:none}'
      + '.fam-cz{display:flex;align-items:center;gap:12px;font-size:14px;font-weight:700;color:var(--u-ink2,#3D362E)}.fam-cz input{flex:1;accent-color:var(--u-acc,#A8432F);min-height:36px}';
    document.head.appendChild(s); }
  function cropBox() { var b = document.getElementById('fam-crop'); return b ? b.getBoundingClientRect().width : 280; }
  function cropFix() { var W = cropBox(), im = CR.im, base = W / Math.min(im.width, im.height), w = im.width * base * CR.z, h = im.height * base * CR.z, mx = Math.max(0, (w - W) / 2), my = Math.max(0, (h - W) / 2);
    CR.x = Math.max(-mx, Math.min(mx, CR.x)); CR.y = Math.max(-my, Math.min(my, CR.y)); return { W: W, w: w, h: h }; }
  function cropDraw() { var b = document.getElementById('fam-crop'); if (!b || !CR) return; var g = cropFix(), i = b.querySelector('img');
    i.style.width = g.w + 'px'; i.style.height = g.h + 'px'; i.style.transform = 'translate(calc(-50% + ' + CR.x + 'px), calc(-50% + ' + CR.y + 'px))'; }
  function cropDrag() { var b = document.getElementById('fam-crop'); if (!b) return; var st = null;
    b.addEventListener('pointerdown', function (e) { st = { px: e.clientX, py: e.clientY, x: CR.x, y: CR.y }; try { b.setPointerCapture(e.pointerId); } catch (x) {} });
    b.addEventListener('pointermove', function (e) { if (!st) return; CR.x = st.x + e.clientX - st.px; CR.y = st.y + e.clientY - st.py; cropDraw(); });
    ['pointerup', 'pointercancel'].forEach(function (ev) { b.addEventListener(ev, function () { st = null; }); });
    b.addEventListener('wheel', function (e) { e.preventDefault(); CR.z = Math.max(1, Math.min(4, CR.z * (e.deltaY < 0 ? 1.06 : 0.94))); var r = document.querySelector('[data-fam-cz]'); if (r) r.value = CR.z; cropDraw(); }, { passive: false }); }
  function cropOut(o) { var g = cropFix(), O = o || 620, k = O / g.W, cv = document.createElement('canvas'); cv.width = O; cv.height = O; var c = cv.getContext('2d');
    c.fillStyle = '#fff'; c.fillRect(0, 0, O, O); c.drawImage(CR.im, (g.W / 2 + CR.x - g.w / 2) * k, (g.W / 2 + CR.y - g.h / 2) * k, g.w * k, g.h * k); return cv.toDataURL('image/jpeg', 0.8); }
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-fam-recrop]'); if (!b || !PHK) return; e.stopPropagation(); var k = PHK, H = (DS_FAMILY.photo || {})[k.split(':')[0]], src = ''; try { src = H && H.pic ? H.pic(k) : ''; } catch (x) {} if (src) crop(k, src); }, true);
  document.addEventListener('input', function (e) { var t = e.target; if (t && t.hasAttribute && t.hasAttribute('data-fam-cz') && CR) { CR.z = +t.value || 1; cropDraw(); } });
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-fam-crsave]'); if (!b || !CR) return; e.stopPropagation();
    if (CR.k === '@me') { var dm = ''; try { dm = cropOut(320); } catch (x) { return toast('사진을 저장하지 못했습니다'); } CR = null; if (!ME) return close(); ME.ph = dm; return meSheet(); }   /* 내 프로필: 창으로 돌아가 「저장」을 눌러야 저장 */
    var k = CR.k, H = (DS_FAMILY.photo || {})[k.split(':')[0]], d = ''; try { d = cropOut(); } catch (x) { return toast('사진을 저장하지 못했습니다'); } CR = null; close();
    try { if (H) H.set(k, d); toast('사진을 바꿨습니다'); } catch (x) { toast('사진을 저장하지 못했습니다'); } }, true);
  window.DS_FAMILY = { _ui: { sheet: sheet, close: close, toast: toast }, sb: null, careStrip: careStrip, easy: easy, setEasy: setEasy, healthCard: healthCard, healthSum: healthSum, who: who, topCard: topCard, members: members, photo: {}, newsCard: newsCard, items: items, adults: adults, openAll: all, openAdd: function () { form(''); }, calHook: null, onChange: null, meSheet: function () { ME = null; return meSheet(); }, meInfo: meInfo, meRole: function () { try { return myRole(LASTW && LASTW.sel && LASTW.sel.key) || ''; } catch (e) { return ''; } } };
})();
