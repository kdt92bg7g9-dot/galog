/* 가록 아래쪽 떠 있는 버튼 정리 — 서비스 화면 아래에 떠 있는 뒤로가기·도움말·새로고침·목표·BETA·채팅 버튼이 글자를 가리지 않게 합니다.
   · 아래로 스크롤하면 이 버튼들을 잠깐 숨기고(투명·누름 막힘), 위로 스크롤하면 다시 보입니다. 페이지 맨 아래에 다다르면 글자가 보이도록 숨겨 둡니다.
   · 버튼 기능·위치·데이터는 건드리지 않아요(보이기만 조절). 새 정보 수집 없음.
   · v3.16.13(2026-11-13 대표 지시 — 겹친 단추는 어느 서비스에도 있으면 안 됨): 스크롤을 멈춘 뒤에도, 떠 있는 버튼 바로 밑에
     누를 수 있는 단추·링크·입력칸이 있으면 그 떠 있는 버튼만 숨깁니다(움직이면 다시 확인). ＋ 단추도 같은 규칙. 페이지 맨 끝에는
     떠 있는 버튼 높이만큼 빈 공간을 두어 마지막 단추를 버튼 위로 올려 볼 수 있게 합니다. 안쪽 칸이 스크롤되는 화면도 함께 봅니다.
   · 되돌리기: global-nav.js 의 datasmith-dock.js 로더 한 줄 삭제 */
(function () {
  'use strict';
  if (window.DS_DOCK) return; window.DS_DOCK = 1;
  if (!/^\/(pet|workout|business|envelope|cv|asset|community)(\/|$)|^\/(index\.html|account\.html|support\.html|login\.html|welcome\.html)?$/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, ''))) return;
  var st = document.createElement('style');
  st.textContent = '.ds-dock-i,#ds-fab{transition:opacity .2s ease}body.ds-dock-off .ds-dock-i,.ds-dock-i.ds-dock-hit,#ds-fab.ds-dock-hit:not(.open){opacity:0!important;pointer-events:none!important}'
    + 'body::after{content:"";display:block;height:calc(96px + env(safe-area-inset-bottom));pointer-events:none}';
  document.head.appendChild(st);
  var items = [], last = window.pageYOffset || 0, tick = 0, off = false;
  function scan() {
    var all = document.body ? document.body.getElementsByTagName('*') : [];
    var out = [], H = window.innerHeight;
    for (var i = 0; i < all.length && i < 4000; i++) {
      var e = all[i]; if (e.id === 'ds-fab' || e.closest && e.closest('#ds-fab,#ds-live,#os-dock,#os-bar,#ds-cbar,[role=dialog],[aria-modal=true],.modal,.sheet,.overlay')) continue;   /* 진행 중 띠(산책 · 운동)는 늘 누를 수 있게 — 숨기지 않음(2026-11-24 대표 「산책 중 다른 화면에서 아래 띠가 작동 안 됨」) */
      var cs; try { cs = getComputedStyle(e); } catch (x) { continue; }
      if (cs.position !== 'fixed' || cs.display === 'none') continue;
      var r = e.getBoundingClientRect();
      if (r.height > 0 && r.height <= 72 && r.width <= 420 && r.bottom >= H - 4 - 110 && r.top > H - 130) out.push(e);
    }
    items.forEach(function (e) { e.classList.remove('ds-dock-i'); });
    items = out; items.forEach(function (e) { e.classList.add('ds-dock-i'); });
  }
  /* 떠 있는 버튼 밑에 누를 수 있는 것이 있는지: 버튼 영역의 다섯 점에서 그 아래 요소를 확인 */
  var HIT = 'a[href],button,input,select,textarea,label,summary,[role=button],[role=tab],[data-act],[onclick],[tabindex]:not([tabindex="-1"])';
  function under(el) {
    var r = el.getBoundingClientRect(); if (!r.width || !r.height) return false;
    var pts = [[r.left + r.width / 2, r.top + r.height / 2], [r.left + 6, r.top + 6], [r.right - 6, r.top + 6], [r.left + 6, r.bottom - 6], [r.right - 6, r.bottom - 6]];
    for (var i = 0; i < pts.length; i++) {
      var st0; try { st0 = document.elementsFromPoint(pts[i][0], pts[i][1]); } catch (x) { return false; }
      for (var j = 0; j < st0.length; j++) {
        var e = st0[j]; if (e === el || el.contains(e) || e === document.body || e === document.documentElement) continue;
        if (e.closest('.ds-dock-i,#ds-fab,#ds-chat-btn,#ds-beta-pill,#ds-live,#ds-cbar,#os-bar,#os-dock,.toast,[role=status]')) continue;
        var h = e.closest(HIT); if (!h || h.disabled) continue;
        var f = e, fixed = null; while (f && f !== document.body) { var p; try { p = getComputedStyle(f).position; } catch (x) { p = ''; } if (p === 'fixed') { fixed = f; break; } f = f.parentElement; }   /* 붙어 다니는 메뉴 줄(sticky)도 가리면 안 되는 단추로 봅니다 */
        /* 다른 떠 있는 작은 단추·막대(예: 관리자로 돌아가기)와 겹쳐도 숨김. 화면을 덮는 큰 층·위쪽 띠는 제외 */
        if (fixed) { var fr = fixed.getBoundingClientRect(); if (fr.height > 140 || fr.top < window.innerHeight / 2) continue; }
        return true;
      }
    }
    return false;
  }
  function hits() {
    var list = items.slice(); var fab = document.getElementById('ds-fab'); if (fab && fab.classList.contains('on')) list.push(fab);
    list.forEach(function (e) { e.classList.remove('ds-dock-hit'); });
    list.forEach(function (e) {
      /* BETA 알약은 숨기지 않고 겹치지 않는 자리까지 위로 올립니다(2026-11-20 — 홈 · 소개 화면 맨 아래 링크 위에 있어 늘 숨던 것) */
      if (e.id === 'ds-beta-pill') { e.style.transform = ''; for (var k = 1; k <= 8 && under(e); k++) e.style.transform = 'translateY(' + (-40 * k) + 'px)'; if (under(e)) { e.style.transform = ''; e.classList.add('ds-dock-hit'); } return; }
      if (under(e)) e.classList.add('ds-dock-hit');
    });
  }
  var ht = 0; function queueHits() { clearTimeout(ht); ht = setTimeout(hits, 160); }
  function set(v) { if (v === off) return; off = v; document.body.classList.toggle('ds-dock-off', v); }
  function onScroll() {
    var y = window.pageYOffset || 0, dy = y - last; last = y;
    var nearEnd = y + window.innerHeight >= document.documentElement.scrollHeight - 140;
    if (dy > 6 || nearEnd && dy >= 0 && y > 200) set(true); else if (dy < -6) set(false);
  }
  window.addEventListener('scroll', function () { if (!tick) tick = setTimeout(function () { tick = 0; onScroll(); }, 80); }, { passive: true });
  document.addEventListener('scroll', queueHits, { passive: true, capture: true });   // 안쪽 칸 스크롤 포함
  window.addEventListener('resize', queueHits);
  document.addEventListener('click', function () { setTimeout(queueHits, 250); }, true);   // 펼치기·접기로 아래 내용이 바뀔 때
  document.addEventListener('toggle', queueHits, true);
  function boot() { scan(); hits(); setTimeout(function () { scan(); hits(); }, 2500); setInterval(function () { scan(); hits(); }, 3000); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
