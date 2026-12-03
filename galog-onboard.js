/* 가족 만들기(2026-12-03 대표 「최초 가입자는 가족 생성할 수 있게 · NEW 가록 대화의 생성 흐름을 참고」): 가족 공간이 하나도 없는 계정이 가계부(가족 홈)에 들어오면 한 번 열림.
   ① 가족 이름(추천 3) ② 나는 누구(6칸) ③ 만들 프로필 고르기(건너뛰기 가능) ④ 완료 · 초대 링크. 강조 단추는 맨 아래 하나.
   가족 공간은 지금까지와 같은 곳(공간 목록)에 저장하고, 「나는 누구」 · 진행 단계는 이 기기에만 둠(서버로 보내지 않음). 중간에 닫으면 다음에 이어서. */
(function () {
  'use strict';
  if (window.DS_ONB) return;
  var D = document, K = 'ds.onb.st', ST = null, BUSY = false;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function user() { try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (/^sb-.*-auth-token$/.test(k)) { var v = JSON.parse(localStorage.getItem(k) || 'null'), u = v && (v.user || (v.currentSession && v.currentSession.user)); if (u && u.id) return u; } } } catch (e) {} return null; }
  function load() { try { var v = JSON.parse(localStorage.getItem(K) || 'null'), u = user(); if (v && u && v.u === u.id) return v; } catch (e) {} return null; }
  function keep() { try { var u = user(); ST.u = u ? u.id : ''; localStorage.setItem(K, JSON.stringify(ST)); } catch (e) {} }
  function toast(m) { try { var t = D.getElementById('toast'); if (t) { t.textContent = m; t.classList.add('on'); setTimeout(function () { t.classList.remove('on'); }, 2600); } } catch (e) {} }
  var ROLES = ['엄마', '아빠', '딸', '아들', '할머니', '직접 입력'];
  var I = {
    home: '<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>', back: '<path d="M15 6l-6 6 6 6"/>', check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
    share: '<path d="M12 15V4M8 8l4-4 4 4M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/>', plus: '<path d="M12 5v14M5 12h14"/>',
    paw: '<circle cx="8" cy="8" r="1.6"/><circle cx="16" cy="8" r="1.6"/><circle cx="5" cy="13" r="1.4"/><circle cx="19" cy="13" r="1.4"/><path d="M12 12c-3 0-5 3-5 5a2 2 0 0 0 3 1.5 4 4 0 0 1 4 0A2 2 0 0 0 17 17c0-2-2-5-5-5z"/>',
    baby: '<circle cx="12" cy="8" r="4"/><path d="M6 21v-2a6 6 0 0 1 12 0v2"/>'
  };
  function svg(n, s, w) { return '<svg aria-hidden="true" width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (w || 1.9) + '" stroke-linecap="round" stroke-linejoin="round">' + I[n] + '</svg>'; }
  function css() {
    if (D.getElementById('ds-onb-css')) return; var s = D.createElement('style'); s.id = 'ds-onb-css';
    s.textContent = '#ds-onb{position:fixed;inset:0;z-index:2147482000;background:var(--u-bg,#F3EEE3);color:var(--u-ink,#1F1B16);display:flex;justify-content:center;overflow:auto;font-family:inherit;word-break:keep-all}'
      + '#ds-onb .w{width:100%;max-width:440px;min-height:100%;box-sizing:border-box;display:flex;flex-direction:column;gap:22px;padding:calc(14px + env(safe-area-inset-top,0px)) 22px calc(22px + env(safe-area-inset-bottom,0px))}'
      + '#ds-onb .top{display:flex;align-items:center;gap:12px;min-height:40px}#ds-onb .ib{flex:none;width:40px;height:40px;border-radius:50%;border:1px solid var(--u-hair,rgba(31,27,22,.14));background:none;color:inherit;display:grid;place-items:center;cursor:pointer;padding:0}'
      + '#ds-onb .dots{flex:1;display:flex;gap:6px}#ds-onb .dots i{flex:1;height:4px;border-radius:999px;background:#E2DACB}#ds-onb .dots i.on{background:var(--u-acc,#A8432F)}'
      + '#ds-onb .hd{display:flex;flex-direction:column;gap:8px}#ds-onb .hd em{font-style:normal;font-size:13px;font-weight:700;color:var(--u-acc,#A8432F)}#ds-onb h1{margin:0;font-size:24px;line-height:1.35;font-weight:700}#ds-onb .hd span{font-size:13.5px;color:var(--u-mid,#6B625A);line-height:1.5}'
      + '#ds-onb .bx{background:var(--u-surf,#FBF8F2);border:1px solid var(--u-hair,rgba(31,27,22,.14));border-radius:14px;padding:22px 16px;display:flex;flex-direction:column;align-items:center;gap:14px}'
      + '#ds-onb .hi{width:64px;height:64px;border-radius:20px;background:var(--u-acc,#A8432F);color:#fff;display:grid;place-items:center}'
      + '#ds-onb input{width:100%;box-sizing:border-box;height:52px;border:1.5px solid var(--u-acc,#A8432F);border-radius:12px;background:var(--u-surf,#FBF8F2);text-align:center;font:inherit;font-size:18px;font-weight:700;color:inherit;padding:0 12px}'
      + '#ds-onb .chips{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}#ds-onb .chip{height:36px;padding:0 14px;border-radius:999px;border:1px solid var(--u-hair,rgba(31,27,22,.14));background:none;font:inherit;font-size:13px;font-weight:700;color:var(--u-ink2,#3A332C);cursor:pointer}#ds-onb .chip.on{background:var(--u-acc,#A8432F);border-color:var(--u-acc,#A8432F);color:#fff}'
      + '#ds-onb .g3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}#ds-onb .rl{aspect-ratio:1;border-radius:14px;border:1px solid var(--u-hair,rgba(31,27,22,.14));background:var(--u-surf,#FBF8F2);font:inherit;font-size:15px;font-weight:700;color:inherit;cursor:pointer;padding:4px}#ds-onb .rl.on{background:var(--u-acc,#A8432F);border-color:var(--u-acc,#A8432F);color:#fff}'
      + '#ds-onb .col{display:flex;flex-direction:column;gap:10px}#ds-onb .cr{display:flex;align-items:center;gap:12px;min-height:60px;padding:0 14px;border-radius:14px;border:1px solid var(--u-hair,rgba(31,27,22,.14));background:var(--u-surf,#FBF8F2);font:inherit;color:inherit;text-align:left;cursor:pointer}#ds-onb .cr.on{border:1.5px solid var(--u-acc,#A8432F)}'
      + '#ds-onb .cr .ci{flex:none;width:40px;height:40px;border-radius:12px;background:var(--c);color:#fff;display:grid;place-items:center}#ds-onb .cr b{flex:1;font-size:15px}#ds-onb .cr .ck{flex:none;width:22px;height:22px;min-height:22px;max-height:22px;padding:0;border-radius:50%;border:2px solid #D5CDBE;box-sizing:border-box;display:grid;place-items:center;color:#fff}#ds-onb .cr.on .ck{background:var(--u-acc,#A8432F);border-color:var(--u-acc,#A8432F)}'
      + '#ds-onb svg{stroke:currentColor!important;fill:none!important}#ds-onb .ok svg,#ds-onb .hi svg,#ds-onb .ci svg,#ds-onb .ck svg{color:#fff}'
      + '#ds-onb .lnk{align-self:center;min-height:44px;padding:0 12px;border:0;background:none;font:inherit;font-size:13.5px;font-weight:700;color:var(--u-mid,#6B625A);cursor:pointer}'
      + '#ds-onb .fin{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;text-align:center}#ds-onb .ok{width:76px;height:76px;border-radius:50%;background:var(--u-acc,#A8432F);color:#fff;display:grid;place-items:center}#ds-onb .fin b{font-size:22px}#ds-onb .fin>span{font-size:13.5px;color:var(--u-mid,#6B625A)}'
      + '#ds-onb .gh{height:44px;padding:0 18px;border-radius:999px;border:1px solid var(--u-hair,rgba(31,27,22,.14));background:none;font:inherit;font-size:14px;font-weight:700;color:inherit;display:inline-flex;align-items:center;gap:6px;cursor:pointer}#ds-onb .gh.ac{border-color:var(--u-acc,#A8432F);color:var(--u-acc,#A8432F)}'
      + '#ds-onb .go{margin-top:auto;flex:none;height:52px;border:0;border-radius:999px;background:var(--u-acc,#A8432F);color:#fff;font:inherit;font-size:15.5px;font-weight:700;cursor:pointer}#ds-onb .go[disabled]{opacity:.55}'
      + '#ds-onb .err{color:var(--u-err,#B3261E);font-size:13px;font-weight:600;text-align:center;margin:0}';
    D.head.appendChild(s);
  }
  function names() { var u = user(), m = (u && u.user_metadata) || {}, n = String(m.display_name || m.name || '').trim().split(/\s+/)[0] || ''; var L = ['우리 집', '행복한 집']; if (n && n.length <= 6) L.push(n + '네'); return L; }
  function draw() {
    css(); var o = D.getElementById('ds-onb'); if (!o) { o = D.createElement('div'); o.id = 'ds-onb'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', '가족 만들기'); o.setAttribute('data-pull-off', '1'); D.body.appendChild(o); }
    var s = ST.step, nm = esc(ST.name), h = '';
    var top = '<div class="top">' + (s === 1 ? '<button type="button" class="ib" data-onb="close" aria-label="나중에 하기">' + svg('x', 16) + '</button>' : s < 4 ? '<button type="button" class="ib" data-onb="back" aria-label="이전">' + svg('back', 16) + '</button>' : '')
      + '<div class="dots" aria-label="' + s + ' / 4">' + [1, 2, 3, 4].map(function (i) { return '<i' + (i <= s ? ' class="on"' : '') + '></i>'; }).join('') + '</div></div>';
    if (s === 1) h = '<div class="hd"><em>가입을 환영합니다</em><h1>가족 이름을<br>정해 주시길 바랍니다</h1><span>처음에는 하나만 만들고, 나중에 더 만들 수 있습니다.</span></div>'
      + '<div class="bx"><span class="hi">' + svg('home', 32, 1.8) + '</span><input id="onbName" maxlength="20" aria-label="가족 이름" value="' + nm + '"><div class="chips">' + names().map(function (n) { return '<button type="button" class="chip' + (n === ST.name ? ' on' : '') + '" data-onb-name="' + esc(n) + '">' + esc(n) + '</button>'; }).join('') + '</div></div>';
    if (s === 2) h = '<div class="hd"><h1>' + nm + '에서<br>나는 누구인가요?</h1><span>가족 칸의 내 이름에 함께 보입니다. 고르지 않아도 됩니다.</span></div>'
      + '<div class="g3">' + ROLES.map(function (r, i) { return '<button type="button" class="rl' + (ST.ri === i ? ' on' : '') + '" aria-pressed="' + (ST.ri === i) + '" data-onb-role="' + i + '">' + r + '</button>'; }).join('') + '</div>'
      + (ST.ri === 5 ? '<input id="onbRole" maxlength="8" aria-label="내 호칭" placeholder="예: 이모" value="' + esc(ST.rt || '') + '">' : '');
    if (s === 3) h = '<div class="hd"><h1>함께 기록할 프로필을<br>만드시겠습니까?</h1><span>고르지 않아도 됩니다. 나중에 가족 칸의 「추가」로 만들 수 있습니다.</span></div>'
      + '<div class="col">' + [['pet', 'paw', '#3C5A73', '함께 사는 동물'], ['baby', 'baby', '#8C4A63', '아이 · 배 속 아기']].map(function (c) { var on = !!(ST.care || {})[c[0]]; return '<button type="button" class="cr' + (on ? ' on' : '') + '" aria-pressed="' + on + '" data-onb-care="' + c[0] + '" style="--c:' + c[2] + '"><span class="ci">' + svg(c[1], 20) + '</span><b>' + c[3] + '</b><span class="ck">' + (on ? svg('check', 12, 3) : '') + '</span></button>'; }).join('') + '</div>'
      + '<button type="button" class="lnk" data-onb="skip">건너뛰기</button>';
    if (s === 4) { var C = ST.care || {};
      h = '<div class="fin"><span class="ok">' + svg('check', 36, 2.6) + '</span><b>' + nm + ' 가족을 만들었습니다</b><span>가족을 초대하면 함께 기록하고 함께 봅니다.</span>'
        + '<button type="button" class="gh ac" data-onb="invite">' + svg('share', 16) + '초대 링크 보내기</button>'
        + (C.pet ? '<button type="button" class="gh" data-onb-go="/pet/">' + svg('plus', 16) + '동물 프로필 만들기</button>' : '') + (C.baby ? '<button type="button" class="gh" data-onb-go="/baby/">' + svg('plus', 16) + '아이 프로필 만들기</button>' : '') + '</div>'; }
    var lab = s < 3 ? '다음' : s === 3 ? '만들기' : '가록 시작하기';
    o.innerHTML = '<div class="w">' + top + h + (ST.err ? '<p class="err" role="alert">' + esc(ST.err) + '</p>' : '') + '<button type="button" class="go" data-onb="next"' + (BUSY ? ' disabled' : '') + '>' + lab + '</button></div>';
  }
  function read() { var n = D.getElementById('onbName'); if (n) ST.name = String(n.value || '').trim().slice(0, 20); var r = D.getElementById('onbRole'); if (r) ST.rt = String(r.value || '').trim().slice(0, 8); }
  function role() { return ST.ri == null ? '' : ST.ri === 5 ? (ST.rt || '') : ROLES[ST.ri]; }
  function close(done) { var o = D.getElementById('ds-onb'); if (o) o.remove(); if (done) { try { localStorage.removeItem(K); } catch (e) {} } else { try { sessionStorage.setItem('ds.onb.later', '1'); } catch (e) {} } }
  async function make() {
    if (BUSY) return; BUSY = true; ST.err = ''; draw();
    try {
      var id = ST.fid || await window.DS_LEDGER_FAMNEW(ST.name, role()); ST.fid = id;
      ST.step = 4; BUSY = false; keep(); draw(); try { if (window.DS_FAMILY && typeof DS_FAMILY.onChange === 'function') DS_FAMILY.onChange(); } catch (e2) {}
    } catch (e) { BUSY = false; ST.err = (e && e.message && /[가-힣]/.test(e.message)) ? e.message : '가족을 만들지 못했습니다. 잠시 뒤 다시 시도하시길 바랍니다.'; draw(); }
  }
  function open(force) {
    if (D.getElementById('ds-onb')) return; if (typeof window.DS_LEDGER_FAMNEW !== 'function') return;
    ST = load() || { step: 1, name: '우리 집', ri: null, rt: '', care: {} };
    if (ST.step === 4 && !ST.fid) ST.step = 3;
    if (force && ST.step === 4) ST = { step: 1, name: '우리 집', ri: null, rt: '', care: {} };
    draw(); try { var n = D.getElementById('onbName'); if (n && force) n.focus(); } catch (e) {}
  }
  D.addEventListener('click', function (e) {
    var o = D.getElementById('ds-onb'); if (!o || !ST) return; var b = e.target.closest && e.target.closest('button'); if (!b || !o.contains(b)) return; e.preventDefault(); e.stopPropagation();
    read();
    if (b.hasAttribute('data-onb-name')) { ST.name = b.getAttribute('data-onb-name'); keep(); return draw(); }
    if (b.hasAttribute('data-onb-role')) { var i = +b.getAttribute('data-onb-role'); ST.ri = ST.ri === i ? null : i; keep(); draw(); if (ST.ri === 5) { var r = D.getElementById('onbRole'); if (r) r.focus(); } return; }
    if (b.hasAttribute('data-onb-care')) { var k = b.getAttribute('data-onb-care'); ST.care = ST.care || {}; ST.care[k] = !ST.care[k]; keep(); return draw(); }
    if (b.hasAttribute('data-onb-go')) { var to = b.getAttribute('data-onb-go'); close(true); location.href = to; return; }
    var a = b.getAttribute('data-onb');
    if (a === 'close') return close(false);
    if (a === 'back') { ST.step = Math.max(1, ST.step - 1); ST.err = ''; keep(); return draw(); }
    if (a === 'skip') { ST.care = {}; keep(); return make(); }
    if (a === 'invite') { var id = ST.fid; close(true); try { window.DS_LEDGER_FAMINVITE && window.DS_LEDGER_FAMINVITE(id); } catch (x) {} return; }
    if (a === 'next') {
      if (ST.step === 1) { if (!ST.name) { ST.err = '가족 이름을 입력하시길 바랍니다'; return draw(); } ST.err = ''; ST.step = 2; keep(); return draw(); }
      if (ST.step === 2) { ST.step = 3; keep(); return draw(); }
      if (ST.step === 3) return make();
      close(true); try { if (typeof window.DS_LEDGER_HOME === 'function') window.DS_LEDGER_HOME(); } catch (x2) {} toast('「' + ST.name + '」에서 시작합니다');
    }
  }, true);
  /* 저절로 열기: 가족 홈이 다 불러와졌고 가족 공간이 없을 때 한 번(이 세션에서 「나중에」를 누르면 다시 열지 않음). 다른 안내와 겹치지 않게 DS_NUDGE 를 먼저 잡음 */
  function auto() {
    try {
      if (window.top !== window) return; if (/[?&]fam=/.test(location.search) || localStorage.getItem('ds.faminv')) return;
      if (localStorage.getItem('ds.onb.skip') === '1' || sessionStorage.getItem('ds.onb.later') === '1') return;
      if (typeof window.DS_LEDGER_READY !== 'function' || !window.DS_LEDGER_READY()) return false;
      if (window.DS_LEDGER_FAMFIRST && window.DS_LEDGER_FAMFIRST()) { var s0 = load(); if (s0 && s0.step === 4 && s0.fid) { ST = s0; draw(); } return; }
      if (D.querySelector('#sheetWrap.on,.sheet-wrap.on,#fam-sh,#ds-tr')) return false;
      if (window.DS_NUDGE && !window.DS_NUDGE.take('onboard')) return;
      open(false);
    } catch (e) {}
  }
  var tries = 0; (function wait() { var r = auto(); if (r === false && tries++ < 40) setTimeout(wait, 500); })();
  window.DS_ONB = { open: open, close: close };
  if (/[?&]onb=1/.test(location.search)) { var t2 = 0; (function w2() { if (typeof window.DS_LEDGER_FAMNEW === 'function' && window.DS_LEDGER_READY && window.DS_LEDGER_READY()) open(true); else if (t2++ < 40) setTimeout(w2, 400); })(); }
})();
