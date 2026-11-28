/* 가록 UNIFY — Business 와 같은 5개 탭 + 메뉴 카드 구성을 Pet · CV · Asset 에도 제공 (v2.50.0)
   · 기존 화면·메뉴·기능은 그대로 두고, 위쪽에 같은 모양의 탭(대시보드·입력·관리·보고서·설정)만 얹습니다.
   · 새 메뉴가 생기면 아래 REG 에 한 줄만 추가하면 됩니다 (rule 11: 등록·관리는 쉽게).
   · 삭제하려면 각 서비스 페이지의 이 스크립트 연결만 빼면 원래대로 돌아갑니다. */
(function () {
  'use strict';
  /* 옛 가계부 첫 화면(/asset/ · /asset/book/)을 홈 화면 앱 · 즐겨찾기로 열면 가계부로 보냅니다(2026-11-20 QA — 운영 오류 기록에 옛 화면 접속이 남아 있었음).
     물음표 뒤 값이 있는 세부 주소(가족 초대 수락 · 물건 상세 등)는 아직 가계부가 이어 쓰므로 그대로 둡니다. */
  try { var old = /^(\/(?:kr|en))?\/asset\/(?:book\/)?(?:index\.html)?$/.exec(location.pathname); if (old && !location.search && !location.hash) { location.replace((old[1] || '') + '/ledger/'); return; } } catch (e) {}
  var p = location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, ''), SVC = p.indexOf('/pet') === 0 ? 'pet' : p.indexOf('/cv') === 0 ? 'cv' : p.indexOf('/asset') === 0 ? 'asset' : '';
  if (!SVC) return;
  var A = '/asset/';
  /* 탭: [키, 이름]. 입력·관리는 메뉴 카드 목록(hub), 나머지는 바로 이동 */
  var TABS = [['dash', '대시보드'], ['input', '입력'], ['manage', '기록'], ['rep', '통계'], ['set', '설정']];   /* 2026-11-23 대표 「관리 > 기록(기록 내역에 관한 모든 것) · 보고서 > 통계(분석에 관한 모든 것)」 */
  /* go: 서비스별 이동 값 — pet: 메뉴 data-v / cv: 메뉴 data-tab / asset: 주소 */
  var REG = {
    pet: {
      dash: 'today', rep: 'report', set: 'profile',
      /* 기록 = 기록 내역 전부(종류별 목록 + 일괄 관리), 통계 = 분석 전부(건강 보고서 · 성분 분석 · 급여 · 칼로리 계산), 설정 = 반려동물 · 함께 관리 */
      input: [],
      manage: [['health', '건강 기록', '체중·접종·질병을 기록합니다'], ['excreta', '배변 기록', '대변 · 소변 · pH 검사 기록'], ['visits', '내원 기록', '병원 방문·처방·비용'], ['activity', '산책·활동', '산책과 활동 기록'], ['log', '급여', '사료·간식·영양제를 먹인 기록'], ['behavior', '행동', '긁기·핥기 같은 행동 기록'], ['water', '음수량', '물 마신 양 기록'], ['meds', '투약', '약 먹이는 시각과 먹였는지 기록'], ['groom', '그루밍', '목욕·양치·빗질·발톱 정리 기록'], ['train', '훈련', '연습한 훈련과 결과 기록'], ['bulk', '일괄 관리', '여러 기록을 한 번에 입력·수정']],
      repL: [['report', '건강 보고서', '몸무게 · 활동 · 배변 흐름'], ['scan', '성분 분석', '사료·간식 성분 분석'], ['food', '급여·칼로리', '급여량과 칼로리 계산']],
      setL: [['profile', '반려동물', '프로필 · 알러지 · 알림'], ['share', '함께 관리', '가족과 기록 공유']]
    },
    cv: {
      dash: 'profile', rep: 'logs', set: 'settings',
      input: [['bulk', '가진 이력서로 한 번에', '쓰던 이력서 파일을 AI 도구로 정리해 한 번에 넣기'], ['sections', '섹션 구성', '경력·학력·프로젝트 등 섹션 편집']],
      manage: [['codes', '열람 코드', '열람 코드 발급·만료·회수'], ['inforeq', '정보 요청', '열람자의 정보 요청 확인']]
    },
    asset: {
      dash: A, rep: A + 'reports/', set: A + 'settings/',
      input: [[A + 'assets/new/', '자산 등록', '이름만 입력해도 저장됩니다'], [A + 'assets/bulk/', '일괄 등록', '여러 자산을 한 번에 등록'], [A + 'assets/', '자산 목록', '등록한 자산 보기·수정']],
      manage: [[A + 'metrics/', '가치·비용 분석', '현재 가치·감가상각 분석'], [A + 'disposals/', '처분 관리', '매각·폐기 처리와 기록'], [A + 'shared/', '함께 관리', '가족과 자산 공유']]
    }
  }[SVC];
  if (window.EW_CARE && REG && REG.manage) REG.manage = REG.manage.filter(function (m) { return ['share', 'community', 'party'].indexOf(m[0]) < 0; });   /* everwalk.app/care: 커뮤니티·산책 파티·함께 관리 없음 */
  var LABEL = { pet: '다이어리', cv: '이력서', asset: '가계부' }[SVC];

  function el(h) { var d = document.createElement('div'); d.innerHTML = h; return d.firstChild; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* 현재 위치 → 탭 키, 서브 이름 */
  function current() {
    var cur = '', key = '';
    if (SVC === 'pet') { var on = document.querySelector('#railNav .nav-item.on'); key = on ? on.getAttribute('data-v') : ''; }
    else if (SVC === 'cv') { var o = document.querySelector('.side__nav .is-on'); key = o ? o.getAttribute('data-tab') : ''; }
    else { var path = location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '').replace(/index\.html$/, ''); key = path; }
    if (!key) return { tab: '', sub: '' };
    var found = null;
    if (REG.repL) [['rep', REG.repL], ['set', REG.setL]].forEach(function (z) { (z[1] || []).forEach(function (it) { if (key === it[0] && !found) found = { tab: z[0], sub: it[1] }; }); });
    if (found) return found;
    if (key === REG.dash || (SVC === 'asset' && (key === A || key === A.slice(0, -1)))) return { tab: 'dash', sub: '' };
    if (key === REG.rep || (SVC === 'asset' && key.indexOf(REG.rep) === 0)) return { tab: 'rep', sub: '' };
    if (key === REG.set || (SVC === 'asset' && key.indexOf(REG.set) === 0)) return { tab: 'set', sub: '' };
    ['input', 'manage'].forEach(function (t) { REG[t].forEach(function (it) { var m = SVC === 'asset' ? (key === it[0] || (it[0] !== A + 'assets/' && key.indexOf(it[0]) === 0) || (it[0] === A + 'assets/' && /\/assets\/(?!new|bulk)/.test(key))) : key === it[0]; if (m && !found) found = { tab: t, sub: it[1] }; }); });
    if (!found && SVC === 'asset' && /\/assets\//.test(key)) found = { tab: 'input', sub: '자산' };
    return found || { tab: '', sub: '' };
  }

  function go(v) {
    closeHub();
    if (SVC === 'pet') { var b = document.querySelector('#railNav .nav-item[data-v="' + v + '"]'); if (b) b.click(); }
    else if (SVC === 'cv') { var c = document.querySelector('.side__nav [data-tab="' + v + '"]'); if (c) c.click(); }
    else if (location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '').replace(/index\.html$/, '') !== v) location.href = v;
    else window.scrollTo(0, 0);
  }

  var mainSel = { pet: '#view', cv: 'main.main', asset: 'main' }[SVC];
  function closeHub() { document.documentElement.removeAttribute('data-ds-hub'); var h = document.getElementById('ds-hub'); if (h) h.remove(); }
  function openHub(tab) {
    closeHub();
    var tb = TABS.filter(function (t) { return t[0] === tab; })[0], items = REG[tab];
    /* 처음 7일(대표 지시 2026-11-15): 메뉴 카드는 앞의 3개만 보이고 나머지는 「다른 기능 더 보기」로 접어 둡니다(기능은 그대로, 누르면 펼침) */
    var nb = 0; try { nb = +localStorage.getItem('ds.newbie.until') || 0; } catch (e) {}
    var fold = nb > Date.now() && items.length > 3;
    var h = el('<div id="ds-hub" class="ds-hub" role="region" aria-label="' + tb[1] + '"><div class="ds-hubgrid">' + items.map(function (it, i) { return '<button type="button" class="ds-hubc" data-i="' + i + '"' + (fold && i >= 3 ? ' hidden' : '') + '><b>' + esc(it[1]) + '</b><span>' + esc(it[2]) + '</span><i aria-hidden="true">›</i></button>'; }).join('') + (fold ? '<button type="button" class="ds-hubc ds-hubmore" data-ds-new="2026-11-15"><b>다른 기능 더 보기 (' + (items.length - 3) + ')</b><span>처음에는 위의 기능만으로 충분합니다</span><i aria-hidden="true">›</i></button>' : '') + '</div></div>');
    h.addEventListener('click', function (e) { var mo = e.target.closest('.ds-hubmore'); if (mo) { [].forEach.call(h.querySelectorAll('.ds-hubc[hidden]'), function (x) { x.hidden = false; }); mo.remove(); return; } var b = e.target.closest('.ds-hubc'); if (b) go(items[+b.getAttribute('data-i')][0]); });
    var bar = document.getElementById('ds-tabs'); bar.parentNode.insertBefore(h, bar.nextSibling);
    document.documentElement.setAttribute('data-ds-hub', '1'); paint(tab, '', true);
  }

  /* 그림 알약 아이콘 · 기록 묶음(2026-11-26 대표 메뉴 시안 「B」) */
  var PICO = { health: ['#A8432F', 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z'], excreta: ['#8A5A3C', 'M5 19c0-8 6-14 14-14 0 8-6 14-14 14zM5 19l7-7'], visits: ['#3C5A73', 'M4 20V9l8-5 8 5v11zM12 10v6M9 13h6'],
    activity: ['#5F6E1E', 'M13 3.5a1.6 1.6 0 1 0 0 .01M10 21l2-6 3 3v3M8 11l4-3 3 3 3 1M12 8l-1 5'], log: ['#B7862C', 'M4 11h16a8 8 0 0 1-16 0zM9 7c0-1 1-2 2-2M13 7c0-1 1-2 2-2'], behavior: ['#7A5BA8', 'M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6'],
    water: ['#2F6F8F', 'M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z'], meds: ['#8C4A5E', 'M10.5 3.5a5 5 0 0 1 7 7l-7 7a5 5 0 0 1-7-7zM7 10l7 7'], train: ['#B7862C', 'M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6-5.3-3-5.3 3 1.2-6L3.4 9.3l6-.7z'], groom: ['#4F7A6A', 'M6 7a2.5 2.5 0 1 0 0 .01M6 17a2.5 2.5 0 1 0 0 .01M8 8l12 9M8 16l12-9'],
    bulk: ['#6E655B', 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5'], report: ['#A8432F', 'M5 20V10M12 20V4M19 20v-7'], scan: ['#7A5BA8', 'M3 12s3-6 9-6 9 6 9 6-3 6-9 6-9-6-9-6zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z'], food: ['#B7862C', 'M4 11h16a8 8 0 0 1-16 0zM9 7c0-1 1-2 2-2M13 7c0-1 1-2 2-2'],
    profile: ['#3C5A73', 'M8 9.5a1.5 1.5 0 1 0 0 .01M16 9.5a1.5 1.5 0 1 0 0 .01M5 13a1.5 1.5 0 1 0 0 .01M19 13a1.5 1.5 0 1 0 0 .01M12 14c-3 0-5 2.5-5 4.5 0 1 1 1.5 2 1.5h6c1 0 2-.5 2-1.5 0-2-2-4.5-5-4.5z'], share: ['#5F6E1E', 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM17 11a3 3 0 1 0 0-6M3 20c0-3 3-5 6-5s6 2 6 5M15 15c3 0 6 2 6 5'] };
  var PGRP = [['몸 · 건강', ['health', 'visits', 'meds', 'excreta']], ['먹고 마시기', ['log', 'water']], ['생활', ['activity', 'behavior', 'groom', 'train']]];
  function listOf(tab) { return tab === 'rep' && REG.repL ? REG.repL : tab === 'set' && REG.setL ? REG.setL : REG[tab]; }
  function paint(tab, sub, hub) {
    var bar = document.getElementById('ds-tabs'); if (!bar) return;
    [].forEach.call(bar.querySelectorAll('[data-t]'), function (b) { b.setAttribute('aria-selected', String(b.getAttribute('data-t') === tab)); });
    var cr = document.getElementById('ds-crumb');
    if (cr) cr.remove();
    /* 돌봄(2026-11-19 대표 지시 「가계부처럼 보기 좋게」): 관리 · 입력은 카드 목록 대신 위쪽 알약 줄 + 바로 첫 화면(가계부의 「가계부 기록 · 고정비 · 자산」과 같은 모양) */
    if (SVC === 'pet' && sub && !hub && (tab === 'input' || tab === 'manage' || ((tab === 'rep' || tab === 'set') && REG.repL))) {
      /* 2026-11-26 대표 메뉴 시안 「B」: 색 동그라미 아이콘 알약, 기록 탭은 몸 · 건강 / 먹고 마시기 / 생활 묶음 + 일괄 관리는 오른쪽 위 작은 단추(datasmith-fit.css .ds-ip*) */
      var pill = function (it) { var ic = PICO[it[0]] || ['#6E655B', 'M5 12h14']; return '<button type="button" role="tab" data-chip="' + esc(it[0]) + '" class="ds-ip' + (it[1] === sub ? ' on' : '') + '" aria-selected="' + (it[1] === sub) + '"><span class="ds-ipi" style="background:' + ic[0] + '"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + ic[1] + '"/></svg></span>' + esc(it[1]) + '</button>'; };
      var L0 = listOf(tab), byK = {}; L0.forEach(function (it) { byK[it[0]] = it; });
      var inner = tab === 'manage' ? PGRP.map(function (g, gi) {
          var its = g[1].map(function (k) { return byK[k]; }).filter(Boolean); if (!its.length) return '';
          return '<div class="ds-ipg"><div class="ds-ipg-h"><span>' + g[0] + '</span>' + (gi === 0 && byK.bulk ? '<button type="button" data-chip="bulk"' + (byK.bulk[1] === sub ? ' aria-current="true"' : '') + '><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 3l9 5-9 5-9-5zM3 13l9 5 9-5"/></svg>' + esc(byK.bulk[1]) + '</button>' : '') + '</div><div class="ds-ipr">' + its.map(pill).join('') + '</div></div>';
        }).join('') + (function () { var used = {}; PGRP.forEach(function (g) { g[1].forEach(function (k) { used[k] = 1; }); }); used.bulk = 1; var rest = L0.filter(function (it) { return !used[it[0]]; }); return rest.length ? '<div class="ds-ipg"><div class="ds-ipr">' + rest.map(pill).join('') + '</div></div>' : ''; })()
        : '<div class="ds-ipg"><div class="ds-ipr">' + L0.map(pill).join('') + '</div></div>';
      var row = el('<div id="ds-crumb" class="ds-chiprow ds-ipm" role="tablist">' + inner + '</div>');
      row.addEventListener('click', function (e) { var b = e.target.closest('[data-chip]'); if (b) go(b.getAttribute('data-chip')); });
      bar.parentNode.insertBefore(row, bar.nextSibling);
      try { var on = row.querySelector('.on'); if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e2) {}
      return;
    }
    if (sub && !hub && (tab === 'input' || tab === 'manage')) {
      var c = el('<div id="ds-crumb" class="ds-crumb"><button type="button" class="ds-btn" data-hub="' + tab + '">‹ ' + TABS.filter(function (t) { return t[0] === tab; })[0][1] + '</button><b>' + esc(sub) + '</b></div>');
      c.querySelector('button').addEventListener('click', function () { openHub(tab); });
      bar.parentNode.insertBefore(c, bar.nextSibling);
    }
  }

  function anchor() {
    if (SVC === 'pet') { var m = document.querySelector('.app .main'); return m ? { parent: m, before: m.firstChild } : null; }
    if (SVC === 'cv') { var mm = document.querySelector('main.main'); return mm ? { parent: mm, before: mm.firstChild } : null; }
    var mn = document.querySelector('main'); return mn && mn.parentNode ? { parent: mn.parentNode, before: mn } : null;
  }

  var last = '';
  function ensure() {
    if (SVC === 'pet' && document.getElementById('auth') && document.getElementById('auth').offsetParent) return;   // 로그인 화면에는 표시 안 함
    var a = anchor(); if (!a) return;
    var bar = document.getElementById('ds-tabs');
    if (!bar || bar.parentNode !== a.parent) {
      if (bar) bar.remove();
      bar = el('<div id="ds-tabs" class="ds-tabs" role="tablist" aria-label="' + LABEL + ' 메뉴">' + TABS.map(function (t) { return '<button type="button" role="tab" data-t="' + t[0] + '" aria-selected="false">' + t[1] + '</button>'; }).join('') + '</div>');
      bar.addEventListener('click', function (e) {
        var b = e.target.closest('[data-t]'); if (!b) return; var t = b.getAttribute('data-t');
        if (SVC === 'pet' && (t === 'input' || t === 'manage' || ((t === 'rep' || t === 'set') && REG.repL))) { var cur0 = current(); if (cur0.tab !== t) go(listOf(t)[0][0]); return; }
        if (t === 'input' || t === 'manage') { document.getElementById('ds-hub') && document.documentElement.getAttribute('data-ds-hub') && last === 'hub:' + t ? (closeHub(), last = '', ensure()) : openHub(t); last = 'hub:' + t; return; }
        go(REG[t]);
      });
      a.parent.insertBefore(bar, a.before); last = '';
    }
    if (document.documentElement.getAttribute('data-ds-hub')) return;
    var c = current(), sig = c.tab + '|' + c.sub + '|' + !!document.getElementById('ds-crumb');
    if (sig !== last) { last = sig; paint(c.tab, c.sub, false); }
  }


  /* 이모지 → 같은 색·크기의 선형 아이콘 (표시만 바꿈. 글자 노드는 건드리지 않아 React 와 충돌 없음) */
  var IC = {'💻':'laptop','👜':'bag','🔌':'plug','🪑':'chair','💵':'banknote','📈':'trend','🔁':'repeat','🏦':'bank','✏':'pencil','📦':'box','🌤':'suncloud','🕊':'bird','🧠':'brain','⚡':'bolt','💰':'coins','🏆':'trophy','🌳':'tree','🫶':'heart','🤲':'give','🌱':'sprout','🏪':'store','🏷':'tag','🎗':'ribbon','🤝':'handshake','🗑':'trash','🔔':'bell','🎁':'gift','🔧':'wrench','✅':'check','✔':'check','☑':'check','❓':'help','🟢':'dot','🟡':'dot','⚠':'warn','♻':'repeat'};
  function icons() {
    var els = document.querySelectorAll('span:not([data-ic]),i:not([data-ic]),div:not([data-ic]),p:not([data-ic])');
    for (var i = 0; i < els.length; i++) {
      var el = els[i]; if (el.children.length || el.id === 'ds-hub') continue;
      var t = el.textContent; if (!t || t.length > 4) continue;
      var k = IC[t.replace(/\uFE0F/g, '').trim()];
      if (k) el.setAttribute('data-ic', k);
    }
  }


  /* 화면 모드는 홈 「OS 설정」에서 통합 관리합니다 — 서비스 설정 탭의 화면 모드 카드는 두지 않습니다(예전 카드가 남아 있으면 제거) */
  function themeCard() {
    try { var c = document.getElementById('ds-themecard'); if (c && c.parentNode) c.parentNode.removeChild(c); } catch (e) {}
  }

  /* Asset 설정 탭의 「약관 · 방침」 카드는 숨깁니다(약관·방침은 홈·내 계정·메뉴에서 볼 수 있습니다) */
  function hideStmt() {
    try {
      var h = document.querySelectorAll('h3.h-sec');
      for (var i = 0; i < h.length; i++) {
        if ((h[i].textContent || '').replace(/\s+/g, '') === '약관·방침') { var sec = h[i].closest('section'); if (sec && sec.parentNode) sec.parentNode.removeChild(sec); }
      }
    } catch (e) {}
  }

  /* 「저장됨」 알약은 숨깁니다(실패했을 때만 안내) — 글자가 바뀌면 다시 보임 */
  function savedPill() {
    var els = document.querySelectorAll('[role="status"][aria-live="polite"]');
    for (var i = 0; i < els.length; i++) {
      var t = (els[i].textContent || '').trim();
      if (/^저장됨/.test(t)) els[i].setAttribute('data-ds-hide', '1'); else els[i].removeAttribute('data-ds-hide');
    }
  }

  var raf = 0, busy = false;
  function sched() { if (raf) return; raf = requestAnimationFrame(function () { raf = 0; if (busy) return; busy = true; try { ensure(); icons(); themeCard(); hideStmt(); savedPill(); } catch (e) {} busy = false; }); }
  function start() {
    ensure(); try { icons(); } catch (e) {}
    new MutationObserver(sched).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    window.addEventListener('popstate', function () { closeHub(); sched(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  /* 메뉴(드로어)·다른 경로로 화면이 바뀌면 메뉴 카드 닫기 */
  document.addEventListener('click', function (e) { if (e.target.closest('#railNav .nav-item,.side__nav button,[data-act=route]') && !e.target.closest('#ds-hub')) closeHub(); }, true);
})();
