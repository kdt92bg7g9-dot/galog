/**/
(function () {
  'use strict';
  if (window.DSCommunityConsent) return;
  var VER = '2026-11-10', on = false;   /**/
  function css() {
    if (document.getElementById('dscc-style')) return;
    var s = document.createElement('style'); s.id = 'dscc-style';
    s.textContent = '.dscc{display:flex;gap:10px;align-items:flex-start;margin:12px 0 0;font-size:13px;line-height:1.7;color:inherit;cursor:pointer;word-break:keep-all;text-align:left}'
      + '.dscc input{flex:none;width:20px;height:20px;margin:2px 0 0;accent-color:var(--gold,var(--accent,#8A5F10));cursor:pointer}'
      + '.dscc a{color:inherit;text-decoration:underline;text-underline-offset:3px}'
      + '.dscc:focus-within{outline:2px solid var(--gold,var(--accent,#8A5F10));outline-offset:3px;border-radius:6px}';
    (document.head || document.documentElement).appendChild(s);
  }
  function link(href, text) {
    var a = document.createElement('a'); a.href = href; a.target = '_blank'; a.rel = 'noopener'; a.textContent = text; return a;
  }
  function mount(el, onChange) {
    if (!el) return;
    css(); on = false;
    var label = document.createElement('label'); label.className = 'dscc';
    var box = document.createElement('input'); box.type = 'checkbox'; box.checked = on; box.setAttribute('aria-required', 'true');
    var tx = document.createElement('span');
    tx.appendChild(link('/policies/community.html', '커뮤니티 이용 정책'));
    tx.appendChild(document.createTextNode('과 '));
    tx.appendChild(link('/policies/privacy.html', 'Privacy policy'));
    tx.appendChild(document.createTextNode('에 동의합니다. 닉네임·소개·프로필 사진·내가 쓴 글과 댓글은 다른 회원에게 공개됩니다.'));
    label.appendChild(box); label.appendChild(tx);
    el.textContent = ''; el.appendChild(label);
    box.addEventListener('change', function () { on = box.checked; if (onChange) { try { onChange(on); } catch (e) {} } });
    if (onChange) { try { onChange(on); } catch (e) {} }
  }
  window.DSCommunityConsent = { VER: VER, mount: mount, checked: function () { return on; }, reset: function () { on = false; } };
})();
