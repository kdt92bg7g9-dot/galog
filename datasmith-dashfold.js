/* 대시보드 접기(2026-11-23 대표 「대시보드가 너무 길어서 뭐가 뭔지 모르겠어 — 메뉴별로 펼치고 숨기기(기본값 숨기기), 한 줄 기록 · 자주 찾는을 중심으로」)
   가계부 · 다이어리(반려동물 · 육아) 공통. 대시보드 탭에서만, 카드마다 첫 줄(제목)만 보이고 누르면 펼칩니다.
   · 접지 않는 카드: 한 줄 기록 · 자주 찾는 · 확인을 기다리는 알림(role=alert · data-no-fold).
   · 펼친 카드는 이 기기에 기억합니다(서비스 · 카드 제목 기준). 기록 · 서버는 건드리지 않습니다.
   · 맨 위 「모두 펼치기 · 모두 접기」. */
(function () {
  'use strict';
  if (window.DS_DASHFOLD) return;
  var P = location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '');
  var SVC = /^\/(?:care\/)?pet\//.test(P) ? 'pet' : /^\/(?:care\/)?baby\//.test(P) ? 'baby' : /^\/ledger\//.test(P) ? 'ledger' : '';
  if (!SVC) return;
  if (SVC === 'ledger' && window.DS_TABTILES !== null) return;   /* 가계부 대시보드는 위젯 칸(datasmith-tabtiles.js, 2026-11-28 대표 「왜 위젯화 안 했어」) — 접기 대신 칸 */
  var KEY = 'ds.dashfold.v1';
  function st() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } }
  function put(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }
  function onDash() {
    if (SVC === 'pet') { var t = document.querySelector('#ds-tabs [data-t="dash"]'); return !!(t && t.getAttribute('aria-selected') === 'true'); }
    var b = document.querySelector('#tabs [data-tab="dash"]'); if (!(b && b.classList.contains('on'))) return false;
    try { if (SVC === 'ledger' && window.DS_LEDGER && DS_LEDGER.view && DS_LEDGER.view() !== 'dash') return false; } catch (e) {}   /* 대시보드에서 연 하위 화면(주고받은 돈 등)은 접지 않음 */
    return true;
  }
  function keyOf(h) { return SVC + '|' + String(h.textContent || '').replace(/[0-9₩,.%·\s]+/g, ' ').trim().slice(0, 24); }
  function keep(c) {
    if (c.hasAttribute('data-no-fold') || c.getAttribute('role') === 'alert') return true;
    if (c.closest('.ds-wo,.gl-wopen,.ds-wg,.gl-wg')) return true;   /* 위젯 칸 안에서 펼친 카드는 이미 「펼친」 것(2026-11-28) */
    if (c.classList.contains('hl') || c.querySelector('[data-newkid],[data-famstart],[data-savekid],[data-onb],.onb')) return true;   /* 처음 시작 · 강조 카드는 접지 않음 */
    if (c.querySelector('.quick,#ds-qa-slot,#ds-qa,[data-qa-in],textarea,input[type=text],input:not([type])')) return true;
    if (c.id === 'ds-qa-slot' || c.closest('#ds-qa-slot')) return true;
    return false;
  }
  var css = '.dsdf-h{cursor:pointer;position:relative;padding-right:30px!important;-webkit-tap-highlight-color:transparent}'
    + '.dsdf-h::after{content:"";position:absolute;right:6px;top:50%;width:8px;height:8px;margin-top:-6px;border-right:2px solid var(--u-mid,#6B6359);border-bottom:2px solid var(--u-mid,#6B6359);transform:rotate(45deg);transition:transform .2s}'
    + '.dsdf.dsdf-open>.dsdf-h::after{transform:rotate(-135deg);margin-top:-2px}'
    + '.dsdf:not(.dsdf-open)>:not(.dsdf-h){display:none!important}'
    + '.dsdf:not(.dsdf-open){gap:0!important}'
    + '.dsdf-bar{display:flex;justify-content:flex-end;gap:6px;margin:2px 0 -4px}.dsdf-bar button{font:inherit;font-size:12.5px;font-weight:600;min-height:32px;padding:0 12px;border-radius:999px;border:1px solid var(--u-hair2,rgba(31,27,22,.28));background:var(--u-surf,#FBF8F2);color:var(--u-ink2,#3D362E);cursor:pointer}'
    + '.dsdf-t{display:inline-flex!important;align-items:center;gap:10px}'
    + '.dsdf-ic{flex:none;display:inline-grid;place-items:center;width:34px;height:34px;border-radius:11px;color:var(--qc);background:color-mix(in srgb,var(--qc) 13%,transparent)}'
    + '.dsdf-ic svg{display:block}'
    /* 제목이 길어도 오른쪽 단추 글자는 한 줄로(2026-11-23 대표 「이거 뭐꼬」 — 「+ 추가하기」가 두 줄로 꺾임) */
    + '.dsdf-h button:not(.dsdf-t),.dsdf-h .pill,.dsdf-h .lnk,.dsdf-h a{white-space:nowrap;flex-shrink:0}.dsdf-h .dsdf-t{min-width:0;flex:0 1 auto}'
    /* 위젯 칸(2026-11-28 대표 「대시보드 안 구성들 다 위젯화 — 단순한 큼직한 버튼 위주」): 접힌 카드는 두 칸씩 나란히 큰 단추(그림 + 이름), 누르면 한 줄을 다 쓰며 펼침 */
    + '.dsdf-wrap{display:flex!important;flex-wrap:wrap!important;flex-direction:row!important;align-items:stretch;gap:12px!important}.dsdf-wrap>*{flex:1 1 100%;min-width:0;box-sizing:border-box}'
    + '.dsdf-wrap>.dsdf:not(.dsdf-open){flex:1 1 calc(50% - 6px);max-width:calc(50% - 6px);margin:0!important;min-height:84px;padding:14px!important;display:flex!important;flex-direction:column;justify-content:center;border-radius:20px!important}'
    + '.dsdf:not(.dsdf-open)>.dsdf-h{display:flex!important;flex-direction:row!important;align-items:center!important;gap:8px!important;margin:0!important;padding:0 18px 0 0!important;min-height:52px;flex-wrap:nowrap!important}'
    + '.dsdf:not(.dsdf-open)>.dsdf-h{flex-wrap:wrap!important;row-gap:4px!important}'
    + '.dsdf:not(.dsdf-open)>.dsdf-h>:not(.dsdf-t):not(.dsdf-ic):not(b):not(h2):not(h3):not(strong){display:none!important}'
    + '.dsdf:not(.dsdf-open)>.dsdf-h>b:not(:first-child):not(.dsdf-t){order:9;flex:1 1 100%!important;font-size:18px!important;font-weight:800!important;color:var(--u-acc,#A8432F);font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding-left:2px;letter-spacing:-.02em}'
    + '.dsdf:not(.dsdf-open)>.dsdf-h .dsdf-t,.dsdf:not(.dsdf-open)>.dsdf-h>b,.dsdf:not(.dsdf-open)>.dsdf-h>h2,.dsdf:not(.dsdf-open)>.dsdf-h>h3{font-size:14.5px!important;font-weight:800!important;line-height:1.3!important;white-space:normal!important;word-break:keep-all;display:flex!important;align-items:center;gap:10px;min-width:0;flex:1 1 auto!important}'
    + '.dsdf:not(.dsdf-open)>.dsdf-h .ds-chi,.dsdf:not(.dsdf-open)>.dsdf-h .dsq,.dsdf:not(.dsdf-open)>.dsdf-h [data-ds-help]{display:none!important}'
    + '.dsdf:not(.dsdf-open)>.dsdf-h .dsdf-t .dsq,.dsdf:not(.dsdf-open)>.dsdf-h .dsdf-t small,.dsdf:not(.dsdf-open)>.dsdf-h .dsdf-t .sub{display:none!important}'
    + '.dsdf:not(.dsdf-open)>.dsdf-h::after{right:2px;transform:rotate(-45deg);margin-top:-4px}'
    + '.dsdf-wrap>.dsdf-bar{flex:1 1 100%;margin:0!important}'
    + '@media (prefers-reduced-motion:reduce){.dsdf-h::after{transition:none}}';
  var sEl = document.createElement('style'); sEl.textContent = css; (document.head || document.documentElement).appendChild(sEl);

  /* 접힌 카드 제목 앞 색 그림(2026-11-23 대표 「더 예쁘게 · 컬러풀하게」): 제목 낱말로 그림 · 색을 고름 — 「자주 찾는」 단추판과 같은 색 줄기 */
  var IC = {
    flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>', cal: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    loop: '<path d="M17 2l3 3-3 3M4 11V9a4 4 0 0 1 4-4h12M7 22l-3-3 3-3M20 13v2a4 4 0 0 1-4 4H4"/>', card: '<rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="M2.5 10h19M6 15h4"/>',
    box: '<path d="M21 8l-9-5-9 5 9 5 9-5zM3 8v8l9 5 9-5V8M12 13v8"/>', list: '<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>',
    won: '<circle cx="12" cy="12" r="9"/><path d="M7.5 9l1.5 6 1.5-4.5h3l1.5 4.5 1.5-6M7 12h10"/>', gift: '<rect x="3" y="8" width="18" height="13" rx="1.5"/><path d="M3 12h18M12 8v13M12 8S10 3 7.5 4.5 9 8 12 8zm0 0s2-5 4.5-3.5S15 8 12 8z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>', shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z"/><path d="M9 12l2 2 4-4"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>', heart: '<path d="M12 20s-8-4.6-8-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15.4 12 20 12 20z"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M3 20v-1a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v1M16 4.6a3.5 3.5 0 0 1 0 6.8M21 20v-1a4 4 0 0 0-3-3.9"/>', dot: '<circle cx="12" cy="12" r="4"/>'
  };
  var PICK = [[/목표|저축|모으/, 'flag', '#8A6416'], [/다가오|일정|캘린더/, 'cal', '#2B4C7E'], [/고정비/, 'loop', '#94506A'], [/할부|카드/, 'card', '#6E58B8'],
    [/자산|물건/, 'box', '#3B4699'], [/최근 기록|기록 모두|오늘 기록|기록$/, 'list', '#3F7A6A'], [/지출|쓴 돈|예산|매출|수입/, 'won', '#A8432F'], [/주고받|경조/, 'gift', '#94506A'],
    [/오늘|하루/, 'sun', '#8A5F10'], [/백업|보관|보호/, 'shield', '#3C5A73'], [/분석|흐름|통계|요약/, 'chart', '#6E58B8'], [/건강|몸|진료|병원|접종/, 'heart', '#8C4A5E'],
    [/함께|가족|구성원|사람/, 'users', '#2B4C7E'], [/할 일|계획|준비/, 'flag', '#3B4699']];
  function badgeFor(title) {
    var hit = null; for (var i = 0; i < PICK.length && !hit; i++) if (PICK[i][0].test(title)) hit = PICK[i];
    if (!hit) return '';   /* 맞는 낱말이 없으면(아이 · 기록장 이름 같은 카드) 그림을 붙이지 않음 */
    return '<span class="dsdf-ic" aria-hidden="true" style="--qc:' + hit[2] + '"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' + IC[hit[1]] + '</svg></span>';
  }
  function deco(h) {
    if (h.querySelector('.dsdf-ic')) return;
    var t = h.matches('b,h2,h3,strong') ? h : (h.querySelector('b,h2,h3,strong,.k') || h.firstElementChild || h);
    var title = String(t.textContent || '').trim(), bd = badgeFor(title);
    if (!bd || h.querySelector('img,.av,.bb-av,[class*=avatar]')) return;
    t.insertAdjacentHTML('afterbegin', bd);
    t.classList.add('dsdf-t');
  }
  function cards(view) { return [].slice.call(view.querySelectorAll('.card')).filter(function (c) { return !c.parentElement.closest('.card') && !c.closest('#sheetWrap,.sheet,[role=dialog]'); }); }
  function apply() {
    var view = document.getElementById('view'); if (!view) return;
    var dash = onDash(), S = st(), any = false;
    cards(view).forEach(function (c) {
      if (!dash) { if (c.classList.contains('dsdf')) { c.classList.remove('dsdf', 'dsdf-open'); var h0 = c.querySelector(':scope>.dsdf-h'); if (h0) { h0.classList.remove('dsdf-h'); h0.removeAttribute('aria-expanded'); } } return; }
      if (c.classList.contains('dsdf')) { any = true; return; }
      var h = c.firstElementChild;
      if (!h || c.children.length < 2 || keep(c) || /^(BUTTON|A|INPUT|SELECT|DETAILS)$/.test(h.tagName) || h.classList.contains('ds-fold-h')) return;
      var k = keyOf(h); if (!k.replace(SVC + '|', '')) return;
      c.classList.add('dsdf'); if (S[k]) c.classList.add('dsdf-open');
      h.classList.add('dsdf-h'); deco(h); h.setAttribute('role', 'button'); h.setAttribute('tabindex', '0'); h.setAttribute('aria-expanded', S[k] ? 'true' : 'false'); h.setAttribute('data-dsdf', k);
      any = true;
    });
    [].forEach.call(view.querySelectorAll('.dsdf-wrap'), function (w) { if (!dash || !w.querySelector(':scope>.dsdf')) w.classList.remove('dsdf-wrap'); });
    if (dash) cards(view).forEach(function (c) { if (c.classList.contains('dsdf') && c.parentElement && !c.parentElement.classList.contains('dsdf-wrap')) c.parentElement.classList.add('dsdf-wrap'); });
    /* 막대는 첫 접힌 카드 바로 앞(묶음 안일 수 있음)에 하나만 — 예전에는 view 바로 아래만 찾아서 묶음 안에 계속 새로 붙었음(2026-11-23 「모두 펼치기」가 수십 줄) */
    var bars = view.querySelectorAll('.dsdf-bar'), bar = bars[0] || null;
    for (var bi = 1; bi < bars.length; bi++) bars[bi].remove();
    if (dash && any) {
      if (!bar) {
        var first = view.querySelector('.dsdf'); if (first && first.parentNode) {
          bar = document.createElement('div'); bar.className = 'dsdf-bar'; bar.innerHTML = '<button type="button" data-dsdf-all="1" aria-pressed="false">모두 펼치기</button>';   /* 단추 하나(2026-11-23 대표 「버튼 하나로 합쳐」): 접힌 카드가 있으면 「모두 펼치기」, 다 펼쳐져 있으면 「모두 접기」 */
          first.parentNode.insertBefore(bar, first);
        }
      }
    } else if (bar) bar.remove();
    syncBar();
  }
  function syncBar() {
    var b = document.querySelector('#view .dsdf-bar [data-dsdf-all]'); if (!b) return;
    var closed = document.querySelector('#view .dsdf:not(.dsdf-open)');
    b.setAttribute('data-dsdf-all', closed ? '1' : '0'); b.textContent = closed ? '모두 펼치기' : '모두 접기'; b.setAttribute('aria-pressed', closed ? 'false' : 'true');
  }
  function toggle(h, on) {
    var c = h.parentElement, k = h.getAttribute('data-dsdf'), S = st();
    on = on == null ? !c.classList.contains('dsdf-open') : on;
    c.classList.toggle('dsdf-open', on); h.setAttribute('aria-expanded', on ? 'true' : 'false');
    if (on) S[k] = 1; else delete S[k]; put(S);
    syncBar();
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-dsdf-all]');
    if (a) { var on = a.getAttribute('data-dsdf-all') === '1'; [].forEach.call(document.querySelectorAll('#view .dsdf-h'), function (h) { toggle(h, on); }); return; }
    var h = e.target.closest && e.target.closest('.dsdf-h'); if (!h) return;
    var inner = e.target.closest('button,a,input,select,label,summary,[data-act],[data-sp],[data-go],[data-form]');
    if (inner && inner !== h && h.contains(inner)) {
      if (h.parentElement.classList.contains('dsdf-open')) return;   /* 펼친 카드의 제목 줄 안 단추는 그대로 */
      e.preventDefault(); e.stopPropagation();   /* 접힌 카드는 제목 줄 어디를 눌러도 먼저 펼침 */
    }
    toggle(h);
  }, true);
  document.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('dsdf-h')) { e.preventDefault(); toggle(e.target); } });
  var q = 0; function soon() { if (q) return; q = setTimeout(function () { q = 0; apply(); }, 60); }
  function start() {
    var v = document.getElementById('view'); if (!v) return setTimeout(start, 300);
    new MutationObserver(soon).observe(v, { childList: true, subtree: true });
    var t = document.getElementById(SVC === 'pet' ? 'ds-tabs' : 'tabs'); if (t) new MutationObserver(soon).observe(t, { attributes: true, subtree: true, attributeFilter: ['class', 'aria-selected'] });
    setInterval(apply, 1500); apply();
  }
  window.DS_DASHFOLD = { apply: apply };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
