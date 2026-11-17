/* Everwalk 에서 만든 계정이 DATASMITH Pet 주소로 들어오면 Everwalk 돌봄 기록으로 보냅니다(2026-11-17 대표 지시).
   Everwalk 는 DATASMITH 와 별개 서비스로 보며, 그 이용자는 영어권이라 안내도 영어로만 보여 줍니다(DATASMITH 이름을 쓰지 않음).
   everwalk.app/care 를 만들 때는 이 파일을 넣지 않습니다(everwalk 저장소 tools/care_build.py DROP). */
(function () {
  try {
    if (window.EW_CARE || !/(^|\.)datasmith\.co\.kr$/.test(location.hostname)) return;
    var s = JSON.parse(localStorage.getItem('sb-rnyfvhttbqkuaixotloc-auth-token') || 'null'), md = s && s.user && s.user.user_metadata;
    if (!md || md.app !== 'everwalk') return;
    var TO = 'https://everwalk.app/care/';
    function show() {
      try { document.documentElement.classList.remove('ds-boot'); } catch (e) { }
      var d = document.createElement('div');
      d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true');
      d.style.cssText = 'position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;padding:24px 16px;background:linear-gradient(#3c54a8,#6c7ecf 42%,#b7a9dc 68%,#eec4d2 84%,#fde6c4);font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';
      d.innerHTML = '<div style="width:min(420px,100%);background:rgba(255,255,255,.95);border-radius:22px;padding:28px 22px;text-align:center;color:#26303a;box-shadow:0 18px 48px rgba(35,42,77,.28)">' +
        '<div style="font-size:12px;font-weight:700;letter-spacing:.08em;color:#4a60b4">EVERWALK</div>' +
        '<h1 style="font-size:20px;margin:10px 0 8px;line-height:1.3">This is an Everwalk account</h1>' +
        '<p style="font-size:14px;line-height:1.6;margin:0 0 18px;color:#4a5568">Your care records are on Everwalk. We are taking you there now.</p>' +
        '<a href="' + TO + '" style="display:flex;align-items:center;justify-content:center;min-height:48px;border-radius:999px;background:#3c54a8;color:#fff;font-size:15px;font-weight:700;text-decoration:none">Go to Everwalk</a></div>';
      document.body.appendChild(d);
      setTimeout(function () { location.replace(TO); }, 3500);
    }
    window.__EW_ACCOUNT = 1;
    if (document.body) show(); else document.addEventListener('DOMContentLoaded', show);
  } catch (e) { }
})();
