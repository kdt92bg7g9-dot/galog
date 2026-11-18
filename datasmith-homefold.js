/* DATASMITH 홈 — 한 줄 기록만(v3.53.28, 2026-11-16 대표 지시 「홈화면은 깔끔하게 검색창처럼 딱 한 줄 기록만」)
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
      + (shown ? '' : '@media (min-width:720px) and (min-height:620px){html[data-ds-hfold="1"] #os-main{display:flex;flex-direction:column;min-height:calc(100svh - var(--ds-main-top,96px))}html[data-ds-hfold="1"] #os-main > .os-hero{margin-top:auto;margin-bottom:auto;width:100%}html[data-ds-hfold="1"] #os-main > .foot{margin-top:18px}}')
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
  function boot() {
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
