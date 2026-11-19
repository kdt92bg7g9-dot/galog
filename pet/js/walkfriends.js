/* Pet · 파티 프로필 (산책 파티에서 쓰는 별명·반려동물 소개). 친구 검색·쪽지 화면은 v2.34.60 에서 제거됨(서버 데이터는 삭제하지 않음) */
/* (이전 설명) 산책 친구 (공개 프로필 검색 · 친구 요청 · 쪽지)
   - 서버 함수는 sql/992-walk-friends.sql (선택 실행). 실행 전에는 "준비 중" 안내만 보이고 기존 기능은 그대로입니다.
   - 서버에는 본인이 직접 적은 별명·반려동물 이름·종류·크기·한 줄 소개만 올라갑니다(보호자 이름·이메일·위치 없음).
   - 산책 기록의 w.with 에는 친구의 별명·반려동물 이름만 저장됩니다(내 기록 안에서만 사용). */
(function () {
  var st = { profile: null, friends: [], results: null, q: '', loaded: false, off: false, busy: false, chat: null, timer: null, picked: [], ownPicked: [] };
  var ERR = {
    not_authenticated: '로그인이 필요합니다.', bad_handle: '별명은 한글·영문·숫자·밑줄 2~20자로 입력해 주시길 바랍니다.',
    bad_pet_name: '반려동물 이름을 1~20자로 입력해 주시길 바랍니다.', handle_taken: '이미 쓰고 있는 별명입니다.',
    need_profile: '먼저 내 산책 친구 프로필을 만들어 주시길 바랍니다.', not_found: '찾을 수 없는 프로필입니다.', self: '내 프로필입니다.',
    too_many: '보낸 요청이 너무 많습니다. 상대가 수락한 뒤 다시 시도해 주시길 바랍니다.', not_friend: '친구끼리만 쪽지를 보낼 수 있습니다.',
    bad_body: '쪽지는 1~300자로 입력해 주시길 바랍니다.', policy_violation: '커뮤니티 정책에 맞지 않는 표현(욕설·비방·위협)이 들어 있습니다. 표현을 바꿔 다시 시도해 주시길 바랍니다.', restricted: '커뮤니티 이용이 제한된 상태라 지금은 보낼 수 없습니다. 산책 파티 화면의 안내에서 이유와 이의 제기 방법을 확인해 주시길 바랍니다.', rate_limited: '잠시 후 다시 보내 주세요(짧은 시간에 너무 많이 보냈습니다).'
  };
  function msg(e) {
    var m = (e && e.message) || '';
    if (/Could not find the function|PGRST202|does not exist|schema cache/i.test(m)) { st.off = true; return '산책 친구 기능은 곧 열립니다.'; }
    for (var k in ERR) if (m.indexOf(k) >= 0) return ERR[k];
    return '처리하지 못했습니다. 잠시 후 다시 시도해 주시길 바랍니다.';
  }
  function rpc(fn, body) {
    return Auth.rest('/rest/v1/rpc/' + fn, { method: 'POST', body: JSON.stringify(body || {}) });
  }
  function signed() { return !!(window.Auth && Auth.session); }
  function spLabel(s) { return s === 'cat' ? '고양이' : s === 'other' ? '기타' : '강아지'; }
  function line(f) { return esc(f.pet_name) + ' <span class="tiny muted">@' + esc(f.handle) + '</span>'; }
  function meta(f) { return [spLabel(f.species), f.size || ''].filter(Boolean).join(' · ') + (f.bio ? ' · ' + esc(f.bio) : ''); }

  function load() {
    if (!signed()) { st.loaded = true; return Promise.resolve(); }
    return rpc('walk_profile_get').then(function (r) {
      st.profile = r || null; st.friends = []; st.loaded = true; st.off = false;
    }).catch(function (e) { msg(e); st.loaded = true; });
  }

  function sheet() {
    if (!signed()) return '<div class="m-body"><div class="empty"><p>산책 친구는 로그인 후에 쓸 수 있습니다.</p></div></div>';
    if (!st.loaded) return '<div class="m-body"><div class="empty"><p>불러오는 중…</p></div></div>';
    if (st.off) return '<div class="m-body"><div class="empty"><p>산책 파티 기능은 곧 열립니다.</p></div></div>';
    var p = st.profile, fr = st.friends;
    var recv = fr.filter(function (f) { return f.state === 'received'; });
    var sent = fr.filter(function (f) { return f.state === 'sent'; });
    var fri = fr.filter(function (f) { return f.state === 'friend'; });
    var blk = fr.filter(function (f) { return f.state === 'blocked'; });
    var h = '<div class="m-body">';
    h += '<div class="alert" style="margin:0 0 12px"><span class="ai">i</span><div>이름·이메일·위치 같은 보호자 정보는 공개되지 않습니다. 파티에는 아래에 직접 적은 별명과 반려동물 정보만 보이고, 프로필은 언제든 삭제할 수 있습니다.</div></div>';
    h += '<div class="sec-head"><h2>내 파티 프로필</h2><span class="rule"></span></div>';
    if (!p) {
      h += '<p class="tiny muted" style="margin-bottom:8px">프로필을 만들면 산책 파티를 만들거나 들어갈 수 있습니다.</p>';
    }
    var mine = (window.S && Array.isArray(S.pets) ? S.pets : []).filter(function (x) { return x && x.id; });
    if (mine.length) h += '<div class="field" style="margin:0 0 10px"><label>내 반려동물에서 불러오기 <span style="font-weight:400;color:var(--ink-3);font-size:11px">— 누르면 아래 칸이 채워집니다</span></label><div class="wf-tags">' + mine.map(function (x) { return '<button type="button" class="wf-tag" data-wf="fillpet" data-id="' + esc(x.id) + '">+ ' + esc(x.name || '이름 없음') + '</button>'; }).join('') + '</div></div>';
    h += '<div class="grid2"><div class="field"><label>별명 (검색에 쓰임)</label><input class="input" id="wfHandle" maxlength="20" value="' + esc(p ? p.handle : '') + '" placeholder="예: 초코네"></div>' +
      '<div class="field"><label>반려동물 이름</label><input class="input" id="wfPet" maxlength="20" value="' + esc(p ? p.pet_name : (S.pet && S.pet.name) || '') + '"></div></div>';
    h += '<div class="grid2" style="margin-top:8px"><div class="field"><label>종류</label><select class="input" id="wfSp">' +
      ['dog:강아지', 'cat:고양이', 'other:기타'].map(function (o) { var a = o.split(':'); var cur = p ? p.species : ((S.pet && S.pet.species) || 'dog'); return '<option value="' + a[0] + '"' + (cur === a[0] ? ' selected' : '') + '>' + a[1] + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label>크기 (선택)</label><select class="input" id="wfSize">' +
      ['', '소형', '중형', '대형'].map(function (o) { return '<option value="' + o + '"' + ((p && p.size || '') === o ? ' selected' : '') + '>' + (o || '선택 안 함') + '</option>'; }).join('') + '</select></div></div>';
    h += '<div class="field" style="margin-top:8px"><label>한 줄 소개 (선택, 80자)</label><input class="input" id="wfBio" maxlength="80" value="' + esc(p && p.bio || '') + '" placeholder="예: 저녁 7시 천변 산책, 순한 아이들 환영"></div>';
    if (!p) h += '<div id="wfConsent"></div>';
    h += '<div class="row" style="gap:8px;margin-top:10px"><button class="btn btn-primary btn-sm" data-wf="save"' + (!p ? ' disabled' : '') + '>' + (p ? '프로필 저장' : '프로필 만들기') + '</button>' +
      (p ? '<button class="btn btn-line btn-sm" data-wf="del-profile">프로필 삭제</button>' : '') + '</div>';

    if (p && false) {
      h += '<div class="sec-head" style="margin-top:20px"><h2>친구 찾기</h2><span class="rule"></span></div>' +
        '<div class="row" style="gap:8px"><input class="input" id="wfQ" style="flex:1" placeholder="별명 2자 이상" value="' + esc(st.q) + '"><button class="btn btn-line btn-sm" data-wf="search">검색</button></div>';
      if (st.results) {
        h += '<div class="card" style="margin-top:8px">' + (st.results.length ? st.results.map(function (f) {
          var btn = f.state === 'none' ? '<button class="btn btn-primary btn-sm" data-wf="req" data-h="' + esc(f.handle) + '">친구 요청</button>'
            : f.state === 'sent' ? '<span class="tag n">요청함</span>' : f.state === 'received' ? '<button class="btn btn-primary btn-sm" data-wf="acc" data-h="' + esc(f.handle) + '">수락</button>' : '<span class="tag g">친구</span>';
          return '<div class="act-row" style="padding:10px 14px"><div style="flex:1;min-width:0"><div style="font-weight:600;font-size:13.5px">' + line(f) + '</div><div class="tiny muted">' + meta(f) + '</div></div>' + btn + '</div>';
        }).join('') : '<div class="empty" style="padding:16px"><p>검색 결과가 없습니다. 상대가 프로필을 공개해야 보입니다.</p></div>') + '</div>';
      }
      if (recv.length) {
        h += '<div class="sec-head" style="margin-top:20px"><h2>받은 요청 <b>' + recv.length + '</b></h2><span class="rule"></span></div><div class="card">' + recv.map(function (f) {
          return '<div class="act-row" style="padding:10px 14px"><div style="flex:1;min-width:0"><div style="font-weight:600;font-size:13.5px">' + line(f) + '</div><div class="tiny muted">' + meta(f) + '</div></div>' +
            '<button class="btn btn-primary btn-sm" data-wf="acc" data-h="' + esc(f.handle) + '">수락</button> <button class="btn btn-line btn-sm" data-wf="rej" data-h="' + esc(f.handle) + '">거절</button></div>';
        }).join('') + '</div>';
      }
      h += '<div class="sec-head" style="margin-top:20px"><h2>산책 친구 <b>' + fri.length + '</b></h2><span class="rule"></span></div><div class="card">' + (fri.length ? fri.map(function (f) {
        return '<div class="act-row" style="padding:10px 14px"><div style="flex:1;min-width:0"><div style="font-weight:600;font-size:13.5px">' + line(f) + (f.unread > 0 ? ' <span class="tag r">새 쪽지 ' + f.unread + '</span>' : '') + '</div><div class="tiny muted">' + meta(f) + '</div></div>' +
          '<button class="btn btn-line btn-sm" data-wf="chat" data-h="' + esc(f.handle) + '">쪽지</button> <button class="btn btn-line btn-sm" data-wf="more" data-h="' + esc(f.handle) + '">⋯</button></div>';
      }).join('') : '<div class="empty" style="padding:16px"><p>아직 산책 친구가 없습니다. 별명으로 찾아서 요청해 보시길 바랍니다.</p></div>') + '</div>';
      if (sent.length) h += '<p class="tiny muted" style="margin-top:8px">보낸 요청: ' + sent.map(function (f) { return esc(f.pet_name) + ' @' + esc(f.handle); }).join(', ') + '</p>';
      if (blk.length) h += '<p class="tiny muted" style="margin-top:8px">차단한 사용자: ' + blk.map(function (f) { return '@' + esc(f.handle) + ' <a href="#" data-wf="unblock" data-h="' + esc(f.handle) + '">해제</a>'; }).join(', ') + '</p>';
    }
    return h + '</div>';
  }

  function open() {
    var draw = function () {
      openModal('<div class="m-head"><div><h3>파티 프로필</h3><div class="s">산책 파티에서 보이는 내 소개</div></div><button class="icon-btn x" data-act="close-modal">✕</button></div>' + sheet(), true);
      /* 프로필을 처음 만들 때: 공용 동의 블록을 붙이고, 동의하기 전에는 「프로필 만들기」를 막습니다 */
      var box = document.getElementById('wfConsent'), sv = document.querySelector('[data-wf="save"]');
      if (box && sv) { if (window.DSCommunityConsent) DSCommunityConsent.mount(box, function (on) { sv.disabled = !on; }); else sv.disabled = true; }
    };
    stopPoll(); st.chat = null; draw();
    load().then(draw);
  }
  function redraw() { if (!st.chat) open(); }
  function act(fn, body, ok, after) {
    if (st.busy) return; st.busy = true;
    rpc(fn, body).then(function (r) { st.busy = false; if (ok) toast(ok); return (after ? after(r) : load().then(open)); })
      .catch(function (e) { st.busy = false; toast(msg(e), 'err'); });
  }

  /* ---- 쪽지 ---- */
  function stopPoll() { if (st.timer) { clearInterval(st.timer); st.timer = null; } }
  function chatHtml(list) {
    return list.length ? list.map(function (m) {
      var d = new Date(m.at); var t = (d.getMonth() + 1) + '/' + d.getDate() + ' ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
      return '<div style="display:flex;justify-content:' + (m.mine ? 'flex-end' : 'flex-start') + ';margin:6px 0"><div style="max-width:78%;padding:8px 11px;border-radius:12px;font-size:13px;line-height:1.5;white-space:pre-wrap;word-break:break-word;background:' + (m.mine ? 'var(--accent, #2f6f4f)' : 'var(--bg-2, #eef0ee)') + ';color:' + (m.mine ? '#fff' : 'inherit') + '">' + esc(m.body) + '<div style="font-size:10px;opacity:.65;margin-top:3px">' + t + '</div></div></div>';
    }).join('') : '<div class="empty" style="padding:20px"><p>첫 쪽지를 보내 보시길 바랍니다.</p></div>';
  }
  function refreshChat() {
    if (!st.chat) return;
    rpc('walk_msg_list', { _handle: st.chat }).then(function (list) {
      var box = document.getElementById('wfThread'); if (!box) return;
      var atEnd = box.scrollTop + box.clientHeight >= box.scrollHeight - 30;
      box.innerHTML = chatHtml(list || []); if (atEnd || !box.dataset.init) { box.scrollTop = box.scrollHeight; box.dataset.init = '1'; }
    }).catch(function () {});
  }
  function openChat(h) {
    var f = st.friends.filter(function (x) { return x.handle === h; })[0] || { handle: h, pet_name: h };
    st.chat = h;
    openModal('<div class="m-head"><div><h3>' + esc(f.pet_name) + ' 쪽지</h3><div class="s">@' + esc(h) + ' · 서로 수락한 친구끼리만 · 개인정보(전화·주소)는 적지 마시길 바랍니다</div></div><button class="icon-btn x" data-wf="back">✕</button></div>' +
      '<div class="m-body"><div id="wfThread" style="max-height:48vh;overflow:auto;padding:4px 2px"></div></div>' +
      '<div class="m-foot"><input class="input" id="wfBody" maxlength="300" style="flex:1" placeholder="쪽지 (300자 이내)"><button class="btn btn-primary" data-wf="send">보내기</button></div>');
    refreshChat(); stopPoll(); st.timer = setInterval(refreshChat, 15000);
  }

  /* ---- 산책 기록에서 친구 선택 ---- */
  function ownOthers() {
    return (window.S && Array.isArray(S.pets) ? S.pets : []).filter(function (p) { return p && p.id && p.id !== S.activePetId; });
  }
  function pickerHtml() {
    var h = '', own = ownOthers(), me = (S.pet && S.pet.name) || '이 아이';
    var chip = function (attrs, label, on, lock) {
      return '<button type="button" class="wf-tag' + (on ? ' on' : '') + '"' + (lock ? ' disabled' : '') + ' ' + attrs + ' aria-pressed="' + (on ? 'true' : 'false') + '">' + (on ? '✓ ' : '+ ') + esc(label) + '</button>';
    };
    h += '<div class="field" style="margin-top:10px"><label>함께한 반려동물 <span style="font-weight:400;color:var(--ink-3);font-size:11px">— 눌러서 고르시길 바랍니다 · 고른 아이 모두의 산책 기록에 남습니다</span></label><div class="wf-tags">' +
      chip('', me + ' (이 기록)', true, true) +
      own.map(function (p) { return chip('data-wf="own" data-id="' + esc(p.id) + '" data-p="' + esc(p.name || '이름 없음') + '"', p.name || '이름 없음', false); }).join('') + '</div>' +
      (own.length ? '' : '<div class="tiny muted" style="margin-top:6px">프로필에 다른 반려동물을 추가하면 여기서 함께 고를 수 있습니다.</div>') + '</div>';
    var fri = st.friends.filter(function (f) { return f.state === 'friend'; });
    if (fri.length) {
      h += '<div class="field" style="margin-top:10px"><label>함께한 산책 친구 <span style="font-weight:400;color:var(--ink-3);font-size:11px">— 선택 · 친구 기록에는 남지 않고, 파티에 공유하면 파티원에게 보입니다</span></label><div class="wf-tags">' +
        fri.map(function (f) { return chip('data-wf="pick" data-h="' + esc(f.handle) + '" data-p="' + esc(f.pet_name) + '"', f.pet_name, false); }).join('') + '</div></div>';
    }
    return h;
  }
  function mountPicker() {
    st.picked = []; st.ownPicked = [];
    var box = document.getElementById('wfPick'); if (!box) return;
    var draw = function () { box.innerHTML = pickerHtml(); };
    draw();
    if (!st.loaded) load().then(draw);
  }
  /* 함께 산책한 우리 아이: 같은 산책을 그 아이의 기록에도 남깁니다(같은 묶음 번호) */
  function applyOwn(w) {
    if (!st.ownPicked || !st.ownPicked.length) return;
    var grp = 'g' + Math.random().toString(36).slice(2, 9);
    w.grp = grp; w.alsoPets = st.ownPicked.map(function (x) { return x.p; });
    st.ownPicked.forEach(function (x) {
      S.store = S.store || {};
      var b = S.store[x.id] = S.store[x.id] || {};
      b.walks = b.walks || [];
      var copy = JSON.parse(JSON.stringify(w));
      copy.id = uid(); copy.alsoPets = [(S.pet && S.pet.name) || ''].concat(st.ownPicked.filter(function (y) { return y.id !== x.id; }).map(function (y) { return y.p; })).filter(Boolean);
      delete copy.with; b.walks.push(copy);
    });
    st.ownPicked = [];
  }

  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-wf]'); if (!el) return;
    var a = el.dataset.wf, h = el.dataset.h;
    if (a === 'unblock') e.preventDefault();
    if (a === 'open') { open(); }
    else if (a === 'save') {
      if (!st.profile && !(window.DSCommunityConsent && DSCommunityConsent.checked())) { toast('동의 항목에 체크해 주시길 바랍니다', 'err'); return; }
      act('walk_profile_save', { _handle: ($('#wfHandle').value || '').trim(), _pet_name: ($('#wfPet').value || '').trim(), _species: $('#wfSp').value, _size: $('#wfSize').value, _bio: $('#wfBio').value, _listed: false }, '프로필을 저장했습니다', function () { return load().then(function () { open(); try { window.dispatchEvent(new Event('wf:profile')); } catch (e) {} }); });
    }
    else if (a === 'del-profile') { if (window.confirm('프로필을 삭제하시겠습니까? 친구 목록과 쪽지도 함께 삭제됩니다.')) act('walk_profile_delete', {}, '프로필을 삭제했습니다', function () { return load().then(function () { open(); try { window.dispatchEvent(new Event('wf:profile')); } catch (e) {} }); }); }
    else if (a === 'search') {
      var q = ($('#wfQ').value || '').trim(); st.q = q;
      if (q.length < 2) { toast('별명을 2자 이상 입력해 주시길 바랍니다'); return; }
      rpc('walk_search', { _q: q }).then(function (r) { st.results = r || []; open(); }).catch(function (er) { toast(msg(er), 'err'); });
    }
    else if (a === 'req') { act('walk_request', { _handle: h }, '친구 요청을 보냈습니다', function () { return rpc('walk_search', { _q: st.q }).then(function (r) { st.results = r || []; return load().then(open); }); }); }
    else if (a === 'acc') { act('walk_respond', { _handle: h, _accept: true }, '산책 친구가 됐습니다', function () { st.results = null; return load().then(open); }); }
    else if (a === 'rej') { act('walk_respond', { _handle: h, _accept: false }, '요청을 거절했습니다'); }
    else if (a === 'chat') { openChat(h); }
    else if (a === 'back') { stopPoll(); st.chat = null; load().then(open); }
    else if (a === 'send') {
      var inp = $('#wfBody'); var b = (inp.value || '').trim(); if (!b) return;
      if (window.DS_GUARD) { var _g = DS_GUARD.screen([b]); if (!_g.ok) { toast(_g.message, 'err'); return; } b = _g.values[0]; }
      inp.value = '';
      rpc('walk_msg_send', { _handle: st.chat, _body: b }).then(refreshChat).catch(function (er) { inp.value = b; toast(msg(er), 'err'); });
    }
    else if (a === 'more') {
      var c = window.prompt('1 = 친구 끊기 · 2 = 차단 · 3 = 신고(자동 차단)\n번호를 입력해 주시길 바랍니다', '');
      if (c === '1') { if (window.confirm('친구를 끊으면 쪽지도 모두 삭제됩니다.')) act('walk_unfriend', { _handle: h }, '친구를 끊었습니다'); }
      else if (c === '2') { if (window.confirm('차단하면 서로 검색·요청·쪽지를 할 수 없습니다.')) act('walk_block', { _handle: h }, '차단했습니다'); }
      else if (c === '3') { var rs = window.prompt('신고 이유를 간단히 입력해 주시길 바랍니다', '') || ''; act('walk_report', { _handle: h, _reason: rs }, '신고했고, 자동으로 차단했습니다'); }
    }
    else if (a === 'unblock') { act('walk_unblock', { _handle: h }, '차단을 해제했습니다'); }
    else if (a === 'fillpet') {
      var pp = (S.pets || []).filter(function (x) { return x.id === el.dataset.id; })[0];
      if (pp) { var fn = $('#wfPet'), fs = $('#wfSp'); if (fn) fn.value = pp.name || ''; if (fs) fs.value = pp.species === 'cat' ? 'cat' : pp.species === 'other' ? 'other' : 'dog'; toast((pp.name || '') + ' 정보를 불러왔습니다. 저장을 눌러 주시길 바랍니다'); }
    }
    else if (a === 'own') {
      var onO = el.getAttribute('aria-pressed') !== 'true';
      el.setAttribute('aria-pressed', onO ? 'true' : 'false'); el.className = 'wf-tag' + (onO ? ' on' : ''); el.textContent = (onO ? '✓ ' : '+ ') + el.dataset.p;
      st.ownPicked = (st.ownPicked || []).filter(function (x) { return x.id !== el.dataset.id; });
      if (onO) st.ownPicked.push({ id: el.dataset.id, p: el.dataset.p });
    }
    else if (a === 'pick') {
      var on = el.getAttribute('aria-pressed') !== 'true';
      el.setAttribute('aria-pressed', on ? 'true' : 'false'); el.className = 'wf-tag' + (on ? ' on' : ''); el.textContent = (on ? '✓ ' : '+ ') + el.dataset.p;
      st.picked = st.picked.filter(function (x) { return x.h !== h; });
      if (on) st.picked.push({ h: h, p: el.dataset.p });
    }
  });
  document.addEventListener('click', function (e) { if (e.target.closest('[data-act="close-modal"]')) { stopPoll(); st.chat = null; } });
  document.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target && e.target.id === 'wfBody') { e.preventDefault(); var b = document.querySelector('[data-wf="send"]'); if (b) b.click(); } });

  window.WalkFriends = {
    open: open, mountPicker: mountPicker,
    picked: function () { return st.picked.map(function (x) { return { h: x.h, p: x.p }; }); },
    applyOwn: applyOwn,
    tags: function (w) {
      return (w && w.alsoPets || []).map(function (n) { return '<span class="tag n" style="margin-left:4px">' + esc(n) + '와 함께</span>'; }).join('') +
        (w && Array.isArray(w.with) ? w.with : []).map(function (x) { return '<span class="tag g" style="margin-left:4px">' + esc(x.p || x.h) + '와 함께</span>'; }).join('');
    }
  };
})();
