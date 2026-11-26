/* 반려동물 — 알러지 쉽게 관리하기(2026-11-26 대표 「알러지 새로 등록 + 수정이랑 성분 분석이 너무 어렵다 · 쉽게 연계」)
   · 한 창(「알러지 관리」)에서 찾기 · 추가 · 민감도 바꾸기 · 빼기를 모두 합니다. 줄을 누르면 그 자리에서 % 칩이 펼쳐집니다.
   · 성분 분석 결과에서 겹친 성분을 누르면 그 알러지 줄이, 겹치지 않은 성분을 누르면 그 이름으로 「추가」가 바로 열립니다.
   · 바꾸면 성분 분석을 그 자리에서 다시 계산합니다. 0%(검사 음성)는 분석에서 빼고 「검사 음성」으로 접어 둡니다.
   · 저장은 이용자가 누른 순간에만(칩 · 추가 · 빼기). 기록 · 지난 검사 판은 건드리지 않습니다. */
window.PetAllergyEasy = (function () {
  'use strict';
  var Q = '', OPEN = '';
  var STEPS = [0, 15, 30, 45, 60, 80, 95, 100];
  function list() { return petAllergens().map(function (n) { return { n: n, v: Number(allergyPct(n)) || 0 }; }).sort(function (a, b) { return b.v - a.v || (a.n < b.n ? -1 : 1); }); }
  function known() { try { var s = sp(); return [...new Set((s.members || []).concat(['닭고기', '소고기', '유제품', '곡물', '계란', '생선', '첨가물']))]; } catch (e) { return []; } }
  function lv(v) { return v >= 70 ? 'hi' : v >= 40 ? 'md' : v > 0 ? 'lo' : 'zero'; }
  function sync() { try { if (S.route === 'profile' && typeof syncProfileForm === 'function') syncProfileForm(); } catch (e) {} }
  function after() {
    save();
    try { scanState = null; } catch (e) {}
    try { render(); if (S.route === 'scan') paintScan(); } catch (e) {}
    paint();
  }
  function add(name, pct) {
    name = String(name || '').trim().replace(/\s+/g, ' ').slice(0, 30); if (!name) return;
    sync();
    S.pet.allergies = S.pet.allergies || []; S.pet.custom = S.pet.custom || [];
    if (petAllergens().indexOf(name) < 0) { if (known().indexOf(name) >= 0) S.pet.allergies.push(name); else S.pet.custom.push(name); }
    setAllergyPct(name, pct == null ? 100 : pct);
    Q = ''; OPEN = name; after(); toast('「' + name + '」 알러지를 등록했습니다');
  }
  function setPct(name, pct) { sync(); setAllergyPct(name, pct); OPEN = name; after(); }
  function remove(name) {
    sync();
    S.pet.allergies = (S.pet.allergies || []).filter(function (x) { return x !== name; });
    S.pet.custom = (S.pet.custom || []).filter(function (x) { return x !== name; });
    if (S.pet.allergyPct) delete S.pet.allergyPct[name];
    OPEN = ''; after(); toast('「' + name + '」을 목록에서 뺐습니다');
  }
  function row(x) {
    var on = OPEN === x.n;
    return '<div class="ae-r ' + lv(x.v) + (on ? ' open' : '') + '"><button type="button" class="ae-t" data-ae="toggle" data-v="' + esc(x.n) + '" aria-expanded="' + on + '"><span class="ae-n">' + esc(x.n) + '</span><i><u style="width:' + Math.max(3, Math.min(100, x.v)) + '%"></u></i><b>' + x.v + '%</b><span class="ae-c" aria-hidden="true">›</span></button>'
      + (on ? '<div class="ae-p"><div class="ae-steps">' + STEPS.map(function (s) { return '<button type="button" class="' + (s === x.v ? 'on' : '') + '" data-ae="pct" data-v="' + esc(x.n) + '" data-p="' + s + '" aria-pressed="' + (s === x.v) + '">' + s + '%</button>'; }).join('') + '</div>'
        + '<div class="ae-pf"><span>0% = 검사 음성(분석에서 뺌) · 70% 이상 = 먹이지 않기</span><button type="button" class="ae-del" data-ae="del" data-v="' + esc(x.n) + '">목록에서 빼기</button></div></div>' : '') + '</div>';
  }
  function body() {
    var L = list(), q = Q.trim(), nq = q.replace(/\s+/g, '');
    var hit = function (n) { return !nq || n.replace(/\s+/g, '').indexOf(nq) >= 0; };
    var pos = L.filter(function (x) { return x.v > 0 && hit(x.n); }), neg = L.filter(function (x) { return x.v === 0 && hit(x.n); });
    var has = petAllergens(), exact = q && has.indexOf(q) >= 0;
    var sug = q ? known().filter(function (m) { return has.indexOf(m) < 0 && hit(m); }).slice(0, 8) : [];
    var h = '';
    if (q && !exact) h += '<div class="ae-add"><button type="button" class="ae-addb" data-ae="add" data-v="' + esc(q) + '">＋ 「' + esc(q) + '」 알러지로 추가</button>'
      + (sug.length ? '<div class="ae-sug">' + sug.map(function (m) { return '<button type="button" data-ae="add" data-v="' + esc(m) + '">' + esc(m) + '</button>'; }).join('') + '</div>' : '') + '</div>';
    h += '<div class="ae-sec"><b>반응 있음</b><span>' + pos.length + '개 · 분석에 씀</span></div>'
      + (pos.length ? pos.map(row).join('') : '<div class="ae-empty">' + (q ? '찾는 이름이 없습니다' : '아직 없습니다. 위 칸에 이름을 입력해 추가하시길 바랍니다') + '</div>');
    if (neg.length) h += '<details class="ae-neg"' + (q || neg.some(function (x) { return x.n === OPEN; }) ? ' open' : '') + '><summary>검사 음성(0%) ' + neg.length + '개 · 분석에서 뺌</summary>' + neg.map(row).join('') + '</details>';
    return h;
  }
  function paint() { var b = document.getElementById('aeBody'); if (b) b.innerHTML = body(); var s = document.getElementById('aeSub'); if (s) s.textContent = sub(); }
  function sub() { var L = list(); var p = L.filter(function (x) { return x.v > 0; }).length; return (S.pet.allergyAt ? S.pet.allergyAt.replace(/-/g, '.') + ' 검사 · ' : '') + '반응 있음 ' + p + '개 · 음성 ' + (L.length - p) + '개'; }
  function open(o) {
    o = o || {}; Q = o.q || ''; OPEN = o.focus || '';
    css();
    openModal('<div class="m-head"><div><h3>' + esc(S.pet.name || '') + ' 알러지 관리</h3><div class="s" id="aeSub">' + esc(sub()) + '</div></div><button class="icon-btn x" data-act="close-modal" aria-label="닫기">✕</button></div>'
      + '<div class="m-body"><input class="input" id="aeQ" type="search" autocomplete="off" placeholder="이름으로 찾기 · 추가 (예: 당근)" aria-label="알러지 찾기 · 추가" value="' + esc(Q) + '"><div id="aeBody" class="ae">' + body() + '</div></div>'
      + '<div class="m-foot" style="flex-wrap:wrap"><button class="btn btn-line btn-sm" style="white-space:nowrap" data-act="allergy-bulk">검사지 붙여넣기</button><button class="btn btn-line btn-sm" style="white-space:nowrap" data-act="allergy-newver">새 검사 결과</button><button class="btn btn-primary" style="flex:1;min-width:30%" data-act="close-modal">완료</button></div>', true);
    setTimeout(function () { var i = document.getElementById('aeQ'); if (i && o.q) { try { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } catch (e) {} } var f = document.querySelector('.ae-r.open'); if (f) try { f.scrollIntoView({ block: 'center' }); } catch (e) {} }, 60);
  }
  document.addEventListener('input', function (e) { if (e.target && e.target.id === 'aeQ') { Q = e.target.value; OPEN = ''; paint(); } });
  document.addEventListener('keydown', function (e) { if (e.target && e.target.id === 'aeQ' && e.key === 'Enter') { e.preventDefault(); var q = e.target.value.trim(); if (q && petAllergens().indexOf(q) < 0) add(q, 100); } });
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-ae]'); if (!b) return;
    var a = b.getAttribute('data-ae'), v = b.getAttribute('data-v') || '';
    if (a === 'open') { e.preventDefault(); open({}); return; }
    if (a === 'focus') { e.preventDefault(); open({ focus: v }); return; }
    if (a === 'scanadd') { e.preventDefault(); open({ q: v }); return; }
    if (a === 'toggle') { OPEN = OPEN === v ? '' : v; paint(); return; }
    if (a === 'pct') { setPct(v, +b.getAttribute('data-p')); return; }
    if (a === 'del') { remove(v); return; }
    if (a === 'add') { add(v, 100); var i = document.getElementById('aeQ'); if (i) i.value = ''; return; }
  });
  function css() {
    if (document.getElementById('ae-css')) return;
    var s = document.createElement('style'); s.id = 'ae-css';
    s.textContent = '.ae{margin-top:10px}.ae-sec{display:flex;justify-content:space-between;align-items:baseline;margin:12px 2px 4px}.ae-sec b{font-size:14px}.ae-sec span{font-size:12px;color:var(--ink-3)}'
      + '.ae-r{border-top:1px solid var(--line)}.ae-t{all:unset;box-sizing:border-box;width:100%;display:grid;grid-template-columns:minmax(0,7em) 1fr 3.2em 14px;align-items:center;gap:10px;min-height:46px;padding:6px 2px;cursor:pointer}'
      + '.ae-n{font-size:14px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ae-t i{display:block;height:8px;border-radius:8px;background:var(--line);overflow:hidden}.ae-t u{display:block;height:100%;border-radius:8px;background:var(--ink-3)}'
      + '.ae-r.hi .ae-t u{background:var(--signal)}.ae-r.md .ae-t u{background:#C2600F}.ae-r.lo .ae-t u{background:#8A6A1E}.ae-r.zero .ae-t u{background:transparent}.ae-t b{font-size:13px;text-align:right;font-variant-numeric:tabular-nums}.ae-c{color:var(--ink-3);transition:transform .15s}.ae-r.open .ae-c{transform:rotate(90deg)}'
      + '.ae-p{padding:2px 2px 12px}.ae-steps{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}.ae-steps button{font:inherit;font-size:13px;min-height:38px;border-radius:10px;border:1px solid var(--line);background:var(--card,#fff);color:var(--ink);cursor:pointer}.ae-steps button.on{background:var(--ink);border-color:var(--ink);color:var(--card,#fff);font-weight:700}'
      + '.ae-pf{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px;font-size:11.5px;color:var(--ink-3)}.ae-del{font:inherit;font-size:12px;font-weight:700;min-height:34px;padding:0 10px;border-radius:999px;border:1px solid var(--line);background:none;color:var(--signal);cursor:pointer;flex:none}'
      + '.ae-add{margin-top:10px;padding:10px;border-radius:14px;background:var(--bg-2,rgba(127,127,127,.07))}.ae-addb{width:100%;font:inherit;font-size:14px;font-weight:700;min-height:44px;border-radius:12px;border:0;background:var(--ink);color:var(--card,#fff);cursor:pointer}'
      + '.ae-sug{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.ae-sug button{font:inherit;font-size:13px;min-height:34px;padding:0 12px;border-radius:999px;border:1px solid var(--line);background:var(--card,#fff);color:var(--ink);cursor:pointer}'
      + '.ae-empty{font-size:13px;color:var(--ink-3);padding:12px 2px}.ae-neg{margin-top:10px}.ae-neg summary{cursor:pointer;font-size:13px;font-weight:700;color:var(--ink-2,var(--ink));padding:10px 2px;list-style:none}.ae-neg summary::-webkit-details-marker{display:none}.ae-neg summary::before{content:"› ";color:var(--ink-3)}.ae-neg[open] summary::before{content:"⌄ "}'
      + '.ing.safe.tap,.ing.hit.tap{cursor:pointer;border:0;font:inherit;padding:0 1px;background:none;color:inherit}.ing.hit.tap{background:var(--highlight)}.ing.hit.hi.tap{background:#FBC9CD}.ing.tap:hover{text-decoration:underline}';
    document.head.appendChild(s);
  }
  return { open: open, add: add };
})();
