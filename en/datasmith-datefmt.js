/**/
(function () {
  'use strict';
  if (window.__dsDateFmt || /^\/asset(\/|$)/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, ''))) return;
  window.__dsDateFmt = 1;
  var SEL = 'input[type="date"],input[type="datetime-local"]';
  function p2(n) { return String(n).padStart(2, '0'); }
  function txt(inp) {
    var v = inp.value || '';
    var m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(v);
    if (!m) return '';
    var s = m[1] + '.' + Number(m[2]) + '.' + Number(m[3]);
    if (m[4] != null) { var h = Number(m[4]); s += ' ' + (h < 12 ? '오전 ' : '오후 ') + (h % 12 === 0 ? 12 : h % 12) + ':' + m[5]; }
    return s;
  }
  function css() {
    if (document.getElementById('ds-dt-css')) return;
    var st = document.createElement('style'); st.id = 'ds-dt-css';
    st.textContent = '.ds-dt{position:relative;display:block;min-width:0}.ds-dt.ds-dt-inl{display:inline-block}'
      + '.ds-dt>input.ds-dt-in{color:transparent!important;-webkit-text-fill-color:transparent!important}'
      + '.ds-dt>input.ds-dt-in::-webkit-datetime-edit{color:transparent}'
      + '.ds-dt-t{position:absolute;top:0;bottom:0;display:flex;align-items:center;pointer-events:none;white-space:nowrap;overflow:hidden;font-variant-numeric:tabular-nums}'
      + '.ds-dt-t.empty{opacity:.55}';
    (document.head || document.documentElement).appendChild(st);
  }
  function paint(inp) {
    var w = inp.parentNode; if (!w || !w.classList || !w.classList.contains('ds-dt')) return;
    var t = w.querySelector(':scope > .ds-dt-t'); if (!t) return;
    var s = txt(inp);
    t.textContent = s || (inp.type === 'date' ? '날짜 선택' : '날짜·시각 선택');
    t.classList.toggle('empty', !s);
    t.style.opacity = inp.disabled ? '.5' : '';
  }
  function style(inp, t) {
    inp.classList.remove('ds-dt-in');
    var cs = getComputedStyle(inp);
    t.style.color = cs.color; t.style.font = cs.font; t.style.letterSpacing = cs.letterSpacing;
    t.style.left = (parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth) || 12) + 'px';
    t.style.right = (parseFloat(cs.paddingRight) + 24) + 'px';
    t.style.justifyContent = cs.textAlign === 'center' ? 'center' : 'flex-start';
    inp.classList.add('ds-dt-in');
  }
  function wrap(inp) {
    if (inp.__dsdt || inp.hasAttribute('data-no-dsdt') || inp.closest('.date-field')) return;
    var par = inp.parentNode; if (!par) return;
    if (par.classList && par.classList.contains('ds-dt')) { inp.__dsdt = 1; paint(inp); return; }
    inp.__dsdt = 1;
    var cs = getComputedStyle(inp), block = cs.display === 'block' || cs.width === getComputedStyle(par).width || /100%/.test(inp.style.width);
    var w = document.createElement('span'); w.className = 'ds-dt' + (block ? '' : ' ds-dt-inl');
    if (!block) w.style.width = inp.offsetWidth ? inp.offsetWidth + 'px' : '';
    if (cs.flexGrow && cs.flexGrow !== '0') { w.style.flex = cs.flex; }
    if (cs.marginTop !== '0px') { w.style.marginTop = cs.marginTop; inp.style.marginTop = '0'; }
    var t = document.createElement('span'); t.className = 'ds-dt-t'; t.setAttribute('aria-hidden', 'true');
    par.insertBefore(w, inp); w.appendChild(inp); w.appendChild(t);
    if (block) inp.style.width = '100%';
    style(inp, t); paint(inp);
  }
  function scan(root) { try { (root || document).querySelectorAll(SEL).forEach(wrap); } catch (e) {} }
  document.addEventListener('input', function (e) { if (e.target && e.target.__dsdt) paint(e.target); }, true);
  document.addEventListener('change', function (e) { if (e.target && e.target.__dsdt) paint(e.target); }, true);
  /**/
  setInterval(function () { document.querySelectorAll('.ds-dt > input.ds-dt-in').forEach(paint); }, 800);
  /**/
  try { new MutationObserver(function () { document.querySelectorAll('.ds-dt > input.ds-dt-in').forEach(function (i) { var t = i.parentNode.querySelector(':scope > .ds-dt-t'); if (t) style(i, t); }); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ['data-ds-theme', 'class'] }); } catch (e) {}
  function start() {
    css(); scan();
    try { new MutationObserver(function (ms) { for (var i = 0; i < ms.length; i++) if (ms[i].addedNodes.length) { scan(); break; } }).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
