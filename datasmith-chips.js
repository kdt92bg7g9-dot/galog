/* 가록 선택 버튼 (v3.14.3) — 고를 것이 적은 드롭다운(<select>)을 한눈에 보이는 버튼 줄로 바꿔 보여 줍니다.
   · 원래 <select> 는 화면에서만 감추고 그대로 둡니다. 버튼을 누르면 그 <select> 의 값을 바꾸고 change 신호를 보내므로, 각 서비스의 기능·저장 방식은 그대로입니다.
   · 고를 것이 12개를 넘거나 글이 긴 목록, 여러 개 고르는 목록, [data-nochips] 는 드롭다운 그대로 둡니다. Asset 은 화면 구조가 달라 제외(추후).
   · 되돌리기: global-nav.js 의 datasmith-chips.js 로더 한 줄 삭제 */
(function () {
  'use strict';
  if (window.DS_CHIPS) return; window.DS_CHIPS = 1;
  if (!/^\/(pet|workout|business|envelope|cv)(\/|$)/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, ''))) return;
  var css = '.dsx-seg{display:flex;flex-wrap:wrap;gap:6px;min-width:0;flex:1 1 100%;width:100%;margin:2px 0}'
    + '.dsx-seg button{font:inherit;font-size:12.5px;font-weight:600;min-height:34px;padding:0 13px;border-radius:999px;border:1px solid var(--u-hair2,var(--hair2,rgba(127,127,127,.35)));background:none;color:var(--u-mid,var(--mid,inherit));cursor:pointer;white-space:nowrap;transition:background-color .15s,color .15s,border-color .15s,transform .12s}'
    + '.dsx-seg button:active{transform:scale(.95)}'
    + '.dsx-seg button[aria-pressed=true]{background:var(--u-acc,var(--accent,var(--gold,#C3B4F2)));border-color:transparent;color:var(--u-on,#111);font-weight:700}'
    + '.dsx-seg button:focus-visible{outline:2px solid currentColor;outline-offset:2px}'
    + 'select.dsx-hid{position:absolute!important;width:1px!important;height:1px!important;min-height:0!important;padding:0!important;margin:-1px!important;border:0!important;overflow:hidden!important;clip:rect(0 0 0 0)!important;opacity:0!important;pointer-events:none!important}'
    + '.dsx-row{display:flex!important;flex-wrap:wrap!important;align-items:center;gap:8px;height:auto!important;min-height:0}.dsx-row>.dsx-seg{flex:1 1 100%;order:0}.dsx-row>:is(input,textarea,select:not(.dsx-hid)){flex:1 1 160px;min-width:0}'
    + '.dsx-seg[data-n="1"]{display:none}.dsx-wide{grid-column:1/-1!important}';
  try { var st = document.createElement('style'); st.id = 'dsx-seg-css'; st.textContent = css; document.head.appendChild(st); } catch (e) {}
  function ok(s) {
    if (s.multiple || s.disabled || s.hasAttribute('data-nochips') || s.closest('[data-nochips],#ds-cbar,.ds-fold-dock')) return false;
    var n = s.options.length; if (n < 2 || n > 12) return false;
    var len = 0; for (var i = 0; i < n; i++) { var t = (s.options[i].textContent || '').trim(); if (t.length > 14) return false; len += t.length; }
    return len <= 90 && !s.querySelector('optgroup');
  }
  function sig(s) { var a = []; for (var i = 0; i < s.options.length; i++) a.push(s.options[i].value + '=' + s.options[i].textContent); return a.join('|'); }
  /* 버튼 줄이 좁은 칸(격자·한 줄 배치)에 끼어 세로로 쌓이거나 겹치면, 그 줄을 줄바꿈 배치로 바꿔 버튼 줄이 한 줄을 통째로 쓰게 합니다. */
  function fit(seg) {
    requestAnimationFrame(function () {
      try {
        var p = seg.parentNode; if (!p || p.classList.contains('dsx-row')) return;
        /* 두 칸 격자 안의 칸인데 단추가 많으면 그 칸이 한 줄을 통째로 씀(2026-11-29 대표 「정돈되고 이쁘게」 — 반쪽 칸에서 여러 줄로 쌓이던 것) */
        var gp = p.parentNode, gcs = gp && getComputedStyle(gp);
        if (gcs && gcs.display.indexOf('grid') >= 0 && String(gcs.gridTemplateColumns).split(' ').length >= 2 && (seg.children.length >= 5 || seg.offsetHeight > 60)) { p.classList.add('dsx-wide'); return; }
        var cs = getComputedStyle(p), grid = cs.display.indexOf('grid') >= 0, row = cs.display.indexOf('flex') >= 0 && cs.flexDirection.indexOf('row') === 0 && cs.flexWrap === 'nowrap';
        if (!(grid || row)) return;
        var n = seg.children.length, narrow = seg.clientWidth < Math.min(240, p.clientWidth * 0.6);
        if (n >= 3 && (narrow || seg.offsetHeight > 96)) p.classList.add('dsx-row');
      } catch (e) {}
    });
  }
  function build(s) {
    var seg = s.__seg; if (seg && !seg.isConnected) seg = null;
    if (!ok(s)) { if (seg) seg.remove(); s.classList.remove('dsx-hid'); s.__seg = null; return; }
    var g = sig(s);
    if (!seg || seg.__sig !== g) {
      if (seg) seg.remove();
      seg = document.createElement('div'); seg.className = 'dsx-seg'; seg.setAttribute('role', 'group'); seg.__sig = g; seg.setAttribute('data-n', s.options.length);
      var lb = s.getAttribute('aria-label') || (s.labels && s.labels[0] && s.labels[0].textContent) || ''; if (lb) seg.setAttribute('aria-label', String(lb).trim());
      for (var i = 0; i < s.options.length; i++) { var b = document.createElement('button'); b.type = 'button'; b.setAttribute('data-i', i); b.textContent = (s.options[i].textContent || '').trim().replace(/^정렬:\s*/, ''); seg.appendChild(b); }
      seg.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return; var i = Number(b.getAttribute('data-i')); if (s.selectedIndex === i) return;
        s.selectedIndex = i; s.dispatchEvent(new Event('input', { bubbles: true })); s.dispatchEvent(new Event('change', { bubbles: true })); paint(s);
      });
      s.insertAdjacentElement('afterend', seg); s.__seg = seg; s.classList.add('dsx-hid');
      fit(seg);
      if (!s.__dsxOn) { s.__dsxOn = 1; s.addEventListener('change', function () { paint(s); }); }
    }
    paint(s);
  }
  function paint(s) { var seg = s.__seg; if (!seg) return; var bs = seg.children; for (var i = 0; i < bs.length; i++) bs[i].setAttribute('aria-pressed', i === s.selectedIndex ? 'true' : 'false'); }
  var q = 0;
  function scan() { q = 0; try { var ss = document.querySelectorAll('select'); for (var i = 0; i < ss.length; i++) build(ss[i]); } catch (e) {} }
  function queue() { if (!q) q = setTimeout(scan, 60); }
  function start() { scan(); try { new MutationObserver(queue).observe(document.body, { childList: true, subtree: true }); } catch (e) {} }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
