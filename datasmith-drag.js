/* 꾹 눌러 끌어 옮기기 — 공통(2026-11-23 대표 「CV 편집 화면 항목 순서를 ↑↓ 대신 꾹 눌러 끌어 옮기기」).
   쓰는 법: 목록에 data-drag-list="이름[:덧붙임]", 줄마다 data-drag-item data-drag-id="번호", 줄 왼쪽에 DS_DRAG.handle(이름표).
   DS_DRAG.on('이름', function (list, fromIdx, toIdx, id) { return Promise<boolean> })  — true 면 저장됨, false 면 원래 자리로 되돌림.
   · 휴대폰: 줄을 0.4초 꾹 → 떠오름 + 진동 → 끌어 놓기. 그 전에 손가락이 움직이면(스크롤) 끌지 않음.
   · 컴퓨터: 손잡이(⠿)를 마우스로 누른 채 끌기(줄 다른 곳은 조금 움직이면 끌림, 단추 · 입력 칸에서는 시작하지 않음).
   · 끄는 동안 들어갈 자리를 빈칸으로 보여 주고, 화면 위 · 아래 끝에 닿으면 저절로 스크롤.
   · 키보드: 손잡이에 초점을 두고 위 · 아래 방향키 — 한 칸씩 옮기고 「n번째로 옮겼습니다」를 화면 읽기 프로그램에 알림. */
(function () {
  if (window.DS_DRAG) return;
  var H = {}, D = null, T = null, sx = 0, sy = 0, eat = false, raf = 0, lastY = 0, pend = null;
  var css = document.createElement('style');
  css.textContent = '[data-drag-item]{-webkit-touch-callout:none}'
    + '.dsd-h{flex:none;display:inline-grid;place-items:center;width:28px;min-height:36px;margin:0 2px 0 -4px;border:0;background:none;color:inherit;opacity:.45;cursor:grab;touch-action:none;border-radius:8px;font:inherit}'
    + '.dsd-h:hover,.dsd-h:focus-visible{opacity:.9}.dsd-h:focus-visible{outline:2px solid currentColor;outline-offset:1px}'
    + '.dsd-h svg{display:block}'
    + '.dsd-lift{position:fixed!important;z-index:9500;margin:0!important;pointer-events:none;box-shadow:0 12px 30px color-mix(in srgb,currentColor 22%,transparent);transform:scale(1.02);transition:transform .12s,box-shadow .12s;opacity:.97;background:var(--u-surf,var(--paper,inherit))}'
    + '.dsd-ph{border:2px dashed color-mix(in srgb,currentColor 35%,transparent);border-radius:12px;background:color-mix(in srgb,currentColor 5%,transparent);box-sizing:border-box}'
    + 'body.dsd-on,body.dsd-on *{-webkit-user-select:none!important;user-select:none!important;cursor:grabbing!important}'
    + '.dsd-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}'
    + '@media (prefers-reduced-motion:reduce){.dsd-lift{transition:none;transform:none}}';
  (document.head || document.documentElement).appendChild(css);
  var live = null;
  function say(t) { if (!live) { live = document.createElement('div'); live.className = 'dsd-sr'; live.setAttribute('aria-live', 'assertive'); document.body.appendChild(live); } live.textContent = ''; setTimeout(function () { live.textContent = t; }, 30); }
  function items(list) { return [].slice.call(list.children).filter(function (e) { return e.hasAttribute && e.hasAttribute('data-drag-item'); }); }
  function nameOf(list) { return String(list.getAttribute('data-drag-list') || '').split(':')[0]; }
  function handle(label) { return '<button type="button" class="dsd-h" data-drag-handle aria-label="' + (label ? label + ' — ' : '') + '순서 바꾸기 손잡이, 위 · 아래 방향키로 옮깁니다"><svg width="14" height="18" viewBox="0 0 14 18" fill="currentColor" aria-hidden="true"><circle cx="4" cy="3" r="1.6"/><circle cx="10" cy="3" r="1.6"/><circle cx="4" cy="9" r="1.6"/><circle cx="10" cy="9" r="1.6"/><circle cx="4" cy="15" r="1.6"/><circle cx="10" cy="15" r="1.6"/></svg></button>'; }
  function focusId(list, id) { setTimeout(function () { var L = document.querySelector('[data-drag-list="' + list + '"]'); var it = L && [].filter.call(L.querySelectorAll('[data-drag-item]'), function (e) { return e.getAttribute('data-drag-id') === id; })[0]; var h = it && it.querySelector('[data-drag-handle]'); if (h) try { h.focus(); } catch (e) {} }, 80); }
  function commit(list, from, to, id, revert) {
    var fn = H[nameOf(list)], key = list.getAttribute('data-drag-list');
    if (!fn || from === to) { if (revert) revert(); return; }
    var r; try { r = fn(list, from, to, id); } catch (e) { r = false; }
    Promise.resolve(r).then(function (ok) {
      if (ok === false) { if (revert) revert(); return; }
      say('{n}번째로 옮겼습니다'.replace('{n}', to + 1));
    }, function () { if (revert) revert(); });
    return key;
  }
  function start(it, list, x, y) {
    var r = it.getBoundingClientRect(), ph = document.createElement('div');
    ph.className = 'dsd-ph'; ph.style.height = r.height + 'px'; ph.setAttribute('aria-hidden', 'true');
    var from = items(list).indexOf(it), next = it.nextSibling;
    D = { it: it, list: list, ph: ph, from: from, next: next, dy: y - r.top, left: r.left, w: r.width, id: it.getAttribute('data-drag-id') || '' };
    list.insertBefore(ph, it);
    it.classList.add('dsd-lift'); it.style.width = r.width + 'px'; it.style.left = r.left + 'px'; it.style.top = r.top + 'px';
    document.body.classList.add('dsd-on'); eat = true;
    try { navigator.vibrate && navigator.vibrate(15); } catch (e) {}
    lastY = y; loop();
  }
  function place(y) {
    if (!D) return;
    D.it.style.top = (y - D.dy) + 'px';
    var L = items(D.list).filter(function (e) { return e !== D.it; }), before = null;
    for (var i = 0; i < L.length; i++) { var b = L[i].getBoundingClientRect(); if (y < b.top + b.height / 2) { before = L[i]; break; } }
    if (before) { if (D.ph.nextSibling !== before) D.list.insertBefore(D.ph, before); }
    else { var last = L[L.length - 1]; var after = last ? last.nextSibling : null; if (last && D.ph !== after) D.list.insertBefore(D.ph, after); }
  }
  function loop() {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(function step() {
      if (!D) return;
      var vh = window.innerHeight, edge = 70, v = 0;
      if (lastY < edge) v = -Math.ceil((edge - lastY) / 6); else if (lastY > vh - edge) v = Math.ceil((lastY - (vh - edge)) / 6);
      if (v) { window.scrollBy(0, v); place(lastY); }
      raf = requestAnimationFrame(step);
    });
  }
  function end(ok) {
    clearTimeout(T); T = null; pend = null; cancelAnimationFrame(raf);
    if (!D) return; var d = D; D = null;
    document.body.classList.remove('dsd-on');
    d.it.classList.remove('dsd-lift'); d.it.style.width = d.it.style.left = d.it.style.top = '';
    if (!ok) { d.list.insertBefore(d.it, d.ph); d.ph.remove(); return; }
    d.list.insertBefore(d.it, d.ph); d.ph.remove();
    var to = items(d.list).indexOf(d.it);
    commit(d.list, d.from, to, d.id, function () { d.list.insertBefore(d.it, d.next && d.next.parentNode === d.list ? d.next : null); var n = items(d.list); if (n.indexOf(d.it) !== d.from) { var ref = n.filter(function (e) { return e !== d.it; })[d.from] || null; d.list.insertBefore(d.it, ref); } });
  }
  document.addEventListener('pointerdown', function (e) {
    if (e.button > 0 || D) return;
    var it = e.target.closest && e.target.closest('[data-drag-item]'), list = it && it.parentNode;
    if (!it || !list || !list.hasAttribute || !list.hasAttribute('data-drag-list') || items(list).length < 2) return;
    var onHandle = !!e.target.closest('[data-drag-handle]');
    if (!onHandle && e.target.closest('button,a,input,select,textarea,label,[contenteditable]')) return;
    sx = e.clientX; sy = e.clientY; clearTimeout(T);
    if (e.pointerType === 'mouse') { pend = { it: it, list: list }; if (onHandle) e.preventDefault(); return; }
    T = setTimeout(function () { T = null; start(it, list, sx, sy); }, 400);
  }, true);
  document.addEventListener('pointermove', function (e) {
    if (pend && !D && (Math.abs(e.clientX - sx) > 4 || Math.abs(e.clientY - sy) > 4)) { var p = pend; pend = null; start(p.it, p.list, sx, sy); }
    if (T && !D && (Math.abs(e.clientX - sx) > 8 || Math.abs(e.clientY - sy) > 8)) { clearTimeout(T); T = null; return; }
    if (!D) return; lastY = e.clientY; place(e.clientY);
  }, true);
  document.addEventListener('touchmove', function (e) { if (D) e.preventDefault(); }, { passive: false });
  document.addEventListener('pointerup', function () { pend = null; if (T && !D) { clearTimeout(T); T = null; } if (D) { end(true); setTimeout(function () { eat = false; }, 80); } }, true);
  document.addEventListener('pointercancel', function () { pend = null; end(false); }, true);
  document.addEventListener('keydown', function (e) { if (D && e.key === 'Escape') end(false); }, true);
  document.addEventListener('contextmenu', function (e) { if (e.target.closest && e.target.closest('[data-drag-list] [data-drag-item]')) e.preventDefault(); });
  document.addEventListener('click', function (e) { if (eat && e.target.closest && e.target.closest('[data-drag-list]')) { e.preventDefault(); e.stopPropagation(); eat = false; } }, true);
  /* 키보드: 손잡이에 초점 + 위 · 아래 방향키 */
  document.addEventListener('keydown', function (e) {
    var h = e.target.closest && e.target.closest('[data-drag-handle]'); if (!h || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
    var it = h.closest('[data-drag-item]'), list = it && it.parentNode; if (!list || !list.hasAttribute('data-drag-list')) return;
    e.preventDefault();
    var L = items(list), from = L.indexOf(it), to = from + (e.key === 'ArrowUp' ? -1 : 1);
    if (to < 0 || to >= L.length) { say(e.key === 'ArrowUp' ? '맨 위입니다' : '맨 아래입니다'); return; }
    var next = it.nextSibling, key = list.getAttribute('data-drag-list'), id = it.getAttribute('data-drag-id') || '';
    if (to < from) list.insertBefore(it, L[to]); else list.insertBefore(it, L[to].nextSibling);
    try { h.focus(); } catch (x) {}
    commit(list, from, to, id, function () { list.insertBefore(it, next && next.parentNode === list ? next : null); });
    focusId(key, id);
  });
  window.DS_DRAG = { on: function (name, fn) { H[name] = fn; }, handle: handle, say: say };
})();
