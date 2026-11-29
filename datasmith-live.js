/* 가록 진행 중 표시 (v3.14.82, 2026-11-12 대표 지시)
   · 운동(Workout)이나 산책(Pet)을 진행하다가 다른 화면·다른 서비스로 넘어가도, 화면 아래에 「진행 중」 띠를 계속 보여 주고 누르면 그 화면으로 돌아갑니다.
   · 읽는 것: 이 기기의 브라우저 저장소에 있는 진행 중 표시뿐입니다(운동: wk-draft-v1 의 시작 시각 · 산책: ds-live-pet). 서버로 보내는 것은 없습니다.
   · 진행 중인 화면 안에서는 띠를 띄우지 않습니다. 12시간이 넘은 표시는 끝내기를 잊은 것으로 보고 띄우지 않습니다. */
(function () {
  'use strict';
  if (window.__dsLive) return; window.__dsLive = 1;
  try { if (window.top !== window.self) return; } catch (e) { return; }
  var P = location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, ''), MAX = 12 * 36e5, el = null, iv = 0;
  if (/^\/(login|admin-|policies\/|dormant|404)/.test(P)) return;
  function read() {
    var out = [], now = Date.now();
    try {
      var d = JSON.parse(localStorage.getItem('wk-draft-v1') || 'null');
      if (d && d.sid && d.started && now - d.started < MAX && !/^\/workout(\/|$)/.test(P)) out.push({ k: 'workout', label: '운동 진행 중', since: +d.started, href: '/workout/', color: '#F0A58F' });
    } catch (e) {}
    try {
      var w = JSON.parse(localStorage.getItem('ds-live-pet') || 'null'), t = w && Date.parse(w.start);
      if (t && now - t < MAX && !/^\/pet(\/|$)/.test(P)) out.push({ k: 'pet', label: '산책 진행 중', note: (w.gps && !w.bg) ? '산책 화면을 열어 두어야 코스가 기록됩니다' : '', since: t, href: '/pet/?walk=go', end: '/pet/?walk=end', color: '#7FD1B9' });
    } catch (e) {}
    try {
      var a = JSON.parse(localStorage.getItem('ds-live-pet-act') || 'null'), ta = a && Date.parse(a.start);
      if (ta && now - ta < MAX && !/^\/pet(\/|$)/.test(P)) out.push({ k: 'pet-act', label: String(a.type || '외부 활동').slice(0, 10) + ' 중', since: ta, href: '/pet/?act=go', end: '/pet/?act=end', color: '#E8B26A' });
    } catch (e) {}
    /* 같은 서비스 안의 다른 화면: 그 서비스가 알려 주는 진행 중 항목(화면만 바꾸는 go 포함 — 페이지를 새로 열지 않아 「서비스 이동」 화면이 뜨지 않습니다) */
    try { if (typeof window.DS_LIVE_LOCAL === 'function') (window.DS_LIVE_LOCAL() || []).forEach(function (x) { if (x && x.since && now - x.since < MAX) out.push(x); }); } catch (e) {}
    return out;
  }
  var GO = {};
  function clock(ms) { var s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + (m < 10 ? '0' : '') + m : m) + ':' + (x < 10 ? '0' : '') + x; }
  function css() {
    if (document.getElementById('ds-live-css')) return;
    var s = document.createElement('style'); s.id = 'ds-live-css';
    /* 2026-11-27 대표 「모듈 밑에 돌아가기 · 종료하기 단추를 함께」: 띠 하나에 시간 + 두 단추. 밝은 화면 토큰으로 */
    s.textContent = '#ds-live{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(84px + env(safe-area-inset-bottom));z-index:2147483100;display:flex;flex-direction:column;gap:8px;width:min(420px,calc(100vw - 24px));font-family:"Pretendard Variable",Pretendard,-apple-system,"Apple SD Gothic Neo",sans-serif}'
      + '#ds-live .lv{display:flex;flex-direction:column;gap:10px;padding:12px 14px;border-radius:18px;background:var(--u-surf,#FBF8F2);color:var(--u-ink,#1F1B16);border:1.5px solid var(--lc);box-shadow:0 14px 34px -16px rgba(31,27,22,.45)}'
      + '#ds-live .hd{display:flex;align-items:center;gap:10px;font-size:14.5px;font-weight:700}#ds-live .hd b{margin-left:auto;font-variant-numeric:tabular-nums;font-size:16px}'
      + '#ds-live i{width:10px;height:10px;border-radius:50%;background:var(--lc);flex:none;animation:dslv 1.6s ease-in-out infinite}'
      + '#ds-live small{font-size:12px;line-height:1.45;color:var(--u-mid,#685F56)}'
      + '#ds-live .bt{display:grid;grid-template-columns:1fr 1fr;gap:8px}#ds-live .bt a{display:flex;align-items:center;justify-content:center;min-height:44px;border-radius:12px;font-size:14.5px;font-weight:700;text-decoration:none}'
      + '#ds-live .bt .go{background:var(--u-bg,#F3EEE3);color:var(--u-ink,#1F1B16);border:1px solid var(--u-hair,rgba(31,27,22,.14))}#ds-live .bt .end{background:var(--u-acc,#A8432F);color:#fff}'
      /* 2026-11-29 대표 「숨기기 할 수 있게」: 「접기」를 누르면 작은 알약(이름 + 시간)으로 줄고, 알약을 누르면 다시 펼침. 접은 상태는 그 진행 건에만 기억(이 기기) */
      + '#ds-live .fold{margin:-8px -8px -8px 2px;min-width:44px;min-height:44px;border:0;background:none;color:var(--u-mid,#685F56);font:inherit;font-size:13px;font-weight:700;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:2px}'
      + '#ds-live .pill{align-self:flex-end;display:flex;align-items:center;gap:8px;min-height:44px;padding:0 14px;border-radius:999px;background:var(--u-surf,#FBF8F2);color:var(--u-ink,#1F1B16);border:1.5px solid var(--lc);box-shadow:0 10px 24px -14px rgba(31,27,22,.45);font:inherit;font-size:13.5px;font-weight:700;cursor:pointer}#ds-live .pill b{font-variant-numeric:tabular-nums}'
      + 'body:has(#ds-cp) #ds-live{display:none}'   /* 「누구를 돌보시나요?」 창이 떠 있을 때는 띠가 고르는 칸을 가리지 않게 */
      + '@keyframes dslv{50%{opacity:.35}}@media (prefers-reduced-motion:reduce){#ds-live i{animation:none}}'
      + '@media (min-width:900px){#ds-live{bottom:24px}}';
    document.head.appendChild(s);
  }
  var END = {}, FK = 'ds.live.fold';
  function folded(x) { try { return (JSON.parse(localStorage.getItem(FK) || '{}') || {})[x.k] === x.since; } catch (e) { return false; } }
  function setFold(k, since) { try { var o = JSON.parse(localStorage.getItem(FK) || '{}') || {}; if (since) o[k] = since; else delete o[k]; localStorage.setItem(FK, JSON.stringify(o)); } catch (e) {} }
  function paint() {
    var it = read();
    if (!it.length) { if (el) { el.remove(); el = null; } clearInterval(iv); iv = 0; return; }
    css();
    if (!el) { el = document.createElement('div'); el.id = 'ds-live'; el.setAttribute('role', 'status'); (document.body || document.documentElement).appendChild(el);
      el.addEventListener('click', function (e) {
        var fb = e.target.closest('[data-fold],[data-unfold]');
        if (fb) { e.preventDefault(); e.stopPropagation(); if (fb.hasAttribute('data-fold')) setFold(fb.getAttribute('data-fold'), +fb.getAttribute('data-since')); else setFold(fb.getAttribute('data-unfold'), 0); el.removeAttribute('data-sig'); return paint(); }
        var a = e.target.closest('a[data-go],a[data-endl]'); if (!a) return; e.preventDefault(); e.stopPropagation();
        var f = a.hasAttribute('data-endl') ? END[a.getAttribute('data-endl')] : GO[a.getAttribute('data-go')]; try { if (f) f(); } catch (er) {} setTimeout(paint, 60);
      }, true); }
    var sig = it.map(function (x) { return x.k + ':' + x.since + ':' + (x.go ? 'l' : 'h') + ':' + (x.note || '') + ':' + (folded(x) ? 'f' : 'o'); }).join('|'); GO = {}; END = {}; it.forEach(function (x) { if (x.go) GO[x.k] = x.go; if (x.endFn) END[x.k] = x.endFn; });
    if (el.getAttribute('data-sig') === sig) return; el.setAttribute('data-sig', sig);
    el.innerHTML = it.map(function (x) {
      var nm = x.endLabel || (x.k === 'pet' ? '산책 종료' : x.k === 'workout' ? '운동 종료' : '종료하기');
      var go = '<a class="go" data-care-direct="1" href="' + (x.href || '#') + '"' + (x.go ? ' data-go="' + x.k + '"' : '') + '>돌아가기</a>';
      var end = x.endFn ? '<a class="end" href="#" data-endl="' + x.k + '">' + nm + '</a>' : x.end ? '<a class="end" href="' + x.end + '">' + nm + '</a>' : '';
      if (folded(x)) return '<button type="button" class="pill" style="--lc:' + x.color + '" data-unfold="' + x.k + '" aria-expanded="false" aria-label="' + x.label + ' 펼치기"><i></i><span>' + x.label + '</span><b data-s="' + x.since + '">' + clock(Date.now() - x.since) + '</b></button>';
      return '<div class="lv" style="--lc:' + x.color + '"><div class="hd"><i></i><span>' + x.label + '</span><b data-s="' + x.since + '">' + clock(Date.now() - x.since) + '</b><button type="button" class="fold" data-fold="' + x.k + '" data-since="' + x.since + '" aria-expanded="true">접기</button></div>' + (x.note ? '<small>' + x.note + '</small>' : '') + '<div class="bt"' + (end ? '' : ' style="grid-template-columns:1fr"') + '>' + go + end + '</div></div>';
    }).join('');
    if (!iv) iv = setInterval(function () { if (!el) return; var bs = el.querySelectorAll('b[data-s]'); for (var i = 0; i < bs.length; i++) bs[i].textContent = clock(Date.now() - (+bs[i].getAttribute('data-s'))); }, 1000);
  }
  function boot() { paint(); window.addEventListener('storage', paint); document.addEventListener('visibilitychange', function () { if (!document.hidden) paint(); }); setInterval(paint, 30000); if (/^\/pet(\/|$)/.test(P)) setInterval(paint, 1500); window.__dsLivePaint = paint; }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
