/* DATASMITH 다이어리 · 메모지 (v3.30.0, 2026-11-15 대표 지시)
   · 다이어리: 날짜별 기분(1~5)과 한 줄(300자) + 그날 기록한 서비스·일정·메모 수를 「오늘의 한 장」으로 모아 봅니다(sql/1162 ds_diary · ds_diary_range).
   · 메모지: 캘린더 메모(ds_calendar_items, kind 'memo')와 같은 자료입니다. 메모판에 붙이면 캘린더에 보이고, 캘린더 메모도 여기 붙습니다.
     알림 받을 때(remind_at)를 정하면 그때 알림함·휴대폰 알림으로 알려 드립니다(5분 간격 확인).
   · 사용자가 쓴 글자는 모두 esc() 로 걸러서 그립니다. 서버 호출은 Supabase 만 씁니다. */
(function () {
  'use strict';
  var SB_URL = 'https://rnyfvhttbqkuaixotloc.supabase.co';
  var SB_KEY = 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-';
  var SVC = { asset: ['가계부', '/asset/'], pet: ['반려동물', '/pet/'], cv: ['이력서', '/cv/#/admin'], workout: ['운동', '/workout/'], envelope: ['경조사', '/envelope/'], business: ['매출·손익', '/business/'], project: ['계획서', '/project/'] };
  var ORDER = ['asset', 'pet', 'cv', 'workout', 'envelope', 'business', 'project'];
  var MOOD = [[1, '힘듦', '#7A8CA8'], [2, '지침', '#9FB4C9'], [3, '보통', '#C9C4B4'], [4, '좋음', '#E8C46A'], [5, '아주 좋음', '#E89A5A']];
  var COLS = [['y', '노랑'], ['p', '분홍'], ['b', '하늘'], ['g', '연두'], ['o', '주황']];
  var DOW = ['일', '월', '화', '수', '목', '금', '토'];
  var S = { sb: null, uid: null, tab: /tab=memo/.test(location.search) ? 'memo' : 'diary', days: [], from: null, notes: [], today: null, busy: false, ready: true };
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ymd(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function addD(s, n) { var d = new Date(s + 'T00:00:00'); d.setDate(d.getDate() + n); return ymd(d); }
  function md(s) { var d = new Date(s + 'T00:00:00'); return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 (' + DOW[d.getDay()] + ')'; }
  function toast(t) { var e = $('dy-msg'); if (e) { e.textContent = t; clearTimeout(e._h); e._h = setTimeout(function () { e.textContent = ''; }, 3500); } }
  function moodOf(n) { return MOOD.filter(function (m) { return m[0] === n; })[0]; }
  function missing(err) { return err && /ds_diary|ds_diary_range|remind_at|color|schema cache|PGRST20[25]|does not exist|42883|42703/i.test(String(err.message || '') + ' ' + String(err.code || '')); }

  function shell() {
    return '<div class="dy-top"><h1>' + (S.tab === 'memo' ? '메모지' : '다이어리') + '</h1><a class="dy-btn" href="/" style="display:inline-flex;align-items:center;text-decoration:none">홈</a></div>'
      + '<div class="dy-tabs" role="tablist"><button type="button" role="tab" data-tab="diary" aria-selected="' + (S.tab === 'diary') + '">다이어리</button><button type="button" role="tab" data-tab="memo" aria-selected="' + (S.tab === 'memo') + '">메모지</button></div>'
      + '<p class="dy-note" id="dy-msg" role="status" aria-live="polite"></p><div id="dy-body"></div>';
  }
  /* 홈 「한 줄로 바로 적기」에서 넘어온 한 줄(2026-11-15): 오늘의 한 장 칸을 채우고, 기분 낱말이 있으면 기분도 골라 둡니다. 저장은 이용자가 누릅니다 */
  function qaFill() {
    var q = null; try { q = JSON.parse(localStorage.getItem('ds.qa') || 'null'); } catch (e) {}
    if (!q || q.svc !== 'diary' || Date.now() - (+q.at || 0) > 120000) return;
    try { localStorage.removeItem('ds.qa'); } catch (e) {}
    var inp = $('dy-line'); if (!inp) return;
    inp.value = String(q.line || q.t || '').slice(0, 300);
    if (q.mood) { var b = document.querySelector('#dy-body [data-mood="' + q.mood + '"]'); if (b) b.click(); }
    try { inp.focus(); } catch (e) {} toast('홈에서 적은 한 줄을 채웠습니다. 저장을 누르시길 바랍니다');
  }
  function draw() { $('app').innerHTML = shell(); if (!S.ready) { $('dy-body').innerHTML = '<div class="dy-card dy-empty">준비 중입니다. 잠시 뒤 다시 열어 주시길 바랍니다.</div>'; return; } if (S.tab === 'memo') drawMemo(); else drawDiary(); }

  /* ---------- 다이어리 ---------- */
  function loadDiary(more) {
    var to = more && S.from ? addD(S.from, -1) : S.today, from = addD(to, -13);
    return S.sb.rpc('ds_diary_range', { p_from: from, p_to: to }).then(function (r) {
      if (r.error) { if (missing(r.error)) S.ready = false; throw r.error; }
      S.days = more ? S.days.concat(r.data || []) : (r.data || []); S.from = from;
    });
  }
  function todayRow() { return S.days.filter(function (d) { return d.day === S.today; })[0] || { day: S.today, svcs: [], ev: 0, memo: 0 }; }
  function chips(d) {
    var h = (d.svcs || []).slice().sort(function (a, b) { return ORDER.indexOf(a) - ORDER.indexOf(b); }).map(function (k) { var v = SVC[k]; return v ? '<a href="' + v[1] + '">' + esc(v[0]) + ' 기록</a>' : ''; }).join('');
    if (d.ev) h += '<span>일정 ' + d.ev + '</span>';
    if (d.memo) h += '<span>메모 ' + d.memo + '</span>';
    return h ? '<div class="dy-chips">' + h + '</div>' : '';
  }
  function drawDiary() {
    var t = todayRow(), mood = t.mood || 0;
    var h = '<div class="dy-card" data-ds-new="2026-11-15"><h2>오늘의 한 장 · ' + esc(md(S.today)) + '</h2><p class="sub">오늘 기분을 고르고 한 줄을 남기면, 오늘 남긴 기록과 함께 한 장으로 모입니다.</p>'
      + '<div class="dy-mood" role="group" aria-label="오늘 기분">' + MOOD.map(function (m) { return '<button type="button" data-mood="' + m[0] + '" aria-pressed="' + (mood === m[0]) + '" style="--m:' + m[2] + '"><i aria-hidden="true"></i>' + m[1] + '</button>'; }).join('') + '</div>'
      + '<input class="dy-line" id="dy-line" maxlength="300" placeholder="오늘을 한 줄로 남겨 보시길 바랍니다" value="' + esc(t.line || '') + '">'
      + '<div class="dy-row"><span class="grow sub">' + ((t.svcs || []).length ? '오늘 남긴 기록' : '오늘은 아직 다른 서비스에 남긴 기록이 없습니다') + '</span><button type="button" class="dy-btn pri" id="dy-save">저장</button></div>'
      + chips(t) + '</div>';
    var past = S.days.filter(function (d) { return d.day !== S.today && (d.mood || d.line || (d.svcs || []).length || d.ev || d.memo); });
    h += past.length ? past.map(function (d) {
      var m = moodOf(d.mood), dt = new Date(d.day + 'T00:00:00');
      return '<div class="dy-card dy-day"><div class="d"><b>' + dt.getDate() + '</b><small>' + (dt.getMonth() + 1) + '월 ' + DOW[dt.getDay()] + '</small></div><div>'
        + (m ? '<span class="m" style="--m:' + m[2] + '"><i aria-hidden="true"></i>' + m[1] + '</span>' : '')
        + (d.line ? '<p class="l">' + esc(d.line) + '</p>' : '') + chips(d)
        + '<div class="dy-row"><span class="grow"></span><button type="button" class="dy-btn" data-edit="' + d.day + '">' + (d.mood || d.line ? '고치기' : '이날 한 줄 남기기') + '</button></div></div></div>';
    }).join('') : '<div class="dy-card dy-empty">지난 2주 동안 남긴 기록이 아직 없습니다. 오늘부터 한 장씩 쌓여 갑니다.</div>';
    h += '<div class="dy-row"><button type="button" class="dy-btn" id="dy-more" style="flex:1">2주 더 보기</button></div>';
    $('dy-body').innerHTML = h;
  }
  function saveDiary(day, mood, line) {
    var row = { user_id: S.uid, day: day, mood: mood || null, line: (line || '').trim().slice(0, 300) || null, updated_at: new Date().toISOString() };
    return S.sb.from('ds_diary').upsert(row, { onConflict: 'user_id,day' }).then(function (r) {
      if (r.error) throw r.error;
      var d = S.days.filter(function (x) { return x.day === day; })[0]; if (d) { d.mood = row.mood; d.line = row.line; } else S.days.unshift({ day: day, mood: row.mood, line: row.line, svcs: [], ev: 0, memo: 0 });
    });
  }
  function editDay(day) {
    var d = S.days.filter(function (x) { return x.day === day; })[0] || {}, mood = d.mood || 0;
    sheet('<h3>' + esc(md(day)) + '</h3><div class="dy-mood" role="group" aria-label="기분">' + MOOD.map(function (m) { return '<button type="button" data-m="' + m[0] + '" aria-pressed="' + (mood === m[0]) + '" style="--m:' + m[2] + '"><i aria-hidden="true"></i>' + m[1] + '</button>'; }).join('') + '</div>'
      + '<label for="ed-line">한 줄</label><input id="ed-line" maxlength="300" value="' + esc(d.line || '') + '"><div class="dy-row"><button type="button" class="dy-btn" data-x="1">닫기</button><span class="grow"></span><button type="button" class="dy-btn pri" id="ed-ok">저장</button></div>',
      function (box, close) {
        box.addEventListener('click', function (e) { var b = e.target.closest('[data-m]'); if (!b) return; mood = +b.getAttribute('data-m'); [].forEach.call(box.querySelectorAll('[data-m]'), function (x) { x.setAttribute('aria-pressed', String(x === b)); }); });
        box.querySelector('#ed-ok').addEventListener('click', function () { saveDiary(day, mood, box.querySelector('#ed-line').value).then(function () { close(); draw(); toast('저장했습니다'); }, function (er) { toast(missing(er) ? '준비 중입니다. 잠시 뒤 다시 해 주시길 바랍니다' : '저장하지 못했습니다. 다시 해 주시길 바랍니다'); }); });
      });
  }

  /* ---------- 메모지(캘린더 메모) ---------- */
  var COLSEL = 'id,day,kind,body,done,color,remind_at,reminded_at,created_at';
  function loadMemo() {
    return S.sb.from('ds_calendar_items').select(COLSEL).eq('kind', 'memo').eq('done', false).gte('day', addD(S.today, -60)).order('day', { ascending: false }).limit(200).then(function (r) {
      if (r.error) { if (missing(r.error)) S.ready = false; throw r.error; }
      S.notes = r.data || [];
    });
  }
  function when(iso) { var d = new Date(iso); return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
  function drawMemo() {
    var h = '<div class="dy-card"><p class="sub" style="margin:0">메모지는 캘린더 메모와 같습니다. 여기 붙이면 캘린더에 보이고, 캘린더에 적은 메모도 여기 붙습니다. 알림 받을 때를 정하면 그때 알려 드립니다.</p></div>'
      + '<div class="pi-board" data-ds-new="2026-11-15"><button type="button" class="pi add" id="pi-add">+ 메모지 붙이기</button>'
      + S.notes.map(function (n, i) {
        var r = ((i * 37) % 7) - 3;
        return '<button type="button" class="pi c-' + (n.color || 'y') + '" data-pi="' + n.id + '" style="--r:' + r + 'deg"><span class="tx">' + esc(n.body || '') + '</span><small>' + esc(md(n.day)) + (n.remind_at ? (n.reminded_at ? ' · 알림 보냄' : ' · 알림 ' + esc(when(n.remind_at))) : '') + '</small></button>';
      }).join('') + '</div>';
    if (!S.notes.length) h += '<p class="dy-empty">아직 붙인 메모지가 없습니다.</p>';
    $('dy-body').innerHTML = h;
  }
  function localDT(iso) { if (!iso) return ''; var d = new Date(iso); return ymd(d) + 'T' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
  function editNote(n) {
    n = n || { id: null, day: S.today, body: '', color: 'y', remind_at: null };
    var col = n.color || 'y';
    sheet('<h3>' + (n.id ? '메모지' : '새 메모지') + '</h3><label for="pi-tx">내용</label><textarea id="pi-tx" maxlength="1000" placeholder="잊지 않을 것을 적어 두시길 바랍니다">' + esc(n.body || '') + '</textarea>'
      + '<label>종이 색</label><div class="pi-cols" role="group" aria-label="종이 색">' + COLS.map(function (c) { return '<button type="button" class="pi c-' + c[0] + '" data-c="' + c[0] + '" aria-label="' + c[1] + '" aria-pressed="' + (col === c[0]) + '" style="min-height:0;padding:0"></button>'; }).join('') + '</div>'
      + '<label for="pi-day">날짜(캘린더에 보일 날)</label><input type="date" id="pi-day" value="' + esc(n.day) + '">'
      + '<label for="pi-rem">알림 받을 때 (선택)</label><input type="datetime-local" id="pi-rem" value="' + esc(localDT(n.remind_at)) + '">'
      + '<p class="dy-note">정한 때부터 5분 안에 홈 알림 센터로 알려 드립니다. 이 기기에서 알림을 켜 두셨다면 휴대폰 알림도 갑니다. 알림 설정의 「캘린더 → 메모지 알림」에서 끌 수 있습니다.</p>'
      + '<div class="dy-row">' + (n.id ? '<button type="button" class="dy-btn" id="pi-done">다 했습니다</button><button type="button" class="dy-btn" id="pi-del">떼기</button>' : '<button type="button" class="dy-btn" data-x="1">닫기</button>') + '<span class="grow"></span><button type="button" class="dy-btn pri" id="pi-ok">붙이기</button></div>',
      function (box, close) {
        box.addEventListener('click', function (e) { var b = e.target.closest('[data-c]'); if (!b) return; col = b.getAttribute('data-c'); [].forEach.call(box.querySelectorAll('[data-c]'), function (x) { x.setAttribute('aria-pressed', String(x === b)); }); });
        function fail(er) { toast(missing(er) ? '준비 중입니다. 잠시 뒤 다시 해 주시길 바랍니다' : '저장하지 못했습니다. 다시 해 주시길 바랍니다'); }
        box.querySelector('#pi-ok').addEventListener('click', function () {
          var body = box.querySelector('#pi-tx').value.trim(), day = box.querySelector('#pi-day').value || S.today, rv = box.querySelector('#pi-rem').value;
          if (!body) { box.querySelector('#pi-tx').focus(); return; }
          var rem = rv ? new Date(rv).toISOString() : null;
          if (rem && new Date(rem).getTime() < Date.now() - 60000) { toast('알림 받을 때는 지금보다 뒤로 정해 주시길 바랍니다'); return; }
          var row = { body: body.slice(0, 1000), day: day, color: col, remind_at: rem };
          if (!n.id || rem !== n.remind_at) row.reminded_at = null;
          var q = n.id ? S.sb.from('ds_calendar_items').update(row).eq('id', n.id) : S.sb.from('ds_calendar_items').insert(Object.assign({ user_id: S.uid, kind: 'memo', title: '' }, row));
          q.then(function (r) { if (r.error) return fail(r.error); close(); loadMemo().then(draw); toast(n.id ? '고쳤습니다' : '붙였습니다' + (rem ? ' · ' + when(rem) + '에 알려 드립니다' : '')); }, fail);
        });
        var dn = box.querySelector('#pi-done'); if (dn) dn.addEventListener('click', function () { S.sb.from('ds_calendar_items').update({ done: true }).eq('id', n.id).then(function (r) { if (r.error) return fail(r.error); close(); loadMemo().then(draw); toast('다 한 메모지는 캘린더에 완료로 남습니다'); }, fail); });
        var dl = box.querySelector('#pi-del'); if (dl) dl.addEventListener('click', function () {
          if (!confirm('이 메모지를 떼면 캘린더 메모에서도 지워지고 되돌릴 수 없습니다. 떼시겠습니까?')) return;
          S.sb.from('ds_calendar_items').delete().eq('id', n.id).then(function (r) { if (r.error) return fail(r.error); close(); loadMemo().then(draw); toast('뗐습니다'); }, fail);
        });
      });
  }

  /* ---------- 공통 시트 ---------- */
  function sheet(html, bind) {
    var ov = document.createElement('div'); ov.className = 'dy-sheet'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
    ov.innerHTML = '<div class="c">' + html + '</div>'; document.body.appendChild(ov);
    function close() { ov.remove(); }
    ov.addEventListener('click', function (e) { if (e.target === ov || (e.target.closest && e.target.closest('[data-x]'))) close(); });
    document.addEventListener('keydown', function k(e) { if (e.key === 'Escape') { close(); document.removeEventListener('keydown', k); } });
    bind(ov.querySelector('.c'), close);
    var f = ov.querySelector('textarea,input'); if (f) setTimeout(function () { try { f.focus(); } catch (e) {} }, 50);
  }

  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target : null; if (!t) return;
    var tb = t.closest('[data-tab]'); if (tb) { S.tab = tb.getAttribute('data-tab'); try { history.replaceState(null, '', S.tab === 'memo' ? '?tab=memo' : location.pathname); } catch (x) {} (S.tab === 'memo' ? loadMemo() : loadDiary()).then(draw, draw); return; }
    var mb = t.closest('#dy-body [data-mood]'); if (mb) { [].forEach.call(document.querySelectorAll('#dy-body [data-mood]'), function (x) { x.setAttribute('aria-pressed', String(x === mb)); }); return; }
    if (t.closest('#dy-save')) { var sel = document.querySelector('#dy-body [data-mood][aria-pressed=true]'); saveDiary(S.today, sel ? +sel.getAttribute('data-mood') : null, $('dy-line').value).then(function () { draw(); toast('오늘의 한 장을 저장했습니다'); }, function (er) { toast(missing(er) ? '준비 중입니다. 잠시 뒤 다시 해 주시길 바랍니다' : '저장하지 못했습니다. 다시 해 주시길 바랍니다'); }); return; }
    var ed = t.closest('[data-edit]'); if (ed) { editDay(ed.getAttribute('data-edit')); return; }
    if (t.closest('#dy-more')) {
      /* 2026-11-15: 그 전 2주에 기록이 없으면 화면이 그대로라 「안 눌린다」고 보였습니다 — 처리 중 표시 + 결과 안내 */
      var mb = t.closest('#dy-more'); if (mb.disabled) return; mb.disabled = true; mb.textContent = '처리 중입니다';
      var vis = function () { return S.days.filter(function (d) { return d.day !== S.today && (d.mood || d.line || (d.svcs || []).length || d.ev || d.memo); }).length; }, n0 = vis(), to0 = S.from ? addD(S.from, -1) : S.today;
      loadDiary(true).then(function () { draw(); var n = vis() - n0; toast(n ? n + '일치 기록을 더 불러왔습니다' : md(S.from) + ' ~ ' + md(to0) + '에는 남긴 기록이 없습니다. 한 번 더 누르면 그 전 2주를 봅니다'); }, function () { mb.disabled = false; mb.textContent = '2주 더 보기'; toast('더 불러오지 못했습니다'); });
      return;
    }
    if (t.closest('#pi-add')) { editNote(null); return; }
    var pi = t.closest('[data-pi]'); if (pi) { var id = pi.getAttribute('data-pi'); editNote(S.notes.filter(function (x) { return String(x.id) === id; })[0]); }
  });

  function init() {
    if (!window.supabase || !window.supabase.createClient) return setTimeout(init, 150);
    S.sb = window.__dsGateSb || (window.__dsGateSb = window.supabase.createClient(SB_URL, SB_KEY));
    S.today = ymd(new Date());
    S.sb.auth.getSession().then(function (r) {
      var s = r && r.data && r.data.session;
      if (!s) { location.replace('/login.html?next=' + encodeURIComponent(location.pathname + location.search)); return; }
      S.uid = s.user.id;
      (S.tab === 'memo' ? loadMemo() : loadDiary()).then(draw, draw).then(qaFill);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
