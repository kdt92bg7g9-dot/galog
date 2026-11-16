/**/
(function () {
  "use strict";
  function nav() { return document.querySelector(".rail") || document.querySelector(".admin .side"); }
  function ensure() {
    var r = nav();
    document.body.classList.toggle("has-rail", !!document.querySelector(".rail"));
    if (r) document.documentElement.setAttribute("data-ds-drawer", "1");
    else document.documentElement.removeAttribute("data-ds-drawer");
  }
  function toggle(open) {
    var next = open === undefined ? !document.body.classList.contains("cv-drawer-open") : open;
    document.body.classList.toggle("cv-drawer-open", next);
  }
  document.addEventListener("datasmith:drawer-toggle", function () { toggle(); });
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

/**/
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
