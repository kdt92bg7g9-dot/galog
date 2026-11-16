/* 홈 화면의 공방 (v3.19.0, 2026-11-14 대표 지시)
   · v3.24.0 부터 공방이 홈의 유일한 모습입니다(공방을 열지 않은 분은 저장하지 않는 기본 공방 미리 보기).
   · 공방을 고른 분: 서비스 단추 목록 자리에 내가 꾸민 픽셀 공방이 보이고, 금고·반려동물 집·책상·운동 기구·우편함·계산대를 누르면 그 서비스로 갑니다(A·P·C·W·E·B).
   · 서버 함수(ds_ws_me)가 없으면(운영 SQL 실행 전) 아무것도 보이지 않습니다. 기억은 이 기기(ds.ws.*)와 서버의 공방 설정에만.
   · 화면 색은 홈 토큰(--coal·--white·--mid·--hair·--hair2)만 씁니다.
   · 되돌리기: index.html 의 이 파일 한 줄 삭제 */
(function () {
  'use strict';
  if (!/^\/(index\.html)?$/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '')) || window.__dsWsHome) return; window.__dsWsHome = 1;
  var NAMES = { asset: '가계부', pet: '반려동물', cv: '이력서', workout: '운동', envelope: '경조사', business: '매출·손익', project: '계획서', pc: '내 컴퓨터', cal: '캘린더', community: '커뮤니티', memo: '메모판', diary: '다이어리' };
  var SIX = ['asset', 'pet', 'cv', 'workout', 'envelope', 'business'];
  /* 점 색: 서비스 대표색(브랜드 표와 같음) · 공방 고정 물건은 DATASMITH 보라 · 메모지는 종이 노랑 */
  var DOT = { asset: '#8FBFE3', pet: '#7FD1B9', cv: '#C0CE7A', workout: '#F0A58F', envelope: '#D79AAE', business: '#E8B04B', project: '#9AA6F2', cal: '#62D2E6', community: '#E68AD8', diary: '#F4F3EF', pc: '#A9A8A3', memo: '#F7E08A' };   /* 2026-11-16 대표 지시: 같은 색이던 캘린더·커뮤니티·다이어리·내 컴퓨터를 서로 다른 색으로 */
  var H = null, stage = null, loaded = false;
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  /* 단추 앞 아이콘(v3.48.2, 대표 지시 「버튼이 잘 안 읽힘」) — 선 아이콘, 글자색을 따름 */
  var IC = {
    proj: '<path d="M4 5h16v14H4z"/><path d="M8 9h8M8 13h5"/><path d="m14 16 2 2 4-4"/>',
    fam: '<path d="M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z"/><path d="M3 20v-1a5 5 0 0 1 10 0v1"/><path d="M17 11a2.5 2.5 0 1 0 0-5"/><path d="M21 20v-1a4 4 0 0 0-3-3.9"/>',
    year: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="m12 12.6.9 1.9 2 .3-1.5 1.4.4 2-1.8-1-1.8 1 .4-2-1.5-1.4 2-.3Z"/>',
    coin: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v9M9.5 9.5h3.8a1.7 1.7 0 0 1 0 3.4h-2.6a1.7 1.7 0 0 0 0 3.4h3.8"/>',
    brush: '<path d="M14.5 4.5 19.5 9.5 11 18l-5 1 1-5Z"/><path d="m13 6 5 5"/>',
    chat: '<path d="M4 5h16v10H9l-5 4Z"/>',
    map: '<path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20Z"/><path d="M9 4v13.5M15 6.5V20"/>'
  };
  function ico(k) { return '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="flex:none">' + IC[k] + '</svg>'; }
  function css() {
    if (document.getElementById('ds-ws-css')) return;
    var s = document.createElement('style'); s.id = 'ds-ws-css';
    s.textContent = '#ds-ws-home{position:relative;margin:14px 0 6px;border:1px solid var(--hair);background:var(--coal,transparent);border-radius:18px;padding:8px 4px 10px;display:flex;flex-direction:column;align-items:center}'
      + '#ds-ws-home .mkws{width:calc(100% - 16px);max-width:520px;margin:4px auto 10px;padding:16px 16px 14px;border-radius:16px;border:1.5px solid var(--os-accent,var(--hair2));background:var(--coal,transparent);text-align:left}#ds-ws-home .mkws b{display:block;font-size:17px;color:var(--white,inherit)}#ds-ws-home .mkws p{margin:6px 0 12px;font-size:13.5px;line-height:1.55;color:var(--mid,inherit)}#ds-ws-home .mkws .r{display:flex;gap:8px;flex-wrap:wrap}#ds-ws-home .mkws .go{display:inline-flex;align-items:center;min-height:46px;padding:0 18px;border-radius:12px;background:var(--os-accent,#C3B4F2);color:#141416;font-weight:800;text-decoration:none}#ds-ws-home .mkws .later{min-height:46px;padding:0 14px;border-radius:12px;border:1px solid var(--hair2);background:transparent;color:var(--white,inherit);font:inherit;font-weight:700;cursor:pointer}'
      + '#ds-ws-home .avgo{display:flex;align-items:center;gap:10px;width:calc(100% - 16px);max-width:420px;margin:8px 0 2px;padding:10px 14px;border-radius:14px;border:1.5px solid var(--os-accent,var(--hair2));color:var(--white,inherit);text-decoration:none}#ds-ws-home .avgo i{flex:none;width:12px;height:12px;border-radius:50%;background:var(--os-accent,var(--white));animation:dsavgo 1.4s ease-out infinite}#ds-ws-home .avgo span{display:flex;flex-direction:column;flex:1;min-width:0}#ds-ws-home .avgo b{font-size:14px}#ds-ws-home .avgo small{font-size:12px;color:var(--mid)}#ds-ws-home .avgo em{font-style:normal;font-size:20px;color:var(--mid)}@keyframes dsavgo{0%{box-shadow:0 0 0 0 var(--os-accent,var(--white))}100%{box-shadow:0 0 0 10px transparent}}@media (prefers-reduced-motion:reduce){#ds-ws-home .avgo i{animation:none}}'
      + '#ds-ws-home canvas{display:block;cursor:pointer}#ds-ws-home .lb{position:absolute;inset:0;pointer-events:none}'
      /* 이름표 대신 색 점(대표 지시 2026-11-15 B안): 누르면 이름 말풍선, 한 번 더 누르면 열림. 점은 보이는 크기 12px · 누르는 자리 32px */
      + '#ds-ws-home .lb button:not(.tip){position:absolute;transform:translate(-50%,-50%);pointer-events:auto;width:32px;height:32px;padding:0;border:0;background:none;cursor:pointer;display:grid;place-items:center}'
      + '#ds-ws-home .lb button i{display:block;width:12px;height:12px;border-radius:50%;background:var(--c);box-shadow:0 0 0 3px var(--bg,#0A0A0B),0 0 0 4px var(--c);transition:transform .2s}'
      + '#ds-ws-home .lb button[aria-pressed=true] i{transform:scale(1.35)}'
      /* 작은 이름(대표 지시 2026-11-15): 점 아래 반투명 글자. 말풍선이 뜬 점은 이름을 숨김 */
      + '#ds-ws-home .lb button em{position:absolute;top:27px;left:50%;transform:translateX(-50%);font-style:normal;font-size:10px;font-weight:700;line-height:1;white-space:nowrap;padding:2px 5px;border-radius:6px;color:var(--white,#F4F3EF);background:color-mix(in srgb,var(--bg,#0A0A0B) 55%,transparent);opacity:.82;pointer-events:none}#ds-ws-home .lb button[aria-pressed=true] em{display:none}'
      + '#ds-ws-home .lb{z-index:3}#ds-ws-home .lb .tip{position:absolute;width:max-content;height:auto;display:block;transform:translate(-50%,calc(-100% - 14px));pointer-events:auto;padding:9px 14px;border-radius:12px;background:var(--white,#F4F3EF);color:var(--bg,#0A0A0B);border:0;font:inherit;text-align:left;white-space:nowrap;cursor:pointer;box-shadow:0 8px 20px -8px rgba(0,0,0,.6);z-index:2}'
      + '#ds-ws-home .lb .tip b{display:block;font-size:14px;font-weight:800}#ds-ws-home .lb .tip small{display:block;font-size:11.5px;opacity:.7;margin-top:1px}'
      + '#ds-ws-home .lb .tip:after{content:"";position:absolute;bottom:-6px;left:50%;margin-left:-6px;border:6px solid transparent;border-top-color:var(--white,#F4F3EF);border-bottom:0}'
      + '#ds-ws-home .hint{margin:6px 8px 0;font-size:12.5px;color:var(--mid);text-align:center}'
      + '#ds-ws-home .ft{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin-top:6px}#ds-ws-home .ft a,#ds-ws-home .ft button{min-height:38px;display:inline-flex;align-items:center;gap:6px;padding:0 14px;border-radius:999px;border:1px solid var(--hair2);background:none;color:var(--white,inherit);font:inherit;font-size:12.5px;text-decoration:none;cursor:pointer}'
      + '#ds-ws-pick{margin:14px 0 6px;padding:16px;border:1px solid var(--hair2);border-radius:18px;background:var(--coal,transparent)}#ds-ws-pick h2{margin:0 0 4px;font-size:16px}#ds-ws-pick p{margin:0 0 12px;font-size:13px;color:var(--mid)}'
      + '#ds-ws-pick .o{display:grid;grid-template-columns:1fr 1fr;gap:10px}#ds-ws-pick .o button{display:flex;flex-direction:column;align-items:center;gap:6px;padding:12px 8px;border:1.5px solid var(--hair2);border-radius:14px;background:none;color:var(--white,inherit);font:inherit;cursor:pointer;text-align:center}'
      + '#ds-ws-pick .o img{width:100%;max-width:200px;image-rendering:pixelated}#ds-ws-pick .o b{font-size:14px}#ds-ws-pick .o small{font-size:12px;color:var(--mid);line-height:1.5}'
      + '#ds-ws-pick .lst{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;width:100%;max-width:200px}#ds-ws-pick .lst i{display:block;height:26px;border-radius:6px;border:1px solid var(--hair2)}'
      + '#ds-ws-pick .later{margin-top:10px;min-height:40px;background:none;border:0;color:var(--mid);font:inherit;font-size:12.5px;text-decoration:underline;cursor:pointer}'
      + '#os-main #os-dock.ds-ws-off{display:none!important}'
      + '#ds-ws-home .lb button.off i{opacity:.45}#ds-ws-home .nt{margin:4px 8px 0;font-size:12px;color:var(--mid);text-align:center}'
      + '#ds-ws-cred{display:flex;justify-content:flex-end;flex-wrap:wrap;gap:8px;margin:10px 0 0}#ds-ws-cred a.yr{border-color:var(--os-accent,var(--hair2))}#ds-ws-cred a{display:inline-flex;align-items:center;gap:7px;min-height:36px;padding:0 14px;border-radius:999px;border:1px solid var(--hair2);color:var(--white,inherit);font-size:13px;font-weight:700;text-decoration:none}#ds-ws-cred i{width:10px;height:10px;border-radius:2px;background:var(--os-accent,var(--white));display:inline-block}#ds-ws-cred small{font-size:11.5px;font-weight:500;color:var(--mid)}'
      /* 넓은 화면: 왼쪽(공방)과 오른쪽(캘린더) 상자의 위·아래 끝을 맞춥니다(2026-11-14 대표 지시) */
      + '@media (min-width:960px){.os-hero:has(#ds-ws-home){align-items:stretch!important}.os-hero:has(#ds-ws-home) .os-hero-l{display:flex;flex-direction:column}.os-hero-l #ds-ws-home{flex:1 1 auto;margin-bottom:0;justify-content:center}.os-hero-l #ds-ws-home:last-child{margin-bottom:0}.os-hero:has(#ds-ws-home) #ds-cal{margin-top:0!important}.os-hero-l #ds-ws-cred{margin:0 0 10px}.os-hero-l>:first-child{margin-top:0}}'
      + '#ds-rq{position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.55);display:flex;align-items:flex-end;justify-content:center}#ds-rq .c{width:100%;max-width:480px;max-height:88vh;overflow:auto;background:var(--coal);color:var(--white);border:1px solid var(--hair2);border-radius:18px 18px 0 0;padding:20px 18px calc(22px + env(safe-area-inset-bottom))}'
      + '#ds-rq h3{margin:0;font-size:17px}#ds-rq .lead{margin:4px 0 10px;font-size:13px;color:var(--mid)}#ds-rq .x{float:right;min-width:44px;min-height:44px;margin:-10px -8px 0 0;background:none;border:0;color:var(--mid);font-size:22px;cursor:pointer}'
      + '#ds-rq .bal{font-size:28px;font-weight:800}#ds-rq .bal small{font-size:13px;font-weight:500;color:var(--mid)}#ds-rq h4{margin:16px 0 8px;font-size:13.5px}#ds-rq h4 em,#ds-rq .nm em{font-style:normal;font-size:11px;padding:1px 6px;border-radius:999px;border:1px solid var(--hair2);color:var(--mid)}'
      + '#ds-rq .rq{list-style:none;margin:0;padding:0;display:grid;gap:8px}#ds-rq .rq li{display:grid;grid-template-columns:92px 1fr 44px;gap:8px;align-items:center;font-size:13px}#ds-rq .bar{height:8px;border-radius:4px;background:var(--hair);overflow:hidden}#ds-rq .bar i{display:block;height:100%;background:var(--os-accent,var(--white));border-radius:4px;transition:width .6s}#ds-rq .ct{text-align:right;color:var(--mid);font-variant-numeric:tabular-nums}'
      + '#ds-rq .dots{display:flex;gap:8px;align-items:center}#ds-rq .dots i{width:16px;height:16px;border-radius:50%;border:1.5px solid var(--hair2)}#ds-rq .dots i.on{background:var(--os-accent,var(--white));border-color:transparent}#ds-rq .dots span{margin-left:6px;font-size:12.5px;color:var(--mid)}'
      + '#ds-rq .br{display:flex;gap:8px;align-items:center;flex-wrap:wrap}#ds-rq .br span{padding:5px 10px;border-radius:999px;border:1px solid var(--hair2);font-size:12.5px;color:var(--mid)}#ds-rq .br span.got{color:var(--white);border-color:var(--os-accent,var(--white))}#ds-rq .br b{margin-left:auto;font-size:13px}'
      + '#ds-rq .s{margin:14px 0 0;font-size:11.5px;color:var(--mid);line-height:1.6}#ds-rq .go{display:flex;justify-content:center;align-items:center;min-height:46px;margin-top:14px;border-radius:12px;background:var(--white);color:var(--coal);font-weight:700;text-decoration:none}'
      + '#ds-ws-home .st-b{position:absolute;transform:translate(-50%,-100%);max-width:170px;padding:4px 9px;border-radius:10px;border:1px solid var(--hair2);background:var(--coal,var(--bg));color:var(--white);font-size:11.5px;line-height:1.35;text-align:center;pointer-events:none;word-break:keep-all}'
      + '#ds-ws-home .att{margin:4px 8px 0;font-size:12px;color:var(--white);text-align:center}'
      + '#ds-ws-home .lb button:focus-visible,#ds-ws-pick button:focus-visible{outline:2px solid var(--white,#F4F3EF);outline-offset:2px}.os-hero{display:flex!important;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px 28px}.os-hero>#ds-resume{margin:0!important;flex:0 1 420px}@media (min-width:960px){#ds-ws-home{max-width:none}}#ds-cal.ds-cal-away{display:none!important}#ds-cal.ds-cal-sheet{position:fixed;inset:0;z-index:2147480000;margin:0;overflow:auto;background:var(--u-bg,var(--bg));padding:calc(64px + env(safe-area-inset-top)) 16px calc(24px + env(safe-area-inset-bottom));display:block!important}html.ds-cal-open,html.ds-cal-open body{overflow:hidden}#ds-cal-x[hidden]{display:none!important}#ds-cal-x{position:fixed;z-index:2147480001;top:calc(10px + env(safe-area-inset-top));right:14px;display:block;margin:0;min-height:44px;padding:0 16px;box-shadow:0 6px 16px -6px rgba(0,0,0,.5);border-radius:999px;border:1px solid var(--u-hair2,var(--hair2));background:var(--u-surf,var(--surf));color:var(--u-ink,var(--ink));font:inherit;font-size:13.5px;font-weight:600;cursor:pointer}#ds-cal-x:focus-visible{outline:2px solid var(--u-acc,var(--gold));outline-offset:2px}';
    s.textContent += '#ds-ws-home{--surf:var(--coal);--ink:var(--white);--gold:var(--os-accent,var(--white))}#ds-ws-home .ws-note{font-size:12.5px;color:var(--mid);line-height:1.7}#ds-ws-home .ws-in{width:100%;box-sizing:border-box;min-height:46px;padding:10px 12px;border-radius:12px;border:1px solid var(--hair2);background:var(--surf);color:var(--ink);font:inherit;font-size:15px}#ds-ws-home .wsp-bub{position:absolute;inset:0;pointer-events:none}#ds-ws-home .wsp-bub .b{position:absolute;transform:translate(-50%,-100%);max-width:180px;padding:5px 9px;border-radius:10px;background:var(--bg);color:var(--ink);border:1px solid var(--hair2);font-size:12px;line-height:1.35;word-break:keep-all;white-space:normal;text-align:center;animation:wspIn .25s ease-out}#ds-ws-home .wsp-bub .b.st{border-color:var(--gold)}#ds-ws-home .wsp-bub .b::after{content:"";position:absolute;left:50%;bottom:-5px;width:8px;height:8px;background:inherit;border-right:1px solid var(--hair2);border-bottom:1px solid var(--hair2);transform:translateX(-50%) rotate(45deg)}#ds-ws-home .wsp-bub .nm{position:absolute;transform:translate(-50%,0);margin-top:30px;padding:1px 6px;border-radius:6px;background:var(--bg);color:var(--mid);font-size:10.5px;white-space:nowrap;opacity:.9}#ds-ws-home .wsp-bub .b{animation:none}#ds-ws-home .wsp{margin-top:10px;padding:12px;border:1px solid var(--hair);border-radius:16px;background:var(--surf)}#ds-ws-home .wsp-emo{display:flex;gap:6px;flex-wrap:wrap}#ds-ws-home .wsp-emo button{min-height:38px;padding:0 13px;border-radius:999px;border:1px solid var(--hair2);background:none;color:var(--ink);font:inherit;font-size:13px;cursor:pointer}#ds-ws-home .wsp-row{display:flex;align-items:center;gap:8px;margin-top:10px}#ds-ws-home .wsp-who{flex:1;font-size:12.5px;color:var(--mid)}#ds-ws-home .wsp-game{margin-top:8px;padding:9px 12px;border-radius:12px;border:1px dashed var(--gold);font-size:13px}#ds-ws-home .wsp-log{list-style:none;margin:10px 0 0;padding:0;max-height:150px;overflow:auto;font-size:13px;line-height:1.55}#ds-ws-home .wsp-log li{padding:2px 0;color:var(--ink)}#ds-ws-home .wsp-log li.me{color:var(--mid)}#ds-ws-home .wsp-log button{padding:0;border:0;background:none;color:var(--gold);font:inherit;font-weight:700;cursor:pointer}#ds-ws-home .wsp-say{display:flex;gap:6px;margin-top:8px}#ds-ws-home .wsp-say .ws-in{flex:1;min-width:0}#ds-ws-home .wsp-note{margin-top:8px}#ds-ws-home .wsp-treat{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:10px}#ds-ws-home .wsp-treat>span{font-size:12.5px;color:var(--mid);margin-right:2px}#ds-ws-home .wsp-treat button{padding:0 10px}#ds-ws-home .wsp-treat em{font-style:normal;font-size:12px}@keyframes wspIn{from{opacity:0;transform:translate(-50%,-80%)}to{opacity:1;transform:translate(-50%,-100%)}}@media (prefers-reduced-motion:reduce){#ds-ws-home .wsp-bub .b{animation:none}}#ds-ws-home .wsp .btn{min-height:38px;padding:0 14px;border-radius:999px;border:1px solid var(--hair2);background:none;color:var(--white,inherit);font:inherit;font-size:13px;cursor:pointer}#ds-ws-home .wsp .btn.pri{background:var(--os-accent,var(--white));border-color:transparent;color:var(--coal,#0A0A0B);font-weight:700}#ds-ws-home .wsp-treat button{min-height:38px;display:inline-flex;align-items:center;gap:4px;border-radius:999px;border:1px solid var(--hair2);background:none;color:var(--white,inherit);font:inherit;font-size:12.5px;cursor:pointer}#ds-ws-home .wsp-treat em{font-style:normal}#ds-ws-home #ds-ws-pl{width:calc(100% - 16px);max-width:560px}#ds-ws-home .kb{margin:4px 8px 0;font-size:12px;color:var(--mid);text-align:center}@media (hover:none){#ds-ws-home .kb{display:none}}#ds-ws-home .ft button[aria-expanded=true]{border-color:var(--os-accent,var(--white))}';
    document.head.appendChild(s);
  }
  function need(cb) {
    if (window.WS_CAT && window.WS_ENGINE) return cb();
    if (loaded) return setTimeout(function () { need(cb); }, 100); loaded = true;
    ['/workshop/ws-catalog.js', '/workshop/ws-engine.js'].forEach(function (src, i) { var s = document.createElement('script'); s.src = src; s.async = false; if (i === 1) s.onload = function () { cb(); }; document.head.appendChild(s); });
  }
  /* 공방 모드에서는 아래 서비스 단추 목록을 숨깁니다(홈 꾸밈 CSS 가 !important 로 보이게 하므로 같은 힘의 표식으로 숨김) */
  function dock(show) { var d = document.getElementById('os-dock'); if (d) { d.classList.toggle('ds-ws-off', !show); d.style.display = ''; } }
  /* 이 계정이 쓸 수 없는 서비스(플랜·관리자 중지) — 홈 목록의 잠금과 같은 기준 */
  function lockedList() { var a = (H && H.access) || {}; return SIX.filter(function (k) { return a[k] !== true; }); }
  function credit(n) {
    if (typeof n !== 'number' || !isFinite(n)) return; css();
    var cal = document.getElementById('ds-cal'); if (!cal || !cal.parentNode) return;
    var el = document.getElementById('ds-ws-cred');
    if (!el) { el = document.createElement('div'); el.id = 'ds-ws-cred'; cal.parentNode.insertBefore(el, cal); placeCred(); try { window.addEventListener('resize', placeCred); } catch (x) {}
      el.addEventListener('click', function (e) { if (e.target.closest('[data-rq]')) { e.preventDefault(); quest(); } }); }
    el.innerHTML = (/^\/en(\/|$)/.test(location.pathname) ? '' : '<a href="/project/" class="yr" data-ds-new="2026-11-16">' + ico('proj') + '계획서</a>') + '<a href="/family/" class="yr">' + ico('fam') + '가족 공간</a><a href="/year/" class="yr">' + ico('year') + new Date().getFullYear() + ' 올해의 기록</a>' + '<a href="/workshop/?tab=shop" data-rq="1" aria-label="내 크레딧 ' + n.toLocaleString('ko-KR') + ' — 기록 보상 보기">' + ico('coin') + n.toLocaleString('ko-KR') + ' 크레딧<small>기록 보상</small></a>';
  }
  /* 공방 자리: 좁은 화면에서는 캘린더 위(인사말 바로 아래), 넓은 화면에서는 왼쪽 칸(바로가기 자리) — 2026-11-14 대표 지시 */
  /* 「이어서 하기」 카드는 인사말 오른쪽(좁은 화면은 아래)에 — 아래는 공방이 넓게 차지합니다(대표 지시 2026-11-14) */
  var resT = 0;
  function placeResume() {
    var r = document.getElementById('ds-resume'), h = document.querySelector('.os-hero'), l = document.querySelector('.os-hero-l');
    if (!r) { if (resT++ < 20) setTimeout(placeResume, 400); return; }
    if (h && l && r.parentNode !== h) h.insertBefore(r, l.nextSibling);
  }
  function placeBox() {
    var box = document.getElementById('ds-ws-home'), cal = document.getElementById('ds-cal'), d = document.getElementById('os-dock'); if (!box || !cal || !d) return;
    var wide = false; try { wide = window.matchMedia('(min-width:960px)').matches; } catch (e) {}
    /* v3.28.0: 캘린더는 벽 달력 속으로 들어가 홈에는 공방만 남으므로, 넓은 화면에서도 가운데 넓게 보여 줍니다 */
    if (box.nextSibling !== d) d.parentNode.insertBefore(box, d);
    placeResume();
    placeCred();
  }
  /* 크레딧 칩 자리: 넓은 화면에서는 공방 위(왼쪽 칸), 좁은 화면에서는 캘린더 위 */
  function placeCred() {
    var el = document.getElementById('ds-ws-cred'), cal = document.getElementById('ds-cal'), ws = document.getElementById('ds-ws-home'); if (!el || !cal) return;
    var wide = false; try { wide = window.matchMedia('(min-width:960px)').matches; } catch (e) {}
    if (ws && ws.parentNode) { if (el.nextSibling !== ws) ws.parentNode.insertBefore(el, ws); }
    else if (el.nextSibling !== cal) cal.parentNode.insertBefore(el, cal);
  }
  /* 기록 보상 창(sql/1151): 서비스마다 기록 10개마다 크레딧 · 오늘 여러 서비스 · 골고루 기록 */
  var ORDER = ['asset', 'pet', 'cv', 'workout', 'envelope', 'business'];
  function quest() {
    if (!H || !H.sb) return;
    Promise.resolve(H.sb.rpc('ds_rec_state')).then(function (r) {
      if (!r || r.error || !r.data) { location.href = '/workshop/?tab=shop'; return; }
      var d = r.data, R = d.rules || {}, st = R.step || 10, today = d.today || [], ov = document.createElement('div');
      ov.id = 'ds-rq'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', '기록 보상');
      var rows = ORDER.map(function (k) { var t = (d.svc && d.svc[k] && d.svc[k].total) || 0, c = t % st, pct = Math.round(c / st * 100);
        return '<li><span class="nm">' + esc(NAMES[k]) + (today.indexOf(k) >= 0 ? ' <em>오늘</em>' : '') + '</span><span class="bar"><i style="width:' + pct + '%"></i></span><span class="ct">' + c + '/' + st + '</span></li>'; }).join('');
      var dots = ORDER.map(function (k) { return '<i class="' + (today.indexOf(k) >= 0 ? 'on' : '') + '" title="' + esc(NAMES[k]) + '"></i>'; }).join('');
      var cn = R.combo_n || 3, br = d.breadth || 0;
      ov.innerHTML = '<div class="c"><button type="button" class="x" data-x aria-label="닫기">×</button><h3>기록 보상</h3>'
        + '<p class="lead">흩어진 기록을 모을수록 공방을 꾸밀 크레딧이 쌓입니다.</p>'
        + '<div class="bal">' + Number(d.balance || 0).toLocaleString('ko-KR') + '<small> 크레딧</small></div>'
        + '<h4>서비스마다 기록 ' + st + '개 → +' + (R.reward || 10) + '</h4><ul class="rq">' + rows + '</ul>'
        + '<h4>오늘 ' + cn + '곳에 기록 → +' + (R.combo || 5) + (d.combo ? ' <em>받음</em>' : '') + '</h4><div class="dots">' + dots + '<span>' + today.length + '/' + cn + '</span></div>'
        + '<h4>골고루 기록(기록 ' + st + '개를 넘긴 서비스)</h4><div class="br"><span class="' + (d.b3 ? 'got' : '') + '">3곳 +' + (R.b3 || 20) + '</span><span class="' + (d.b6 ? 'got' : '') + '">6곳 모두 +' + (R.b6 || 50) + '</span><b>' + br + '/6</b></div>'
        + '<p class="s">기록을 저장하면 셉니다(같은 서비스는 ' + (R.gap || 20) + '초에 한 번, 하루 ' + (R.daily || 20) + '개까지). 크레딧은 현금이 아니며 받는 조건은 운영 정책에 따라 바뀔 수 있습니다.</p>'
        + '<a class="go" href="/workshop/?tab=shop">공방 상점에서 쓰기</a></div>';
      if (!d.on) ov.querySelector('.lead').textContent = '지금은 기록 보상을 잠시 멈췄습니다. 기록 수는 그대로 셉니다.';
      document.body.appendChild(ov);
      function close() { ov.remove(); document.removeEventListener('keydown', esc1); }
      function esc1(e) { if (e.key === 'Escape') close(); }
      ov.addEventListener('click', function (e) { if (e.target === ov || e.target.closest('[data-x]')) close(); });
      document.addEventListener('keydown', esc1); ov.querySelector('[data-x]').focus();
    }).catch(function () { location.href = '/workshop/?tab=shop'; });
  }
  function mountStage(lay, av) {
    need(function () {
      css();
      var box = document.getElementById('ds-ws-home');
      if (!box) { box = document.createElement('section'); box.id = 'ds-ws-home'; box.setAttribute('aria-label', '내 공방 — 물건을 누르면 그 서비스로 갑니다'); box.setAttribute('data-ds-new', '2026-11-14');
        box.innerHTML = '<div style="width:100%;display:flex;justify-content:center"><canvas></canvas></div><div class="lb"></div><div class="ft"><a href="/workshop/?tab=edit" data-ws-edit>' + ico('brush') + '공방 꾸미기</a><button type="button" data-ws-play aria-expanded="false" hidden>' + ico('chat') + '대화·놀기</button><a href="/workshop/?tab=explore">' + ico('map') + '이웃 공방</a></div><p class="kb">공방을 한 번 누른 뒤 화살표 키(← ↑ → ↓)로 아바타를 걸을 수 있습니다.</p><p class="hint">물건을 누르면 이름이 보이고, 한 번 더 누르면 열립니다</p><p class="nt" hidden>흐린 점은 지금 플랜에서 쓸 수 없는 서비스입니다</p>';
        var d = document.getElementById('os-dock'); if (!d) return; d.parentNode.insertBefore(box, d); placeBox(); try { window.addEventListener('resize', placeBox); } catch (x) {}
        box.addEventListener('click', function (e) { if (e.target.closest('[data-ws-play]')) return togglePlay(); var b = e.target.closest('[data-svc]'); if (b) return go(b.getAttribute('data-svc')); var d = e.target.closest('[data-pick]'); if (d && window.__dsWsPick) window.__dsWsPick(d.getAttribute('data-pick')); });
      }
      dock(false); placeBox();
      var ed = box.querySelector('[data-ws-edit]'); if (ed) { ed.textContent = H && H._preview ? '내 공방 열기' : '공방 꾸미기'; ed.setAttribute('href', H && H._preview ? '/workshop/' : '/workshop/?tab=edit'); }
      /* 공방을 아직 열지 않은 분(처음 가입)께 아바타 만들기 안내 (대표 지시 2026-11-14) */
      var ag = box.querySelector('.avgo');
      if (H && H._preview) { if (!ag) { ag = document.createElement('a'); ag.className = 'avgo'; ag.href = '/workshop/'; ag.setAttribute('data-ds-new', '2026-11-14');
        ag.innerHTML = '<i aria-hidden="true"></i><span><b>내 아바타 만들기</b><small>공방을 열고 내 모습으로 꾸며 보시길 바랍니다</small></span><em aria-hidden="true">›</em>'; box.insertBefore(ag, box.querySelector('.ft')); } }
      else if (ag) ag.remove();
      /* 공방을 아직 만들지 않은 분께는 공방보다 먼저 「만들기」 안내를 크게 보여 드립니다(2026-11-15 대표 지시). 「먼저 둘러보기」를 누르면 오늘은 접어 둡니다 */
      var mk = box.querySelector('.mkws'), skip = ls('ds.ws.mk.skip') === new Date().toDateString();
      if (H && H._preview && !skip) {
        if (!mk) {
          mk = document.createElement('div'); mk.className = 'mkws'; mk.setAttribute('role', 'region'); mk.setAttribute('aria-label', '내 공방 만들기');
          mk.innerHTML = '<b>아직 내 공방이 없습니다</b><p>추구미를 고르고 아바타를 만들면, 기록할 때마다 공방을 꾸밀 거리가 늘어납니다. 1분이면 됩니다.</p><div class="r"><a class="go" href="/workshop/">내 공방 만들기</a><button type="button" class="later">먼저 둘러보기</button></div>';
          mk.querySelector('.later').addEventListener('click', function () { ls('ds.ws.mk.skip', new Date().toDateString()); mk.remove(); });
          box.insertBefore(mk, box.firstChild);
        }
        if (ag) ag.style.display = 'none';
      } else { if (mk) mk.remove(); if (ag) ag.style.display = ''; }
      var pb = box.querySelector('[data-ws-play]'); if (pb) pb.hidden = !(H && !H._preview);
      stopPlay();
      if (stage) stage.stop();
      stage = new window.WS_ENGINE.Stage(box.querySelector('canvas'), { maxW: 1000 });
      if (window.WS_CAT && window.WS_CAT.ensureFx) window.WS_CAT.ensureFx(lay);
      stage.set(lay, av); var lk = lockedList(); stage.setLocked(lk); box.querySelector('.nt').hidden = !lk.length; stage.start();
      /* 꾹 누르면 꾸미기로(대표 지시 2026-11-14) */
      if (stage.onHold) stage.onHold(function () { location.href = H && H._preview ? '/workshop/' : '/workshop/?tab=edit'; return false; });
      var SEL = '';   /* 이름 말풍선이 떠 있는 물건 */
      window.__dsWsPick = function (k) { pick(k); };
      function pick(k) { if (SEL === k) { var g = k; SEL = ''; labels(); return go(g); } SEL = k; labels(); }
      stage.onTap(function (h) { if (!h) { if (SEL) { SEL = ''; labels(); } return; } if (h.type === 'avatar') return (location.href = '/workshop/?tab=avatar'); if (h.type === 'item' && h.d) { if (h.d.s) return pick(h.d.s); if (h.d.walk) return pick('pet'); } if (SEL) { SEL = ''; labels(); } if (h.type === 'tile' && PLAY) return PLAY.walk(h.x, h.y); if (h.type === 'tile' && stage.walkTo) stage.walkTo(h.x, h.y); });
      /* 이름표는 한 번만 만들고 자리만 옮깁니다 — iPhone 은 손가락이 닿은 사이 단추가 새로 그려지면 그 누름을 무시합니다(그래서 단추가 안 눌렸음) */
      var lb = box.querySelector('.lb'), t = 0, sig = '';
      function labels() {
        var cv = box.querySelector('canvas'), A = stage.anchors(), s2 = A.map(function (a) { return a.s + (a.off ? '0' : '1'); }).join(',');
        s2 += '|' + SEL;
        if (s2 !== sig) { sig = s2; lb.innerHTML = A.map(function (a) { return '<button type="button" data-pick="' + a.s + '" aria-pressed="' + (SEL === a.s) + '" aria-label="' + esc(NAMES[a.s]) + (a.off ? ' — 지금 플랜에서 쓸 수 없습니다' : '') + '"' + (a.off ? ' class="off"' : '') + ' style="--c:' + (DOT[a.s] || 'var(--white,#F4F3EF)') + '"><i aria-hidden="true"></i><em aria-hidden="true">' + esc(NAMES[a.s] || '') + '</em></button>'; }).join('')
            + (SEL ? '<button type="button" class="tip" data-svc="' + SEL + '"><b>' + esc(NAMES[SEL] || '') + '</b><small>' + (A.some(function (a) { return a.s === SEL && a.off; }) ? '지금 플랜에서 쓸 수 없습니다' : '한 번 더 누르면 열립니다') + '</small></button>' : ''); }
        var bs = lb.children; for (var i = 0; i < A.length && i < bs.length; i++) { var l = (A[i].x + cv.offsetLeft).toFixed(0) + 'px', tp = (A[i].y + cv.offsetTop + 8).toFixed(0) + 'px'; if (bs[i].style.left !== l) bs[i].style.left = l; if (bs[i].style.top !== tp) bs[i].style.top = tp;
          if (A[i].s === SEL && bs[A.length]) { var tipE = bs[A.length]; tipE.style.left = l; tipE.style.top = tp; tipE.style.marginLeft = '0px';
            var br = box.getBoundingClientRect(), tr = tipE.getBoundingClientRect(), dx = 0; if (tr.right > br.right - 6) dx = br.right - 6 - tr.right; if (tr.left + dx < br.left + 6) dx = br.left + 6 - tr.left; if (dx) tipE.style.marginLeft = dx.toFixed(0) + 'px'; } }
      }
      stage.onRender(function () { if (!t) t = setTimeout(function () { t = 0; labels(); }, 40); }); labels();
      /* 오늘의 한마디 말풍선(v3.21.0) */
      var stt = H && H._status, bb = box.querySelector('.st-b');
      if (stt) { if (!bb) { bb = document.createElement('div'); bb.className = 'st-b'; bb.setAttribute('aria-hidden', 'true'); box.appendChild(bb); } bb.textContent = stt;
        stage.onRender(function () { var p = stage.screenOf && stage.screenOf('av'), cv = box.querySelector('canvas'); if (!p || !cv) return; var l = (p.x + cv.offsetLeft).toFixed(0) + 'px', tp = (p.y + cv.offsetTop - 6).toFixed(0) + 'px'; if (bb.style.left !== l) bb.style.left = l; if (bb.style.top !== tp) bb.style.top = tp; }); }
      else if (bb) bb.remove();
    });
  }
  /* 홈에서 바로 대화·놀기(2026-11-15 대표 지시): 공방 꾸미기로 가지 않아도 내 공방에 온 이웃과 대화하고 감정 표현을 할 수 있습니다.
     공방 화면과 같은 「함께 놀기」(workshop/ws-play.js)를 그대로 씁니다 — 대화는 저장하지 않고 지금 함께 있는 분께만 보입니다. 처음엔 접혀 있습니다. */
  var PLAY = null, playLoading = false;
  function stopPlay() { if (PLAY) { try { PLAY.detach(); } catch (e) {} PLAY = null; } var pl = document.getElementById('ds-ws-pl'); if (pl) pl.remove(); var b = document.querySelector('#ds-ws-home [data-ws-play]'); if (b) b.setAttribute('aria-expanded', 'false'); var bb = document.querySelector('#ds-ws-home .st-b'); if (bb) bb.style.display = ''; }
  function togglePlay() {
    if (PLAY) return stopPlay();
    if (!stage || !H || H._preview || playLoading) return;
    function go2() {
      var box = document.getElementById('ds-ws-home'), M = H._me || {}, p = M.profile || {}; if (!box || !window.WS_PLAY) return;
      var pl = document.createElement('div'); pl.id = 'ds-ws-pl'; box.insertBefore(pl, box.querySelector('.ft').nextSibling);
      var bb = box.querySelector('.st-b'); if (bb) bb.style.display = 'none';
      PLAY = window.WS_PLAY.attach({ sb: H.sb, stage: stage, stageBox: box, panel: pl, pub: p.is_public ? p.pub : null, owner: true,
        nick: M.nick || p.name || '이웃', av: Object.assign({}, (window.WS_CAT && window.WS_CAT.DEFAULT_AV) || {}, p.avatar || {}), status: p.status || null, ownerStatus: null,
        toast: function (t) { var n = document.createElement('p'); n.className = 'att'; n.setAttribute('role', 'status'); n.textContent = t; box.appendChild(n); setTimeout(function () { n.remove(); }, 3500); } });
      var b = box.querySelector('[data-ws-play]'); if (b) b.setAttribute('aria-expanded', 'true');
      if (!p.is_public) { var n = document.createElement('p'); n.className = 'nt'; n.textContent = '공방이 비공개라 지금은 혼자 놀기로 열립니다. 공개로 바꾸면 놀러 온 이웃과 대화할 수 있습니다.'; pl.insertBefore(n, pl.firstChild); }
    }
    if (window.WS_PLAY) return go2();
    playLoading = true; var s = document.createElement('script'); s.src = '/workshop/ws-play.js'; s.onload = function () { playLoading = false; go2(); }; s.onerror = function () { playLoading = false; }; document.head.appendChild(s);
  }
  function go(s) {
    if (s === 'cal') return calSheet(true);
    if (s === 'pc') { location.href = '/workshop/?pc=1'; return; }
    if (s === 'community') { location.href = '/community/'; return; }
    if (s === 'memo') { location.href = '/diary/?tab=memo'; return; }
    if (s === 'diary') { location.href = '/diary/'; return; }
    var u = (H && H.urls && H.urls[s]) || ('/' + s + '/');
    /* 구독 중이 아닌 서비스(흐린 물건)를 누르면 조용히 무시하지 않고 「구독 중인 서비스가 아닙니다」 + 플랜 업그레이드 안내(2026-11-15 대표 지시) */
    if (stage && stage.isLocked && stage.isLocked(s)) { if (window.DS_intro) window.DS_intro.open(s, { href: u, access: s === 'business' ? undefined : false }); return; }
    location.href = u;
  }
  /* 캘린더는 공방 벽 달력을 누르면 열리는 화면입니다(대표 지시 2026-11-14 — 홈에는 공방만) */
  /* v3.48.1: 「공방으로 돌아가기」가 사라지던 문제 — 캘린더가 다시 그려지면(innerHTML) 안에 넣은 단추가 지워졌음.
     단추를 캘린더 밖(화면 위쪽에 고정)에 두고, 휴대폰 「뒤로」·Esc 로도 닫히게 합니다 */
  var calHist = false;
  function calSheet(open) {
    css(); var cal = document.getElementById('ds-cal'); if (!cal) return;
    var x = document.getElementById('ds-cal-x');
    if (!open) {
      cal.classList.remove('ds-cal-sheet'); cal.classList.add('ds-cal-away'); document.documentElement.classList.remove('ds-cal-open'); if (x) x.hidden = true;
      if (calHist) { calHist = false; try { if (history.state && history.state.dsCal) history.back(); } catch (e) {} }
      return;
    }
    if (!x) {
      x = document.createElement('button'); x.type = 'button'; x.id = 'ds-cal-x'; x.textContent = '공방으로 돌아가기';
      x.addEventListener('click', function () { calSheet(false); try { if (/[?&]cal=1/.test(location.search)) history.replaceState(null, '', location.pathname); } catch (e) {} });
      document.body.appendChild(x);
      window.addEventListener('popstate', function () { if (document.documentElement.classList.contains('ds-cal-open')) { calHist = false; calSheet(false); } });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && document.documentElement.classList.contains('ds-cal-open')) calSheet(false); });
    }
    x.hidden = false;
    cal.classList.remove('ds-cal-away'); cal.classList.add('ds-cal-sheet'); document.documentElement.classList.add('ds-cal-open'); cal.scrollTop = 0;
    if (!calHist) { try { history.pushState({ dsCal: 1 }, ''); calHist = true; } catch (e) {} }
    try { window.dispatchEvent(new Event('resize')); } catch (e) {}
  }
  /* v3.24.0(대표 지시): 공방이 홈의 기본이자 유일한 모습입니다. 공방을 아직 열지 않은 분께는 기본 공방(저장하지 않는 미리 보기)을 보여 드리고,
     물건을 누르면 그대로 서비스로 갑니다. 간단한 목록 보기는 없앴습니다(서버를 못 읽을 때만 목록을 대신 보여 줌). */
  function run(h) {
    H = h || window.DS_HOME; if (!H || !H.sb) return;
    calSheet(/[?&]cal=1/.test(location.search));
    var cache = null; try { cache = JSON.parse(ls('ds.ws.cache') || 'null'); } catch (e) {}
    if (cache && cache.l) mountStage(cache.l, cache.a);
    Promise.resolve(H.sb.rpc('ds_ws_me')).then(function (r) {
      if (!r || r.error || !r.data) { if (!document.getElementById('ds-ws-home')) dock(true); return; }   /* 서버를 못 읽으면 목록으로 대신 */
      credit(r.data.credits);
      var p = r.data.profile, C = window.WS_CAT; if (H) H._me = r.data;
      if (H) H._status = (p && p.status) || '';
      if (!p || !p.layout) { H._preview = true; ls('ds.ws.cache', null); need(function () { mountStage(window.WS_CAT.defaultLayout('wood'), window.WS_CAT.defaultAvatar('wood')); }); return; }
      H._preview = false;
      if (r.data.attended === false) Promise.resolve(H.sb.rpc('ds_ws_attend')).then(function (a) {
        a = a && a.data; if (!a || !a.ok || a.already || !a.earned || !a.earned.length) return;
        credit(a.balance); var hb = document.getElementById('ds-ws-home'); if (!hb) return; var n = document.createElement('p'); n.className = 'att'; n.setAttribute('role', 'status');
        n.textContent = '출석 ' + a.earned.map(function (e) { return '+' + e.amount + ' 크레딧'; }).join(' · ') + ' (연속 ' + a.streak + '일)'; hb.appendChild(n); setTimeout(function () { n.remove(); }, 6000);
      }).catch(function () {});
      ls('ds.ws.cache', JSON.stringify({ l: p.layout, a: p.avatar }));
      mountStage(p.layout, Object.assign({}, (C && C.DEFAULT_AV) || {}, p.avatar || {}));
    }).catch(function () { if (!document.getElementById('ds-ws-home')) dock(true); });
  }

  /* 키보드 화살표로 아바타 걷기(대표 지시 2026-11-14) */
  document.addEventListener('keydown', function (e) {
    var dv = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key]; if (!dv || !stage || !stage.walkTo || e.altKey || e.ctrlKey || e.metaKey) return;
    var tg = e.target; if (tg && (tg.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(tg.tagName))) return;
    if (document.documentElement.classList.contains('ds-cal-open')) return;
    var p = stage.tileOf && stage.tileOf('av'); if (!p) return;
    var x = Math.max(0, Math.min(6, p.x + dv[0])), y = Math.max(0, Math.min(6, p.y + dv[1])); if (x === p.x && y === p.y) return;
    e.preventDefault(); if (PLAY) PLAY.walk(x, y); else stage.walkTo(x, y);
  });
  window.addEventListener('ds:home-ready', function (e) { run(e.detail); });
  if (window.DS_HOME) run(window.DS_HOME);
})();
