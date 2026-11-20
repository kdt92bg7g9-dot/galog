/* PROJECT — 계획 (1차안, 2026-11-16 대표 지시 · 스테이징 먼저)
   · 여행·이사·출산 준비·이직 준비·결혼 준비처럼 몇 주~몇 달 걸리는 계획을 프로젝트 하나로 묶어 할 일·예산·메모를 관리합니다.
   · 다른 서비스로 이어 주기(가계부 칸 채우기·캘린더 일정·이력서/경조사/반려동물 열기)는 이용자가 누를 때만 합니다.
   · 기록은 본인 계정과, 본인이 함께하자고 부르고 상대가 「함께하기」를 누른 사람에게만 보입니다(RLS, sql/1175·1179). 색은 공통 토큰만. */
(function () {
  'use strict';
  var SB_URL = 'https://rnyfvhttbqkuaixotloc.supabase.co';
  var SB_KEY = 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-';
  /* 함께 관리하기(sql/1179 스테이징 → 운영 번호 1181): 약관·처리방침 판을 올리기 전까지 운영에서는 끕니다(2026-11-16). 켤 때 true */
  var SHARE = true;   /* 2026-11-16 대표 지시로 운영에도 켬. 서버에 함께 계획하기(sql/1181)가 아직 없으면 아래 loadAll 에서 스스로 끕니다 */
  var S = { sb: null, uid: null, tab: 'dash', P: [], I: {}, cur: null, sub: 'task', missing: false, tpl: null, busy: false, ROLE: {}, INV: [], NEW: [], MEM: {}, LINK: null, NEWL: {}, CAL: {}, ENV: {}, env: false };
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function z(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()); }
  function today() { return ymd(new Date()); }
  function addD(s, n) { var d = new Date(s + 'T00:00:00'); d.setDate(d.getDate() + n); return ymd(d); }
  function diff(s) { if (!s) return null; return Math.round((new Date(s + 'T00:00:00') - new Date(today() + 'T00:00:00')) / 864e5); }
  function dd(s) { var n = diff(s); return n == null ? '' : n === 0 ? 'D-DAY' : n > 0 ? 'D-' + n : 'D+' + (-n); }
  function md(s) { if (!s) return ''; var p = s.split('-'); return (+p[1]) + '월 ' + (+p[2]) + '일'; }
  function won(n) { return (+n || 0).toLocaleString('ko-KR') + '원'; }
  function num(v) { var n = parseInt(String(v || '').replace(/[^\d]/g, ''), 10); return isFinite(n) ? n : 0; }
  function isMissing(e) { return /42P01|PGRST20[45]|does not exist|schema cache|Could not find/i.test(String(e && (e.message || e.code) || '')); }
  function errMsg(e) { var m = String(e && (e.message || e) || ''); if (/proj_limit/.test(m)) return '계획은 50개까지 만들 수 있습니다. 끝난 계획을 정리해 주시길 바랍니다.'; if (/proj_item_limit/.test(m)) return '한 계획에 항목은 500개까지 넣을 수 있습니다.'; if (/INVALID_EMAIL/.test(m)) return '메일 주소를 다시 확인해 주시길 바랍니다.'; if (/SELF/.test(m)) return '내 메일 주소는 넣지 않아도 됩니다.'; if (/MEMBER_LIMIT/.test(m)) return '한 계획에 함께할 수 있는 사람 수를 넘었습니다.'; if (/RATE_LIMIT/.test(m)) return '오늘은 더 부를 수 없습니다. 내일 다시 해 주시길 바랍니다.'; if (/row-level security|42501/.test(m)) return '이 계획은 보기만 할 수 있습니다.'; return '처리하지 못했습니다. 잠시 뒤에 다시 해 주시길 바랍니다.'; }
  function toast(t, err) { var e = $('toast'); if (!e) { e = document.createElement('div'); e.id = 'toast'; e.setAttribute('role', 'status'); document.body.appendChild(e); } e.className = err ? 'err' : ''; e.textContent = t; e.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(function () { e.hidden = true; }, err ? 4500 : 2400); }
  function root() { return $('app'); }
  function draw(h) { root().innerHTML = h; var t = $('dsth'); if (t && window.DS_THEME) window.DS_THEME.mount(t); }

  /* ---------- 계획 틀(템플릿) — 날짜는 마감일 기준 며칠 전(음수)·후(양수). 링크는 이어 줄 서비스 ---------- */
  var KIND = { trip: '여행', move: '이사', baby: '출산 준비', job: '이직 준비', wedding: '결혼 준비', etc: '직접 만들기' };
  var KDESC = { trip: '교통·숙소 예약부터 다녀온 뒤 경비 정리까지', move: '견적·이전 신청·주소 바꾸기·전입신고', baby: '검진 일정·출산 가방·아기 용품·휴가 일정', job: '이력서 고치기·지원 목록·면접·인수인계', wedding: '예식장·예산·하객 명단·축의금 정리', etc: '빈 계획에서 직접 채우기' };
  var CAT = { trip: 'leisure', move: 'housing', baby: 'living', job: 'education', wedding: 'event', etc: 'etc' };
  var TPL = {
    trip: { t: [['여행 날짜와 일정 정하기', -60], ['교통편 예약', -45], ['숙소 예약', -40], ['여권·신분증 유효기간 확인', -30], ['반려동물 맡길 곳 정하기', -14, 'pet'], ['짐 목록 만들고 싸기', -2], ['다녀온 뒤 경비 정리하기', 3, 'asset']], c: ['교통', '숙소', '식비', '입장료·체험', '선물·쇼핑'] },
    move: { t: [['이사 날짜 정하기', -60], ['이사 업체 견적 2~3곳 받기', -45], ['버릴 물건 정리', -21], ['인터넷·가스 이전 신청', -14], ['주소 바꿀 곳 목록 만들기(은행·카드·택배)', -7], ['반려동물 이동 준비', -3, 'pet'], ['전입신고 하기', 3], ['이사 비용 가계부에 정리', 7, 'asset']], c: ['이사 업체', '청소', '가구·가전', '중개 수수료', '기타'] },
    baby: { t: [['육아휴직·출산휴가 일정 확인', -120], ['정기 검진 일정 캘린더에 넣기', -100, 'cal'], ['아기 용품 목록 만들기', -60], ['산후 계획 정하기', -45], ['출산 가방 챙기기', -30], ['출생신고 서류 미리 알아보기', -14]], c: ['아기 용품', '검진', '산후 관리', '기타'] },
    job: { t: [['이력서 최신 내용으로 고치기', -60, 'cv'], ['경력 설명 정리하기', -55, 'cv'], ['지원할 곳 목록 만들기', -50], ['면접 준비', -30], ['연차·퇴직금 확인', -14], ['퇴사 일정·인수인계 정리', -14]], c: ['교육·자격증', '면접 교통', '기타'] },
    wedding: { t: [['날짜·예식장 정하기', -180], ['전체 예산 정하기', -180, 'asset'], ['신혼집 준비', -120], ['촬영·드레스·메이크업 알아보기', -150], ['하객 명단 정리', -60, 'envelope'], ['청첩장 보내기', -45], ['받은 축의금 정리', 7, 'envelope']], c: ['예식장', '촬영·드레스·메이크업', '예물·예단', '신혼여행', '신혼집', '기타'] },
    etc: { t: [], c: [] }
  };
  var LINK = { asset: ['가계부 열기', '/asset/book/'], pet: ['반려동물 열기', '/pet/'], cv: ['이력서 열기', '/cv/#/admin'], envelope: ['경조사 열기', '/envelope/'], business: ['매출·손익 열기', '/business/'], workout: ['운동 열기', '/workout/'] };

  /* ---------- 데이터 ---------- */
  function loadAll() {
    return Promise.all([
      S.sb.from('ds_proj').select('*').order('created_at', { ascending: false }).limit(60),
      S.sb.from('ds_proj_items').select('*').order('sort', { ascending: true }).order('created_at', { ascending: true }).limit(20000),
      /* 할 일 메모 칸(sql/1202)이 서버에 있는지 — 없으면 메모 칸을 화면에 보이지 않습니다(작동하지 않는 기능을 보이지 않게) */
      Promise.resolve(S.sb.from('ds_proj_items').select('note').limit(1)).then(function (x) { return !(x && x.error); }, function () { return false; }),
      /* 이미 캘린더에 넣은 할 일을 알아보려고, 내 캘린더에서 「[계획 이름] …」으로 시작하는 일정의 날짜·제목만 읽습니다(같은 일정을 또 넣지 않게) */
      Promise.resolve(S.sb.from('ds_calendar_items').select('day,title').eq('user_id', S.uid).like('title', '[%').limit(3000)).then(function (x) { return (x && !x.error && x.data) || []; }, function () { return []; })
    ]).then(function (r) {
      S.NOTE = !!r[2];
      S.CAL = {}; (r[3] || []).forEach(function (c) { S.CAL[c.day + '|' + c.title] = 1; });
      if (r[0].error) throw r[0].error; if (r[1].error) throw r[1].error;
      S.P = r[0].data || []; S.I = {}; (r[1].data || []).forEach(function (x) { (S.I[x.proj_id] = S.I[x.proj_id] || []).push(x); });
      S.missing = false;
      /* 홈 한 줄 기록이 「출산 백일해 주사」처럼 계획 이름·종류만으로 이 계획을 찾게, 진행 중인 계획의 이름·종류만 이 기기에 적어 둡니다 */
      try { localStorage.setItem('ds.proj.list', JSON.stringify(S.P.filter(function (p) { return p.status === 'on'; }).slice(0, 30).map(function (p) { return { id: p.id, kind: p.kind, title: p.title }; }))); } catch (e) {}
      if (!SHARE) return;
      var shared = S.P.filter(function (p) { return p.user_id !== S.uid; });
      return Promise.all([
        S.sb.rpc('ds_proj_invites_mine').then(function (x) { if (x && x.error && /PGRST202|function|schema cache/i.test((x.error.code || '') + ' ' + (x.error.message || ''))) SHARE = false; S.INV = (x && !x.error && x.data) || []; }, function () { S.INV = []; }),
        Promise.all(shared.map(function (p) { return S.sb.rpc('_ds_proj_role', { p_proj: p.id }).then(function (x) { S.ROLE[p.id] = (x && x.data) || 'view'; }, function () { S.ROLE[p.id] = 'view'; }); }))
      ]);
    });
  }
  function role(p) { return !p ? null : p.user_id === S.uid ? 'owner' : (S.ROLE[p.id] || 'view'); }
  function canEdit(p) { var r = role(p); return r === 'owner' || r === 'edit'; }
  function items(pid, type) { return (S.I[pid] || []).filter(function (x) { return !type || x.type === type; }); }
  function byId(id) { return S.P.filter(function (p) { return p.id === id; })[0] || null; }
  function stat(p) {
    var T = items(p.id, 'task'), C = items(p.id, 'cost'), done = T.filter(function (x) { return x.done; }).length;
    /* 할 일에 적은 예산(2026-11-18)도 예산 항목과 같이 셉니다 — 마친 할 일의 예산은 「쓴 돈」 */
    var M = C.concat(T.filter(function (x) { return +x.amount > 0; }));
    var spent = M.filter(function (x) { return x.paid; }).reduce(function (a, x) { return a + (+x.amount || 0); }, 0);
    var planned = M.reduce(function (a, x) { return a + (+x.amount || 0); }, 0);
    var late = T.filter(function (x) { return !x.done && x.due_on && x.due_on < today(); }).length;
    var next = T.filter(function (x) { return !x.done; }).sort(function (a, b) { return String(a.due_on || '9999').localeCompare(String(b.due_on || '9999')); });
    return { tn: T.length, td: done, pct: T.length ? Math.round(done * 100 / T.length) : 0, spent: spent, planned: planned, late: late, next: next };
  }

  /* ---------- 틀 ---------- */
  var TABS = [['dash', '대시보드'], ['hub', '관리'], ['report', '보고서'], ['set', '설정']];   /* 입력 화면(prep)은 떠 있는 ＋ 로만 엽니다(공통 규칙) */
  function head() {
    return '<div class="head"><div class="grow"><div class="tag">Project</div><h1>계획서</h1><p class="sub">여행·이사·결혼 준비처럼 오래 걸리는 계획을 한곳에서 챙깁니다</p></div></div>'
      + '<div class="tabs" role="tablist">' + TABS.map(function (t) { return '<button role="tab" aria-selected="' + (S.tab === t[0]) + '" data-act="tab" data-v="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>';
  }
  function bar(p, lab) { return '<span class="pj-bar" role="progressbar" aria-label="' + esc(lab) + '" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + p + '"><u style="width:' + Math.max(2, Math.min(100, p)) + '%"></u></span>'; }
  /* 글 대신 그림(2026-11-17 대표 지시 「읽지 않고 보는 순간 알게」): 동그라미 진행률 · 기한 알약 · 기간 줄 · 예산 줄 */
  function ring(p, lab, sz) { sz = sz || 56; var c = Math.max(0, Math.min(100, p)); return '<span class="pj-ring" role="img" aria-label="' + esc(lab) + ' ' + c + '%" style="--rs:' + sz + 'px;width:' + sz + 'px;height:' + sz + 'px"><svg viewBox="0 0 36 36" aria-hidden="true"><circle class="t" cx="18" cy="18" r="15.9155"/>' + (c ? '<circle class="f" cx="18" cy="18" r="15.9155" stroke-dasharray="' + c + ' ' + (100 - c) + '"/>' : '') + '</svg><b>' + c + '<i>%</i></b></span>'; }
  function dpill(d, done) { if (!d) return '<em class="pj-dp none">날짜 없음</em>'; var n = diff(d); return '<em class="pj-dp' + (done ? ' dn' : n < 0 ? ' late' : n <= 3 ? ' soon' : '') + '">' + dd(d) + '</em>'; }
  function tl(p) {
    if (!p.due_on) return '';
    var st = p.start_on || String(p.created_at || '').slice(0, 10) || today(); if (st > p.due_on) st = p.due_on;
    var tot = Math.max(1, Math.round((new Date(p.due_on + 'T00:00:00') - new Date(st + 'T00:00:00')) / 864e5));
    var pc = Math.round(Math.max(0, Math.min(tot, tot - Math.max(0, diff(p.due_on)))) * 100 / tot); if (st > today()) pc = 0;
    return '<span class="pj-tl" role="img" aria-label="' + esc('기간 진행') + ' ' + pc + '%"><span class="pj-tl-b"><u style="width:' + pc + '%"></u><i style="left:' + pc + '%"></i></span>'
      + '<span class="pj-tl-x"><small>' + md(st) + '</small>' + (pc > 16 && pc < 84 ? '<small class="now" style="left:' + pc + '%">오늘</small>' : '') + '<small>' + md(p.due_on) + '</small></span></span>';
  }
  function bud(s, b) {
    if (!b) return '';
    var sp = Math.min(100, Math.round(s.spent * 100 / b)), pl = Math.max(0, Math.min(100 - sp, Math.round((s.planned - s.spent) * 100 / b))), over = s.spent > b;
    return '<span class="pj-bud' + (over ? ' over' : '') + '" role="img" aria-label="' + esc('예산 사용') + ' ' + Math.round(s.spent * 100 / b) + '%"><u style="width:' + sp + '%"></u><s style="width:' + pl + '%"></s></span>'
      + '<span class="pj-lg"><span><i class="a"></i>쓴 돈 <b>' + won(s.spent) + '</b></span><span><i class="b"></i>쓸 예정 <b>' + won(Math.max(0, s.planned - s.spent)) + '</b></span><span><i class="c"></i>' + (over ? '넘은 돈 <b>' + won(s.spent - b) : '남은 예산 <b>' + won(b - s.spent)) + '</b></span></span>';
  }
  function foot() { return '<details class="pj-note"><summary>안내 자세히</summary><p class="note">' + (SHARE ? '계획 기록은 내 계정과, 내가 「함께 계획하기」로 부르고 상대가 「함께하기」를 누른 사람에게만 보입니다.' : '계획 기록은 내 계정에만 저장되고 다른 이용자에게 공개되지 않습니다.') + ' 다른 서비스로 이어 주는 단추는 누를 때만 그 서비스의 입력 칸을 채우거나 화면을 엽니다. 할 일 목록은 많이 쓰는 준비 순서를 모은 참고용이며, 필요한 서류·기한은 해당 기관 안내를 따르시길 바랍니다.</p></details>'; }

  function card(p) {
    var s = stat(p), b = +p.budget || 0, n = s.next[0];
    return '<button type="button" class="card pj-c" data-act="open" data-id="' + p.id + '">'
      + '<span class="pj-top"><b>' + esc(p.title) + '</b>' + (p.due_on ? '<em class="pj-dd">' + dd(p.due_on) + '</em>' : '') + '</span>'
      + '<span class="pj-vis">' + ring(s.pct, '할 일 진행') + '<span class="pj-vis-r"><small class="pj-k">' + esc(KIND[p.kind] || '') + ' · 할 일 ' + s.td + '/' + s.tn + (p.status === 'done' ? ' · 끝남' : '') + (role(p) !== 'owner' ? ' · 함께하는 계획' : '') + '</small>' + tl(p)
      + (b ? '<span class="pj-row"><span>예산 ' + Math.round(s.spent * 100 / b) + '%</span>' + bar(Math.round(s.spent * 100 / b), '예산 사용') + '</span>' : '') + '</span></span>'
      + (n ? '<small class="pj-next">' + dpill(n.due_on) + esc(n.title) + '</small>' : (s.tn ? '<small class="pj-next">할 일을 모두 마쳤습니다</small>' : ''))
      + (s.late ? '<small class="pj-late"><em class="pj-dp late">기한 지남 ' + s.late + '</em></small>' : '')
      + '</button>';
  }
  function tplGrid() {
    return '<div class="pj-tpl">' + Object.keys(KIND).map(function (k) { return '<button type="button" data-act="tpl" data-v="' + k + '"><b>' + KIND[k] + '</b><span>' + KDESC[k] + '</span></button>'; }).join('') + '</div>';
  }
  function viewDash() {
    if (S.cur && byId(S.cur)) return viewDetail(byId(S.cur));
    var on = S.P.filter(function (p) { return p.status === 'on'; }).sort(function (a, b) { return String(a.due_on || '9999').localeCompare(String(b.due_on || '9999')); });
    var h = invBox();
    if (!on.length) h += '<div class="card"><h2 data-fold-label="새 계획">어떤 계획을 시작하시겠습니까?</h2><p class="sub">고르면 많이 쓰는 할 일과 예산 항목을 미리 채워 드립니다. 필요 없는 것은 지우고, 더할 것은 더하시면 됩니다.</p>' + tplGrid() + '</div>';
    else {
      var up = []; on.forEach(function (p) { stat(p).next.slice(0, 3).forEach(function (x) { if (x.due_on && diff(x.due_on) <= 14) up.push([p, x]); }); });
      up.sort(function (a, b) { return a[1].due_on.localeCompare(b[1].due_on); });
      h += '<div class="card"><h2 data-fold-label="2주 할 일">앞으로 2주 할 일</h2>' + (up.length ? '<ul class="pj-l">' + up.slice(0, 8).map(function (x) { return '<li><button type="button" class="pj-ck" data-act="done" data-id="' + x[1].id + '" aria-pressed="false" aria-label="' + esc(x[1].title) + ' 마침"></button><span><b>' + esc(x[1].title) + '</b><small>' + dpill(x[1].due_on) + esc(x[0].title) + ' · ' + md(x[1].due_on) + '</small></span></li>'; }).join('') + '</ul>' : '<p class="sub">2주 안에 기한이 있는 할 일이 없습니다.</p>') + '</div>';
      h += '<h2 class="pj-h" data-fold-label="진행 중">진행 중인 계획</h2>' + on.map(card).join('');
    }
    h += '<div class="card" data-ds-ins="project"></div>';
    return h;
  }
  function invBox() {
    if (!SHARE || !S.INV.length) return '';
    return '<div class="card pj-inv" data-ds-new="2026-11-16"><h2 data-fold-label="함께 요청">함께하자는 요청</h2><ul class="pj-l">' + S.INV.map(function (x) {
      return '<li><span><b>' + esc(x.title) + '</b><small>' + esc(x.from) + '님이 부름 · ' + (x.role === 'view' ? '보기만' : '함께 고치기') + (x.due_on ? ' · ' + md(x.due_on) : '') + '</small><span class="pj-acts"><button type="button" class="btn sm pri" data-act="inv" data-id="' + x.id + '" data-v="1">함께하기</button><button type="button" class="btn sm" data-act="inv" data-id="' + x.id + '" data-v="0">거절</button></span></span></li>';
    }).join('') + '</ul><p class="sub">「함께하기」를 누르면 그 계획의 할 일·예산·메모를 함께 봅니다. 언제든 나올 수 있습니다.</p></div>';
  }
  /* 함께하는 사람 칸(계획 안). 주인은 부르기·권한 바꾸기·빼기, 함께하는 사람은 나가기 */
  /* 통합 연동(2026-11-16 대표 지시): 메일을 적는 대신 「내 계정 > 연동」에서 서로 연결을 수락한 계정 중에서 고릅니다(sql/1183) */
  function loadLinks() {
    if (S.LINK) return; S.LINK = [];
    S.sb.rpc('ds_link_list').then(function (r) { S.LINK = ((r && !r.error && r.data) || []).filter(function (x) { return x.status === 'accepted' && x.other_id; }).map(function (x) { return { id: x.other_id, name: x.name || '연결된 계정' }; }); render(); }, function () {});
  }
  function noLink() { return '<p class="sub">함께 계획할 사람은 <a href="/account.html#share">내 계정 › 연동</a>에서 서로 연결한 계정 중에서 고릅니다. 연결된 계정이 아직 없습니다.</p>'; }
  function memBox(p) {
    var M = S.MEM[p.id], own = role(p) === 'owner';
    if (!M) { loadMem(p.id); return '<div class="card pj-mem"><h2 data-fold-label="함께 계획">함께 계획하기</h2><p class="sub">불러오는 중입니다.</p></div>'; }
    var L = M.members || [];
    var h = '<div class="card pj-mem" data-ds-new="2026-11-16"><h2>함께하는 사람</h2><ul class="pj-l"><li><span><b>' + esc(M.owner) + (own ? ' (나)' : '') + '</b><small>만든 사람 · 모두 고칠 수 있음</small></span></li>'
      + L.map(function (m) {
        var st = m.status === 'pending' ? '답을 기다리는 중' : (m.role === 'view' ? '보기만' : '함께 고치기');
        return '<li><span><b>' + esc(m.name) + (m.self ? ' (나)' : '') + '</b><small>' + st + '</small><span class="pj-acts">'
          + (own ? '<button type="button" class="btn sm" data-act="mrole" data-id="' + m.id + '" data-v="' + (m.role === 'view' ? 'edit' : 'view') + '">' + (m.role === 'view' ? '함께 고치기로' : '보기만으로') + '</button><button type="button" class="btn sm" data-act="mout" data-id="' + m.id + '">' + (m.status === 'pending' ? '부르기 취소' : '빼기') + '</button>' : '')
          + (!own && m.self ? '<button type="button" class="btn sm" data-act="mout" data-id="' + m.id + '" data-v="leave">이 계획에서 나오기</button>' : '')
          + '</span></span></li>';
      }).join('') + '</ul>';
    if (own) {
      loadLinks();
      var inP = {}; L.forEach(function (m) { if (m.uid) inP[m.uid] = 1; });
      var cand = (S.LINK || []).filter(function (x) { return !inP[x.id]; });
      h += '<h3 class="pj-h3">연결된 계정에서 더하기</h3>' + (!(S.LINK || []).length ? noLink() : '<ul class="pj-l">' + cand.map(function (x) {
        return '<li><span><b>' + esc(x.name) + '</b><small>연결된 계정</small><span class="pj-acts"><button type="button" class="btn sm pri" data-act="ladd" data-u="' + x.id + '" data-v="edit">함께 고치기로 더하기</button><button type="button" class="btn sm" data-act="ladd" data-u="' + x.id + '" data-v="view">보기만으로 더하기</button></span></span></li>';
      }).join('') + '</ul>')
        + '<p class="sub">이미 서로 연결한 사이라 고르면 바로 함께합니다. 함께하는 사람은 할 일·예산·메모를 보고(함께 고치기면 고치고), 계획 이름·날짜·지우기는 만든 사람만 할 수 있습니다. 함께하는 사람은 언제든 나올 수 있습니다.</p>';
    }
    return h + '</div>';
  }
  function loadMem(pid) { S.sb.rpc('ds_proj_members_list', { p_proj: pid }).then(function (r) { S.MEM[pid] = (r && !r.error && r.data) || { owner: '', members: [] }; if (S.cur === pid) render(); }); }
  function viewDetail(p) {
    var s = stat(p), b = +p.budget || 0;
    var h = '<div class="crumb"><button class="btn sm" data-act="back">‹ 계획 목록</button><b>' + esc(KIND[p.kind] || '') + '</b></div>'
      + '<div class="card pj-d"><div class="pj-top"><h2>' + esc(p.title) + '</h2>' + (p.due_on ? '<em class="pj-dd">' + dd(p.due_on) + '</em>' : '') + '</div>'
      + '<div class="pj-vis">' + ring(s.pct, '할 일 진행', 68) + '<div class="pj-vis-r">' + (p.due_on ? tl(p) : '<p class="sub">목표일을 정하면 할 일 날짜를 맞춰 드립니다</p>') + '</div></div>'
      + '<div class="kpis k3"><div class="kpi"><div class="l">할 일</div><div class="v num">' + s.td + '/' + s.tn + '</div></div><div class="kpi"><div class="l">쓴 돈</div><div class="v num">' + won(s.spent) + '</div></div><div class="kpi' + (b && s.spent > b ? ' hi' : '') + '"><div class="l">예산</div><div class="v num">' + (b ? won(b) : '—') + '</div></div></div>'
      + (role(p) === 'owner' ? '<div class="row"><button class="btn sm" data-act="edit" data-id="' + p.id + '">계획 고치기</button>' + (SHARE ? '<button class="btn sm pj-share" data-act="sub" data-v="mem" data-ds-new="2026-11-16">함께 계획하기</button>' : '') + (p.status === 'on' ? '<button class="btn sm" data-act="status" data-id="' + p.id + '" data-v="done">끝냄으로 표시</button>' : '<button class="btn sm" data-act="status" data-id="' + p.id + '" data-v="on">다시 진행</button>') + '</div>' : '<p class="sub">' + (role(p) === 'edit' ? '함께 고치는 계획입니다.' : '보기만 하는 계획입니다.') + '</p>') + '</div>';
    var ed = canEdit(p);
    h += '<div class="seg2 wide pj-seg" role="tablist">' + (SHARE ? [['task', '할 일'], ['mem', '함께 계획']] : []).map(function (x) { return '<button type="button" data-act="sub" data-v="' + x[0] + '" aria-pressed="' + (S.sub === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>';
    if (S.sub === 'cost' || S.sub === 'note') S.sub = 'task';   /* 예산 · 메모 탭은 없앴습니다(2026-11-18 대표 지시) — 할 일 화면 아래 접힌 칸으로 */
    if (S.sub === 'task') {
      var T = items(p.id, 'task').slice().sort(function (a, b) { return (a.done - b.done) || String(a.due_on || '9999').localeCompare(String(b.due_on || '9999')); });
      h += '<div class="card"><ul class="pj-l">' + (T.length ? T.map(function (x) {
        var lk = x.link_svc && LINK[x.link_svc];
        return '<li class="' + (x.done ? 'dn' : '') + '"><button type="button" class="pj-ck" data-act="done" data-id="' + x.id + '" aria-pressed="' + x.done + '" aria-label="' + esc(x.title) + (x.done ? ' 마치지 않음으로' : ' 마침') + '"></button>'
          + '<span><b>' + esc(x.title) + '</b><small>' + dpill(x.due_on, x.done) + (x.due_on ? md(x.due_on) : '') + (+x.amount > 0 ? '<em class="pj-dp pj-tb' + (x.paid ? ' dn' : '') + '">' + (x.paid ? '쓴 돈 ' : '예산 ') + won(x.amount) + '</em>' : '') + '</small>'
          + (x.note ? '<small class="pj-tn">' + esc(x.note) + '</small>' : '')
          + '<span class="pj-acts">' + '<button type="button" class="btn sm" data-act="tedit" data-id="' + x.id + '" aria-label="' + esc(x.title) + ' 고치기">' + (+x.amount > 0 || x.note ? '고치기' : (S.NOTE ? '예산 · 메모' : '예산 적기')) + '</button>' + (lk ? '<a class="btn sm" href="' + lk[1] + '">' + lk[0] + '</a>' : '') + (+x.amount > 0 ? '<button type="button" class="btn sm" data-act="toasset" data-id="' + x.id + '">' + (sent(x.id) ? '가계부에 다시 남기기' : '가계부에도 남기기') + '</button>' : '') + (x.due_on && !x.done ? (S.CAL[calKey(p, x)] ? '<span class="pj-in">캘린더에 넣음</span>' : '<button type="button" class="btn sm" data-act="tocal" data-id="' + x.id + '">캘린더에 넣기</button>') : '') + '<button type="button" class="btn sm" data-act="idel" data-id="' + x.id + '" aria-label="' + esc(x.title) + ' 지우기">지우기</button></span></span></li>';
      }).join('') : '<li class="pj-empty">할 일이 없습니다. 아래에서 더하시길 바랍니다.</li>') + '</ul>'
        + '<form class="pj-add" data-form="task"><input class="in" name="t" maxlength="120" placeholder="할 일 더하기" aria-label="할 일"><label class="pj-due"><span>기한</span><input class="in" type="date" name="d" aria-label="기한"></label><button class="btn pri" type="submit">더하기</button>'
        + '<details class="pj-more" data-ds-new="2026-11-18"><summary>' + (S.NOTE ? '예산 · 메모도 함께 적기' : '예산도 함께 적기') + '</summary><div class="pj-more-b"><input class="in" name="a" inputmode="numeric" data-comma placeholder="예산(원)" aria-label="할 일 예산">' + (S.NOTE ? '<input class="in" name="n" maxlength="500" placeholder="메모(예: 예약 번호, 준비물)" aria-label="할 일 메모">' : '') + '</div></details></form></div>';
      h += envCard(p);
      /* 예산 한눈에(막대) + 따로 적은 예산 항목 · 메모 — 예전 「예산」「메모」 탭에 있던 것(기록은 그대로) */
      if (b || s.planned) h += '<div class="card pj-budc"><h3 class="pj-h3">예산</h3>' + (b ? bud(s, b) : '<p class="sub">적어 둔 예산 합계 <b>' + won(s.planned) + '</b> · 쓴 돈 <b>' + won(s.spent) + '</b>. 「계획 고치기」에서 전체 예산을 정하면 막대로 비교해 보여 드립니다.</p>') + '</div>';
      var C = items(p.id, 'cost');
      h += '<details class="card pj-sec" data-sec="cost"' + (C.length || S.openCost ? ' open' : '') + '><summary><b>따로 적은 예산 항목</b><em>' + C.length + '</em></summary>'
        + '<ul class="pj-l">' + (C.length ? C.map(function (x) {
          return '<li class="' + (x.paid ? 'dn' : '') + '"><button type="button" class="pj-ck" data-act="paid" data-id="' + x.id + '" aria-pressed="' + x.paid + '" aria-label="' + esc(x.title) + (x.paid ? ' 아직 안 씀으로' : ' 쓴 것으로 표시') + '"></button>'
            + '<span><b>' + esc(x.title) + '</b><small><em class="pj-dp' + (x.paid ? ' dn' : '') + '">' + (x.paid ? '씀' : '계획') + '</em>' + (x.amount ? won(x.amount) : '금액 없음') + '</small><span class="pj-acts">'
            + '<button type="button" class="btn sm" data-act="amt" data-id="' + x.id + '">금액 적기</button>' + (x.amount ? '<button type="button" class="btn sm" data-act="toasset" data-id="' + x.id + '">' + (sent(x.id) ? '가계부에 다시 남기기' : '가계부에도 남기기') + '</button>' + (S.biz ? '<button type="button" class="btn sm" data-act="tobiz" data-id="' + x.id + '" data-ds-new="2026-11-17">매출·손익에도 남기기</button>' : '') : '') + '<button type="button" class="btn sm" data-act="idel" data-id="' + x.id + '" aria-label="' + esc(x.title) + ' 지우기">지우기</button></span></span></li>';
        }).join('') : '<li class="pj-empty">예산 항목이 없습니다.</li>') + '</ul>'
        + '<form class="pj-add" data-form="cost"><input class="in" name="t" maxlength="120" placeholder="항목(예: 숙소)" aria-label="예산 항목"><input class="in" name="a" inputmode="numeric" placeholder="금액" aria-label="금액" data-comma><button class="btn pri" type="submit">더하기</button></form></details>';
      var N = items(p.id, 'note');
      h += '<details class="card pj-sec" data-sec="note"' + (N.length ? ' open' : '') + '><summary><b>따로 적은 메모</b><em>' + N.length + '</em></summary><ul class="pj-l">' + (N.length ? N.map(function (x) { return '<li><span><b>' + esc(x.title) + '</b><small>' + esc(String(x.created_at || '').slice(0, 10)) + '</small><span class="pj-acts"><button type="button" class="btn sm" data-act="idel" data-id="' + x.id + '">지우기</button></span></span></li>'; }).join('') : '<li class="pj-empty">메모가 없습니다. 견적·연락처·알아본 내용을 적어 두시길 바랍니다.</li>') + '</ul>'
        + '<form class="pj-add" data-form="note"><input class="in" name="t" maxlength="120" placeholder="메모 더하기" aria-label="메모"><button class="btn pri" type="submit">더하기</button></form></details>';
    }
    else h += memBox(p);
    if (!ed) h = h.replace(/<form class="pj-add" data-form="(task|cost|note)"[\s\S]*?<\/form>/g, '').replace(/<button type="button" class="btn sm" data-act="(idel|amt|tedit)"[^>]*>[^<]*<\/button>/g, '').replace(/ data-act="(done|paid)"/g, ' disabled data-x="$1"');
    return h;
  }
  function viewPrep() {
    var k = S.tpl;
    if (!k) return '<div class="card"><h2>새 계획 만들기</h2><p class="sub">어떤 계획인지 고르면 많이 쓰는 할 일과 예산 항목을 미리 채워 드립니다.</p>' + tplGrid() + '</div>';
    var T = TPL[k];
    return '<div class="crumb"><button class="btn sm" data-act="tpl" data-v="">‹ 다시 고르기</button><b>' + KIND[k] + '</b></div>'
      + '<form class="card" data-form="proj"><h2>' + KIND[k] + ' 계획</h2>'
      + '<div class="fld"><label for="pj-t">이름</label><input class="in" id="pj-t" name="title" maxlength="60" required value="' + esc(k === 'etc' ? '' : KIND[k]) + '" placeholder="예: 가을 가족 여행"></div>'
      + '<div class="pj-2"><div class="fld"><label for="pj-s">시작일 (선택)</label><input class="in" type="date" id="pj-s" name="start" value="' + today() + '"></div><div class="fld"><label for="pj-d">목표일</label><input class="in" type="date" id="pj-d" name="due"></div></div>'
      + '<div class="fld"><label for="pj-b">전체 예산 (선택)</label><input class="in" id="pj-b" name="budget" inputmode="numeric" data-comma placeholder="0"></div>'
      + (!SHARE ? '' : (loadLinks(), '<fieldset class="fld pj-who" data-ds-new="2026-11-16"><legend>함께 계획하기 (선택)</legend>'
        + (!(S.LINK || []).length ? noLink() : '<p class="sub">연결된 계정 가운데 함께할 사람을 고르면, 계획을 만들 때 바로 함께합니다.</p><div class="pj-picks">' + S.LINK.map(function (x) { var on = !!S.NEWL[x.id]; return '<button type="button" class="btn sm' + (on ? ' pri' : '') + '" data-act="lpick" data-u="' + x.id + '" aria-pressed="' + on + '">' + esc(x.name) + '</button>'; }).join('') + '</div>')
        + '</fieldset>'))
      + (T.t.length ? '<p class="sub">할 일 ' + T.t.length + '개와 예산 항목 ' + T.c.length + '개를 미리 채웁니다. 목표일을 정하면 할 일 날짜를 거기에 맞춥니다.</p>' : '')
      + '<button class="btn pri" type="submit">계획 만들기</button></form>';
  }
  function viewHub() {
    if (!S.P.length) return '<div class="card"><h2>계획 목록</h2><p class="sub">아직 계획이 없습니다.</p></div>';
    var G = [['on', '진행 중'], ['done', '끝난 계획'], ['archived', '보관함']];
    return G.map(function (g) {
      var L = S.P.filter(function (p) { return p.status === g[0]; }); if (!L.length) return '';
      return '<div class="card"><h2>' + g[1] + ' ' + L.length + '개</h2><ul class="pj-l">' + L.map(function (p) {
        var s = stat(p);
        return '<li><span><b>' + esc(p.title) + '</b><small>' + esc(KIND[p.kind] || '') + (p.due_on ? ' · ' + md(p.due_on) : '') + ' · 할 일 ' + s.td + '/' + s.tn + '</small><span class="pj-acts"><button type="button" class="btn sm" data-act="open" data-id="' + p.id + '">열기</button>'
          + (role(p) !== 'owner' ? '' : (g[0] !== 'archived' ? '<button type="button" class="btn sm" data-act="status" data-id="' + p.id + '" data-v="archived">보관</button>' : '<button type="button" class="btn sm" data-act="status" data-id="' + p.id + '" data-v="on">꺼내기</button>')
          + '<button type="button" class="btn sm" data-act="pdel" data-id="' + p.id + '">지우기</button>') + '</span></span></li>';
      }).join('') + '</ul></div>';
    }).join('');
  }
  function viewReport() {
    if (!S.P.length) return '<div class="card"><h2>보고서</h2><p class="sub">계획을 만들고 할 일을 마치면 여기에서 진행과 예산을 모아 보여 드립니다.</p></div>';
    var allT = [], spent = 0, budget = 0, onTime = 0, withDue = 0;
    S.P.forEach(function (p) { var s = stat(p); spent += s.spent; budget += +p.budget || 0; items(p.id, 'task').forEach(function (x) { allT.push(x); if (x.done && x.due_on) { withDue++; if (String(x.done_at || '').slice(0, 10) <= x.due_on) onTime++; } }); });
    var done = allT.filter(function (x) { return x.done; }).length;
    var h = '<div class="kpis k3"><div class="kpi"><div class="l">계획</div><div class="v num">' + S.P.length + '개</div><div class="s">진행 ' + S.P.filter(function (p) { return p.status === 'on'; }).length + ' · 끝 ' + S.P.filter(function (p) { return p.status === 'done'; }).length + '</div></div>'
      + '<div class="kpi"><div class="l">마친 할 일</div><div class="v num">' + done + '/' + allT.length + '</div><div class="s">' + (withDue ? '기한 안에 ' + Math.round(onTime * 100 / withDue) + '%' : '기한 있는 할 일 없음') + '</div></div>'
      + '<div class="kpi"><div class="l">쓴 돈</div><div class="v num">' + won(spent) + '</div><div class="s">' + (budget ? '예산 ' + won(budget) : '예산 없음') + '</div></div></div>';
    h += '<div class="card"><h2>계획마다</h2><ul class="pj-l">' + S.P.map(function (p) {
      var s = stat(p), b = +p.budget || 0;
      return '<li>' + ring(s.pct, '할 일 진행', 44) + '<span><b>' + esc(p.title) + '</b>' + (b ? bud(s, b) : '<small>쓴 돈 ' + won(s.spent) + '</small>') + (s.late ? '<small><em class="pj-dp late">기한 지남 ' + s.late + '</em></small>' : '') + '</span></li>';
    }).join('') + '</ul></div>';
    return h;
  }
  function viewSet() {
    return '<div class="card"><h2>내보내기</h2><p class="sub">모든 계획과 할 일·예산·메모를 파일 한 개로 내려받습니다.</p><button class="btn" data-act="export">파일로 내려받기</button></div>'
      + '<div class="card"><div id="dsth"></div></div>';
  }
  function render() {
    if (S.missing) return draw(head() + '<div class="card"><h2>저장소를 준비하고 있습니다</h2><p class="sub">PROJECT 저장소가 아직 준비되지 않았습니다. 준비가 끝나면 바로 쓸 수 있습니다.</p></div>');
    var v = S.tab === 'prep' ? viewPrep() : S.tab === 'hub' ? viewHub() : S.tab === 'report' ? viewReport() : S.tab === 'set' ? viewSet() : viewDash();
    draw(head() + v + foot());
  }

  /* ---------- 동작 ---------- */
  function run(q, ok) { if (S.busy) return Promise.resolve(); S.busy = true; return Promise.resolve(q).then(function (r) { S.busy = false; if (r && r.error) throw r.error; try { window.dispatchEvent(new Event('ds:write')); } catch (e) {}   /* 기록한 날·기록 수(sql/1182) — 내용은 보내지 않고 「계획서에 적었다」만 */ return ok ? ok(r) : r; }).catch(function (e) { S.busy = false; toast(errMsg(e), true); }); }
  function reload() { return loadAll().then(render).catch(fail); }
  function create(f) {
    var k = S.tpl || 'etc', title = String(f.title.value || '').trim().slice(0, 60); if (!title) return toast('이름을 적어 주시길 바랍니다', true);
    var due = f.due.value || null, start = f.start.value || null; if (due && start && due < start) return toast('목표일이 시작일보다 앞입니다', true);
    var row = { kind: k, title: title, start_on: start, due_on: due, budget: num(f.budget.value) || null };
    run(S.sb.from('ds_proj').insert(row).select().single(), function (r) {
      var p = r.data, T = TPL[k], rows = [];
      T.t.forEach(function (x, i) { var d = due && x[1] != null ? addD(due, x[1]) : null; if (d && start && d < start) d = start; rows.push({ proj_id: p.id, type: 'task', title: x[0], due_on: d, link_svc: x[2] || null, sort: i }); });
      T.c.forEach(function (x, i) { rows.push({ proj_id: p.id, type: 'cost', title: x, sort: i }); });
      return (rows.length ? S.sb.from('ds_proj_items').insert(rows) : Promise.resolve({})).then(function (r2) {
        if (r2 && r2.error) toast(errMsg(r2.error), true);
        var inv = Object.keys(S.NEWL).filter(function (k) { return S.NEWL[k]; }); S.NEWL = {};
        return Promise.all(inv.map(function (u) { return S.sb.rpc('ds_proj_add_linked', { p_proj: p.id, p_user: u, p_role: 'edit' }).then(function (q) { return !(q && q.error); }, function () { return false; }); })).then(function (ok) {
          var n = ok.filter(Boolean).length;
          S.tpl = null; S.tab = 'dash'; S.cur = p.id; S.sub = 'task'; toast('「' + title + '」 계획을 만들었습니다' + (inv.length ? ' · ' + n + '명과 함께 계획합니다' : '')); return reload();
        });
      });
    });
  }
  function addItem(type, f) {
    var p = byId(S.cur), t = String(f.t.value || '').trim().slice(0, 120); if (!p || !t) return;
    var row = { proj_id: p.id, type: type, title: t, sort: items(p.id, type).length };
    if (type === 'task' && f.d && f.d.value) row.due_on = f.d.value;
    if (type === 'task' && f.a && num(f.a.value)) row.amount = num(f.a.value);
    if (type === 'task' && S.NOTE && f.n && String(f.n.value || '').trim()) row.note = String(f.n.value).trim().slice(0, 500);
    if (type === 'cost' && f.a) row.amount = num(f.a.value) || null;
    run(S.sb.from('ds_proj_items').insert(row).select().single(), function (r) { (S.I[p.id] = S.I[p.id] || []).push(r.data); render(); var i = root().querySelector('form[data-form="' + type + '"] input'); if (i) try { i.focus(); } catch (e) {} });
  }
  /* 가계부로 보낸 적이 있는 항목(이 기기에만 적어 둠) — 같은 지출을 두 번 남기지 않게 알려 주려고 */
  function sentMap() { try { return JSON.parse(localStorage.getItem('ds.proj.sent') || '{}') || {}; } catch (e) { return {}; } }
  function sent(id) { return !!sentMap()[id]; }
  function markSent(id) { try { var m = sentMap(); m[id] = Date.now(); localStorage.setItem('ds.proj.sent', JSON.stringify(m)); } catch (e) {} }
  function goAsset(x, p) {
    markSent(x.id);
    location.href = '/asset/book/?add=1&qa=1&amt=' + x.amount + '&kind=expense&cat=' + (CAT[p.kind] || 'etc') + '&memo=' + encodeURIComponent(('[' + p.title + '] ' + x.title).slice(0, 60)) + '&date=' + today();
  }
  /* 예산을 적은 할 일을 마쳤을 때: 가계부에도 남길지 묻습니다(2026-11-18 대표 「할 일의 예산은 가계부로 이어지나」). 저절로 넣지 않는 까닭 — 계획한 금액과 실제로 쓴 금액이 다를 수 있고, 가계부 기록은 가계부 화면에서 금액을 확인하고 저장하는 것이 원칙이라서 */
  function askAsset(x) {
    var p = byId(x.proj_id); if (!p || !(+x.amount > 0) || sent(x.id)) return;
    var ov = document.createElement('div'); ov.className = 'ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
    ov.innerHTML = '<div class="sheet"><h2>가계부에도 남기시겠습니까?</h2><p class="sub">「' + esc(x.title) + '」을 마쳤습니다. 적어 둔 예산 <b>' + won(x.amount) + '</b>을 가계부 지출 칸에 채워 드립니다. 실제로 쓴 금액으로 고친 뒤 저장하시면 됩니다.</p>'
      + '<div class="row"><button type="button" class="btn" data-m="cancel">나중에</button><button type="button" class="btn pri" data-m="go">가계부에 남기기</button></div></div>';
    document.body.appendChild(ov);
    ov.addEventListener('click', function (e) { var t = e.target; if (t === ov || (t.closest && t.closest('[data-m=cancel]'))) return ov.remove(); if (t.closest && t.closest('[data-m=go]')) { ov.remove(); goAsset(x, p); } });
  }
  /* 계획서 ↔ 경조사(2026-11-18 대표 지시 「경조사-계획서」): 결혼 준비 계획의 목표일(결혼식 날)에 경조사 장부에 적힌 「받은 결혼 축의금」을 읽어 합계를 보여 줍니다.
     경조사를 쓸 수 있는 회원에게만, 내 기록만 읽고(바꾸지 않음), 못 읽으면 조용히 건너뜁니다 */
  function envLoad(p) {
    if (!S.env || p.kind !== 'wedding' || !p.due_on || S.ENV[p.id + '|' + p.due_on]) return;
    S.ENV[p.id + '|' + p.due_on] = { n: -1 };
    Promise.resolve(S.sb.from('envelope_entries').select('amount').eq('direction', 'in').eq('kind', 'wedding').eq('event_date', p.due_on).limit(5000)).then(function (r) {
      if (!r || r.error) return; var L = r.data || [];
      S.ENV[p.id + '|' + p.due_on] = { n: L.length, sum: L.reduce(function (a, x) { return a + (+x.amount || 0); }, 0) };
      if (S.cur === p.id) render();
    }, function () {});
  }
  function envCard(p) {
    if (!S.env || p.kind !== 'wedding') return '';
    if (!p.due_on) return '';
    envLoad(p); var e = S.ENV[p.id + '|' + p.due_on]; if (!e || e.n < 0) return '';
    return '<div class="card pj-env" data-ds-new="2026-11-18"><h3 class="pj-h3">경조사 장부</h3>' + (e.n
      ? '<p class="sub">결혼식 날(' + md(p.due_on) + ') 받은 축의금 <b>' + e.n + '건 · ' + won(e.sum) + '</b></p>'
      : '<p class="sub">결혼식 날(' + md(p.due_on) + ') 받은 축의금을 경조사에 적으면 여기에 합계가 보입니다. 답례할 분도 경조사에서 챙길 수 있습니다.</p>')
      + '<div class="row"><a class="btn sm" href="/envelope/">경조사 열기</a></div></div>';
  }
  function calKey(p, x) { return x.due_on + '|' + ('[' + p.title + '] ' + x.title).slice(0, 80); }
  function itemById(id) { for (var k in S.I) for (var i = 0; i < S.I[k].length; i++) if (S.I[k][i].id === id) return S.I[k][i]; return null; }
  function patch(x, v) { return run(S.sb.from('ds_proj_items').update(v).eq('id', x.id).select().single(), function (r) { Object.assign(x, r.data); render(); }); }
  function exportAll() {
    var o = { exported_at: new Date().toISOString(), projects: S.P.map(function (p) { return Object.assign({}, p, { items: items(p.id) }); }) };
    var b = new Blob([JSON.stringify(o, null, 1)], { type: 'application/json' }), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'datasmith-project-' + today() + '.json'; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  /* 할 일 고치기(2026-11-18 대표 지시 「할 일에 예산 · 메모도」): 이름 · 기한 · 예산 · 메모를 한 창에서. 저장을 눌렀을 때만 바뀝니다 */
  function editTask(x) {
    var ov = document.createElement('div'); ov.className = 'ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
    ov.innerHTML = '<form class="sheet" data-form="tedit"><h2>할 일 고치기</h2>'
      + '<div class="fld"><label for="te-t">할 일</label><input class="in" id="te-t" name="title" maxlength="120" value="' + esc(x.title) + '"></div>'
      + '<div class="pj-2"><div class="fld"><label for="te-d">기한 (선택)</label><input class="in" type="date" id="te-d" name="due" value="' + (x.due_on || '') + '"></div><div class="fld"><label for="te-a">예산 (선택)</label><input class="in" id="te-a" name="amount" inputmode="numeric" data-comma placeholder="0" value="' + (x.amount ? (+x.amount).toLocaleString('en-US') : '') + '"></div></div>'
      + (S.NOTE ? '<div class="fld"><label for="te-n">메모 (선택)</label><textarea class="in" id="te-n" name="note" maxlength="500" rows="3" placeholder="예: 예약 번호, 준비물, 알아본 내용">' + esc(x.note || '') + '</textarea></div>' : '')
      + '<p class="sub">예산을 적은 할 일은 마치면 그 금액을 「쓴 돈」으로 셉니다.</p>'
      + '<div class="row"><button type="button" class="btn" data-m="cancel">닫기</button><button type="submit" class="btn pri">저장</button></div></form>';
    document.body.appendChild(ov);
    function close() { ov.remove(); }
    ov.addEventListener('click', function (e) { if (e.target === ov || (e.target.closest && e.target.closest('[data-m=cancel]'))) close(); });
    ov.addEventListener('submit', function (e) {
      e.preventDefault(); var f = e.target, t = String(f.title.value || '').trim(); if (!t) return toast('할 일을 적어 주시길 바랍니다', true);
      var a = num(f.amount.value) || null, v = { title: t.slice(0, 120), due_on: f.due.value || null, amount: a, paid: a ? !!x.done : false };
      if (S.NOTE && f.note) v.note = String(f.note.value || '').trim().slice(0, 500) || null;
      run(S.sb.from('ds_proj_items').update(v).eq('id', x.id).select().single(), function (r) { Object.assign(x, r.data); close(); render(); toast('저장했습니다'); });
    });
    try { ov.querySelector('#te-a').focus(); } catch (e) {}
  }
  function editProj(p) {
    var ov = document.createElement('div'); ov.className = 'ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
    ov.innerHTML = '<form class="sheet" data-form="pedit"><h2>계획 고치기</h2>'
      + '<div class="fld"><label for="pe-t">이름</label><input class="in" id="pe-t" name="title" maxlength="60" value="' + esc(p.title) + '"></div>'
      + '<div class="pj-2"><div class="fld"><label for="pe-s">시작일</label><input class="in" type="date" id="pe-s" name="start" value="' + (p.start_on || '') + '"></div><div class="fld"><label for="pe-d">목표일</label><input class="in" type="date" id="pe-d" name="due" value="' + (p.due_on || '') + '"></div></div>'
      + '<div class="fld"><label for="pe-b">전체 예산</label><input class="in" id="pe-b" name="budget" inputmode="numeric" data-comma value="' + (p.budget ? (+p.budget).toLocaleString('en-US') : '') + '"></div>'
      + '<div class="fld"><label for="pe-n">메모 (선택)</label><textarea class="in" id="pe-n" name="note" maxlength="1000" rows="3">' + esc(p.note || '') + '</textarea></div>'
      + '<div class="row"><button type="button" class="btn" data-m="cancel">닫기</button><button type="submit" class="btn pri">저장</button></div></form>';
    document.body.appendChild(ov);
    function close() { ov.remove(); }
    ov.addEventListener('click', function (e) { if (e.target === ov || (e.target.closest && e.target.closest('[data-m=cancel]'))) close(); });
    ov.addEventListener('submit', function (e) {
      e.preventDefault(); var f = e.target, t = String(f.title.value || '').trim(); if (!t) return toast('이름을 적어 주시길 바랍니다', true);
      if (f.due.value && f.start.value && f.due.value < f.start.value) return toast('목표일이 시작일보다 앞입니다', true);
      run(S.sb.from('ds_proj').update({ title: t.slice(0, 60), start_on: f.start.value || null, due_on: f.due.value || null, budget: num(f.budget.value) || null, note: String(f.note.value || '').trim() || null }).eq('id', p.id).select().single(), function (r) { Object.assign(p, r.data); close(); render(); toast('저장했습니다'); });
    });
  }
  /* 홈 한 줄 「(계획 이름) 고치기·열기·지우기」(2026-11-16): 그 계획을 열고, 고치기는 「계획 고치기」 창까지(지우기는 열린 화면의 단추로) */
  window.DS_REC_OPEN = function (op, id, qa) {
    var n = 0;
    (function w() {
      var p = (S.P || []).length ? byId(id) : null;
      if (!p) { if (++n < 60) return setTimeout(w, 150); return; }
      /* 「가을 이사 예산 이사업체 80만원」「가을 이사 함께 계획」(2026-11-17): 예산 칸을 채우거나 함께 계획 칸을 엽니다(저장·초대는 이용자가 누름) */
      S.cur = p.id; S.tab = 'dash'; S.sub = (op === 'share' && SHARE) ? 'mem' : 'task'; S.openCost = op === 'cost'; render(); S.openCost = false; window.scrollTo(0, 0);
      if (op === 'cost') { var cT = root().querySelector('form[data-form="cost"] input[name=t]'), cA = root().querySelector('form[data-form="cost"] input[name=a]'); if (cT && qa && qa.costt) cT.value = String(qa.costt).slice(0, 120); if (cA && qa && +qa.amt) cA.value = (+qa.amt).toLocaleString('ko-KR'); if (cT) { try { (qa && qa.costt ? cA : cT).focus(); } catch (e) {} } toast('「' + p.title + '」 예산 칸을 채웠습니다. 「더하기」를 누르시길 바랍니다'); return; }
      if (op === 'edit' && !(qa && qa.rectask)) { editProj(p); if (qa && /^\d{4}-\d{2}-\d{2}$/.test(qa.to || '')) setTimeout(function () { var dd = document.getElementById('pe-d'); if (dd) { dd.value = qa.to; dd.dispatchEvent(new Event('input', { bubbles: true })); try { dd.focus(); } catch (e) {} toast('날짜를 채웠습니다. 저장을 누르시길 바랍니다'); } }, 150); }
      if ((op === 'done' || op === 'archive') && !(qa && qa.rectask)) {   /* 「가을 이사 끝」「가을 이사 보관」: 그 단추를 눈에 띄게(누르기는 이용자) */
        setTimeout(function () { var sb = root().querySelector('[data-act="status"][data-v="' + (op === 'done' ? 'done' : 'archived') + '"]'); if (sb) { try { sb.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {} sb.style.outline = '2px solid var(--u-acc)'; } toast(sb ? '「' + sb.textContent + '」을 누르시길 바랍니다' : '계획 목록에서 바꿀 수 있습니다'); }, 120);
      }
      if (qa && qa.rectask) {   /* 할 일 하나(2026-11-17): 그 줄로 가서 눈에 띄게 — 완료는 왼쪽 네모, 지우기는 휴지통을 이용자가 누름 */
        setTimeout(function () { var b = root().querySelector('[data-id="' + qa.rectask + '"]'); var li = b && b.closest('li'); if (!li) return; try { li.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {} li.style.outline = '2px solid var(--u-acc)'; li.style.borderRadius = '10px'; setTimeout(function () { li.style.outline = ''; }, 4000);
          toast(op === 'done' ? '「' + (qa.recname || '') + '」 왼쪽 네모를 누르면 마친 할 일이 됩니다' : op === 'del' ? '「' + (qa.recname || '') + '」 오른쪽 지우기를 누르시길 바랍니다' : '「' + (qa.recname || '') + '」 할 일입니다'); }, 120);
      }
      if (op === 'add') { var i = root().querySelector('[data-form="task"] input[name="t"]'); if (i) try { i.focus(); } catch (e) {} }
    })();
    return true;
  };
  var ACT = {
    tab: function (b) { S.tab = b.getAttribute('data-v'); if (S.tab !== 'dash') S.cur = null; if (S.tab !== 'prep') S.tpl = null; render(); window.scrollTo(0, 0); },
    tpl: function (b) { S.tpl = b.getAttribute('data-v') || null; S.tab = 'prep'; render(); window.scrollTo(0, 0); },
    open: function (b) { S.cur = b.getAttribute('data-id'); S.tab = 'dash'; S.sub = 'task'; render(); window.scrollTo(0, 0); },
    back: function () { S.cur = null; render(); },
    sub: function (b) { S.sub = b.getAttribute('data-v'); render(); },
    edit: function (b) { var p = byId(b.getAttribute('data-id')); if (p) editProj(p); },
    status: function (b) { var p = byId(b.getAttribute('data-id')), v = b.getAttribute('data-v'); if (!p) return; run(S.sb.from('ds_proj').update({ status: v }).eq('id', p.id).select().single(), function (r) { Object.assign(p, r.data); if (v !== 'on' && S.cur === p.id && S.tab === 'dash' && v === 'archived') S.cur = null; render(); toast(v === 'done' ? '끝난 계획으로 옮겼습니다' : v === 'archived' ? '보관함으로 옮겼습니다' : '다시 진행합니다'); }); },
    done: function (b) { var x = itemById(b.getAttribute('data-id')); if (!x) return; var was = x.done; Promise.resolve(patch(x, +x.amount > 0 ? { done: !x.done, paid: !x.done } : { done: !x.done })).then(function () { if (!was && x.done) askAsset(x); }); },   /* 예산을 적은 할 일은 마치면 쓴 돈으로 */
    tedit: function (b) { var x = itemById(b.getAttribute('data-id')); if (x) editTask(x); },
    paid: function (b) { var x = itemById(b.getAttribute('data-id')); if (x) patch(x, { paid: !x.paid }); },
    amt: function (b) { var x = itemById(b.getAttribute('data-id')); if (!x) return; var v = window.prompt('「' + x.title + '」 금액(원)', x.amount ? String(x.amount) : ''); if (v == null) return; patch(x, { amount: num(v) || null }); },
    idel: function (b) { var x = itemById(b.getAttribute('data-id')); if (!x) return; if (!window.confirm('「' + x.title + '」을(를) 지우시겠습니까?\n지우면 되돌릴 수 없습니다.')) return; run(S.sb.from('ds_proj_items').delete().eq('id', x.id), function () { S.I[x.proj_id] = (S.I[x.proj_id] || []).filter(function (y) { return y.id !== x.id; }); render(); }); },
    pdel: function (b) { var p = byId(b.getAttribute('data-id')); if (!p) return; if (!window.confirm('「' + p.title + '」 계획과 그 안의 할 일·예산·메모를 모두 지우시겠습니까?\n지우면 되돌릴 수 없습니다. 먼저 「설정 → 파일로 내려받기」로 보관할 수 있습니다.')) return; if (!window.confirm('정말 지우시겠습니까?')) return; run(S.sb.from('ds_proj').delete().eq('id', p.id), function () { S.P = S.P.filter(function (q) { return q.id !== p.id; }); delete S.I[p.id]; if (S.cur === p.id) S.cur = null; render(); toast('지웠습니다'); }); },
    tocal: function (b) {
      var x = itemById(b.getAttribute('data-id')), p = x && byId(x.proj_id); if (!x || !x.due_on) return;
      /* 같은 날 같은 이름의 일정이 이미 있으면 다시 넣지 않습니다(2026-11-18 대표 지적: 누를 때마다 같은 일정이 또 생김) */
      var ct = ('[' + p.title + '] ' + x.title).slice(0, 80);
      if (S.busy) return;
      Promise.resolve(S.sb.from('ds_calendar_items').select('id').eq('user_id', S.uid).eq('day', x.due_on).eq('title', ct).limit(1)).then(function (q) {
        if (q && !q.error && q.data && q.data.length) { S.CAL[calKey(p, x)] = 1; render(); return toast('이미 ' + md(x.due_on) + ' 캘린더에 있습니다'); }
        run(S.sb.from('ds_calendar_items').insert({ user_id: S.uid, day: x.due_on, kind: 'event', title: ct, body: '', at_time: null }), function () { S.CAL[calKey(p, x)] = 1; render(); toast(md(x.due_on) + ' 캘린더에 넣었습니다'); if (!x.link_svc) patch(x, { link_svc: 'cal' }); });
      }, function () { toast('캘린더를 확인하지 못했습니다. 잠시 뒤 다시 눌러 주시길 바랍니다', true); });
    },
    toasset: function (b) {
      var x = itemById(b.getAttribute('data-id')), p = x && byId(x.proj_id); if (!x || !x.amount) return;
      if (sent(x.id) && !window.confirm('이 항목은 가계부로 한 번 보낸 적이 있습니다.\n가계부에 같은 지출이 두 번 남을 수 있습니다. 다시 보내시겠습니까?')) return;
      goAsset(x, p);
    },
    /* 사업 일로 쓴 돈(가게 꾸미기·행사 준비 등)은 매출·손익의 비용으로도(2026-11-17 대표 지시). 매출·손익을 쓰는 회원에게만 보이고, 금액·메모만 채워 두며 저장은 그 화면에서 이용자가 누릅니다 */
    tobiz: function (b) {
      var x = itemById(b.getAttribute('data-id')), p = x && byId(x.proj_id); if (!x || !x.amount) return;
      var memo = ('[' + p.title + '] ' + x.title).slice(0, 200);
      try { localStorage.setItem('ds.qa', JSON.stringify({ svc: 'business', act: 'expense', amt: +x.amount, memo: memo, t: memo, note: '계획서에서 넘어온 금액과 메모를 채웠습니다. 항목을 고르고 저장을 누르시길 바랍니다.', at: Date.now() })); } catch (e) {}
      location.href = '/business/';
    },
    export: exportAll,
    newadd: function () {
      var e = $('pj-me'), r = $('pj-mr'), v = String(e && e.value || '').trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return toast('메일 주소를 다시 확인해 주시길 바랍니다', true);
      if (S.NEW.some(function (x) { return x.e === v; })) return toast('이미 넣은 주소입니다', true);
      if (S.NEW.length >= 10) return toast('한 계획에 함께할 수 있는 사람 수를 넘었습니다', true);
      var keep = keepPrep(); S.NEW.push({ e: v, r: r ? r.value : 'edit' }); render(); restorePrep(keep);
    },
    lpick: function (b) { var u = b.getAttribute('data-u'), keep = keepPrep(); S.NEWL[u] = !S.NEWL[u]; render(); restorePrep(keep); },
    ladd: function (b) { var p0 = byId(S.cur); if (!p0) return; run(S.sb.rpc('ds_proj_add_linked', { p_proj: p0.id, p_user: b.getAttribute('data-u'), p_role: b.getAttribute('data-v') }), function () { delete S.MEM[p0.id]; render(); toast('함께 계획합니다. 상대 홈 알림 센터에도 알렸습니다.'); }); },
    newx: function (b) { var keep = keepPrep(); S.NEW.splice(+b.getAttribute('data-v'), 1); render(); restorePrep(keep); },
    inv: function (b) {
      var yes = b.getAttribute('data-v') === '1';
      run(S.sb.rpc('ds_proj_invite_answer', { p_id: b.getAttribute('data-id'), p_accept: yes }), function (r) { toast(yes ? '계획에 함께합니다' : '요청을 거절했습니다'); return reload().then(function () { if (yes && r.data && r.data.proj_id) { S.cur = r.data.proj_id; S.tab = 'dash'; S.sub = 'task'; render(); } }); });
    },
    mrole: function (b) { var pid = S.cur; run(S.sb.rpc('ds_proj_member_set', { p_id: b.getAttribute('data-id'), p_role: b.getAttribute('data-v') }), function () { delete S.MEM[pid]; render(); toast('권한을 바꿨습니다'); }); },
    mout: function (b) {
      var leave = b.getAttribute('data-v') === 'leave', pid = S.cur;
      if (!window.confirm(leave ? '이 계획에서 나오시겠습니까?\n다시 들어오려면 만든 사람이 다시 불러야 합니다.' : '이 사람을 계획에서 빼시겠습니까?')) return;
      run(S.sb.rpc('ds_proj_member_set', { p_id: b.getAttribute('data-id'), p_role: null }), function () { delete S.MEM[pid]; if (leave) { S.cur = null; toast('계획에서 나왔습니다'); return reload(); } render(); toast('뺐습니다'); });
    }
  };
  function keepPrep() { var f = root().querySelector('form[data-form="proj"]'); if (!f) return null; return { t: f.title.value, s: f.start.value, d: f.due.value, b: f.budget.value }; }
  function restorePrep(k) { var f = root().querySelector('form[data-form="proj"]'); if (!f || !k) return; f.title.value = k.t; f.start.value = k.s; f.due.value = k.d; f.budget.value = k.b; var e = $('pj-me'); if (e) try { e.focus(); } catch (x) {} }
  function fail(e) { if (isMissing(e)) { S.missing = true; return render(); } draw(head() + '<div class="card"><h2>불러오지 못했습니다</h2><p class="sub">' + esc(errMsg(e)) + '</p><button class="btn pri" data-act="tab" data-v="dash">다시 시도</button></div>'); }
  function bind() {
    document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-act]'); if (!b || !root().contains(b)) return; var f = ACT[b.getAttribute('data-act')]; if (f) { e.preventDefault(); f(b); } });
    document.addEventListener('submit', function (e) {
      var f = e.target; if (!root().contains(f)) return; var k = f.getAttribute('data-form'); if (!k) return; e.preventDefault();
      if (k === 'minv') { var p0 = byId(S.cur), em = String(f.e.value || '').trim(); if (!p0 || !em) return; return run(S.sb.rpc('ds_proj_invite', { p_proj: p0.id, p_email: em, p_role: f.r.value }), function () { delete S.MEM[p0.id]; render(); toast('함께하자고 보냈습니다. 상대가 「함께하기」를 누르면 들어옵니다.'); }); }
      if (k === 'proj') create(f); else if (k === 'task' || k === 'cost' || k === 'note') addItem(k, f);
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target && e.target.id === 'pj-me') { e.preventDefault(); ACT.newadd(); } });
    document.addEventListener('input', function (e) { var t = e.target; if (t && t.hasAttribute && t.hasAttribute('data-comma')) { var d = String(t.value).replace(/[^\d]/g, '').slice(0, 12); t.value = d ? (+d).toLocaleString('en-US') : ''; } });
  }
  /* 홈 「한 줄로 바로 적기」에서 넘어온 내용(2분 안): 「이사 준비 전입신고」 → 진행 중인 이사 계획의 할 일 칸을 채움(저장은 이용자가 누름). 계획이 없으면 그 계획 틀을 엽니다 */
  function inviteLink() { if (/[?&]invite=1/.test(location.search)) { S.tab = 'dash'; S.cur = null; render(); var c = root().querySelector('.pj-inv'); if (c) try { c.scrollIntoView({ block: 'start' }); } catch (e) {} } }
  function handoff() {
    var qa = null; try { qa = JSON.parse(localStorage.getItem('ds.qa') || 'null'); } catch (e) {}
    if (!qa || qa.svc !== 'project' || Date.now() - (+qa.at || 0) > 120000) return;
    try { localStorage.removeItem('ds.qa'); } catch (e) {}
    var on = S.P.filter(function (p) { return p.status === 'on' && (qa.proj ? p.id === qa.proj : (!qa.kind || p.kind === qa.kind)); });
    if (!on.length && qa.proj) on = S.P.filter(function (p) { return p.status === 'on' && (!qa.kind || p.kind === qa.kind); });
    if (!on.length) { S.tab = 'prep'; S.tpl = qa.kind || 'etc'; render(); toast('먼저 ' + (KIND[qa.kind] ? KIND[qa.kind] + ' ' : '') + '계획을 만드시길 바랍니다. 만든 뒤 할 일을 더할 수 있습니다.'); return; }
    S.tab = 'dash'; S.cur = on[0].id; S.sub = 'task'; render();
    var i = root().querySelector('form[data-form="task"] input[name=t]'); if (i && qa.task) { i.value = String(qa.task).slice(0, 120); var dI = root().querySelector('form[data-form="task"] input[name=d]'); if (dI && /^\d{4}-\d{2}-\d{2}$/.test(qa.due || '')) dI.value = qa.due; try { i.focus(); } catch (e) {} toast('「' + on[0].title + '」 할 일 칸을 채웠습니다. 「더하기」를 누르시길 바랍니다.'); }
  }
  function init() {
    if (!window.supabase || !window.supabase.createClient) return setTimeout(init, 150);
    S.sb = window.__dsGateSb || (window.__dsGateSb = window.supabase.createClient(SB_URL, SB_KEY));
    S.sb.auth.getSession().then(function (r) {
      var s = r && r.data && r.data.session; if (!s) { location.replace('/login.html?next=' + encodeURIComponent(location.pathname)); return; }
      S.uid = s.user.id;
      /* 7일 무료 체험·플랜 이용 중에만(2026-11-17 대표 지시): 다른 서비스 가운데 하나라도 쓸 수 있어야 엽니다. 기록은 지우지 않고 그대로 둡니다. 확인이 안 되면(통신 오류) 열어 둡니다 */
      return Promise.resolve(S.sb.rpc('my_service_access')).then(function (x) {
        S.env = !!(x && !x.error && (x.data || []).some(function (r) { return r && r.service_key === 'envelope' && r.allowed === true; }));
        S.biz = !!(x && !x.error && (x.data || []).some(function (r) { return r && r.service_key === 'business' && r.allowed === true; }));
        var pjRow = (x && !x.error && (x.data || []).filter(function (r) { return r && r.service_key === 'project'; })[0]) || null;   /* 2026-11-17 대표 지시: 계획서도 서비스 하나 — 서버 목록에 있으면 그 권한으로, 아직 없으면 예전처럼(다른 서비스 가운데 하나라도) */
        if (x && !x.error && !(pjRow ? pjRow.allowed === true : (x.data || []).some(function (r) { return r && r.allowed === true; }))) {
          root().innerHTML = '<div class="card" style="margin:24px auto;max-width:520px;text-align:center"><h2>계획서를 쓸 수 있는 기간이 끝났습니다</h2><p class="sub" style="margin:10px 0 16px">' + (pjRow ? '계획서는 7일 무료 체험 기간이나, 이용 중인 플랜에서 계획서를 고른 동안 쓸 수 있습니다. 적어 둔 계획은 그대로 보관되어 있으며, 플랜에서 계획서를 고르면 이어서 쓸 수 있습니다.' : '계획서는 7일 무료 체험 기간과 플랜을 이용하는 동안 쓸 수 있습니다. 적어 둔 계획은 그대로 보관되어 있으며, 플랜을 이용하면 이어서 쓸 수 있습니다.') + '</p><a class="btn pri" href="/account.html#plans">플랜 보기</a></div>';
          return;
        }
        return reload().then(handoff).then(inviteLink);
      }, function () { return reload().then(handoff).then(inviteLink); });
    }).catch(fail);
  }
  document.addEventListener('DOMContentLoaded', function () { bind(); init(); });
  window.PROJECT_CORE = { S: S, ACT: ACT, render: function () { render(); } };
})();
