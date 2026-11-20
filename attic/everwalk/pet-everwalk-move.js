/* Everwalk 계정으로 가록 Pet 에 처음 들어올 때 한 번 묻습니다(2026-11-17 대표 지시 — 국내용으로 바꾸며 예전의 「Everwalk 로 보내기」를 대신함).
   - Everwalk 돌봄 기록과 가록 돌봄은 같은 계정의 같은 기록을 씁니다. 처음 한 번 「불러오기」를 누르면 그 뒤로는 묻지 않고, 들어올 때 「실시간으로 이어져 있습니다」라고 짧게 알려 줍니다.
   - 「나중에」를 누르면 Everwalk 돌봄 기록으로 돌아갑니다(이 화면에서는 기록을 열지 않음).
   everwalk.app/care 를 만들 때는 이 파일을 넣지 않습니다(everwalk 저장소 tools/care_build.py DROP) — 그쪽은 tools/care/boot.js 가 같은 일을 합니다. */
(function () {
  return;   /* Everwalk Care 를 내렸습니다(2026-11-20 대표 지시) — 돌아갈 곳이 없으니 묻지 않고 가록 돌봄을 바로 씁니다. 기록은 원래 같은 계정 기록이라 그대로 이어집니다. 다시 열 때 이 줄만 지움 */
  try {
    if (window.EW_CARE || !/(^|\.)datasmith\.co\.kr$/.test(location.hostname)) return;
    var s = JSON.parse(localStorage.getItem('sb-rnyfvhttbqkuaixotloc-auth-token') || 'null'), u = s && s.user, md = u && u.user_metadata;
    if (!md || md.app !== 'everwalk') return;
    var KEY = 'pet.ewlink.' + u.id, TO = 'https://everwalk.app/care/';
    function note() {
      var t = document.createElement('div'); t.setAttribute('role', 'status');
      t.style.cssText = 'position:fixed;left:50%;bottom:calc(84px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:2147482000;max-width:min(420px,92vw);background:rgba(38,48,58,.92);color:#fff;border-radius:999px;padding:10px 16px;font-size:13px;line-height:1.4;text-align:center';
      t.textContent = 'Everwalk 돌봄 기록과 실시간으로 이어져 있습니다'; document.body.appendChild(t); setTimeout(function () { t.remove(); }, 4200);
    }
    function ask() {
      try { document.documentElement.classList.remove('ds-boot'); } catch (e) { }
      var d = document.createElement('div'); d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true');
      d.style.cssText = 'position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;padding:24px 16px;background:rgba(38,48,58,.5);font-family:inherit';
      d.innerHTML = '<div style="width:min(420px,100%);background:#fff;border-radius:22px;padding:26px 22px 20px;text-align:center;color:#26303a;box-shadow:0 18px 48px rgba(35,42,77,.28)">' +
        '<h1 style="font-size:19px;margin:0 0 8px;line-height:1.35">Everwalk 정보를 불러오시겠습니까?</h1>' +
        '<p style="font-size:14px;line-height:1.65;margin:0 0 18px;color:#4a5568">Everwalk 돌봄 기록에서 쓰던 아이 정보와 기록을 가록 돌봄에서도 이어서 쓸 수 있습니다. 처음 한 번만 묻습니다.</p>' +
        '<button type="button" id="ewlk-yes" style="display:block;width:100%;min-height:48px;border:0;border-radius:999px;background:#B9553F;color:#fff;font:inherit;font-size:15px;font-weight:700;cursor:pointer">불러오기</button>' +
        '<button type="button" id="ewlk-no" style="display:block;width:100%;min-height:44px;border:0;background:none;color:#4a5568;font:inherit;font-size:14px;margin-top:6px;cursor:pointer">나중에 · Everwalk 로 돌아가기</button></div>';
      document.body.appendChild(d);
      document.getElementById('ewlk-yes').onclick = function () {
        try { localStorage.setItem(KEY, '1'); } catch (e) { }
        d.querySelector('div').innerHTML = '<h1 style="font-size:19px;margin:0 0 8px;line-height:1.35">불러왔습니다</h1><p style="font-size:14px;line-height:1.65;margin:0 0 18px;color:#4a5568">지금부터 Everwalk 돌봄 기록과 가록 돌봄은 실시간으로 이어져 있습니다. 어느 쪽에서 적어도 같은 기록으로 남습니다.</p><button type="button" id="ewlk-ok" style="display:block;width:100%;min-height:48px;border:0;border-radius:999px;background:#B9553F;color:#fff;font:inherit;font-size:15px;font-weight:700;cursor:pointer">확인</button>';
        document.getElementById('ewlk-ok').onclick = function () { d.remove(); };
      };
      document.getElementById('ewlk-no').onclick = function () { location.replace(TO); };
    }
    var done = false; try { done = localStorage.getItem(KEY) === '1'; } catch (e) { }
    var run = done ? function () { try { if (!sessionStorage.getItem(KEY)) { sessionStorage.setItem(KEY, '1'); setTimeout(note, 1800); } } catch (e) { } } : ask;
    if (document.body) run(); else document.addEventListener('DOMContentLoaded', run);
  } catch (e) { }
})();
