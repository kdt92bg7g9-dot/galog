/* 서비스 소개(welcome.html) — 「DATASMITH 공방」 소개 구역 (v3.19.4, 2026-11-14 대표 지시: 기록을 재밌게 할 수 있다는 점 강조)
   · 실제 공방 그림 엔진(/workshop/ws-engine.js)으로 추구미 12가지를 차례로 보여 주고, 빈 칸을 누르면 아바타가 걸어갑니다.
   · 로그인·서버 호출 없음. 화면 밖이면 멈추고, 움직임 줄이기 설정이면 그림만 보여 줍니다. */
(function () {
  'use strict';
  var box = document.getElementById('wsx'); if (!box) return;
  var NAMES = { asset: '가계부', pet: '반려동물', cv: '이력서', workout: '운동', envelope: '경조사', business: '매출·손익', project: '계획서', pc: '내 컴퓨터', cal: '캘린더', community: '커뮤니티', memo: '메모판', diary: '다이어리' };
  /* 홈 공방과 같은 모양(2026-11-15): 이름표 대신 색 점 + 작고 흐린 이름(겹쳐도 읽히게) */
  var DOT = { asset: '#8FBFE3', pet: '#7FD1B9', cv: '#C0CE7A', workout: '#F0A58F', envelope: '#D79AAE', business: '#E8B04B', project: '#9AA6F2', cal: '#62D2E6', community: '#E68AD8', diary: '#F4F3EF', pc: '#A9A8A3', memo: '#F7E08A' };   /* 2026-11-16 대표 지시: 같은 색이던 캘린더·커뮤니티·다이어리·내 컴퓨터를 서로 다른 색으로 */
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
        if (s2 !== sig) { sig = s2; lb.innerHTML = A.map(function (a) { return '<span style="--c:' + (DOT[a.s] || '#C3B4F2') + '"><i></i><em>' + esc(NAMES[a.s]) + '</em></span>'; }).join(''); }
        for (var i = 0; i < A.length; i++) { var el = lb.children[i]; el.style.left = (A[i].x + cv.offsetLeft).toFixed(0) + 'px'; el.style.top = (A[i].y + cv.offsetTop).toFixed(0) + 'px'; }
        /* 이름끼리 겹치면 뒤에 오는 이름은 숨기고 점만 둡니다(점을 누르지 않아도 화면이 어지럽지 않게) */
        var R = [], D = [].map.call(lb.querySelectorAll('i'), function (x) { return x.getBoundingClientRect(); });
        for (var j = 0; j < lb.children.length; j++) {
          var em = lb.children[j].querySelector('em'); if (!em) continue; em.style.visibility = '';
          var r = em.getBoundingClientRect(), hit = R.some(function (q) { return r.left < q.right + 2 && q.left < r.right + 2 && r.top < q.bottom + 1 && q.top < r.bottom + 1; }) || D.some(function (q, k) { return k !== j && r.left < q.right + 5 && q.left - 5 < r.right && r.top < q.bottom + 5 && q.top - 5 < r.bottom; });
          if (hit) em.style.visibility = 'hidden'; else R.push(r);
        }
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
