/* Pet · 산책 파티 (파티 만들기 · 가입/추가 자리 요청 · 파티 게시판 · 산책 기록 공유)
   - 서버 함수는 sql/993-walk-parties.sql (선택 실행, 선행: sql/992). 실행 전에는 "곧 열립니다" 안내만 보입니다.
   - 파티에서 보이는 정보는 파티 프로필의 별명·반려동물 이름뿐(보호자 이름·이메일·위치 없음). */
(function () {
  var st = { tab: 'my', my: [], found: null, q: '', profile: null, loaded: false, off: false, cur: null, detail: null, busy: false, timer: null, shareId: '' };
  var ERR = {
    need_profile: '먼저 「내 프로필」에서 파티 프로필을 만들어 주시길 바랍니다.', party_full: '정원이 가득 찼습니다. 파티장에게 정원을 늘려 달라고 요청해 보시길 바랍니다.', too_many_pets: '반려동물은 최대 6마리까지 참여할 수 있습니다.', bad_photo: '사진을 확인해 주세요(최대 2장).', bad_title: '파티 이름은 2~30자로 입력해 주시길 바랍니다.',
    too_many_parties: '파티장은 파티를 최대 5개까지 열 수 있습니다.', not_found: '찾을 수 없는 파티입니다.',
    already_member: '이미 가입한 파티입니다.', already_requested: '이미 요청했습니다. 파티장이 수락할 때까지 기다려 주시길 바랍니다.',
    too_many: '기다리는 요청이 너무 많습니다.', not_leader: '파티장만 할 수 있습니다.', capacity_low: '지금 인원보다 정원을 줄일 수 없습니다.',
    capacity_max: '정원은 최대 60명까지입니다.', not_member: '파티원만 볼 수 있습니다.', bad_body: '내용을 확인해 주시길 바랍니다.',
    not_author: '내가 올린 글만 수정할 수 있습니다.',
    rate_limited: '잠시 후 다시 올려 주세요(짧은 시간에 너무 많이 올렸습니다).',
    policy_violation: '커뮤니티 정책에 맞지 않는 표현(욕설·비방·위협)이 들어 있습니다. 표현을 바꿔 다시 시도해 주시길 바랍니다.',
    restricted: '커뮤니티 이용이 제한된 상태라 지금은 글을 올릴 수 없습니다. 안내 문구에서 이유와 이의 제기 방법을 확인해 주시길 바랍니다.',
    already_appealed: '이미 이의 제기를 접수했습니다.', appeal_expired: '이의 제기 가능 기간(14일)이 지났습니다.'
  };
  function msg(e) {
    var m = (e && e.message) || '';
    if (/Could not find the function|PGRST202|does not exist|schema cache/i.test(m)) return st.off ? '산책 파티는 곧 열립니다.' : '이 기능은 서버 설정(SQL 994·996)을 적용한 뒤에 쓸 수 있습니다.';
    for (var k in ERR) if (m.indexOf(k) >= 0) return ERR[k];
    return '처리하지 못했습니다. 잠시 후 다시 시도해 주시길 바랍니다.';
  }
  function rpc(fn, body) { return Auth.rest('/rest/v1/rpc/' + fn, { method: 'POST', body: JSON.stringify(body || {}) }); }
  function signed() { return !!(window.Auth && Auth.session); }
  function sp(s) { return s === 'cat' ? '고양이' : s === 'other' ? '기타' : '강아지'; }
  function tag(t, c) { return '<span class="tag ' + (c || 'n') + '" style="margin-left:4px;font-size:10px">' + t + '</span>'; }
  function when(iso) {
    var d = new Date(iso), n = new Date();
    var hm = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
    return d.toDateString() === n.toDateString() ? '오늘 ' + hm : (d.getMonth() + 1) + '/' + d.getDate() + ' ' + hm;
  }
  function root() { return document.getElementById('partyRoot'); }

  function load() {
    if (!signed()) { st.loaded = true; return Promise.resolve(); }
    return Promise.all([rpc('walk_profile_get'), rpc('walk_party_my'), rpc('community_my_status').catch(function () { return []; })]).then(function (r) {
      st.profile = r[0] || null; st.my = r[1] || []; st.sanc = r[2] || []; st.loaded = true; st.off = false;
    }).catch(function (e) { if (/Could not find the function|PGRST202|does not exist|schema cache/i.test((e && e.message) || '')) st.off = true; st.loaded = true; });
  }

  /* ---------------- 화면 ---------------- */
  function partyCard(p, btns) {
    return '<div class="act-row" style="padding:12px 16px;align-items:center"><div style="flex:1;min-width:0">' +
      '<div style="font-weight:600;font-size:14px">' + esc(p.title) + (p.visibility === 'private' ? tag('비공개') : '') + (p.role === 'leader' ? tag('파티장', 'g') : '') + (p.closed ? tag('모집 종료') : '') + (p.pending ? tag('요청 ' + p.pending, 'r') : '') + '</div>' +
      '<div class="tiny muted" style="margin-top:3px">' + (p.descr ? esc(p.descr) + ' · ' : '') + '<b>' + p.count + '/' + p.capacity + '자리</b>' + (p.leader ? ' · 파티장 @' + esc(p.leader) : '') + '</div></div>' + (btns || '') + '</div>';
  }
  function body() {
    if (!signed()) return '<div class="card"><div class="empty"><p>산책 파티는 로그인 후에 쓸 수 있습니다.</p></div></div>';
    if (!st.loaded) return '<div class="card"><div class="empty"><p>불러오는 중…</p></div></div>';
    if (st.off) return '<div class="card"><div class="empty"><p>산책 파티는 곧 열립니다.</p></div></div>';
    var h = sancBanner();
    if (!st.profile) {
      h += '<div class="alert" style="margin-bottom:14px"><span class="ai">i</span><div>파티를 만들거나 가입하려면 먼저 <b>파티 프로필</b>(별명·반려동물 이름)이 필요합니다. 보호자 이름·이메일·위치는 공개되지 않습니다. <button class="linkbtn" data-wf="open">프로필 만들기</button></div></div>';
    }
    h += '<div class="tabs" style="margin-bottom:12px"><button class="' + (st.tab === 'my' ? 'on' : '') + '" data-wp="tab" data-v="my">내 파티 <span class="c">' + st.my.length + '</span></button>' +
      '<button class="' + (st.tab === 'find' ? 'on' : '') + '" data-wp="tab" data-v="find">파티 찾기</button>' +
      '<button class="' + (st.tab === 'code' ? 'on' : '') + '" data-wp="tab" data-v="code">초대 코드</button></div>';
    if (st.tab === 'my') {
      h += '<div class="row" style="justify-content:flex-end;margin-bottom:10px"><button class="btn btn-primary btn-sm" data-wp="new">＋ 파티 만들기</button></div><div class="card">' +
        (st.my.length ? st.my.map(function (p) { return '<div data-wp="open" data-id="' + p.id + '" style="cursor:pointer">' + partyCard(p, '<span class="tiny" style="color:var(--ink-3)">열기 ›</span>') + '</div>'; }).join('')
          : '<div class="empty"><p>아직 가입한 파티가 없습니다.<br>파티를 만들거나 「파티 찾기」에서 가입을 요청해 보시길 바랍니다.</p></div>') + '</div>';
    } else if (st.tab === 'find') {
      h += '<div class="row" style="gap:8px"><input class="input" id="wpQ" style="flex:1" placeholder="파티 이름·소개 검색 (비우면 최신순)" value="' + esc(st.q) + '"><button class="btn btn-line btn-sm" data-wp="search">검색</button></div>' +
        '<div class="card" style="margin-top:10px">' + (st.found === null ? '<div class="empty"><p>검색을 눌러 공개 파티를 찾아보시길 바랍니다.</p></div>' : st.found.length ? st.found.map(function (p) {
          var full = p.count >= p.capacity;
          var b = p.state === 'member' ? '<span class="tag g">가입함</span>' : p.state === 'requested' ? '<span class="tag n">요청함</span>'
            : '<button class="btn ' + (full ? 'btn-line' : 'btn-primary') + ' btn-sm" data-wp="req" data-id="' + p.id + '">' + (full ? '추가 자리 요청' : '가입 요청') + '</button>';
          return partyCard(p, b);
        }).join('') : '<div class="empty"><p>공개 파티가 없습니다. 직접 만들어 보시길 바랍니다.</p></div>') + '</div>';
    } else {
      h += '<div class="card card-pad"><div class="field"><label>초대 코드 (비공개 파티)</label><input class="input" id="wpCode" maxlength="6" placeholder="예: A1B2C3" style="text-transform:uppercase;font-family:var(--mono)"></div>' +
        '<div class="field" style="margin-top:10px"><label>파티장에게 한마디 (선택)</label><input class="input" id="wpMsg" maxlength="100" placeholder="예: 초코(소형견)와 함께 가고 싶습니다"></div>' +
        '<div class="row" style="margin-top:12px"><button class="btn btn-primary" data-wp="code-req">가입 요청</button></div>' +
        '<div class="tiny muted" style="margin-top:10px">비공개 파티는 목록에 나오지 않고, 초대 코드를 아는 사람만 요청할 수 있습니다. 파티장이 수락해야 가입됩니다.</div></div>';
    }
    return h;
  }
  function view() {
    setTimeout(function () { var r = root(); if (r) { r.innerHTML = body(); } load().then(function () { var r2 = root(); if (r2) r2.innerHTML = body(); }); }, 0);
    return '<div class="page-head"><div><div class="eyebrow">Walk party</div><h1>같이 걷는 산책 파티</h1>' +
      '<p class="ph-sub">몇 명이 모여 같이 산책하고, 파티 게시판과 산책 기록을 함께 관리합니다. 파티장이 가입을 수락하고 인원을 조정합니다.</p></div>' +
      '<div class="ph-right"><button class="btn btn-line" data-wf="open">내 프로필</button></div></div><div id="partyRoot"></div>';
  }
  function redraw() { var r = root(); if (r) r.innerHTML = body(); }
  function reload() { return load().then(redraw); }
  function act(fn, args, ok, after) {
    if (st.busy) return; st.busy = true;
    rpc(fn, args).then(function (r) { st.busy = false; if (ok) toast(ok); return after ? after(r) : reload(); })
      .catch(function (e) { st.busy = false; toast(msg(e), 'err'); });
  }

  /* ---------------- 파티 만들기 / 설정 ---------------- */
  function formModal(p) {
    var cap = p ? p.capacity : 4;
    openModal('<div class="m-head"><div><h3>' + (p ? '파티 설정' : '새 산책 파티') + '</h3><div class="s">이름·정원·공개 여부는 언제든 바꿀 수 있습니다</div></div><button class="icon-btn x" data-act="close-modal">✕</button></div><div class="m-body">' +
      '<div class="field"><label>파티 이름</label><input class="input" id="wpTitle" maxlength="30" placeholder="예: 천변 저녁 7시 산책" value="' + esc(p ? p.title : '') + '"></div>' +
      '<div class="field" style="margin-top:10px"><label>소개 (선택, 200자)</label><textarea class="input" id="wpDescr" rows="3" maxlength="200" style="height:auto;font-family:inherit;line-height:1.5;padding:10px" placeholder="예: 소형견 위주, 평일 저녁 천변 코스. 순한 아이들 환영">' + esc(p ? p.descr || '' : '') + '</textarea></div>' +
      '<div class="grid2" style="margin-top:10px"><div class="field"><label>정원 (반려동물 수 기준 자리)</label><select class="input" id="wpCap">' + [2, 3, 4, 5, 6, 8, 10, 15, 20, 30, 60].map(function (n) { return '<option value="' + n + '"' + (n === cap ? ' selected' : '') + '>' + n + '명</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label>공개 설정</label><select class="input" id="wpVis"><option value="public"' + (!p || p.visibility === 'public' ? ' selected' : '') + '>공개 (목록에 보임)</option><option value="private"' + (p && p.visibility === 'private' ? ' selected' : '') + '>비공개 (초대 코드로만)</option></select></div></div>' +
      (!p && window.WalkMulti ? window.WalkMulti.petsHtml(null, 'wpc').replace('함께 산책한 반려동물', '파티에 참여시킬 내 반려동물').replace('체크한 아이 모두의 산책 기록에 남습니다', '체크한 마리 수만큼 정원 자리를 차지합니다') : '') +
      (p ? '<label class="tiny" style="display:flex;gap:8px;align-items:center;margin-top:10px"><input type="checkbox" id="wpClosed"' + (p.closed ? ' checked' : '') + '> 모집 종료(새 가입 요청을 받지 않음)</label>' : '') +
      '</div><div class="m-foot"><button class="btn btn-line" data-act="close-modal">취소</button><button class="btn btn-primary" data-wp="' + (p ? 'save-set' : 'save-new') + '" data-id="' + (p ? p.id : '') + '">' + (p ? '저장' : '파티 만들기') + '</button></div>');
  }

  /* ---------------- 내 반려동물 참여 · 사진 · 산책하기 ---------------- */
  function myPetList(name) {
    var ids = window.WalkMulti ? WalkMulti.selected(name) : [S.activePetId];
    return (S.pets || []).filter(function (x) { return ids.indexOf(x.id) >= 0; }).map(function (x) { return { name: x.name || '이름 없음', species: x.species || 'dog' }; });
  }
  function meMember() { return ((st.detail && st.detail.members) || []).filter(function (m) { return m.me; })[0] || null; }
  function myPartyPetIds() {
    var me = meMember(), names = me && me.pets && me.pets.length ? me.pets.map(function (x) { return x.name; }) : null;
    var ps = S.pets || [];
    var ids = names ? ps.filter(function (x) { return names.indexOf(x.name || '이름 없음') >= 0; }).map(function (x) { return x.id; }) : [];
    return ids.length ? ids : [S.activePetId];
  }
  function petsModal() {
    var d = st.detail; if (!d) return;
    var html = window.WalkMulti ? WalkMulti.petsHtml(myPartyPetIds(), 'wpm').replace('함께 산책한 반려동물', '이 파티에 참여시킬 내 반려동물').replace('체크한 아이 모두의 산책 기록에 남습니다', '체크한 마리 수만큼 정원 자리를 차지합니다') : '';
    if (!html) html = '<p class="tiny muted">등록한 반려동물이 1마리라 이 아이가 참여합니다. 반려동물을 더 추가하면 여기서 함께 고를 수 있습니다.</p>';
    openModal('<div class="m-head"><div><h3>내 반려동물 참여</h3><div class="s">' + (d.seats != null ? d.seats : d.members.length) + '/' + d.capacity + '자리 사용 중</div></div><button class="icon-btn x" data-wp="back">✕</button></div><div class="m-body">' + html + '</div>' +
      '<div class="m-foot"><button class="btn btn-line" data-wp="back">취소</button><button class="btn btn-primary" data-wp="pets-save">저장</button></div>');
  }
  var phCache = {};
  function loadPhotos() {
    document.querySelectorAll('[data-wpph]').forEach(function (box) {
      if (box.dataset.done) return; box.dataset.done = '1';
      var id = box.dataset.wpph, n = Number(box.dataset.n) || 0;
      for (var i = 0; i < n; i++) (function (i) {
        var img = document.createElement('img'); img.alt = '첨부 사진'; img.setAttribute('data-wm', 'view'); box.appendChild(img);
        var k = id + ':' + i;
        if (phCache[k]) { img.src = phCache[k]; img.setAttribute('data-src', phCache[k]); return; }
        rpc('walk_party_photo', { _post_id: Number(id), _i: i }).then(function (d) { if (d) { phCache[k] = d; img.src = d; img.setAttribute('data-src', d); } }).catch(function () {});
      })(i);
    });
  }
  function startPartyWalk() {
    var d = st.detail; if (!d) return;
    window.__partyWalk = { id: d.id, title: d.title, petIds: myPartyPetIds() };
    closeParty();
    var b = document.createElement('button'); b.setAttribute('data-act', 'walk-start'); b.style.display = 'none'; document.body.appendChild(b); b.click(); setTimeout(function () { b.remove(); }, 50);
  }
  function adoptModal(postId) {
    var po = ((st.detail && st.detail.posts) || []).filter(function (x) { return String(x.id) === String(postId); })[0]; if (!po || !po.data) return;
    var names = po.data.pets || [], ids = (S.pets || []).filter(function (x) { return names.indexOf(x.name) >= 0; }).map(function (x) { return x.id; });
    var html = window.WalkMulti ? WalkMulti.petsHtml(ids.length ? ids : [S.activePetId], 'wpa') : '';
    var d = po.data;
    openModal('<div class="m-head"><div><h3>내 반려동물 기록에 담기</h3><div class="s">' + esc(d.date || '') + ' · ' + (d.km || 0) + 'km · ' + (d.min || 0) + '분 ' + esc(d.place || '') + '</div></div><button class="icon-btn x" data-wp="back">✕</button></div><div class="m-body">' +
      (html || '<p class="tiny muted">이 산책이 ' + esc(S.pet && S.pet.name ? petI(S.pet.name) : '내 아이') + '의 산책 기록에 담깁니다.</p>') + '<p class="tiny muted" style="margin-top:10px">선택한 아이들의 산책 기록에 같은 내용이 추가됩니다. 이미 담은 기록은 또 담기지 않습니다.</p></div>' +
      '<div class="m-foot"><button class="btn btn-line" data-wp="back">취소</button><button class="btn btn-primary" data-wp="adopt-save" data-id="' + po.id + '">담기</button></div>');
  }
  function adoptSave(postId) {
    var po = ((st.detail && st.detail.posts) || []).filter(function (x) { return String(x.id) === String(postId); })[0]; if (!po) return;
    var d = po.data || {}, ids = window.WalkMulti ? WalkMulti.selected('wpa') : [S.activePetId], add = [];
    ids.forEach(function (id) {
      var list = id === S.activePetId ? (S.walks || []) : ((S.store[id] || {}).walks || []);
      if (!list.some(function (w) { return w.pp === po.id; })) add.push(id);
    });
    if (!add.length) { toast('이미 담은 기록입니다'); openParty(st.cur, true); return; }
    var start = d.start || (d.date ? new Date(d.date + 'T09:00:00').toISOString() : po.at), mins = Number(d.min) || 0;
    var rec = { id: uid(), start: start, end: new Date(new Date(start).getTime() + mins * 60000).toISOString(), durationMin: mins, distanceKm: Number(d.km) || 0, place: d.place || '파티 산책', intensity: '보통', note: '', by: '나', pp: po.id };
    if (window.WalkMulti) WalkMulti.place(rec, add); else { S.walks = S.walks || []; S.walks.push(rec); }
    if (typeof save === 'function') save();
    toast(add.length + '마리의 산책 기록에 담았습니다'); openParty(st.cur, true);
    if (typeof render === 'function') render();
  }

  /* ---------------- 내가 올린 산책 기록 수정 → 내 산책 기록에도 반영 ---------------- */
  function allMyWalkLists() { var ls = [S.walks || []]; Object.keys(S.store || {}).forEach(function (k) { if (S.store[k] && Array.isArray(S.store[k].walks)) ls.push(S.store[k].walks); }); return ls; }
  function myLinkedWalks(d) {
    var seeds = [], out = [];
    allMyWalkLists().forEach(function (l) { l.forEach(function (w) { if ((d.wid && w.id === d.wid) || (d.start && w.start === d.start && !w.pp)) seeds.push(w); }); });
    allMyWalkLists().forEach(function (l) { l.forEach(function (w) { if (seeds.indexOf(w) >= 0 || (w.grp && seeds.some(function (x) { return x.grp === w.grp; }))) out.push(w); }); });
    return out;
  }
  /* 내 산책 기록을 고치면 → 내가 파티에 올린 같은 산책 글도 함께 수정(날짜·시간·거리·장소·사진·메모) */
  function syncWalk(w, oldStart) {
    if (!w || w.pp || !signed() || st.off) return Promise.resolve(0);
    var ids = {}; ids[w.id] = 1;
    if (w.grp) allMyWalkLists().forEach(function (l) { l.forEach(function (x) { if (x.grp === w.grp) ids[x.id] = 1; }); });
    var d0 = new Date(w.start), pad = function (n) { return ('0' + n).slice(-2); };
    var patch = { date: d0.getFullYear() + '-' + pad(d0.getMonth() + 1) + '-' + pad(d0.getDate()), start: w.start, km: w.distanceKm || 0, min: w.durationMin || 0, place: w.place || '', wid: w.id };
    return rpc('walk_party_my').then(function (my) {
      return Promise.all((my || []).map(function (p) {
        return rpc('walk_party_get', { _id: p.id }).then(function (d) {
          var jobs = ((d && d.posts) || []).filter(function (x) {
            return x.mine && x.kind === 'walk' && x.data && ((x.data.wid && ids[x.data.wid]) || (!x.data.wid && oldStart && x.data.start === oldStart));
          }).map(function (x) {
            var data = Object.assign({}, x.data, patch); data.ph = (w.photos || []).slice(0, 2);
            return rpc('walk_party_post_edit', { _post_id: Number(x.id), _body: (w.note || '').slice(0, 200), _data: data }).then(function () {
              Object.keys(phCache).forEach(function (k) { if (k.indexOf(x.id + ':') === 0) delete phCache[k]; }); return 1;
            }).catch(function (e) { toast('파티 글에는 반영하지 못했습니다. ' + msg(e), 'err'); return 0; });
          });
          return Promise.all(jobs);
        }).catch(function () { return []; });
      })).then(function (arr) { var n = 0; arr.forEach(function (a) { n += (a || []).length; }); if (n) { feedCache = { at: 0, items: null }; toast('파티에 올린 같은 산책 글에도 반영했습니다'); } return n; });
    }).catch(function () { return 0; });
  }
  /* ---------------- 산책 기록 직접 입력(위치·실시간 산책 없이) ---------------- */
  function manualModal() {
    var d = st.detail; if (!d) return;
    var pad = function (n) { return ('0' + n).slice(-2); }, now = new Date();
    var km0 = window.__walkEstKm ? window.__walkEstKm(30).toFixed(1) : '1.2';
    var petsH = window.WalkMulti ? WalkMulti.petsHtml(myPartyPetIds(), 'wpq') : '';
    openModal('<div class="m-head"><div><h3>산책 기록 직접 입력</h3><div class="s">' + esc(d.title) + ' 게시판에 올립니다</div></div><button class="icon-btn x" data-wp="back">✕</button></div><div class="m-body">' +
      '<div class="grid2"><div class="field"><label>날짜</label><input class="input" type="date" id="pqDate" value="' + now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate()) + '"></div>' +
      '<div class="field"><label>시작 시간</label><input class="input" type="time" id="pqTime" value="' + pad(now.getHours()) + ':' + pad(now.getMinutes()) + '"></div></div>' +
      '<div class="grid2"><div class="field"><label>시간 (분)</label><input class="input" type="number" id="pqMin" value="30" oninput="window.__walkEstSync(\'pqMin\',\'pqKm\',\'pqHint\')"></div>' +
      '<div class="field"><label>거리 (km)</label><input class="input" type="number" step="0.1" id="pqKm" value="' + km0 + '" oninput="window.__walkKmEdit(\'pqKm\',\'pqHint\')"></div></div>' +
      '<div class="tiny muted" id="pqHint" data-mi="pqMin" style="margin:-4px 0 10px">' + (window.__walkHint ? window.__walkHint(true, 'pqMin', 'pqKm', 'pqHint') : '') + '</div>' +
      '<div class="field"><label>장소</label><input class="input" id="pqPlace" maxlength="60" placeholder="예: 근린공원, 강변 산책로"></div>' +
      petsH + (window.WalkMulti ? WalkMulti.photoHtml('wpq') : '') +
      '<div class="field"><label>메모</label><textarea class="input" id="pqNote" rows="3" maxlength="200" placeholder="후기·특이사항 (200자)"></textarea></div>' +
      '<label class="tiny" style="display:flex;gap:8px;align-items:center;margin-top:12px"><input type="checkbox" id="pqSave" checked> 내 산책 기록에도 저장 (나중에 고치면 같이 바뀝니다)</label></div>' +
      '<div class="m-foot"><button class="btn btn-line" data-wp="back">취소</button><button class="btn btn-primary" data-wp="manual-save">올리기</button></div>');
    if (window.WalkMulti) WalkMulti.reset('wpq');
  }
  function manualSave() {
    var date = $('#pqDate').value, tm = ($('#pqTime').value || '09:00').split(':').map(Number);
    if (!date) { toast('날짜를 입력해 주시길 바랍니다'); return; }
    var p3 = date.split('-').map(Number), st2 = new Date(p3[0], p3[1] - 1, p3[2], tm[0] || 0, tm[1] || 0, 0, 0);
    var mn = Math.max(0, Math.min(1440, Number($('#pqMin').value) || 0)); if (mn < 1) { toast('시간(분)을 입력해 주시길 바랍니다'); return; }
    var kEl = $('#pqKm'), autoKm = !kEl.dataset.t && !!window.__walkEstKm;
    var km = autoKm ? window.__walkEstKm(mn) : +Math.max(0, Math.min(500, Number(kEl.value) || 0)).toFixed(2);
    var place = ($('#pqPlace').value || '').trim().slice(0, 60), note = ($('#pqNote').value || '').trim().slice(0, 200), ph = window.WalkMulti ? WalkMulti.photos('wpq') : [];
    var ids = window.WalkMulti ? WalkMulti.selected('wpq') : [S.activePetId]; if (!ids || !ids.length) ids = [S.activePetId];
    var names = (S.pets || []).filter(function (x) { return ids.indexOf(x.id) >= 0; }).map(function (x) { return x.name || ''; }).filter(Boolean);
    var rec = { id: uid(), start: st2.toISOString(), end: new Date(st2.getTime() + mn * 60000).toISOString(), durationMin: mn, distanceKm: km, distSrc: autoKm ? 'est' : 'manual', place: place || ('파티 산책 · ' + ((st.detail && st.detail.title) || '')), intensity: '보통', note: note, by: '나' };
    if (ph.length) rec.photos = ph.slice();
    if ($('#pqSave') && $('#pqSave').checked) { if (window.WalkMulti) WalkMulti.place(rec, ids); else { S.walks = S.walks || []; S.walks.push(rec); } if (typeof save === 'function') save(); if (typeof render === 'function') render(); }
    else rec.alsoPets = names;
    shareWalk(rec, st.cur).then(function () { if (window.WalkMulti) WalkMulti.reset('wpq'); openParty(st.cur, false); });
  }
  function editPostModal(postId) {
    var po = ((st.detail && st.detail.posts) || []).filter(function (x) { return String(x.id) === String(postId); })[0]; if (!po || !po.data || !po.mine) return;
    var d = po.data, s0 = new Date(d.start || (d.date ? d.date + 'T09:00:00' : po.at));
    var pad = function (n) { return ('0' + n).slice(-2); };
    var lk0 = myLinkedWalks(d)[0], peAuto = !!(lk0 && lk0.distSrc === 'est');
    st.pe = { id: po.id, ready: !po.ph_n };
    openModal('<div class="m-head"><div><h3>파티 산책 기록 수정</h3><div class="s">수정하면 이 파티 글과 연결된 내 모든 아이의 산책 기록에도 반영됩니다</div></div><button class="icon-btn x" data-wp="back">✕</button></div><div class="m-body">' +
      '<div class="grid2"><div class="field"><label>날짜</label><input class="input" type="date" id="peDate" value="' + s0.getFullYear() + '-' + pad(s0.getMonth() + 1) + '-' + pad(s0.getDate()) + '"></div>' +
      '<div class="field"><label>시작 시간</label><input class="input" type="time" id="peTime" value="' + pad(s0.getHours()) + ':' + pad(s0.getMinutes()) + '"></div></div>' +
      '<div class="grid2"><div class="field"><label>시간 (분)</label><input class="input" type="number" id="peMin" value="' + (Number(d.min) || 0) + '" oninput="window.__walkEstSync(\'peMin\',\'peKm\',\'peHint\')"></div>' +
      '<div class="field"><label>거리 (km)</label><input class="input" type="number" step="0.1" id="peKm" value="' + (Number(d.km) || 0) + '"' + (peAuto ? '' : ' data-t="1"') + ' oninput="window.__walkKmEdit(\'peKm\',\'peHint\')"></div></div>' +
      '<div class="tiny muted" id="peHint" data-mi="peMin" style="margin:-4px 0 10px">' + (window.__walkHint ? window.__walkHint(peAuto, 'peMin', 'peKm', 'peHint') : '') + '</div>' +
      '<div class="field"><label>장소</label><input class="input" id="pePlace" value="' + esc(d.place || '') + '" maxlength="60"></div>' +
      (window.WalkMulti ? WalkMulti.photoHtml('wpe') : '') +
      '<div class="field"><label>메모</label><textarea class="input" id="peNote" rows="3" maxlength="200">' + esc(po.body || '') + '</textarea></div>' +
      '<div class="tiny muted" style="margin-top:12px">함께한 반려동물 목록은 고칠 수 없습니다. 몸무게 같은 개인 기록은 그대로 남습니다.</div></div>' +
      '<div class="m-foot"><button class="btn btn-line" data-wp="back">취소</button><button class="btn btn-primary" data-wp="pe-save" data-id="' + po.id + '">저장</button></div>');
    if (window.WalkMulti) WalkMulti.reset('wpe');
    if (po.ph_n) {
      var jobs = []; for (var i = 0; i < po.ph_n; i++) (function (i) {
        var k = po.id + ':' + i;
        jobs.push(phCache[k] ? Promise.resolve(phCache[k]) : rpc('walk_party_photo', { _post_id: Number(po.id), _i: i }).then(function (x) { if (x) phCache[k] = x; return x; }));
      })(i);
      Promise.all(jobs).then(function (arr) { if (st.pe && st.pe.id === po.id) { WalkMulti.set('wpe', arr.filter(Boolean)); st.pe.ready = true; } }).catch(function () { toast('사진을 불러오지 못했습니다. 닫고 다시 열어 주시길 바랍니다', 'err'); });
    }
  }
  function editPostSave(postId) {
    var po = ((st.detail && st.detail.posts) || []).filter(function (x) { return String(x.id) === String(postId); })[0]; if (!po || !po.data) return;
    if (!st.pe || !st.pe.ready) { toast('사진을 불러오고 있습니다. 잠시 후 다시 눌러 주시길 바랍니다'); return; }
    var old = po.data, date = $('#peDate').value, tm = ($('#peTime').value || '09:00').split(':').map(Number);
    if (!date) { toast('날짜를 입력해 주시길 바랍니다'); return; }
    var p3 = date.split('-').map(Number), st2 = new Date(p3[0], p3[1] - 1, p3[2], tm[0] || 0, tm[1] || 0, 0, 0);
    var mn = Math.max(0, Math.min(1440, Number($('#peMin').value) || 0)), kEl = $('#peKm'), autoKm = !!kEl && !kEl.dataset.t && !!window.__walkEstKm;
    var km = autoKm ? window.__walkEstKm(mn) : +Math.max(0, Math.min(500, Number(kEl.value) || 0)).toFixed(2);
    var place = ($('#pePlace').value || '').trim().slice(0, 60), note = ($('#peNote').value || '').trim().slice(0, 200), ph = window.WalkMulti ? WalkMulti.photos('wpe') : [];
    var _gp = dsG([place, note]); if (!_gp) return; place = _gp[0]; note = _gp[1];
    var data = Object.assign({}, old, { date: date, start: st2.toISOString(), km: km, min: mn, place: place, ph: ph });
    if (!data.wid) { var lk1 = myLinkedWalks(old)[0]; if (lk1) data.wid = lk1.id; }
    act('walk_party_post_edit', { _post_id: Number(po.id), _body: note, _data: data }, '수정했습니다. 내 산책 기록에도 반영됩니다', function () {
      var n = 0;
      myLinkedWalks(old).forEach(function (w) {
        if (autoKm) w.distSrc = 'est'; else if (Math.abs((Number(w.distanceKm) || 0) - km) > 0.001) w.distSrc = 'manual';
        w.start = data.start; w.end = new Date(st2.getTime() + mn * 60000).toISOString(); w.durationMin = mn; w.distanceKm = km; w.place = place; w.note = note;
        if (ph.length) w.photos = ph.slice(); else delete w.photos; n++;
      });
      Object.keys(phCache).forEach(function (k) { if (k.indexOf(po.id + ':') === 0) delete phCache[k]; });
      if (typeof save === 'function') save();
      if (typeof render === 'function') render();
      feedCache = { at: 0, items: null };
      st.pe = null; openParty(st.cur, true);
    });
  }

  /* ---------------- 파티 상세 ---------------- */
  function stopPoll() { if (st.timer) { clearInterval(st.timer); st.timer = null; } }
  /* 커뮤니티 정책 시행 2단계 — 제재 안내·이의 제기·신고 (SQL 1034 적용 후 동작) */
  var LV = { warn: '경고', restrict: '글쓰기 제한', suspend: '이용 정지' };
  function sancBanner() {
    var a = st.sanc || []; if (!a.length) return '';
    return a.map(function (x) {
      var until = x.ends_at ? ' · ' + new Date(x.ends_at).toLocaleDateString('ko-KR').replace(/\. /g, '.').replace(/\.$/, '') + '까지' : '';
      var ap = x.appeal_status === 'pending' ? '<div class="tiny" style="margin-top:6px">이의 제기를 접수했습니다. 관리팀이 확인하고 있습니다.</div>'
        : x.appeal_status === 'rejected' ? '<div class="tiny" style="margin-top:6px">이의 제기가 받아들여지지 않았습니다.</div>'
        : x.can_appeal ? '<div style="margin-top:8px"><button class="btn btn-line btn-sm" data-wp="appeal" data-id="' + esc(x.id) + '">이의 제기</button></div>' : '';
      return '<div class="alert" style="margin-bottom:12px"><span class="ai">!</span><div><b>커뮤니티 ' + (LV[x.level] || '조치') + '</b>' + until + '<div class="tiny" style="margin-top:4px"> 이유: ' + esc(x.reason) + '</div>' +
        '<div class="tiny" style="margin-top:4px">자세한 기준은 <a href="/policies/community.html" target="_blank" rel="noopener">커뮤니티 정책</a>에서 확인할 수 있습니다. 이의 제기는 조치 후 14일 안에 한 번 할 수 있습니다.</div>' + ap + '</div></div>';
    }).join('');
  }
  var REASONS = [['abuse', '욕설·비방·괴롭힘'], ['privacy', '개인정보·위치 노출'], ['spam', '광고·스팸'], ['scam', '사기·사칭'], ['danger', '위험한 권유·동물 학대'], ['illegal', '불법·유해 정보'], ['other', '기타']];
  function report(kind, ref) {
    if (st.busy) return;
    var c = window.prompt('신고 이유 번호를 입력해 주세요\n' + REASONS.map(function (r, i) { return (i + 1) + ' = ' + r[1]; }).join('\n'), '1');
    if (c === null) return; var r = REASONS[Number(c) - 1]; if (!r) { toast('1~7 사이 번호를 입력해 주시길 바랍니다'); return; }
    var why = window.prompt('자세한 내용을 입력해 주시길 바랍니다 (선택, 200자)', '');
    if (why === null) return;
    st.busy = true;
    rpc('community_report', { p_kind: kind, p_ref: String(ref), p_code: r[0], p_reason: why || null })
      .then(function () { st.busy = false; toast('신고했습니다. 관리팀이 확인하겠습니다'); })
      .catch(function (e) { st.busy = false; toast(msg(e), 'err'); });
  }
  function appeal(id) {
    var t = window.prompt('이의 제기 이유를 입력해 주시길 바랍니다 (5~500자)', ''); if (t === null) return;
    act('community_appeal', { p_id: id, p_text: t }, '이의 제기를 접수했습니다');
  }
  function postHtml(po) {
    var who = '<b>' + esc(po.pet_name) + '</b> <span class="tiny muted">@' + esc(po.handle) + ' · ' + when(po.at) + '</span>';
    var del = (po.mine && po.kind === 'walk' ? '<button class="wk-btn" data-wp="post-edit" data-id="' + po.id + '" title="수정">수정</button>' : '') + (!po.mine ? '<button class="wk-btn" data-wp="report" data-kind="party_post" data-id="' + po.id + '" title="신고">신고</button>' : '') + (po.mine || (st.detail && st.detail.leader_me) ? '<button class="wk-btn del" data-wp="post-del" data-id="' + po.id + '" title="삭제">✕</button>' : '');
    if (del) del = '<span class="wp-btns">' + del + '</span>';
    if (po.kind === 'walk' && po.data) {
      var d = po.data;
      var ph = po.ph_n ? '<div class="wm-phs" data-wpph="' + po.id + '" data-n="' + po.ph_n + '"></div>' : '';
      return '<div id="wpPo' + po.id + '" style="padding:10px 0;border-top:1px solid var(--line)"><div class="row" style="justify-content:space-between">' + who + del + '</div>' +
        '<div style="margin-top:6px;padding:10px 12px;border-radius:10px;background:var(--bg-2,#f1f3f1);font-size:13px;line-height:1.6"><b>산책 기록</b> · ' + esc(d.date || '') + '<br>' +
        (d.km != null ? esc(d.km) + 'km' : '') + (d.min ? ' · ' + esc(d.min) + '분' : '') + (d.place ? ' · ' + esc(d.place) : '') +
        ((d.pets || []).length ? '<br>함께: ' + d.pets.map(esc).join(', ') : '') + (po.body ? '<br>' + esc(po.body) : '') + '</div>' + ph + (po.mine ? '' : '<button class="btn btn-line btn-sm" style="margin-top:8px" data-wp="adopt" data-id="' + po.id + '">내 반려동물 기록에 담기</button>') + '</div>';
    }
    return '<div id="wpPo' + po.id + '" style="padding:10px 0;border-top:1px solid var(--line)"><div class="row" style="justify-content:space-between">' + who + del + '</div><div style="margin-top:4px;font-size:13.5px;line-height:1.6;white-space:pre-wrap;word-break:break-word">' + esc(po.body || '') + '</div>' + (po.ph_n ? '<div class="wm-phs" data-wpph="' + po.id + '" data-n="' + po.ph_n + '"></div>' : '') + '</div>';
  }
  function detailHtml(d) {
    var lead = d.leader_me, h = '<div class="m-head"><div><h3>' + esc(d.title) + (d.visibility === 'private' ? tag('비공개') : tag('공개', 'g')) + '</h3><div class="s">' + (d.seats != null ? d.seats : d.members.length) + '/' + d.capacity + '자리' + (d.closed ? ' · 모집 종료' : '') + (d.descr ? ' · ' + esc(d.descr) : '') + '</div></div><button class="icon-btn x" data-wp="close">✕</button></div><div class="m-body">';
    if (!lead) h += '<div style="text-align:right;margin-top:4px"><button class="wk-btn" data-wp="report-party" title="이 파티 신고">이 파티 신고</button></div>';
    if (lead && d.code) h += '<div class="alert g wp-code"><span class="ai">i</span><div><div>초대 코드 <b class="wp-chip">' + esc(d.code) + '</b></div><div class="wp-sub">' + (d.visibility === 'private' ? '이 코드를 아는 사람만 가입을 요청할 수 있습니다.' : '공개 파티는 목록에서도 찾을 수 있습니다.') + '</div></div></div>';
    if (lead && d.requests.length) {
      h += '<div class="sec-head wp-h"><h2>가입 요청 <b>' + d.requests.length + '</b></h2><span class="rule"></span></div><div class="card">' + d.requests.map(function (r) {
        return '<div class="act-row wp-row"><div style="flex:1;min-width:0"><div style="font-weight:600;font-size:13.5px">' + esc(r.pet_name) + ' <span class="tiny muted">@' + esc(r.handle) + '</span>' + (r.kind === 'extra' ? tag('추가 자리 요청', 'a') : '') + '</div>' +
          '<div class="tiny muted">' + sp(r.species) + (r.msg ? ' · “' + esc(r.msg) + '”' : '') + (r.kind === 'extra' ? ' · 수락하면 정원이 1명 늘어납니다' : '') + '</div></div>' +
          '<span class="wp-btns"><button class="btn btn-primary btn-sm" data-wp="acc" data-id="' + r.id + '">수락</button><button class="btn btn-line btn-sm" data-wp="rej" data-id="' + r.id + '">거절</button></span></div>';
      }).join('') + '</div>';
    }
    h += '<div class="sec-head wp-h"><h2>파티원 <b>' + d.members.length + '</b></h2><span class="rule"></span></div><div class="card">' + d.members.map(function (m) {
      return '<div class="act-row wp-row"><div style="flex:1;min-width:0"><div class="wp-name"><b>' + esc(m.pets && m.pets.length ? m.pets.map(function (x) { return x.name; }).join(' · ') : m.pet_name) + '</b>' + (m.role === 'leader' ? tag('파티장', 'g') : '') + (m.me ? tag('나') : '') + '</div><div class="tiny muted wp-sub2">@' + esc(m.handle) + ' · ' + (m.pets && m.pets.length > 1 ? m.pets.length + '마리' : sp(m.species)) + '</div></div>' +
        (lead && !m.me ? '<button class="wk-btn del" data-wp="kick" data-h="' + esc(m.handle) + '" title="내보내기">내보내기</button>' : '') + '</div>';
    }).join('') + '</div>';
    h += '<div class="sec-head wp-h"><h2>파티 게시판</h2><span class="rule"></span></div>' +
      '<div class="wp-compose"><textarea class="input" id="wpPost" rows="3" maxlength="500" placeholder="공지·일정·후기를 남겨 보시길 바랍니다 (500자). 전화번호·주소 등 개인정보는 적지 마시길 바랍니다."></textarea>' + (window.WalkMulti ? WalkMulti.photoHtml('wpp') : '') +
      '<button class="btn btn-primary wp-post" data-wp="post">올리기</button>' +
      '<button class="btn btn-line wp-post" data-wp="manual">산책 기록 직접 입력</button></div>' +
      '<div class="wp-feed">' + (d.posts.length ? d.posts.map(postHtml).join('') : '<div class="empty wp-empty"><p>아직 글이 없습니다. 첫 글이나 산책 기록을 올려 보시길 바랍니다.<br><span class="tiny muted">「산책 기록 직접 입력」으로 바로 올리거나, 산책 기록 입력 화면에서 「파티에 공유」를 고르면 이곳에 쌓입니다.</span></p></div>') + '</div></div>' +
      '<div class="m-foot wp-foot"><button class="btn btn-primary" data-wp="walk">▶ 산책하기</button><button class="btn btn-line" data-wp="pets">내 반려동물 참여</button>' + (lead ? '<button class="btn btn-line" data-wp="settings">파티 설정</button><button class="btn btn-line" data-wp="del-party">파티 삭제</button>' : '<button class="btn btn-line" data-wp="leave">파티 탈퇴</button>') + '</div>';
    return h;
  }
  function openParty(id, keepScroll) {
    st.cur = id;
    rpc('walk_party_get', { _id: id }).then(function (d) {
      st.detail = d;
      var box = document.getElementById('modalIn'), top = box ? box.scrollTop : 0, m = document.getElementById('modal');
      openModal(detailHtml(d), true);
      if (!keepScroll && window.WalkMulti) WalkMulti.reset('wpp'); else if (window.WalkMulti) WalkMulti.draw('wpp');
      loadPhotos();
      if (keepScroll && box) box.scrollTop = top;
      if (st.focus) { var fe = document.getElementById('wpPo' + st.focus); st.focus = null; if (fe) { fe.scrollIntoView({ block: 'center' }); fe.style.background = 'var(--accent-soft, #e6f2ea)'; setTimeout(function () { fe.style.background = ''; }, 2400); } }
      stopPoll(); st.timer = setInterval(function () { if (st.cur && document.getElementById('wpPost') && !document.getElementById('wpPost').value && !(window.WalkMulti && WalkMulti.photos('wpp').length)) refreshQuiet(); }, 20000);
    }).catch(function (e) { toast(msg(e), 'err'); });
  }
  function refreshQuiet() { if (st.cur) openParty(st.cur, true); }
  function closeParty() { stopPoll(); st.cur = null; st.detail = null; closeModal(); reload(); }

  /* ---------------- 산책 기록 입력 화면: 파티에 공유 ---------------- */
  function mountShare() {
    var box = document.getElementById('wpShare'); if (!box || !signed()) return;
    st.shareId = '';
    rpc('walk_party_my').then(function (list) {
      st.my = list || [];
      if (!st.my.length) { box.innerHTML = ''; return; }
      box.innerHTML = '<div class="field" style="margin-top:10px"><label>파티에 공유 <span style="font-weight:400;color:var(--ink-3);font-size:11px">— 선택</span></label><select class="input" id="wpShareSel"><option value="">공유 안 함</option>' +
        st.my.map(function (p) { return '<option value="' + p.id + '">' + esc(p.title) + '</option>'; }).join('') + '</select></div>';
    }).catch(function () { box.innerHTML = ''; });
  }
  function dsG(arr) { if (!window.DS_GUARD) return arr; var r = DS_GUARD.screen(arr); if (!r.ok) { toast(r.message, 'err'); return null; } return r.values; }
  function shareWalk(w, forceId) {
    var sel = document.getElementById('wpShareSel'); var id = forceId || (sel && sel.value); if (!id || !w) return Promise.resolve(false);
    var d = new Date(w.start), pets = ((w.alsoPets && w.alsoPets.length) ? w.alsoPets : [(S.pet && S.pet.name) || '']).filter(Boolean);
    var data = { date: d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2), start: w.start, km: w.distanceKm || 0, min: w.durationMin || 0, place: w.place || '', pets: pets, wid: w.id };
    if (w.photos && w.photos.length) data.ph = w.photos.slice(0, 2);
    var _gn = dsG([w.note || '']); if (!_gn) return Promise.resolve(false);
    return rpc('walk_party_post', { _id: id, _kind: 'walk', _body: (_gn[0] || '').slice(0, 200), _data: data }).then(function () { toast('파티에 산책 기록을 공유했습니다'); feedCache = { at: 0, items: null }; return true; }).catch(function (e) { toast(w.photos && w.photos.length ? '사진 첨부는 새 SQL(994)을 실행한 뒤에 쓸 수 있습니다' : msg(e), 'err'); return false; });
  }


  /* ---------------- 산책 기록 화면: 내가 속한 파티의 산책 활동 ---------------- */
  var feedCache = { at: 0, items: null };
  function feedRows(items) {
    return items.map(function (x) {
      var d = x.data || {}, pets = (d.pets || []).join(', ');
      return '<div class="act-row" style="padding:12px 18px;cursor:pointer" data-wp="goto" data-id="' + x.party + '" data-post="' + x.id + '" title="파티 게시판에서 원본 보기">' +
        '<div class="act-ic">' + petIc('party') + '</div><div style="flex:1;min-width:0"><div style="font-size:13.5px;font-weight:600;letter-spacing:-.02em">' + esc(d.place || '산책') + tag(esc(x.title), 'g') + '</div>' +
        '<div class="tiny" style="color:var(--ink-3);margin-top:2px">' + esc(d.date || '') + ' · ' + esc(x.pet) + (pets ? ' · 함께: ' + esc(pets) : '') + ' · 눌러서 원본 보기</div></div>' +
        '<div style="text-align:right"><div class="mono" style="font-size:13px;font-weight:600">' + (d.km || 0) + 'km</div><div class="mono" style="font-size:10px;color:var(--ink-3)">' + (d.min || 0) + '분</div></div></div>';
    }).join('');
  }
  function drawFeed(items) {
    var box = document.getElementById('wpFeed'); if (!box) return;
    box.innerHTML = items && items.length ? '<div class="sec-head"><h2>파티 산책 활동</h2><span class="rule"></span><span class="side">최근 30일 <b>' + items.length + '</b>건</span></div><div class="card">' + feedRows(items.slice(0, 12)) + '</div>' : '';
  }
  function mountFeed() {
    var box = document.getElementById('wpFeed'); if (!box || !signed()) return;
    if (feedCache.items && Date.now() - feedCache.at < 60000) { drawFeed(feedCache.items); return; }
    rpc('walk_party_my').then(function (list) {
      list = (list || []).slice(0, 8);
      return Promise.all(list.map(function (p) { return rpc('walk_party_get', { _id: p.id }).then(function (d) { return { p: p, d: d }; }).catch(function () { return null; }); }));
    }).then(function (all) {
      var since = Date.now() - 30 * 86400000, out = [];
      all.forEach(function (r) {
        if (!r || !r.d) return;
        (r.d.posts || []).forEach(function (po) {
          if (po.kind !== 'walk' || po.mine || !po.data) return;
          if (new Date(po.at).getTime() < since) return;
          out.push({ id: po.id, party: r.p.id, title: r.d.title, pet: po.pet_name, at: po.at, data: po.data });
        });
      });
      out.sort(function (a, b) { return new Date(b.at) - new Date(a.at); });
      feedCache = { at: Date.now(), items: out }; drawFeed(out);
    }).catch(function () {});
  }

  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-wp]'); if (!el) return;
    var a = el.dataset.wp, id = el.dataset.id, v = el.dataset.v;
    if (a === 'tab') { st.tab = v; redraw(); }
    else if (a === 'new') { if (!st.profile) { toast('먼저 파티 프로필을 만들어 주시길 바랍니다'); if (window.WalkFriends) WalkFriends.open(); return; } formModal(null); }
    else if (a === 'save-new') {
      var mine = myPetList('wpc'), capN = Number($('#wpCap').value);
      if (mine.length > capN) { toast('정원(' + capN + ')보다 많은 반려동물을 고를 수 없습니다. 정원을 늘려 주시길 바랍니다'); return; }
      var _gc = dsG([$('#wpTitle').value, $('#wpDescr').value]); if (!_gc) return;
      act('walk_party_create', { _title: _gc[0], _descr: _gc[1], _capacity: capN, _visibility: $('#wpVis').value }, '파티를 만들었습니다', function (r) {
        var after = function () { closeModal(); return load().then(function () { redraw(); if (r && r.id) openParty(r.id); }); };
        if (r && r.id && mine.length) return rpc('walk_party_pet_set', { _id: r.id, _pets: mine }).catch(function () {}).then(after);
        return after();
      });
    }
    else if (a === 'save-set') {
      act('walk_party_set', { _id: id, _title: $('#wpTitle').value, _descr: $('#wpDescr').value, _capacity: Number($('#wpCap').value), _visibility: $('#wpVis').value, _closed: $('#wpClosed').checked }, '저장했습니다', function () { return load().then(function () { redraw(); openParty(id); }); });
    }
    else if (a === 'settings') { var d = st.detail; formModal({ id: d.id, title: d.title, descr: d.descr, capacity: d.capacity, visibility: d.visibility, closed: d.closed }); }
    else if (a === 'open') openParty(id);
    else if (a === 'walk') startPartyWalk();
    else if (a === 'pets') petsModal();
    else if (a === 'back') openParty(st.cur, true);
    else if (a === 'pets-save') { var pl = myPetList('wpm'); act('walk_party_pet_set', { _id: st.cur, _pets: pl }, '참여 반려동물을 저장했습니다', function () { return reload().then(function () { openParty(st.cur, true); }); }); }
    else if (a === 'manual') manualModal();
    else if (a === 'manual-save') manualSave();
    else if (a === 'adopt') adoptModal(id);
    else if (a === 'adopt-save') adoptSave(id);
    else if (a === 'goto') { st.focus = el.dataset.post; openParty(id); }
    else if (a === 'close') closeParty();
    else if (a === 'search') { st.q = ($('#wpQ').value || '').trim(); rpc('walk_party_browse', { _q: st.q }).then(function (r) { st.found = r || []; redraw(); }).catch(function (er) { toast(msg(er), 'err'); }); }
    else if (a === 'req') {
      var m = window.prompt('파티장에게 한마디 (선택, 100자)', '') || '';
      var _gm = dsG([m]); if (!_gm) return; m = _gm[0];
      act('walk_party_request', { _id: id, _msg: m }, '요청을 보냈습니다. 파티장이 수락하면 가입됩니다', function () { return rpc('walk_party_browse', { _q: st.q }).then(function (r) { st.found = r || []; redraw(); }); });
    }
    else if (a === 'code-req') {
      var _gm2 = dsG([$('#wpMsg').value]); if (!_gm2) return;
      act('walk_party_request_by_code', { _code: $('#wpCode').value, _msg: _gm2[0] }, '요청을 보냈습니다. 파티장이 수락하면 가입됩니다', function () { st.tab = 'my'; return reload(); });
    }
    else if (a === 'acc') act('walk_party_respond', { _request_id: Number(id), _accept: true }, '수락했습니다', function () { return reload().then(function () { openParty(st.cur, true); }); });
    else if (a === 'rej') act('walk_party_respond', { _request_id: Number(id), _accept: false }, '거절했습니다', function () { return reload().then(function () { openParty(st.cur, true); }); });
    else if (a === 'kick') { if (window.confirm('이 파티원을 내보내시겠습니까?')) act('walk_party_kick', { _id: st.cur, _handle: el.dataset.h }, '내보냈습니다', function () { openParty(st.cur, true); }); }
    else if (a === 'report') report(el.dataset.kind, id);
    else if (a === 'report-party') report('party', st.cur);
    else if (a === 'appeal') appeal(id);
    else if (a === 'leave') { if (window.confirm('파티에서 탈퇴하시겠습니까?')) act('walk_party_leave', { _id: st.cur }, '탈퇴했습니다', function () { closeParty(); }); }
    else if (a === 'del-party') { if (window.confirm('파티를 삭제하시겠습니까? 파티원·게시글이 모두 삭제됩니다.')) act('walk_party_delete', { _id: st.cur }, '파티를 삭제했습니다', function () { closeParty(); }); }
    else if (a === 'post') {
      var t = ($('#wpPost').value || '').trim(), ph = window.WalkMulti ? WalkMulti.photos('wpp') : []; if (!t && !ph.length) return;
      act('walk_party_post', { _id: st.cur, _kind: 'post', _body: t, _data: ph.length ? { ph: ph } : null }, '', function () { if (window.WalkMulti) WalkMulti.reset('wpp'); openParty(st.cur, false); });
    }
    else if (a === 'post-edit') editPostModal(id);
    else if (a === 'pe-save') editPostSave(id);
    else if (a === 'post-del') { if (window.confirm('이 글을 삭제하시겠습니까?\n첨부 사진도 함께 지워지고 되돌릴 수 없습니다.') && window.confirm('정말 삭제하시겠습니까?\n삭제한 글은 되돌릴 수 없습니다.')) act('walk_party_post_delete', { _post_id: Number(id) }, '', function () { openParty(st.cur, true); }); }
  });
  document.addEventListener('click', function (e) { if (e.target.closest('[data-act="close-modal"]')) { stopPoll(); st.cur = null; } });

  window.addEventListener('wf:profile', function () { reload(); });
  /* 백업 파일에 담을 산책 파티 사본(읽기 전용 참고용): 내 파티 프로필·가입한 파티·내가 올린 글. 사진 본문은 제외하고 장수만 기록 */
  function exportData() {
    if (!signed()) return Promise.resolve(null);
    return Promise.all([rpc('walk_profile_get'), rpc('walk_party_my')]).then(function (r) {
      var my = r[1] || [];
      return Promise.all(my.map(function (p) {
        return rpc('walk_party_get', { _id: p.id }).then(function (d) {
          var me = ((d && d.members) || []).filter(function (m) { return m.me; })[0] || null;
          return { id: p.id, title: p.title, descr: p.descr, capacity: p.capacity, visibility: p.visibility, role: p.role, myPets: me && me.pets || [],
            myPosts: ((d && d.posts) || []).filter(function (x) { return x.mine; }).map(function (x) { return { id: x.id, kind: x.kind, body: x.body, data: x.data, photos: x.ph_n || 0, at: x.at }; }) };
        }).catch(function () { return { id: p.id, title: p.title, role: p.role }; });
      })).then(function (parties) { return { note: '읽기용 사본입니다. 파티 가입·글은 서버에 있어서 불러오기로 복원되지 않습니다.', profile: r[0] || null, parties: parties }; });
    }).catch(function () { return null; });
  }

  window.WalkParty = { syncWalk: syncWalk, exportData: exportData, view: view, mountShare: mountShare, shareWalk: shareWalk, mountFeed: mountFeed, resetFeed: function () { feedCache = { at: 0, items: null }; } };
})();
