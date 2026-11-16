/**/
(function () {
  'use strict';
  if (window.DS_TOUCH) return; window.DS_TOUCH = 1;
  var touch = false; try { touch = window.matchMedia('(hover:none)').matches || (navigator.maxTouchPoints > 0 && window.matchMedia('(pointer:coarse)').matches); } catch (e) {}
  if (!touch) return;
  var out = document.createElement('style'); out.id = 'ds-touch-css'; var seen = new WeakSet ? new WeakSet() : null, buf = [];
  function walk(rules, wrap) {
    for (var i = 0; i < rules.length; i++) {
      var r = rules[i];
      try {
        if (r.type === 1) {                                   
          if (r.selectorText && r.selectorText.indexOf(':hover') >= 0) {
            var sel = r.selectorText.split(',').filter(function (x) { return x.indexOf(':hover') >= 0; }).map(function (x) { return x.replace(/:hover/g, '.ds-hov'); }).join(',');
            buf.push(wrap[0] + sel + '{' + r.style.cssText + '}' + wrap[1]);
          }
        } else if (r.type === 4 && r.cssRules) {              // @media
          var cond = r.conditionText || (r.media && r.media.mediaText) || '';
          if (/hover\s*:\s*hover/.test(cond)) { var c2 = cond.replace(/\(?\s*(any-)?hover\s*:\s*hover\s*\)?/g, '').replace(/^\s*and\s*|\s*and\s*$/g, '').trim(); walk(r.cssRules, c2 ? [wrap[0] + '@media ' + c2 + '{', '}' + wrap[1]] : wrap); }
          else walk(r.cssRules, [wrap[0] + '@media ' + cond + '{', '}' + wrap[1]]);
        } else if (r.type === 12 && r.cssRules) {             // @supports
          walk(r.cssRules, [wrap[0] + '@supports ' + r.conditionText + '{', '}' + wrap[1]]);
        }
      } catch (e) {}
    }
  }
  function scan() {
    var ss = document.styleSheets, added = false;
    for (var i = 0; i < ss.length; i++) {
      var s = ss[i]; if (s.ownerNode === out || (seen && seen.has(s))) continue;
      var rules = null; try { rules = s.cssRules; } catch (e) { rules = null; }
      if (!rules) continue; if (seen) seen.add(s);
      var n0 = buf.length; walk(rules, ['', '']); if (buf.length > n0) added = true;
    }
    if (added) { out.textContent = buf.join('\n'); if (!out.parentNode) document.head.appendChild(out); else document.head.appendChild(out); }
  }
  var st = 0; function queue() { clearTimeout(st); st = setTimeout(scan, 250); }
  function start() { scan(); try { new MutationObserver(function (ms) { for (var i = 0; i < ms.length; i++) for (var j = 0; j < ms[i].addedNodes.length; j++) { var n = ms[i].addedNodes[j]; if (n !== out && n.nodeType === 1 && (n.tagName === 'STYLE' || n.tagName === 'LINK')) { if (n.tagName === 'LINK') n.addEventListener('load', queue); queue(); } } }).observe(document.head, { childList: true }); } catch (e) {} window.addEventListener('load', queue); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  var cur = [], off = 0;
  function clear() { for (var i = 0; i < cur.length; i++) cur[i].classList.remove('ds-hov'); cur = []; }
  document.addEventListener('touchstart', function (e) {
    clearTimeout(off); clear();
    var el = e.target, n = 0; while (el && el.nodeType === 1 && el !== document.documentElement && n < 14) { el.classList.add('ds-hov'); cur.push(el); el = el.parentNode; n++; }
  }, { passive: true, capture: true });
  function end() { clearTimeout(off); off = setTimeout(clear, 650); }
  document.addEventListener('touchend', end, { passive: true, capture: true });
  document.addEventListener('touchcancel', end, { passive: true, capture: true });
})();
