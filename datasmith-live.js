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
      if (t && now - t < MAX && !/^\/pet(\/|$)/.test(P)) out.push({ k: 'pet', label: '산책 진행 중', note: w.gps ? '지금은 코스가 기록되지 않습니다 · 산책 화면을 열어 두어야 기록됩니다' : '', since: t, href: '/pet/', color: '#7FD1B9' });
    } catch (e) {}
    try {
      var a = JSON.parse(localStorage.getItem('ds-live-pet-act') || 'null'), ta = a && Date.parse(a.start);
      if (ta && now - ta < MAX && !/^\/pet(\/|$)/.test(P)) out.push({ k: 'pet-act', label: String(a.type || '외부 활동').slice(0, 10) + ' 중', since: ta, href: '/pet/', color: '#E8B26A' });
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
    s.textContent = '#ds-live{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(84px + env(safe-area-inset-bottom));z-index:2147482000;display:flex;flex-direction:column;gap:6px;width:max-content;max-width:calc(100vw - 24px);font-family:-apple-system,BlinkMacSystemFont,"Pretendard","Apple SD Gothic Neo","Malgun Gothic",sans-serif}'
      + '#ds-live a{display:flex;align-items:center;gap:10px;padding:10px 16px;border-radius:999px;background:#17171a;color:#F4F3EF;border:1px solid var(--lc);text-decoration:none;font-size:13.5px;font-weight:600;box-shadow:0 12px 30px -14px rgba(0,0,0,.8);white-space:nowrap}'
      + '#ds-live i{width:9px;height:9px;border-radius:50%;background:var(--lc);flex:none;animation:dslv 1.6s ease-in-out infinite}'
      + '#ds-live b{font-variant-numeric:tabular-nums;font-weight:700}#ds-live u{text-decoration:none;color:var(--lc);margin-left:4px}'
      + '#ds-live small{display:block;align-self:center;max-width:calc(100vw - 40px);padding:4px 12px;border-radius:10px;background:rgba(23,23,26,.92);color:rgba(244,243,239,.78);font-size:11px;line-height:1.4;text-align:center;white-space:normal}'
      + '@keyframes dslv{50%{opacity:.35}}@media (prefers-reduced-motion:reduce){#ds-live i{animation:none}}'
      + '@media (min-width:900px){#ds-live{bottom:24px}}';
    document.head.appendChild(s);
  }
  function paint() {
    var it = read();
    if (!it.length) { if (el) { el.remove(); el = null; } clearInterval(iv); iv = 0; return; }
    css();
    if (!el) { el = document.createElement('div'); el.id = 'ds-live'; el.setAttribute('role', 'status'); (document.body || document.documentElement).appendChild(el);
      el.addEventListener('click', function (e) { var a = e.target.closest('a[data-go]'); if (!a) return; e.preventDefault(); e.stopPropagation(); var f = GO[a.getAttribute('data-go')]; try { if (f) f(); } catch (er) {} setTimeout(paint, 60); }, true); }
    var sig = it.map(function (x) { return x.k + ':' + x.since + ':' + (x.go ? 'l' : 'h') + ':' + (x.note || ''); }).join('|'); GO = {}; it.forEach(function (x) { if (x.go) GO[x.k] = x.go; });
    if (el.getAttribute('data-sig') === sig) return; el.setAttribute('data-sig', sig);
    el.innerHTML = it.map(function (x) { return '<a href="' + (x.href || '#') + '"' + (x.go ? ' data-go="' + x.k + '"' : '') + ' style="--lc:' + x.color + '" aria-label="' + x.label + ' — 눌러서 돌아가기"><i></i><span>' + x.label + '</span><b data-s="' + x.since + '">' + clock(Date.now() - x.since) + '</b><u>돌아가기 ›</u></a>' + (x.note ? '<small>' + x.note + '</small>' : ''); }).join('');
    if (!iv) iv = setInterval(function () { if (!el) return; var bs = el.querySelectorAll('b[data-s]'); for (var i = 0; i < bs.length; i++) bs[i].textContent = clock(Date.now() - (+bs[i].getAttribute('data-s'))); }, 1000);
  }
  function boot() { paint(); window.addEventListener('storage', paint); document.addEventListener('visibilitychange', function () { if (!document.hidden) paint(); }); setInterval(paint, 30000); if (/^\/pet(\/|$)/.test(P)) setInterval(paint, 1500); window.__dsLivePaint = paint; }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
