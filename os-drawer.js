/* DATASMITH 홈 Drawer (v2.34.3) — ☰ → 왼쪽 슬라이드 Drawer + 오버레이. Asset·Pet·CV 와 같은 규격/동작.
   · 서비스 전환(홈·Asset·Pet·CV)은 global-nav.js 의 window.DS_SERVICES 를 공유합니다.
   · 열기/닫기: ☰ 클릭 · 오버레이 클릭 · ESC · 항목 선택 · 알림/설정/검색은 기존 패널 버튼을 그대로 호출 (기능 로직 무변경) */
(function () {
  "use strict";
  var SVC = (window.DS_SERVICES || []);
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function open(on) {
    var next = on === undefined ? !document.body.classList.contains("os-drawer-open") : on;
    document.body.classList.toggle("os-drawer-open", next);
    var d = $("os-drawer"), ov = $("os-drawer-ov"), m = $("os-menu");
    if (d) d.setAttribute("aria-hidden", next ? "false" : "true");
    if (ov) ov.hidden = !next;
    if (m) m.setAttribute("aria-expanded", next ? "true" : "false");
    var sl = $("os-slash"); if (sl) sl.setAttribute("aria-expanded", next ? "true" : "false");
    if (next) { syncTier(); var mail = ($("os-bmail") || {}).textContent; if ($("os-drawer-mail") && mail) $("os-drawer-mail").textContent = mail; }
  }
  function syncTier() {
    var t = $("os-tierbadge"), d = $("os-drawer-tier");
    if (t && d) { var v = (t.textContent || "").trim(); d.textContent = v; d.hidden = !v || v === "-"; }
  }
  function build() {
    var nav = $("os-drawer-nav"); if (!nav) return;
    var h = '<div class="dr-t">Services</div>'
      + '<a href="/" class="on" aria-current="page" data-close="1"><i class="dot" style="background:#F4F3EF"></i><span>Home<span class="dr-sub">내 서비스 모아 보기</span></span></a>'
      + (window.DS_GROUPS ? window.DS_GROUPS(SVC) : [{ cat: null, items: SVC.filter(function (x) { return x.key !== "home"; }) }]).map(function (g) {
        return (g.cat ? '<div class="dr-g" style="display:flex;align-items:baseline;gap:6px;padding:10px 12px 4px;font-size:11px;font-weight:700;letter-spacing:.04em;opacity:.85">' + esc(g.cat.name) + '</div>' : '')
          + g.items.map(function (x) { return '<a href="' + esc(x.url) + '"><i class="dot" style="background:' + esc(x.dark) + '"></i><span>' + esc(x.name) + '<span class="dr-sub">' + esc(x.desc) + '</span></span></a>'; }).join("");
      }).join("")
      /* 2026-11-17 대표 지시: 커뮤니티는 혼자 선 메뉴가 아니라 「함께」 묶음의 내 공방 아래로. 캘린더·메모지는 서비스가 아니라 「기본 도구」. */
      + '<div class="dr-t" style="margin-top:8px">기본 도구</div>'
      + '<a href="/?cal=1"><i class="dot" style="background:#62D2E6"></i><span>캘린더<span class="dr-sub">모든 서비스의 일정을 한곳에서</span></span></a>'
      + '<a href="/diary/"><i class="dot" style="background:#F7E08A"></i><span>메모지<span class="dr-sub">붙여 둔 메모와 알림을 한곳에서</span></span></a>'
      + '<div class="dr-t" style="margin-top:8px">함께</div>'
      + '<a href="/workshop/"><i class="dot" style="background:#C3B4F2"></i><span>내 공방<span class="dr-sub">기록으로 꾸미는 나의 방</span></span></a>'
      + '<a href="/community/" style="padding-left:34px"><span>커뮤니티<span class="dr-sub">회원끼리 이야기 나누는 곳</span></span></a>'
      + '<a href="/family/" style="padding-left:34px"><span>가족 공간<span class="dr-sub">가족과 함께 보는 일정·기록</span></span></a>'
      + '<div class="dr-t" style="margin-top:8px">Shortcuts</div>'
      + '<a href="/account.html"><span>계정 설정</span></a>'
      + '<a href="/consulting.html"><span>컨설팅 문의<span class="dr-sub">Business 시작·데이터 옮기기 컨설팅</span></span></a>'
      + '<div class="dr-foot" data-ds-links><a href="/brand.html">BI/CI 소개</a><a href="/policies/privacy.html">개인정보 처리방침</a><a href="/policies/terms.html">이용약관</a><a href="/policies/community.html">커뮤니티 정책</a><a href="/version.html">버전 관리</a></div>'
      + '<div class="ds-biz" style="padding:10px 8px 0;font-size:10px;line-height:1.8;color:var(--mid);word-break:keep-all">이메일 : <a href="mailto:admin@datasmith.co.kr?subject=%5BDATASMITH%20%EB%AC%B8%EC%9D%98%5D&body=%EB%AC%B8%EC%9D%98%20%EB%82%B4%EC%9A%A9%EC%9D%84%20%EC%A0%81%EC%96%B4%20%EC%A3%BC%EC%84%B8%EC%9A%94.%0A%0A%E2%80%94%20%EA%B0%80%EC%9E%85%ED%95%9C%20%EC%9D%B4%EB%A9%94%EC%9D%BC%3A%20%0A%E2%80%94%20%EC%9D%B4%EC%9A%A9%20%EC%A4%91%EC%9D%B8%20%EC%84%9C%EB%B9%84%EC%8A%A4%3A%20" style="color:inherit!important;text-decoration:underline;font:inherit!important;display:inline!important;padding:0!important;margin:0!important;min-height:0!important;width:auto!important;border:0!important;letter-spacing:inherit!important">admin@datasmith.co.kr</a><br>대표자 : 현기범<b style="display:block;margin-top:.8em;font-weight:700;color:var(--white,var(--ink,#F4F3EF))">DATASMITH는 현재 베타 서비스로 무료 제공 중이며, 사업자등록·통신판매업 신고를 마치면 사업자 정보를 이곳에 기재합니다.</b></div>';
    nav.innerHTML = h;
  }
  function init() {
    build();
    var m = $("os-menu"); if (m) m.addEventListener("click", function () { open(); });
/* 왼쪽 메뉴는 쓰지 않아요(대표 지시 2026-11-11, 스테이징). 「/」는 로고로만 남기고, 누르면 홈 맨 위로 갑니다. 되살리려면 이 줄과 CSS 의 #os-drawer 숨김을 지웁니다 */
    /* v3.36.2(대표 지적): 홈 위쪽 「/」도 다른 화면처럼 펜이 되어 물결을 씁니다 — 처음 한 번, 마우스 올림·선택 때, 손가락 기기는 12초마다 */
    (function pen() {
      var b = $("os-slash"); if (!b) return;
      if (!window.DS_PEN) { if ((pen.n = (pen.n || 0) + 1) < 40) setTimeout(pen, 100); return; }
      b.innerHTML = window.DS_PEN(36);
      function play() { var e = b.querySelector(".ds-pen"); if (e && window.DS_PEN_PLAY) window.DS_PEN_PLAY(e); }
      setTimeout(play, 700); b.addEventListener("mouseenter", play); b.addEventListener("focus", play);
      try { if (matchMedia("(hover:none)").matches) setInterval(function () { if (!document.hidden) play(); }, 12000); } catch (e) {}
    })();
    var sl = $("os-slash"); if (sl) sl.addEventListener("click", function () { try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch (e) { window.scrollTo(0, 0); } });
    var ov = $("os-drawer-ov"); if (ov) ov.addEventListener("click", function () { open(false); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") open(false); });
    var d = $("os-drawer");
    if (d) d.addEventListener("click", function (e) {
      var t = e.target.closest ? e.target.closest("[data-go],[data-close]") : null; if (!t) return;
      open(false);
      var go = t.getAttribute("data-go");
      if (go) setTimeout(function () { var b = $(go); if (b) b.click(); }, 220);
      if (t.getAttribute("data-close")) e.preventDefault();
    });
    /* 이메일이 비동기로 채워지므로 변경을 반영 */
    var src = $("os-bmail");
    if (src && window.MutationObserver) new MutationObserver(function () { if ($("os-drawer-mail") && src.textContent) $("os-drawer-mail").textContent = src.textContent; }).observe(src, { childList: true, characterData: true, subtree: true });
    try { if (new URLSearchParams(location.search).get("panel") === "settings") setTimeout(function () { var g = $("os-gear"); if (g) g.click(); }, 400); } catch (e) {}
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
