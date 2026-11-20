/* 로그인하지 않으면 로그인 화면으로(2026-11-20 대표 지시 「서비스 안 화면은 무조건 로그인 화면으로」).
   로그인 없이 여는 화면은 소개 · 약관 · 처리방침 · 로그인 · 회원 탈퇴 안내 · 수신 거부 · 이력서 공유 보기뿐 — 그 화면에는 이 파일을 싣지 않습니다.
   이 기기의 로그인 정보만 봅니다(기록 자체는 서버가 계정마다 따로 지킵니다). */
(function () {
  try {
    for (var i = 0; i < localStorage.length; i++) if (/^sb-.*-auth-token$/.test(localStorage.key(i))) return;
  } catch (e) {}
  var p = location.pathname, pre = /^\/(kr|en)\//.test(p) ? p.slice(0, 3) : '';
  location.replace(pre + '/login.html?next=' + encodeURIComponent(p + location.search + location.hash));
})();
