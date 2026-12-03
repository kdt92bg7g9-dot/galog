/* 가족 이야기 — 가족 게시판 · 말풍선(댓글) · 사진(2026-11-27 대표 「홈에 가족 이야기 · 가계부 · 육아 · 어르신 · 반려동물 모두 · 말풍선 · 게시판 · 사진 첨부」)
   · 서버: sql/1259(ds_fam_* 함수만 — 표를 직접 읽지 않음), 사진은 비공개 저장소 fam-board(방 번호/올린 분/파일).
   · 2026-12-28 부터(처리방침 12월 16일판 제2조 3-5 · 30일 전 공지). 그 전에는 시험 계정만 — 서버가 날짜로 막고, 화면은 열리는 날을 안내합니다.
   · 가족방에는 이미 연결한 가족(내 계정 「함께 쓰기」)만 초대할 수 있고, 초대받은 분이 동의하고 들어와야 글이 보입니다.
   · 사진은 올리기 전에 이 기기에서 줄이고(긴 변 1600) 위치 같은 사진 속 정보(EXIF)를 지운 뒤 올립니다.
   · 「오늘」에 카드 하나(DS_FAMHALL.card) — 누르면 가족 이야기 화면이 열립니다. 알림의 주소 #famhall 로도 열립니다. */
(function () {
  if (window.DS_FAMHALL) return;
  var CV = 'fam-2026-12-28b';
  var SVC = { all: ['전체', '#6B6359'], ledger: ['가계부', '#A8432F'], baby: ['태아 · 영유아', '#8C4A5E'], senior: ['어르신', '#5E7A4C'], pet: ['반려동물', '#3C5A73'] };
  var FH = { open: null, rooms: null, cur: '', posts: [], f: 'all', at: 0, busy: false, urls: {}, cm: {}, draft: { body: '', svc: 'all', files: [], card: null }, ck: {}, sens: false };
  function sb() { var c = window.DS_FAMILY && DS_FAMILY.sb; return c && c.rpc ? c : null; }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ic(n, s) { return window.GR && GR.icon ? GR.icon(n, s || 18) : ''; }
  function toast(m) { var t = document.getElementById('toast'); if (!t) return; t.textContent = m; t.classList.add('on'); clearTimeout(t._fh); t._fh = setTimeout(function () { t.classList.remove('on'); }, 2800); }
  function ago(iso) { var d = (Date.now() - new Date(iso).getTime()) / 1000; if (d < 60) return '방금'; if (d < 3600) return Math.floor(d / 60) + '분 전'; if (d < 86400) return Math.floor(d / 3600) + '시간 전'; var x = new Date(iso); return (x.getMonth() + 1) + '월 ' + x.getDate() + '일'; }
  var ERR = { NO_PERM: '이 가족 이야기에서는 그 권한이 꺼져 있습니다. 만든 분께 문의하시길 바랍니다.', NOT_YET: '가족 이야기는 2026년 12월 28일부터 열립니다.', NEED_CONSENT: '동의 항목을 확인해 주시길 바랍니다.', NOT_LINKED: '먼저 내 계정 「함께 쓰기」에서 가족과 연결해 주시길 바랍니다.', TOO_MANY_ROOMS: '가족 이야기는 한 분이 3개까지 만들 수 있습니다.', TOO_MANY_MEMBERS: '한 가족 이야기에는 20명까지 함께할 수 있습니다.', NOT_MEMBER: '이 가족 이야기에 들어온 분만 볼 수 있습니다.', TOO_MANY_REQUESTS: '잠시 뒤 다시 해 주시길 바랍니다.', INVALID_PHOTO: '사진을 올리지 못했습니다.', EMPTY: '글이나 사진을 넣어 주시길 바랍니다.', NEED_CONFIRM: '올리기 전 확인 항목을 체크해 주시길 바랍니다.', NEED_SENS: '건강 정보는 민감정보 동의 뒤에 올릴 수 있습니다.', INVALID_CARD: '기록을 붙이지 못했습니다.', OWNER_CANNOT_LEAVE: '가족 이야기를 만든 분은 나갈 수 없습니다. 지우기를 이용하시길 바랍니다.' };
  function err(e) { var m = String((e && (e.message || e)) || ''); var k = Object.keys(ERR).filter(function (x) { return m.indexOf(x) >= 0; })[0]; return k ? ERR[k] : '잠시 뒤 다시 해 주시길 바랍니다.'; }
  function ini(n) { var m = /[가-힣A-Za-z0-9]/.exec(String(n || '').replace(/^\(예시\)\s*/, '')); return m ? m[0] : '가'; }
  function room() { return (FH.rooms || []).filter(function (r) { return r.id === FH.cur; })[0] || null; }
  /* @부르기(2026-11-29 대표 「가족 이야기에 @ 이렇게 멘션할 수 있게 · 상대방한테 알림 가게」) — 같은 가족 이야기에 들어온 가족만 부르고, 알림은 서버(sql/1267)가 보냄 */
  function mates() { var R = room(); return ((R && R.members) || []).filter(function (m) { return m.status === 'active' && !m.me && m.name; }); }
  function mentionIds(t) { t = String(t || ''); return mates().filter(function (m) { return t.indexOf('@' + m.name) >= 0; }).map(function (m) { return m.id; }).slice(0, 10); }
  function atx(s) {   /* 글 · 말풍선 속 「@이름」을 강조(들어온 가족 이름만) */
    var h = esc(s), R = room(), keep = [];
    ((R && R.members) || []).filter(function (m) { return m.name; }).map(function (m) { return m.name; }).sort(function (a, b) { return b.length - a.length; }).forEach(function (n) {
      var k = '@' + esc(n); if (h.indexOf(k) < 0) return; h = h.split(k).join('\u0001' + keep.length + '\u0002'); keep.push('<b class="fh-at">' + k + '</b>'); });
    return h.replace(/\u0001(\d+)\u0002/g, function (_, i) { return keep[+i]; });
  }
  function noFn(e) { return /PGRST202|42883|Could not find the function|does not exist/i.test(((e && e.code) || '') + ' ' + ((e && e.message) || '')); }
  /* 가족마다 가족 이야기 하나(2026-11-29 대표 「가족당 별도로 · 속해 있는 가족 것으로」): 가계부 가족 공간 번호 → 가족 이야기 번호를 이 기기에 기억.
     처음에는 이름이 같은 가족 이야기를 찾아 잇고, 없으면 그 가족 이름을 미리 채운 「시작하기」 한 번(동의가 필요해 저절로 만들지는 않음) */
  function spMap(v) { try { if (v) localStorage.setItem('ds.fh.sp', JSON.stringify(v)); return JSON.parse(localStorage.getItem('ds.fh.sp') || '{}') || {}; } catch (e) { return {}; } }
  function pickSp() {
    if (!FH.sp || !FH.rooms) return;
    var act = FH.rooms.filter(function (r) { return r.status === 'active'; }), M = spMap(), id = M[FH.sp.id];
    var r = act.filter(function (x) { return x.id === id; })[0] || act.filter(function (x) { return String(x.name || '').trim() === String(FH.sp.name || '').trim(); })[0] || null;
    if (r && M[FH.sp.id] !== r.id) { M[FH.sp.id] = r.id; spMap(M); }
    var nid = r ? r.id : '';
    if (nid !== FH.cur) { FH.cur = nid; FH.posts = []; FH.cm = {}; if (nid) loadPosts().then(paintLine, paintLine); }
  }

  /* ---------- 불러오기 ---------- */
  async function load(force) {
    var c = sb(); if (!c || FH.busy) return; if (!force && FH.rooms && Date.now() - FH.at < 60000) return;
    FH.busy = true;
    try {
      var r = await c.rpc('ds_fam_my_rooms'); if (r.error) throw r.error;
      FH.open = !!(r.data && r.data.open); FH.rooms = (r.data && r.data.rooms) || []; FH.at = Date.now();
      var act = FH.rooms.filter(function (x) { return x.status === 'active'; });
      if (!room() || room().status !== 'active') FH.cur = act[0] ? act[0].id : '';
      if (FH.sp) pickSp();
      if (FH.cur) { await loadPosts(); await loadMe(); }
    } catch (e) { if (FH.rooms == null) { FH.rooms = []; FH.open = false; } }
    FH.busy = false; paintCard(); if (document.getElementById('fh')) paint();
  }
  async function loadPosts() {
    var c = sb(); if (!c || !FH.cur) return;
    var r = await c.rpc('ds_fam_posts', { p_room: FH.cur, p_before: null, p_svc: FH.f === 'all' ? null : FH.f });
    if (r.error) throw r.error; FH.posts = r.data || [];
    await signAll(FH.posts);
  }
  /* 사진 빠르게(2026-11-29 대표 「사진 보이는 것 · 올리는 것 너무 느려」):
     ① 사진 주소(서명 주소)를 이 기기에 하루 동안 기억해 다시 열 때 같은 주소 → 휴대폰이 받아 둔 사진을 그대로 씀(예전엔 열 때마다 새 주소라 매번 원본을 다시 받음)
     ② 목록에는 작은 사진(긴 변 720, 「.t.jpg」)을 먼저 — 크게 볼 때만 원본. 작은 사진이 없는 예전 글은 원본
     ③ 주소가 1시간 뒤 끝나 화면을 오래 켜 두면 사진이 비던 문제 — 끝나기 10분 전이면 새로 받고, 사진을 못 불러오면 한 번 다시 받음 */
  var UK = 'ds.fh.urls', TTL = 86400;
  function tp(x) { return String(x).replace(/\.jpg$/, '.t.jpg'); }
  function withT(L) { return (L || []).concat((L || []).map(tp)); }
  (function () { try { var o = JSON.parse(localStorage.getItem(UK) || '{}') || {}, now = Date.now(); FH.exp = {}; Object.keys(o).forEach(function (k) { if (o[k] && o[k].e > now + 6e5) { FH.urls[k] = o[k].u; FH.exp[k] = o[k].e; } }); } catch (e) { FH.exp = {}; } })();
  function urlSave() { try { var o = {}, now = Date.now(), ks = Object.keys(FH.exp || {}).filter(function (k) { return FH.exp[k] > now + 6e5; }).slice(-400); ks.forEach(function (k) { o[k] = { u: FH.urls[k], e: FH.exp[k] }; }); localStorage.setItem(UK, JSON.stringify(o)); } catch (e) {} }
  async function signAll(posts, force) {
    var c = sb(); if (!c) return; FH.exp = FH.exp || {}; FH.noT = FH.noT || {};
    var now = Date.now(), need = [];
    (posts || []).forEach(function (p) { (p.photos || []).forEach(function (x) { [x, tp(x)].forEach(function (y) { if (y !== x && FH.noT[x]) return; if (force || !FH.urls[y] || !(FH.exp[y] > now + 6e5)) need.push(y); }); }); });
    if (!need.length) return;
    for (var i = 0; i < need.length; i += 100) {
      try { var r = await c.storage.from('fam-board').createSignedUrls(need.slice(i, i + 100), TTL);
        (r.data || []).forEach(function (o) { if (o.signedUrl) { FH.urls[o.path] = o.signedUrl; FH.exp[o.path] = now + TTL * 1000; } else if (/\.t\.jpg$/.test(o.path || '')) FH.noT[String(o.path).replace(/\.t\.jpg$/, '.jpg')] = 1; }); } catch (e) {}
    }
    urlSave();
  }
  function thumbUrl(x) { return FH.urls[tp(x)] || FH.urls[x] || ''; }
  /* 사진을 못 불러오면(주소 끝남 등) 그 글의 주소를 새로 받아 한 번 다시 그림 */
  document.addEventListener('error', function (e) { var im = e.target; if (!im || im.tagName !== 'IMG' || !im.closest || !im.closest('.fh-grid') || im._fhr) return; im._fhr = 1;
    var b = im.closest('[data-fh-zoom]'), x = b && b.getAttribute('data-fh-zoom'); if (!x) return;
    if (FH.urls[tp(x)] && im.src === FH.urls[tp(x)] && FH.urls[x]) { FH.noT[x] = 1; im.src = FH.urls[x]; return; }
    delete FH.exp[x]; delete FH.exp[tp(x)]; signAll([{ photos: [x] }], true).then(function () { var u = thumbUrl(x); if (u) im.src = u; }); }, true);

  /* ---------- 「오늘」 카드 ---------- */
  function cardInner() {
    if (!sb()) return '<div class="row"><b style="font-size:15px">가족 이야기</b></div><span class="sub">로그인 정보를 확인하는 중입니다.</span>';
    if (FH.rooms == null) { setTimeout(function () { load(); }, 0); return '<div class="row"><b style="font-size:15px">가족 이야기</b></div><span class="sub">불러오는 중입니다</span>'; }
    var head = '<div class="row"><b style="font-size:15px">가족 이야기</b><span class="sub">글 · 사진 · 말풍선</span></div>';
    var art = '<div class="fh-art" aria-hidden="true">' + ['ledger', 'baby', 'pet'].map(function (k) { return '<i style="--c:' + SVC[k][1] + '">' + ic({ ledger: 'card', baby: 'baby', senior: 'heart', pet: 'paw' }[k], 16) + '</i>'; }).join('') + '<span>' + ic('note', 16) + '</span></div>';
    if (!FH.open) return head + art + '<span class="sub">2026년 12월 28일부터 연결한 가족과 태아 · 영유아 · 반려동물 이야기를 글과 사진으로 나눌 수 있습니다.</span>';
    var inv = FH.rooms.filter(function (r) { return r.status === 'invited'; });
    var invH = inv.map(function (r) { return '<button type="button" class="fh-inv" data-fh-join="' + esc(r.id) + '"><b>' + esc(r.invited_by || '가족') + '님이 「' + esc(r.name) + '」에 초대했습니다</b><span>들어가기 ›</span></button>'; }).join('');
    var R = room();
    if (!R) return head + art + invH + '<span class="sub">가족 이야기를 만들고 연결한 가족을 초대하면 함께 글 · 사진을 나눌 수 있습니다.</span><button type="button" class="btn" data-fh-new="1" style="background:var(--u-acc,#A8432F);color:var(--u-on,#fff);border-color:transparent">가족 이야기 만들기</button>';
    var M = (R.members || []).filter(function (m) { return m.status === 'active'; });
    var pv = FH.posts.slice(0, 2).map(function (p) { var ph = (p.photos || [])[0]; return '<button type="button" class="fh-pv" data-fh-open="1">' + (ph && FH.urls[ph] ? '<img src="' + esc(FH.urls[ph]) + '" alt="">' : '<i style="--c:' + SVC[p.svc][1] + '">' + esc(ini(p.author)) + '</i>') + '<span><b>' + esc(p.author || '가족') + ' · ' + ago(p.at) + '</b><small>' + esc(p.body || '사진 ' + (p.photos || []).length + '장') + '</small></span>' + (p.comments ? '<em>' + ic('chat', 13) + p.comments + '</em>' : '') + '</button>'; }).join('');
    return '<div class="row"><b style="font-size:15px">가족 이야기 · ' + esc(R.name) + '</b><span class="sub">' + M.length + '명</span></div>'
      + '<div class="fh-avs">' + M.slice(0, 6).map(function (m) { return '<i title="' + esc(m.name) + '">' + esc(ini(m.name)) + '</i>'; }).join('') + '</div>' + invH
      + (pv || '<span class="sub">아직 글이 없습니다. 오늘 있었던 일을 처음으로 남겨 보시길 바랍니다.</span>')
      + '<div class="fam-act"><button type="button" class="btn" data-fh-write="text" style="background:var(--u-acc,#A8432F);color:var(--u-on,#fff);border-color:transparent">' + ic('chat', 16) + ' 글 쓰기</button><button type="button" class="btn ghost" data-fh-write="pick">' + ic('note', 16) + ' 기록 나누기</button></div>';
  }
  function card() { return '<div class="card fam-card fh-card" id="fam-hall" data-fold-label="가족 이야기" data-ds-new="2026-11-27">' + cardInner() + '</div>'; }
  function paintCard() { var el = document.getElementById('fam-hall'); if (el) el.innerHTML = cardInner(); paintLine(); }

  /* ---------- 서비스 기록 불러오기(2026-11-27 대표 「등록한 정보를 불러올 수 있게 · 서비스 연계 편의 기능」) ----------
     각 화면이 이 기기에 남긴 요약(DS_CROSS ds.cross.v1 · 어르신 ds.senior.sum.<계정>)만 읽어 카드로 만듭니다. 이름 · 숫자 · 날짜만 — 진료 내용 · 증상 · 약 이름은 넣지 않습니다.
     아이 · 어르신 기록과 의료비는 건강 정보라 민감정보 별도 동의(그 가족 이야기) + 올리는 분 확인(보호자 · 어르신께 알림)이 있어야 올라갑니다(서버 sql/1260 도 같은 규칙으로 막음). */
  var SVI = { ledger: 'card', baby: 'baby', senior: 'heart', pet: 'paw', all: 'note' };
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function dk(t) { var d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function md(d) { return +String(d).slice(5, 7) + '월 ' + +String(d).slice(8, 10) + '일'; }
  function won(n) { return Math.round(n || 0).toLocaleString('ko-KR') + '원'; }
  function cross() { try { return (window.DS_CROSS && DS_CROSS.all) ? DS_CROSS.all() : JSON.parse(localStorage.getItem('ds.cross.v1') || '{}') || {}; } catch (e) { return {}; } }
  function seniorList() { if (window.DS_SENIOR_OFF !== false) return [];   /* 어르신 걷어냄(2026-11-28) */
    try { var o = JSON.parse(localStorage.getItem('ds.senior.sum.' + (uid() || 'guest')) || 'null'); return o && Array.isArray(o.ppl) ? o.ppl.filter(function (p) { return p && p.id && !p.own; }) : []; } catch (e) { return []; } }
  function sources() {
    var o = cross(), T = dk(Date.now()), W0 = dk(Date.now() - 6 * 864e5), out = [];
    function wk(days, f) { var s = 0, n = 0; Object.keys(days || {}).forEach(function (d) { if (d >= W0 && d <= T) { var x = days[d] || {}; s += f(x); if (x.n || f(x)) n++; } }); return [s, n]; }
    ['pet', 'baby'].forEach(function (svc) {
      var m = o[svc] || {};
      Object.keys(m).forEach(function (id) {
        var r = m[id]; if (!r || !r.at || Date.now() - r.at > 30 * 864e5) return;
        var nm = r.name || (svc === 'pet' ? '반려동물' : '아이'), d = (r.days || {})[T] || {}, preg = svc === 'baby' && r.kind === 'preg';
        var href = svc === 'pet' ? '/pet/?pet=' + encodeURIComponent(id) : '/baby/?kid=' + encodeURIComponent(id);
        var G = { svc: svc, id: id, name: nm, pic: r.pic || '', items: [] };
        var today = svc === 'pet' ? [['산책', (d.w || 0) + '분'], ['산책 횟수', (d.wn || 0) + '회'], ['기록', (d.n || 0) + '건']]
          : preg ? [['오늘 기록', (d.n || 0) + '건']] : [['수유', (d.f || 0) + '회'], ['잠', (d.sl || 0) + '시간'], ['기록', (d.n || 0) + '건']];
        G.items.push({ k: 'today', label: '오늘 기록', sub: today.map(function (q) { return q[0] + ' ' + q[1]; }).join(' · '), card: { svc: svc, k: 'today', name: nm, title: '오늘 기록', d: T, nums: today, href: href } });
        var ws = svc === 'pet' ? [['산책', wk(r.days, function (x) { return x.w || 0; })[0] + '분'], ['기록한 날', wk(r.days, function (x) { return x.n || 0; })[1] + '일']]
          : [['기록', wk(r.days, function (x) { return x.n || 0; })[0] + '건'], ['기록한 날', wk(r.days, function (x) { return x.n || 0; })[1] + '일']];
        G.items.push({ k: 'week', label: '이번 주 요약', sub: ws.map(function (q) { return q[0] + ' ' + q[1]; }).join(' · '), card: { svc: svc, k: 'week', name: nm, title: '최근 7일', d: T, nums: ws, href: href } });
        var hb = (r.hb || []).filter(function (x) { return (x.e || x.d) >= T; }).slice(0, 4);
        if (hb.length) G.items.push({ k: 'sched', label: '다가오는 일정 ' + hb.length + '개', sub: md(hb[0].d) + ' ' + hb[0].t, card: { svc: svc, k: 'sched', name: nm, title: '다가오는 일정', d: T, lines: hb.map(function (x) { return [x.d, x.t]; }), href: href, health: svc !== 'pet' } });
        if (r.lp) G.items.push({ k: 'photo', label: '최근 사진', sub: r.lpd ? md(r.lpd) : '이 기기에 남은 사진', photo: r.lp, svc: svc });
        out.push(G);
      });
    });
    seniorList().forEach(function (p) {
      var href = '/senior/?p=' + encodeURIComponent(p.id), G = { svc: 'senior', id: p.id, name: p.name || '어르신', items: [] };
      var nums = [['최근 방문', p.visit ? md(p.visit) : '기록 없음']]; if (p.bp) nums.push(['최근 혈압', p.bp]); nums.push(['이번 주 기록', (p.wk || 0) + '건']);
      G.items.push({ k: 'today', label: '요즘 소식', sub: nums.map(function (q) { return q[0] + ' ' + q[1]; }).join(' · '), card: { svc: 'senior', k: 'today', name: G.name, title: '요즘 소식', d: T, nums: nums, href: href, health: true } });
      var nx = (p.next || []).slice(0, 4);
      if (nx.length) G.items.push({ k: 'sched', label: '병원 일정 ' + nx.length + '개', sub: md(nx[0].d), card: { svc: 'senior', k: 'sched', name: G.name, title: '병원 일정', d: T, lines: nx.map(function (x) { return [x.d, '병원 일정']; }), href: href, health: true } });
      out.push(G);
    });
    var L = ((o.ledger || {}).me || {}).days || {}, M0 = T.slice(0, 8) + '01', S = { s: 0, p: 0, b: 0, h: 0 };
    Object.keys(L).forEach(function (d) { if (d >= M0 && d <= T) { var x = L[d] || {}; S.s += x.s || 0; S.p += x.p || 0; S.b += x.b || 0; S.h += x.h || 0; } });
    /* 2026-11-27 대표 「바로 나누기에 왜 가계부는 없어?」: 돌봄 비용이 없는 달에도 이번 달 지출이 있으면 가계부 카드를 만든다(돌봄 비용은 있으면 함께) */
    if (S.s || S.p || S.b || S.h) {
      var cn = []; if (S.p) cn.push(['반려동물', won(S.p)]); if (S.b) cn.push(['태아 · 영유아', won(S.b)]); if (S.h) cn.push(['의료 · 건강', won(S.h)]);
      var care = cn.length, mo = (+T.slice(5, 7)) + '월';
      if (!care || cn.length < 3) cn.unshift(['이번 달 지출', won(S.s)]);
      out.push({ svc: 'ledger', id: 'me', name: '가계부', items: [{ k: 'cost', label: care ? '이번 달 지출' : '이번 달 가계부', sub: cn.map(function (q) { return q[0] + ' ' + q[1]; }).join(' · '), card: { svc: 'ledger', k: 'cost', name: '가계부', title: care ? mo + ' 돌봄 비용' : mo + ' 가계부', d: T, nums: cn.slice(0, 3), href: '/ledger/?go=report', health: !!S.h } }] });
    }
    return out;
  }
  function suggest() {   /* 피드 위 「바로 나누기」 — 오늘 기록이 있는 대상부터 3개 */
    var L = [], Lg = []; sources().forEach(function (G) { G.items.forEach(function (it, i) { if (it.card && (it.k === 'today' || it.k === 'cost')) (G.svc === 'ledger' ? Lg : L).push({ g: G, it: it, key: G.svc + ':' + G.id + ':' + i }); }); });
    return L.slice(0, Lg.length ? 3 : 4).concat(Lg.slice(0, 1));   /* 가계부는 돌봄 대상이 많아도 한 자리를 늘 둠(2026-11-27) */
  }
  /* 기록 하나 고르기(2026-11-29 대표 「시스템 내 존재하는 모든 기록, 단건도 불러올 수 있게」) — 이 기기에 있는 반려동물 · 태아 · 영유아 · 가계부의 낱개 기록을 읽기만 합니다.
     카드에는 종류 · 날짜 · 시각 · 숫자만 붙습니다(메모 · 일기 글 · 병원 이름 · 진료 내용 · 증상 · 약 이름 · 상품 이름은 넣지 않음). */
  function hm(t) { var d = new Date(t); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function tms(v) { if (v == null || v === '') return 0; if (typeof v === 'number') return v; var s = String(v); if (/^\d{4}-\d{2}-\d{2}$/.test(s)) s += 'T12:00:00'; var n = new Date(s).getTime(); return isFinite(n) ? n : 0; }
  function nn(v) { var n = +v; return isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0; }
  var PET1 = {   /* 종류: [이름, 숫자 칸들] — 숫자만 읽음 */
    walks: ['산책', function (r) { var a = []; if (nn(r.durationMin)) a.push(['시간', nn(r.durationMin) + '분']); if (nn(r.distanceKm)) a.push(['거리', nn(r.distanceKm) + 'km']); return a; }],
    acts: ['활동', function (r) { return nn(r.durationMin) ? [['시간', nn(r.durationMin) + '분']] : []; }],
    logs: ['먹은 것', function (r) { return nn(r.amount) ? [['양', nn(r.amount) + (/^(g|ml|개|kcal)$/.test(r.unit || '') ? r.unit : '')]] : []; }],
    waters: ['물', function (r) { var v = nn(r.ml || r.amount); return v ? [['양', v + 'ml']] : []; }],
    weights: ['몸무게', function (r) { return nn(r.kg) ? [['몸무게', nn(r.kg) + 'kg']] : []; }],
    poops: ['대변', null], pees: ['소변', null], grooms: ['미용', null],
    trains: ['훈련', function (r) { return nn(r.durationMin || r.min) ? [['시간', nn(r.durationMin || r.min) + '분']] : []; }],
    vax: ['예방접종', null], visits: ['병원', null], medLogs: ['약 챙김', null], checkups: ['건강검진', null]
  };
  var BABY1 = { breast: '모유', bottle: '분유', pump: '유축', solid: '이유식', diaper: '기저귀', sleep: '잠', temp: '체온', med: '투약', clinic: '병원', vax: '예방접종', grow: '성장', diary: '일기', body: '몸 상태', kick: '태동', visit: '진료', mom: '엄마 기록', sc: '특별한 돌봄' };
  function babyNums(e) {
    if (e.type === 'bottle' || e.type === 'pump') return nn(e.ml) ? [['양', nn(e.ml) + 'ml']] : [];
    if (e.type === 'breast' && e.end) return [['시간', Math.round((e.end - e.t) / 6e4) + '분']];
    if (e.type === 'solid') return nn(e.g) ? [['양', nn(e.g) + 'g']] : [];
    if (e.type === 'diaper') return [['종류', e.kindD === 'poo' ? '대변' : e.kindD === 'both' ? '소변 · 대변' : '소변']];
    if (e.type === 'sleep' && e.end) { var m = Math.round((e.end - e.t) / 6e4); return [['잠', m >= 60 ? Math.floor(m / 60) + '시간 ' + (m % 60) + '분' : m + '분']]; }
    if (e.type === 'temp') return nn(e.c) ? [['체온', nn(e.c) + '℃']] : [];
    if (e.type === 'grow' || e.type === 'body') { var a = []; if (nn(e.cm)) a.push(['키', nn(e.cm) + 'cm']); if (nn(e.kg)) a.push(['몸무게', nn(e.kg) + 'kg']); if (nn(e.head)) a.push(['머리 둘레', nn(e.head) + 'cm']); return a; }
    if (e.type === 'kick' && !e.run) return [['횟수', (e.n || 0) + '번']];
    return [];
  }
  function petState() { try { return JSON.parse(localStorage.getItem('pet.v1.' + (uid() || 'guest')) || 'null'); } catch (e) { return null; } }
  function babyState() {
    return new Promise(function (ok) {
      try {
        var r = indexedDB.open('galog-baby', 1), made = false;
        r.onupgradeneeded = function () { made = true; try { r.transaction.abort(); } catch (e) {} };   /* 이 기기에 육아 기록이 없으면 새로 만들지 않음 */
        r.onerror = function () { ok(null); };
        r.onsuccess = function () { var d = r.result; if (made || !d.objectStoreNames.contains('kv')) { d.close(); return ok(null); } var q = d.transaction('kv').objectStore('kv').get('state:' + uid()); q.onsuccess = function () { d.close(); ok(q.result || null); }; q.onerror = function () { d.close(); ok(null); }; };
      } catch (e) { ok(null); }
    });
  }
  async function allRecs(svc, id) {
    var out = [];
    if (svc === 'pet') {
      var S = petState(); if (!S) return out;
      var B = S.activePetId === id ? S : ((S.store || {})[id] || {});
      Object.keys(PET1).forEach(function (k) { (B[k] || []).forEach(function (r) { if (!r || r.deleted) return; var raw = r.start || r.ts || r.date || r.at || r.t, t = tms(raw); if (!t) return; out.push({ t: t, k: k, label: PET1[k][0], nums: PET1[k][1] ? PET1[k][1](r) : [], day: /^\d{4}-\d{2}-\d{2}$/.test(String(raw)) ? 1 : 0 }); }); });
    } else if (svc === 'baby') {
      var D = await babyState(); if (!D) return out;
      (D.ev || []).forEach(function (e) { if (!e || e.kid !== id || e.run || !BABY1[e.type] || !e.t) return; out.push({ t: e.t, k: e.type, label: BABY1[e.type], nums: babyNums(e), health: true }); });
    } else if (svc === 'ledger') {
      var L0 = window.DS_LEDGER, book = []; try { book = (L0 && L0.sig && L0.sig().book) || []; } catch (e) {}
      book.forEach(function (r) { if (!r || !r.date || !(+r.amount > 0)) return; var cn = (L0.catName && L0.catName(r.category)) || '기타', inc = r.kind === 'income';
        out.push({ t: tms(String(r.date).slice(0, 10)), k: inc ? 'in' : 'out', label: (inc ? '수입 · ' : '지출 · ') + cn, nums: [[inc ? '수입' : '지출', won(+r.amount)]], health: r.category === 'health', day: 1 }); });
    }
    return out.sort(function (a, b) { return b.t - a.t; });
  }
  function oneCard(G, x) {
    var href = G.svc === 'pet' ? '/pet/?pet=' + encodeURIComponent(G.id) : G.svc === 'baby' ? '/baby/?kid=' + encodeURIComponent(G.id) : '/ledger/?go=manage';
    var nums = (x.nums || []).slice(0, 2); if (!x.day) nums.push(['시각', hm(x.t)]); if (!nums.length) nums.push(['기록', '1건']);
    return { svc: G.svc, k: 'one', name: G.name, title: x.label, d: dk(x.t), nums: nums.slice(0, 3), href: href, health: !!x.health || G.svc === 'baby' };
  }
  function paintOne(w) {
    var P = FH.p1, top = topBar(P.name + ' 기록 고르기', '<button type="button" class="fh-x" data-fh-oneback="1" aria-label="뒤로">‹</button>', '');
    var L = P.list;
    if (!L) { w.innerHTML = '<div class="fh-in">' + top + '<div class="fh-body"><div class="card fh-empty"><span class="sub">기록을 불러오는 중입니다</span></div></div></div>'; return; }
    var kinds = []; L.forEach(function (x) { if (kinds.indexOf(x.label) < 0) kinds.push(x.label); });
    var V = P.f ? L.filter(function (x) { return x.label === P.f; }) : L, show = V.slice(0, P.n || 40), lastD = '';
    var chips = kinds.length > 1 ? '<div class="fh-chips fh-flt" style="--c:' + SVC[P.svc][1] + '"><button type="button" data-fh-onef=""' + (!P.f ? ' class="on"' : '') + '>전체 ' + L.length + '</button>' + kinds.map(function (k) { return '<button type="button" data-fh-onef="' + esc(k) + '"' + (P.f === k ? ' class="on"' : '') + '>' + esc(k) + '</button>'; }).join('') + '</div>' : '';
    var rows = show.map(function (x, i) {
      var d = dk(x.t), h = d !== lastD ? '<div class="fh-dayh">' + esc(md(d)) + '</div>' : ''; lastD = d;
      var sub = (x.nums || []).map(function (q) { return q[1]; }).join(' · ');
      return h + '<button type="button" class="fh-pi" data-fh-one="' + L.indexOf(x) + '"><span><b>' + esc(x.label) + '</b><small>' + esc((x.day ? '' : hm(x.t)) + (sub ? (x.day ? '' : ' · ') + sub : '')) + '</small></span><em>넣기</em></button>';
    }).join('');
    var more = V.length > show.length ? '<button type="button" class="btn ghost" data-fh-onemore="1">' + (V.length - show.length) + '건 더 보기</button>' : '';
    w.innerHTML = '<div class="fh-in">' + top + '<div class="fh-body"><p class="fh-note">기록의 종류 · 날짜 · 시각 · 숫자만 글에 붙습니다. 메모 · 진료 내용 · 증상 · 약 이름은 붙지 않으며, 원래 기록은 바뀌지 않습니다.</p>' + chips
      + (L.length ? '<div class="card fh-pk" style="--c:' + SVC[P.svc][1] + '">' + rows + '</div>' + more : '<div class="card fh-empty">' + ic('note', 28) + '<b>이 기기에 낱개 기록이 없습니다</b><span class="sub">' + esc(P.name) + ' 화면에서 기록하면 여기서 하나씩 고를 수 있습니다.</span></div>') + '</div></div>';
  }
  function rcard(c, mine) {   /* 글 속 기록 카드 */
    if (!c || !c.svc || !SVC[c.svc]) return '';
    var col = SVC[c.svc][1];
    var body = c.lines ? '<span class="fh-rl">' + c.lines.slice(0, 4).map(function (q) { return '<span><b>' + esc(md(q[0])) + '</b>' + esc(q[1]) + '</span>'; }).join('') + '</span>'
      : '<span class="fh-rn" style="grid-template-columns:repeat(' + Math.min((c.nums || []).length, 3) + ',minmax(0,1fr))">' + (c.nums || []).slice(0, 3).map(function (q) { return '<span><b>' + esc(q[1]) + '</b><small>' + esc(q[0]) + '</small></span>'; }).join('') + '</span>';
    return '<div class="fh-rc" style="--c:' + col + '"><span class="fh-rh"><i>' + ic(SVI[c.svc], 16) + '</i><b>' + esc(c.name || SVC[c.svc][0]) + '</b><small>' + esc(c.title || '') + (c.d ? ' · ' + esc(md(c.d)) : '') + '</small></span>' + body
      + (mine && c.href ? '<button type="button" class="fh-rgo" data-href="' + esc(c.href) + '">내 기록에서 보기 ›</button>' : '') + '</div>';
  }

  /* ---------- 가족 이야기 화면 ---------- */
  function shell() {
    var w = document.getElementById('fh'); if (w) return w;
    w = document.createElement('div'); w.id = 'fh'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', '가족 이야기');
    document.body.appendChild(w); document.documentElement.classList.add('fh-on'); return w;
  }
  function close() { var w = document.getElementById('fh'); if (w) w.remove(); document.documentElement.classList.remove('fh-on'); if (location.hash === '#famhall') try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} paintCard(); }
  function topBar(title, left, right) { return '<div class="fh-top">' + (left || '<button type="button" class="fh-x" data-fh-close="1" aria-label="닫기">✕</button>') + '<b>' + esc(title) + '</b>' + (right || '<span></span>') + '</div>'; }
  /* 가족 대시보드에 바로 보이는 가족 이야기(2026-11-29 대표 「우리 가족 · 가족 이야기 카드는 숨기고 이 화면을 바로 보이게」) —
     글 쓰기 · 기록 고르기 · 설정은 지금처럼 전체 화면 창에서, 목록 · 말풍선 · 거르기는 이 자리에서 */
  function lineInner() {
    var R = FH.rooms == null ? null : room();
    if (sb() && FH.rooms != null && FH.open && FH.sp && !R) {
      var inv = FH.rooms.filter(function (r) { return r.status === 'invited'; }).map(function (r) { return '<button type="button" class="fh-inv" data-fh-join="' + esc(r.id) + '"><b>' + esc(r.invited_by || '가족') + '님이 「' + esc(r.name) + '」에 초대했습니다</b><span>들어가기 ›</span></button>'; }).join('');
      /* 「전체」(가족 기준)로 볼 때는 시작 권함 칸을 보이지 않음(2026-12-03 대표 「전체 필터 시, 저거 삭제」) — 받은 초대만 남김. 시작은 「우리 가족」 칸 · 전체 기능 보기에서 */
      var whoK = ''; try { whoK = localStorage.getItem('ds.today.who') || ''; } catch (eW) {}
      /* 대신 「소식 남기기」 상자 하나 — 누르면 지금처럼 시작(동의) 순서로 */
      if (!whoK || /^ledger:/.test(whoK)) return (inv ? '<div class="card fam-card fh-card">' + inv + '</div>' : '') + '<div class="card fh-start"><button type="button" class="fh-sbox" data-fh-new="1"><i class="fh-av" style="--c:var(--u-acc,#A8432F)">' + ic('chat', 16) + '</i><span>가족에게 오늘 소식 남기기</span></button></div>';
      return '<div class="card fam-card fh-card"><div class="row"><b style="font-size:15px">' + esc(FH.sp.name) + ' 가족 이야기</b></div>' + inv + (function () { var M = spMap(), used = {}; Object.keys(M).forEach(function (k) { if (k !== FH.sp.id) used[M[k]] = 1; }); var L = FH.rooms.filter(function (r) { return r.status === 'active' && !used[r.id]; }); return L.length ? '<span class="sub">이미 만든 가족 이야기를 이 가족에 이을 수 있습니다.</span><div class="fh-chips">' + L.map(function (r) { return '<button type="button" data-fh-link="' + esc(r.id) + '">「' + esc(r.name) + '」 잇기</button>'; }).join('') + '</div>' : ''; })()
        + '<span class="sub">이 가족의 글 · 사진 · 기록을 한곳에 나눕니다.</span><button type="button" class="btn" data-fh-new="1" style="background:var(--u-acc,#A8432F);color:var(--u-on,#fff);border-color:transparent">시작하기</button></div>';
    }
    if (!sb() || FH.rooms == null || !FH.open || !R) return '<div class="card fam-card fh-card">' + cardInner() + '</div>';
    return paint(true);
  }
  function line(sp) { FH.sp = sp && sp.id ? { id: sp.id, name: sp.name || '' } : null; if (FH.sp) pickSp(); return '<div class="fh-line" id="fh-line" data-fold-label="가족 이야기">' + lineInner() + '</div>'; }
  function paintLine() { var el = document.getElementById('fh-line'); if (el) el.innerHTML = lineInner(); }
  function paint(inl) {
    if (!inl && !document.getElementById('fh') && (FH.view || 'feed') === 'feed' && document.getElementById('fh-line')) { FH.view = 'feed'; return paintLine(); }
    var w = inl ? null : shell(), R = room(); FH.view = FH.view || 'feed';
    var rooms = (FH.rooms || []).filter(function (r) { return r.status === 'active'; });
    var top = topBar(R ? (FH.sp ? FH.sp.name + ' 가족 이야기' : R.name) : '가족 이야기', '', R ? '<button type="button" class="fh-x" data-fh-set="1" aria-label="가족 이야기 설정">' + ic('gear', 18) + '</button>' : '');
    if (!R) { if (inl) return '<div class="card">' + cardInner() + '</div>'; w.innerHTML = '<div class="fh-in">' + top + '<div class="fh-body"><div class="card">' + cardInner() + '</div></div></div>'; return; }
    if (inl && FH.view !== 'feed') FH.view = 'feed';
    if (FH.view === 'set') return paintSet(w, top);
    if (w) w.classList.toggle('fh-half', FH.view === 'write');   /* 글쓰기는 아래에서 절반쯤만 — 뒤 화면은 그대로 보임(2026-12-03 대표 「화면이 다 가려지니까 불안해」) */
    if (FH.view === 'write') return paintWrite(w);
    if (FH.view === 'pick') return paintPick(w);
    if (FH.view === 'one') return paintOne(w);
    if (FH.view === 'sens') return paintSens(w);
    var sw = rooms.length > 1 && !FH.sp ? '<div class="fh-rooms">' + rooms.map(function (r) { return '<button type="button" data-fh-room="' + esc(r.id) + '"' + (r.id === FH.cur ? ' class="on"' : '') + '>' + esc(r.name) + '</button>'; }).join('') + '</div>' : '';
    var me = ((R.members || []).filter(function (m) { return m.me; })[0] || {}).name || '나';
    /* 글쓰기 입구: 눈에 잘 띄는 큰 상자 + 바로 쓰는 세 단추(사진 · 기록 불러오기 · 글) — 오른쪽 위 작은 단추 대신(2026-11-27 대표 「사람들 잘 못 찾을 것 같아」) */
    var start = '<div class="card fh-start"><button type="button" class="fh-sbox" data-fh-write="text"><i class="fh-av" style="--c:var(--u-acc,#A8432F)">' + esc(ini(me)) + '</i><span>가족에게 오늘 소식 남기기</span></button>'
      + '<div class="fh-sact"><button type="button" data-fh-write="photo">' + ic('camera', 18) + '사진</button><button type="button" data-fh-write="pick">' + ic('note', 18) + '내 기록</button><button type="button" data-fh-write="text">' + ic('chat', 18) + '글</button></div></div>';
    /* 「바로 나누기」 · 종류 칩은 뺌(2026-12-03 대표 「저거 삭제 · 프로필 기준으로」) — 기록 불러오기는 글쓰기의 「내 기록」에 그대로 */
    var S = [];
    var sug = S.length ? '<div class="fh-sug"><b>바로 나누기</b><div>' + S.map(function (x) { return '<button type="button" data-fh-sug="' + esc(x.key) + '" style="--c:' + SVC[x.g.svc][1] + '"><i>' + ic(SVI[x.g.svc], 15) + '</i><span><b>' + esc(x.g.name) + ' · ' + esc(x.it.label) + '</b><small>' + esc(x.it.sub) + '</small></span></button>'; }).join('') + '</div></div>' : '';
    var flt = true ? '' : '<div class="fh-chips fh-flt">' + Object.keys(SVC).filter(function (k) { return k !== 'senior' || window.DS_SENIOR_OFF === false; }).map(function (k) { return '<button type="button" data-fh-f="' + k + '" style="--c:' + SVC[k][1] + '"' + (FH.f === k ? ' class="on"' : '') + '>' + SVC[k][0] + '</button>'; }).join('') + '</div>';
    var feed = FH.posts.length ? FH.posts.map(post).join('') : '<div class="card fh-empty">' + ic('note', 28) + '<b>아직 글이 없습니다</b><span class="sub">오늘 기록을 불러오거나 사진 한 장으로 시작하시길 바랍니다. 글을 남기면 가족에게 알림이 갑니다.</span></div>';
    if (inl) return sw + start + sug + flt + feed;
    var sy = w.querySelector('.fh-body') ? w.querySelector('.fh-body').scrollTop : 0;
    w.innerHTML = '<div class="fh-in">' + top + '<div class="fh-body">' + sw + start + sug + flt + feed + '</div>'
      + '<div class="fh-foot"><button type="button" class="fh-fab" data-fh-write="text">' + ic('chat', 18) + '<span>글 쓰기</span></button></div></div>';
    var b = w.querySelector('.fh-body'); if (b) b.scrollTop = sy;
  }
  /* 글쓰기 화면 — 큰 「올리기」는 아래 가득 */
  function needs() {
    var D = FH.draft, c = D.card, n = {};
    if (D.files.length) n.photo = 1;
    if (c && c.svc === 'baby') n.child = 1;
    if (c && c.svc === 'senior') n.parent = 1;
    if ((c && (c.health || c.svc === 'baby' || c.svc === 'senior')) || HEALTH.test(D.body || '')) n.sens = 1;
    if (D.files.some(function (f) { return f.src === 'baby'; })) n.child = 1;
    return n;
  }
  var HEALTH = /(혈압|혈당|진단|처방|복용|투약|약을|약 먹|수술|입원|응급|발열|열이|체온|통증|아프|증상|질환|지병|병명|치료|검사 결과|진료)/;
  function paintWrite(w) {
    var D = FH.draft, N = needs(), C = FH.ck || (FH.ck = {});
    var top = topBar('새 글', '<button type="button" class="fh-x" data-fh-back="1" aria-label="뒤로">‹</button>', '');
    var att = (D.card ? '<div class="fh-att">' + rcard(D.card, false) + '<button type="button" class="fh-attx" data-fh-uncard="1" aria-label="기록 빼기">✕</button></div>' : '')
      + '<div class="fh-thumbs">' + D.files.map(function (f, i) { return '<span><img src="' + esc(f.url) + '" alt=""><button type="button" data-fh-unpick="' + i + '" aria-label="사진 빼기">✕</button></span>'; }).join('') + '</div>';
    var tools = '<div class="fh-tools"><label>' + ic('camera', 20) + '<span>사진 ' + D.files.length + '/6</span><input type="file" id="fhFile" accept="image/*" multiple hidden></label><button type="button" data-fh-pick="1">' + ic('note', 20) + '<span>' + (D.card ? '기록 바꾸기' : '기록 불러오기') + '</span></button>' + '<button type="button" data-fh-at="1"' + (mates().length ? '' : ' style="opacity:.55"') + '><b class="fh-atb" aria-hidden="true">@</b><span>가족 부르기</span></button>' + '</div>';
    var chips = '<div class="fh-lab">분류</div><div class="fh-chips">' + Object.keys(SVC).filter(function (k) { return k !== 'senior' || window.DS_SENIOR_OFF === false; }).map(function (k) { return '<button type="button" data-fh-svc="' + k + '" style="--c:' + SVC[k][1] + '"' + (D.svc === k ? ' class="on"' : '') + '>' + SVC[k][0] + '</button>'; }).join('') + '</div>';
    /* 여러 가족에 한 번에(2026-11-29 대표 「ㄱㄱㄱ」): 지금 가족은 늘 켜짐, 내가 들어 있는 다른 가족 이야기를 더 고르면 같은 글이 그 가족에도 새 글로 올라감 */
    var AL = FH.also || (FH.also = {}), oth = others();
    if (oth.length) chips += '<div class="fh-lab">올릴 가족</div><div class="fh-chips fh-also"><button type="button" class="on" disabled style="--c:var(--u-ink)">' + esc((room() && room().name) || '이 가족') + '</button>' + oth.map(function (r) { return '<button type="button" data-fh-also="' + esc(r.id) + '" aria-pressed="' + !!AL[r.id] + '" style="--c:var(--u-ink)"' + (AL[r.id] ? ' class="on"' : '') + '>' + esc(r.name || '가족') + '</button>'; }).join('') + '</div>';
    var ck = '';
    if (N.photo) ck += '<label class="fh-ck"><input type="checkbox" data-fh-k="photo"' + (C.photo ? ' checked' : '') + '> 사진에 다른 분이 나오면 그분(만 14세 미만 아동은 보호자)의 동의를 받았습니다.</label>';
    if (N.child) ck += '<label class="fh-ck"><input type="checkbox" data-fh-k="child"' + (C.child ? ' checked' : '') + '> 이 아이의 보호자이거나, 보호자의 동의를 받았습니다.</label>';
    if (N.parent) ck += '<label class="fh-ck"><input type="checkbox" data-fh-k="parent"' + (C.parent ? ' checked' : '') + '> 어르신께 이 기록을 가족 이야기에 나눈다는 것을 알리고 동의를 받았습니다.</label>';
    var sens = N.sens && !FH.sens ? '<div class="fh-warn"><b>건강 정보가 담겨 있습니다</b><span>건강 정보는 민감정보라 따로 동의하신 뒤에만 올릴 수 있습니다.</span><button type="button" class="btn ghost" data-fh-sensgo="1">건강 정보 나누기 동의</button></div>' : '';
    w.innerHTML = '<div class="fh-in">' + top + '<div class="fh-body"><div class="card fh-wr"><textarea id="fhBody" rows="5" maxlength="2000" placeholder="가족에게 남길 이야기를 적어 보세요">' + esc(D.body) + '</textarea>' + att + tools + chips + '</div>'
      + (ck || sens ? '<div class="card fh-cks"><b style="font-size:14px">올리기 전에 확인해 주시길 바랍니다</b>' + ck + sens + '</div>' : '')
      + '<p class="fh-note">' + (Object.keys(AL).length ? '고른 가족 이야기에 들어온 가족에게 보입니다.' : '이 가족 이야기에 들어온 가족에게만 보입니다.') + ' 사진 속 위치 정보는 지우고 올립니다.</p></div>'
      + '<div class="fh-foot"><button type="button" class="fh-fab" data-fh-post="1"><span>올리기</span></button></div></div>';
  }
  function paintPick(w) {
    var G = sources();
    if (!G.some(function (g) { return g.svc === 'ledger'; })) { var bk = []; try { bk = (window.DS_LEDGER && DS_LEDGER.sig && DS_LEDGER.sig().book) || []; } catch (e) {} if (bk.length) G.push({ svc: 'ledger', id: 'me', name: '가계부', items: [] }); }
    var top = topBar('기록 불러오기', '<button type="button" class="fh-x" data-fh-back2="1" aria-label="뒤로">‹</button>', '');
    var body = G.length ? G.map(function (g, gi) {
      return '<div class="card fh-pk" style="--c:' + SVC[g.svc][1] + '"><span class="fh-rh"><i>' + (g.pic ? '<img src="' + esc(g.pic) + '" alt="">' : ic(SVI[g.svc], 16)) + '</i><b>' + esc(g.name) + '</b><small>' + SVC[g.svc][0] + '</small></span>'
        + g.items.map(function (it, ii) { return '<button type="button" class="fh-pi" data-fh-take="' + gi + ':' + ii + '">' + (it.photo ? '<img src="' + esc(it.photo) + '" alt="">' : '') + '<span><b>' + esc(it.label) + '</b><small>' + esc(it.sub) + '</small></span><em>' + (it.photo ? '사진 넣기' : '넣기') + '</em></button>'; }).join('')
        + '<button type="button" class="fh-pi fh-one" data-fh-onego="' + gi + '"><span><b>기록 하나씩 고르기</b><small>' + esc(g.name) + '의 모든 기록에서 고릅니다</small></span><em>›</em></button></div>';
    }).join('') : '<div class="card fh-empty">' + ic('note', 28) + '<b>불러올 기록이 아직 없습니다</b><span class="sub">반려동물 · 태아 · 영유아 화면에서 기록하면 이 기기에 요약이 남아 여기서 고를 수 있습니다.</span></div>';
    w.innerHTML = '<div class="fh-in">' + top + '<div class="fh-body"><p class="fh-note">이 기기에 있는 내 기록의 이름 · 숫자 · 날짜만 글에 붙습니다. 진료 내용 · 증상 · 약 이름은 붙지 않으며, 원래 기록은 바뀌지 않습니다.</p>' + body + '</div></div>';
    FH._src = G;
  }
  function paintSens(w) {
    var top = topBar('건강 정보 나누기', '<button type="button" class="fh-x" data-fh-back2="1" aria-label="뒤로">‹</button>', '');
    w.innerHTML = '<div class="fh-in">' + top + '<div class="fh-body"><div class="card"><b style="font-size:15px">민감정보 처리 별도 동의(선택)</b>'
      + '<table class="fh-tb"><tr><th>항목</th><td>가족 이야기에 올리는 아이의 건강 관련 기록(수유 · 잠 · 체온 · 병원 일정 등 숫자와 날짜), 의료비, 글 속 건강 이야기</td></tr>'
      + '<tr><th>목적</th><td>이 가족 이야기에 들어온 가족에게 보여 주기</td></tr><tr><th>보유 기간</th><td>글을 지우거나 가족 이야기가 지워지거나 탈퇴할 때까지</td></tr></table>'
      + '<span class="fh-note">동의하지 않아도 가족 이야기와 가록의 다른 기능은 그대로 쓰실 수 있으며, 건강 정보가 담긴 글만 올릴 수 없습니다. 「가족 이야기 설정」에서 언제든 철회할 수 있습니다.</span>'
      + '<label class="fh-ck"><input type="checkbox" id="fhSensCk"> 위 민감정보 처리에 동의합니다.</label>'
      + '<button type="button" class="btn" data-fh-sensok="1" style="background:var(--u-acc,#A8432F);color:var(--u-on,#fff);border-color:transparent">동의하기</button></div></div></div>';
  }
  var HR = { me: '나(또는 내 가족)가 나온 글', child: '아이 사진 · 정보', health: '건강 정보', etc: '그 밖의 이유' };
  function post(p) {
    var ph = p.photos || [], open = FH.cm[p.id];
    var grid = ph.length ? '<div class="fh-grid n' + Math.min(ph.length, 4) + '">' + ph.map(function (x, i) { return thumbUrl(x) ? '<button type="button" data-fh-zoom="' + esc(x) + '"' + (i > 3 ? ' hidden' : '') + '><img src="' + esc(thumbUrl(x)) + '" alt="" loading="lazy" decoding="async">' + (i === 3 && ph.length > 4 ? '<em>+' + (ph.length - 4) + '</em>' : '') + '</button>' : ''; }).join('') + '</div>' : '';
    var cm = '';
    if (open) {
      var L = open.list || [];
      cm = '<div class="fh-cm">' + (open.loading ? '<span class="sub">불러오는 중입니다</span>' : L.map(function (c) { return '<div class="fh-bub' + (c.mine ? ' me' : '') + '"><small>' + esc(c.author) + ' · ' + ago(c.at) + '</small><p>' + atx(c.body) + '</p>' + (c.can_del ? '<button type="button" data-fh-cdel="' + esc(c.id) + '" data-fh-cp="' + esc(p.id) + '">지우기</button>' : '') + '</div>'; }).join('') || '<span class="sub">첫 말풍선을 남겨 보시길 바랍니다.</span>')
        + '<form class="fh-cin" data-fh-cform="' + esc(p.id) + '"><input maxlength="500" placeholder="' + (mates().length ? '말풍선 남기기 · @로 가족 부르기' : '말풍선 남기기') + '" aria-label="말풍선 남기기"><button type="submit">남기기</button></form></div>';
    }
    var hid = p.hidden ? '<div class="fh-hid"><b>가려진 글입니다</b><span>' + esc(p.hidden_by || '가족') + '님이 「' + esc(HR[p.hide_reason] || HR.etc) + '」 이유로 가렸습니다. 지금은 쓴 분 · 만든 분 · 가린 분에게만 보입니다.</span>' + (p.can_unhide ? '<button type="button" data-fh-unhide="' + esc(p.id) + '">다시 보이기</button>' : '') + '</div>' : '';
    var menu = FH.hm === p.id ? '<div class="fh-hm"><b>이 글을 가리는 이유</b>' + Object.keys(HR).map(function (k) { return '<button type="button" data-fh-hide="' + esc(p.id) + '" data-r="' + k + '">' + HR[k] + '</button>'; }).join('') + '<span class="fh-note">가리면 쓴 분 · 만든 분에게 알림이 가고, 다른 가족에게는 바로 보이지 않습니다.</span></div>' : '';
    return '<article class="card fh-post' + (p.hidden ? ' is-hid' : '') + '" data-pid="' + esc(p.id) + '"><div class="fh-ph-h"><i class="fh-av" style="--c:' + SVC[p.svc][1] + '">' + esc(ini(p.author)) + '</i><span><b>' + esc(p.author || '가족') + '</b><small>' + ago(p.at) + (p.edited ? ' · 수정됨' : '') + '</small></span>' + (p.svc !== 'all' ? '<em style="--c:' + SVC[p.svc][1] + '">' + SVC[p.svc][0] + '</em>' : '') + '</div>'
      + hid + (p.body ? '<p class="fh-txt">' + atx(p.body) + '</p>' : '') + rcard(p.card, p.mine) + grid
      + '<div class="fh-acts"><button type="button" data-fh-cm="' + esc(p.id) + '"' + (open ? ' class="on"' : '') + '>' + ic('chat', 16) + '말풍선 ' + (p.comments || 0) + '</button>' + (p.mine ? '<button type="button" data-fh-edit="' + esc(p.id) + '">수정</button>' : '') + (p.can_del ? '<button type="button" data-fh-pdel="' + esc(p.id) + '">지우기</button>' : '') + (!p.mine && !p.hidden ? '<button type="button" data-fh-hmenu="' + esc(p.id) + '">가리기</button>' : '') + (p.mine && !p.hidden && others().length ? '<button type="button" data-fh-xmenu="' + esc(p.id) + '" aria-expanded="' + (FH.xm === p.id) + '">다른 가족에도</button>' : '') + '</div>' + menu + xmenu(p) + cm + '</article>';
  }
  async function paintSet(w, top) {
    var R = room(), M = R.members || [];
    var L = []; try { var c = sb(); var r = await c.rpc('ds_link_list'); L = (r.data || []).filter(function (x) { return x.status === 'accepted' && !M.some(function (m) { return m.id === x.other_id; }); }); } catch (e) {}
    w.innerHTML = '<div class="fh-in">' + top.replace('data-fh-set="1"', 'data-fh-back="1"') + '<div class="fh-body">'
      + '<div class="card"><b style="font-size:15px">함께하는 가족</b>' + M.map(function (m) { return '<div class="fh-mem"><i>' + esc(ini(m.name)) + '</i><span><b>' + esc(m.name || '가족') + (m.me ? ' (나)' : '') + '</b><small>' + (m.role === 'owner' ? '만든 분' : m.status === 'invited' ? '초대함 · 동의 기다림' : '함께하는 중') + '</small></span>' + (R.owner && !m.me ? '<button type="button" data-fh-kick="' + esc(m.id) + '">내보내기</button>' : '') + '</div>'; }).join('') + '</div>'
      + (R.owner ? '<div class="card"><b style="font-size:15px">가족 초대</b><span class="sub">내 계정 「함께 쓰기」에서 연결한 가족만 초대할 수 있습니다. 초대받은 분이 동의하고 들어와야 글이 보입니다.</span>'
        + (L.length ? L.map(function (x) { return '<div class="fh-mem"><i>' + esc(ini(x.name)) + '</i><span><b>' + esc(x.name || '연결한 가족') + '</b></span><button type="button" class="on" data-fh-invite="' + esc(x.other_id) + '">초대</button></div>'; }).join('') : '<span class="sub">초대할 수 있는 연결된 가족이 없습니다.</span>')
        + '<button type="button" class="btn ghost" data-fam-inv="1">새 가족 연결하기(초대 링크)</button></div>'
        + '<div class="card"><b style="font-size:15px">가족 이야기 이름</b><div class="fh-crow"><input id="fhName" maxlength="30" value="' + esc(R.name) + '"><button type="button" class="btn ghost" data-fh-rename="1">바꾸기</button></div></div>' : '')
      + '<div class="card"><b style="font-size:15px">건강 정보 나누기</b><span class="sub">' + (FH.sens ? '동의함 — 아이 기록과 건강 이야기를 올릴 수 있습니다.' : '동의하지 않음 — 건강 정보가 담긴 글은 올릴 수 없습니다.') + '</span>'
        + (FH.sens ? '<button type="button" class="btn ghost" data-fh-sensoff="1">동의 철회</button>' : '<button type="button" class="btn ghost" data-fh-sensgo="1">동의하기</button>') + '</div>'
      + '<div class="card"><b style="font-size:15px">' + (R.owner ? '가족 이야기 지우기' : '가족 이야기 나가기') + '</b><span class="sub">' + (R.owner ? '글 · 말풍선 · 사진이 모두 지워지며 되돌릴 수 없습니다.' : '나가면 이 가족 이야기의 글이 보이지 않습니다.') + '</span>'
        + (R.owner ? '' : '<label class="fh-ck"><input type="checkbox" id="fhPurge" checked> 내가 쓴 글 · 말풍선 · 사진도 함께 지우기</label>')
        + '<button type="button" class="bb-del fh-danger" data-fh-' + (R.owner ? 'rdel' : 'leave') + '="1">' + (R.owner ? '가족 이야기 지우기' : '나가기') + '</button></div>'
      + '<p class="fh-note">가족 이야기의 글 · 사진은 들어온 가족에게만 보이며, 운영자도 열어 보지 않습니다. 광고 · 분석 · AI 학습에 쓰지 않습니다. 나(또는 내 가족)가 나온 글은 글 아래 「가리기」로 바로 가릴 수 있습니다.</p></div></div>';
  }
  /* 동의(만들기 · 들어가기) */
  function consent(kind, rid) {
    var w = shell();
    w.innerHTML = '<div class="fh-in">' + topBar(kind === 'new' ? '가족 이야기 만들기' : '가족 이야기 들어가기') + '<div class="fh-body"><div class="card">'
      + (kind === 'new' ? '<label class="fh-lbl">가족 이야기 이름<input id="fhNew" maxlength="30" placeholder="(예시) 우리 집" value="' + esc(FH.sp ? FH.sp.name : '') + '"></label>' : '')
      + '<b style="font-size:15px">확인해 주시길 바랍니다</b>'
      + '<label class="fh-ck"><input type="checkbox" data-fh-c="1"> (필수) 가족 이야기에 남기는 글 · 말풍선 · 사진 · 불러온 기록은 가록 서버에 저장되며, 이 가족 이야기에 들어온 가족에게만 보입니다. 글을 지우거나 가족 이야기가 지워지거나 탈퇴할 때까지 보관합니다.</label>'
      + '<label class="fh-ck"><input type="checkbox" data-fh-c="1"> (필수) 다른 분이 나온 사진 · 정보는 그분(만 14세 미만 아동은 보호자)의 동의를 받은 경우에만 올리겠습니다. 내가 나온 글은 「가리기」로 가릴 수 있다는 것을 확인했습니다.</label>'
      + '<label class="fh-ck"><input type="checkbox" id="fhSens1"> (선택) 민감정보 처리 별도 동의 — 아이의 건강 관련 기록과 건강 이야기를 이 가족 이야기 가족에게 보여 주기 위해 처리합니다. 동의하지 않아도 가족 이야기를 쓸 수 있으며, 건강 정보가 담긴 글만 올릴 수 없습니다.</label>'
      + '<span class="fh-note">자세한 내용은 <a href="' + (Date.now() >= Date.parse('2026-12-16T00:00:00+09:00') ? '/policies/privacy.html#s3-5' : '/policies/upcoming/privacy-2026-12-16.html#s3-5') + '">개인정보 처리방침 3-5</a>에 있습니다. 동의하지 않아도 가록의 다른 기능은 그대로 쓰실 수 있습니다.</span>'
      + '<button type="button" class="btn" data-fh-ok="' + kind + '" data-fh-rid="' + esc(rid || '') + '" style="background:var(--u-acc,#A8432F);color:var(--u-on,#fff);border-color:transparent">' + (kind === 'new' ? '동의하고 만들기' : '동의하고 들어가기') + '</button></div></div></div>';
  }
  /* 사진 줄이기(긴 변 1600 · JPEG) — 위치 같은 사진 속 정보는 캔버스로 다시 그리며 빠짐 */
  function shrink(file, max, q) {
    max = max || 1600; q = q || 0.85;
    function draw(src, w, h) { var k = Math.min(1, max / Math.max(w, h)), cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(w * k)); cv.height = Math.max(1, Math.round(h * k)); var x = cv.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, cv.width, cv.height); return new Promise(function (ok, no) { cv.toBlob(function (b) { b ? ok(b) : no(Error('blob')); }, 'image/jpeg', q); }); }
    /* 빠른 길: createImageBitmap(사진 방향 반영) — 안 되는 기기는 예전 방식 */
    if (window.createImageBitmap) return createImageBitmap(file, { imageOrientation: 'from-image' }).then(function (bm) { return draw(bm, bm.width, bm.height).then(function (b) { try { bm.close(); } catch (e) {} return b; }); }).catch(function () { return slow(); });
    return slow();
    function slow() { return new Promise(function (ok, no) { var u = URL.createObjectURL(file), im = new Image();
      im.onload = function () { draw(im, im.width, im.height).then(function (b) { URL.revokeObjectURL(u); ok(b); }, function (e) { URL.revokeObjectURL(u); no(e); }); };
      im.onerror = function () { URL.revokeObjectURL(u); no(Error('img')); }; im.src = u; }); }
  }
  function uid() { try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (/^sb-.*-auth-token$/.test(k)) { var v = JSON.parse(localStorage.getItem(k) || 'null'), u = v && (v.user || (v.currentSession && v.currentSession.user)); if (u && u.id) return u.id; } } } catch (e) {} return ''; }
  async function loadMe() { var c = sb(); if (!c || !FH.cur) return; try { var r = await c.rpc('ds_fam_me', { p_room: FH.cur }); if (!r.error) FH.sens = !!(r.data && r.data.sens); } catch (e) {} }
  function keep() { var ta = document.getElementById('fhBody'); if (ta) FH.draft.body = ta.value; }

  /* @ 고르기 창 — 입력 칸에서 「@」를 치면 들어온 가족 목록, 누르면 「@이름 」을 넣음(누르기 전까지 아무것도 보내지 않음) */
  function atField(el) { return el && el.closest && el.closest('#fh, #fh-line') && (el.id === 'fhBody' || (el.closest('.fh-cin') && /^(INPUT|TEXTAREA)$/.test(el.tagName))); }
  function atClose() { var x = document.getElementById('fh-atp'); if (x) x.remove(); }
  function atPop(el) {
    var v = el.value, pos = el.selectionStart == null ? v.length : el.selectionStart, m = /(^|\s)@([^\s@]{0,20})$/.exec(v.slice(0, pos));
    var L = m ? mates().filter(function (p) { return !m[2] || p.name.toLowerCase().indexOf(m[2].toLowerCase()) >= 0; }).slice(0, 6) : [];
    if (!L.length) return atClose();
    var x = document.getElementById('fh-atp'); if (!x) { x = document.createElement('div'); x.id = 'fh-atp'; x.setAttribute('role', 'listbox'); x.setAttribute('aria-label', '부를 가족 고르기'); document.body.appendChild(x); }
    x._el = el; x._q = m[2].length;
    x.innerHTML = '<small>부를 가족</small>' + L.map(function (p) { return '<button type="button" role="option" data-fh-atp="' + esc(p.id) + '"><i>' + esc(ini(p.name)) + '</i><b>' + esc(p.name) + '</b></button>'; }).join('');
    var r = el.getBoundingClientRect(), w = Math.min(Math.max(r.width, 200), 320), h = x.offsetHeight, vh = window.innerHeight;
    x.style.left = Math.max(8, Math.min(r.left, window.innerWidth - w - 8)) + 'px'; x.style.width = w + 'px';
    x.style.top = (r.top - h - 6 > 8 ? r.top - h - 6 : Math.min(r.bottom + 6, vh - h - 8)) + 'px';
  }
  document.addEventListener('input', function (e) { if (atField(e.target)) atPop(e.target); }, true);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && document.getElementById('fh-atp')) { e.stopPropagation(); atClose(); } }, true);
  document.addEventListener('focusout', function (e) { if (atField(e.target)) setTimeout(function () { var x = document.getElementById('fh-atp'); if (x && !x.contains(document.activeElement) && document.activeElement !== x._el) atClose(); }, 150); }, true);
  /* 다른 가족에도 올리기(2026-11-29 대표 「다른 가족에도 올리기도 넣어주라」): 내가 쓴 글을 내가 들어 있는 다른 가족 이야기에 한 번 더 올림 — 글 · 기록 카드 · 사진을 그대로 새 글로(말풍선은 옮기지 않음).
     서버는 지금 있는 올리기 함수 그대로(새 함수 없음) — 사진 · 아이 기록 확인, 건강 정보 동의는 받는 가족 기준으로 서버가 다시 봄 */
  function others() { return (FH.rooms || []).filter(function (r) { return r.status === 'active' && r.id !== FH.cur; }); }
  function xNeed(p) { var c = p.card; return ((p.photos || []).length ? 1 : 0) + (c && (c.svc === 'baby' || c.svc === 'senior') ? 1 : 0) > 0; }
  function xmenu(p) {
    if (FH.xm !== p.id) return ''; FH.xd = FH.xd || {};
    return '<div class="fh-hm fh-xm"><b>어느 가족에도 올릴까요?</b>' + (xNeed(p) ? '<label class="fh-ck"><input type="checkbox" id="fhXok"> 그 가족에게 보여도 되는 사진 · 기록임을 확인했습니다</label>' : '')
      + others().map(function (r) { var dn = FH.xd[p.id + '|' + r.id]; return '<button type="button" data-fh-xpost="' + esc(p.id) + '" data-r="' + esc(r.id) + '"' + (dn ? ' disabled' : '') + '>' + esc(r.name || '가족') + (dn ? ' · 올림' : '') + '</button>'; }).join('')
      + '<span class="fh-note">같은 글이 그 가족 이야기에 새 글로 올라가고, 그 가족에게 알림이 갑니다. 말풍선은 옮기지 않습니다.</span></div>';
  }
  async function xPost(pid, rid, btn) {
    var c = sb(), P = (FH.posts || []).filter(function (x) { return x.id === pid; })[0], R = others().filter(function (r) { return r.id === rid; })[0]; if (!c || !P || !R) return;
    var ok = document.getElementById('fhXok'); if (xNeed(P) && !(ok && ok.checked)) return toast('확인 항목을 체크해 주시길 바랍니다.');
    btn.disabled = true; var me = uid(), made = [], ph = P.photos || [], flags = [];
    if (ph.length) flags.push('photo_ok'); if (P.card && P.card.svc === 'baby') flags.push('child_ok'); if (P.card && P.card.svc === 'senior') flags.push('parent_ok');
    try {
      var order = [];
      for (var i = 0; i < ph.length; i++) {
        var np = rid + '/' + me + '/' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7) + '.jpg';
        var d = await c.storage.from('fam-board').download(ph[i]); if (d.error || !d.data) throw (d.error || new Error('PHOTO'));
        var up = await c.storage.from('fam-board').upload(np, d.data, { contentType: 'image/jpeg', upsert: false, cacheControl: '31536000' }); if (up.error) throw up.error; made.push(np); order.push(np);
        try { var dt = await c.storage.from('fam-board').download(tp(ph[i])); if (!dt.error && dt.data) { var ut = await c.storage.from('fam-board').upload(tp(np), dt.data, { contentType: 'image/jpeg', upsert: false, cacheControl: '31536000' }); if (!ut.error) made.push(tp(np)); } } catch (eT) {}
      }
      var r = await c.rpc('ds_fam_post_add2', { p_room: rid, p_svc: P.svc || 'all', p_body: P.body || '', p_photos: order, p_card: P.card || null, p_flags: flags });
      if (r.error) throw r.error;
      FH.xd = FH.xd || {}; FH.xd[pid + '|' + rid] = 1; FH.xm = ''; paint(); toast('「' + (R.name || '가족') + '」에도 올렸습니다');
    } catch (e) {
      if (made.length) try { await c.storage.from('fam-board').remove(made); } catch (e2) {}
      btn.disabled = false; var m = String((e && (e.message || e)) || '');
      toast(/NEED_SENS/.test(m) ? '그 가족 이야기에서 건강 정보 동의를 먼저 해 주시길 바랍니다' : /NO_PERM/.test(m) ? '그 가족 이야기에서는 글 올리기 권한이 꺼져 있습니다' : err(e));
    }
  }
  window.addEventListener('scroll', function () { var x = document.getElementById('fh-atp'); if (x && x._el) atPop(x._el); }, true);
  document.addEventListener('pointerdown', function (e) {
    var b = e.target.closest && e.target.closest('[data-fh-atp]'); if (!b) return; e.preventDefault();
    var x = document.getElementById('fh-atp'), el = x && x._el, p = mates().filter(function (q) { return q.id === b.getAttribute('data-fh-atp'); })[0]; if (!el || !p) return atClose();
    var v = el.value, pos = el.selectionStart == null ? v.length : el.selectionStart, st = pos - x._q - 1, ins = '@' + p.name + ' ';
    el.value = v.slice(0, st) + ins + v.slice(pos); var np = st + ins.length; el.focus(); try { el.setSelectionRange(np, np); } catch (e1) {}
    if (el.id === 'fhBody') keep(); atClose();
  }, true);
  async function doPost(btn) {
    keep(); var c = sb(), D = FH.draft, N = needs(), C = FH.ck || {};
    if (!D.body.trim() && !D.files.length && !D.card) return toast('글 · 사진 · 기록 가운데 하나를 넣어 주시길 바랍니다.');
    if (N.sens && !FH.sens) { FH.view = 'sens'; FH.back = 'write'; return paint(); }
    if ((N.photo && !C.photo) || (N.child && !C.child) || (N.parent && !C.parent)) { toast('올리기 전 확인 항목을 체크해 주시길 바랍니다.'); var s = document.querySelector('#fh .fh-cks'); if (s) s.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
    var flags = []; if (N.photo) flags.push('photo_ok'); if (N.child) flags.push('child_ok'); if (N.parent) flags.push('parent_ok');
    btn.disabled = true; btn.innerHTML = '<span>올리는 중</span>';
    var me = uid(), paths = [];
    try {
      /* 여러 장은 한꺼번에(3장씩) 올리고, 장마다 작은 사진(.t.jpg)도 함께 — 목록이 빨리 뜨게 */
      var one = async function (f) {
        var path = FH.cur + '/' + me + '/' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7) + '.jpg';
        var b = await shrink(f.file), t = await shrink(b, 720, 0.8);
        var up = await c.storage.from('fam-board').upload(path, b, { contentType: 'image/jpeg', upsert: false, cacheControl: '31536000' }); if (up.error) throw up.error; paths.push(path);
        try { var ut = await c.storage.from('fam-board').upload(tp(path), t, { contentType: 'image/jpeg', upsert: false, cacheControl: '31536000' }); if (ut.error) FH.noT[path] = 1; } catch (eT) { FH.noT = FH.noT || {}; FH.noT[path] = 1; }
        return path;
      };
      FH.noT = FH.noT || {}; var order = [];
      for (var i = 0; i < D.files.length; i += 3) { var got = await Promise.all(D.files.slice(i, i + 3).map(one)); order = order.concat(got); }
      paths = order.concat(paths.filter(function (x) { return order.indexOf(x) < 0; }));
      var card = D.card ? { svc: D.card.svc, k: D.card.k, name: String(D.card.name || '').slice(0, 30), title: D.card.title, d: D.card.d, nums: D.card.nums, lines: D.card.lines, href: D.card.href, health: !!D.card.health } : null;
      var at = mentionIds(D.body), a2 = { p_room: FH.cur, p_svc: D.svc, p_body: D.body, p_photos: order, p_card: card, p_flags: flags }, r = null;
      if (at.length) r = await c.rpc('ds_fam_post_add3', Object.assign({ p_mentions: at }, a2));
      if (!r || (r.error && noFn(r.error))) { if (r) at = []; r = await c.rpc('ds_fam_post_add2', a2); }
      if (r.error) throw r.error;
      /* 함께 고른 다른 가족에도 같은 글을(사진은 그 가족 자리로 한 번 더 올림). 한 곳이 안 되면 그 가족 이름만 알리고 나머지는 그대로 */
      var alsoBad = [], alsoN = 0, AR = others().filter(function (o) { return FH.also && FH.also[o.id]; });
      for (var ai = 0; ai < AR.length; ai++) {
        var rid = AR[ai].id, mine2 = [];
        try {
          var ord2 = [];
          for (var fi = 0; fi < D.files.length; fi++) {
            var p2 = rid + '/' + me + '/' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7) + '.jpg', b2 = await shrink(D.files[fi].file), t2 = await shrink(b2, 720, 0.8);
            var u2 = await c.storage.from('fam-board').upload(p2, b2, { contentType: 'image/jpeg', upsert: false, cacheControl: '31536000' }); if (u2.error) throw u2.error; mine2.push(p2); ord2.push(p2);
            try { var u3 = await c.storage.from('fam-board').upload(tp(p2), t2, { contentType: 'image/jpeg', upsert: false, cacheControl: '31536000' }); if (!u3.error) mine2.push(tp(p2)); } catch (eT2) {}
          }
          var r2 = await c.rpc('ds_fam_post_add2', { p_room: rid, p_svc: D.svc, p_body: D.body, p_photos: ord2, p_card: card, p_flags: flags }); if (r2.error) throw r2.error; alsoN++;
        } catch (eA) { if (mine2.length) try { await c.storage.from('fam-board').remove(mine2); } catch (eR) {} alsoBad.push(AR[ai].name || '가족'); }
      }
      FH.also = {};
      D.files.forEach(function (f) { try { URL.revokeObjectURL(f.url); } catch (e) {} }); FH.draft = { body: '', svc: 'all', files: [], card: null }; FH.ck = {};
      FH.view = 'feed'; await loadPosts(); paint(); paintCard(); toast(alsoBad.length ? '「' + alsoBad.join(' · ') + '」에는 올리지 못했습니다. 그 가족 이야기에서 다시 올려 주시길 바랍니다' : alsoN ? '가족 이야기 ' + (alsoN + 1) + '곳에 올렸습니다' : at.length ? '올렸습니다. 부른 가족에게 알림이 갑니다' : '올렸습니다. 가족에게 알림이 갑니다');
    } catch (e) {
      if (paths.length) try { await c.storage.from('fam-board').remove(withT(paths)); } catch (e2) {}
      btn.disabled = false; btn.innerHTML = '<span>올리기</span>'; toast(err(e));
    }
  }
  function dataBlob(u) { var m = /^data:([^;]+);base64,(.*)$/.exec(u || ''); if (!m) return null; var s = atob(m[2]), a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return new Blob([a], { type: m[1] }); }
  function startWrite(mode) {
    FH.draft = FH.draft || { body: '', svc: 'all', files: [] }; FH.view = mode === 'pick' ? 'pick' : 'write'; FH.back = 'write'; paint();
    if (mode === 'photo') setTimeout(function () { var f = document.getElementById('fhFile'); if (f) f.click(); }, 60);
    if (mode === 'text') setTimeout(function () { var x = document.getElementById('fhBody'); if (x) x.focus(); }, 60);
  }
  function take(it, svc) {
    var D = FH.draft;
    if (it.photo) { if (D.files.length >= 6) return toast('사진은 한 글에 6장까지 올릴 수 있습니다'); var b = dataBlob(it.photo); if (!b) return; D.files.push({ file: b, url: URL.createObjectURL(b), src: svc }); }
    else { D.card = it.card; if (D.svc === 'all') D.svc = it.card.svc; }
    FH.view = 'write'; paint();
  }
  async function act(fn, args, done, fb) { var c = sb(); try { var r = await c.rpc(fn, args); if (r.error && fb && noFn(r.error)) r = await c.rpc(fb[0], fb[1]); if (r.error) throw r.error; if (done) await done(r.data); } catch (e) { toast(err(e)); } }

  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-fh-also],[data-fh-xmenu],[data-fh-xpost],[data-fh-at],[data-fh-link],[data-fh-open],[data-fh-write],[data-fh-new],[data-fh-join],[data-fh-close],[data-fh-set],[data-fh-back],[data-fh-room],[data-fh-svc],[data-fh-f],[data-fh-post],[data-fh-unpick],[data-fh-cm],[data-fh-pdel],[data-fh-cdel],[data-fh-edit],[data-fh-zoom],[data-fh-ok],[data-fh-invite],[data-fh-kick],[data-fh-rename],[data-fh-leave],[data-fh-rdel],[data-fh-back2],[data-fh-pick],[data-fh-take],[data-fh-sug],[data-fh-uncard],[data-fh-sensgo],[data-fh-sensok],[data-fh-sensoff],[data-fh-hmenu],[data-fh-hide],[data-fh-unhide],[data-fh-onego],[data-fh-one],[data-fh-onef],[data-fh-onemore],[data-fh-oneback]');
    if (!t) return; var g = function (a) { return t.getAttribute(a); };
    if (t.hasAttribute('data-fh-at')) { if (!mates().length) return toast('아직 이 가족 이야기에 들어온 가족이 없습니다. 초대를 수락한 가족부터 부를 수 있습니다.');   /* 단추를 숨기지 않고 까닭을 알림(2026-11-29 대표 「멘션이 안 되는데」) */
      var ab = document.getElementById('fhBody'); if (!ab) return; var ps = ab.selectionStart == null ? ab.value.length : ab.selectionStart, pre = ab.value.slice(0, ps); ab.value = pre + (pre && !/\s$/.test(pre) ? ' @' : '@') + ab.value.slice(ps); var np = ab.value.length - (ab.value.length - ps) + (pre && !/\s$/.test(pre) ? 2 : 1); ab.focus(); try { ab.setSelectionRange(np, np); } catch (e1) {} keep(); atPop(ab); return; }
    if (t.hasAttribute('data-fh-link')) { if (FH.sp) { var ML = spMap(); ML[FH.sp.id] = g('data-fh-link'); spMap(ML); pickSp(); paintLine(); } return; }
    if (t.hasAttribute('data-fh-open')) { e.preventDefault(); FH.view = 'feed'; paint(); load(true); return; }
    if (t.hasAttribute('data-fh-write')) { e.preventDefault(); var wm = g('data-fh-write'); if (!document.getElementById('fh') || !room()) { FH.view = 'feed'; paint(); load(true); if (!room()) return; } startWrite(wm === '1' ? 'text' : wm); return; }
    if (t.hasAttribute('data-fh-back2')) { FH.view = FH.back || 'feed'; return paint(); }
    if (t.hasAttribute('data-fh-pick')) { keep(); FH.view = 'pick'; FH.back = 'write'; return paint(); }
    if (t.hasAttribute('data-fh-onego')) { var OG = (FH._src || [])[+g('data-fh-onego')]; if (!OG) return; FH.p1 = { svc: OG.svc, id: OG.id, name: OG.name, f: '', n: 40, list: null }; FH.view = 'one'; paint(); var P1 = FH.p1; allRecs(OG.svc, OG.id).then(function (L) { if (FH.p1 === P1) { P1.list = L; if (FH.view === 'one') paint(); } }, function () { P1.list = []; if (FH.view === 'one') paint(); }); return; }
    if (t.hasAttribute('data-fh-oneback')) { FH.view = 'pick'; return paint(); }
    if (t.hasAttribute('data-fh-onef')) { FH.p1.f = g('data-fh-onef'); FH.p1.n = 40; return paint(); }
    if (t.hasAttribute('data-fh-onemore')) { FH.p1.n = (FH.p1.n || 40) + 60; return paint(); }
    if (t.hasAttribute('data-fh-one')) { var X1 = FH.p1 && FH.p1.list && FH.p1.list[+g('data-fh-one')]; if (!X1) return; var D1 = FH.draft; D1.card = oneCard(FH.p1, X1); if (D1.svc === 'all') D1.svc = FH.p1.svc; FH.view = 'write'; return paint(); }
    if (g('data-fh-take')) { var q = g('data-fh-take').split(':'), G = (FH._src || [])[+q[0]], it = G && G.items[+q[1]]; if (it) take(it, G.svc); return; }
    if (g('data-fh-sug')) { var sg = suggest().filter(function (x) { return x.key === g('data-fh-sug'); })[0]; if (sg) { FH.draft = { body: '', svc: 'all', files: [], card: null }; FH.ck = {}; take(sg.it, sg.g.svc); } return; }
    if (t.hasAttribute('data-fh-uncard')) { keep(); FH.draft.card = null; return paint(); }
    if (t.hasAttribute('data-fh-sensgo')) { keep(); FH.back = FH.view === 'set' ? 'set' : 'write'; FH.view = 'sens'; return paint(); }
    if (t.hasAttribute('data-fh-sensok')) { var sc = document.getElementById('fhSensCk'); if (!sc || !sc.checked) return toast('동의 항목을 체크해 주시길 바랍니다.'); act('ds_fam_sens_set', { p_room: FH.cur, p_on: true, p_version: 'sens-' + CV }, function () { FH.sens = true; FH.view = FH.back || 'write'; paint(); toast('동의했습니다'); }); return; }
    if (t.hasAttribute('data-fh-sensoff')) { if (!t._sure) { t._sure = 1; t.textContent = '한 번 더 누르면 철회합니다'; return; } act('ds_fam_sens_set', { p_room: FH.cur, p_on: false, p_version: null }, function () { FH.sens = false; paint(); toast('철회했습니다. 이미 올린 글은 글마다 지울 수 있습니다'); }); return; }
    if (g('data-fh-also')) { keep(); FH.also = FH.also || {}; var ak = g('data-fh-also'); if (FH.also[ak]) delete FH.also[ak]; else FH.also[ak] = 1; return paint(); }
    if (g('data-fh-xmenu')) { FH.xm = FH.xm === g('data-fh-xmenu') ? '' : g('data-fh-xmenu'); return paint(); }
    if (g('data-fh-xpost')) return xPost(g('data-fh-xpost'), t.getAttribute('data-r'), t);
    if (g('data-fh-hmenu')) { FH.hm = FH.hm === g('data-fh-hmenu') ? '' : g('data-fh-hmenu'); return paint(); }
    if (g('data-fh-hide')) { var hp = g('data-fh-hide'); act('ds_fam_post_hide', { p_post: hp, p_reason: g('data-r') }, async function () { FH.hm = ''; await loadPosts(); paint(); toast('가렸습니다. 쓴 분 · 만든 분에게 알렸습니다'); }); return; }
    if (g('data-fh-unhide')) { act('ds_fam_post_unhide', { p_post: g('data-fh-unhide') }, async function () { await loadPosts(); paint(); toast('다시 보이게 했습니다'); }); return; }
    if (t.hasAttribute('data-fh-new')) return consent('new');
    if (g('data-fh-join')) return consent('join', g('data-fh-join'));
    if (t.hasAttribute('data-fh-close')) return close();
    if (t.hasAttribute('data-fh-set')) { FH.view = 'set'; return paint(); }
    if (t.hasAttribute('data-fh-back')) { FH.view = 'feed'; return paint(); }
    if (g('data-fh-room')) { FH.cur = g('data-fh-room'); FH.posts = []; FH.cm = {}; paint(); loadPosts().then(paint, paint); return; }
    if (g('data-fh-svc')) { keep(); FH.draft.svc = g('data-fh-svc'); return paint(); }
    if (g('data-fh-f')) { FH.f = g('data-fh-f'); FH.draft.body = (document.getElementById('fhBody') || {}).value || FH.draft.body; loadPosts().then(paint, paint); return; }
    if (t.hasAttribute('data-fh-post')) return doPost(t);
    if (g('data-fh-unpick') != null) { var i = +g('data-fh-unpick'), f = FH.draft.files.splice(i, 1)[0]; try { URL.revokeObjectURL(f.url); } catch (e2) {} FH.draft.body = (document.getElementById('fhBody') || {}).value || FH.draft.body; return paint(); }
    if (g('data-fh-cm')) { var pid = g('data-fh-cm'); if (FH.cm[pid]) { delete FH.cm[pid]; return paint(); } FH.cm[pid] = { loading: true }; paint(); act('ds_fam_comments', { p_post: pid }, function (d) { FH.cm[pid] = { list: d || [] }; paint(); }); return; }
    if (g('data-fh-pdel')) { if (!t._sure) { t._sure = 1; t.textContent = '한 번 더 누르면 지웁니다'; return; } var pd = g('data-fh-pdel'); act('ds_fam_post_del', { p_post: pd }, async function (ph) { if (ph && ph.length) try { await sb().storage.from('fam-board').remove(withT(ph)); } catch (e3) {} await loadPosts(); paint(); paintCard(); toast('지웠습니다'); }); return; }
    if (g('data-fh-cdel')) { var cp = g('data-fh-cp'); act('ds_fam_comment_del', { p_comment: g('data-fh-cdel') }, function () { return act('ds_fam_comments', { p_post: cp }, async function (d) { FH.cm[cp] = { list: d || [] }; await loadPosts(); paint(); }); }); return; }
    if (g('data-fh-edit')) { var pe = g('data-fh-edit'), P = FH.posts.filter(function (x) { return x.id === pe; })[0]; var art = t.closest('.fh-post'), tx = art && art.querySelector('.fh-txt');
      if (!art.querySelector('.fh-ed')) { (tx || art.querySelector('.fh-acts')).insertAdjacentHTML(tx ? 'afterend' : 'beforebegin', '<form class="fh-cin fh-ed" data-fh-eform="' + esc(pe) + '"><textarea maxlength="2000" rows="3">' + esc(P ? P.body : '') + '</textarea><button type="submit">저장</button></form>'); if (tx) tx.hidden = true; } return; }
    if (g('data-fh-zoom')) { var zx = g('data-fh-zoom'), u = FH.urls[zx] || thumbUrl(zx); if (!u) return; var z = document.createElement('div'); z.className = 'fh-zoom'; z.innerHTML = '<img src="' + esc(thumbUrl(zx) || u) + '" alt="" decoding="async"><button type="button" aria-label="닫기">✕</button>'; z.onclick = function () { z.remove(); }; if (FH.urls[zx] && thumbUrl(zx) !== FH.urls[zx]) { var big = new Image(); big.onload = function () { var zi = z.querySelector('img'); if (zi) zi.src = FH.urls[zx]; }; big.src = FH.urls[zx]; } document.body.appendChild(z); return; }
    if (g('data-fh-ok')) { var all = [].every.call(document.querySelectorAll('#fh [data-fh-c]'), function (x) { return x.checked; }); if (!all) return toast('필수 항목에 모두 동의해 주시길 바랍니다.');
      if (g('data-fh-ok') === 'new') { var nm = ((document.getElementById('fhNew') || {}).value || '').trim(); if (!nm) return toast('가족 이야기 이름을 넣어 주시길 바랍니다.'); var s1 = (document.getElementById('fhSens1') || {}).checked; act('ds_fam_room_create', { p_name: nm, p_consent: CV }, async function (id) { FH.cur = id; if (FH.sp) { var M0 = spMap(); M0[FH.sp.id] = id; spMap(M0); } if (s1) await act('ds_fam_sens_set', { p_room: id, p_on: true, p_version: 'sens-' + CV }); FH.view = 'set'; await load(true); paint(); toast('가족 이야기를 만들었습니다. 가족을 초대해 보시길 바랍니다'); }); }
      else { var rid = g('data-fh-rid'); var s2 = (document.getElementById('fhSens1') || {}).checked; act('ds_fam_join', { p_room: rid, p_consent: CV }, async function () { FH.cur = rid; if (FH.sp && !spMap()[FH.sp.id]) { var M1 = spMap(); M1[FH.sp.id] = rid; spMap(M1); } if (s2) await act('ds_fam_sens_set', { p_room: rid, p_on: true, p_version: 'sens-' + CV }); FH.view = 'feed'; await load(true); paint(); toast('가족 이야기에 들어왔습니다'); }); }
      return; }
    if (g('data-fh-invite')) { t.disabled = true; act('ds_fam_invite', { p_room: FH.cur, p_user: g('data-fh-invite') }, async function () { await load(true); paint(); toast('초대했습니다. 그분이 동의하면 함께 보입니다'); }); return; }
    if (g('data-fh-kick')) { if (!t._sure) { t._sure = 1; t.textContent = '한 번 더'; return; } act('ds_fam_leave', { p_room: FH.cur, p_user: g('data-fh-kick') }, async function () { await load(true); paint(); }); return; }
    if (t.hasAttribute('data-fh-rename')) { act('ds_fam_room_rename', { p_room: FH.cur, p_name: (document.getElementById('fhName') || {}).value || '' }, async function () { await load(true); paint(); toast('바꿨습니다'); }); return; }
    if (t.hasAttribute('data-fh-leave')) { if (!t._sure) { t._sure = 1; t.textContent = '한 번 더 누르면 나갑니다'; return; }
      var pg = document.getElementById('fhPurge'), lv = FH.cur;
      if (pg && pg.checked) { await0(lv); return; }
      act('ds_fam_leave', { p_room: FH.cur, p_user: null }, async function () { FH.cur = ''; FH.view = 'feed'; await load(true); close(); toast('가족 이야기에서 나왔습니다'); }); return; }
    if (t.hasAttribute('data-fh-rdel')) { if (!t._sure) { t._sure = 1; t.textContent = '한 번 더 누르면 모두 지웁니다'; return; }
      var rd = FH.cur; act('ds_fam_room_photos', { p_room: rd }, async function (ph) { if (ph && ph.length) { ph = withT(ph); for (var k = 0; k < ph.length; k += 100) try { await sb().storage.from('fam-board').remove(ph.slice(k, k + 100)); } catch (e4) {} }
        await act('ds_fam_room_delete', { p_room: rd }, async function () { FH.cur = ''; FH.view = 'feed'; await load(true); close(); toast('가족 이야기를 지웠습니다'); }); }); return; }
  });
  async function await0(lv) {   /* 내 글 지우고 나가기 */
    await act('ds_fam_purge_mine', { p_room: lv }, async function (ph) { if (ph && ph.length) { ph = withT(ph); for (var k = 0; k < ph.length; k += 100) try { await sb().storage.from('fam-board').remove(ph.slice(k, k + 100)); } catch (e) {} }
      await act('ds_fam_leave', { p_room: lv, p_user: null }, async function () { FH.cur = ''; FH.view = 'feed'; await load(true); close(); toast('내 글을 지우고 가족 이야기에서 나왔습니다'); }); });
  }
  document.addEventListener('submit', function (e) {
    var f = e.target; if (!f || !f.closest || !f.closest('#fh')) return; e.preventDefault();
    var pid = f.getAttribute('data-fh-cform'), ep = f.getAttribute('data-fh-eform');
    if (pid) { var inp = f.querySelector('input'), v = (inp.value || '').trim(); if (!v) return; inp.disabled = true;
      var at = mentionIds(v), a1 = { p_post: pid, p_body: v };
      act(at.length ? 'ds_fam_comment_add2' : 'ds_fam_comment_add', at.length ? { p_post: pid, p_body: v, p_mentions: at } : a1, function () { return act('ds_fam_comments', { p_post: pid }, async function (d) { FH.cm[pid] = { list: d || [] }; await loadPosts(); paint(); }); }, at.length ? ['ds_fam_comment_add', a1] : null).then(function () { inp.disabled = false; }); }
    if (ep) { var ta = f.querySelector('textarea'); act('ds_fam_post_edit', { p_post: ep, p_body: ta.value }, async function () { await loadPosts(); paint(); toast('수정했습니다'); }); }
  });
  document.addEventListener('change', function (e) {
    if (e.target && e.target.getAttribute && e.target.getAttribute('data-fh-k')) { FH.ck[e.target.getAttribute('data-fh-k')] = e.target.checked; return; }
    if (!e.target || e.target.id !== 'fhFile') return; var D = FH.draft; D.body = (document.getElementById('fhBody') || {}).value || D.body;
    [].slice.call(e.target.files || []).forEach(function (f) { if (D.files.length < 6 && /^image\//.test(f.type)) D.files.push({ file: f, url: URL.createObjectURL(f) }); });
    if ((e.target.files || []).length + 0 > 6) toast('사진은 한 글에 6장까지 올릴 수 있습니다'); paint();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && document.getElementById('fh')) close(); });
  /* 알림(#famhall)으로 들어오면 바로 열기 */
  function hashOpen() { if (location.hash === '#famhall' && sb()) { FH.view = 'feed'; paint(); load(true); } else if (location.hash === '#famhall') setTimeout(hashOpen, 600); }
  setTimeout(hashOpen, 1200); window.addEventListener('hashchange', hashOpen);

  var st = document.createElement('style');
  st.textContent = [
    '.fh-art{display:flex;align-items:center;gap:6px}.fh-art i{width:30px;height:30px;border-radius:10px;display:grid;place-items:center;background:var(--c)}.fh-art i svg{stroke:#fff}.fh-art span{margin-left:auto;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:var(--u-soft,#F0E2DB)}',
    '.fh-avs{display:flex}.fh-avs i,.fh-mem i{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;font-style:normal;font-weight:800;font-size:13px;background:var(--u-soft,#F0E2DB);color:var(--u-acc,#A8432F);border:2px solid var(--u-surf,#fff);margin-right:-6px}',
    '.fh-pv{all:unset;box-sizing:border-box;cursor:pointer;display:flex;align-items:center;gap:10px;padding:8px 0;border-top:1px solid var(--u-hair)}.fh-pv img,.fh-pv i{flex:none;width:42px;height:42px;border-radius:12px;object-fit:cover;display:grid;place-items:center;font-style:normal;font-weight:800;color:#fff;background:var(--c)}.fh-pv span{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}.fh-pv b{font-size:13px}.fh-pv small{font-size:13px;color:var(--u-ink2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.fh-pv em{display:inline-flex;align-items:center;gap:3px;font-style:normal;font-size:12px;color:var(--u-mid)}',
    '.fh-inv{all:unset;box-sizing:border-box;cursor:pointer;display:flex;flex-direction:column;gap:2px;padding:10px 12px;border-radius:14px;background:var(--u-soft,#F0E2DB)}.fh-inv b{font-size:13.5px}.fh-inv span{font-size:12.5px;color:var(--u-acc,#A8432F);font-weight:800}',
    'html.fh-on{overflow:hidden}#fh{position:fixed;inset:0;z-index:2147481000;background:var(--u-bg,#F3EEE3);color:var(--u-ink)}#fh .fh-in{max-width:640px;margin:0 auto;height:100%;display:flex;flex-direction:column}',
    '#fh .fh-top{display:grid;grid-template-columns:44px 1fr 44px;align-items:center;gap:8px;padding:calc(10px + env(safe-area-inset-top)) 12px 10px;border-bottom:1px solid var(--u-hair)}#fh .fh-top b{text-align:center;font-size:17px}',
    '#fh .fh-x{width:44px;height:44px;border-radius:50%;border:1px solid var(--u-hair2);background:var(--u-surf);color:var(--u-ink);font-size:16px;display:grid;place-items:center;cursor:pointer}',
    '#fh .fh-body{flex:1;overflow:auto;padding:12px 12px calc(24px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:12px}',
    '#fh .card{display:flex;flex-direction:column;gap:10px;padding:14px;border-radius:18px;background:var(--u-surf);border:1px solid var(--u-hair)}',
    '#fh textarea,#fh input:not([type=checkbox]):not([type=file]){width:100%;box-sizing:border-box;border:1.5px solid var(--u-hair2);border-radius:12px;padding:10px 12px;font:inherit;font-size:15px;background:var(--u-surf);color:var(--u-ink)}',
    '#fh .fh-chips{display:flex;gap:6px;flex-wrap:wrap}#fh .fh-chips button{min-height:34px;padding:0 12px;border-radius:999px;border:1.5px solid var(--u-hair2);background:var(--u-surf);font:inherit;font-size:13px;font-weight:700;color:var(--u-ink2);cursor:pointer}#fh .fh-chips button.on{border-color:var(--c);background:var(--c);color:#fff}',
    '#fh .fh-crow{display:flex;gap:8px;align-items:center}#fh .fh-crow .btn{flex:none;width:auto!important;min-width:96px;min-height:44px;padding:0 20px;border-radius:12px}#fh .fh-crow input{flex:1;min-width:0}',
    '#fh .fh-ph{flex:1;min-width:0;white-space:nowrap;display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:0 12px;border-radius:12px;border:1.5px dashed var(--u-hair2);cursor:pointer;font-size:14px;font-weight:700}',
    '#fh .fh-thumbs{display:flex;gap:6px;flex-wrap:wrap}#fh .fh-thumbs:empty{display:none}#fh .fh-thumbs span{position:relative}#fh .fh-thumbs img{width:64px;height:64px;border-radius:10px;object-fit:cover}#fh .fh-thumbs button{position:absolute;top:-6px;right:-6px;width:22px;height:22px;border-radius:50%;border:0;background:var(--u-ink);color:var(--u-surf);font-size:11px;cursor:pointer}',
    '#fh .fh-note,.fh-note{font-size:12px;color:var(--u-mid);line-height:1.55}',
    '#fh .fh-ph-h{display:flex;align-items:center;gap:10px}#fh .fh-av{flex:none;width:38px;height:38px;border-radius:50%;display:grid;place-items:center;font-style:normal;font-weight:800;color:#fff;background:var(--c)}#fh .fh-ph-h span{flex:1;display:flex;flex-direction:column}#fh .fh-ph-h b{font-size:14.5px}#fh .fh-ph-h small{font-size:12px;color:var(--u-mid)}#fh .fh-ph-h em{font-style:normal;font-size:12px;font-weight:800;padding:4px 10px;border-radius:999px;color:var(--c);background:color-mix(in srgb,var(--c) 12%,transparent)}',
    '#fh .fh-txt{margin:0;font-size:15px;line-height:1.6;white-space:pre-wrap;overflow-wrap:anywhere}',
    '.fh-grid button{background:var(--u-bg,#EFE8DB)}.fh-grid img{background:var(--u-bg,#EFE8DB)}',
    '#fh .fh-grid{display:grid;gap:4px;border-radius:14px;overflow:hidden}#fh .fh-grid.n1{grid-template-columns:1fr}#fh .fh-grid.n2,#fh .fh-grid.n4{grid-template-columns:1fr 1fr}#fh .fh-grid.n3{grid-template-columns:1fr 1fr 1fr}#fh .fh-grid button{all:unset;position:relative;cursor:zoom-in;aspect-ratio:1}#fh .fh-grid.n1 button{aspect-ratio:4/3}#fh .fh-grid img{width:100%;height:100%;object-fit:cover;display:block}#fh .fh-grid em{position:absolute;inset:0;display:grid;place-items:center;background:rgba(0,0,0,.45);color:#fff;font-style:normal;font-weight:800;font-size:20px}',
    '#fh .fh-acts{display:flex;gap:6px;border-top:1px solid var(--u-hair);padding-top:8px}#fh .fh-acts button{display:inline-flex;align-items:center;gap:5px;min-height:36px;padding:0 10px;border-radius:10px;border:0;background:transparent;font:inherit;font-size:13px;font-weight:700;color:var(--u-ink2);cursor:pointer}#fh .fh-acts button.on{background:var(--u-soft,#F0E2DB);color:var(--u-acc)}#fh .fh-acts button:first-child{margin-right:auto}',
    '#fh .fh-cm{display:flex;flex-direction:column;gap:8px}#fh .fh-bub{max-width:82%;align-self:flex-start;display:flex;flex-direction:column;gap:2px;padding:8px 12px;border-radius:4px 16px 16px 16px;background:var(--u-bg,#F3EEE3)}#fh .fh-bub.me{align-self:flex-end;border-radius:16px 4px 16px 16px;background:var(--u-soft,#F0E2DB)}#fh .fh-bub small{font-size:11.5px;color:var(--u-mid)}#fh .fh-bub p{margin:0;font-size:14px;line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere}#fh .fh-bub button{align-self:flex-end;border:0;background:transparent;font-size:11.5px;color:var(--u-mid);cursor:pointer;padding:0}',
    '.fh-at{color:var(--u-acc,#A8432F);font-weight:800}#fh .fh-atb{font-size:18px;line-height:1;color:var(--u-acc,#A8432F)}',
    '#fh-atp{position:fixed;z-index:2147483100;box-sizing:border-box;display:flex;flex-direction:column;gap:2px;padding:6px;max-height:248px;overflow:auto;border-radius:16px;background:var(--u-surf,#FBF8F2);border:1px solid var(--u-hair2,rgba(0,0,0,.14));box-shadow:0 12px 30px rgba(0,0,0,.18)}',
    '#fh-atp small{padding:4px 8px 2px;font-size:11.5px;font-weight:700;color:var(--u-mid,#7A7266)}#fh-atp button{display:flex;align-items:center;gap:10px;min-height:44px;padding:0 8px;border:0;border-radius:12px;background:transparent;color:var(--u-ink,#1F1B16);font:inherit;font-size:15px;text-align:left;cursor:pointer}#fh-atp button:hover,#fh-atp button:focus-visible{background:var(--u-soft,#F0E2DB)}',
    '#fh-atp i{flex:none;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;font-style:normal;font-size:13px;font-weight:800;background:var(--u-soft,#F0E2DB);color:var(--u-acc,#A8432F)}#fh-atp b{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '#fh .fh-cin{display:flex;gap:6px}#fh .fh-cin button{flex:none;min-height:42px;padding:0 14px;border-radius:12px;border:0;background:var(--u-ink);color:var(--u-surf);font:inherit;font-weight:800;cursor:pointer}',
    '#fh .fh-rooms{display:flex;gap:6px;overflow-x:auto}#fh .fh-rooms button{flex:none;min-height:36px;padding:0 14px;border-radius:999px;border:1px solid var(--u-hair2);background:var(--u-surf);font:inherit;font-weight:700;cursor:pointer}#fh .fh-rooms button.on{background:var(--u-ink);color:var(--u-surf)}',
    '#fh .fh-empty{align-items:center;text-align:center;padding:28px 14px}#fh .fh-empty svg{stroke:var(--u-acc)}',
    '#fh .fh-mem{display:flex;align-items:center;gap:10px;padding:6px 0}#fh .fh-mem i{margin:0}#fh .fh-mem span{flex:1;display:flex;flex-direction:column}#fh .fh-mem small{font-size:12px;color:var(--u-mid)}#fh .fh-mem button{min-height:34px;padding:0 12px;border-radius:10px;border:1px solid var(--u-hair2);background:transparent;font:inherit;font-size:13px;font-weight:700;cursor:pointer;color:var(--u-ink)}#fh .fh-mem button.on{background:var(--u-acc);color:var(--u-on,#fff);border-color:transparent}',
    '#fh .fh-ck{display:flex;gap:10px;align-items:flex-start;font-size:14px;line-height:1.55}#fh .fh-ck input{flex:none;width:20px;height:20px;margin-top:2px;accent-color:var(--u-acc)}#fh .fh-lbl{display:flex;flex-direction:column;gap:6px;font-size:14px;font-weight:700}#fh .fh-danger{width:100%}',
    '#fh .fh-in{position:relative}#fh .fh-body{padding-bottom:calc(96px + env(safe-area-inset-bottom))}',
    '#fh.fh-half{top:auto;left:0;right:0;bottom:0;height:min(66vh,600px);max-width:640px;margin:0 auto;border-radius:22px 22px 0 0;border:1px solid var(--u-hair2,rgba(31,27,22,.2));border-bottom:0;box-shadow:0 -14px 40px -18px rgba(20,16,12,.55);overflow:hidden}#fh.fh-half .fh-top{padding-top:10px}',
    '#fh .fh-foot{position:absolute;left:0;right:0;bottom:0;padding:10px 12px calc(12px + env(safe-area-inset-bottom));background:linear-gradient(to top,var(--u-bg,#F3EEE3) 70%,transparent)}#fh .fh-fab{width:100%;min-height:54px;border:0;border-radius:16px;background:var(--u-acc,#A8432F);color:var(--u-on,#fff);font:inherit;font-size:16.5px;font-weight:800;display:flex;align-items:center;justify-content:center;gap:8px;cursor:pointer;box-shadow:0 8px 20px rgba(60,20,10,.18)}#fh .fh-fab svg{stroke:currentColor}#fh .fh-fab:disabled{opacity:.6}',
    '#fh .fh-start{gap:12px}#fh .fh-sbox{all:unset;box-sizing:border-box;cursor:text;display:flex;align-items:center;gap:10px;min-height:52px;padding:6px 14px 6px 6px;border-radius:999px;background:var(--u-bg,#F3EEE3);border:1.5px solid var(--u-hair2)}#fh .fh-sbox span{font-size:15px;color:var(--u-mid)}',
    '#fh .fh-sact{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}#fh .fh-sact button{white-space:nowrap;min-height:46px;border-radius:12px;border:1px solid var(--u-hair);background:var(--u-surf);font:inherit;font-size:14px;font-weight:700;color:var(--u-ink);display:flex;align-items:center;justify-content:center;gap:6px;cursor:pointer}#fh .fh-sact svg{stroke:var(--u-acc,#A8432F)}',
    '#fh .fh-sug>b{display:block;font-size:13px;color:var(--u-mid);margin:0 2px 6px}#fh .fh-sug>div{display:flex;gap:8px;overflow-x:auto;padding-bottom:2px}#fh .fh-sug button{all:unset;box-sizing:border-box;cursor:pointer;flex:none;width:220px;display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:16px;background:var(--u-surf);border:1px solid var(--u-hair);border-left:4px solid var(--c)}#fh .fh-sug i{flex:none;width:30px;height:30px;border-radius:10px;display:grid;place-items:center;background:var(--c)}#fh .fh-sug i svg{stroke:#fff}#fh .fh-sug span{min-width:0;display:flex;flex-direction:column;gap:2px}#fh .fh-sug span b{font-size:13.5px}#fh .fh-sug small{font-size:12px;color:var(--u-mid);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '#fh .fh-rc{display:flex;flex-direction:column;gap:10px;padding:12px;border-radius:14px;background:color-mix(in srgb,var(--c) 7%,var(--u-surf,#fff));border:1px solid color-mix(in srgb,var(--c) 22%,transparent)}#fh .fh-rh{display:flex;align-items:center;gap:8px}#fh .fh-rh i{flex:none;width:30px;height:30px;border-radius:10px;display:grid;place-items:center;background:var(--c);overflow:hidden}#fh .fh-rh i img{width:100%;height:100%;object-fit:cover}#fh .fh-rh i svg{stroke:#fff}#fh .fh-rh b{font-size:14.5px}#fh .fh-rh small{font-size:12px;color:var(--u-mid);margin-left:auto}',
    '#fh .fh-rn{display:grid;gap:6px}#fh .fh-rn span{display:flex;flex-direction:column;align-items:center;gap:2px;padding:8px 4px;border-radius:10px;background:var(--u-surf,#fff)}#fh .fh-rn b{font-size:17px;font-weight:800;color:var(--c)}#fh .fh-rn small{font-size:11.5px;color:var(--u-mid)}',
    '#fh .fh-rl{display:flex;flex-direction:column;gap:4px}#fh .fh-rl span{display:flex;gap:10px;font-size:13.5px;padding:6px 10px;border-radius:10px;background:var(--u-surf,#fff)}#fh .fh-rl b{color:var(--c);min-width:58px}',
    '#fh .fh-rgo{align-self:flex-start;border:0;background:transparent;padding:0;font:inherit;font-size:12.5px;font-weight:800;color:var(--c);cursor:pointer}',
    '#fh .fh-att{position:relative}#fh .fh-att .fh-rh{padding-right:30px}#fh .fh-attx{position:absolute;top:8px;right:8px;width:26px;height:26px;border-radius:50%;border:0;background:var(--u-ink);color:var(--u-surf);font-size:11px;cursor:pointer}',
    '#fh .fh-tools{display:grid;grid-template-columns:1fr 1fr;gap:8px}#fh .fh-tools>*{min-height:50px;border-radius:12px;border:1.5px dashed var(--u-hair2);background:transparent;font:inherit;font-size:14px;font-weight:700;color:var(--u-ink);display:flex;align-items:center;justify-content:center;gap:6px;cursor:pointer}#fh .fh-tools svg{stroke:var(--u-acc,#A8432F)}#fh .fh-lab{font-size:12.5px;font-weight:700;color:var(--u-mid)}',
    '#fh .fh-warn{display:flex;flex-direction:column;gap:6px;padding:12px;border-radius:12px;background:var(--u-soft,#F0E2DB)}#fh .fh-warn b{font-size:14px;color:var(--u-acc,#A8432F)}#fh .fh-warn span{font-size:13px;line-height:1.5}',
    '#fh .fh-dayh{font-size:12.5px;font-weight:700;color:var(--u-mid);padding:12px 4px 2px}#fh .fh-one b{color:var(--c,var(--u-acc))}#fh .fh-one em{font-size:18px}' +
    '#fh .fh-pk{gap:6px}#fh .fh-pi{all:unset;box-sizing:border-box;cursor:pointer;display:flex;align-items:center;gap:10px;padding:10px 4px;border-top:1px solid var(--u-hair)}#fh .fh-pi img{flex:none;width:44px;height:44px;border-radius:10px;object-fit:cover}#fh .fh-pi span{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}#fh .fh-pi b{font-size:14px}#fh .fh-pi small{font-size:12.5px;color:var(--u-mid);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#fh .fh-pi em{flex:none;font-style:normal;font-size:12.5px;font-weight:800;padding:6px 12px;border-radius:999px;background:var(--c);color:#fff}',
    '#fh .fh-hid{display:flex;flex-direction:column;gap:4px;padding:10px 12px;border-radius:12px;background:var(--u-soft,#F0E2DB);font-size:13px;line-height:1.5}#fh .fh-hid b{color:var(--u-acc,#A8432F)}#fh .fh-hid button{align-self:flex-start;border:0;background:transparent;padding:0;font:inherit;font-weight:800;color:var(--u-acc);cursor:pointer}#fh .is-hid .fh-txt,#fh .is-hid .fh-grid,#fh .is-hid .fh-rc{opacity:.55}',
    '#fh .fh-hm{display:flex;flex-direction:column;gap:6px;padding:10px;border-radius:12px;background:var(--u-bg,#F3EEE3)}#fh .fh-hm b{font-size:13px}#fh .fh-hm button{min-height:40px;border-radius:10px;border:1px solid var(--u-hair2);background:var(--u-surf);font:inherit;font-size:13.5px;font-weight:700;text-align:left;padding:0 12px;cursor:pointer;color:var(--u-ink)}',
    '#fh .fh-tb{border-collapse:collapse;font-size:13px;line-height:1.5}#fh .fh-tb th{text-align:left;white-space:nowrap;padding:6px 10px 6px 0;color:var(--u-mid);vertical-align:top}#fh .fh-tb td{padding:6px 0}',
    '.fh-zoom{position:fixed;inset:0;z-index:2147482500;background:rgba(0,0,0,.88);display:grid;place-items:center}.fh-zoom img{max-width:100%;max-height:100%}.fh-zoom button{position:absolute;top:calc(12px + env(safe-area-inset-top));right:12px;width:44px;height:44px;border-radius:50%;border:0;background:rgba(255,255,255,.2);color:#fff;font-size:16px}'
  ].join('');
  st.textContent = st.textContent.replace(/#fh (?=[.a-z])/g, ':is(#fh,.fh-line) ') + '.fh-line{display:flex;flex-direction:column;gap:12px;color:var(--u-ink)}.fh-line .card{display:flex;flex-direction:column;gap:10px;padding:14px;border-radius:18px;background:var(--u-surf);border:1px solid var(--u-hair)}';
  (document.head || document.documentElement).appendChild(st);
  window.DS_FAMHALL = { card: card, line: line, sp: function (x) { FH.sp = x && x.id ? { id: x.id, name: x.name || '' } : null; if (FH.sp) pickSp(); }, load: load, reload: function () { return loadPosts().then(paint, paint); }, open: function () { FH.view = 'feed'; paint(); load(true); } };
})();
