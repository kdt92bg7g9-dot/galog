/**/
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
        /**/
        /**/
        + 'footer a,.foot a,.ds-foot a{position:relative}footer a::before,.foot a::before,.ds-foot a::before{content:"";position:absolute;inset:-10px -4px}'
        + 'body::after{content:"";display:block;height:calc(72px + env(safe-area-inset-bottom));pointer-events:none}';
      (document.head || document.documentElement).appendChild(st);
    }
    /**/
    function putReload() {
      if (!document.body) return;
      var r = document.getElementById('ds-reload');
      if (!r) {
        r = document.createElement('button'); r.type = 'button'; r.id = 'ds-reload'; r.setAttribute('aria-label', '새로고침'); r.title = '새로고침';
        r.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v5h-5"/></svg>';
        r.addEventListener('click', function () {
          try { var a = document.activeElement; if (a && /^(INPUT|TEXTAREA)$/.test(a.tagName) && a.value && !window.confirm('적어 둔 내용이 사라질 수 있습니다. 새로고침하시겠습니까?')) return; } catch (x) {}
          location.reload();
        });
        document.body.appendChild(r);
      }
      if (r.parentNode !== document.body) document.body.appendChild(r);
      var h = document.getElementById('ds-help'); r.style.left = (h ? 118 : 66) + 'px';
    }
    function put() {
      if (!document.body) return;
      putReload();
      var b = document.getElementById('ds-back');
      if (b) { if (b.parentNode !== document.body) document.body.appendChild(b); return; }
      b = document.createElement('button'); b.type = 'button'; b.id = 'ds-back'; b.setAttribute('aria-label', '뒤로가기');
      b.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 6l-6 6 6 6"/></svg>';
      b.addEventListener('click', function () {
        try { if (window.DS_BACK_GUARD && window.DS_BACK_GUARD()) return; } catch (x) {}
        /**/
        var depth = 0; try { depth = window.__dsBackDepth ? window.__dsBackDepth() : 0; } catch (x) {}
        if (depth > 0) { history.back(); return; }
        var ref = '', same = false; try { ref = document.referrer || ''; same = !!ref && new URL(ref).origin === location.origin; } catch (x) {}
        var bad = !same || /\/login\.html|[?&](code|access_token)=/.test(ref) || ref.split('#')[0] === location.href.split('#')[0];
        if (history.length > 1 && !bad) history.back(); else location.href = '/';
      });
      document.body.appendChild(b);
    }
    /**/
    (function () {
      if (!history.pushState) return;
      var stack = [], restoring = false;
      var st0 = history.state && history.state.dsv;
      for (var z = 0; z < (st0 || 0); z++) stack.push({ t: 'stale' });   /**/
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
      /**/
      function isDlg(n) { return n && n.nodeType === 1 && n.getAttribute && n.getAttribute('role') === 'dialog'; }
      /**/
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
    /**/
    setInterval(function () { if (!document.getElementById('ds-back') || !document.getElementById('ds-reload')) put(); else putReload(); }, 2000);
    /**/
    if (!/^\/admin-/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '')) && !document.getElementById('ds-report-js')) { var rp = document.createElement('script'); rp.id = 'ds-report-js'; rp.src = '/en/datasmith-report.js?v=1'; rp.defer = true; document.head.appendChild(rp); }
  } catch (e) {}
})();
