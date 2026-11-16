/**/
(function () {
  'use strict';
  if (window.DS_NEW) return;
  var DAYS = 7, ACC = 'var(--u-acc,var(--accent,var(--gold,var(--navy,var(--brand,#5F6E1E)))))', ON = 'var(--u-on,#fff)';
  function live(v) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v || '')); if (!m) return false;
    var t0 = new Date(+m[1], +m[2] - 1, +m[3]).getTime(), now = Date.now();
    return now >= t0 && now < t0 + DAYS * 864e5;
  }
  function on(el) { try { var h = el && el.closest ? el.closest('[data-ds-new]') : null; return !!h && live(h.getAttribute('data-ds-new')); } catch (e) { return false; } }
  function scan() {
    try {
      document.querySelectorAll('[data-ds-new]').forEach(function (el) {
        var want = live(el.getAttribute('data-ds-new')) ? '1' : '0';
        if (el.getAttribute('data-ds-new-on') !== want) el.setAttribute('data-ds-new-on', want);
      });
    } catch (e) {}
  }
  var css = '[data-ds-new-on="1"]{position:relative}'
    + '[data-ds-new-on="1"]::before{content:"New";position:absolute;top:-8px;right:6px;z-index:2;padding:0 6px;border-radius:999px;background:' + ACC + ';color:' + ON + ';font:700 10px/1.5 inherit;letter-spacing:.02em;pointer-events:none;box-shadow:0 1px 4px rgba(0,0,0,.18)}'
    + '.ds-new-dot{position:absolute;top:-5px;right:calc(50% - 34px);padding:0 6px;border-radius:999px;background:' + ACC + ';color:' + ON + ';font-size:9.5px;font-weight:700;line-height:1.6;pointer-events:none}';
  try { var st = document.createElement('style'); st.id = 'ds-new-css'; st.textContent = css; document.head.appendChild(st); } catch (e) {}
  window.DS_NEW = { on: on, live: live, scan: scan };
  var t = 0; function later() { clearTimeout(t); t = setTimeout(scan, 120); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', scan); else scan();
  try { new MutationObserver(later).observe(document.documentElement, { childList: true, subtree: true }); } catch (e) {}
})();
