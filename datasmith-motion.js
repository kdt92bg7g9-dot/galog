/* 가록 모션 — 등장 순서(--i)와 탭 이동 효과. 본체 CSS: /datasmith-motion.css. 「동작 줄이기」 설정이면 아무것도 하지 않음. */
(function () {
  try {
    if (window.__dsMotion) return; window.__dsMotion = 1;
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var root = document.documentElement;
    var SEL = '.card,.sec-head,.sf-tile,.mi-bowl,.stat-card,.kpi,.tile';
    var ENTER_MS = 1600, NAV_MS = 450, entering = true, idx = 0, navAt = 0;

    function tag(el) { if (el.style && !el.style.getPropertyValue('--i')) { el.style.setProperty('--i', Math.min(idx++, 10)); later(el); nums(el); } }
    function tagAll(scope) { var list = scope.querySelectorAll ? scope.querySelectorAll(SEL + ',main>*') : []; for (var i = 0; i < list.length; i++) tag(list[i]); }

    /* 탭·메뉴를 눌렀을 때: 그 직후 새로 그려지는 카드에만 올라오는 효과를 붙임(저장·자동 새로고침으로 다시 그려질 때는 안 움직임) */
    var NAV_SEL = '[data-act="route"],[role="tab"],.tab,[data-tab],.seg button,.rail button,.rail a,.side a,.menu a';
    document.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target.closest(NAV_SEL) : null;
      if (t) { navAt = Date.now(); idx = 0; }
    }, true);

    function animIn(el) {
      if (!el.classList || el.classList.contains('ds-m-in')) return;
      el.style.setProperty('--i', Math.min(idx++, 10)); el.classList.add('ds-m-in'); nums(el);
      el.addEventListener('animationend', function f() { el.classList.remove('ds-m-in'); el.removeEventListener('animationend', f); });
    }
    /* ===== 놀이(2026-11-18 대표 지시 「애니메이션을 골고루」) — 본체 CSS 의 6) 과 짝 ===== */
    /* (가) 숫자가 0에서 올라감: 처음 열 때 · 탭을 옮겼을 때 새로 그려진 숫자 칸만. 시계(1:30) · 분수(3/5)처럼 숫자 하나가 아닌 글은 건드리지 않고, 도중에 값이 바뀌면 바로 멈춤 */
    var NUM_SEL = '.kpi .v,.kpi .n,.stat-card .v,.stat-card .n,.tile .v,.big.num,.os-num,.mi-num';
    function nums(scope) {
      try {
        var l = scope.matches && scope.matches(NUM_SEL) ? [scope] : (scope.querySelectorAll ? scope.querySelectorAll(NUM_SEL) : []);
        for (var i = 0; i < l.length; i++) countUp(l[i]);
      } catch (e) {}
    }
    function countUp(el) {
      if (el.__dsNum || el.childElementCount) return; var txt = el.textContent || '';
      var m = /^(\s*[^\d\s:\/]{0,2})(\d[\d,]*)(\.\d+)?([^\d:\/]{0,8})$/.exec(txt); if (!m) return;
      var to = parseFloat((m[2] + (m[3] || '')).replace(/,/g, '')); if (!(to > 0) || to > 1e12) return;
      var dec = m[3] ? m[3].length - 1 : 0, comma = m[2].indexOf(',') >= 0, t0 = 0, last = '';
      el.__dsNum = 1;
      function fmt(v) { var s = dec ? v.toFixed(dec) : String(Math.round(v)); if (comma) { var p = s.split('.'); p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ','); s = p.join('.'); } return m[1] + s + m[4]; }
      function step(ts) {
        if (!el.isConnected) return; if (last && el.textContent !== last) return;   /* 그사이 값이 바뀌었으면 손대지 않음 */
        if (!t0) t0 = ts; var k = Math.min(1, (ts - t0) / 620), e = 1 - Math.pow(1 - k, 3);
        last = k >= 1 ? txt : fmt(to * e); el.textContent = last;
        if (k < 1) requestAnimationFrame(step);
      }
      last = fmt(0); el.textContent = last; requestAnimationFrame(step);
    }
    /* (나) 화면 아래쪽 카드는 스크롤해서 보일 때 떠오름 */
    var io = null, waitN = 0;
    try { if ('IntersectionObserver' in window) io = new IntersectionObserver(function (es) { for (var i = 0; i < es.length; i++) if (es[i].isIntersecting) show(es[i].target); }, { rootMargin: '0px 0px -8% 0px' }); } catch (e) {}
    function show(el) { if (!el.classList.contains('ds-m-wait')) return; el.classList.remove('ds-m-wait'); if (io) io.unobserve(el); idx = 0; animIn(el); }
    function showAll() { var l = document.querySelectorAll('.ds-m-wait'); for (var i = 0; i < l.length; i++) { l[i].classList.remove('ds-m-wait'); if (io) io.unobserve(l[i]); } }
    function later(el) {
      if (!io || !entering || waitN > 40 || !el.matches || !el.matches(SEL)) return;
      var r = el.getBoundingClientRect(); if (!(r.top > (window.innerHeight || 0) + 40) || !r.height) return;
      waitN++; el.classList.add('ds-m-wait'); io.observe(el);
    }
    setTimeout(showAll, 6000); window.addEventListener('beforeprint', showAll);
    /* (다) 누른 것이 통 튀고, 누른 자리에서 고리가 번짐. 화면이 다시 그려져도 같은 자리의 단추를 찾아 튕김 */
    var TAP_SEL = 'button,.btn,.chip,[role=button],[role=tab],[role=radio],a.card,.tile,.sf-tile', tapAt = 0;
    document.addEventListener('click', function (e) {
      if (e.isTrusted === false || !e.target || !e.target.closest) return;
      var t = e.target.closest(TAP_SEL); if (!t || t.disabled) return;
      var now = Date.now(); if (now - tapAt < 120) return; tapAt = now;
      var x = e.clientX, y = e.clientY; if (!x && !y) { var r0 = t.getBoundingClientRect(); x = r0.left + r0.width / 2; y = r0.top + r0.height / 2; }
      var rp = document.createElement('i'); rp.className = 'ds-m-rip'; rp.setAttribute('aria-hidden', 'true'); rp.style.translate = x + 'px ' + y + 'px'; document.body.appendChild(rp);
      setTimeout(function () { rp.remove(); }, 560);
      setTimeout(function () {
        var el = t.isConnected ? t : null;
        if (!el) { var at = document.elementFromPoint(x, y); el = at && at.closest ? at.closest(TAP_SEL) : null; }
        if (!el || el.classList.contains('ds-m-tap')) return;
        el.classList.add('ds-m-tap'); setTimeout(function () { el.classList.remove('ds-m-tap'); }, 380);
      }, 40);
    }, true);
    /* (라) 저장 · 기록에 성공했다는 알림 글이 뜨면 그 옆에서 작은 빛이 튐(실패 알림에는 안 함) */
    var OKTXT = /(저장|기록|추가|등록|완료|붙였|바꿨|보냈|담았)[가-힣 ]{0,6}(습니다|했어요|됐습니다)|\b(Saved|Added|Recorded|Done|Updated|Sent)\b/, BADTXT = /못했|실패|오류|없습니다|확인해|다시|couldn|failed|error/i, spkAt = 0;
    function isToast(n) { return n && n.nodeType === 1 && (n.id === 'toast' || n.id === 'os-toast' || (n.classList && n.classList.contains('toast'))); }
    function spark(n) {
      return;   /* 2026-11-22 대표 「로딩 애니메이션 안 보이게」: 저장 알림 옆에 튀던 점은 로딩처럼 보여 끔(다시 켤 때 이 줄만 지움) */
      try {
        var now = Date.now(); if (now - spkAt < 900) return;
        var txt = (n.textContent || '').trim(); if (!txt || !OKTXT.test(txt) || BADTXT.test(txt) || /err|bad|dng|warn/.test(String(n.className || ''))) return;
        var r = n.getBoundingClientRect(); if (!r.width || !r.height) return; spkAt = now;
        var box = document.createElement('i'); box.setAttribute('aria-hidden', 'true'); box.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;pointer-events:none;z-index:2147483600';
        for (var i = 0; i < 10; i++) { var a = Math.PI * (1 + i / 9), d = 34 + (i % 3) * 16, s = document.createElement('i'); s.className = 'ds-m-spk'; s.style.translate = '0 0'; s.style.left = (r.left + r.width * (0.15 + 0.7 * i / 9)) + 'px'; s.style.top = r.top + 'px'; s.style.setProperty('--dx', Math.round(Math.cos(a) * d * 0.5) + 'px'); s.style.setProperty('--dy', Math.round(Math.sin(a) * d) + 'px'); s.style.animationDelay = (i % 4) * 30 + 'ms'; box.appendChild(s); }
        document.body.appendChild(box); setTimeout(function () { box.remove(); }, 1000);
      } catch (e) {}
    }
    var tmo = new MutationObserver(function (ms) { for (var i = 0; i < ms.length; i++) { var t = ms[i].target; if (t && t.nodeType === 3) t = t.parentNode; while (t && t !== document.body && !isToast(t)) t = t.parentNode; if (isToast(t)) { setTimeout(spark, 60, t); return; } for (var j = 0; j < ms[i].addedNodes.length; j++) if (isToast(ms[i].addedNodes[j])) { setTimeout(spark, 60, ms[i].addedNodes[j]); return; } } });
    function watchToast() { if (document.body) tmo.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class', 'hidden'] }); }
    if (document.body) watchToast(); else document.addEventListener('DOMContentLoaded', watchToast);

    var mo = new MutationObserver(function (muts) {
      var nav = Date.now() - navAt < NAV_MS;
      if (!entering && !nav) return;
      for (var i = 0; i < muts.length; i++) {
        var a = muts[i].addedNodes;
        for (var j = 0; j < a.length; j++) {
          var n = a[j]; if (n.nodeType !== 1) continue;
          if (entering && !nav) { if (n.matches && n.matches(SEL)) tag(n); if (n.querySelectorAll) tagAll(n); continue; }
          if (n.matches && n.matches(SEL)) animIn(n);
          if (n.querySelectorAll) { var l = n.querySelectorAll(SEL); for (var k = 0; k < l.length; k++) animIn(l[k]); }
        }
      }
    });
    /* 처음 열 때: 열린 직후 1.6초 동안만 등장 효과를 켜고, 그 사이 새로 생기는 카드(데이터가 늦게 오는 서비스)에도 차례를 줌 */
    root.classList.add('ds-m-enter');
    function startEnter() { tagAll(document); }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startEnter); else startEnter();
    setTimeout(function () { entering = false; root.classList.remove('ds-m-enter'); }, ENTER_MS);

    function watch() { if (document.body) mo.observe(document.body, { childList: true, subtree: true }); }
    if (document.body) watch(); else document.addEventListener('DOMContentLoaded', watch);
  } catch (e) {}
})();
