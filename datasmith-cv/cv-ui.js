/* DATASMITH CV 모바일 내비게이션 (v2.28.0)
   · DATASMITH Asset과 동일한 방식으로 통일: 공통 상단바(#livera-cbar)의 햄버거(#cb-menu)로
     여는 왼쪽 슬라이드 드로어. 자체 .cv-burger 버튼은 제거했습니다(이중 햄버거 방지).
   · 동작: 햄버거 클릭(livera:drawer-toggle) → 토글 · 메뉴 링크 클릭 → 이동 후 자동 닫힘 ·
     바깥 영역(오버레이) 클릭 → 닫힘 · ESC → 닫힘 · 해시 이동 → 닫힘.
   · 레일(.rail)이 실제로 존재할 때만 html[data-livera-drawer="1"]을 설정해
     공통 상단바 햄버거를 표시합니다(로그인 전 게이트 화면에는 햄버거가 없습니다 — Asset과 동일). */
(function () {
  "use strict";
  function rail() { return document.querySelector(".rail"); }
  function ensure() {
    var r = rail();
    document.body.classList.toggle("has-rail", !!r);
    if (r) document.documentElement.setAttribute("data-livera-drawer", "1");
    else document.documentElement.removeAttribute("data-livera-drawer");
  }
  function toggle(open) {
    var next = open === undefined ? !document.body.classList.contains("cv-drawer-open") : open;
    document.body.classList.toggle("cv-drawer-open", next);
  }
  document.addEventListener("livera:drawer-toggle", function () { toggle(); });
  document.addEventListener("click", function (e) {
    var t = e.target;
    if (!document.body.classList.contains("cv-drawer-open")) return;
    if (t.closest && t.closest(".rail__nav a")) { toggle(false); return; }
    if (!t.closest || (!t.closest(".rail") && !t.closest("#cb-menu"))) toggle(false);
  }, true);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") toggle(false); });
  window.addEventListener("hashchange", function () { toggle(false); });
  new MutationObserver(function () { requestAnimationFrame(ensure); }).observe(document.documentElement, { childList: true, subtree: true });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ensure); else ensure();
})();
