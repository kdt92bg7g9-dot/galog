/* DATASMITH — 설치 · 즐겨찾기 안내 배너 (v2.10.0)
   PC: 즐겨찾기 추가 안내(Ctrl+D / ⌘+D) · Android: 네이티브 「홈 화면에 추가」 · iPhone: 공유 안내
   숨기기 선택은 이 기기 브라우저 로컬 저장소에만 저장되며 서버로 전송되지 않습니다. */
(function () {
  'use strict';
  if (window.__DS_A2HS__) return; window.__DS_A2HS__ = true;   /* 같은 안내창이 두 번 겹쳐 뜨지 않게 */
  var KEY = 'ds-a2hs';
  try { if (localStorage.getItem(KEY) === 'hide') return; } catch (e) { return; }
  try { if (window.top !== window.self) return; } catch (e) { return; }
  var standalone = false;
  try { standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch (e) {}
  if (standalone) return;

  var ua = navigator.userAgent || '';
  var isIOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var isAndroid = /Android/.test(ua);
  var isMac = /Macintosh|Mac OS X/.test(ua) && !isIOS;
  var isMobile = isIOS || isAndroid || (window.matchMedia('(pointer: coarse)').matches && window.innerWidth < 900);

  var state = { deferred: null };

  function hideForever() {
    try { localStorage.setItem(KEY, 'hide'); } catch (e) {}
    close();
  }
  function close() {
    /* 겹쳐 있거나 남아 있는 안내창까지 모두 즉시 제거 (눌렀는데 새로고침해야 사라지는 현상 방지) */
    try { var all = document.querySelectorAll('.lvi-wrap'); for (var i = 0; i < all.length; i++) { all[i].style.display = 'none'; if (all[i].parentNode) all[i].parentNode.removeChild(all[i]); } } catch (e) {}
    if (state.wrap && state.wrap.parentNode) state.wrap.parentNode.removeChild(state.wrap);
    state.wrap = null;
  }
  function mount(cardHTML, btn) {
    var st = document.createElement('style');
    st.textContent =
      '.lvi-wrap{position:fixed;left:0;right:0;bottom:0;z-index:2147483000;display:flex;justify-content:center;' +
      'padding:0 16px calc(76px + env(safe-area-inset-bottom));pointer-events:none;' +
      'font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic","Segoe UI",Roboto,sans-serif}' +
      '.lvi-card{pointer-events:auto;width:100%;max-width:420px;background:#FFFFFF;color:#101917;border:1px solid #DEE3DC;' +
      'border-radius:14px;box-shadow:0 8px 40px -12px rgba(16,25,23,.35);padding:16px 18px;box-sizing:border-box;' +
      'opacity:0;transform:translateY(12px);transition:opacity .25s ease,transform .25s ease}' +
      '.lvi-t{font-size:14px;font-weight:700;line-height:1.5;margin:0}' +
      '.lvi-d{font-size:12.5px;color:#3B4744;line-height:1.65;margin:6px 0 0;word-break:keep-all}' +
      '.lvi-row{display:flex;gap:8px;margin-top:12px}' +
      '.lvi-btn{flex:1;height:42px;min-width:0;white-space:nowrap;display:inline-flex;align-items:center;justify-content:center;padding:0 10px;margin:0;width:auto;letter-spacing:0;text-transform:none;border-radius:9px;border:1px solid #DEE3DC;background:#FFFFFF;color:#101917;' +
      'font-size:13px;font-weight:600;cursor:pointer;font-family:inherit}' +
      '.lvi-btn:hover{border-color:#C7D0C8}' +
      '.lvi-btn.pri{background:#0F4A3F;border-color:#0F4A3F;color:#FFFFFF}' +
      '.lvi-btn.pri:hover{background:#17604F}' +
      '@media (min-width:900px){.lvi-wrap{justify-content:flex-end;padding:0 24px 24px 16px}.lvi-card{max-width:360px}}';
    document.head.appendChild(st);
    var wrap = document.createElement('div');
    wrap.className = 'lvi-wrap';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-label', '설치 · 즐겨찾기 안내');
    wrap.innerHTML = '<div class="lvi-card">' + cardHTML + '<div class="lvi-row">' + btn + '</div></div>';
    (document.documentElement).appendChild(wrap);
    state.wrap = wrap;
    requestAnimationFrame(function () {
      var c = wrap.querySelector('.lvi-card');
      if (c) { c.style.opacity = '1'; c.style.transform = 'translateY(0)'; }
    });
    return wrap;
  }
  function askView() {
    var t = isMobile ? '홈 화면에 추가할까요?' : '즐겨찾기에 추가할까요?';
    var d = isMobile
      ? '홈 화면에 DATASMITH 아이콘을 추가하면 앱처럼 바로 열 수 있어요.'
      : '브라우저 즐겨찾기에 추가해 두면 언제든 바로 DATASMITH를 열 수 있어요.';
    var wrap = mount(
      '<p class="lvi-t">' + t + '</p><p class="lvi-d">' + d + '</p>',
      '<button type="button" class="lvi-btn pri" data-act="add">추가하기</button>' +
      '<button type="button" class="lvi-btn" data-act="hide">숨기기</button>'
    );
    wrap.addEventListener('click', function (ev) {
      var b = ev.target.closest ? ev.target.closest('button') : null;
      if (!b) return;
      if (b.getAttribute('data-act') === 'hide') { hideForever(); return; }
      if (isAndroid && state.deferred) {
        var p = state.deferred;
        state.deferred = null;
        p.prompt();
        p.userChoice.then(function (r) {
          if (r && r.outcome === 'accepted') hideForever(); else close();
        }).catch(function () { close(); });
      } else {
        guideView();
      }
    });
  }
  function guideView() {
    var g = isAndroid
      ? '브라우저 오른쪽 위 메뉴(점 세 개)에서 「홈 화면에 추가」를 누르면 홈 화면에 아이콘이 생겨요.'
      : (isIOS
        ? '브라우저의 공유 버튼(모서리가 둥근 사각형에 위쪽 화살표)을 누르고 아래로 내려서 「홈 화면에 추가」를 눌러 주세요.'
        : '브라우저에서 ' + (isMac ? '⌘(Cmd)+D' : 'Ctrl+D') + ' 를 누르면 지금 화면이 즐겨찾기에 추가돼요.');
    var wrap = mount(
      '<p class="lvi-t">' + (isMobile ? '홈 화면에 추가하는 방법' : '즐겨찾기에 추가하는 방법') + '</p>' + (isMobile ? '<img src="/guide-' + (isAndroid ? 'android' : 'ios') + '.gif" alt="홈 화면에 추가하는 순서 안내" width="320" height="460" style="display:block;width:100%;max-width:260px;height:auto;margin:6px auto;border-radius:12px">' : '') + '<p class="lvi-d">' + g + '</p>',
      '<button type="button" class="lvi-btn pri" data-act="ok">확인</button>'
    );
    wrap.addEventListener('click', function (ev) {
      var b = ev.target.closest ? ev.target.closest('button') : null;
      if (b) hideForever();
    });
  }
  function show() {
    if (state.wrap) return;
    var again = false;
    try { again = localStorage.getItem(KEY) === 'hide'; } catch (e) {}
    if (again) return;
    askView();
  }
  function boot() {
    if ('serviceWorker' in navigator && location.protocol === 'https:') {
      navigator.serviceWorker.register('/sw.js').catch(function () {});
    }
    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      state.deferred = e;
    });
    window.addEventListener('appinstalled', function () { hideForever(); });
    setTimeout(show, 1800);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
