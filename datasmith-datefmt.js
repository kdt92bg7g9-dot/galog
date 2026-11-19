/* 가록 날짜 칸 글자 맞추기 (v3.16.9, 2026-11-13 대표 지시)
   · 브라우저가 그리는 날짜 칸은 기기 설정대로 「2026. 11. 13.」처럼 보입니다. 서비스 전체를 「2026.11.13」 한 가지로 맞추려고,
     칸 위에 같은 글자 모양의 글을 겹쳐 보이게 합니다. 칸을 누르면 원래처럼 달력이 열리고, 저장되는 값(2026-11-13)은 그대로입니다.
   · 날짜+시각 칸은 「2026.11.13 오후 4:25」로 보입니다.
   · 가계부(Asset)는 자체 날짜 칸을 쓰므로 건드리지 않습니다. 화면이 다시 그려져도 자동으로 다시 맞춥니다. */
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
      + '.ds-dt-t{position:absolute;top:0;bottom:0;display:flex;align-items:center;pointer-events:none;white-space:nowrap;overflow:hidden;font-variant-numeric:tabular-nums;padding:0;margin:0}'
      + '.ds-dt-t.ds-dt-ph{opacity:.55}';
    (document.head || document.documentElement).appendChild(st);
  }
  function paint(inp) {
    var w = inp.parentNode; if (!w || !w.classList || !w.classList.contains('ds-dt')) return;
    var t = w.querySelector(':scope > .ds-dt-t'); if (!t) return;
    var s = txt(inp);
    t.textContent = s || (inp.type === 'date' ? '날짜 선택' : '날짜·시각 선택');
    t.classList.toggle('ds-dt-ph', !s);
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
  /* 코드로 값이 바뀐 경우(지난 기록 불러오기 등)도 따라가도록 가볍게 다시 그립니다 */
  setInterval(function () { document.querySelectorAll('.ds-dt > input.ds-dt-in').forEach(paint); }, 800);
  /* 밝은·어두운 화면을 바꾸면 글자색을 다시 맞춥니다 */
  try { new MutationObserver(function () { document.querySelectorAll('.ds-dt > input.ds-dt-in').forEach(function (i) { var t = i.parentNode.querySelector(':scope > .ds-dt-t'); if (t) style(i, t); }); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ['data-ds-theme', 'class'] }); } catch (e) {}
  function start() {
    css(); scan();
    try { new MutationObserver(function (ms) { for (var i = 0; i < ms.length; i++) if (ms[i].addedNodes.length) { scan(); break; } }).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
