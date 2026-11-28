/* 다이어리를 누르면 「반려동물 · 육아」를 고릅니다(2026-11-20 대표 지시). 다이어리로 가는 링크(/pet/)를 누를 때만 창을 띄우고, 다이어리 · 태아 · 영유아 화면 안에서는 띄우지 않습니다. */
(function () {
  'use strict';
  if (window.__dsCarePick) return; window.__dsCarePick = 1;
  var here = location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '');
  if (/^\/(pet|care|baby|senior)(\/|$)/.test(here)) return;
  var PFX = /^\/(kr|en)(\/|$)/.test(location.pathname) ? location.pathname.slice(0, 3) : '';
  function isCare(a) { try { var u = new URL(a.href, location.href); if (u.origin !== location.origin) return false; var p = u.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, ''); return /^\/(pet|care|care\/pet)\/?(index\.html)?$/.test(p) && !u.hash && !u.search; } catch (e) { return false; } }
  function css() {
    if (document.getElementById('ds-cp-css')) return;
    var s = document.createElement('style'); s.id = 'ds-cp-css';
    s.textContent = '#ds-cp{position:fixed;inset:0;z-index:2147483000;background:rgba(10,10,11,.45);display:flex;align-items:flex-end;justify-content:center}'
      + '#ds-cp .c{width:100%;max-width:480px;background:var(--u-surf);color:var(--u-ink);border-radius:24px 24px 0 0;padding:16px 20px calc(22px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:12px}'
      + '#ds-cp .h{display:flex;align-items:center;justify-content:space-between;gap:10px}#ds-cp .h b{font-size:19px}'
      + '#ds-cp .x{width:44px;height:44px;border-radius:50%;border:1px solid var(--u-hair2);background:var(--u-surf);color:var(--u-ink);display:grid;place-items:center;cursor:pointer}'
      + '#ds-cp a{display:flex;align-items:center;gap:14px;padding:16px;border:1px solid var(--u-hair);border-radius:18px;text-decoration:none;color:inherit;background:var(--u-surf)}'
      + '#ds-cp a i{flex:none;width:46px;height:46px;border-radius:14px;display:grid;place-items:center;background:var(--u-soft);color:var(--u-acc);font-style:normal}'
      + '#ds-cp a b{display:block;font-size:16.5px}#ds-cp a span{font-size:13px;color:var(--u-mid)}';
    document.head.appendChild(s);
  }
  function open(petHref) {
    css(); var sw = document.getElementById('sheetWrap'); if (sw) sw.hidden = true; var o = document.createElement('div'); o.id = 'ds-cp'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', '돌봄 — 누구를 돌보시나요');
    o.innerHTML = '<div class="c"><div class="h"><b>누구를 돌보시나요?</b><button type="button" class="x" data-x="1" aria-label="닫기"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>'
      + '<a href="' + petHref + '"><i><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="5" cy="10" r="2"/><circle cx="9" cy="5" r="2"/><circle cx="15" cy="5" r="2"/><circle cx="19" cy="10" r="2"/><path d="M12 12c-3 0-5 3-5 5.5S9 21 12 19c3 2 5 0 5-1.5S15 12 12 12z"/></svg></i><span><b>반려동물</b><span>건강 · 산책 · 투약 기록</span></span></a>'
      + '<a href="' + PFX + '/baby/" data-ds-new="2026-11-20"><i><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="9" r="5"/><path d="M10 9h.01M14 9h.01M10.5 11.5c.9.7 2.1.7 3 0M6 21c1-3.5 3.3-5 6-5s5 1.5 6 5"/></svg></i><span><b>태아 · 영유아</b><span>임신 주차 · 수유 · 성장 기록</span></span></a>'
      + ((window.DS_SENIOR_OFF !== false) ? '' : '<a href="' + PFX + '/senior/" data-ds-new="2026-11-27"><i><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 19s-6.5-3.9-6.5-8.4A3.5 3.5 0 0 1 12 8.9a3.5 3.5 0 0 1 6.5 1.7C18.5 15.1 12 19 12 19z"/><path d="M3.5 17c1.6 2.4 4.4 4 8.5 4s6.9-1.6 8.5-4"/></svg></i><span><b>어르신</b><span>복약 · 혈압 · 방문 기록</span></span></a>') + '</div>';
    document.body.appendChild(o);
    o.addEventListener('click', function (e) { if (e.target === o || e.target.closest('[data-x]')) o.remove(); });
    document.addEventListener('keydown', function k(e) { if (e.key === 'Escape') { o.remove(); document.removeEventListener('keydown', k); } });
  }
  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey) return;
    var a = e.target.closest && e.target.closest('a[href]'); if (!a || a.closest('#ds-cp') || a.hasAttribute('data-care-direct') || !isCare(a)) return;
    e.preventDefault(); e.stopPropagation(); open(PFX + '/pet/');   /* 2026-11-20 대표 지시: 「반려동물」은 고르는 화면(/care/)을 한 번 더 거치지 않고 바로 반려동물 화면으로 */
  }, true);
})();
