/* DATASMITH 커뮤니티 동의 블록 — 커뮤니티 허브(/community/)와 Workout·Pet 의 닉네임 화면이 같은 블록을 씁니다.
   · 필수 체크 1개. 동의 전에는 호출한 화면이 저장 버튼을 막습니다(checked() 로 확인).
   · 사용: DSCommunityConsent.mount(요소, function (checked) { ... }) → 체크를 해제한 채로 그리고, 그린 직후 한 번 호출합니다.
   · VER 는 서버에 동의 버전으로 저장합니다(community_profile_save 의 p_consent_ver).
   · 이 기기에서 그리기만 하고 외부로 보내는 것은 없습니다. 동의 기록은 서버 호출을 하는 화면이 남깁니다. */
(function () {
  'use strict';
  if (window.DSCommunityConsent) return;
  var VER = '2026-11-10', on = false;   /* on: 지금 그려진 체크 상태. 그릴 때마다 해제에서 시작해요(예전에 체크한 것이 남아 자동 동의되지 않도록) */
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
    tx.appendChild(link('/policies/privacy.html', '개인정보 처리방침'));
    tx.appendChild(document.createTextNode('에 동의합니다. 닉네임·소개·프로필 사진·내가 쓴 글과 댓글은 다른 회원에게 공개됩니다.'));
    label.appendChild(box); label.appendChild(tx);
    el.textContent = ''; el.appendChild(label);
    box.addEventListener('change', function () { on = box.checked; if (onChange) { try { onChange(on); } catch (e) {} } });
    if (onChange) { try { onChange(on); } catch (e) {} }
  }
  window.DSCommunityConsent = { VER: VER, mount: mount, checked: function () { return on; }, reset: function () { on = false; } };
})();
