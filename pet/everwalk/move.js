/* Everwalk 는 everwalk.app 으로 옮겼습니다 (2026-11-16 대표 결정: 한국어판을 내리고 everwalk.app 하나로).
   · datasmith.co.kr 의 옛 주소로 들어오면 안내를 보여 주고, 이 기기에만 있던 기록(아이·모습·별조각·온기)을 주소 뒤(#move=)에 실어 everwalk.app 으로 넘깁니다.
     주소의 # 뒤는 서버로 전송되지 않습니다. 이 기기의 기록은 지우지 않고 그대로 둡니다.
   · everwalk.app 에서는 넘어온 기록을 받습니다. 이미 기록이 있으면 덮어쓰지 않고 따로(-moved) 보관합니다.
   · 계정에 저장한 기록은 서버에 그대로 있어 everwalk.app 에서 로그인하면 보입니다. */
(function () {
  var KEYS = ['everwalk-profile-v1', 'everwalk-wallet-v1', 'everwalk-warm-v1', 'everwalk-howto-v1'];
  function enc(s) { return btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function dec(s) { return decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/')))); }
  var old = /(^|\.)datasmith\.co\.kr$/.test(location.hostname);
  if (!old) {
    try {
      var m = /[#&]move=([A-Za-z0-9_-]+)/.exec(location.hash);
      if (m) {
        var o = JSON.parse(dec(m[1]));
        KEYS.forEach(function (k) { if (typeof o[k] !== 'string' || o[k].length > 400000) return; JSON.parse(o[k].charAt(0) === '{' || o[k].charAt(0) === '[' ? o[k] : '"x"'); if (localStorage.getItem(k) == null) localStorage.setItem(k, o[k]); else if (localStorage.getItem(k) !== o[k]) localStorage.setItem(k + '-moved', o[k]); });
        history.replaceState(null, '', location.pathname + location.search);
      }
    } catch (e) { }
    return;
  }
  if (/[?&]rec=1(&|$)/.test(location.search)) return;
  window.__EW_MOVED = 1;
  var data = {}, any = false, noPhoto = false;
  try { KEYS.forEach(function (k) { var v = localStorage.getItem(k); if (v != null) { data[k] = v; any = true; } }); } catch (e) { }
  function pack() { return enc(JSON.stringify(data)); }
  var p = any ? pack() : '';
  if (p.length > 90000) {   /* 주소가 너무 길면 사진만 빼고 넘깁니다 */
    try { var pr = JSON.parse(data['everwalk-profile-v1']); (function strip(x) { if (!x || typeof x !== 'object') return; if (Array.isArray(x)) return x.forEach(strip); for (var k in x) { if (k === 'photo' || k === 'photos') { delete x[k]; noPhoto = true; } else strip(x[k]); } if (x.hasPhoto) x.hasPhoto = false; })(pr); data['everwalk-profile-v1'] = JSON.stringify(pr); p = pack(); } catch (e) { }
    if (p.length > 90000) { p = ''; any = false; }
  }
  var url = 'https://everwalk.app/' + (p ? '#move=' + p : '');
  function show() {
    var d = document.createElement('div');
    d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', 'Everwalk 주소 안내');
    d.style.cssText = 'position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;padding:24px;background:linear-gradient(#3c54a8,#6c7ecf 42%,#b7a9dc 68%,#eec4d2 84%,#fde6c4);font-family:"Pretendard Variable",Pretendard,system-ui,-apple-system,sans-serif;color:#fff;text-align:center;word-break:keep-all';
    var h = '<div style="width:min(380px,100%);display:flex;flex-direction:column;align-items:center;gap:14px">'
      + '<img src="/pet/everwalk/icons/icon-192.png" alt="" style="width:84px;height:84px;border-radius:22px;box-shadow:0 10px 28px rgba(30,36,90,.35)">'
      + '<b style="font-size:20px;font-weight:300;letter-spacing:.3em;margin-right:-.3em">EVERWALK</b>'
      + '<h1 style="font-size:20px;font-weight:600;margin:6px 0 0;line-height:1.5">' + 'Everwalk가 새 주소로 옮겼습니다' + '</h1>'
      + '<p style="margin:0;font-size:14.5px;line-height:1.8">' + '이제 everwalk.app 에서 만날 수 있습니다. 화면은 영어로 보입니다.' + '</p>'
      + '<p style="margin:0;font-size:13.5px;line-height:1.8;opacity:.95">' + (any ? '이 기기에 있던 아이와 별조각은 함께 옮겨 드립니다.' : '') + ' ' + '계정에 저장한 기록은 everwalk.app 에서 로그인하면 그대로 볼 수 있습니다.' + (noPhoto ? ' ' + '사진은 용량이 커서 옮기지 못했습니다. everwalk.app 에서 다시 넣어 주시길 바랍니다.' : '') + '</p>'
      + '<a id="ewMoveGo" href="' + url + '" style="display:block;width:100%;min-height:52px;line-height:52px;border-radius:999px;background:#fff;color:#3c54a8;font-weight:700;font-size:15.5px;text-decoration:none;margin-top:8px">' + 'everwalk.app 으로 가기' + '</a></div>';
    d.innerHTML = h; document.body.appendChild(d);
    try { document.getElementById('ewMoveGo').focus(); } catch (e) { }
  }
  if (document.body) show(); else document.addEventListener('DOMContentLoaded', show);
})();
