/* Everwalk — 홈 화면 추가 · 즐겨찾기 안내와 서비스 평가 (2026-11-17 대표 지시)
   · 안내를 숨긴 선택(나중에 · 다시 보지 않기)은 이 기기에만 저장합니다. 횟수(안내 보임 · 추가 방법 누름 · 설치됨 · 홈 화면에서 엶 · 즐겨찾기 단축키)만 이름으로 셉니다(ew-traffic.js).
   · 평가는 로그인한 이용자에게만, 서버가 정한 간격으로 묻습니다(DATASMITH 서비스 평가와 같은 표 · 서비스 이름 everwalk — 관리 화면에서는 Everwalk 만 따로 봄). */
(function () {
  'use strict';
  if (window.EW_ENGAGE) return; window.EW_ENGAGE = 1;
  try {
    if (!/(^|\.)everwalk\.app$/i.test(location.hostname) && !window.EW_ENGAGE_TEST) return;
    if (/[?&]rec=1(&|$)/.test(location.search)) return;
    var SB = '__SBURL__', KEY = '__SBKEY__', ua = navigator.userAgent || '', path = location.pathname || '/';
    var isIOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), isAndroid = /Android/.test(ua), isMac = /Macintosh|Mac OS X/.test(ua) && !isIOS;
    var isMobile = isIOS || isAndroid || (window.matchMedia && matchMedia('(pointer: coarse)').matches && window.innerWidth < 900);
    var inApp = /KAKAOTALK|Instagram|FBAN|FBAV|FB_IAB|\bLine\/|NAVER\(inapp|DaumApps|BAND\//i.test(ua);
    var standalone = false; try { standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch (e) {}
    function cnt(n) { try { window.dispatchEvent(new CustomEvent('ew:evt', { detail: { name: n } })); } catch (e) {} }
    function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) {} return null; }
    function ss(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (e) {} return null; }
    function busy() {
      var a = document.activeElement; if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return true;
      if (document.getElementById('ewg')) return true;
      if (document.querySelector('dialog[open],#ew-branch.on,#evTop,#gameBox,.sheet.on,.sheet.open,.ds-modal')) return true;
      if (path.indexOf('/tailstar') === 0) { var m = document.getElementById('map'); return !(m && m.classList.contains('on')) || !!document.querySelector('#pop.on,#tut.on'); }
      if (path.indexOf('/care') === 0) return !!document.querySelector('[aria-modal="true"],.ov.on,.ov.open');
      return document.documentElement.getAttribute('data-ew-st') !== 'walk' || !!document.querySelector('#chat:not(.hidden)');
    }
    function css() {
      if (document.getElementById('ewg-css')) return; var s = document.createElement('style'); s.id = 'ewg-css';
      s.textContent = '#ewg{position:fixed;left:0;right:0;bottom:0;z-index:2147482000;display:flex;justify-content:center;padding:0 12px calc(14px + env(safe-area-inset-bottom));pointer-events:none;font-family:inherit}'
        + '#ewg .c{pointer-events:auto;width:min(420px,100%);background:rgba(255,255,255,.82);-webkit-backdrop-filter:blur(18px);backdrop-filter:blur(18px);color:#2a2f66;border-radius:22px;border:1px solid rgba(255,255,255,.9);box-shadow:0 22px 60px rgba(40,30,80,.3);padding:20px 20px 16px;opacity:0;transform:translateY(14px);transition:opacity .35s ease,transform .35s ease}'
        + '#ewg.on .c{opacity:1;transform:none}'
        + '#ewg .k{font-size:10.5px;font-weight:700;letter-spacing:.42em;color:#6b6fb8}'
        + '#ewg .k:after{content:"";display:block;width:26px;height:1px;background:#c79fc4;margin:9px 0 0}'
        + '#ewg h3{margin:12px 0 6px;font-size:18px;line-height:1.4;font-weight:600;letter-spacing:-.01em}'
        + '#ewg p{margin:0;font-size:13.5px;line-height:1.65;color:#555a8a}'
        + '#ewg .st{display:flex;gap:6px;justify-content:center;margin:16px 0 4px}'
        + '#ewg .st button{border:0;background:none;padding:4px;cursor:pointer;line-height:0;border-radius:10px}'
        + '#ewg .st svg{width:36px;height:36px;display:block}#ewg .st path{fill:none;stroke:#b79bd0;stroke-width:1.5;stroke-linejoin:round}#ewg .st .on path{fill:#f3c9a0;stroke:#d99a6a}'
        + '#ewg textarea{display:block;width:100%;box-sizing:border-box;margin-top:12px;border:1px solid #d9d3ea;border-radius:14px;background:rgba(255,255,255,.9);padding:11px 13px;font:inherit;font-size:15px;line-height:1.5;color:#2a2f66;resize:none;height:74px}'
        + '#ewg .r{display:flex;align-items:center;justify-content:flex-end;gap:2px;margin-top:14px;flex-wrap:wrap}'
        + '#ewg .b{min-height:44px;border:0;background:none;border-radius:999px;padding:0 14px;font:inherit;font-size:13.5px;font-weight:600;color:#7a809a;cursor:pointer}'
        + '#ewg .b.p{background:linear-gradient(135deg,#4a4f93,#8a6fb8);color:#fff;padding:0 22px;margin-left:6px;box-shadow:0 6px 16px rgba(74,79,147,.32)}#ewg .b.p:disabled{opacity:.4;box-shadow:none}'
        + '#ewg .b:focus-visible,#ewg .st button:focus-visible,#ewg textarea:focus-visible{outline:2px solid #8a6fb8;outline-offset:2px}'
        + '#ewg .g{display:flex;gap:10px;align-items:flex-start;margin-top:12px;padding:12px 13px;border-radius:14px;background:rgba(107,111,184,.12)}#ewg .g b{flex:none;width:22px;height:22px;border-radius:50%;background:#4a4f93;color:#fff;font-size:12px;display:grid;place-items:center}#ewg .g span{font-size:13.5px;line-height:1.55;color:#2a2f66}'
        + '@media (min-width:900px){#ewg{justify-content:flex-end;padding:0 24px 24px}}';
      document.head.appendChild(s);
    }
    function mount(html) { close(); css(); var w = document.createElement('div'); w.id = 'ewg'; w.setAttribute('role', 'dialog'); w.innerHTML = '<div class="c">' + html + '</div>'; document.body.appendChild(w); requestAnimationFrame(function () { w.classList.add('on'); }); return w; }
    function close() { var w = document.getElementById('ewg'); if (w && w.parentNode) w.parentNode.removeChild(w); }

    /* ── 홈 화면 추가 · 즐겨찾기 ── */
    var AK = 'ew-a2hs', DAY = 864e5, deferred = null;
    function ast() { try { return JSON.parse(ls(AK) || '{}') || {}; } catch (e) { return {}; } }
    function aput(o) { ls(AK, JSON.stringify(o)); }
    function adue() { var o = ast(); return !o.off && (o.n || 0) < 6 && (!o.next || Date.now() >= o.next); }
    function guide() {
      var steps = isAndroid ? ['브라우저 오른쪽 위 메뉴를 누릅니다.', '「홈 화면에 추가」를 고르면 Everwalk 아이콘이 생깁니다.'] : isIOS ? ['화면 아래의 공유 단추를 누릅니다.', '「홈 화면에 추가」를 고르면 Everwalk 아이콘이 생깁니다.'] : ['키보드에서 ' + (isMac ? '⌘(Cmd) + D' : 'Ctrl + D') + ' 를 누릅니다.', '지금 화면이 즐겨찾기에 추가됩니다.'];
      var w = mount('<div class="k">EVERWALK</div><h3>' + (isMobile ? '홈 화면에 추가하는 방법' : '즐겨찾기에 추가하는 방법') + '</h3>' + steps.map(function (t, i) { return '<div class="g"><b>' + (i + 1) + '</b><span>' + t + '</span></div>'; }).join('') + '<div class="r"><button type="button" class="b p" data-a="ok">확인</button></div>');
      w.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-a]')) { var o = ast(); o.next = Date.now() + 30 * DAY; aput(o); close(); } });
    }
    function ask() {
      var o = ast(); o.n = (o.n || 0) + 1; o.next = Date.now() + 14 * DAY; aput(o); cnt('a2hs_show');
      var w = mount('<div class="k">EVERWALK</div><h3>' + (isMobile ? 'Everwalk 를 홈 화면에 두시겠습니까?' : 'Everwalk 를 즐겨찾기에 두시겠습니까?') + '</h3><p>' + (isMobile ? '아이콘을 누르면 아이가 기다리는 곳이 바로 열립니다.' : '다음부터 한 번에 열 수 있습니다.') + '</p><div class="r"><button type="button" class="b" data-a="never">다시 보지 않기</button><button type="button" class="b" data-a="later">나중에</button><button type="button" class="b p" data-a="add">추가 방법 보기</button></div>');
      w.addEventListener('click', function (e) {
        var b = e.target.closest ? e.target.closest('[data-a]') : null; if (!b) return; var a = b.getAttribute('data-a');
        if (a === 'never') { var o2 = ast(); o2.off = 1; aput(o2); close(); return; }
        if (a === 'later') { close(); return; }
        cnt('a2hs_add');
        if (isAndroid && deferred) { var p = deferred; deferred = null; close(); try { p.prompt(); p.userChoice.then(function (r) { if (r && r.outcome === 'accepted') { var o3 = ast(); o3.off = 1; aput(o3); } }).catch(function () {}); } catch (x) {} }
        else guide();
      });
    }
    window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; });
    window.addEventListener('appinstalled', function () { cnt('a2hs_installed'); var o = ast(); o.off = 1; aput(o); close(); });
    window.addEventListener('keydown', function (e) { if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && (e.key === 'd' || e.key === 'D')) cnt('bookmark'); });
    if (standalone && !ss('ew-a2hs-open')) { ss('ew-a2hs-open', '1'); setTimeout(function () { cnt('a2hs_open'); }, 3500); }

    /* ── 서비스 평가(로그인한 이용자만) ── */
    var VK = 'ew-fb-v', TK = 'ew-fb-t', visits = parseInt(ls(VK) || '0', 10) || 0, lastT = parseInt(ls(TK) || '0', 10) || 0, fstate = null, fasked = false, fshown = false;
    if (!ss('ew-fb-s')) { if (Date.now() - lastT > 30 * 60 * 1000 || !visits) { visits++; ls(VK, String(visits)); } ss('ew-fb-s', '1'); }
    ls(TK, String(Date.now()));
    function token() { try { for (var k = 0; k < localStorage.length; k++) { var n = localStorage.key(k) || ''; if (!/^sb-.*-auth-token$/.test(n)) continue; var s = JSON.parse(localStorage.getItem(n) || 'null'); if (s && s.access_token && (+s.expires_at || 0) * 1000 > Date.now() + 60000) return s.access_token; } } catch (e) {} return ''; }
    function rpc(fn, body) { var t = token(); if (!t) return Promise.resolve(null);
      return fetch(SB + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: 'Bearer ' + t, 'Content-Profile': 'public', 'Accept-Profile': 'public' }, body: JSON.stringify(body) }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); }
    function flog(action, extra) { var a = { p_service: 'everwalk', p_action: action, p_version: 'ew1' }; for (var k in (extra || {})) a[k] = extra[k]; rpc('ds_feedback_submit', a); }
    var STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.2l2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 17.1 6.6 20l1.1-6.1-4.5-4.3 6.1-.8z"/></svg>';
    function rate() {
      fshown = true; cnt('rate_show'); var n = 0;
      var w = mount('<div class="k">EVERWALK</div><h3>Everwalk 는 어떠셨습니까?</h3><p>별을 눌러 알려 주시면 더 나은 곳으로 가꾸는 데 씁니다.</p><div class="st" role="radiogroup" aria-label="별점">' + [1, 2, 3, 4, 5].map(function (i) { return '<button type="button" role="radio" aria-checked="false" aria-label="별 ' + i + '개" data-s="' + i + '">' + STAR + '</button>'; }).join('') + '</div><textarea maxlength="300" placeholder="한 줄 의견 (선택)" aria-label="한 줄 의견"></textarea><div class="r"><button type="button" class="b" data-a="never">다시 보지 않기</button><button type="button" class="b" data-a="later">나중에</button><button type="button" class="b p" data-a="send" disabled>보내기</button></div>');
      w.addEventListener('click', function (e) {
        var s = e.target.closest ? e.target.closest('[data-s]') : null;
        if (s) { n = +s.getAttribute('data-s'); [].forEach.call(w.querySelectorAll('[data-s]'), function (b) { var on = +b.getAttribute('data-s') <= n; b.classList.toggle('on', on); b.setAttribute('aria-checked', +b.getAttribute('data-s') === n ? 'true' : 'false'); }); w.querySelector('[data-a="send"]').disabled = false; return; }
        var b = e.target.closest ? e.target.closest('[data-a]') : null; if (!b) return; var a = b.getAttribute('data-a');
        if (a === 'never') { flog('never'); close(); return; }
        if (a === 'later') { flog('later'); close(); return; }
        if (a === 'send' && n) { flog('submit', { p_stars: n, p_comment: (w.querySelector('textarea').value || '').slice(0, 300) || null }); cnt('rate_send');
          var w2 = mount('<div class="k">EVERWALK</div><h3>고맙습니다</h3><p>남겨 주신 평가를 잘 읽겠습니다.</p><div class="r"><button type="button" class="b p" data-a="ok">확인</button></div>'); w2.addEventListener('click', function (e2) { if (e2.target.closest && e2.target.closest('[data-a]')) close(); }); setTimeout(function () { if (document.getElementById('ewg') === w2) close(); }, 4000); }
      });
    }
    var secs = 0, askedInstall = false;
    setInterval(function () {
      if (document.visibilityState !== 'visible') return; secs += 5;
      if (!fasked && token() && secs >= 20) { fasked = true; rpc('ds_feedback_my_state', { p_service: 'everwalk' }).then(function (d) { if (d && typeof d === 'object') fstate = d; }); }
      if (busy()) return;
      if (!fshown && fstate && fstate.eligible && secs >= (fstate.min_seconds || 180) && visits >= (fstate.min_visits || 3)) { rate(); return; }
      if (!askedInstall && !standalone && !inApp && secs >= 40 && adue()) { askedInstall = true; ask(); }
    }, 5000);
    window.EW_ENGAGE_API = { ask: ask, rate: rate, guide: guide, close: close };
  } catch (e) {}
})();
