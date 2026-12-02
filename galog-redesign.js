/* 가록 리디자인 그림 부품(2026-11-25 — 시안 「가록 리디자인 시안」 · 프로젝트 문서 galog-visual-style.md).
   가계부 · 반려동물 · 육아가 같은 모양으로 그리도록 HTML 조각만 만든다(저장 · 계산은 각 서비스가 한다). 색은 토큰 · CSS 변수만.
   누를 수 있는 칸은 서비스가 넘긴 attrs(data-…)를 그대로 단추에 붙인다 — 누르면 그 서비스가 걸러진 기록을 연다. */
(function () {
  if (window.GR) return;
  var uid = 0;
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function ic(d, s) { return '<svg width="' + (s || 18) + '" height="' + (s || 18) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; }
  var I = {
    chat: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>', camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>', shield: '<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/><path d="M9 12l2 2 4-4"/>',
    card: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18"/>', in: '<circle cx="12" cy="12" r="8"/><path d="M12 8v8M9 11l3-3 3 3"/>', note: '<path d="M5 4h14v16H5z"/><path d="M8 9h8M8 13h8M8 17h5"/>', chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="7.5" r="1.2"/>', bowl: '<path d="M3 12h18a9 6 0 0 1-18 0z"/><path d="M9 8c0-1 1-1.5 1-2.5M13 8c0-1 1-1.5 1-2.5"/>', walk: '<circle cx="13" cy="4" r="2"/><path d="M9 21l3-7 3 3v5M8 12l3-4 4 2 2 3"/>',
    pill: '<rect x="3" y="9" width="18" height="6" rx="3" transform="rotate(-35 12 12)"/>', drop: '<path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"/>', moon: '<path d="M20 14A8 8 0 1 1 10 4a6 6 0 0 0 10 10z"/>', bottle: '<path d="M9 3h6M10 3v3l-2 3v11h8V9l-2-3V3"/><path d="M8 13h8"/>',
    temp: '<path d="M10 4a2 2 0 0 1 4 0v10a4 4 0 1 1-4 0z"/>', heart: '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>', hosp: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M12 9v7M8.5 12.5h7"/>', paw: '<circle cx="7" cy="9" r="2"/><circle cx="17" cy="9" r="2"/><circle cx="10" cy="5" r="1.7"/><circle cx="14" cy="5" r="1.7"/><path d="M8 16c0-2.5 1.8-4 4-4s4 1.5 4 4-1.8 3-4 3-4-.5-4-3z"/>',
    baby: '<circle cx="12" cy="8" r="4"/><path d="M5 21a7 7 0 0 1 14 0"/>', ruler: '<rect x="3" y="8" width="18" height="8" rx="1"/><path d="M7 8v3M11 8v4M15 8v3M19 8v4"/>', cal: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>', clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>', spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8Z"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', chev: '<path d="M9 6l6 6-6 6"/>', home: '<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-6h4v6"/>'
  };
  function icon(k, s) { return ic(I[k] || I.note, s); }
  /* 흐름 그래프(선 아래를 옅게 채움) */
  function area(vals, color, labels, h) {
    h = h || 96; var w = 320, n = vals.length, id = 'gra' + (++uid);
    if (!n) return '';
    var mx = Math.max.apply(null, vals.concat([1])), mn = Math.min.apply(null, vals); mn = mn > 0 ? mn * 0.75 : 0; if (mx === mn) mx = mn + 1;
    var pts = vals.map(function (v, i) { return [n === 1 ? w / 2 : 10 + i * (w - 20) / (n - 1), h - 8 - (v - mn) / (mx - mn) * (h - 26)]; });
    var line = pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' '), last = pts[n - 1];
    return '<svg class="gr-area" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" role="img" aria-label="흐름 그래프" style="color:' + color + '"><defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="currentColor" stop-opacity=".28"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>'
      + '<path d="' + line + ' L' + last[0].toFixed(1) + ' ' + h + ' L' + pts[0][0].toFixed(1) + ' ' + h + ' Z" fill="url(#' + id + ')"/><path d="' + line + '" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>'
      + '<circle cx="' + last[0].toFixed(1) + '" cy="' + last[1].toFixed(1) + '" r="5" fill="currentColor" stroke="var(--u-surf)" stroke-width="2.5"/></svg>'
      + (labels && labels.length ? '<div class="gr-axis">' + axisPick(labels).map(function (l) { return '<span>' + esc(l) + '</span>'; }).join('') + '</div>' : '');
  }
  /* 축 글자는 7개까지만(처음 · 끝 포함 고르게) — 기록이 많을 때 글자가 겹치지 않게(2026-11-27) */
  function axisPick(L) {
    if (L.length <= 7) return L;
    var out = [], k = 6; for (var i = 0; i <= k; i++) out.push(L[Math.round(i * (L.length - 1) / k)]); return out;
  }
  function ring(p, color, label, size) {
    size = size || 62; var w = 8, r = (size - w) / 2, C = 2 * Math.PI * r, v = Math.max(0, Math.min(100, p || 0));
    return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '" aria-hidden="true" style="color:' + color + '"><circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="currentColor" stroke-opacity=".15" stroke-width="' + w + '"/>'
      + '<circle class="v" cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="currentColor" stroke-width="' + w + '" stroke-linecap="round" stroke-dasharray="' + (C * v / 100).toFixed(1) + ' ' + C.toFixed(1) + '" transform="rotate(-90 ' + size / 2 + ' ' + size / 2 + ')"/>'
      + '<text x="50%" y="54%" text-anchor="middle" dominant-baseline="middle" font-size="' + Math.round(size / 4.6) + '" font-weight="800" fill="var(--u-ink)">' + esc(label == null ? Math.round(v) + '%' : label) + '</text></svg>';
  }
  /* 대표 숫자 카드: { k, v, chip, chipC, chart, attrs } */
  function hero(o) {
    return '<button type="button" class="gr-hero"' + (o.attrs ? ' ' + o.attrs : '') + '><span class="gr-sec"><span class="gr-k">' + esc(o.k) + '</span><span aria-hidden="true">' + icon('chev', 14) + '</span></span>'
      + '<span class="gr-row"><b class="gr-v">' + esc(o.v) + '</b>' + (o.chip ? '<span class="gr-chip" style="--c:' + (o.chipC || 'var(--u-acc)') + '">' + esc(o.chip) + '</span>' : '') + '</span>' + (o.chart || '') + '</button>';
  }
  /* 원형 진행 3개: [{ n, p, c, s, label, attrs }] */
  function rings(L) { return '<div class="gr-rings">' + L.map(function (o) { return '<button type="button" class="gr-ring"' + (o.attrs ? ' ' + o.attrs : '') + '>' + ring(o.p, o.c, o.label) + '<b>' + esc(o.n) + '</b><small>' + esc(o.s || '') + '</small></button>'; }).join('') + '</div>'; }
  /* 순위 막대: title, right, [{ n, v, t, c, attrs }] */
  function rank(title, right, L) {
    if (!L.length) return '';
    var mx = Math.max.apply(null, L.map(function (o) { return o.v; }).concat([1]));
    return '<div class="card gr-card"><div class="gr-sec"><b>' + esc(title) + '</b><span>' + esc(right || '') + '</span></div><div class="gr-rank">'
      + L.map(function (o, i) { return '<button type="button"' + (o.attrs ? ' ' + o.attrs : '') + ' style="--c:' + (o.c || 'var(--u-acc)') + '"><span class="n">' + (i + 1) + '</span><span class="t"><span><span>' + esc(o.n) + '</span><b>' + esc(o.t) + '</b></span><i><em style="width:' + Math.max(4, Math.round(o.v / mx * 100)) + '%"></em></i></span></button>'; }).join('')
      + '</div></div>';
  }
  /* 이번 달 기록 달력: ym 'YYYY-MM', count(day 'YYYY-MM-DD') → 숫자, color, attrsOf(day) */
  /* 달 이름: 한국어 「11월」, 영어 「Nov」(2026-11-25 — 영어판에 숫자만 남던 것) */
  function mon(m) { m = +m; return window.DS_LANG === 'en' ? 'JanFebMarAprMayJunJulAugSepOctNovDec'.substr((m - 1) * 3, 3) : m + '월'; }
  function heat(title, ym, count, color, attrsOf) {
    var y = +ym.slice(0, 4), m = +ym.slice(5, 7), first = new Date(y, m - 1, 1), days = new Date(y, m, 0).getDate(), lead = (first.getDay() + 6) % 7;
    var vals = []; for (var d = 1; d <= days; d++) vals.push(count(ym + '-' + String(d).padStart(2, '0')) || 0);
    var mx = Math.max.apply(null, vals.concat([1])), cells = '';
    for (var i = 0; i < lead; i++) cells += '<i style="visibility:hidden" aria-hidden="true"></i>';
    vals.forEach(function (v, k) { var day = ym + '-' + String(k + 1).padStart(2, '0'), op = v ? Math.round(22 + 78 * v / mx) : 0;
      cells += '<button type="button" class="' + (op >= 55 ? 'hi' : v ? 'lo' : 'no') + '" aria-label="' + (k + 1) + '일 기록 ' + v + '건"' + (attrsOf ? ' ' + attrsOf(day) : '') + ' style="--o:' + op + '%">' + (k + 1) + '</button>'; });
    /* 2026-11-25 대표 「끄트머리에 있다」: 달력은 가운데 알맞은 크기로, 범례는 달력 바로 아래 「적음 ▢▢▢ 많음」 */
    return '<div class="card gr-card"><div class="gr-sec"><b>' + esc(title) + '</b></div><div class="gr-heatw"><div class="gr-heat" style="--c:' + color + '">'
      + (window.DS_LANG === 'en' ? 'Mon Tue Wed Thu Fri Sat Sun'.split(' ') : ['월', '화', '수', '목', '금', '토', '일']).map(function (w) { return '<i class="w">' + w + '</i>'; }).join('') + cells + '</div>'
      + '<div class="gr-hl" style="--c:' + color + '" aria-hidden="true">적음' + [0, 30, 55, 80, 100].map(function (o) { return '<i style="--o:' + o + '%"></i>'; }).join('') + '많음</div></div></div>';
  }
  /* 흐름 카드: [{ i, c, t, attrs }] */
  function ins(L) { if (!L.length) return ''; return '<div style="display:flex;flex-direction:column;gap:8px">' + L.map(function (o) { return '<button type="button" class="gr-ins"' + (o.attrs ? ' ' + o.attrs : '') + ' style="--c:' + (o.c || 'var(--u-acc)') + '"><span class="ic">' + icon(o.i, 17) + '</span><span>' + esc(o.t) + '</span>' + icon('chev', 14) + '</button>'; }).join('') + '</div>'; }
  /* 오늘 요약 4칸: [{ n, v, i, c, attrs }] */
  function sum4(L) { return '<div class="gr-sum4">' + L.map(function (o) { return '<button type="button"' + (o.attrs ? ' ' + o.attrs : '') + ' style="--c:' + o.c + '">' + icon(o.i, 18) + '<b>' + esc(o.v) + '</b><small>' + esc(o.n) + '</small></button>'; }).join('') + '</div>'; }
  /* 하루 타임라인: [{ t: 'HH:MM', ms: 시각(정렬 · 간격용), i, c, title, sub, amt, amtC, dur(0~100), attrs }] — 늦은 것부터 */
  function gapText(ms) { var m = Math.round(ms / 60000); if (m < 1) return ''; var h = Math.floor(m / 60), r = m % 60; return (h ? h + '시간 ' : '') + (r ? r + '분' : '').trim() + ' 간격'; }
  function tl(L) {
    if (!L.length) return '';
    return '<div class="gr-tl">' + L.map(function (o, k) {
      var g = k && L[k - 1].ms && o.ms ? gapText(L[k - 1].ms - o.ms) : '';
      return (g ? '<div class="gap" aria-hidden="true">' + g.replace(/ +간격/, ' 간격') + '</div>' : '')
        + '<button type="button" class="ev"' + (o.attrs ? ' ' + o.attrs : '') + ' style="--c:' + o.c + '"><span class="tm">' + esc(o.t || '') + '</span><span class="ln"><span class="dot">' + icon(o.i, 16) + '</span></span>'
        + '<span class="bx"><span style="flex:1;min-width:0"><b>' + esc(o.title) + '</b>' + (o.sub ? '<small>' + esc(o.sub) + '</small>' : '')
        + (o.dur ? '<i style="display:block;margin-top:6px;height:6px;border-radius:999px;background:color-mix(in srgb,var(--c) 18%,transparent);overflow:hidden"><em style="display:block;height:100%;width:' + Math.round(o.dur) + '%;background:var(--c)"></em></i>' : '')
        + '</span>' + (o.amt ? '<b style="white-space:nowrap;color:' + (o.amtC || 'var(--u-ink)') + '">' + esc(o.amt) + '</b>' : '') + '</span></button>';
    }).join('') + '</div>';
  }
  /* 설정 그림 카드 2칸: [{ i, c, t, v, sub, attrs }] */
  function tiles(L) { return '<div class="gr-tiles">' + L.map(function (o) { return '<button type="button" class="gr-tile"' + (o.attrs ? ' ' + o.attrs : '') + ' style="--c:' + o.c + '"><span class="gr-sec"><span class="ic">' + icon(o.i, 18) + '</span>' + icon('chev', 14) + '</span><span class="k">' + esc(o.t) + '</span><b>' + esc(o.v) + '</b>' + (o.sub ? '<small>' + esc(o.sub) + '</small>' : '') + (o.viz || '') + '</button>'; }).join('') + '</div>'; }
  function head(t) { return '<b class="gr-h">' + esc(t) + '</b>'; }
  function card(head, right, inner) { return '<div class="card gr-card"><div class="gr-sec"><b>' + esc(head) + '</b><span>' + esc(right || '') + '</span></div>' + inner + '</div>'; }
  /* 서비스 바꾸기 창의 한 줄(2026-11-25 대표 「여기 디자인도 이쁘게」): 서비스 색 아이콘 칸 · 이름 · 한 줄 · 지금 화면 표시 또는 › */
  var SVC = { glance: ['#2B2622', 'home'], asset: ['#A8432F', 'card'], pet: ['#3C5A73', 'paw'], baby: ['#8C4A5E', 'baby'], senior: ['#5E7A4C', 'heart'], cv: ['#5F6E1E', 'note'], workout: ['#9A3D2B', 'walk'] };
  function svc(k, title, sub, cur) { var c = SVC[k] || ['var(--u-acc)', 'note'];
    return '<span class="gsw" style="--c:' + c[0] + '"><span class="gsw-ic" aria-hidden="true">' + icon(c[1], 22) + '</span><span class="gsw-tx"><b>' + esc(title) + '</b><small>' + esc(sub) + '</small></span>' + (cur ? '<em class="gsw-now">지금 화면</em>' : '<span class="gsw-go" aria-hidden="true">' + icon('chev', 16) + '</span>') + '</span>'; }
  window.GR = { tiles: tiles, head: head, esc: esc, icon: icon, area: area, ring: ring, hero: hero, rings: rings, rank: rank, heat: heat, ins: ins, sum4: sum4, tl: tl, card: card, svc: svc, mon: mon };
})();
/* 하단바 가운데 「+ 기록」 · 한 줄 기록 칸 감춤(2026-11-29 대표 「하단 메뉴는 되돌리기 전처럼 중간에 + (등록) 버튼 · 한 줄 기록은 빼 줘」)
   + 를 누르면 그 화면의 「무엇을 기록하시겠습니까?」: 가계부 = 지출 · 수입 고르기 창, 반려동물 = 기록 유형 창, 육아 = 대시보드의 기록 단추 줄 */
(function () {
  var D = document, P = location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '').replace(/^\/care\//, '/').replace(/^\/home\//, '/ledger/');
  var SVC = /^\/ledger\//.test(P) ? 'ledger' : /^\/pet\//.test(P) ? 'pet' : /^\/baby\//.test(P) ? 'baby' : '';
  try { if (localStorage.getItem('ds.qa.show') === '1') D.documentElement.setAttribute('data-qa-show', '1'); } catch (e) {}
  if (!SVC || window.top !== window) return;
  function fire(attr, val, id) { var b = D.createElement('button'); b.type = 'button'; if (attr) b.setAttribute(attr, val); if (id) b.id = id; b.hidden = true; (D.getElementById('app') || D.body).appendChild(b); b.click(); b.remove(); }
  function plus() {
    if (SVC === 'ledger') { if (!D.getElementById('fab')) fire(null, null, 'fab'); else D.getElementById('fab').click(); return; }
    if (SVC === 'pet') { if (typeof window.quickMenu === 'function') { try { window.quickMenu(); return; } catch (e) {} } return; }
    if (SVC === 'baby') { var t = D.querySelector('#ds-tabs [data-t="dash"]'); if (t && t.getAttribute('aria-selected') !== 'true') t.click();
      setTimeout(function () { var q = D.querySelector('.bb-quick, [data-q="feed"], [data-q="body"]'); if (q) q.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 250); }
  }
  /* ＋ 를 누르면 「직접 기록 · 말로 기록」 둘 중 고르기(2026-11-29 대표 「마이크 단추를 + 안에」) — 말로 기록을 쓸 수 없는 곳이면 바로 직접 기록 */
  var PEN = '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>';
  var MIC = '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v3"/></svg>';
  var CMT = '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 5h14v10H10l-5 4z"/></svg>';
  /* 「댓글 남기기」(2026-12-02 대표 「+ 단추에서 왜 안 돼」): 가계부 = 칸 댓글(DS_LEDGER_PIN), 반려동물 · 영유아 = 공통(DS_SURFACE) — 쓸 수 있을 때만 보임 */
  function pinCan() { try { if (SVC === 'ledger') return !!(window.DS_LEDGER_PIN && DS_LEDGER_PIN.can && DS_LEDGER_PIN.can()); return !!(window.DS_SURFACE && DS_SURFACE.pinCan && DS_SURFACE.pinCan()); } catch (e) { return false; } }
  function pinGo() { try { if (SVC === 'ledger') return DS_LEDGER_PIN.start(); return DS_SURFACE.pinStart(); } catch (e) {} }
  function shut() { var o = D.getElementById('gr-pick'); if (o) o.parentNode.removeChild(o); }
  function pick(btn) {
    if (D.getElementById('gr-pick')) return shut();
    var V = window.DS_VOICE, canPin = pinCan(), canQ = !!(D.getElementById('ds-qa') || window.DS_LOCAL_CMD); if (!canQ && !canPin) return plus();
    var canV = !!(canQ && V && V.can && V.can());
    var r = btn.getBoundingClientRect(), o = D.createElement('div'); o.id = 'gr-pick';
    o.innerHTML = '<div class="gr-pk" role="menu" aria-label="기록하기" style="bottom:' + Math.round(innerHeight - r.top + 10) + 'px">'
      + '<button type="button" role="menuitem" data-k="type">' + PEN + '<span>직접 기록</span></button>'
      + (canV ? '<button type="button" role="menuitem" data-k="voice">' + MIC + '<span>말로 기록</span></button>' : '')
      + (canPin ? '<button type="button" role="menuitem" data-k="pin">' + CMT + '<span>댓글 남기기</span></button>' : '') + '</div>';
    o.style.cursor = 'pointer'; o.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-k]'); shut(); if (!b) return; var k = b.getAttribute('data-k'); if (k === 'voice') { try { V.start(); } catch (x) {} } else if (k === 'pin') pinGo(); else if (canQ) typeBox(); else plus(); });
    D.body.appendChild(o);
  }
  /* 「직접 기록」 = 검색창 하나(2026-11-29 대표 「말로 기록은 단순한데 이건 왜 복잡 — 검색창으로 대체」): 적은 한 줄을 말로 기록과 같은 길로 읽고
     「다음과 같이 읽었습니다 → 등록」으로 확인(저장은 이용자). 예전 고르기 목록(지출 · 수입 · 주고받은 돈 · AI · 계획)은 아래 작은 줄 「종류 골라서 기록」으로 그대로 */
  function typeRun(t) {
    if (window.DS_VOICE && DS_VOICE.run) return DS_VOICE.run(t);
    var inp = D.getElementById('ds-qa-in'), form = D.getElementById('ds-qa');
    if (inp && form) { inp.value = t; try { inp.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {} try { if (form.requestSubmit) form.requestSubmit(); else form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true })); } catch (e) {} return; }
    if (window.DS_LOCAL_CMD) { try { if (window.DS_LOCAL_CMD(t, false)) return; } catch (e) {} }
    plus();
  }
  function typeShut() { var o = D.getElementById('gr-type'); if (o) o.parentNode.removeChild(o); }
  function typeBox() {
    typeShut(); typeCss();
    var EX = SVC === 'pet' ? '예: 산책 30분 · 사료 40g' : SVC === 'baby' ? '예: 분유 120ml · 기저귀 소변' : '예: 점심 12,000 · 산책 30분';
    var o = D.createElement('div'); o.id = 'gr-type'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', '직접 기록');
    o.innerHTML = '<form class="gt-sh" autocomplete="off"><div id="gr-type-sug" class="gt-sug" role="listbox" aria-label="추천" hidden></div><div class="gt-row"><span class="gt-ic" aria-hidden="true">' + PEN + '</span><input id="gr-type-in" type="text" enterkeyhint="done" maxlength="200" placeholder="' + EX + '" aria-label="한 줄로 기록"><button type="submit" class="gt-go">기록</button></div>'
      + '<button type="button" class="gt-more" data-gt="more">종류 골라서 기록 ›</button></form>';
    o.addEventListener('click', function (e) { if (e.target === o) return typeShut(); var m = e.target.closest && e.target.closest('[data-gt=more]'); if (m) { typeShut(); plus(); } });
    o.querySelector('form').addEventListener('submit', function (e) { e.preventDefault(); var v = String(D.getElementById('gr-type-in').value || '').trim(); if (!v) { D.getElementById('gr-type-in').focus(); return; } typeShut(); typeRun(v); });
    /* 자동 완성(2026-11-29 대표 「자동완성 모듈 살려놔줘」): 한 줄 기록과 같은 추천(DS_QA.sug)을 입력 칸 위에. 가계부는 누르면 그 말로 바로 열고(창 열기까지), 다른 화면은 칸에 채우기만 — 저장은 이용자 */
    var gin = o.querySelector('#gr-type-in'), gsg = o.querySelector('#gr-type-sug'), gt = 0;
    function gEsc(x) { return String(x).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
    function gPaint() {
      var q = String(gin.value || '').trim(), L = []; try { L = (window.DS_QA && DS_QA.sug) ? DS_QA.sug(q) : []; } catch (e) { L = []; }
      if (!L.length) { gsg.hidden = true; gsg.innerHTML = ''; return; }
      gsg.innerHTML = L.map(function (x) { var t = gEsc(x[0]), qq = gEsc(q), i = qq ? t.indexOf(qq) : -1; return '<button type="button" role="option" data-gsug="' + t + '"><b>' + (i < 0 ? t : t.slice(0, i) + '<mark>' + qq + '</mark>' + t.slice(i + qq.length)) + '</b>' + (x[1] ? '<span>' + gEsc(x[1]) + '</span>' : '') + '</button>'; }).join('');
      gsg.hidden = false;
    }
    gin.addEventListener('input', function () { clearTimeout(gt); gt = setTimeout(gPaint, 160); });
    gsg.addEventListener('mousedown', function (e) { e.preventDefault(); });
    gsg.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-gsug]'); if (!b) return; e.stopPropagation(); var t = b.getAttribute('data-gsug'); if (window.DS_QA_SUG) { typeShut(); typeRun(t); return; } gin.value = t; gsg.hidden = true; try { gin.focus(); gin.setSelectionRange(t.length, t.length); } catch (er) {} });
    D.body.appendChild(o);
    try { D.getElementById('gr-type-in').focus(); } catch (e) {}
  }
  function typeCss() {
    if (D.getElementById('gr-type-css')) return;
    var st = D.createElement('style'); st.id = 'gr-type-css';
    st.textContent = '#gr-type{position:fixed;inset:0;z-index:9990;background:rgba(31,27,22,.32);display:flex;align-items:flex-end;justify-content:center}'
      + '#gr-type .gt-sh{width:100%;max-width:560px;box-sizing:border-box;background:var(--u-surf,#FBF8F2);border-radius:24px 24px 0 0;padding:18px 16px calc(14px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:10px;animation:grTypeUp .22s cubic-bezier(.2,.7,.2,1)}'
      + '#gr-type .gt-row{display:flex;align-items:center;gap:8px;min-height:56px;padding:0 6px 0 14px;border-radius:999px;background:var(--u-bg,#F3EEE3);border:1.5px solid var(--u-hair2,rgba(31,27,22,.16))}'
      + '#gr-type .gt-row:focus-within{border-color:var(--u-acc,#A8432F)}#gr-type .gt-ic{color:var(--u-mid,#6B6359);display:flex;flex:none}'
      + '#gr-type input{flex:1;min-width:0;border:0;background:transparent;font:inherit;font-size:16.5px;color:var(--u-ink,#1F1B16);outline:none;padding:0}'
      + '#gr-type .gt-go{flex:none;min-height:44px;padding:0 18px;border:0;border-radius:999px;background:var(--u-acc,#A8432F);color:var(--u-on,#fff);font:inherit;font-size:15px;font-weight:800;cursor:pointer}'
      + '#gr-type .gt-sug{display:flex;flex-direction:column;border:1px solid var(--u-hair2,rgba(31,27,22,.16));border-radius:16px;background:var(--u-surf,#FBF8F2);overflow:hidden;max-height:40vh;overflow-y:auto}#gr-type .gt-sug[hidden]{display:none}'
      + '#gr-type .gt-sug button{display:flex;align-items:baseline;gap:8px;width:100%;box-sizing:border-box;min-height:44px;padding:10px 14px;border:0;border-top:1px solid var(--u-hair,rgba(31,27,22,.08));background:transparent;color:var(--u-ink,#1F1B16);font:inherit;font-size:15px;text-align:left;cursor:pointer}#gr-type .gt-sug button:first-child{border-top:0}#gr-type .gt-sug button:active{background:var(--u-soft,rgba(31,27,22,.05))}'
      + '#gr-type .gt-sug b{font-weight:700;flex:none;max-width:100%}#gr-type .gt-sug mark{background:none;color:var(--u-acc,#A8432F)}#gr-type .gt-sug span{font-size:12.5px;color:var(--u-mid,#6B6359);min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
      + '#gr-type .gt-more{align-self:center;border:0;background:transparent;font:inherit;font-size:13.5px;color:var(--u-mid,#6B6359);min-height:40px;padding:0 12px;cursor:pointer}'
      + '@keyframes grTypeUp{from{transform:translateY(24px);opacity:.6}to{transform:none;opacity:1}}@media (prefers-reduced-motion:reduce){#gr-type .gt-sh{animation:none}}';
    D.head.appendChild(st);
  }
  D.addEventListener('keydown', function (e) { if (e.key === 'Escape') { shut(); typeShut(); } });
  function put() {
    var bar = D.querySelector('nav#tabs.tabs:not([hidden]), #ds-tabs.ds-tabs:not([hidden])'); if (!bar) return;
    var btns = [].filter.call(bar.querySelectorAll(':scope > button:not(.gr-plus)'), function (b) { return b.getClientRects().length; }); if (btns.length < 2) return;   /* 감춘 단추(반려동물 「입력」)는 세지 않음 */
    var have = bar.querySelector(':scope > .gr-plus'), mid = btns[Math.floor(btns.length / 2)];
    if (have) { if (have.nextElementSibling !== mid) bar.insertBefore(have, mid); return; }   /* 탭 단추가 늦게 붙는 화면(반려동물)에서도 늘 가운데(2026-11-29 대표 「왜 어디는 + 가 저렇게」) */
    var p = D.createElement('button'); p.type = 'button'; p.className = 'gr-plus'; p.setAttribute('aria-label', '기록하기'); p.setAttribute('data-no-report', '1');
    p.innerHTML = '<span aria-hidden="true"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></span>';
    /* 앱(휴대폰 화면)에서 + 가 눌리지 않던 것(2026-11-29 대표): 고정된 아래 메뉴 위로 튀어나온 둥근 단추는 손가락을 뗄 때(touchend) 바로 열고, 뒤따르는 click 은 한 번 걸러 냄 */
    var tAt = 0;
    p.addEventListener('touchend', function (e) { if (e.cancelable) e.preventDefault(); e.stopPropagation(); tAt = Date.now(); pick(p); }, { passive: false });
    p.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); if (Date.now() - tAt < 700) return; pick(p); });
    bar.insertBefore(p, mid);
  }
  new MutationObserver(put).observe(D.documentElement, { childList: true, subtree: true });
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', put); else put();
})();
