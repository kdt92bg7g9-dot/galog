/* DATASMITH 홈 다이어리 (v3.40.0, 2026-11-15 대표 지시 — 시안 「C + 공방 ③」)
   · 넓은 화면: 왼쪽 = 공방(아바타)·붙여 둔 메모지, 오른쪽 = 달력(월)·그날의 한 장. 좁은 화면: 공방 → 달력 → 그날의 한 장 → 메모지 순서로 쌓습니다.
   · 공방 팩스 옆에 「방명록」「상점」 단추를 둡니다(공방 화면의 그 칸으로 바로).
   · 그날의 한 장: 다이어리 한 줄(ds_diary.line)과 다꾸 아이템(ds_diary.deco, sql/1170)을 보여 주고, 이용자가 직접 적거나 붙일 때만 저장합니다.
   · 메모지는 읽기만 합니다(고치기·떼기는 다이어리 메모지 화면에서).
   · 색은 홈 토큰(--coal·--white·--mid·--hair·--hair2·--os-accent)만 씁니다. 메모지 종이 색은 다이어리 메모지와 같은 값.
   · 되돌리기: index.html 의 이 파일 한 줄 삭제(달력은 다시 벽 달력 속으로 들어갑니다) */
(function () {
  'use strict';
  if (!/^\/(index\.html)?$/.test(location.pathname) || window.__dsHomeDiary) return;
  window.__dsHomeDiary = 1;
  var H = null, sel = null, range = null, deco = {}, lines = {}, decoCol = true, owned = null, built = false;
  var PAPER = { y: '#F7E08A', p: '#F6C2D2', b: '#BFE2F5', g: '#C6EBC8', o: '#F8C99A' };
  var WD = ['일', '월', '화', '수', '목', '금', '토'];
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pd(s) { var a = String(s).split('-'); return new Date(+a[0], +a[1] - 1, +a[2]); }
  function toast(m) { try { if (window.DS_TOAST) return window.DS_TOAST(m); } catch (e) {} var t = document.createElement('div'); t.setAttribute('role', 'status'); t.textContent = m; t.style.cssText = 'position:fixed;left:50%;bottom:calc(96px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:9500;background:var(--white);color:var(--coal);padding:10px 16px;border-radius:12px;font-size:12.5px;max-width:86vw'; document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2600); }
  function cat(cb) {
    if (window.WS_CAT && window.WS_CAT.dkUrl) return cb(window.WS_CAT);
    /* 예전 목록이 기기에 남아 다꾸 그림이 없으면 새 목록을 한 번 더 받고, 그래도 없으면 그림 없이 그립니다 */
    var n = 0; (function wait() { if (window.WS_CAT && window.WS_CAT.dkUrl) return cb(window.WS_CAT); if (n === 15 && !document.getElementById('ds-hd-cat')) { var s = document.createElement('script'); s.id = 'ds-hd-cat'; s.src = '/workshop/ws-catalog.js?v=3.40.0'; document.head.appendChild(s); } if (++n < 60) return setTimeout(wait, 150); cb({ dkUrl: function () { return ''; }, dkCover: function () { return ''; }, BY: {}, ITEMS: [] }); })();
  }
  function css() {
    if ($('ds-hd-css')) return;
    var f = document.createElement('link'); f.rel = 'stylesheet'; f.href = 'https://fonts.googleapis.com/css2?family=Hi+Melody&display=swap'; document.head.appendChild(f);
    var s = document.createElement('style'); s.id = 'ds-hd-css';
    s.textContent = '#ds-hd{display:grid;gap:14px;margin:14px 0 6px}#ds-hd .hd-l,#ds-hd .hd-r{display:flex;flex-direction:column;gap:14px;min-width:0}'
      + '@media (min-width:960px){#ds-hd{grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);align-items:stretch;gap:22px}}'
      /* 휴대폰(v3.42.0, 대표 지시): 쪽마다 오른쪽→왼쪽으로 넘기는 다이어리. 1쪽 공방·메모지, 2쪽 달력, 3쪽 그날의 한 장 */
      + '#ds-hd #ds-ws-home,#ds-hd #ds-ws-pick,#ds-hd #ds-cal{margin:0!important}#ds-hd #ds-ws-cred{margin:0}'
      + '#ds-hd #ds-cal .mg .n,#ds-hd #ds-cal .ch b,#ds-hd-day h2,#ds-hd-day .ln,#ds-hd-memo .nt{font-family:"Hi Melody",var(--font,inherit)}'
      + '#ds-hd #ds-cal .ch b{font-size:22px;font-weight:400}#ds-hd #ds-cal .mg .n{font-size:18px;font-weight:400}'
      + '#ds-hd #ds-cal .mg button{position:relative}#ds-hd #ds-cal .mg .hd-st{position:absolute;right:1px;bottom:1px;width:18px;height:18px;pointer-events:none;image-rendering:pixelated}#ds-hd #ds-cal .mg .hd-ln{position:absolute;left:4px;top:4px;width:5px;height:5px;border-radius:50%;background:var(--os-accent,var(--white));pointer-events:none}'
      + '#ds-hd-day{position:relative;overflow:hidden;background:var(--coal);border:1px solid var(--hair);border-radius:22px;padding:22px 16px 16px;color:var(--white)}'
      + '#ds-hd-day .tp{position:absolute;left:-8px;top:10px;width:96px;height:26px;transform:rotate(-6deg);opacity:.9}#ds-hd-day .tp.df{left:-10px;top:12px;width:84px;height:20px;background:var(--os-accent,var(--hair2));opacity:.55}'
      + '#ds-hd-day h2{margin:12px 0 0;font-size:30px;font-weight:400;line-height:1.1}#ds-hd-day .ln{margin:8px 0 0;font-size:22px;line-height:1.45;white-space:pre-wrap;word-break:keep-all}#ds-hd-day .ln.em{color:var(--mid)}'
      + '#ds-hd-day .dk{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:10px;min-height:44px}#ds-hd-day .dk img{width:44px;height:44px;image-rendering:pixelated}#ds-hd-day .dk img.tape{width:72px;height:36px}'
      + '#ds-hd-day button,#ds-hd-day a.b{min-height:44px;padding:0 14px;border-radius:12px;border:1px solid var(--hair2);background:none;color:var(--white);font:inherit;font-size:13px;font-weight:600;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center;justify-content:center}'
      + '#ds-hd-day button.pri{background:var(--os-accent,var(--white));border-color:transparent;color:var(--coal);font-weight:800}'
      + '#ds-hd-day form{margin-top:12px}#ds-hd-day label{display:block;font-size:12px;color:var(--mid);margin-bottom:6px}#ds-hd-day .rw{display:flex;gap:8px}#ds-hd-day input{flex:1;min-width:0;min-height:46px;padding:0 12px;border-radius:12px;border:1px solid var(--hair2);background:var(--bg,var(--coal));color:var(--white);font:inherit;font-size:15px}'
      + '#ds-hd-day .ft{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}'
      + '#ds-hd-memo h2{margin:0 0 8px;font-size:13.5px;font-weight:700}#ds-hd-memo .ns{display:flex;gap:10px;align-items:stretch;flex-wrap:wrap}'
      + '#ds-hd-memo .nt{white-space:pre-line;flex:1 1 120px;min-height:84px;max-width:220px;padding:10px 12px;color:#2A2610;font-size:18px;line-height:1.3;text-decoration:none;box-shadow:0 4px 10px rgba(0,0,0,.3);word-break:keep-all;overflow:hidden;display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical}'
      + '#ds-hd-memo .nt:nth-child(odd){transform:rotate(-2deg)}#ds-hd-memo .nt:nth-child(even){transform:rotate(2deg)}#ds-hd-memo .nt:focus-visible{outline:2px solid var(--white);outline-offset:3px}'
      + '#ds-hd-memo .add{flex:0 0 56px;min-height:84px;display:grid;place-items:center;border-radius:12px;border:1px dashed var(--hair2);color:var(--os-accent,var(--white));font-size:24px;text-decoration:none}#ds-hd-memo .em{font-size:12.5px;color:var(--mid);margin:0 0 8px}'
      + '#ds-ws-home:has(#ds-hd-tools) .mkws{margin-top:74px!important}#ds-hd-tools{position:absolute;right:68px;top:14px;display:flex;gap:6px;z-index:3}#ds-hd-tools a{width:52px;height:66px;display:flex;flex-direction:column;align-items:center;gap:2px;text-decoration:none;color:inherit;image-rendering:pixelated}#ds-hd-tools svg{width:40px;height:46px;display:block;filter:drop-shadow(0 2px 0 rgba(0,0,0,.35))}#ds-hd-tools span{font:700 11px/1.4 system-ui,sans-serif;padding:1px 7px;border-radius:999px;background:rgba(0,0,0,.55);color:#F2F0EA}#ds-hd-tools a:focus-visible{outline:2px solid var(--os-accent,var(--white));outline-offset:3px;border-radius:8px}'
      + '#ds-hd-pk{position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.55);display:flex;align-items:flex-end;justify-content:center}#ds-hd-pk .c{width:100%;max-width:520px;max-height:88vh;overflow:auto;background:var(--coal);color:var(--white);border:1px solid var(--hair2);border-radius:18px 18px 0 0;padding:18px 16px calc(20px + env(safe-area-inset-bottom))}@media (min-width:700px){#ds-hd-pk{align-items:center}#ds-hd-pk .c{border-radius:18px}}'
      + '#ds-hd-pk h3{margin:0 0 4px;font-size:17px}#ds-hd-pk p{margin:0 0 12px;font-size:12.5px;color:var(--mid);line-height:1.6}#ds-hd-pk h4{margin:14px 0 8px;font-size:13px}'
      + '#ds-hd-pk .g{display:grid;grid-template-columns:repeat(auto-fill,minmax(72px,1fr));gap:8px}#ds-hd-pk .g button{position:relative;display:flex;flex-direction:column;align-items:center;gap:3px;padding:8px 4px;border-radius:12px;border:1.5px solid var(--hair);background:none;color:var(--white);font:inherit;font-size:11px;cursor:pointer;min-height:84px}'
      + '#ds-hd-pk .g img{width:44px;height:44px;image-rendering:pixelated;object-fit:contain}#ds-hd-pk .g button[aria-pressed=true]{border-color:var(--os-accent,var(--white));background:color-mix(in srgb,var(--os-accent,#C3B4F2) 14%,transparent)}#ds-hd-pk .g button.lk{opacity:.55}#ds-hd-pk .g em{font-style:normal;font-size:10.5px;color:var(--mid)}'
      + '#ds-hd-pk .r{display:flex;gap:8px;margin-top:16px}#ds-hd-pk .r>*{flex:1;min-height:46px;border-radius:12px;border:1px solid var(--hair2);background:none;color:var(--white);font:inherit;font-weight:700;cursor:pointer;display:flex;align-items:center;justify-content:center;text-decoration:none}#ds-hd-pk .r .pri{background:var(--os-accent,var(--white));color:var(--coal);border-color:transparent}'
      + '@media (prefers-reduced-motion:reduce){#ds-hd-memo .nt{transform:none!important}}'
      /* 책(다이어리) 모양: 표지(--cv, 상점에서 고름)가 테두리, 안쪽은 점 모눈 종이. 넓은 화면은 펼친 두 쪽 + 가운데 고리 */
      + '#ds-hd{--cv:linear-gradient(135deg,#3A3742,#2B2930 55%);--pp:radial-gradient(var(--hair) 1px,transparent 1.3px) 0 0/18px 18px,var(--bg);position:relative;isolation:isolate;background:var(--cv);padding:16px;border-radius:26px;box-shadow:0 22px 44px -22px rgba(0,0,0,.65),inset 0 0 0 1px rgba(255,255,255,.08)}'
      + '#ds-hd::before{content:"";position:absolute;inset:14px;border-radius:14px;background:var(--pp);z-index:-1;box-shadow:0 1px 0 rgba(255,255,255,.05),0 6px 14px -6px rgba(0,0,0,.5)}'
      + '#ds-hd::after{content:"";position:absolute;left:44px;right:44px;top:6px;height:20px;background:radial-gradient(circle at 50% 50%,transparent 3.5px,#D9D6E2 4px,#8E8BA0 6px,transparent 6.6px) 0 0/34px 20px repeat-x;pointer-events:none}'
      + '@media (max-width:959px){#ds-hd{display:grid;grid-auto-flow:column;grid-auto-columns:100%;gap:0;align-items:start;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;overscroll-behavior-x:contain;scrollbar-width:none;padding:28px 12px 14px;perspective:1600px;transition:height .35s ease;background:radial-gradient(circle at 50% 50%,transparent 3.5px,#D9D6E2 4px,#8E8BA0 6px,transparent 6.6px) 26px 6px/34px 20px repeat-x,var(--cv)}'
      + '#ds-hd::-webkit-scrollbar{display:none}#ds-hd::before,#ds-hd::after{display:none}#ds-hd .hd-r{display:contents}'
      + '#ds-hd .hd-l,#ds-hd #ds-cal,#ds-hd #ds-hd-day{scroll-snap-align:start;scroll-snap-stop:always;min-width:0;background:var(--pp);border:0;border-radius:5px 14px 14px 5px;padding:14px 12px;box-shadow:inset 12px 0 14px -12px rgba(0,0,0,.5),0 4px 12px -6px rgba(0,0,0,.5);transform-origin:0 50%;backface-visibility:hidden}'
      + '#ds-hd .hd-l{display:flex;flex-direction:column;gap:14px}#ds-hd #ds-hd-day{padding-top:26px}}'
      + '#ds-hd-nav{display:none}@media (max-width:959px){#ds-hd-box{position:relative}#ds-hd-nav{display:flex;align-items:center;justify-content:center;gap:6px;margin:10px 0 0}#ds-hd-nav button{min-width:44px;min-height:44px;border-radius:12px;border:1px solid var(--hair2);background:none;color:var(--white);font:inherit;font-size:18px;cursor:pointer}#ds-hd-nav button:disabled{opacity:.35;cursor:default}'
      + '#ds-hd-nav .dt{display:flex;gap:4px}#ds-hd-nav .dt button{min-width:0;width:auto;padding:0 10px;font-size:12px;font-weight:600;color:var(--mid);border-color:transparent}#ds-hd-nav .dt button[aria-current=true]{color:var(--white);border-color:var(--os-accent,var(--white))}}'
      + '#ds-hd-guide{position:absolute;inset:0;z-index:5;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:24px;text-align:center;border-radius:26px;background:color-mix(in srgb,var(--bg,#0A0A0B) 78%,transparent);color:var(--white)}#ds-hd-guide b{font-size:17px}#ds-hd-guide p{margin:0;font-size:13.5px;color:var(--mid);line-height:1.6}'
      + '#ds-hd-guide .hand{position:relative;width:180px;height:70px}#ds-hd-guide .hand svg{position:absolute;left:110px;top:6px;width:44px;height:52px;animation:dsHand 1.8s cubic-bezier(.45,.05,.35,1) infinite}#ds-hd-guide .hand i{position:absolute;left:30px;right:30px;top:58px;height:3px;border-radius:2px;background:linear-gradient(90deg,var(--os-accent,var(--white)),transparent);transform-origin:100% 50%;animation:dsTrail 1.8s cubic-bezier(.45,.05,.35,1) infinite}'
      + '@keyframes dsHand{0%{transform:translateX(0);opacity:0}12%{opacity:1}70%{transform:translateX(-90px);opacity:1}100%{transform:translateX(-90px);opacity:0}}@keyframes dsTrail{0%,12%{transform:scaleX(0)}70%{transform:scaleX(1);opacity:1}100%{transform:scaleX(1);opacity:0}}'
      + '#ds-hd-guide button{min-height:46px;padding:0 22px;border-radius:12px;border:0;background:var(--os-accent,var(--white));color:var(--coal);font:inherit;font-weight:800;cursor:pointer}@media (prefers-reduced-motion:reduce){#ds-hd-guide .hand svg,#ds-hd-guide .hand i{animation:none}}'
      + '@media (min-width:960px){#ds-hd{gap:0;padding:18px}#ds-hd::before{display:none}#ds-hd .hd-l,#ds-hd .hd-r{background:var(--pp);padding:20px 22px 22px}#ds-hd .hd-l{border-radius:14px 4px 4px 14px;box-shadow:inset -16px 0 20px -16px rgba(0,0,0,.5)}#ds-hd .hd-r{border-radius:4px 14px 14px 4px;box-shadow:inset 16px 0 20px -16px rgba(0,0,0,.5)}'
      + '#ds-hd::after{left:calc(18px + (100% - 36px) / 2.15);right:auto;top:44px;bottom:44px;width:24px;height:auto;transform:translateX(-50%);background:radial-gradient(circle at 50% 50%,transparent 3.5px,#D9D6E2 4px,#8E8BA0 6px,transparent 6.6px) 0 0/24px 38px repeat-y}}';
    /* 정리(v3.43.0, 대표 지시 「번잡하다」): 한 쪽에 한 가지 일만 — 민 종이, 가는 고리, New 는 책에 하나, 공방 안내 글은 처음 한 번만, 물건 이름은 누를 때만,
       달력 쪽은 달력만(보기·거르기·그날 일정 적기는 「⋯」 안), 손글씨 글꼴은 쪽 제목에만 */
    s.textContent += '#ds-hd{--pp:var(--bg)}#ds-hd::after{background:radial-gradient(circle at 50% 50%,transparent 2.6px,#CFCBDA 3px,#8E8BA0 4.4px,transparent 4.9px) 0 0/30px 20px repeat-x}@media (min-width:960px){#ds-hd::after{background:radial-gradient(circle at 50% 50%,transparent 2.6px,#CFCBDA 3px,#8E8BA0 4.4px,transparent 4.9px) 0 0/24px 40px repeat-y}}'
      + '@media (max-width:959px){#ds-hd{background:radial-gradient(circle at 50% 50%,transparent 2.6px,#CFCBDA 3px,#8E8BA0 4.4px,transparent 4.9px) 24px 6px/30px 20px repeat-x,var(--cv)}}'
      + '#ds-hd [data-ds-new-on="1"]::before,#ds-hd .ds-new-dot{display:none!important}#ds-hd-box{position:relative}'
      + '#ds-hd:not(.tips) #ds-ws-home .hint,#ds-hd:not(.tips) #ds-ws-home .kb{display:none}#ds-hd #ds-ws-home .lb button:not([aria-pressed=true]) em{display:none}'
      + '#ds-hd #ds-ws-home .ft a[href*="explore"]{display:none}#ds-hd-tools span,#ds-hd #ds-fax-dev span{display:none}#ds-hd-tools a{height:52px}#ds-hd #ds-fax-dev{height:52px}'
      + '#ds-hd #ds-cal .mg .n{font-family:inherit;font-size:15px;font-weight:500}#ds-hd #ds-cal:not(.more) .vw,#ds-hd #ds-cal:not(.more) [data-flt],#ds-hd #ds-cal:not(.more) .ag,#ds-hd #ds-cal:not(.more) .flt{display:none!important}'
      + '#ds-hd #ds-cal .hd-more{font-size:18px;line-height:1}#ds-hd #ds-cal.more .hd-more{border-color:var(--os-accent,var(--white))}'
      + '#ds-hd-day .tt{color:inherit;text-decoration:none;display:inline-block}#ds-hd-day .tt:focus-visible{outline:2px solid var(--os-accent,var(--white));outline-offset:4px;border-radius:8px}#ds-hd-day h2 small{font-family:inherit;font-size:13px;color:var(--mid);margin-left:6px}'
      + '#ds-hd-day .lnf{position:relative;margin-top:10px}#ds-hd-day .lnf input{width:100%;box-sizing:border-box;min-height:48px;padding:6px 64px 6px 2px;border:0;border-bottom:1px dashed var(--hair2);border-radius:0;background:transparent;color:var(--white);font:inherit;font-size:17px;line-height:1.5}'
      + '#ds-hd-day .lnf input:focus{outline:0;border-bottom:1.5px solid var(--os-accent,var(--white))}#ds-hd-day .lnf input::placeholder{color:var(--mid)}#ds-hd-day .lnf .sv{position:absolute;right:0;top:4px;min-height:40px;padding:0 14px;display:none}#ds-hd-day .lnf.dirty .sv{display:inline-flex}'
      + '#ds-hd-day .lnf .sv{background:var(--os-accent,var(--white));border-color:transparent;color:var(--coal);font-weight:800}'
      + '#ds-hd-day .ev{list-style:none;margin:12px 0 0;padding:0;display:grid;gap:2px}#ds-hd-day .ev a{display:flex;align-items:center;gap:8px;min-height:40px;color:var(--white);text-decoration:none;font-size:14px}#ds-hd-day .ev i{flex:none;width:8px;height:8px;border-radius:50%}#ds-hd-day .ev span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#ds-hd-day .ev small{color:var(--mid);font-size:12px;white-space:nowrap}#ds-hd-day .ev .mo{font-size:12px;color:var(--mid);padding-left:16px}'
      + '#ds-hd-day .ft{margin-top:14px}#ds-hd-day .dk{min-height:0}'
      + '#ds-hd-pk .tb{display:flex;gap:6px;margin:0 0 12px}#ds-hd-pk .tb button{flex:1;min-height:44px;border-radius:12px;border:1px solid var(--hair2);background:none;color:var(--mid);font:inherit;font-weight:700;cursor:pointer}#ds-hd-pk .tb button[aria-selected=true]{color:var(--white);border-color:var(--os-accent,var(--white))}';
    document.head.appendChild(s);
  }

  /* ---------- 배치 ---------- */
  function build() {
    var dock = $('os-dock'), cal = $('ds-cal'); if (!dock || !cal) return false;
    css();
    var hd = $('ds-hd');
    if (!hd) {
      hd = document.createElement('section'); hd.id = 'ds-hd';
      try { if (!localStorage.getItem('ds.dary.tips')) { hd.classList.add('tips'); localStorage.setItem('ds.dary.tips', '1'); } } catch (e) {}   /* 공방 안내 글은 처음 한 번만 */ hd.setAttribute('aria-label', '내 공방과 D/ARY');
      hd.innerHTML = '<div class="hd-l"><div id="ds-hd-memo"></div></div><div class="hd-r"><div id="ds-hd-day" aria-live="polite"></div></div>';
      var box = document.createElement('div'); box.id = 'ds-hd-box'; box.setAttribute('data-ds-new', '2026-11-16'); box.appendChild(hd);
      var hero = document.querySelector('.os-hero'); if (hero && hero.parentNode) hero.parentNode.insertBefore(box, hero.nextSibling); else dock.parentNode.insertBefore(box, dock);
      pager(hd, box);
    }
    var r = hd.querySelector('.hd-r'); if (cal.parentNode !== r) r.insertBefore(cal, r.firstChild);
    cal.classList.remove('ds-cal-away', 'ds-cal-sheet');
    ['ds-ws-home', 'ds-ws-pick'].forEach(function (id) { var e = $(id); if (e && e.parentNode !== hd.querySelector('.hd-l')) hd.querySelector('.hd-l').insertBefore(e, hd.querySelector('.hd-l').firstChild); });
    var cr = $('ds-ws-cred'), ws = $('ds-ws-home'); if (cr && ws && cr.nextSibling !== ws) ws.parentNode.insertBefore(cr, ws);
    tools();
    return true;
  }
  /* ---------- 휴대폰: 쪽 넘기기(v3.42.0, 대표 지시) ----------
     · 오른쪽에서 왼쪽으로 밀면 다음 쪽. 넘어가는 쪽은 왼쪽 가장자리(책등)를 축으로 접히듯 돌아갑니다(움직임 줄이기 설정이면 미끄러지기만).
     · 쪽 높이에 맞춰 책 높이가 바뀝니다. 아래 단추(이전·쪽 이름·다음)로도 넘길 수 있습니다. 처음 한 번 넘기는 법을 그림으로 알려 드립니다. */
  var PG = ['공방', '달력', '그날의 한 장'];
  function mobile() { try { return window.matchMedia('(max-width:959px)').matches; } catch (e) { return false; } }
  function calm() { try { return window.matchMedia('(prefers-reduced-motion:reduce)').matches; } catch (e) { return false; } }
  function pages(hd) { return [hd.querySelector('.hd-l'), $('ds-cal'), $('ds-hd-day')].filter(Boolean); }
  function pager(hd, box) {
    var nav = document.createElement('div'); nav.id = 'ds-hd-nav'; nav.setAttribute('role', 'group'); nav.setAttribute('aria-label', 'D/ARY 쪽 넘기기');
    nav.innerHTML = '<button type="button" data-pg="-1" aria-label="이전 쪽">‹</button><span class="dt">' + PG.map(function (n, i) { return '<button type="button" data-go="' + i + '">' + n + '</button>'; }).join('') + '</span><button type="button" data-pg="1" aria-label="다음 쪽">›</button>';
    box.appendChild(nav);
    var cur = 0, raf = 0;
    function w() { var cs = getComputedStyle(hd); return hd.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight); }
    hd._go = function (i) { go(i); };
    function go(i) { var ps = pages(hd); i = Math.max(0, Math.min(ps.length - 1, i)); hd.scrollTo({ left: i * w(), behavior: calm() ? 'auto' : 'smooth' }); }
    function fit() {
      var ps = pages(hd);
      if (!mobile()) { hd.style.height = ''; ps.forEach(function (p) { p.style.transform = ''; p.style.filter = ''; }); return; }
      var x = hd.scrollLeft / Math.max(1, w()), i = Math.round(x), p = ps[i]; if (!p) return;
      if (i !== cur) { cur = i; }
      var cs = getComputedStyle(hd); hd.style.height = (p.offsetHeight + parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom)) + 'px';
      [].forEach.call(nav.querySelectorAll('[data-go]'), function (b, k) { b.setAttribute('aria-current', String(k === cur)); });
      nav.querySelector('[data-pg="-1"]').disabled = cur === 0; nav.querySelector('[data-pg="1"]').disabled = cur >= ps.length - 1;
      if (calm()) return;
      ps.forEach(function (pg, k) {
        var d = k - x;   /* 0 = 지금 쪽, 음수 = 넘어가는 쪽, 양수 = 다음 쪽 */
        if (d < 0 && d > -1) { pg.style.transform = 'rotateY(' + (-d * 62).toFixed(1) + 'deg)'; pg.style.filter = 'brightness(' + (1 + d * 0.45).toFixed(2) + ')'; }
        else if (d > 0 && d < 1) { pg.style.transform = 'scale(' + (1 - d * 0.04).toFixed(3) + ')'; pg.style.filter = 'brightness(' + (1 - d * 0.25).toFixed(2) + ')'; }
        else { pg.style.transform = ''; pg.style.filter = ''; }
      });
    }
    hd.addEventListener('scroll', function () { if (!raf) raf = requestAnimationFrame(function () { raf = 0; fit(); }); }, { passive: true });
    window.addEventListener('resize', fit);
    if (window.ResizeObserver) { var ro = new ResizeObserver(function () { fit(); }); setTimeout(function () { pages(hd).forEach(function (p) { ro.observe(p); }); }, 600); }
    hd.addEventListener('click', function (e) { if (mobile() && e.target.closest('#ds-cal .mg [data-day]')) setTimeout(function () { go(2); }, 380); });
    nav.addEventListener('click', function (e) { var b = e.target.closest('[data-pg]'); if (b) return go(cur + +b.getAttribute('data-pg')); var g = e.target.closest('[data-go]'); if (g) go(+g.getAttribute('data-go')); });
    hd.addEventListener('keydown', function (e) { if (!mobile() || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return; if (e.key === 'PageDown') { e.preventDefault(); go(cur + 1); } if (e.key === 'PageUp') { e.preventDefault(); go(cur - 1); } });
    setTimeout(fit, 300); setTimeout(fit, 1500);
    /* 처음 한 번: 넘기는 법 안내(그림) */
    var seen = null; try { seen = localStorage.getItem('ds.dary.swipe'); } catch (e) {}
    if (!seen && mobile()) setTimeout(function () {
      var g = document.createElement('div'); g.id = 'ds-hd-guide'; g.setAttribute('role', 'dialog'); g.setAttribute('aria-label', 'D/ARY 넘기는 법');
      g.innerHTML = '<div class="hand" aria-hidden="true"><i></i><svg viewBox="0 0 22 26"><path d="M8 2.5a1.8 1.8 0 0 1 3.6 0V11l6.2 1.3a2.4 2.4 0 0 1 1.9 2.6l-.8 6.4A4 4 0 0 1 15 25H10a4 4 0 0 1-3.2-1.6L2.4 17.6a1.9 1.9 0 0 1 2.9-2.4L8 17.6z" fill="#F4F3EF" stroke="#0A0A0B" stroke-width="1"/></svg></div><b>D/ARY는 옆으로 넘깁니다</b><p>오른쪽에서 왼쪽으로 밀면 다음 쪽(달력 · 그날의 한 장)이 나옵니다.<br>아래 단추로도 넘길 수 있습니다.</p><button type="button">알겠습니다</button>';
      box.appendChild(g); var b = g.querySelector('button'); b.focus({ preventScroll: true });
      b.addEventListener('click', function () { g.remove(); try { localStorage.setItem('ds.dary.swipe', '1'); } catch (e) {} if (!calm()) { go(1); setTimeout(function () { go(0); }, 900); } });
    }, 900);
  }

  /* 팩스 옆 방명록·상점(대표 지시 2026-11-15) */
  function tools() {
    var ws = $('ds-ws-home'); if (!ws || $('ds-hd-tools') || !$('ds-fax-dev')) return;
    var t = document.createElement('div'); t.id = 'ds-hd-tools';
    t.innerHTML = '<a href="/workshop/?tab=shop&amp;cat=dk" aria-label="상점 — 다꾸 아이템과 공방 꾸밈"><svg viewBox="0 0 14 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="2" y="5" width="10" height="10" fill="#C3B4F2"/><rect x="2" y="5" width="10" height="2" fill="#9C8BEA"/><rect x="4" y="2" width="1" height="4" fill="#5F4FB3"/><rect x="9" y="2" width="1" height="4" fill="#5F4FB3"/><rect x="4" y="1" width="6" height="1" fill="#5F4FB3"/><rect x="6" y="9" width="2" height="2" fill="#F5CF4E"/></svg><span>상점</span></a>'
      + '<a href="/workshop/?tab=guest" aria-label="방명록"><svg viewBox="0 0 14 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="2" y="2" width="10" height="13" fill="#B7834F"/><rect x="3" y="3" width="8" height="11" fill="#F4F1E8"/><rect x="4" y="5" width="6" height="1" fill="#9AA3AE"/><rect x="4" y="7" width="6" height="1" fill="#9AA3AE"/><rect x="4" y="9" width="4" height="1" fill="#9AA3AE"/><rect x="9" y="10" width="2" height="2" fill="#F27A8A"/></svg><span>방명록</span></a>';
    ws.appendChild(t);
  }

  /* ---------- 그날의 한 장 ---------- */
  function loadRange(from, to) {
    var key = from + '~' + to; if (range === key) return Promise.resolve(); range = key;
    var q = function (cols) { return H.sb.from('ds_diary').select(cols).gte('day', from).lte('day', to).limit(62); };
    return Promise.resolve(q('day,line,mood' + (decoCol ? ',deco' : ''))).then(function (r) {
      if (r.error && decoCol && /deco/.test(String(r.error.message || ''))) { decoCol = false; return q('day,line,mood'); }
      return r;
    }).then(function (r) {
      if (!r || r.error) return;
      (r.data || []).forEach(function (x) { lines[x.day] = x.line || ''; deco[x.day] = Array.isArray(x.deco) ? x.deco : []; });
    }).catch(function () {});
  }
  function onCal(e) {
    var d = e.detail || {}; sel = d.sel; dayItems = Array.isArray(d.items) ? d.items : [];
    var ch = document.querySelector('#ds-hd #ds-cal .ch'); if (ch && !ch.querySelector('.hd-more')) { var mb = document.createElement('button'); mb.type = 'button'; mb.className = 'ib hd-more'; mb.setAttribute('aria-label', '보기 방식 · 거르기 · 그날 일정 적기'); var cl = $('ds-cal'); mb.setAttribute('aria-expanded', String(!!(cl && cl.classList.contains('more')))); mb.textContent = '⋯'; ch.appendChild(mb); }
    if (!build()) return;
    day();
    if (d.from && d.to) loadRange(d.from, d.to).then(function () { cells(); day(); });
    cells();
  }
  function cells() {
    cat(function (C) {
      [].forEach.call(document.querySelectorAll('#ds-hd #ds-cal .mg [data-day]'), function (b) {
        var k = b.getAttribute('data-day'), ds = deco[k] || [], st = b.querySelector('.hd-st'), ln = b.querySelector('.hd-ln');
        var first = ds.filter(function (x) { return x.indexOf('dk_tape_') !== 0; })[0] || ds[0];
        if (first) { if (!st) { st = document.createElement('img'); st.className = 'hd-st'; st.alt = ''; b.appendChild(st); } if (st.getAttribute('data-k') !== first) { st.setAttribute('data-k', first); st.src = C.dkUrl(first); } }
        else if (st) st.remove();
        if (lines[k]) { if (!ln) { ln = document.createElement('i'); ln.className = 'hd-ln'; ln.setAttribute('aria-hidden', 'true'); b.appendChild(ln); } } else if (ln) ln.remove();
      });
    });
  }
  /* 그날의 한 장(v3.43.0 정리): 제목을 누르면 D/ARY 화면, 한 줄은 쪽 위에 바로 적고(바꾸면 「적기」가 나타남), 꾸미기는 단추 하나, 그날 일정은 목록으로 */
  var dayItems = [];
  function day() {
    var el = $('ds-hd-day'); if (!el || !sel) return;
    var d = pd(sel), t = new Date(), isT = d.toDateString() === t.toDateString(), ln = lines[sel] || '', ds = deco[sel] || [];
    cat(function (C) {
      var tape = ds.filter(function (x) { return x.indexOf('dk_tape_') === 0; })[0];
      var rest = ds.filter(function (x) { return x !== tape; });
      var SC = { asset: '#8FBFE3', pet: '#7FD1B9', cv: '#C0CE7A', workout: '#F0A58F', envelope: '#D79AAE', business: '#E8B04B' };
      el.innerHTML = (tape ? '<img class="tp" alt="" src="' + C.dkUrl(tape) + '">' : '')
        + '<a class="tt" href="/diary/" aria-label="' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 — D/ARY에서 열기"><h2>' + d.getDate() + '일의 한 장' + (isT ? ' <small>오늘</small>' : '') + '</h2></a>'
        + '<form class="lnf" autocomplete="off"><input id="ds-hd-in" maxlength="300" aria-label="이날의 한 줄" placeholder="이날을 한 줄로 남겨 보시길 바랍니다" value="' + esc(ln) + '"><button type="submit" class="sv">적기</button></form>'
        + (rest.length ? '<div class="dk">' + rest.map(function (k) { var it = C.BY[k]; return '<img alt="' + esc(it ? it.n : '') + '" src="' + C.dkUrl(k) + '">'; }).join('') + '</div>' : '')
        + (dayItems.length ? '<ul class="ev">' + dayItems.slice(0, 6).map(function (x) { return '<li><a href="' + esc(x.href || '/') + '"><i style="background:' + (SC[x.svc] || 'var(--os-accent,var(--white))') + '"></i><span>' + esc(x.title) + '</span><small>' + esc(x.meta || '') + '</small></a></li>'; }).join('') + (dayItems.length > 6 ? '<li class="mo">그 밖에 ' + (dayItems.length - 6) + '개</li>' : '') + '</ul>' : '')
        + '<div class="ft">' + (decoCol ? '<button type="button" data-pk="1">꾸미기</button>' : '') + '<button type="button" data-add="1">일정 · 메모</button></div>';
    });
  }
  function saveLine(v) {
    v = String(v || '').trim().slice(0, 300); if (v === (lines[sel] || '')) return;
    var dy = sel;
    Promise.resolve(H.sb.from('ds_diary').upsert({ user_id: H.uid, day: dy, line: v || null, updated_at: new Date().toISOString() }, { onConflict: 'user_id,day' })).then(function (r) {
      if (r && r.error) throw r.error; lines[dy] = v; cells(); day(); toast(v ? '적었습니다' : '한 줄을 비웠습니다');
    }).catch(function () { toast('저장하지 못했습니다. 잠시 후 다시 눌러 주시길 바랍니다.'); });
  }
  function myOwned() {
    if (owned) return Promise.resolve(owned);
    var me = H && H._me; if (me && me.owned) return Promise.resolve(owned = me.owned);
    return Promise.resolve(H.sb.rpc('ds_ws_me')).then(function (r) { owned = (r && r.data && r.data.owned) || {}; return owned; }).catch(function () { return (owned = {}); });
  }
  function picker() {
    var dy = sel, pick = (deco[dy] || []).slice();
    Promise.all([myOwned(), new Promise(function (ok) { cat(ok); })]).then(function (a) {
      var own = a[0] || {}, C = a[1], all = C.ITEMS.filter(function (d) { return d.c === 'dk' && !d.a && !d.cv; });
      var mine = all.filter(function (d) { return !d.p || (own[d.k] | 0) > 0; }), not = all.filter(function (d) { return d.p && !((own[d.k] | 0) > 0); });
      var ov = document.createElement('div'); ov.id = 'ds-hd-pk'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', '다꾸 붙이기');
      function card(d, lk) { return '<button type="button" data-k="' + d.k + '"' + (lk ? ' class="lk" data-lk="1"' : ' aria-pressed="' + (pick.indexOf(d.k) >= 0) + '"') + '><img alt="" src="' + C.dkUrl(d.k) + '">' + esc(d.n.replace(/ 스티커$/, '')) + (lk ? '<em>' + d.p.toLocaleString('ko-KR') + ' 크레딧</em>' : '') + '</button>'; }
      function draw() {
        ov.innerHTML = '<div class="c"><div class="tb" role="tablist"><button type="button" role="tab" aria-selected="true">그날 꾸미기</button><button type="button" role="tab" aria-selected="false" data-tab="cover">표지</button></div><h3>' + (pd(dy).getMonth() + 1) + '월 ' + pd(dy).getDate() + '일 꾸미기</h3><p>네 개까지 붙일 수 있습니다. 테이프는 「그날의 한 장」 위쪽에, 스티커는 달력 칸에도 보입니다. 다시 누르면 뗍니다.</p>'
          + '<h4>내 다꾸 아이템 <small style="color:var(--mid);font-weight:500">' + pick.length + '/4</small></h4><div class="g">' + mine.map(function (d) { return card(d, false); }).join('') + '</div>'
          + (not.length ? '<h4>상점에서 살 수 있는 것</h4><div class="g">' + not.map(function (d) { return card(d, true); }).join('') + '</div><p style="margin-top:8px">크레딧은 기록을 모으면 받는 무상 적립금입니다. 기준은 이용약관을 따르며 바뀔 수 있습니다. <a href="/workshop/?tab=shop&amp;cat=dk" style="color:inherit">상점 열기</a></p>' : '')
          + '<div class="r"><button type="button" data-x="1">닫기</button><button type="button" class="pri" data-ok="1">붙이기</button></div></div>';
      }
      draw(); document.body.appendChild(ov);
      var first = ov.querySelector('[data-ok]'); if (first) first.focus();
      function close() { ov.remove(); document.removeEventListener('keydown', k1); }
      function k1(e) { if (e.key === 'Escape') close(); }
      document.addEventListener('keydown', k1);
      ov.addEventListener('click', function (e) {
        if (e.target === ov || e.target.closest('[data-x]')) return close();
        if (e.target.closest('[data-tab=cover]')) { close(); return coverPicker(); }
        var b = e.target.closest('[data-k]');
        if (b && b.getAttribute('data-lk')) { location.href = '/workshop/?tab=shop&cat=dk'; return; }
        if (b) { var k = b.getAttribute('data-k'), i = pick.indexOf(k); if (i >= 0) pick.splice(i, 1); else if (pick.length >= 4) return toast('네 개까지 붙일 수 있습니다'); else pick.push(k); var y = ov.querySelector('.c').scrollTop; draw(); ov.querySelector('.c').scrollTop = y; return; }
        if (e.target.closest('[data-ok]')) {
          Promise.resolve(H.sb.rpc('ds_diary_deco', { p_day: dy, p_keys: pick })).then(function (r) {
            var d = r && r.data; if (r && r.error) throw r.error;
            if (!d || !d.ok) return toast(d && d.why === 'own' ? '아직 갖고 있지 않은 아이템이 있습니다' : '붙이지 못했습니다. 잠시 후 다시 해 주시길 바랍니다');
            deco[dy] = d.deco || []; close(); cells(); day(); toast(pick.length ? '붙였습니다' : '모두 뗐습니다');
          }).catch(function () { toast('지금은 붙일 수 없습니다. 잠시 후 다시 해 주시길 바랍니다'); });
        }
      });
    });
  }

  /* ---------- 다이어리 표지(상점에서 받는 테두리, sql/1171) ---------- */
  var coverKey = null, coverOk = true;
  function paint() { cat(function (C) { var hd = $('ds-hd'), v = C.dkCover && C.dkCover(coverKey || 'dk_cover_basic'); if (hd && v) hd.style.setProperty('--cv', v); }); }
  function cover() {
    paint();
    Promise.resolve(H.sb.from('ds_diary_prefs').select('cover').eq('user_id', H.uid).maybeSingle()).then(function (r) {
      if (r && r.error) { coverOk = false; day(); return; }
      coverKey = (r && r.data && r.data.cover) || null; paint();
    }).catch(function () { coverOk = false; });
  }
  function coverPicker() {
    Promise.all([myOwned(), new Promise(function (ok) { cat(ok); })]).then(function (a) {
      var own = a[0] || {}, C = a[1], all = C.ITEMS.filter(function (d) { return d.c === 'dk' && d.cv; }), cur = coverKey || 'dk_cover_basic', pick = cur;
      var mine = all.filter(function (d) { return !d.p || (own[d.k] | 0) > 0; }), not = all.filter(function (d) { return d.p && !((own[d.k] | 0) > 0); });
      var ov = document.createElement('div'); ov.id = 'ds-hd-pk'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'D/ARY 표지 고르기');
      function card(d, lk) { return '<button type="button" data-k="' + d.k + '"' + (lk ? ' class="lk" data-lk="1"' : ' aria-pressed="' + (pick === d.k) + '"') + '><img alt="" src="' + C.dkUrl(d.k) + '">' + esc(d.n.replace(/ 표지$/, '')) + (lk ? '<em>' + d.p.toLocaleString('ko-KR') + ' 크레딧</em>' : '') + '</button>'; }
      function draw() {
        ov.innerHTML = '<div class="c"><div class="tb" role="tablist"><button type="button" role="tab" aria-selected="false" data-tab="deco">그날 꾸미기</button><button type="button" role="tab" aria-selected="true">표지</button></div><h3>D/ARY 표지</h3><p>D/ARY를 감싸는 표지를 고릅니다. 누르면 바로 미리 보입니다.</p><h4>내 표지</h4><div class="g">' + mine.map(function (d) { return card(d, false); }).join('') + '</div>'
          + (not.length ? '<h4>상점에서 받을 수 있는 표지</h4><div class="g">' + not.map(function (d) { return card(d, true); }).join('') + '</div><p style="margin-top:8px">크레딧은 기록을 모으면 받는 무상 적립금입니다. 기준은 이용약관을 따르며 바뀔 수 있습니다. <a href="/workshop/?tab=shop&amp;cat=dk" style="color:inherit">상점 열기</a></p>' : '')
          + '<div class="r"><button type="button" data-x="1">닫기</button><button type="button" class="pri" data-ok="1">이 표지로</button></div></div>';
      }
      function prev(k) { var hd = $('ds-hd'); if (hd) hd.style.setProperty('--cv', C.dkCover(k)); }
      draw(); document.body.appendChild(ov); var f0 = ov.querySelector('[data-ok]'); if (f0) f0.focus();
      function close(keep) { ov.remove(); document.removeEventListener('keydown', k1); if (!keep) prev(cur); }
      function k1(e) { if (e.key === 'Escape') close(); }
      document.addEventListener('keydown', k1);
      ov.addEventListener('click', function (e) {
        if (e.target === ov || e.target.closest('[data-x]')) return close();
        if (e.target.closest('[data-tab=deco]')) { close(); return picker(); }
        var b = e.target.closest('[data-k]');
        if (b && b.getAttribute('data-lk')) { location.href = '/workshop/?tab=shop&cat=dk'; return; }
        if (b) { pick = b.getAttribute('data-k'); prev(pick); var y = ov.querySelector('.c').scrollTop; draw(); ov.querySelector('.c').scrollTop = y; return; }
        if (e.target.closest('[data-ok]')) {
          if (pick === cur) return close(true);
          Promise.resolve(H.sb.rpc('ds_diary_cover', { p_key: pick })).then(function (r) {
            var d = r && r.data; if (r && r.error) throw r.error;
            if (!d || !d.ok) return toast(d && d.why === 'own' ? '아직 갖고 있지 않은 표지입니다' : '바꾸지 못했습니다. 잠시 후 다시 해 주시길 바랍니다');
            coverKey = pick; close(true); toast('표지를 바꿨습니다');
          }).catch(function () { toast('지금은 바꿀 수 없습니다. 잠시 후 다시 해 주시길 바랍니다'); });
        }
      });
    });
  }

  /* ---------- 붙여 둔 메모지(읽기만) ---------- */
  function memos() {
    var el = $('ds-hd-memo'); if (!el) return;
    var since = new Date(); since.setDate(since.getDate() - 60);
    var z = function (n) { return (n < 10 ? '0' : '') + n; }, from = since.getFullYear() + '-' + z(since.getMonth() + 1) + '-' + z(since.getDate());
    Promise.resolve(H.sb.from('ds_calendar_items').select('id,body,color').eq('kind', 'memo').eq('done', false).gte('day', from).order('day', { ascending: false }).limit(4)).then(function (r) {
      if (r && r.error && /color/.test(String(r.error.message || ''))) return H.sb.from('ds_calendar_items').select('id,body').eq('kind', 'memo').eq('done', false).gte('day', from).order('day', { ascending: false }).limit(4);
      return r;
    }).then(function (r) {
      if (!r || r.error) { el.hidden = true; return; }
      var ns = r.data || [];
      el.innerHTML = '<h2>붙여 둔 메모지</h2>' + (ns.length ? '' : '<p class="em">아직 붙여 둔 메모지가 없습니다.</p>') + '<div class="ns">'
        + ns.map(function (n) { return '<a class="nt" href="/diary/?tab=memo" style="background:' + (PAPER[n.color] || PAPER.y) + '">' + esc(String(n.body || '').slice(0, 120)) + '</a>'; }).join('')
        + '<a class="add" href="/diary/?tab=memo" aria-label="메모지 붙이기">+</a></div>';
    }).catch(function () { el.hidden = true; });
  }

  function run(h) {
    H = h || window.DS_HOME; if (!H || !H.sb || built) return; built = true;
    var n = 0; (function tryB() { if (build()) { memos(); cover(); return; } if (++n < 40) setTimeout(tryB, 150); })();
    if (window.MutationObserver) new MutationObserver(function () { if ($('ds-hd')) { var l = document.querySelector('#ds-hd .hd-l'), ws = $('ds-ws-home'); if (ws && ws.parentNode !== l) build(); else tools(); } }).observe(document.getElementById('os-main') || document.body, { childList: true, subtree: true });
  }
  document.addEventListener('click', function (e) {
    if (e.target.closest('#ds-hd-day [data-pk]')) { e.preventDefault(); picker(); return; }
    var mo = e.target.closest('#ds-cal .hd-more'), ad = e.target.closest('#ds-hd-day [data-add]');
    if (mo || ad) { var cl = $('ds-cal'); if (!cl) return; var on = ad ? true : !cl.classList.contains('more'); cl.classList.toggle('more', on); var b = cl.querySelector('.hd-more'); if (b) b.setAttribute('aria-expanded', String(on));
      if (ad) { var hd = $('ds-hd'); if (hd && hd._go) hd._go(1); setTimeout(function () { var i = $('ds-cal-in'); if (i) try { i.focus({ preventScroll: true }); i.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (x) {} }, 450); }
      try { window.dispatchEvent(new Event('resize')); } catch (x) {} }
  });
  document.addEventListener('input', function (e) { if (e.target && e.target.id === 'ds-hd-in') { var f = e.target.form; if (f) f.classList.toggle('dirty', e.target.value.trim() !== (lines[sel] || '')); } });
  document.addEventListener('submit', function (e) { var f = e.target; if (!f.closest || !f.closest('#ds-hd-day')) return; e.preventDefault(); var i = $('ds-hd-in'); if (i) saveLine(i.value); });
  window.addEventListener('ds:cal-render', onCal);
  window.addEventListener('ds:home-ready', function (e) { run(e.detail); });
  if (window.DS_HOME) run(window.DS_HOME);
})();
