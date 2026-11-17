/* (한국어판) DATASMITH 에서 만든 계정으로 Everwalk Care에 처음 들어올 때 한 번 묻습니다(2026-11-17 대표 지시).
   두 곳은 같은 계정의 같은 기록을 씁니다. 「불러오기」 뒤로는 묻지 않고, 들어올 때 「실시간으로 이어져 있습니다」라고 짧게 알려 줍니다. 「나중에」는 처음 화면으로 돌아갑니다. */
window.EW_LINK = function (user, md, go) {
  if (!user || (md && md.app === 'everwalk')) { go(); return; }
  var KEY = 'ew.dslink.' + user.id, done = false; try { done = localStorage.getItem(KEY) === '1'; } catch (e) { }
  function note() { var t = document.createElement('div'); t.setAttribute('role', 'status'); t.style.cssText = 'position:fixed;left:50%;bottom:calc(84px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:2147482000;max-width:min(420px,92vw);background:rgba(35,42,77,.92);color:#fff;border-radius:999px;padding:10px 16px;font-size:13px;line-height:1.4;text-align:center'; t.textContent = 'DATASMITH Pet 과 실시간으로 이어져 있습니다'; document.body.appendChild(t); setTimeout(function () { t.remove(); }, 4200); }
  if (done) { go(); try { if (!sessionStorage.getItem(KEY)) { sessionStorage.setItem(KEY, '1'); setTimeout(note, 2500); } } catch (e) { } return; }
  var d = document.createElement('div'); d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true');
  d.style.cssText = 'position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;padding:24px 16px;background:linear-gradient(#3c54a8,#6c7ecf 42%,#b7a9dc 68%,#eec4d2 84%,#fde6c4);font-family:inherit';
  var B = 'display:block;width:100%;min-height:48px;border:0;border-radius:999px;background:#3c54a8;color:#fff;font:inherit;font-size:15px;font-weight:700;cursor:pointer';
  d.innerHTML = '<div style="width:min(420px,100%);background:rgba(255,255,255,.96);border-radius:22px;padding:26px 22px 20px;text-align:center;color:#232a4d;box-shadow:0 18px 48px rgba(35,42,77,.28)">' +
    '<h1 style="font-size:19px;margin:0 0 8px;line-height:1.35">DATASMITH 정보를 불러오시겠습니까?</h1>' +
    '<p style="font-size:14px;line-height:1.65;margin:0 0 18px;color:#4e577f">DATASMITH Pet 에서 쓰던 아이 정보와 기록을 Everwalk Care에서도 이어서 쓸 수 있습니다. 처음 한 번만 묻습니다.</p>' +
    '<button type="button" id="ewlk-yes" style="' + B + '">불러오기</button>' +
    '<button type="button" id="ewlk-no" style="display:block;width:100%;min-height:44px;border:0;background:none;color:#4e577f;font:inherit;font-size:14px;margin-top:6px;cursor:pointer">나중에 · 처음 화면으로</button></div>';
  document.body.appendChild(d);
  document.getElementById('ewlk-yes').onclick = function () {
    try { localStorage.setItem(KEY, '1'); sessionStorage.setItem(KEY, '1'); } catch (e) { }
    d.querySelector('div').innerHTML = '<h1 style="font-size:19px;margin:0 0 8px;line-height:1.35">불러왔습니다</h1><p style="font-size:14px;line-height:1.65;margin:0 0 18px;color:#4e577f">지금부터 DATASMITH Pet 과 Everwalk Care은 실시간으로 이어져 있습니다. 어느 쪽에서 적어도 같은 기록으로 남습니다.</p><button type="button" id="ewlk-ok" style="' + B + '">확인</button>';
    document.getElementById('ewlk-ok').onclick = function () { d.remove(); go(); };
  };
  document.getElementById('ewlk-no').onclick = function () { location.replace('/'); };
};
