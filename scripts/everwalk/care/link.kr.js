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

/* (한국어판) 위쪽 줄의 「DATASMITH에서 함께 보기」(2026-11-18 대표 지시): Everwalk Care 는 그대로 두고, DATASMITH 로 가는 길 하나를 둡니다(이 한 방향만).
   누르면 바로 넘기지 않고, 왜 넘어가는지(가계부 · 캘린더와 이어짐)와 한 번 더 로그인해야 한다는 점을 먼저 알려 줍니다. 기록은 같은 계정의 같은 기록이라 옮기지 않습니다. */
(function () {
  var a = document.getElementById('ew-ds'); if (!a) return;
  a.innerHTML = 'DATASMITH<span class="l">에서 함께 보기</span>'; a.setAttribute('aria-label', 'DATASMITH에서 함께 보기');
  a.onclick = function (ev) {
    ev.preventDefault(); if (document.getElementById('ew-ds-dlg')) return;
    var d = document.createElement('div'); d.id = 'ew-ds-dlg'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-labelledby', 'ew-ds-h');
    d.style.cssText = 'position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;padding:24px 16px;background:rgba(35,42,77,.5);font-family:inherit';
    d.innerHTML = '<div style="width:min(420px,100%);background:rgba(255,255,255,.97);border-radius:22px;padding:26px 22px 18px;text-align:center;color:#232a4d;box-shadow:0 18px 48px rgba(35,42,77,.28)">' +
      '<div style="font-size:12px;font-weight:700;letter-spacing:.06em;color:#3c54a8;margin:0 0 8px">Everwalk Care · DATASMITH</div>' +
      '<h1 id="ew-ds-h" style="font-size:19px;margin:0 0 10px;line-height:1.4">아이의 기록이<br>하루의 기록과 이어집니다</h1>' +
      '<p style="font-size:14px;line-height:1.7;margin:0 0 12px;color:#4e577f">DATASMITH에서는 병원비와 사료비를 가계부로 잇고, 접종 일정을 캘린더에서 함께 볼 수 있습니다. 가계부 · 운동 · 경조사 같은 다른 기록도 한 계정에 모입니다.</p>' +
      '<p style="font-size:12.5px;line-height:1.65;margin:0 0 18px;color:#6a7299">여기서 남긴 기록은 그대로 이어집니다. 같은 계정으로 한 번 더 로그인하시면 됩니다. 반려동물 밖의 서비스는 DATASMITH 플랜과 이용약관을 따릅니다.</p>' +
      '<a id="ew-ds-go" href="https://datasmith.co.kr/pet/" style="display:grid;place-items:center;width:100%;min-height:48px;border-radius:999px;background:#3c54a8;color:#fff;font-size:15px;font-weight:700;text-decoration:none">DATASMITH에서 함께 보기</a>' +
      '<button type="button" id="ew-ds-x" style="display:block;width:100%;min-height:44px;border:0;background:none;color:#4e577f;font:inherit;font-size:14px;margin-top:6px;cursor:pointer">닫기</button></div>';
    document.body.appendChild(d);
    function close() { d.remove(); try { a.focus(); } catch (e) { } }
    document.getElementById('ew-ds-x').onclick = close;
    d.onclick = function (e) { if (e.target === d) close(); };
    d.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    try { document.getElementById('ew-ds-go').focus(); } catch (e) { }
  };
})();
