/**/

/**/
window.DS_QADD = function (svc, items, go, isDash, anchor) {
  if (document.getElementById('ds-qadd-css') === null) {
    var st = document.createElement('style'); st.id = 'ds-qadd-css';
    st.textContent = '#ds-qadd{margin:12px 0 16px}#ds-qadd h3{margin:0 0 10px;font-size:17px;font-weight:800;color:var(--u-ink,var(--ink,inherit))}'
      + '#ds-qadd .g{display:grid;grid-template-columns:1fr 1fr;gap:10px}'
      + '#ds-qadd button{display:flex;align-items:center;gap:10px;min-height:60px;padding:10px 14px;border-radius:16px;border:1.5px solid var(--u-hair2,var(--hair2,rgba(127,127,127,.3)));background:var(--u-surf,var(--surf,transparent));color:var(--u-ink,var(--ink,inherit));font:inherit;font-size:15.5px;font-weight:700;line-height:1.3;text-align:left;word-break:keep-all;cursor:pointer;-webkit-tap-highlight-color:transparent}'
      + '#ds-qadd button i{flex:none;display:grid;place-items:center;width:30px;height:30px;border-radius:10px;font-style:normal;font-size:20px;font-weight:600;line-height:1;background:var(--u-acc,var(--gold,#C3B4F2));color:var(--u-on,var(--goldink,#1A1306))}'
      + '#ds-qadd .rs{width:100%;min-height:64px;margin-bottom:14px;padding:12px 16px;border-color:var(--u-acc,var(--gold,#C3B4F2));background:var(--u-soft,transparent)}#ds-qadd .rs .rt{display:flex;flex-direction:column;gap:2px;flex:1;min-width:0}#ds-qadd .rs b{font-size:16px}#ds-qadd .rs small{font-size:12.5px;font-weight:500;color:var(--u-mid,var(--mid,inherit))}#ds-qadd .rs .go{font-size:20px;opacity:.7}'
      + '#ds-qadd .qt{display:flex;flex-direction:column;gap:2px;min-width:0}#ds-qadd .qt b{font-weight:700}#ds-qadd .qt small{font-size:12px;font-weight:500;line-height:1.35;color:var(--u-mid,var(--mid,inherit))}'
      + '#ds-qadd button:active{transform:scale(.98)}#ds-qadd button:focus-visible{outline:2px solid var(--u-acc,var(--gold));outline-offset:2px}'
      + 'html[data-ds-brand=asset] #ds-qadd{max-width:848px;margin:12px auto 16px;padding:0 16px;box-sizing:border-box}'
      + '@media (max-width:340px){#ds-qadd .g{grid-template-columns:1fr}}@media (prefers-reduced-motion:reduce){#ds-qadd button:active{transform:none}}';
    document.head.appendChild(st);
  }
  /**/
  var RK = 'ds.resume.' + svc;
  function remember(v) { try { var it = items().filter(function (x) { return x[1] === v; })[0]; if (it) localStorage.setItem(RK, JSON.stringify({ v: v, l: it[0], t: Date.now() })); } catch (e) {} }
  window.DS_QADD_REMEMBER = window.DS_QADD_REMEMBER || {}; window.DS_QADD_REMEMBER[svc] = remember;
  function resumeHtml() {
    var r = null; try { r = JSON.parse(localStorage.getItem(RK) || 'null'); } catch (e) {}
    var cur = r && items().filter(function (x) { return x[1] === r.v; })[0]; if (!cur) return '';   
    var days = Math.floor((Date.now() - (+r.t || 0)) / 864e5), when = days <= 0 ? '오늘' : days === 1 ? '어제' : days + '일 전';
    return '<button type="button" class="rs" data-qv="' + r.v + '"><span class="rt"><b>' + (/ \uc801\uae30$/.test(cur[0]) ? cur[0].replace(/ \uc801\uae30$/, ' 이어서 적기') : cur[0] + ' 이어서 하기') + '</b><small>' + when + ' 마지막으로 쓰셨습니다</small></span><span class="go" aria-hidden="true">›</span></button>';
  }
  function place() {
    var box = document.getElementById('ds-qadd'), on = false, a = null;
    try { on = isDash(); a = on ? anchor() : null; } catch (e) { on = false; }
    if (!on || !a || !a.parentNode) { if (box) box.remove(); return; }
    if (!box) {
      box = document.createElement('section'); box.id = 'ds-qadd'; box.setAttribute('aria-label', '빠른 등록'); box.setAttribute('data-ds-new', '2026-11-13');
      box.innerHTML = '<div class="rsw"></div><h3>무엇을 기록하시겠습니까?</h3><div class="g">' + items().map(function (it) { return '<button type="button" data-qv="' + it[1] + '"><i aria-hidden="true">+</i><span class="qt"><b>' + it[0] + '</b>' + (it[2] ? '<small>' + it[2] + '</small>' : '') + '</span></button>'; }).join('') + '</div>';
      box.addEventListener('click', function (e) { var b = e.target.closest('[data-qv]'); if (b) { var v = b.getAttribute('data-qv'); remember(v); go(v); } });
    }
    var rw = box.querySelector('.rsw'), rh = resumeHtml(); if (rw && rw.__h !== rh) { rw.__h = rh; rw.innerHTML = rh; }
    if (a.nextSibling !== box) a.parentNode.insertBefore(box, a.nextSibling);
  }
  var t = 0; function q() { if (!t) t = setTimeout(function () { t = 0; place(); }, 120); }
  function start() { place(); try { new MutationObserver(q).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-selected', 'class'] }); } catch (e) {} setInterval(place, 2000); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
};
(function () {
  'use strict';
  if (window.__DS_FAB__) return; window.__DS_FAB__ = true;
  /**/
  if (/^\/asset(\/|$)/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, ''))) {
    document.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('button[aria-label="자산 등록 메뉴"]') : null; if (!b) return;
      var bs = document.querySelectorAll('.ds-tabs button'), tb = null;
      for (var i = 0; i < bs.length; i++) { var lb = (bs[i].getAttribute('aria-label') || bs[i].title || bs[i].textContent || '').trim(); if (lb === '입력') { tb = bs[i]; break; } }
      if (!tb) return;
      e.preventDefault(); e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation();
      tb.click(); try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (x) { window.scrollTo(0, 0); }
    }, true);
    window.DS_QADD('asset', function () { return [['수입·지출 적기', 'book/?add=1', '쓴 돈·들어온 돈'], ['물건 적기', 'assets/new/', '가진 물건과 지금 가치'], ['물건 여러 개 한꺼번에', 'assets/bulk/', '목록으로 한 번에']]; },
      function (v) { location.href = '/asset/' + v; },
      function () { return /^\/asset\/?(index\.html)?$/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '')); },
      function () { return document.getElementById('ds-tabs'); });
    return;
  }
  var m = /^\/(pet|cv|workout|business|envelope)(\/|$)/.exec(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '')); if (!m) return;
  var SVC = m[1];
  function q(s) { return document.querySelector(s); }
  function tabBtn(label) { var bs = document.querySelectorAll('.tabs button'); for (var i = 0; i < bs.length; i++) if ((bs[i].textContent || '').trim() === label) return bs[i]; return null; }
  /**/
  function act(name, data) { var app = q('#app'); if (!app) return; var b = document.createElement('button'); b.type = 'button'; b.hidden = true; b.setAttribute('data-act', name); if (data) for (var k in data) b.setAttribute('data-' + k, data[k]); app.appendChild(b); b.click(); if (b.parentNode) b.parentNode.removeChild(b); }
  var CFG = {
    pet: { label: '기록 추가', ready: function () { return !!q('#railNav .nav-item[data-v="health"]') && !document.body.classList.contains('locked'); },
      go: function () { var b = document.createElement('button'); b.type = 'button'; b.hidden = true; b.setAttribute('data-act', 'quick-menu'); document.body.appendChild(b); b.click(); b.remove(); } },   /**/
    cv: { label: '항목 추가', ready: function () { return !!q('.side__nav [data-tab="sections"]') && !!q('#ds-tabs'); },
      items: [['가진 이력서로 한 번에', 'bulk', '쓰던 파일을 AI로 정리해 넣기'], ['직접 적기', 'sections', '섹션별로 하나씩']],
      go: function (v) { var b = q('.side__nav [data-tab="' + v + '"]'); if (b) b.click(); } },
    workout: { label: '기록 추가', ready: function () { return !!tabBtn('입력') && !q('.act') && !q('.skel'); },
      items: [['운동 적기', 'input', '오늘 한 운동'], ['식사 적기', 'diet', '먹은 것과 영양'], ['몸 상태 적기', 'set', '체중·체성분']],
      go: function (v) { if (v === 'diet') { act('tab', { v: 'diet' }); setTimeout(function () { act('mealAdd'); }, 200); } else { act('tab', { v: v }); window.scrollTo(0, 0); } } },
    business: { label: '기록 추가', ready: function () { return !!tabBtn('입력') && !q('.skel'); },
      items: [['매출·비용 적기', 'entry', '그날 매출과 쓴 돈'], ['받을 돈·줄 돈 적기', 'ar', '거래처 미수·미지급'], ['재고 적기', 'inv', '들어오고 나간 물건'], ['고정비 적기', 'fix', '매달 나가는 돈'], ['사업 자산 적기', 'asset', '장비·비품'], ['월 목표 정하기', 'goal', '이번 달 매출 목표']],
      ok: function (k) { try { return !window.__BIZ_OK || window.__BIZ_OK(k); } catch (e) { return true; } },
      go: function (v) { act('tab', { v: v }); window.scrollTo(0, 0); } },
    envelope: { label: '기록 추가', ready: function () { return !!q('.tabs') && !q('.skel') && !!q('#app .tabs button[data-act="tab"]'); },
      items: [['보낸 경조사비 적기', 'recout', '내가 낸 축의·조의금'], ['받은 경조사비 적기', 'recin', '내가 받은 축의·조의금'], ['사람 적기', 'abadd', '주소록에 한 사람'], ['여러 건 한꺼번에', 'imp', '파일로 한 번에']],
      go: function (v) { if (v === 'imp') act('tab', { v: 'imp' }); else if (v === 'abadd') { act('tab', { v: 'ab' }); setTimeout(function () { act('abadd'); }, 200); } else act(v); } }
  }[SVC];

  /**/
  (function handoff() {
    var qa = null; try { qa = JSON.parse(localStorage.getItem('ds.qa') || 'null'); } catch (e) {}
    if (!qa || qa.svc !== SVC || Date.now() - (+qa.at || 0) > 120000) return;
    try { localStorage.removeItem('ds.qa'); } catch (e) {}
    function setV(el, v) { if (!el) return; el.value = v; try { el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) {} }
    function note(t) { busy(false); var n = document.createElement('div'); n.setAttribute('role', 'status'); n.style.cssText = 'position:fixed;left:50%;top:calc(70px + env(safe-area-inset-top));transform:translateX(-50%);z-index:2147482500;max-width:calc(100vw - 32px);padding:10px 16px;border-radius:14px;border:1.5px solid var(--u-acc,var(--gold));background:var(--u-surf,var(--surf));color:var(--u-ink,var(--ink));font-size:13.5px;line-height:1.45;box-shadow:0 10px 26px -14px var(--u-hair2,var(--hair2))'; n.textContent = t; document.body.appendChild(n); setTimeout(function () { n.remove(); }, 6000); }
    /**/
    function busy(on) {
      var b = document.getElementById('ds-qa-busy');
      if (!on) { if (b) b.remove(); return; }
      if (b || !document.body) return;
      b = document.createElement('div'); b.id = 'ds-qa-busy'; b.setAttribute('role', 'status');
      b.style.cssText = 'position:fixed;left:50%;top:calc(70px + env(safe-area-inset-top));transform:translateX(-50%);z-index:2147482500;display:flex;align-items:center;gap:8px;padding:10px 16px;border-radius:14px;border:1.5px solid var(--u-acc,var(--gold));background:var(--u-surf,var(--surf));color:var(--u-ink,var(--ink));font-size:13.5px;box-shadow:0 10px 26px -14px var(--u-hair2,var(--hair2))';
      b.innerHTML = '<i style="width:12px;height:12px;border-radius:50%;border:2px solid var(--u-hair2,var(--hair2));border-top-color:var(--u-acc,var(--gold));animation:dsQaSp .8s linear infinite"></i><span>처리 중입니다</span><style>@keyframes dsQaSp{to{transform:rotate(360deg)}}@media (prefers-reduced-motion:reduce){#ds-qa-busy i{animation:none!important}}</style>';
      document.body.appendChild(b); setTimeout(function () { busy(false); }, 15000);
    }
    if (document.body) busy(true); else document.addEventListener('DOMContentLoaded', function () { busy(true); });
    function fireA(attr, a, v) { var b = document.createElement('button'); b.type = 'button'; b.hidden = true; b.setAttribute(attr, a); if (v) b.setAttribute('data-v', v); document.body.appendChild(b); b.click(); b.remove(); }
    /**/
    function v2(done) {
      if (qa.v !== 2) return false;
      var a = qa.act || '';
      if (a === 'review') { note('방금 남긴 기록은 이 서비스의 기록 목록에서 고치거나 지울 수 있습니다.'); return true; }
      if (SVC === 'envelope' && (a === 'recout' || a === 'recin')) {
        CFG.go(a);
        var ne = 0;
        (function fillE() {
          if (!document.querySelector('[data-f="amount"]')) { if (++ne < 40) return setTimeout(fillE, 150); return note('홈에서 적은 내용: ' + qa.t); }
          var t0 = String(qa.t || '');
          if (+qa.amt) setV(document.querySelector('[data-f="amount"]'), (+qa.amt).toLocaleString('ko-KR'));
          var k = /\uc7a5\ub840|\ubd80\uc758|\uc870\uc758|\uc870\ubb38/.test(t0) ? 'funeral' : /\ub3cc\uc794\uce58|\ub3cc|\ucd9c\uc0b0/.test(t0) ? 'baby' : /\uc0dd\uc2e0|\ud658\uac11|\uce60\uc21c|\ud314\uc21c/.test(t0) ? 'birthday' : /\uc9d1\ub4e4\uc774|\uac1c\uc5c5/.test(t0) ? 'housewarm' : /\uacb0\ud63c|\ucd95\uc758/.test(t0) ? 'wedding' : '';
          if (k) setV(document.querySelector('[data-f="kind"]'), k);
          if (qa.who) setV(document.querySelector('[data-f="person"]'), qa.who);
          if (qa.date) setV(document.querySelector('[data-f="date"]'), qa.date);
          note(qa.who ? '홈에서 적은 내용을 채웠습니다. 확인하고 저장하시길 바랍니다.' : '홈에서 적은 내용을 채웠습니다. 이름을 적고 저장하시길 바랍니다.');
        })();
        return true;
      }
      if (SVC === 'pet') {
        var st = null; try { st = S; } catch (e) {}   /**/
        var sw = false;
        try {
          var nm = String(qa.pet || ''), list = (st && st.pets) || [];
          var p = list.filter(function (x) { return x && x.name && (nm ? x.name === nm : String(qa.t || '').indexOf(x.name) >= 0); })[0];
          if (p && p.id && p.id !== st.activePetId) { fireA('data-act', 'pet-switch', p.id); sw = true; }
        } catch (e) {}
        setTimeout(function () {
          if (a === 'behavior' && window.PetBehavior && PetBehavior.start) { busy(false); if (!PetBehavior.start(qa.kind, qa.parts || [], qa.level || '', qa.mins || 0)) note('홈에서 적은 내용: ' + qa.t); else note((qa.pet ? qa.pet + ' · ' : '') + qa.kind + ' 기록을 남겼습니다. 부위·정도를 확인하고 「완료」를 누르시길 바랍니다.'); return; }
          if (a === 'walk-start') { busy(false); fireA('data-act', 'walk-start'); return; }
          if (a === 'walk') { fireA('data-act', 'route', 'activity'); note('홈에서 적은 내용: ' + qa.t + ' — 산책은 「산책 시작」으로 기록합니다.'); return; }
          if (a === 'water') { if (qa.num) { fireA('data-iact', 'w-add'); setTimeout(function () { setV(document.getElementById('iw-ml'), qa.num); note('물 ' + qa.num + 'ml를 채웠습니다. 확인하고 저장하시길 바랍니다.'); }, 400); } else { fireA('data-iact', 'w-quick'); busy(false); } return; }
          if (a === 'vax') { fireA('data-act', 'add-vax', qa.vax || ''); note('홈에서 적은 내용: ' + qa.t + (qa.vax ? ' — 백신 종류를 골라 두었습니다.' : '')); return; }
          if (a === 'meds' || a === 'groom' || a === 'visit') { fireA('data-act', 'route', a === 'visit' ? 'visits' : a); note('홈에서 적은 내용: ' + qa.t); return; }
          /**/
          if (a === 'food') {
            busy(false);
            var fq = String(qa.t || ''); if (qa.pet) fq = fq.split(qa.pet).join(' ');
            var fname = fq.replace(/(\d+(?:\.\d+)?)\s*(g|\uadf8\ub7a8|ml|\uac1c|\uc2a4\ud47c|\ucea1\uc290|\ucef5|kg|\ud0ac\ub85c)?/gi, ' ').replace(/\uba39\uc600(\uc5b4|\uc74c|\ub2e4|\uc5b4\uc694)?|\uba39\uc784|\uba39\uc74c|\uba39\uc5c8(\uc5b4|\uc74c|\ub2e4|\uc5b4\uc694)?|\uba39\uc5ec|\uba39\uc774(\uae30|\ub97c)?|\uae09\uc5ec(\ud568|\ud588\uc74c|\ud588\ub2e4|\ud588\uc5b4)?|\uc92c(\uc5b4|\uc74c|\ub2e4)?|\uc90c|\uc8fc\uae30|\ub4dc\ub838(\uc5b4|\uc74c|\ub2e4)?|\ud568|\ud588\uc74c|\ud588\ub2e4|\uc624\ub298|\uc5b4\uc81c|\uc544\uce68|\uc800\ub141|\uc810\uc2ec|\ubc29\uae08|\uc544\uae4c|\s+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
            var ftype = /\uc601\uc591\uc81c|\uc720\uc0b0\uade0|\uc624\uba54\uac00/.test(fq) ? '영양제' : /\uce94|\uc2b5\uc2dd|\ud30c\uc6b0\uce58/.test(fq) ? '습식' : /\uc218\uc81c|\uc9c1\uc811\s*\ub9cc/.test(fq) ? '수제' : /\uc0ac\ub8cc/.test(fq) ? '사료' : '간식';
            var fu = /ml|\ubc00\ub9ac/i.test(qa.unit || '') ? 'ml' : 'g', fa = (qa.num && /^(g|\uadf8\ub7a8|ml)?$/i.test(qa.unit || '')) ? +qa.num : null;
            try { logSheet({ name: fname, type: ftype, amount: fa, unit: fu }); note('홈에서 적은 내용을 채웠습니다. 양을 확인하고 저장하시길 바랍니다.'); } catch (e) { fireA('data-act', 'quick-add'); note('홈에서 적은 내용: ' + qa.t); }
            return;
          }
          if (a === 'weight') { fireA('data-act', 'add-weight'); if (qa.num && /^(kg|\ud0ac\ub85c)?$/i.test(qa.unit || '')) setTimeout(function () { setV(document.getElementById('wtKg'), qa.num); note('체중 ' + qa.num + 'kg을 채웠습니다. 확인하고 저장하시길 바랍니다.'); }, 300); else note('홈에서 적은 내용: ' + qa.t); return; }
          if (a === 'poop') { fireA('data-act', 'h-poop-add'); note('홈에서 적은 내용: ' + qa.t + ' — 형태를 고르시길 바랍니다.'); return; }
          if (a === 'pee') { fireA('data-act', 'h-pee-add'); note('홈에서 적은 내용: ' + qa.t + ' — 색상·상태를 고르시길 바랍니다.'); return; }
          if (a === 'outing') { fireA('data-act', 'add-act'); note('홈에서 적은 내용: ' + qa.t); return; }
          if (a === 'menu') { CFG.go(); note('홈에서 적은 내용: ' + qa.t + ' — 기록 종류를 고르시길 바랍니다.'); return; }
          done();
        }, sw ? 700 : 0);
        return true;
      }
      if (SVC === 'workout') {
        if (a === 'gym' && window.WK_QA) { var r = WK_QA(qa.part || '', !!qa.start); note(r === 'busy' ? '이미 운동 중입니다. 지금 운동을 이어서 하시길 바랍니다.' : /start/.test(r) ? (qa.part ? qa.part + ' ' : '') + '운동을 시작했습니다.' : r === 'plan' ? '저장해 둔 루틴을 불러왔습니다.' + (qa.start ? ' 종목을 정해 두면 바로 시작할 수 있습니다.' : '') : r === 'recent' ? '최근에 한 ' + (qa.part || '') + ' 운동을 불러왔습니다.' : (qa.part ? qa.part + ' 부위를 골라 두었습니다. 종목을 고르시길 바랍니다.' : '운동을 고르시길 바랍니다.')); return true; }
        if (a === 'gymset' && window.WK_QA2) { var g = WK_QA2({ ex: qa.ex, w: qa.w, reps: qa.reps, sets: qa.sets, start: !!qa.start }); if (g === 'none') { if (window.WK_QA) WK_QA('', false); note('「' + (qa.ex || '') + '」 종목을 찾지 못했습니다. 종목을 골라 주시길 바랍니다.'); } else if (g === 'busy') note('이미 운동 중입니다. 지금 운동을 이어서 하시길 바랍니다.'); else note((/^started/.test(g) ? '운동을 시작했습니다: ' : '담아 두었습니다: ') + g.split(':')[1] + (qa.w ? ' ' + qa.w + 'kg' : '') + (qa.reps ? ' ' + qa.reps + '회' : '') + (qa.sets ? ' ' + qa.sets + '세트' : '')); return true; }
        if (a === 'sport-start') { act('tab', { v: 'input' }); setTimeout(function () { act('sport', { v: qa.sport }); setTimeout(function () { if (qa.sport !== 'gym') { var ti = document.getElementById('sp-title'); if (ti && !ti.value) setV(ti, String(qa.t || '').replace(/\uc2dc\uc791|start/g, '').trim().slice(0, 40)); act('startSimple'); note('운동을 시작했습니다.'); } else note('종목을 고르시길 바랍니다.'); }, 350); }, 250); return true; }
        if (a === 'diet') { CFG.go('diet'); note('홈에서 적은 내용: ' + qa.t); return true; }
        if (a === 'body') { CFG.go('set'); note('홈에서 적은 내용: ' + qa.t + ' — 체중·체성분을 적고 저장하시길 바랍니다.'); return true; }
        return false;
      }
      if (SVC === 'business') {
        if (a === 'inv' || a === 'ar' || a === 'fix') { CFG.go(a); note('홈에서 적은 내용: ' + qa.t); return true; }
        if (!/^(revenue|cogs|expense)$/.test(a)) return false;
        CFG.go('entry');
        var n = 0;
        (function fill() {
          var on = document.querySelector('#app [data-act="kind"][data-v="' + a + '"][aria-pressed="true"]');
          if (!document.getElementById('e-amt') || !on) {
            if (document.getElementById('e-amt') && !on && !fill.k) { fill.k = 1; act('kind', { v: a }); }
            if (++n < 60) return setTimeout(fill, 150); return note('홈에서 적은 내용: ' + qa.t);
          }
          var amt = +qa.amt || 0;
          if (amt) setV(document.getElementById('e-amt'), amt.toLocaleString('ko-KR'));
          if (qa.memo) setV(document.getElementById('e-memo'), String(qa.memo).slice(0, 200));
          if (qa.date) { var de = document.getElementById('dt-e-date'); if (de) { de.hidden = false; setV(de, qa.date); } }
          var sv = document.querySelector('#app [data-act="save"]'), cat = document.querySelector('.chips.c button[aria-pressed="true"]');
          if (qa.auto && amt && sv && !sv.disabled && cat) { busy(false); sv.click(); }
          else note('홈에서 적은 내용을 채웠습니다. ' + (cat ? '' : '항목을 고르고 ') + '저장을 누르시길 바랍니다.');
        })();
        return true;
      }
      return false;
    }

    var tries = 0;
    (function wait() {
      if (!CFG || !CFG.ready()) { if (++tries < 60) setTimeout(wait, 250); return; }
      if (v2(function () { legacy(); })) return;
      legacy();
    })();
    function legacy() {
      var t = String(qa.t || ''), amt = +qa.amt || 0;
      if (SVC === 'envelope') {
        CFG.go(/\ubc1b\uc558|\ubc1b\uc740|\ubc1b\uc74c/.test(t) ? 'recin' : 'recout');
        setTimeout(function () {
          var ov = document.querySelector('[data-f="amount"]') ? document : null; if (!ov) return note('홈에서 적은 내용: ' + t);
          if (amt) setV(document.querySelector('[data-f="amount"]'), amt.toLocaleString('ko-KR'));
          var k = /\uc7a5\ub840|\ubd80\uc758|\uc870\uc758|\uc870\ubb38/.test(t) ? 'funeral' : /\ub3cc\uc794\uce58|\ub3cc|\ucd9c\uc0b0/.test(t) ? 'baby' : /\uc0dd\uc2e0|\ud658\uac11|\uce60\uc21c|\ud314\uc21c/.test(t) ? 'birthday' : /\uc9d1\ub4e4\uc774|\uac1c\uc5c5/.test(t) ? 'housewarm' : /\uacb0\ud63c|\ucd95\uc758/.test(t) ? 'wedding' : '';
          if (k) setV(document.querySelector('[data-f="kind"]'), k);
          note('홈에서 적은 내용을 채웠습니다. 이름을 적고 저장하시길 바랍니다.');
        }, 500);
      } else if (SVC === 'business') {
        CFG.go('entry');
        setTimeout(function () { if (amt) setV(document.getElementById('e-amt'), amt.toLocaleString('ko-KR')); setV(document.getElementById('e-memo'), (qa.memo || t).slice(0, 200)); note('홈에서 적은 내용을 채웠습니다. 매출인지 비용인지 확인하고 저장하시길 바랍니다.'); }, 500);
      } else if (SVC === 'workout') {
        /**/
        CFG.go('input');
        var WS = [[/\uace8\ud504|\ub77c\uc6b4\ub529|\uc2a4\ud06c\ub9b0/, 'golf'], [/\uc57c\uad6c|\ubc30\ud305/, 'baseball'], [/\ucd95\uad6c|\ud48b\uc0b4/, 'soccer'], [/\ud14c\ub2c8\uc2a4/, 'tennis'], [/\ub7ec\ub2dd|\ub2ec\ub9ac\uae30|\uc870\uae45|\ub9c8\ub77c\ud1a4|\d+\s*km/i, 'running'], [/\ud5ec\uc2a4|\uc6e8\uc774\ud2b8|\uc2a4\ucffc\ud2b8|\ubca4\uce58|\ub370\ub4dc|\ub7f0\uc9c0|\ud480\uc5c5|PT/i, 'gym'], [/\uc694\uac00|\ud544\ub77c\ud14c\uc2a4|\uc218\uc601|\ub4f1\uc0b0|\uc790\uc804\uac70|\ubc30\ub4dc\ubbfc\ud134|\ud0c1\uad6c|\ud074\ub77c\uc774\ubc0d/, 'etc']];
        var sp = WS.filter(function (x) { return x[0].test(t); })[0];
        setTimeout(function () {
          if (sp) act('sport', { v: sp[1] });
          /**/
          setTimeout(function () { var ti = document.getElementById('sp-title'); if (ti && sp && sp[1] !== 'gym') { setV(ti, t.slice(0, 40)); note('「기록 한 줄」에 홈에서 적은 내용을 채웠습니다.'); } else note('홈에서 적은 내용: ' + t + (sp && sp[1] === 'gym' ? ' — 무게·횟수는 세트를 진행하며 적습니다.' : '')); }, 350);
        }, 300);
      }
      else if (SVC === 'pet') {
        /**/
        var PA = [[/\uc0ac\ub8cc|\uac04\uc2dd|\uae09\uc5ec|\ubc25|\ubb3c/, 'quick-add'], [/\uccb4\uc911|\ubab8\ubb34\uac8c|kg/i, 'add-weight'], [/\ub300\ubcc0|\ub625|\ubcc0/, 'h-poop-add'], [/\uc18c\ubcc0|\uc624\uc90c/, 'h-pee-add'], [/\uc811\uc885|\ubc31\uc2e0/, 'add-vax'], [/\ubcd1\uc6d0|\ubbf8\uc6a9|\ub180\uc774\ud130|\ud638\ud154|\uc720\uce58\uc6d0/, 'add-act']];
        var hit = PA.filter(function (x) { return x[0].test(t); })[0];
        function fire(a, v) { var b = document.createElement('button'); b.type = 'button'; b.hidden = true; b.setAttribute('data-act', a); if (v) b.setAttribute('data-v', v); document.body.appendChild(b); b.click(); b.remove(); }
        if (hit) {
          fire(hit[1]);
          /**/
          setTimeout(function () {
            var num = /(\d+(?:\.\d+)?)\s*(g|\uadf8\ub7a8|ml|\uac1c|\uc2a4\ud47c|\ucea1\uc290|\ucef5|kg|\ud0ac\ub85c)?/i.exec(t), filled = false;
            if (hit[1] === 'quick-add') {
              if (num) { var u = (num[2] || 'g').toLowerCase(); u = u === '그램' ? 'g' : u === '컵' ? '개' : u; if (u === 'kg' || u === '킬로') { setV(document.getElementById('ql-amt'), String(Math.round(parseFloat(num[1]) * 1000))); u = 'g'; } else setV(document.getElementById('ql-amt'), num[1]); var us = document.getElementById('ql-unit'); if (us && [].some.call(us.options, function (o) { return o.text === u; })) setV(us, u); filled = true; }
              var nm = t.replace(num ? num[0] : '', ' ').replace(/\uc0ac\ub8cc|\uac04\uc2dd|\uae09\uc5ec|\ubc25|\uba39\uc74c|\uba39\uc600|\uc92c|\uc8fc\uae30/g, function (w) { return /\uc0ac\ub8cc|\uac04\uc2dd/.test(w) ? w : ''; }).replace(/\s+/g, ' ').trim();
              if (nm) { var ne = document.getElementById('ql-name'); if (ne && !ne.value) { setV(ne, nm.slice(0, 40)); filled = true; } }
            } else if (hit[1] === 'add-weight' && num) { setV(document.getElementById('wtKg'), num[1]); filled = true; }
            note(filled ? '홈에서 적은 내용을 채웠습니다. 확인하고 저장하시길 바랍니다.' : '홈에서 적은 내용: ' + t);
          }, 450);
        }
        else if (/\uc0b0\ucc45/.test(t)) { fire('route', 'activity'); note('홈에서 적은 내용: ' + t + ' — 산책은 「산책 시작」으로 기록합니다.'); }
        else { CFG.go(); note('홈에서 적은 내용: ' + t + ' — 기록 종류를 고르시길 바랍니다.'); }
      }
      else { note('홈에서 적은 내용: ' + t); }
    }
  })();
  if (CFG && CFG.items) window.DS_QADD(SVC, function () { return CFG.items.filter(function (it) { return !CFG.ok || CFG.ok(it[1]); }); }, function (v) { CFG.go(v); },
    function () {
      if (!CFG.ready()) return false;
      if (SVC === 'cv') return !!q('#ds-tabs button[data-t="dash"][aria-selected="true"]');
      var sb = q('#app .tabs button[aria-selected="true"]'); return !!sb && sb.getAttribute('data-v') === (SVC === 'envelope' ? 'book' : 'dash');
    },
    function () { return SVC === 'cv' ? q('#ds-tabs') : q('#app .tabs'); });
  var css = '#ds-fab{position:fixed;right:14px;top:50%;transform:translateY(-50%);z-index:60;display:none}' +
    '#ds-fab.on{display:block}' +
        '#ds-fab .fb{width:56px;height:56px;border-radius:50%;border:0;display:flex;align-items:center;justify-content:center;cursor:pointer;background:var(--u-acc,var(--gold,#E8B04B));color:var(--u-on,var(--goldink,#1A1306));box-shadow:0 6px 20px rgba(0,0,0,.28);-webkit-tap-highlight-color:transparent}' +
    '@media (max-width:760px){#ds-fab{right:10px}#ds-fab .fb{width:48px;height:48px}}' +
    '#ds-fab .fb:active{opacity:.85}#ds-fab .fb svg{transition:transform .2s}#ds-fab.open .fb svg{transform:rotate(45deg)}' +
    '#ds-fab .fm{position:absolute;right:0;bottom:calc(100% + 8px);display:flex;flex-direction:column;align-items:flex-end;gap:8px;visibility:hidden;opacity:0;transform:scale(.95);transform-origin:bottom right;transition:all .15s}' +
    '#ds-fab.open .fm{visibility:visible;opacity:1;transform:none}' +
    '#ds-fab .fm button{white-space:nowrap;min-height:40px;padding:0 16px;border-radius:999px;border:1px solid var(--hair2,var(--u-hair2,rgba(128,128,128,.35)));background:var(--surf,var(--u-surf,#fff));color:var(--ink,var(--u-ink,#1A1A1D));font:inherit;font-size:12.5px;font-weight:700;cursor:pointer;box-shadow:0 4px 16px rgba(0,0,0,.2)}';
  /**/
  css += '#ds-fab.open{z-index:1001}#ds-fab .fm{max-height:calc(50vh - var(--ds-cbar-h,76px) - 24px);overflow-y:auto;overscroll-behavior:contain;padding:6px 2px 2px 14px;scrollbar-width:none}#ds-fab .fm::-webkit-scrollbar{display:none}#ds-fab .fm button{flex:none}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var box = document.createElement('div'); box.id = 'ds-fab';
  var menu = CFG.items ? '<div class="fm" role="menu">' + CFG.items.filter(function (it) { return !CFG.ok || CFG.ok(it[1]); }).map(function (it) { return '<button type="button" role="menuitem" data-v="' + it[1] + '">+ ' + it[0] + '</button>'; }).join('') + '</div>' : '';
  box.innerHTML = menu + '<button type="button" class="fb" aria-label="' + CFG.label + '" aria-expanded="false"><svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M10 3.5v13M3.5 10h13" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/></svg></button>';
  function fill() { var fm = box.querySelector('.fm'); if (!fm || !CFG.items) return; fm.innerHTML = CFG.items.filter(function (it) { return !CFG.ok || CFG.ok(it[1]); }).map(function (it) { return '<button type="button" role="menuitem" data-v="' + it[1] + '">+ ' + it[0] + '</button>'; }).join(''); }
  function mount() { if (document.body && !box.parentNode) document.body.appendChild(box); }
  function setOpen(o) { box.classList.toggle('open', !!o); box.querySelector('.fb').setAttribute('aria-expanded', o ? 'true' : 'false'); }
  box.addEventListener('click', function (e) {
    var it = e.target.closest('.fm button'); if (it) { setOpen(false); try { window.DS_QADD_REMEMBER && window.DS_QADD_REMEMBER[SVC] && window.DS_QADD_REMEMBER[SVC](it.getAttribute('data-v')); } catch (x) {} CFG.go(it.getAttribute('data-v')); return; }
    if (e.target.closest('.fb')) {
      /**/
      var tb = null, bs = document.querySelectorAll('.tabs button,.ds-tabs button');
      for (var i = 0; i < bs.length; i++) { var lb = (bs[i].getAttribute('aria-label') || bs[i].title || bs[i].textContent || '').trim(); if (lb === '입력') { tb = bs[i]; break; } }
      if (tb) { setOpen(false); tb.click(); try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (x) { window.scrollTo(0, 0); } return; }
      if (CFG.items) { if (!box.classList.contains('open')) fill(); setOpen(!box.classList.contains('open')); } else CFG.go();
    }
  });
  document.addEventListener('pointerdown', function (e) { if (box.classList.contains('open') && !box.contains(e.target)) setOpen(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setOpen(false); });

  /**/
  function blocking() {
    var l = document.querySelectorAll('.modal.open,.modal.on,.sheet.on,[aria-modal=true]:not([hidden]):not(.lvi-wrap):not([id^=ds-]),#onb.on');
    for (var i = 0; i < l.length; i++) { var r = l[i].getBoundingClientRect(), cs = getComputedStyle(l[i]); if (r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity !== 0) return true; }
    return false;
  }
  function sync() { try { mount(); var ok = CFG.ready() && !blocking(); box.classList.toggle('on', !!ok); if (!ok) setOpen(false); } catch (e) {} }
  var t = 0; function queue() { if (!t) t = setTimeout(function () { t = 0; sync(); }, 150); }
  function start() { sync(); try { new MutationObserver(queue).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-selected', 'class', 'hidden'] }); } catch (e) {} setInterval(sync, 2000); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
