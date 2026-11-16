/**/
(function () {
  'use strict';
  var box = document.querySelector('#oneline .ol-demo'); if (!box) return;
  var EX = [
    ['보리 얼굴 긁음', 'Pets', '보리의 행동 기록 — 긁기 · 얼굴', 'var(--pet)'],
    ['산책 시작', 'Pets', '산책 타이머를 바로 시작합니다', 'var(--pet)'],
    ['등 운동 시작', 'Workouts', '저장해 둔 등 루틴으로 바로 시작합니다', 'var(--wk)'],
    ['매출 100만원', '사업', '오늘 매출로 바로 저장합니다', 'var(--biz)'],
    ['점심 9000원', 'Budget', '지출 9,000원 칸을 채워 둡니다', 'var(--asset)'],
    ['내일 3시 치과', '고르기', '캘린더 일정으로 넣을지, 알림 메모지로 붙일지 묻습니다', 'var(--lav)'],
    ['축의금 10만원', 'Life events', '보낸 경조사비 10만 원을 채워 둡니다', 'var(--envelope)'],
    ['오늘 기분 좋음', '다이어리', '오늘의 한 장에 기분과 한 줄을 남깁니다', 'var(--lav)']
  ];
  var ty = box.querySelector('.ol-ty'), out = box.querySelector('.ol-out'), sv = box.querySelector('.ol-svc'), wh = box.querySelector('.ol-what'), ex = box.querySelector('.ol-ex');
  var still = false; try { still = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
  ex.innerHTML = EX.map(function (x, i) { return '<button type="button" role="listitem" data-i="' + i + '" aria-pressed="false">' + x[0] + '</button>'; }).join('');
  var k = 0, T = 0, auto = !still, vis = false;
  function mark(i) { [].forEach.call(ex.children, function (b) { b.setAttribute('aria-pressed', String(+b.getAttribute('data-i') === i)); }); }
  function result(i) { var x = EX[i]; out.style.setProperty('--c', x[3]); sv.textContent = x[1]; wh.textContent = x[2]; out.classList.add('on'); }
  function show(i, typed) {
    clearTimeout(T); k = i; mark(i); out.classList.remove('on');
    var s = EX[i][0];
    if (!typed) { ty.textContent = s; result(i); return; }
    var n = 0; ty.textContent = '';
    (function step() { ty.textContent = s.slice(0, ++n); if (n < s.length) T = setTimeout(step, 115); else T = setTimeout(function () { result(i); if (auto && vis) T = setTimeout(function () { show((k + 1) % EX.length, true); }, 2300); }, 420); })();
  }
  ex.addEventListener('click', function (e) { var b = e.target.closest('[data-i]'); if (!b) return; auto = false; show(+b.getAttribute('data-i'), !still); });
  if (still || !('IntersectionObserver' in window)) { show(0, false); return; }
  show(0, false);
  new IntersectionObserver(function (es) { es.forEach(function (en) { vis = en.isIntersecting; if (vis && auto) show(k, true); else if (!vis) clearTimeout(T); }); }, { threshold: 0.3 }).observe(box);
})();
