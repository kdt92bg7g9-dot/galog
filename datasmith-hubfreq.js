/* DATASMITH 자주 찾는 항목 (v3.14.93, 2026-11-12 대표 지시)
   「입력」·「관리」 목록에서 자주 누른 항목을 목록 맨 위에 따로 보여 줍니다.
   · 누른 횟수는 이 기기에만 기억합니다(서버로 보내지 않음). 서비스마다 따로 셉니다.
   · 2번 이상 누른 항목 가운데 많이 누른 순서로 3개까지. 누르면 원래 항목을 누른 것과 같습니다.
   · 되돌리기: global-nav.js 의 HUBFREQ 한 줄 삭제 */
(function () {
  'use strict';
  if (window.DS_HUBFREQ) return; window.DS_HUBFREQ = 1;
  var SCOPE = (location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '').split('/')[1] || 'home').replace(/\.html$/, ''), KEY = 'ds-hubfreq:' + SCOPE, MIN = 2, MAX = 3;
  function load() { try { var o = JSON.parse(localStorage.getItem(KEY) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } }
  function save(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }
  function labelOf(t) { var b = t.querySelector('b'); return ((b ? b.textContent : t.textContent) || '').replace(/\s+/g, ' ').trim().slice(0, 40); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function tiles(box) { return [].filter.call(box.children, function (c) { return c.matches && c.matches('.ds-hubc,.hubc'); }); }
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('.ds-hubc,.hubc'); if (!t || t.closest('.ds-hubfreq')) return;
    var l = labelOf(t); if (!l) return;
    var o = load(); o[l] = Math.min(9999, (+o[l] || 0) + 1);
    var ks = Object.keys(o); if (ks.length > 60) { ks.sort(function (a, b) { return o[a] - o[b]; }).slice(0, ks.length - 60).forEach(function (k) { delete o[k]; }); }
    save(o);
  }, true);
  function paint() {
    var o = load();
    [].forEach.call(document.querySelectorAll('.ds-hubgrid,.hub'), function (box) {
      var ts = tiles(box); if (ts.length < 5) return;
      var by = {}; ts.forEach(function (t) { var l = labelOf(t); if (l && !by[l]) by[l] = t; });
      var top = Object.keys(by).filter(function (l) { return (+o[l] || 0) >= MIN; }).sort(function (a, b) { return o[b] - o[a]; }).slice(0, MAX), sig = top.join('|');
      var cur = box.querySelector(':scope > .ds-hubfreq');
      if (!top.length) { if (cur) cur.remove(); return; }
      if (cur && cur.getAttribute('data-sig') === sig) return;
      if (cur) cur.remove();
      var d = document.createElement('div'); d.className = 'ds-hubfreq'; d.setAttribute('data-sig', sig); d.setAttribute('role', 'group'); d.setAttribute('aria-label', '자주 찾는 항목');
      d.style.cssText = 'grid-column:1/-1;display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:2px 2px 6px';
      d.innerHTML = '<span style="font-size:12px;font-weight:700;opacity:.7;margin-right:2px">자주 찾는 항목</span>' + top.map(function (l) {
        return '<button type="button" data-fq="' + esc(l) + '" style="min-height:40px;padding:8px 14px;border-radius:999px;border:1px solid rgba(127,127,127,.38);background:rgba(127,127,127,.1);color:inherit;font:inherit;font-size:13.5px;font-weight:600;cursor:pointer">' + esc(l) + '</button>';
      }).join('');
      d.addEventListener('click', function (e) {
        var b = e.target.closest('[data-fq]'); if (!b) return; e.stopPropagation();
        var l = b.getAttribute('data-fq'), t = tiles(box).filter(function (x) { return labelOf(x) === l; })[0]; if (t) t.click();
      });
      box.insertBefore(d, box.firstChild);
    });
  }
  var raf = 0;
  function sched() { if (raf) return; raf = setTimeout(function () { raf = 0; try { paint(); } catch (e) {} }, 120); }
  function start() { sched(); try { new MutationObserver(sched).observe(document.body, { childList: true, subtree: true }); } catch (e) {} }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
