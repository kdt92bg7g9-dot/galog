/* Workout — 함께 운동(파티): 「내 계정 > 함께 쓰기」에서 서로 Workout 공유를 켠 연결 사용자끼리만 초대·참여하고,
   지금 하는 종목·세트·경과 시간(상태 한 줄)을 약 6초마다 갱신해 보여 줍니다(화면이 켜져 있을 때만).
   · 이메일·몸 기록·식단은 공유되지 않습니다. 공유를 끄거나 연결을 끊으면 해당 사용자와의 파티에서 자동으로 나가집니다.
   · 데이터는 DATASMITH 서버(Supabase)에만 저장되고 외부 서비스·API 를 호출하지 않습니다. 서버 함수 wk_party_* (sql/1030) 로만 접근합니다. */
(function () {
  'use strict';
  var C = window.WK_CORE; if (!C) return;
  var S = C.S, esc = C.esc, ACT = C.ACT, toast = C.toast;
  var P = S.party = { list: [], miss: false, loaded: false, open: null, detail: null, sig: '', pushedOn: false, listAt: 0 };
  var BEAT = 6000;
  function rpc(fn, args) { return Promise.resolve(S.sb.rpc(fn, args || {})); }
  function human(e) {
    var m = String(e && (e.message || e) || '');
    if (/NOT_LINKED/.test(m)) return '서로 Workout 공유를 켠 연결 사용자만 함께할 수 있습니다. 내 계정 > 함께 쓰기에서 확인해 주시길 바랍니다.';
    if (/PARTY_ENDED/.test(m)) return '이미 끝난 파티입니다.';
    if (/TOO_MANY_PARTIES/.test(m)) return '진행 중인 내 파티는 3개까지 만들 수 있습니다.';
    if (/TOO_MANY/.test(m)) return '한 파티에는 본인 포함 8명까지 초대할 수 있습니다.';
    if (/NO_INVITEE/.test(m)) return '함께할 사람을 한 명 이상 골라 주시길 바랍니다.';
    if (/NOT_MEMBER/.test(m)) return '이 파티에 참여한 사람이 아닙니다.';
    return '처리하지 못했습니다. 잠시 뒤에 다시 해 주시길 바랍니다.';
  }
  function sec2(s) { return C.clock(s); }
  function ago(iso) { if (!iso) return null; var d = (Date.now() - new Date(iso).getTime()) / 1000; return isFinite(d) ? d : null; }

  /* ---------- 내 상태(진행 중인 운동에서 자동 계산) ---------- */
  function myState() {
    var D = S.draft; if (!D) return { on: false };
    var st = { on: true, sport: C.SPORT_KO[D.sport] || '', sec: Math.max(0, Math.floor((Date.now() - D.started) / 1000)) };
    var q = D.queue && D.queue[D.qi];
    if (q) { st.ex = q.name; st.setNo = D.setNo; st.setTotal = q.sets; st.doneSets = D.queue.slice(0, D.qi).reduce(function (a, x) { return a + x.sets; }, 0) + (D.setNo - 1); }
    return st;
  }

  /* ---------- 불러오기 ---------- */
  function load() {
    return rpc('wk_party_list').then(function (r) {
      if (r.error) { P.miss = C.isMissing(r.error); P.list = []; }
      else { P.miss = false; P.list = Array.isArray(r.data) ? r.data : []; }
      P.loaded = true; P.listAt = Date.now();
    }).catch(function () { P.loaded = true; });
  }
  function loadDetail(id, quiet) {
    return rpc('wk_party_get', { p_party: id }).then(function (r) {
      if (r.error) { if (!quiet) toast(human(r.error), true); if (/NOT_MEMBER/.test(String(r.error.message))) { P.open = null; P.detail = null; load().then(function () { if (S.tab === 'party') C.render(); }); } return false; }
      var sig = JSON.stringify(r.data && r.data.members && r.data.members.map(function (m) { return [m.user_id, m.status, m.state, m.cheers]; })) + (r.data && r.data.live);
      var same = sig === P.sig; P.sig = sig; P.detail = r.data; return same;
    });
  }
  function joined() { return P.list.filter(function (p) { return p.status === 'joined'; }).slice(0, 3); }

  /* ---------- 대시보드 카드 ---------- */
  function dashCard() {
    if (P.miss) return '<div class="card"><h2 data-fold-label="함께 운동">함께 운동</h2><p class="sub">함께 운동 저장소를 준비하고 있습니다. 준비되면 바로 쓸 수 있습니다.</p></div>';
    var inv = P.list.filter(function (p) { return p.status === 'invited'; }).length, live = joined().length;
    return '<div class="card"><h2 data-fold-label="함께 운동">함께 운동' + (inv ? ' <span class="badge live">초대 ' + inv + '</span>' : '') + '</h2><p class="sub">내 계정에서 연결한 사람과 지금 하는 운동을 거의 실시간으로 보며 같이 운동합니다.' + (live ? ' 참여 중인 파티 ' + live + '개' : '') + '</p>'
      + '<button class="btn pri" data-act="partyOpenList" style="width:100%">함께 운동 열기</button></div>';
  }

  /* ---------- 화면 ---------- */
  function memberLine(m) {
    var s = m.state || {}, a = ago(m.state_at);
    if (m.status === 'invited') return '<span class="sub">초대 대기 중</span>';
    if (!s.on) return '<span class="sub">쉬는 중 · 아직 운동을 시작하지 않았습니다</span>';
    if (a != null && a > 120) return '<span class="sub">잠시 멈춤 (연결이 끊겼을 수 있습니다)</span>';
    var bits = [];
    if (s.ex) bits.push(esc(s.ex));
    if (s.setTotal) bits.push((s.setNo || 1) + '/' + s.setTotal + '세트');
    if (s.sport && !s.ex) bits.push(esc(s.sport));
    if (s.sec != null) bits.push(sec2(s.sec + (a != null && a < 120 ? a : 0)));
    return '<span class="badge live">운동 중</span> <span>' + bits.join(' · ') + '</span>';
  }
  function viewDetail() {
    var d = P.detail, h = '<div class="crumb2"><button class="btn sm" data-act="partyBack">‹ 함께 운동</button><b>' + esc(d ? d.title : '파티') + '</b></div>';
    if (!d) return h + '<div class="skel">불러오는 중…</div>';
    var ms = d.members || [], joinedN = ms.filter(function (m) { return m.status === 'joined'; }).length, onN = ms.filter(function (m) { return m.status === 'joined' && m.state && m.state.on; }).length;
    var me = ms.filter(function (m) { return m.is_me; })[0], host = me && me.is_host;
    h += '<div class="card"><div class="li" style="border:0;padding:0"><div><b>' + joinedN + '명 참여 · ' + onN + '명 운동 중</b><div class="sub">약 6초마다 갱신됩니다' + (d.live ? '' : ' · 종료된 파티') + '</div></div></div>';
    if (d.live && me && me.status === 'joined') h += '<p class="sub" style="margin-top:8px">내가 운동을 시작하면 종목·세트·경과 시간이 자동으로 파티원에게 보입니다. 이메일·몸 기록·식단은 보이지 않습니다.</p>';
    h += '</div>';
    h += '<div class="card"><h2>참여자</h2><div class="list">' + ms.map(function (m) {
      var cheerBtn = d.live && !m.is_me && m.status === 'joined' && me && me.status === 'joined' ? '<button class="btn sm" data-act="partyCheer" data-v="' + esc(m.user_id) + '">응원 ' + (m.cheers || 0) + '</button>' : (m.cheers ? '<span class="sub">응원 ' + m.cheers + '</span>' : '');
      return '<div class="li"><div style="min-width:0"><b>' + (m.is_me ? '나' : esc(m.name)) + '</b>' + (m.is_host ? ' <span class="badge">주최</span>' : '') + '<div style="margin-top:3px">' + memberLine(m) + '</div></div><div>' + cheerBtn + '</div></div>';
    }).join('') + '</div></div>';
    if (me && me.status === 'invited' && d.live) h += '<div class="card"><h2>초대받았습니다</h2><p class="sub">참여하면 내가 운동하는 동안의 종목·세트·경과 시간이 파티원에게 보입니다.</p><div class="row"><button class="btn" data-act="partyNo" data-v="' + esc(d.id) + '">거절</button><button class="btn pri" data-act="partyYes" data-v="' + esc(d.id) + '">참여하기</button></div></div>';
    if (me && me.status === 'joined' && d.live) h += '<div class="row" style="justify-content:space-between"><button class="btn" data-act="partyLeave" data-v="' + esc(d.id) + '">파티에서 나가기</button>' + (host ? '<button class="btn dng" data-act="partyEnd" data-v="' + esc(d.id) + '">파티 종료</button>' : '') + '</div>';
    return h;
  }
  function viewList() {
    var h = '<div class="crumb2"><button class="btn sm" data-act="tab" data-v="dash">‹ 대시보드</button><b>함께 운동</b></div>';
    if (P.miss) return h + '<div class="card"><h2>함께 운동 저장소를 준비하고 있습니다</h2><p class="sub">준비되면 바로 쓸 수 있습니다. 문의: ' + 'datasmith' + '</p></div>';
    var inv = P.list.filter(function (p) { return p.status === 'invited'; }), mine = P.list.filter(function (p) { return p.status === 'joined'; });
    if (inv.length) h += '<div class="card"><h2>초대받았습니다</h2><div class="list">' + inv.map(function (p) {
      return '<div class="li"><div><b>' + esc(p.title) + '</b><div class="sub">' + esc(p.host_name) + '님의 초대</div></div><div class="row" style="margin:0"><button class="btn sm" data-act="partyNo" data-v="' + esc(p.id) + '">거절</button><button class="btn sm pri" data-act="partyYes" data-v="' + esc(p.id) + '">참여</button></div></div>';
    }).join('') + '</div></div>';
    h += '<div class="card"><h2>진행 중인 파티</h2>' + (mine.length ? '<div class="list">' + mine.map(function (p) {
      return '<div class="li tap" tabindex="0" data-act="partyOpen" data-v="' + esc(p.id) + '"><div><b>' + esc(p.title) + '</b><div class="sub">' + (p.is_host ? '내가 연 파티' : esc(p.host_name) + '님의 파티') + ' · ' + p.joined + '명 참여</div></div><div class="chev" aria-hidden="true">›</div></div>';
    }).join('') + '</div>' : '<p class="sub">진행 중인 파티가 없습니다.</p>') + '<button class="btn pri" data-act="partyNew" style="width:100%;margin-top:10px">+ 새 함께 운동 만들기</button></div>';
    h += '<div class="card"><h2>이용 안내</h2><ul class="ins"><li>함께 운동은 <b>내 계정 &gt; 함께 쓰기</b>에서 서로 Workout 공유를 켠 연결 사용자끼리만 할 수 있습니다.</li><li>보이는 것은 표시 이름, 지금 하는 종목·세트·경과 시간뿐입니다. 이메일·몸 기록·식단은 보이지 않습니다.</li><li>공유를 끄거나 연결을 끊으면 그 사람과의 파티에서 자동으로 나가집니다. 파티는 12시간이 지나면 끝납니다.</li><li>화면을 켜 둔 동안 약 6초마다 갱신되며, 운동 기록 자체는 파티에 올라가지 않습니다.</li></ul></div>';
    return h;
  }
  function view() { return P.open ? viewDetail() : viewList(); }

  /* ---------- 동작 ---------- */
  function enter(id) { P.open = id || null; P.detail = null; P.sig = ''; S.tab = 'party'; C.render(); window.scrollTo(0, 0); load().then(function () { if (S.tab === 'party' && !P.open) C.render(); }); if (id) loadDetail(id).then(function () { if (S.tab === 'party' && P.open === id) C.render(); }); }
  ACT.partyOpenList = function () { enter(null); };
  ACT.partyOpen = function (b) { enter(b.getAttribute('data-v')); };
  ACT.partyBack = function () { P.open = null; P.detail = null; C.render(); load().then(function () { if (S.tab === 'party' && !P.open) C.render(); }); };
  ACT.partyNew = function () {
    rpc('ds_link_list').then(function (r) {
      if (r.error) return toast('연결 정보를 불러오지 못했습니다. 잠시 뒤에 다시 해 주시길 바랍니다.', true);
      var all = (r.data || []).filter(function (x) { return x.status === 'accepted'; });
      var ok = all.filter(function (x) { return x.my && x.my.workout && x.their && x.their.workout; });
      var pend = all.length - ok.length, picked = [];
      if (!ok.length) return C.sheet('<h2>함께할 사람이 없습니다</h2><p>함께 운동은 <b>내 계정 &gt; 함께 쓰기</b>에서 연결한 사람과 <b>서로 Workout 공유를 켜면</b> 시작할 수 있습니다.' + (all.length ? ' (연결된 ' + all.length + '명 중 서로 켠 사람이 아직 없습니다)' : '') + '</p><div class="row"><button class="btn" data-m="cancel">닫기</button><a class="btn pri" href="/account.html#share" style="text-decoration:none;display:inline-flex;align-items:center">내 계정으로 이동</a></div>');
      C.sheet('<h2>새 함께 운동</h2><div class="fld"><label for="pt-t">파티 이름 (선택)</label><input class="in" id="pt-t" data-f="title" maxlength="30" placeholder="예: 저녁 가슴 운동"></div><div class="fld"><label>함께할 사람 (최대 7명)</label>' + ok.map(function (x, i) { return '<label style="display:flex;align-items:center;gap:10px;padding:10px 0;min-height:44px"><input type="checkbox" class="pt-c" value="' + esc(x.other_id) + '" style="width:20px;height:20px;flex:0 0 20px"><span>' + esc(x.name) + '</span></label>'; }).join('') + (pend ? '<p class="sub">연결된 ' + pend + '명은 서로 Workout 공유를 켜면 초대할 수 있습니다.</p>' : '') + '</div><p class="sub">초대받은 사람이 수락하면, 운동하는 동안의 종목·세트·경과 시간이 파티원에게 보입니다.</p><div class="row"><button class="btn" data-m="cancel">취소</button><button class="btn pri" data-m="ok">초대하기</button></div>', function (v) {
        picked = [].slice.call(document.querySelectorAll('.pt-c:checked')).map(function (c) { return c.value; });
        if (!picked.length) { toast('함께할 사람을 한 명 이상 골라 주시길 바랍니다', true); return false; }
        if (picked.length > 7) { toast('최대 7명까지 초대할 수 있습니다', true); return false; }
        return true;
      }).then(function (v) {
        if (!v) return;
        rpc('wk_party_create', { p_title: v.title || '', p_sport: '', p_invitees: picked }).then(function (q) {
          if (q.error) return toast(human(q.error), true);
          toast('초대를 보냈습니다'); load().then(function () { enter(q.data); });
        });
      });
    });
  };
  ACT.partyYes = function (b) {
    var id = b.getAttribute('data-v');
    C.confirmDlg('함께 운동에 참여하시겠습니까?', '참여하면 내가 운동하는 동안의 <b>종목·세트·경과 시간</b>이 파티원에게 보입니다. 이메일·몸 기록·식단은 보이지 않고, 언제든 나갈 수 있습니다.', '참여하기').then(function (ok) {
      if (!ok) return;
      rpc('wk_party_respond', { p_party: id, p_accept: true }).then(function (q) { if (q.error) return toast(human(q.error), true); toast('참여했습니다'); load().then(function () { enter(id); }); });
    });
  };
  ACT.partyNo = function (b) { rpc('wk_party_respond', { p_party: b.getAttribute('data-v'), p_accept: false }).then(function (q) { if (q.error) return toast(human(q.error), true); toast('거절했습니다'); P.open = null; load().then(function () { C.render(); }); }); };
  ACT.partyLeave = function (b) {
    var id = b.getAttribute('data-v');
    C.confirmDlg('파티에서 나가시겠습니까?', '나가면 내 운동 현황이 더 이상 보이지 않습니다. 내가 만든 파티라면 파티가 함께 끝납니다.', '나가기', true).then(function (ok) { if (!ok) return; rpc('wk_party_leave', { p_party: id }).then(function (q) { if (q.error) return toast(human(q.error), true); P.open = null; P.detail = null; load().then(function () { C.render(); }); }); });
  };
  ACT.partyEnd = function (b) {
    var id = b.getAttribute('data-v');
    C.confirmDlg('파티를 끝내시겠습니까?', '모든 참여자에게 파티가 끝납니다. 운동 기록은 그대로 남습니다.', '파티 종료', true).then(function (ok) { if (!ok) return; rpc('wk_party_end', { p_party: id }).then(function (q) { if (q.error) return toast(human(q.error), true); P.open = null; P.detail = null; load().then(function () { C.render(); }); }); });
  };
  ACT.partyCheer = function (b) {
    var to = b.getAttribute('data-v'); if (!P.open) return; b.disabled = true;
    rpc('wk_party_cheer', { p_party: P.open, p_to: to }).then(function (q) { if (q.error) toast(human(q.error), true); return loadDetail(P.open, true); }).then(function () { if (S.tab === 'party' && !document.querySelector('.ov')) C.render(); });
  };

  /* ---------- 주기 갱신 (화면이 보일 때만) ---------- */
  var tick = 0;
  setInterval(function () {
    if (document.hidden || P.miss || !S.sb || !S.uid) return;
    tick++;
    var js = joined();
    if (js.length) {
      var on = !!S.draft;
      if (on || P.pushedOn) { var st = myState(); js.forEach(function (p) { rpc('wk_party_update', { p_party: p.id, p_state: st }); }); P.pushedOn = on; }
    }
    if (S.tab === 'party' && P.open && !S.draft && !document.querySelector('.ov')) {
      var id = P.open; loadDetail(id, true).then(function (same) { if (same !== true && S.tab === 'party' && P.open === id && !document.querySelector('.ov')) { var y = window.scrollY; C.render(); window.scrollTo(0, y); } });
    } else if (tick % 5 === 0 && Date.now() - P.listAt > 25000) {
      load().then(function () { if (!S.draft && (S.tab === 'dash' || (S.tab === 'party' && !P.open)) && !document.querySelector('.ov')) C.render(); });
    }
  }, BEAT);

  window.WK_PARTY = { load: load, dashCard: dashCard, view: view, _state: myState };
})();
