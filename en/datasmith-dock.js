/**/
(function () {
  'use strict';
  if (window.DS_DOCK) return; window.DS_DOCK = 1;
  if (!/^\/(pet|workout|business|envelope|cv|asset|community)(\/|$)|^\/(index\.html|account\.html|support\.html|login\.html|welcome\.html)?$/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, ''))) return;
  var st = document.createElement('style');
  st.textContent = '.ds-dock-i,#ds-fab{transition:opacity .2s ease}body.ds-dock-off .ds-dock-i,.ds-dock-i.ds-dock-hit,#ds-fab.ds-dock-hit:not(.open){opacity:0!important;pointer-events:none!important}'
    + 'body::after{content:"";display:block;height:calc(96px + env(safe-area-inset-bottom));pointer-events:none}';
  document.head.appendChild(st);
  var items = [], last = window.pageYOffset || 0, tick = 0, off = false;
  function scan() {
    var all = document.body ? document.body.getElementsByTagName('*') : [];
    var out = [], H = window.innerHeight;
    for (var i = 0; i < all.length && i < 4000; i++) {
      var e = all[i]; if (e.id === 'ds-fab' || e.closest && e.closest('#ds-fab,#os-dock,#os-bar,#ds-cbar,[role=dialog],[aria-modal=true],.modal,.sheet,.overlay')) continue;
      var cs; try { cs = getComputedStyle(e); } catch (x) { continue; }
      if (cs.position !== 'fixed' || cs.display === 'none') continue;
      var r = e.getBoundingClientRect();
      if (r.height > 0 && r.height <= 72 && r.width <= 420 && r.bottom >= H - 4 - 110 && r.top > H - 130) out.push(e);
    }
    items.forEach(function (e) { e.classList.remove('ds-dock-i'); });
    items = out; items.forEach(function (e) { e.classList.add('ds-dock-i'); });
  }
  /**/
  var HIT = 'a[href],button,input,select,textarea,label,summary,[role=button],[role=tab],[data-act],[onclick],[tabindex]:not([tabindex="-1"])';
  function under(el) {
    var r = el.getBoundingClientRect(); if (!r.width || !r.height) return false;
    var pts = [[r.left + r.width / 2, r.top + r.height / 2], [r.left + 6, r.top + 6], [r.right - 6, r.top + 6], [r.left + 6, r.bottom - 6], [r.right - 6, r.bottom - 6]];
    for (var i = 0; i < pts.length; i++) {
      var st0; try { st0 = document.elementsFromPoint(pts[i][0], pts[i][1]); } catch (x) { return false; }
      for (var j = 0; j < st0.length; j++) {
        var e = st0[j]; if (e === el || el.contains(e) || e === document.body || e === document.documentElement) continue;
        if (e.closest('.ds-dock-i,#ds-fab,#ds-chat-btn,#ds-beta-pill,#ds-live,#ds-cbar,#os-bar,#os-dock,.toast,[role=status]')) continue;
        var h = e.closest(HIT); if (!h || h.disabled) continue;
        var f = e, fixed = null; while (f && f !== document.body) { var p; try { p = getComputedStyle(f).position; } catch (x) { p = ''; } if (p === 'fixed') { fixed = f; break; } f = f.parentElement; }   /**/
        /**/
        if (fixed) { var fr = fixed.getBoundingClientRect(); if (fr.height > 140 || fr.top < window.innerHeight / 2) continue; }
        return true;
      }
    }
    return false;
  }
  function hits() {
    var list = items.slice(); var fab = document.getElementById('ds-fab'); if (fab && fab.classList.contains('on')) list.push(fab);
    list.forEach(function (e) { e.classList.remove('ds-dock-hit'); });
    list.forEach(function (e) { if (under(e)) e.classList.add('ds-dock-hit'); });
  }
  var ht = 0; function queueHits() { clearTimeout(ht); ht = setTimeout(hits, 160); }
  function set(v) { if (v === off) return; off = v; document.body.classList.toggle('ds-dock-off', v); }
  function onScroll() {
    var y = window.pageYOffset || 0, dy = y - last; last = y;
    var nearEnd = y + window.innerHeight >= document.documentElement.scrollHeight - 140;
    if (dy > 6 || nearEnd && dy >= 0 && y > 200) set(true); else if (dy < -6) set(false);
  }
  window.addEventListener('scroll', function () { if (!tick) tick = setTimeout(function () { tick = 0; onScroll(); }, 80); }, { passive: true });
  document.addEventListener('scroll', queueHits, { passive: true, capture: true });   
  window.addEventListener('resize', queueHits);
  document.addEventListener('click', function () { setTimeout(queueHits, 250); }, true);   
  document.addEventListener('toggle', queueHits, true);
  function boot() { scan(); hits(); setTimeout(function () { scan(); hits(); }, 2500); setInterval(function () { scan(); hits(); }, 3000); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
