/* 화면 맨 아래 저작권 · 무단 복제 금지 한 줄(2026-11-19 대표 지시). 모든 화면에 하나만 붙입니다. */
(function () {
  function add() {
    try {
      if (document.getElementById('ds-copy') || !document.body) return;
      var y = new Date().getFullYear();
      var f = document.createElement('footer'); f.id = 'ds-copy'; f.setAttribute('role', 'contentinfo');
      f.textContent = '© ' + y + ' 가록(家.log). 이 사이트의 화면 · 디자인 · 글 · 코드는 저작권법으로 보호되며, 무단 복제 · 배포 · 재사용을 금합니다.';
      var s = document.createElement('style'); s.id = 'ds-copy-css';
      s.textContent = '#ds-copy{display:block;box-sizing:border-box;max-width:848px;margin:28px auto 0;padding:14px 20px calc(96px + env(safe-area-inset-bottom));font:400 11.5px/1.7 system-ui,-apple-system,"Pretendard Variable",Pretendard,sans-serif;color:var(--u-mid,#685F56);text-align:center;word-break:keep-all;border-top:1px solid var(--u-hair,rgba(31,27,22,.12))}@media print{#ds-copy{padding-bottom:0}}';
      document.head.appendChild(s); document.body.appendChild(f);
    } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', add); else add();
})();
