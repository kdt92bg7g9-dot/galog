/**/
(function () {
  'use strict';
  if (!/^\/(index\.html)?$/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '')) || window.DS_HFOLD) return;
  var KEY = 'ds.home.fold', root = document.documentElement, HIDE = '#ds-resume,#ds-ws-cred,#ds-ws-home,#ds-chal,#ds-cross,#os-widgets';
  function ls(v) { try { if (v === undefined) return localStorage.getItem(KEY); localStorage.setItem(KEY, v); } catch (e) {} return null; }
  function folded() { return ls() !== '0'; }
  function apply() { if (folded()) root.setAttribute('data-ds-hfold', '1'); else root.removeAttribute('data-ds-hfold'); draw(); }
  var st = document.createElement('style'); st.id = 'ds-hfold-css';
  st.textContent = 'html[data-ds-hfold="1"]:not([data-ds-hfold-peek]) :is(' + HIDE + '){display:none!important}'
    + '#ds-hfold{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:48px;margin:14px 0 4px;padding:0 16px;box-sizing:border-box;border-radius:14px;border:1px dashed var(--u-hair2,var(--hair2,rgba(127,127,127,.35)));background:transparent;color:var(--u-mid,var(--mid,#8E8D8A));font:inherit;font-size:13.5px;font-weight:700;cursor:pointer;-webkit-tap-highlight-color:transparent}'
    + '#ds-hfold:hover{color:var(--u-ink,var(--white,#F3F1EC))}#ds-hfold:focus-visible{outline:2px solid var(--u-acc,var(--os-accent,#C3B4F2));outline-offset:2px}'
    + '#ds-hfold svg{flex:none;transition:transform .2s}#ds-hfold[aria-expanded="true"] svg{transform:rotate(180deg)}@media (prefers-reduced-motion:reduce){#ds-hfold svg{transition:none}}';
  document.head.appendChild(st);
  var btn = null;
  function draw() {
    if (!btn) return;
    var f = folded();
    btn.setAttribute('aria-expanded', String(!f));
    btn.innerHTML = '<span>' + (f ? '이어서 하기 · 내 공방 · 챌린지 펼치기' : '접어서 한 줄 적기만 보기') + '</span><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>';
  }
  function place() {
    var hero = document.querySelector('#os-main > .os-hero'); if (!hero) return false;
    if (!btn) {
      btn = document.createElement('button'); btn.type = 'button'; btn.id = 'ds-hfold'; btn.setAttribute('data-ds-new', '2026-11-16');
      btn.setAttribute('aria-controls', 'ds-ws-home');
      btn.addEventListener('click', function () { root.removeAttribute('data-ds-hfold-peek'); ls(folded() ? '0' : '1'); apply(); try { window.dispatchEvent(new Event('resize')); } catch (e) {} });
      draw();
    }
    if (hero.nextElementSibling !== btn) hero.parentNode.insertBefore(btn, hero.nextSibling);
    return true;
  }
  apply();
  function boot() {
    var n = 0; (function t() { if (!place() && ++n < 60) setTimeout(t, 250); })();
    try { new MutationObserver(function () { if (btn && btn.isConnected) { var h = document.querySelector('#os-main > .os-hero'); if (h && h.nextElementSibling !== btn) place(); } }).observe(document.getElementById('os-main') || document.body, { childList: true }); } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  window.DS_HFOLD = {
    folded: folded,
    set: function (f) { ls(f ? '1' : '0'); apply(); },
    peek: function (on) {
      if (!on) { root.removeAttribute('data-ds-hfold-peek'); return; }
      root.setAttribute('data-ds-hfold-peek', '1');
      /**/
      var n = 0, iv = setInterval(function () { if (!document.getElementById('ds-tour') && ++n > 2) { clearInterval(iv); root.removeAttribute('data-ds-hfold-peek'); } }, 700);
    }
  };
})();
