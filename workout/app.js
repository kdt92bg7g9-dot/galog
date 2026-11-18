/* Workout — 1단계: 운동 기록(스톱워치·안내 모드) · 종목 목록 · 분할 루틴 · 보고서 · 백업
   · 모든 기록은 본인 계정에만 저장되며(RLS) 다른 이용자에게 공개되지 않습니다.
   · AI·외부 API 를 호출하지 않습니다. 추천은 내 기록 안에서만 계산합니다. */
(function () {
  'use strict';
  var SB_URL = 'https://rnyfvhttbqkuaixotloc.supabase.co';
  var SB_KEY = 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-';
  var MAIL = '<a href="mailto:admin@datasmith.co.kr?subject=%5BWorkout%20%EB%AC%B8%EC%9D%98%5D&body=Workout%20%EA%B4%80%EB%A0%A8%20%EB%AC%B8%EC%9D%98%EC%9E%85%EB%8B%88%EB%8B%A4.%0A%0A%E2%80%94%20%EA%B0%80%EC%9E%85%ED%95%9C%20%EC%9D%B4%EB%A9%94%EC%9D%BC%3A%20%0A%E2%80%94%20%EB%AC%B8%EC%9D%98%20%EB%82%B4%EC%9A%A9%3A%20">관리팀</a>';
  var PARTS = window.WK_EX.PARTS, CATALOG = window.WK_EX.ALL;
  var SPORTS = [['gym', '헬스'], ['golf', '골프'], ['baseball', '야구'], ['soccer', '축구'], ['tennis', '테니스'], ['running', '러닝'], ['etc', '기타']];
  var SPORT_KO = new Proxy({}, { get: function (t, k) { return t[k] !== undefined ? t[k] : (typeof k === 'string' ? k : undefined); } }); SPORTS.forEach(function (s) { SPORT_KO[s[0]] = s[1]; });
  var SPORT_HINT = { golf: '예: 86타 · 18홀', baseball: '예: 3타수 2안타', soccer: '예: 2골 1어시스트', tennis: '예: 2세트 승', running: '예: 5.2km', etc: '예: 요가 40분' };
  var DAYS = ['일', '월', '화', '수', '목', '금', '토'];
  var PACE = { slow: 2400, normal: 1800, fast: 1300 };
  var DRAFT_KEY = 'wk-draft-v1';
  var S = { sb: null, uid: null, tab: 'dash', sessions: [], sets: [], custom: [], plan: null, month: ym(new Date()), sport: 'gym', sel: [], pick: false, queue: [], view: 'front', q: '', draft: null, last: null, missing: false, busy: false, com: { cm: null, ex: null, feed: null, sub: 'feed', file: null, miss: false, tt: null, rank: null, metric: 'time' }, pubNext: false, ext: {}, flows: [], metrics: [], profile: null, body: [], msport: 'gym', rsport: 'all' };
  function X(n) { return window[n] || null; }

  /* ---------- 유틸 ---------- */
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ym(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1); }
  function addM(s, n) { var p = s.split('-'); return ym(new Date(+p[0], +p[1] - 1 + n, 1)); }
  function mLabel(s) { var p = s.split('-'); return p[0] + '년 ' + (+p[1]) + '월'; }
  function dstr(d) { d = new Date(d); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function dayDiff(a, b) { var x = new Date(dstr(a) + 'T00:00:00'), y = new Date(dstr(b) + 'T00:00:00'); return Math.round((y - x) / 864e5); }
  function dlabel(d) { d = new Date(d); return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 (' + DAYS[d.getDay()] + ')'; }
  function clock(sec) { sec = Math.max(0, Math.floor(sec)); var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60; return (h ? h + ':' + pad(m) : m) + ':' + pad(s); }
  function mins(sec) { return sec >= 3600 ? Math.floor(sec / 3600) + '시간 ' + Math.round(sec % 3600 / 60) + '분' : Math.round(sec / 60) + '분'; }
  function kg(n) { return (Math.round(n * 10) / 10).toLocaleString('ko-KR') + 'kg'; }
  function vol(n) { return Math.round(n).toLocaleString('ko-KR') + 'kg'; }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  /* 종목마다 「횟수(회)」 또는 「시간(초)」로 기록 — 초로 정한 종목은 세트 기록의 reps 칸에 초를 넣어요(서버 변경 없음). 정한 단위는 이 기기에 기억합니다. */
  var UNITS_KEY = 'wk-units-v1';
  function unitMap() { try { var o = JSON.parse(lsGet(UNITS_KEY) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } }
  function unitOf(key) { return unitMap()[key] === 'sec' ? 'sec' : 'rep'; }
  /* 내가 정한 목표 횟수(2026-11-18 대표 「20회로 저장해 뒀는데 자꾸 +1이 됨」 — 고침): 예전에는 다음 운동의 목표를 「지난번에 실제로 한 횟수」에서 가져와서,
     자동 목표가 한 번 +1 한 값이 다음 운동의 기준이 되고 거기에 또 +1 이 붙어 20 → 21 → 22 로 계속 올라갔습니다.
     이제 운동 고르기 화면에서 직접 정한 횟수를 이 기기에 기억해 두고(wk-goal), 다음 운동은 그 값에서 시작합니다. 자동 목표는 그 운동 한 번에만 +1 하고 기억한 값은 건드리지 않습니다. 기록은 바꾸지 않습니다. */
  function goalMap() { try { return JSON.parse(lsGet('wk-goal') || '{}') || {}; } catch (e) { return {}; } }
  function goalGet(key) { var v = +goalMap()[key]; return v > 0 ? v : null; }
  function goalSet(key, v) { if (!key) return; var m = goalMap(); if (+v > 0) m[key] = +v; else delete m[key]; lsSet('wk-goal', JSON.stringify(m)); }
  function setUnit(key, u) { var m = unitMap(); if (u === 'sec') m[key] = 'sec'; else delete m[key]; lsSet(UNITS_KEY, JSON.stringify(m)); }
  function secL(n) { n = Math.round(+n || 0); var m = Math.floor(n / 60), r = n % 60; return m ? m + '분' + (r ? ' ' + r + '초' : '') : r + '초'; }
  function uLbl(key) { return unitOf(key) === 'sec' ? '초' : '회'; }
  function repLim(key) { return unitOf(key) === 'sec' ? [5, 600] : [1, 100]; }
  function volOf(x) { return unitOf(x.exercise_key) === 'sec' ? 0 : x.reps * x.weight_kg; }   /* 초로 하는 종목은 볼륨(횟수×무게)에 넣지 않습니다 */
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function isMissing(err) { var m = String(err && (err.message || err.code) || ''); return /42P01|PGRST20[45]|does not exist|schema cache|Could not find/i.test(m); }
  function toast(t, err) {
    var e = $('toast'); if (!e) { e = document.createElement('div'); e.id = 'toast'; e.setAttribute('role', 'status'); document.body.appendChild(e); }
    e.className = err ? 'err' : ''; e.textContent = t; e.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(function () { e.hidden = true; }, err ? 4500 : 2200);
  }
  function root() { return $('app'); }
  function draw(h) { root().innerHTML = h; var t = document.getElementById('dsth'); if (t && window.DS_THEME) window.DS_THEME.mount(t); }
  function fail(e) {
    console.error(e);
    if (isMissing(e)) { S.missing = true; return render(); }
    draw('<div class="card"><h2>불러오지 못했습니다</h2><p class="sub">' + esc(e && e.message || e) + '</p><button class="btn pri" data-act="reload">다시 시도</button></div>');
  }
  function exKey(p, n) { return p + ':' + n; }
  function allEx() { return CATALOG.concat(S.custom.map(function (c) { return { key: exKey(c.part, c.name), name: c.name, part: c.part, sub: '직접 추가', gear: '', custom: true, id: c.id }; })); }

  /* ---------- 모달 ---------- */
  function sheet(html, validate) {
    return new Promise(function (res) {
      var ov = document.createElement('div'); ov.className = 'ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
      ov.innerHTML = '<div class="sheet">' + html + '</div>';
      function close(v) { document.removeEventListener('keydown', key, true); ov.remove(); res(v); }
      function key(e) { if (e.key === 'Escape') { e.stopPropagation(); close(null); } }
      ov.addEventListener('click', function (e) {
        if (e.target === ov) return close(null);
        var b = e.target.closest('[data-m]'); if (!b) return;
        if (b.getAttribute('data-m') === 'cancel') return close(null);
        var vals = { _m: b.getAttribute('data-m') }; ov.querySelectorAll('[data-f]').forEach(function (f) { vals[f.getAttribute('data-f')] = f.value; });
        if (b.getAttribute('data-m') === 'ok' && validate && !validate(vals)) return;
        close(vals);
      });
      document.addEventListener('keydown', key, true); document.body.appendChild(ov);
      var first = ov.querySelector('[data-f]'); if (first) first.focus();
    });
  }
  function confirmDlg(title, text, ok, danger) {
    return sheet('<h2>' + esc(title) + '</h2><p>' + text + '</p><div class="row"><button class="btn" data-m="cancel">취소</button><button class="btn ' + (danger ? 'dng' : 'pri') + '" data-m="ok">' + esc(ok || '확인') + '</button></div>').then(function (v) { return !!(v && v._m === 'ok'); });
  }
  function confirmDel(what) {
    return confirmDlg(what + ' 삭제', '삭제하면 <b>되돌릴 수 없습니다.</b> 정말 삭제하시겠습니까?', '다음', true).then(function (a) {
      return a ? confirmDlg('한 번 더 확인', '정말 ' + what + '을(를) 삭제하시겠습니까? 되돌릴 수 없습니다.', '삭제', true) : false;
    });
  }

  /* ---------- 데이터 ---------- */
  function loadAll() {
    var sb = S.sb;
    return Promise.all([
      sb.from('wk_sessions').select('*').order('started_at', { ascending: false }).limit(1000),
      sb.from('wk_sets').select('*').order('done_at', { ascending: true }).limit(20000),
      sb.from('wk_custom_exercises').select('*').order('created_at', { ascending: true }),
      sb.from('wk_plans').select('*').maybeSingle(),
      sb.from('wk_community').select('*').maybeSingle()
    ]).then(function (r) {
      for (var i = 0; i < 3; i++) if (r[i].error) throw r[i].error;
      if (r[3].error && !isMissing(r[3].error)) throw r[3].error;
      if (r[4].error && !isMissing(r[4].error)) throw r[4].error;
      S.com.miss = !!(r[4].error); S.com.cm = (r[4].data) || null;
      S.sessions = r[0].data || []; S.sets = r[1].data || []; S.custom = r[2].data || []; S.plan = r[3].data || null; S.missing = false;
    }).then(function () { return Promise.resolve(sb.rpc('wk_popular_exercises')).then(function (r) { S.pop = (r && !r.error && r.data) || []; }).catch(function () { S.pop = []; }); }).then(function () { return Promise.all([X('WK_FLOW') && WK_FLOW.load(), X('WK_BODY') && WK_BODY.load()]).then(function () { return Promise.all([X('WK_MEAL') && WK_MEAL.load(), X('WK_PARTY') && WK_PARTY.load()]); }).catch(function () {}); });
  }
  function setsOf(sid) { return S.sets.filter(function (x) { return x.session_id === sid; }); }
  function sessVol(sid) { return setsOf(sid).reduce(function (a, x) { return a + volOf(x); }, 0); }
  function lastWeight(key) { for (var i = S.sets.length - 1; i >= 0; i--) if (S.sets[i].exercise_key === key && S.sets[i].weight_kg > 0) return S.sets[i].weight_kg; return 0; }
  /* 지난번 기록: 이 종목을 가장 최근에 한 운동(지금 하는 운동은 빼고)의 세트별 무게 — 「지난번 무게 넣기」에 씁니다 */
  function prevSets(key) {
    var cur = S.draft && S.draft.sid, last = null, i;
    for (i = S.sets.length - 1; i >= 0; i--) { var x = S.sets[i]; if (x.exercise_key === key && x.session_id !== cur) { last = x.session_id; break; } }
    if (!last) return null;
    var a = S.sets.filter(function (y) { return y.session_id === last && y.exercise_key === key; }); if (!a.length) return null;
    var ss = S.sessions.filter(function (z) { return z.id === last; })[0];
    return { w: a.map(function (y) { return +y.weight_kg || 0; }), day: (ss && ss.started_at) || a[0].done_at };
  }
  function prevW(ps, setNo) { return ps.w[Math.min(setNo, ps.w.length) - 1]; }

  /* ---------- 코치: 내 기록으로 만든 참고용 추천 (2026-11-12 대표 지시) ----------
     · 세트 시간(active_sec)과 세트 사이 실제로 쉰 시간(기록 시각의 차이)을 내 기록에서만 계산합니다. 새로 모으는 정보는 없습니다.
     · 추천은 참고용입니다. 무게는 저절로 바꾸지 않습니다(다칠 수 있어 권하기만 하고, 「추천 무게 넣기」를 눌렀을 때만 넣음).
     · 「자동 추천」(예전 이름 자동 목표, 2026-11-18 대표 지시로 바꿈)은 이 기기에만 저장되는 설정입니다(wk-coach-auto). 켜면 추천을 이번 운동에만 적용하고, 종목 관리에 저장한 값은 그대로 둡니다. */
  function coachAuto() { return lsGet('wk-coach-auto') === '1'; }
  function secTxt(v) { v = Math.round(v); return v >= 60 ? Math.floor(v / 60) + '분' + (v % 60 ? ' ' + (v % 60) + '초' : '') : v + '초'; }
  function avgOf(a) { return a.reduce(function (x, y) { return x + y; }, 0) / a.length; }
  function coachOf(a) {   /* 한 번의 운동에서 한 종목의 세트들 → 평균 세트 시간·평균 쉰 시간 */
    a = a.slice().sort(function (x, y) { return Date.parse(x.done_at) - Date.parse(y.done_at); });
    var o = { n: a.length, reps: a.map(function (x) { return +x.reps || 0; }), work: null, rest: null, ws: [], rs: [], wt: Math.max.apply(null, a.map(function (x) { return +x.weight_kg || 0; })) }, i;
    a.forEach(function (x) { if (x.active_sec != null && x.active_sec > 0) o.ws.push(+x.active_sec); });
    for (i = 1; i < a.length; i++) { if (a[i].active_sec == null) continue; var g = (Date.parse(a[i].done_at) - a[i].active_sec * 1000 - Date.parse(a[i - 1].done_at)) / 1000; if (g >= 5 && g <= 1800) o.rs.push(g); }
    if (o.ws.length) o.work = avgOf(o.ws); if (o.rs.length) o.rest = avgOf(o.rs);
    return o;
  }
  function coachHist(key, n) {   /* 이 종목을 한 최근 운동들(지금 하는 운동은 빼고, 가까운 것부터 n개) */
    var cur = S.draft && S.draft.sid, ids = [], out = [], i;
    for (i = S.sets.length - 1; i >= 0 && ids.length < (n || 3); i--) { var x = S.sets[i]; if (x.exercise_key === key && x.session_id !== cur && ids.indexOf(x.session_id) < 0) ids.push(x.session_id); }
    ids.forEach(function (id) {
      var a = S.sets.filter(function (y) { return y.session_id === id && y.exercise_key === key; }); if (!a.length) return;
      var ss = S.sessions.filter(function (z) { return z.id === id; })[0], o = coachOf(a); o.day = (ss && ss.started_at) || a[0].done_at; out.push(o);
    });
    return out;
  }
  function coachPrev(key) { return coachHist(key, 1)[0] || null; }
  /* ---------- 자동 추천의 계산 방식 (2026-11-18 대표 지시: 「지난 기록 +1」이 아니라 흐름을 보고) ----------
     · 횟수(시간)는 「내가 정한 목표 ~ 목표 + 폭」 범위 안에서만 올립니다. 범위 끝을 채우면 더 늘리지 않고,
       무게가 있는 종목은 「무게 한 단계 위 + 횟수는 목표부터 다시」를 권합니다. 맨몸·시간 종목은 세트를 늘리거나 더 어려운 동작을 권합니다.
     · 지난번 한 번이 아니라 최근 기록을 함께 봅니다. 두 번 이어서 목표에 크게 못 미치면 무게를 한 단계 낮추는 것을 권합니다.
     · 무게는 권하기만 합니다(다칠 수 있어 저절로 바꾸지 않음). 「추천 무게 넣기」를 눌렀을 때만 들어갑니다.
     · 「내 나이 · 체성분 반영」(wk-coach-body, 이 기기 설정, 기본 꺼짐)을 켠 경우에만 나이·체성분으로 올리는 속도를 늦춥니다(WK_BODY.pace).
       「○○대는 ○kg」 같은 표준 수치는 쓰지 않습니다 — 확인된 통계가 없고, 따르다 다칠 수 있습니다. */
  function coachBodyOn() { return lsGet('wk-coach-body') === '1'; }
  function coachPace() { try { return coachBodyOn() && window.WK_BODY && WK_BODY.pace ? WK_BODY.pace() : null; } catch (e) { return null; } }
  function coachBand(tg, sec) {   /* 올리는 폭: 설정(wk-coach-band)이 없으면 목표 크기에 맞춰 */
    var v = +lsGet('wk-coach-band') || 0;
    if (sec) return v ? v * 5 : tg <= 30 ? 15 : tg <= 60 ? 20 : 30;
    return v || (tg <= 5 ? 2 : tg <= 12 ? 4 : 5);
  }
  function coachStep(wt, cap) { var st = wt < 50 ? 2.5 : 5; return cap ? Math.min(st, cap) : st; }
  function coachEval(e, p, when, q) {   /* e: 종목(목표 횟수·쉬는 시간), p: 비교할 기록, when: '지난번' | '이번', q: p 바로 앞의 기록(없으면 찾아봄) */
    if (!p || p.n < 2) return null;
    if (q === undefined) { var hs = coachHist(e.key, 2); q = when === '이번' ? hs[0] : hs[1]; }
    var sec = e.unit === 'sec', u = sec ? '초' : '회', tg = +e.reps || 0, rest = +e.rest || 0, first = p.reps[0], last = p.reps[p.n - 1], mn = Math.min.apply(null, p.reps), up = sec ? 5 : 1;
    var r = { p: p, msgs: [], items: [], reps: null, rest: null, wu: null, lo: tg, hi: tg }, add = function (k, hl, t) { r.msgs.push(t); r.items.push({ k: k, hl: hl }); }, ku = sec ? '시간' : '횟수', nx = when === '이번' ? '다음에는 ' : '이번에는 ';
    var B = coachPace(), need = B ? B.need : 1, wt = +p.wt || 0, qm = q && q.n ? Math.min.apply(null, q.reps) : -1, qw = q ? +q.wt || 0 : 0;
    var hi = Math.min(repLim(e.key)[1], tg + coachBand(tg, sec)); r.hi = hi;
    var slow = B && B.why ? ' 내 ' + B.why + '에 맞춰 천천히 올립니다.' : '';
    var hit = tg > 0 && mn >= tg, drop = !hit && first > 0 && (last <= first * 0.7 || (tg > 0 && mn < tg * 0.7));
    if (hit && mn >= hi) {   /* 범위 끝까지 채움 → 횟수는 그대로, 무게·세트로 */
      if (hi > tg) r.reps = hi;
      var twice = need < 2 || (qm >= hi && qw >= wt);
      if (!sec && wt > 0 && !(B && B.noW)) {
        if (twice) { var nw = wt + coachStep(wt, B && B.cap); r.wu = { w: nw, reps: tg }; add('무게', wt + 'kg → ' + nw + 'kg', when + ' ' + p.n + '세트 모두 ' + hi + u + '를 채웠습니다. 횟수를 더 늘리기보다 무게를 ' + nw + 'kg으로 올리고 ' + tg + u + '부터 다시 쌓아 보시길 권합니다.'); }
        else add('유지', hi + u + ' 한 번 더', when + ' ' + p.n + '세트 모두 ' + hi + u + '를 채웠습니다. 한 번 더 같은 목표로 채운 뒤 무게를 올려 보시길 권합니다.' + slow);
      } else add('세트', '세트 +1 또는 더 어려운 동작', when + ' ' + p.n + '세트 모두 ' + hi + u + '를 채웠습니다. ' + (sec ? '시간을' : '횟수를') + ' 더 늘리기보다 세트를 하나 늘리거나 조금 더 어려운 동작으로 바꿔 보시길 권합니다.');
    } else if (hit) {   /* 범위 안 → 한 단계씩 */
      var cur = Math.min(hi, sec ? Math.floor(mn / 5) * 5 : mn), ok = need < 2 || (qm >= cur && qw >= wt), nxt = ok ? Math.min(hi, cur + up) : cur;
      if (nxt > tg) r.reps = nxt;
      if (ok) add(ku, cur + u + ' → ' + nxt + u, when + ' ' + p.n + '세트 모두 ' + cur + u + ' 이상 채웠습니다. ' + nx + nxt + u + '를 권합니다(' + tg + '~' + hi + u + ' 안에서 올립니다).');
      else add('유지', cur + u + ' 한 번 더', when + ' ' + p.n + '세트 모두 ' + cur + u + ' 이상 채웠습니다. ' + nx + '한 번 더 ' + cur + u + '로 진행하시길 권합니다.' + slow);
    } else if (drop) { var ak = 1; try { if (window.WK_BODY && WK_BODY.ageMul) ak = WK_BODY.ageMul() || 1; } catch (eA) {}   /* 50세 이상은 쉬는 시간을 조금 더 길게 권합니다(추정) */
      var nr = Math.min(300, Math.round((Math.max(rest, 30) + 30 * ak) / 5) * 5); if (nr > rest) { r.rest = nr; add('휴식', secTxt(rest) + ' → ' + secTxt(nr), when + ' ' + (sec ? '버틴 시간이 ' : '횟수가 ') + first + u + '에서 ' + last + u + '로 줄었습니다. 쉬는 시간을 ' + secTxt(nr) + '로 늘려 보시길 바랍니다.'); }
      if (!sec && wt > 2.5 && tg > 0 && mn < tg * 0.7 && qm >= 0 && qm < tg * 0.7 && qw >= wt) { var dw = wt - coachStep(wt, 0); r.wu = { w: dw, reps: tg, down: 1 }; add('무게', wt + 'kg → ' + dw + 'kg', '두 번 이어서 목표 ' + tg + u + '에 못 미쳤습니다. 무게를 ' + dw + 'kg으로 한 단계 낮춰 목표를 채우는 것부터 권합니다.'); }
    }
    if (p.rest != null && rest && !drop && p.rest > rest + 45) add('휴식', '평균 ' + secTxt(p.rest) + ' · 정해 둔 ' + secTxt(rest), when + ' 실제로 쉰 시간은 평균 ' + secTxt(p.rest) + '로, 정해 둔 ' + secTxt(rest) + '보다 깁니다. 운동이 길어진다면 ' + secTxt(rest) + '에 맞춰 줄여 보시길 바랍니다.');
    return r;
  }
  /* 추천 한 줄: 무엇을(알약) · 얼마나(굵게) 를 먼저, 풀이는 아래 작은 글로 (2026-11-18 대표 「중요한 것만 하이라이트 — 눈에 안 들어옴」) */
  function coachRows(msgs, items) {
    return '<ul class="crs">' + msgs.map(function (m, i) { var it = items && items[i];
      return it ? '<li class="cr"><span class="cr-h"><i class="ck">' + esc(it.k) + '</i><b class="chl num">' + esc(it.hl) + '</b></span><span class="ct">' + esc(m) + '</span></li>' : '<li>' + esc(m) + '</li>'; }).join('') + '</ul>';
  }
  function coachStat(p) { var t = []; if (p.work != null) t.push('세트당 평균 ' + secTxt(p.work) + ' 운동'); if (p.rest != null) t.push('평균 ' + secTxt(p.rest) + ' 휴식'); return t.join(' · '); }
  function coachApply(e, r) {   /* 자동 추천: 추천을 이번 운동에만 적용(한 종목에 한 번) */
    if (!coachAuto() || e.cz || e.cno || !r) return; e.cz = 1; e.r0 = e.reps; e.s0 = e.rest;
    if (r.reps) e.reps = r.reps; if (r.rest) e.rest = r.rest;
    var ct = coachChg(e); if (ct) setTimeout(function () { try { toast('자동 추천을 적용했습니다 — ' + ct); } catch (x) {} }, 0);   /* 바뀐 것을 그 자리에서 알림(2026-11-18 대표 지시) */
  }
  /* 자동 추천이 바꾼 것을 글로: 「목표 20회 → 21회 · 쉬는 시간 1분 → 1분 30초」. 바뀐 것이 없으면 빈 글 */
  function coachChg(e) {
    if (!e || !e.cz) return ''; var u = e.unit === 'sec' ? '초' : '회', t = [];
    if (e.reps !== e.r0) t.push('목표 ' + e.r0 + u + ' → ' + e.reps + u);
    if (e.rest !== e.s0) t.push('쉬는 시간 ' + secTxt(e.s0) + ' → ' + secTxt(e.rest));
    return t.join(' · ');
  }
  /* 운동하는 동안 내내 보이는 한 줄: 자동 추천이 목표를 바꿨다는 것과 되돌리는 단추 */
  function coachLine(e) {
    var t = coachChg(e); if (!t) return '';
    return '<p class="coach-auto" role="status"><b>자동 추천</b><span>지난 기록을 보고 이번 운동만 바꿨습니다. ' + esc(t) + '</span><button type="button" class="btn sm" data-act="coachKeep">원래대로</button></p>';
  }
  function coachUndo(e) { if (e && e.cz) { e.reps = e.r0; e.rest = e.s0; e.cz = 0; } }
  function coachCard(D, e) {   /* 종목을 시작할 때 한 번: 지난 기록 요약 + 추천 + 자동 추천 켜고 끄기 */
    if (S.sets.some(function (x) { return x.session_id === D.sid && x.exercise_key === e.key; })) return '';
    var base = e.cz ? { key: e.key, unit: e.unit, reps: e.r0, rest: e.s0 } : e, p = coachPrev(e.key), r = coachEval(base, p, '지난번'); if (!r) return '';
    coachApply(e, r);
    var d = new Date(p.day), st = coachStat(p), on = coachAuto(), ap = [];
    if (e.cz && r.reps) ap.push('목표 ' + e.reps + (e.unit === 'sec' ? '초' : '회')); if (e.cz && r.rest) ap.push('쉬는 시간 ' + secTxt(e.rest));
    e.wu = r.wu || null;   /* 추천 무게(권하기만 함 — 「넣기」를 눌렀을 때만 들어감) */
    var wb = r.wu ? '<div class="coach-w"><button type="button" class="btn sm' + (e.cw ? ' on' : '') + '" data-act="coachW"' + (e.cw ? ' disabled' : '') + '>' + (e.cw ? '추천 무게를 넣었습니다' : '추천 무게 ' + r.wu.w + 'kg 넣기') + '</button><span class="sub">' + (r.wu.down ? '무게를 낮추고 목표 ' : '무게를 올리고 목표 ') + r.wu.reps + (e.unit === 'sec' ? '초' : '회') + '로 진행합니다. 무겁게 느껴지면 원래 무게로 하시길 바랍니다.</span></div>' : '';
    var hasB = false; try { hasB = !!(window.WK_BODY && WK_BODY.pace && WK_BODY.pace()); } catch (eB) {}
    var bo = coachBodyOn(), bb = hasB ? '<div class="coach-f"><button type="button" class="btn sm' + (bo ? ' on' : '') + '" data-act="coachBody" aria-pressed="' + bo + '">내 나이 · 체성분 반영 ' + (bo ? '켜짐' : '꺼짐') + '</button><span class="sub">' + (bo ? '설정에 적은 나이와 체성분에 맞춰 올리는 속도를 조절합니다.' : '켜면 설정에 적은 나이와 체성분에 맞춰 올리는 속도를 조절합니다.') + '</span></div>' : '';
    return '<div class="coach"><div class="coach-h"><b>지난 기록으로 본 추천</b><span>참고용</span></div>'
      + (st ? '<p class="sub">지난번(' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일) ' + st + '</p>' : '')
      + (r.msgs.length ? coachRows(r.msgs, r.items) : '<p class="sub">지난번과 같은 목표로 진행합니다.</p>')
      + wb
      + '<div class="coach-f"><button type="button" class="btn sm' + (on ? ' on' : '') + '" data-act="coachAuto" aria-pressed="' + on + '">자동 추천 ' + (on ? '켜짐' : '꺼짐') + '</button><span class="sub">' + (ap.length ? '이번 운동에 적용했습니다: ' + ap.join(' · ') : on ? '추천이 있으면 이번 운동에 바로 적용합니다.' : '켜면 추천한 목표 횟수와 쉬는 시간을 이번 운동에 바로 적용합니다.') + '</span></div>' + bb + '</div>';
  }
  function coachDone(D) {   /* 운동을 끝낼 때: 이번 운동의 세트 시간·쉰 시간 요약과 다음 운동을 위한 추천 */
    try {
      if (!D || D.sport !== 'gym' || !D.queue) return null;
      var ws = [], rs = [], recs = [];
      D.queue.forEach(function (q) {
        var a = S.sets.filter(function (x) { return x.session_id === D.sid && x.exercise_key === q.key; }); if (!a.length) return;
        var p = coachOf(a); ws = ws.concat(p.ws); rs = rs.concat(p.rs);
        var r = coachEval({ key: q.key, unit: q.unit, reps: q.cz ? q.r0 : q.reps, rest: q.cz ? q.s0 : q.rest }, p, '이번');
        if (r && r.msgs.length) recs.push({ name: q.name, msgs: r.msgs, items: r.items });
      });
      if (!ws.length && !rs.length && !recs.length) return null;
      return { work: ws.length ? avgOf(ws) : null, rest: rs.length ? avgOf(rs) : null, recs: recs.slice(0, 6) };
    } catch (er) { return null; }
  }
  /* 설정의 나이·체성분에서 나온 참고 가운데, 이 부위(들)에 해당하는 것과 나이 안내만 골라 보여 줍니다(최대 2개) */
  function bodyTipsFor(parts) {
    var tp = []; try { if (window.WK_BODY && WK_BODY.tips) tp = WK_BODY.tips(); } catch (eT) {}
    if (!tp.length) return '';
    var ps = (parts || []).filter(Boolean), pick = tp.filter(function (x) { return x.k === '좌우 균형' ? ps.indexOf(x.part) >= 0 : x.k === '나이' || (x.part && ps.indexOf(x.part) >= 0); }).slice(0, 2);
    if (!pick.length) return '';
    return '<div class="coach" style="margin-top:12px"><div class="coach-h"><b>내 나이·체성분에 맞춘 참고</b><span>참고용</span></div><ul>' + pick.map(function (x) { return '<li><b>' + esc(x.k) + '</b> — ' + esc(x.t) + '</li>'; }).join('') + '</ul></div>';
  }
  function coachDoneHtml(L) {
    var c = L.coach, h = '';
    if (c) {
      h += '<div class="coach" style="margin-top:12px"><div class="coach-h"><b>이번 운동 돌아보기</b><span>참고용</span></div>';
      var st = coachStat(c); if (st) h += '<p class="sub">' + st + '</p>';
      if (c.recs.length) h += c.recs.map(function (x) { return '<p class="coach-n"><b>' + esc(x.name) + '</b></p>' + coachRows(x.msgs, x.items); }).join('') + '<p class="sub">다음에 같은 종목을 시작할 때 다시 알려 드립니다.</p>';
      h += '</div>';
    }
    if (L.s && L.s.sport !== 'gym' && L.s.duration_sec) {   /* 헬스 밖 종목: 같은 종목의 지난번과 운동 시간 비교 */
      var pv = S.sessions.filter(function (z) { return z.ended_at && z.sport === L.s.sport && z.id !== L.s.id && z.duration_sec; }).sort(function (x, y) { return Date.parse(y.started_at) - Date.parse(x.started_at); })[0];
      if (pv) { var df = Math.round((L.s.duration_sec - pv.duration_sec) / 60); h += '<div class="coach" style="margin-top:12px"><div class="coach-h"><b>지난번과 비교</b><span>참고용</span></div><p class="sub">' + esc(SPORT_KO[L.s.sport] || '') + ' 운동 시간: ' + mins(L.s.duration_sec) + ' — 지난번' + (df === 0 ? '과 같습니다.' : '보다 ' + Math.abs(df) + '분 ' + (df > 0 ? '더 했습니다.' : '짧았습니다.')) + '</p></div>'; }
    }
    try { var sp = {}; S.sets.forEach(function (x) { if (L.s && x.session_id === L.s.id && x.part) sp[x.part] = 1; }); h += bodyTipsFor(Object.keys(sp)); } catch (eB) {}
    return h;
  }
  function done() { return S.sessions.filter(function (s) { return s.ended_at; }); }

  /* ---------- 추천 (내 기록 안에서만 계산) ---------- */
  function lastByPart() {
    var m = {}; done().forEach(function (s) { (s.parts || []).forEach(function (p) { if (!m[p] || new Date(s.started_at) > new Date(m[p])) m[p] = s.started_at; }); }); return m;
  }
  function recs() {
    var out = [], now = new Date(), dk = DAYS[now.getDay()], key = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][now.getDay()];
    var pl = S.plan && (S.plan.split || []).filter(function (x) { return x.day === key && x.parts && x.parts.length; })[0];
    if (pl) out.push({ t: '내 루틴 · ' + dk + '요일 ' + pl.parts.join('/'), parts: pl.parts });
    var cnt = {}, n = 0, since = new Date(now - 84 * 864e5);
    done().forEach(function (s) { var d = new Date(s.started_at); if (d >= since && d.getDay() === now.getDay()) { n++; (s.parts || []).forEach(function (p) { cnt[p] = (cnt[p] || 0) + 1; }); } });
    var top = Object.keys(cnt).filter(function (p) { return cnt[p] >= 2; }).sort(function (a, b) { return cnt[b] - cnt[a]; }).slice(0, 2);
    if (top.length) out.push({ t: '보통 ' + dk + '요일엔 ' + top.join('·') + ' 운동을 하셨습니다', parts: top });
    var lb = lastByPart();
    Object.keys(lb).map(function (p) { return { p: p, d: dayDiff(lb[p], now) }; }).filter(function (x) { return x.d >= 7 && x.p !== '유산소'; }).sort(function (a, b) { return b.d - a.d; }).slice(0, 2)
      .forEach(function (x) { out.push({ t: x.p + ' 운동한 지 ' + x.d + '일 지났습니다', parts: [x.p] }); });
    return out;
  }

  /* ---------- 몸 그림 (눌러서 부위 선택, 중복 가능) ---------- */
  function figure(rc) {   /* rc(부위) → 색 이름을 주면 누를 수 없는 「회복 단계」 그림으로 그립니다(대시보드 신체 회복) */
    /* 실제 사람 비율(약 7.5등신)로 다시 그린 인체 도안 — 앞·뒤 동시 표시. 눌러서 부위 선택(중복 가능). v3.02.12 */
    function pr(part, front, back) {
      var on = S.sel.indexOf(part) >= 0;
      if (rc) return '<g class="rg ' + rc(part) + '"><g transform="translate(0 6)">' + front + '</g><g transform="translate(200 6)">' + back + '</g></g>';
      return '<g class="rg" role="button" tabindex="0" aria-label="' + part + '" aria-pressed="' + on + '" data-act="part" data-v="' + part + '"><g transform="translate(0 6)">' + front + '</g><g transform="translate(200 6)">' + back + '</g></g>';
    }
    var base = "<ellipse cx=\"100\" cy=\"25\" rx=\"14\" ry=\"19\"/><path d=\"M100 40 L108 40 Q108 50 112 56 L100 58 Z M100 54 L114 54 Q126 58 136 62 Q146 66 148 78 L150 96 Q150 104 146 110 L128 108 Q127 130 124 146 Q128 156 129 168 Q131 196 124 222 Q121 232 123 244 Q126 262 118 286 L116 296 Q124 302 122 306 L104 306 Q102 298 104 290 Q103 262 105 240 Q107 228 105 222 Q103 196 100 166 Z M136 66 Q150 66 150 84 Q153 106 152 126 Q158 144 160 162 Q166 172 166 186 Q164 196 158 196 Q154 186 152 176 Q148 166 147 160 Q140 146 139 130 Q134 112 134 96 Z\"/><path d=\"M100 40 L108 40 Q108 50 112 56 L100 58 Z M100 54 L114 54 Q126 58 136 62 Q146 66 148 78 L150 96 Q150 104 146 110 L128 108 Q127 130 124 146 Q128 156 129 168 Q131 196 124 222 Q121 232 123 244 Q126 262 118 286 L116 296 Q124 302 122 306 L104 306 Q102 298 104 290 Q103 262 105 240 Q107 228 105 222 Q103 196 100 166 Z M136 66 Q150 66 150 84 Q153 106 152 126 Q158 144 160 162 Q166 172 166 186 Q164 196 158 196 Q154 186 152 176 Q148 166 147 160 Q140 146 139 130 Q134 112 134 96 Z\" transform=\"translate(200 0) scale(-1 1)\"/>";
    var F = {"어깨": "<path d=\"M127 62 Q140 61 146 70 Q150 80 149 94 Q146 104 140 108 Q137 96 134 88 Q131 78 127 72 Z\"/><path d=\"M127 62 Q140 61 146 70 Q150 80 149 94 Q146 104 140 108 Q137 96 134 88 Q131 78 127 72 Z\" transform=\"translate(200 0) scale(-1 1)\"/>", "가슴": "<path d=\"M101 66 Q112 62 126 63 Q131 70 133 82 Q132 92 130 97 Q120 104 108 103 Q102 101 101 96 Z\"/><path d=\"M101 66 Q112 62 126 63 Q131 70 133 82 Q132 92 130 97 Q120 104 108 103 Q102 101 101 96 Z\" transform=\"translate(200 0) scale(-1 1)\"/>", "복근": "<path d=\"M101.5 106 Q107 105 112 107 L112 119 L101.5 119 Z M101.5 122 L112 122 L112 134 L101.5 134 Z M101.5 137 L112 137 L112 149 Q107 151 101.5 150 Z M101.5 153 Q107 154 111 152 Q110 162 103 168 L101.5 168 Z\"/><path d=\"M101.5 106 Q107 105 112 107 L112 119 L101.5 119 Z M101.5 122 L112 122 L112 134 L101.5 134 Z M101.5 137 L112 137 L112 149 Q107 151 101.5 150 Z M101.5 153 Q107 154 111 152 Q110 162 103 168 L101.5 168 Z\" transform=\"translate(200 0) scale(-1 1)\"/><path d=\"M115 106 Q123 104 128 108 Q127 128 124 145 Q120 152 114 156 Q115 132 115 106 Z\"/><path d=\"M115 106 Q123 104 128 108 Q127 128 124 145 Q120 152 114 156 Q115 132 115 106 Z\" transform=\"translate(200 0) scale(-1 1)\"/>", "등": "", "팔": "<path d=\"M138 98 Q144 98 148 106 Q151 116 150 126 Q146 132 141 132 Q138 122 137 110 Z\"/><path d=\"M138 98 Q144 98 148 106 Q151 116 150 126 Q146 132 141 132 Q138 122 137 110 Z\" transform=\"translate(200 0) scale(-1 1)\"/><path d=\"M141 136 Q149 132 152 136 Q157 146 159 160 Q156 164 152 163 Q146 150 141 136 Z\"/><path d=\"M141 136 Q149 132 152 136 Q157 146 159 160 Q156 164 152 163 Q146 150 141 136 Z\" transform=\"translate(200 0) scale(-1 1)\"/>", "다리": "<path d=\"M102 168 Q112 160 126 152 Q131 170 128 196 Q126 210 122 220 Q114 224 108 220 Q104 196 102 168 Z\"/><path d=\"M102 168 Q112 160 126 152 Q131 170 128 196 Q126 210 122 220 Q114 224 108 220 Q104 196 102 168 Z\" transform=\"translate(200 0) scale(-1 1)\"/><path d=\"M106 234 Q114 229 122 236 Q125 254 119 282 Q114 286 109 284 Q104 258 106 234 Z\"/><path d=\"M106 234 Q114 229 122 236 Q125 254 119 282 Q114 286 109 284 Q104 258 106 234 Z\" transform=\"translate(200 0) scale(-1 1)\"/>"};
    var B = {"어깨": "<path d=\"M127 62 Q140 61 146 70 Q150 80 149 94 Q146 104 140 108 Q138 94 134 84 Q130 74 127 70 Z\"/><path d=\"M127 62 Q140 61 146 70 Q150 80 149 94 Q146 104 140 108 Q138 94 134 84 Q130 74 127 70 Z\" transform=\"translate(200 0) scale(-1 1)\"/>", "가슴": "", "복근": "", "등": "<path d=\"M101 44 Q106 50 112 54 Q122 58 130 62 Q128 70 122 78 Q112 92 101 104 Z\"/><path d=\"M101 44 Q106 50 112 54 Q122 58 130 62 Q128 70 122 78 Q112 92 101 104 Z\" transform=\"translate(200 0) scale(-1 1)\"/><path d=\"M101 108 Q112 96 123 82 Q129 76 132 86 Q132 100 129 112 Q126 128 120 140 Q110 144 101 146 Z\"/><path d=\"M101 108 Q112 96 123 82 Q129 76 132 86 Q132 100 129 112 Q126 128 120 140 Q110 144 101 146 Z\" transform=\"translate(200 0) scale(-1 1)\"/><path d=\"M101 149 Q110 147 119 143 Q121 152 120 158 Q110 160 101 160 Z\"/><path d=\"M101 149 Q110 147 119 143 Q121 152 120 158 Q110 160 101 160 Z\" transform=\"translate(200 0) scale(-1 1)\"/>", "팔": "<path d=\"M136 96 Q144 94 149 104 Q152 116 150 128 Q144 132 140 128 Q137 114 136 96 Z\"/><path d=\"M136 96 Q144 94 149 104 Q152 116 150 128 Q144 132 140 128 Q137 114 136 96 Z\" transform=\"translate(200 0) scale(-1 1)\"/><path d=\"M141 136 Q149 132 152 136 Q157 146 159 160 Q156 164 152 163 Q146 150 141 136 Z\"/><path d=\"M141 136 Q149 132 152 136 Q157 146 159 160 Q156 164 152 163 Q146 150 141 136 Z\" transform=\"translate(200 0) scale(-1 1)\"/>", "다리": "<path d=\"M101 162 Q112 156 124 152 Q130 162 129 176 Q120 184 108 184 Q102 180 101 170 Z\"/><path d=\"M101 162 Q112 156 124 152 Q130 162 129 176 Q120 184 108 184 Q102 180 101 170 Z\" transform=\"translate(200 0) scale(-1 1)\"/><path d=\"M103 188 Q114 190 127 182 Q129 200 124 218 Q114 224 106 220 Q103 204 103 188 Z\"/><path d=\"M103 188 Q114 190 127 182 Q129 200 124 218 Q114 224 106 220 Q103 204 103 188 Z\" transform=\"translate(200 0) scale(-1 1)\"/><path d=\"M106 234 Q114 230 122 236 Q126 252 120 268 Q114 272 108 268 Q104 252 106 234 Z\"/><path d=\"M106 234 Q114 230 122 236 Q126 252 120 268 Q114 272 108 268 Q104 252 106 234 Z\" transform=\"translate(200 0) scale(-1 1)\"/>"};
    var lnF = "<g class=\"ln\"><path d=\"M134 74 Q137 88 140 104 M113 108 L113 150 M110 170 Q114 196 116 216 M120 160 Q124 186 123 212 M108 222 Q113 228 118 224 M113 240 Q112 262 112 280 M140 112 Q143 120 145 128\"/><path d=\"M134 74 Q137 88 140 104 M113 108 L113 150 M110 170 Q114 196 116 216 M120 160 Q124 186 123 212 M108 222 Q113 228 118 224 M113 240 Q112 262 112 280 M140 112 Q143 120 145 128\" transform=\"translate(200 0) scale(-1 1)\"/></g>", lnB = "<g class=\"ln\"><path d=\"M101 44 L101 160 M114 186 Q115 200 114 216 M114 238 Q114 252 114 266 M122 66 Q126 80 124 94\"/><path d=\"M101 44 L101 160 M114 186 Q115 200 114 216 M114 238 Q114 252 114 266 M122 66 Q126 80 124 94\" transform=\"translate(200 0) scale(-1 1)\"/></g>";
    var G = '<svg viewBox="0 0 400 334" ' + (rc ? 'role="img" aria-label="부위별 회복 단계를 색으로 나타낸 몸 그림(앞·뒤)"' : 'role="group" aria-label="몸 부위 선택 (앞·뒤)"') + '><g class="nb"><g transform="translate(0 6)">' + base + '</g><g transform="translate(200 6)">' + base + '</g></g>'
      + ['어깨', '가슴', '복근', '등', '팔', '다리'].map(function (p) { return pr(p, F[p], B[p]); }).join('')
      + '<g transform="translate(0 6)">' + lnF + '</g><g transform="translate(200 6)">' + lnB + '</g>'
      + '<text x="100" y="330" class="fl">앞</text><text x="300" y="330" class="fl">뒤</text></svg>';
    return '<div class="fig' + (rc ? ' figrv' : '') + '">' + G + '</div>';
  }
  function partChips() {
    return '<div class="chips">' + PARTS.map(function (p) { return '<button type="button" data-act="part" data-v="' + p + '" aria-pressed="' + (S.sel.indexOf(p) >= 0) + '">' + p + '</button>'; }).join('') + '</div>';
  }

  /* ---------- 화면 틀 ---------- */
  /* v3.10.0 메뉴 통일: 모든 서비스와 같은 5개 탭. 커뮤니티는 Pet·Asset 처럼 「관리」 안으로 */
  var TABS = [['dash', '대시보드'], ['input', '입력'], ['manage', '관리'], ['rep', '보고서'], ['set', '설정']];
  function head() {
    return '<div class="tabs" role="tablist">' + TABS.map(function (t) { return '<button role="tab" aria-selected="' + (S.tab === t[0] || (t[0] === 'dash' && S.tab === 'diet') || (t[0] === 'manage' && S.tab === 'com')) + '" data-act="tab" data-v="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>'
      + (S.tab === 'com' ? '<div class="crumb"><button class="btn sm" data-act="tab" data-v="manage">‹ 관리</button><b>커뮤니티</b></div>' : '');
  }
  function notReady() {
    return '<div class="card"><h2>저장소를 준비하고 있습니다</h2><p class="sub">운동 기록 저장소가 아직 준비 중입니다. 준비되면 바로 쓸 수 있습니다. 문의: ' + MAIL + '</p></div>';
  }
  /* 운동 중에는 화면이 꺼지지 않게 함 (브라우저의 화면 켜짐 유지 기능만 사용, 운동이 끝나거나 취소되면 바로 해제) */
  var WL = { l: null, busy: false };
  function wlSync() {
    try {
      if (S.draft) {
        if (WL.l || WL.busy || !(navigator.wakeLock && navigator.wakeLock.request)) return;
        WL.busy = true;
        navigator.wakeLock.request('screen').then(function (l) {
          WL.busy = false; WL.l = l; l.addEventListener('release', function () { if (WL.l === l) WL.l = null; });
          if (!S.draft) { l.release(); WL.l = null; }
        }).catch(function () { WL.busy = false; });
      } else if (WL.l) { var l2 = WL.l; WL.l = null; l2.release().catch(function () {}); }
    } catch (e) { WL.busy = false; }
  }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') wlSync(); });
  function render() {
    wlSync();
    if (S.draft) return viewActive();
    if (S.last) return viewDone();
    var body;
    if (S.missing) body = notReady();
    else if (S.tab === 'dash') body = viewDash();
    else if (S.tab === 'input') body = S.pick ? viewPick() : viewInput();
    else if (S.tab === 'manage') body = viewManage();
    else if (S.tab === 'rep') body = viewRep();
    else if (S.tab === 'com') body = viewCom();
    else if (S.tab === 'diet' && X('WK_MEAL')) body = WK_MEAL.view();
    else if (S.tab === 'party' && X('WK_PARTY')) body = WK_PARTY.view();
    else body = viewSet();
    draw(head() + body);
    if (S.tab === 'com') comConsentMount();
  }
  /* 커뮤니티 켜기 화면: 공용 동의 블록(/datasmith-community-consent.js)을 붙이고, 동의하기 전에는 켜기 버튼을 막습니다 */
  function comConsentMount() {
    var box = $('cm-consent'); if (!box) return;
    var btn = document.querySelector('[data-act=comOn]');
    if (window.DSCommunityConsent) DSCommunityConsent.mount(box, function (on) { if (btn) btn.disabled = !on; });
    else if (btn) btn.disabled = true;
  }
  /* 닉네임을 정한 뒤 허브(커뮤니티) 프로필이 아직 없으면 같은 닉네임으로 만들어 둡니다. 실패해도 Workout 동작은 막지 않습니다 */
  function hubProfile(nick) {
    try {
      if (!window.DSCommunityConsent || !nick) return;
      Promise.resolve(S.sb.rpc('community_my_profile')).then(function (r) {
        if (!r || r.error || !r.data || r.data.exists !== false) return;
        return S.sb.rpc('community_profile_save', { p_nick: nick, p_bio: null, p_avatar_path: null, p_consent_ver: DSCommunityConsent.VER });
      }).catch(function () {});
    } catch (e) {}
  }

  /* ---------- 대시보드 ---------- */
  /* ---------- 신체 회복(참고용) — 2026-11-12 대표 지시 ----------
     · 부위마다 최근 7일의 운동을 보고, 그날의 운동량(횟수×무게, 맨몸·버티기는 세트 수)을 내 평소 운동량과 견줘 필요한 회복 시간을 정합니다.
       기준 시간(일반적으로 알려진 48~72시간 범위): 다리 72 · 가슴·등 60 · 어깨·팔 48 · 복근 36시간. 평소보다 많이 했으면 최대 1.6배, 적게 했으면 0.6배까지.
     · 회복률 = 지난 시간 ÷ 필요한 시간. 여러 번 했으면 가장 덜 회복된 값을 씁니다. 의학적 판단이 아닌 추정값입니다. */
  var RCV_H = { '가슴': 60, '등': 60, '다리': 72, '어깨': 48, '팔': 48, '복근': 36 };
  function recovery(now) {
    var by = {}, out = {}, t = +now, ageK = 1;
    try { if (window.WK_BODY && WK_BODY.ageMul) ageK = WK_BODY.ageMul() || 1; } catch (eAge) {}   /* 설정에 출생연도가 있으면 회복 시간을 나이에 맞춰 길게 잡습니다(50세 이상 1.15배, 65세 이상 1.3배 — 추정) */
    S.sets.forEach(function (x) { if (!RCV_H[x.part]) return; var k = x.part + '|' + x.session_id, o = by[k] || (by[k] = { part: x.part, v: 0, n: 0, at: 0 }); o.v += volOf(x) || 0; o.n++; o.at = Math.max(o.at, Date.parse(x.done_at) || 0); });
    Object.keys(RCV_H).forEach(function (p) {
      var ss = Object.keys(by).map(function (k) { return by[k]; }).filter(function (o) { return o.part === p && o.at; }).sort(function (a, b) { return b.at - a.at; });
      if (!ss.length) { out[p] = null; return; }
      var hist = ss.slice(0, 10), av = avgOf(hist.map(function (o) { return o.v; })), an = avgOf(hist.map(function (o) { return o.n; })), worst = null;
      ss.forEach(function (o) {
        var hrs = (t - o.at) / 36e5; if (hrs > 168 || hrs < 0) return;
        var r = av > 0 && o.v > 0 ? o.v / av : an > 0 ? o.n / an : 1; r = Math.min(1.6, Math.max(0.6, r));
        var need = RCV_H[p] * r * ageK, pct = Math.min(100, Math.floor(hrs / need * 100)), c = { pct: pct, left: Math.max(0, Math.ceil(need - hrs)), at: o.at, load: Math.round(r * 100), v: o.v, n: o.n };
        if (!worst || c.pct < worst.pct) worst = c;
      });
      out[p] = worst || { pct: 100, left: 0, at: ss[0].at, load: null };
    });
    return out;
  }
  function rcvCls(c) { return !c ? 'rv0' : c.pct >= 100 ? 'rv4' : c.pct >= 80 ? 'rv3' : c.pct >= 40 ? 'rv2' : 'rv1'; }
  function rcvStage(c) { return !c ? '기록 없음' : c.pct >= 100 ? '회복됨' : c.pct >= 80 ? '거의 회복' : c.pct >= 40 ? '회복 중' : '휴식 필요'; }
  function recoveryCard(now) {
    var R = recovery(now), ps = Object.keys(RCV_H); if (!ps.some(function (p) { return R[p]; })) return '';
    function c(p) { return rcvCls(R[p]); }
    var rows = ps.slice().sort(function (a, b) { return (R[a] ? R[a].pct : 101) - (R[b] ? R[b].pct : 101); }).map(function (p) {
      var x = R[p]; if (!x) return '<div class="rvr"><b>' + esc(p) + '</b><div class="rvb"><i class="rv0" style="width:0"></i></div><span class="num">-</span><small>최근 기록 없음</small></div>';
      return '<div class="rvr"><b>' + esc(p) + '</b><div class="rvb"><i class="' + rcvCls(x) + '" style="width:' + Math.max(4, x.pct) + '%"></i></div><span class="num">' + x.pct + '%</span><small>' + rcvStage(x) + (x.pct < 100 ? ' · 약 ' + (x.left >= 24 ? Math.floor(x.left / 24) + '일 ' + (x.left % 24 ? x.left % 24 + '시간' : '') : x.left + '시간') + ' 뒤 회복' : '') + (x.load && x.pct < 100 ? ' · 평소의 ' + x.load + '% 운동량' : '') + '</small></div>';
    }).join('');
    return '<div class="card"><div class="wkh"><h2 data-fold-label="회복">신체 회복 <span class="rvtag">참고용</span></h2><details class="wki"><summary aria-label="자세히">i</summary><p class="sub">최근 7일 동안 부위별로 한 운동량(횟수 × 무게)을 내 평소 운동량과 견주고, 운동한 뒤 지난 시간으로 회복률을 추정합니다. 기준은 일반적으로 알려진 회복 시간(부위에 따라 36~72시간)이며, 많이 한 날은 더 길게 잡습니다. 설정에 출생연도를 적어 두면 50세 이상은 15%, 65세 이상은 30% 더 길게 잡습니다. 실제 회복은 수면·영양·컨디션에 따라 다르고, 의학적 판단이 아닙니다. 통증이 있으면 운동을 쉬고 전문가와 상담하시길 바랍니다.</p></details></div>'
      + '<div class="rvw">' + figure(c) + '<div class="rvl">' + rows + '</div></div>'
      + '<div class="rvk"><span><i class="rv1"></i>휴식 필요 (40% 미만)</span><span><i class="rv2"></i>회복 중</span><span><i class="rv3"></i>거의 회복 (80% 이상)</span><span><i class="rv4"></i>회복됨</span></div></div>';
  }
  function viewDash() {
    var now = new Date(), d = done(), wkStart = new Date(now); wkStart.setHours(0, 0, 0, 0); wkStart.setDate(wkStart.getDate() - ((wkStart.getDay() + 6) % 7));
    var wk = {}; d.forEach(function (s) { if (new Date(s.started_at) >= wkStart) wk[dstr(s.started_at)] = 1; });
    var goal = onDays().length, wkN = Object.keys(wk).length;
    var mo = d.filter(function (s) { return ym(new Date(s.started_at)) === ym(now); });
    var moSec = mo.reduce(function (a, s) { return a + (s.duration_sec || 0); }, 0), moVol = mo.reduce(function (a, s) { return a + sessVol(s.id); }, 0);
    /* 위쪽 세 칸: 숫자만 두지 않고 그림을 곁들입니다 — ① 이번 달 날짜별 운동 시간 막대 ② 이번 달 운동별 볼륨 막대 + 지난달 대비 ③ 최근 7일 운동한 날 점 */
    var pmD = new Date(now.getFullYear(), now.getMonth() - 1, 1), pm = d.filter(function (s) { return ym(new Date(s.started_at)) === ym(pmD); });
    var pmVol = pm.reduce(function (a, s) { return a + sessVol(s.id); }, 0), pmSec = pm.reduce(function (a, s) { return a + (s.duration_sec || 0); }, 0);
    function delta(cur, prev, unit) { if (!prev) return ''; var df = Math.round((cur / prev - 1) * 100); return '<span class="kv-d ' + (df >= 0 ? 'up' : 'dn') + '">' + (df >= 0 ? '▲' : '▼') + ' ' + Math.abs(df) + '%</span><span class="kv-n">지난달 ' + unit + '</span>'; }
    var dim = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate(), byDay = {}, mxDay = 0;
    mo.forEach(function (s) { var k = new Date(s.started_at).getDate(); byDay[k] = (byDay[k] || 0) + (s.duration_sec || 0); mxDay = Math.max(mxDay, byDay[k]); });
    var dayBars = ''; for (var di = 1; di <= dim; di++) dayBars += '<i' + (byDay[di] ? ' class="on" style="height:' + Math.max(18, Math.round(byDay[di] / mxDay * 100)) + '%"' : '') + (di === now.getDate() ? ' data-t="1"' : '') + '></i>';
    var sv = mo.slice().reverse().slice(-12).map(function (s) { return sessVol(s.id); }), mxV = Math.max.apply(null, sv.concat([1]));
    var volBars = sv.length ? sv.map(function (v) { return '<i class="on" style="height:' + Math.max(10, Math.round(v / mxV * 100)) + '%"></i>'; }).join('') : '<i></i><i></i><i></i><i></i><i></i><i></i>';
    var doneDays = {}; d.forEach(function (s) { doneDays[dstr(s.started_at)] = 1; });
    var dots = '', DN = ['일', '월', '화', '수', '목', '금', '토'];
    for (var k7 = 6; k7 >= 0; k7--) { var dd = new Date(now); dd.setDate(dd.getDate() - k7); dots += '<span class="kd' + (doneDays[dstr(dd)] ? ' on' : '') + (k7 === 0 ? ' td' : '') + '"><i></i><em>' + DN[dd.getDay()] + '</em></span>'; }
    var lastTxt = d[0] ? (dayDiff(d[0].started_at, now) === 0 ? '오늘' : dayDiff(d[0].started_at, now) + '일 전') : '-';
    var lastParts = d[0] ? ((d[0].parts || []).length ? d[0].parts : [SPORT_KO[d[0].sport] || '운동']).slice(0, 4).map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('') : '<span>기록 없음</span>';
    var h = glanceLine(d, wkN, goal, now) + dashHero(d, wk, wkN, goal, wkStart, now) + '<div class="kvs">'
      + '<div class="kv" role="button" tabindex="0" data-act="dfl" data-v="mo"><div class="kv-l">이번 달 운동 시간</div><div class="kv-v num">' + mins(moSec) + '<small>' + mo.length + '회</small></div><div class="kv-bars" aria-hidden="true">' + dayBars + '</div><div class="kv-f">' + (delta(moSec, pmSec, mins(pmSec)) || '<span class="kv-n">1일 ~ ' + dim + '일</span>') + '</div></div>'
      + '<div class="kv" role="button" tabindex="0" data-act="dfl" data-v="vol"><div class="kv-l">이번 달 총 볼륨</div><div class="kv-v num">' + vol(moVol) + '</div><div class="kv-bars wide" aria-hidden="true">' + volBars + '</div><div class="kv-f">' + (delta(moVol, pmVol, vol(pmVol)) || '<span class="kv-n">운동별 볼륨 (횟수 × 무게)</span>') + '</div></div>'
      + '<div class="kv" role="button" tabindex="0" data-act="dfl" data-v="last"><div class="kv-l">마지막 운동</div><div class="kv-v num">' + lastTxt + '</div><div class="kv-dots" aria-label="최근 7일 운동한 날">' + dots + '</div><div class="kv-f kv-chips">' + lastParts + '</div></div></div>';
    h += recentCard(d);
    h += recoveryCard(now) + loadCard(now) + weeksChart(d, wkStart) + partMix(now);
    h += routineHtml(false);
    h += '<div class="card"><h2 data-fold-label="운동 시작">오늘 운동하러 가시겠습니까?</h2><p class="sub">세트를 마칠 때마다 큰 완료 버튼만 누르면 됩니다.</p><button class="btn pri" data-act="tab" data-v="input" style="width:100%">운동 기록하기</button></div>';
    var lb = lastByPart(), ks = Object.keys(lb).sort(function (a, b) { return new Date(lb[a]) - new Date(lb[b]); });
    if (ks.length) h += '<div class="card"><h2 data-fold-label="부위별 기록">부위별 마지막 운동</h2><p class="sub">쉰 지 오래된 부위부터 보여 드립니다.</p><div class="rcv">' + ks.map(function (p) { var n = dayDiff(lb[p], now), w = Math.max(6, 100 - Math.min(n, 14) / 14 * 94); return '<div class="rc"><b>' + esc(p) + '</b><div class="bar"><i class="' + (n >= 7 ? 'old' : n >= 4 ? 'mid' : '') + '" style="width:' + w + '%"></i></div><span class="num ' + (n >= 7 ? 'neg' : '') + '">' + (n === 0 ? '오늘' : n + '일 전') + '</span></div>'; }).join('') + '</div></div>';
    if (X('WK_BODY')) h += WK_BODY.dash();
    h += '<button type="button" class="comgo" data-act="tab" data-v="com"><span class="cg-t"><b>커뮤니티 입장하기</b><small>랭킹 · 내 타이틀 · 운동 기록 나누기</small></span><i aria-hidden="true">›</i></button>';
    if (X('WK_PARTY')) h += WK_PARTY.dashCard();
    if (X('WK_MEAL')) h += WK_MEAL.dashCard();
    if (X('WK_SNAP')) h += WK_SNAP.dashCard();
    h += '<div class="card" data-ds-ins="workout"></div>';   /* 기록 조합 분석(2026-11-16, workout/insight.js) */
    return h + foot();
  }
  /* 대시보드 위쪽 한 줄 요약 — 아래 카드(이번 주 링·마지막 운동·30일 부위 비중)가 쓰는 값으로만 만듭니다 */
  function glanceLine(d, wkN, goal, now) {
    if (!d.length) return '<div class="dsgl" data-glance="workout">아직 운동 기록이 없습니다. 첫 운동을 기록하면 이번 주 진행과 부위 균형을 알려 드립니다.</div>';
    var from = new Date(now); from.setDate(from.getDate() - 30);
    var m = {}, tot = 0; S.sets.forEach(function (x) { if (new Date(x.done_at) >= from && x.part) { m[x.part] = (m[x.part] || 0) + 1; tot++; } });
    var ks = Object.keys(m).sort(function (a, b) { return m[b] - m[a]; });
    /* 값은 색 상자로 강조하고, 누르면 보고서로 갑니다(Asset 과 같은 모양) */
    function g(txt) { return '<button type="button" class="glv" data-act="tab" data-v="rep">' + esc(txt) + '</button>'; }
    var ago = dayDiff(d[0].started_at, now), last = ago === 0 ? '오늘 운동했고' : '마지막 운동은 ' + g(ago + '일 전') + '이고';
    var wkTxt = goal ? (wkN >= goal ? '이번 주 목표 ' + g(goal + '일') + '을 채웠고' : '이번 주 ' + g(wkN + '일') + ' 운동해 목표까지 ' + g((goal - wkN) + '일') + ' 남았고') : '이번 주 ' + g(wkN + '일') + ' 운동했고';
    var bal = !tot ? '부위 기록이 쌓이면 균형도 알려 드립니다.' : (ks.length >= 2 && m[ks[0]] / tot >= 0.5) ? '최근 30일은 ' + esc(ks[0]) + ' 비중이 ' + g(Math.round(m[ks[0]] / tot * 100) + '%') + '로 높습니다.' : '최근 30일 부위 비중은 고른 편입니다.';
    return '<div class="dsgl" data-glance="workout">' + wkTxt + ' ' + last + ' ' + bal + '</div>';
  }
  /* 대시보드 시각화: 이번 주 링 · 요일 점 · 최근 8주 막대 · 부위 비중 */
  function dashHero(d, wk, wkN, goal, wkStart, now) {
    var tg = goal || 7, pct = Math.min(1, wkN / tg), C = 276.46, off = (C * (1 - pct)).toFixed(1);
    var ring = '<svg viewBox="0 0 100 100" class="ring" aria-hidden="true"><circle cx="50" cy="50" r="44" class="rt"/><circle cx="50" cy="50" r="44" class="rp' + (goal && wkN >= goal ? ' ok' : '') + '" style="stroke-dashoffset:' + off + '" transform="rotate(-90 50 50)"/></svg>';
    var dots = '', nm = ['월', '화', '수', '목', '금', '토', '일'], plan = {};
    onDays().forEach(function (x) { plan[x.day] = 1; });
    for (var i = 0; i < 7; i++) {
      var dt = new Date(wkStart); dt.setDate(dt.getDate() + i);
      var on = !!wk[dstr(dt)], today = dstr(dt) === dstr(now), pl = !!plan[KEYS[i][0]];
      dots += '<div class="dd' + (on ? ' on' : '') + (today ? ' td' : '') + (pl && !on ? ' pl' : '') + '" role="button" tabindex="0" data-act="dfl" data-v="day:' + dstr(dt) + '" aria-label="' + nm[i] + '요일 운동 기록 보기"><i></i><span>' + nm[i] + '</span></div>';
    }
    var msg = goal ? (wkN >= goal ? '이번 주 목표를 달성했습니다' : (goal - wkN) + '일 더 하면 목표입니다') : '「관리」에서 주간 목표를 정해 보시길 바랍니다';
    return '<div class="card hero"><div class="hr1" role="button" tabindex="0" data-act="dfl" data-v="wk" aria-label="이번 주 운동 기록 보기"><div class="rw">' + ring + '<div class="rn"><b class="num">' + wkN + '</b><span>' + (goal ? '/ ' + goal + '일' : '일') + '</span></div></div>'
      + '<div class="ht"><div class="l">이번 주 운동한 날</div><div class="hm">' + msg + '</div></div></div><div class="dds" role="group" aria-label="이번 주 요일별 운동 여부 — 누르면 그날 기록을 봅니다">' + dots + '</div></div>';
  }
  function weeksChart(d, wkStart) {
    var n = 8, cnt = [], i;
    for (i = 0; i < n; i++) cnt.push({}); 
    d.forEach(function (x) { var t = new Date(x.started_at), idx = t >= wkStart ? 0 : Math.ceil((wkStart - t) / 6048e5); if (idx < n) cnt[idx][dstr(x.started_at)] = 1; });
    var vals = cnt.map(function (o) { return Object.keys(o).length; }).reverse(), mx = Math.max(4, Math.max.apply(null, vals)), tot = vals.reduce(function (a, b) { return a + b; }, 0);
    if (!tot) return '';
    var W = 300, H = 110, bw = 22, gap = (W - n * bw) / (n + 1), g = '';
    vals.forEach(function (v, k) {
      var hh = Math.round(v / mx * 80), x = Math.round(gap + k * (bw + gap)), cur = k === n - 1, ws = new Date(wkStart); ws.setDate(ws.getDate() - 7 * (n - 1 - k));
      g += '<rect x="' + x + '" y="' + (90 - hh) + '" width="' + bw + '" height="' + Math.max(hh, 2) + '" rx="5" class="' + (cur ? 'cur' : '') + '"/>' + (v ? '<text x="' + (x + bw / 2) + '" y="' + (86 - hh) + '" class="vt">' + v + '</text>' : '') + '<text x="' + (x + bw / 2) + '" y="106" class="xt">' + (ws.getMonth() + 1) + '/' + ws.getDate() + '</text>';
    });
    return '<div class="card"><h2 data-fold-label="8주 기록">최근 8주 운동한 날</h2><p class="sub">주마다 며칠 운동했는지 보여 드립니다. 날짜는 그 주 월요일입니다.</p><svg viewBox="0 0 ' + W + ' ' + H + '" class="wbar" role="img" aria-label="최근 8주 주별 운동한 날 수">' + g + '</svg></div>';
  }
  function partMix(now) {
    var from = new Date(now), m = {}, tot = 0; from.setDate(from.getDate() - 30);
    S.sets.forEach(function (x) { if (new Date(x.done_at) >= from && x.part) { m[x.part] = (m[x.part] || 0) + 1; tot++; } });
    var ks = Object.keys(m).sort(function (a, b) { return m[b] - m[a]; }); if (!tot) return '';
    return '<div class="card"><h2 data-fold-label="부위 비중">최근 30일 부위 비중</h2><p class="sub">세트 수 기준입니다. 적은 부위는 다음 운동에 넣어 보시길 바랍니다.</p><div class="rcv">' + ks.map(function (p) { var pc = Math.round(m[p] / tot * 100); return '<div class="rc"><b>' + esc(p) + '</b><div class="bar"><i style="width:' + Math.max(pc, 4) + '%"></i></div><span class="num">' + pc + '%</span></div>'; }).join('') + '</div></div>';
  }
  /* 운동량 분석(참고) — v3.15.6, 2026-11-13 대표 지시
     · 최근 7일(달력의 이번 주가 아님 — 화면 글도 「최근 7일」로, 2026-11-18 대표 질문) 부위별 세트 수를 일반적으로 알려진 범위(부위마다 주 10~20세트)와 견줍니다. 운동 시간은 주 150분(일반 성인 권장 활동량)과 견줍니다.
     · 부위마다 가장 최근 운동의 볼륨(횟수×무게, 무게가 없으면 세트 수)을 그 전 최대 5번의 평균과 견줘 「평소보다 n% 많음/적음」을 보여 줍니다.
     · 「근육이 n% 성장」 같은 예측은 근거가 없어 넣지 않습니다(재어 본 값만 보여 줍니다). 의학적 판단이 아닙니다. */
  var LOAD_LO = 10, LOAD_HI = 20, LOAD_MIN = 150;
  function loadStats(now) {
    var t = +now, from = t - 7 * 864e5, wk = {}, by = {}, out = { parts: [], min: 0, trend: [] };
    S.sets.forEach(function (x) {
      if (!RCV_H[x.part]) return; var at = Date.parse(x.done_at) || 0; if (!at || at > t) return;
      if (at >= from) wk[x.part] = (wk[x.part] || 0) + 1;
      var k = x.part + '|' + x.session_id, o = by[k] || (by[k] = { part: x.part, v: 0, n: 0, at: 0 }); o.v += volOf(x) || 0; o.n++; o.at = Math.max(o.at, at);
    });
    out.min = Math.round(done().filter(function (s) { var a = Date.parse(s.started_at) || 0; return a >= from && a <= t; }).reduce(function (a, s) { return a + (s.duration_sec || 0); }, 0) / 60);
    Object.keys(RCV_H).forEach(function (p) {
      out.parts.push({ part: p, n: wk[p] || 0 });
      var ss = Object.keys(by).map(function (k) { return by[k]; }).filter(function (o) { return o.part === p; }).sort(function (a, b) { return b.at - a.at; });
      if (ss.length < 3 || t - ss[0].at > 7 * 864e5) return;   /* 견줄 지난 기록이 2번 이상 있고, 최근 7일 안에 한 부위만 */
      var prev = ss.slice(1, 6), useV = ss[0].v > 0 && prev.every(function (o) { return o.v > 0; });
      var base = avgOf(prev.map(function (o) { return useV ? o.v : o.n; })), cur = useV ? ss[0].v : ss[0].n; if (!(base > 0)) return;
      out.trend.push({ part: p, pct: Math.round((cur - base) / base * 100), at: ss[0].at, n: prev.length, vol: useV });
    });
    return out;
  }
  function loadCard(now) {
    var L = loadStats(now); if (!L.min && !L.parts.some(function (p) { return p.n; })) return '';
    var mx = 26, lo = LOAD_LO / mx * 100, hi = LOAD_HI / mx * 100;
    var rows = L.parts.map(function (p) {
      var st = !p.n ? '최근 7일 기록 없음' : p.n < LOAD_LO ? '범위보다 ' + (LOAD_LO - p.n) + '세트 적음' : p.n <= LOAD_HI ? '범위 안' : '범위보다 ' + (p.n - LOAD_HI) + '세트 많음';
      return '<div class="ldr"><b>' + esc(p.part) + '</b><div class="ldb"><span class="ldz" style="left:' + lo + '%;width:' + (hi - lo) + '%"></span><i class="' + (!p.n ? 'l0' : p.n < LOAD_LO ? 'l1' : p.n <= LOAD_HI ? 'l2' : 'l3') + '" style="width:' + Math.min(100, Math.max(p.n ? 3 : 0, p.n / mx * 100)) + '%"></i></div><span class="num">' + p.n + '세트</span><small>' + st + '</small></div>';
    }).join('');
    var mp = Math.min(100, Math.round(L.min / LOAD_MIN * 100));
    var tr = L.trend.sort(function (a, b) { return b.at - a.at; }).map(function (x) {
      var d = dayDiff(new Date(x.at).toISOString(), now), when = d === 0 ? '오늘' : d === 1 ? '어제' : d + '일 전';
      var tail = Math.abs(x.pct) < 5 ? '평소와 비슷했습니다.' : x.pct > 0 ? '평소보다 약 ' + x.pct + '% 많았습니다.' + (x.pct > 40 ? ' 한 번에 많이 늘리면 다칠 수 있으니 회복을 넉넉히 두시길 바랍니다.' : ' 이렇게 조금씩 늘려 가는 것이 근육 발달에 도움이 되는 것으로 알려져 있습니다.') : '평소보다 약 ' + Math.abs(x.pct) + '% 적었습니다.';
      return '<li>' + (S.uname ? esc(S.uname) + '님의 ' : '') + '<b>' + esc(x.part) + '</b> — ' + when + ' 한 ' + (x.vol ? '운동량(횟수 × 무게)' : '세트 수') + '이 ' + tail + ' <span class="ldn">지난 ' + x.n + '번 평균과 비교</span></li>';
    }).join('');
    return '<div class="card" data-ds-new="2026-11-13"><div class="wkh"><h2 data-fold-label="운동량">운동량 분석 <span class="rvtag">참고용</span></h2><details class="wki"><summary aria-label="자세히">i</summary><p class="sub">최근 7일의 부위별 세트 수를 일반적으로 알려진 범위(부위마다 주 ' + LOAD_LO + '~' + LOAD_HI + '세트)와 견주고, 운동 시간을 일반 성인 권장 활동량(주 ' + LOAD_MIN + '분)과 견줍니다. 「평소」는 같은 부위의 지난 운동(최대 5번) 평균입니다. 알맞은 양은 경력·나이·컨디션에 따라 다르며, 근육이 얼마나 자랄지는 예측하지 않습니다. 의학적 판단이 아닙니다.</p></details></div>'
      + '<div class="ldm"><div><b class="num">' + L.min + '분</b><small> / 주 ' + LOAD_MIN + '분</small></div><div class="ldb"><i class="' + (mp >= 100 ? 'l2' : 'l1') + '" style="width:' + Math.max(L.min ? 3 : 0, mp) + '%"></i></div><small>' + (mp >= 100 ? '최근 7일 동안 권장 활동량을 채웠습니다.' : '권장 활동량의 ' + mp + '% — ' + (LOAD_MIN - L.min) + '분 남았습니다.') + '</small></div>'
      + '<p class="sub" style="margin:14px 0 4px">최근 7일 부위별 세트 수 (옅은 띠가 ' + LOAD_LO + '~' + LOAD_HI + '세트)</p>' + rows
      + (tr ? '<ul class="ldt">' + tr + '</ul>' : '')
      + (function () {   /* 설정의 나이·키·몸무게와 체성분에 맞춘 참고 — 이번 주 세트가 부족한 부위와 엮어 줍니다 */
        var tp = []; try { if (window.WK_BODY && WK_BODY.tips) tp = WK_BODY.tips(); } catch (eT) {}
        if (!tp.length) return '';
        var low = {}; L.parts.forEach(function (p) { if (p.n < LOAD_LO) low[p.part] = p.n; });
        return '<p class="sub" style="margin:14px 0 0;font-weight:700">내 나이·체성분에 맞춘 참고</p><ul class="ldt" style="margin-top:6px;border-top:0;padding-top:0">' + tp.map(function (x) {
          var add = x.part && low[x.part] != null ? ' 최근 7일 ' + esc(x.part) + ' 운동은 ' + low[x.part] + '세트로, 범위(' + LOAD_LO + '세트)보다 적습니다.' : '';
          return '<li><b>' + esc(x.k) + '</b> — ' + esc(x.t) + add + '</li>'; }).join('') + '</ul>';
      })() + '</div>';
  }
  /* 대시보드 수치를 누르면 그 수치를 이루는 기록만 걸러 보여 줍니다(서비스 공통 규칙, 2026-11-12 대표 지시) */
  function dashFilter(v) {
    var now = new Date(), d = done(), list, title, sub = '', showVol = false;
    if (v.indexOf('day:') === 0) { var k = v.slice(4); list = d.filter(function (s) { return dstr(s.started_at) === k; }); title = dlabel(k + 'T12:00:00') + ' 운동 기록'; }
    else if (v === 'wk') { var ws = new Date(now); ws.setHours(0, 0, 0, 0); ws.setDate(ws.getDate() - ((ws.getDay() + 6) % 7)); list = d.filter(function (s) { return new Date(s.started_at) >= ws; }); title = '이번 주 운동 기록'; }
    else if (v === 'last') { var l7 = new Date(now); l7.setHours(0, 0, 0, 0); l7.setDate(l7.getDate() - 6); list = d.filter(function (s) { return new Date(s.started_at) >= l7; }); title = '최근 7일 운동 기록'; }
    else { list = d.filter(function (s) { return ym(new Date(s.started_at)) === ym(now); }); title = v === 'vol' ? '이번 달 볼륨을 이루는 기록' : '이번 달 운동 기록'; if (v === 'vol') { showVol = true; list = list.slice().sort(function (a, b) { return sessVol(b.id) - sessVol(a.id); }); sub = '볼륨(횟수 × 무게)이 큰 순서입니다.'; } }
    var tot = list.reduce(function (a, s) { return a + (s.duration_sec || 0); }, 0), tv = list.reduce(function (a, s) { return a + sessVol(s.id); }, 0);
    var h = '<h2>' + esc(title) + '</h2><p>' + (list.length ? list.length + '회 · ' + mins(tot) + (tv ? ' · ' + vol(tv) : '') + (sub ? '<br>' + sub : '') : '이 기간에는 운동 기록이 없습니다.') + '</p>'
      + '<div class="list" style="max-height:52vh;overflow:auto">' + list.slice(0, 60).map(function (s) {
        return '<button type="button" class="li tap" data-m="s:' + s.id + '" style="width:100%;text-align:left;background:none;border:0;color:inherit;font:inherit"><div><b>' + dlabel(s.started_at) + '</b><div class="sub">' + esc((s.parts && s.parts.length ? s.parts.join('·') : SPORT_KO[s.sport]) + (s.title ? ' · ' + s.title : '')) + '</div></div><div class="num" style="text-align:right">' + (showVol ? vol(sessVol(s.id)) : (s.duration_sec ? mins(s.duration_sec) : '-')) + '<div class="sub">' + (showVol ? (s.duration_sec ? mins(s.duration_sec) : '') : (s.sport === 'gym' ? setsOf(s.id).length + '세트' : '')) + '</div></div></button>';
      }).join('') + '</div><div class="row" style="margin-top:12px"><button type="button" class="btn" data-m="cancel">닫기</button></div>';
    sheet(h).then(function (r) { if (r && r._m && r._m.indexOf('s:') === 0) showSess(r._m.slice(2)); });
  }
  /* 홈 한 줄 「오늘 운동 고치기·지워」(2026-11-16): 가장 최근 운동 기록의 고치기 화면 또는 지우기 확인 창 */
  window.DS_REC_OPEN = function (op, id, qa) {
    var n = 0;
    (function w() {
      if (!S.sessions || !S.sessions.length) { if (++n < 60) return setTimeout(w, 150); return; }
      var srt = S.sessions.slice().sort(function (a, b) { return String(b.started_at) < String(a.started_at) ? -1 : 1; });
      var dayHit = qa && qa.recday ? srt.filter(function (x) { var d = new Date(x.started_at); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') === qa.recday; })[0] : null;
      if (qa && qa.recday && !dayHit) { toast(qa.recday.slice(5).replace('-', '/') + '에 적은 운동 기록이 없습니다', true); return; }
      var sid = id === 'latest' ? (dayHit || srt[0]).id : id;
      if (op === 'del') delSess(sid); else if (op === 'edit') editSess(sid); else showSess(sid);
    })();
    return true;
  };
  function delSess(id) {
    confirmDel('이 운동 기록').then(function (ok) {
      if (!ok) return;
      S.sb.from('wk_sessions').delete().eq('id', id).then(function (r) { if (r.error) return toast('삭제하지 못했습니다 — ' + r.error.message, true); S.sessions = S.sessions.filter(function (x) { return x.id !== id; }); S.sets = S.sets.filter(function (x) { return x.session_id !== id; }); toast('삭제했습니다'); render(); });
    });
  }
  /* 최근에 적은 기록(2026-11-16 대표 지시 「등록·관리·수정이 쉬워야」): 대시보드 위쪽에서 최근 5건을 보고 바로 고치거나 지웁니다(기록 보기 창과 같은 동작) */
  function recentCard(d) {
    if (!d.length) return '';
    return '<div class="card ds-recent" data-ds-new="2026-11-16"><h2 data-fold-label="최근 기록">최근에 적은 기록</h2><ul class="rcl">' + d.slice(0, 5).map(function (s) {
      return '<li><button type="button" class="rct" data-act="sess" data-v="' + s.id + '"><b>' + dlabel(s.started_at) + '</b><small>' + esc((s.parts && s.parts.length ? s.parts.join('·') : SPORT_KO[s.sport]) + (s.title ? ' · ' + s.title : '') + (s.duration_sec ? ' · ' + mins(s.duration_sec) : '')) + '</small></button>'
        + '<span class="rca"><button type="button" class="btn sm" data-act="redit" data-v="' + s.id + '">고치기</button><button type="button" class="btn sm rdel" data-act="rdel" data-v="' + s.id + '">지우기</button></span></li>';
    }).join('') + '</ul></div>';
  }
  function sessRow(s) {
    return '<div class="li tap" tabindex="0" data-act="sess" data-v="' + s.id + '"><div><b>' + dlabel(s.started_at) + '</b><div class="sub">' + esc((s.parts && s.parts.length ? s.parts.join('·') : SPORT_KO[s.sport]) + (s.title ? ' · ' + s.title : '')) + '</div></div><div class="num" style="text-align:right">' + (s.duration_sec ? mins(s.duration_sec) : '-') + '<div class="sub">' + (s.sport === 'gym' ? setsOf(s.id).length + '세트' : '') + '</div></div></div>';
  }
  function foot() { return '<p class="note">Workout은 운동을 기록하고 계산해 보여 주는 도구입니다. 의학·건강 상담이 아닙니다. 통증이나 부상이 있으면 무리하지 말고 전문가와 상담해 보시길 바랍니다. ' + '</p>'; }

  /* ---------- 입력: 부위 선택 → 종목 고르기 ---------- */
  function viewInput() {
    var h = '<div class="card"><h2>오늘은 어떤 운동을 하시겠습니까?</h2><div class="chips" style="margin-bottom:10px">' + SPORTS.map(function (s) { return '<button type="button" data-act="sport" data-v="' + s[0] + '" aria-pressed="' + (S.sport === s[0]) + '">' + s[1] + '</button>'; }).join('') + (X('WK_FLOW') ? '<button type="button" class="sportnew" data-act="sportAdd">+ 종목 추가</button>' : '') + '</div>';
    if (S.sport !== 'gym') return head0(h + (X('WK_FLOW') ? WK_FLOW.input(S.sport) : '') + '</div>');
    var rc = recs(), rt = routineHtml(true);
    if (rc.length) h += '<div class="rec"><div class="sub" style="margin-bottom:6px">추천 (내 기록 기준)</div>' + rc.map(function (r, i) { return '<button type="button" class="btn sm" data-act="rec" data-v="' + i + '">' + esc(r.t) + '</button>'; }).join('') + '</div>';
    h += '<p class="sub" style="margin:12px 0 4px">몸을 눌러 부위를 고릅니다 (여러 개 가능)</p>' + figure() + partChips();
    h += '<button class="btn pri" data-act="toPick" style="width:100%;margin-top:14px"' + (S.sel.length ? '' : ' disabled') + '>' + (S.sel.length ? S.sel.join('·') + ' — 운동 고르기' : '부위를 골라 주시길 바랍니다') + '</button></div>';
    return head0(rt + h);
  }
  function head0(h) { return h + foot(); }
  function viewPick() {
    var q = S.q.trim().toLowerCase();
    var list = allEx().filter(function (e) { return S.sel.indexOf(e.part) >= 0 && (!q || (e.name + ' ' + e.sub + ' ' + e.gear).toLowerCase().indexOf(q) >= 0); });
    var h = '<div class="crumb"><button class="btn sm" data-act="backInput">‹ 부위 선택</button><b>' + esc(S.sel.join('·')) + '</b></div>';
    h += '<div class="card"><h2>오늘 할 운동 (' + S.queue.length + ')</h2>';
    if (!S.queue.length) h += '<p class="sub">아래 목록에서 운동을 눌러 담아 주시길 바랍니다.</p>';
    else h += '<p class="sub" style="margin:0 0 4px">위에서부터 차례로 합니다. ▲▼로 순서를 바꿀 수 있습니다.</p>' + S.queue.map(function (x, i) {
      return '<div class="qi"><div class="qn"><span class="qo" aria-label="' + (i + 1) + '번째 운동">' + (i + 1) + '</span><b>' + esc(x.name) + '</b><span class="sub"> ' + esc(x.part) + '</span><button type="button" class="exi" data-act="exdemo" data-v="' + esc(x.key) + '" aria-label="' + esc(x.name) + ' 동작 영상 검색(YouTube, 새 탭)">▶ 영상</button>' + '<span class="qmv"><button type="button" class="btn sm" data-act="qmove" data-v="' + i + '" data-d="-1"' + (i === 0 ? ' disabled' : '') + ' aria-label="' + esc(x.name) + ' 순서 위로">▲</button><button type="button" class="btn sm" data-act="qmove" data-v="' + i + '" data-d="1"' + (i === S.queue.length - 1 ? ' disabled' : '') + ' aria-label="' + esc(x.name) + ' 순서 아래로">▼</button></span>' + '<button class="btn sm" data-act="qdel" data-v="' + i + '" aria-label="' + esc(x.name) + ' 빼기">빼기</button>' + '</div><div class="qc qg">' + stepper(i, 'sets', x.sets, '세트', 1, 20) + stepper(i, 'reps', x.reps, x.unit === 'sec' ? '초' : '회', x.unit === 'sec' ? 5 : 1, x.unit === 'sec' ? 600 : 100, x.unit === 'sec' ? 5 : 1, unitToggle(i, x)) + (x.part === '유산소' ? '' : stepper(i, 'w', x.w || 0, 'kg', 0, 500, 2.5, '무게')) + stepper(i, 'rest', x.rest, '초', 0, 600, 15, '휴식') + '</div></div>';
    }).join('') + '<p class="sub" style="margin-top:8px">무게(kg)를 미리 적어 두면 첫 세트에 채워집니다. 세트를 시작할 때마다 다시 확인합니다.</p>';
    h += pubBox() + '<button class="btn pri" data-act="startGym" style="width:100%;margin-top:10px"' + (S.queue.length ? '' : ' disabled') + '>운동 시작</button></div>';
    h += '<div class="card"><h2>부위 더하기</h2><p class="sub">처음에 고른 부위 말고 다른 부위도 더할 수 있습니다. 담아 둔 운동은 그대로입니다.</p><div class="chips" style="margin-top:8px">' + PARTS.map(function (p) { return '<button type="button" data-act="pickPart" data-v="' + p + '" aria-pressed="' + (S.sel.indexOf(p) >= 0) + '">' + p + '</button>'; }).join('') + '</div></div>';
    h += '<div class="card"><h2>운동 종목</h2><div class="fld" style="margin-top:8px"><input class="in" id="exq" placeholder="종목 검색 (예: 벤치, 스쿼트)" value="' + esc(S.q) + '" aria-label="종목 검색" autocomplete="off"></div><div id="exres">';
    S.sel.forEach(function (p) {
      var g = list.filter(function (e) { return e.part === p; }); if (!g.length) return;
      h += '<h3 class="gh">' + esc(p) + '</h3><div class="chips">' + g.map(function (e) { var on = S.queue.some(function (x) { return x.key === e.key; }); return '<span class="exw"><button type="button" data-act="exadd" data-v="' + esc(e.key) + '" aria-pressed="' + on + '" title="' + esc(e.sub + (e.gear ? ' · ' + e.gear : '')) + '">' + (on ? '<em class="ord">' + (S.queue.findIndex(function (x) { return x.key === e.key; }) + 1) + '</em>' : '') + esc(e.name) + '</button><button type="button" class="exi" data-act="exdemo" data-v="' + esc(e.key) + '" aria-label="' + esc(e.name) + ' 동작 영상 검색(YouTube, 새 탭)">▶</button>' + (e.custom ? '<button type="button" class="exx" data-act="customDel" data-v="' + esc(e.id) + '" aria-label="' + esc(e.name) + ' 삭제(내가 추가한 운동)">' + '<svg viewBox="0 0 24 24" width="10" height="10" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>' : '') + '</span>'; }).join('') + '</div>' + popHtml(p, S.queue.map(function (x) { return x.key; }), 'exadd');
    });
    if (!list.length) h += '<p class="sub" style="margin-top:10px">검색 결과가 없습니다. 아래에서 직접 추가해 보시길 바랍니다.</p>';
    h += '</div><button class="btn" data-act="customAdd" style="margin-top:14px;width:100%">+ 목록에 없는 운동 직접 추가</button></div>';
    return h + foot();
  }
  function unitToggle(i, x) {
    return '<span class="useg" role="group" aria-label="' + esc(x.name) + ' 기록 방식"><button type="button" data-act="qunit" data-i="' + i + '" data-v="rep" aria-pressed="' + (x.unit !== 'sec') + '">횟수</button><button type="button" data-act="qunit" data-i="' + i + '" data-v="sec" aria-pressed="' + (x.unit === 'sec') + '">타이머</button></span>';
  }
  /* 한 칸 = 위에 이름(또는 횟수/시간 고르기), 아래에 − 숫자 + 단위. 칸은 2열로 가지런히 놓입니다. */
  function stepper(i, f, v, unit, min, max, step, lab) {
    return '<div class="qf"><span class="qfl">' + (lab || unit) + '</span><span class="stp"><button type="button" data-act="stp" data-i="' + i + '" data-f="' + f + '" data-d="-' + (step || 1) + '" aria-label="' + unit + ' 줄이기">−</button><input class="stn num" type="text" inputmode="decimal" autocomplete="off" data-i="' + i + '" data-f="' + f + '" value="' + v + '" aria-label="' + unit + ' 직접 입력"><button type="button" data-act="stp" data-i="' + i + '" data-f="' + f + '" data-d="' + (step || 1) + '" aria-label="' + unit + ' 늘리기">+</button>' + (lab ? '<em>' + unit + '</em>' : '') + '</span></div>';
  }

  /* ---------- 진행 화면 (스톱워치 · 안내 모드) ---------- */
  var T = { iv: 0 };
  function elapsed() { return (Date.now() - S.draft.started) / 1000; }
  function persist() { if (S.draft) lsSet(DRAFT_KEY, JSON.stringify(S.draft)); }
  /* 운동 중 왼쪽 아래 뒤로가기: 바로 나가지 않고, 이어서 하거나 잠시 나가기를 물어봄 (기록·진행 상황은 그대로 남음) */
  window.DS_BACK_GUARD = function () {
    if (!S.draft) return false;
    confirmDlg('운동 화면에서 나가시겠습니까?', '지금까지 한 기록은 저장돼 있습니다. 다시 들어오면 이어서 할 수 있습니다.', '나가기').then(function (ok) {
      if (ok) { if (history.length > 1) history.back(); else location.href = '/'; }
    });
    return true;
  };
  function curEx() { return S.draft.queue[S.draft.qi]; }
  function viewActive() {
    wlSync();
    var D = S.draft, h = '<div class="act"><div class="sw"><span class="muted">경과 시간</span><b id="sw" class="num">' + clock(elapsed()) + '</b>' + (D.pub ? '<span class="badge live" style="margin-top:6px">커뮤니티에 공개 중</span>' : '') + '</div>';
    if (D.flow && X('WK_FLOW')) return WK_FLOW.run();
    if (D.sport !== 'gym') {
      h += '<div class="card"><h2>' + esc(SPORT_KO[D.sport]) + ' 기록 중</h2>' + (X('WK_FLOW') && WK_FLOW.gpsBox ? WK_FLOW.gpsBox(D) : '') + '<div class="fld" style="margin-top:10px"><label for="sp-note">메모 (선택)</label><textarea class="in" id="sp-note" rows="3" maxlength="500" placeholder="오늘 운동은 어땠습니까?"></textarea></div><button class="btn pri" data-act="finish" style="width:100%">운동 끝내기</button><button class="btn" data-act="cancelRun" style="width:100%;margin-top:8px">기록 버리기</button></div></div>';
      draw(h); startTick(); return;
    }
    var e = curEx(), tot = D.queue.reduce(function (a, x) { return a + x.sets; }, 0), doneN = D.queue.reduce(function (a, x, i) { return a + (i < D.qi ? x.sets : i === D.qi ? D.setNo - 1 : (x.dn || 0)); }, 0);
    h += '<div class="prog"><i style="width:' + Math.min(100, doneN / Math.max(1, tot) * 100) + '%"></i></div><p class="sub" style="text-align:center">전체 ' + doneN + ' / ' + tot + ' 세트 · ' + esc(D.queue.map(function (x, i) { return (i === D.qi ? '▶ ' : '') + x.name; }).join(' · ')) + '</p>';
    if (D.phase === 'weight') { try { coachApply(e, coachEval(e, S.sets.some(function (x) { return x.session_id === D.sid && x.exercise_key === e.key; }) ? null : coachPrev(e.key), '지난번')); } catch (er) {} }
    var cc = D.phase === 'weight' ? coachCard(D, e) : '';   /* 자동 추천이 목표를 바꾸면 아래 「목표 ○회」에 바로 보이도록 먼저 계산 */
    h += '<div class="card ph"><div class="exn"><span class="exh"><b>' + esc(e.name) + '</b><button type="button" class="exi" data-act="exdemo" data-v="' + esc(e.key) + '" aria-label="' + esc(e.name) + ' 동작 영상 검색(YouTube, 새 탭)">▶ 영상 보기</button></span><span class="exst"><button type="button" data-act="overview" aria-label="오늘 운동 한눈에 보기 — 종목 ' + (D.qi + 1) + '/' + D.queue.length + '">종목 <b class="num">' + (D.qi + 1) + '</b>/' + D.queue.length + '</button><button type="button" class="on" data-act="overview" aria-label="오늘 운동 한눈에 보기 — 세트 ' + D.setNo + '/' + e.sets + '">세트 <b class="num">' + D.setNo + '</b>/' + e.sets + '</button><span>목표 <b class="num">' + e.reps + '</b>' + (e.unit === 'sec' ? '초' : '회') + '</span></span></div>' + coachLine(e);
    if (D.phase === 'weight') {
      h += cc + (D.tip && D.tipFor === e.key ? '<p class="coach-tip">' + esc(D.tip) + ' <span>참고용</span></p>' : '');
      h += '<div class="fld" style="margin-top:14px"><label for="w-in">이번 ' + D.setNo + '세트는 몇 kg으로 하시겠습니까? (맨몸이면 0)</label><input class="in big" id="w-in" inputmode="decimal" value="' + (D.weight || '') + '" placeholder="0"></div>' + (function () {
        /* 지난번 무게 넣기: 이 종목을 마지막으로 했을 때의 같은 세트 무게를 넣습니다. 한 번 누르면 남은 세트도 지난번 세트별 무게로 채워집니다 */
        var ps = prevSets(e.key); if (!ps || !ps.w.some(function (v) { return v > 0; })) return '';
        var d = new Date(ps.day), on = D.prevOn === e.key, pw = prevW(ps, D.setNo);
        return '<button type="button" class="btn wprev' + (on ? ' on' : '') + '" data-act="wprev">' + (on ? '지난번 무게로 채우는 중' : '지난번 무게 넣기') + ' · ' + D.setNo + '세트 ' + pw + 'kg</button>'
          + '<p class="wprev-l">지난번(' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일) ' + ps.w.map(function (v, i) { return '<span class="' + (i === Math.min(D.setNo, ps.w.length) - 1 ? 'cur' : '') + '">' + (i + 1) + '세트 ' + v + 'kg</span>'; }).join('') + '</p>';
      })() + (D.setNo > 1 ? '<div class="wq" role="group" aria-label="무게 빠르게 바꾸기">' + [-5, -2.5, 2.5, 5].map(function (d) { return '<button type="button" class="btn sm" data-act="wq" data-d="' + d + '">' + (d > 0 ? '+' : '−') + Math.abs(d) + '</button>'; }).join('') + '</div>' : '')
        + '<p class="sub" style="margin:4px 0 12px">' + (e.unit === 'sec' ? '<span class="sbr">세트를 시작하면 시간이 흘러갑니다.</span><span class="sbr">목표 ' + e.reps + '초를 채우거나 다 했으면 큰 원을 눌러 완료합니다.</span><span class="sbr">버틴 시간이 기록됩니다.</span>' : '<span class="sbr">세트를 끝까지 한 뒤 큰 원을 눌러 완료합니다.</span><span class="sbr">횟수는 완료를 누르기 전에 바꿀 수 있습니다.</span>') + '</p>'
        + '<button class="btn pri big" data-act="setGo" style="width:100%">' + D.setNo + '세트 시작</button>';
    } else if (D.phase === 'count') {
      if (e.unit === 'sec') {   /* 타이머 종목: 스톱워치가 아니라 정한 시간에서 줄어드는 운동 타이머(파란 링 — 초록 휴식 타이머와 구분). 0이 되면 자동으로 세트 완료 */
        var lf0 = Math.max(0, e.reps - (Date.now() - (D.t0 || Date.now())) / 1000);
        h += '<p class="tmk tmk-set">운동 타이머</p><button type="button" class="cnt cntb" data-act="setDone" aria-label="' + D.setNo + '세트 타이머 — 누르면 지금 완료"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="54" class="rt"/><circle cx="60" cy="60" r="54" class="rp st" id="rp" style="stroke-dashoffset:' + (339.3 * (1 - lf0 / Math.max(1, e.reps))) + '"/></svg><span class="cn" id="cn">' + clock(Math.ceil(lf0)) + '</span></button><p class="sub" style="text-align:center"><span class="sbr">' + e.reps + '초가 지나면 자동으로 완료됩니다.</span><span class="sbr">먼저 끝냈으면 원을 눌러 주시길 바랍니다.</span></p><div class="cadj"><label class="sub">무게</label><span class="stp"><button type="button" data-act="wchg" data-d="-2.5" aria-label="무게 줄이기">−</button><b class="num" id="wv">' + (+D.weight || 0) + '</b><button type="button" data-act="wchg" data-d="2.5" aria-label="무게 늘리기">+</button></span><span class="sub">kg</span><label class="sub">' + (e.unit === 'sec' ? '목표 시간' : '횟수') + '</label><span class="stp"><button type="button" data-act="rchg" data-d="' + (e.unit === 'sec' ? -5 : -1) + '" aria-label="' + (e.unit === 'sec' ? '목표 시간 줄이기' : '횟수 줄이기') + '">−</button><b class="num" id="rv">' + (e.unit === 'sec' ? e.reps : setReps(D, e)) + '</b><button type="button" data-act="rchg" data-d="' + (e.unit === 'sec' ? 5 : 1) + '" aria-label="' + (e.unit === 'sec' ? '목표 시간 늘리기' : '횟수 늘리기') + '">+</button></span><span class="sub">' + (e.unit === 'sec' ? '초' : '회') + '</span></div><button class="btn" data-act="redo" style="width:100%">처음으로 (취소)</button>';
      } else
      h += '<button type="button" class="cnt bigdone" data-act="setDone" aria-label="' + D.setNo + '세트 완료"><span class="bd1">완료</span><span class="bd2 num" id="cn">' + clock((Date.now() - (D.t0 || Date.now())) / 1000) + '</span></button><p class="sub" style="text-align:center">' + D.setNo + '세트를 다 마치면 큰 원을 눌러 주시길 바랍니다</p><div class="cadj"><label class="sub">무게</label><span class="stp"><button type="button" data-act="wchg" data-d="-2.5" aria-label="무게 줄이기">−</button><b class="num" id="wv">' + (+D.weight || 0) + '</b><button type="button" data-act="wchg" data-d="2.5" aria-label="무게 늘리기">+</button></span><span class="sub">kg</span><label class="sub">' + (e.unit === 'sec' ? '목표 시간' : '횟수') + '</label><span class="stp"><button type="button" data-act="rchg" data-d="' + (e.unit === 'sec' ? -5 : -1) + '" aria-label="' + (e.unit === 'sec' ? '목표 시간 줄이기' : '횟수 줄이기') + '">−</button><b class="num" id="rv">' + (e.unit === 'sec' ? e.reps : setReps(D, e)) + '</b><button type="button" data-act="rchg" data-d="' + (e.unit === 'sec' ? 5 : 1) + '" aria-label="' + (e.unit === 'sec' ? '목표 시간 늘리기' : '횟수 늘리기') + '">+</button></span><span class="sub">' + (e.unit === 'sec' ? '초' : '회') + '</span></div><button class="btn" data-act="redo" style="width:100%">처음으로 (취소)</button>';
    } else if (D.phase === 'confirm') {
      h += '<h2 style="margin:14px 0 4px;text-align:center">세트를 끝냈습니까?</h2><div class="row" style="justify-content:center;margin:10px 0"><label class="sub">' + (e.unit === 'sec' ? '시간(초)' : '횟수') + '</label><span class="stp"><button type="button" data-act="dreps" data-d="-1" aria-label="횟수 줄이기">−</button><b class="num" id="dr">' + D.doneReps + '</b><button type="button" data-act="dreps" data-d="1" aria-label="횟수 늘리기">+</button></span><span class="sub">· ' + kg(+D.weight || 0) + '</span></div><button class="btn pri big" data-act="setSave" style="width:100%">네, 기록하겠습니다</button><button class="btn" data-act="redo" style="width:100%;margin-top:8px">다시 하기</button>';
    } else if (D.phase === 'rest') {
      h += '<p class="tmk tmk-rest">휴식 타이머</p><div class="cnt"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="54" class="rt"/><circle cx="60" cy="60" r="54" class="rp rs" id="rp"/></svg><div class="cn" id="cn">' + clock(Math.max(0, D.restEnd - Date.now()) / 1000) + '</div></div><p class="sub" style="text-align:center">쉬는 시간 — 다음은 ' + esc(nextLabel()) + '</p><div class="breath-w" data-ds-new="2026-11-18" role="img" aria-label="쉬는 동안 코로 천천히 들이쉬고 입으로 길게 내쉬어 보시길 바랍니다"><div class="breath" aria-hidden="true"><span></span></div><p class="breath-t" aria-hidden="true"><span class="bi">코로 천천히 들이쉽니다</span><span class="bx">입으로 길게 내쉽니다</span><span class="bs">천천히 들이쉬고, 길게 내쉽니다</span></p></div><p class="rest-focus" style="margin:6px auto 0;max-width:340px;color:var(--mid);font-size:12px;line-height:1.6;text-align:center">숨이 차거나 어지러우면 편한 대로 숨 쉬시길 바랍니다.' + (window.DS_WAKE && DS_WAKE.active ? '<span style="display:block;font-weight:400;font-size:12px;color:var(--mid);margin-top:2px">운동하는 동안에는 화면이 저절로 꺼지지 않게 해 두었습니다.</span>' : '') + '</p>' + (D.tip && D.tipFor === e.key ? '<p class="coach-tip">' + esc(D.tip) + ' <span>참고용</span></p>' : '') + '<div class="row" style="justify-content:center"><button class="btn" data-act="restPlus">+10초</button><button class="btn pri" data-act="restSkip">바로 시작</button></div>';
    }
    h += '</div><div class="runact"><button class="btn sm" data-act="skipEx">건너뛰기</button><button class="btn sm" data-act="cancelRun">취소</button><button class="btn sm dng" data-act="finish">운동 끝내기</button></div></div>';
    /* 운동 도중에 잘못 넣은 세트 고치기(2026-11-18 대표 「돌아가기 단추가 없어 운동이 끝난 뒤에 고쳐야 함」) */
    if (setsOf(D.sid).length) h += '<div class="runfix"><button type="button" class="btn sm" data-act="fixSets">기록한 세트 고치기</button><span class="sub">횟수나 무게를 잘못 넣었으면 운동을 끝내지 않고 지금 고칠 수 있습니다.</span></div>';
    h += otherExHtml(D);
    draw(h); startTick();
    try { if (window.DS_WAKE) DS_WAKE.keep(function () { return !!S.draft; }); } catch (eW) {}   /* 운동을 기록하는 동안 화면을 켜 둡니다(끝나면 스스로 풉니다) */
    if (D.phase === 'weight' && (D.setNo <= 1 || D.weight === '' || D.weight == null)) { var w = $('w-in'); if (w) try { w.focus(); w.select(); } catch (er) {} }   /* 2세트부터는 앞 무게가 들어 있어 자판을 자동으로 띄우지 않습니다 */
  }
  function otherExHtml(D) {   /* 운동 중에 다른 종목을 먼저 하기: 남은 종목 + 전체 종목 */
    var rest = D.queue.slice(D.qi + 1);
    var h = '<div class="card"><h2>다른 종목 먼저 하기</h2><p class="sub"><span class="sbr">지금 하던 종목은 기록을 기억해 두고,</span><span class="sbr">나중에 이어서 합니다.</span></p>';
    if (rest.length) h += '<h3 class="gh">남은 종목</h3><div class="chips q">' + rest.map(function (x) { return '<button type="button" data-act="doFirst" data-v="' + esc(x.key) + '">' + esc(x.name) + '</button>'; }).join('') + '</div>';
    h += PARTS.map(function (p) {
      var g = allEx().filter(function (e) { return e.part === p && e.key !== (curEx() || {}).key; }); if (!g.length) return '';
      return '<details class="dt"><summary>' + esc(p) + ' <span class="muted">' + g.length + '개</span></summary><div class="chips q" style="margin-top:6px">' + g.map(function (e) { return '<button type="button" data-act="doFirst" data-v="' + esc(e.key) + '">' + esc(e.name) + '</button>'; }).join('') + '</div></details>';
    }).join('');
    return h + '<p class="sub exnote">목록에 없는 새 운동은 운동 중에는 추가할 수 없습니다. 지금 운동을 끝낸 뒤 「관리」 탭의 「내가 추가한 운동」에서 추가해 주시길 바랍니다.</p></div>';
  }
  function nextLabel() { var D = S.draft, e = curEx(); return D.setNo <= e.sets ? e.name + ' ' + D.setNo + '세트' : (D.queue[D.qi + 1] ? D.queue[D.qi + 1].name : '마무리'); }
  function startTick() {
    clearInterval(T.iv);
    T.iv = setInterval(function () {
      if (!S.draft) return clearInterval(T.iv);
      var sw = $('sw'); if (sw) sw.textContent = clock(elapsed());
      if (S.draft.phase === 'count') {
        var c2 = $('cn'), ce = curEx(), el = (Date.now() - (S.draft.t0 || Date.now())) / 1000;
        if (ce && ce.unit === 'sec') {
          var lf = ce.reps - el, rp2 = $('rp');
          if (c2) c2.textContent = clock(Math.max(0, Math.ceil(lf)));
          if (rp2) rp2.style.strokeDashoffset = String(339.3 * (1 - Math.max(0, lf) / Math.max(1, ce.reps)));
          if (lf <= 0) { try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (e) {} setDoneNow(); return; }
        } else if (c2) c2.textContent = clock(el);
      }
      if (S.draft.phase === 'rest') {
        var left = (S.draft.restEnd - Date.now()) / 1000, cn = $('cn'), rp = $('rp');
        if (cn) cn.textContent = clock(Math.max(0, Math.ceil(left)));
        if (rp) rp.style.strokeDashoffset = String(339.3 * (1 - Math.max(0, left) / S.draft.restTotal));
        if (left <= 0) { try { navigator.vibrate && navigator.vibrate(200); } catch (e) {} nextSet(); }
      }
    }, 250);
  }
  /* 이번 세트에 기록할 횟수: 운동 중 화면에서 바꾼 값이 있으면 그 값, 없으면 종목의 목표 횟수. 세트가 바뀌면 다시 목표 횟수로 돌아갑니다 */
  function setReps(D, e) { return D.planFor === e.key + ':' + D.qi + ':' + D.setNo && D.planReps != null ? D.planReps : e.reps; }
  function setDoneNow() { var D = S.draft, ce = curEx(); if (!D || !ce || D.phase !== 'count') return; D.doneReps = ce.unit === 'sec' ? Math.min(ce.reps, 600, Math.max(1, Math.round((Date.now() - (D.t0 || Date.now())) / 1000))) : setReps(D, ce); D.t1 = Date.now(); persist(); saveSet(); }
  var CT = { t: 0, u: 0 };
  function countStart() {
    clearTimeout(CT.t); var D = S.draft, e = curEx(), n = 0, step = PACE[D.pace] || PACE.normal, cn = $('cn'), rp = $('rp');
    if (rp) { rp.style.strokeDasharray = '339.3'; rp.style.strokeDashoffset = '339.3'; }
    function tick() {
      if (!S.draft || S.draft.phase !== 'count') return;
      n++; var c = $('cn'); if (c) { c.textContent = n; c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); }
      var r = $('rp'); if (r) r.style.strokeDashoffset = String(339.3 * (1 - n / e.reps));
      try { navigator.vibrate && navigator.vibrate(15); } catch (er) {}
      if (n >= e.reps) { CT.t = setTimeout(function () { if (S.draft && S.draft.phase === 'count') { S.draft.doneReps = e.reps; S.draft.t1 = Date.now(); S.draft.phase = 'confirm'; persist(); viewActive(); } }, 700); return; }
      CT.t = setTimeout(tick, step);
    }
    CT.t = setTimeout(tick, 900);
  }
  function nextSet() {
    var D = S.draft, e = curEx(); clearTimeout(CT.t);
    if (D.setNo > e.sets) { D.tip = ''; D.qi++; D.setNo = ((curEx() || {}).dn || 0) + 1; if (!curEx()) return confirmFinish(true); D.weight = (curEx().w || lastWeight(curEx().key)) || ''; }
    try { var e2 = curEx(); if (e2 && D.prevOn === e2.key) { var ps2 = prevSets(e2.key); if (ps2) D.weight = String(prevW(ps2, D.setNo)); } } catch (er) {}   /* 「지난번 무게 넣기」를 누른 종목은 세트마다 지난번 그 세트의 무게로 */
    D.phase = 'weight';   /* 매 세트 시작 전에 무게를 크게 묻습니다(앞 세트 무게가 미리 들어 있음) — 작은 무게 칸을 놓치고 넘어가는 일을 막으려고(2026-11-12 대표 지시) */
    persist(); viewActive();
  }

  /* ---------- 저장 ---------- */
  /* 운동 중에 순서를 바꿨으면 끝날 때 「이 순서로 저장하시겠습니까?」(2026-11-18 대표 지시)
     · 시작할 때: 고른 종목들이 저장해 둔 요일 루틴과 같은 종목 묶음이면 그 요일을 기억합니다(오늘 요일 먼저).
     · 끝날 때: 「다른 종목 먼저 하기」로 순서를 바꿨고, 실제로 한 순서가 루틴과 다르면 한 번 묻습니다. 「이 순서로 저장」을 눌렀을 때만 루틴의 순서를 바꿉니다.
     · 순서만 바꿉니다 — 루틴에 없는 종목을 더하거나, 안 한 종목을 빼지 않습니다(안 한 종목은 원래 순서대로 뒤에). 운동 기록은 바꾸지 않습니다. */
  var DOW = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  function planDayFor(queue) {
    var ks = (queue || []).map(function (x) { return x.key; }); if (ks.length < 2) return null;
    var same = planSplit().filter(function (x) { var e = (x.ex || []).map(function (o) { return o.key; }); return e.length === ks.length && e.every(function (k) { return ks.indexOf(k) >= 0; }); });
    if (!same.length) return null; var td = DOW[new Date().getDay()];
    return (same.filter(function (x) { return x.day === td; })[0] || same[0]).day;
  }
  function reorderAsk(D) {   /* 물어볼 것이 있으면 { day, order, names } */
    if (!D || D.sport !== 'gym' || !D.reord || !D.planDay) return null;
    var x = dayEntry(D.planDay); if (!x || !(x.ex || []).length) return null;
    var ss = setsOf(D.sid).slice().sort(function (a, b) { return String(a.done_at || a.created_at || '') < String(b.done_at || b.created_at || '') ? -1 : String(a.done_at || a.created_at || '') > String(b.done_at || b.created_at || '') ? 1 : 0; });
    var did = []; ss.forEach(function (t) { if (did.indexOf(t.exercise_key) < 0) did.push(t.exercise_key); });
    (D.queue || []).forEach(function (q) { if (did.indexOf(q.key) < 0) did.push(q.key); });
    var old = x.ex.map(function (o) { return o.key; }), nw = did.filter(function (k) { return old.indexOf(k) >= 0; });
    old.forEach(function (k) { if (nw.indexOf(k) < 0) nw.push(k); });
    if (nw.join('\u0001') === old.join('\u0001')) return null;
    var nm = {}; x.ex.forEach(function (o) { nm[o.key] = o.name || String(o.key).split(':').slice(1).join(':'); });
    return { day: D.planDay, order: nw, names: nw.map(function (k) { return nm[k]; }) };
  }
  function reorderSave(ro) {
    var x = dayEntry(ro.day); if (!x) return Promise.resolve(false);
    var by = {}; (x.ex || []).forEach(function (o) { by[o.key] = o; });
    var keep = x.ex.slice(); x.ex = ro.order.map(function (k) { return by[k]; }).filter(Boolean);
    return planSave().then(function (ok) { if (!ok) x.ex = keep; return ok; });
  }
  function startSession(sport, parts, title, queue, extra) {
    var pub = !!(S.com.cm && S.com.cm.enabled && S.pubNext);
    if (S.busy) return; S.busy = true;
    S.sb.from('wk_sessions').insert({ sport: sport, parts: parts, title: title || null, started_at: new Date().toISOString(), is_public: pub }).select().single().then(function (r) {
      S.busy = false; if (r.error) { if (isMissing(r.error)) { S.missing = true; return render(); } return toast('시작하지 못했습니다 — ' + r.error.message, true); }
      S.draft = { sid: r.data.id, sport: sport, parts: parts, title: title || '', started: Date.now(), queue: queue, qi: 0, setNo: 1, phase: 'weight', weight: queue[0] ? (queue[0].w || lastWeight(queue[0].key) || '') : '', pace: lsGet('wk-pace') || 'normal', doneReps: 0, pub: !!r.data.is_public };
      if (extra) Object.assign(S.draft, extra);
      if (sport === 'gym' && !S.draft.flow) { try { S.draft.planDay = planDayFor(queue); } catch (eP) {} }
      S.sessions.unshift(r.data); persist(); viewActive();
    }).catch(function (e) { S.busy = false; toast('시작하지 못했습니다. 인터넷 연결을 확인해 주시길 바랍니다', true); });
  }
  function saveSet() {
    var D = S.draft, e = curEx(); if (S.busy) return; S.busy = true;
    var row = { session_id: D.sid, exercise_key: e.key, exercise_name: e.name, part: e.part, set_no: D.setNo, reps: D.doneReps, weight_kg: Math.min(1000, Math.max(0, +D.weight || 0)), rest_sec: e.rest };
    if (S.ext.body && D.t0) row.active_sec = Math.min(3600, Math.max(0, Math.round(((D.t1 || Date.now()) - D.t0) / 1000)));
    S.sb.from('wk_sets').insert(row).select().single().then(function (r) {
      S.busy = false; if (r.error) return toast('기록하지 못했습니다 — ' + r.error.message, true);
      S.sets.push(r.data); D.lastId = r.data.id; D.setNo++;
      var last = D.setNo > e.sets && D.qi >= D.queue.length - 1;
      if (last) return confirmFinish(true);
      var add = 0; D.tip = ''; D.tipFor = e.key;
      if (e.unit !== 'sec' && e.reps > 0 && D.setNo <= e.sets) {   /* 방금 세트를 보고: 덜 했으면 더 쉬기, 채웠으면 그대로 */
        if (D.doneReps < e.reps * 0.8) { if (coachAuto() && e.rest) add = 30; D.tip = '방금 ' + D.doneReps + '회(목표 ' + e.reps + '회)를 했습니다. ' + (add ? '쉬는 시간을 30초 늘렸습니다.' : '30초 더 쉬는 것을 권합니다.') + ' 이번 세트는 ' + Math.min(e.reps, D.doneReps + 1) + '회 이상을 목표로 해 보시길 바랍니다.'; }
        else if (D.doneReps >= e.reps) D.tip = '목표 ' + e.reps + '회를 채웠습니다. 이번 세트도 같은 횟수를 목표로 합니다.';
      }
      D.phase = 'rest'; D.restTotal = Math.max(1, (e.rest || 1) + add); D.restEnd = Date.now() + ((e.rest || 0) + add) * 1000; persist();
      if (!e.rest) return nextSet(); viewActive();
    }).catch(function () { S.busy = false; toast('기록하지 못했습니다. 인터넷 연결을 확인해 주시길 바랍니다', true); });
  }
  function confirmFinish(auto) {
    var p = auto ? Promise.resolve(true) : confirmDlg('운동을 끝내시겠습니까?', '지금까지 기록한 세트는 저장됩니다.', '끝내기');
    p.then(function (ok) { if (ok) finishSession(); });
  }
  function finishSession() {
    var D = S.draft; if (!D) return; clearTimeout(CT.t); clearInterval(T.iv);
    var noteEl = $('sp-note'), note = noteEl ? noteEl.value.trim() : null, dur = Math.round(elapsed());
    var upd = { ended_at: new Date().toISOString(), duration_sec: Math.min(86400, dur) }; if (note) upd.note = note;
    if (D.flow && X('WK_FLOW')) { var fn = WK_FLOW.noteVal(); if (fn) upd.note = fn; }
    var pre = D.flow && X('WK_FLOW') ? WK_FLOW.save(D, upd.duration_sec) : X('WK_FLOW') && WK_FLOW.saveSimple && D.sport !== 'gym' ? WK_FLOW.saveSimple(D) : Promise.resolve(true);
    pre.then(function (okp) {
      if (!okp) return null;
      return S.sb.from('wk_sessions').update(upd).eq('id', D.sid).select().single();
    }).then(function (r) {
      if (!r) return;
      if (r.error) return toast('저장하지 못했습니다 — ' + r.error.message, true);
      var i = S.sessions.findIndex(function (s) { return s.id === D.sid; }); if (i >= 0) S.sessions[i] = r.data;
      var ro = null; try { ro = reorderAsk(D); } catch (eR) {}
      S.last = { s: r.data, sets: setsOf(D.sid), laps: D.flow ? (D.laps || []) : null, flow: D.flow ? D.flow.name : null, coach: coachDone(D) }; titleSync(false); S.draft = null; lsDel(DRAFT_KEY); S.queue = []; S.sel = []; S.pick = false; render();
      if (ro) setTimeout(function () {
        var dl = (KEYS.filter(function (k) { return k[0] === ro.day; })[0] || ['', ''])[1];
        confirmDlg('운동 순서가 바뀌었습니다', '오늘은 <b>' + ro.names.map(esc).join(' → ') + '</b> 순서로 하셨습니다. ' + esc(dl) + '요일 루틴을 이 순서로 저장하시겠습니까? 저장하지 않으면 루틴은 그대로 둡니다.', '이 순서로 저장')
          .then(function (ok) { if (!ok) return; reorderSave(ro).then(function (sv) { if (sv) toast(dl + '요일 루틴의 순서를 바꿨습니다'); }); });
      }, 400);
    }).catch(function () { toast('저장하지 못했습니다. 인터넷 연결을 확인해 주시길 바랍니다', true); });
  }
  function viewDone() {
    var L = S.last, v = L.sets.reduce(function (a, x) { return a + volOf(x); }, 0);
    draw('<div class="card"><h2>수고하셨습니다</h2><div class="kpis" style="margin-top:12px"><div class="kpi"><div class="l">운동 시간</div><div class="v num">' + mins(L.s.duration_sec || 0) + '</div></div>' + (L.s.sport === 'gym' ? '<div class="kpi"><div class="l">세트</div><div class="v num">' + L.sets.length + '</div></div><div class="kpi"><div class="l">총 볼륨</div><div class="v num">' + vol(v) + '</div></div><div class="kpi"><div class="l">부위</div><div class="v" style="font-size:15px">' + esc((L.s.parts || []).join('·')) + '</div></div>' : '') + (X('WK_BODY') ? WK_BODY.doneKpi(L.s, L.sets, L.laps) : '') + '</div>' +  (X('WK_FLOW') && L.laps ? WK_FLOW.doneList(L) : '') + (X('WK_FLOW') && !L.laps && L.s.sport !== 'gym' && WK_FLOW.compareHtml ? WK_FLOW.compareHtml(L) : '') + (X('WK_FLOW') && WK_FLOW.routeHtml ? WK_FLOW.routeHtml(L.s.id) : '') + coachDoneHtml(L) + (X('WK_SNAP') ? '<button class="btn" data-act="snap" data-v="' + esc(L.s.id) + '" data-ds-new="2026-11-14" style="width:100%;margin-bottom:8px">기록 사진 만들기</button>' : '') + '<button class="btn pri" data-act="closeDone" style="width:100%">확인</button></div>');
  }

  /* ---------- 관리 ---------- */
  var KEYS = [['mon', '월'], ['tue', '화'], ['wed', '수'], ['thu', '목'], ['fri', '금'], ['sat', '토'], ['sun', '일']];
  function planSplit() { return (S.plan && S.plan.split) || []; }
  function onDays() { return planSplit().filter(function (x) { return x.on || (x.parts && x.parts.length); }); }
  function planSave() {
    var sp = planSplit().filter(function (x) { return x.on || (x.parts && x.parts.length); }), n = Math.min(7, Math.max(1, sp.length));
    return S.sb.from('wk_plans').upsert({ days_per_week: n, split: sp, updated_at: new Date().toISOString() }, { onConflict: 'user_id' }).select().single().then(function (r) {
      if (r.error) { toast('저장하지 못했습니다 — ' + r.error.message, true); return false; }
      S.plan = Object.assign({}, S.plan || {}, r.data); return true;
    });
  }
  /* ---------- 요일별 루틴(부위 + 종목) · 최근 루틴 · 건너뛴 운동 ---------- */
  var DKEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  function dayEntry(key) { return planSplit().filter(function (x) { return x.day === key; })[0] || null; }
  function planFor(key) { var x = dayEntry(key); return x && ((x.parts && x.parts.length) || (x.ex && x.ex.length)) ? x : null; }
  /* 다른 이용자들이 자주 하는 종목(기본 목록에 있는 것만, 이미 고른 것 제외) */
  function popFor(part, chosen, n) {
    var cat = {}; CATALOG.forEach(function (e) { cat[e.key] = e; });
    return (S.pop || []).filter(function (x) { return x.part === part && cat[x.key] && chosen.indexOf(x.key) < 0; }).slice(0, n || 5).map(function (x) { return cat[x.key]; });
  }
  function popHtml(part, chosen, act, d) {
    var l = popFor(part, chosen, 5); if (!l.length) return '';
    return '<div class="pop"><span class="sub">다른 이용자들이 자주 고른 ' + esc(part) + ' 종목</span><div class="chips q">' + l.map(function (e) { return '<button type="button" class="pp" data-act="' + act + '"' + (d ? ' data-d="' + d + '"' : '') + ' data-v="' + esc(e.key) + '">+ ' + esc(e.name) + '</button>'; }).join('') + '</div></div>';
  }
  function exByKey(key) { return allEx().filter(function (e) { return e.key === key; })[0] || null; }
  function lastPerf(key) {   /* 이 종목을 마지막으로 했던 기록(세트 수·횟수·무게·쉬는 시간) */
    var ds = done();
    for (var i = 0; i < ds.length; i++) {
      var ss = setsOf(ds[i].id).filter(function (x) { return x.exercise_key === key; });
      if (ss.length) { var l = ss[ss.length - 1]; return { sets: ss.length, reps: l.reps, w: l.weight_kg, rest: l.rest_sec }; }
    }
    return null;
  }
  function clampN(v, lo, hi, d) { v = +v; if (!isFinite(v)) v = d; return Math.min(hi, Math.max(lo, v)); }
  function mkQItem(key, fb) {
    var e = exByKey(key) || fb; if (!e || !e.key) return null;
    var cardio = e.part === '유산소', lp = lastPerf(e.key), u = unitOf(e.key), lim = repLim(e.key);
    return { key: e.key, name: e.name, part: e.part, unit: u, sets: lp ? clampN(lp.sets, 1, 20, 3) : 3, reps: goalGet(e.key) ? clampN(goalGet(e.key), lim[0], lim[1], u === 'sec' ? 30 : 10) : lp ? clampN(lp.reps, lim[0], lim[1], u === 'sec' ? 30 : 10) : (cardio ? 1 : (u === 'sec' ? 30 : 10)),
      rest: cardio ? 0 : (lp && lp.rest != null ? clampN(lp.rest, 0, 600, 60) : 60), w: cardio ? 0 : ((lp && lp.w) || lastWeight(e.key) || 0) };
  }
  function queueFor(x) { return ((x && x.ex) || []).map(function (o) { return mkQItem(o.key, o); }).filter(Boolean); }
  function partsFor(x) { var ps = (x.parts || []).slice(); (x.ex || []).forEach(function (o) { if (o.part && ps.indexOf(o.part) < 0) ps.push(o.part); }); return ps; }
  function gymDoneOn(ds) { return done().some(function (s) { return s.sport === 'gym' && dstr(s.started_at) === ds; }); }
  function skippedPlan() {   /* 최근 3일 안에 정해 둔 요일 운동을 못 했고, 그 뒤로도 헬스를 안 했을 때만 */
    var now = new Date(), today = dstr(now); if (gymDoneOn(today)) return null;
    var upd = S.plan && S.plan.updated_at ? dstr(S.plan.updated_at) : null;
    for (var i = 1; i <= 3; i++) {
      var d = new Date(now); d.setDate(d.getDate() - i); var ds = dstr(d), k = DKEYS[d.getDay()], x = planFor(k);
      if (!x || k === DKEYS[now.getDay()]) continue;
      if (upd && ds <= upd) continue;           /* 루틴을 정하기 전 날짜는 건너뛴 것으로 보지 않음 */
      if (lsGet('wk-skip-' + ds)) continue;
      var after = false; for (var j = i - 1; j >= 1; j--) { var d2 = new Date(now); d2.setDate(d2.getDate() - j); if (gymDoneOn(dstr(d2))) after = true; }
      if (after || gymDoneOn(ds)) continue;
      return { key: k, ds: ds, label: DAYS[d.getDay()], x: x };
    }
    return null;
  }
  function recentGym(n) { return done().filter(function (s) { return s.sport === 'gym' && setsOf(s.id).length; }).slice(0, n); }
  function routineHtml(withRecent) {
    var now = new Date(), key = DKEYS[now.getDay()], x = planFor(key), h = '', sk = skippedPlan(), tdone = gymDoneOn(dstr(now));
    if (sk) {
      var sp = partsFor(sk.x);
      h += '<div class="card"><h2>' + sk.label + '요일 운동을 건너뛰었습니다</h2><p class="sub">' + sk.label + '요일에 정해 둔 <b>' + esc(sp.join('·') || '') + '</b> 운동을 아직 못 했습니다. 오늘은 이 운동으로 해 보시는 것은 어떻습니까?</p>'
        + '<div class="row" style="margin-top:10px"><button class="btn pri" data-act="loadPlan" data-v="' + sk.key + '">' + sk.label + '요일 운동으로 하기</button><button class="btn" data-act="skipDismiss" data-v="' + sk.ds + '">괜찮습니다</button></div></div>';
    }
    if (x && !tdone) {
      var q = queueFor(x), ps = partsFor(x);
      h += '<div class="card"><h2 data-fold-label="오늘 루틴">오늘은 ' + DAYS[now.getDay()] + '요일 · ' + esc(ps.join('·') || '운동') + '</h2>'
        + (q.length ? '<p class="sub">' + esc(q.map(function (i) { return i.name; }).join(' · ')) + '</p>' : '<p class="sub">종목을 정해 두면 바로 시작할 수 있습니다. 「관리」에서 정할 수 있습니다.</p>')
        + '<div class="row" style="margin-top:10px">' + (q.length ? '<button class="btn pri" data-act="startPlan" data-v="' + key + '">이 루틴으로 바로 시작</button>' : '') + '<button class="btn" data-act="loadPlan" data-v="' + key + '">' + (q.length ? '종목 바꿔서 하기' : '이 부위로 운동 고르기') + '</button></div>'
        + bodyTipsFor(ps) + '</div>';   /* 오늘 할 부위에 해당하는 내 나이·체성분 참고(있을 때만) */
    }
    if (withRecent) {
      var saved = [1, 2, 3, 4, 5, 6, 0].map(function (n) { return { key: DKEYS[n], label: DAYS[n], x: planFor(DKEYS[n]) }; }).filter(function (o) { return o.x; });
      if (saved.length) h += '<div class="card"><h2>요일별 루틴 불러오기</h2><p class="sub">요일마다 저장해 둔 부위와 종목을 불러옵니다. 불러온 뒤에 바꿀 수 있습니다.</p><div class="list">'
        + saved.map(function (o) { var q = queueFor(o.x); return '<div class="li tap" tabindex="0" data-act="loadPlan" data-v="' + o.key + '"><div><b>' + o.label + '요일</b><div class="sub">' + esc(partsFor(o.x).join('·') || '부위 없음') + ' · ' + (q.length ? '종목 ' + q.length + '개' : '종목은 아직 안 정했습니다') + '</div></div><span class="sub">불러오기</span></div>'; }).join('') + '</div></div>';
      var rc = recentGym(3);
      if (rc.length) h += '<div class="card"><h2>최근 루틴 불러오기</h2><p class="sub">최근에 한 운동을 그대로 불러옵니다. 불러온 뒤에 바꿀 수 있습니다.</p><div class="list">'
        + rc.map(function (s) { var n = {}; setsOf(s.id).forEach(function (t) { n[t.exercise_key] = 1; }); return '<div class="li tap" tabindex="0" data-act="loadRecent" data-v="' + s.id + '"><div><b>' + dlabel(s.started_at) + '</b><div class="sub">' + esc((s.parts || []).join('·') || '헬스') + ' · ' + Object.keys(n).length + '종목</div></div><span class="num">불러오기</span></div>'; }).join('') + '</div></div>';
    }
    return h;
  }
  function viewManage() {
    var sp = planSplit(), od = onDays();
    function isOn(k) { return od.some(function (x) { return x.day === k; }); }
    var h = '<button type="button" class="comgo" data-act="tab" data-v="com"><span class="cg-t"><b>커뮤니티 입장하기</b><small>랭킹 · 내 타이틀 · 운동 기록 나누기</small></span><i aria-hidden="true">›</i></button>';
    h += '<div class="card"><div class="mhd"><h2>운동하는 요일</h2><span class="sub">' + (od.length ? '주 ' + od.length + '일' : '골라 주시길 바랍니다') + '</span></div><div class="wkdays">'
      + KEYS.map(function (k) { return '<button type="button" data-act="plday" data-v="' + k[0] + '" aria-pressed="' + isOn(k[0]) + '">' + k[1] + '</button>'; }).join('') + '</div><p class="sub" style="margin-top:8px">고른 요일이 주간 목표가 되고, 운동한 날로 세어집니다. 누르면 바로 저장됩니다.</p></div>';
    h += '<div class="sportwrap"><div class="sportbar" role="tablist" aria-label="종목">' + SPORTS.map(function (x) { return '<button type="button" role="tab" data-act="msport" data-v="' + esc(x[0]) + '" aria-selected="' + (S.msport === x[0]) + '">' + esc(x[1]) + '</button>'; }).join('') + '</div>' + (X('WK_FLOW') ? '<button type="button" class="sportadd" data-act="sportAdd" aria-label="종목 추가"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg><span>추가</span></button>' : '') + '</div>';
    if (X('WK_FLOW')) h += '<div class="sdel"><button type="button" class="btn sm" data-act="sportDel" data-v="' + esc(S.msport) + '"' + (SPORTS.length <= 1 ? ' disabled' : '') + '>「' + esc(SPORT_KO[S.msport]) + '」 종목 삭제</button>' + (SPORTS.length <= 1 ? '<span class="sub">종목은 최소 1개가 남아 있어야 합니다</span>' : '<span class="sub">기록은 지워지지 않습니다</span>') + '</div>';
    if (S.msport !== 'gym') return h + (X('WK_FLOW') ? WK_FLOW.manage(S.msport) : '') + foot();
    if (od.length) {
      h += '<div class="card"><h2>헬스 · 요일별 운동 부위</h2><p class="sub">요일마다 부위와 종목을 정해 두면 그 요일에 바로 시작할 수 있습니다. (선택)</p>';
      od.forEach(function (x) {
        var k = KEYS.filter(function (y) { return y[0] === x.day; })[0], cur = x.parts || [];
        h += '<div class="pl"><b>' + k[1] + '</b><div class="chips q">' + PARTS.filter(function (p) { return p !== '유산소'; }).concat(['유산소']).map(function (p) { return '<button type="button" data-act="plpart" data-d="' + x.day + '" data-v="' + p + '" aria-pressed="' + (cur.indexOf(p) >= 0) + '">' + p + '</button>'; }).join('') + '</div>';
        if (cur.length) {
          var ex = x.ex || [];
          h += '<details class="dt"' + (S.plOpen && S.plOpen[x.day] ? ' open' : '') + '><summary>종목 정하기 <span class="muted">' + (ex.length ? ex.length + '개 선택' : '선택 안 함') + '</span></summary>'
            + cur.map(function (p) {
              var g = allEx().filter(function (e) { return e.part === p; });
              return '<h3 class="gh">' + esc(p) + '</h3><div class="chips q">' + g.map(function (e) { return '<span class="exw"><button type="button" data-act="plex" data-d="' + x.day + '" data-v="' + esc(e.key) + '" aria-pressed="' + ex.some(function (o) { return o.key === e.key; }) + '">' + esc(e.name) + '</button><button type="button" class="exi" data-act="exdemo" data-v="' + esc(e.key) + '" aria-label="' + esc(e.name) + ' 동작 영상 검색(YouTube, 새 탭)">▶</button></span>'; }).join('') + '</div>' + popHtml(p, ex.map(function (o) { return o.key; }), 'plex', x.day);
            }).join('') + '<p class="sub" style="margin-top:8px">고르면 바로 저장됩니다. 그 요일에 「이 루틴으로 바로 시작」을 누르면 이 종목들로 시작합니다. 세트·횟수·무게는 마지막 기록을 따라갑니다.</p></details>';
        }
        h += '</div>';
      });
      h += '</div>';
    }
    h += '<div class="card"><h2>내가 추가한 운동 (' + S.custom.length + ')</h2><p class="sub">기본 목록 ' + CATALOG.length + '개 말고 직접 추가한 운동입니다.</p>';
    h += S.custom.length ? '<div class="list">' + S.custom.map(function (c) { return '<div class="li"><div><b>' + esc(c.name) + '</b><div class="sub">' + esc(c.part) + '</div></div><button class="btn sm dng" data-act="customDel" data-v="' + c.id + '">삭제</button></div>'; }).join('') + '</div>' : '<p class="sub">아직 없습니다.</p>';
    h += '<button class="btn" data-act="customAdd" style="margin-top:10px">+ 운동 직접 추가</button></div>';
    h += '<div class="card"><h2>기본 운동 목록 보기</h2>' + PARTS.map(function (p) { var g = CATALOG.filter(function (e) { return e.part === p; }); return '<details class="dt"><summary>' + p + ' <span class="muted">' + g.length + '개</span></summary><p class="sub" style="margin-top:6px">' + g.map(function (e) { return esc(e.name); }).join(' · ') + '</p></details>'; }).join('') + '</div>';
    return h + foot();
  }

  /* ---------- 보고서 ---------- */
  function viewRep() {
    var m = S.month, rs = S.rsport, ss = done().filter(function (s) { return ym(new Date(s.started_at)) === m && (rs === 'all' || s.sport === rs); });
    var ids = {}; ss.forEach(function (s) { ids[s.id] = 1; });
    var gymOn = rs === 'all' || rs === 'gym', sets = gymOn ? S.sets.filter(function (x) { return ids[x.session_id]; }) : [], sec = ss.reduce(function (a, s) { return a + (s.duration_sec || 0); }, 0), v = sets.reduce(function (a, x) { return a + volOf(x); }, 0);
    var used = {}; done().forEach(function (s) { used[s.sport] = 1; });
    var h = '<div class="month"><button class="iconb" data-act="mon" data-d="-1" aria-label="이전 달">‹</button><div class="m">' + mLabel(m) + '</div><button class="iconb" data-act="mon" data-d="1" aria-label="다음 달"' + (m >= ym(new Date()) ? ' disabled' : '') + '>›</button></div>';
    h += '<div class="chips" style="margin-bottom:10px"><button type="button" data-act="rsport" data-v="all" aria-pressed="' + (rs === 'all') + '">전체</button>' + SPORTS.filter(function (x) { return used[x[0]] || x[0] === rs || x[0] === 'gym'; }).map(function (x) { return '<button type="button" data-act="rsport" data-v="' + x[0] + '" aria-pressed="' + (rs === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>';
    var kp = '<div class="kpi"><div class="l">운동 횟수</div><div class="v num">' + ss.length + '회</div></div><div class="kpi"><div class="l">운동 시간</div><div class="v num">' + mins(sec) + '</div></div>';
    if (gymOn && sets.length) kp += '<div class="kpi"><div class="l">세트</div><div class="v num">' + sets.length + '</div></div><div class="kpi"><div class="l">총 볼륨</div><div class="v num">' + vol(v) + '</div></div>';
    if (X('WK_BODY')) kp += WK_BODY.repKpi(ss);
    h += '<div class="kpis">' + kp + '</div>';
    var byP = {}; sets.forEach(function (x) { byP[x.part] = (byP[x.part] || 0) + volOf(x); });
    var pk = Object.keys(byP).sort(function (a, b) { return byP[b] - byP[a]; }), mx = pk.length ? byP[pk[0]] || 1 : 1;
    if (pk.length) h += '<div class="card"><h2>부위별 볼륨</h2>' + pk.map(function (p) { return '<div class="bar"><span class="n">' + esc(p) + '</span><span class="t"><i style="width:' + Math.round(byP[p] / mx * 100) + '%"></i></span><span class="num">' + vol(byP[p]) + '</span></div>'; }).join('') + '</div>';
    var best = {}; sets.forEach(function (x) { if (!best[x.exercise_key] || x.weight_kg > best[x.exercise_key].w) best[x.exercise_key] = { n: x.exercise_name, w: x.weight_kg, r: x.reps, u: uLbl(x.exercise_key) }; });
    var bk = Object.keys(best).filter(function (k) { return best[k].w > 0; }).sort(function (a, b) { return best[b].w - best[a].w; }).slice(0, 8);
    if (bk.length) h += '<div class="card"><h2>종목별 최고 무게</h2><div class="list">' + bk.map(function (k) { return '<div class="li"><b>' + esc(best[k].n) + '</b><span class="num">' + kg(best[k].w) + ' × ' + (best[k].u === '초' ? secL(best[k].r) : best[k].r + best[k].u) + '</span></div>'; }).join('') + '</div></div>';
    if (X('WK_FLOW')) h += WK_FLOW.report(m, rs, ss);
    h += '<div class="card"><h2>운동 기록</h2>' + (ss.length ? '<div class="list">' + ss.map(sessRow).join('') + '</div>' : '<p class="sub">이 달에는 기록이 없습니다.</p>') + '</div>';
    return h + foot();
  }
  /* 운동 기록 수정: 세트별 횟수(또는 초)·무게, 세트 빼기, 제목·메모 */
  function editSess(id) {
    var s = S.sessions.filter(function (x) { return x.id === id; })[0]; if (!s) return;
    var st = setsOf(id).slice().sort(function (a, b) { return String(a.done_at).localeCompare(String(b.done_at)); });
    var h = '<h2>' + dlabel(s.started_at) + ' 기록 수정</h2><p class="sub">고친 내용은 「저장」을 누르면 반영됩니다. 「빼기」를 켠 세트는 저장할 때 지워집니다.</p>';
    if (st.length) h += '<div style="max-height:46vh;overflow:auto;margin:8px 0">' + st.map(function (x) {
      var sec = unitOf(x.exercise_key) === 'sec';
      return '<div class="li" style="display:block"><b>' + esc(x.exercise_name) + '</b> <span class="sub">' + x.set_no + '세트</span><div class="row" style="margin-top:6px;gap:8px;align-items:center">'
        + (sec ? '<input class="in" style="width:56px" inputmode="numeric" data-f="m-' + x.id + '" value="' + Math.floor(x.reps / 60) + '" aria-label="' + esc(x.exercise_name) + ' ' + x.set_no + '세트 분"><label class="sub">분</label><input class="in" style="width:56px" inputmode="numeric" data-f="r-' + x.id + '" value="' + (x.reps % 60) + '" aria-label="' + esc(x.exercise_name) + ' ' + x.set_no + '세트 초"><label class="sub">초</label>'
          : '<label class="sub">횟수</label><input class="in" style="width:72px" inputmode="numeric" data-f="r-' + x.id + '" value="' + x.reps + '" aria-label="' + esc(x.exercise_name) + ' ' + x.set_no + '세트 횟수">')
        + '<label class="sub">kg</label><input class="in" style="width:80px" inputmode="decimal" data-f="w-' + x.id + '" value="' + x.weight_kg + '" aria-label="' + esc(x.exercise_name) + ' ' + x.set_no + '세트 무게">'
        + '<select class="sel" data-f="d-' + x.id + '" aria-label="' + esc(x.exercise_name) + ' ' + x.set_no + '세트 빼기"><option value="">그대로</option><option value="1">빼기</option></select></div></div>';
    }).join('') + '</div>';
    h += '<details class="dt"><summary>종목 추가 <span class="muted">빠뜨린 운동을 이 기록에 더합니다</span></summary><div class="fld" style="margin-top:8px"><label>종목</label><select class="sel" data-f="addKey"><option value="">고르지 않음</option>'
      + PARTS.map(function (pt) { var g = allEx().filter(function (e) { return e.part === pt; }); return g.length ? '<optgroup label="' + esc(pt) + '">' + g.map(function (e) { return '<option value="' + esc(e.key) + '">' + esc(e.name) + '</option>'; }).join('') + '</optgroup>' : ''; }).join('')
      + '</select></div><div class="fld"><label>기록 방식</label><select class="sel" data-f="addUnit"><option value="rep">횟수</option><option value="sec">시간 (분·초)</option></select></div>'
      + '<div class="row" style="gap:8px;align-items:center;flex-wrap:wrap"><label class="sub">세트</label><input class="in" style="width:56px" inputmode="numeric" data-f="addSets" value="3"><label class="sub">횟수</label><input class="in" style="width:64px" inputmode="numeric" data-f="addReps" value="10"><label class="sub">또는 시간</label><input class="in" style="width:56px" inputmode="numeric" data-f="addMin" value="0"><label class="sub">분</label><input class="in" style="width:56px" inputmode="numeric" data-f="addSec" value="30"><label class="sub">초</label><label class="sub">무게</label><input class="in" style="width:72px" inputmode="decimal" data-f="addW" value="0"><label class="sub">kg</label></div><p class="sub" style="margin-top:6px">「횟수」로 했으면 횟수 칸, 「시간」으로 했으면 분·초 칸이 쓰입니다. 세트마다 같은 값으로 더해집니다. 시간은 최대 16분 40초까지 기록할 수 있습니다.</p></details>'
      + '<div class="fld"><label>제목 (선택)</label><input class="in" data-f="title" maxlength="40" value="' + esc(s.title || '') + '"></div>'
      + '<div class="fld"><label>메모 (선택)</label><textarea class="in" data-f="note" rows="2" maxlength="500">' + esc(s.note || '') + '</textarea></div>'
      + '<div class="row"><button class="btn" data-m="cancel">취소</button><button class="btn pri" data-m="ok">저장</button></div>';
    sheet(h, function (z) {
      for (var i = 0; i < st.length; i++) {
        var sx = unitOf(st[i].exercise_key) === 'sec', r = sx ? (+z['m-' + st[i].id] || 0) * 60 + (+z['r-' + st[i].id] || 0) : z['r-' + st[i].id], w = String(z['w-' + st[i].id]).replace(',', '.');
        if (sx && (z['m-' + st[i].id] === '' || z['r-' + st[i].id] === '' || isNaN(+z['m-' + st[i].id]) || isNaN(+z['r-' + st[i].id]))) { toast('시간은 분과 초를 숫자로 적어 주시길 바랍니다', true); return false; }
        if (r === '' || isNaN(+r) || +r < 0 || +r > 1000) { toast(sx ? '시간은 16분 40초(1000초)까지 적을 수 있습니다' : '횟수는 0~1000 사이로 적어 주시길 바랍니다', true); return false; }
        if (w === '' || isNaN(+w) || +w < 0 || +w > 1000) { toast('무게는 0~1000 사이로 적어 주시길 바랍니다', true); return false; }
      }
      if (z.addKey) {
        var au = z.addUnit === 'sec', an = +z.addSets, av = au ? (+z.addMin || 0) * 60 + (+z.addSec || 0) : +z.addReps, aw = +String(z.addW).replace(',', '.');
        if (!(an >= 1 && an <= 20)) { toast('추가할 세트 수는 1~20 사이로 적어 주시길 바랍니다', true); return false; }
        if (isNaN(av) || av < (au ? 1 : 0) || av > 1000) { toast(au ? '시간은 1초~16분 40초 사이로 적어 주시길 바랍니다' : '횟수는 0~1000 사이로 적어 주시길 바랍니다', true); return false; }
        if (isNaN(aw) || aw < 0 || aw > 1000) { toast('무게는 0~1000 사이로 적어 주시길 바랍니다', true); return false; }
      }
      return true;
    }).then(function (z) {
      if (!z || z._m !== 'ok') return;
      var jobs = [], rm = [], added = [];
      st.forEach(function (x) {
        if (z['d-' + x.id] === '1') { rm.push(x.id); jobs.push(S.sb.from('wk_sets').delete().eq('id', x.id)); return; }
        var nr = Math.round(unitOf(x.exercise_key) === 'sec' ? (+z['m-' + x.id] || 0) * 60 + (+z['r-' + x.id] || 0) : +z['r-' + x.id]), nw = Math.round(+String(z['w-' + x.id]).replace(',', '.') * 10) / 10;
        if (nr !== x.reps || nw !== +x.weight_kg) jobs.push(S.sb.from('wk_sets').update({ reps: nr, weight_kg: nw }).eq('id', x.id).then(function (r) { if (!r.error) { x.reps = nr; x.weight_kg = nw; } return r; }));
      });
      var nt = (z.title || '').trim().slice(0, 40), nn = (z.note || '').trim().slice(0, 500);
      if (nt !== (s.title || '') || nn !== (s.note || '')) jobs.push(S.sb.from('wk_sessions').update({ title: nt || null, note: nn || null }).eq('id', id).then(function (r) { if (!r.error) { s.title = nt || null; s.note = nn || null; } return r; }));
      if (z.addKey) {
        var ae = exByKey(z.addKey), au2 = z.addUnit === 'sec';
        if (ae) {
          var base = st.filter(function (x) { return x.exercise_key === ae.key; }).reduce(function (a, x) { return Math.max(a, x.set_no); }, 0), t0 = new Date(s.ended_at || s.started_at).getTime(), rows = [];
          var av2 = au2 ? Math.round((+z.addMin || 0) * 60 + (+z.addSec || 0)) : Math.round(+z.addReps), aw2 = Math.round(+String(z.addW).replace(',', '.') * 10) / 10;
          for (var q = 1; q <= Math.min(20, Math.round(+z.addSets)) && base + q <= 50; q++) rows.push({ session_id: id, exercise_key: ae.key, exercise_name: ae.name, part: ae.part, set_no: base + q, reps: av2, weight_kg: aw2, done_at: new Date(t0 + q).toISOString() });
          setUnit(ae.key, au2 ? 'sec' : 'rep');
          if (rows.length) jobs.push(S.sb.from('wk_sets').insert(rows).select().then(function (r) { if (!r.error && r.data) r.data.forEach(function (d) { S.sets.push(d); }); return r; }));
        }
      }
      if (!jobs.length) return toast('바뀐 내용이 없습니다');
      Promise.all(jobs).then(function (rs) {
        var er = rs.filter(function (r) { return r && r.error; })[0];
        if (rm.length) S.sets = S.sets.filter(function (x) { return rm.indexOf(x.id) < 0; });
        if (er) toast('일부를 저장하지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주시길 바랍니다', true); else toast('저장했습니다');
        render();
      }).catch(function () { toast('저장하지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주시길 바랍니다', true); });
    });
  }
  function showSess(id) {
    var s = S.sessions.filter(function (x) { return x.id === id; })[0]; if (!s) return;
    var st = setsOf(id), by = {}, order = []; st.forEach(function (x) { if (!by[x.exercise_key]) { by[x.exercise_key] = []; order.push(x.exercise_key); } by[x.exercise_key].push(x); });
    var h = '<h2>' + dlabel(s.started_at) + '</h2><p>' + esc((s.parts || []).join('·') || SPORT_KO[s.sport]) + (s.duration_sec ? ' · ' + mins(s.duration_sec) : '') + (s.title ? ' · ' + esc(s.title) : '') + '</p>';
    h += order.map(function (k) { return '<div class="li"><div><b>' + esc(by[k][0].exercise_name) + '</b><div class="sub">' + by[k].map(function (x) { return x.set_no + '세트 ' + kg(x.weight_kg) + '×' + (unitOf(x.exercise_key) === 'sec' ? secL(x.reps) : x.reps); }).join(' · ') + '</div></div></div>'; }).join('');
    if (X('WK_BODY')) h += WK_BODY.sessLine(s, st);
    if (X('WK_FLOW')) h += WK_FLOW.sessLine(s);
    if (s.note) h += '<p style="margin-top:10px">' + esc(s.note) + '</p>';
    if (S.com.cm && S.com.cm.enabled && s.ended_at) h += '<p class="sub" style="margin-top:8px">커뮤니티: <b>' + (s.is_public ? '공개 중' : '비공개') + '</b></p><button class="btn sm" data-m="pub">' + (s.is_public ? '비공개로 바꾸기' : '커뮤니티에 공개하기') + '</button>';
    if (s.ended_at && X('WK_SNAP')) h += '<button class="btn" data-m="snap" data-ds-new="2026-11-14" style="width:100%;margin-top:10px">기록 사진 만들기</button>';
    h += '<div class="row"><button class="btn dng" data-m="del">이 기록 삭제</button><button class="btn" data-m="edit">수정</button><button class="btn pri" data-m="cancel">닫기</button></div>';
    sheet(h).then(function (v) {
      if (v && v._m === 'edit') return editSess(id);
      if (v && v._m === 'snap') return WK_SNAP.open(id);
      if (v && v._m === 'pub') return S.sb.rpc('wk_set_public', { p_session: id, p_public: !s.is_public }).then(function (r) { if (r.error) return toast(comErr(r.error), true); s.is_public = !s.is_public; toast(s.is_public ? '커뮤니티에 공개했습니다' : '비공개로 바꿨습니다'); render(); });
      if (!v || v._m !== 'del') return;
      delSess(id);
    });
  }

  /* ---------- 커뮤니티 (2단계) ----------
     · 켠 사람만 보고, 켠 사람의 "공개"한 운동만 보입니다. 이메일·실명은 어디에도 보이지 않고 닉네임만 보입니다.
     · 조언은 관리팀이 인증한 전문가만 남길 수 있습니다. */
  /* 타이틀: [이름, 색, 얻는 조건, 묶음, 진행도 계산용 [통계 이름, 목표값]] — 얻는 판정은 서버(wk_titles_sync, SQL 1112)가 합니다. */
  var TITLES = {
    first_rank: ['오늘은 내가 1등', '#FFD76A', '오늘 공개 운동 시간 1등 (참여자 2명 이상, 10분 이상)', '오늘의 순위'],
    vol_rank: ['오늘의 헤라클레스', '#FF8A65', '오늘 공개 운동 볼륨 1등 (1,000kg 이상)', '오늘의 순위'],
    ses1: ['첫 발걸음', '#B9E4C9', '첫 운동 완료', '횟수', ['sessions', 1]], ses10: ['몸풀기 끝', '#A5D6A7', '운동 10회', '횟수', ['sessions', 10]],
    ses30: ['단골 손님', '#8FD3A6', '운동 30회', '횟수', ['sessions', 30]], ses50: ['쉰 번의 약속', '#80CBC4', '운동 50회', '횟수', ['sessions', 50]],
    ses100: ['백전노장', '#F48FB1', '운동 100회', '횟수', ['sessions', 100]], ses200: ['이백 번의 땀', '#F06292', '운동 200회', '횟수', ['sessions', 200]],
    ses365: ['삼백예순다섯 번', '#E57FB8', '운동 365회', '횟수', ['sessions', 365]], ses500: ['오백 번의 수련', '#D46BD0', '운동 500회', '횟수', ['sessions', 500]],
    streak3: ['작심삼일 돌파', '#7FD1B9', '3일 연속 운동', '연속', ['streak', 3]], streak7: ['일주일 개근', '#6FB7FF', '7일 연속 운동', '연속', ['streak', 7]],
    streak14: ['2주 개근', '#7C9CFF', '14일 연속 운동', '연속', ['streak', 14]], streak30: ['한 달 개근', '#C3A1FF', '30일 연속 운동', '연속', ['streak', 30]],
    streak60: ['습관이 된 사람', '#B388FF', '60일 연속 운동', '연속', ['streak', 60]], streak100: ['백일 정진', '#FFD54F', '100일 연속 운동', '연속', ['streak', 100]],
    week4: ['꾸준함의 정석', '#81D4FA', '주 3회 이상을 4주 연속', '연속', ['week_run', 4]], week12: ['분기 개근', '#4FC3F7', '주 3회 이상을 12주 연속', '연속', ['week_run', 12]],
    vol1t: ['1톤 트럭', '#FFE0B2', '누적 볼륨 1,000kg', '볼륨', ['volume', 1000]], vol10t: ['10톤 덤프', '#FFB74D', '누적 볼륨 10,000kg', '볼륨', ['volume', 10000]],
    vol50t: ['코끼리 열 마리', '#FFA040', '누적 볼륨 50,000kg', '볼륨', ['volume', 50000]], vol100t: ['100톤 클럽', '#FF7043', '누적 볼륨 100,000kg', '볼륨', ['volume', 100000]],
    vol500t: ['기관차', '#F4511E', '누적 볼륨 500,000kg', '볼륨', ['volume', 500000]], vol1000t: ['천 톤 장인', '#FFD700', '누적 볼륨 1,000,000kg', '볼륨', ['volume', 1000000]],
    day5t: ['하루 5톤', '#FFAB91', '한 번의 운동에서 볼륨 5,000kg', '볼륨', ['day_volume', 5000]], day10t: ['하루 10톤', '#FF8A65', '한 번의 운동에서 볼륨 10,000kg', '볼륨', ['day_volume', 10000]],
    heavy100: ['세 자릿수 클럽', '#E0E0E0', '100kg 이상으로 1회 이상', '무게', ['heaviest', 100]], heavy150: ['150 클럽', '#CFD8DC', '150kg 이상으로 1회 이상', '무게', ['heaviest', 150]],
    heavy200: ['200 클럽', '#FFD700', '200kg 이상으로 1회 이상', '무게', ['heaviest', 200]],
    sets1000: ['천 세트', '#A5D6F7', '누적 1,000세트', '무게', ['sets', 1000]], sets5000: ['오천 세트', '#7FB8F0', '누적 5,000세트', '무게', ['sets', 5000]],
    reps10k: ['만 번의 반복', '#B2DFDB', '누적 10,000회 반복', '무게', ['reps', 10000]], reps100k: ['십만 번의 반복', '#80CBC4', '누적 100,000회 반복', '무게', ['reps', 100000]],
    hrs10: ['열 시간의 땀', '#F8BBD0', '누적 운동 10시간', '시간', ['hours', 10]], hrs50: ['쉰 시간 수련', '#F48FB1', '누적 운동 50시간', '시간', ['hours', 50]],
    hrs100: ['백 시간 장인', '#EC6FA0', '누적 운동 100시간', '시간', ['hours', 100]], hrs500: ['오백 시간의 내공', '#FFD54F', '누적 운동 500시간', '시간', ['hours', 500]],
    long90: ['90분 풀타임', '#CE93D8', '한 번에 90분 이상 운동', '시간', ['longest_min', 90]], long120: ['두 시간 완주', '#BA68C8', '한 번에 2시간 이상 운동', '시간', ['longest_min', 120]],
    early5: ['새벽을 여는 사람', '#FFF59D', '새벽 4~7시에 시작한 운동 5회', '때', ['early', 5]], early30: ['미라클 모닝', '#FFEE58', '새벽 4~7시에 시작한 운동 30회', '때', ['early', 30]],
    night5: ['올빼미', '#9FA8DA', '밤 10시~새벽 3시에 시작한 운동 5회', '때', ['night', 5]], night30: ['심야 체육관', '#7986CB', '밤 10시~새벽 3시에 시작한 운동 30회', '때', ['night', 30]],
    wkend10: ['주말 전사', '#FFCC80', '주말 운동 10회', '때', ['weekend', 10]], wkend50: ['주말의 지배자', '#FFB74D', '주말 운동 50회', '때', ['weekend', 50]],
    comeback: ['다시 돌아온 사람', '#A5D6A7', '2주 넘게 쉬었다가 다시 운동', '때'],
    half_year: ['반년 동행', '#90CAF9', '첫 운동 뒤 6개월, 최근 30일 안에도 운동', '때', ['days', 180]], one_year: ['1주년', '#FFD700', '첫 운동 뒤 1년, 최근 30일 안에도 운동', '때', ['days', 365]],
    parts5: ['골고루 단련', '#C5E1A5', '서로 다른 부위 5곳 운동', '다양함', ['parts', 5]], parts7: ['빈틈없는 몸', '#AED581', '서로 다른 부위 7곳 운동', '다양함', ['parts', 7]],
    sports3: ['다재다능', '#80DEEA', '서로 다른 종목 3가지', '다양함', ['sports', 3]], sports5: ['만능 스포츠인', '#4DD0E1', '서로 다른 종목 5가지', '다양함', ['sports', 5]],
    pub10: ['함께 달리는 사람', '#FFAB91', '공개한 운동 10회', '다양함', ['public', 10]], pub50: ['커뮤니티의 얼굴', '#FF8A65', '공개한 운동 50회', '다양함', ['public', 50]] };
  /* 「성장」 타이틀(SQL 1117): 기록이 좋아지거나 운동이 잦아지면 받습니다. 서버가 준비되기 전에는 화면에 보이지 않습니다(stats.growth) */
  Object.assign(TITLES, {
    up3: ['상승세', '#FFB3A1', '헬스 볼륨이 3번 연속 지난번보다 늘어남', '성장', ['up_run', 3]], up5: ['멈추지 않는 상승', '#FF8F7A', '헬스 볼륨이 5번 연속 지난번보다 늘어남', '성장', ['up_run', 5]],
    pr5: ['기록 경신', '#FFE082', '종목 최고 무게를 5번 새로 씀', '성장', ['prs', 5]], pr20: ['기록 제조기', '#FFD54F', '종목 최고 무게를 20번 새로 씀', '성장', ['prs', 20]], pr50: ['한계를 미는 사람', '#FFC107', '종목 최고 무게를 50번 새로 씀', '성장', ['prs', 50]],
    more5: ['한 걸음 더', '#B2EBF2', '내가 만든 기록 방식에서 지난번보다 값이 늘어난 운동 5회 (모든 종목)', '성장', ['more', 5]], more20: ['어제의 나를 넘어', '#80DEEA', '내가 만든 기록 방식에서 지난번보다 값이 늘어난 운동 20회 (모든 종목)', '성장', ['more', 20]],
    mon12: ['한 달 열두 번', '#C5E1A5', '최근 4주 동안 운동 12회', '성장', ['month', 12]], mon20: ['한 달 스무 번', '#AED581', '최근 4주 동안 운동 20회', '성장', ['month', 20]],
    freq_up: ['발동 걸린 사람', '#F8BBD0', '최근 4주 운동이 8회 이상이고 그 앞 4주보다 많음', '성장']
  });
  var TITLE_GROUPS = ['오늘의 순위', '성장', '횟수', '연속', '볼륨', '무게', '시간', '때', '다양함'];
  /* 닉네임의 「나의 색」: 화면에 나온 닉네임들을 모아 한 번에 색을 물어보고(wk_colors), 받은 색을 그 자리에서 입힙니다.
     서버 규칙(SQL 1111)이 없으면 조용히 지나가고 닉네임은 기본 색으로 보입니다. */
  var NC = { map: {}, asked: {}, q: [], t: 0, off: false, mine: null };
  function ncPaint() {
    if (!(window.DS_ME && DS_ME.PALETTE)) return;
    try { DS_ME.nameAttr && DS_ME.nameAttr('violet'); } catch (e) {}   /* 색 규칙(.ds-oc)을 화면에 한 번 심어 둡니다 */
    var els = document.querySelectorAll('.wknk[data-nk]');
    for (var i = 0; i < els.length; i++) {
      var k = NC.map[els[i].getAttribute('data-nk')], p = null;
      if (k) for (var j = 0; j < DS_ME.PALETTE.length; j++) if (DS_ME.PALETTE[j][0] === k) p = DS_ME.PALETTE[j];
      if (p) { els[i].classList.add('ds-oc'); els[i].style.setProperty('--oc-d', p[2]); els[i].style.setProperty('--oc-l', p[3]); }
    }
  }
  function ncFlush() {
    NC.t = 0; var q = NC.q.splice(0, 200); if (!q.length || NC.off || !S.sb) { ncPaint(); return; }
    if (NC.mine === null && S.com && S.com.cm && S.com.cm.enabled) { NC.mine = ''; try { NC.mine = localStorage.getItem('ds-me-color') || ''; } catch (e) {} Promise.resolve(S.sb.rpc('wk_color_set', { p_color: NC.mine || null })).then(function () {}, function () {}); }
    Promise.resolve(S.sb.rpc('wk_colors', { p_nicks: q })).then(function (r) {
      if (!r || r.error) { NC.off = true; return; }
      var d = r.data || {}; Object.keys(d).forEach(function (k) { NC.map[k] = d[k]; }); ncPaint();
    }, function () { NC.off = true; });
  }
  function nm(nick, ttl) {
    var t = ttl && TITLES[ttl], n = nick || '';
    if (n && !NC.asked[n]) { NC.asked[n] = 1; NC.q.push(n); }
    if (!NC.t) NC.t = setTimeout(ncFlush, 120);
    return (t ? '<span class="ttl" style="color:' + t[1] + '">[' + esc(t[0]) + ']</span> ' : '') + '<span class="wknk" data-nk="' + esc(n) + '">' + esc(n) + '</span>';
  }
  function titleSync(quiet) {
    if (!(S.com.cm && S.com.cm.enabled)) return Promise.resolve();
    return S.sb.rpc('wk_titles_sync').then(function (r) {
      if (r.error) return; S.com.tt = r.data;
      var nw = (r.data.new || []).filter(function (k) { return TITLES[k]; });
      if (nw.length && !quiet) toast('새 타이틀을 얻었습니다 — ' + nw.map(function (k) { return TITLES[k][0]; }).join(', '));
      if (nw.length && S.tab === 'com') render();
    }).catch(function () {});
  }
  function rankLoad() {
    return S.sb.rpc('wk_rank_today', { p_metric: S.com.metric }).then(function (r) { if (r.error) throw r.error; var same = JSON.stringify(r.data) === JSON.stringify(S.com.rank); S.com.rank = r.data; return same; });
  }
  function pubBox() {
    var c = S.com.cm; if (!c || !c.enabled) return '<p class="sub" style="margin:10px 0 0">「관리 → 커뮤니티」에서 켜면 이번 운동을 다른 이용자에게 공개할 수 있습니다.</p>';
    return '<label class="chk"><input type="checkbox" id="pub-next"' + (S.pubNext ? ' checked' : '') + '><span>이번 운동을 커뮤니티에 공개 <em>진행 중인 기록도 닉네임과 함께 다른 이용자에게 보입니다</em></span></label>';
  }
  function readPub() { var c = $('pub-next'); if (c) S.pubNext = c.checked; }
  function comErr(e) {
    var m = String(e && (e.message || e) || '');
    var map = { COMMUNITY_OFF: '커뮤니티가 꺼져 있습니다', NICK_REQUIRED: '닉네임을 적어 주시길 바랍니다', NICK_INVALID: '닉네임은 띄어쓰기 없이 한글·영문·숫자·_ 2~12자로 정해 주시길 바랍니다', NICK_BAD: '욕설이나 부적절한 표현은 닉네임으로 쓸 수 없습니다', NICK_RESERVED: 'DATASMITH·관리·운영처럼 공식 계정으로 오해할 수 있는 표현은 쓸 수 없습니다', NICK_TAKEN: '이미 쓰고 있는 닉네임입니다', NOT_EXPERT: '인증된 전문가만 조언을 남길 수 있습니다', NOT_FOUND: '공개가 끝났거나 찾을 수 없는 기록입니다', ALREADY_PENDING: '이미 심사 중인 신청이 있습니다', ALREADY_EXPERT: '이미 인증된 전문가입니다', FIELD_REQUIRED: '분야와 소개를 적어 주시길 바랍니다', PROOF_REQUIRED: '증빙 파일을 올려 주시길 바랍니다', RATE_LIMIT: '잠시 후 다시 시도해 주시길 바랍니다', BODY_REQUIRED: '내용을 적어 주시길 바랍니다', TITLE_NOT_OWNED: '아직 얻지 못한 타이틀입니다' };
    var k = Object.keys(map).filter(function (x) { return m.indexOf(x) >= 0; })[0];
    var r = m.match(/RETRY_AFTER:(\d{4}-\d{2}-\d{2})/); if (r) return r[1] + ' 이후에 다시 신청할 수 있습니다';
    return k ? map[k] : m;
  }
  function comLoad(quiet) {
    var sb = S.sb, c = S.com;
    if (!c.cm || !c.cm.enabled) return Promise.resolve();
    return Promise.all([sb.rpc('wk_feed', { p_limit: 40 }), sb.rpc('wk_expert_status')]).then(function (r) {
      if (r[0].error) throw r[0].error;
      var nf = r[0].data || [], same = JSON.stringify(nf) === JSON.stringify(c.feed);
      c.feed = nf; if (!r[1].error) c.ex = r[1].data;
      return same;
    });
  }
  function enterCom() { S.tab = 'com'; S.pick = false; render(); titleSync(false); comLoad().then(function (same) { if (S.tab === 'com' && same !== true) render(); }).catch(function (e) { toast('불러오지 못했습니다 — ' + comErr(e), true); }); }
  function pollCom() {
    if (S.tab !== 'com' || (S.com.sub !== 'feed' && S.com.sub !== 'rank') || document.hidden || S.draft || S.last || document.querySelector('.ov') || !(S.com.cm && S.com.cm.enabled)) return;
    if (S.com.sub === 'rank') { rankLoad().then(function (same) { if (same !== true && S.tab === 'com' && !document.querySelector('.ov')) { var y = window.scrollY; render(); window.scrollTo(0, y); } }).catch(function () {}); return; }
    comLoad(true).then(function (same) { if (same !== true && S.tab === 'com' && !document.querySelector('.ov')) { var y = window.scrollY; render(); window.scrollTo(0, y); } }).catch(function () {});
  }
  function viewCom() {
    var c = S.com, cm = c.cm;
    if (c.miss) return '<div class="card"><h2>커뮤니티를 준비하고 있습니다</h2><p class="sub">아직 준비 중입니다. 준비되면 바로 쓸 수 있습니다. 문의: ' + MAIL + '</p></div>' + foot();
    if (!cm || !cm.enabled) {
      return '<div class="card"><h2>커뮤니티</h2><p class="sub">다른 이용자의 운동을 보고, 내 운동을 공개하고 응원(좋습니다)도 받을 수 있습니다. 기본은 <b>꺼짐</b>이고, 켜지 않으면 내 기록은 어디에도 공개되지 않습니다.</p>'
        + '<div class="warn"><b>켜기 전에 확인해 주시길 바랍니다</b><ul><li>내가 「공개」로 정한 운동의 <b>부위·종목·무게·횟수·시간</b>이 닉네임과 함께 다른 이용자에게 보입니다. <b>진행 중인 기록도 실시간으로</b> 보입니다.</li><li>이메일·실명은 안 보이고 닉네임만 보입니다. 닉네임에 개인정보는 쓰지 마시길 바랍니다.</li><li>공개는 운동마다 직접 고릅니다. 언제든 끌 수 있고, 끄면 모든 기록이 바로 비공개로 바뀝니다.</li><li>조언은 관리팀이 인증한 전문가만 남길 수 있고, 부적절한 글은 신고할 수 있습니다.</li><li>켜면 <a href="/policies/community.html" target="_blank" rel="noopener">커뮤니티 이용 정책</a>(금지 내용·신고·조치 기준)을 따라야 합니다.</li></ul></div>'
        + '<div class="fld"><label for="cm-nick">닉네임 (한글·영문·숫자·_ 2~12자)</label><input class="in" id="cm-nick" maxlength="12" value="' + esc(cm && cm.nickname || '') + '" autocomplete="off"></div>'
        + '<div id="cm-consent"></div>'
        + '<button class="btn pri" data-act="comOn" style="width:100%;margin-top:12px" disabled>커뮤니티 켜기</button></div>' + foot();
    }
    var h = '<div class="card"><div class="li" style="border:0;padding:0"><div><b>' + nm(cm.nickname, cm.title_key) + '</b>' + (c.ex && c.ex.expert ? ' <span class="badge">' + esc(c.ex.field) + ' 전문가</span>' : '') + '<div class="sub">커뮤니티 켜짐 · 공개한 운동만 보입니다</div></div><div class="row" style="margin:0"><button class="btn sm" data-act="comNick">닉네임 변경</button><button class="btn sm dng" data-act="comOff">끄기</button></div></div></div>';
    h += '<div class="seg2" role="group" aria-label="커뮤니티 메뉴" style="margin-bottom:12px"><button type="button" data-act="comSub" data-v="feed" aria-pressed="' + (c.sub === 'feed') + '">피드</button><button type="button" data-act="comSub" data-v="rank" aria-pressed="' + (c.sub === 'rank') + '">랭킹</button><button type="button" data-act="comSub" data-v="flows" aria-pressed="' + (c.sub === 'flows') + '">기록 방식</button><button type="button" data-act="comSub" data-v="expert" aria-pressed="' + (c.sub === 'expert') + '">전문가 인증</button></div>';
    h += c.sub === 'expert' ? viewExpert() : c.sub === 'rank' ? viewRank() : c.sub === 'flows' && X('WK_FLOW') ? WK_FLOW.com() : viewFeed();
    return h + foot();
  }
  function viewFeed() {
    var f = S.com.feed;
    if (!f) return '<div class="skel">불러오는 중…</div>';
    if (!f.length) return '<div class="card"><h2>아직 공개된 운동이 없습니다</h2><p class="sub">운동을 시작할 때 「커뮤니티에 공개」를 체크하면 여기에 보입니다. 이 화면은 자동으로 새로고침됩니다.</p></div>';
    return '<p class="sub" style="margin:0 0 8px">자동으로 새로고침됩니다 · 진행 중 ' + f.filter(function (x) { return x.live; }).length + '명</p><div class="list">' + f.map(function (x) {
      var what = (x.parts && x.parts.length ? x.parts.join('·') : SPORT_KO[x.sport] || '운동') + (x.title ? ' · ' + x.title : '');
      var meta = x.live ? '지금 운동 중 · ' + dlabelT(x.started_at) : dlabel(x.ended_at) + (x.duration_sec ? ' · ' + mins(x.duration_sec) : '');
      return '<div class="fi"><div class="li tap" tabindex="0" data-act="fdet" data-v="' + x.id + '"><div><b>' + nm(x.nick, x.ttl) + '</b>' + (x.expert ? ' <span class="badge">' + esc(x.expert) + '</span>' : '') + (x.live ? ' <span class="badge live">진행 중</span>' : '') + '<div class="sub">' + esc(what) + '</div><div class="sub">' + esc(meta) + (+x.sets_n ? ' · ' + x.sets_n + '세트' : '') + (x.sport === 'gym' && +x.volume ? ' · ' + vol(+x.volume) : '') + (+x.advice_n ? ' · 조언 ' + x.advice_n : '') + '</div></div></div>'
        + '<button class="lk" data-act="flike" data-v="' + x.id + '" aria-pressed="' + !!x.liked + '" aria-label="좋습니다">' + (x.liked ? '<svg class="ds-i on" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.8a4.3 4.3 0 0 1 7.5 2.7c0 5.4-7.5 10-7.5 10z"/></svg>' : '<svg class="ds-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.8a4.3 4.3 0 0 1 7.5 2.7c0 5.4-7.5 10-7.5 10z"/></svg>') + ' <span class="num">' + x.likes + '</span></button></div>';
    }).join('') + '</div>';
  }
  function dlabelT(d) { d = new Date(d); return pad(d.getHours()) + ':' + pad(d.getMinutes()) + ' 시작'; }
  function fmtV(m, v) { return m === 'volume' ? vol(+v) : mins(+v); }
  function viewRank() {
    var c = S.com, R = c.rank, tt = c.tt, m = c.metric;
    var h = '<div class="seg2" role="group" aria-label="랭킹 기준" style="margin-bottom:10px"><button type="button" data-act="rankM" data-v="time" aria-pressed="' + (m === 'time') + '">오늘 운동 시간</button><button type="button" data-act="rankM" data-v="volume" aria-pressed="' + (m === 'volume') + '">오늘 볼륨</button></div>';
    if (!R) h += '<div class="skel">불러오는 중…</div>';
    else {
      h += '<div class="card"><h2>오늘의 랭킹 <span class="muted" style="font-size:12px;font-weight:400">참여 ' + R.total + '명 · 한국 시간 기준</span></h2><p class="sub">커뮤니티를 켠 이용자가 <b>공개</b>한 오늘 운동만 모읍니다. 진행 중인 기록도 바로 반영됩니다.</p>';
      h += R.rows.length ? '<div class="list">' + R.rows.map(function (r) { return '<div class="li' + (r.mine ? ' me' : '') + '"><div><b class="rk">' + r.rank + '</b> ' + nm(r.nick, r.ttl) + (r.live ? ' <span class="badge live">진행 중</span>' : '') + '</div><span class="num">' + fmtV(m, r.value) + '</span></div>'; }).join('') + '</div>' : '<p class="sub">아직 오늘 공개한 운동이 없습니다. 운동을 공개해서 1등에 도전해 보시길 바랍니다.</p>';
      h += R.me ? '<p class="sub" style="margin-top:8px">내 순위 <b>' + R.me.rank + '위</b> · ' + fmtV(m, R.me.value) + '</p>' : '<p class="sub" style="margin-top:8px">오늘 공개한 운동이 없어서 순위에 없습니다.</p>';
      h += '</div>';
    }
    var own = (tt && tt.owned) || [], cur = c.cm && c.cm.title_key;
    var st = (tt && tt.stats) || {}, keys = Object.keys(TITLES).filter(function (k) { return TITLES[k][3] !== '성장' || st.growth || own.indexOf(k) >= 0; }), nOwn = keys.filter(function (k) { return own.indexOf(k) >= 0; }).length;
    function tcard(k) {
      var on = own.indexOf(k) >= 0, t = TITLES[k], pg = '';
      if (!on && t[4] && st[t[4][0]] != null) { var pc = Math.max(0, Math.min(100, Math.round(st[t[4][0]] / t[4][1] * 100))); pg = '<span class="tt-pg"><u style="width:' + pc + '%"></u></span>'; }
      return '<button type="button" class="tt' + (on ? ' on' : '') + (cur === k ? ' cur' : '') + '"' + (on ? ' data-act="ttlSet" data-v="' + (cur === k ? '' : k) + '" style="--tc:' + t[1] + '"' : ' disabled') + ' title="' + esc(t[2]) + '"><b>' + esc(t[0]) + '</b><small>' + esc(t[2]) + '</small>' + pg + (cur === k ? '<i>대표</i>' : '') + '</button>';
    }
    h += '<div class="card"><div class="wkh"><h2>내 타이틀 <span class="tt-n">' + nOwn + ' / ' + keys.length + '</span></h2><details class="wki"><summary aria-label="자세히">i</summary><p class="sub">타이틀은 내 기록에 따라 자동으로 받습니다. 얻은 타이틀을 누르면 대표로 정해지고, 커뮤니티에서 <b>[대표 타이틀] 닉네임</b>으로 보입니다. 대표 타이틀을 다시 누르면 해제됩니다. 아직 얻지 못한 타이틀의 막대는 지금까지의 진행 정도입니다.</p></details></div>'
      + TITLE_GROUPS.map(function (g) {
        var ks = keys.filter(function (k) { return TITLES[k][3] === g; }); if (!ks.length) return '';
        return '<div class="tt-g">' + esc(g) + '</div><div class="tts">' + ks.map(tcard).join('') + '</div>';
      }).join('') + '</div>';
    return h;
  }
  function viewExpert() {
    var x = S.com.ex, h = '<div class="card"><h2>전문가 인증</h2><p class="sub">트레이너·강사·선수 등 전문가는 명함이나 재직증명서 등으로 인증을 신청할 수 있습니다. 인증되면 다른 이용자의 운동에 <b>조언</b>을 남길 수 있고, 이름 옆에 전문가 표시가 붙습니다. 심사는 DATASMITH ' + MAIL + '이 합니다.</p>';
    if (!x) return h + '<div class="skel">불러오는 중…</div></div>';
    var rq = x.request;
    if (x.expert) return h + '<div class="ok2">인증된 전문가입니다 — ' + esc(x.field) + '</div></div>';
    if (rq && rq.status === 'pending') return h + '<div class="ok2">심사 중입니다 (' + dlabel(rq.created_at) + ' 신청). 결과는 이 화면에서 확인할 수 있습니다.</div></div>';
    var wait = false;
    if (rq && rq.status === 'rejected') {
      wait = rq.retry_after && new Date(rq.retry_after) > new Date();
      h += '<div class="warn"><b>이번 신청은 승인되지 않았습니다</b>' + (rq.reject_reason ? '<p style="margin:6px 0 0">사유: ' + esc(rq.reject_reason) + '</p>' : '') + '<p style="margin:6px 0 0">' + (wait ? '<b>' + dstr(rq.retry_after) + '</b> 이후에 다시 신청할 수 있습니다. ' : '지금 다시 신청할 수 있습니다. ') + '자세한 문의는 ' + MAIL + '으로 보내 주시길 바랍니다.</p></div>';
    }
    if (wait) return h + '</div>';
    return h + '<div class="fld"><label for="ex-field">분야 (예: 헬스 트레이너, 필라테스 강사)</label><input class="in" id="ex-field" maxlength="30"></div>'
      + '<div class="fld"><label for="ex-intro">소개 (경력·자격 등, 300자)</label><textarea class="in" id="ex-intro" rows="3" maxlength="300"></textarea></div>'
      + '<div class="fld"><label for="ex-file">증빙 파일 (명함·재직증명서 등 · JPG/PNG/WEBP/PDF · 5MB 이하)</label><input type="file" id="ex-file" accept="image/jpeg,image/png,image/webp,application/pdf"><div class="sub" id="ex-fn">선택한 파일 없음</div></div>'
      + '<div class="warn"><b>증빙 파일 안내</b><ul><li>심사에만 쓰이고, <b>관리팀만</b> 볼 수 있는 비공개 저장소에 보관됩니다.</li><li>심사가 끝나면(승인·거절 모두) 파일은 삭제됩니다.</li><li>주민등록번호처럼 심사에 필요 없는 정보는 가리고 올려 주시길 바랍니다.</li></ul></div>'
      + '<button class="btn pri" data-act="exApply" style="width:100%">인증 신청</button></div>';
  }
  function openDetail(id) {
    S.sb.rpc('wk_feed_detail', { p_session: id }).then(function (r) {
      if (r.error) { toast(comErr(r.error), true); return comLoad().then(function () { render(); }); }
      var d = r.data, it = (S.com.feed || []).filter(function (x) { return x.id === id; })[0] || {}, isExp = !!(S.com.ex && S.com.ex.expert);
      var by = {}, order = []; d.sets.forEach(function (x) { if (!by[x.exercise_name]) { by[x.exercise_name] = []; order.push(x.exercise_name); } by[x.exercise_name].push(x); });
      var h = '<h2>' + nm(it.nick || '', it.ttl) + (d.live ? ' <span class="badge live">진행 중</span>' : '') + '</h2><p>' + esc((it.parts || []).join('·') || SPORT_KO[it.sport] || '') + (it.title ? ' · ' + esc(it.title) : '') + '</p>';
      h += order.length ? order.map(function (k) { return '<div class="li"><div><b>' + esc(k) + '</b><div class="sub">' + by[k].map(function (x) { return x.set_no + '세트 ' + kg(x.weight_kg) + '×' + x.reps; }).join(' · ') + '</div></div></div>'; }).join('') : '<p class="sub">아직 기록된 세트가 없습니다.' + (d.live ? ' 진행 중에는 세트가 끝날 때마다 보입니다.' : '') + '</p>';
      h += '<div class="row" style="margin-top:10px"><button class="btn sm" data-m="like">' + (it.liked ? '<svg class="ds-i on" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.8a4.3 4.3 0 0 1 7.5 2.7c0 5.4-7.5 10-7.5 10z"/></svg> 좋습니다 취소' : '<svg class="ds-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.8a4.3 4.3 0 0 1 7.5 2.7c0 5.4-7.5 10-7.5 10z"/></svg> 좋습니다') + ' ' + (it.likes || 0) + '</button>' + (d.mine ? '' : '<button class="btn sm" data-m="rep:session">신고</button>') + '</div>';
      h += '<h3 class="gh">전문가 조언 (' + d.advice.length + ')</h3>' + (d.advice.length ? d.advice.map(function (a) { return '<div class="li"><div><b>' + nm(a.nick || '탈퇴한 이용자', a.ttl) + '</b>' + (a.expert ? ' <span class="badge">' + esc(a.expert) + '</span>' : '') + '<div style="margin-top:2px;white-space:pre-wrap">' + esc(a.body) + '</div></div><div class="row" style="margin:0">' + (a.mine ? '' : '<button class="btn sm" data-m="rep:' + a.id + '">신고</button>') + (a.can_delete ? '<button class="btn sm dng" data-m="adel:' + a.id + '">삭제</button>' : '') + '</div></div>'; }).join('') : '<p class="sub">아직 조언이 없습니다.</p>');
      h += isExp ? '<div class="fld" style="margin-top:10px"><label>조언 남기기</label><textarea class="in" data-f="adv" rows="3" maxlength="500" placeholder="자세·무게·루틴 등 도움이 되는 조언을 남겨 주시길 바랍니다"></textarea></div><div class="row"><button class="btn" data-m="cancel">닫기</button><button class="btn pri" data-m="adv">조언 등록</button></div>' : '<p class="sub" style="margin-top:8px">조언은 인증된 전문가만 남길 수 있습니다. (커뮤니티 › 전문가 인증)</p><div class="row"><button class="btn pri" data-m="cancel">닫기</button></div>';
      sheet(h).then(function (v) {
        if (!v) return; var m = v._m;
        function again(p) { p.then(function (x) { if (x && x.error) toast(comErr(x.error), true); return comLoad(); }).then(function () { if (S.tab === 'com') render(); openDetail(id); }).catch(function (e) { toast(comErr(e), true); }); }
        if (m === 'like') return again(S.sb.rpc('wk_like_toggle', { p_session: id }));
        if (m === 'adv') { var b = (v.adv || '').trim(); if (!b) { toast('내용을 적어 주시길 바랍니다', true); return openDetail(id); } return again(S.sb.rpc('wk_advice_add', { p_session: id, p_body: b }).then(function (x) { if (!x.error) toast('조언을 남겼습니다'); return x; })); }
        if (m.indexOf('adel:') === 0) { var aid = m.slice(5); return confirmDlg('조언 삭제', '이 조언을 삭제하시겠습니까? 삭제하면 <b>되돌릴 수 없습니다.</b>', '삭제', true).then(function (ok) { if (!ok) return openDetail(id); again(S.sb.rpc('wk_advice_delete', { p_id: aid })); }); }
        if (m.indexOf('rep:') === 0) { var tgt = m.slice(4), kind = tgt === 'session' ? 'session' : 'advice', tid = tgt === 'session' ? id : tgt;
          return sheet('<h2>신고하기</h2><p>부적절한 내용이면 이유를 적어 주시길 바랍니다. 관리팀이 확인합니다. <a href="/policies/community.html" target="_blank" rel="noopener">커뮤니티 이용 정책</a></p><div class="fld"><textarea class="in" data-f="why" rows="3" maxlength="300"></textarea></div><div class="row"><button class="btn" data-m="cancel">취소</button><button class="btn pri" data-m="ok">신고</button></div>', function (z) { if (!z.why.trim()) { toast('이유를 적어 주시길 바랍니다', true); return false; } return true; }).then(function (z) {
            if (!z || z._m !== 'ok') return openDetail(id);
            S.sb.rpc('wk_report', { p_kind: kind, p_target: tid, p_reason: z.why.trim() }).then(function (x) { toast(x.error ? comErr(x.error) : '신고했습니다. 관리팀이 확인하겠습니다', !!x.error); openDetail(id); });
          }); }
      });
    }).catch(function (e) { toast(comErr(e), true); });
  }
  function exApply() {
    var f = $('ex-field'), i = $('ex-intro'), file = S.com.file;
    if (!f.value.trim() || !i.value.trim()) return toast('분야와 소개를 적어 주시길 바랍니다', true);
    if (!file) return toast('증빙 파일을 올려 주시길 바랍니다', true);
    if (S.busy) return;
    var okT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' }, ext = okT[file.type];
    if (!ext) return toast('JPG·PNG·WEBP·PDF 파일만 올릴 수 있습니다', true);
    if (file.size > 5 * 1024 * 1024) return toast('파일은 5MB 이하만 올릴 수 있습니다', true);
    confirmDlg('인증 신청', '증빙 파일은 심사에만 쓰이고 관리팀만 볼 수 있습니다. 심사가 끝나면 삭제됩니다. 신청하시겠습니까?', '신청').then(function (ok) {
      if (!ok) return; S.busy = true;
      var path = S.uid + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.' + ext;
      S.sb.storage.from('wk-proofs').upload(path, file, { contentType: file.type, upsert: false }).then(function (u) {
        if (u.error) throw u.error;
        return S.sb.rpc('wk_expert_apply', { p_field: f.value.trim(), p_intro: i.value.trim(), p_proof_path: path }).then(function (r) {
          if (r.error) { S.sb.storage.from('wk-proofs').remove([path]); throw r.error; }
        });
      }).then(function () { S.busy = false; S.com.file = null; toast('신청했습니다. 관리팀이 심사하겠습니다'); return S.sb.rpc('wk_expert_status'); })
        .then(function (r) { if (r && r.data) S.com.ex = r.data; render(); })
        .catch(function (e) { S.busy = false; toast('신청하지 못했습니다 — ' + comErr(e), true); });
    });
  }

  /* ---------- 설정 ---------- */
  function viewSet() {
    /* 「백업 · 복원」 카드는 뺐습니다(내 계정의 통합 백업에 같은 내용이 들어갑니다). 전체 삭제는 맨 아래로(2026-11-12 대표 지시). */
    var con = coachAuto();
    var bo = coachBodyOn(), bd = +lsGet('wk-coach-band') || 0;
    return '<div class="card"><h2>추천과 자동 추천</h2><p class="sub">내 운동 기록(세트 시간·쉰 시간·채운 횟수·무게)의 흐름을 보고 목표 횟수와 쉬는 시간, 무게를 추천합니다. 횟수는 정해 둔 목표에서 일정한 폭까지만 올리고, 그 폭을 채우면 무게를 한 단계 올리는 쪽을 권합니다. 추천은 참고용이며, 무게는 저절로 바꾸지 않습니다. 통증이 있으면 운동을 멈추고 전문가와 상담하시길 바랍니다.</p><div class="coach-f"><button type="button" class="btn sm' + (con ? ' on' : '') + '" data-act="coachAuto" aria-pressed="' + con + '">자동 추천 ' + (con ? '켜짐' : '꺼짐') + '</button><span class="sub">켜면 추천한 목표 횟수와 쉬는 시간을 그 운동에만 바로 적용합니다. 종목 관리에 저장한 값은 바뀌지 않습니다. 이 설정은 이 기기에 저장됩니다.</span></div>'
      + '<div class="coach-f"><button type="button" class="btn sm' + (bo ? ' on' : '') + '" data-act="coachBody" aria-pressed="' + bo + '">내 나이 · 체성분 반영 ' + (bo ? '켜짐' : '꺼짐') + '</button><span class="sub">켜면 아래 「내 신체 정보」에 적은 나이와 체성분에 맞춰 올리는 속도를 조절합니다(예: 50세 이상은 두 번 이어서 채운 뒤에 올림). 이 기기에서만 계산하며, 꺼 두면 쓰지 않습니다.</span></div>'
      + '<div class="coach-f"><span class="sub" style="flex:none">횟수를 올리는 폭</span><span class="coach-bd" role="group" aria-label="횟수를 올리는 폭">' + [[0, '자동'], [2, '+2회'], [4, '+4회'], [6, '+6회']].map(function (o) { return '<button type="button" class="btn sm' + (bd === o[0] ? ' on' : '') + '" data-act="coachBand" data-v="' + o[0] + '" aria-pressed="' + (bd === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</span></div><p class="sub" style="margin-top:6px">시간으로 하는 종목은 1회를 5초로 봅니다.</p></div>'
      + (X('WK_BODY') ? WK_BODY.settings() : '')
      + '<div class="card dzc"><div class="dz"><div><b>운동 기록 전체 삭제</b><span>세트 기록 포함 · 종목·루틴은 남습니다 · 되돌릴 수 없습니다</span></div><button class="btn sm dng" data-act="wipe">삭제</button></div></div>' + foot();
  }

  /* ---------- 동작 ---------- */
  var ACT = {
    reload: function () { init(); },
    comOn: function () {
      var n = $('cm-nick').value.trim();
      if (!window.DSCommunityConsent || !DSCommunityConsent.checked()) return toast('동의 항목에 체크해 주시길 바랍니다', true);
      confirmDlg('커뮤니티를 켜시겠습니까?', '내가 공개한 운동(진행 중 포함)의 부위·종목·무게·횟수·시간이 <b>닉네임 ' + esc(n) + '</b>과 함께 다른 이용자에게 보입니다. 공개는 운동마다 직접 고르고, 언제든 끌 수 있습니다.', '켜기').then(function (ok) {
        if (!ok) return; S.sb.rpc('wk_community_set', { p_enabled: true, p_nick: n || null }).then(function (r) {
          if (r.error) return toast(comErr(r.error), true); S.com.cm = r.data; S.com.feed = null; toast('커뮤니티를 켰습니다'); hubProfile((r.data && r.data.nickname) || n); enterCom();
        });
      });
    },
    comOff: function () {
      confirmDlg('커뮤니티를 끄시겠습니까?', '끄면 내가 공개한 모든 운동이 <b>바로 비공개</b>로 바뀌고 피드도 볼 수 없습니다. 다시 켜면 운동을 직접 다시 공개해야 합니다.', '끄기', true).then(function (ok) {
        if (!ok) return; S.sb.rpc('wk_community_set', { p_enabled: false, p_nick: null }).then(function (r) {
          if (r.error) return toast(comErr(r.error), true); S.com.cm = r.data; S.com.feed = null; S.sessions.forEach(function (x) { x.is_public = false; }); toast('커뮤니티를 껐습니다'); render();
        });
      });
    },
    comNick: function () {
      sheet('<h2>닉네임 변경</h2><div class="fld"><input class="in" data-f="n" maxlength="12" value="' + esc(S.com.cm.nickname) + '"></div><div class="row"><button class="btn" data-m="cancel">취소</button><button class="btn pri" data-m="ok">변경</button></div>').then(function (v) {
        if (!v || v._m !== 'ok') return; S.sb.rpc('wk_community_set', { p_enabled: true, p_nick: v.n }).then(function (r) { if (r.error) return toast(comErr(r.error), true); S.com.cm = r.data; toast('변경했습니다'); comLoad().then(function () { render(); }); });
      });
    },
    comSub: function (b) { S.com.sub = b.getAttribute('data-v'); if (S.com.sub === 'flows' && X('WK_FLOW')) { render(); return WK_FLOW.comLoad(); } render(); if (S.com.sub === 'rank') { titleSync(true).then(rankLoad).then(function () { if (S.tab === 'com') render(); }).catch(function (e) { toast(comErr(e), true); }); } },
    rankM: function (b) { S.com.metric = b.getAttribute('data-v'); S.com.rank = null; render(); rankLoad().then(function () { if (S.tab === 'com') render(); }).catch(function (e) { toast(comErr(e), true); }); },
    ttlSet: function (b) { var k = b.getAttribute('data-v') || null; S.sb.rpc('wk_title_set', { p_key: k }).then(function (r) { if (r.error) return toast(comErr(r.error), true); S.com.cm.title_key = k; toast(k ? '대표 타이틀을 바꿨습니다' : '대표 타이틀을 해제했습니다'); render(); }); },
    fdet: function (b) { openDetail(b.getAttribute('data-v')); },
    flike: function (b) { S.sb.rpc('wk_like_toggle', { p_session: b.getAttribute('data-v') }).then(function (r) { if (r.error) return toast(comErr(r.error), true); return comLoad().then(function () { var y = window.scrollY; render(); window.scrollTo(0, y); }); }); },
    exApply: function () { exApply(); },
    tab: function (b) { var v = b.getAttribute('data-v'); if (v === 'com') return enterCom(); S.tab = v; S.pick = false; render(); },
    sport: function (b) { S.sport = b.getAttribute('data-v'); render(); },
    view: function (b) { S.view = b.getAttribute('data-v'); render(); },
    part: function (b) { var p = b.getAttribute('data-v'), i = S.sel.indexOf(p); if (i >= 0) S.sel.splice(i, 1); else S.sel.push(p); render(); },
    rec: function (b) { var r = recs()[+b.getAttribute('data-v')]; if (r) { S.sel = r.parts.slice(); render(); } },
    pickPart: function (b) {   /* 운동 고르는 화면에서 부위 더하기·빼기 (마지막 한 부위는 남겨 둠) */
      var p = b.getAttribute('data-v'), i = S.sel.indexOf(p);
      if (i >= 0) { if (S.sel.length <= 1) return toast('부위는 하나 이상 있어야 합니다'); S.sel.splice(i, 1); } else S.sel.push(p);
      var y = window.scrollY; render(); window.scrollTo(0, y);
    },
    toPick: function () { if (S.sel.length) { S.pick = true; S.q = ''; render(); } },
    backInput: function () { S.pick = false; render(); },
    exadd: function (b) {
      var k = b.getAttribute('data-v'), i = S.queue.findIndex(function (x) { return x.key === k; });
      if (i >= 0) S.queue.splice(i, 1); else { var e = allEx().filter(function (x) { return x.key === k; })[0]; if (e) S.queue.push({ key: e.key, name: e.name, part: e.part, unit: unitOf(e.key), sets: 3, reps: e.part === '유산소' ? 1 : (unitOf(e.key) === 'sec' ? 30 : 10), rest: e.part === '유산소' ? 0 : 60, w: e.part === '유산소' ? 0 : (lastWeight(e.key) || 0) }); }
      var y = window.scrollY; render(); window.scrollTo(0, y);
    },
    exdemo: function (b) {   /* ▶ 버튼: 동작 그림 창 대신 YouTube 검색 결과를 새 탭으로 바로 엽니다 */
      var k = b.getAttribute('data-v'), e = allEx().filter(function (x) { return x.key === k; })[0];
      if (!e && S.draft) { var ce0 = curEx(); if (ce0 && ce0.key === k) e = ce0; }   /* 운동하는 화면에서 누른 경우: 목록에 없는 종목도 이름으로 찾음 */
      if (!e) return;
      /* 직접 누른 링크(a 태그)로 열면 휴대폰이 YouTube 앱을 설치했을 때 앱으로 바로 열어 줍니다. 가벼운 모바일 주소를 사용합니다. */
      var a = document.createElement('a');
      a.href = 'https://m.youtube.com/results?search_query=' + encodeURIComponent(e.name + ' 운동 방법');
      a.target = '_blank'; a.rel = 'noopener noreferrer'; a.style.display = 'none';
      document.body.appendChild(a); a.click(); setTimeout(function () { a.remove(); }, 500);
      toast('YouTube를 여는 중입니다…');
    },
    qmove: function (b) { var i = +b.getAttribute('data-v'), j = i + (+b.getAttribute('data-d')); if (i < 0 || j < 0 || i >= S.queue.length || j >= S.queue.length) return; var t = S.queue[i]; S.queue[i] = S.queue[j]; S.queue[j] = t; render(); },
    qdel: function (b) { S.queue.splice(+b.getAttribute('data-v'), 1); render(); },
    qunit: function (b) {   /* 종목별 횟수 ↔ 시간(초) */
      var x = S.queue[+b.getAttribute('data-i')], u = b.getAttribute('data-v') === 'sec' ? 'sec' : 'rep'; if (!x || (x.unit || 'rep') === u) return;
      x.unit = u; setUnit(x.key, u); x.reps = u === 'sec' ? 30 : 10; goalSet(x.key, 0); var y = window.scrollY; render(); window.scrollTo(0, y);
    },
    stp: function (b) { var x = S.queue[+b.getAttribute('data-i')], f = b.getAttribute('data-f'), lim = { sets: [1, 20], reps: x.unit === 'sec' ? [5, 600] : [1, 100], rest: [0, 600], w: [0, 500] }[f]; x[f] = Math.round(Math.min(lim[1], Math.max(lim[0], (x[f] || 0) + (+b.getAttribute('data-d')))) * 10) / 10; if (f === 'reps') goalSet(x.key, x.reps); var y = window.scrollY; render(); window.scrollTo(0, y); },
    customAdd: function () {
      sheet('<h2>운동 직접 추가</h2><p>목록에 없는 운동을 내 목록에 추가합니다.</p><div class="fld"><label>운동 이름</label><input class="in" data-f="name" maxlength="40" placeholder="예: 케이블 크런치"></div><div class="fld"><label>부위</label><select class="sel" data-f="part">' + PARTS.map(function (p) { return '<option' + (S.sel[0] === p ? ' selected' : '') + '>' + p + '</option>'; }).join('') + '</select></div><div class="row"><button class="btn" data-m="cancel">취소</button><button class="btn pri" data-m="ok">추가</button></div>', function (v) { if (!v.name.trim()) { toast('운동 이름을 적어 주시길 바랍니다', true); return false; } return true; }).then(function (v) {
        if (!v || v._m !== 'ok') return;
        var nm = v.name.trim().slice(0, 40);
        if (allEx().some(function (e) { return e.part === v.part && e.name === nm; })) return toast('이미 있는 운동입니다', true);
        S.sb.from('wk_custom_exercises').insert({ name: nm, part: v.part }).select().single().then(function (r) {
          if (r.error) return toast('추가하지 못했습니다 — ' + r.error.message, true);
          S.custom.push(r.data); if (S.pick && S.sel.indexOf(v.part) < 0) S.sel.push(v.part); toast('추가했습니다'); render();
        });
      });
    },
    customDel: function (b) {
      var id = b.getAttribute('data-v'); confirmDel('이 운동 종목').then(function (ok) {
        if (!ok) return; S.sb.from('wk_custom_exercises').delete().eq('id', id).then(function (r) { if (r.error) return toast('삭제하지 못했습니다. 인터넷 연결을 확인해 주시길 바랍니다', true); S.custom = S.custom.filter(function (c) { return c.id !== id; }); render(); });
      });
    },
    rsport: function (b) { S.rsport = b.getAttribute('data-v'); render(); },
    msport: function (b) { S.msport = b.getAttribute('data-v'); render(); },
    plday: function (b) {
      var d = b.getAttribute('data-v'), sp = planSplit().map(function (x) { return Object.assign({}, x); }), x = sp.filter(function (y) { return y.day === d; })[0];
      if (x && (x.on || (x.parts && x.parts.length))) { if (x.parts && x.parts.length) { var keep = confirmDlg('요일 해제', '이 요일에 정해 둔 운동 부위도 같이 지워집니다.', '해제'); return keep.then(function (ok) { if (!ok) return; S.plan = Object.assign({}, S.plan || {}, { split: sp.filter(function (y) { return y.day !== d; }) }); planSave().then(function () { render(); }); }); } sp = sp.filter(function (y) { return y.day !== d; }); }
      else sp.push({ day: d, parts: [], on: true });
      S.plan = Object.assign({}, S.plan || {}, { split: sp }); render(); planSave().then(function () { render(); });
    },
    plpart: function (b) {
      var d = b.getAttribute('data-d'), p = b.getAttribute('data-v'), sp = planSplit().map(function (x) { return Object.assign({}, x, { parts: (x.parts || []).slice() }); }), x = sp.filter(function (y) { return y.day === d; })[0];
      if (!x) return; var i = x.parts.indexOf(p); if (i >= 0) x.parts.splice(i, 1); else x.parts.push(p); x.on = true; if (x.ex) x.ex = x.ex.filter(function (o) { return x.parts.indexOf(o.part) >= 0; });
      S.plan = Object.assign({}, S.plan || {}, { split: sp }); var y = window.scrollY; render(); window.scrollTo(0, y); planSave();
    },
    plex: function (b) {   /* 요일별 종목 고르기 — 고르는 즉시 저장 */
      var d = b.getAttribute('data-d'), k = b.getAttribute('data-v'), sp = planSplit().map(function (x) { return Object.assign({}, x, { parts: (x.parts || []).slice(), ex: (x.ex || []).slice() }); }), x = sp.filter(function (y) { return y.day === d; })[0], e = exByKey(k);
      if (!x || !e) return; var i = x.ex.findIndex(function (o) { return o.key === k; });
      if (i >= 0) x.ex.splice(i, 1); else x.ex.push({ key: e.key, name: e.name, part: e.part });
      x.on = true; S.plOpen = S.plOpen || {}; S.plOpen[d] = true;
      S.plan = Object.assign({}, S.plan || {}, { split: sp }); var y = window.scrollY; render(); window.scrollTo(0, y); planSave();
    },
    loadPlan: function (b) {
      var x = planFor(b.getAttribute('data-v')); if (!x) return;
      var go = function () { S.sport = 'gym'; S.sel = partsFor(x); S.queue = queueFor(x); S.tab = 'input'; S.pick = true; S.q = ''; render(); window.scrollTo(0, 0); toast(S.queue.length ? '저장해 둔 루틴을 불러왔습니다' : '저장해 둔 부위를 불러왔습니다. 종목을 골라 주시길 바랍니다'); };
      if (S.queue.length) return confirmDlg('지금 고른 운동을 바꾸시겠습니까?', '지금 담아 둔 운동 ' + S.queue.length + '개는 저장해 둔 루틴으로 바뀝니다.', '바꾸기').then(function (ok) { if (ok) go(); });
      go();
    },
    startPlan: function (b) {
      var x = planFor(b.getAttribute('data-v')); if (!x) return; var q = queueFor(x); if (!q.length) return;
      startSession('gym', partsFor(x), '', q);
    },
    skipDismiss: function (b) { lsSet('wk-skip-' + b.getAttribute('data-v'), '1'); render(); },
    loadRecent: function (b) {
      var s = S.sessions.filter(function (x) { return x.id === b.getAttribute('data-v'); })[0]; if (!s) return;
      var seen = {}, q = [];
      setsOf(s.id).forEach(function (t) {
        var o = seen[t.exercise_key];
        if (!o) { var e = exByKey(t.exercise_key) || { key: t.exercise_key, name: t.exercise_name || String(t.exercise_key).split(':').slice(1).join(':'), part: t.part }; o = seen[t.exercise_key] = { key: e.key, name: e.name, part: e.part, unit: unitOf(e.key), sets: 0, reps: 10, rest: 60, w: 0 }; q.push(o); }
        o.sets++; o.reps = clampN(t.reps, repLim(o.key)[0], repLim(o.key)[1], o.unit === 'sec' ? 30 : 10); o.w = clampN(t.weight_kg, 0, 500, 0); o.rest = clampN(t.rest_sec, 0, 600, 60);
      });
      q.forEach(function (o) { o.sets = clampN(o.sets, 1, 20, 3); var g = goalGet(o.key); if (g) o.reps = clampN(g, repLim(o.key)[0], repLim(o.key)[1], o.reps); });   /* 직접 정한 목표 횟수가 있으면 그 값으로 */
      if (!q.length) return toast('불러올 운동이 없습니다', true);
      var go = function () { S.sport = 'gym'; S.sel = (s.parts && s.parts.length ? s.parts.slice() : q.map(function (o) { return o.part; }).filter(function (p, i, a) { return a.indexOf(p) === i; })); S.queue = q; S.tab = 'input'; S.pick = true; S.q = ''; render(); window.scrollTo(0, 0); toast('최근 루틴을 불러왔습니다'); };
      if (S.queue.length) return confirmDlg('지금 고른 운동을 바꾸시겠습니까?', '지금 담아 둔 운동 ' + S.queue.length + '개는 불러온 루틴으로 바뀝니다.', '바꾸기').then(function (ok) { if (ok) go(); });
      go();
    },
    startGym: function () { if (!S.queue.length) return; readPub(); startSession('gym', S.sel.slice(), '', S.queue.map(function (x) { return Object.assign({}, x); })); },
    startSimple: function () { readPub(); var t = $('sp-title'); startSession(S.sport, [], t ? t.value.trim().slice(0, 40) : '', []); },
    pace: function (b) { S.draft.pace = b.getAttribute('data-v'); lsSet('wk-pace', S.draft.pace); persist(); viewActive(); },
    setGo: function () { var w = $('w-in'); S.draft.weight = w ? String(w.value).replace(',', '.') : S.draft.weight; var n = +S.draft.weight; if (isNaN(n) || n < 0 || n > 1000) return toast('무게는 0~1000 사이로 적어 주시길 바랍니다', true); S.draft.phase = 'count'; S.draft.t0 = Date.now(); S.draft.t1 = 0; S.draft.lastId = null; persist(); viewActive(); },
    wchg: function (b) { var D = S.draft; D.weight = String(Math.round(Math.min(1000, Math.max(0, (+D.weight || 0) + (+b.getAttribute('data-d')))) * 10) / 10); var el = $('wv'); if (el) el.textContent = D.weight; persist(); },
    /* 운동 중 화면의 횟수·시간 조절 — 횟수 종목: 이번 세트에 기록할 횟수만 바꿉니다(다음 세트는 다시 목표 횟수). 타이머 종목: 이번 운동의 목표 시간을 바꿉니다. 종목 관리에 저장한 값은 그대로 */
    rchg: function (b) { var D = S.draft, e = curEx(), d = +b.getAttribute('data-d'); if (!D || !e || D.phase !== 'count') return; if (e.unit === 'sec') { e.reps = Math.min(600, Math.max(5, (+e.reps || 0) + d)); persist(); viewActive(); return; } D.planReps = Math.min(1000, Math.max(0, setReps(D, e) + d)); D.planFor = e.key + ':' + D.qi + ':' + D.setNo; var el = $('rv'); if (el) el.textContent = D.planReps; persist(); },
    overview: function () {   /* 종목 · 세트 알약을 누르면: 오늘 운동 전체를 한눈에(2026-11-18 대표 지시). 보기만 — 고치기는 「기록한 세트 고치기」 */
      var D = S.draft; if (!D) return; var all = setsOf(D.sid);
      var h = '<h2>오늘 운동 한눈에 보기</h2><div class="ovl">' + D.queue.map(function (q, i) {
        var ss = all.filter(function (x) { return x.exercise_key === q.key; }).sort(function (a, b) { return a.set_no - b.set_no; }), sec = q.unit === 'sec', cur = i === D.qi;
        var st = ss.length >= q.sets ? 'dn' : cur ? 'cur' : ss.length ? 'part' : '';
        var chips = ''; for (var n = 1; n <= Math.max(q.sets, ss.length); n++) { var x = ss.filter(function (y) { return y.set_no === n; })[0]; chips += x ? '<span class="dn">' + (sec ? x.reps + '초' : (+x.weight_kg ? kg(x.weight_kg) + '×' : '') + x.reps + '회') + '</span>' : '<span' + (cur && n === D.setNo ? ' class="now"' : '') + '>' + n + '세트</span>'; }
        return '<div class="ovr ' + st + '"' + (cur ? ' aria-current="true"' : '') + '><div class="ovh"><span class="ovn">' + (i + 1) + '</span><b>' + esc(q.name) + '</b><span class="ovc">' + (st === 'dn' ? '끝냄' : cur ? '지금' : ss.length ? '하는 중' : '남음') + ' · ' + Math.min(ss.length, Math.max(q.sets, ss.length)) + '/' + q.sets + '세트</span></div><div class="ovs">' + chips + '</div></div>';
      }).join('') + '</div><p class="sub">기록한 세트는 무게×횟수로, 남은 세트는 점선으로 보입니다.</p><div class="row"><button class="btn pri" data-m="cancel">닫기</button></div>';
      sheet(h); setTimeout(function () { var c = document.querySelector('.ovl [aria-current]'); if (c && c.scrollIntoView) try { c.scrollIntoView({ block: 'center' }); } catch (e) {} }, 60);
    },
    fixSets: function () {   /* 이번 운동에서 기록한 세트를 그 자리에서 고침(최근 것부터). 「저장」을 눌렀을 때만 바뀜 */
      var D = S.draft; if (!D) return;
      var ss = setsOf(D.sid).slice().sort(function (a, b) { return Date.parse(b.done_at || 0) - Date.parse(a.done_at || 0); }).slice(0, 12); if (!ss.length) return toast('아직 기록한 세트가 없습니다', true);
      var h = '<h2>기록한 세트 고치기</h2><p>이번 운동에서 기록한 세트입니다(최근 것부터). 고친 뒤 「저장」을 누르시면 됩니다.</p><div class="fixl">' + ss.map(function (x) {
        var sec = unitOf(x.exercise_key) === 'sec';
        return '<div class="fixr"><b>' + esc(x.exercise_name) + ' <span class="sub">' + x.set_no + '세트</span></b><span class="fixi"><label class="sub" for="fx-r-' + x.id + '">' + (sec ? '시간(초)' : '횟수') + '</label><input class="in" id="fx-r-' + x.id + '" inputmode="numeric" data-f="r-' + x.id + '" value="' + x.reps + '"><label class="sub" for="fx-w-' + x.id + '">무게(kg)</label><input class="in" id="fx-w-' + x.id + '" inputmode="decimal" data-f="w-' + x.id + '" value="' + (+x.weight_kg || 0) + '"></span></div>';
      }).join('') + '</div><div class="row"><button class="btn" data-m="cancel">취소</button><button class="btn pri" data-m="ok">저장</button></div>';
      sheet(h).then(function (v) {
        if (!v || v._m !== 'ok') return;
        var jobs = [];
        ss.forEach(function (x) {
          var nr = Math.round(parseFloat(String(v['r-' + x.id]).replace(',', '.'))), nw = Math.round(parseFloat(String(v['w-' + x.id]).replace(',', '.')) * 10) / 10;
          if (!isFinite(nr) || nr < 0) nr = x.reps; if (!isFinite(nw) || nw < 0) nw = +x.weight_kg || 0;
          nr = Math.min(1000, nr); nw = Math.min(1000, nw);
          if (nr === x.reps && nw === (+x.weight_kg || 0)) return;
          var ow = +x.weight_kg || 0;
          jobs.push(S.sb.from('wk_sets').update({ reps: nr, weight_kg: nw }).eq('id', x.id).then(function (r) {
            if (r.error) return r;
            x.reps = nr; x.weight_kg = nw;
            if (S.draft && S.draft.lastId === x.id) { S.draft.doneReps = nr; if (+S.draft.weight === ow) S.draft.weight = nw; }
            return r;
          }));
        });
        if (!jobs.length) return toast('바뀐 것이 없습니다');
        Promise.all(jobs).then(function (rs) {
          var bad = rs.filter(function (r) { return r && r.error; });
          if (S.draft) { persist(); viewActive(); }
          toast(bad.length ? '일부를 저장하지 못했습니다. 다시 해 주시길 바랍니다' : '세트 기록을 고쳤습니다', !!bad.length);
        }).catch(function () { toast('저장하지 못했습니다. 인터넷 연결을 확인해 주시길 바랍니다', true); });
      });
    },
    coachKeep: function () { var e = S.draft ? curEx() : null; if (!e) return; coachUndo(e); e.cno = 1; persist(); viewActive(); toast('이번 운동은 원래 목표로 진행합니다'); },   /* 이 종목만 자동 추천을 되돌림(설정은 그대로) */
    coachAuto: function () { var on = !coachAuto(); lsSet('wk-coach-auto', on ? '1' : '0'); var e = S.draft && S.draft.sport === 'gym' && !S.draft.flow ? curEx() : null; if (e && !on) coachUndo(e); if (S.draft) { persist(); viewActive(); } else render(); toast(on ? '자동 추천을 켰습니다' : '자동 추천을 껐습니다'); },
    coachBody: function () { var on = !coachBodyOn(); lsSet('wk-coach-body', on ? '1' : '0'); var e = S.draft && S.draft.sport === 'gym' && !S.draft.flow ? curEx() : null; if (e) { coachUndo(e); e.cno = 0; } if (S.draft) { persist(); viewActive(); } else render(); toast(on ? '추천에 내 나이와 체성분을 반영합니다' : '추천에 내 나이와 체성분을 쓰지 않습니다'); },
    coachBand: function (b) { lsSet('wk-coach-band', String(+b.getAttribute('data-v') || 0)); render(); toast('횟수를 올리는 폭을 바꿨습니다'); },
    coachW: function () {   /* 추천 무게 넣기: 눌렀을 때만 무게를 바꾸고, 횟수는 목표부터 다시 */
      var D = S.draft, e = D ? curEx() : null; if (!e || !e.wu) return;
      if (!e.cz) { e.cz = 1; e.r0 = e.reps; e.s0 = e.rest; }
      e.reps = e.wu.reps; e.cw = 1; D.weight = e.wu.w; D.prevOn = null; persist(); viewActive(); toast('추천 무게 ' + e.wu.w + 'kg을 넣었습니다');
    },
    setDone: function () { setDoneNow(); },
    lreps: function (b) { var D = S.draft; if (!D.lastId) return; D.doneReps = Math.min(1000, Math.max(0, D.doneReps + (+b.getAttribute('data-d')))); var el = $('dr'); if (el) el.textContent = D.doneReps; persist(); var id = D.lastId, v = D.doneReps; clearTimeout(CT.u); CT.u = setTimeout(function () { S.sb.from('wk_sets').update({ reps: v }).eq('id', id).then(function (r) { if (r.error) return toast('횟수를 고치지 못했습니다. 인터넷 연결을 확인해 주시길 바랍니다', true); var x = S.sets.filter(function (z) { return z.id === id; })[0]; if (x) x.reps = v; }); }, 400); },
    skipCount: function () { clearTimeout(CT.t); S.draft.doneReps = curEx().reps; S.draft.t1 = Date.now(); S.draft.phase = 'confirm'; persist(); viewActive(); },
    dreps: function (b) { var D = S.draft; D.doneReps = Math.min(1000, Math.max(0, D.doneReps + (+b.getAttribute('data-d')))); var e = $('dr'); if (e) e.textContent = D.doneReps; },
    wprev: function () {
      var D = S.draft, e = curEx(), ps = e && prevSets(e.key); if (!ps) return;
      if (D.prevOn === e.key) { D.prevOn = null; persist(); viewActive(); return; }   /* 다시 누르면 끕니다(지금 적힌 무게는 그대로) */
      D.prevOn = e.key; D.weight = String(prevW(ps, D.setNo)); persist(); viewActive(); toast('지난번 세트별 무게로 채웁니다');
    },
    wq: function (b) { var w = $('w-in'); if (!w) return; var v = Math.max(0, Math.round(((parseFloat(w.value) || 0) + parseFloat(b.dataset.d)) * 10) / 10); w.value = v; },
    redo: function () { S.draft.phase = 'weight'; persist(); viewActive(); },
    setSave: function () { saveSet(); },
    restPlus: function () { S.draft.restEnd += 10000; S.draft.restTotal += 10; persist(); },
    restSkip: function () { nextSet(); },
    doFirst: function (b) {   /* 운동 중 다른 종목을 지금 먼저 하기 */
      var D = S.draft, k = b.getAttribute('data-v'), cur = curEx(); if (!D || !cur || cur.key === k) return;
      clearTimeout(CT.t);
      var cdone = D.setNo > cur.sets, pos = cdone ? D.qi + 1 : D.qi;
      if (!cdone) cur.dn = Math.max(0, D.setNo - 1);
      var it = null;
      for (var i = D.qi + 1; i < D.queue.length; i++) if (D.queue[i].key === k) { it = D.queue.splice(i, 1)[0]; break; }
      if (!it) it = mkQItem(k); if (!it) return toast('종목을 찾지 못했습니다', true);
      D.queue.splice(pos, 0, it); D.reord = 1; D.qi = pos; D.setNo = (it.dn || 0) + 1; D.phase = 'weight'; D.weight = (it.w || lastWeight(it.key)) || '';
      persist(); viewActive(); window.scrollTo(0, 0); toast(it.name + '부터 합니다');
    },
    skipEx: function () { var D = S.draft; D.qi++; D.setNo = ((curEx() || {}).dn || 0) + 1; if (!curEx()) return confirmFinish(true); D.weight = (curEx().w || lastWeight(curEx().key)) || ''; D.phase = 'weight'; persist(); viewActive(); },
    finish: function () { if (S.draft && S.draft.sport !== 'gym') return finishSession(); confirmFinish(false); },
    cancelRun: function () {
      var D0 = S.draft; if (!D0) return;
      confirmDlg('운동을 취소하시겠습니까?', '잘못 시작했을 때 쓰는 기능입니다. 이번 운동은 <b>기록으로 저장되지 않고</b>, 지금까지 적은 세트도 모두 지워집니다.', '운동 취소', true).then(function (ok) {
        if (!ok) return; var D = S.draft; if (!D || D.sid !== D0.sid) return;
        S.sb.from('wk_sessions').delete().eq('id', D.sid).then(function (r) {
          if (r && r.error) return toast('취소하지 못했습니다 — ' + r.error.message, true);
          S.sessions = S.sessions.filter(function (s) { return s.id !== D.sid; }); S.sets = S.sets.filter(function (s) { return s.session_id !== D.sid; });
          S.draft = null; S.queue = []; S.sel = []; S.pick = false; lsDel(DRAFT_KEY); clearInterval(T.iv); titleSync(false); render();
          toast('운동을 취소했습니다. 이번 기록은 저장되지 않았습니다');
        }).catch(function () { toast('취소하지 못했습니다. 인터넷 연결을 확인해 주시길 바랍니다', true); });
      });
    },
    closeDone: function () { S.last = null; S.tab = 'dash'; render(); },
    sess: function (b) { showSess(b.getAttribute('data-v')); },
    redit: function (b) { editSess(b.getAttribute('data-v')); },
    rdel: function (b) { delSess(b.getAttribute('data-v')); },
    dfl: function (b) { dashFilter(b.getAttribute('data-v') || 'mo'); },
    mon: function (b) { var n = addM(S.month, +b.getAttribute('data-d')); if (n > ym(new Date())) return; S.month = n; render(); },
    bexp: function () {
      S.sb.rpc('wk_export').then(function (r) {
        if (r.error) return toast('백업하지 못했습니다 — ' + r.error.message, true);
        return (X('WK_FLOW') ? WK_FLOW.exportExt() : Promise.resolve(null)).catch(function () { return null; }).then(function (ext) { r.data = Object.assign({}, r.data, ext ? { ext: ext } : {}); return r; });
      }).then(function (r) {
        if (!r || r.error) return;
        var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(r.data, null, 2)], { type: 'application/json' })); a.download = 'datasmith-workout-backup-' + dstr(new Date()) + '.json'; document.body.appendChild(a); a.click(); a.remove(); toast('백업 파일을 내려받았습니다');
      });
    },
    wipe: function () {
      confirmDel('모든 운동 기록').then(function (ok) {
        if (!ok) return; S.sb.from('wk_sessions').delete().eq('user_id', S.uid).then(function (r) { if (r.error) return toast('삭제하지 못했습니다 — ' + r.error.message, true); S.sessions = []; S.sets = []; toast('삭제했습니다'); render(); });
      });
    }
  };
  /* 홈 「한 줄로 바로 적기」(2026-11-15 대표 지시): 「등 운동 시작」처럼 부위 + 시작을 적으면
     ① 그 부위가 든 저장 루틴(오늘 요일 먼저) → ② 그 부위를 한 최근 운동 → ③ 그 부위만 골라 둔 입력 화면 순서로 엽니다.
     「시작」이 있고 종목이 정해져 있으면 바로 운동을 시작합니다. 이미 운동 중이면 그 화면을 그대로 둡니다.
     요일(2026-11-16 대표 지시): 「월요일 운동 시작」「월 운동 시작」처럼 요일을 적으면 그 요일에 저장해 둔 루틴만 봅니다.
     그 요일 루틴이 없으면(부위가 맞지 않아도) 'noday:' 를 붙여 알려 주고, 요일 없이 찾던 순서로 불러오기만 합니다(시작은 이용자가). */
  window.WK_QA = function (part, start, day) {
    if (S.draft) { S.tab = 'input'; render(); return 'busy'; }
    if (day && DKEYS.indexOf(day) >= 0) {
      var dx = planFor(day);
      if (dx && (!part || partsFor(dx).indexOf(part) >= 0)) {
        var dq = queueFor(dx);
        if (start && dq.length) { startSession('gym', partsFor(dx), '', dq); return 'plan-start'; }
        S.sport = 'gym'; S.sel = partsFor(dx); S.queue = dq; S.tab = 'input'; S.pick = true; S.q = ''; render(); window.scrollTo(0, 0); return 'plan';
      }
      return 'noday:' + window.WK_QA(part, false);   /* 다른 루틴은 불러오기만 — 엉뚱한 운동이 바로 시작되지 않게 */
    }
    var today = DKEYS[new Date().getDay()], ks = [today].concat(DKEYS.filter(function (k) { return k !== today; }));
    var hit = null; ks.some(function (k) { var x = planFor(k); if (x && (!part || partsFor(x).indexOf(part) >= 0)) { hit = { k: k, x: x }; return true; } return false; });
    if (hit) {
      var q = queueFor(hit.x);
      if (start && q.length) { startSession('gym', partsFor(hit.x), '', q); return 'plan-start'; }
      S.sport = 'gym'; S.sel = partsFor(hit.x); S.queue = q; S.tab = 'input'; S.pick = true; S.q = ''; render(); window.scrollTo(0, 0); return 'plan';
    }
    var rc = recentGym(12).filter(function (s) { return !part || (s.parts || []).indexOf(part) >= 0; })[0];
    if (rc) {
      ACT.loadRecent({ getAttribute: function () { return rc.id; } });
      if (start && S.queue.length) { startSession('gym', S.sel.slice(), '', S.queue.map(function (x) { return Object.assign({}, x); })); return 'recent-start'; }
      return 'recent';
    }
    S.sport = 'gym'; S.sel = part ? [part] : []; S.queue = []; S.tab = 'input'; S.pick = true; S.q = ''; render(); window.scrollTo(0, 0); return 'part';
  };
  /* 한 줄 적기(2026-11-15): 「벤치 60kg 10회 3세트」처럼 종목 이름 + 무게·횟수·세트를 적으면 그 종목을 담아 두고(시작이 있으면 바로 시작) */
  window.WK_QA2 = function (o) {
    o = o || {}; if (S.draft) { S.tab = 'input'; render(); return 'busy'; }
    var nm = String(o.ex || '').replace(/\s+/g, ''); if (!nm) return 'none';
    var L = allEx(), e = L.filter(function (x) { return String(x.name).replace(/\s+/g, '') === nm; })[0]
      || L.filter(function (x) { var n = String(x.name).replace(/\s+/g, ''); return n.indexOf(nm) >= 0 || nm.indexOf(n) >= 0; })[0];
    if (!e) return 'none';
    var it = mkQItem(e.key); if (!it) return 'none';
    if (+o.sets > 0) it.sets = clampN(o.sets, 1, 20, it.sets);
    if (+o.reps > 0) it.reps = clampN(o.reps, 1, 1000, it.reps);
    if (o.w !== undefined && o.w !== '' && !isNaN(+o.w)) it.w = clampN(o.w, 0, 500, it.w);
    S.sport = 'gym'; S.sel = [e.part]; S.queue = [it]; S.tab = 'input'; S.pick = true; S.q = '';
    if (o.start) { startSession('gym', [e.part], '', S.queue.map(function (x) { return Object.assign({}, x); })); return 'started:' + e.name; }
    render(); window.scrollTo(0, 0); return 'queued:' + e.name;
  };
  function onImport(f) {
    var rd = new FileReader();
    rd.onload = function () {
      var j; try { j = JSON.parse(rd.result); } catch (e) { return toast('백업 파일을 읽지 못했습니다. 파일을 확인하고 다시 골라 주시길 바랍니다', true); }
      if (!j || j.app !== 'datasmith-workout') return toast('Workout 백업 파일이 아닙니다. 파일을 다시 확인해 주시길 바랍니다', true);
      confirmDlg('백업 복원', '운동 ' + (j.sessions || []).length + '회 · 세트 ' + (j.sets || []).length + '개를 복원합니다. 현재 기록은 지우지 않습니다.', '복원').then(function (ok) {
        if (!ok) return; var jj = Object.assign({}, j); delete jj.ext; S.sb.rpc('wk_import', { p_json: jj }).then(function (r) { if (r.error) return toast('복원하지 못했습니다 — ' + r.error.message, true); return (X('WK_FLOW') && j.ext ? WK_FLOW.importExt(j.ext) : Promise.resolve()).then(function () { toast('복원했습니다'); return loadAll().then(render); }); });
      });
    };
    rd.readAsText(f);
  }
  function bind() {
    root().addEventListener('click', function (e) { var b = e.target.closest('[data-act]'); if (!b || b.disabled) return; var f = ACT[b.getAttribute('data-act')]; if (f) f(b); });
    root().addEventListener('keydown', function (e) {
      var r = e.target.closest && e.target.closest('.li.tap,.rg'); if (r && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); r.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
      if (e.key === 'Enter' && e.target.id === 'w-in') ACT.setGo();
    });
    root().addEventListener('change', function (e) {
      if (e.target.id === 'bimp') { var f = e.target.files && e.target.files[0]; if (f) onImport(f); e.target.value = ''; }
      if (e.target.id === 'ex-file') { var ff = e.target.files && e.target.files[0]; S.com.file = ff || null; var fn = $('ex-fn'); if (fn) fn.textContent = ff ? ff.name + ' (' + Math.round(ff.size / 1024) + 'KB)' : '선택한 파일 없음'; }
      if (e.target.classList && e.target.classList.contains('stn')) {
        var xi = S.queue[+e.target.getAttribute('data-i')], ff = e.target.getAttribute('data-f'), lm = { sets: [1, 20], reps: xi && xi.unit === 'sec' ? [5, 600] : [1, 100], rest: [0, 600], w: [0, 500] }[ff], nv = parseFloat(String(e.target.value).replace(',', '.'));
        if (xi && lm && isFinite(nv)) { nv = Math.min(lm[1], Math.max(lm[0], nv)); xi[ff] = ff === 'w' ? Math.round(nv * 10) / 10 : Math.round(nv); if (ff === 'reps') goalSet(xi.key, xi.reps); }
        var yy = window.scrollY; render(); window.scrollTo(0, yy); return;
      }
      if (e.target.id === 'pub-next') S.pubNext = e.target.checked;
    });
    root().addEventListener('input', function (e) {
      if (e.target.id === 'exq') {   /* 입력칸은 그대로 두고 결과 목록만 갱신 → 한글 조합이 끊기지 않음 */
        S.q = e.target.value;
        var t = document.createElement('div'); t.innerHTML = viewPick(); var nr = t.querySelector('#exres'), or = $('exres');
        if (nr && or) or.innerHTML = nr.innerHTML; else render();
      }
    });
  }
  function resume() {
    var raw = lsGet(DRAFT_KEY); if (!raw) return false;
    try { var D = JSON.parse(raw); if (D && D.sid && Date.now() - D.started < 12 * 3600 * 1000) { if (D.phase === 'confirm') D.phase = 'weight'; S.draft = D; return true; } } catch (e) {}
    lsDel(DRAFT_KEY); return false;
  }
  function init() {
    draw('<div class="skel">불러오는 중…</div>');
    if (!window.supabase || !window.supabase.createClient) return setTimeout(init, 150);
    S.sb = window.__dsGateSb || (window.__dsGateSb = window.supabase.createClient(SB_URL, SB_KEY));
    S.sb.auth.getSession().then(function (r) {
      var s = r && r.data && r.data.session;
      if (!s) { location.replace('/login.html?next=' + encodeURIComponent(location.pathname)); return; }
      S.uid = s.user.id;
      try { var umd = s.user.user_metadata || {}; S.uname = String(umd.display_name || umd.full_name || umd.name || '').trim().slice(0, 20); } catch (eNm) { S.uname = ''; }   /* 분석 문장의 「이름님」 — 가입 때 적은 이름만(없으면 이름 없이) */
      return loadAll().then(function () { if (resume()) { var ok = S.sessions.some(function (x) { return x.id === S.draft.sid && !x.ended_at; }); if (!ok) { S.draft = null; lsDel(DRAFT_KEY); } } render(); if (X('WK_BODY') && WK_BODY.welcome) setTimeout(WK_BODY.welcome, 900); });
    }).catch(fail);
  }
  document.addEventListener('DOMContentLoaded', function () { bind(); init(); setInterval(pollCom, 10000); });
  window.WK_CORE = { sessVol: sessVol, S: S, esc: esc, toast: toast, sheet: sheet, confirmDlg: confirmDlg, confirmDel: confirmDel, render: render, draw: draw, ACT: ACT, isMissing: isMissing, mins: mins, clock: clock, dstr: dstr, ym: ym, kg: kg, vol: vol, lsGet: lsGet, lsSet: lsSet, lsDel: lsDel, persist: persist, startSession: startSession, dlabel: dlabel, SPORTS: SPORTS, SPORT_KO: SPORT_KO, SPORT_HINT: SPORT_HINT, foot: foot, comErr: comErr, enterCom: enterCom, pubBox: pubBox, readPub: readPub, done: done, elapsed: elapsed, startTick: startTick, sessRow: sessRow, mLabel: mLabel, addM: addM, loadAll: loadAll, onDays: onDays, pad: pad };
  window.__WK = { S: S };
})();
