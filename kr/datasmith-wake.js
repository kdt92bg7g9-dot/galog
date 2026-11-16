/* DATASMITH 화면 켜 두기 (v3.16.3, 2026-11-13 대표 지시)
   · 산책·운동을 기록하는 동안 화면이 저절로 꺼지지 않게 합니다(브라우저의 Screen Wake Lock).
   · DS_WAKE.keep(still): still() 이 참인 동안만 켜 둡니다. 기록이 끝나면(거짓이 되면) 20초 안에 스스로 풉니다.
   · 다른 앱으로 갔다 돌아오면 브라우저가 잠금을 풀어 버리므로, 화면이 다시 보일 때 다시 겁니다.
   · 지원하지 않는 브라우저에서는 아무 일도 하지 않고, DS_WAKE.ok 가 false 라 화면에 안내도 보이지 않습니다.
   · 배터리 절약 모드 등으로 브라우저가 거절하면 조용히 넘어갑니다(DS_WAKE.active 가 false). */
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
