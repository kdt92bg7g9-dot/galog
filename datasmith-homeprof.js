/* 우리 가족 구성 → 「오늘」(홈) 구성(2026-11-27 대표 「처음 1회 신혼부부 · 아이 엄마 아빠 · 할머니 할아버지 · 반려동물 보호자를 물어 홈 구성을 다르게 · 나중에 바꿀 수 있게 · 강강약약」)
   · 처음 「오늘」에 들어오면 한 번 묻습니다(새 회원 · 지금 회원 모두, 이 기기에 한 번). 여러 개를 고를 수 있고, 「나중에」를 누르면 지금 구성 그대로 둡니다.
   · 고른 것으로 ① 맨 위 서비스 네 칸은 늘 그대로(2026-11-27 대표) ② 아래 카드의 순서 · 숨김(홈 편집 — datasmith-dashedit.js 의 ds.dashedit.home)을 계산해 둡니다.
   · 언제든 「오늘」 맨 아래 「우리 가족 구성」에서 다시 고르고, 「홈 편집」으로 카드를 직접 켜고 끄고 옮길 수 있습니다. 기록은 바꾸지 않습니다. 설정은 이 기기에만(ds.home.prof). */
(function () {
  if (window.DS_HOMEPROF) return;
  var PK = 'ds.home.prof', EK = 'ds.dashedit.home';
  var ROLES = [
    ['couple', '가계부를 함께 꾸리는 부부', '부부 · 가계 · 일정', '#A8432F', 'card'],
    ['kid', '아이를 키우는 엄마 · 아빠', '예비 부모 포함 · 수유 · 성장', '#8C4A5E', 'baby'],
    ['pet', '반려동물 보호자', '강아지 · 고양이 · 건강 · 산책', '#3C5A73', 'paw'],
    ['parent', '부모님을 돌보는 자녀', '복약 · 혈압 · 병원 일정', '#5E7A4C', 'heart'],
    ['grand', '손주를 둔 할머니 · 할아버지', '가족 소식 · 큰 글씨', '#8A6416', 'home']].filter(function (r) { return !(r[0] === 'parent' && window.DS_SENIOR_OFF !== false); });
  var SVC = { couple: 'ledger', kid: 'baby', grand: 'baby', pet: 'pet', parent: 'senior' };
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } }
  function get() { try { var o = JSON.parse(ls(PK) || 'null'); return o && Array.isArray(o.roles) ? o : null; } catch (e) { return null; } }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function icon(n) { return window.GR && GR.icon ? GR.icon(n, 20) : ''; }
  /* 강조할 서비스(없으면 null — 모두 같은 크기) */
  function focus() { var p = get(); if (!p || p.skip || !p.roles.length) return null; var f = {}; p.roles.forEach(function (r) { if (SVC[r]) f[SVC[r]] = 1; }); var k = Object.keys(f); return k.length && k.length < 4 ? f : null; }
  /* 카드 순서 · 숨김 계산 — 카드 이름은 「오늘」이 붙인 data-fold-label 과 같음(ledger/parts/05-split.js vGlance) */
  function layout(roles) {
    var R = {}; roles.forEach(function (r) { R[r] = 1; });
    var care = R.kid || R.pet || R.parent || R.grand, health = R.kid || R.parent || R.grand, money = R.couple;
    var hi = [], lo = [], hide = [];
    var put = function (k, show, strong) { (!show ? hide : strong ? hi : lo).push(k); };
    if (R.grand) { put('우리 가족', 1, 1); put('건강 수첩', 1, 1); }
    put('돌봄 대상', care, 1);
    put('해야 할 일', 1, 1);
    put('가족 이야기', 1, R.grand || R.kid || R.parent || roles.length > 1);
    if (!R.grand) put('건강 수첩', health, 1);
    put('이번 달 지출', money || care, money);
    put('다가오는 일', 1, money || R.parent);
    if (!R.grand) put('우리 가족', 1, R.parent || R.kid);
    put('달력', !R.grand || money, money);
    put('한 해 돌아보기', money, 0);
    return { order: hi.concat(lo).concat(hide), hide: hide };
  }
  function set(roles, easy) {
    roles = roles.filter(function (r) { return SVC[r]; });
    ls(PK, JSON.stringify({ roles: roles, at: Date.now(), skip: !roles.length }));
    if (roles.length) ls(EK, JSON.stringify(layout(roles)));
    try { if (window.DS_FAMILY && DS_FAMILY.setEasy && easy != null) DS_FAMILY.setEasy(!!easy); } catch (e) {}
    try { if (window.DS_DASHEDIT && DS_DASHEDIT.restore) DS_DASHEDIT.restore(); else if (window.DS_LEDGER_RERENDER) DS_LEDGER_RERENDER(); } catch (e) {}
  }
  function ask(first) {
    var cur = get(), sel = {}; (cur && cur.roles || []).forEach(function (r) { sel[r] = 1; });
    var easy = !!(window.DS_FAMILY && DS_FAMILY.easy && DS_FAMILY.easy());
    var old = document.getElementById('gde-ed'); if (old) old.remove();
    var w = document.createElement('div'); w.id = 'gde-ed'; w.className = 'hp-ed'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', '우리 가족 구성');
    function draw() {
      var n = Object.keys(sel).length;
      w.innerHTML = '<div class="gde-bg"' + (first ? '' : ' data-hp-x="1"') + '></div><div class="gde-card"><div class="gde-h"><b>누구를 돌보시나요?</b><button type="button" class="gde-x" data-hp-x="1" aria-label="닫기">✕</button></div>'
        + '<p class="gde-s">해당하는 것을 모두 고르시길 바랍니다. 고른 것에 맞게 「오늘」의 카드를 놓아 드립니다.</p><div class="hp-list">'
        + ROLES.map(function (r) { var on = !!sel[r[0]]; return '<button type="button" class="hp-op' + (on ? ' on' : '') + '" aria-pressed="' + on + '" data-hp-r="' + r[0] + '" style="--c:' + r[3] + '"><span class="ic">' + icon(r[4]) + '</span><span class="tx"><b>' + esc(r[1]) + '</b><small>' + esc(r[2]) + '</small></span><i aria-hidden="true">' + (on ? '✓' : '') + '</i></button>'; }).join('')
        + '</div>' + (sel.grand ? '<label class="hp-ez"><input type="checkbox" id="hpEasy"' + (easy ? ' checked' : '') + '> 큰 글씨로 가족 소식 · 건강 수첩 먼저 보기</label>' : '')
        + '<div class="gde-f"><button type="button" class="gde-r" data-hp-skip="1">' + (first ? '나중에' : '닫기') + '</button><button type="button" class="gde-ok" data-hp-save="1"' + (n ? '' : ' disabled') + '>' + (n ? '이대로 홈 구성' : '하나 이상 고르시길 바랍니다') + '</button></div>'
        + '<p class="gde-s" style="margin:10px 0 0">「오늘」 맨 아래 「우리 가족 구성」에서 언제든 바꾸고, 「홈 편집」으로 카드를 직접 켜고 끄고 옮길 수 있습니다. 기록은 그대로입니다.</p></div>';
    }
    w.addEventListener('click', function (e) {
      var t = e.target.closest && e.target.closest('[data-hp-r],[data-hp-x],[data-hp-skip],[data-hp-save],#hpEasy'); if (!t) return;
      if (t.id === 'hpEasy') { easy = t.checked; return; }
      if (t.hasAttribute('data-hp-r')) { var r = t.getAttribute('data-hp-r'); if (sel[r]) delete sel[r]; else sel[r] = 1; if (r === 'grand' && sel.grand) easy = true; draw(); return; }
      if (t.hasAttribute('data-hp-x') || t.hasAttribute('data-hp-skip')) { if (!get()) ls(PK, JSON.stringify({ roles: [], at: Date.now(), skip: true })); w.remove(); return; }
      if (t.hasAttribute('data-hp-save')) { var roles = ROLES.map(function (x) { return x[0]; }).filter(function (k) { return sel[k]; }); if (!roles.length) return; w.remove(); set(roles, sel.grand ? easy : (cur && (cur.roles || []).indexOf('grand') >= 0 ? false : null)); toast('홈을 고르신 구성에 맞췄습니다'); }
    });
    draw(); document.body.appendChild(w);
  }
  function toast(m) { var t = document.getElementById('toast'); if (!t) return; t.textContent = m; t.classList.add('on'); clearTimeout(t._hp); t._hp = setTimeout(function () { t.classList.remove('on'); }, 2600); }
  /* 처음 한 번: 「오늘」이 그려졌고 다른 창이 없을 때 */
  /* 2026-11-28 대표 「맨 처음에 질문하는 거(신혼부부냐) 없애 줘 · 프로필 없는 계정은 바로 프로필 하나라도 만들게」:
     가족 구성 질문은 처음에 저절로 묻지 않음(내 계정 창 「우리 가족 구성」에서만). 돌볼 가족이 하나도 없으면 「누구를 돌보시나요?」 창을 이 기기에서 한 번 저절로 엶 */
  function maybeAsk() {
    var v = document.getElementById('view'); if (!v || v.getAttribute('data-ldv') !== 'glance') return;
    if (document.querySelector('#gde-ed,.sheet-wrap:not([hidden]),#sheetWrap:not([hidden]),#fam-sh,#ds-hp')) return;
    if (!v.querySelector('.fam-empty')) return;
    try { if (localStorage.getItem('ds.fam.firstask')) return; localStorage.setItem('ds.fam.firstask', String(Date.now())); } catch (e) { return; }
    var b = document.createElement('button'); b.type = 'button'; b.hidden = true; b.setAttribute(window.DS_PARENT ? 'data-fam-who' : 'data-href', window.DS_PARENT ? '1' : '/care/'); document.body.appendChild(b); try { b.click(); } catch (e) {} b.remove();
  }
  setInterval(maybeAsk, 1500);
  document.addEventListener('click', function (e) { var t = e.target && e.target.closest && e.target.closest('[data-hp-open]'); if (!t) return; e.preventDefault(); ask(false); }, true);
  window.DS_HOMEPROF = { get: get, focus: focus, layout: layout, set: set, ask: ask, ROLES: ROLES };
})();
