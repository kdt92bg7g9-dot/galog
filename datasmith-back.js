/* 가록 뒤로가기 버튼 — 홈을 뺀 모든 화면의 왼쪽 아래에 고정(스크롤해도 같은 자리). 테마(다크/라이트)와 서비스 포인트 색을 따릅니다.
   · 팝업·시트·튜토리얼 바로 아래 단계까지 항상 위에 보이도록 z-index 를 높게 둡니다(튜토리얼 안내창만 그 위).
   · 서비스 안에서 탭·메뉴를 옮기거나 팝업을 열면 이전 기록을 한 칸 남겨, 뒤로가기가 직전 화면으로 갑니다(아래 「화면 이동 기록」).
   · 이전 화면이 없으면(새 창으로 열린 경우) 홈으로 이동합니다. */
(function () {
  'use strict';
  if (window.DS_BACK) return; window.DS_BACK = 1;
  try {
    var p = location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '');
    if (p === '/' || p === '/index.html') return;
    if (!document.getElementById('ds-back-style')) {
      var st = document.createElement('style'); st.id = 'ds-back-style';
      st.textContent = '#ds-back{position:fixed!important;left:14px!important;right:auto!important;top:auto!important;bottom:calc(14px + env(safe-area-inset-bottom))!important;width:44px;height:44px;margin:0;border-radius:50%;display:flex!important;visibility:visible!important;opacity:1!important;align-items:center;justify-content:center;padding:0;cursor:pointer;z-index:2147483000;transform:translateZ(0);'
        + 'background:var(--u-surf,var(--surf,#fff));color:var(--u-acc,var(--gold,#8A5F10));border:1.5px solid var(--u-acc,var(--gold,#8A5F10));box-shadow:0 2px 10px rgba(0,0,0,.18);-webkit-tap-highlight-color:transparent;touch-action:manipulation}'
        + 'html[data-ds-theme=dark] #ds-back{background:#18181B}html[data-ds-theme=light] #ds-back{background:#fff}'
        + '#ds-back:active{transform:translateZ(0) scale(.94)}#ds-back:focus-visible{outline:2px solid var(--u-acc,var(--gold,#8A5F10));outline-offset:3px}'
        + '#ds-reload{position:fixed;left:66px;right:auto;top:auto;bottom:calc(14px + env(safe-area-inset-bottom));width:44px;height:44px;margin:0;border-radius:50%;display:flex;align-items:center;justify-content:center;padding:0;cursor:pointer;z-index:2147482900;transform:translateZ(0);background:var(--u-surf,var(--surf,#fff));color:var(--u-acc,var(--gold,#8A5F10));border:1.5px solid var(--u-acc,var(--gold,#8A5F10));box-shadow:0 2px 10px rgba(0,0,0,.18);-webkit-tap-highlight-color:transparent;touch-action:manipulation}'
        + 'html[data-ds-theme=dark] #ds-reload{background:#18181B}html[data-ds-theme=light] #ds-reload{background:#fff}#ds-reload:active{transform:translateZ(0) scale(.94)}#ds-reload:focus-visible{outline:2px solid var(--u-acc,var(--gold,#8A5F10));outline-offset:3px}'
        + '@media print{#ds-back,#ds-reload{display:none!important}}'
        + '#ds-reload,#ds-help,#ds-eng' + (window.DS_BACK_BTN ? '' : ',#ds-back') + '{display:none!important}'
        /* 맨 아래 내용이 왼쪽 아래 단추(뒤로·새로고침)에 가리지 않게 화면 끝에 빈자리(2026-11-15 점검) */
        /* 아래쪽 작은 글자 링크는 모양은 그대로, 누르는 범위만 넓힘 */
        + 'footer a,.foot a,.ds-foot a{position:relative}footer a::before,.foot a::before,.ds-foot a::before{content:"";position:absolute;inset:-10px -4px}'
        + 'body::after{content:"";display:block;height:calc(72px + env(safe-area-inset-bottom));pointer-events:none}';
      (document.head || document.documentElement).appendChild(st);
    }
    /* 새로고침 버튼: 뒤로가기(왼쪽 아래) 옆. 「?」(사용법) 버튼이 있으면 그 오른쪽에 놓습니다. */
    function putReload() {
      if (!document.body) return;
      var r = document.getElementById('ds-reload');
      if (!r) {
        r = document.createElement('button'); r.type = 'button'; r.id = 'ds-reload'; r.setAttribute('aria-label', '새로고침'); r.title = '새로고침';
        r.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v5h-5"/></svg>';
        r.addEventListener('click', function () {
          try { var a = document.activeElement; if (a && /^(INPUT|TEXTAREA)$/.test(a.tagName) && a.value && !window.confirm('입력한 내용이 사라질 수 있습니다. 새로고침하시겠습니까?')) return; } catch (x) {}
          location.reload();
        });
        document.body.appendChild(r);
      }
      if (r.parentNode !== document.body) document.body.appendChild(r);
      var h = document.getElementById('ds-help'); r.style.left = (h ? 118 : 66) + 'px';
    }
    function put() {
      if (!document.body) return;
      /* 왼쪽 아래 떠 있는 새로고침 · 「?」 · 목표/크레딧 단추는 모두 없앰(2026-11-20 대표 「왼쪽 하단에 BETA 제외 모두 없애 줘」) */
      ['ds-reload', 'ds-help', 'ds-eng'].forEach(function (id) { var x = document.getElementById(id); if (x) x.remove(); });
      /* 왼쪽 아래 「<」 뒤로가기 단추는 없앰(2026-11-20 대표 「예전에 만든 뒤로가기 버튼 다 없애」). 휴대폰 뒤로가기 · 화면 안 이동 기록(아래)은 그대로 */
      var b0 = document.getElementById('ds-back'); if (b0) b0.remove();
      if (!window.DS_BACK_BTN) return;
      var b = document.getElementById('ds-back');
      if (b) { if (b.parentNode !== document.body) document.body.appendChild(b); return; }
      b = document.createElement('button'); b.type = 'button'; b.id = 'ds-back'; b.setAttribute('aria-label', '뒤로가기');
      b.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 6l-6 6 6 6"/></svg>';
      b.addEventListener('click', function () {
        try { if (window.DS_BACK_GUARD && window.DS_BACK_GUARD()) return; } catch (x) {}
        /* 2026-11-15 고침(대표 지적 「뒤로가기 작동 안 됨」): 화면 안 이동 기록이 없을 때, 직전 화면이 로그인·바깥 사이트(구글 로그인 등)였으면
           history.back() 이 로그인 화면으로 갔다가 곧바로 이 화면으로 되돌아와 「안 눌리는」 것처럼 보였습니다. 그때는 홈으로 갑니다. */
        var depth = 0; try { depth = window.__dsBackDepth ? window.__dsBackDepth() : 0; } catch (x) {}
        if (depth > 0) { history.back(); return; }
        var ref = '', same = false; try { ref = document.referrer || ''; same = !!ref && new URL(ref).origin === location.origin; } catch (x) {}
        var bad = !same || /\/login\.html|[?&](code|access_token)=/.test(ref) || ref.split('#')[0] === location.href.split('#')[0];
        if (history.length > 1 && !bad) history.back(); else location.href = '/';
      });
      document.body.appendChild(b);
    }
    /* ---------- 화면 이동 기록: 탭·메뉴를 옮기거나 입력창(팝업)을 열면 브라우저 "이전 기록"을 한 칸 남겨서,
       뒤로가기(이 버튼·휴대폰 뒤로가기 제스처 모두)가 서비스를 통째로 나가 홈으로 가지 않고 직전 화면·팝업 닫기로 가게 합니다. ---------- */
    (function () {
      if (!history.pushState) return;
      var stack = [], restoring = false;
      var st0 = history.state && history.state.dsv;
      for (var z = 0; z < (st0 || 0); z++) stack.push({ t: 'stale' });   /* 새로고침 전에 쌓인 기록: 뒤로가기 때 자동으로 건너뜁니다 */
      window.__dsBackDepth = function () { return stack.length; };
      function push(e) { stack.push(e); try { history.pushState({ dsv: stack.length }, '', location.href); } catch (x) { stack.pop(); } }
      function tabInfo(t) {
        var lists = document.querySelectorAll('[role="tablist"]'), li = -1, ti = -1, sel = -1;
        for (var i = 0; i < lists.length; i++) if (lists[i].contains(t)) { li = i; break; }
        if (li < 0) return null;
        var tabs = lists[li].querySelectorAll('[role="tab"]');
        for (var j = 0; j < tabs.length; j++) { if (tabs[j] === t || tabs[j].contains(t)) ti = j; if (tabs[j].getAttribute('aria-selected') === 'true') sel = j; }
        return ti < 0 ? null : { li: li, ti: ti, sel: sel };
      }
      function curRoute() { var e = document.querySelector('[data-act="route"].on'); return e ? e.getAttribute('data-v') : null; }
      document.addEventListener('click', function (ev) {
        if (restoring) return;
        var tg = ev.target && ev.target.closest ? ev.target : null; if (!tg) return;
        var tab = tg.closest('[role="tab"]'), rt = tg.closest('[data-act="route"]');
        if (tab) {
          var ti = tabInfo(tab); if (!ti || ti.sel < 0 || ti.sel === ti.ti) return;
          setTimeout(function () {
            var l = document.querySelectorAll('[role="tablist"]')[ti.li], t = l && l.querySelectorAll('[role="tab"]')[ti.ti];
            if (t && t.getAttribute('aria-selected') === 'true') push({ t: 'tab', li: ti.li, ti: ti.sel });
          }, 60);
        } else if (rt) {
          var prev = curRoute(), v = rt.getAttribute('data-v'); if (!prev || prev === v) return;
          setTimeout(function () { if (curRoute() === v) push({ t: 'route', v: prev }); }, 60);
        }
      }, true);
      /* 팝업(입력창·시트) */
      function isDlg(n) { return n && n.nodeType === 1 && n.getAttribute && n.getAttribute('role') === 'dialog'; }
      /* 팝업이 닫히자마자 다른 팝업이 이어서 열리는 경우(예: 「삭제」→「정말 삭제하시겠습니까?」 확인창)에는
         이전 기록을 새로 쌓거나 되돌리지 않고 같은 칸을 이어서 씁니다. 그렇지 않으면 되돌리기와 겹쳐 새 팝업이 닫혀 버립니다. */
      function settle(e) {
        if (!e.closed) return;
        var i = stack.lastIndexOf(e);
        if (i === stack.length - 1) { stack.pop(); try { history.back(); } catch (x) {} }
      }
      new MutationObserver(function (ms) {
        ms.forEach(function (m) {
          m.addedNodes.forEach(function (n) {
            if (!isDlg(n) || restoring) return;
            var top = stack[stack.length - 1];
            if (top && top.t === 'dlg' && top.closed) { top.el = n; top.closed = false; } else push({ t: 'dlg', el: n });
          });
          m.removedNodes.forEach(function (n) {
            if (!isDlg(n)) return;
            var top = stack[stack.length - 1];
            if (top && top.t === 'dlg' && top.el === n) { top.closed = true; setTimeout(function () { settle(top); }, 80); }
          });
        });
      }).observe(document.documentElement, { childList: true, subtree: true });
      function undo(e) {
        if (e.t === 'stale') { setTimeout(function () { try { history.back(); } catch (x) {} }, 0); return; }
        restoring = true;
        try {
          if (e.t === 'tab') { var l = document.querySelectorAll('[role="tablist"]')[e.li], t = l && l.querySelectorAll('[role="tab"]')[e.ti]; if (t) t.click(); }
          else if (e.t === 'route') { var b = document.querySelector('[data-act="route"][data-v="' + e.v + '"]'); if (b) b.click(); }
          else if (e.t === 'dlg') {
            var el = e.el; if (!e.closed && el.isConnected) {
              el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
              setTimeout(function () {
                if (!el.isConnected) return;
                var c = el.querySelector('[data-m="cancel"],[data-close],.close,[aria-label="닫기"],[aria-label="Close"]');
                if (c) c.click(); else el.remove();
              }, 80);
            }
          }
        } catch (x) {}
        setTimeout(function () { restoring = false; }, 120);
      }
      window.addEventListener('popstate', function (ev) {
        var n = (ev.state && ev.state.dsv) || 0;
        while (stack.length > n) { var e = stack.pop(); undo(e); }
      });
    })();
    if (document.body) put(); else document.addEventListener('DOMContentLoaded', put);
    /* 화면이 다시 그려져 사라져도 복구(Asset 같은 앱이 body 를 바꾸는 경우) */
    setInterval(put, 2000);
    /* DS-REPORT: 실패 문구 옆 「가록팀에 보고하기」 (끄려면 이 줄과 datasmith-report.js 삭제) */
    if (!/^\/admin-/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '')) && !document.getElementById('ds-report-js') && !document.querySelector('script[src^="/datasmith-report.js"]')) { var rp = document.createElement('script'); rp.id = 'ds-report-js'; rp.src = '/datasmith-report.js?v=1'; rp.defer = true; document.head.appendChild(rp); }
  } catch (e) {}
})();
