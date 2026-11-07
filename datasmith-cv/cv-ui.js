/* DATASMITH CV 모바일 내비게이션 (v2.28.1)
   · DATASMITH Asset과 동일한 방식으로 통일: 공통 상단바(#livera-cbar)의 햄버거(#cb-menu)로
     여는 왼쪽 슬라이드 드로어. 자체 햄버거·펼치기 토글은 사용하지 않습니다.
   · CV의 두 내비 모두 드로어 대상 — 열람 화면의 .rail, 관리(편집) 화면의 .admin .side.
     어느 화면이든 내비가 있으면 html[data-livera-drawer="1"]을 설정해 상단바 햄버거를 표시합니다.
   · 동작: 햄버거 클릭(livera:drawer-toggle) → 토글 · 메뉴 항목 클릭 → 이동 후 자동 닫힘 ·
     바깥 영역(오버레이) 클릭 → 닫힘 · ESC → 닫힘 · 해시 이동 → 닫힘. */
(function () {
  "use strict";
  function nav() { return document.querySelector(".rail") || document.querySelector(".admin .side"); }
  function ensure() {
    var r = nav();
    document.body.classList.toggle("has-rail", !!document.querySelector(".rail"));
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
    if (t.closest && (t.closest(".rail__nav a") || t.closest(".side__nav button"))) { toggle(false); return; }
    if (!t.closest || (!t.closest(".rail") && !t.closest(".admin .side") && !t.closest("#cb-menu"))) toggle(false);
  }, true);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") toggle(false); });
  window.addEventListener("hashchange", function () { toggle(false); });
  new MutationObserver(function () { requestAnimationFrame(ensure); }).observe(document.documentElement, { childList: true, subtree: true });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ensure); else ensure();
})();

/* v2.34.2: 표(.codetable)를 카드로 보여주기 위해 각 셀에 열 이름(data-label)을 붙입니다 — 렌더링 코드는 그대로. */
(function () {
  "use strict";
  var busy = false;
  function label() {
    if (busy) return; busy = true;
    try {
      var tables = document.querySelectorAll(".codetable");
      for (var i = 0; i < tables.length; i++) {
        var heads = [].map.call(tables[i].querySelectorAll("thead th"), function (h) { return (h.textContent || "").trim(); });
        var rows = tables[i].querySelectorAll("tbody tr");
        for (var r = 0; r < rows.length; r++) {
          var cells = rows[r].children;
          for (var c = 0; c < cells.length; c++) {
            if (cells[c].getAttribute("data-label") === null) cells[c].setAttribute("data-label", heads[c] || "");
          }
        }
      }
    } catch (e) {}
    busy = false;
  }
  new MutationObserver(function () { requestAnimationFrame(label); }).observe(document.documentElement, { childList: true, subtree: true });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", label); else label();
})();
