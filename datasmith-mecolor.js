/* DATASMITH 「나의 색」 — 이름에 입히는 프로필 대표 색.
   · 옛 장인은 다루는 재료의 색으로 불렸습니다(blacksmith·whitesmith·goldsmith). 내 데이터의 장인은 나 자신이므로, 나를 나타낼 색을 고릅니다.
   · 저장: 계정 정보(user_metadata.name_color)에 색 이름(예: gold)만 적습니다. 이용자가 직접 골랐을 때만 저장합니다. 기록 데이터는 건드리지 않습니다.
   · 이 기기에는 마지막으로 고른 색 이름을 적어 두어(ds-me-color) 화면이 열릴 때 바로 입힙니다. */
(function () {
  'use strict';
  if (window.DS_ME) return;
  /* [키, 이름, 어두운 바탕용, 밝은 바탕용] */
  var PAL = [['violet', '바이올렛', '#C3B4F2', '#6E58B8'], ['silver', '은', '#D5D8DD', '#6B7078'], ['gold', '금', '#E8B04B', '#9A6B0C'], ['copper', '구리', '#E08A5B', '#A9562B'],
    ['coral', '산호', '#F0A58F', '#B85A40'], ['rose', '장미', '#E9A0B5', '#B04E6C'], ['jade', '옥', '#8FD0B4', '#1F7A5C'], ['lime', '라임', '#C5D46B', '#5F6E1E'],
    ['sky', '하늘', '#9CC0E6', '#2B4C7E'], ['cobalt', '코발트', '#8FA6F7', '#3450B8'], ['ivory', '상아', '#F4F3EF', '#1A1A1D']];
  var KEY = 'ds-me-color', root = document.documentElement;
  function find(k) { for (var i = 0; i < PAL.length; i++) if (PAL[i][0] === k) return PAL[i]; return null; }
  function css() {
    if (document.getElementById('ds-me-css')) return;
    var st = document.createElement('style'); st.id = 'ds-me-css';
    st.textContent = 'html{--ds-me:var(--ds-me-d,#C3B4F2)}html[data-ds-theme=light]{--ds-me:var(--ds-me-l,#6E58B8)}'
      + '.ds-me-name{color:var(--ds-me);font-weight:inherit}'
      + 'html[data-ds-me] #ds-cbar a.cb-ic[href="/account.html"],html[data-ds-me] #os-acct{color:var(--ds-me)!important}'
      + '.ds-me-pick{display:flex;flex-wrap:wrap;gap:10px;margin:8px 0 4px}'
      + '.ds-me-pick button{appearance:none;-webkit-appearance:none;box-sizing:border-box;flex:none;width:30px!important;height:30px!important;min-width:30px!important;min-height:30px!important;max-width:30px;max-height:30px;padding:0!important;border-radius:50%!important;border:1px solid rgba(128,128,128,.45);background:var(--c);cursor:pointer;position:relative;transition:transform .18s cubic-bezier(.2,1.4,.4,1),box-shadow .18s}'
      + '.ds-me-pick button[aria-checked=true]{transform:scale(1.12);box-shadow:0 0 0 2px var(--ds-me-ring,#0E0E10),0 0 0 4px var(--c)}'
      + 'html[data-ds-theme=light] .ds-me-pick button[aria-checked=true]{--ds-me-ring:#fff}'
      + '.ds-me-pick button:focus-visible{outline:2px solid var(--c);outline-offset:3px}'
      + '.ds-me-say{font-size:12.5px;line-height:1.5;margin:6px 0 0;opacity:.85}.ds-me-say b{color:var(--c);font-weight:800}'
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
      var p = find(el.__me); say.hidden = !p; if (p) { say.style.setProperty('--c', light ? p[3] : p[2]); say.innerHTML = '<b>' + p[1] + '</b> 색을 골랐습니다.'; }
    }
    PAL.forEach(function (p) {
      var b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('data-k', p[0]); b.setAttribute('aria-label', p[1]); b.title = p[1];
      b.style.setProperty('--c', light ? p[3] : p[2]);
      b.addEventListener('click', function () { el.__me = p[0]; paint(); if (onPick) onPick(p[0]); });
      row.appendChild(b);
    });
    el.textContent = ''; el.appendChild(row); el.appendChild(say); paint();
  }
  window.DS_ME = { PALETTE: PAL, apply: apply, cache: cache, fromUser: fromUser, picker: picker, picked: function (el) { return (el && el.__me) || ''; } };
  try { apply(localStorage.getItem(KEY) || ''); } catch (e) { css(); }
})();
