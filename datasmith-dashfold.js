/* 대시보드 접기(2026-11-23 대표 「대시보드가 너무 길어서 뭐가 뭔지 모르겠어 — 메뉴별로 펼치고 숨기기(기본값 숨기기), 한 줄 기록 · 자주 찾는을 중심으로」)
   장부 · 돌봄(반려동물 · 육아) 공통. 대시보드 탭에서만, 카드마다 첫 줄(제목)만 보이고 누르면 펼칩니다.
   · 접지 않는 카드: 한 줄 기록 · 자주 찾는 · 확인을 기다리는 알림(role=alert · data-no-fold).
   · 펼친 카드는 이 기기에 기억합니다(서비스 · 카드 제목 기준). 기록 · 서버는 건드리지 않습니다.
   · 맨 위 「모두 펼치기 · 모두 접기」. */
(function () {
  'use strict';
  if (window.DS_DASHFOLD) return;
  var P = location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '');
  var SVC = /^\/(?:care\/)?pet\//.test(P) ? 'pet' : /^\/(?:care\/)?baby\//.test(P) ? 'baby' : /^\/ledger\//.test(P) ? 'ledger' : '';
  if (!SVC) return;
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
    + '@media (prefers-reduced-motion:reduce){.dsdf-h::after{transition:none}}';
  var sEl = document.createElement('style'); sEl.textContent = css; (document.head || document.documentElement).appendChild(sEl);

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
      h.classList.add('dsdf-h'); h.setAttribute('role', 'button'); h.setAttribute('tabindex', '0'); h.setAttribute('aria-expanded', S[k] ? 'true' : 'false'); h.setAttribute('data-dsdf', k);
      any = true;
    });
    /* 막대는 첫 접힌 카드 바로 앞(묶음 안일 수 있음)에 하나만 — 예전에는 view 바로 아래만 찾아서 묶음 안에 계속 새로 붙었음(2026-11-23 「모두 펼치기」가 수십 줄) */
    var bars = view.querySelectorAll('.dsdf-bar'), bar = bars[0] || null;
    for (var bi = 1; bi < bars.length; bi++) bars[bi].remove();
    if (dash && any) {
      if (!bar) {
        var first = view.querySelector('.dsdf'); if (first && first.parentNode) {
          bar = document.createElement('div'); bar.className = 'dsdf-bar'; bar.innerHTML = '<button type="button" data-dsdf-all="1">모두 펼치기</button><button type="button" data-dsdf-all="0">모두 접기</button>';
          first.parentNode.insertBefore(bar, first);
        }
      }
    } else if (bar) bar.remove();
  }
  function toggle(h, on) {
    var c = h.parentElement, k = h.getAttribute('data-dsdf'), S = st();
    on = on == null ? !c.classList.contains('dsdf-open') : on;
    c.classList.toggle('dsdf-open', on); h.setAttribute('aria-expanded', on ? 'true' : 'false');
    if (on) S[k] = 1; else delete S[k]; put(S);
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
