/* DATASMITH 공통 시각화 — 글씨가 많은 목록을 도넛 그래프로 보여 줍니다.
   · 마우스를 올리거나(키보드는 포커스) 하면 상세를 말풍선으로, 누르면 서비스가 정한 상세 화면을 엽니다.
   · 새 데이터를 만들지 않습니다. 이미 있는 값을 그림으로 바꿔 보여 주기만 합니다.
   · 사용: DS_VIZ.donut([{k:'닭고기',label:'닭고기',v:45,tip:'민감도 45%'}], {act:'allergen-detail', center:['4종','반응'], aria:'알러지 민감도 분포'})
     → HTML 문자열. 조각·범례를 누르면 data-act=act, data-v=k 인 버튼처럼 동작(서비스의 기존 클릭 처리에 연결).
   · 되돌리기: 이 파일과 global-nav.js 의 로더 한 줄 삭제 */
(function () {
  'use strict';
  if (window.DS_VIZ) return;
  var PAL = [210, 28, 340, 160, 48, 270, 12, 190, 90, 310];
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function color(i) { return 'hsl(' + PAL[i % PAL.length] + ',58%,56%)'; }
  function css() {
    if (document.getElementById('ds-viz-css')) return;
    var s = document.createElement('style'); s.id = 'ds-viz-css';
    s.textContent =
      '.dsv{display:flex;flex-wrap:wrap;gap:14px 20px;align-items:center;justify-content:center}' +
      '.dsv-ring{position:relative;width:176px;height:176px;flex:none}' +
      '.dsv-ring svg{width:100%;height:100%;transform:rotate(-90deg);overflow:visible}' +
      '.dsv-ring .bg{fill:none;stroke:rgba(127,127,127,.18)}' +
      '.dsv-ring .seg{fill:none;cursor:pointer;transition:opacity .15s,stroke-width .15s;outline:none}' +
      '.dsv-ring:hover .seg,.dsv-ring:focus-within .seg{opacity:.4}' +
      '.dsv-ring .seg:hover,.dsv-ring .seg:focus-visible{opacity:1;stroke-width:19}' +
      '.dsv-c{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:none;text-align:center}' +
      '.dsv-c b{font-size:22px;font-weight:700;line-height:1.1;font-variant-numeric:tabular-nums}' +
      '.dsv-c span{font-size:11.5px;opacity:.7;margin-top:3px}' +
      '.dsv-lg{display:flex;flex-direction:column;gap:4px;min-width:150px;flex:1 1 150px;max-width:300px}' +
      '.dsv-lg button{display:flex;align-items:center;gap:8px;width:100%;min-height:36px;padding:0 10px;border:1px solid rgba(127,127,127,.28);border-radius:9px;background:none;color:inherit;font:inherit;font-size:13px;text-align:left;cursor:pointer}' +
      '.dsv-lg button:hover,.dsv-lg button:focus-visible{border-color:currentColor;outline:none}' +
      '.dsv-lg i{width:10px;height:10px;border-radius:50%;flex:none}' +
      '.dsv-lg em{font-style:normal;margin-left:auto;font-weight:700;font-variant-numeric:tabular-nums}' +
      '#ds-viz-tip{position:fixed;z-index:2147483000;max-width:240px;padding:8px 11px;border-radius:9px;background:#14161a;color:#f4f4f1;font-size:12.5px;line-height:1.55;pointer-events:none;box-shadow:0 6px 20px rgba(0,0,0,.35);opacity:0;transition:opacity .1s}' +
      '#ds-viz-tip.on{opacity:1}#ds-viz-tip b{display:block;font-size:13px}';
    document.head.appendChild(s);
  }
  /* items: [{k,label,v,tip?}] — 값이 큰 순으로 최대 max개(나머지는 「기타」로 묶음, 기타는 눌러도 상세가 없습니다) */
  function donut(items, o) {
    o = o || {}; css();
    var list = (items || []).filter(function (x) { return +x.v > 0; }).sort(function (a, b) { return b.v - a.v; });
    var max = o.max || 8;
    if (list.length > max) {
      var rest = list.slice(max - 1), sum = rest.reduce(function (a, x) { return a + x.v; }, 0);
      list = list.slice(0, max - 1).concat([{ k: '', label: '기타 ' + rest.length + '개', v: sum, tip: rest.map(function (x) { return x.label; }).join(', '), other: true }]);
    }
    var tot = list.reduce(function (a, x) { return a + x.v; }, 0);
    if (!tot) return '';
    var R = 40, C = 2 * Math.PI * R, acc = 0, segs = '', lg = '';
    list.forEach(function (x, i) {
      var share = x.v / tot, len = share * C, col = color(i);
      var pct = share * 100, pt = (pct >= 10 ? Math.round(pct) : Math.round(pct * 10) / 10) + '%';
      var tip = '<b>' + esc(x.label) + '</b>' + esc((x.tip ? x.tip + ' · ' : '') + '전체의 ' + pt) + (x.other || !o.act ? '' : '<br>눌러서 자세히 보기');
      var attrs = ' data-viz-tip="' + esc(tip) + '"' + (!x.other && o.act ? ' data-act="' + esc(o.act) + '" data-v="' + esc(x.k) + '" role="button" tabindex="0"' : '');
      segs += '<circle class="seg" cx="50" cy="50" r="' + R + '" stroke="' + col + '" stroke-width="16" stroke-dasharray="' + Math.max(0, len - (list.length > 1 ? 0.8 : 0)).toFixed(2) + ' ' + (C - len + (list.length > 1 ? 0.8 : 0)).toFixed(2) + '" stroke-dashoffset="' + (-acc).toFixed(2) + '"' + attrs + ' aria-label="' + esc(x.label + ' ' + pt) + '"/>';
      acc += len;
      lg += '<button type="button"' + (x.other || !o.act ? ' tabindex="-1"' : '') + attrs.replace(' role="button" tabindex="0"', '').replace(' data-viz-tip', ' data-viz-tip') + '><i style="background:' + col + '"></i>' + esc(x.label) + '<em>' + (x.other ? '' : o.unit === '%' ? Math.round(x.v) + '%' : esc(x.show || x.v)) + '</em></button>';
    });
    var c = o.center ? '<div class="dsv-c"><b>' + esc(o.center[0]) + '</b><span>' + esc(o.center[1] || '') + '</span></div>' : '';
    return '<div class="dsv"><div class="dsv-ring"><svg viewBox="0 0 100 100" role="group" aria-label="' + esc(o.aria || '비율 그래프') + '"><circle class="bg" cx="50" cy="50" r="' + R + '" stroke-width="16"/>' + segs + '</svg>' + c + '</div><div class="dsv-lg">' + lg + '</div></div>';
  }
  var tip = null;
  function tipEl() { if (!tip) { tip = document.createElement('div'); tip.id = 'ds-viz-tip'; tip.setAttribute('role', 'tooltip'); document.body.appendChild(tip); } return tip; }
  function show(el, x, y) {
    var t = tipEl(); t.innerHTML = el.getAttribute('data-viz-tip'); t.classList.add('on');
    var w = t.offsetWidth, h = t.offsetHeight, vw = innerWidth, vh = innerHeight;
    var L = Math.min(Math.max(8, x + 14), vw - w - 8), T = y + 18 + h > vh ? y - h - 12 : y + 18;
    t.style.left = L + 'px'; t.style.top = Math.max(8, T) + 'px';
  }
  function hide() { if (tip) tip.classList.remove('on'); }
  document.addEventListener('mouseover', function (e) { var el = e.target.closest && e.target.closest('[data-viz-tip]'); if (el) show(el, e.clientX, e.clientY); });
  document.addEventListener('mousemove', function (e) { var el = e.target.closest && e.target.closest('[data-viz-tip]'); if (el) show(el, e.clientX, e.clientY); else hide(); });
  document.addEventListener('mouseout', function (e) { if (e.target.closest && e.target.closest('[data-viz-tip]')) hide(); });
  document.addEventListener('focusin', function (e) { var el = e.target.closest && e.target.closest('[data-viz-tip]'); if (el) { var r = el.getBoundingClientRect(); show(el, r.left + r.width / 2, r.top + r.height / 2); } });
  document.addEventListener('focusout', hide);
  document.addEventListener('scroll', hide, true);
  document.addEventListener('keydown', function (e) {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.dsv-ring .seg[role=button]')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
    if (e.key === 'Escape') hide();
  });
  window.DS_VIZ = { donut: donut, color: color };
})();
