/* 미리 써 보는 시험 계정(2026-11-24 대표 「12월 배포 예정인 기능은 앱에 넣어 놔도 됨 — 어차피 내부 테스터」)
   · 서버 함수 ds_early_tester()(sql/1247)가 참이면 12월에 열리는 기능을 날짜 전에 보여 준다 — 최고관리자 · 시험 계정 표에 넣은 계정만.
   · 서버도 같은 함수로 한 번 더 막으므로, 이 값은 화면에 보일지만 정한다. 결과는 이 기기에 기억(다음에 열 때 깜박임 없게)하고 열 때마다 다시 확인한다.
   · 바뀌면 'ds-early' 신호를 보낸다 — 화면은 이 신호에 다시 그린다. */
(function () {
  'use strict';
  if (window.DS_EARLY) return;
  var K = 'ds.early.v1', on = false;
  try { on = localStorage.getItem(K) === '1'; } catch (e) {}
  function set(v) { var ch = v !== on; on = v; try { if (v) localStorage.setItem(K, '1'); else localStorage.removeItem(K); } catch (e) {} if (ch) { try { window.dispatchEvent(new Event('ds-early')); } catch (e) {} } }
  var busy = null;
  window.DS_EARLY = {
    on: function () { return on; },
    check: function (sb) {
      if (!sb || !sb.auth) return Promise.resolve(on);
      if (busy) return busy;
      busy = (async function () {
        try {
          var s = await sb.auth.getSession(); if (!(s && s.data && s.data.session)) { set(false); return false; }
          var r = await sb.rpc('ds_early_tester'); if (r && !r.error) set(r.data === true);
        } catch (e) {}
        return on;
      })();
      busy.then(function () { busy = null; }, function () { busy = null; });
      return busy;
    }
  };
})();
