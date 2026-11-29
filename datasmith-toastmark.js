/* 알림 글 앞 표시(2026-11-29 대표 「UI 효과 참고해서 활용」 — 토스트): 성공 글이면 초록 동그라미 체크, 실패 글이면 빨간 동그라미 느낌표.
   · 모든 서비스가 같이 씀(#toast · #os-toast · .toast). 글을 읽어 표시만 붙임 — 알림 내용 · 뜨는 시간은 바꾸지 않음.
   · 튀는 빛 · 로딩 모양이 아님(2026-11-22 「로딩 애니메이션 안 보이게」 그대로). 한 번 작게 나타나기만 하고(scale · opacity), 기기의 「동작 줄이기」면 그것도 끔. */
(function () {
  'use strict';
  try {
    if (window.__dsToastMark) return; window.__dsToastMark = 1;
    var OK = /(저장|기록|추가|등록|완료|붙였|바꿨|보냈|담았|남겼|옮겼|복사|만들었|삭제|복원|켰|껐|뺐|두었|올렸|넣었|참여)[가-힣 ]{0,6}(습니다|했어요|됐습니다)|\b(Saved|Added|Recorded|Done|Updated|Sent|Copied|Deleted|Restored|Removed|Kept)\b/,
      BAD = /못했|실패|오류|없습니다|확인해|다시 시도|않습니다|couldn|could not|failed|error/i;
    var css = '.toast[data-ds-tk],#toast[data-ds-tk],#os-toast[data-ds-tk]{display:flex;align-items:center;gap:8px;text-align:left}'
      + '.toast[data-ds-tk]::before,#toast[data-ds-tk]::before,#os-toast[data-ds-tk]::before{content:"";flex:none;width:18px;height:18px;border-radius:50%;background:var(--u-ok,#2F8F5B) center/12px 12px no-repeat url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 24 24\' fill=\'none\' stroke=\'%23fff\' stroke-width=\'3.4\' stroke-linecap=\'round\' stroke-linejoin=\'round\'%3E%3Cpath d=\'M5 12.5l4.5 4.5L19 7.5\'/%3E%3C/svg%3E");animation:ds-tk .28s ease backwards}'
      + '.toast[data-ds-tk="bad"]::before,#toast[data-ds-tk="bad"]::before,#os-toast[data-ds-tk="bad"]::before{background-color:var(--u-err,#C0483A);background-image:url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 24 24\' fill=\'none\' stroke=\'%23fff\' stroke-width=\'3.4\' stroke-linecap=\'round\'%3E%3Cpath d=\'M12 6v8M12 18.2v.1\'/%3E%3C/svg%3E")}'
      + '#toast[data-ds-tk] .dot{display:none}'
      + '@keyframes ds-tk{from{scale:.4;opacity:0}}'
      + '@media (prefers-reduced-motion:reduce){.toast[data-ds-tk]::before,#toast[data-ds-tk]::before,#os-toast[data-ds-tk]::before{animation:none}}';
    var st = document.createElement('style'); st.id = 'ds-toastmark-css'; st.textContent = css; (document.head || document.documentElement).appendChild(st);
    function isToast(n) { return n && n.nodeType === 1 && (n.id === 'toast' || n.id === 'os-toast' || (n.classList && n.classList.contains('toast'))); }
    function mark(n) {
      try {
        var txt = (n.textContent || '').trim(), bad = !!txt && (BAD.test(txt) || /\b(err|bad|dng|sig|warn)\b/.test(String(n.className || ''))), ok = !!txt && !bad && OK.test(txt), v = ok ? 'ok' : bad ? 'bad' : '';
        if ((n.getAttribute('data-ds-tk') || '') !== v) { if (v) n.setAttribute('data-ds-tk', v); else n.removeAttribute('data-ds-tk'); }
      } catch (e) {}
    }
    var mo = new MutationObserver(function (ms) {
      for (var i = 0; i < ms.length; i++) {
        var t = ms[i].target; if (t && t.nodeType === 3) t = t.parentNode;
        while (t && t !== document.body && !isToast(t)) t = t.parentNode;
        if (isToast(t)) mark(t);
        for (var j = 0; j < ms[i].addedNodes.length; j++) if (isToast(ms[i].addedNodes[j])) mark(ms[i].addedNodes[j]);
      }
    });
    function watch() { mo.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class'] }); }
    if (document.body) watch(); else document.addEventListener('DOMContentLoaded', watch);
  } catch (e) {}
})();
