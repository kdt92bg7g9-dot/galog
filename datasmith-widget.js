/* 홈 화면 위젯에 보낼 요약(2026-11-25 대표 「위젯 · 가계부 · 반려동물 · 육아 고르게」)
   · 가록 앱(아이폰 · 안드로이드) 안에서만 돈다 — 앱의 GalogWidget 기능이 없으면(웹 브라우저) 아무것도 하지 않는다.
   · 서비스 화면이 DS_WIDGET.put('ledger'|'pet'|'baby'|'senior', {...}) 로 숫자 · 날짜만 넘기면, 앱이 이 휴대폰 안(앱 · 위젯이 함께 쓰는 공간)에만 저장하고 위젯을 새로 그린다.
   · 서버로 보내는 것은 없다. 글 · 증상 · 약 이름 같은 자세한 내용은 넣지 않는다(이름은 이용자가 붙인 아이 · 사람 이름과 기록 종류만).
   · 같은 내용이면 다시 보내지 않고, 화면이 바뀔 때 1.5초 모아서 한 번만 보낸다. */
(function () {
  if (window.DS_WIDGET) return;
  var plug = function () { var C = window.Capacitor; return C && C.isNativePlatform && C.isNativePlatform() && C.Plugins && C.Plugins.GalogWidget; };
  var tm = {}, last = {};
  window.DS_WIDGET = {
    on: function () { return !!plug(); },
    put: function (svc, data) {
      if (!plug() || !/^(ledger|pet|baby|senior|care|todo)$/.test(svc)) return;
      clearTimeout(tm[svc]);
      tm[svc] = setTimeout(function () {
        var body; try { body = JSON.stringify(data || {}); } catch (e) { return; }
        if (body === last[svc]) return; last[svc] = body;
        var json = JSON.stringify(Object.assign({ svc: svc, at: Date.now() }, data || {}));
        try { var p = plug().save({ svc: svc, json: json }); if (p && p.catch) p.catch(function () {}); } catch (e) {}
      }, 1500);
    },
    /* 오늘부터 며칠 남았는지(지난 날은 음수) */
    dday: function (ymd) { var a = new Date(); a.setHours(12, 0, 0, 0); var b = new Date(String(ymd).slice(0, 10) + 'T12:00:00'); return Math.round((b - a) / 864e5); }
  };
})();
