/* 가록 베타 테스트 표시 — 이 파일 하나가 베타 관련 화면 표시를 전부 담당합니다.
 *
 * 정식 서비스로 바꿀 때 (대표님이 「정식 오픈」이라고 말씀하시면):
 *   방법 1 (가장 빠름, 1줄)  : 아래 BETA_ON 을 false 로 바꾸면 모든 베타 표시가 즉시 사라집니다.
 *   방법 2 (완전히 걷어내기)  : docs/BETA-REMOVAL.md 의 순서대로 이 파일과 불러오는 줄(「BETA-REMOVABLE」 표시)을 지웁니다.
 * 이 파일은 서버·데이터를 건드리지 않습니다. 화면에 글자를 더할 뿐이고, 저장하는 값도 없습니다.
 */
(function () {
  'use strict';
  var BETA_ON = false;                /* 2026-11-27 대표 「베타테스터 없애자 — ㄱㄱ」: App Store 출시로 화면의 베타 표시(BETA 알약 · 안내 · 이름표)만 끔. 약관 제12조의2 베타 조항은 그대로(정식 오픈은 따로 결정) */
  var LABEL = '베타테스터';            /* 이름 앞에 붙는 라벨 */
  if (!BETA_ON || window.DS_BETA_LOADED) return;
  if (/GalogApp\//.test(navigator.userAgent || '')) return;   /* 앱스토어 앱 안에서는 베타 표시를 하지 않음(2026-11-23 — 애플 심사 기준: 화면에 베타 문구 금지) */
  window.DS_BETA_LOADED = 1;
  var P = location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '');
  if (/\/admin-/.test(P)) return;   /* 관리자 페이지만 제외 (약관·처리방침·브랜드·버전 페이지는 띠만 위에 얹고 본문은 건드리지 않음) */

  var NOTICE = '지금은 오픈 베타(OBT) 중입니다';
  var TEXT = [
    '가록은 정식 오픈을 준비하는 <b>오픈 베타 테스트(OBT)</b> 중입니다. 누구나 가입해 무료로 써 볼 수 있는 시험 운영 단계입니다. 정식 오픈 전까지는 아래 점들을 미리 알려드립니다.',
    '기능과 화면이 미리 알림 없이 바뀌거나, 서비스가 잠시 멈출 수 있습니다.',
    '<b>내 데이터는 베타 기간에도 똑같이 지킵니다.</b> 계정마다 따로 저장해서 나만 볼 수 있고, 관리 화면에서도 이메일 같은 개인정보는 가려서 다룹니다. 다만 베타 서비스라 오류나 장애로 기록이 사라지거나 바뀌는 일을 완전히 막지는 못하며, 그때의 책임은 <a href="/policies/terms.html">이용약관 제21조</a>에 따라 제한됩니다(운영자의 고의나 중대한 과실은 법에 따라 책임집니다).',
    '중요한 기록은 「내 계정 → 통합 백업」으로 내려받아 따로 보관해 주시길 바랍니다. 불편한 점은 <a href="#" data-ds-beta-chat>화면 아래 문의 창</a>이나 <a href="mailto:hello@galog.kr?subject=%5B%EA%B0%80%EB%A1%9D%20%EB%B2%A0%ED%83%80%20%EC%9D%98%EA%B2%AC%5D">hello@galog.kr</a>로 알려 주시면 큰 도움이 됩니다.'
  ];

  /* 앱처럼 쓰기 안내 — 가록은 웹 애플리케이션이라 앱스토어·구글 플레이에 없습니다. 홈 화면·즐겨찾기 추가를 권합니다. */
  var UA = navigator.userAgent || '';
  var IOS = /iPhone|iPad|iPod/.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var ANDROID = /Android/.test(UA), MAC = /Macintosh|Mac OS X/.test(UA) && !IOS, MOBILE = IOS || ANDROID;
  var INSTALLED = false;
  try { INSTALLED = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true; } catch (e) {}
  var INS_BTN = MOBILE ? '홈 화면에 추가하기' : '즐겨찾기에 추가하기';
  var INS_STEPS = IOS ? '<b>iPhone·iPad</b> — 브라우저 아래(또는 위)의 공유 버튼(네모에 위쪽 화살표)을 누르고, 아래로 내려서 「홈 화면에 추가」를 눌러 주시길 바랍니다.'
    : ANDROID ? '<b>Android</b> — 브라우저 오른쪽 위 메뉴(점 세 개)에서 「홈 화면에 추가」(또는 「앱 설치」)를 눌러 주시길 바랍니다.'
    : '<b>PC</b> — ' + (MAC ? '⌘(Cmd)+D' : 'Ctrl+D') + ' 를 누르면 즐겨찾기에 추가됩니다. Chrome·Edge는 주소창 오른쪽의 설치 아이콘으로 앱처럼 설치할 수도 있습니다.';

  function css() {
    if (document.getElementById('ds-beta-css')) return;
    var st = document.createElement('style'); st.id = 'ds-beta-css';
    st.textContent =
      '.ds-beta-tag{display:inline-block;font-size:.62em;font-weight:600;letter-spacing:.02em;line-height:1;padding:.28em .6em;border-radius:999px;border:1px solid currentColor;margin-right:.1em;vertical-align:.18em;opacity:.9}' +
      '#ds-beta-pill{position:fixed;left:14px;bottom:calc(66px + env(safe-area-inset-bottom));z-index:2147482000;height:28px;padding:0 10px;border-radius:999px;border:1px solid var(--ds-beta-line,#6E58B8);background:var(--ds-beta-bg,#fff);color:var(--ds-beta-ink,#6E58B8);font:600 11.5px/26px system-ui,-apple-system,"Segoe UI",sans-serif;letter-spacing:.04em;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.18)}#ds-beta-pill::after{content:"";position:absolute;inset:-8px}' +
      'html[data-ds-theme=dark] #ds-beta-pill{--ds-beta-bg:#18181B;--ds-beta-ink:#C3B4F2;--ds-beta-line:#C3B4F2}' +
      '#ds-beta-pill:focus-visible{outline:2px solid currentColor;outline-offset:2px}' +
      '.ds-beta-note{position:relative;z-index:2147482000;box-sizing:border-box;width:100%;display:flex;align-items:center;gap:10px;padding:9px 48px 9px 16px;background:#2A2150;color:#F4F3EF;border-bottom:1px solid #6E58B8;font:400 12.5px/1.55 system-ui,-apple-system,"Segoe UI",sans-serif;word-break:keep-all}' +
      '.ds-beta-note i{flex:0 0 auto;font-style:normal;font-size:10px;font-weight:700;letter-spacing:.08em;padding:3px 8px;border-radius:999px;background:#C3B4F2;color:#1B1438}' +
      '.ds-beta-note .tx{flex:1 1 auto;min-width:0}.ds-beta-note .tx b{font-weight:600}' +
      '.ds-beta-note .mo{flex:0 0 auto;background:none;border:0;color:#C3B4F2;font:inherit;font-size:12px;text-decoration:underline;cursor:pointer;padding:4px}' +
      '.ds-beta-note .x{position:absolute;top:50%;right:8px;transform:translateY(-50%);width:32px;height:32px;border-radius:50%;border:0;background:transparent;color:inherit;font-size:20px;line-height:1;cursor:pointer;opacity:.8}.ds-beta-note .x:hover{opacity:1;background:rgba(255,255,255,.14)}' +
      '.ds-beta-note .x:focus-visible,.ds-beta-note .mo:focus-visible{outline:2px solid #C3B4F2}' +
      '.ds-beta-note .ins{display:block;margin-top:2px;color:#C3B4F2}.ds-beta-note .ins button{background:none;border:0;padding:4px 0;margin:0 0 0 2px;font:inherit;font-weight:600;color:#fff;text-decoration:underline;cursor:pointer}' +
      '#ds-beta-ov .bx{max-height:88vh;overflow-y:auto}#ds-beta-ov .ins{margin:14px 0;padding:12px 14px;border-radius:12px;background:rgba(110,88,184,.12)}#ds-beta-ov .ins h3{margin:0 0 6px;font-size:14px}#ds-beta-ov .ins p{margin:6px 0 0;font-size:13px}' +
      '@media(max-width:560px){.ds-beta-note{align-items:flex-start;padding:9px 44px 9px 12px}.ds-beta-note .mo{display:none}}' +
      '#ds-beta-ov{position:fixed;inset:0;z-index:2147483100;background:rgba(0,0,0,.5);display:flex;align-items:flex-end;justify-content:center}' +
      '#ds-beta-ov .bx{width:100%;max-width:520px;box-sizing:border-box;padding:20px 20px calc(22px + env(safe-area-inset-bottom));border-radius:20px 20px 0 0;background:#fff;color:#0A0A0B;font:400 14px/1.65 system-ui,-apple-system,"Segoe UI",sans-serif}' +
      'html[data-ds-theme=dark] #ds-beta-ov .bx{background:#18181B;color:#F4F4F5}' +
      '#ds-beta-ov a{color:#6E58B8;text-decoration:underline}html[data-ds-theme=dark] #ds-beta-ov a{color:#C3B4F2}#ds-beta-ov h2{margin:0 0 8px;font-size:17px}#ds-beta-ov ul{margin:8px 0 14px;padding-left:18px}#ds-beta-ov li{margin:4px 0}' +
      '#ds-beta-ov button{width:100%;height:44px;border-radius:12px;border:0;background:#6E58B8;color:#fff;font:600 14px system-ui,sans-serif;cursor:pointer}' +
      /* BETA 를 누르면 알림 말풍선과 같은 움직임으로 마크 위에서 펼쳐져요(v3.13.2 시안) */
      '#ds-beta-ov{background:none!important;align-items:stretch;justify-content:flex-start}' +
      '#ds-beta-ov .bx,html[data-ds-theme=dark] #ds-beta-ov .bx{position:fixed;left:14px;bottom:calc(102px + env(safe-area-inset-bottom));width:min(400px,calc(100vw - 28px));max-width:none;max-height:min(68vh,calc(100vh - 140px));padding:16px 16px 14px;border-radius:20px;background:#141416;color:#F4F3EF;border:1px solid rgba(244,243,239,.14);box-shadow:0 26px 60px -22px rgba(0,0,0,.75);transform-origin:30px calc(100% + 10px);animation:dsBetaIn .32s cubic-bezier(.2,1.25,.3,1)}' +
      '#ds-beta-ov .bx::after{content:"";position:fixed;left:36px;bottom:calc(94px + env(safe-area-inset-bottom));width:16px;height:16px;background:#141416;border-right:1px solid rgba(244,243,239,.14);border-bottom:1px solid rgba(244,243,239,.14);transform:rotate(45deg);border-radius:0 0 4px 0}' +
      '#ds-beta-ov h2{font-size:16px;font-weight:800}#ds-beta-ov .bx{font-size:13px}#ds-beta-ov button{height:42px;border-radius:999px}#ds-beta-ov a{color:#C3B4F2}' +
      /* 2026-11-19 대표 지시(「색깔도 좀 바꾸고」): 어두운 창 → 다른 화면과 같은 밝은 창. 오른쪽으로 넘치던 너비도 화면 안으로(왼쪽 · 오른쪽 여백 고정) */
      '#ds-beta-ov .bx,html[data-ds-theme=dark] #ds-beta-ov .bx{left:14px;right:14px;width:auto;max-width:400px;overflow-y:auto;background:#fff;color:#1A1A1D;border:1px solid rgba(10,10,11,.12);box-shadow:0 22px 50px -24px rgba(10,10,11,.4);word-break:keep-all;overflow-wrap:anywhere}' +
      '#ds-beta-ov .bx::after{background:#fff;border-right-color:rgba(10,10,11,.12);border-bottom-color:rgba(10,10,11,.12)}' +
      '#ds-beta-ov a,html[data-ds-theme=dark] #ds-beta-ov a{color:#5B46A8}#ds-beta-ov button{background:#1A1A1D;color:#fff;border-radius:12px;height:48px;font-size:15px}' +
      '#ds-beta-bub{left:14px;right:14px;width:auto;max-width:320px;background:#fff;color:#1A1A1D;border-color:rgba(10,10,11,.14);box-shadow:0 18px 40px -22px rgba(10,10,11,.4)}#ds-beta-bub::after{border-top-color:rgba(10,10,11,.2)}' +
      '#ds-beta-bub .ins{color:#6B6B6E}#ds-beta-bub .ins button{color:#1A1A1D}#ds-beta-bub .x:hover{background:rgba(10,10,11,.08)}' +
      '@keyframes dsBetaIn{from{opacity:0;transform:scale(.6) translateY(10px)}to{opacity:1;transform:none}}' +
      '@media (prefers-reduced-motion:reduce){#ds-beta-ov .bx{animation:none}}' +
      '#ds-beta-bub{position:fixed;left:14px;bottom:calc(100px + env(safe-area-inset-bottom));z-index:2147482000;box-sizing:border-box;width:min(320px,calc(100vw - 28px));padding:14px 40px 14px 16px;border-radius:18px 18px 18px 6px;background:#2A2150;color:#F4F3EF;border:1px solid #6E58B8;box-shadow:0 18px 40px -16px rgba(20,12,60,.7);font:400 13px/1.6 system-ui,-apple-system,"Segoe UI",sans-serif;word-break:keep-all;transform-origin:18px calc(100% + 22px);animation:dsBubIn .45s cubic-bezier(.2,1.3,.3,1) both}' +
      '#ds-beta-bub::after{content:"";position:absolute;left:18px;top:100%;border:8px solid transparent;border-top-color:#6E58B8;border-bottom:0}' +
      '#ds-beta-bub b{display:block;font-size:14px;font-weight:700;margin-bottom:2px}#ds-beta-bub span{display:block}' +
      '#ds-beta-bub .ins{margin-top:6px;color:#C3B4F2}#ds-beta-bub .ins button{background:none;border:0;padding:2px 0;font:inherit;font-weight:700;color:#fff;text-decoration:underline;cursor:pointer}' +
      '#ds-beta-bub .x{position:absolute;top:6px;right:6px;width:30px;height:30px;border:0;border-radius:50%;background:none;color:inherit;font-size:18px;line-height:1;cursor:pointer;opacity:.75}#ds-beta-bub .x:hover{opacity:1;background:rgba(255,255,255,.12)}' +
      '#ds-beta-bub.out{animation:dsBubOut .4s cubic-bezier(.5,0,.8,.4) forwards}' +
      '#ds-beta-pill.pulse{animation:dsPillPulse .6s cubic-bezier(.2,1.4,.4,1)}' +
      '@keyframes dsBubIn{from{opacity:0;transform:scale(.2)}to{opacity:1;transform:none}}' +
      '@keyframes dsBubOut{to{opacity:0;transform:scale(.12)}}' +
      '@keyframes dsPillPulse{0%{transform:scale(1)}45%{transform:scale(1.25)}100%{transform:scale(1)}}' +
      '@media (prefers-reduced-motion:reduce){#ds-beta-bub,#ds-beta-bub.out,#ds-beta-pill.pulse{animation:none}}' +
      '@media print{#ds-beta-pill,#ds-beta-ov,.ds-beta-note,#ds-beta-bub{display:none!important}}' +
      /* 가록 색(한지 · 먹 · 인주) — 2026-11-19 */
      '#ds-beta-pill,html[data-ds-theme=dark] #ds-beta-pill{--ds-beta-bg:#FBF8F2;--ds-beta-ink:#A8432F;--ds-beta-line:#A8432F;box-shadow:0 4px 12px -6px rgba(31,27,22,.35)}' +
      '#ds-beta-ov .bx,html[data-ds-theme=dark] #ds-beta-ov .bx{background:#FBF8F2;color:#1F1B16;border-color:rgba(31,27,22,.12);box-shadow:0 22px 50px -24px rgba(31,27,22,.45)}' +
      '#ds-beta-ov .bx::after{background:#FBF8F2;border-right-color:rgba(31,27,22,.12);border-bottom-color:rgba(31,27,22,.12)}' +
      '#ds-beta-ov a,html[data-ds-theme=dark] #ds-beta-ov a{color:#A8432F;text-underline-offset:3px}#ds-beta-ov .ins{background:#F3EEE3;border:1px solid rgba(31,27,22,.08)}' +
      '#ds-beta-ov button{background:#1F1B16;color:#FFFDF8}' +
      '#ds-beta-bub{background:#FBF8F2;color:#1F1B16;border-color:rgba(31,27,22,.14)}#ds-beta-bub .ins{color:#685F56}#ds-beta-bub .ins button{color:#A8432F}' +
      '.ds-beta-note{background:#F3EEE3;color:#1F1B16;border-bottom-color:rgba(31,27,22,.12)}.ds-beta-note i{background:#A8432F;color:#FFFDF8}.ds-beta-note .mo,.ds-beta-note .ins{color:#A8432F}.ds-beta-note .ins button{color:#1F1B16}.ds-beta-note .x:hover{background:rgba(31,27,22,.06)}' +
      '.ds-beta-note .x:focus-visible,.ds-beta-note .mo:focus-visible{outline-color:#A8432F}';
    document.head.appendChild(st);
  }

  function sheet(toInstall) {
    if (document.getElementById('ds-beta-ov')) return;
    var ov = document.createElement('div'); ov.id = 'ds-beta-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', NOTICE);
    ov.innerHTML = '<div class="bx"><h2>' + NOTICE + '</h2><p style="margin:0">' + TEXT[0] + '</p><ul><li>' + TEXT[1] + '</li><li>' + TEXT[2] + '</li><li>' + TEXT[3] + '</li></ul>' + (INSTALLED ? '' : '<div class="ins" id="ds-beta-ins"><h3>앱처럼 쓰려면</h3><p>가록은 웹 애플리케이션이라 앱스토어·구글 플레이에서는 내려받을 수 없습니다. 홈 화면(또는 즐겨찾기)에 추가해 두면 아이콘으로 바로 열 수 있습니다.</p><p>' + INS_STEPS + '</p></div>') + '<button type="button">확인</button></div>';
    function close() { ov.remove(); document.removeEventListener('keydown', key, true); }
    function key(e) { if (e.key === 'Escape') close(); }
    ov.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('[data-ds-beta-chat]');
      if (a) { e.preventDefault(); var cb = document.getElementById('ds-chat-btn'); close(); if (window.DS_CHAT && window.DS_CHAT.open) window.DS_CHAT.open(); else if (cb) cb.click(); else location.href = '/support.html'; return; }
      if (e.target === ov || e.target.tagName === 'BUTTON') close();
    });
    document.addEventListener('keydown', key, true); document.body.appendChild(ov);
    if (toInstall === true) { var t = document.getElementById('ds-beta-ins'); if (t && t.scrollIntoView) t.scrollIntoView({ block: 'center' }); }
  }

  function pill() {
    if (document.getElementById('ds-beta-pill') || !document.body) return;
    var b = document.createElement('button'); b.type = 'button'; b.id = 'ds-beta-pill'; b.textContent = 'BETA';
    b.setAttribute('aria-label', NOTICE + ' — 자세히 보기'); b.addEventListener('click', function () { sheet(); });
    document.body.appendChild(b);
  }

  /* 홈 인사말 「반갑습니다, 이름 장인.」 → 「반갑습니다, [베타테스터] 이름 장인.」 */
  function greet() {
    var g = document.getElementById('os-greet'); if (!g || g.__beta) return;
    function fix() {
      if (g.querySelector('.ds-beta-tag')) return;
      var nmEl = g.querySelector('.ds-me-name'); if (!nmEl || !/^반갑습니다, /.test(g.textContent || '')) return;
      var tag = document.createElement('span'); tag.className = 'ds-beta-tag'; tag.textContent = LABEL;
      g.insertBefore(tag, nmEl); g.insertBefore(document.createTextNode(' '), nmEl);   /* 이름(누르면 열리는 목록)은 그대로 두고 앞에 표식만 */
    }
    g.__beta = 1; fix();
    new MutationObserver(function () { if (!g.querySelector('.ds-beta-tag')) fix(); }).observe(g, { childList: true, characterData: true, subtree: true });
  }

  /* 내 계정의 「이름: …」 → 「이름: 베타테스터 …」 */
  function acct() {
    var m = document.getElementById('meta'); if (!m || m.__beta || !/account\.html$|\/account\/?$/.test(P)) return;
    function fix() { var t = m.textContent || ''; if (t.indexOf('이름: ') >= 0 && t.indexOf('이름: ' + LABEL) < 0) m.textContent = t.replace('이름: ', '이름: ' + LABEL + ' '); }
    m.__beta = 1; fix(); new MutationObserver(function () { fix(); }).observe(m, { childList: true, characterData: true, subtree: true });
  }

  /* 베타 안내 = 「BETA」 알약에서 나오는 말풍선.
     · 위쪽 가로 띠는 없앴습니다. 로그인 화면을 거친 뒤 처음 열리는 화면에서 한 번, 알약 위로 말풍선이 떴다가 10초 뒤 알약 속으로 들어갑니다.
     · 소개(welcome) 화면에서는 올 때마다 5초 동안 보여 줍니다.
     · 그 밖에는 알약만 보여요(누르면 자세한 안내). 기기에만 표시 여부를 적어 두고 서버에는 저장하지 않습니다. */
  var SHOW_KEY = 'ds-beta-bubble';
  function note() {
    var isLogin = /login(\.html)?\/?$/.test(P);
    if (isLogin) { try { localStorage.setItem(SHOW_KEY, '1'); } catch (e) {} return; }
    /* 소개(welcome) 화면은 올 때마다 5초 동안 보여 줍니다(2026-11-13 대표 지시). 그 밖의 화면은 로그인 뒤 처음 한 번, 10초. */
    var isWelcome = /welcome(\.html)?\/?$/.test(P);
    var want = isWelcome; if (!want) { try { want = localStorage.getItem(SHOW_KEY) === '1'; } catch (e) {} }
    if (!want || document.getElementById('ds-beta-bub') || !document.body) return;
    if (!isWelcome) { try { localStorage.removeItem(SHOW_KEY); } catch (e) {} }
    var d = document.createElement('div'); d.id = 'ds-beta-bub'; d.setAttribute('role', 'note');
    d.innerHTML = '<b>' + NOTICE + '</b><span>느려지거나 멈출 수 있습니다. 데이터는 나만 볼 수 있고, 중요한 기록은 백업을 권합니다.</span>' +
      (INSTALLED ? '' : '<span class="ins">앱스토어·구글 플레이에는 없습니다. <button type="button" data-ds-ins>' + INS_BTN + ' ›</button></span>') +
      '<button type="button" class="x" aria-label="안내 닫기">×</button>';
    var t = null, gone = false;
    function away() { if (gone) return; gone = true; clearTimeout(t); d.classList.add('out'); setTimeout(function () { d.remove(); }, 420); var pl = document.getElementById('ds-beta-pill'); if (pl) { pl.classList.add('pulse'); setTimeout(function () { pl.classList.remove('pulse'); }, 700); } }
    function arm(ms) { clearTimeout(t); t = setTimeout(away, ms); }
    d.querySelector('.x').addEventListener('click', away);
    var ib = d.querySelector('[data-ds-ins]'); if (ib) ib.addEventListener('click', function () { away(); sheet(true); });
    d.addEventListener('mouseenter', function () { clearTimeout(t); }); d.addEventListener('mouseleave', function () { arm(4000); });
    function showB() { if (!document.body || d.isConnected || gone) return; document.body.appendChild(d); arm(isWelcome ? 5000 : 10000); }
    /* 소개 화면에서는 첫 화면의 「지금 바로 시작하기」를 가리지 않게, 첫 화면을 지나 내려오면(또는 8초 뒤) 띄웁니다(2026-11-15 점검) */
    if (isWelcome) { var sc = function () { if (window.scrollY > window.innerHeight * 0.6) { window.removeEventListener('scroll', sc); showB(); } }; window.addEventListener('scroll', sc, { passive: true }); (function later() { if (document.documentElement.classList.contains('wi-on') || document.getElementById('wi')) return setTimeout(later, 1000); setTimeout(function () { window.removeEventListener('scroll', sc); showB(); }, 8000); })(); }   /* 들어올 때 소개 움직임(#wi)이 끝난 뒤부터 셉니다 */
    else setTimeout(showB, 900);
  }

  function run() { css(); pill(); note(); }  /* 「베타테스터」 이름표는 뺐습니다(BETA 알약이 있으므로, 2026-11-12 대표 지시) */
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
  /* 화면이 다시 그려져 사라지면 복구 (한 번만 가볍게) */
  var n = 0, iv = setInterval(function () { if (++n > 20) return clearInterval(iv); pill(); }, 1500);
})();
