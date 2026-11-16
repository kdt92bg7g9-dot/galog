/**/
(function () {
  'use strict';
  if (window.__DS_A2HS__) return; window.__DS_A2HS__ = true;   /**/
  var KEY = 'ds-a2hs';
  try { localStorage.getItem(KEY); } catch (e) { return; }
  try { if (window.top !== window.self) return; } catch (e) { return; }
  /**/
  if (/^\/(login|welcome|signup|reset|dormant)/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, ''))) return;
  var standalone = false;
  try { standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch (e) {}
  if (standalone) return;

  var ua = navigator.userAgent || '';
  if (/KAKAOTALK|Instagram|FBAN|FBAV|FB_IAB|\bLine\/|NAVER\(inapp|DaumApps|BAND\//i.test(ua)) return;   /**/
  var isIOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var isAndroid = /Android/.test(ua);
  var isMac = /Macintosh|Mac OS X/.test(ua) && !isIOS;
  var isMobile = isIOS || isAndroid || (window.matchMedia('(pointer: coarse)').matches && window.innerWidth < 900);

  var state = { deferred: null };
  /**/
  var BK = document.documentElement.getAttribute('data-ds-brand') || '';
  var m = /^\/(asset|pet|cv|workout|envelope|business)\//.exec(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '')), SK = m ? m[1] : '';
  var SV = (window.DS_SERVICES || []).filter(function (x) { return x.key === SK; })[0];
  var NAME = SV ? (({ asset: 'Budget', pet: 'Pets', cv: 'Résumé', workout: 'Workouts', envelope: 'Life events', business: 'Sales & P&L' })[SK] || SV.name) : 'DATASMITH', UID = '';
  /**/
  var SCOPE = SK || 'home', K2 = 'ds-a2hs2:' + SCOPE, DAY = 864e5;
  function st2() { try { return JSON.parse(localStorage.getItem(K2) || '{}') || {}; } catch (e) { return {}; } }
  function put2(o) { try { localStorage.setItem(K2, JSON.stringify(o)); } catch (e) {} }
  function due() { var o = st2(); if (o.off) return false; if ((o.n || 0) >= 6) return false; return !o.next || Date.now() >= o.next; }
  function snooze(days) { var o = st2(); o.n = (o.n || 0) + 1; o.next = Date.now() + days * DAY; put2(o); }
  function never() { var o = st2(); o.off = 1; put2(o); }


  function hideForever() { never(); close(); }
  function close() {
    /**/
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
    var t = isMobile ? '「' + NAME + '」을 홈 화면에 추가' : '「' + NAME + '」 즐겨찾기 추가';
    var d = SK ? (isMobile ? '아이콘을 누르면 ' + NAME + ' 화면이 바로 열립니다.' : '다음부터 ' + NAME + ' 화면을 한 번에 열 수 있습니다.') : (isMobile ? '앱처럼 한 번에 열 수 있습니다.' : '다음부터 한 번에 열 수 있습니다.');
    var mk = (SK && window.DS_LOGO && window.DS_LOGO.mark) ? window.DS_LOGO.mark(SK, 40) : '';
    var wrap = mount(
      '<div class="lvi-h">' + (mk ? '<i>' + mk + '</i>' : '') + '<div><p class="lvi-t">' + t + '</p><p class="lvi-d">' + d + '</p></div></div>',
      '<button type="button" class="lvi-btn" data-act="never">다시 보지 않기</button>' +
      '<button type="button" class="lvi-btn" data-act="hide">나중에</button>' +
      '<button type="button" class="lvi-btn pri" data-act="add">추가 방법 보기</button>'
    );
    wrap.addEventListener('click', function (ev) {
      var b = ev.target.closest ? ev.target.closest('button') : null;
      if (!b) return;
      if (b.getAttribute('data-act') === 'never') { hideForever(); return; }
      if (b.getAttribute('data-act') === 'hide') { close(); return; }   /**/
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
      if (b) { var o = st2(); o.next = Date.now() + 30 * DAY; put2(o); close(); }   /**/
    });
  }
  function show() {
    if (state.wrap) return;
    if (!due()) return;
    if (SK && !UID) return;
    if (window.DS_NUDGE && !window.DS_NUDGE.take('a2hs')) return;   /**/
    snooze(14);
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
    /**/
    window.DS_A2HS_OPEN = function () { if (state.wrap) return; try { askView(); } catch (e) {} };
    if (SK) { window.__dsA2hs = function (uid) { if (UID || !uid) return; UID = uid; setTimeout(show, 1800); }; if (window.__dsA2hsUid) window.__dsA2hs(window.__dsA2hsUid); }
    else setTimeout(show, 1800);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
