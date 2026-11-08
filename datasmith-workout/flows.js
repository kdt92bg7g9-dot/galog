/* DATASMITH Workout — 내가 만드는 기록 방식(스톱워치 로직) · 구간 기록 · 보고서 항목(합계/평균/최소/최대/수식) · 공유/불러오기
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
  var PRESETS = [
    { name: '골프 18홀', sport: 'golf', unit: '홀', n: 18, f: [{ l: '타수', u: '타', g: 'sum' }, { l: '걸은 거리', u: 'm', g: 'sum', p: 1 }] },
    { name: '골프 9홀', sport: 'golf', unit: '홀', n: 9, f: [{ l: '타수', u: '타', g: 'sum' }, { l: '걸은 거리', u: 'm', g: 'sum', p: 1 }] },
    { name: '러닝 랩 기록', sport: 'running', unit: '랩', n: 5, f: [{ l: '거리', u: 'km', g: 'sum', p: 1 }] },
    { name: '테니스 세트', sport: 'tennis', unit: '세트', n: 3, f: [{ l: '내 게임 수', u: '게임', g: 'sum' }, { l: '상대 게임 수', u: '게임', g: 'sum' }] },
    { name: '야구 타석 기록', sport: 'baseball', unit: '타석', n: 5, f: [{ l: '안타(1/0)', u: '개', g: 'sum' }, { l: '타점', u: '점', g: 'sum' }] },
    { name: '축구 전·후반', sport: 'soccer', unit: '하프', n: 2, f: [{ l: '골', u: '골', g: 'sum' }, { l: '어시스트', u: '개', g: 'sum' }, { l: '뛴 거리', u: 'km', g: 'sum', p: 1 }] }
  ];
  var FT = { iv: 0, w: null, wl: null };

  function fmt(v) { if (v == null || !isFinite(v)) return '-'; return (Math.round(v * 100) / 100).toLocaleString('ko-KR'); }
  function sanitize(t, n) { return String(t == null ? '' : t).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n); }
  function expand(d) { var st = []; for (var i = 1; i <= d.n; i++) st.push({ n: i + d.unit, f: d.f.map(function (x) { var o = { l: x.l, u: x.u || '', g: x.g || 'sum' }; if (x.p) o.p = 1; return o; }) }); return st; }
  function fieldsOf(fl) { return (fl.steps && fl.steps[0] && fl.steps[0].f) || []; }
  function errMsg(e) {
    var m = String(e && (e.message || e) || '');
    var map = { FLOW_HIDDEN: '신고가 쌓여 숨김 처리된 방식입니다', TOO_MANY_FLOWS: '내 방식은 최대 50개까지 만들 수 있어요', COMMUNITY_OFF: '커뮤니티를 먼저 켜 주세요(커뮤니티 탭)', NOT_FOUND: '찾을 수 없습니다' };
    var k = Object.keys(map).filter(function (x) { return m.indexOf(x) >= 0; })[0]; return k ? map[k] : C.comErr(e);
  }

  /* ---------- 불러오기 ---------- */
  function load() {
    var sb = S.sb;
    return Promise.all([sb.from('wk_flows').select('*').order('created_at', { ascending: true }), sb.from('wk_session_metrics').select('*').order('started_at', { ascending: false }).limit(5000)]).then(function (r) {
      S.ext.flow = !r[0].error && !r[1].error;
      S.flows = r[0].error ? [] : (r[0].data || []); S.metrics = r[1].error ? [] : (r[1].data || []);
      if (r[0].error && !C.isMissing(r[0].error)) console.error(r[0].error);
    });
  }
  function miss() { return '<div class="card"><h2>기록 방식 기능을 준비하는 중입니다</h2><p class="sub">아직 준비되지 않았습니다. 준비가 끝나면 바로 이용할 수 있습니다. 문의: ' + MAIL + '</p></div>'; }
  function flowsOf(sport) { return S.flows.filter(function (f) { return f.sport === sport; }); }
  function summ(f) { return f.steps.length + '구간 · ' + fieldsOf(f).map(function (x) { return x.l + (x.u ? '(' + x.u + ')' : ''); }).join(', '); }

  /* ---------- 입력 탭 (타 종목) ---------- */
  function input(sport) {
    var h = '', fl = S.ext.flow ? flowsOf(sport) : [];
    if (S.ext.flow) {
      h += '<h3 class="sec">내 기록 방식</h3>';
      h += fl.length ? '<div class="list">' + fl.map(function (f) { return '<div class="li"><div><b>' + esc(f.name) + '</b><div class="sub">' + esc(summ(f)) + '</div></div><button class="btn sm pri" data-act="flStart" data-v="' + f.id + '">시작</button></div>'; }).join('') + '</div>'
        : '<p class="sub">아직 만든 방식이 없어요. <b>관리</b> 탭에서 예시(골프 18홀 등)를 추가하거나 직접 만들 수 있어요.</p>';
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

  /* ---------- 관리 탭 (타 종목) ---------- */
  function manage(sport) {
    if (!S.ext.flow) return miss();
    var fl = flowsOf(sport), ps = PRESETS.filter(function (p) { return p.sport === sport; }), h = '';
    h += '<div class="card"><h2>' + esc(SPORT_KO[sport]) + ' · 내 기록 방식 (' + fl.length + ')</h2><p class="sub">경기·운동이 시작해서 끝날 때까지 <b>어떤 구간(홀·랩·세트…)마다 무엇을 기록할지</b> 직접 정합니다. 구간마다 걸린 시간은 자동으로 재요.</p>';
    h += fl.length ? '<div class="list">' + fl.map(function (f) {
      return '<div class="li" style="align-items:flex-start"><div style="min-width:0"><b>' + esc(f.name) + '</b>' + (f.is_public ? ' <span class="badge">공유 중</span>' : '') + (f.source_id ? ' <span class="badge">불러온 방식</span>' : '') + '<div class="sub">' + esc(summ(f)) + '</div></div><div class="row" style="margin:0;flex-wrap:wrap;justify-content:flex-end"><button class="btn sm" data-act="flEdit" data-v="' + f.id + '">수정</button><button class="btn sm" data-act="flPub" data-v="' + f.id + '">' + (f.is_public ? '공유 끄기' : '공유') + '</button><button class="btn sm dng" data-act="flDel" data-v="' + f.id + '">삭제</button></div></div>';
    }).join('') + '</div>' : '<p class="sub">아직 없습니다.</p>';
    h += '<button class="btn pri" data-act="flNew" style="margin-top:10px">+ 방식 직접 만들기</button></div>';
    if (ps.length) h += '<div class="card"><h2>예시로 시작하기</h2><p class="sub">누르면 내 방식에 추가돼요. 추가한 뒤 자유롭게 수정할 수 있어요.</p><div class="list">' + ps.map(function (p, i) { return '<div class="li"><div><b>' + esc(p.name) + '</b><div class="sub">' + p.n + p.unit + ' · ' + esc(p.f.map(function (x) { return x.l; }).join(', ')) + '</div></div><button class="btn sm" data-act="flPreset" data-v="' + PRESETS.indexOf(p) + '">추가</button></div>'; }).join('') + '</div></div>';
    h += '<div class="card"><h2>다른 사람이 만든 방식 불러오기</h2><p class="sub">커뮤니티 탭 → 「기록 방식」에서 다른 이용자가 공유한 방식을 내 방식으로 가져올 수 있어요.</p><button class="btn" data-act="flGoCom">기록 방식 둘러보기</button></div>';
    h += '<div class="card"><h2>참고: 헬스는 이렇게 동작해요</h2><p class="sub">종목 고르기 → 세트마다 무게 입력 → 횟수 세기 → 쉬는 시간 → 다음 세트. 같은 방식으로 내 종목의 <b>구간</b>(예: 골프 1~18홀)을 정하고, 구간마다 <b>기록 항목</b>(예: 타수, 걸은 거리)을 정하면 시작부터 끝까지 그대로 진행돼요.</p></div>';
    return h;
  }
  ACT.flGoCom = function () { S.com.sub = 'flows'; C.enterCom(); setTimeout(function () { comLoad(); }, 50); };
  ACT.flPreset = function (b) {
    var p = PRESETS[+b.getAttribute('data-v')]; if (!p) return;
    S.sb.from('wk_flows').insert({ name: p.name, sport: p.sport, steps: expand(p) }).select().single().then(function (r) {
      if (r.error) return toast('추가하지 못했습니다 — ' + errMsg(r.error), true); S.flows.push(r.data); toast('내 방식에 추가했습니다'); C.render();
    });
  };
  function builderHtml(f) {
    var sp = f ? f.sport : S.msport, st = f ? f.steps : null, fs = f ? fieldsOf(f) : [{ l: '', u: '', g: 'sum' }], unit = f && st[0] ? String(st[0].n).replace(/^\d+/, '') : '구간';
    var h = '<h2>' + (f ? '기록 방식 수정' : '기록 방식 만들기') + '</h2><p>구간은 같은 모양으로 반복돼요(예: 골프 18홀 = 홀 18개). 구간마다 걸린 시간은 자동으로 기록됩니다.</p>';
    h += '<div class="fld"><label>방식 이름</label><input class="in" data-f="name" maxlength="40" placeholder="예: 우리 동네 18홀" value="' + esc(f ? f.name : '') + '"></div>';
    h += '<div class="row" style="gap:8px"><div class="fld" style="flex:1"><label>구간 이름</label><input class="in" data-f="unit" maxlength="6" placeholder="홀·랩·세트" value="' + esc(unit) + '"></div><div class="fld" style="flex:1"><label>구간 수 (1~40)</label><input class="in" data-f="n" inputmode="numeric" value="' + (st ? st.length : 18) + '"></div></div>';
    h += '<p style="margin:8px 0 4px"><b>구간마다 기록할 항목</b> (최대 4개)</p>';
    for (var i = 0; i < 4; i++) {
      var x = fs[i] || { l: '', u: '', g: 'sum' };
      h += '<div class="fld" style="border:1px solid var(--hair);border-radius:10px;padding:8px;margin-bottom:8px"><div class="row" style="gap:6px;margin:0 0 6px"><input class="in" data-f="l' + i + '" maxlength="14" placeholder="항목 ' + (i + 1) + ' 이름 (예: 타수)" value="' + esc(x.l) + '" style="flex:2"><input class="in" data-f="u' + i + '" maxlength="6" placeholder="단위" value="' + esc(x.u) + '" style="flex:1"></div>'
        + '<div class="row" style="gap:6px;margin:0"><select class="sel" data-f="g' + i + '" aria-label="합치는 방법" style="flex:1">' + ['sum', 'avg', 'max', 'min', 'last'].map(function (k) { return '<option value="' + k + '"' + (x.g === k ? ' selected' : '') + '>전체는 ' + AGG[k] + '</option>'; }).join('') + '</select>'
        + '<select class="sel" data-f="p' + i + '" aria-label="입력 방식" style="flex:1"><option value="0"' + (x.p ? '' : ' selected') + '>직접 입력</option><option value="1"' + (x.p ? ' selected' : '') + '>GPS 걸은 거리 자동(선택)</option></select></div></div>';
    }
    return h + '<div class="row"><button class="btn" data-m="cancel">취소</button><button class="btn pri" data-m="ok">저장</button></div>';
  }
  function readBuilder(v) {
    var name = sanitize(v.name, 40), unit = sanitize(v.unit, 6) || '구간', n = parseInt(v.n, 10), fs = [], seen = {};
    if (!name) return { err: '방식 이름을 입력해 주세요' };
    if (!(n >= 1 && n <= 40)) return { err: '구간 수는 1~40 사이로 입력해 주세요' };
    for (var i = 0; i < 4; i++) {
      var l = sanitize(v['l' + i], 14); if (!l) continue; if (seen[l]) return { err: '항목 이름이 겹칩니다: ' + l }; seen[l] = 1;
      var o = { l: l, u: sanitize(v['u' + i], 6), g: ['sum', 'avg', 'max', 'min', 'last'].indexOf(v['g' + i]) >= 0 ? v['g' + i] : 'sum' }; if (v['p' + i] === '1') o.p = 1; fs.push(o);
    }
    if (!fs.length) return { err: '기록할 항목을 1개 이상 적어 주세요' };
    return { name: name, d: { n: n, unit: unit, f: fs } };
  }
  ACT.flNew = function () {
    if (S.flows.length >= 50) return toast('내 방식은 최대 50개까지 만들 수 있어요', true);
    var parsed;
    sheet(builderHtml(null), function (v) { parsed = readBuilder(v); if (parsed.err) { toast(parsed.err, true); return false; } return true; }).then(function (v) {
      if (!v || v._m !== 'ok') return;
      S.sb.from('wk_flows').insert({ name: parsed.name, sport: S.msport, steps: expand(parsed.d) }).select().single().then(function (r) {
        if (r.error) return toast('저장하지 못했습니다 — ' + errMsg(r.error), true); S.flows.push(r.data); toast('만들었습니다'); C.render();
      });
    });
  };
  ACT.flEdit = function (b) {
    var f = S.flows.filter(function (x) { return x.id === b.getAttribute('data-v'); })[0]; if (!f) return; var parsed;
    sheet(builderHtml(f), function (v) { parsed = readBuilder(v); if (parsed.err) { toast(parsed.err, true); return false; } return true; }).then(function (v) {
      if (!v || v._m !== 'ok') return;
      S.sb.from('wk_flows').update({ name: parsed.name, steps: expand(parsed.d), updated_at: new Date().toISOString() }).eq('id', f.id).select().single().then(function (r) {
        if (r.error) return toast('저장하지 못했습니다 — ' + errMsg(r.error), true); Object.assign(f, r.data); toast('수정했습니다'); C.render();
      });
    });
  };
  ACT.flDel = function (b) {
    var id = b.getAttribute('data-v'); C.confirmDel('이 기록 방식').then(function (ok) {
      if (!ok) return; S.sb.from('wk_flows').delete().eq('id', id).then(function (r) { if (r.error) return toast('삭제하지 못했습니다 — ' + r.error.message, true); S.flows = S.flows.filter(function (x) { return x.id !== id; }); toast('삭제했습니다 (이미 기록한 운동은 그대로예요)'); C.render(); });
    });
  };
  ACT.flPub = function (b) {
    var f = S.flows.filter(function (x) { return x.id === b.getAttribute('data-v'); })[0]; if (!f) return;
    function go(p) { S.sb.rpc('wk_flow_publish', { p_id: f.id, p_public: p }).then(function (r) { if (r.error) return toast(errMsg(r.error), true); f.is_public = p; toast(p ? '커뮤니티에 공유했습니다' : '공유를 껐습니다'); C.render(); }); }
    if (f.is_public) return go(false);
    C.confirmDlg('이 방식을 공유할까요?', '<b>방식의 이름·구간 구성·기록 항목</b>이 내 닉네임과 함께 커뮤니티를 켠 다른 이용자에게 보입니다. <b>내 운동 기록은 공유되지 않습니다.</b> 이름에 개인정보를 쓰지 마세요. 언제든 공유를 끌 수 있고, 이미 불러간 사람의 복사본은 남을 수 있어요. 커뮤니티가 꺼져 있으면 먼저 켜야 합니다.', '공유').then(function (ok) { if (ok) go(true); });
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
    var h = '<div class="card"><h2>공유된 기록 방식</h2><p class="sub">다른 이용자가 공유한 기록 방식을 내 방식으로 불러와 똑같이 쓸 수 있어요. 불러온 방식은 내 것이 되어 자유롭게 수정할 수 있습니다. 방식은 이용자가 만든 것이므로 안전·정확성을 보장하지 않아요. 부적절하면 신고해 주세요.</p>';
    h += '<div class="chips" style="margin:8px 0"><button type="button" data-act="flPsport" data-v="" aria-pressed="' + (!ps) + '">전체</button>' + SPORTS.map(function (x) { return '<button type="button" data-act="flPsport" data-v="' + x[0] + '" aria-pressed="' + (ps === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>';
    if (S.ext.pubErr) h += '<p class="sub">' + esc(S.ext.pubErr) + '</p>';
    else if (!pub) h += '<p class="sub">불러오는 중…</p>';
    else if (!pub.length) h += '<p class="sub">아직 공유된 방식이 없어요. 내가 만든 방식을 공유해 보세요(관리 탭).</p>';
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
      return S.sb.from('wk_flows').select('*').order('created_at', { ascending: true }).then(function (q) { if (!q.error) S.flows = q.data || []; toast('내 방식으로 불러왔습니다 — 관리 탭에서 확인하세요'); comLoad(); });
    });
  };
  ACT.flRep = function (b) {
    var id = b.getAttribute('data-v');
    C.confirmDlg('이 방식을 신고할까요?', '부적절한 내용(욕설·개인정보·광고 등)일 때만 신고해 주세요. 서로 다른 3명이 신고하면 자동으로 숨겨져요.', '신고').then(function (ok) {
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
    h += '<div style="text-align:center;margin:12px 0"><div class="muted">이번 ' + esc(String(cur.n).replace(/^\d+/, '')) + ' 시간</div><div class="num" id="lt" style="font-size:40px;font-weight:700">' + C.clock(lapSecNow(D)) + '</div><div class="sub" id="eta">' + etaText(D) + '</div></div>';
    fs.forEach(function (x, i) {
      var v = D.cur && D.cur[i] != null ? D.cur[i] : '';
      h += '<div class="fld"><label for="fv' + i + '">' + esc(x.l) + (x.u ? ' (' + esc(x.u) + ')' : '') + '</label><input class="in big" id="fv' + i + '" data-fi="' + i + '" inputmode="decimal" autocomplete="off" value="' + esc(v) + '" placeholder="0"></div>';
    });
    var gi = gpsField(D);
    if (gi >= 0) h += '<div class="warn" style="margin:6px 0 10px"><div class="row" style="margin:0;justify-content:space-between"><span><b>GPS로 걸은 거리 재기 (선택)</b><br><span class="sub" id="gd">' + (FT.w != null ? '측정 중 · ' + Math.round(D.gpsM || 0) + 'm' : '꺼짐 — 직접 입력해도 돼요') + '</span></span><button type="button" class="btn sm" data-act="gpsToggle">' + (FT.w != null ? '끄기' : '켜기') + '</button></div></div>';
    h += '<button class="btn pri big" data-act="lapNext" style="width:100%">' + (last ? esc(cur.n) + ' 기록하고 마치기' : esc(cur.n) + ' 기록하고 다음 ▶') + '</button>';
    h += '<div class="fld" style="margin-top:12px"><label for="sp-note">메모 (선택)</label><textarea class="in" id="sp-note" rows="2" maxlength="500" placeholder="오늘 운동은 어땠나요?"></textarea></div>';
    h += '</div><div class="row" style="justify-content:space-between"><button class="btn sm dng" data-act="cancelRun">기록 버리기</button><button class="btn sm" data-act="finish">여기까지만 저장하고 끝내기</button></div>';
    if (D.laps.length) h += '<div class="card"><h2>지난 구간</h2><div class="list">' + D.laps.slice().reverse().slice(0, 6).map(lapRow).join('') + '</div></div>';
    h += '</div>';
    C.draw(h); C.startTick(); startLap();
  }
  function lapRow(l) { return '<div class="li"><div><b>' + esc(l.n) + '</b><div class="sub">' + esc(Object.keys(l.vals).map(function (k) { return k + ' ' + fmt(l.vals[k]); }).join(' · ')) + '</div></div><span class="num">' + C.clock(l.sec) + '</span></div>'; }
  function etaText(D) {
    var n = D.flow.steps.length, k = D.laps.length; if (!k) return '구간을 하나 기록하면 예상 종료 시각을 알려 드려요';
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
  function gpsStop() {
    if (FT.w != null) { try { navigator.geolocation.clearWatch(FT.w); } catch (e) {} FT.w = null; FT.last = null; }
    if (FT.wl) { try { FT.wl.release(); } catch (e) {} FT.wl = null; }
  }
  function hav(a, b) { var R = 6371000, r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r, x = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) * Math.sin(dLon / 2); return 2 * R * Math.asin(Math.sqrt(x)); }
  function gpsStart() {
    if (!navigator.geolocation) return toast('이 기기는 위치 기능을 지원하지 않아요. 거리는 직접 입력해 주세요', true);
    FT.last = null;
    FT.w = navigator.geolocation.watchPosition(function (p) {
      var D = S.draft; if (!D || !D.flow) return gpsStop();
      if (p.coords.accuracy > 30) return;
      var pt = { lat: p.coords.latitude, lon: p.coords.longitude };
      if (FT.last) { var d = hav(FT.last, pt); if (d >= 5 && d < 400) { D.gpsM = (D.gpsM || 0) + d; FT.last = pt; C.persist(); var g = document.getElementById('gd'); if (g) g.textContent = '측정 중 · ' + Math.round(D.gpsM) + 'm'; } }
      else FT.last = pt;
    }, function () { gpsStop(); toast('위치를 가져오지 못했어요(권한을 확인해 주세요). 거리는 직접 입력해 주세요', true); if (S.draft && S.draft.flow) run(); }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
    try { if (navigator.wakeLock && navigator.wakeLock.request) navigator.wakeLock.request('screen').then(function (l) { FT.wl = l; }).catch(function () {}); } catch (e) {}
  }
  ACT.gpsToggle = function () {
    if (FT.w != null) { gpsStop(); return run(); }
    function on() { gpsStart(); run(); }
    if (C.lsGet('wk-gps-ok') === '1') return on();
    C.confirmDlg('위치(GPS) 사용 안내', '걸은 거리를 재기 위해 <b>이 기기의 위치</b>를 사용합니다.<ul style="margin:8px 0 0;padding-left:18px"><li>위치 좌표는 <b>저장하거나 서버로 보내지 않습니다.</b> 계산된 <b>거리 숫자</b>만 기록에 저장돼요.</li><li>이 화면이 켜져 있는 동안만 측정하고, 끄기 버튼이나 운동 종료 시 멈춰요. 화면이 꺼지면 측정이 멈추거나 부정확할 수 있어요.</li><li>브라우저가 위치 권한을 한 번 물어봅니다. 실제 거리와 차이가 있을 수 있어요.</li></ul>', '사용하기').then(function (ok) { if (!ok) return; C.lsSet('wk-gps-ok', '1'); on(); });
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
    var laps = D.laps || [], sb = S.sb, sport = D.sport, started = new Date(D.started).toISOString();
    var fs = D.flow.steps[0] ? D.flow.steps[0].f : [], ms = [];
    fs.forEach(function (x) {
      var vs = []; laps.forEach(function (l) { if (l.vals[x.l] != null) vs.push(l.vals[x.l]); });
      var v = reduceVals(vs, x.g); if (v != null) ms.push({ session_id: D.sid, sport: sport, mkey: x.l, label: x.l, unit: x.u || null, value: Math.round(v * 1000) / 1000, started_at: started });
    });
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
  function doneList(L) { return '<div class="list" style="margin:10px 0">' + (L.laps || []).map(lapRow).join('') + '</div>'; }
  function sessLine(s) {
    var ms = S.metrics.filter(function (m) { return m.session_id === s.id; }); if (!ms.length) return '';
    return '<p class="sub" style="margin-top:8px">' + ms.map(function (m) { return esc(m.label) + ' ' + fmt(+m.value) + (m.unit || ''); }).join(' · ') + '</p>';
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
      h += '<div class="card"><h2>' + esc(SPORT_KO[rs]) + ' 분석 (이번 달)</h2>' + (cards ? '<div class="kpis">' + cards + '</div><p class="sub" style="margin-top:8px">기록 방식에서 정한 항목의 운동 1회 요약값으로 계산한 평균·최소·최대·합계예요.</p>' : '<p class="sub">이 달에는 분석할 값이 아직 없어요. 기록 방식(관리 탭)으로 구간 기록을 쌓으면 평균·최소·최대가 자동으로 나와요.</p>') + '</div>';
    }
    var ds = defs().filter(function (d) { return rs === 'all' || d.sport === rs || d.sport === 'all'; });
    h += '<div class="card"><h2>내 보고서 항목</h2><p class="sub">보고 싶은 값과 계산 방식(합계·평균·최소·최대·횟수·가장 최근, 두 값의 수식)을 직접 정해요.</p>';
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
    var h = '<h2>' + (d.id ? '보고서 항목 수정' : '보고서 항목 추가') + ' · ' + esc(SPORT_KO[sport] || '전체') + '</h2><p>값은 운동 1회의 요약값(예: 라운딩 총 걸은 거리)을 기준으로 계산해요.</p>';
    h += '<div class="fld"><label>항목 이름</label><input class="in" data-f="label" maxlength="30" placeholder="예: 평균 라운딩 거리" value="' + esc(d.label) + '"></div>';
    h += '<div class="fld"><label>어떤 값을</label><select class="sel" data-f="am">' + mOpts(sport, d.a.m) + '</select></div><div class="fld"><label>어떻게 계산할까요</label><select class="sel" data-f="aa">' + aOpts(d.a.agg) + '</select></div>';
    h += '<div class="fld"><label>기간</label><select class="sel" data-f="per">' + Object.keys(PER).map(function (k) { return '<option value="' + k + '"' + (d.period === k ? ' selected' : '') + '>' + PER[k] + '</option>'; }).join('') + '</select></div>';
    h += '<div class="fld"><label>단위 (선택)</label><input class="in" data-f="u" maxlength="8" placeholder="예: km" value="' + esc(d.u || '') + '"></div>';
    h += '<details class="dt"' + (d.op ? ' open' : '') + '><summary>수식으로 두 값 계산하기 (선택)</summary><div class="fld" style="margin-top:8px"><label>연산</label><select class="sel" data-f="op"><option value="">사용 안 함</option>' + [['+', '더하기 +'], ['-', '빼기 −'], ['*', '곱하기 ×'], ['/', '나누기 ÷']].map(function (o) { return '<option value="' + o[0] + '"' + (d.op === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div>'
      + '<div class="fld"><label>두 번째 값</label><select class="sel" data-f="bm">' + mOpts(sport, d.b && d.b.m) + '</select></div><div class="fld"><label>두 번째 값 계산</label><select class="sel" data-f="ba">' + aOpts(d.b && d.b.agg || 'sum') + '</select></div>'
      + '<div class="fld"><label>또는 숫자로 계산 (비우면 위 값 사용)</label><input class="in" data-f="bc" inputmode="decimal" placeholder="예: 1000" value="' + (d.b && d.b.c != null ? d.b.c : '') + '"></div><p class="sub">예: 걸은 거리 합계 ÷ 운동 횟수 합계 = 1회 평균</p></details>';
    h += '<div class="row">' + (d.id ? '<button class="btn dng" data-m="del">삭제</button>' : '<button class="btn" data-m="cancel">취소</button>') + '<button class="btn pri" data-m="ok">저장</button></div>';
    return h;
  }
  function readDef(v, sport, old) {
    var label = sanitize(v.label, 30); if (!label) { toast('항목 이름을 입력해 주세요', true); return null; }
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
      if (old) arr[idx] = d; else { if (arr.length >= 40) return toast('항목은 최대 40개까지예요', true); arr.push(d); }
      saveDefs(arr).then(function (k) { if (k) { toast('저장했습니다'); C.render(); } });
    });
  }
  ACT.rdAdd = function () {
    var sp = S.rsport === 'all' ? null : S.rsport;
    if (sp) return editDef(sp, null);
    sheet('<h2>어떤 종목의 항목인가요?</h2><div class="fld"><select class="sel" data-f="sp">' + SPORTS.map(function (x) { return '<option value="' + x[0] + '">' + x[1] + '</option>'; }).join('') + '</select></div><div class="row"><button class="btn" data-m="cancel">취소</button><button class="btn pri" data-m="ok">다음</button></div>').then(function (v) { if (v && v._m === 'ok') editDef(v.sp, null); });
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

  window.WK_FLOW = { load: load, input: input, manage: manage, com: com, comLoad: comLoad, run: run, save: save, noteVal: function () { return null; }, doneList: doneList, sessLine: sessLine, report: report, exportExt: exportExt, importExt: importExt, _eval: evalDef, _series: series, _expand: expand };
})();
