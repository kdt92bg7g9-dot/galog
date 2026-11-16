/* 서비스 소개(welcome.html) 첫 화면 들어올 때 — 「한 줄 기록」을 짧은 움직임으로 먼저 보여 줍니다 (v3.34.1, 2026-11-15 대표 지시)
   · 순서: 「복잡하게 어디에 기록할지 고민하지 말고, / 그냥 한 줄로 말해 보세요.」 → 입력칸에 한 줄이 적히고 → 어디로 가는지 → 서비스 소개로 열림.
   · 한 번 열린 뒤에는(같은 창을 닫기 전까지) 다시 보여 주지 않습니다. 화면 아무 곳이나 누르거나 「건너뛰기」로 바로 넘어갑니다.
   · 움직임 줄이기 설정이면 보여 주지 않습니다. 예시 이름·금액은 꾸며 낸 것. 서버 호출 없음. */
(function () {
  'use strict';
  var H = document.documentElement;
  function done(ov) {
    H.classList.remove('wi-on');
    if (!ov) return;
    ov.classList.add('out'); setTimeout(function () { if (ov.parentNode) ov.parentNode.removeChild(ov); }, 650);
    try { var h1 = document.querySelector('.hero h1'); if (h1) h1.classList.add('wi-land'); } catch (e) {}
  }
  if (!H.classList.contains('wi-on')) return;
  var ov = document.createElement('div'); ov.id = 'wi'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', '한 줄 기록 소개');
  ov.innerHTML = '<div class="wi-c"><p class="wi-l1">복잡하게 어디에 기록할지 고민하지 말고,</p><p class="wi-l2">그냥 <b>한 줄로</b> 말해 보세요.</p>'
    + '<div class="wi-in" aria-hidden="true"><span class="wi-ty"></span><i>적기</i></div><p class="wi-out" aria-hidden="true"><em></em><span></span></p></div>'
    + '<button type="button" class="wi-skip">건너뛰기</button>';
  document.body.appendChild(ov);
  var T = [], ended = false;
  function at(ms, f) { T.push(setTimeout(f, ms)); }
  function end() { if (ended) return; ended = true; T.forEach(clearTimeout); try { sessionStorage.setItem('ds.wi', '1'); } catch (e) {} done(ov); }
  ov.addEventListener('click', end);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') end(); });
  var ty = ov.querySelector('.wi-ty'), out = ov.querySelector('.wi-out'), em = out.querySelector('em'), sp = out.querySelector('span');
  var EX = [['산책 시작', '반려동물', '산책 타이머를 바로 시작합니다', '#7FD1B9'], ['점심 9000원', '가계부', '지출 9,000원을 채워 둡니다', '#8FBFE3'], ['내일 3시 치과', '캘린더', '일정으로 넣을지 알림 메모지로 붙일지 묻습니다', '#C3B4F2']];
  function type(s, t0) { for (var i = 1; i <= s.length; i++) (function (n) { at(t0 + n * 95, function () { ty.textContent = s.slice(0, n); }); })(i); return t0 + s.length * 95; }
  at(100, function () { ov.classList.add('s1'); });
  at(1100, function () { ov.classList.add('s2'); });
  at(2200, function () { ov.classList.add('s3'); });
  var t = 2500;
  EX.forEach(function (x, i) {
    at(t, function () { out.classList.remove('on'); ty.textContent = ''; });
    t = type(x[0], t + 120);
    at(t + 250, function () { em.textContent = x[1]; sp.textContent = x[2]; out.style.setProperty('--c', x[3]); out.classList.add('on'); });
    t += i === EX.length - 1 ? 1500 : 1250;
  });
  at(t, end);
  at(15000, end);
})();
