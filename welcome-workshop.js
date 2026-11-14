/* 서비스 소개(welcome.html) — 「DATASMITH 공방」 소개 구역 (v3.19.4, 2026-11-14 대표 지시: 기록을 재밌게 할 수 있다는 점 강조)
   · 실제 공방 그림 엔진(/workshop/ws-engine.js)으로 추구미 12가지를 차례로 보여 주고, 빈 칸을 누르면 아바타가 걸어갑니다.
   · 로그인·서버 호출 없음. 화면 밖이면 멈추고, 움직임 줄이기 설정이면 그림만 보여 줍니다. */
(function () {
  'use strict';
  var box = document.getElementById('wsx'); if (!box) return;
  var NAMES = { asset: '가계부', pet: '반려동물', cv: '이력서', workout: '운동', envelope: '경조사', business: '매출·손익', pc: '내 컴퓨터', cal: '캘린더', community: '커뮤니티' };
  var still = false; try { still = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
  function load(src) { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var started = false;
  function boot() {
    if (started) return; started = true;
    load('/workshop/ws-catalog.js').then(function () { return load('/workshop/ws-engine.js'); }).then(function () {
      var C = window.WS_CAT, E = window.WS_ENGINE, cv = box.querySelector('canvas'), lb = box.querySelector('.wsx-lb'), chips = document.getElementById('wsx-th'), cap = document.getElementById('wsx-cap');
      var st = new E.Stage(cv, { maxW: 620 }), cur = 0, auto = !still, timer = 0, sig = '';
      var TH = C.THEMES.filter(function (t) { return !t.a; }); chips.innerHTML = TH.map(function (t, i) { return '<button type="button" data-i="' + i + '" aria-pressed="' + (i === 0) + '">' + esc(t.n) + '</button>'; }).join('');
      function labels() {
        var A = st.anchors(), s2 = A.map(function (a) { return a.s; }).join(',');
        if (s2 !== sig) { sig = s2; lb.innerHTML = A.map(function (a) { return '<span>' + esc(NAMES[a.s]) + '</span>'; }).join(''); }
        var ys = E.spread ? E.spread(A.map(function (x, i) { var e = lb.children[i]; return { x: x.x, y: x.y, w: e ? e.offsetWidth : 60, h: e ? e.offsetHeight : 22 }; })) : A.map(function (x) { return x.y; }); A = A.map(function (x, i) { return { s: x.s, x: x.x, y: ys[i] }; });
        for (var i = 0; i < A.length; i++) { var el = lb.children[i]; el.style.left = (A[i].x + cv.offsetLeft).toFixed(0) + 'px'; el.style.top = (A[i].y + cv.offsetTop).toFixed(0) + 'px'; }
      }
      function show(i) {
        cur = i; var t = TH[i];
        st.set(C.defaultLayout(t.k), C.defaultAvatar(t.k)); labels();
        cap.textContent = t.n + ' — ' + t.d;
        chips.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(+b.getAttribute('data-i') === i)); });
      }
      function next() { clearTimeout(timer); if (!auto) return; timer = setTimeout(function () { show((cur + 1) % TH.length); next(); }, 5200); }
      chips.addEventListener('click', function (e) { var b = e.target.closest('[data-i]'); if (!b) return; auto = false; clearTimeout(timer); show(+b.getAttribute('data-i')); });
      st.onTap(function (h) {
        if (!h) return; auto = false; clearTimeout(timer);
        if (h.type === 'item' && h.d && (h.d.s || h.d.walk)) { var s = h.d.s || 'pet'; cap.textContent = '로그인하면 이 물건을 눌러 ' + NAMES[s] + '(으)로 바로 갑니다'; return; }
        if (h.type === 'avatar') { cap.textContent = '아바타의 머리·옷·앞치마·모자를 직접 고릅니다'; return; }
        if (h.type === 'tile' && st.walkTo) st.walkTo(h.x, h.y);
      });
      st.onRender(labels);
      show(0);
      if (still) return;
      var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) { es.forEach(function (en) { if (en.isIntersecting) { st.start(); next(); } else { st.stop(); clearTimeout(timer); } }); }, { threshold: 0.15 }) : null;
      if (io) io.observe(box); else { st.start(); next(); }
    }).catch(function () { box.closest('section').hidden = true; });
  }
  if ('IntersectionObserver' in window) { var pre = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { pre.disconnect(); boot(); } }, { rootMargin: '400px' }); pre.observe(box); } else boot();
})();
