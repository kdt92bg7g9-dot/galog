/**/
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
    /**/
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
