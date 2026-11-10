/* DATASMITH 아래쪽 떠 있는 버튼 정리 — 서비스 화면 아래에 떠 있는 뒤로가기·도움말·새로고침·목표·BETA·채팅 버튼이 글자를 가리지 않게 해요.
   · 아래로 스크롤하면 이 버튼들을 잠깐 숨기고(투명·누름 막힘), 위로 스크롤하면 다시 보여요. 페이지 맨 아래에 다다르면 글자가 보이도록 숨겨 둬요.
   · 버튼 기능·위치·데이터는 건드리지 않아요(보이기만 조절). 새 정보 수집 없음.
   · 되돌리기: global-nav.js 의 datasmith-dock.js 로더 한 줄 삭제 */
(function () {
  'use strict';
  if (window.DS_DOCK) return; window.DS_DOCK = 1;
  if (!/^\/datasmith-(pet|workout|business|cnc|envelope|cv|asset)(\/|$)/.test(location.pathname)) return;
  var st = document.createElement('style');
  st.textContent = '.ds-dock-i{transition:opacity .2s ease}body.ds-dock-off .ds-dock-i{opacity:0!important;pointer-events:none!important}';
  document.head.appendChild(st);
  var items = [], last = window.pageYOffset || 0, tick = 0, off = false;
  function scan() {
    var all = document.body ? document.body.getElementsByTagName('*') : [];
    var out = [], H = window.innerHeight;
    for (var i = 0; i < all.length && i < 4000; i++) {
      var e = all[i]; if (e.id === 'ds-fab' || e.closest && e.closest('#ds-fab,[role=dialog],[aria-modal=true],.modal,.sheet,.overlay')) continue;
      var cs; try { cs = getComputedStyle(e); } catch (x) { continue; }
      if (cs.position !== 'fixed' || cs.display === 'none') continue;
      var r = e.getBoundingClientRect();
      if (r.height > 0 && r.height <= 72 && r.width <= 420 && r.bottom >= H - 4 - 110 && r.top > H - 130) out.push(e);
    }
    items.forEach(function (e) { e.classList.remove('ds-dock-i'); });
    items = out; items.forEach(function (e) { e.classList.add('ds-dock-i'); });
  }
  function set(v) { if (v === off) return; off = v; document.body.classList.toggle('ds-dock-off', v); }
  function onScroll() {
    var y = window.pageYOffset || 0, dy = y - last; last = y;
    var nearEnd = y + window.innerHeight >= document.documentElement.scrollHeight - 140;
    if (dy > 6 || nearEnd && dy >= 0 && y > 200) set(true); else if (dy < -6) set(false);
  }
  window.addEventListener('scroll', function () { if (!tick) tick = setTimeout(function () { tick = 0; onScroll(); }, 80); }, { passive: true });
  function boot() { scan(); setTimeout(scan, 2500); setInterval(scan, 8000); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
