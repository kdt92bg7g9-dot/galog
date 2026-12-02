window.DS_NUDGE = window.DS_NUDGE || (function () { var who = null; return { take: function (n) { if (!who) who = n; return who === n; }, who: function () { return who; } }; })();   /* 한 번 들어올 때 안내는 하나 — global-nav.js 와 같은 것(그 파일이 없는 화면용) */
/* 가록 기록 신호(2026-11-21 대표 지시 「분석은 보수적으로 · 일회성으로 끝나지 않게 — 알림 센터 · 다음 접속 때 창」)
   - 서비스마다 「살펴볼 신호 · 흐름 · 함께 나타난 조합」을 만드는 함수를 register(svc, fn) 로 올립니다(반려동물: pet/js/signals.js).
   - 이 파일은 그 결과를 세 곳에 보여 줍니다: ① 다음 접속 때 창(많아야 3줄, 「나중에」면 그날은 다시 안 띄움)
     ② 이 기기 안 알림함(머리줄 종 모양 알림 센터에 함께 보임 — 서버로 보내지 않음) ③ 보고서의 「기록으로 본 흐름」 카드.
   - 같은 내용은 7일 동안 다시 알리지 않고, 「이런 안내 그만 받기」를 누른 종류는 보내지 않습니다.
   - 계산 · 저장은 모두 이 기기 안(localStorage ds.sig.v1)에서만 합니다. 이용자 기록은 읽기만 합니다.
   - 말투: 기록된 사실과 「함께 나타났습니다 · 이어졌습니다 · 살펴보시길 권합니다」만 씁니다(scripts/check-signals.js 가 점검). */
(function () {
  if (window.DS_SIGNALS) return;
  var KEY = 'ds.sig.v1', DAY = 864e5, REPEAT = 7 * DAY, PROV = {};
  var NOTE = '기록을 바탕으로 한 참고이며 진단이 아닙니다. 기록이 늦거나 빠지면 결과가 달라질 수 있습니다.';
  function load() { try { var o = JSON.parse(localStorage.getItem(KEY) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } }
  function st() { var o = load(); o.shown = o.shown || {}; o.sent = o.sent || {}; o.off = o.off || {}; o.fb = o.fb || {}; o.inbox = Array.isArray(o.inbox) ? o.inbox : []; return o; }
  function put(o) { try { o.inbox = o.inbox.slice(0, 60); localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }
  function today() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function vis(e) { if (!e) return false; var r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; }

  var NOTES = {};
  function register(svc, fn, note) { PROV[svc] = fn; if (note) NOTES[svc] = note; }
  /* 신호 하나: { key(같은 내용 판별), svc, kind: 'watch'|'trend'|'combo', type(그만 받기 단위), level: 'a'|'n', title, body, ev(근거 줄 배열), act: [{label, href}|{label, run}], notify } */
  function collect(svc) {
    var fn = PROV[svc]; if (!fn) return [];
    var o = st(), list = [];
    try { list = fn() || []; } catch (e) { list = []; }
    ['cross', 'family'].forEach(function (cv) { if (svc !== cv && PROV[cv]) { try { var seen = {}; list.forEach(function (s) { seen[s.key] = 1; }); (PROV[cv]() || []).forEach(function (s) { if (s && !seen[s.key]) list.push(s); }); } catch (e) {} } });   /* 서비스 넘나들기 · 주간 요약(datasmith-cross.js)도 함께 */   /* 가족 건강 수첩(datasmith-family.js, 2026-11-27)도 같은 방식으로 섞음 */
    return list.filter(function (s) { return s && s.key && s.title && (s.pri > 0 || !o.off[s.type || s.key]); })   /* 급한 안내(pri — 예: 생후 3개월 미만 발열)는 끌 수 없음(2026-11-21 점검) */
      .sort(function (a, b) { return ((b.pri || 0) - (a.pri || 0)) || (a.level === 'a' ? 0 : 1) - (b.level === 'a' ? 0 : 1) || ({ watch: 0, trend: 1, combo: 2 }[a.kind] || 3) - ({ watch: 0, trend: 1, combo: 2 }[b.kind] || 3); });
  }

  /* ---- 기기 안 알림함(종 모양 알림 센터가 함께 보여 줌) ---- */
  function inbox() { return st().inbox; }
  function unread() { return st().inbox.filter(function (n) { return !n.read_at; }).length; }
  function changed() { try { document.dispatchEvent(new CustomEvent('datasmith:notif-changed')); } catch (e) {} }
  function read(id) { var o = st(); o.inbox.forEach(function (n) { if (n.id === id && !n.read_at) n.read_at = new Date().toISOString(); }); put(o); changed(); }
  function readAll() { var o = st(), t = new Date().toISOString(); o.inbox.forEach(function (n) { if (!n.read_at) n.read_at = t; }); put(o); changed(); }
  function remove(id) { var o = st(); o.inbox = o.inbox.filter(function (n) { return n.id !== id; }); put(o); changed(); }
  function sendNew(list) {
    var o = st(), now = Date.now(), add = 0, combo = 0;
    list.forEach(function (s) {
      if (!s.notify || (o.sent[s.key] && now - o.sent[s.key] < REPEAT)) return;
      if (add >= 3 || (s.kind === 'combo' && combo++ >= 1)) return;   /* 한 번에 많아야 3개 · 조합은 1개 */
      o.sent[s.key] = now; add++;
      o.inbox.unshift({ id: 'local:' + s.key + ':' + now, local: true, svc: s.svc, title: (s.who ? s.who + ' · ' : '') + s.title, body: s.body || '', href: s.href || location.pathname, created_at: new Date(now).toISOString(), read_at: null });
    });
    if (add) { put(o); changed(); }
  }

  /* ---- 다음 접속 때 창 ---- */
  function busy() {
    if (document.getElementById('ds-sigw') || document.getElementById('ds-hp') || document.getElementById('ds-hi')) return true;
    try { if (localStorage.getItem('ds.help.intro') !== '1') return true; } catch (e) {}   /* 처음 오신 분은 ⓘ 안내가 먼저 */
    try { if (sessionStorage.getItem('ds.help.ret')) return true; } catch (e) {}
    return ['#onb.on', '#modal.on', '#sheet.on', '.modal.on', '.sheet.on', '#ds-cnpop', '[role="dialog"][aria-modal="true"]'].some(function (q) { return Array.prototype.some.call(document.querySelectorAll(q), vis); });
  }
  /* 중요한 숫자(퍼센트 · 금액)는 굵은 강조색으로 — 글 속에 묻히지 않게(2026-11-21 대표 지적) */
  function hiNum(h) { return String(h).replace(/(\d[\d,.]*\s?%|\d[\d,]*원)/g, '<b class="sg-n">$1</b>'); }
  /* 조합 결과: 해당하는 날 · 그렇지 않은 날 두 줄 막대. stat = { a, b(0~1), la, lb } */
  function statHtml(t) {
    if (!t || !(t.a >= 0) || !(t.b >= 0)) return '';
    function row(v, lab, on) { var p = Math.round(v * 100); return '<div class="sg-sr' + (on ? ' on' : '') + '"><b class="sg-pc">' + p + '%</b><span class="sg-bar" aria-hidden="true"><i style="width:' + Math.max(3, Math.min(100, p)) + '%"></i></span><small>' + esc(lab) + '</small></div>'; }
    return '<div class="sg-st" role="img" aria-label="' + esc((t.la || '해당하는 날') + ' ' + Math.round(t.a * 100) + '퍼센트, ' + (t.lb || '그렇지 않은 날') + ' ' + Math.round(t.b * 100) + '퍼센트') + '">'
      + row(t.a, t.la || '해당하는 날', true) + row(t.b, t.lb || '그렇지 않은 날', false) + '</div>';
  }
  var FB_UP = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 11v9H4v-9zM7 11l4-7c1.5 0 2.5 1 2.2 2.6L12.6 10H19a2 2 0 0 1 2 2.3l-1.2 6A2 2 0 0 1 17.8 20H7"/></svg>';
  var FB_OFF = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 16V11a6 6 0 0 1 9.5-4.9M18 11v5l2 2H8M10 20a2 2 0 0 0 4 0M3 3l18 18"/></svg>';
  function itemHtml(s, i, full) {
    var ev = (s.ev || []).filter(Boolean);
    return '<div class="sg-it' + (s.level === 'a' ? ' a' : '') + '" data-sgk="' + esc(s.key) + '">'
      + '<p class="sg-t"><b>' + esc(s.who || '') + '</b>' + (s.who ? ' · ' : '') + hiNum(esc(s.title)) + '</p>'
      + statHtml(s.stat)
      /* 막대가 있는 카드는 설명 문장을 「근거 보기」 안으로(2026-11-23 UI 개선 — 공통 법칙 1: 숫자 · 막대가 먼저) */
      + (s.body && !s.stat ? '<p class="sg-sub">' + hiNum(esc(s.body)) + '</p>' : '')
      + (ev.length || (s.body && s.stat) ? '<details class="sg-ev"><summary>근거 보기</summary><ul>' + (s.body && s.stat ? '<li>' + esc(s.body) + '</li>' : '') + ev.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></details>' : '')
      + '<div class="sg-act">' + (s.act || []).map(function (a, j) { return a.href ? '<a class="sg-b" href="' + esc(a.href) + '" data-sga="' + i + ':' + j + '">' + esc(a.label) + '</a>' : '<button type="button" class="sg-b" data-sga="' + i + ':' + j + '">' + esc(a.label) + '</button>'; }).join('')
      + '<span class="sg-fb"><button type="button" data-sgfb="up" aria-label="도움이 됐습니다" title="도움이 됐습니다">' + FB_UP + '</button>' + (s.pri > 0 ? '' : '<button type="button" data-sgfb="off" aria-label="이런 안내 그만 받기" title="이런 안내 그만 받기">' + FB_OFF + '</button>') + '</span></div></div>';
  }
  var CSS = '#ds-sigw{position:fixed;inset:0;z-index:2147482990;background:rgba(31,27,22,.38);display:flex;align-items:flex-end;justify-content:center;animation:sgIn .2s ease}'
    + '#ds-sigw .sg-box{width:min(480px,100vw);max-height:86vh;overflow:auto;box-sizing:border-box;background:var(--u-surf,#FBF8F2);color:var(--u-ink,#1F1B16);border-radius:22px 22px 0 0;padding:18px 16px calc(16px + env(safe-area-inset-bottom,0px))}'
    + '@media (min-width:700px){#ds-sigw{align-items:center}#ds-sigw .sg-box{border-radius:22px}}'
    + '#ds-sigw .sg-hd{display:flex;align-items:center;gap:8px}#ds-sigw .sg-hd small{flex:1;font-size:12.5px;color:var(--u-mid,#6B6359)}'
    + '#ds-sigw .sg-x{all:unset;cursor:pointer;width:36px;height:36px;border-radius:50%;border:1.5px solid var(--u-hair2,rgba(31,27,22,.25));display:grid;place-items:center;font-size:18px;color:var(--u-ink2,#3D362E)}'
    + '#ds-sigw h3{margin:6px 0 12px;font-size:19px;font-weight:800;letter-spacing:-.01em}'
    + '.sg-it{border:1px solid var(--u-hair,rgba(31,27,22,.12));background:var(--u-bg,#F3EEE3);border-radius:14px;padding:12px 14px;margin-bottom:8px}'
    + '.sg-it.a{background:color-mix(in srgb,var(--u-warn,#8A5F10) 9%,var(--u-surf,#FBF8F2));border-color:color-mix(in srgb,var(--u-warn,#8A5F10) 35%,transparent)}'
    + '.sg-t{margin:0;font-size:14.5px;line-height:1.6;word-break:keep-all}.sg-t b{font-weight:800}'
    + '.sg-t .sg-n{color:var(--u-acc,#A8432F);font-weight:800}'
    + '.sg-sub{margin:6px 0 0;font-size:12.5px;line-height:1.55;color:var(--u-mid,#6B6359);word-break:keep-all}'
    + '.sg-sub .sg-n{color:var(--u-ink,#1F1B16);font-weight:800}'
    + '.sg-st{margin:10px 0 2px;display:grid;gap:6px}'
    + '.sg-sr{display:grid;grid-template-columns:84px 1fr;grid-template-rows:auto auto;column-gap:10px;align-items:center}'
    + '.sg-pc{grid-row:1 / span 2;font-size:22px;font-weight:800;letter-spacing:-.02em;color:var(--u-mid,#6B6359);font-variant-numeric:tabular-nums}'
    + '.sg-sr.on .sg-pc{font-size:28px;color:var(--u-acc,#A8432F)}'
    + '.sg-bar{display:block;height:8px;border-radius:999px;background:var(--u-hair,rgba(31,27,22,.12));overflow:hidden}'
    + '.sg-bar i{display:block;height:100%;border-radius:999px;background:var(--u-hair2,rgba(31,27,22,.25))}.sg-sr.on .sg-bar i{background:var(--u-acc,#A8432F)}'
    + '.sg-sr small{font-size:12px;color:var(--u-ink2,#3D362E);margin-top:3px;word-break:keep-all}'
    + '.sg-ev{margin-top:6px;font-size:13px;color:var(--u-ink2,#3D362E)}.sg-ev summary{cursor:pointer;color:var(--u-mid,#6B6359);font-weight:700}.sg-ev ul{margin:6px 0 0;padding-left:18px;line-height:1.6}'
    + '.sg-act{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px;align-items:center}'
    + '.sg-b{all:unset;box-sizing:border-box;cursor:pointer;min-height:36px;padding:0 14px;border-radius:999px;border:1px solid var(--u-hair2,rgba(31,27,22,.25));background:var(--u-surf,#FBF8F2);font-size:13px;font-weight:700;color:var(--u-ink,#1F1B16);display:inline-flex;align-items:center}'
    + '.sg-b:focus-visible,.sg-fb button:focus-visible,#ds-sigw .sg-x:focus-visible{outline:2px solid var(--u-acc,#A8432F);outline-offset:2px}'
    + '.sg-fb{display:flex;gap:6px;margin-left:auto}.sg-fb button{all:unset;box-sizing:border-box;cursor:pointer;width:36px;height:36px;border-radius:50%;border:1px solid var(--u-hair2,rgba(31,27,22,.25));background:var(--u-surf,#FBF8F2);color:var(--u-mid,#6B6359);display:inline-grid;place-items:center}'
    + '.sg-note{font-size:12.5px;line-height:1.6;color:var(--u-mid,#6B6359);margin:8px 0 0}'
    + '#ds-sigw .sg-foot{display:flex;gap:8px;margin-top:12px}#ds-sigw .sg-foot button{all:unset;box-sizing:border-box;cursor:pointer;flex:1;min-height:46px;border-radius:999px;text-align:center;font-size:14.5px;font-weight:800;border:1px solid var(--u-hair2,rgba(31,27,22,.25));color:var(--u-ink,#1F1B16)}'
    + '#ds-sigw .sg-foot .p{background:var(--u-acc,#A8432F);border-color:var(--u-acc,#A8432F);color:var(--u-on,#fff)}'
    + '.sg-card .sg-empty{font-size:13.5px;line-height:1.6;color:var(--u-mid,#6B6359);margin:0}'
    + '@keyframes sgIn{from{opacity:0}to{opacity:1}}@media (prefers-reduced-motion:reduce){#ds-sigw{animation:none}}';
  function css() { if (document.getElementById('ds-sig-css')) return; var s = document.createElement('style'); s.id = 'ds-sig-css'; s.textContent = CSS; document.head.appendChild(s); }
  function bind(root, list, after) {
    root.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('[data-sga]');
      if (a) { var p = a.getAttribute('data-sga').split(':'), s = list[+p[0]], ac = s && s.act && s.act[+p[1]]; if (ac && ac.run) { e.preventDefault(); if (after) after(); try { ac.run(); } catch (x) {} } else if (after) after(); return; }
      var on = e.target.closest && e.target.closest('[data-sgon]');
      if (on) { var o0 = st(); o0.off = {}; put(o0); on.parentNode.innerHTML = '꺼 둔 안내를 다시 받습니다. 화면을 다시 열면 함께 보입니다.'; return; }
      var f = e.target.closest && e.target.closest('[data-sgfb]');
      if (f) {
        var it = f.closest('[data-sgk]'), k = it && it.getAttribute('data-sgk'), s2 = list.filter(function (x) { return x.key === k; })[0]; if (!s2) return;
        var o = st(), t = s2.type || s2.key, v = f.getAttribute('data-sgfb');
        o.fb[t] = o.fb[t] || { up: 0, off: 0 }; o.fb[t][v] = (o.fb[t][v] || 0) + 1;
        if (v === 'off') { o.off[t] = Date.now(); it.innerHTML = '<p class="sg-note" style="margin:0">이런 안내는 이제 보내지 않습니다. 통계의 「기록으로 본 흐름」에서도 빠집니다.</p>'; }
        else { f.parentNode.innerHTML = '<span class="sg-note" style="margin:0">알려 주셔서 감사합니다.</span>'; }
        put(o);
      }
    });
  }
  function popup(svc, list, opts) {
    css();
    if (window.DS_NUDGE && !window.DS_NUDGE.take('signals')) return;   /* 한 번 들어올 때 안내는 하나(2026-12-02 대표 「덜어내기」) — 다른 안내가 먼저 떴으면 다음 접속에 */
    var w = document.createElement('div'); w.id = 'ds-sigw'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', '기록으로 살펴본 내용');
    w.innerHTML = '<div class="sg-box"><div class="sg-hd"><small>지난번 접속 뒤 기록 · 참고용</small><button type="button" class="sg-x" aria-label="닫기">✕</button></div>'
      + '<h3>기록으로 살펴본 내용입니다</h3>' + list.map(function (s, i) { return itemHtml(s, i); }).join('')
      + '<p class="sg-note">' + esc(NOTES[svc] || NOTE) + '</p>'
      + '<div class="sg-foot"><button type="button" data-sgx="later">나중에</button>' + (opts.report ? '<button type="button" class="p" data-sgx="all">통계에서 모두 보기</button>' : '') + '</div></div>';
    document.body.appendChild(w);
    function close() { if (w.parentNode) w.parentNode.removeChild(w); }
    bind(w, list, close);
    w.addEventListener('click', function (e) {
      if (e.target === w || (e.target.closest && e.target.closest('.sg-x'))) { close(); return; }
      var x = e.target.closest && e.target.closest('[data-sgx]'); if (!x) return;
      if (x.getAttribute('data-sgx') === 'later') { var o = st(); o.later = o.later || {}; o.later[svc] = today(); put(o); }
      close(); if (x.getAttribute('data-sgx') === 'all' && opts.report) setTimeout(opts.report, 50);
    });
    document.addEventListener('keydown', function k(e) { if (e.key === 'Escape') { close(); document.removeEventListener('keydown', k); } });
  }
  /* 서비스 화면이 불러 줍니다: DS_SIGNALS.start('pet', { ready: fn, report: fn }) */
  function start(svc, opts) {
    opts = opts || {}; var tries = 0;
    (function tick() {
      if ((opts.ready && !opts.ready()) || busy()) { if (++tries < 120) setTimeout(tick, 1500); return; }
      var list = collect(svc); sendNew(list);
      var o = st(), now = Date.now();
      if (o.later && o.later[svc] === today()) return;
      var fresh = list.filter(function (s) { return !(o.shown[s.key] && now - o.shown[s.key] < REPEAT); }).slice(0, 3);
      if (!fresh.length) return;
      fresh.forEach(function (s) { o.shown[s.key] = now; }); put(o);
      popup(svc, fresh, opts);
    })();
  }
  /* 보고서 카드: 지금 있는 신호를 모두 */
  /* 꺼 둔 안내 다시 받기(2026-11-21 점검 — 「그만 받기」를 되돌릴 길이 없었음) */
  function offLine() { var n = Object.keys(st().off).length; return n ? '<p class="sg-note" style="margin-top:6px">꺼 둔 안내 ' + n + '가지 · <button type="button" data-sgon="1" style="all:unset;cursor:pointer;text-decoration:underline;text-underline-offset:3px;color:var(--u-acc,#A8432F);min-height:32px;display:inline-flex;align-items:center">다시 받기</button></p>' : ''; }
  function cardHtml(svc, extra) {
    css(); var list = collect(svc);
    setTimeout(function () { var c = document.querySelector('.sg-card[data-sgsvc="' + svc + '"]'); if (c && !c.__b) { c.__b = 1; bind(c, list); } }, 0);
    return '<div class="card sg-card" data-sgsvc="' + esc(svc) + '" style="padding:14px">'
      + (list.length ? list.map(function (s, i) { return itemHtml(s, i, true); }).join('') : '<p class="sg-empty">지금은 따로 살펴볼 내용이 없습니다. 기록이 쌓이면 이어진 변화와 함께 나타난 기록을 여기에 모아 드립니다.</p>')
      + (extra || '') + '<p class="sg-note">' + esc(NOTES[svc] || NOTE) + '</p>' + offLine() + '</div>';
  }
  window.DS_SIGNALS = { register: register, collect: collect, start: start, cardHtml: cardHtml, inbox: inbox, unread: unread, read: read, readAll: readAll, remove: remove, NOTE: NOTE };
})();
