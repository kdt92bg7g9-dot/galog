/* Pet — 투약 기록 (v3.14.82, 2026-11-12 대표 지시: 약 먹이는 아이들을 위한 투약 시간·먹였는지 확인)
   · 약마다 이름·1회 양·하루 먹이는 시각을 적어 두고, 시각마다 「먹였습니다」를 눌러 남깁니다(누가·몇 시에 눌렀는지 함께 보여 중복 투약을 막습니다).
   · 양이나 시각을 바꾸면 이전 값을 「바뀐 내역」으로 남깁니다(좋아지거나 나빠져 약이 달라지는 흐름을 보기 위해).
   · 기록은 반려동물 프로필의 S.meds / S.medLogs 에 저장합니다(기존 스냅샷 동기화·함께 쓰기·백업에 그대로 포함, 서버 구조 변경 없음).
   · 약의 종류와 양은 수의사 처방대로 보호자가 직접 적습니다. 가록 은 약이나 양을 권하지 않습니다(분석은 「먹인 비율」과 「바뀐 내역」을 보여 주는 참고용). */
window.DS_PET_MEDS = (function () {
  'use strict';
  var M = {};
  function meds() { S.meds = S.meds || []; return S.meds; }
  function logs() { S.medLogs = S.medLogs || []; return S.medLogs; }
  function p2(n) { return String(n).padStart(2, '0'); }
  function dayKey(d) { d = d || new Date(); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
  function addDays(k, n) { var d = new Date(k + 'T00:00:00'); d.setDate(d.getDate() + n); return dayKey(d); }
  function who() { try { var u = S.user || {}; if (u.name && u.name !== '보호자') return u.name; if (u.email) return String(u.email).split('@')[0]; } catch (e) {} return '나'; }
  function activeOn(m, day) { return !m.off && (!m.start || m.start <= day) && (!m.end || m.end >= day); }
  function timesOn(m, day) {   /* 그날 기준의 먹이는 시각: 바뀌기 전 날짜는 바뀌기 전 시각으로 셉니다 */
    if (m.dayTimes && m.dayTimes[day]) return m.dayTimes[day];   /* 그날만의 시각(늦게 먹여 다음 시각을 맞춘 날) */
    var hs = (m.hist || []).filter(function (h) { return h.d > day; }).sort(function (x, y) { return x.d < y.d ? -1 : 1; });
    return (hs.length ? hs[0].times : m.times) || [];
  }
  function slotsOn(day) {   /* 그날 먹여야 하는 칸: [{m, t}] 시각 순 */
    var out = [];
    meds().forEach(function (m) { if (activeOn(m, day)) timesOn(m, day).forEach(function (t) { out.push({ m: m, t: t }); }); });
    return out.sort(function (a, b) { return a.t < b.t ? -1 : a.t > b.t ? 1 : 0; });
  }
  function logOf(medId, day, t) {   /* 그 칸의 투약 기록. 시각을 바꿔 칸 이름이 맞지 않는 기록이 그날 있으면, 그날 기록을 먹인 순서대로 칸에 다시 짝지어 보여 줍니다(기록은 바꾸지 않음, 2026-11-19 대표 지적 「수정하니 이전 기록이 날아갔다」) */
    var mine = logs().filter(function (l) { return l.medId === medId && l.day === day && !l.extra; });   /* 추가 투약은 정해 둔 칸과 짝짓지 않음 */
    var exact = mine.filter(function (l) { return l.slot === t; })[0] || null;
    var m = meds().filter(function (x) { return x.id === medId; })[0]; if (!m) return exact;
    var ts = timesOn(m, day).slice().sort(), given = mine.filter(function (l) { return l.st === 'given'; });
    var stray = given.some(function (l) { return ts.indexOf(l.slot) < 0; });
    if (!stray) return exact;
    given = given.slice().sort(function (a, b) { return a.ts < b.ts ? -1 : a.ts > b.ts ? 1 : 0; });
    var i = ts.indexOf(t); return i >= 0 ? (given[i] || null) : exact;
  }
  function hm(iso) { var d = new Date(iso); return p2(d.getHours()) + ':' + p2(d.getMinutes()); }
  function tLabel(t) { var h = +t.slice(0, 2), m = t.slice(3); return (h < 12 ? '오전 ' : '오후 ') + (h % 12 === 0 ? 12 : h % 12) + (m === '00' ? '시' : ':' + m); }

  /* ---------- 통계(참고용) ---------- */
  function adherence(days) {
    var today = dayKey(), exp = 0, given = 0, missed = 0, now = new Date(), nowHM = p2(now.getHours()) + ':' + p2(now.getMinutes());
    for (var i = 0; i < days; i++) {
      var day = addDays(today, -i);
      slotsOn(day).forEach(function (s) {
        if (i === 0 && s.t > nowHM) return;   /* 오늘 아직 오지 않은 시각은 세지 않음 */
        exp++; var l = logOf(s.m.id, day, s.t);
        if (l && l.st === 'given') given++; else if (i > 0 || s.t < nowHM) missed++;
      });
    }
    return { exp: exp, given: given, missed: missed, pct: exp ? Math.round(given / exp * 100) : null };
  }
  function lastChange() {   /* 가장 최근에 양·시각이 바뀐 약 */
    var best = null;
    meds().forEach(function (m) { (m.hist || []).forEach(function (h) { if (!best || h.d > best.h.d) best = { m: m, h: h }; }); });
    return best;
  }
  function weightAround(day) {   /* 그날 앞·뒤의 가장 가까운 몸무게 */
    var ws = (S.weights || []).filter(function (w) { return w && w.date && w.kg; }).slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    var before = null, after = null;
    ws.forEach(function (w) { if (w.date <= day) before = w; }); if (ws.length) { var l = ws[ws.length - 1]; if (l.date > day) after = l; }
    return { before: before, after: after };
  }
  function insights() {
    var out = [], act = meds().filter(function (m) { return activeOn(m, dayKey()); });
    if (!meds().length) return out;
    var a = adherence(7);
    if (a.exp) {
      if (a.pct >= 90) out.push({ t: 'g', m: '최근 7일 투약 ' + a.given + '/' + a.exp + '회(' + a.pct + '%)로 꾸준히 투약했습니다.' });
      else if (a.missed >= 2) out.push({ t: 'a', m: '최근 7일 투약 ' + a.given + '/' + a.exp + '회(' + a.pct + '%)입니다. 빠뜨린 기록이 ' + a.missed + '번 있습니다. 실제로 먹였다면 기록만 남겨 주시길 바랍니다.' });
      else out.push({ t: 'n', m: '최근 7일 투약 ' + a.given + '/' + a.exp + '회(' + a.pct + '%)입니다.' });
    } else if (act.length) out.push({ t: 'n', m: '투약 기록이 쌓이면 투약률을 보여 드립니다.' });
    var c = lastChange();
    if (c) {
      /* 실제로 달라진 것만 보여 줍니다(2026-11-21 — 「- · 하루 2회 → - · 하루 2회」처럼 같은 값이 나오던 것). 달라진 것이 없으면 이 줄을 띄우지 않습니다. */
      var d = new Date(c.h.d + 'T00:00:00'), w = weightAround(c.h.d), ch = [], t0 = (c.h.times || []).slice().sort(), t1 = (c.m.times || []).slice().sort();
      if ((c.h.dose || '') !== (c.m.dose || '')) ch.push('양 ' + (c.h.dose || '없음') + ' → ' + (c.m.dose || '없음'));
      if (t0.length !== t1.length) ch.push('하루 ' + t0.length + '회 → ' + t1.length + '회');
      else if (t0.join() !== t1.join()) ch.push('시각 ' + (t0.join(' · ') || '없음') + ' → ' + (t1.join(' · ') || '없음'));
      var txt = ch.length ? c.m.name + ' 투약이 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일에 바뀌었습니다(' + ch.join(', ') + ').' : '';
      if (txt && w.before && w.after) { var df = Math.round((w.after.kg - w.before.kg) * 100) / 100; txt += ' 그 뒤 몸무게는 ' + w.before.kg + 'kg → ' + w.after.kg + 'kg(' + (df > 0 ? '+' : '') + df + 'kg)입니다.'; }
      if (txt) out.push({ t: 'n', m: txt });
    }
    return out;
  }

  /* ---------- 오늘 화면 카드 ---------- */
  function homeCard() {
    var day = dayKey(), sl = slotsOn(day), now = new Date(), nowHM = p2(now.getHours()) + ':' + p2(now.getMinutes());
    var head = '<div class="sec-head"><h2>투약</h2><span class="rule"></span><span class="side"><button class="linkbtn" data-act="med-list">약 관리</button></span></div>';
    if (!meds().length) return head + '<div class="card md-card"><p class="md-empty">약을 먹는 아이라면 약과 투약 시각을 등록해 두시길 바랍니다. 시각마다 투약 여부를 한눈에 확인할 수 있습니다.</p><button class="btn btn-line" data-act="med-add">＋ 약 추가</button></div>';
    if (!sl.length) return head + '<div class="card md-card"><p class="md-empty">오늘 먹일 약이 없습니다.</p>' + extraRows(day) + '<button class="btn btn-line" data-act="med-add">＋ 약 추가</button>' + extraBtn() + '</div>';
    var left = 0, rows = sl.map(function (s) {
      var l = logOf(s.m.id, day, s.t), done = l && l.st === 'given', late = !done && s.t < nowHM;
      if (!done) left++;
      return '<div class="md-row' + (done ? ' done' : late ? ' late' : '') + '"><div class="md-t">' + tLabel(s.t) + '</div><div class="md-n"><b>' + esc(s.m.name) + '</b><span>' + esc(s.m.dose || '') + '</span>'
        + '<small>' + (done ? '투약 완료 · ' + hm(l.ts) + ' · ' + esc(l.by || '') : late ? '아직 기록이 없습니다' : '투약 시각 전입니다') + '</small></div>'
        + (done ? '<button class="btn btn-line btn-sm" data-act="med-undo" data-v="' + l.id + '">취소</button>' : '<button class="btn btn-primary btn-sm" data-act="med-give" data-v="' + s.m.id + '" data-t="' + s.t + '">투약 완료</button>') + '</div>';
    }).join('');
    var nx = ''; if (!left) {   /* 시각을 맞춰 다음 투약이 자정을 넘긴 경우에도 다음 시각이 보이게(2026-11-19 대표 지적 「하루 2번인데 1번으로 계산」) */
      var tsl = slotsOn(addDays(day, 1)); if (tsl.length) nx = '<small class="md-next">' + '다음 투약 · 내일 ' + tLabel(tsl[0].t) + '</small>';
    }
    return head + '<div class="card md-card"><div class="md-sum">' + (left ? '오늘 남은 투약 <b style="font-size:28px;line-height:1;margin:0 2px;color:var(--u-acc,#A8432F)">' + left + '</b>번' : '오늘 투약을 모두 마쳤습니다') + nx + '</div>' + rows
      + extraRows(day) + extraBtn() + '</div>';
  }
  /* ---------- 추가 투약(2026-11-26 대표 「하루 2번으로 정해도 추가로 먹이는 경우가 있으니 아래 단추」) ----------
     정해 둔 시각 밖에서 더 먹인 것을 따로 남깁니다(medLogs · extra: true). 정해 둔 칸과 짝짓지 않고 투약률에도 넣지 않으며, 보고서에 「추가 투약 n번」으로만 보입니다.
     약이나 양을 권하지 않습니다 — 기록만. 저장은 이용자가 창에서 누를 때만. */
  function extraRows(day) {
    var ex = logs().filter(function (l) { return l.extra && l.day === day && l.st === 'given'; }).sort(function (a, b) { return a.ts < b.ts ? -1 : 1; });
    return ex.map(function (l) {
      var m = meds().filter(function (x) { return x.id === l.medId; })[0];
      return '<div class="md-row done md-x"><div class="md-t">' + tLabel(hm(l.ts)) + '</div><div class="md-n"><b>' + esc(m ? m.name : '약') + '</b><span class="md-xt">추가 투약</span>'
        + '<small>추가 투약 · ' + hm(l.ts) + ' · ' + esc(l.by || '') + (l.why ? ' · ' + esc(l.why) : '') + '</small></div><button class="btn btn-line btn-sm" data-act="med-undo" data-v="' + l.id + '">취소</button></div>';
    }).join('');
  }
  function extraBtn() { return meds().length ? '<button type="button" class="btn btn-line md-xbtn" data-act="med-extra" data-ds-new="2026-11-26">＋ 추가 투약 기록</button>' : ''; }
  var WHY = ['수의사 지시', '증상이 심해서', '먹다 흘려서 다시', '기타'];
  function extraModal() {
    var today = dayKey(), list = meds().filter(function (m) { return activeOn(m, today); }); if (!list.length) list = meds().slice();
    var now = new Date(), t = p2(now.getHours()) + ':' + p2(now.getMinutes());
    openModal('<div class="m-head"><div><h3>추가 투약 기록</h3><div class="s">정해 둔 시각 말고 더 먹였을 때</div></div><button class="icon-btn x" data-act="close-modal" aria-label="닫기">✕</button></div><div class="m-body">'
      + '<div class="field"><label>약</label><div class="chip-wrap" id="mdxMed">' + list.map(function (m, i) { return '<button type="button" class="chip' + (i === 0 ? ' on' : '') + '" data-mdx="' + m.id + '" aria-pressed="' + (i === 0) + '">' + esc(m.name) + '</button>'; }).join('') + '</div></div>'
      + '<div class="grid2" style="margin-top:12px"><div class="field" style="min-width:0"><label for="mdxDay">날짜</label><input class="input" type="date" id="mdxDay" value="' + today + '" max="' + today + '" style="width:100%;min-width:0"></div>'
      + '<div class="field" style="min-width:0"><label for="mdxTime">먹인 시각</label><input class="input" type="time" id="mdxTime" value="' + t + '" style="width:100%;min-width:0"></div></div>'
      + '<div class="field" style="margin-top:12px"><label>이유 <span class="tiny muted">(선택)</span></label><div class="chip-wrap" id="mdxWhy">' + WHY.map(function (w) { return '<button type="button" class="chip" data-mdxw="' + w + '" aria-pressed="false">' + w + '</button>'; }).join('') + '</div></div>'
      + '<div class="field" style="margin-top:10px"><label for="mdxMemo">메모 <span class="tiny muted">(선택)</span></label><input class="input" id="mdxMemo" maxlength="80" placeholder="예: 저녁에 반 알 더"></div>'
      + '<p class="tiny muted" style="margin-top:10px">약과 양은 수의사 지시에 따르시길 바랍니다.</p>'
      + '</div><div class="m-foot"><button class="btn btn-line" data-act="close-modal">취소</button><button class="btn btn-primary" style="flex:1" data-act="med-extra-save">저장</button></div>', true);
  }
  function extraSave() {
    var mb = document.querySelector('#mdxMed .chip.on'), medId = mb && mb.getAttribute('data-mdx'); if (!medId) { toast('약을 고르시길 바랍니다'); return; }
    var day = (document.getElementById('mdxDay') || {}).value || dayKey(), t = (document.getElementById('mdxTime') || {}).value || '';
    if (!/^\d{4}-\d\d-\d\d$/.test(day) || !/^\d\d:\d\d$/.test(t)) { toast('날짜와 시각을 확인하시길 바랍니다'); return; }
    var ts = new Date(day + 'T' + t + ':00'); if (ts > new Date(Date.now() + 60000)) { toast('앞으로의 시각은 기록할 수 없습니다'); return; }
    var wb = document.querySelector('#mdxWhy .chip.on'), memo = ((document.getElementById('mdxMemo') || {}).value || '').trim().slice(0, 80);
    var why = [wb ? wb.getAttribute('data-mdxw') : '', memo].filter(Boolean).join(' · ');
    logs().push({ id: uid(), medId: medId, day: day, slot: 'x' + t, ts: ts.toISOString(), by: who(), st: 'given', extra: true, why: why });
    if (S.medLogs.length > 6000) S.medLogs = S.medLogs.slice(-6000);
    try { closeModal(); } catch (e) {} save(); render(); toast('추가 투약을 기록했습니다');
  }
  document.addEventListener('click', function (e) {
    var c = e.target.closest && e.target.closest('[data-mdx],[data-mdxw]'); if (!c) return;
    var box = c.parentNode, multi = c.hasAttribute('data-mdxw'), was = c.classList.contains('on');
    [].forEach.call(box.querySelectorAll('.chip'), function (x) { x.classList.remove('on'); x.setAttribute('aria-pressed', 'false'); });
    if (!(multi && was)) { c.classList.add('on'); c.setAttribute('aria-pressed', 'true'); }
  });

  /* ---------- 건강 보고서 구역 ---------- */
  function reportHtml(days) {
    if (!meds().length) return '';
    var n = days || 30, a = adherence(n), rows = meds().map(function (m) {
      var hist = (m.hist || []).slice().sort(function (x, y) { return x.d < y.d ? 1 : -1; }).slice(0, 4).map(function (h) { var d = new Date(h.d + 'T00:00:00'); return '<li>' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일까지: ' + esc(h.dose || '-') + ' · ' + (h.times || []).map(tLabel).join(', ') + '</li>'; }).join('');
      var xn = logs().filter(function (l) { return l.extra && l.medId === m.id && l.st === 'given' && l.day >= addDays(dayKey(), -(n - 1)); }).length;
      return '<div class="md-rep"><b>' + esc(m.name) + '</b> <span class="md-st">' + (activeOn(m, dayKey()) ? '먹이는 중' : '끝냄') + '</span>' + (xn ? ' <span class="md-st">추가 투약 ' + xn + '번</span>' : '') + '<div class="tiny">지금: ' + esc(m.dose || '-') + ' · ' + (m.times || []).map(tLabel).join(', ') + (m.start ? ' · ' + m.start + ' 시작' : '') + (m.end ? ' · ' + m.end + ' 끝' : '') + '</div>' + (hist ? '<ul class="md-hist">' + hist + '</ul>' : '') + '</div>';
    }).join('');
    return '<div class="sec-head" style="margin-top:22px"><h2>투약</h2><span class="rule"></span></div><div class="card md-card"><div class="md-sum">' + (a.exp ? '최근 ' + n + '일 투약 <b>' + a.given + '/' + a.exp + '</b>회 · ' + a.pct + '%' : '아직 투약 기록이 없습니다') + '</div>' + rows
      + '<p class="md-note">참고용이며 약의 효과나 양을 판단하지 않습니다.</p></div>';
  }

  /* ---------- 약 추가·수정 ---------- */
  var PRESET = { 1: ['08:00'], 2: ['08:00', '20:00'], 3: ['08:00', '14:00', '20:00'], 4: ['08:00', '12:00', '16:00', '20:00'] };
  function timesHtml(ts) { return ts.map(function (t, i) { return '<input class="input md-time" type="time" value="' + t + '" aria-label="' + (i + 1) + '번째 시각" style="font-family:var(--mono)">'; }).join(''); }
  function medModal(id) {
    var m = id ? meds().filter(function (x) { return x.id === id; })[0] : null, ts = (m && m.times && m.times.length) ? m.times : PRESET[2];
    openModal('<div class="m-head"><div><h3>' + (m ? '약 수정' : '약 추가') + '</h3><div class="s">수의사 처방대로 입력해 주시길 바랍니다</div></div><button class="icon-btn x" data-act="close-modal">✕</button></div>'
      + '<div class="m-body">'
      + '<div class="field"><label>약 이름</label><input class="input" id="mdName" maxlength="40" value="' + esc((m && m.name) || '') + '" placeholder="예: 심장약, 관절 영양제"></div>'
      + '<div class="field" style="margin-top:12px"><label>1회 투여량</label><input class="input" id="mdDose" maxlength="30" value="' + esc((m && m.dose) || '') + '" placeholder="예: 1알, 반 알, 2.5ml"></div>'
      + '<div class="field" style="margin-top:12px"><label>하루에 몇 번</label><div class="chip-wrap" id="mdCnt">' + [1, 2, 3, 4].map(function (n) { return '<button type="button" class="chip sm' + (ts.length === n ? ' on' : '') + '" data-act="med-cnt" data-v="' + n + '">' + n + '번</button>'; }).join('') + '</div></div>'
      + '<div class="field" style="margin-top:12px"><label>투약 시각</label><div class="md-times" id="mdTimes">' + timesHtml(ts) + '</div></div>'
      + '<div class="field" style="margin-top:12px"><label>시작한 날</label><input class="input" type="date" id="mdStart" value="' + ((m && m.start) || dayKey()) + '" style="font-family:var(--mono)"></div>'
      + '<div class="field" style="margin-top:12px"><label>끝나는 날 — 선택</label><input class="input" type="date" id="mdEnd" value="' + ((m && m.end) || '') + '" style="font-family:var(--mono)"></div>'
      + '<div class="field" style="margin-top:12px"><label>메모 — 선택</label><input class="input" id="mdMemo" maxlength="80" value="' + esc((m && m.memo) || '') + '" placeholder="예: 밥 먹은 뒤, 간식에 섞어서"></div>'
      + (m ? '<div class="alert a" style="margin-top:12px"><span class="ai">i</span><div>양이나 시각을 바꾸면 지금까지의 값이 「바뀐 내역」으로 남습니다.</div></div>' : '')
      + '</div><div class="m-foot">' + (m ? '<button class="btn btn-line" data-act="med-del" data-v="' + m.id + '" style="color:var(--signal)">삭제</button>' : '')
      + '<button class="btn btn-line" data-act="close-modal">취소</button><button class="btn btn-primary" style="flex:1" data-act="med-save" data-v="' + (id || '') + '">저장</button></div>', true);
  }
  function saveMed(id) {
    var g = function (i) { return document.getElementById(i); };
    var name = ((g('mdName') || {}).value || '').trim(), dose = ((g('mdDose') || {}).value || '').trim();
    if (!name) { toast('약 이름을 입력해 주시길 바랍니다'); return; }
    var ts = [].slice.call(document.querySelectorAll('#mdTimes .md-time')).map(function (x) { return x.value; }).filter(function (v) { return /^\d\d:\d\d$/.test(v); });
    ts = ts.filter(function (v, i) { return ts.indexOf(v) === i; }).sort();
    if (!ts.length) { toast('투약 시각을 입력해 주시길 바랍니다'); return; }
    var start = (g('mdStart') || {}).value || dayKey(), end = (g('mdEnd') || {}).value || '';
    if (end && end < start) { toast('끝나는 날이 시작한 날보다 빠릅니다'); return; }
    var memo = ((g('mdMemo') || {}).value || '').trim();
    if (id) {
      var m = meds().filter(function (x) { return x.id === id; })[0]; if (!m) return;
      if ((m.dose || '') !== dose || (m.times || []).join() !== ts.join()) {
        /* 바뀐 값은 오늘부터 씁니다. 「다음 시각 맞추기」가 남긴 내일 날짜의 내역이 있으면 그것을 오늘 날짜로 옮깁니다 — 그대로 두면 오늘이 바뀌기 전 시각으로 보였습니다(2026-11-19) */
        var tk = dayKey(); m.hist = m.hist || [];
        var fut = m.hist.filter(function (h) { return h.d > tk; }).sort(function (x, y) { return x.d < y.d ? -1 : 1; });
        var prev = fut.length ? fut[0] : { dose: m.dose || '', times: (m.times || []).slice() };
        m.hist = m.hist.filter(function (h) { return h.d <= tk; });
        if (!m.hist.some(function (h) { return h.d === tk; })) m.hist.push({ d: tk, dose: prev.dose || '', times: (prev.times || []).slice() });
        if (m.hist.length > 30) m.hist = m.hist.slice(-30); if (m.dayTimes) delete m.dayTimes[tk]; m.follow = null;
      }
      m.name = name; m.dose = dose; m.times = ts; m.start = start; m.end = end; m.memo = memo;
    } else {
      if (meds().length >= 30) { toast('약은 30개까지 적을 수 있습니다'); return; }
      meds().push({ id: uid(), name: name, dose: dose, times: ts, start: start, end: end, memo: memo, hist: [] });
    }
    closeModal(); save(); render(); toast(id ? '약을 수정했습니다' : '약을 추가했습니다');
  }
  function listModal() {
    var today = dayKey(), rows = meds().map(function (m) {
      var on = activeOn(m, today);
      return '<div class="md-row"><div class="md-n" style="flex:1"><b>' + esc(m.name) + '</b><span>' + esc(m.dose || '') + '</span><small>' + (m.times || []).map(tLabel).join(', ') + (on ? '' : ' · 끝냄') + '</small></div>'
        + (on ? '<button class="btn btn-line btn-sm" data-act="med-end" data-v="' + m.id + '">끝내기</button>' : '') + '<button class="btn btn-line btn-sm" data-act="med-edit" data-v="' + m.id + '">수정</button></div>';
    }).join('');
    openModal('<div class="m-head"><div><h3>약 관리</h3><div class="s">' + esc((S.pet && S.pet.name) || '') + '</div></div><button class="icon-btn x" data-act="close-modal">✕</button></div>'
      + '<div class="m-body">' + (rows || '<p class="md-empty">아직 등록한 약이 없습니다.</p>') + '</div>'
      + '<div class="m-foot"><button class="btn btn-line" data-act="close-modal">닫기</button><button class="btn btn-primary" style="flex:1" data-act="med-add">＋ 약 추가</button></div>', true);
  }
  /* ---------- 정한 시각과 다르게 먹였을 때: 다음 시각 맞추기 (2026-11-18 대표 지시) ----------
     예) 오전 10시 · 오후 10시 약인데 오전 약을 오후 3시에 먹임 → 「다음 투약 시각을 맞추시겠습니까?」 → 「12시간 뒤」라고 적으면
         이 약의 시각이 오후 3시 · 오전 3시로 바뀜(그날은 그날만의 시각 dayTimes, 다음 날부터는 times). 바뀌기 전 시각은 「바뀐 내역」(hist)에 남음.
         다음 약을 먹이고 「먹였습니다」를 누르면 그때 시각으로 한 번 더 맞춤(follow). 먹인 기록(medLogs)은 지우거나 바꾸지 않고, 방금 누른 기록의 칸 이름만 새 시각으로 옮김. */
  function mn(t) { return +t.slice(0, 2) * 60 + +t.slice(3); }
  function hmOf(x) { x = ((Math.round(x) % 1440) + 1440) % 1440; return p2(Math.floor(x / 60)) + ':' + p2(x % 60); }
  function uniq(a) { return a.filter(function (v, i) { return a.indexOf(v) === i; }).sort(); }
  function ro(label) { var c = label.charAt(label.length - 1); return label + (/[0136]/.test(c) ? '으로' : '로'); }   /* 오후 3시로 · 오후 3:30으로 */
  function restOf(cur, idx) {   /* 이 칸 다음에 먹일 칸들(오늘 남은 칸 → 내일 첫 칸부터), 오늘 0시부터의 분 */
    var out = []; cur.forEach(function (t, i) { if (i > idx) out.push({ a: mn(t), today: true }); }); cur.forEach(function (t, i) { if (i < idx) out.push({ a: mn(t) + 1440, today: false }); }); return out;
  }
  function retime(m, day, oldT, nowMin, gapMin) {
    var cur = timesOn(m, day).slice(), idx = cur.indexOf(oldT); if (idx < 0) return null;
    var nowT = hmOf(nowMin), rest = restOf(cur, idx), delta = (gapMin != null && rest.length) ? nowMin + gapMin - rest[0].a : 0;
    var moved = rest.map(function (r) { return { a: r.a + delta, today: r.today }; });
    var todayList = uniq(cur.slice(0, idx).concat([nowT], moved.filter(function (r) { return r.today && r.a < 1440; }).map(function (r) { return hmOf(r.a); })));
    var base = uniq([nowT].concat(moved.map(function (r) { return hmOf(r.a); })));
    var tm = addDays(day, 1); m.hist = m.hist || [];
    if (!m.hist.some(function (h) { return h.d === tm; })) { m.hist.push({ d: tm, dose: m.dose || '', times: (m.times || []).slice() }); if (m.hist.length > 30) m.hist = m.hist.slice(-30); }
    m.times = base; m.dayTimes = m.dayTimes || {}; m.dayTimes[day] = todayList;
    var old = addDays(day, -400); Object.keys(m.dayTimes).forEach(function (k) { if (k < old) delete m.dayTimes[k]; });
    var l = logOf(m.id, day, oldT); if (l) l.slot = nowT;
    m.follow = (gapMin != null && moved.length) ? { t: hmOf(moved[0].a), day: moved[0].a >= 1440 ? tm : day } : null;
    return { now: nowT, next: moved.length ? hmOf(moved[0].a) : '', nextTomorrow: moved.length ? moved[0].a >= 1440 : false };
  }
  var PEND = null;
  function gapText(min) { var h = Math.floor(min / 60), mm = Math.round(min % 60); return (h ? h + '시간' : '') + (mm ? (h ? ' ' : '') + mm + '분' : (h ? '' : '0분')); }
  function gapPreview() {
    var el = document.getElementById('mdGap'), pv = document.getElementById('mdGapPv'); if (!el || !pv || !PEND) return;
    var h = parseFloat(el.value); if (!(h >= 0.5 && h <= 48)) { pv.textContent = '30분(0.5)에서 48시간 사이로 입력해 주시길 바랍니다.'; return; }
    var a = PEND.nowMin + Math.round(h * 60); pv.textContent = '다음 알림: ' + (a >= 2880 ? '모레 ' : a >= 1440 ? '내일 ' : '오늘 ') + tLabel(hmOf(a));
  }
  function gapModal(m, day, t, nowMin) {
    var cur = timesOn(m, day), idx = cur.indexOf(t), rest = restOf(cur, idx); if (!rest.length) return;
    var plan = rest[0].a - mn(t), left = rest[0].a - nowMin, nextT = hmOf(rest[0].a), def = Math.round(plan / 30) / 2;
    PEND = { id: m.id, day: day, t: t, nowMin: nowMin };
    openModal('<div class="m-head"><div><h3>다음 투약 시각을 맞추시겠습니까?</h3><div class="s">' + esc(m.name) + ' · ' + tLabel(t) + ' 약을 ' + tLabel(hmOf(nowMin)) + '에 먹였습니다</div></div><button class="icon-btn x" data-act="close-modal">✕</button></div>'
      + '<div class="m-body"><p style="margin:0 0 12px;font-size:13.5px;line-height:1.6">다음 투약은 ' + (rest[0].today ? '' : '내일 ') + ro(tLabel(nextT)) + ' 되어 있어, 지금부터 ' + (left > 0 ? gapText(left) + ' 뒤' : '바로') + '입니다. 간격을 두려면 지금부터 몇 시간 뒤에 먹일지 입력해 주시길 바랍니다.</p>'
      + '<div class="field"><label for="mdGap">지금부터 몇 시간 뒤에 투약하시겠습니까</label><input class="input" id="mdGap" type="number" inputmode="decimal" min="0.5" max="48" step="0.5" value="' + def + '" style="font-family:var(--mono)"><div class="tiny" id="mdGapPv" style="margin-top:6px"></div></div>'
      + '<div class="alert a" style="margin-top:12px"><span class="ai">i</span><div>맞추면 이 약의 투약 시각이 방금 투약한 시각과 입력하신 간격으로 바뀌고, 바뀌기 전 시각은 「바뀐 내역」에 남습니다. 다음 약을 먹이고 「투약 완료」를 누르면 그때 시각으로 한 번 더 맞춥니다. 간격은 수의사 처방을 따르시길 바랍니다.</div></div>'
      + '</div><div class="m-foot"><button class="btn btn-line" data-act="close-modal">그대로 두기</button><button class="btn btn-primary" style="flex:1" data-act="med-gap-ok">맞추기</button></div>', true);
    var el = document.getElementById('mdGap'); if (el) el.addEventListener('input', gapPreview); gapPreview();
  }
  function gapOk() {
    var el = document.getElementById('mdGap'), h = el ? parseFloat(el.value) : NaN, pd = PEND; if (!pd) return;
    if (!(h >= 0.5 && h <= 48)) { toast('30분(0.5)에서 48시간 사이로 입력해 주시길 바랍니다'); return; }
    var m = meds().filter(function (x) { return x.id === pd.id; })[0]; if (!m) { PEND = null; try { closeModal(); } catch (e) {} return; }
    var r = retime(m, pd.day, pd.t, pd.nowMin, Math.round(h * 60)); PEND = null; save(); try { closeModal(); } catch (e) {} render();
    if (r) toast('투약 시각을 맞췄습니다 · 다음은 ' + (r.nextTomorrow ? '내일 ' : '') + tLabel(r.next));
  }
  function give(medId, t) {
    var day = dayKey(); if (logOf(medId, day, t)) { toast('이미 기록했습니다'); render(); return; }
    var now = new Date(), nowMin = now.getHours() * 60 + now.getMinutes(), diff = nowMin - mn(t), m = meds().filter(function (x) { return x.id === medId; })[0];
    logs().push({ id: uid(), medId: medId, day: day, slot: t, ts: now.toISOString(), by: who(), st: 'given' });
    if (S.medLogs.length > 6000) S.medLogs = S.medLogs.slice(-6000);
    var fol = m && m.follow && m.follow.day === day && m.follow.t === t, many = m && timesOn(m, day).length > 1, done = '투약을 기록했습니다';
    if (m && m.follow && (fol || m.follow.day < day)) m.follow = null;
    if (m && many && Math.abs(diff) >= 60) { save(); render(); toast(done); gapModal(m, day, t, nowMin); return; }   /* 한 시간 넘게 어긋났으면 다음 시각을 맞출지 묻습니다 */
    if (fol && Math.abs(diff) >= 5) { var r = retime(m, day, t, nowMin, null); if (r) done = '투약을 기록했습니다 · 투약 시각을 ' + ro(tLabel(r.now)) + ' 맞췄습니다'; }
    save(); render(); toast(done);
  }
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]'); if (!el) return;
    var a = el.dataset.act, v = el.dataset.v;
    if (a.indexOf('med-') !== 0) return;
    e.preventDefault();
    if (a === 'med-add') { try { closeModal(); } catch (er) {} medModal(''); }
    else if (a === 'med-edit') { try { closeModal(); } catch (er) {} medModal(v); }
    else if (a === 'med-list') listModal();
    else if (a === 'med-save') saveMed(v);
    else if (a === 'med-gap-ok') gapOk();
    else if (a === 'med-cnt') { var box = document.getElementById('mdTimes'), cur = [].slice.call(box.querySelectorAll('.md-time')).map(function (x) { return x.value; }), n = +v, base = PRESET[n], next = []; for (var i = 0; i < n; i++) next.push(cur[i] || base[i]); box.innerHTML = timesHtml(next); [].forEach.call(document.querySelectorAll('#mdCnt .chip'), function (c) { c.classList.toggle('on', c === el); }); }
    else if (a === 'med-give') give(v, el.dataset.t);
    else if (a === 'med-extra') { try { closeModal(); } catch (er) {} extraModal(); }
    else if (a === 'med-extra-save') extraSave();
    else if (a === 'med-undo') { if (!window.confirm('투약 기록을 취소하시겠습니까?')) return; S.medLogs = logs().filter(function (l) { return l.id !== v; }); save(); render(); toast('기록을 취소했습니다'); }
    else if (a === 'med-end') { if (!window.confirm('이 약을 오늘까지만 먹이는 것으로 끝내시겠습니까?\n지금까지의 기록은 그대로 남습니다.')) return; var m = meds().filter(function (x) { return x.id === v; })[0]; if (m) { m.end = dayKey(); save(); render(); if (S.route !== 'meds') listModal(); toast('오늘까지로 끝냈습니다'); } }
    else if (a === 'med-del') { if (!window.confirm('이 약과 먹인 기록을 모두 삭제하시겠습니까?\n삭제하면 되돌릴 수 없습니다. 그만 먹이는 것이라면 「끝내기」를 쓰면 기록이 남습니다.')) return; S.meds = meds().filter(function (x) { return x.id !== v; }); S.medLogs = logs().filter(function (l) { return l.medId !== v; }); closeModal(); save(); render(); toast('삭제했습니다'); }
  });

  /* 화면이 열려 있는 동안: 먹일 시각이 되면 그 자리에서 알려 줍니다(같은 약·같은 시각은 한 번만). 화면이 닫혀 있을 때의 알림은 서버가 만듭니다(SQL 1120) */
  var TOLD = {};
  function tick() {
    try {
      if (typeof S === 'undefined' || !S || !S.onboarded || !(S.meds || []).length) return;
      var day = dayKey(), now = new Date(), nowHM = p2(now.getHours()) + ':' + p2(now.getMinutes());
      slotsOn(day).forEach(function (s) {
        var k = s.m.id + '|' + day + '|' + s.t; if (TOLD[k] || s.t > nowHM) return;
        var mins = (now.getHours() * 60 + now.getMinutes()) - (+s.t.slice(0, 2) * 60 + +s.t.slice(3));
        if (mins > 10 || logOf(s.m.id, day, s.t)) { TOLD[k] = 1; return; }
        TOLD[k] = 1;
        var msg = tLabel(s.t) + ' 투약할 시각입니다: ' + s.m.name + (s.m.dose ? ' ' + s.m.dose : '');
        toast(msg);
        try { if (window.Notification && Notification.permission === 'granted' && document.hidden) new Notification('다이어리 | 가록', { body: msg, tag: 'pet-med-' + k }); } catch (e) {}
        try { render(); } catch (e) {}
      });
    } catch (e) {}
  }
  setInterval(tick, 30000); setTimeout(tick, 4000);

  var css = document.createElement('style');
  css.textContent = [
    '.md-card{padding:14px 16px}',
    '.sf-med{margin-top:12px;padding:12px 14px;border:1px solid var(--u-hair2,var(--line,#ccc));border-radius:14px}',
    '.sf-med-h{display:flex;align-items:baseline;gap:10px;margin-bottom:2px}.sf-med-h b{font-size:15px}.sf-med-h span{flex:1;font-size:12.5px;color:var(--ink-3)}',
    '.md-sum{font-size:13.5px;margin-bottom:6px}.md-sum b{font-size:17px}',
    '.md-row{display:flex;align-items:center;gap:12px;padding:11px 0;border-top:1px solid var(--line)}',
    '.md-row:first-of-type{border-top:0}',
    '.md-t{flex:0 0 74px;font-weight:700;font-size:14px;font-variant-numeric:tabular-nums}',
    '.md-n{flex:1;min-width:0;display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 8px}.md-n b{font-size:14.5px}.md-n span{font-size:13px;color:var(--ink-2,var(--ink-3))}.md-n small{flex-basis:100%;font-size:12px;color:var(--ink-3)}',
    '.md-row.done .md-t,.md-row.done .md-n b{opacity:.55}.md-row.done small{color:var(--green)}',
    '.md-row.late small{color:var(--signal);font-weight:600}',
    '.md-empty{font-size:13px;color:var(--ink-3);line-height:1.7;margin:2px 0 10px}',
    '.md-note{font-size:11.5px;color:var(--ink-3);line-height:1.6;margin:10px 0 0}',
    '.md-times{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:8px}',
    '.md-rep{padding:10px 0;border-top:1px solid var(--line)}.md-st{font-size:11px;color:var(--ink-3);border:1px solid var(--line);border-radius:999px;padding:1px 8px;margin-left:4px}',
    '.md-hist{margin:6px 0 0;padding-left:18px;font-size:12px;color:var(--ink-3)}'
    + '.md-sum .md-next{display:block;margin-top:4px;font-size:12.5px;color:var(--ink-3)}'
  ].join('');
  document.head.appendChild(css);

  /* 투약 화면(＋ 입력 ▸ 투약): 오늘 먹일 약 + 적어 둔 약 전체 + 최근 30일 */
  function view() {
    var today = dayKey(), all = meds().map(function (m) {
      var on = activeOn(m, today);
      return '<div class="md-row"><div class="md-n" style="flex:1"><b>' + esc(m.name) + '</b><span>' + esc(m.dose || '') + '</span><small>' + (m.times || []).map(tLabel).join(', ') + (m.memo ? ' · ' + esc(m.memo) : '') + (on ? '' : ' · 끝냄') + '</small></div>'
        + (on ? '<button class="btn btn-line btn-sm" data-act="med-end" data-v="' + m.id + '">끝내기</button>' : '') + '<button class="btn btn-line btn-sm" data-act="med-edit" data-v="' + m.id + '">수정</button></div>';
    }).join('');
    return '<div class="page-head"><div><div class="eyebrow">Medication · ' + esc((S.pet && S.pet.name) || '') + '</div><h1>투약</h1></div></div>'
      + '<button class="btn btn-primary" data-act="med-add" style="width:100%;margin:4px 0 6px">＋ 약 추가</button>'
      + homeCard()
      + '<div class="sec-head" style="margin-top:22px"><h2>등록한 약</h2><span class="rule"></span></div><div class="card md-card">' + (all || '<p class="md-empty">아직 등록한 약이 없습니다. 「＋ 약 추가」로 약 이름과 투약 시각을 한 번만 등록해 두면, 그 시각마다 알려 드립니다.</p>') + '</div>'
      + reportHtml(30);
  }
  /* 오늘 화면 맨 위(한눈에 보는 칸) 안에 넣는 투약 줄: 오늘 먹일 약이 있을 때만 보입니다 */
  function heroHtml() {
    try {
      var day = dayKey(), sl = slotsOn(day); if (!sl.length) return '';
      var now = new Date(), nowHM = p2(now.getHours()) + ':' + p2(now.getMinutes()), left = 0;
      var rows = sl.map(function (s) {
        var l = logOf(s.m.id, day, s.t), done = l && l.st === 'given', late = !done && s.t < nowHM; if (!done) left++;
        return '<div class="md-row' + (done ? ' done' : late ? ' late' : '') + '"><div class="md-t">' + tLabel(s.t) + '</div><div class="md-n"><b>' + esc(s.m.name) + '</b><span>' + esc(s.m.dose || '') + '</span>'
          + '<small>' + (done ? '투약 완료 · ' + hm(l.ts) + ' · ' + esc(l.by || '') : late ? '아직 기록이 없습니다' : '투약 시각 전입니다') + '</small></div>'
          + (done ? '<button class="btn btn-line btn-sm" data-act="med-undo" data-v="' + l.id + '">취소</button>' : '<button class="btn btn-primary btn-sm" data-act="med-give" data-v="' + s.m.id + '" data-t="' + s.t + '">투약 완료</button>') + '</div>';
      }).join('');
      return '<div class="sf-med"><div class="sf-med-h"><b>투약</b><span>' + (left ? '오늘 남은 ' + left + '번' : '오늘 모두 마쳤습니다') + '</span><button type="button" class="linkbtn" data-act="route" data-v="meds">약 관리</button></div>' + rows + '</div>';
    } catch (e) { return ''; }
  }
  /* 오늘 할 일 체크리스트(soft.js todo)가 쓰는 오늘 투약 칸 — 읽기만 */
  M.today = function () { try { var day = dayKey(); return slotsOn(day).map(function (s) { var l = logOf(s.m.id, day, s.t); return { id: s.m.id, t: s.t, tl: tLabel(s.t), name: s.m.name, dose: s.m.dose || '', done: !!(l && l.st === 'given'), logId: l && l.st === 'given' ? l.id : '', at: l && l.ts ? hm(l.ts) : '' }; }); } catch (e) { return []; } };
  M.heroHtml = heroHtml;
  M.view = view;
  M.homeCard = homeCard; M.insights = insights; M.reportHtml = reportHtml; M.adherence = adherence;
  M.count = function () { return meds().filter(function (m) { return activeOn(m, dayKey()); }).length; };
  return M;
})();
