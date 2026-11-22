/* 맨 위 고르기 줄 — 장부(공간 형태 .spmode) · 돌봄(아이 .sf-petbar) 공통(2026-11-23 대표 「장부 · 돌봄 공통 기능 묶기」).
   단추 모양(점 + 이름, 고른 것 표시, 맨 끝 ＋)은 여기 한 곳에서 만들고, 색 · 크기는 서비스마다 지금 CSS(class 이름)를 그대로 씁니다.
   DS_PICKBAR.html({ items: [{ label, on, attrs, color, extra }], itemCls, role, wrap, add: { attrs, aria, cls, style } })
   DS_PICKBAR.place(id, cls, aria, html) — 탭 줄(#ds-tabs) 바로 위에 줄을 두고 내용만 바꿈(같으면 그대로) */
(function () {
  if (window.DS_PICKBAR) return;
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function html(o) {
    var tab = o.role === 'tab';
    return (o.items || []).map(function (it) {
      var cls = [o.itemCls || '', it.on ? 'on' : ''].filter(Boolean).join(' ');
      return '<button type="button"' + (tab ? ' role="tab" aria-selected="' + !!it.on + '"' : ' aria-pressed="' + !!it.on + '"') + ' ' + (it.attrs || '') + (cls ? ' class="' + cls + '"' : '') + (it.color ? ' style="--sp:' + it.color + '"' : '') + '><i aria-hidden="true"></i>' + (o.wrap ? '<span>' + esc(it.label) + '</span>' : esc(it.label)) + (it.extra || '') + '</button>';
    }).join('') + (o.add ? '<button type="button"' + (o.add.cls ? ' class="' + esc(o.add.cls) + '"' : '') + ' ' + (o.add.attrs || '') + ' aria-label="' + esc(o.add.aria || '추가') + '"' + (o.add.style ? ' style="' + esc(o.add.style) + '"' : '') + '>＋</button>' : '');
  }
  var last = {};
  function place(id, cls, aria, h) {
    var tabs = document.getElementById('ds-tabs'), bar = document.getElementById(id);
    if (!tabs || !h) { if (bar) bar.hidden = true; return null; }
    if (!bar) { bar = document.createElement('div'); bar.id = id; bar.className = cls; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', aria); }
    if (bar.nextSibling !== tabs) tabs.parentNode.insertBefore(bar, tabs);
    bar.hidden = false; if (last[id] !== h) { bar.innerHTML = h; last[id] = h; }
    return bar;
  }
  window.DS_PICKBAR = { html: html, place: place, esc: esc };
})();
