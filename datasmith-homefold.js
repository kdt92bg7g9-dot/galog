/* 가록 홈 — 한 줄 기록만(v3.53.28, 2026-11-16 대표 지시 「홈화면은 깔끔하게 검색창처럼 딱 한 줄 기록만」)
   · 한 줄로 바로 적기 아래의 「이어서 하기 · 가족 공간·올해의 기록·크레딧 · 내 공방(아바타) · 기록 챌린지 · 서비스를 넘나드는 발견」은 늘 숨깁니다.
   · 「안녕하십니까, ○○님」의 이름을 누르거나(마우스는 올려 두기만 해도) 바로 가기 목록이 열립니다:
     내 공방 · 기록 챌린지 · 이어서 하기 · 가족 공간 · 올해의 기록 · 크레딧·상점 · 서비스를 넘나드는 발견(계획서는 서비스라 빼 둠 — 오늘 기록 칩·앱 목록에서).
     홈 안에 있는 칸(챌린지·이어서 하기·발견)은 고르면 그 칸만 잠깐 보여 주고, 「한 줄 기록만 보기」로 다시 숨깁니다.
   · 기록은 읽거나 바꾸지 않습니다. 이전의 접기 상태(localStorage 'ds.home.fold')는 쓰지 않습니다.
   · 튜토리얼과 맞춤: DS_HFOLD.peek(true) 는 이제 이름 메뉴를 잠깐 열어 보여 줍니다. 되돌리기: 이 파일을 v3.53.27 판으로 */
(function () {
  'use strict';
  if (!/^\/(index\.html)?$/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '')) || window.DS_HFOLD) return;
  var root = document.documentElement, KO = !/^\/en(\/|$)/.test(location.pathname);
  var HIDE = ['ds-resume', 'ds-cross', 'os-widgets'], shown = '';   /* 2026-11-19: 공방·챌린지를 걷어냄 — 서비스 줄(os-dock)은 지금처럼 숨긴 채로 */
  var ITEMS = [
    ['fax', '', '분석 보고서', '일간 · 주간 · 월간 보고서 보기']   /* 2026-11-19 대표 지시: 공방 · 기록 챌린지 · 크레딧·상점을 걷어냄. 보고서는 공방 안에 있던 것을 여기로 옮김 */
  ];
  var st = document.createElement('style'); st.id = 'ds-hfold-css'; document.head.appendChild(st);
  function css() {
    st.textContent = HIDE.filter(function (id) { return id !== shown; }).map(function (id) { return '#' + id; }).join(',') + '{display:none!important}'
      + '#os-main #os-dock#os-dock{display:none!important}'
      + '.ds-me-name{cursor:pointer;border-radius:8px;outline:none;-webkit-tap-highlight-color:transparent;text-decoration:underline;text-decoration-thickness:2px;text-underline-offset:6px;text-decoration-color:color-mix(in srgb,currentColor 35%,transparent)}'
      + '.ds-me-name:focus-visible{outline:2px solid var(--u-acc,var(--os-accent,#C3B4F2));outline-offset:3px}'
      + '.ds-me-name::after{content:"";display:inline-block;width:.36em;height:.36em;margin:0 0 .16em .22em;border-right:2.5px solid currentColor;border-bottom:2.5px solid currentColor;transform:rotate(45deg);opacity:.7}'
      + '#ds-me-menu{position:absolute;z-index:2147482500;min-width:240px;max-width:min(320px,calc(100vw - 32px));padding:6px;border-radius:16px;border:1px solid var(--u-hair2,var(--hair2,rgba(127,127,127,.35)));background:var(--u-surf,var(--coal,#141416));color:var(--u-ink,var(--white,#F3F1EC));box-shadow:0 16px 40px rgba(0,0,0,.35)}'
      + '#ds-me-menu[hidden]{display:none}#ds-me-menu a,#ds-me-menu button{display:flex;flex-direction:column;align-items:flex-start;gap:2px;width:100%;min-height:48px;padding:9px 12px;box-sizing:border-box;border:0;border-radius:10px;background:none;color:inherit;font:inherit;text-align:left;text-decoration:none;cursor:pointer}'
      + '#ds-me-menu a:hover,#ds-me-menu button:hover,#ds-me-menu a:focus-visible,#ds-me-menu button:focus-visible{background:var(--u-soft,var(--hair,rgba(127,127,127,.12)));outline:none}'
      + '#ds-me-menu b{font-size:14px;font-weight:700}#ds-me-menu small{font-size:12px;color:var(--u-mid,var(--mid,#8E8D8A))}'
      /* PC 에서도 꽉 차게(2026-11-16 대표 지시): 인사말·한 줄 기록·오늘 기록 칩이 화면 너비를 다 씀 */
      + 'html[data-ds-hfold="1"] .os-hero-l{flex:1 1 100%!important;width:100%!important;max-width:none!important}html[data-ds-hfold="1"] :is(#ds-qa,#ds-qa-map,.ds-qa-fc,#ds-qa-msg){max-width:none!important}'
      /* 홈 가운데 배치(2026-11-17 대표 지시): 머리 줄은 그대로 두고, 그 아래 Main 을 세로 flex 로 만들어 인사말·한 줄 기록 묶음만 화면 가운데로. 아래 링크 줄은 맨 아래에 그대로. 좁은 화면·낮은 화면에서는 지금처럼 위에서부터 흐릅니다. 다른 칸을 펼쳤을 때(shown)는 적용하지 않습니다 */
      + (shown ? '' : '@media (min-height:520px){html[data-ds-hfold="1"] #os-main{display:flex;flex-direction:column;min-height:calc(100svh - var(--ds-main-top,96px))}html[data-ds-hfold="1"] #os-main > .os-hero{margin-top:auto;margin-bottom:auto;width:100%}html[data-ds-hfold="1"] #os-main > .foot{margin-top:18px}}')
      /* 홈 = 서비스 고르기만(2026-11-19 대표 지시 「결과적으로 이 화면은 없어야」): 인사말 · 한 줄 기록 · 오늘 기록 칩 · 일정을 숨기고, 가계부 · 반려동물 · 이력서 · 운동 넷만 묶은 가계부 화면과 같은 카드 모양으로. 일정은 주소에 ?cal=1 이 있을 때만(한 줄 기록의 「캘린더에서 보기」) */
      + 'html[data-ds-hfold="1"] .os-hero-l > *:not(#ds-pick){display:none!important}html[data-ds-hfold="1"] :is(#ds-reco,#ds-cross,#ds-resume,#os-widgets,#os-wadd,#os-wedit){display:none!important}html[data-ds-hfold="1"]:not([data-ds-calonly]) #ds-cal{display:none!important}html[data-ds-calonly] #ds-pick{display:none!important}'
      + '#ds-pick{display:flex;flex-direction:column;gap:12px;width:100%;max-width:560px;margin:8px auto 0}'
      /* PC 에서 가운데(2026-11-19 대표 지시): 홈 머리 묶음이 두 칸짜리여서 고르기 카드가 왼쪽 좁은 칸에 몰렸음 — 고르기만 보일 때는 한 칸으로 풀어 화면 가운데에 */
      + 'html[data-ds-hfold="1"]:not([data-ds-calonly]) #os-main > .os-hero{display:block!important}'
      /* 위쪽 어두운 띠를 없애고(2026-11-19 대표 지시) 알림 · 내 계정 단추만 제목 줄 오른쪽에 */
      + 'html[data-ds-hfold="1"] #os-bar{display:none!important}html[data-ds-hfold="1"] #os-main{padding-top:calc(env(safe-area-inset-top) + 18px)!important}'
      + '#ds-pick .hd{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:0 0 6px}#ds-pick .hd .lt{display:inline-flex;align-items:center;gap:12px;min-width:0}#ds-pick .glogo{width:40px;height:40px;border-radius:10px;flex:none;display:block}#ds-pick .rt{display:inline-flex;gap:8px;flex:none}'
      + '#ds-pick .rb{display:grid;place-items:center;width:44px;height:44px;border-radius:50%;border:1px solid var(--u-hair2,var(--hair2,rgba(127,127,127,.35)));background:var(--u-surf,var(--coal,#fff));color:var(--u-ink,var(--white,#1A1A1D));cursor:pointer;text-decoration:none;padding:0}#ds-pick .rb.me{background:var(--u-ink,var(--white,#1A1A1D));color:var(--u-bg,var(--bg,#F4F3EF));border-color:transparent}'
      + '#ds-pick h1{margin:0;font-size:24px;font-weight:800;letter-spacing:-.03em;line-height:1.3;color:var(--u-ink,var(--white,#F3F1EC))}'
      + '#ds-pick button.pk{display:flex;align-items:center;gap:14px;width:100%;min-height:78px;padding:16px 18px;border-radius:22px;border:1px solid var(--u-hair,var(--hair,rgba(127,127,127,.28)));background:var(--u-surf,var(--coal,#141416));color:var(--u-ink,var(--white,#F3F1EC));font:inherit;text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent;transition:transform .15s ease,border-color .15s ease}'
      + '#ds-pick button.pk:active{transform:scale(.98)}#ds-pick button.pk:hover,#ds-pick button.pk:focus-visible{border-color:var(--c);outline:none}'
      + '#ds-pick .ic{flex:none;display:grid;place-items:center;width:46px;height:46px;border-radius:14px;background:color-mix(in srgb,var(--c) 20%,transparent);color:var(--c)}#ds-pick .ic svg{width:24px;height:24px}'
      + '#ds-pick .tx{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}#ds-pick b{display:inline-flex;align-items:baseline;gap:3px;font-size:22px;font-weight:900;letter-spacing:-.05em;line-height:1.2}#ds-pick b i{display:inline-block;width:.3em;height:.3em;border-radius:50%;background:var(--c)}#ds-pick small{font-size:13.5px;color:var(--u-mid,var(--mid,#8E8D8A))}'
      + '#ds-pick .ch{flex:none;width:18px;height:18px;color:var(--u-mid,var(--mid,#8E8D8A))}'
      + '#ds-pick .pk-end{margin-top:10px;border-top:1px solid var(--u-hair,var(--hair,rgba(127,127,127,.28)));padding-top:6px}#ds-pick .pk-end summary{display:flex;align-items:center;justify-content:space-between;min-height:48px;padding:0 4px;font-size:14.5px;font-weight:700;color:var(--u-mid,var(--mid,#6B6B6E));cursor:pointer;list-style:none}#ds-pick .pk-end summary::-webkit-details-marker{display:none}#ds-pick .pk-end summary::after{content:"⌄";font-size:18px}#ds-pick .pk-end[open] summary::after{content:"⌃"}'
      + '#ds-pick .pk-end p{margin:0 4px 12px;font-size:13.5px;line-height:1.65;color:var(--u-mid,var(--mid,#6B6B6E));word-break:keep-all}#ds-pick .pk-end button.pk{margin-bottom:12px;min-height:64px;padding:12px 16px}#ds-pick .pk-end button.pk b{font-size:18px}'
      + '#ds-pick .rp{align-self:center;margin-top:6px;min-height:44px;padding:0 14px;border:0;background:none;color:var(--u-mid,var(--mid,#8E8D8A));font:inherit;font-size:14px;font-weight:700;text-decoration:underline;text-underline-offset:4px;cursor:pointer}'
      + '@media (prefers-reduced-motion:reduce){#ds-pick button.pk{transition:none}}'
      /* 2026-11-25 리디자인(시안 「홈」): 서비스 색으로 꽉 채운 큰 칸 — 가계부는 넓게, 반려동물 · 육아는 반반 */
      + 'html[data-ds-hfold="1"] #ds-pick{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}html[data-ds-hfold="1"] #ds-pick>.hd,#ds-pick>.pk-end,#ds-pick>.pk-endp,#ds-pick>.rp{grid-column:1/-1}'
      + 'html[data-ds-hfold="1"] #ds-pick>button.pk{flex-direction:column;align-items:flex-start;justify-content:space-between;min-height:200px;padding:20px;border:0!important;background:var(--c)!important;color:var(--u-surf,#FBF8F2)!important;box-shadow:0 12px 26px -16px var(--c)!important;position:relative;overflow:hidden}'
      + 'html[data-ds-hfold="1"] #ds-pick>button.pk[data-pick="asset"]{grid-column:1/-1;min-height:170px}html[data-ds-hfold="1"] #ds-pick h1{font-size:20px;word-break:keep-all}html[data-ds-hfold="1"] #ds-pick>button.pk b{font-size:24px}'
      + 'html[data-ds-hfold="1"] #ds-pick>button.pk .ic{background:color-mix(in srgb,var(--u-surf,#FBF8F2) 20%,transparent);color:var(--u-surf,#FBF8F2)}html[data-ds-hfold="1"] #ds-pick>button.pk b{font-size:26px;color:var(--u-surf,#FBF8F2)}html[data-ds-hfold="1"] #ds-pick>button.pk b i{display:none}html[data-ds-hfold="1"] #ds-pick>button.pk small{color:color-mix(in srgb,var(--u-surf,#FBF8F2) 85%,transparent)}'
      + 'html[data-ds-hfold="1"] #ds-pick>button.pk .ch{position:absolute;top:22px;right:20px;color:var(--u-surf,#FBF8F2)}html[data-ds-hfold="1"] #ds-pick>button.pk .tx{flex:0 0 auto}'
      + 'html[data-ds-hfold="1"] #ds-pick>button.pk::after{content:"";position:absolute;right:-30px;bottom:-30px;width:140px;height:140px;border-radius:50%;background:color-mix(in srgb,var(--u-surf,#FBF8F2) 12%,transparent)}'
      + '#ds-hshow-x{display:flex;align-items:center;justify-content:center;width:100%;min-height:44px;margin:12px 0 4px;border-radius:14px;border:1px dashed var(--u-hair2,var(--hair2,rgba(127,127,127,.35)));background:none;color:var(--u-mid,var(--mid,#8E8D8A));font:inherit;font-size:13.5px;font-weight:700;cursor:pointer}';
  }
  css();
  root.setAttribute('data-ds-hfold', '1');
  function mainTop() { try { var m = document.getElementById('os-main'); if (m) root.style.setProperty('--ds-main-top', Math.max(0, Math.round(m.getBoundingClientRect().top + (window.scrollY || 0))) + 'px'); } catch (e) {} }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mainTop); else mainTop();
  window.addEventListener('load', mainTop); window.addEventListener('resize', mainTop);
  var menu = null, name = null, closeT = 0, xbtn = null, byClick = false;
  function show(id) {
    shown = id || ''; css();
    if (!xbtn) { xbtn = document.createElement('button'); xbtn.type = 'button'; xbtn.id = 'ds-hshow-x'; xbtn.textContent = '한 줄 기록만 보기'; xbtn.addEventListener('click', function () { show(''); try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) {} }); }
    var hero = document.querySelector('#os-main > .os-hero');
    if (shown && hero) { hero.parentNode.insertBefore(xbtn, hero.nextSibling); var el = document.getElementById(shown); if (el) setTimeout(function () { try { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {} try { window.dispatchEvent(new Event('resize')); } catch (e) {} }, 60); }
    else if (xbtn.parentNode) xbtn.parentNode.removeChild(xbtn);
  }
  function build() {
    if (menu) return menu;
    menu = document.createElement('div'); menu.id = 'ds-me-menu'; menu.setAttribute('role', 'menu'); menu.hidden = true; menu.setAttribute('data-ds-new', '2026-11-16');
    menu.innerHTML = ITEMS.filter(function (x) { return x[4] !== 'ko' || KO; }).map(function (x) {
      return x[0] === 'fax' ? '<button type="button" role="menuitem" data-fax="1"><b>' + x[2] + '</b><small>' + x[3] + '</small></button>'
        : x[0] === 'go' ? '<a role="menuitem" href="' + x[1] + '"><b>' + x[2] + '</b><small>' + x[3] + '</small></a>'
        : '<button type="button" role="menuitem" data-show="' + x[1] + '"><b>' + x[2] + '</b><small>' + x[3] + '</small></button>';
    }).join('');
    menu.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-fax]')) { e.preventDefault(); close(); try { window.DS_FAX && window.DS_FAX.open(); } catch (x) {} return; } var b = e.target.closest && e.target.closest('[data-show]'); if (b) { e.preventDefault(); close(); show(b.getAttribute('data-show')); } });
    menu.addEventListener('mouseenter', function () { clearTimeout(closeT); });
    menu.addEventListener('mouseleave', function () { if (!byClick) closeT = setTimeout(close, 350); });
    document.body.appendChild(menu);
    return menu;
  }
  function open() {
    if (!name) return; build(); clearTimeout(closeT);
    var r = name.getBoundingClientRect();
    menu.hidden = false;
    var left = Math.max(16, Math.min(r.left + window.scrollX, window.scrollX + document.documentElement.clientWidth - menu.offsetWidth - 16));
    menu.style.left = left + 'px'; menu.style.top = (r.bottom + window.scrollY + 8) + 'px';
    name.setAttribute('aria-expanded', 'true');
  }
  function close() { byClick = false; if (menu) menu.hidden = true; if (name) name.setAttribute('aria-expanded', 'false'); }
  function bindName() {
    var n = document.querySelector('#os-greet .ds-me-name'); if (!n || n === name) return !!n;
    name = n; name.setAttribute('role', 'button'); name.setAttribute('tabindex', '0'); name.setAttribute('aria-haspopup', 'menu'); name.setAttribute('aria-expanded', 'false');
    name.setAttribute('title', '분석 보고서 바로 가기');
    name.addEventListener('click', function (e) { e.stopPropagation(); if (menu && !menu.hidden && byClick) { byClick = false; close(); } else { open(); byClick = true; } });
    name.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); var f = menu.querySelector('a,button'); if (f) f.focus(); } });
    if (window.matchMedia && matchMedia('(hover:hover)').matches) {
      name.addEventListener('mouseenter', open);
      name.addEventListener('mouseleave', function () { if (!byClick) closeT = setTimeout(close, 350); });
    }
    return true;
  }
  document.addEventListener('click', function (e) { if (menu && !menu.hidden && !menu.contains(e.target) && e.target !== name) close(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && menu && !menu.hidden) { close(); if (name) name.focus(); } });
  window.addEventListener('resize', function () { if (menu && !menu.hidden) open(); });
  var PICK = [['asset', '가계부', '수입 · 지출 · 일정 기록'], ['pet', '반려동물', '건강 · 산책 · 투약 기록'], ['baby', '육아', '수유 · 수면 · 성장 기록'], ['cv', '이력서', '경력 · 포트폴리오 기록'], ['workout', '스포츠', '운동 · 식사 · 몸 상태 기록']];   /* 서비스 이름(2026-11-19 대표 지시): 가계부 · 펫케어 · 이력서 · 스포츠 — 굵은 이름 + 서비스 색 점 */
  var PIC = {"asset": "<path d=\"M4 7h16v12H4z\"/><path d=\"M4 11h16\"/><path d=\"M15 15h2\"/>", "pet": "<circle cx=\"7\" cy=\"9\" r=\"1.8\"/><circle cx=\"12\" cy=\"6.5\" r=\"1.8\"/><circle cx=\"17\" cy=\"9\" r=\"1.8\"/><path d=\"M12 12c-3 0-5 2.400-5 4.600 0 1.500 1.200 2.400 2.600 2.400.900 0 1.600-.500 2.400-.500s1.500.500 2.400.500c1.400 0 2.600-.900 2.600-2.400 0-2.200-2-4.600-5-4.600Z\"/>", "cv": "<path d=\"M7 3h7l4 4v14H7z\"/><path d=\"M14 3v4h4\"/><path d=\"M10 12h5M10 16h5\"/>", "baby": "<circle cx=\"12\" cy=\"8\" r=\"4\"/><path d=\"M5 21a7 7 0 0 1 14 0\"/>", "workout": "<path d=\"M4 9v6M7 7v10M17 7v10M20 9v6M7 12h10\"/>"};
  function calOnly() { if (/[?&]cal=1/.test(location.search)) root.setAttribute('data-ds-calonly', '1'); else root.removeAttribute('data-ds-calonly'); }
  calOnly(); window.addEventListener('popstate', calOnly);
  function pick() {
    if (document.getElementById('ds-pick')) return true;
    var host = document.querySelector('.os-hero-l'); if (!host) return false;
    var lt = root.getAttribute('data-ds-theme') === 'light', SV = window.DS_SERVICES || [];
    var box = document.createElement('nav'); box.id = 'ds-pick'; box.setAttribute('aria-label', '서비스 고르기');
    var head = '<div class="hd"><span class="lt"><img class="glogo" src="/brand/mark.svg" alt="가록" width="40" height="40"><h1>무엇을 기록하시겠습니까?</h1></span><span class="rt"><button type="button" class="rb" data-bell="1" aria-label="알림"><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg></button><a class="rb me" href="/account.html" aria-label="내 계정"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg></a></span></div>';
    var card = function (x) {
      var sv = SV.filter(function (v) { return v.key === x[0]; })[0] || {};
      return '<button type="button" class="pk" data-pick="' + x[0] + '" style="--c:' + (({ pet: '#3C5A73', baby: '#8C4A5E' })[x[0]] || (lt ? sv.light : sv.dark) || '#C3B4F2') + '"><span class="ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + PIC[x[0]] + '</svg></span><span class="tx"><b>' + x[1] + '<i aria-hidden="true"></i></b><small>' + x[2] + '</small></span><svg class="ch" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button>';
    };
    /* 2026-11-19 대표 결정: 가계부 · 다이어리만 남기고 이력서 · 스포츠는 30일 뒤(12월 19일) 종료 — 홈에는 둘만 놓고, 종료 예정 서비스는 아래에 접어 둠 */
    var END = { cv: 1, workout: 1 };
    box.innerHTML = head + PICK.filter(function (x) { return !END[x[0]]; }).map(card).join('')
      + ((Date.now() >= Date.parse('2026-12-19T00:00:00+09:00')) ? '<p class="pk-endp" hidden style="margin:14px 2px 0;font-size:13.5px;line-height:1.6;color:var(--u-mid,#685F56)">이력서와 스포츠는 2026년 12월 19일에 종료했습니다. 기록은 2027년 1월 18일까지 <a href="/account.html#backup-card" style="color:inherit;font-weight:700">내 계정의 통합 백업</a>으로 내려받을 수 있습니다.</p>' : '<details class="pk-end" hidden><summary>종료 예정 서비스</summary><p>이력서와 스포츠는 2026년 12월 19일에 종료합니다. 그때까지 지금처럼 쓸 수 있고, 내 계정의 통합 백업으로 기록을 내려받을 수 있습니다.</p>' + PICK.filter(function (x) { return END[x[0]]; }).map(card).join('') + '</details>');
    /* 종료 예정 서비스는 그 서비스에 기록이 있는 회원에게만 보입니다(2026-11-19 대표 지시 — 새로 가입한 회원에게는 보이지 않음, datasmith-ending.js) */
    (function () {
      var E = window.DS_ENDING; if (!E) return;
      E.check().then(function (o) {
        if (!o) return; var any = false;
        ['cv', 'workout'].forEach(function (k) { var b = box.querySelector('.pk-end [data-pick="' + k + '"]'); if (o[k] === 1) any = true; else if (b) b.remove(); });
        if (!any) return;
        var d = box.querySelector('.pk-end'), p2 = box.querySelector('.pk-endp'); if (d) d.hidden = false; if (p2) p2.hidden = false;
      });
    })();
    box.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('[data-rp]')) { try { window.DS_FAX && window.DS_FAX.open(); } catch (x) {} return; }
      if (e.target.closest && e.target.closest('[data-bell]')) { var bl = document.getElementById('os-bell'); if (bl) bl.click(); return; }
      var b = e.target.closest && e.target.closest('[data-pick]'); if (!b) return;
      /* 돌봄은 「반려동물 · 육아」를 고르는 화면으로(2026-11-20 대표 지시) */
      /* 2026-11-25 리디자인: 돌봄 고르기 화면 없이 반려동물 · 육아로 바로 */
      if (b.getAttribute('data-pick') === 'pet' || b.getAttribute('data-pick') === 'baby') { location.href = (/^\/(kr|en)\//.test(location.pathname) ? location.pathname.slice(0, 3) : '') + '/' + b.getAttribute('data-pick') + '/'; return; }
      var k = b.getAttribute('data-pick'), tile = document.querySelector('#os-dock [data-app="' + k + '"]');
      if (tile) { tile.click(); return; }   /* 홈의 여는 길(이용 범위 확인 포함)을 그대로 씁니다 */
      var u = (window.DS_HOME && window.DS_HOME.urls && window.DS_HOME.urls[k]) || ((SV.filter(function (v) { return v.key === k; })[0] || {}).url) || '/'; location.href = u;
    });
    host.appendChild(box);
    return true;
  }
  function boot() {
    var pn = 0; (function pt() { if (!pick() && ++pn < 80) setTimeout(pt, 250); })();
    var n = 0; (function t() { if (!bindName() && ++n < 80) setTimeout(t, 250); })();
    var old = document.getElementById('ds-hfold'); if (old) old.remove();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  window.DS_HFOLD = {
    folded: function () { return true; },
    set: function () {},
    show: show,
    open: open,
    close: close,
    peek: function (on) { if (on) open(); else close(); }
  };
})();
