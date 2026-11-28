/* 가록 불러오는 화면 — 스켈레톤 화면(2026-11-28 대표 결정, 예전 家 붓 그림에서 바꿈)
   · DS_LOADER.show() / hide() — 화면 이동 때(global-nav) · 반려동물 화면이 기록을 불러오는 동안(html.ds-boot) 씁니다.
   · 기기의 「동작 줄이기」 설정이면 움직이지 않고 조용히 보였다 사라집니다. 저장 · 서버 요청 없음. */
(function () {
  'use strict';
  if (window.DS_LOADER) return;
  /* 스켈레톤 화면(2026-11-28 대표 「로딩 애니메이션을 스켈레톤 스크린으로」): 로고 그림 대신 실제 화면과 같은 자리(머리줄 · 고르기 줄 · 탭 네 칸 · 검색창 · 위젯 네 칸 · 목록)에
     흐린 판을 먼저 깔고, 빛이 왼쪽에서 오른쪽으로 지나가게 합니다(translate 만 — 동작 줄이기면 멈춤). 기록 칸 안의 「불러오는 중」도 DS_LOADER.lines(n) 줄로 바꿉니다. */
  var CSS = '#ds-load{position:fixed;inset:0;z-index:2147483646;overflow:hidden;background:var(--u-bg,#F3EEE3);visibility:visible!important;opacity:1;transition:opacity .3s ease}'
    + '#ds-load.out{opacity:0;pointer-events:none}'
    + '#ds-load .sk-in{max-width:560px;margin:0 auto;padding:calc(env(safe-area-inset-top,0px) + 12px) 16px 16px;display:flex;flex-direction:column;gap:14px}'
    + '#ds-load .sk-row{display:flex;align-items:center;gap:10px}#ds-load .sk-sp{flex:1}'
    + '#ds-load .sk-g4{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}#ds-load .sk-g2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}'
    + '#ds-load .sk-col{flex:1;min-width:0;display:flex;flex-direction:column;gap:8px}'
    + '#ds-load .sk-card{background:var(--u-surf,#FBF8F2);border-radius:20px;padding:16px;display:flex;flex-direction:column;gap:12px}'
    + '#ds-load .sk-hr{display:block;height:1px;background:var(--u-hair,rgba(31,27,22,.08))}'
    + '#ds-load .sk-tile{background:var(--u-surf,#FBF8F2);border-radius:16px;height:84px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px}'
    + '#ds-load .sk-bar{position:absolute;left:0;right:0;bottom:0;height:calc(64px + env(safe-area-inset-bottom,0px));padding-bottom:env(safe-area-inset-bottom,0px);background:var(--u-surf,#FBF8F2);border-top:1px solid var(--u-hair,rgba(31,27,22,.08));display:flex;align-items:center;justify-content:space-around}'
    + '#ds-load .sk-ti{display:flex;flex-direction:column;align-items:center;gap:6px;flex:1}#ds-load .sk-plus{flex:1;display:flex;justify-content:center;transform:translateY(-18px)}'
    + '.ds-sk{position:relative;overflow:hidden;display:block;background:rgba(31,27,22,.07);border-radius:14px}'
    + '.ds-sk::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,transparent 0,rgba(255,255,255,.6) 50%,transparent 100%);transform:translateX(-100%);animation:dsSk 1.3s ease-in-out infinite}'
    + '.ds-sk.c{border-radius:50%}.ds-sk.p{border-radius:999px}'
    + '.ds-skl{display:flex;flex-direction:column;gap:10px;padding:4px 0}.ds-skl .ds-sk{height:14px;border-radius:7px}.ds-skl .ds-sk:nth-child(3n+2){width:78%}.ds-skl .ds-sk:nth-child(3n){width:56%}'
    + '@keyframes dsSk{to{transform:translateX(100%)}}'
    + '@media (prefers-reduced-motion:reduce){.ds-sk::after{animation:none!important;display:none}}';
  function css() { if (document.getElementById('ds-load-css')) return; var st = document.createElement('style'); st.id = 'ds-load-css'; st.textContent = CSS; (document.head || document.documentElement).appendChild(st); }
  function b(w, h, k) { return '<i class="ds-sk' + (k ? ' ' + k : '') + '" style="width:' + w + ';height:' + h + 'px"></i>'; }
  /* 2026-11-29 대표 「스켈레톤이 지금 레이아웃이랑 안 맞아」: 지금 화면 차례 그대로 — 머리줄(로고 · 동그라미 셋) → 고르기 카드(제목 줄 · 다이어리 · 가계부 줄) → 「자주 찾는」 네 칸 → 두 칸 카드 → 아래 하단바(가운데 ＋) */
  function screen() {
    var t = '', i;
    for (i = 0; i < 4; i++) t += '<div class="sk-tile">' + b('36px', 36) + b('60%', 12, 'p') + '</div>';
    var bar = '';
    for (i = 0; i < 5; i++) bar += i === 2 ? '<span class="sk-plus">' + b('56px', 56, 'c') + '</span>' : '<span class="sk-ti">' + b('22px', 22) + b('34px', 10, 'p') + '</span>';
    return '<div class="sk-in">'
      + '<div class="sk-row">' + b('34px', 34) + b('44px', 20, 'p') + '<span class="sk-sp"></span>' + b('40px', 40, 'c') + b('40px', 40, 'c') + b('40px', 40, 'c') + '</div>'
      + '<div class="sk-card"><div class="sk-row">' + b('56px', 56) + '<div class="sk-col">' + b('40%', 18, 'p') + b('62%', 12, 'p') + '</div>' + b('56px', 34, 'p') + '</div>'
      + '<i class="sk-hr"></i>' + b('48px', 11, 'p') + b('38px', 38, 'c') + b('40px', 11, 'p')
      + '<div class="sk-row">' + b('70px', 38, 'p') + b('92px', 38, 'p') + b('92px', 38, 'p') + '</div></div>'
      + '<div class="sk-row">' + b('72px', 16, 'p') + '<span class="sk-sp"></span>' + b('52px', 34, 'p') + '</div>'
      + '<div class="sk-g4">' + t + '</div>'
      + '<div class="sk-g2">' + ('<div class="sk-card">' + b('70%', 13, 'p') + b('82%', 24, 'p') + b('50%', 11, 'p') + '</div>').repeat(2) + '</div></div>'
      + '<div class="sk-bar">' + bar + '</div>';
  }
  function el() {
    var d = document.getElementById('ds-load'); if (d) return d;
    css();
    d = document.createElement('div'); d.id = 'ds-load'; d.setAttribute('role', 'status'); d.setAttribute('aria-label', '가록 불러오는 중');
    d.innerHTML = screen();
    document.documentElement.appendChild(d); return d;
  }
  /* 카드 안 「불러오는 중」 자리: 흐린 줄 n 개 */
  function lines(n) { css(); var h = ''; for (var i = 0; i < (n || 3); i++) h += '<i class="ds-sk"></i>'; return '<div class="ds-skl" role="status" aria-label="불러오는 중">' + h + '</div>'; }
  var tHide = 0;
  function show(opt) { clearTimeout(tHide); var d = el(); d.classList.remove('out'); if (opt && opt.wait) d.classList.add('wait'); return d; }
  function hide(after) {
    var d = document.getElementById('ds-load'); if (!d) return;
    clearTimeout(tHide);
    tHide = setTimeout(function () { d.classList.add('out'); setTimeout(function () { if (d.classList.contains('out') && d.parentNode) d.parentNode.removeChild(d); }, 400); }, after || 0);
  }
  window.DS_LOADER = { show: show, hide: hide, lines: lines };
  /* 반려동물처럼 기록을 다 불러올 때까지 화면을 감추는 곳(html.ds-boot): 빈 화면 대신 스켈레톤을 보이고, 감춤이 풀리면 닫음(깜박임을 줄이려 최소 0.25초). */
  var root = document.documentElement;
  if (root.classList.contains('ds-boot')) {
    var t0 = Date.now(); show({ wait: true });
    var done = function () { hide(Math.max(0, 250 - (Date.now() - t0))); };
    try { new MutationObserver(function (m, o) { if (!root.classList.contains('ds-boot')) { o.disconnect(); done(); } }).observe(root, { attributes: true, attributeFilter: ['class'] }); } catch (e) { setTimeout(done, 1500); }
  }
})();
