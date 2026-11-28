/* 케어센터 전용관(준비 중 · 2026-11-27 대표 지시)
   「기능은 만들어 두되 이용자에게는 접근 권한이 없다고 · 케어센터 등록은 팀에 메신저로 문의 · 최고관리자가 권한 설정」
   - 케어센터는 아이 · 반려동물 · 어르신 가운데 하나 이상을 돌보는 전문 기관. 사람마다 · 종류마다 보기 · 등록 · 수정 권한(admin-care-centers.html).
   - 문지기: 서버 ds_care_me() — 권한이 없거나(대부분의 이용자) 아직 열지 않은 센터면 「준비 중 · 접근 권한 없음」과 문의 단추만 보입니다.
     준비 중인 동안 실제로 쓸 수 있는 사람은 권한을 받은 시험 계정뿐입니다(서버가 막음 — sql/1257).
   - 권한이 있으면: 돌봄 대상 목록 · 날짜별 기록(식사 · 활동 · 투약 · 건강 · 특이사항). 단추는 권한대로만 보입니다(서버도 다시 확인).
   - 진단 · 약의 양 권유를 하지 않습니다. 사용자가 쓴 글자는 esc() 로 거릅니다. */
(function () {
  'use strict';
  var KAKAO = 'https://open.kakao.com/o/gDLMkVXi', KAKAO_PW = '1118';
  var KIND = { baby: ['아이', '#8C4A5E', 'baby'], pet: ['반려동물', '#3C5A73', 'paw'], parent: ['어르신', '#5E7A4C', 'heart'] };
  var ORDER = ['pet', 'baby', 'parent'];
  var LOGK = { meal: ['식사', 'bowl'], play: ['활동', 'walk'], med: ['투약', 'pill'], health: ['건강', 'temp'], note: ['특이사항', 'note'] };
  var S = { sb: null, me: null, c: null, k: '', day: '', people: [], logs: [], ed: null };
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function dk(t) { var d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function icon(k, s) { return window.GR ? GR.icon(k, s || 18) : ''; }
  function toast(m) { var t = $('toast'); if (!t) return; t.textContent = m; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(function () { t.classList.remove('on'); }, 2400); }
  function errText(e) { var m = String((e && e.message) || e || ''); return /FORBIDDEN/.test(m) ? '이 일을 할 권한이 없습니다' : /INVALID_NAME/.test(m) ? '이름을 확인해 주시길 바랍니다' : '잠시 뒤 다시 해 주시길 바랍니다'; }
  function can(need) { var p = S.c && S.c.perms && S.c.perms[S.k]; return !!(p && p[need]); }

  /* ---------- 준비 중 · 접근 권한 없음 ---------- */
  function gate() {
    $('cc').innerHTML = '<section class="cc-hero"><span class="cc-badge">준비 중</span><h1>케어센터 전용관</h1><p>아이 · 반려동물 · 어르신을 돌보는 전문 케어센터가 보호자와 기록을 나누는 공간입니다.</p></section>'
      + '<div class="cc-kinds">' + ORDER.map(function (k) { return '<span style="--c:' + KIND[k][1] + '"><i>' + icon(KIND[k][2], 22) + '</i><b>' + KIND[k][0] + '</b><small>전문 케어센터</small></span>'; }).join('') + '</div>'
      + '<div class="card cc-lock"><b>지금은 접근 권한이 없습니다</b><span class="sub">케어센터 등록은 가록 팀에 문의해 주시길 바랍니다. 확인 뒤 권한을 열어 드립니다.</span>'
      + '<div class="cc-two"><a class="btn cc-kakao" href="' + KAKAO + '" target="_blank" rel="noopener">카카오톡으로 문의</a><button type="button" class="btn ghost" data-cc-chat="1">가록 1:1 문의</button></div>'
      + '<span class="sub cc-pw">카카오톡 오픈채팅 참여 코드 ' + KAKAO_PW + '</span></div>';
  }

  /* ---------- 권한이 있는 경우 ---------- */
  function draw() {
    var c = S.c, ks = ORDER.filter(function (k) { return c.kinds.indexOf(k) >= 0 && c.perms && c.perms[k] && c.perms[k].v; });
    if (!ks.length) return gate();
    if (ks.indexOf(S.k) < 0) S.k = ks[0];
    var T = dk(Date.now()), byP = {};
    S.logs.forEach(function (l) { (byP[l.person_id] = byP[l.person_id] || []).push(l); });
    var h = '<div class="cc-top"><div><span class="cc-badge">준비 중 · 시험</span><h1>' + esc(c.name) + '</h1></div>'
      + (S.me.length > 1 ? '<select id="ccPick" aria-label="케어센터 고르기">' + S.me.map(function (x) { return '<option value="' + esc(x.id) + '"' + (x.id === c.id ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('') + '</select>' : '') + '</div>'
      + '<div class="cc-tabs" role="tablist">' + ks.map(function (k) { return '<button type="button" role="tab" aria-selected="' + (k === S.k) + '" data-cc-k="' + k + '" style="--c:' + KIND[k][1] + '">' + icon(KIND[k][2], 16) + ' ' + KIND[k][0] + '</button>'; }).join('') + '</div>'
      + '<div class="cc-day"><button type="button" data-cc-day="-1" aria-label="전날">‹</button><b>' + (S.day === T ? '오늘' : esc(+S.day.slice(5, 7) + '.' + +S.day.slice(8, 10))) + '</b><button type="button" data-cc-day="1" aria-label="다음 날"' + (S.day >= T ? ' disabled' : '') + '>›</button></div>'
      + '<div class="cc-sum"><span><b>' + S.people.length + '</b><small>돌봄 대상</small></span><span><b>' + S.logs.length + '</b><small>기록</small></span><span><b>' + S.people.filter(function (p) { return !byP[p.id]; }).length + '</b><small>기록 없음</small></span></div>';
    if (!S.people.length) h += '<div class="card"><b>아직 돌봄 대상이 없습니다</b><span class="sub">' + (can('a') ? '맡은 ' + KIND[S.k][0] + '을 등록하면 날마다 기록을 남길 수 있습니다.' : '등록 권한이 있는 분이 대상을 등록하면 여기에 보입니다.') + '</span></div>';
    else h += S.people.map(function (p) {
      var L = byP[p.id] || [];
      return '<div class="card cc-p" style="--c:' + KIND[S.k][1] + '"><div class="cc-ph"><span class="av">' + esc(String(p.name).slice(0, 1)) + '</span><span class="tx"><b>' + esc(p.name) + '</b>' + (p.note ? '<small>' + esc(p.note) + '</small>' : '') + '</span>'
        + (can('e') ? '<button type="button" class="cc-mini" data-cc-pe="' + esc(p.id) + '">수정</button>' : '') + '</div>'
        + (L.length ? '<div class="cc-logs">' + L.map(function (l) { var g = LOGK[l.k] || LOGK.note; return '<button type="button" class="cc-l"' + (can('e') ? ' data-cc-le="' + esc(l.id) + '"' : ' disabled') + '><i>' + icon(g[1], 15) + '</i><b>' + g[0] + '</b><span>' + esc(l.body || '') + '</span></button>'; }).join('') + '</div>' : '<span class="sub">이날 기록이 없습니다</span>')
        + (can('a') ? '<button type="button" class="btn ghost" data-cc-la="' + esc(p.id) + '">+ 기록</button>' : '') + '</div>';
    }).join('');
    if (can('a')) h += '<button type="button" class="btn sp" data-cc-pa="1">+ ' + KIND[S.k][0] + ' 등록</button>';
    h += '<p class="sub cc-note">권한: ' + ['v', 'a', 'e'].filter(can).map(function (x) { return { v: '보기', a: '등록', e: '수정' }[x]; }).join(' · ') + '. 기록은 보여 주는 것일 뿐 진단하거나 약의 양을 권하지 않습니다.</p>';
    $('cc').innerHTML = h;
    var pk = $('ccPick'); if (pk) pk.onchange = function () { S.c = S.me.filter(function (x) { return x.id === pk.value; })[0]; S.k = ''; load(); };
  }
  async function load() {
    var c = S.c; if (!c) return gate();
    var ks = ORDER.filter(function (k) { return c.kinds.indexOf(k) >= 0 && c.perms && c.perms[k] && c.perms[k].v; }); if (!ks.length) return gate();
    if (ks.indexOf(S.k) < 0) S.k = ks[0];
    try {
      var p = await S.sb.rpc('ds_care_people', { p_center: c.id, p_kind: S.k }); if (p.error) throw p.error;
      var l = await S.sb.rpc('ds_care_logs', { p_center: c.id, p_kind: S.k, p_day: S.day }); if (l.error) throw l.error;
      S.people = p.data || []; S.logs = l.data || []; draw();
    } catch (e) { gate(); }
  }

  /* ---------- 창 ---------- */
  function sheet(title, body) {
    close(); var w = document.createElement('div'); w.id = 'cc-sh'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', title);
    w.innerHTML = '<div class="sh"><div class="hd"><b>' + esc(title) + '</b><button type="button" class="x" data-cc-x="1" aria-label="닫기">×</button></div>' + body + '</div>';
    document.body.appendChild(w); var f = w.querySelector('input,textarea'); if (f) try { f.focus(); } catch (e) {}
  }
  function close() { var w = $('cc-sh'); if (w) w.remove(); }
  function personForm(id) {
    var p = id ? S.people.filter(function (x) { return x.id === id; })[0] : null; S.ed = { t: 'p', id: p ? p.id : null };
    sheet(p ? '돌봄 대상 수정' : KIND[S.k][0] + ' 등록', '<label class="fld"><span>이름</span><input id="ccN" type="text" maxlength="40" placeholder="예: (예시) 하늘반 봄이" value="' + esc(p ? p.name : '') + '"></label>'
      + '<label class="fld"><span>메모 (선택)</span><input id="ccNo" type="text" maxlength="200" placeholder="예: 오후 4시 하원" value="' + esc(p && p.note || '') + '"></label>'
      + '<button type="button" class="btn sp" data-cc-save="1">' + (p ? '저장' : '이대로 등록') + '</button>');
  }
  function logForm(pid, lid) {
    var l = lid ? S.logs.filter(function (x) { return x.id === lid; })[0] : null; if (l) pid = l.person_id;
    var p = S.people.filter(function (x) { return x.id === pid; })[0]; if (!p) return;
    S.ed = { t: 'l', id: l ? l.id : null, p: pid, k: l ? l.k : 'meal', del: false };
    sheet(p.name + (l ? ' · 기록 수정' : ' · 기록'), '<div class="fld"><span>종류</span><div class="seg">' + Object.keys(LOGK).map(function (k) { return '<button type="button" data-cc-lk="' + k + '"' + (S.ed.k === k ? ' class="on"' : '') + '>' + LOGK[k][0] + '</button>'; }).join('') + '</div></div>'
      + '<label class="fld"><span>내용</span><textarea id="ccB" maxlength="500" rows="3" placeholder="예: 점심을 다 먹음">' + esc(l && l.body || '') + '</textarea></label>'
      + '<button type="button" class="btn sp" data-cc-save="1">' + (l ? '저장' : '이대로 저장') + '</button>' + (l ? '<button type="button" class="btn ghost del" data-cc-del="1">삭제</button>' : ''));
  }
  async function save(btn) {
    var e = S.ed; if (!e) return; btn.disabled = true;
    try {
      var r;
      if (e.t === 'p') { var n = ($('ccN').value || '').trim(); if (!n) { btn.disabled = false; return toast('이름을 입력해 주시길 바랍니다'); }
        r = await S.sb.rpc('ds_care_person_save', { p_center: S.c.id, p_kind: S.k, p_id: e.id, p_name: n, p_note: ($('ccNo').value || '').trim() }); }
      else r = await S.sb.rpc('ds_care_log_save', { p_center: S.c.id, p_id: e.id, p_person: e.p, p_d: S.day, p_k: e.k, p_body: ($('ccB').value || '').trim() });
      if (r.error) throw r.error; close(); toast(e.id ? '저장했습니다' : '등록했습니다'); load();
    } catch (er) { btn.disabled = false; toast(errText(er)); }
  }
  async function del(btn) {
    if (!S.ed.del) { S.ed.del = true; btn.textContent = '한 번 더 누르면 삭제'; return; }
    try { var r = await S.sb.rpc('ds_care_log_delete', { p_center: S.c.id, p_id: S.ed.id }); if (r.error) throw r.error; close(); toast('삭제했습니다'); load(); } catch (e) { toast(errText(e)); }
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-cc-chat],[data-cc-k],[data-cc-day],[data-cc-pa],[data-cc-pe],[data-cc-la],[data-cc-le],[data-cc-x],[data-cc-save],[data-cc-del],[data-cc-lk],#cc-sh');
    if (!b) return;
    if (b.id === 'cc-sh') { if (e.target === b) close(); return; }
    if (b.hasAttribute('data-cc-chat')) { if (!(window.DS_CHAT && DS_CHAT.open({ topic: 'etc' }))) location.href = KAKAO; return; }
    if (b.hasAttribute('data-cc-k')) { S.k = b.getAttribute('data-cc-k'); return load(); }
    if (b.hasAttribute('data-cc-day')) { var d = new Date(S.day + 'T12:00:00'); d.setDate(d.getDate() + +b.getAttribute('data-cc-day')); S.day = dk(d); return load(); }
    if (b.hasAttribute('data-cc-pa')) return personForm('');
    if (b.hasAttribute('data-cc-pe')) return personForm(b.getAttribute('data-cc-pe'));
    if (b.hasAttribute('data-cc-la')) return logForm(b.getAttribute('data-cc-la'), '');
    if (b.hasAttribute('data-cc-le')) return logForm('', b.getAttribute('data-cc-le'));
    if (b.hasAttribute('data-cc-x')) return close();
    if (b.hasAttribute('data-cc-save')) return save(b);
    if (b.hasAttribute('data-cc-del')) return del(b);
    if (b.hasAttribute('data-cc-lk') && S.ed) { S.ed.k = b.getAttribute('data-cc-lk'); [].forEach.call(b.parentNode.children, function (x) { x.classList.toggle('on', x === b); }); }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });

  async function boot() {
    S.day = dk(Date.now());
    if (!window.supabase || !window.supabase.createClient) return gate();
    S.sb = window.supabase.createClient('https://rnyfvhttbqkuaixotloc.supabase.co', 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-');
    try {
      var r = await S.sb.rpc('ds_care_me'); if (r.error) throw r.error;
      S.me = (Array.isArray(r.data) ? r.data : []).filter(function (c) { return c && c.usable && c.perms; });
      if (!S.me.length) return gate();
      S.c = S.me[0]; load();
    } catch (e) { gate(); }   /* 서버 준비 전(sql/1257 실행 전)에도 준비 중 화면 */
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
