/* Workout — 내가 만드는 기록 방식(스톱워치 로직) · 구간 기록 · 보고서 항목(합계/평균/최소/최대/수식) · 공유/불러오기
   · 모든 기록은 본인 계정에만 저장됩니다(RLS). 공유는 방식의 이름·구간 구성만 닉네임과 함께 보이며 운동 기록은 공유되지 않습니다.
   · 위치(GPS)는 사용자가 직접 켠 경우에만, 이 기기 안에서 걸은 거리 계산에만 쓰이며 좌표는 저장·전송하지 않습니다(거리 숫자만 저장). */
(function () {
  'use strict';
  var C = window.WK_CORE; if (!C) return;
  var S = C.S, esc = C.esc, ACT = C.ACT, toast = C.toast, sheet = C.sheet, MAIL = '<a href="mailto:admin@datasmith.co.kr">관리팀</a>';
  var SPORTS = C.SPORTS, SPORT_KO = C.SPORT_KO;
  var AGG = { sum: '합계', avg: '평균', min: '최소', max: '최대', count: '횟수', last: '가장 최근' };
  var PER = { month: '이번 보고서 달', '7d': '최근 7일', '30d': '최근 30일', all: '전체 기간' };
  var BUILTIN = { __dur: ['운동 시간', '분'], __cnt: ['운동 횟수', '회'], __vol: ['총 볼륨(헬스)', 'kg'], __sets: ['총 세트(헬스)', '세트'] };
  var FT = { iv: 0, w: null, wl: null };

  function fmt(v) { if (v == null || !isFinite(v)) return '-'; return (Math.round(v * 100) / 100).toLocaleString('ko-KR'); }
  function sanitize(t, n) { return String(t == null ? '' : t).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n); }
  function expand(d) { var st = []; for (var i = 1; i <= d.n; i++) st.push({ n: i + d.unit, f: d.f.map(function (x) { var o = { l: x.l, u: x.u || '', g: x.g || 'sum' }; if (x.p) o.p = 1; return o; }) }); return st; }
  function fieldsOf(fl) { return (fl.steps && fl.steps[0] && fl.steps[0].f) || []; }
  function errMsg(e) {
    var m = String(e && (e.message || e) || '');
    var map = { FLOW_HIDDEN: '신고가 쌓여서 숨겨진 방식입니다', TOO_MANY_FLOWS: '내 방식은 최대 50개까지 만들 수 있습니다', COMMUNITY_OFF: '커뮤니티를 먼저 켜 주세요(관리 → 커뮤니티)', NOT_FOUND: '찾을 수 없습니다' };
    var k = Object.keys(map).filter(function (x) { return m.indexOf(x) >= 0; })[0]; return k ? map[k] : C.comErr(e);
  }

  /* ---------- 불러오기 ---------- */
  function load() {
    var sb = S.sb;
    return Promise.all([sb.from('wk_flows').select('*').order('created_at', { ascending: true }), sb.from('wk_session_metrics').select('*').order('started_at', { ascending: false }).limit(5000)]).then(function (r) {
      S.ext.flow = !r[0].error && !r[1].error;
      S.flows = r[0].error ? [] : (r[0].data || []); S.metrics = r[1].error ? [] : (r[1].data || []);
      if (r[0].error && !C.isMissing(r[0].error)) console.error(r[0].error);
      regSports();
    });
  }
  function miss() { return '<div class="card"><h2>기록 방식 기능을 준비하고 있습니다</h2><p class="sub">아직 준비 중입니다. 준비되면 바로 쓸 수 있습니다. 문의: ' + MAIL + '</p></div>'; }
  function flowsOf(sport) { return S.flows.filter(function (f) { return f.sport === sport; }); }
  function summ(f) { return f.steps.length + String(f.steps[0].n).replace(/^\d+/, '') + ' · ' + fieldsOf(f).map(function (x) { return x.l + (x.u ? '(' + x.u + ')' : ''); }).join(', '); }


  /* ---------- 종목별 그림(헬스의 몸 그림처럼, 다른 종목도 한눈에 알아보도록) ----------
     기본 종목 5개는 그 종목의 경기장 그림, 「기타」와 직접 추가한 종목은 종목을 알 수 없으므로 구간 블록 그림(형식만). */
  function sportArt(sport) {
    var a = 'fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"', g = 'var(--gold)';
    var B = {
      golf: '<path ' + a + ' d="M8 78c20-10 40-12 62-8s46 6 82-4" opacity=".5"/><ellipse cx="112" cy="70" rx="26" ry="7" ' + a + ' opacity=".7"/><path ' + a + ' d="M112 70V22"/><path d="M112 22l24 8-24 8z" fill="' + g + '"/><circle cx="112" cy="70" r="2.4" fill="currentColor"/><circle cx="52" cy="72" r="4" fill="' + g + '"/><path ' + a + ' stroke-dasharray="2 5" d="M56 70c14-22 34-26 52-2" opacity=".7"/>',
      baseball: '<path ' + a + ' d="M80 84L36 48l44-36 44 36z" opacity=".8"/><path ' + a + ' d="M20 48A60 60 0 0 1 140 48" opacity=".4"/><rect x="75" y="79" width="10" height="10" transform="rotate(45 80 84)" fill="' + g + '"/><rect x="119" y="43" width="10" height="10" transform="rotate(45 124 48)" fill="currentColor"/><rect x="75" y="7" width="10" height="10" transform="rotate(45 80 12)" fill="currentColor"/><rect x="31" y="43" width="10" height="10" transform="rotate(45 36 48)" fill="currentColor"/><circle cx="80" cy="50" r="4" ' + a + '/>',
      soccer: '<rect x="10" y="12" width="140" height="72" rx="4" ' + a + ' opacity=".8"/><path ' + a + ' d="M80 12v72" opacity=".8"/><circle cx="80" cy="48" r="13" ' + a + '/><path ' + a + ' d="M10 30h18v36H10M150 30h-18v36h18" opacity=".7"/><circle cx="80" cy="48" r="3.5" fill="' + g + '"/>',
      tennis: '<rect x="14" y="14" width="132" height="68" ' + a + ' opacity=".8"/><path ' + a + ' d="M14 26h132M14 70h132M46 26v44M114 26v44M46 48h68" opacity=".6"/><path d="M80 8v80" stroke="' + g + '" stroke-width="2.4" stroke-linecap="round"/><circle cx="58" cy="38" r="3.5" fill="' + g + '"/>',
      running: '<rect x="12" y="16" width="136" height="64" rx="32" ' + a + ' opacity=".8"/><rect x="24" y="28" width="112" height="40" rx="20" ' + a + ' opacity=".5"/><path d="M44 22h72" stroke="' + g + '" stroke-width="3.2" stroke-linecap="round"/><circle cx="120" cy="22" r="4.5" fill="' + g + '"/><path ' + a + ' d="M80 16v12" opacity=".8"/>'
    };
    var body = B[sport];
    if (!body) { body = ''; for (var i = 0; i < 6; i++) body += '<rect x="' + (14 + i * 23) + '" y="' + (58 - (i % 3) * 12) + '" width="17" height="' + (26 + (i % 3) * 12) + '" rx="4" ' + (i === 2 ? 'fill="' + g + '"' : a + ' opacity=".7"') + '/>'; }
    return '<svg class="spa" viewBox="0 0 160 96" aria-hidden="true">' + body + '</svg>';
  }
  function sportHero(sport) {
    var nm = SPORT_KO[sport] || sport, ds = S.sessions.filter(function (x) { return x.ended_at && x.sport === sport; });
    var sec = ds.reduce(function (a, x) { return a + (x.duration_sec || 0); }, 0), last = ds.length ? ds.slice().sort(function (a, b) { return a.started_at < b.started_at ? 1 : -1; })[0] : null;
    return '<div class="card sph">' + sportArt(sport) + '<div class="sph-t"><b>' + esc(nm) + '</b><div class="sph-s"><span><em>' + ds.length + '</em>회</span><span><em>' + (sec ? C.mins(sec) : '0분') + '</em></span><span>' + (last ? '마지막 <em>' + C.dlabel(last.started_at) + '</em>' : '아직 기록 없음') + '</span></div></div></div>';
  }
  /* 기록 방식 한 장: 이름 + 구간 점(예: 18홀 = 점 18개) + 기록 항목 알약(단위·GPS 표시) + 단추 */
  function flowCard(d, badges, btns) {
    var n = Math.max(1, d.n | 0), cells = '';
    for (var i = 0; i < Math.min(n, 24); i++) cells += '<i></i>';
    return '<div class="flc"><div class="flc-h"><b>' + esc(d.name) + '</b>' + (badges || '') + '</div>'
      + '<div class="flc-seg" aria-hidden="true"><span class="flc-n">' + n + esc(d.unit || '구간') + '</span><span class="flc-dots">' + cells + (n > 24 ? '<em>+' + (n - 24) + '</em>' : '') + '</span></div>'
      + '<div class="flc-f">' + d.f.map(function (x) { return '<span>' + esc(x.l) + (x.u ? '<em>' + esc(x.u) + '</em>' : '') + (x.p ? '<u>GPS</u>' : '') + '</span>'; }).join('') + '</div>'
      + '<div class="flc-b">' + btns + '</div></div>';
  }

  /* ---------- 입력 탭 (타 종목) ---------- */
  function input(sport) {
    var h = '', fl = S.ext.flow ? flowsOf(sport) : [];
    if (S.ext.flow) {
      h += sportHero(sport) + '<h3 class="sec">내 기록 방식</h3>';
      h += fl.length ? '<div class="flcs">' + fl.map(function (f) { return flowCard(defOf(f), '', '<button class="btn pri" data-act="flStart" data-v="' + f.id + '">시작</button>'); }).join('') + '</div>'
        : '<p class="sub">아직 만든 방식이 없습니다. <b>관리</b> 탭에서 예시(골프 18홀 등)를 추가하거나 직접 만들 수 있습니다.</p>';
      h += '<button class="btn" data-act="flGoManage" style="margin:10px 0 14px">+ 방식 만들기·불러오기</button>';
    }
    h += '<h3 class="sec">간단히 스톱워치만</h3><div class="fld"><label for="sp-title">기록 한 줄 (선택)</label><input class="in" id="sp-title" maxlength="40" placeholder="' + esc(C.SPORT_HINT[sport] || '') + '"></div>' + C.pubBox() + '<button class="btn pri" data-act="startSimple" style="width:100%">스톱워치 시작</button><p class="sub" style="margin-top:10px">끝나면 시간과 메모를 저장합니다.</p>';
    return h;
  }
  ACT.flGoManage = function () { S.msport = S.sport; S.tab = 'manage'; C.render(); };
  ACT.flStart = function (b) {
    var f = S.flows.filter(function (x) { return x.id === b.getAttribute('data-v'); })[0]; if (!f) return;
    C.readPub();
    C.startSession(f.sport, [], f.name, [], { flow: { id: f.id, name: f.name, steps: f.steps }, li: 0, lapStart: Date.now(), laps: [], cur: {}, gpsM: 0 });
  };

  /* ---------- 종목별 예시 (종목에 맞는 예시만 보여 줍니다) ---------- */
  var EX = {
    gym: { name: '헬스 가슴 루틴', unit: '세트', n: 3, f: [{ l: '무게', u: 'kg', g: 'max', x: [40, 50, 60] }, { l: '횟수', u: '회', g: 'sum', x: [12, 10, 8] }] },
    golf: { name: '우리 동네 18홀', unit: '홀', n: 18, f: [{ l: '타수', u: '타', g: 'sum', x: [4, 5, 3, 4] }, { l: '걸은 거리', u: 'm', g: 'sum', p: 1, x: [300, 350, 180, 280] }] },
    running: { name: '5km 랩 기록', unit: '랩', n: 5, f: [{ l: '거리', u: 'km', g: 'sum', p: 1, x: [1] }, { l: '심박수', u: 'bpm', g: 'avg', x: [140, 150, 155, 158, 160] }] },
    tennis: { name: '단식 경기', unit: '세트', n: 3, f: [{ l: '내 게임 수', u: '게임', g: 'sum', x: [6, 4, 6] }, { l: '상대 게임 수', u: '게임', g: 'sum', x: [3, 6, 4] }] },
    baseball: { name: '타석 기록', unit: '타석', n: 5, f: [{ l: '안타', u: '개', g: 'sum', x: [1, 0, 1, 0, 1] }, { l: '타점', u: '점', g: 'sum', x: [0, 0, 1, 0, 2] }] },
    soccer: { name: '친선 경기', unit: '하프', n: 2, f: [{ l: '골', u: '골', g: 'sum', x: [1, 0] }, { l: '어시스트', u: '개', g: 'sum', x: [0, 1] }, { l: '뛴 거리', u: 'km', g: 'sum', p: 1, x: [4.5, 4] }] },
    etc: { name: '나의 운동 기록', unit: '동작', n: 5, f: [{ l: '시간', u: '분', g: 'sum', x: [3, 5, 4, 5, 3] }] }
  };
  var EXMORE = {
    '수영': { name: '자유형 2km', unit: '왕복', n: 10, f: [{ l: '거리', u: 'm', g: 'sum', x: [100, 100, 100] }, { l: '시간', u: '분', g: 'sum', x: [2, 2, 3] }] },
    '요가': { name: '요가 30분', unit: '동작', n: 6, f: [{ l: '유지 시간', u: '분', g: 'sum', x: [3, 5, 4, 5, 5, 3] }] },
    '클라이밍': { name: '볼더링', unit: '문제', n: 8, f: [{ l: '난이도', u: '단계', g: 'max', x: [2, 3, 3, 4] }, { l: '성공', u: '회', g: 'sum', x: [1, 1, 0, 1] }] },
    '자전거': { name: '라이딩', unit: '구간', n: 4, f: [{ l: '거리', u: 'km', g: 'sum', p: 1, x: [10, 12, 8, 10] }, { l: '평균 속도', u: 'km/h', g: 'avg', x: [22, 24, 20, 23] }] }
  };
  var EXTRA = { golf: [{ name: '골프 9홀', unit: '홀', n: 9, f: [{ l: '타수', u: '타', g: 'sum', x: [4, 5, 3, 4] }, { l: '걸은 거리', u: 'm', g: 'sum', p: 1, x: [300, 350, 180, 280] }] }] };
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function exFor(sport) {
    var e = EX[sport] || EXMORE[sport]; if (e) return clone(e);
    e = clone(EX.etc); e.name = '나의 ' + (SPORT_KO[sport] || sport) + ' 기록'; return e;
  }
  function presetsFor(sport) { return [exFor(sport)].concat(clone(EXTRA[sport] || [])); }
  var UNIT_SAMPLE = { kg: function (i) { return 40 + 10 * (i % 3); }, '회': function (i) { return 12 - 2 * (i % 3); }, '타': function (i) { return 4 + (i % 2); }, m: function (i) { return 200 + 40 * (i % 4); }, km: function (i) { return 1 + (i % 3) * 0.5; }, '분': function (i) { return 3 + (i % 3); } };
  function sampleOf(x, i) { if (x.x && x.x.length) return x.x[i % x.x.length]; var f = UNIT_SAMPLE[x.u]; return f ? f(i) : 3 + (i % 3); }
  function defOf(f) { return { name: f.name, unit: String(f.steps[0].n).replace(/^\d+/, ''), n: f.steps.length, f: fieldsOf(f) }; }
  function toVals(d) {
    var v = { name: d.name || '', unit: d.unit || '', n: d.n }; for (var i = 0; i < 4; i++) { var x = d.f[i] || {}; v['l' + i] = x.l || ''; v['u' + i] = x.u || ''; v['g' + i] = x.g || 'sum'; v['p' + i] = x.p ? '1' : '0'; } return v;
  }

  /* ---------- 종목 목록(직접 추가한 종목 포함) ---------- */
  var ORIG = [['gym', '헬스'], ['golf', '골프'], ['baseball', '야구'], ['soccer', '축구'], ['tennis', '테니스'], ['running', '러닝'], ['etc', '기타']];
  function hidden() { var h = []; try { h = JSON.parse(C.lsGet('wk-hide') || '[]'); } catch (e) {} return Array.isArray(h) ? h : []; }
  function hideSave(h) { C.lsSet('wk-hide', JSON.stringify(h.slice(-40))); }
  function applyHidden() {
    var h = hidden(); if (h.length) for (var i = SPORTS.length - 1; i >= 0; i--) if (h.indexOf(SPORTS[i][0]) >= 0 && SPORTS.length > 1) SPORTS.splice(i, 1);
    if (!SPORTS.some(function (x) { return x[0] === S.sport; })) S.sport = SPORTS[0][0];
    if (!SPORTS.some(function (x) { return x[0] === S.msport; })) S.msport = SPORTS[0][0];
    if (S.rsport !== 'all' && !SPORTS.some(function (x) { return x[0] === S.rsport; })) S.rsport = 'all';
  }
  function regSports() {
    var seen = {}; SPORTS.forEach(function (x) { seen[x[0]] = 1; }); hidden().forEach(function (k) { seen[k] = 1; });
    var extra = []; S.flows.forEach(function (f) { extra.push(f.sport); }); S.sessions.forEach(function (s) { extra.push(s.sport); });
    var pend = []; try { pend = JSON.parse(C.lsGet('wk-sports') || '[]'); } catch (e) {} if (!Array.isArray(pend)) pend = [];
    extra.concat(pend).forEach(function (k) { if (k && !seen[k] && /^[0-9A-Za-z가-힣 _-]{1,12}$/.test(k)) { seen[k] = 1; SPORTS.push([k, k]); SPORT_KO[k] = k; } });
    applyHidden();
  }
  function pendAdd(k) { var p = []; try { p = JSON.parse(C.lsGet('wk-sports') || '[]'); } catch (e) {} if (p.indexOf(k) < 0) p.push(k); C.lsSet('wk-sports', JSON.stringify(p.slice(-20))); }
  ACT.sportDel = function (b) {
    var k = b.getAttribute('data-v'), nm = SPORT_KO[k] || k;
    if (SPORTS.length <= 1) return toast('종목은 최소 1개가 남아 있어야 합니다', true);
    C.confirmDlg('종목 삭제', '「' + esc(nm) + '」 종목을 내 목록에서 빼시겠습니까?<br>저장된 운동 기록과 만든 기록 방식은 <b>지워지지 않고</b> 보고서에서 그대로 볼 수 있습니다. 종목 추가 화면에서 언제든 되돌릴 수 있습니다.', '삭제', true).then(function (ok) {
      if (!ok) return; if (SPORTS.length <= 1) return;
      var h = hidden(); if (h.indexOf(k) < 0) h.push(k); hideSave(h);
      var p = []; try { p = JSON.parse(C.lsGet('wk-sports') || '[]'); } catch (e) {} if (Array.isArray(p)) C.lsSet('wk-sports', JSON.stringify(p.filter(function (x) { return x !== k; })));
      for (var i = SPORTS.length - 1; i >= 0; i--) if (SPORTS[i][0] === k) SPORTS.splice(i, 1);
      applyHidden(); toast('「' + nm + '」 종목을 삭제했습니다'); C.render();
    });
  };
  ACT.sportAdd = function () {
    var hid = hidden().filter(function (k) { return !SPORTS.some(function (x) { return x[0] === k; }); });
    var back = hid.length ? '<p class="sub" style="margin-top:10px">삭제한 종목 되돌리기</p><div class="chips">' + hid.map(function (k) { var o = ORIG.filter(function (x) { return x[0] === k; })[0]; return '<button type="button" data-m="r:' + esc(k) + '">' + esc(o ? o[1] : k) + '</button>'; }).join('') + '</div>' : '';
    sheet('<h2>종목 추가</h2><p>목록에 없는 종목 이름을 적어 주시길 바랍니다. (예: 수영, 요가, 클라이밍)</p><div class="fld"><input class="in" data-f="n" maxlength="12" placeholder="종목 이름 (한글·영문·숫자 12자 이내)" autocomplete="off"></div><p class="sub">첫 기록 방식을 만들면 종목이 저장됩니다.</p>' + back + '<div class="row"><button class="btn" data-m="cancel">취소</button><button class="btn pri" data-m="ok">추가</button></div>', function (v) {
      var n = String(v.n || '').trim().replace(/\s+/g, ' ');
      if (n.length < 1 || !/^[0-9A-Za-z가-힣 _-]{1,12}$/.test(n)) { toast('한글·영문·숫자 12자 이내로 적어 주시길 바랍니다', true); return false; }
      if (SPORTS.some(function (x) { return x[0] === n || x[1] === n; })) { toast('이미 있는 종목입니다', true); return false; } return true;
    }).then(function (v) {
      if (v && /^r:/.test(v._m || '')) {
        var rk = v._m.slice(2), o = ORIG.filter(function (x) { return x[0] === rk; })[0], h = hidden().filter(function (x) { return x !== rk; }); hideSave(h);
        if (o && !SPORTS.some(function (x) { return x[0] === rk; })) { var at = SPORTS.length; SPORTS.splice(Math.min(at, ORIG.map(function (x) { return x[0]; }).indexOf(rk)), 0, [o[0], o[1]]); SPORT_KO[o[0]] = o[1]; } else if (!o) { pendAdd(rk); }
        regSports(); S.msport = rk; S.sport = rk; toast('종목을 되돌렸습니다'); return C.render();
      }
      if (!v || v._m !== 'ok') return; var n = String(v.n).trim().replace(/\s+/g, ' ');
      pendAdd(n); regSports(); S.msport = n; S.sport = n; toast('종목을 추가했습니다'); C.render();
    });
  };

  /* ---------- 공통 팝업(직접 만든 가벼운 모달) ---------- */
  function modal() {
    var ov = document.createElement('div'); ov.className = 'ov'; ov.style.zIndex = 210; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
    var sh = document.createElement('div'); sh.className = 'sheet'; ov.appendChild(sh); var res, timers = [];
    var p = new Promise(function (r) { res = r; });
    function close() { document.removeEventListener('keydown', key, true); timers.forEach(clearInterval); ov.remove(); res(); }
    function key(e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } }
    ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
    document.addEventListener('keydown', key, true); document.body.appendChild(ov);
    return { box: sh, close: close, done: p, timer: function (f, ms) { var t = setInterval(function () { if (!ov.isConnected) return clearInterval(t); f(); }, ms); timers.push(t); return t; } };
  }

  /* ---------- 미리보기: 만든 방식이 실제로 어떻게 진행되는지 저장 없이 체험 ---------- */
  function previewMount(m, d, opts) {
    opts = opts || {}; var box = m.box, n = d.n, ST = { li: 0, laps: [], t0: Date.now(), done: false }, tm = 0;
    function simSec() { return Math.min(3600, Math.max(60, Math.round((Date.now() - ST.t0) / 1000) * 60)); }
    function eta() {
      var k = ST.laps.length; if (!k) return '구간을 하나 기록하면 예상 종료 시각을 알려 드립니다';
      var avg = ST.laps.reduce(function (a, l) { return a + l.sec; }, 0) / k, left = Math.max(0, (n - ST.li) * avg - simSec());
      return '남은 ' + (n - ST.li) + '구간 · 예상 ' + C.mins(left) + ' 후 (지금까지 평균 ' + C.clock(avg) + ')';
    }
    function head() { return (opts.title ? '<h2>' + esc(opts.title) + '</h2>' : '') + '<p class="sub" style="margin:0 0 10px">저장되지 않는 체험입니다. 미리보기에서는 시간이 빨리 가요(1초 = 1분).</p>'; }
    function runHtml() {
      var cur = { n: (ST.li + 1) + d.unit }, h = head();
      h += '<div class="prog"><i style="width:' + Math.min(100, ST.li / n * 100) + '%"></i></div><div class="exn" style="margin:8px 0"><b>' + esc(d.name) + '</b><span class="sub">' + esc(cur.n) + ' (' + (ST.li + 1) + '/' + n + ')</span></div>';
      h += '<div style="text-align:center;margin:8px 0"><div class="muted">이번 ' + esc(d.unit) + ' 시간</div><div class="num" id="pv-lt" style="font-size:34px;font-weight:700">0:00</div><div class="sub" id="pv-eta">' + esc(eta()) + '</div></div>';
      d.f.forEach(function (x, i) { h += '<div class="fld"><label>' + esc(x.l) + (x.u ? ' (' + esc(x.u) + ')' : '') + (x.p ? ' <span class="sub">· 실제에서는 GPS로 자동 입력 가능</span>' : '') + '</label><input class="in" data-pvf="' + i + '" inputmode="decimal" value="' + sampleOf(x, ST.li) + '"></div>'; });
      h += '<button class="btn pri" data-pv="next" style="width:100%">' + esc(cur.n) + (ST.li >= n - 1 ? ' 기록하고 마치기' : ' 기록하고 다음 ▶') + '</button>';
      h += '<div class="row"><button class="btn" data-pv="fill">예시값으로 끝까지 채우기</button>' + (opts.closeBtn === false ? '' : '<button class="btn" data-pv="close">닫기</button>') + '</div>';
      return h;
    }
    function resHtml() {
      var tot = ST.laps.reduce(function (a, l) { return a + l.sec; }, 0), h = head() + '<h3 class="sec" style="margin-top:0">결과 미리보기</h3><div class="list">' + ST.laps.map(function (l) {
        return '<div class="li"><div><b>' + esc(l.n) + '</b><div class="sub">' + esc(Object.keys(l.vals).map(function (k) { return k + ' ' + fmt(l.vals[k]); }).join(' · ')) + '</div></div><span class="num">' + C.clock(l.sec) + '</span></div>';
      }).join('') + '</div>';
      h += '<h3 class="sec">운동 1회 요약 (보고서에서 쓰는 값)</h3><div class="list">' + d.f.map(function (x) {
        var vs = ST.laps.map(function (l) { return l.vals[x.l]; }).filter(function (v) { return v != null; }), v = reduceVals(vs, x.g || 'sum');
        return '<div class="li"><span>' + esc(x.l) + ' <span class="sub">(전체는 ' + AGG_KO[x.g || 'sum'] + ')</span></span><b class="num">' + fmt(v) + esc(x.u || '') + '</b></div>';
      }).join('') + '<div class="li"><span>총 시간</span><b class="num">' + C.clock(tot) + '</b></div></div>';
      h += '<p class="sub" style="margin-top:8px">이 요약값이 쌓이면 보고서에서 평균·최소·최대·합계를 볼 수 있습니다.</p>';
      h += '<div class="row"><button class="btn" data-pv="again">다시 해보기</button>' + (opts.extra ? '<button class="btn pri" data-pv="extra">' + esc(opts.extra) + '</button>' : '') + (opts.closeBtn === false ? '' : '<button class="btn' + (opts.extra ? '' : ' pri') + '" data-pv="close">닫기</button>') + '</div>';
      return h;
    }
    function draw() {
      box.innerHTML = ST.done ? resHtml() : runHtml();
      if (!ST.done) { ST.t0 = Date.now(); clearInterval(tm); tm = m.timer(function () { var e = box.querySelector('#pv-lt'); if (e) e.textContent = C.clock(simSec()); }, 500); }
    }
    function lap(vals) { ST.laps.push({ n: (ST.li + 1) + d.unit, sec: simSec(), vals: vals }); ST.li++; if (ST.li >= n) ST.done = true; draw(); }
    box.onclick = function (e) {
      var b = e.target.closest('[data-pv]'); if (!b) return; var a = b.getAttribute('data-pv');
      if (a === 'next') { var v = {}; box.querySelectorAll('[data-pvf]').forEach(function (inp) { var x = d.f[+inp.getAttribute('data-pvf')], num = numOrNull(inp.value); if (num != null) v[x.l] = num; }); lap(v); }
      else if (a === 'fill') { while (ST.li < n) { var w = {}; d.f.forEach(function (x) { w[x.l] = sampleOf(x, ST.li); }); ST.laps.push({ n: (ST.li + 1) + d.unit, sec: 240 + (ST.li % 4) * 40, vals: w }); ST.li++; } ST.done = true; draw(); }
      else if (a === 'again') { ST = { li: 0, laps: [], t0: Date.now(), done: false }; draw(); }
      else if (a === 'close') m.close();
      else if (a === 'extra' && opts.onExtra) opts.onExtra();
    };
    draw();
  }
  var AGG_KO = { sum: '합계', avg: '평균', max: '최대', min: '최소', last: '마지막' };
  function openPreview(d, opts) { var m = modal(); previewMount(m, d, opts); return m.done; }

  /* ---------- 튜토리얼 (헬스 예시로 한 단계씩) ---------- */
  var TUT = [
    { t: '기록 방식이란?', d: '운동을 시작해서 끝낼 때까지 <b>어떤 구간을 반복하며 무엇을 적을지</b> 정해 두는 틀입니다. 헬스는 「세트」가 한 구간이고, 세트마다 무게와 횟수를 적습니다. 지금부터 헬스를 예로 한 칸씩 채워 보겠습니다.', set: {} },
    { t: '① 이름 정하기', d: '나중에 알아보기 쉬운 이름을 붙입니다. 예시가 자동으로 채워집니다.', set: { name: '헬스 가슴 루틴' } },
    { t: '② 구간 정하기', d: '헬스에서는 세트 하나가 한 구간입니다. 구간 이름은 「세트」, 개수는 3개로 해 보겠습니다. (골프라면 「홀」 18개처럼 정합니다)', set: { unit: '세트', n: '3' } },
    { t: '③ 기록할 항목 ①', d: '구간마다 적을 값입니다. 세트마다 <b>무게(kg)</b>를 적고, 운동 전체로 모을 땐 가장 무거운 값(<b>최대</b>)을 쓰도록 정합니다.', set: { l0: '무게', u0: 'kg', g0: '전체는 최대' } },
    { t: '④ 기록할 항목 ②', d: '두 번째 항목은 <b>횟수(회)</b>입니다. 전체는 모두 더한 <b>합계</b>로 모읍니다. 항목은 최대 4개까지 만들 수 있습니다.', set: { l1: '횟수', u1: '회', g1: '전체는 합계' } },
    { t: '⑤ 저장하기', d: '다 채웠으면 저장합니다. (연습이라 내 방식 목록에는 넣지 않습니다)', set: {}, save: true },
    { t: '⑥ 미리보기', d: '저장한 방식이 어떻게 진행되는지 직접 눌러 보시길 바랍니다. 구간마다 시간이 자동으로 재지고, 다 끝나면 운동 1회 요약이 나옵니다.', set: {}, preview: true },
    { t: '이제 내 종목으로', d: '같은 순서로 내 종목의 방식을 만들어 보시길 바랍니다. 만들면 바로 미리보기로 확인할 수 있습니다.', set: {}, last: true }
  ];
  var KEYS_ALL = ['name', 'unit', 'n', 'l0', 'u0', 'g0', 'l1', 'u1', 'g1'], FLB = { name: '방식 이름', unit: '구간 이름', n: '구간 수', l0: '항목 1 이름', u0: '단위', g0: '합치는 방법', l1: '항목 2 이름', u1: '단위', g1: '합치는 방법' };
  function tutorial() {
    var m = modal(), i = 0, vals = {}, saved = false, typing = 0;
    function mock(cur) {
      function cell(k) { var on = cur.indexOf(k) >= 0; return '<div class="fld" style="margin:0"><label style="font-size:11px">' + FLB[k] + '</label><div class="in" data-tk="' + k + '" style="display:flex;align-items:center;min-height:40px;font-size:14px;' + (on ? 'border-color:var(--gold);box-shadow:0 0 0 2px rgba(227,201,143,.25)' : '') + '">' + esc(vals[k] || '') + '</div></div>'; }
      return '<div class="card" style="margin:10px 0;padding:12px"><div style="margin-bottom:8px">' + cell('name') + '</div><div class="row" style="gap:8px;margin:0 0 8px"><div style="flex:1">' + cell('unit') + '</div><div style="flex:1">' + cell('n') + '</div></div>'
        + '<div style="border:1px solid var(--hair);border-radius:10px;padding:8px;margin-bottom:8px"><div class="row" style="gap:6px;margin:0 0 6px"><div style="flex:2">' + cell('l0') + '</div><div style="flex:1">' + cell('u0') + '</div></div>' + cell('g0') + '</div>'
        + '<div style="border:1px solid var(--hair);border-radius:10px;padding:8px"><div class="row" style="gap:6px;margin:0 0 6px"><div style="flex:2">' + cell('l1') + '</div><div style="flex:1">' + cell('u1') + '</div></div>' + cell('g1') + '</div></div>';
    }
    function tdef() { return { name: vals.name || EX.gym.name, unit: vals.unit || '세트', n: +vals.n || 3, f: [{ l: '무게', u: 'kg', g: 'max', x: [40, 50, 60] }, { l: '횟수', u: '회', g: 'sum', x: [12, 10, 8] }] }; }
    function show() {
      var s = TUT[i], dots = TUT.map(function (_, k) { return '<i style="display:inline-block;width:' + (k === i ? 18 : 6) + 'px;height:6px;border-radius:3px;margin-right:4px;background:' + (k <= i ? 'var(--gold)' : 'var(--hair2)') + '"></i>'; }).join('');
      var keys = Object.keys(s.set); keys.forEach(function (k) { vals[k] = ''; });
      var h = '<div style="margin-bottom:8px">' + dots + '<span class="sub" style="float:right">' + (i + 1) + ' / ' + TUT.length + '</span></div><h2>' + s.t + '</h2><p>' + s.d + '</p>';
      if (s.preview) { m.box.innerHTML = h + '<div id="tpv"></div>'; var pv = m.box.querySelector('#tpv'); previewMount({ box: pv, timer: m.timer, close: m.close }, tdef(), { closeBtn: false, extra: '다음', onExtra: function () { i++; show(); } }); return; }
      if (s.last) { m.box.innerHTML = h + '<div class="row"><button class="btn" data-tb="skip">닫기</button><button class="btn pri" data-tb="build">내 종목 방식 만들기</button></div>'; return; }
      h += mock(keys) + (s.save ? '<button class="btn pri" data-tb="save" style="width:100%">' + (saved ? '✓ 저장했습니다' : '저장하기') + '</button>' : '') + '<div class="row">' + (i > 0 ? '<button class="btn" data-tb="prev">이전</button>' : '<button class="btn" data-tb="skip">건너뛰기</button>') + '<button class="btn pri" data-tb="next">다음</button></div>';
      m.box.innerHTML = h;
      var queue = []; keys.forEach(function (k) { String(s.set[k]).split('').forEach(function (ch, idx) { queue.push([k, s.set[k], idx + 1]); }); });
      clearInterval(typing); var q = 0;
      typing = m.timer(function () {
        if (q >= queue.length) return clearInterval(typing);
        var it = queue[q++]; vals[it[0]] = it[1].slice(0, it[2]); var el = m.box.querySelector('[data-tk="' + it[0] + '"]'); if (el) el.textContent = vals[it[0]];
      }, 70);
    }
    function finishTyping() { clearInterval(typing); var s = TUT[i]; Object.keys(s.set).forEach(function (k) { vals[k] = s.set[k]; }); }
    m.box.onclick = function (e) {
      var b = e.target.closest('[data-tb]'); if (!b) return; var a = b.getAttribute('data-tb');
      if (a === 'next') { finishTyping(); if (TUT[i].save && !saved) { toast('먼저 「저장하기」를 눌러 보시길 바랍니다', true); return; } i = Math.min(TUT.length - 1, i + 1); show(); }
      else if (a === 'prev') { finishTyping(); i = Math.max(0, i - 1); show(); }
      else if (a === 'save') { finishTyping(); saved = true; b.textContent = '✓ 저장했습니다'; }
      else if (a === 'skip') m.close();
      else if (a === 'build') { m.close(); ACT.flNew(); }
    };
    C.lsSet('wk-ftour', '1'); show();
  }
  ACT.flTour = function () { tutorial(); };

  /* ---------- 관리 탭 (타 종목) ---------- */
  function manage(sport) {
    if (!S.ext.flow) return miss();
    var fl = flowsOf(sport), ps = presetsFor(sport), h = '', nm = SPORT_KO[sport];
    if (!fl.length) {
      h += '<div class="card" style="border-color:var(--gold)"><h2>처음이십니까? 헬스 예시로 만들어 보겠습니다</h2><p class="sub">빈 칸에 예시가 자동으로 채워지는 1분 튜토리얼입니다. 이름 → 구간 → 기록 항목을 정하고, 만든 방식이 어떻게 진행되는지 미리보기까지 해 볼 수 있습니다.</p><button class="btn pri" data-act="flTour" style="width:100%">튜토리얼 시작</button></div>';
      if (!C.lsGet('wk-ftour')) setTimeout(function () { if (S.tab === 'manage' && S.msport === sport && !document.querySelector('.ov') && !C.lsGet('wk-ftour')) tutorial(); }, 400);
    }
    h += sportHero(sport) + '<div class="card"><h2>내 기록 방식 (' + fl.length + ')</h2>';
    h += fl.length ? '<div class="flcs">' + fl.map(function (f) {
      return flowCard(defOf(f), (f.is_public ? ' <span class="badge">공유 중</span>' : '') + (f.source_id ? ' <span class="badge">불러온 방식</span>' : ''),
        '<button class="btn sm" data-act="flPv" data-v="' + f.id + '">미리보기</button><button class="btn sm" data-act="flEdit" data-v="' + f.id + '">수정</button><button class="btn sm" data-act="flPub" data-v="' + f.id + '">' + (f.is_public ? '공유 끄기' : '공유') + '</button><button class="btn sm dng" data-act="flDel" data-v="' + f.id + '">삭제</button>');
    }).join('') + '</div>' : '<p class="sub">아직 만든 방식이 없습니다. 아래 예시로 시작하거나 직접 만들어 보시길 바랍니다.</p>';
    h += '<button class="btn pri" data-act="flNew" style="margin-top:10px;width:100%">+ 방식 직접 만들기</button></div>';
    h += '<div class="card"><div class="wkh"><h2>예시로 시작하기</h2><details class="wki"><summary aria-label="자세히">i</summary><p class="sub">' + esc(nm) + '에 맞는 예시입니다. 「미리보기」로 먼저 체험하고, 마음에 들면 「추가」를 눌러 주시길 바랍니다. 추가한 뒤 자유롭게 고칠 수 있습니다.</p></details></div><div class="flcs">' + ps.map(function (p, i) {
      return flowCard(p, '', '<button class="btn sm" data-act="flPrePv" data-v="' + i + '">미리보기</button><button class="btn sm pri" data-act="flPreset" data-v="' + i + '">추가</button>');
    }).join('') + '</div><button class="btn sm" data-act="flTour" style="margin-top:12px">튜토리얼 보기 (헬스 예시)</button></div>';
    h += '<div class="card"><h2>다른 사람이 만든 방식 불러오기</h2><p class="sub">관리 → 커뮤니티 → 「기록 방식」에서 다른 이용자가 공유한 방식을 내 방식으로 불러올 수 있습니다.</p><button class="btn" data-act="flGoCom">기록 방식 둘러보기</button></div>';
    return h;
  }
  ACT.flGoCom = function () { S.com.sub = 'flows'; C.enterCom(); setTimeout(function () { comLoad(); }, 50); };
  function sportErr(e) { var m = String(e && (e.message || e) || ''); return /sport/i.test(m) && /check|constraint/i.test(m) ? '이 종목 이름은 아직 쓸 수 없어요(종목 추가 기능 준비 중). 기본 종목은 그대로 쓸 수 있습니다' : errMsg(e); }
  function createFlow(d, sport) {
    return S.sb.from('wk_flows').insert({ name: d.name, sport: sport, steps: expand(d) }).select().single().then(function (r) {
      if (r.error) { toast('저장하지 못했습니다 — ' + sportErr(r.error), true); return null; }
      S.flows.push(r.data); regSports(); C.render(); return r.data;
    });
  }
  ACT.flPrePv = function (b) { var d = presetsFor(S.msport)[+b.getAttribute('data-v')]; if (d) openPreview(d, { title: d.name + ' — 미리보기' }); };
  ACT.flPreset = function (b) {
    var d = presetsFor(S.msport)[+b.getAttribute('data-v')]; if (!d) return;
    createFlow(d, S.msport).then(function (f) { if (!f) return; toast('내 방식에 추가했습니다'); openPreview(defOf(f), { title: '등록했습니다. 이렇게 진행됩니다' }); });
  };
  ACT.flPv = function (b) { var f = S.flows.filter(function (x) { return x.id === b.getAttribute('data-v'); })[0]; if (f) openPreview(defOf(f), { title: f.name + ' — 미리보기' }); };

  /* ---------- 방식 만들기·수정 (종목에 맞는 예시가 미리 채워져 있습니다) ---------- */
  function builderHtml(v, edit, sport) {
    var ex = exFor(sport), h = '<h2>' + (edit ? '기록 방식 수정' : '기록 방식 만들기') + ' · ' + esc(SPORT_KO[sport]) + '</h2><p>' + (edit ? '' : '<b>' + esc(SPORT_KO[sport]) + '</b>에 맞는 예시가 채워져 있습니다. 내 운동에 맞게 고쳐 쓰시길 바랍니다. ') + '구간마다 걸린 시간은 자동으로 기록됩니다.</p>';
    h += '<div class="fld"><label>방식 이름</label><input class="in" data-f="name" maxlength="40" placeholder="예: ' + esc(ex.name) + '" value="' + esc(v.name) + '"></div>';
    h += '<div class="row" style="gap:8px"><div class="fld" style="flex:1"><label>구간 이름</label><input class="in" data-f="unit" maxlength="6" placeholder="예: ' + esc(ex.unit) + '" value="' + esc(v.unit) + '"></div><div class="fld" style="flex:1"><label>구간 수 (1~40)</label><input class="in" data-f="n" inputmode="numeric" placeholder="예: ' + ex.n + '" value="' + esc(v.n) + '"></div></div>';
    h += '<p style="margin:8px 0 4px"><b>구간마다 기록할 항목</b> (최대 4개)</p>';
    for (var i = 0; i < 4; i++) {
      var x = ex.f[i] || { l: '', u: '' };
      h += '<div class="fld" style="border:1px solid var(--hair);border-radius:10px;padding:8px;margin-bottom:8px"><div class="row" style="gap:6px;margin:0 0 6px"><input class="in" data-f="l' + i + '" maxlength="14" placeholder="항목 ' + (i + 1) + (x.l ? ' (예: ' + esc(x.l) + ')' : '') + '" value="' + esc(v['l' + i]) + '" style="flex:2"><input class="in" data-f="u' + i + '" maxlength="6" placeholder="' + (x.u ? esc(x.u) : '단위') + '" value="' + esc(v['u' + i]) + '" style="flex:1"></div>'
        + '<div class="row" style="gap:6px;margin:0"><select class="sel" data-f="g' + i + '" aria-label="합치는 방법" style="flex:1">' + ['sum', 'avg', 'max', 'min', 'last'].map(function (k) { return '<option value="' + k + '"' + (v['g' + i] === k ? ' selected' : '') + '>전체는 ' + AGG[k] + '</option>'; }).join('') + '</select>'
        + '<select class="sel" data-f="p' + i + '" aria-label="입력 방식" style="flex:1"><option value="0"' + (v['p' + i] === '1' ? '' : ' selected') + '>직접 입력</option><option value="1"' + (v['p' + i] === '1' ? ' selected' : '') + '>GPS 걸은 거리 자동(선택)</option></select></div></div>';
    }
    return h + '<div class="row"><button class="btn" data-m="cancel">취소</button><button class="btn" data-m="preview">미리보기</button><button class="btn pri" data-m="ok">저장</button></div>';
  }
  function readBuilder(v) {
    var name = sanitize(v.name, 40), unit = sanitize(v.unit, 6) || '구간', n = parseInt(v.n, 10), fs = [], seen = {};
    if (!name) return { err: '방식 이름을 적어 주시길 바랍니다' };
    if (!(n >= 1 && n <= 40)) return { err: '구간 수는 1~40 사이로 적어 주시길 바랍니다' };
    for (var i = 0; i < 4; i++) {
      var l = sanitize(v['l' + i], 14); if (!l) continue; if (seen[l]) return { err: '항목 이름이 겹쳐요: ' + l }; seen[l] = 1;
      var o = { l: l, u: sanitize(v['u' + i], 6), g: ['sum', 'avg', 'max', 'min', 'last'].indexOf(v['g' + i]) >= 0 ? v['g' + i] : 'sum' }; if (v['p' + i] === '1') o.p = 1; fs.push(o);
    }
    if (!fs.length) return { err: '기록할 항목을 1개 이상 적어 주시길 바랍니다' };
    return { name: name, d: { name: name, n: n, unit: unit, f: fs } };
  }
  function openBuilder(vals, ctx) {
    var parsed;
    sheet(builderHtml(vals, !!ctx.flow, ctx.sport), function (v) { parsed = readBuilder(v); if (parsed.err) { toast(parsed.err, true); return false; } return true; }).then(function (v) {
      if (!v || v._m === 'cancel') return;
      parsed = readBuilder(v);
      if (v._m === 'preview') {
        if (parsed.err) { toast(parsed.err, true); return openBuilder(v, ctx); }
        return openPreview(parsed.d, { title: parsed.d.name + ' — 미리보기' }).then(function () { openBuilder(v, ctx); });
      }
      ctx.save(parsed);
    });
  }
  ACT.flNew = function () {
    if (S.flows.length >= 50) return toast('내 방식은 최대 50개까지 만들 수 있습니다', true);
    var sport = S.msport === 'gym' ? S.sport : S.msport; if (!sport || sport === 'gym') sport = 'etc';
    openBuilder(toVals(exFor(sport)), { sport: sport, save: function (p) {
      createFlow(p.d, sport).then(function (f) { if (!f) return; toast('만들었습니다'); openPreview(defOf(f), { title: '등록했습니다. 이렇게 진행됩니다' }); });
    } });
  };
  ACT.flEdit = function (b) {
    var f = S.flows.filter(function (x) { return x.id === b.getAttribute('data-v'); })[0]; if (!f) return;
    openBuilder(toVals(defOf(f)), { sport: f.sport, flow: f, save: function (p) {
      S.sb.from('wk_flows').update({ name: p.name, steps: expand(p.d), updated_at: new Date().toISOString() }).eq('id', f.id).select().single().then(function (r) {
        if (r.error) return toast('저장하지 못했습니다 — ' + errMsg(r.error), true); Object.assign(f, r.data); toast('수정했습니다'); C.render(); openPreview(defOf(f), { title: '수정했습니다. 이렇게 진행됩니다' });
      });
    } });
  };
  ACT.flDel = function (b) {
    var id = b.getAttribute('data-v'); C.confirmDel('이 기록 방식').then(function (ok) {
      if (!ok) return; S.sb.from('wk_flows').delete().eq('id', id).then(function (r) { if (r.error) return toast('삭제하지 못했습니다 — ' + r.error.message, true); S.flows = S.flows.filter(function (x) { return x.id !== id; }); toast('삭제했습니다 (이미 기록한 운동은 그대로입니다)'); C.render(); });
    });
  };
  ACT.flPub = function (b) {
    var f = S.flows.filter(function (x) { return x.id === b.getAttribute('data-v'); })[0]; if (!f) return;
    function go(p) { S.sb.rpc('wk_flow_publish', { p_id: f.id, p_public: p }).then(function (r) { if (r.error) return toast(errMsg(r.error), true); f.is_public = p; toast(p ? '커뮤니티에 공유했습니다' : '공유를 껐습니다'); C.render(); }); }
    if (f.is_public) return go(false);
    C.confirmDlg('이 방식을 공유하시겠습니까?', '<b>방식의 이름·구간 구성·기록 항목</b>이 내 닉네임과 함께 커뮤니티를 켠 다른 이용자에게 보입니다. <b>내 운동 기록은 공유되지 않습니다.</b> 이름에는 개인정보를 쓰지 말아 주시길 바랍니다. 언제든 공유를 끌 수 있고, 이미 불러간 사람의 복사본은 남을 수 있습니다. 커뮤니티가 꺼져 있으면 먼저 켜 주시길 바랍니다.', '공유').then(function (ok) { if (ok) go(true); });
  };

  /* ---------- 커뮤니티: 기록 방식 ---------- */
  function comLoad() {
    if (!S.ext.flow) return Promise.resolve();
    S.ext.pubErr = null;
    return S.sb.rpc('wk_flow_public', { p_sport: S.ext.psport || null, p_q: null }).then(function (r) {
      if (r.error) { S.ext.pubErr = errMsg(r.error); S.ext.pub = []; } else S.ext.pub = r.data || [];
      if (S.tab === 'com' && S.com.sub === 'flows') { var y = window.scrollY; C.render(); window.scrollTo(0, y); }
    });
  }
  function com() {
    if (!S.ext.flow) return miss();
    var ps = S.ext.psport || '', pub = S.ext.pub;
    var h = '<div class="card"><h2>공유된 기록 방식</h2><p class="sub">다른 이용자가 공유한 기록 방식을 내 방식으로 불러와 똑같이 쓸 수 있습니다. 불러온 방식은 내 것이 되어 자유롭게 고칠 수 있습니다. 다른 이용자가 만든 방식이라 안전·정확성은 보장하지 않습니다. 부적절하면 신고해 주시길 바랍니다.</p>';
    h += '<div class="chips" style="margin:8px 0"><button type="button" data-act="flPsport" data-v="" aria-pressed="' + (!ps) + '">전체</button>' + SPORTS.map(function (x) { return '<button type="button" data-act="flPsport" data-v="' + x[0] + '" aria-pressed="' + (ps === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>';
    if (S.ext.pubErr) h += '<p class="sub">' + esc(S.ext.pubErr) + '</p>';
    else if (!pub) h += '<p class="sub">불러오는 중…</p>';
    else if (!pub.length) h += '<p class="sub">아직 공유된 방식이 없습니다. 내가 만든 방식을 공유해 보세요(관리 탭).</p>';
    else h += '<div class="list">' + pub.map(function (f, i) {
      return '<div class="li" style="align-items:flex-start"><div style="min-width:0"><b>' + esc(f.name) + '</b> <span class="badge">' + esc(SPORT_KO[f.sport] || '') + '</span><div class="sub">' + esc(f.nick || '') + ' · ' + esc(summ(f)) + ' · ' + (f.uses || 0) + '명 사용</div></div><div class="row" style="margin:0;flex-wrap:wrap;justify-content:flex-end">'
        + (f.mine ? '<span class="sub">내 방식</span>' : '<button class="btn sm pri" data-act="flImp" data-v="' + f.id + '">불러오기</button><button class="btn sm" data-act="flRep" data-v="' + f.id + '">신고</button>') + '</div></div>';
    }).join('') + '</div>';
    return h + '</div>';
  }
  ACT.flPsport = function (b) { S.ext.psport = b.getAttribute('data-v') || ''; S.ext.pub = null; C.render(); comLoad(); };
  ACT.flImp = function (b) {
    var id = b.getAttribute('data-v');
    S.sb.rpc('wk_flow_import', { p_id: id }).then(function (r) {
      if (r.error) return toast(errMsg(r.error), true);
      return S.sb.from('wk_flows').select('*').order('created_at', { ascending: true }).then(function (q) { if (!q.error) S.flows = q.data || []; toast('내 방식으로 불러왔습니다 — 관리 탭에서 확인해 보시길 바랍니다'); comLoad(); });
    });
  };
  ACT.flRep = function (b) {
    var id = b.getAttribute('data-v');
    C.confirmDlg('이 방식을 신고하시겠습니까?', '부적절한 내용(욕설·개인정보·광고 등)일 때만 신고해 주시길 바랍니다. 서로 다른 3명이 신고하면 자동으로 숨겨집니다.', '신고').then(function (ok) {
      if (!ok) return; S.sb.rpc('wk_flow_report', { p_id: id, p_reason: null }).then(function (r) { if (r.error) return toast(errMsg(r.error), true); toast('신고했습니다'); comLoad(); });
    });
  };

  /* ---------- 진행 화면 ---------- */
  function lapSecNow(D) { return Math.max(0, Math.round((Date.now() - D.lapStart) / 1000)); }
  function gpsField(D) { var fs = D.flow.steps[D.li] ? D.flow.steps[D.li].f : []; for (var i = 0; i < fs.length; i++) if (fs[i].p) return i; return -1; }
  function run() {
    var D = S.draft, st = D.flow.steps, n = st.length, cur = st[D.li], last = D.li >= n - 1, fs = cur.f;
    var h = '<div class="act"><div class="sw"><span class="muted">전체 경과 시간</span><b id="sw" class="num">' + C.clock(C.elapsed()) + '</b>' + (D.pub ? '<span class="badge live" style="margin-top:6px">커뮤니티에 공개 중</span>' : '') + '</div>';
    h += '<div class="prog"><i style="width:' + Math.min(100, D.li / n * 100) + '%"></i></div>';
    h += '<div class="card ph"><div class="exn"><b>' + esc(D.flow.name) + '</b><span class="sub">' + esc(cur.n) + ' (' + (D.li + 1) + '/' + n + ')</span></div>';
    h += lastHint(D);
    h += '<div style="text-align:center;margin:12px 0"><div class="muted">이번 ' + esc(String(cur.n).replace(/^\d+/, '')) + ' 시간</div><div class="num" id="lt" style="font-size:40px;font-weight:700">' + C.clock(lapSecNow(D)) + '</div><div class="sub" id="eta">' + etaText(D) + '</div></div>';
    fs.forEach(function (x, i) {
      var v = D.cur && D.cur[i] != null ? D.cur[i] : '';
      h += '<div class="fld"><label for="fv' + i + '">' + esc(x.l) + (x.u ? ' (' + esc(x.u) + ')' : '') + '</label><input class="in big" id="fv' + i + '" data-fi="' + i + '" inputmode="decimal" autocomplete="off" value="' + esc(v) + '" placeholder="0"></div>';
    });
    var gi = gpsField(D);
    h += gpsBox(D, gi >= 0);
    h += '<button class="btn pri big" data-act="lapNext" style="width:100%">' + (last ? esc(cur.n) + ' 기록하고 마치기' : esc(cur.n) + ' 기록하고 다음 ▶') + '</button>';
    h += '<div class="fld" style="margin-top:12px"><label for="sp-note">메모 (선택)</label><textarea class="in" id="sp-note" rows="2" maxlength="500" placeholder="오늘 운동은 어땠습니까?"></textarea></div>';
    h += '</div><div class="row" style="justify-content:space-between"><button class="btn sm dng" data-act="cancelRun">기록 버리기</button><button class="btn sm" data-act="finish">여기까지만 저장하고 끝내기</button></div>';
    if (D.laps.length) h += '<div class="card"><h2>지난 구간</h2><div class="list">' + D.laps.slice().reverse().slice(0, 6).map(lapRow).join('') + '</div></div>';
    h += '</div>';
    C.draw(h); C.startTick(); startLap();
  }
  function lapRow(l) { return '<div class="li"><div><b>' + esc(l.n) + '</b><div class="sub">' + esc(Object.keys(l.vals).map(function (k) { return k + ' ' + fmt(l.vals[k]); }).join(' · ')) + '</div></div><span class="num">' + C.clock(l.sec) + '</span></div>'; }
  function etaText(D) {
    var n = D.flow.steps.length, k = D.laps.length; if (!k) return '구간을 하나 기록하면 예상 종료 시각을 알려 드립니다';
    var avg = D.laps.reduce(function (a, l) { return a + l.sec; }, 0) / k, left = Math.max(0, (n - D.li) * avg - lapSecNow(D)), end = new Date(Date.now() + left * 1000);
    return '남은 ' + (n - D.li) + '구간 · 예상 ' + C.mins(left) + ' 후 (약 ' + C.pad(end.getHours()) + ':' + C.pad(end.getMinutes()) + ' 종료, 지금까지 평균 ' + C.clock(avg) + ')';
  }
  function startLap() {
    clearInterval(FT.iv);
    FT.iv = setInterval(function () {
      var D = S.draft; if (!D || !D.flow) { clearInterval(FT.iv); gpsStop(); return; }
      var lt = document.getElementById('lt'); if (lt) lt.textContent = C.clock(lapSecNow(D));
      var eta = document.getElementById('eta'); if (eta) eta.textContent = etaText(D);
    }, 1000);
  }
  function numOrNull(t) { if (t == null || t === '') return null; var v = parseFloat(String(t).replace(',', '.')); return isFinite(v) ? v : null; }
  ACT.lapNext = function () {
    var D = S.draft; if (!D) return; var cur = D.flow.steps[D.li], vals = {}, gi = gpsField(D);
    cur.f.forEach(function (x, i) {
      var v = numOrNull(D.cur[i]);
      if (v == null && i === gi && FT.w != null && D.gpsM > 0) v = x.u === 'km' ? Math.round(D.gpsM / 10) / 100 : Math.round(D.gpsM);
      if (v != null) vals[x.l] = Math.max(-1e7, Math.min(1e7, v));
    });
    D.laps.push({ n: cur.n, sec: Math.min(86400, lapSecNow(D)), vals: vals });
    D.cur = {}; D.gpsM = 0; D.li++; D.lapStart = Date.now(); C.persist();
    if (D.li >= D.flow.steps.length) { D.li = D.flow.steps.length - 1; gpsStop(); clearInterval(FT.iv); return ACT.finish(); }
    run();
  };
  function bindInputs() {
    var r = document.getElementById('app'); if (!r || r.__flb) return; r.__flb = 1;
    r.addEventListener('input', function (e) { var t = e.target; if (t && t.getAttribute && t.getAttribute('data-fi') != null && S.draft && S.draft.flow) { S.draft.cur = S.draft.cur || {}; S.draft.cur[t.getAttribute('data-fi')] = t.value; C.persist(); } });
  }
  document.addEventListener('DOMContentLoaded', bindInputs); bindInputs();

  /* ---------- GPS (선택, 이 기기 안에서만) ---------- */
  /* 운동 경로(코스): GPS를 켠 동안 지나간 점을 이 기기에만 모읍니다(서버로 보내지 않음, Pet 산책 코스와 같은 원칙).
     · 진행 중: wk-route-cur · 끝나면: wk-route.<기록 번호> (최근 30개만 보관) · 지도 없이 선으로만 그립니다. */
  var RCUR = 'wk-route-cur', RKEY = 'wk-route.', RIDX = 'wk-route-idx';
  function lsJ(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function lsS(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function routePush(pt) {
    var D = S.draft; if (!D) return;
    var c = lsJ(RCUR); if (!c || c.sid !== D.sid) c = { sid: D.sid, pts: [] };
    if (c.pts.length >= 6000) return;
    c.pts.push([Math.round(pt.lat * 1e5) / 1e5, Math.round(pt.lon * 1e5) / 1e5]);
    if (c.pts.length % 5 === 0 || c.pts.length < 3) lsS(RCUR, c); else FT.rc = c;
    FT.rc = c;
  }
  function routeCommit(sid) {
    var c = FT.rc && FT.rc.sid === sid ? FT.rc : lsJ(RCUR); FT.rc = null;
    try { localStorage.removeItem(RCUR); } catch (e) {}
    if (!c || c.sid !== sid || !c.pts || c.pts.length < 2) return;
    lsS(RKEY + sid, { pts: c.pts, at: Date.now() });
    var ix = lsJ(RIDX) || []; ix = ix.filter(function (x) { return x !== sid; }); ix.push(sid);
    while (ix.length > 30) { var old = ix.shift(); try { localStorage.removeItem(RKEY + old); } catch (e) {} }
    lsS(RIDX, ix);
  }
  function routeLen(pts) { var m = 0; for (var i = 1; i < pts.length; i++) m += hav({ lat: pts[i - 1][0], lon: pts[i - 1][1] }, { lat: pts[i][0], lon: pts[i][1] }); return m; }
  function routeHtml(sid) {
    var r = lsJ(RKEY + sid); if (!r || !r.pts || r.pts.length < 2) return '';
    var P = r.pts, la0 = 90, la1 = -90, lo0 = 180, lo1 = -180;
    P.forEach(function (p) { la0 = Math.min(la0, p[0]); la1 = Math.max(la1, p[0]); lo0 = Math.min(lo0, p[1]); lo1 = Math.max(lo1, p[1]); });
    var k = Math.cos((la0 + la1) / 2 * Math.PI / 180), w = Math.max(1e-6, (lo1 - lo0) * k), h = Math.max(1e-6, la1 - la0), W = 300, H = 180, pad = 14, sc = Math.min((W - pad * 2) / w, (H - pad * 2) / h);
    var ox = (W - w * sc) / 2, oy = (H - h * sc) / 2;
    function xy(p) { return ((p[1] - lo0) * k * sc + ox).toFixed(1) + ',' + ((la1 - p[0]) * sc + oy).toFixed(1); }
    var a = xy(P[0]).split(','), z = xy(P[P.length - 1]).split(','), m = routeLen(P);
    return '<div class="wkrt"><div class="wkrt-h"><b>코스</b><span>' + (m >= 1000 ? (Math.round(m / 10) / 100) + 'km' : Math.round(m) + 'm') + ' · 이 기기에만 저장</span><button type="button" class="btn sm" data-act="routeDel" data-v="' + esc(sid) + '">코스 지우기</button></div>'
      + '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="운동 코스 그림"><polyline points="' + P.map(xy).join(' ') + '" fill="none" stroke="var(--gold)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/><circle cx="' + a[0] + '" cy="' + a[1] + '" r="5" fill="var(--ok)"/><circle cx="' + z[0] + '" cy="' + z[1] + '" r="5" fill="var(--gold)" stroke="var(--surf)" stroke-width="2"/></svg></div>';
  }
  ACT.routeDel = function (b) { var sid = b.getAttribute('data-v'); try { localStorage.removeItem(RKEY + sid); } catch (e) {} var el = b.closest('.wkrt'); if (el) el.remove(); toast('코스를 지웠습니다'); };
  /* 위치 기록 상자: 모든 종목(스톱워치만 쓰는 운동, GPS 항목이 없는 방식 포함)에서 켤 수 있습니다 — 2026-11-12 대표 지시(Pet 산책처럼) */
  function gpsBox(D, hasField) {
    var on = FT.w != null;
    return '<div class="warn" style="margin:6px 0 10px"><div class="row" style="margin:0;justify-content:space-between"><span><b>' + (hasField ? 'GPS로 걸은 거리 재기 (선택)' : '위치 기록 (선택)') + '</b><br><span class="sub" id="gd">' + (on ? '기록 중 · ' + Math.round(D.gpsM || 0) + 'm' : hasField ? '꺼짐 — 직접 입력해도 됩니다' : '꺼짐 — 켜면 이동 거리와 코스를 남깁니다') + '</span></span><button type="button" class="btn sm" data-act="gpsToggle">' + (on ? '끄기' : '켜기') + '</button></div>'
      + (on ? '<p class="sub" style="margin:6px 0 0">화면이 켜져 있는 동안만 기록됩니다.</p>' : '')
      + (C.lsGet('wk-gps-ok2') === '1' ? '<div style="margin-top:6px"><button type="button" class="btn sm" data-act="gpsForget" title="저장해 둔 위치 사용 허용을 지우고 다음에 다시 물어봅니다">위치 허용 해제</button></div>' : '') + '</div>';
  }
  function rr() { if (S.draft && S.draft.flow) run(); else C.render(); }
  function hasGpsField(D) { try { return D.flow.steps.some(function (st) { return (st.f || []).some(function (x) { return x.p; }); }); } catch (e) { return false; } }
  function distMetric(D) { return { session_id: D.sid, sport: D.sport, mkey: '이동 거리', label: '이동 거리', unit: 'km', value: Math.round((D.gpsM || 0) / 10) / 100, started_at: new Date(D.started).toISOString() }; }
  /* 스톱워치만 쓰는 운동을 끝낼 때: 코스는 이 기기에, 이동 거리 숫자만 계정에 남깁니다 */
  function saveSimple(D) {
    try {
      gpsStop(); routeCommit(D.sid);
      if (!D || D.flow || !((D.gpsM || 0) >= 10) || !S.ext.flow) return Promise.resolve(true);
      var m = distMetric(D);
      return Promise.resolve(S.sb.from('wk_session_metrics').upsert([m], { onConflict: 'session_id,mkey' })).then(function (r) {
        if (r && r.error) toast('이동 거리를 저장하지 못했습니다 — ' + r.error.message, true); else S.metrics = [m].concat(S.metrics.filter(function (x) { return x.session_id !== D.sid; }));
        return true;
      }, function () { return true; });
    } catch (e) { return Promise.resolve(true); }
  }
  function gpsStop() {
    if (FT.w != null) { try { navigator.geolocation.clearWatch(FT.w); } catch (e) {} FT.w = null; FT.last = null; }
    if (FT.wl) { try { FT.wl.release(); } catch (e) {} FT.wl = null; }
  }
  function hav(a, b) { var R = 6371000, r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r, x = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) * Math.sin(dLon / 2); return 2 * R * Math.asin(Math.sqrt(x)); }
  function gpsStart() {
    if (!navigator.geolocation) return toast('이 기기는 위치 기능을 지원하지 않습니다. 거리는 직접 적어 주시길 바랍니다', true);
    FT.last = null;
    FT.w = navigator.geolocation.watchPosition(function (p) {
      var D = S.draft; if (!D) return gpsStop();
      if (p.coords.accuracy > 30) return;
      var pt = { lat: p.coords.latitude, lon: p.coords.longitude };
      if (FT.last) { var d = hav(FT.last, pt); if (d >= 5 && d < 400) { D.gpsM = (D.gpsM || 0) + d; FT.last = pt; routePush(pt); C.persist(); var g = document.getElementById('gd'); if (g) g.textContent = '기록 중 · ' + Math.round(D.gpsM) + 'm'; } }
      else { FT.last = pt; routePush(pt); }
    }, function () { gpsStop(); toast('위치를 가져오지 못했습니다(권한을 확인해 주시길 바랍니다). 거리는 직접 적어 주시길 바랍니다', true); if (S.draft) rr(); }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
    try { if (navigator.wakeLock && navigator.wakeLock.request) navigator.wakeLock.request('screen').then(function (l) { FT.wl = l; }).catch(function () {}); } catch (e) {}
  }
  ACT.gpsForget = function () { gpsStop(); try { localStorage.removeItem('wk-gps-ok2'); } catch (e) {} toast('위치 허용을 해제했습니다. 다음에 켤 때 다시 물어보겠습니다'); rr(); };
  ACT.gpsToggle = function () {
    if (FT.w != null) { gpsStop(); return rr(); }
    function on() { gpsStart(); rr(); }
    if (C.lsGet('wk-gps-ok2') === '1') return on();
    C.confirmDlg('위치(GPS) 사용 안내', '거리를 재고 지나간 경로를 남기기 위해 <b>이 기기의 위치</b>를 사용합니다.<ul style="margin:8px 0 0;padding-left:18px"><li>지나간 경로(코스)는 <b>이 기기에만</b> 저장되어 운동 기록에서 그림으로 볼 수 있습니다. <b>서버로 보내지 않으며</b>, 계정에는 계산된 <b>거리 숫자</b>만 저장됩니다.</li><li>코스는 기록마다 「코스 지우기」로 지울 수 있고, 최근 30개만 보관합니다. 다른 기기에서는 보이지 않습니다.</li><li>이 화면이 켜져 있는 동안만 측정하고, 끄기 버튼이나 운동 종료 시 멈춥니다. 화면이 꺼지면 측정이 멈추거나 부정확할 수 있습니다.</li><li>브라우저가 위치 권한을 한 번 물어봅니다. 실제 거리와 차이가 있을 수 있습니다.</li></ul>', '사용하기').then(function (ok) { if (!ok) return; C.lsSet('wk-gps-ok2', '1'); on(); });
  };

  /* ---------- 저장 ---------- */
  function reduceVals(vs, g) {
    if (!vs.length) return null;
    if (g === 'avg') return vs.reduce(function (a, b) { return a + b; }, 0) / vs.length;
    if (g === 'max') return Math.max.apply(null, vs); if (g === 'min') return Math.min.apply(null, vs); if (g === 'last') return vs[vs.length - 1];
    return vs.reduce(function (a, b) { return a + b; }, 0);
  }
  function save(D, dur) {
    gpsStop(); clearInterval(FT.iv);
    routeCommit(D.sid);
    var laps = D.laps || [], sb = S.sb, sport = D.sport, started = new Date(D.started).toISOString();
    var fs = D.flow.steps[0] ? D.flow.steps[0].f : [], ms = [];
    fs.forEach(function (x) {
      var vs = []; laps.forEach(function (l) { if (l.vals[x.l] != null) vs.push(l.vals[x.l]); });
      var v = reduceVals(vs, x.g); if (v != null) ms.push({ session_id: D.sid, sport: sport, mkey: x.l, label: x.l, unit: x.u || null, value: Math.round(v * 1000) / 1000, started_at: started });
    });
    if ((D.gpsM || 0) >= 10 && !hasGpsField(D)) ms.push(distMetric(D));
    if (laps.length) {
      ms.push({ session_id: D.sid, sport: sport, mkey: '구간 수', label: '구간 수', unit: '구간', value: laps.length, started_at: started });
      ms.push({ session_id: D.sid, sport: sport, mkey: '구간 평균 시간', label: '구간 평균 시간', unit: '분', value: Math.round(laps.reduce(function (a, l) { return a + l.sec; }, 0) / laps.length / 6) / 10, started_at: started });
    }
    var rows = laps.map(function (l, i) { return { session_id: D.sid, lap_no: i + 1, label: l.n, duration_sec: l.sec, vals: l.vals }; });
    return sb.from('wk_laps').delete().eq('session_id', D.sid).then(function (r0) {
      if (r0.error) throw r0.error;
      return rows.length ? sb.from('wk_laps').insert(rows) : { error: null };
    }).then(function (r1) {
      if (r1.error) throw r1.error;
      return ms.length ? sb.from('wk_session_metrics').upsert(ms, { onConflict: 'session_id,mkey' }) : { error: null };
    }).then(function (r2) {
      if (r2.error) throw r2.error;
      S.metrics = ms.concat(S.metrics.filter(function (m) { return m.session_id !== D.sid; })); return true;
    }).catch(function (e) { toast('구간 기록을 저장하지 못했습니다 — ' + (e && e.message || e), true); return false; });
  }
  /* 지난번과 비교(참고용): 같은 종목·같은 항목의 바로 앞 운동 값과 견줍니다 — 클라이밍 높이, 러닝 거리처럼 내가 만든 항목 모두 */
  function prevMetric(sport, mkey, sid, before) {
    var c = S.metrics.filter(function (m) { return m.sport === sport && m.mkey === mkey && m.session_id !== sid && (!before || Date.parse(m.started_at) < before); });
    c.sort(function (x, y) { return Date.parse(y.started_at) - Date.parse(x.started_at); }); return c[0] || null;
  }
  function compareHtml(L) {
    try {
      var mine = S.metrics.filter(function (m) { return m.session_id === L.s.id && m.mkey !== '구간 평균 시간'; }), rows = [];
      mine.forEach(function (m) {
        var pv = prevMetric(m.sport, m.mkey, m.session_id, Date.parse(m.started_at)); if (!pv) return;
        var d = Math.round((m.value - pv.value) * 100) / 100, u = m.unit || '';
        rows.push('<li><b>' + esc(m.label) + '</b> ' + fmt(m.value) + esc(u) + ' — 지난번' + (d === 0 ? '과 같습니다.' : '보다 ' + fmt(Math.abs(d)) + esc(u) + ' ' + (d > 0 ? '늘었습니다.' : '줄었습니다.')) + '</li>');
      });
      return rows.length ? '<div class="coach" style="margin-top:12px"><div class="coach-h"><b>지난번과 비교</b><span>참고용</span></div><ul>' + rows.join('') + '</ul></div>' : '';
    } catch (e) { return ''; }
  }
  function lastHint(D) {   /* 시작할 때 한 번: 지난번 기록을 보여 줍니다 */
    try {
      if (D.li > 0 || (D.laps && D.laps.length)) return '';
      var fs = D.flow.steps[0] ? D.flow.steps[0].f : [], t = [], day = null;
      fs.forEach(function (x) { var pv = prevMetric(D.sport, x.l, D.sid); if (pv) { t.push(esc(x.l) + ' ' + fmt(pv.value) + esc(pv.unit || '')); day = day || pv.started_at; } });
      if (!t.length) return ''; var d = new Date(day);
      return '<div class="coach"><div class="coach-h"><b>지난번 기록</b><span>참고용</span></div><p class="sub">' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 · ' + t.join(' · ') + '</p><p class="sub">운동을 마치면 오늘 기록과 비교해 드립니다.</p></div>';
    } catch (e) { return ''; }
  }
  function doneList(L) { return '<div class="list" style="margin:10px 0">' + (L.laps || []).map(lapRow).join('') + '</div>' + compareHtml(L); }
  function sessLine(s) {
    var ms = S.metrics.filter(function (m) { return m.session_id === s.id; }); if (!ms.length) return routeHtml(s.id);
    return '<p class="sub" style="margin-top:8px">' + ms.map(function (m) { return esc(m.label) + ' ' + fmt(+m.value) + (m.unit || ''); }).join(' · ') + '</p>' + routeHtml(s.id);
  }

  /* ---------- 보고서: 값 모으기 · 계산 ---------- */
  function inPeriod(t, per, month) {
    var d = new Date(t), now = Date.now();
    if (per === 'month') return C.ym(d) === month; if (per === '7d') return now - d.getTime() <= 7 * 864e5; if (per === '30d') return now - d.getTime() <= 30 * 864e5; return true;
  }
  function series(sport, key, per, month) {
    var out = [], ds = C.done().filter(function (s) { return (sport === 'all' || s.sport === sport) && inPeriod(s.started_at, per, month); });
    if (key === '__dur') ds.forEach(function (s) { if (s.duration_sec != null) out.push({ t: s.started_at, v: s.duration_sec / 60 }); });
    else if (key === '__cnt') ds.forEach(function (s) { out.push({ t: s.started_at, v: 1 }); });
    else if (key === '__vol' || key === '__sets') {
      var ids = {}; ds.forEach(function (s) { if (s.sport === 'gym') ids[s.id] = s; });
      var by = {}; S.sets.forEach(function (x) { if (ids[x.session_id]) { var o = by[x.session_id] || (by[x.session_id] = { vol: 0, n: 0 }); o.vol += x.reps * x.weight_kg; o.n++; } });
      Object.keys(by).forEach(function (k) { out.push({ t: ids[k].started_at, v: key === '__vol' ? by[k].vol : by[k].n }); });
    } else S.metrics.forEach(function (m) { if ((sport === 'all' || m.sport === sport) && m.mkey === key && inPeriod(m.started_at, per, month)) out.push({ t: m.started_at, v: +m.value }); });
    return out;
  }
  function aggOf(sr, agg) {
    if (!sr.length) return null; var vs = sr.map(function (x) { return x.v; });
    if (agg === 'count') return vs.length; if (agg === 'avg') return vs.reduce(function (a, b) { return a + b; }, 0) / vs.length;
    if (agg === 'min') return Math.min.apply(null, vs); if (agg === 'max') return Math.max.apply(null, vs);
    if (agg === 'last') { var b = sr[0]; sr.forEach(function (x) { if (new Date(x.t) > new Date(b.t)) b = x; }); return b.v; }
    return vs.reduce(function (a, b) { return a + b; }, 0);
  }
  function evalDef(d, month) {
    var a = aggOf(series(d.sport, d.a.m, d.period, month), d.a.agg); if (a == null) return null;
    if (!d.op) return a;
    var b = d.b && d.b.c != null ? d.b.c : (d.b ? aggOf(series(d.sport, d.b.m, d.period, month), d.b.agg) : null); if (b == null) return null;
    var r = d.op === '+' ? a + b : d.op === '-' ? a - b : d.op === '*' ? a * b : (b === 0 ? null : a / b);
    return r != null && isFinite(r) ? r : null;
  }
  function metricList(sport) {
    var seen = {}, out = [];
    S.metrics.forEach(function (m) { if ((sport === 'all' || m.sport === sport) && !seen[m.mkey]) { seen[m.mkey] = 1; out.push({ k: m.mkey, l: m.label, u: m.unit || '' }); } });
    var base = [{ k: '__dur', l: BUILTIN.__dur[0], u: '분' }, { k: '__cnt', l: BUILTIN.__cnt[0], u: '회' }];
    if (sport === 'gym' || sport === 'all') base.push({ k: '__vol', l: BUILTIN.__vol[0], u: 'kg' }, { k: '__sets', l: BUILTIN.__sets[0], u: '세트' });
    return base.concat(out);
  }
  function metricInfo(k, sport) { var m = metricList(sport).filter(function (x) { return x.k === k; })[0]; if (m) return m; if (BUILTIN[k]) return { k: k, l: BUILTIN[k][0], u: BUILTIN[k][1] }; return { k: k, l: k, u: '' }; }

  function defs() {
    if (S.ext.flow) return S.plan && Array.isArray(S.plan.report_defs) ? S.plan.report_defs : [];
    try { var a = JSON.parse(C.lsGet('wk-repdefs') || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
  }
  function saveDefs(arr) {
    if (!S.ext.flow) { C.lsSet('wk-repdefs', JSON.stringify(arr)); return Promise.resolve(true); }
    var pl = S.plan || {};
    return S.sb.from('wk_plans').upsert({ days_per_week: pl.days_per_week || 3, split: pl.split || [], report_defs: arr, updated_at: new Date().toISOString() }, { onConflict: 'user_id' }).select().single().then(function (r) {
      if (r.error) { toast('저장하지 못했습니다 — ' + r.error.message, true); return false; } S.plan = r.data; return true;
    });
  }
  function report(month, rs, ss) {
    var h = '', per = 'month';
    if (rs !== 'all' && rs !== 'gym') {
      var ml = metricList(rs).filter(function (m) { return m.k === '__dur' || (m.k.indexOf('__') !== 0 && m.k !== '구간 수' && m.k !== '구간 평균 시간'); });
      var cards = ml.map(function (m) {
        var sr = series(rs, m.k, 'month', month); if (!sr.length) return '';
        var u = m.u ? esc(m.u) : '';
        return '<div class="kpi"><div class="l">' + esc(m.l) + ' 평균</div><div class="v num">' + fmt(aggOf(sr, 'avg')) + u + '</div><div class="s">최소 ' + fmt(aggOf(sr, 'min')) + ' · 최대 ' + fmt(aggOf(sr, 'max')) + ' · 합계 ' + fmt(aggOf(sr, 'sum')) + ' · ' + sr.length + '회</div></div>';
      }).join('');
      h += '<div class="card"><h2>' + esc(SPORT_KO[rs]) + ' 분석 (이번 달)</h2>' + (cards ? '<div class="kpis">' + cards + '</div><p class="sub" style="margin-top:8px">기록 방식에서 정한 항목을 운동 1회마다 요약해서 낸 평균·최소·최대·합계입니다.</p>' : '<p class="sub">이 달에는 아직 볼 값이 없습니다. 기록 방식(관리 탭)으로 구간 기록을 쌓으면 평균·최소·최대가 자동으로 나옵니다.</p>') + '</div>';
    }
    var ds = defs().filter(function (d) { return rs === 'all' || d.sport === rs || d.sport === 'all'; });
    h += '<div class="card"><h2>내 보고서 항목</h2><p class="sub">보고 싶은 값과 계산 방법(합계·평균·최소·최대·횟수·가장 최근, 두 값의 수식)을 직접 정합니다.</p>';
    if (ds.length) h += '<div class="kpis">' + defs().map(function (d, i) {
      if (!(rs === 'all' || d.sport === rs || d.sport === 'all')) return '';
      var v = evalDef(d, month), mi = metricInfo(d.a.m, d.sport);
      return '<div class="kpi tap" tabindex="0" role="button" data-act="rdEdit" data-v="' + i + '"><div class="l">' + esc(d.label) + '</div><div class="v num">' + fmt(v) + (v != null && d.u ? esc(d.u) : '') + '</div><div class="s">' + esc(describe(d)) + (v == null ? ' · 값 없음' : '') + '</div></div>';
    }).join('') + '</div>';
    h += '<button class="btn" data-act="rdAdd" style="margin-top:10px">+ 항목 추가</button></div>';
    return h;
  }
  function describe(d) {
    var a = metricInfo(d.a.m, d.sport).l + ' ' + AGG[d.a.agg], s = a;
    if (d.op) s += ' ' + ({ '+': '+', '-': '−', '*': '×', '/': '÷' })[d.op] + ' ' + (d.b.c != null ? fmt(d.b.c) : metricInfo(d.b.m, d.sport).l + ' ' + AGG[d.b.agg]);
    return (SPORT_KO[d.sport] || '전체') + ' · ' + s + ' · ' + PER[d.period];
  }
  function mOpts(sport, sel) { return metricList(sport).map(function (m) { return '<option value="' + esc(m.k) + '"' + (sel === m.k ? ' selected' : '') + '>' + esc(m.l) + (m.u ? ' (' + esc(m.u) + ')' : '') + '</option>'; }).join(''); }
  function aOpts(sel) { return Object.keys(AGG).map(function (k) { return '<option value="' + k + '"' + (sel === k ? ' selected' : '') + '>' + AGG[k] + '</option>'; }).join(''); }
  function defForm(sport, d) {
    d = d || { label: '', a: { m: '__dur', agg: 'avg' }, period: 'month', u: '' };
    var h = '<h2>' + (d.id ? '보고서 항목 수정' : '보고서 항목 추가') + ' · ' + esc(SPORT_KO[sport] || '전체') + '</h2><p>값은 운동 1회의 요약값(예: 라운딩 총 걸은 거리)을 기준으로 계산합니다.</p>';
    h += '<div class="fld"><label>항목 이름</label><input class="in" data-f="label" maxlength="30" placeholder="예: 평균 라운딩 거리" value="' + esc(d.label) + '"></div>';
    h += '<div class="fld"><label>어떤 값을</label><select class="sel" data-f="am">' + mOpts(sport, d.a.m) + '</select></div><div class="fld"><label>계산 방식</label><select class="sel" data-f="aa">' + aOpts(d.a.agg) + '</select></div>';
    h += '<div class="fld"><label>기간</label><select class="sel" data-f="per">' + Object.keys(PER).map(function (k) { return '<option value="' + k + '"' + (d.period === k ? ' selected' : '') + '>' + PER[k] + '</option>'; }).join('') + '</select></div>';
    h += '<div class="fld"><label>단위 (선택)</label><input class="in" data-f="u" maxlength="8" placeholder="예: km" value="' + esc(d.u || '') + '"></div>';
    h += '<details class="dt"' + (d.op ? ' open' : '') + '><summary>수식으로 두 값 계산하기 (선택)</summary><div class="fld" style="margin-top:8px"><label>연산</label><select class="sel" data-f="op"><option value="">사용 안 함</option>' + [['+', '더하기 +'], ['-', '빼기 −'], ['*', '곱하기 ×'], ['/', '나누기 ÷']].map(function (o) { return '<option value="' + o[0] + '"' + (d.op === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div>'
      + '<div class="fld"><label>두 번째 값</label><select class="sel" data-f="bm">' + mOpts(sport, d.b && d.b.m) + '</select></div><div class="fld"><label>두 번째 값 계산</label><select class="sel" data-f="ba">' + aOpts(d.b && d.b.agg || 'sum') + '</select></div>'
      + '<div class="fld"><label>또는 숫자로 계산 (비우면 위 값 사용)</label><input class="in" data-f="bc" inputmode="decimal" placeholder="예: 1000" value="' + (d.b && d.b.c != null ? d.b.c : '') + '"></div><p class="sub">예: 걸은 거리 합계 ÷ 운동 횟수 합계 = 1회 평균</p></details>';
    h += '<div class="row">' + (d.id ? '<button class="btn dng" data-m="del">삭제</button>' : '<button class="btn" data-m="cancel">취소</button>') + '<button class="btn pri" data-m="ok">저장</button></div>';
    return h;
  }
  function readDef(v, sport, old) {
    var label = sanitize(v.label, 30); if (!label) { toast('항목 이름을 적어 주시길 바랍니다', true); return null; }
    var d = { id: old && old.id || ('r' + Date.now().toString(36)), label: label, sport: sport, a: { m: v.am, agg: AGG[v.aa] ? v.aa : 'avg' }, period: PER[v.per] ? v.per : 'month', u: sanitize(v.u, 8) };
    if (['+', '-', '*', '/'].indexOf(v.op) >= 0) { var c = numOrNull(v.bc); d.op = v.op; d.b = c != null ? { c: c } : { m: v.bm, agg: AGG[v.ba] ? v.ba : 'sum' }; }
    return d;
  }
  function editDef(sport, idx) {
    var arr = defs().slice(), old = idx != null ? arr[idx] : null;
    sheet(defForm(sport, old), function (v) { return v._m === 'del' || !!readDef(v, sport, old); }).then(function (v) {
      if (!v) return;
      if (v._m === 'del') return C.confirmDel('이 보고서 항목').then(function (ok) { if (!ok) return; arr.splice(idx, 1); saveDefs(arr).then(function (k) { if (k) { toast('삭제했습니다'); C.render(); } }); });
      if (v._m !== 'ok') return; var d = readDef(v, sport, old); if (!d) return;
      if (old) arr[idx] = d; else { if (arr.length >= 40) return toast('항목은 최대 40개까지 만들 수 있습니다', true); arr.push(d); }
      saveDefs(arr).then(function (k) { if (k) { toast('저장했습니다'); C.render(); } });
    });
  }
  ACT.rdAdd = function () {
    var sp = S.rsport === 'all' ? null : S.rsport;
    if (sp) return editDef(sp, null);
    sheet('<h2>어떤 종목의 항목입니까?</h2><div class="fld"><select class="sel" data-f="sp">' + SPORTS.map(function (x) { return '<option value="' + x[0] + '">' + x[1] + '</option>'; }).join('') + '</select></div><div class="row"><button class="btn" data-m="cancel">취소</button><button class="btn pri" data-m="ok">다음</button></div>').then(function (v) { if (v && v._m === 'ok') editDef(v.sp, null); });
  };
  ACT.rdEdit = function (b) { var i = +b.getAttribute('data-v'), d = defs()[i]; if (d) editDef(d.sport, i); };

  /* ---------- 백업 ---------- */
  function exportExt() {
    var sb = S.sb;
    function q(t, o) { return sb.from(t).select('*').then(function (r) { return r.error ? [] : (r.data || []); }, function () { return []; }); }
    return Promise.all([q('wk_flows'), q('wk_laps'), q('wk_session_metrics'), window.WK_BODY ? WK_BODY.exportExt() : Promise.resolve({})]).then(function (r) {
      return Object.assign({ flows: r[0].map(function (f) { return { id: f.id, name: f.name, sport: f.sport, steps: f.steps }; }), laps: r[1], metrics: r[2], report_defs: defs() }, r[3]);
    });
  }
  function importExt(x) {
    if (!x || typeof x !== 'object') return Promise.resolve();
    var sb = S.sb, uid = S.uid;
    function chunk(t, rows, conf) { var p = Promise.resolve(); for (var i = 0; i < rows.length; i += 400) (function (part) { p = p.then(function () { return sb.from(t).upsert(part, { onConflict: conf }); }); })(rows.slice(i, i + 400)); return p; }
    var p = Promise.resolve();
    if (S.ext.flow) {
      p = p.then(function () { return chunk('wk_flows', (x.flows || []).slice(0, 50).map(function (f) { return { id: f.id, user_id: uid, name: sanitize(f.name, 40), sport: f.sport, steps: f.steps }; }), 'id'); });
      p = p.then(function () { return chunk('wk_laps', (x.laps || []).map(function (l) { return { id: l.id, session_id: l.session_id, user_id: uid, lap_no: l.lap_no, label: l.label, duration_sec: l.duration_sec, vals: l.vals, note: l.note }; }), 'id'); });
      p = p.then(function () { return chunk('wk_session_metrics', (x.metrics || []).map(function (m) { return { session_id: m.session_id, user_id: uid, sport: m.sport, mkey: m.mkey, label: m.label, unit: m.unit, value: m.value, started_at: m.started_at }; }), 'session_id,mkey'); });
      if (Array.isArray(x.report_defs) && x.report_defs.length) p = p.then(function () { return saveDefs(x.report_defs.slice(0, 40)); });
    }
    if (window.WK_BODY) p = p.then(function () { return WK_BODY.importExt(x); });
    return p.catch(function () {});
  }

  window.WK_FLOW = { gpsBox: function (D) { return gpsBox(D, false); }, saveSimple: saveSimple, routeHtml: routeHtml, compareHtml: compareHtml, load: load, input: input, manage: manage, com: com, comLoad: comLoad, run: run, save: save, noteVal: function () { return null; }, doneList: doneList, sessLine: sessLine, report: report, exportExt: exportExt, importExt: importExt, _eval: evalDef, _series: series, _expand: expand, tutorial: tutorial, regSports: regSports };
})();
