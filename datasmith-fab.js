/* DATASMITH 기록 ＋ 버튼 (v2.89.0) — Pet · CV · Workout · Business · C/C 오른쪽 가운데에 항상 떠 있는 등록 단추 (Asset 은 자체 단추가 있습니다)
   · 누르면 해당 서비스의 "기록 입력" 화면으로 이동합니다(여러 개면 작은 메뉴). 새 기능·API 호출·저장 없음 — 기존 화면의 메뉴/탭을 눌러 주는 UI 단추입니다.
   · 되돌리기: global-nav.js 의 "v2.74.1 FAB" 블록 삭제. */
(function () {
  'use strict';
  if (window.__DS_FAB__) return; window.__DS_FAB__ = true;
  var m = /^\/datasmith-(pet|cv|workout|business|cnc)(\/|$)/.exec(location.pathname); if (!m) return;
  var SVC = m[1];
  function q(s) { return document.querySelector(s); }
  function tabBtn(label) { var bs = document.querySelectorAll('.tabs button'); for (var i = 0; i < bs.length; i++) if ((bs[i].textContent || '').trim() === label) return bs[i]; return null; }
  /* 서비스 화면의 기존 단추(data-act)를 대신 눌러 주는 도우미 — 새 기능·저장 없음 */
  function act(name, data) { var app = q('#app'); if (!app) return; var b = document.createElement('button'); b.type = 'button'; b.hidden = true; b.setAttribute('data-act', name); if (data) for (var k in data) b.setAttribute('data-' + k, data[k]); app.appendChild(b); b.click(); if (b.parentNode) b.parentNode.removeChild(b); }
  var CFG = {
    pet: { label: '기록 추가', ready: function () { return !!q('#railNav .nav-item[data-v="health"]') && !document.body.classList.contains('locked'); },
      items: [['건강 기록', 'health'], ['내원 기록', 'visits'], ['산책·활동', 'activity'], ['급여·행동', 'log'], ['음수량', 'water']],
      go: function (v) { var b = q('#railNav .nav-item[data-v="' + v + '"]'); if (b) b.click(); } },
    cv: { label: '항목 추가', ready: function () { return !!q('.side__nav [data-tab="sections"]') && !!q('#ds-tabs'); },
      items: [['섹션 편집', 'sections'], ['일괄 관리', 'bulk']],
      go: function (v) { var b = q('.side__nav [data-tab="' + v + '"]'); if (b) b.click(); } },
    workout: { label: '기록 추가', ready: function () { return !!tabBtn('입력') && !q('.act') && !q('.skel'); },
      items: [['운동 기록', 'input'], ['식사 기록', 'diet'], ['신체·인바디 정보', 'set']],
      go: function (v) { if (v === 'diet') { act('tab', { v: 'diet' }); setTimeout(function () { act('mealAdd'); }, 200); } else { act('tab', { v: v }); window.scrollTo(0, 0); } } },
    business: { label: '기록 추가', ready: function () { return !!tabBtn('입력') && !q('.skel'); },
      items: [['매출·비용', 'entry'], ['미수·미지급(거래처)', 'ar'], ['재고 입출고', 'inv'], ['고정비', 'fix'], ['자산', 'asset'], ['월 목표', 'goal']],
      ok: function (k) { try { return !window.__BIZ_OK || window.__BIZ_OK(k); } catch (e) { return true; } },
      go: function (v) { act('tab', { v: v }); window.scrollTo(0, 0); } },
    cnc: { label: '기록 추가', ready: function () { return !!q('.tabs') && !q('.skel') && !!q('#app .tabs button[data-act="tab"]'); },
      items: [['보낸 마음', 'recout'], ['받은 마음', 'recin'], ['주소록에 사람', 'abadd'], ['파일로 한꺼번에', 'imp']],
      go: function (v) { if (v === 'imp') act('tab', { v: 'imp' }); else if (v === 'abadd') { act('tab', { v: 'ab' }); setTimeout(function () { act('abadd'); }, 200); } else act(v); } }
  }[SVC];

  var css = '#ds-fab{position:fixed;right:14px;top:50%;transform:translateY(-50%);z-index:60;display:none}' +
    '#ds-fab.on{display:block}' +
    '#ds-fab .fb{width:56px;height:56px;border-radius:50%;border:0;display:flex;align-items:center;justify-content:center;cursor:pointer;background:var(--u-acc,var(--gold,#E8B04B));color:var(--u-on,var(--goldink,#1A1306));box-shadow:0 6px 20px rgba(0,0,0,.28);-webkit-tap-highlight-color:transparent}' +
    '#ds-fab .fb:active{opacity:.85}#ds-fab .fb svg{transition:transform .2s}#ds-fab.open .fb svg{transform:rotate(45deg)}' +
    '#ds-fab .fm{position:absolute;right:0;bottom:calc(100% + 8px);display:flex;flex-direction:column;align-items:flex-end;gap:8px;visibility:hidden;opacity:0;transform:scale(.95);transform-origin:bottom right;transition:all .15s}' +
    '#ds-fab.open .fm{visibility:visible;opacity:1;transform:none}' +
    '#ds-fab .fm button{white-space:nowrap;min-height:40px;padding:0 16px;border-radius:999px;border:1px solid var(--hair2,var(--u-hair2,rgba(128,128,128,.35)));background:var(--surf,var(--u-surf,#fff));color:var(--ink,var(--u-ink,#1A1A1D));font:inherit;font-size:12.5px;font-weight:700;cursor:pointer;box-shadow:0 4px 16px rgba(0,0,0,.2)}';
  if (SVC === 'cnc') css += '#ds-fab{top:auto;bottom:84px;transform:none}#ds-fab .fm{bottom:calc(100% + 8px)}';   /* C/C 는 목록 오른쪽에 단추가 있어 아래쪽에 둠 */
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var box = document.createElement('div'); box.id = 'ds-fab';
  var menu = CFG.items ? '<div class="fm" role="menu">' + CFG.items.filter(function (it) { return !CFG.ok || CFG.ok(it[1]); }).map(function (it) { return '<button type="button" role="menuitem" data-v="' + it[1] + '">+ ' + it[0] + '</button>'; }).join('') + '</div>' : '';
  box.innerHTML = menu + '<button type="button" class="fb" aria-label="' + CFG.label + '" aria-expanded="false"><svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M10 3.5v13M3.5 10h13" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/></svg></button>';
  function fill() { var fm = box.querySelector('.fm'); if (!fm || !CFG.items) return; fm.innerHTML = CFG.items.filter(function (it) { return !CFG.ok || CFG.ok(it[1]); }).map(function (it) { return '<button type="button" role="menuitem" data-v="' + it[1] + '">+ ' + it[0] + '</button>'; }).join(''); }
  function mount() { if (document.body && !box.parentNode) document.body.appendChild(box); }
  function setOpen(o) { box.classList.toggle('open', !!o); box.querySelector('.fb').setAttribute('aria-expanded', o ? 'true' : 'false'); }
  box.addEventListener('click', function (e) {
    var it = e.target.closest('.fm button'); if (it) { setOpen(false); CFG.go(it.getAttribute('data-v')); return; }
    if (e.target.closest('.fb')) { if (CFG.items) { if (!box.classList.contains('open')) fill(); setOpen(!box.classList.contains('open')); } else CFG.go(); }
  });
  document.addEventListener('pointerdown', function (e) { if (box.classList.contains('open') && !box.contains(e.target)) setOpen(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setOpen(false); });

  function sync() { try { mount(); var ok = CFG.ready() && !document.querySelector('.modal.open,[role=dialog]:not([hidden]),#onb.on'); box.classList.toggle('on', !!ok); if (!ok) setOpen(false); } catch (e) {} }
  var t = 0; function queue() { if (!t) t = setTimeout(function () { t = 0; sync(); }, 150); }
  function start() { sync(); try { new MutationObserver(queue).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-selected', 'class', 'hidden'] }); } catch (e) {} setInterval(sync, 2000); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
