/* DATASMITH 「나의 색」 — 이름에 입히는 프로필 대표 색.
   · 옛 장인은 다루는 재료의 색으로 불렸습니다(blacksmith·whitesmith·goldsmith). 내 데이터의 장인은 나 자신이므로, 나를 나타낼 색을 고릅니다.
   · 저장: 계정 정보(user_metadata.name_color)에 색 이름(예: gold)만 적습니다. 이용자가 직접 골랐을 때만 저장합니다. 기록 데이터는 건드리지 않습니다.
   · 이 기기에는 마지막으로 고른 색 이름을 적어 두어(ds-me-color) 화면이 열릴 때 바로 입힙니다. */
(function () {
  'use strict';
  if (window.DS_ME) return;
  /* [키, 이름, 어두운 바탕용, 밝은 바탕용, 장인 이름, 이야기]
     · 영어 이름: blacksmith·whitesmith·goldsmith·silversmith·coppersmith 는 실제로 쓰이던 말이고, rosesmith·coralsmith·jadesmith·bamboosmith·glassmith·cobaltsmith 는 같은 방식으로 DATASMITH 가 지은 이름입니다(2026-11-12 대표 지시로 모든 색에 영어 이름).
     · 키는 저장되는 값이라 바꾸지 않습니다(ivory 는 「주석」으로 이름만 바뀜). */
  var PAL = [
    ['violet', '템퍼 바이올렛', '#C3B4F2', '#6E58B8', 'datasmith', '달군 쇠가 가장 알맞게 다듬어졌을 때 떠오르는 색입니다. 단단함과 유연함의 균형을 아는 사람.'],
    ['iron', '쇠', '#A9B4C2', '#3E4650', 'blacksmith', '검은 쇠를 두드려 모든 도구의 처음을 만든 대장장이의 색입니다. 기본을 단단히 다지는 사람.'],
    ['ivory', '주석', '#F4F3EF', '#1A1A1D', 'whitesmith', '흰 주석을 다루며 마무리와 광택을 맡은 장인의 색입니다. 끝까지 매만져 완성하는 사람.'],
    ['silver', '은', '#D5D8DD', '#6B7078', 'silversmith', '은을 얇게 펴고 새기는 은장의 색입니다. 조용하고 정밀하게 기록하는 사람.'],
    ['gold', '금', '#E8B04B', '#9A6B0C', 'goldsmith', '변하지 않는 금을 세공하는 장인의 색입니다. 가치를 알아보고 오래 지키는 사람.'],
    ['copper', '구리', '#E08A5B', '#A9562B', 'coppersmith', '구리를 두드려 날마다 쓰는 그릇을 만든 장인의 색입니다. 쓸모를 먼저 생각하는 사람.'],
    ['rose', '로즈골드', '#E9A0B5', '#B04E6C', 'rosesmith', '금에 구리를 섞어 얻는 장밋빛 합금의 색입니다. 서로 다른 것을 이어 관계를 빚는 사람.'],
    ['coral', '산호', '#F0A58F', '#B85A40', 'coralsmith', '바다에서 얻어 오래 갈고 다듬는 산호의 색입니다. 따뜻한 온기로 꾸준히 움직이는 사람.'],
    ['jade', '옥', '#8FD0B4', '#1F7A5C', 'jadesmith', '옥을 갈아 결을 살리는 옥장의 색입니다. 서두르지 않고 끈기로 다듬는 사람.'],
    ['lime', '대나무', '#C5D46B', '#5F6E1E', 'bamboosmith', '푸른 대를 쪼개어 엮는 죽세공 장인의 색입니다. 곧게 자라며 하루하루 성장을 쌓는 사람.'],
    ['sky', '유리', '#9CC0E6', '#2B4C7E', 'glassmith', '불어서 빚는 유리의 색입니다. 숨김없이 투명하게 기록하는 사람.'],
    ['cobalt', '코발트', '#8FA6F7', '#3450B8', 'cobaltsmith', '백자에 푸른 그림을 올리던 안료의 색입니다. 선명한 원칙으로 선을 긋는 사람.']];
  var KEY = 'ds-me-color', root = document.documentElement;
  function find(k) { for (var i = 0; i < PAL.length; i++) if (PAL[i][0] === k) return PAL[i]; return null; }
  function css() {
    if (document.getElementById('ds-me-css')) return;
    var st = document.createElement('style'); st.id = 'ds-me-css';
    st.textContent = 'html{--ds-me:var(--ds-me-d,#C3B4F2)}html[data-ds-theme=light]{--ds-me:var(--ds-me-l,#6E58B8)}'
      + '.ds-me-name{color:var(--ds-me);font-weight:inherit}'
      /* 다른 사람 이름의 색(커뮤니티 등): 그 사람의 색을 요소에 직접 싣고, 밝은 테마에서는 진한 쪽을 씁니다 */
      + '.ds-oc{color:var(--oc-d)}html[data-ds-themed="1"][data-ds-theme="light"] .ds-oc,html[data-theme="light"] .ds-oc{color:var(--oc-l)}'
      + 'html[data-ds-me] #ds-cbar a.cb-ic[href="/account.html"],html[data-ds-me] #os-acct{color:var(--ds-me)!important}'
      + '.ds-me-pick{display:flex;flex-wrap:wrap;gap:10px;margin:8px 0 4px}'
      + '.ds-me-pick button{appearance:none;-webkit-appearance:none;box-sizing:border-box;flex:none;width:30px!important;height:30px!important;min-width:30px!important;min-height:30px!important;max-width:30px;max-height:30px;padding:0!important;border-radius:50%!important;border:1px solid rgba(128,128,128,.45);background:var(--c);cursor:pointer;position:relative;transition:transform .18s cubic-bezier(.2,1.4,.4,1),box-shadow .18s}'
      + '.ds-me-pick button[aria-checked=true]{transform:scale(1.12);box-shadow:0 0 0 2px var(--ds-me-ring,#0E0E10),0 0 0 4px var(--c)}'
      + 'html[data-ds-theme=light] .ds-me-pick button[aria-checked=true]{--ds-me-ring:#fff}'
      + '.ds-me-pick button:focus-visible{outline:2px solid var(--c);outline-offset:3px}'
      + '.ds-me-say{font-size:12.5px;line-height:1.55;margin:10px 0 0;padding:10px 12px;border-radius:12px;border:1px solid rgba(128,128,128,.25);border-left:3px solid var(--c)}.ds-me-say b{display:block;color:var(--c);font-weight:800;font-size:13.5px;letter-spacing:-.01em;margin-bottom:2px}.ds-me-say span{opacity:.85}'
      + '@media (prefers-reduced-motion:reduce){.ds-me-pick button{transition:none}}';
    (document.head || root).appendChild(st);
  }
  function apply(k) {
    var p = find(k); css();
    if (!p) { root.removeAttribute('data-ds-me'); root.style.removeProperty('--ds-me-d'); root.style.removeProperty('--ds-me-l'); return; }
    root.setAttribute('data-ds-me', p[0]); root.style.setProperty('--ds-me-d', p[2]); root.style.setProperty('--ds-me-l', p[3]);
  }
  function cache(k) { try { if (find(k)) localStorage.setItem(KEY, k); else localStorage.removeItem(KEY); } catch (e) {} }
  function fromUser(u) { var k = u && u.user_metadata && u.user_metadata.name_color; k = find(k) ? k : ''; cache(k); apply(k); return k; }
  /* 색 고르기 단추 줄. onPick(키) 은 이용자가 눌렀을 때만 불립니다. */
  function picker(el, value, onPick) {
    if (!el) return; css(); el.__me = find(value) ? value : '';
    var light = root.getAttribute('data-ds-theme') === 'light';
    var row = document.createElement('div'); row.className = 'ds-me-pick'; row.setAttribute('role', 'radiogroup'); row.setAttribute('aria-label', '나의 색');
    var say = document.createElement('p'); say.className = 'ds-me-say';
    function paint() {
      var bs = row.children; for (var i = 0; i < bs.length; i++) bs[i].setAttribute('aria-checked', String(bs[i].getAttribute('data-k') === el.__me));
      var p = find(el.__me); say.style.setProperty('--c', p ? (light ? p[3] : p[2]) : 'currentColor'); say.innerHTML = p ? '<b>' + p[1] + (p[4] ? ' · ' + p[4] : '') + '</b><span>' + p[5] + '</span>' : '<span>색을 누르면 그 색에 담긴 장인의 이야기가 보입니다.</span>';
    }
    PAL.forEach(function (p) {
      var b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('data-k', p[0]); b.setAttribute('aria-label', p[1]); b.title = p[1];
      b.style.setProperty('--c', light ? p[3] : p[2]);
      b.addEventListener('click', function () { el.__me = p[0]; paint(); if (onPick) onPick(p[0]); });
      row.appendChild(b);
    });
    el.textContent = ''; el.appendChild(row); el.appendChild(say); paint();
  }
  /* 다른 사람 이름에 붙일 속성 문자열(색이 없거나 모르는 색이면 빈 문자열) */
  function nameAttr(k) { var p = find(k); if (!p) return ''; css(); return ' class="ds-oc" style="--oc-d:' + p[2] + ';--oc-l:' + p[3] + '"'; }
  window.DS_ME = { PALETTE: PAL, apply: apply, cache: cache, fromUser: fromUser, picker: picker, nameAttr: nameAttr, picked: function (el) { return (el && el.__me) || ''; } };
  try { apply(localStorage.getItem(KEY) || ''); } catch (e) { css(); }
})();
