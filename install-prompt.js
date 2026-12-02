window.DS_NUDGE = window.DS_NUDGE || (function () { var who = null; return { take: function (n) { if (!who) who = n; return who === n; }, who: function () { return who; } }; })();   /* 한 번 들어올 때 안내는 하나 — global-nav.js 와 같은 것(그 파일이 없는 화면용) */
/* 가록 — 설치 · 즐겨찾기 안내 배너 (v2.10.0)
   PC: 즐겨찾기 추가 안내(Ctrl+D / ⌘+D) · Android: 네이티브 「홈 화면에 추가」 · iPhone: 공유 안내
   숨기기 선택은 이 기기 브라우저 로컬 저장소에만 저장되며 서버로 전송되지 않습니다. */
(function () {
  'use strict';
  if (window.__DS_A2HS__) return; window.__DS_A2HS__ = true;
  if (/GalogApp\//.test(navigator.userAgent || '')) return;   /* 앱스토어 · 플레이 앱 안에서는 「홈 화면 추가 · 즐겨찾기」 안내를 띄우지 않음(2026-11-23 대표 지적) */   /* 같은 안내창이 두 번 겹쳐 뜨지 않게 */
  var KEY = 'ds-a2hs';
  /* 횟수만 세는 신호(2026-11-17 대표 지시, SQL 1197): 안내가 보임 · 추가 누름 · 설치됨 · 홈 화면 아이콘으로 엶 · 즐겨찾기 단축키. 숨김 선택은 보내지 않음 */
  function cnt(n) { try { window.dispatchEvent(new CustomEvent('ds:evt', { detail: { name: n } })); } catch (e) {} }
  try { localStorage.getItem(KEY); } catch (e) { return; }
  try { if (window.top !== window.self) return; } catch (e) { return; }
  /* 로그인·첫 화면에서는 띄우지 않습니다 — 로그인 단추를 가려 그대로 나가는 일이 많았음(2026-11-13 이탈 구간) */
  if (/^\/(login|welcome|signup|reset|dormant)/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, ''))) return;
  var standalone = false;
  try { standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch (e) {}
  if (standalone) { try { if (!sessionStorage.getItem('ds-a2hs-open')) { sessionStorage.setItem('ds-a2hs-open', '1'); setTimeout(function () { cnt('a2hs_open'); }, 3500); } } catch (e) {} }

  var ua = navigator.userAgent || '';
  if (/KAKAOTALK|Instagram|FBAN|FBAV|FB_IAB|\bLine\/|NAVER\(inapp|DaumApps|BAND\//i.test(ua)) return;   /* 앱 안 브라우저에서는 즐겨찾기 안내 대신 「기본 브라우저로 열기」(datasmith-inapp.js)를 보여 줍니다 */
  var isIOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var isAndroid = /Android/.test(ua);
  var isMac = /Macintosh|Mac OS X/.test(ua) && !isIOS;
  var isMobile = isIOS || isAndroid || (window.matchMedia('(pointer: coarse)').matches && window.innerWidth < 900);

  var state = { deferred: null };
  /* v3.13.2 시안: 서비스 화면에서는 그 서비스의 이름·아이콘으로, 계정당 한 번만(이 기기 기준) 안내합니다. */
  var BK = document.documentElement.getAttribute('data-ds-brand') || '';
  var m = /^\/(asset|pet|cv|workout|envelope|business|semteo|ledger)\//.exec(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '')), SK = m ? m[1] : '';
  var SV = (window.DS_SERVICES || []).filter(function (x) { return x.key === SK; })[0];
  var NAME = SV ? (({ asset: '가계부', semteo: '가계부', ledger: '가계부', pet: '다이어리', cv: '이력서', workout: '스포츠', envelope: '경조사', business: '매출·손익' })[SK] || SV.name) : (SK === 'semteo' ? '가계부' : '가록'), UID = '';
  /* v3.14.79 (2026-11-12 대표 지시): 서비스마다 따로, 주기적으로 한 번씩 안내합니다.
     · 한 서비스만 쓰는 분도 그 서비스 링크를 홈 화면에 둘 수 있게, 서비스 화면에서는 그 서비스의 아이콘·주소로 안내합니다(서비스마다 manifest 가 따로 있어 그 서비스가 바로 열립니다).
     · 「나중에」: 14일 뒤 다시 · 「추가 방법 보기」를 본 뒤: 30일 뒤 다시 · 「다시 보지 않기」: 그 서비스에서는 더 묻지 않음 · 최대 6번까지.
     · 기록은 이 기기에만(ds-a2hs2:<서비스>) 저장합니다. 예전의 「닫기 = 영원히 숨김」(ds-a2hs=hide)은 더 쓰지 않습니다. */
  var SCOPE = SK || 'home', K2 = 'ds-a2hs2:' + SCOPE, DAY = 864e5;
  function st2() { try { return JSON.parse(localStorage.getItem(K2) || '{}') || {}; } catch (e) { return {}; } }
  function put2(o) { try { localStorage.setItem(K2, JSON.stringify(o)); } catch (e) {} }
  function due() { var o = st2(); if (o.off) return false; if ((o.n || 0) >= 6) return false; return !o.next || Date.now() >= o.next; }
  function snooze(days) { var o = st2(); o.n = (o.n || 0) + 1; o.next = Date.now() + days * DAY; put2(o); }
  function never() { var o = st2(); o.off = 1; put2(o); }


  function hideForever() { never(); close(); }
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
      '.lvi-card{pointer-events:auto;width:100%;max-width:400px;background:#fff;color:#1A1A1D;border:1px solid rgba(10,10,11,.12);' +
      'border-radius:20px;box-shadow:0 18px 40px -22px rgba(10,10,11,.35);padding:16px 16px 14px;box-sizing:border-box;' +
      'opacity:0;transform:translateY(12px);transition:opacity .25s ease,transform .25s ease}' +
      '.lvi-h{display:flex;align-items:center;gap:12px}.lvi-h i{flex:none;line-height:0}' +
      '.lvi-t{font-size:14px;font-weight:700;line-height:1.45;margin:0}' +
      '.lvi-d{font-size:12.5px;color:#6B6B6E;line-height:1.6;margin:2px 0 0;word-break:keep-all}' +
      '.lvi-row{display:flex;align-items:center;justify-content:flex-end;gap:4px;margin-top:12px}' +
      '.lvi-btn{height:40px;white-space:nowrap;display:inline-flex;align-items:center;justify-content:center;padding:0 14px;margin:0;width:auto;letter-spacing:0;text-transform:none;border-radius:999px;border:0;background:none;color:#6B6B6E;' +
      'font-size:13px;font-weight:600;cursor:pointer;font-family:inherit}' +
      '.lvi-btn:hover{color:#1A1A1D}' +
      '.lvi-btn.pri{padding:0 20px;background:#1A1A1D;color:#fff}' +
      '.lvi-btn.pri:hover{background:#000;color:#fff}' +
      '@media (min-width:900px){.lvi-wrap{justify-content:flex-end;padding:0 24px 24px 16px}.lvi-card{max-width:360px}}';
    document.head.appendChild(st);
    var wrap = document.createElement('div');
    wrap.className = 'lvi-wrap';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-label', '설치 · 즐겨찾기 안내');
    wrap.innerHTML = '<div class="lvi-card">' + cardHTML + '<div class="lvi-row">' + btn + '</div></div>';
    (document.documentElement).appendChild(wrap);
    state.wrap = wrap;
    /* 떠 있는 동안 입력 창 · 시트가 열리면 잠시 숨겼다가 닫히면 다시 보입니다(「저장」 단추를 가리지 않게, 2026-11-20 QA) */
    var hideIv = setInterval(function () {
      if (!wrap.isConnected) { clearInterval(hideIv); return; }
      wrap.style.display = uiOpen() ? 'none' : '';
    }, 400);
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
      if (b.getAttribute('data-act') === 'hide') { close(); return; }
      cnt('a2hs_add');   /* 나중에: 보여 줄 때 이미 14일 뒤로 잡아 두었습니다 */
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
      if (b) { var o = st2(); o.next = Date.now() + 30 * DAY; put2(o); close(); }   /* 방법을 본 뒤에는 30일 뒤에 한 번 더 */
    });
  }
  /* 다시 추가 안내(2026-11-19 대표 지시 「이미 즐겨찾기나 홈 화면에 추가한 사람들한테 새롭게 바뀌어서 다시 추가하겠냐」):
     예전 이름(DATASMITH) · 로고로 홈 화면 아이콘이나 즐겨찾기를 만들었을 분께 한 번만 묻습니다 — 홈 화면 아이콘으로 열었거나, 이 기기에서 추가 안내를 본 적이 있는 경우.
     주소(도메인)가 바뀌면 그 주소에서 한 번 더 묻습니다(기억 키에 주소를 넣음). 기록은 이 기기에만 저장합니다. */
  var REK = 'ds-a2hs-re:' + location.hostname;
  function seenBefore() {
    try { if (localStorage.getItem('ds-a2hs')) return true; for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && k.indexOf('ds-a2hs2:') === 0) { var o = JSON.parse(localStorage.getItem(k) || '{}') || {}; if ((o.n || 0) > 0 || o.off) return true; } } } catch (e) {}
    return false;
  }
  function reDue() { try { return !localStorage.getItem(REK) && (standalone || seenBefore()); } catch (e) { return false; } }
  function reView() {
    try { localStorage.setItem(REK, String(Date.now())); } catch (e) {}
    var t = standalone ? '홈 화면 아이콘을 새로 추가하시겠습니까?' : (isMobile ? '홈 화면 아이콘을 새로 추가하시겠습니까?' : '즐겨찾기를 새로 추가하시겠습니까?');
    var d = '서비스 이름이 가록으로 바뀌고 로고도 새로 바뀌었습니다. ' + (isMobile || standalone ? '예전 아이콘을 지우고 새로 추가하면 새 이름과 로고로 보입니다.' : '예전 즐겨찾기를 지우고 새로 추가하면 새 이름으로 보입니다.');
    var wrap = mount('<div class="lvi-h"><i><img src="/brand/mark.svg" width="40" height="40" alt=""></i><div><p class="lvi-t">' + t + '</p><p class="lvi-d">' + d + '</p></div></div>',
      '<button type="button" class="lvi-btn" data-act="hide">괜찮습니다</button><button type="button" class="lvi-btn pri" data-act="add">다시 추가하는 방법 보기</button>');
    wrap.addEventListener('click', function (ev) {
      var b = ev.target.closest ? ev.target.closest('button') : null; if (!b) return;
      if (b.getAttribute('data-act') === 'hide') { close(); return; }
      cnt('a2hs_readd');
      if (isAndroid && state.deferred) { var p = state.deferred; state.deferred = null; p.prompt(); p.userChoice.then(close, close); } else guideView();
    });
    cnt('a2hs_reshow');
  }
  var waitN = 0;
  /* 입력 창 · 시트 · 모달이 열려 있으면 그 위를 덮지 않게(2026-11-20 QA — 가계부 입력 창의 「저장」 단추를 가렸음) */
  function uiOpen() {
    var L = document.querySelectorAll('#sheetWrap,.sheet-wrap,#sheet,#modal,.modal,[aria-modal="true"]');
    for (var i = 0; i < L.length; i++) {
      var e = L[i]; if (e.closest && e.closest('.lvi-wrap')) continue;
      var r = e.getBoundingClientRect(), c = getComputedStyle(e);
      if (r.width > 0 && r.height > 0 && c.display !== 'none' && c.visibility !== 'hidden' && +c.opacity > 0.05) return true;
    }
    return false;
  }
  function show() {
    if (state.wrap) return;
    if (/^\/(?:(?:kr|en)\/)?admin-/.test(location.pathname)) return;   /* 관리자 화면에서는 띄우지 않습니다(2026-11-20 QA) */
    /* 「처음 쓰는 법」 안내나 처음 시작 화면이 떠 있으면 겹치지 않게 닫힐 때까지 기다립니다(2026-11-20 QA) */
    if ((window.__dsGuideBusy || document.querySelector('#ds-gd,#ds-gdm,#onb.on') || uiOpen()) && waitN++ < 60) { setTimeout(show, 3000); return; }
    if (SK && !UID) return;
    if (reDue()) { if (window.DS_NUDGE && !window.DS_NUDGE.take('a2hs')) return; reView(); return; }
    if (standalone) return;
    if (!due()) return;
    if (SK && !UID) return;
    if (window.DS_NUDGE && !window.DS_NUDGE.take('a2hs')) return;   /* 다른 안내가 떠 있으면 이번에는 쉬고 다음에 엽니다 */
    snooze(14);
    askView(); cnt('a2hs_show');
  }
  function boot() {
    if ('serviceWorker' in navigator && location.protocol === 'https:') {
      navigator.serviceWorker.register('/sw.js').catch(function () {});
    }
    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      state.deferred = e;
    });
    window.addEventListener('appinstalled', function () { cnt('a2hs_installed'); hideForever(); });
    /* 즐겨찾기 단축키(Ctrl+D · ⌘+D) — 브라우저는 즐겨찾기에 실제로 들어갔는지 알려 주지 않아, 단축키를 누른 횟수만 셉니다 */
    window.addEventListener('keydown', function (e) { if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && (e.key === 'd' || e.key === 'D')) cnt('bookmark'); });
    /* 다른 안내(첫 기록 창 등)에서 바로 열 수 있게(2026-11-15) — 횟수 제한과 상관없이 이번 한 번 보여 줌 */
    window.DS_A2HS_OPEN = function () { if (state.wrap) return; try { askView(); } catch (e) {} };
    if (SK) { window.__dsA2hs = function (uid) { if (UID || !uid) return; UID = uid; setTimeout(show, 1800); }; if (window.__dsA2hsUid) window.__dsA2hs(window.__dsA2hsUid); }
    else setTimeout(show, 1800);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
