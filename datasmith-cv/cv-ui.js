/* DATASMITH CV 모바일 내비게이션 (v2.27.0) — 레일 드로어 토글 · 자동 재적용 */
(function () {
  "use strict";
  var MARK='<button type="button" class="cv-burger" aria-label="메뉴 열기" aria-expanded="false"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#0F172A" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>';
  var burger=null;
  function ensure(){
    var rail=document.querySelector('.rail');
    document.body.classList.toggle('has-rail',!!rail);
    if(rail&&!burger){var w=document.createElement('div');w.innerHTML=MARK;burger=w.firstChild;document.body.appendChild(burger);}
    if(burger)burger.style.display=rail?'':'none';
  }
  function toggle(open){
    var next=open===undefined?!document.body.classList.contains('cv-drawer-open'):open;
    document.body.classList.toggle('cv-drawer-open',next);
    if(burger)burger.setAttribute('aria-expanded',next?'true':'false');
  }
  document.addEventListener('click',function(e){
    var t=e.target;
    if(t.closest&&t.closest('.cv-burger')){toggle();return;}
    if(document.body.classList.contains('cv-drawer-open')){
      if(t.closest&&t.closest('.rail__nav a')){toggle(false);return;}
      if(!t.closest||!t.closest('.rail'))toggle(false);
    }
  },true);
  document.addEventListener('keydown',function(e){if(e.key==='Escape')toggle(false);});
  new MutationObserver(function(){requestAnimationFrame(ensure);}).observe(document.documentElement,{childList:true,subtree:true});
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ensure);else ensure();
})();