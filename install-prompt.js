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
  if (/KAKAOTALK|Instagram|FBAN|FBAV|FB_IAB|\bLine\/|NAVER\(inapp|DaumApps|BAND\//i.test(ua)) return;   /* 앱 안 브라우저에서는 즐겨찾기 안내 대신 「기본 브라우저로 열기」(datasmith-inapp.js)를 보여 줍니다 */
  var isIOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var isAndroid = /Android/.test(ua);
  var isMac = /Macintosh|Mac OS X/.test(ua) && !isIOS;
  var isMobile = isIOS || isAndroid || (window.matchMedia('(pointer: coarse)').matches && window.innerWidth < 900);

  var state = { deferred: null };
  /* v3.13.2 시안: 서비스 화면에서는 그 서비스의 이름·아이콘으로, 계정당 한 번만(이 기기 기준) 안내합니다. */
  var BK = document.documentElement.getAttribute('data-ds-brand') || '';
  var m = /^\/(asset|pet|cv|workout|envelope|business)\//.exec(location.pathname), SK = m ? m[1] : '';
  var SV = (window.DS_SERVICES || []).filter(function (x) { return x.key === SK; })[0];
  var NAME = SV ? (({ asset: '내 자산', pet: '반려동물', cv: '이력서', workout: '운동', envelope: '경조사', business: '매출·손익' })[SK] || SV.name) : 'DATASMITH', UID = '';
  function seen() { try { return !!(UID && localStorage.getItem('ds-a2hs:' + UID)); } catch (e) { return true; } }
  function markSeen() { try { if (UID) localStorage.setItem('ds-a2hs:' + UID, '1'); } catch (e) {} }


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
      '.lvi-card{pointer-events:auto;width:100%;max-width:400px;background:#22222B;color:#F4F3EF;border:1px solid rgba(244,243,239,.14);' +
      'border-radius:20px;box-shadow:0 20px 44px -18px rgba(0,0,0,.75);padding:16px 16px 14px;box-sizing:border-box;' +
      'opacity:0;transform:translateY(12px);transition:opacity .25s ease,transform .25s ease}' +
      '.lvi-h{display:flex;align-items:center;gap:12px}.lvi-h i{flex:none;line-height:0}' +
      '.lvi-t{font-size:14px;font-weight:700;line-height:1.45;margin:0}' +
      '.lvi-d{font-size:12.5px;color:rgba(244,243,239,.7);line-height:1.6;margin:2px 0 0;word-break:keep-all}' +
      '.lvi-row{display:flex;align-items:center;justify-content:flex-end;gap:4px;margin-top:12px}' +
      '.lvi-btn{height:40px;white-space:nowrap;display:inline-flex;align-items:center;justify-content:center;padding:0 14px;margin:0;width:auto;letter-spacing:0;text-transform:none;border-radius:999px;border:0;background:none;color:rgba(244,243,239,.62);' +
      'font-size:13px;font-weight:600;cursor:pointer;font-family:inherit}' +
      '.lvi-btn:hover{color:#F4F3EF}' +
      '.lvi-btn.pri{padding:0 20px;background:#F4F3EF;color:#111}' +
      '.lvi-btn.pri:hover{background:#fff;color:#111}' +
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
    var t = isMobile ? '홈 화면에 ' + NAME + ' 추가' : NAME + ' 즐겨찾기 추가';
    var d = isMobile ? '앱처럼 한 번에 열 수 있습니다.' : '다음부터 한 번에 열 수 있습니다.';
    var mk = (SK && window.DS_LOGO && window.DS_LOGO.mark) ? window.DS_LOGO.mark(SK, 40) : '';
    var wrap = mount(
      '<div class="lvi-h">' + (mk ? '<i>' + mk + '</i>' : '') + '<div><p class="lvi-t">' + t + '</p><p class="lvi-d">' + d + '</p></div></div>',
      '<button type="button" class="lvi-btn" data-act="hide">닫기</button>' +
      '<button type="button" class="lvi-btn pri" data-act="add">추가 방법 보기</button>'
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
      ? '브라우저 오른쪽 위 메뉴에서 「홈 화면에 추가」를 누르면 ' + NAME + ' 아이콘이 생깁니다.'
      : (isIOS
        ? '공유 버튼을 누른 뒤 「홈 화면에 추가」를 선택하면 ' + NAME + ' 아이콘이 생깁니다.'
        : '브라우저에서 ' + (isMac ? '⌘(Cmd)+D' : 'Ctrl+D') + ' 를 누르면 지금 화면이 즐겨찾기에 추가됩니다.');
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
    if (SK) { if (!UID || seen()) return; markSeen(); }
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
    if (SK) { window.__dsA2hs = function (uid) { if (UID || !uid) return; UID = uid; setTimeout(show, 1800); }; if (window.__dsA2hsUid) window.__dsA2hs(window.__dsA2hsUid); }
    else setTimeout(show, 1800);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
