/**/
(function () {
  'use strict';
  if (window.DS_WAKE) return;
  var ok = !!(navigator && navigator.wakeLock && navigator.wakeLock.request), lock = null, still = null, iv = 0, busy = false;
  function release() { try { if (lock) lock.release(); } catch (e) {} lock = null; W.active = false; }
  function stop() { still = null; if (iv) { clearInterval(iv); iv = 0; } release(); }
  function want() { try { return !!(still && still()); } catch (e) { return false; } }
  function acquire() {
    if (!ok || busy || lock || document.visibilityState !== 'visible') return;
    if (!want()) { stop(); return; }
    busy = true;
    navigator.wakeLock.request('screen').then(function (l) {
      busy = false; lock = l; W.active = true;
      try { l.addEventListener('release', function () { if (lock === l) { lock = null; W.active = false; } }); } catch (e) {}
      if (!want()) stop();
    }).catch(function () { busy = false; W.active = false; });
  }
  var W = {
    ok: ok, active: false,
    keep: function (fn) {
      if (!ok || typeof fn !== 'function') return false;
      still = fn;
      if (!iv) iv = setInterval(function () { if (!want()) stop(); else acquire(); }, 20000);
      acquire(); return true;
    },
    off: stop
  };
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && still) acquire(); });
  window.DS_WAKE = W;
})();
