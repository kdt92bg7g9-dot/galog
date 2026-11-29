/* 가록 기록 ＋ 버튼 (v2.89.0) — Pet · CV · Workout · Business · Envelope 오른쪽 가운데에 항상 떠 있는 등록 단추 (Asset 은 자체 단추가 있습니다)
   · 누르면 해당 서비스의 "기록 입력" 화면으로 이동합니다(여러 개면 작은 메뉴). 새 기능·API 호출·저장 없음 — 기존 화면의 메뉴/탭을 눌러 주는 UI 단추입니다.
   · 되돌리기: global-nav.js 의 "v2.74.1 FAB" 블록 삭제. */

/* 대시보드 「빠른 등록」(2026-11-13 대표 지시): 등록 기능을 ＋ 안에서만 찾다가 헤매서, ＋는 그대로 두고 대시보드 위쪽에도 큰 단추로 다시 보여 줍니다.
   ＋ 메뉴와 같은 목록·같은 동작(새 저장·새 기능 없음). Pet 은 대시보드에 「무엇을 하시겠습니까?」가 따로 있어 제외. 색은 공통 토큰만. */
window.DS_QADD = function (svc, items, go, isDash, anchor) {
  if (document.getElementById('ds-qadd-css') === null) {
    var st = document.createElement('style'); st.id = 'ds-qadd-css';
    /* 2026-11-19 대표 지시: 가계부처럼 그림 단추 한 줄로 — 이 줄만 좌우로 밀어서 찾습니다(제목 · 「이어서 하기」 단추는 뺌) */
    st.textContent = '#ds-qadd{margin:14px 0 16px}#ds-qadd h3,#ds-qadd .rsw{display:none}'
      + '#ds-qadd .g{display:flex;gap:10px;overflow-x:auto;overscroll-behavior-x:contain;-webkit-overflow-scrolling:touch;scroll-snap-type:x proximity;scrollbar-width:none;padding:2px 0 6px}#ds-qadd .g::-webkit-scrollbar{display:none}'
      + '#ds-qadd .g button{flex:0 0 88px;width:88px;display:flex;flex-direction:column;align-items:center;gap:9px;padding:14px 4px 12px;border-radius:20px;border:1px solid var(--u-hair,var(--hair2,rgba(127,127,127,.28)));background:var(--u-surf,var(--surf,transparent));color:var(--u-ink,var(--ink,inherit));font:inherit;text-align:center;cursor:pointer;scroll-snap-align:start;-webkit-tap-highlight-color:transparent;transition:transform .15s ease}'
      + '#ds-qadd .g button i{flex:none;display:grid;place-items:center;width:52px;height:52px;border-radius:16px;font-style:normal;background:var(--u-soft,color-mix(in srgb,var(--gold,#C3B4F2) 16%,transparent));color:var(--u-acc,var(--gold,#6E58B8))}'
      + '#ds-qadd .qt{display:block;min-width:0;max-width:100%}#ds-qadd .qt b{display:block;font-size:13px;font-weight:700;letter-spacing:-.02em;line-height:1.3;word-break:keep-all}#ds-qadd .qt small{display:none}'
      + '#ds-qadd button:active{transform:scale(.96)}#ds-qadd button:focus-visible{outline:2px solid var(--u-acc,var(--gold));outline-offset:2px}'
      + 'html[data-ds-brand=asset] #ds-qadd{max-width:848px;margin:12px auto 16px;padding:0 16px;box-sizing:border-box}'
      + '@media (prefers-reduced-motion:reduce){#ds-qadd .g button{transition:none}#ds-qadd button:active{transform:none}}';
    document.head.appendChild(st);
  }
  /* 「이어서 하기」(2026-11-13 대표 지시 — 홈의 「이어서 기록하기」와 같은 방식): 이 서비스에서 마지막으로 누른 등록 기능을 이 기기에 기억해
     대시보드 맨 위에 큰 단추로 보여 줍니다. 기억하는 것은 기능 이름과 시각뿐(기록 내용 없음). */
  var QI = [[/운동/, '<path d="M6.5 8v8M3.5 10v4M17.5 8v8M20.500 10v4M6.500 12h11"/>'], [/식사|밥/, '<path d="M4 11h16a8 8 0 0 1-16 0Z"/><path d="M9 4v3M12 3v4M15 4v3"/>'], [/몸|체중/, '<path d="M5 4h14v16H5z"/><path d="M9 8a3 3 0 0 1 6 0M12 8l1.500-1.500"/>'], [/한 번에|한꺼번에|파일/, '<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4M10 12h5M10 16h5"/>'], [/직접|적기/, '<path d="M14.500 4.500 19.500 9.500 9 20H4v-5Z"/><path d="m13 6 5 5"/>']];
  function qicon(label) { var d = '<path d="M12 5v14M5 12h14"/>'; for (var i = 0; i < QI.length; i++) if (QI[i][0].test(label)) { d = QI[i][1]; break; } return '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>'; }
  var RK = 'ds.resume.' + svc;
  function remember(v) { try { var it = items().filter(function (x) { return x[1] === v; })[0]; if (it) localStorage.setItem(RK, JSON.stringify({ v: v, l: it[0], t: Date.now() })); } catch (e) {} }
  window.DS_QADD_REMEMBER = window.DS_QADD_REMEMBER || {}; window.DS_QADD_REMEMBER[svc] = remember;
  function resumeHtml() {
    var r = null; try { r = JSON.parse(localStorage.getItem(RK) || 'null'); } catch (e) {}
    var cur = r && items().filter(function (x) { return x[1] === r.v; })[0]; if (!cur) return '';   // 이름은 지금 목록의 이름으로(바뀌어도 맞게)
    var days = Math.floor((Date.now() - (+r.t || 0)) / 864e5), when = days <= 0 ? '오늘' : days === 1 ? '어제' : days + '일 전';
    return '<button type="button" class="rs" data-qv="' + r.v + '"><span class="rt"><b>' + (/ (?:적기|기록)$/.test(cur[0]) ? cur[0].replace(/ (?:적기|기록)$/, ' 이어서 기록') : cur[0] + ' 이어서 하기') + '</b><small>' + when + ' 마지막으로 쓰셨습니다</small></span><span class="go" aria-hidden="true">›</span></button>';
  }
  function place() {
    var box = document.getElementById('ds-qadd'), on = false, a = null;
    try { on = isDash(); a = on ? anchor() : null; } catch (e) { on = false; }
    if (!on || !a || !a.parentNode) { if (box) box.remove(); return; }
    if (!box) {
      box = document.createElement('section'); box.id = 'ds-qadd'; box.setAttribute('aria-label', '빠른 등록'); box.setAttribute('data-ds-new', '2026-11-13');
      box.innerHTML = '<div class="rsw"></div><h3>무엇을 기록하시겠습니까?</h3><div class="g">' + items().map(function (it) { return '<button type="button" data-qv="' + it[1] + '"><i aria-hidden="true">' + qicon(it[0]) + '</i><span class="qt"><b>' + it[0] + '</b>' + (it[2] ? '<small>' + it[2] + '</small>' : '') + '</span></button>'; }).join('') + '</div>';
      box.addEventListener('click', function (e) { var b = e.target.closest('[data-qv]'); if (b) { var v = b.getAttribute('data-qv'); remember(v); go(v); } });
    }
    var rw = box.querySelector('.rsw'), rh = resumeHtml(); if (rw && rw.__h !== rh) { rw.__h = rh; rw.innerHTML = rh; }
    if (a.nextSibling !== box) a.parentNode.insertBefore(box, a.nextSibling);
  }
  var t = 0; function q() { if (!t) t = setTimeout(function () { t = 0; place(); }, 120); }
  function start() { place(); try { new MutationObserver(q).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-selected', 'class'] }); } catch (e) {} setInterval(place, 2000); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
};
(function () {
  'use strict';
  if (window.__DS_FAB__) return; window.__DS_FAB__ = true;
  function installBarPlus(onClick) {
    if (!document.body) return;
    var nav = document.getElementById('ds-global-actions');
    if (!nav) { nav = document.createElement('nav'); nav.id = 'ds-global-actions'; nav.setAttribute('aria-label', '기록'); document.body.appendChild(nav); }
    var b = nav.querySelector('[data-ds-global-plus]');
    if (!b) {
      b = document.createElement('button'); b.type = 'button'; b.className = 'ds-global-plus';
      b.setAttribute('data-ds-global-plus', '1'); b.setAttribute('aria-label', '기록하기'); b.title = '기록하기';
      b.innerHTML = '<span aria-hidden="true"><svg width="27" height="27" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></span>';
      b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); onClick(); });
      nav.appendChild(b);
    }
    if (!document.getElementById('ds-global-plus-css')) {
      var st = document.createElement('style'); st.id = 'ds-global-plus-css';
      st.textContent = '#ds-global-actions{position:fixed;left:0;right:0;bottom:0;z-index:80;height:calc(66px + env(safe-area-inset-bottom,0px));padding:0 max(8px,env(safe-area-inset-left,0px)) env(safe-area-inset-bottom,0px);box-sizing:border-box;display:flex;align-items:stretch;justify-content:center;background:var(--u-surf,#FBF8F2);border-top:1px solid var(--u-hair,rgba(31,27,22,.12))}'
        + '#ds-global-actions .ds-global-plus{all:unset;box-sizing:border-box;position:relative;flex:0 0 76px;min-width:76px;cursor:pointer}'
        + '#ds-global-actions .ds-global-plus>span{position:absolute;left:50%;top:-22px;transform:translateX(-50%);width:60px;height:60px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:var(--u-acc,#A8432F);color:#FBF8F2;box-shadow:0 8px 20px -8px rgba(31,27,22,.45)}'
        + '#ds-global-actions .ds-global-plus:focus-visible{outline:2px solid var(--u-ink);outline-offset:-4px;border-radius:50%}'
        + 'body:has(#sheetWrap:not([hidden])) #ds-global-actions,body:has(.sheet-wrap:not([hidden])) #ds-global-actions,body:has(.modal.on) #ds-global-actions,body:has(#modal.on) #ds-global-actions,body:has(.sheet.on) #ds-global-actions,body:has(.overlay.on) #ds-global-actions,body:has(#ds-global-plus-menu) #ds-global-actions{opacity:0;pointer-events:none}'
        + '#ds-global-plus-toast{position:fixed;left:50%;bottom:calc(90px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:2147482990;padding:10px 16px;border-radius:12px;background:var(--u-ink,#1A1A1D);color:var(--u-surf,#fff);font-size:13px;opacity:0;pointer-events:none;transition:opacity .15s}'
        + '#ds-global-plus-toast.on{opacity:1}';
      document.head.appendChild(st);
    }
  }

  /* v3.14.6: 「입력」 화면으로 들어가는 길은 ＋ 하나만. Asset 은 자체 ＋ 단추가 작은 메뉴(개별·일괄 등록)를 열었는데, 그 대신 「입력」 화면으로 바로 보냅니다. */
  if (/^\/asset(\/|$)/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, ''))) {
    document.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('button[aria-label="자산 등록 메뉴"]') : null; if (!b) return;
      var bs = document.querySelectorAll('.ds-tabs button'), tb = null;
      for (var i = 0; i < bs.length; i++) { var lb = (bs[i].getAttribute('aria-label') || bs[i].title || bs[i].textContent || '').trim(); if (lb === '입력') { tb = bs[i]; break; } }
      if (!tb) return;
      e.preventDefault(); e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation();
      tb.click(); try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (x) { window.scrollTo(0, 0); }
    }, true);
    window.DS_QADD('asset', function () { return [['수입·지출 기록', 'book/?add=1', '지출·수입'], ['물건 기록', 'assets/new/', '보유 물건과 현재 가치'], ['물건 여러 개 한꺼번에', 'assets/bulk/', '목록으로 한 번에']]; },
      function (v) { location.href = '/asset/' + v; },
      function () { return /^\/asset\/?(index\.html)?$/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '')); },
      function () { return document.getElementById('ds-tabs'); });
    var assetQueryDone = false;
    function assetInput() {
      var bs = document.querySelectorAll('#ds-tabs button'), tb = null;
      for (var i = 0; i < bs.length; i++) { var lb = (bs[i].getAttribute('aria-label') || bs[i].title || bs[i].textContent || '').trim(); if (lb === '입력') { tb = bs[i]; break; } }
      return tb;
    }
    function assetPlus() {
      installBarPlus(function () {
        var tb = assetInput();
        if (tb) tb.click();
        else { var n = document.getElementById('ds-global-plus-toast'); if (!n) { n = document.createElement('div'); n.id = 'ds-global-plus-toast'; n.setAttribute('role','status'); document.body.appendChild(n); } n.textContent = '입력 화면을 불러오는 중입니다. 잠시 뒤 다시 눌러 주시길 바랍니다.'; n.classList.add('on'); setTimeout(function(){n.classList.remove('on');},2400); }
      });
      if (!assetQueryDone && /(?:^|[?&])gsplus=1(?:&|$)/.test(location.search)) {
        var tb = assetInput();
        if (tb) { assetQueryDone = true; try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) {} tb.click(); }
      }
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', assetPlus); else assetPlus();
    try { new MutationObserver(assetPlus).observe(document.documentElement, { childList: true, subtree: true }); } catch (e) {}
    return;
  }
  var m = /^\/(pet|cv|workout|business|envelope|project|year|diary|family|workshop|community)(\/|$)/.exec(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '')); if (!m) return;
  var SVC = m[1];
  function q(s) { return document.querySelector(s); }
  function tabBtn(label) { var bs = document.querySelectorAll('.tabs button'); for (var i = 0; i < bs.length; i++) if ((bs[i].textContent || '').trim() === label) return bs[i]; return null; }
  /* 서비스 화면의 기존 단추(data-act)를 대신 눌러 주는 도우미 — 새 기능·저장 없음 */
  function act(name, data) { var app = q('#app'); if (!app) return; var b = document.createElement('button'); b.type = 'button'; b.hidden = true; b.setAttribute('data-act', name); if (data) for (var k in data) b.setAttribute('data-' + k, data[k]); app.appendChild(b); b.click(); if (b.parentNode) b.parentNode.removeChild(b); }
  var CFG = {
    pet: { label: '기록 추가', ready: function () { return !!q('#railNav .nav-item[data-v="health"]') && !document.body.classList.contains('locked'); },
      go: function () { var b = document.createElement('button'); b.type = 'button'; b.hidden = true; b.setAttribute('data-act', 'quick-menu'); document.body.appendChild(b); b.click(); b.remove(); } },   /* Pet: 「기록 유형 선택」 시트를 바로 엽니다 */
    cv: { label: '항목 추가', ready: function () { return !!q('.side__nav [data-tab="sections"]') && !!q('#ds-tabs'); },
      items: [['가진 이력서로 한 번에', 'bulk', '쓰던 파일을 AI로 정리해 넣기'], ['직접 기록', 'sections', '섹션별로 하나씩']],
      go: function (v) { var b = q('.side__nav [data-tab="' + v + '"]'); if (b) b.click(); } },
    workout: { label: '기록 추가', ready: function () { return !!tabBtn('입력') && !q('.act') && !q('.skel'); },
      items: [['운동 기록', 'input', '오늘 한 운동'], ['식사 기록', 'diet', '먹은 것과 영양'], ['몸 상태 기록', 'set', '체중·체성분']],
      go: function (v) { if (v === 'diet') { act('tab', { v: 'diet' }); setTimeout(function () { act('mealAdd'); }, 200); } else { act('tab', { v: v }); window.scrollTo(0, 0); } } },
    business: { label: '기록 추가', ready: function () { return !!tabBtn('입력') && !q('.skel'); },
      items: [['매출·비용 기록', 'entry', '그날 매출과 지출'], ['받을 돈·줄 돈 기록', 'ar', '거래처 미수·미지급'], ['재고 기록', 'inv', '들어오고 나간 물건'], ['고정비 기록', 'fix', '월 고정 지출'], ['사업 자산 기록', 'asset', '장비·비품'], ['월 목표 정하기', 'goal', '이번 달 매출 목표']],
      ok: function (k) { try { return !window.__BIZ_OK || window.__BIZ_OK(k); } catch (e) { return true; } },
      go: function (v) { act('tab', { v: v }); window.scrollTo(0, 0); } },
    project: { label: '계획 추가', ready: function () { return !!q('#app .tabs') && !q('.skel'); },
      items: [['새 계획 만들기', 'new', '여행·이사·결혼 준비 등']],
      go: function () { act('tab', { v: 'prep' }); } },
    envelope: { label: '기록 추가', ready: function () { return !!q('.tabs') && !q('.skel') && !!q('#app .tabs button[data-act="tab"]'); },
      items: [['보낸 경조사비 기록', 'recout', '내가 낸 축의·조의금'], ['받은 경조사비 기록', 'recin', '내가 받은 축의·조의금'], ['사람 기록', 'abadd', '주소록에 한 사람'], ['여러 건 한꺼번에', 'imp', '파일로 한 번에']],
      go: function (v) { if (v === 'imp') act('tab', { v: 'imp' }); else if (v === 'abadd') { act('tab', { v: 'ab' }); setTimeout(function () { act('abadd'); }, 200); } else act(v); } }
  }[SVC];
  if (!CFG) CFG = {
    label: '기록 추가',
    ready: function () { return !!(document.body && (q('#app') || q('#view') || q('#root') || q('main')) && !document.body.classList.contains('locked')); },
    go: function () {
      var cand = [].slice.call(document.querySelectorAll('#fab, [data-act="quick-menu"], [data-q="more"], [data-action="quick-add"], [data-act="add"]'));
      var b = cand.filter(function (x) { return !x.closest('#ds-fab') && !x.disabled; })[0];
      if (b) { b.click(); return; }
      var tabs = [].slice.call(document.querySelectorAll('#ds-tabs button, #tabs button, .tabs button, [role=tab]'));
      var input = tabs.filter(function (x) { var t = (x.getAttribute('data-tab') || x.getAttribute('data-v') || x.textContent || '').trim(); return /^(input|new|add|입력|새 기록|기록 추가)$/i.test(t); })[0];
      if (input) { input.click(); return; }
      var add = [].slice.call(document.querySelectorAll('button,a')).filter(function (x) { var t = (x.textContent || '').replace(/\s+/g, ' ').trim(); return !x.closest('#ds-fab') && /기록 추가|새 기록|추가하기|기록하기|일정 추가|새 일정|글쓰기|새 글|이야기 쓰기|작성하기/.test(t) && !/전체 기능|설정/.test(t); })[0];
      if (add) { add.click(); return; }
      var n = document.getElementById('ds-global-plus-toast');
      if (!n) { n = document.createElement('div'); n.id = 'ds-global-plus-toast'; n.setAttribute('role', 'status'); document.body.appendChild(n); }
      n.textContent = '이 화면에서 바로 열 수 있는 기록 입력 창을 찾지 못했습니다.';
      n.classList.add('on'); setTimeout(function () { n.classList.remove('on'); }, 2600);
    }
  };

  /* 홈 「한 줄로 바로 적기」에서 넘어온 내용(2026-11-15 대표 지시): 이 기기에 2분 동안만 남긴 한 줄을 읽어
     그 서비스의 입력 화면을 열고, 칸을 알아볼 수 있는 서비스(경조사·매출)는 금액·메모를 미리 채웁니다. 저장은 이용자가 누릅니다. */
  window.DS_FAB_HANDOFF = function handoff() {
    var qa = null; try { qa = JSON.parse(localStorage.getItem('ds.qa') || 'null'); } catch (e) {}
    if (!qa || qa.svc !== SVC || Date.now() - (+qa.at || 0) > 120000) return;
    try { localStorage.removeItem('ds.qa'); } catch (e) {}
    function setV(el, v) { if (!el) return; el.value = v; try { el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) {} }
    function note(t) { busy(false); var n = document.createElement('div'); n.setAttribute('role', 'status'); n.style.cssText = 'position:fixed;left:50%;top:calc(70px + env(safe-area-inset-top));transform:translateX(-50%);z-index:2147482500;max-width:calc(100vw - 32px);padding:10px 16px;border-radius:14px;border:1.5px solid var(--u-acc,var(--gold));background:var(--u-surf,var(--surf));color:var(--u-ink,var(--ink));font-size:13.5px;line-height:1.45;box-shadow:0 10px 26px -14px var(--u-hair2,var(--hair2))'; n.textContent = t; document.body.appendChild(n); setTimeout(function () { n.remove(); }, 6000); }
    /* 처리 중 표시(2026-11-15): 넘어온 한 줄을 처리하는 동안 위쪽에 「처리 중입니다」 — 화면이 늦게 열리면 계속 보입니다 */
    function busy(on) {
      var b = document.getElementById('ds-qa-busy');
      if (!on) { if (b) b.remove(); return; }
      if (b || !document.body) return;
      b = document.createElement('div'); b.id = 'ds-qa-busy'; b.setAttribute('role', 'status');
      b.style.cssText = 'position:fixed;left:50%;top:calc(70px + env(safe-area-inset-top));transform:translateX(-50%);z-index:2147482500;display:flex;align-items:center;gap:8px;padding:10px 16px;border-radius:14px;border:1.5px solid var(--u-acc,var(--gold));background:var(--u-surf,var(--surf));color:var(--u-ink,var(--ink));font-size:13.5px;box-shadow:0 10px 26px -14px var(--u-hair2,var(--hair2))';
      b.innerHTML = '<i style="width:12px;height:12px;border-radius:50%;border:2px solid var(--u-hair2,var(--hair2));border-top-color:var(--u-acc,var(--gold));animation:dsQaSp .8s linear infinite"></i><span>처리 중입니다</span><style>@keyframes dsQaSp{to{transform:rotate(360deg)}}@media (prefers-reduced-motion:reduce){#ds-qa-busy i{animation:none!important}}</style>';
      document.body.appendChild(b); setTimeout(function () { busy(false); }, 15000);
    }
    if (document.body) busy(true); else document.addEventListener('DOMContentLoaded', function () { busy(true); });
    function fireA(attr, a, v) { var b = document.createElement('button'); b.type = 'button'; b.hidden = true; b.setAttribute(attr, a); if (v) b.setAttribute('data-v', v); document.body.appendChild(b); b.click(); b.remove(); }
    /* 새 방식(v:2, datasmith-qa.js 가 읽은 결과)으로 처리합니다. 처리했으면 true. 다음 단계가 옛 방식이면 done() 을 부릅니다 */
    function v2(done) {
      if (qa.v !== 2) return false;
      var a = qa.act || '';
      if (a === 'review') { note('방금 남긴 기록은 이 서비스의 기록 목록에서 수정하거나 삭제할 수 있습니다.'); return true; }
      /* 내 기록 찾아가기(2026-11-16): 홈에서 「(이름) 고치기·지우기·덧붙이기·보기」 — 이 서비스가 등록한 DS_REC_OPEN 으로 그 기록의 그 화면을 엽니다 */
      /* 화면 찾아가기(2026-11-17): 홈 한 줄 「(화면 이름) 열기」 → 그 서비스의 그 탭 */
      if (a === 'screen') {
        var ns = 0;
        (function scrGo() {
          if (CFG && CFG.ready && !CFG.ready()) { if (++ns < 80) return setTimeout(scrGo, 150); }
          busy(false);
          /* scr: 「탭」 또는 「탭>할 일(=값)」 — 탭을 연 뒤 그 화면의 단추를 대신 누릅니다(2026-11-17). qa.fill: { 칸 선택자: 값 } — 칸만 채우고 저장은 이용자가 누름 */
          var sp = String(qa.scr || '').split('>'), v = sp[0], ax = sp[1] || '';
          if (v) {
            if (SVC === 'cv') { var cb = q('.side__nav [data-tab="' + v + '"]'); if (cb) cb.click(); }
            else if (SVC === 'pet') { if (v === 'pet-add') fireA('data-act', 'pet-add'); else fireA('data-act', 'route', v); }
            else act('tab', { v: v });
            window.scrollTo(0, 0);
          }
          setTimeout(function () {
            if (ax) { var av = ax.split('='); if (SVC === 'pet') fireA('data-act', av[0], av[1]); else act(av[0], av[1] ? { v: av[1] } : null); }
            setTimeout(function () {
              var F = qa.fill || {}, nf = 0;
              for (var k in F) { var el = document.querySelector(k); if (el) { setV(el, F[k]); nf++; } }
              note(qa.scrnote || ('「' + (qa.scrname || '') + '」 ' + (nf ? '칸을 채웠습니다. 확인하고 저장하시길 바랍니다.' : '화면을 열었습니다.')));
            }, ax ? 350 : 0);
          }, v ? 450 : 0);
        })();
        return true;
      }
      if (a === 'rec') {
        var nr = 0;
        (function recGo() {
          if (typeof window.DS_REC_OPEN !== 'function') { if (++nr < 60) return setTimeout(recGo, 150); return note('「' + (qa.recname || '') + '」 기록을 찾지 못했습니다. 목록에서 골라 주시길 바랍니다.'); }
          busy(false);
          var ok = false; try { ok = window.DS_REC_OPEN(qa.recop || 'view', qa.recid, qa); } catch (e) {}
          note(ok ? '「' + (qa.recname || '') + '」 기록을 열었습니다.' + (qa.recop === 'del' ? ' 삭제는 열린 창에서 누르시길 바랍니다.' : '') : '「' + (qa.recname || '') + '」 기록을 찾지 못했습니다. 목록에서 골라 주시길 바랍니다.');
        })();
        return true;
      }
      if (SVC === 'envelope' && (a === 'recout' || a === 'recin')) {
        CFG.go(a);
        var ne = 0;
        (function fillE() {
          if (!document.querySelector('[data-f="amount"]')) { if (++ne < 40) return setTimeout(fillE, 150); return note('홈에서 입력한 내용: ' + qa.t); }
          var t0 = String(qa.t || '');
          if (+qa.amt) setV(document.querySelector('[data-f="amount"]'), (+qa.amt).toLocaleString('ko-KR'));
          var k = /장례|부의|조의|조문/.test(t0) ? 'funeral' : /돌잔치|돌|출산/.test(t0) ? 'baby' : /생신|환갑|칠순|팔순/.test(t0) ? 'birthday' : /집들이|개업/.test(t0) ? 'housewarm' : /결혼|축의/.test(t0) ? 'wedding' : '';
          if (k) setV(document.querySelector('[data-f="kind"]'), k);
          if (qa.who) setV(document.querySelector('[data-f="person"]'), qa.who);
          if (qa.date) setV(document.querySelector('[data-f="date"]'), qa.date);
          note(qa.who ? '홈에서 입력한 내용을 채웠습니다. 확인하고 저장하시길 바랍니다.' : '홈에서 입력한 내용을 채웠습니다. 이름을 적고 저장하시길 바랍니다.');
        })();
        return true;
      }
      if (SVC === 'pet' && a === 'newpet') {   /* 홈에서 「보리 얼굴 긁음」처럼 없는 이름을 적은 경우: 새 프로필 창을 열고 이름을 채움(저장은 이용자가 누름) */
        busy(false); fireA('data-act', 'pet-add');
        setTimeout(function () { var ni = document.getElementById('npName'); if (ni && qa.name) setV(ni, String(qa.name).slice(0, 24)); note('「' + (qa.name || '') + '」 프로필을 만든 뒤, 홈에서 다시 적으면 그 반려동물에 기록됩니다.'); }, 300);
        return true;
      }
      if (SVC === 'pet') {
        var st = null; try { st = S; } catch (e) {}   /* Pet 화면의 상태 */
        var sw = false;
        try {
          var nm = String(qa.pet || ''), list = (st && st.pets) || [];
          var p = list.filter(function (x) { return x && x.name && (nm ? x.name === nm : String(qa.t || '').indexOf(x.name) >= 0); })[0];
          if (p && p.id && p.id !== st.activePetId) { fireA('data-act', 'pet-switch', p.id); sw = true; }
        } catch (e) {}
        setTimeout(function () {
          if (a === 'behavior' && window.PetBehavior && PetBehavior.start) { busy(false); if (!PetBehavior.start(qa.kind, qa.parts || [], qa.level || '', qa.mins || 0)) note('홈에서 입력한 내용: ' + qa.t); else note((qa.pet ? qa.pet + ' · ' : '') + qa.kind + ' 기록을 남겼습니다. 부위·정도를 확인하고 「완료」를 누르시길 바랍니다.'); return; }
          if (a === 'view') { busy(false); fireA('data-act', 'route', qa.view || 'health'); note((qa.pet ? qa.pet + ' · ' : '') + '내역을 열었습니다. 줄을 누르면 수정하거나 삭제할 수 있습니다.'); return; }
          if (a === 'walk-start') { busy(false); fireA('data-act', 'walk-start'); return; }
          if (a === 'walk-stop') { busy(false); var wa = false; try { wa = !!S.walkActive; } catch (e) {} if (wa) fireA('data-act', 'walk-stop'); else { fireA('data-act', 'route', 'activity'); note('지금 시간을 재는 산책이 없습니다. 지난 산책은 「지난 산책 직접 입력」으로 적을 수 있습니다.'); } return; }
          if (a === 'train' && window.PetTrain && PetTrain.open) {   /* 2026-11-27 「리즈 훈련 앉아 10분」 → 훈련 기록 창(훈련 · 시간을 채움, 저장은 이용자) */
            busy(false); var tt = String(qa.t || ''), tk = '', tn = '';
            try { (PetTrain.SK || []).forEach(function (x) { if (!tk && tt.indexOf(x[1]) >= 0) tk = x[0]; }); ((st && st.pet && st.pet.trainSk) || []).forEach(function (n) { if (!tk && !tn && tt.indexOf(n) >= 0) tn = n; }); } catch (e) {}
            PetTrain.open(null, tk, tn);
            var tm = /(\d+)\s*분/.exec(tt); if (tm) setTimeout(function () { var mi = document.getElementById('trMinIn'); if (mi) { setV(mi, tm[1]); } }, 200);
            note('홈에서 입력한 내용: ' + qa.t + (tk || tn ? ' — 훈련을 골라 두었습니다.' : '')); return;
          }
          if (a === 'utest') { busy(false); fireA('data-act', 'h-utest-add'); note('홈에서 입력한 내용: ' + qa.t); return; }
          if (a === 'allergy') { busy(false); fireA('data-act', 'route', 'profile'); setTimeout(function () { var ai = document.getElementById('customAllergy'); if (ai && qa.allergen) { setV(ai, String(qa.allergen).slice(0, 30)); try { ai.scrollIntoView({ block: 'center' }); ai.focus(); } catch (e) {} note('「' + qa.allergen + '」을 채웠습니다. 옆의 「추가」를 누르시길 바랍니다.'); } else note('프로필의 알레르기 칸에서 고르시길 바랍니다.'); }, 450); return; }
          if (a === 'walk') {   /* 「어제 보리 산책 30분」(2026-11-17): 지난 산책 직접 입력 창에 날짜·시간을 채웁니다(저장은 이용자가 누름) */
            fireA('data-act', 'route', 'activity');
            setTimeout(function () { fireA('data-act', 'add-walk'); setTimeout(function () { var wm = document.getElementById('wkMin'), wd = document.getElementById('wkDate'); if (!wm) return note('홈에서 입력한 내용: ' + qa.t + ' — 「지난 산책 직접 입력」으로 적으시길 바랍니다.'); if (+qa.mins) setV(wm, qa.mins); if (wd && /^\d{4}-\d{2}-\d{2}$/.test(qa.date || '')) setV(wd, qa.date); busy(false); note('홈에서 입력한 내용을 채웠습니다. 확인하고 저장하시길 바랍니다.'); }, 350); }, 300);
            return;
          }
          if (a === 'water') { if (qa.num) { fireA('data-iact', 'w-add'); setTimeout(function () { setV(document.getElementById('iw-ml'), qa.num); note('물 ' + qa.num + 'ml를 채웠습니다. 확인하고 저장하시길 바랍니다.'); }, 400); } else { fireA('data-iact', 'w-quick'); busy(false); } return; }
          if (a === 'vax') { fireA('data-act', 'add-vax', qa.vax || ''); note('홈에서 입력한 내용: ' + qa.t + (qa.vax ? ' — 백신 종류를 골라 두었습니다.' : '')); return; }
          if (a === 'meds' || a === 'groom' || a === 'visit') { fireA('data-act', 'route', a === 'visit' ? 'visits' : a); note('홈에서 입력한 내용: ' + qa.t); return; }
          /* 급여·체중·대변·소변·외부 활동: 「기록 유형 선택」을 거치지 않고 그 기록 화면을 바로 엽니다(2026-11-15 대표 지시: 클릭 수 줄이기) */
          if (a === 'food') {
            busy(false);
            var fq = String(qa.t || ''); if (qa.pet) fq = fq.split(qa.pet).join(' '); try { ((st && st.pets) || []).forEach(function (x) { if (x && x.name && String(x.name).length >= 1) fq = fq.split(String(x.name)).join(' '); }); } catch (e) {}   /* 반려동물 이름은 사료 이름이 아님 */
            var fname = fq.replace(/(\d+(?:\.\d+)?)\s*(g|그램|ml|개|스푼|캡슐|컵|kg|킬로)?/gi, ' ').replace(/먹였(어|음|다|어요)?|먹임|먹음|먹었(어|음|다|어요)?|먹여|먹이(기|를)?|급여(함|했음|했다|했어)?|줬(어|음|다)?|줌|주기|드렸(어|음|다)?|함|했음|했다|오늘|어제|아침|저녁|점심|방금|아까|\s+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
            if (/^(?:간식|사료|밥|습식|캔|영양제|수제|간식\s*기록|사료\s*기록|기록|기록\s*해\s*줘?)$/.test(fname)) fname = '';   /* 「리즈 간식」처럼 종류만 말하면 이름 칸은 비우고 최근에 준 간식을 바로 고르게(2026-11-27 대표) */
            /* 종류(2026-11-27 대표 「리즈 밥인데 왜 간식이 선택되는지」): 말한 낱말 → 같은 이름으로 준 내 지난 기록 · 등록한 사료의 종류 → 이름이 있으면 간식, 없으면 사료 */
            var ftype = /영양제|유산균|오메가/.test(fq) ? '영양제' : /캔|습식|파우치/.test(fq) ? '습식' : /수제|직접\s*만/.test(fq) ? '수제' : /간식|츄르|트릿|져키|육포|개껌|껌|덴탈|과자|비스킷/.test(fq) ? '간식' : /사료|밥|식사|끼니/.test(fq) ? '사료' : '';
            var logs0 = []; try { var nowF = Date.now() + 60000; logs0 = ((st && st.logs) || []).filter(function (x) { return !(new Date(x.ts) > nowF); }).sort(function (x, y) { return new Date(y.ts) - new Date(x.ts); }); } catch (e) {}
            if (!ftype && fname) {
              var hl = logs0.filter(function (l) { return l && l.name && String(l.name).trim() === fname; })[0];
              if (hl) ftype = hl.type || '사료';
              else { var hf = ((st && st.foods) || []).filter(function (f) { return f && f.name && String(f.name).trim() === fname; })[0]; if (hf) ftype = hf.type === '건식' ? '사료' : hf.type === '습식' ? '습식' : hf.type === '간식' ? '간식' : ''; }
            }
            if (!ftype) ftype = fname ? '간식' : '사료';
            var fu = /ml|밀리/i.test(qa.unit || '') ? 'ml' : 'g', fa = (qa.num && /^(g|그램|ml)?$/i.test(qa.unit || '')) ? +qa.num : null, fnote = '홈에서 입력한 내용을 채웠습니다. 양을 확인하고 저장하시길 바랍니다.';
            /* 이름 없이 종류만 말하면 그 종류로 마지막에 준 것을 채움(이름 · 양 · 단위) — 저장은 이용자 */
            if (!fname) { var ll = logs0.filter(function (l) { return l && l.name && (l.type || '사료') === ftype; })[0]; if (ll) { fname = String(ll.name).slice(0, 40); if (fa == null && +ll.amount) { fa = +ll.amount; fu = ll.unit || fu; } fnote = '지난번 ' + ftype + '(' + fname + ')로 채웠습니다. 확인하고 저장하시길 바랍니다.'; } }
            try { logSheet({ name: fname, type: ftype, amount: fa, unit: fu }); note(fnote); } catch (e) { fireA('data-act', 'quick-add'); note('홈에서 입력한 내용: ' + qa.t); }
            return;
          }
          if (a === 'weight') { fireA('data-act', 'add-weight'); if (qa.num && /^(kg|킬로)?$/i.test(qa.unit || '')) setTimeout(function () { setV(document.getElementById('wtKg'), qa.num); note('체중 ' + qa.num + 'kg을 채웠습니다. 확인하고 저장하시길 바랍니다.'); }, 300); else note('홈에서 입력한 내용: ' + qa.t); return; }
          if (a === 'poop') { fireA('data-act', 'h-poop-add'); note('홈에서 입력한 내용: ' + qa.t + ' — 형태를 고르시길 바랍니다.'); return; }
          if (a === 'pee') { fireA('data-act', 'h-pee-add'); note('홈에서 입력한 내용: ' + qa.t + ' — 색상·상태를 고르시길 바랍니다.'); return; }
          if (a === 'outing') { fireA('data-act', 'add-act'); note('홈에서 입력한 내용: ' + qa.t); return; }
          if (a === 'menu') { CFG.go(); note('홈에서 입력한 내용: ' + qa.t + ' — 기록 종류를 고르시길 바랍니다.'); return; }
          done();
        }, sw ? 700 : 0);
        return true;
      }
      if (SVC === 'workout') {
        if (a === 'gym' && window.WK_QA) { var r = WK_QA(qa.part || '', !!qa.start, qa.day || ''), dn = { sun: '일요일', mon: '월요일', tue: '화요일', wed: '수요일', thu: '목요일', fri: '금요일', sat: '토요일' }[qa.day] || '', nd = /^noday:/.test(r); r = r.replace(/^noday:/, ''); if (dn && !nd && r !== 'busy') { note(/start/.test(r) ? dn + ' 루틴으로 운동을 시작했습니다.' : dn + ' 루틴을 불러왔습니다.' + (qa.start ? ' 종목을 정해 두면 바로 시작할 수 있습니다.' : '')); return true; } if (nd) note(dn + '에 저장해 둔 루틴이 없어 다른 루틴을 찾았습니다. 요일별 루틴은 「관리」에서 정할 수 있습니다.'); if (!nd) note(r === 'busy' ? '이미 운동 중입니다. 지금 운동을 이어서 하시길 바랍니다.' : /start/.test(r) ? (qa.part ? qa.part + ' ' : '') + '운동을 시작했습니다.' : r === 'plan' ? '저장해 둔 루틴을 불러왔습니다.' + (qa.start ? ' 종목을 정해 두면 바로 시작할 수 있습니다.' : '') : r === 'recent' ? '최근에 한 ' + (qa.part || '') + ' 운동을 불러왔습니다.' : (qa.part ? qa.part + ' 부위를 골라 두었습니다. 종목을 고르시길 바랍니다.' : '운동을 고르시길 바랍니다.')); return true; }
        if (a === 'gymset' && window.WK_QA2) { var g = WK_QA2({ ex: qa.ex, w: qa.w, reps: qa.reps, sets: qa.sets, start: !!qa.start }); if (g === 'none') { if (window.WK_QA) WK_QA('', false); note('「' + (qa.ex || '') + '」 종목을 찾지 못했습니다. 종목을 골라 주시길 바랍니다.'); } else if (g === 'busy') note('이미 운동 중입니다. 지금 운동을 이어서 하시길 바랍니다.'); else note((/^started/.test(g) ? '운동을 시작했습니다: ' : '담아 두었습니다: ') + g.split(':')[1] + (qa.w ? ' ' + qa.w + 'kg' : '') + (qa.reps ? ' ' + qa.reps + '회' : '') + (qa.sets ? ' ' + qa.sets + '세트' : '')); return true; }
        if (a === 'sport-start') { act('tab', { v: 'input' }); setTimeout(function () { act('sport', { v: qa.sport }); setTimeout(function () { if (qa.sport !== 'gym') { var ti = document.getElementById('sp-title'); if (ti && !ti.value) setV(ti, String(qa.t || '').replace(/시작|start/g, '').trim().slice(0, 40)); act('startSimple'); note('운동을 시작했습니다.'); } else note('종목을 고르시길 바랍니다.'); }, 350); }, 250); return true; }
        if (a === 'diet') { CFG.go('diet'); note('홈에서 입력한 내용: ' + qa.t); return true; }
        if (a === 'body') { CFG.go('set'); if (qa.kg) setTimeout(function () { var bw = document.getElementById('bd-w'); if (bw) { setV(bw, qa.kg); try { bw.scrollIntoView({ block: 'center' }); } catch (e) {} note('몸무게 ' + qa.kg + 'kg을 채웠습니다. 확인하고 저장하시길 바랍니다.'); } else note('홈에서 입력한 내용: ' + qa.t + ' — 체중·체성분을 적고 저장하시길 바랍니다.'); }, 500); else note('홈에서 입력한 내용: ' + qa.t + ' — 체중·체성분을 적고 저장하시길 바랍니다.'); return true; }
        if (a === 'finish') { act('tab', { v: 'input' }); setTimeout(function () { var fb = q('#app [data-act="finish"]'); if (fb) { busy(false); fb.click(); } else note('지금 진행 중인 운동이 없습니다. 지난 운동은 대시보드의 최근 기록에서 고칠 수 있습니다.'); }, 450); return true; }
        return false;
      }
      if (SVC === 'business') {
        if (a === 'inv' || a === 'ar' || a === 'fix') { CFG.go(a); note('홈에서 입력한 내용: ' + qa.t); return true; }
        if (!/^(revenue|cogs|expense)$/.test(a)) return false;
        CFG.go('entry');
        var n = 0;
        (function fill() {
          var on = document.querySelector('#app [data-act="kind"][data-v="' + a + '"][aria-pressed="true"]');
          if (!document.getElementById('e-amt') || !on) {
            if (document.getElementById('e-amt') && !on && !fill.k) { fill.k = 1; act('kind', { v: a }); }
            if (++n < 60) return setTimeout(fill, 150); return note('홈에서 입력한 내용: ' + qa.t);
          }
          var amt = +qa.amt || 0;
          if (amt) setV(document.getElementById('e-amt'), amt.toLocaleString('ko-KR'));
          if (qa.memo) setV(document.getElementById('e-memo'), String(qa.memo).slice(0, 200));
          if (qa.date) { var de = document.getElementById('dt-e-date'); if (de) { de.hidden = false; setV(de, qa.date); } }
          var sv = document.querySelector('#app [data-act="save"]'), cat = document.querySelector('.chips.c button[aria-pressed="true"]');
          if (qa.auto && amt && sv && !sv.disabled && cat) { busy(false); sv.click(); }
          else note(qa.note || ('홈에서 입력한 내용을 채웠습니다. ' + (cat ? '' : '항목을 고르고 ') + '저장을 누르시길 바랍니다.'));
        })();
        return true;
      }
      return false;
    }

    var tries = 0;
    (function wait() {
      if (!CFG || !CFG.ready()) { if (++tries < 60) setTimeout(wait, 250); return; }
      if (v2(function () { legacy(); })) return;
      legacy();
    })();
    function legacy() {
      var t = String(qa.t || ''), amt = +qa.amt || 0;
      if (SVC === 'envelope') {
        CFG.go(/받았|받은|받음/.test(t) ? 'recin' : 'recout');
        setTimeout(function () {
          var ov = document.querySelector('[data-f="amount"]') ? document : null; if (!ov) return note('홈에서 입력한 내용: ' + t);
          if (amt) setV(document.querySelector('[data-f="amount"]'), amt.toLocaleString('ko-KR'));
          var k = /장례|부의|조의|조문/.test(t) ? 'funeral' : /돌잔치|돌|출산/.test(t) ? 'baby' : /생신|환갑|칠순|팔순/.test(t) ? 'birthday' : /집들이|개업/.test(t) ? 'housewarm' : /결혼|축의/.test(t) ? 'wedding' : '';
          if (k) setV(document.querySelector('[data-f="kind"]'), k);
          note('홈에서 입력한 내용을 채웠습니다. 이름을 적고 저장하시길 바랍니다.');
        }, 500);
      } else if (SVC === 'business') {
        CFG.go('entry');
        setTimeout(function () { if (amt) setV(document.getElementById('e-amt'), amt.toLocaleString('ko-KR')); setV(document.getElementById('e-memo'), (qa.memo || t).slice(0, 200)); note(qa.note || '홈에서 입력한 내용을 채웠습니다. 매출인지 비용인지 확인하고 저장하시길 바랍니다.'); }, 500);
      } else if (SVC === 'workout') {
        /* 종목 낱말로 입력 화면의 종목까지 골라 둡니다(헬스는 부위 고르기에서 시작) */
        CFG.go('input');
        var WS = [[/골프|라운딩|스크린/, 'golf'], [/야구|배팅/, 'baseball'], [/축구|풋살/, 'soccer'], [/테니스/, 'tennis'], [/러닝|달리기|조깅|마라톤|\d+\s*km/i, 'running'], [/헬스|웨이트|스쿼트|벤치|데드|런지|풀업|PT/i, 'gym'], [/요가|필라테스|수영|등산|자전거|배드민턴|탁구|클라이밍/, 'etc']];
        var sp = WS.filter(function (x) { return x[0].test(t); })[0];
        setTimeout(function () {
          if (sp) act('sport', { v: sp[1] });
          /* 헬스 밖 종목은 「기록 한 줄」 칸에 적은 내용을 채웁니다. 헬스는 세트마다 무게·횟수를 적는 진행 화면이라 시작한 뒤 적습니다 */
          setTimeout(function () { var ti = document.getElementById('sp-title'); if (ti && sp && sp[1] !== 'gym') { setV(ti, t.slice(0, 40)); note('「기록 한 줄」에 홈에서 입력한 내용을 채웠습니다.'); } else note('홈에서 입력한 내용: ' + t + (sp && sp[1] === 'gym' ? ' — 무게·횟수는 세트를 진행하며 적습니다.' : '')); }, 350);
        }, 300);
      }
      else if (SVC === 'pet') {
        /* 낱말로 맞는 기록 창을 바로 엽니다(없으면 기록 종류 고르기). 산책은 지난 산책을 적는 칸이 없어 산책 화면으로 */
        var PA = [[/사료|간식|급여|밥|물/, 'quick-add'], [/체중|몸무게|kg/i, 'add-weight'], [/대변|똥|변/, 'h-poop-add'], [/소변|오줌/, 'h-pee-add'], [/접종|백신/, 'add-vax'], [/병원|미용|놀이터|호텔|유치원/, 'add-act']];
        var hit = PA.filter(function (x) { return x[0].test(t); })[0];
        function fire(a, v) { var b = document.createElement('button'); b.type = 'button'; b.hidden = true; b.setAttribute('data-act', a); if (v) b.setAttribute('data-v', v); document.body.appendChild(b); b.click(); b.remove(); }
        if (hit) {
          fire(hit[1]);
          /* 숫자까지 채우기(2026-11-15): 급여 — 양·단위·이름 / 체중 — kg */
          setTimeout(function () {
            var num = /(\d+(?:\.\d+)?)\s*(g|그램|ml|개|스푼|캡슐|컵|kg|킬로)?/i.exec(t), filled = false;
            if (hit[1] === 'quick-add') {
              if (num) { var u = (num[2] || 'g').toLowerCase(); u = u === '그램' ? 'g' : u === '컵' ? '개' : u; if (u === 'kg' || u === '킬로') { setV(document.getElementById('ql-amt'), String(Math.round(parseFloat(num[1]) * 1000))); u = 'g'; } else setV(document.getElementById('ql-amt'), num[1]); var us = document.getElementById('ql-unit'); if (us && [].some.call(us.options, function (o) { return o.text === u; })) setV(us, u); filled = true; }
              var nm = t.replace(num ? num[0] : '', ' ').replace(/사료|간식|급여|밥|먹음|먹였|줬|주기/g, function (w) { return /사료|간식/.test(w) ? w : ''; }).replace(/\s+/g, ' ').trim();
              if (nm) { var ne = document.getElementById('ql-name'); if (ne && !ne.value) { setV(ne, nm.slice(0, 40)); filled = true; } }
            } else if (hit[1] === 'add-weight' && num) { setV(document.getElementById('wtKg'), num[1]); filled = true; }
            note(filled ? '홈에서 입력한 내용을 채웠습니다. 확인하고 저장하시길 바랍니다.' : '홈에서 입력한 내용: ' + t);
          }, 450);
        }
        else if (/산책/.test(t)) { fire('route', 'activity'); note('홈에서 입력한 내용: ' + t + ' — 산책은 「산책 시작」으로 기록합니다.'); }
        else { CFG.go(); note('홈에서 입력한 내용: ' + t + ' — 기록 종류를 고르시길 바랍니다.'); }
      }
      else { note('홈에서 입력한 내용: ' + t); }
    }
  };
  window.DS_FAB_HANDOFF();
  if (CFG && CFG.items) window.DS_QADD(SVC, function () { return CFG.items.filter(function (it) { return !CFG.ok || CFG.ok(it[1]); }); }, function (v) { CFG.go(v); },
    function () {
      if (!CFG.ready()) return false;
      if (SVC === 'cv') return !!q('#ds-tabs button[data-t="dash"][aria-selected="true"]');
      var sb = q('#app .tabs button[aria-selected="true"]'); return !!sb && sb.getAttribute('data-v') === (SVC === 'envelope' ? 'book' : 'dash');
    },
    function () { return SVC === 'cv' ? q('#ds-tabs') : q('#app .tabs'); });
  /* 닫음(2026-11-19 대표 지시 「없애」): 기록 단추를 위쪽 한 줄로 뺐으므로 떠 있는 ＋ 단추는 보이지 않습니다. 다시 열 때 !important 두 곳만 지움 */
  var css = '#ds-fab{position:fixed;right:14px;top:50%;transform:translateY(-50%);z-index:60;display:none!important}' +
    '#ds-fab.on{display:none!important}' +
        '#ds-fab .fb{width:56px;height:56px;border-radius:50%;border:0;display:flex;align-items:center;justify-content:center;cursor:pointer;background:var(--u-acc,var(--gold,#E8B04B));color:var(--u-on,var(--goldink,#1A1306));box-shadow:0 6px 20px rgba(0,0,0,.28);-webkit-tap-highlight-color:transparent}' +
    '@media (max-width:760px){#ds-fab{right:10px}#ds-fab .fb{width:48px;height:48px}}' +
    '#ds-fab .fb:active{opacity:.85}#ds-fab .fb svg{transition:transform .2s}#ds-fab.open .fb svg{transform:rotate(45deg)}' +
    '#ds-fab .fm{position:absolute;right:0;bottom:calc(100% + 8px);display:flex;flex-direction:column;align-items:flex-end;gap:8px;visibility:hidden;opacity:0;transform:scale(.95);transform-origin:bottom right;transition:all .15s}' +
    '#ds-fab.open .fm{visibility:visible;opacity:1;transform:none}' +
    '#ds-fab .fm button{white-space:nowrap;min-height:40px;padding:0 16px;border-radius:999px;border:1px solid var(--hair2,var(--u-hair2,rgba(128,128,128,.35)));background:var(--surf,var(--u-surf,#fff));color:var(--ink,var(--u-ink,#1A1A1D));font:inherit;font-size:12.5px;font-weight:700;cursor:pointer;box-shadow:0 4px 16px rgba(0,0,0,.2)}';
  /* 메뉴가 위쪽 띠에 가려 잘리지 않게: 열렸을 때는 띠보다 위에 그리고, 화면 높이를 넘으면 메뉴 안에서 스크롤 */
  css += '#ds-fab.open{z-index:1001}#ds-fab .fm{max-height:calc(50vh - var(--ds-cbar-h,76px) - 24px);overflow-y:auto;overscroll-behavior:contain;padding:6px 2px 2px 14px;scrollbar-width:none}#ds-fab .fm::-webkit-scrollbar{display:none}#ds-fab .fm button{flex:none}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var box = document.createElement('div'); box.id = 'ds-fab';
  var menu = CFG.items ? '<div class="fm" role="menu">' + CFG.items.filter(function (it) { return !CFG.ok || CFG.ok(it[1]); }).map(function (it) { return '<button type="button" role="menuitem" data-v="' + it[1] + '">+ ' + it[0] + '</button>'; }).join('') + '</div>' : '';
  box.innerHTML = menu + '<button type="button" class="fb" aria-label="' + CFG.label + '" aria-expanded="false"><svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M10 3.5v13M3.5 10h13" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/></svg></button>';
  function fill() { var fm = box.querySelector('.fm'); if (!fm || !CFG.items) return; fm.innerHTML = CFG.items.filter(function (it) { return !CFG.ok || CFG.ok(it[1]); }).map(function (it) { return '<button type="button" role="menuitem" data-v="' + it[1] + '">+ ' + it[0] + '</button>'; }).join(''); }
  function mount() { if (document.body && !box.parentNode) document.body.appendChild(box); }
  function setOpen(o) { box.classList.toggle('open', !!o); box.querySelector('.fb').setAttribute('aria-expanded', o ? 'true' : 'false'); }
  box.addEventListener('click', function (e) {
    var it = e.target.closest('.fm button'); if (it) { setOpen(false); try { window.DS_QADD_REMEMBER && window.DS_QADD_REMEMBER[SVC] && window.DS_QADD_REMEMBER[SVC](it.getAttribute('data-v')); } catch (x) {} CFG.go(it.getAttribute('data-v')); return; }
    if (e.target.closest('.fb')) {
      /* v3.13.2 시안: ＋ 를 누르면 작은 메뉴 대신 「입력」 화면으로 바로 가요(입력 탭이 없을 때만 예전 방식) */
      var tb = null, bs = document.querySelectorAll('.tabs button,.ds-tabs button');
      for (var i = 0; i < bs.length; i++) { var lb = (bs[i].getAttribute('aria-label') || bs[i].title || bs[i].textContent || '').trim(); if (lb === '입력') { tb = bs[i]; break; } }
      if (tb) { setOpen(false); tb.click(); try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (x) { window.scrollTo(0, 0); } return; }
      if (CFG.items) { if (!box.classList.contains('open')) fill(); setOpen(!box.classList.contains('open')); } else CFG.go();
    }
  });
  document.addEventListener('pointerdown', function (e) { if (box.classList.contains('open') && !box.contains(e.target)) setOpen(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setOpen(false); });

  /* ＋를 숨기는 것은 화면을 덮는 창이 실제로 보일 때만(2026-11-15 점검): 공지·문의처럼 화면을 덮지 않는 창이나
     닫힌 뒤 남아 있는 빈 틀 때문에 어떤 화면에서는 ＋가 안 보이던 문제 */
  function blocking() {
    var l = document.querySelectorAll('.modal.open,.modal.on,.sheet.on,[aria-modal=true]:not([hidden]):not(.lvi-wrap):not([id^=ds-]),#onb.on');
    for (var i = 0; i < l.length; i++) { var r = l[i].getBoundingClientRect(), cs = getComputedStyle(l[i]); if (r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity !== 0) return true; }
    return false;
  }
  function sync() {
    try {
      mount();
      installBarPlus(function () {
        if (!CFG.ready()) { var n = document.getElementById('ds-global-plus-toast'); if (!n) { n = document.createElement('div'); n.id = 'ds-global-plus-toast'; n.setAttribute('role','status'); document.body.appendChild(n); } n.textContent = '기록 화면을 불러오는 중입니다. 잠시 뒤 다시 눌러 주시길 바랍니다.'; n.classList.add('on'); setTimeout(function(){n.classList.remove('on');},2400); return; }
        var fb = box.querySelector('.fb'); if (fb) fb.click();
      });
      var ok = CFG.ready() && !blocking(); box.classList.toggle('on', !!ok); if (!ok) setOpen(false);
    } catch (e) {}
  }
  var t = 0; function queue() { if (!t) t = setTimeout(function () { t = 0; sync(); }, 150); }
  function start() {
    sync();
    try { new MutationObserver(queue).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-selected', 'class', 'hidden'] }); } catch (e) {}
    setInterval(sync, 2000);
    if (SVC !== 'pet' && /(?:^|[?&])gsplus=1(?:&|$)/.test(location.search)) {
      var qn = 0;
      (function openRequestedPlus() {
        if (CFG.ready() && !blocking()) {
          try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) {}
          var fb = box.querySelector('.fb'); if (fb) fb.click(); return;
        }
        if (++qn < 100) setTimeout(openRequestedPlus, 150);
      })();
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
