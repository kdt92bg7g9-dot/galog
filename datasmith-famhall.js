/* 가족관 — 가족 게시판 · 말풍선(댓글) · 사진(2026-11-27 대표 「홈에 가족관 · 살림 · 육아 · 부모님 · 반려동물 모두 · 말풍선 · 게시판 · 사진 첨부」)
   · 서버: sql/1259(ds_fam_* 함수만 — 표를 직접 읽지 않음), 사진은 비공개 저장소 fam-board(방 번호/올린 분/파일).
   · 2026-12-28 부터(처리방침 12월 16일판 제2조 3-5 · 30일 전 공지). 그 전에는 시험 계정만 — 서버가 날짜로 막고, 화면은 열리는 날을 안내합니다.
   · 가족방에는 이미 연결한 가족(내 계정 「함께 쓰기」)만 초대할 수 있고, 초대받은 분이 동의하고 들어와야 글이 보입니다.
   · 사진은 올리기 전에 이 기기에서 줄이고(긴 변 1600) 위치 같은 사진 속 정보(EXIF)를 지운 뒤 올립니다.
   · 「오늘」에 카드 하나(DS_FAMHALL.card) — 누르면 가족관 화면이 열립니다. 알림의 주소 #famhall 로도 열립니다. */
(function () {
  if (window.DS_FAMHALL) return;
  var CV = 'fam-2026-12-28';
  var SVC = { all: ['전체', '#6B6359'], ledger: ['살림', '#A8432F'], baby: ['육아', '#8C4A5E'], senior: ['부모님', '#5E7A4C'], pet: ['반려동물', '#3C5A73'] };
  var FH = { open: null, rooms: null, cur: '', posts: [], f: 'all', at: 0, busy: false, urls: {}, cm: {}, draft: { body: '', svc: 'all', files: [] } };
  function sb() { var c = window.DS_FAMILY && DS_FAMILY.sb; return c && c.rpc ? c : null; }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ic(n, s) { return window.GR && GR.icon ? GR.icon(n, s || 18) : ''; }
  function toast(m) { var t = document.getElementById('toast'); if (!t) return; t.textContent = m; t.classList.add('on'); clearTimeout(t._fh); t._fh = setTimeout(function () { t.classList.remove('on'); }, 2800); }
  function ago(iso) { var d = (Date.now() - new Date(iso).getTime()) / 1000; if (d < 60) return '방금'; if (d < 3600) return Math.floor(d / 60) + '분 전'; if (d < 86400) return Math.floor(d / 3600) + '시간 전'; var x = new Date(iso); return (x.getMonth() + 1) + '월 ' + x.getDate() + '일'; }
  var ERR = { NOT_YET: '가족관은 2026년 12월 28일부터 열립니다.', NEED_CONSENT: '동의 항목을 확인해 주시길 바랍니다.', NOT_LINKED: '먼저 내 계정 「함께 쓰기」에서 가족과 연결해 주시길 바랍니다.', TOO_MANY_ROOMS: '가족관은 한 분이 3개까지 만들 수 있습니다.', TOO_MANY_MEMBERS: '한 가족관에는 20명까지 함께할 수 있습니다.', NOT_MEMBER: '이 가족관에 들어온 분만 볼 수 있습니다.', TOO_MANY_REQUESTS: '잠시 뒤 다시 해 주시길 바랍니다.', INVALID_PHOTO: '사진을 올리지 못했습니다.', EMPTY: '글이나 사진을 넣어 주시길 바랍니다.', OWNER_CANNOT_LEAVE: '가족관을 만든 분은 나갈 수 없습니다. 지우기를 이용하시길 바랍니다.' };
  function err(e) { var m = String((e && (e.message || e)) || ''); var k = Object.keys(ERR).filter(function (x) { return m.indexOf(x) >= 0; })[0]; return k ? ERR[k] : '잠시 뒤 다시 해 주시길 바랍니다.'; }
  function ini(n) { var m = /[가-힣A-Za-z0-9]/.exec(String(n || '').replace(/^\(예시\)\s*/, '')); return m ? m[0] : '가'; }
  function room() { return (FH.rooms || []).filter(function (r) { return r.id === FH.cur; })[0] || null; }

  /* ---------- 불러오기 ---------- */
  async function load(force) {
    var c = sb(); if (!c || FH.busy) return; if (!force && FH.rooms && Date.now() - FH.at < 60000) return;
    FH.busy = true;
    try {
      var r = await c.rpc('ds_fam_my_rooms'); if (r.error) throw r.error;
      FH.open = !!(r.data && r.data.open); FH.rooms = (r.data && r.data.rooms) || []; FH.at = Date.now();
      var act = FH.rooms.filter(function (x) { return x.status === 'active'; });
      if (!room() || room().status !== 'active') FH.cur = act[0] ? act[0].id : '';
      if (FH.cur) await loadPosts();
    } catch (e) { if (FH.rooms == null) { FH.rooms = []; FH.open = false; } }
    FH.busy = false; paintCard(); if (document.getElementById('fh')) paint();
  }
  async function loadPosts() {
    var c = sb(); if (!c || !FH.cur) return;
    var r = await c.rpc('ds_fam_posts', { p_room: FH.cur, p_before: null, p_svc: FH.f === 'all' ? null : FH.f });
    if (r.error) throw r.error; FH.posts = r.data || [];
    var need = []; FH.posts.forEach(function (p) { (p.photos || []).forEach(function (x) { if (!FH.urls[x]) need.push(x); }); });
    if (need.length) { try { var s = await c.storage.from('fam-board').createSignedUrls(need, 3600); (s.data || []).forEach(function (o) { if (o.signedUrl) FH.urls[o.path] = o.signedUrl; }); } catch (e) {} }
  }

  /* ---------- 「오늘」 카드 ---------- */
  function cardInner() {
    if (!sb()) return '<div class="row"><b style="font-size:15px">가족관</b></div><span class="sub">로그인 정보를 확인하는 중입니다.</span>';
    if (FH.rooms == null) { setTimeout(function () { load(); }, 0); return '<div class="row"><b style="font-size:15px">가족관</b></div><span class="sub">불러오는 중입니다</span>'; }
    var head = '<div class="row"><b style="font-size:15px">가족관</b><span class="sub">글 · 사진 · 말풍선</span></div>';
    var art = '<div class="fh-art" aria-hidden="true">' + ['ledger', 'baby', 'senior', 'pet'].map(function (k) { return '<i style="--c:' + SVC[k][1] + '">' + ic({ ledger: 'card', baby: 'baby', senior: 'heart', pet: 'paw' }[k], 16) + '</i>'; }).join('') + '<span>' + ic('note', 16) + '</span></div>';
    if (!FH.open) return head + art + '<span class="sub">2026년 12월 28일부터 연결한 가족과 살림 · 육아 · 부모님 · 반려동물 이야기를 글과 사진으로 나눌 수 있습니다.</span>';
    var inv = FH.rooms.filter(function (r) { return r.status === 'invited'; });
    var invH = inv.map(function (r) { return '<button type="button" class="fh-inv" data-fh-join="' + esc(r.id) + '"><b>' + esc(r.invited_by || '가족') + '님이 「' + esc(r.name) + '」에 초대했습니다</b><span>들어가기 ›</span></button>'; }).join('');
    var R = room();
    if (!R) return head + art + invH + '<span class="sub">가족관을 만들고 연결한 가족을 초대하면 함께 글 · 사진을 나눌 수 있습니다.</span><button type="button" class="btn" data-fh-new="1" style="background:var(--u-acc,#A8432F);color:var(--u-on,#fff);border-color:transparent">가족관 만들기</button>';
    var M = (R.members || []).filter(function (m) { return m.status === 'active'; });
    var pv = FH.posts.slice(0, 2).map(function (p) { var ph = (p.photos || [])[0]; return '<button type="button" class="fh-pv" data-fh-open="1">' + (ph && FH.urls[ph] ? '<img src="' + esc(FH.urls[ph]) + '" alt="">' : '<i style="--c:' + SVC[p.svc][1] + '">' + esc(ini(p.author)) + '</i>') + '<span><b>' + esc(p.author || '가족') + ' · ' + ago(p.at) + '</b><small>' + esc(p.body || '사진 ' + (p.photos || []).length + '장') + '</small></span>' + (p.comments ? '<em>' + ic('chat', 13) + p.comments + '</em>' : '') + '</button>'; }).join('');
    return '<div class="row"><b style="font-size:15px">가족관 · ' + esc(R.name) + '</b><span class="sub">' + M.length + '명</span></div>'
      + '<div class="fh-avs">' + M.slice(0, 6).map(function (m) { return '<i title="' + esc(m.name) + '">' + esc(ini(m.name)) + '</i>'; }).join('') + '</div>' + invH
      + (pv || '<span class="sub">아직 글이 없습니다. 오늘 있었던 일을 처음으로 남겨 보시길 바랍니다.</span>')
      + '<div class="fam-act"><button type="button" class="btn" data-fh-write="1" style="background:var(--u-acc,#A8432F);color:var(--u-on,#fff);border-color:transparent">글쓰기</button><button type="button" class="btn ghost" data-fh-open="1">가족관 열기</button></div>';
  }
  function card() { return '<div class="card fam-card fh-card" id="fam-hall" data-fold-label="가족관" data-ds-new="2026-11-27">' + cardInner() + '</div>'; }
  function paintCard() { var el = document.getElementById('fam-hall'); if (el) el.innerHTML = cardInner(); }

  /* ---------- 가족관 화면 ---------- */
  function shell() {
    var w = document.getElementById('fh'); if (w) return w;
    w = document.createElement('div'); w.id = 'fh'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', '가족관');
    document.body.appendChild(w); document.documentElement.classList.add('fh-on'); return w;
  }
  function close() { var w = document.getElementById('fh'); if (w) w.remove(); document.documentElement.classList.remove('fh-on'); if (location.hash === '#famhall') try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} paintCard(); }
  function paint() {
    var w = shell(), R = room(); FH.view = FH.view || 'feed';
    var rooms = (FH.rooms || []).filter(function (r) { return r.status === 'active'; });
    var top = '<div class="fh-top"><button type="button" class="fh-x" data-fh-close="1" aria-label="닫기">✕</button><b>' + esc(R ? R.name : '가족관') + '</b>' + (R ? '<button type="button" class="fh-x" data-fh-set="1" aria-label="가족관 설정">' + ic('gear', 18) + '</button>' : '<span></span>') + '</div>';
    var sw = rooms.length > 1 ? '<div class="fh-rooms">' + rooms.map(function (r) { return '<button type="button" data-fh-room="' + esc(r.id) + '"' + (r.id === FH.cur ? ' class="on"' : '') + '>' + esc(r.name) + '</button>'; }).join('') + '</div>' : '';
    if (!R) { w.innerHTML = '<div class="fh-in">' + top + '<div class="fh-body"><div class="card">' + cardInner() + '</div></div></div>'; return; }
    if (FH.view === 'set') return paintSet(w, top);
    var D = FH.draft;
    var comp = '<div class="fh-comp card"><textarea id="fhBody" rows="3" maxlength="2000" placeholder="가족에게 오늘 있었던 일을 남겨 보시길 바랍니다">' + esc(D.body) + '</textarea>'
      + '<div class="fh-thumbs">' + D.files.map(function (f, i) { return '<span><img src="' + esc(f.url) + '" alt=""><button type="button" data-fh-unpick="' + i + '" aria-label="사진 빼기">✕</button></span>'; }).join('') + '</div>'
      + '<div class="fh-chips">' + Object.keys(SVC).map(function (k) { return '<button type="button" data-fh-svc="' + k + '" style="--c:' + SVC[k][1] + '"' + (D.svc === k ? ' class="on"' : '') + '>' + SVC[k][0] + '</button>'; }).join('') + '</div>'
      + '<div class="fh-crow"><label class="fh-ph">' + ic('camera', 18) + '<span>사진 ' + D.files.length + '/6</span><input type="file" id="fhFile" accept="image/*" multiple hidden></label><button type="button" class="btn" data-fh-post="1" style="background:var(--u-acc,#A8432F);color:var(--u-on,#fff);border-color:transparent">올리기</button></div>'
      + '<span class="fh-note">이 가족관에 들어온 가족에게만 보입니다. 다른 분이 나온 사진은 그분의 동의를 받은 뒤 올리시길 바랍니다.</span></div>';
    var flt = '<div class="fh-chips fh-flt">' + Object.keys(SVC).map(function (k) { return '<button type="button" data-fh-f="' + k + '" style="--c:' + SVC[k][1] + '"' + (FH.f === k ? ' class="on"' : '') + '>' + SVC[k][0] + '</button>'; }).join('') + '</div>';
    var feed = FH.posts.length ? FH.posts.map(post).join('') : '<div class="card fh-empty">' + ic('note', 28) + '<b>아직 글이 없습니다</b><span class="sub">첫 글을 남기면 가족에게 알림이 갑니다.</span></div>';
    var sy = w.querySelector('.fh-body') ? w.querySelector('.fh-body').scrollTop : 0;
    w.innerHTML = '<div class="fh-in">' + top + '<div class="fh-body">' + sw + comp + flt + feed + '</div></div>';
    var b = w.querySelector('.fh-body'); if (b) b.scrollTop = sy;
  }
  function post(p) {
    var ph = p.photos || [], open = FH.cm[p.id];
    var grid = ph.length ? '<div class="fh-grid n' + Math.min(ph.length, 4) + '">' + ph.map(function (x, i) { return FH.urls[x] ? '<button type="button" data-fh-zoom="' + esc(x) + '"' + (i > 3 ? ' hidden' : '') + '><img src="' + esc(FH.urls[x]) + '" alt="" loading="lazy">' + (i === 3 && ph.length > 4 ? '<em>+' + (ph.length - 4) + '</em>' : '') + '</button>' : ''; }).join('') + '</div>' : '';
    var cm = '';
    if (open) {
      var L = open.list || [];
      cm = '<div class="fh-cm">' + (open.loading ? '<span class="sub">불러오는 중입니다</span>' : L.map(function (c) { return '<div class="fh-bub' + (c.mine ? ' me' : '') + '"><small>' + esc(c.author) + ' · ' + ago(c.at) + '</small><p>' + esc(c.body) + '</p>' + (c.can_del ? '<button type="button" data-fh-cdel="' + esc(c.id) + '" data-fh-cp="' + esc(p.id) + '">지우기</button>' : '') + '</div>'; }).join('') || '<span class="sub">첫 말풍선을 남겨 보시길 바랍니다.</span>')
        + '<form class="fh-cin" data-fh-cform="' + esc(p.id) + '"><input maxlength="500" placeholder="말풍선 남기기" aria-label="말풍선 남기기"><button type="submit">남기기</button></form></div>';
    }
    return '<article class="card fh-post" data-pid="' + esc(p.id) + '"><div class="fh-ph-h"><i class="fh-av" style="--c:' + SVC[p.svc][1] + '">' + esc(ini(p.author)) + '</i><span><b>' + esc(p.author || '가족') + '</b><small>' + ago(p.at) + (p.edited ? ' · 수정됨' : '') + '</small></span>' + (p.svc !== 'all' ? '<em style="--c:' + SVC[p.svc][1] + '">' + SVC[p.svc][0] + '</em>' : '') + '</div>'
      + (p.body ? '<p class="fh-txt">' + esc(p.body) + '</p>' : '') + grid
      + '<div class="fh-acts"><button type="button" data-fh-cm="' + esc(p.id) + '"' + (open ? ' class="on"' : '') + '>' + ic('chat', 16) + '말풍선 ' + (p.comments || 0) + '</button>' + (p.mine ? '<button type="button" data-fh-edit="' + esc(p.id) + '">수정</button>' : '') + (p.can_del ? '<button type="button" data-fh-pdel="' + esc(p.id) + '">지우기</button>' : '') + '</div>' + cm + '</article>';
  }
  async function paintSet(w, top) {
    var R = room(), M = R.members || [];
    var L = []; try { var c = sb(); var r = await c.rpc('ds_link_list'); L = (r.data || []).filter(function (x) { return x.status === 'accepted' && !M.some(function (m) { return m.id === x.other_id; }); }); } catch (e) {}
    w.innerHTML = '<div class="fh-in">' + top.replace('data-fh-set="1"', 'data-fh-back="1"') + '<div class="fh-body">'
      + '<div class="card"><b style="font-size:15px">함께하는 가족</b>' + M.map(function (m) { return '<div class="fh-mem"><i>' + esc(ini(m.name)) + '</i><span><b>' + esc(m.name || '가족') + (m.me ? ' (나)' : '') + '</b><small>' + (m.role === 'owner' ? '만든 분' : m.status === 'invited' ? '초대함 · 동의 기다림' : '함께하는 중') + '</small></span>' + (R.owner && !m.me ? '<button type="button" data-fh-kick="' + esc(m.id) + '">내보내기</button>' : '') + '</div>'; }).join('') + '</div>'
      + (R.owner ? '<div class="card"><b style="font-size:15px">가족 초대</b><span class="sub">내 계정 「함께 쓰기」에서 연결한 가족만 초대할 수 있습니다. 초대받은 분이 동의하고 들어와야 글이 보입니다.</span>'
        + (L.length ? L.map(function (x) { return '<div class="fh-mem"><i>' + esc(ini(x.name)) + '</i><span><b>' + esc(x.name || '연결한 가족') + '</b></span><button type="button" class="on" data-fh-invite="' + esc(x.other_id) + '">초대</button></div>'; }).join('') : '<span class="sub">초대할 수 있는 연결된 가족이 없습니다.</span>')
        + '<button type="button" class="btn ghost" data-fam-inv="1">새 가족 연결하기(초대 링크)</button></div>'
        + '<div class="card"><b style="font-size:15px">가족관 이름</b><div class="fh-crow"><input id="fhName" maxlength="30" value="' + esc(R.name) + '"><button type="button" class="btn ghost" data-fh-rename="1">바꾸기</button></div></div>' : '')
      + '<div class="card"><b style="font-size:15px">' + (R.owner ? '가족관 지우기' : '가족관 나가기') + '</b><span class="sub">' + (R.owner ? '글 · 말풍선 · 사진이 모두 지워지며 되돌릴 수 없습니다.' : '나가면 이 가족관의 글이 보이지 않습니다. 내가 쓴 글은 남습니다.') + '</span><button type="button" class="bb-del fh-danger" data-fh-' + (R.owner ? 'rdel' : 'leave') + '="1">' + (R.owner ? '가족관 지우기' : '나가기') + '</button></div>'
      + '<p class="fh-note">가족관의 글 · 사진은 들어온 가족에게만 보이며, 운영자도 열어 보지 않습니다. 광고 · 분석 · AI 학습에 쓰지 않습니다.</p></div></div>';
  }
  /* 동의(만들기 · 들어가기) */
  function consent(kind, rid) {
    var w = shell();
    w.innerHTML = '<div class="fh-in"><div class="fh-top"><button type="button" class="fh-x" data-fh-close="1" aria-label="닫기">✕</button><b>' + (kind === 'new' ? '가족관 만들기' : '가족관 들어가기') + '</b><span></span></div><div class="fh-body"><div class="card">'
      + (kind === 'new' ? '<label class="fh-lbl">가족관 이름<input id="fhNew" maxlength="30" placeholder="(예시) 우리 집"></label>' : '')
      + '<b style="font-size:15px">확인해 주시길 바랍니다</b>'
      + '<label class="fh-ck"><input type="checkbox" data-fh-c="1"> (필수) 가족관에 남기는 글 · 말풍선 · 사진은 가록 서버에 저장되며, 이 가족관에 들어온 가족에게만 보입니다. 글을 지우거나 가족관을 나가고 탈퇴할 때까지 보관합니다.</label>'
      + '<label class="fh-ck"><input type="checkbox" data-fh-c="1"> (필수) 다른 분(아이 · 부모님 포함)이 나온 사진이나 그분의 건강 이야기는 그분(아이는 보호자)의 동의를 받은 경우에만 올리겠습니다.</label>'
      + '<span class="fh-note">자세한 내용은 <a href="/policies/upcoming/privacy-2026-12-16.html#s3-5">개인정보 처리방침 3-5</a>에 있습니다. 동의하지 않아도 가록의 다른 기능은 그대로 쓰실 수 있습니다.</span>'
      + '<button type="button" class="btn" data-fh-ok="' + kind + '" data-fh-rid="' + esc(rid || '') + '" style="background:var(--u-acc,#A8432F);color:var(--u-on,#fff);border-color:transparent">' + (kind === 'new' ? '동의하고 만들기' : '동의하고 들어가기') + '</button></div></div></div>';
  }
  /* 사진 줄이기(긴 변 1600 · JPEG) — 위치 같은 사진 속 정보는 캔버스로 다시 그리며 빠짐 */
  function shrink(file) {
    return new Promise(function (ok, no) {
      var u = URL.createObjectURL(file), im = new Image();
      im.onload = function () { var k = Math.min(1, 1600 / Math.max(im.width, im.height)), cv = document.createElement('canvas'); cv.width = Math.round(im.width * k); cv.height = Math.round(im.height * k); cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); URL.revokeObjectURL(u); cv.toBlob(function (b) { b ? ok(b) : no(Error('blob')); }, 'image/jpeg', 0.85); };
      im.onerror = function () { URL.revokeObjectURL(u); no(Error('img')); }; im.src = u;
    });
  }
  function uid() { try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (/^sb-.*-auth-token$/.test(k)) { var v = JSON.parse(localStorage.getItem(k) || 'null'), u = v && (v.user || (v.currentSession && v.currentSession.user)); if (u && u.id) return u.id; } } } catch (e) {} return ''; }
  async function doPost(btn) {
    var c = sb(), D = FH.draft, ta = document.getElementById('fhBody'); D.body = ta ? ta.value : D.body;
    if (!D.body.trim() && !D.files.length) return toast('글이나 사진을 넣어 주시길 바랍니다.');
    btn.disabled = true; btn.textContent = '올리는 중';
    var me = uid(), paths = [];
    try {
      for (var i = 0; i < D.files.length; i++) {
        var blob = await shrink(D.files[i].file), path = FH.cur + '/' + me + '/' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7) + '.jpg';
        var up = await c.storage.from('fam-board').upload(path, blob, { contentType: 'image/jpeg', upsert: false }); if (up.error) throw up.error; paths.push(path);
      }
      var r = await c.rpc('ds_fam_post_add', { p_room: FH.cur, p_svc: D.svc, p_body: D.body, p_photos: paths }); if (r.error) throw r.error;
      D.files.forEach(function (f) { try { URL.revokeObjectURL(f.url); } catch (e) {} }); FH.draft = { body: '', svc: D.svc, files: [] };
      await loadPosts(); paint(); paintCard(); toast('올렸습니다. 가족에게 알림이 갑니다');
    } catch (e) {
      if (paths.length) try { await c.storage.from('fam-board').remove(paths); } catch (e2) {}
      btn.disabled = false; btn.textContent = '올리기'; toast(err(e));
    }
  }
  async function act(fn, args, done) { var c = sb(); try { var r = await c.rpc(fn, args); if (r.error) throw r.error; if (done) await done(r.data); } catch (e) { toast(err(e)); } }

  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-fh-open],[data-fh-write],[data-fh-new],[data-fh-join],[data-fh-close],[data-fh-set],[data-fh-back],[data-fh-room],[data-fh-svc],[data-fh-f],[data-fh-post],[data-fh-unpick],[data-fh-cm],[data-fh-pdel],[data-fh-cdel],[data-fh-edit],[data-fh-zoom],[data-fh-ok],[data-fh-invite],[data-fh-kick],[data-fh-rename],[data-fh-leave],[data-fh-rdel]');
    if (!t) return; var g = function (a) { return t.getAttribute(a); };
    if (t.hasAttribute('data-fh-open') || t.hasAttribute('data-fh-write')) { e.preventDefault(); FH.view = 'feed'; paint(); load(true); if (t.hasAttribute('data-fh-write')) setTimeout(function () { var x = document.getElementById('fhBody'); if (x) x.focus(); }, 60); return; }
    if (t.hasAttribute('data-fh-new')) return consent('new');
    if (g('data-fh-join')) return consent('join', g('data-fh-join'));
    if (t.hasAttribute('data-fh-close')) return close();
    if (t.hasAttribute('data-fh-set')) { FH.view = 'set'; return paint(); }
    if (t.hasAttribute('data-fh-back')) { FH.view = 'feed'; return paint(); }
    if (g('data-fh-room')) { FH.cur = g('data-fh-room'); FH.posts = []; FH.cm = {}; paint(); loadPosts().then(paint, paint); return; }
    if (g('data-fh-svc')) { FH.draft.body = (document.getElementById('fhBody') || {}).value || FH.draft.body; FH.draft.svc = g('data-fh-svc'); return paint(); }
    if (g('data-fh-f')) { FH.f = g('data-fh-f'); FH.draft.body = (document.getElementById('fhBody') || {}).value || FH.draft.body; loadPosts().then(paint, paint); return; }
    if (t.hasAttribute('data-fh-post')) return doPost(t);
    if (g('data-fh-unpick') != null) { var i = +g('data-fh-unpick'), f = FH.draft.files.splice(i, 1)[0]; try { URL.revokeObjectURL(f.url); } catch (e2) {} FH.draft.body = (document.getElementById('fhBody') || {}).value || FH.draft.body; return paint(); }
    if (g('data-fh-cm')) { var pid = g('data-fh-cm'); if (FH.cm[pid]) { delete FH.cm[pid]; return paint(); } FH.cm[pid] = { loading: true }; paint(); act('ds_fam_comments', { p_post: pid }, function (d) { FH.cm[pid] = { list: d || [] }; paint(); }); return; }
    if (g('data-fh-pdel')) { if (!t._sure) { t._sure = 1; t.textContent = '한 번 더 누르면 지웁니다'; return; } var pd = g('data-fh-pdel'); act('ds_fam_post_del', { p_post: pd }, async function (ph) { if (ph && ph.length) try { await sb().storage.from('fam-board').remove(ph); } catch (e3) {} await loadPosts(); paint(); paintCard(); toast('지웠습니다'); }); return; }
    if (g('data-fh-cdel')) { var cp = g('data-fh-cp'); act('ds_fam_comment_del', { p_comment: g('data-fh-cdel') }, function () { return act('ds_fam_comments', { p_post: cp }, async function (d) { FH.cm[cp] = { list: d || [] }; await loadPosts(); paint(); }); }); return; }
    if (g('data-fh-edit')) { var pe = g('data-fh-edit'), P = FH.posts.filter(function (x) { return x.id === pe; })[0]; var art = t.closest('.fh-post'), tx = art && art.querySelector('.fh-txt');
      if (!art.querySelector('.fh-ed')) { (tx || art.querySelector('.fh-acts')).insertAdjacentHTML(tx ? 'afterend' : 'beforebegin', '<form class="fh-cin fh-ed" data-fh-eform="' + esc(pe) + '"><textarea maxlength="2000" rows="3">' + esc(P ? P.body : '') + '</textarea><button type="submit">저장</button></form>'); if (tx) tx.hidden = true; } return; }
    if (g('data-fh-zoom')) { var u = FH.urls[g('data-fh-zoom')]; if (!u) return; var z = document.createElement('div'); z.className = 'fh-zoom'; z.innerHTML = '<img src="' + esc(u) + '" alt=""><button type="button" aria-label="닫기">✕</button>'; z.onclick = function () { z.remove(); }; document.body.appendChild(z); return; }
    if (g('data-fh-ok')) { var all = [].every.call(document.querySelectorAll('#fh [data-fh-c]'), function (x) { return x.checked; }); if (!all) return toast('필수 항목에 모두 동의해 주시길 바랍니다.');
      if (g('data-fh-ok') === 'new') { var nm = ((document.getElementById('fhNew') || {}).value || '').trim(); if (!nm) return toast('가족관 이름을 넣어 주시길 바랍니다.'); act('ds_fam_room_create', { p_name: nm, p_consent: CV }, async function (id) { FH.cur = id; FH.view = 'set'; await load(true); paint(); toast('가족관을 만들었습니다. 가족을 초대해 보시길 바랍니다'); }); }
      else { var rid = g('data-fh-rid'); act('ds_fam_join', { p_room: rid, p_consent: CV }, async function () { FH.cur = rid; FH.view = 'feed'; await load(true); paint(); toast('가족관에 들어왔습니다'); }); }
      return; }
    if (g('data-fh-invite')) { t.disabled = true; act('ds_fam_invite', { p_room: FH.cur, p_user: g('data-fh-invite') }, async function () { await load(true); paint(); toast('초대했습니다. 그분이 동의하면 함께 보입니다'); }); return; }
    if (g('data-fh-kick')) { if (!t._sure) { t._sure = 1; t.textContent = '한 번 더'; return; } act('ds_fam_leave', { p_room: FH.cur, p_user: g('data-fh-kick') }, async function () { await load(true); paint(); }); return; }
    if (t.hasAttribute('data-fh-rename')) { act('ds_fam_room_rename', { p_room: FH.cur, p_name: (document.getElementById('fhName') || {}).value || '' }, async function () { await load(true); paint(); toast('바꿨습니다'); }); return; }
    if (t.hasAttribute('data-fh-leave')) { if (!t._sure) { t._sure = 1; t.textContent = '한 번 더 누르면 나갑니다'; return; } act('ds_fam_leave', { p_room: FH.cur, p_user: null }, async function () { FH.cur = ''; FH.view = 'feed'; await load(true); close(); toast('가족관에서 나왔습니다'); }); return; }
    if (t.hasAttribute('data-fh-rdel')) { if (!t._sure) { t._sure = 1; t.textContent = '한 번 더 누르면 모두 지웁니다'; return; }
      var rd = FH.cur; act('ds_fam_room_photos', { p_room: rd }, async function (ph) { if (ph && ph.length) { for (var k = 0; k < ph.length; k += 100) try { await sb().storage.from('fam-board').remove(ph.slice(k, k + 100)); } catch (e4) {} }
        await act('ds_fam_room_delete', { p_room: rd }, async function () { FH.cur = ''; FH.view = 'feed'; await load(true); close(); toast('가족관을 지웠습니다'); }); }); return; }
  });
  document.addEventListener('submit', function (e) {
    var f = e.target; if (!f || !f.closest || !f.closest('#fh')) return; e.preventDefault();
    var pid = f.getAttribute('data-fh-cform'), ep = f.getAttribute('data-fh-eform');
    if (pid) { var inp = f.querySelector('input'), v = (inp.value || '').trim(); if (!v) return; inp.disabled = true;
      act('ds_fam_comment_add', { p_post: pid, p_body: v }, function () { return act('ds_fam_comments', { p_post: pid }, async function (d) { FH.cm[pid] = { list: d || [] }; await loadPosts(); paint(); }); }).then(function () { inp.disabled = false; }); }
    if (ep) { var ta = f.querySelector('textarea'); act('ds_fam_post_edit', { p_post: ep, p_body: ta.value }, async function () { await loadPosts(); paint(); toast('수정했습니다'); }); }
  });
  document.addEventListener('change', function (e) {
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
    '#fh .fh-grid{display:grid;gap:4px;border-radius:14px;overflow:hidden}#fh .fh-grid.n1{grid-template-columns:1fr}#fh .fh-grid.n2,#fh .fh-grid.n4{grid-template-columns:1fr 1fr}#fh .fh-grid.n3{grid-template-columns:1fr 1fr 1fr}#fh .fh-grid button{all:unset;position:relative;cursor:zoom-in;aspect-ratio:1}#fh .fh-grid.n1 button{aspect-ratio:4/3}#fh .fh-grid img{width:100%;height:100%;object-fit:cover;display:block}#fh .fh-grid em{position:absolute;inset:0;display:grid;place-items:center;background:rgba(0,0,0,.45);color:#fff;font-style:normal;font-weight:800;font-size:20px}',
    '#fh .fh-acts{display:flex;gap:6px;border-top:1px solid var(--u-hair);padding-top:8px}#fh .fh-acts button{display:inline-flex;align-items:center;gap:5px;min-height:36px;padding:0 10px;border-radius:10px;border:0;background:transparent;font:inherit;font-size:13px;font-weight:700;color:var(--u-ink2);cursor:pointer}#fh .fh-acts button.on{background:var(--u-soft,#F0E2DB);color:var(--u-acc)}#fh .fh-acts button:first-child{margin-right:auto}',
    '#fh .fh-cm{display:flex;flex-direction:column;gap:8px}#fh .fh-bub{max-width:82%;align-self:flex-start;display:flex;flex-direction:column;gap:2px;padding:8px 12px;border-radius:4px 16px 16px 16px;background:var(--u-bg,#F3EEE3)}#fh .fh-bub.me{align-self:flex-end;border-radius:16px 4px 16px 16px;background:var(--u-soft,#F0E2DB)}#fh .fh-bub small{font-size:11.5px;color:var(--u-mid)}#fh .fh-bub p{margin:0;font-size:14px;line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere}#fh .fh-bub button{align-self:flex-end;border:0;background:transparent;font-size:11.5px;color:var(--u-mid);cursor:pointer;padding:0}',
    '#fh .fh-cin{display:flex;gap:6px}#fh .fh-cin button{flex:none;min-height:42px;padding:0 14px;border-radius:12px;border:0;background:var(--u-ink);color:var(--u-surf);font:inherit;font-weight:800;cursor:pointer}',
    '#fh .fh-rooms{display:flex;gap:6px;overflow-x:auto}#fh .fh-rooms button{flex:none;min-height:36px;padding:0 14px;border-radius:999px;border:1px solid var(--u-hair2);background:var(--u-surf);font:inherit;font-weight:700;cursor:pointer}#fh .fh-rooms button.on{background:var(--u-ink);color:var(--u-surf)}',
    '#fh .fh-empty{align-items:center;text-align:center;padding:28px 14px}#fh .fh-empty svg{stroke:var(--u-acc)}',
    '#fh .fh-mem{display:flex;align-items:center;gap:10px;padding:6px 0}#fh .fh-mem i{margin:0}#fh .fh-mem span{flex:1;display:flex;flex-direction:column}#fh .fh-mem small{font-size:12px;color:var(--u-mid)}#fh .fh-mem button{min-height:34px;padding:0 12px;border-radius:10px;border:1px solid var(--u-hair2);background:transparent;font:inherit;font-size:13px;font-weight:700;cursor:pointer;color:var(--u-ink)}#fh .fh-mem button.on{background:var(--u-acc);color:var(--u-on,#fff);border-color:transparent}',
    '#fh .fh-ck{display:flex;gap:10px;align-items:flex-start;font-size:14px;line-height:1.55}#fh .fh-ck input{flex:none;width:20px;height:20px;margin-top:2px;accent-color:var(--u-acc)}#fh .fh-lbl{display:flex;flex-direction:column;gap:6px;font-size:14px;font-weight:700}#fh .fh-danger{width:100%}',
    '.fh-zoom{position:fixed;inset:0;z-index:2147482500;background:rgba(0,0,0,.88);display:grid;place-items:center}.fh-zoom img{max-width:100%;max-height:100%}.fh-zoom button{position:absolute;top:calc(12px + env(safe-area-inset-top));right:12px;width:44px;height:44px;border-radius:50%;border:0;background:rgba(255,255,255,.2);color:#fff;font-size:16px}'
  ].join('');
  (document.head || document.documentElement).appendChild(st);
  window.DS_FAMHALL = { card: card, load: load, open: function () { FH.view = 'feed'; paint(); load(true); } };
})();
