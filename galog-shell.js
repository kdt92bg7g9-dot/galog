/* 가록 새 틀(2026-11-28 대표 「이제 최종 반영 — 시안 그대로」 · 캔버스 「가록 현재 화면 · 연계 기능 트리」)
   · 하단바 하나: 오늘 · 기록 · (가운데 +) · 일정 · 가족 — 가계부 · 반려동물 · 육아 · 어르신 화면 모두 같은 자리 · 같은 모양.
     예전 서비스별 4칸 탭(대시보드 · 기록 · 통계 · 설정)은 숨기기만 합니다(코드 · 기능은 그대로 — 대상 화면의 「수정」 · 「통계」 · 「전체 기록」으로 엶).
   · 「오늘」(가계부 화면 /ledger/ 의 첫 화면)은 돌봄 대상 칸만 — 펼침 · 격자는 이용자가 고름(이 기기에 기억).
   · 대상 화면(반려동물 · 육아 · 어르신)은 머리줄 · 살펴볼 것 · 큰 단추 4 · 기록 목록.
   · 숫자는 각 서비스 화면이 이 기기에 남긴 작은 요약(GS.pub → localStorage ds.gs.v1.<계정>)만 읽습니다. 서버로 보내지 않습니다.
     요약에는 기록 종류 · 시각 · 숫자 · 고른 항목만 담고, 메모 · 진료 내용 · 증상 글 · 약 이름은 담지 않습니다.
   · 누르는 것은 언제나 이용자 — 숫자 칸 · 단추는 그 기록 창을 열기만 하고 저장은 그 창에서 이용자가 합니다.
   · 로딩 중에는 늘 스켈레톤(회색 칸)만 보입니다(2026-11-28 대표 「로딩 중에 이상한 페이지 띄우지 말고 무조건 스켈레톤」). */
(function () {
  'use strict';
  if (window.__DS_GALOG_SHELL__) return; window.__DS_GALOG_SHELL__ = true;
  var D = document, H = D.documentElement, DAY = 864e5, P = location.pathname;
  var SVC = /\/(?:ledger|home)(?:\/|$)/.test(P) ? 'ledger' : /\/pet(?:\/|$)/.test(P) ? 'pet' : /\/baby(?:\/|$)/.test(P) ? 'baby' : /\/senior(?:\/|$)/.test(P) ? 'senior' : '';
  window.DS_MONEY_OFF = false;
  window.DS_SENIOR_OFF = true;
  window.DS_GS_OFF = true;   /* 새 대시보드 틀은 끄고, 공통 ＋만 별도로 제공합니다. */

  function plusToast(message) {
    var t = D.getElementById('ds-global-plus-toast');
    if (!t && D.body) { t = D.createElement('div'); t.id = 'ds-global-plus-toast'; t.setAttribute('role', 'status'); D.body.appendChild(t); }
    if (t) { t.textContent = message; t.classList.add('on'); clearTimeout(t._timer); t._timer = setTimeout(function () { t.classList.remove('on'); }, 2400); }
  }
  function plusRecord() {
    if (SVC === 'baby') {
      var q = D.createElement('button'); q.type = 'button'; q.hidden = true; q.setAttribute('data-q', 'more');
      D.body.appendChild(q); q.click(); q.remove(); return;
    }
    var b = D.getElementById('fab');
    if (b) { b.click(); return; }
    plusToast('기록 화면을 불러오는 중입니다. 잠시 뒤 다시 눌러 주시길 바랍니다.');
  }
  function plusCanPin() {
    try {
      if (SVC === 'ledger') return !!(window.DS_LEDGER_PIN && DS_LEDGER_PIN.can && DS_LEDGER_PIN.can());
      return !!(window.DS_SURFACE && DS_SURFACE.pinCan && DS_SURFACE.pinCan());
    } catch (e) { return false; }
  }
  function plusPin() {
    try {
      if (SVC === 'ledger') { D.dispatchEvent(new CustomEvent('ds:pin-start')); return; }
      if (window.DS_SURFACE && DS_SURFACE.pinStart) { DS_SURFACE.pinStart(); return; }
    } catch (e) {}
    plusToast('이 화면에서는 댓글을 남길 수 없습니다.');
  }
  function plusClose() {
    var m = D.getElementById('ds-global-plus-menu'); if (m) m.remove();
    var b = D.querySelector('#ds-global-actions [data-ds-global-plus]'); if (b) b.setAttribute('aria-expanded', 'false');
  }
  function plusOpen(button) {
    plusClose();
    var m = D.createElement('div'); m.id = 'ds-global-plus-menu'; m.setAttribute('role', 'menu'); m.setAttribute('aria-label', '기록 메뉴');
    m.innerHTML = '<button type="button" role="menuitem" data-gp-action="record">＋ 기록하기</button><button type="button" role="menuitem" data-gp-action="pin">화면에 댓글 남기기</button>';
    D.body.appendChild(m); button.setAttribute('aria-expanded', 'true');
    m.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('[data-gp-action]'); if (!a) return;
      var k = a.getAttribute('data-gp-action'); plusClose();
      if (k === 'pin') plusPin(); else plusRecord();
    });
    setTimeout(function () {
      function outside(e) { var t = e.target; if (!m.contains(t) && t !== button && !(t.closest && t.closest('[data-ds-global-plus]'))) { plusClose(); D.removeEventListener('pointerdown', outside, true); } }
      D.addEventListener('pointerdown', outside, true);
    }, 0);
  }
  function installGlobalPlus() {
    if (!SVC || SVC === 'senior' || !D.body) return;
    var nav = D.getElementById('ds-global-actions');
    if (!nav) { nav = D.createElement('nav'); nav.id = 'ds-global-actions'; nav.setAttribute('aria-label', '기록'); D.body.appendChild(nav); }
    var b = nav.querySelector('[data-ds-global-plus]');
    if (!b) {
      b = D.createElement('button'); b.type = 'button'; b.className = 'ds-global-plus'; b.setAttribute('data-ds-global-plus', '1');
      b.setAttribute('aria-label', '기록하기'); b.setAttribute('aria-expanded', 'false'); b.title = '기록하기';
      b.innerHTML = '<span aria-hidden="true"><svg width="27" height="27" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></span>';
      b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); if (plusCanPin()) plusOpen(b); else plusRecord(); });
      nav.appendChild(b);
    }
    if ((SVC === 'ledger' || SVC === 'baby') && !D.getElementById('ds-global-actions-spacer')) {
      var sp = D.createElement('div'); sp.id = 'ds-global-actions-spacer'; sp.setAttribute('aria-hidden', 'true'); D.body.appendChild(sp);
    }
    if (!D.getElementById('ds-global-plus-css')) {
      var st = D.createElement('style'); st.id = 'ds-global-plus-css';
      /* 창(시트)이 열려 있으면 하단 ＋를 가려 저장 단추가 가리지 않게 함(z-index 80 > sheet-wrap 20 이던 겹침) */
      st.textContent = '#ds-global-actions{position:fixed;left:0;right:0;bottom:0;z-index:80;height:calc(66px + env(safe-area-inset-bottom,0px));padding:0 max(8px,env(safe-area-inset-left,0px)) env(safe-area-inset-bottom,0px);box-sizing:border-box;display:flex;align-items:stretch;justify-content:center;background:var(--u-surf,#FBF8F2);border-top:1px solid var(--u-hair,rgba(31,27,22,.12))}'
        + '#ds-global-actions .ds-global-plus{all:unset;box-sizing:border-box;position:relative;flex:0 0 76px;min-width:76px;cursor:pointer}'
        + '#ds-global-actions .ds-global-plus>span{position:absolute;left:50%;top:-22px;transform:translateX(-50%);width:60px;height:60px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:var(--u-acc,#A8432F);color:#FBF8F2;box-shadow:0 8px 20px -8px rgba(31,27,22,.45)}'
        + '#ds-global-actions .ds-global-plus:focus-visible{outline:2px solid var(--u-ink);outline-offset:-4px;border-radius:50%}'
        + '#ds-global-actions-spacer{display:block;flex:0 0 auto;width:100%;height:calc(76px + env(safe-area-inset-bottom,0px));pointer-events:none}'
        + 'body:has(#sheetWrap:not([hidden])) #ds-global-actions,body:has(.sheet-wrap:not([hidden])) #ds-global-actions,body:has(.modal.on) #ds-global-actions,body:has(#modal.on) #ds-global-actions,body:has(.sheet.on) #ds-global-actions,body:has(.overlay.on) #ds-global-actions,body:has(#ds-global-plus-menu) #ds-global-actions{opacity:0;pointer-events:none}'
        + '#ds-global-plus-menu{position:fixed;left:50%;bottom:calc(82px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:2147482900;display:flex;flex-direction:column;gap:8px;width:min(300px,calc(100vw - 32px));padding:10px;border:1px solid var(--u-hair,rgba(31,27,22,.16));border-radius:18px;background:var(--u-surf,#fff);color:var(--u-ink,#1A1A1D);box-shadow:0 12px 36px rgba(0,0,0,.24)}'
        + '#ds-global-plus-menu button{min-height:48px;padding:0 16px;border:0;border-radius:12px;background:var(--u-bg,#F3EEE3);color:inherit;font:inherit;font-weight:700;text-align:left;cursor:pointer}'
        + '#ds-global-plus-toast{position:fixed;left:50%;bottom:calc(90px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:2147482990;padding:10px 16px;border-radius:12px;background:var(--u-ink,#1A1A1D);color:var(--u-surf,#fff);font-size:13px;opacity:0;pointer-events:none;transition:opacity .15s}'
        + '#ds-global-plus-toast.on{opacity:1}#fab{display:none!important}';
      D.head.appendChild(st);
    }
  }
  /* 내 계정 화면(2026-11-28 대표 「계정 설정도 하단바 있어야」): 같은 하단바만 — 「+」는 오늘 화면에서 기록 창을 엶 */
  if (!SVC && /\/account(\.html)?$/.test(P)) { window.GS = { on: false, pub: function () {} }; (function acct() {
    var st = D.createElement('style'); st.id = 'gs-acct-css';
    st.textContent = 'body{padding-bottom:calc(84px + env(safe-area-inset-bottom,0px))!important}#gs-bar{position:fixed;left:0;right:0;bottom:0;z-index:40;display:flex;align-items:stretch;background:var(--u-surf,#FBF8F2);border-top:1px solid var(--u-hair,rgba(31,27,22,.12));padding:0 max(8px,env(safe-area-inset-left,0px)) env(safe-area-inset-bottom,0px);height:calc(66px + env(safe-area-inset-bottom,0px));box-sizing:border-box}'
      + '#gs-bar>a{all:unset;flex:1 1 0;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;color:var(--u-mid,#685F56);font-size:12.5px;font-weight:600;cursor:pointer;white-space:nowrap}#gs-bar>a:focus-visible{outline:2px solid var(--u-ink);outline-offset:-4px;border-radius:12px}'
      + '#gs-bar>.gs-plus{flex:0 0 76px;position:relative;overflow:visible}#gs-bar>.gs-plus>span{position:absolute;left:50%;top:-22px;transform:translateX(-50%);width:60px;height:60px;border-radius:50%;background:var(--u-acc,#A8432F);color:#FBF8F2;display:flex;align-items:center;justify-content:center;box-shadow:0 8px 20px -8px rgba(31,27,22,.45)}'
      + '#gs-plus-menu{position:fixed;left:50%;bottom:calc(82px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:2147482900;width:min(360px,calc(100vw - 28px));max-height:min(70vh,560px);overflow:auto;padding:14px;border:1px solid var(--u-hair,rgba(31,27,22,.16));border-radius:22px;background:var(--u-surf,#fff);color:var(--u-ink,#1A1A1D);box-shadow:0 12px 36px rgba(0,0,0,.24)}'
      + '#gs-plus-menu>b{display:block;font-size:16px;margin:2px 4px 10px}#gs-plus-menu button{width:100%;display:flex;align-items:center;gap:10px;min-height:54px;padding:8px 12px;border:0;border-radius:13px;background:var(--u-bg,#F3EEE3);color:inherit;text-align:left;font:inherit;cursor:pointer;margin-top:6px}#gs-plus-menu button b{flex:1;font-size:14px}#gs-plus-menu small{display:block;font-size:11px;color:var(--u-mid,#685F56)}';
    var ic2 = function (p) { return '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>'; };
    var go = function () { if (!D.body) return D.addEventListener('DOMContentLoaded', go); D.head.appendChild(st); var b = D.createElement('nav'); b.id = 'gs-bar'; b.setAttribute('aria-label', '가록 메뉴');
      b.innerHTML = '<a href="/ledger/">' + ic2('<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-6h4v6"/>') + '<small>오늘</small></a><a href="/ledger/#rec">' + ic2('<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>') + '<small>기록</small></a>'
        + '<a class="gs-plus" data-gs-plus="1" href="/ledger/?gsplus=1" aria-label="기록할 서비스 고르기"><span>' + ic2('<path d="M12 5v14M5 12h14"/>').replace('width="22" height="22"', 'width="28" height="28"') + '</span></a>'
        + '<a href="/ledger/#cal">' + ic2('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>') + '<small>일정</small></a><a href="/ledger/#fam">' + ic2('<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20a6 6 0 0 1 12 0M14 20a4 4 0 0 1 7 0"/>') + '<small>가족</small></a>';
      D.body.appendChild(b);
      var plus = b.querySelector('[data-gs-plus]');
      if (plus) plus.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        var old = D.getElementById('gs-plus-menu'); if (old) { old.remove(); return; }
        var items = [
          ['가계부', '수입 · 지출 · 일정 · 경조사', '/ledger/?gsplus=1'],
          ['반려동물', '건강 · 급여 · 산책 기록', '/pet/?gsplus=1'],
          ['육아', '아이의 하루와 건강 기록', '/baby/?gsplus=1'],
          ['이력서', '경력 · 프로젝트 기록', '/cv/?gsplus=1#/admin'],
          ['스포츠', '운동 · 식사 · 몸 상태 기록', '/workout/?gsplus=1']
        ];
        var menu = D.createElement('div'); menu.id = 'gs-plus-menu'; menu.setAttribute('role', 'dialog'); menu.setAttribute('aria-label', '기록할 서비스 고르기');
        menu.innerHTML = '<b>어디에 기록할까요?</b>' + items.map(function (it) { return '<button type="button" data-gs-href="' + it[2] + '"><b>' + it[0] + '<small>' + it[1] + '</small></b><span aria-hidden="true">›</span></button>'; }).join('');
        D.body.appendChild(menu);
        menu.addEventListener('click', function (ev) { var x = ev.target.closest && ev.target.closest('[data-gs-href]'); if (x) location.href = x.getAttribute('data-gs-href'); });
        menu.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') menu.remove(); });
        setTimeout(function () { function out(ev) { var t = ev.target; if (!menu.contains(t) && !(t.closest && t.closest('[data-gs-plus]'))) { menu.remove(); D.removeEventListener('pointerdown', out, true); } } D.addEventListener('pointerdown', out, true); }, 0);
      });
    };
    go(); })(); return; }
  if (SVC && SVC !== 'senior') {
    if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', installGlobalPlus); else installGlobalPlus();
    try { new MutationObserver(installGlobalPlus).observe(D.documentElement, { childList: true, subtree: true }); } catch (e) {}
  }
  if (SVC && SVC !== 'senior' && /(?:^|[?&])gsplus=1(?:&|$)/.test(location.search)) {
    var gpTries = 0;
    (function openRequestedPlus() {
      var v = D.getElementById('view'), f = D.getElementById('fab');
      var ready = SVC === 'baby' ? !!(v && v.children.length) : !!(f && v && v.children.length);
      if (ready) { try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) {} plusRecord(); return; }
      if (++gpTries < 100) setTimeout(openRequestedPlus, 150);
    })();
  }
  try { if (window.DS_GS_OFF || localStorage.getItem('ds.gs.off') === '1') { window.GS = { on: false, pub: null, keep: function () {}, targets: function () { return []; } }; return; } } catch (e) {}
  if (!SVC) { window.GS = { on: false, pub: function () {} }; return; }
  if (!SVC) { window.GS = { on: false, pub: function () {} }; return; }
  H.classList.add('gs-on', 'gs-' + SVC, 'gs-wait');
  /* 지출 · 돈 화면 잠시 감춤(2026-11-28 대표 「홈페이지랑 서비스 내 지출 관련 내용 잠깐 걷어내자」) — 기록 · 기능 · 저장은 그대로, 다시 켤 때 false */
  var MONEY_OFF = !!window.DS_MONEY_OFF;
  var COL = { pet: '#3C5A73', baby: '#8C4A5E', preg: '#8C4A5E', senior: '#5E7A4C', ledger: '#A8432F' };
  var NAME = { pet: '반려동물', baby: '육아', preg: '태아', senior: '어르신' };
  var HREF = { pet: '/pet/', baby: '/baby/', senior: '/senior/' };
  var QS = { pet: 'care.quick.use', baby: 'baby.quick.use', senior: 'senior.quick.use' };
  var IDQ = { pet: 'pet', baby: 'kid', senior: 'p' };

  /* ---------- 작은 도구 ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function dk(t) { var d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function hm(t) { var d = new Date(t); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function uid() {
    try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (/^sb-.*-auth-token$/.test(k)) { var v = JSON.parse(localStorage.getItem(k) || 'null'), u = v && (v.user || (v.currentSession && v.currentSession.user)); if (u && u.id) return u.id; } } } catch (e) {}
    return 'guest';
  }
  function jget(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
  function jset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  var IC = {
    home: '<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-6h4v6"/>', list: '<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
    cal: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>', fam: '<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.4"/><path d="M3 20a6 6 0 0 1 12 0M14.5 20a4.5 4.5 0 0 1 7-3.7"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>', grid: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
    chev: '<path d="M9 6l6 6-6 6"/>', back: '<path d="M15 6l-6 6 6 6"/>', down: '<path d="M6 9l6 6 6-6"/>',
    paw: '<circle cx="7" cy="9" r="2"/><circle cx="17" cy="9" r="2"/><circle cx="10" cy="5" r="1.7"/><circle cx="14" cy="5" r="1.7"/><path d="M8 16c0-2.5 1.8-4 4-4s4 1.5 4 4-1.8 3-4 3-4-.5-4-3z"/>',
    baby: '<circle cx="12" cy="13" r="7"/><path d="M12 6c0-2 1.5-3 3-3"/><circle cx="9.5" cy="12.5" r=".6"/><circle cx="14.5" cy="12.5" r=".6"/><path d="M10 16c1.2 1 2.8 1 4 0"/>',
    elder: '<circle cx="12" cy="4.5" r="2"/><path d="M12 7v6M8 10h8M12 13l-3 7M12 13l3 7M17 10v10"/>', bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
    pill: '<path d="M10.5 20.5 3.5 13.5a5 5 0 0 1 7-7l7 7a5 5 0 0 1-7 7z"/><path d="m8.5 8.5 7 7"/>', moon: '<path d="M20 13.5A8 8 0 1 1 10.5 4a6.5 6.5 0 0 0 9.5 9.5z"/>',
    bottle: '<path d="M9.5 2.5h5M10.5 2.5v3L8.5 8.5v11a2 2 0 0 0 2 2h3a2 2 0 0 0 2-2v-11l-2-3v-3"/><path d="M8.5 12.5h7"/>', diaper: '<path d="M3 7h18v3a9 9 0 0 1-18 0z"/><path d="M7.5 7v3.5M16.5 7v3.5"/>',
    thermo: '<path d="M14 14.8V4.5a2 2 0 0 0-4 0v10.3a4 4 0 1 0 4 0z"/><path d="M12 11v6"/>', cross: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/>',
    heart: '<path d="M20.5 5.2a5.2 5.2 0 0 0-7.4 0L12 6.3l-1.1-1.1a5.2 5.2 0 0 0-7.4 7.4l8.5 8.5 8.5-8.5a5.2 5.2 0 0 0 0-7.4z"/>', pulse: '<path d="M3 12h4l2.5-5.5 4 11 2.5-5.5H21"/>',
    scale: '<rect x="3.5" y="4" width="17" height="16" rx="4"/><path d="M8.5 10.5a4.5 4.5 0 0 1 7 0"/><path d="m12 10.5 1.6-2"/>', drop: '<path d="M12 3.5s6 6.3 6 10.5a6 6 0 0 1-12 0c0-4.2 6-10.5 6-10.5z"/>',
    book: '<path d="M5 19.5V5.5a2 2 0 0 1 2-2h12v15H7a2 2 0 0 0-2 2z"/><path d="M19 18.5v2.5H7"/>', bowl: '<path d="M3.5 11.5h17a8.5 8.5 0 0 1-17 0z"/><path d="M9 8c0-1.5 1.5-2 1.5-3.5M14 8c0-1.5 1.5-2 1.5-3.5"/>',
    cam: '<path d="M4 8h3.2l1.8-2.8h6l1.8 2.8H20v11H4z"/><circle cx="12" cy="13.5" r="3.3"/>', ruler: '<path d="M4 17 17 4l3 3L7 20z"/><path d="m8.5 12.5 2 2M11.5 9.5l2 2M14.5 6.5l2 2"/>',
  };
  function ic(k, s) { return '<svg width="' + (s || 22) + '" height="' + (s || 22) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (IC[k] || '') + '</svg>'; }
  /* 큰 단추 그림(2026-11-28 대표 「그림이 빠졌다」): 단추 이름 · 기록 종류로 고름 */
  function qic(q, l) {
    var a = String(l || ''), b = String(q || ''), R = [[/방문|visit"?$/, 'home'], [/수유|분유|모유|유축|feed|pump/, 'bottle'], [/이유식|식사|밥|간식|meal|food|quick-add|solid/, 'bowl'], [/기저귀|diaper/, 'diaper'], [/잠|수면|sleep/, 'moon'], [/체온|temp/, 'thermo'],
      [/약|투약|복약|med/, 'pill'], [/병원|진료|접종|검진|clinic|vax|checkup|health|visits/, 'cross'], [/혈압|bp/, 'pulse'], [/몸 상태|건강|body/, 'heart'], [/몸무게|체중|weight/, 'scale'],
      [/혈당|소변|sugar|pee/, 'drop'], [/일기|메모|일지|diary|note/, 'book'], [/사진|앨범|초음파|만삭|scan|bump|album/, 'cam'], [/성장|grow/, 'ruler'], [/산책|walk|대변|poop/, 'paw']];
    for (var i = 0; i < R.length; i++) if (R[i][0].test(a)) return R[i][1];
    for (i = 0; i < R.length; i++) if (R[i][0].test(b)) return R[i][1];
    return 'list';
  }
  function tic(svc, kind) { return ic(svc === 'pet' ? 'paw' : svc === 'senior' ? 'elder' : 'baby', 20); }
  function W(n) { return '₩' + Math.round(+n || 0).toLocaleString('ko-KR'); }
  function toast(m) { var t = D.getElementById('gs-toast'); if (!t) { t = D.createElement('div'); t.id = 'gs-toast'; t.setAttribute('role', 'status'); D.body.appendChild(t); } t.textContent = m; t.classList.add('on'); clearTimeout(t._t); t._t = setTimeout(function () { t.classList.remove('on'); }, 2600); }

  /* ---------- 기기 안 요약(서비스가 남김) ---------- */
  var KEY = 'ds.gs.v1.' + uid();
  function store() { var o = jget(KEY, {}); o.t = o.t || {}; o.cur = o.cur || {}; return o; }
  /* GS.pub(서비스, 대상 번호, { name, sub, kind, pic, tiles:[{l,v,s,q}], chk:[{l,s,a,done}], next:{d,t}, feed:[{t,l,v,g,a}] , cur }) */
  /* 앱 홈 화면 위젯 「돌봄 대상」(2026-11-28 대표 「위젯 새 모양」): 「오늘」 카드와 같은 내용(이름 · 고른 칸 4개 · 다가오는 일)을 앱 안 공간에만 넘김.
     이름 · 기록 종류 · 숫자 · 날짜만 — 메모 · 약 이름은 넣지 않음. 웹 브라우저에서는 DS_WIDGET 이 아무것도 하지 않음 */
  function widgetPut() {
    try {
      if (!(window.DS_WIDGET && DS_WIDGET.on && DS_WIDGET.on())) return;
      var L = targets().slice(0, 6).map(function (t) {
        return { svc: t.svc, id: String(t.id).slice(0, 80), name: String(t.name || '').slice(0, 20), kind: nameOf(t), col: colOf(t),
          tiles: tilesOf(t).slice(0, 4).map(function (x) { return { l: String(x.l || '').slice(0, 12), v: String(x.v || '').slice(0, 14), s: String(x.s || '').slice(0, 16) }; }),
          next: t.next && t.next.d ? { d: t.next.d, t: String(t.next.t || '').slice(0, 20) } : null };
      });
      DS_WIDGET.put('care', { t: L });
    } catch (e) {}
  }
  /* 통계용 14일 칸(2026-11-28 대표 「통계가 하나도 도움이 안 된다」): 서비스가 기록 목록을 넘기면 날마다 합(sum) 또는 그날 마지막 값(last) — 옛날 → 오늘 */
  function days14(list, tf, vf, mode) {
    var out = [], lt = [], base = new Date(new Date().toDateString()).getTime(), i;
    for (i = 0; i < 14; i++) { out.push(mode === 'last' ? null : 0); lt.push(0); }
    (list || []).forEach(function (x) {
      var t = +new Date(tf(x)); if (!isFinite(t)) return;
      var di = Math.round((base - new Date(new Date(t).toDateString()).getTime()) / DAY); if (di < 0 || di > 13) return;
      var k = 13 - di, v = vf(x); if (v == null || v === '' || !isFinite(+v)) return; v = +v;
      if (mode === 'last') { if (out[k] == null || t >= lt[k]) { out[k] = v; lt[k] = t; } } else out[k] += v;
    });
    return out.map(function (v) { return v == null ? null : Math.round(v * 10) / 10; });
  }
  function pub(svc, id, rec) {
    if (!svc || !id || !rec) return;
    try {
      var o = store(); o.t[svc] = o.t[svc] || {};
      var pv = o.t[svc][id] || {}, cut = Date.now() - 31 * DAY;
      var feed = (rec.feed || pv.feed || []).filter(function (x) { return x && x.t >= cut && x.t <= Date.now() + 400 * DAY; }).sort(function (a, b) { return b.t - a.t; }).slice(0, 160)
        .map(function (x) { return { t: +x.t, l: String(x.l || '').slice(0, 24), v: String(x.v || '').slice(0, 40), g: x.g || '', a: String(x.a || '').slice(0, 200) }; });
      o.t[svc][id] = { name: String(rec.name || pv.name || '').slice(0, 30), sub: String(rec.sub == null ? (pv.sub || '') : rec.sub).slice(0, 60), kind: rec.kind || pv.kind || '', pic: rec.pic || pv.pic || '',
        tiles: (rec.tiles || pv.tiles || []).slice(0, 12), stats: (rec.stats || pv.stats || []).slice(0, 6).map(function (m) { return { l: String(m.l || '').slice(0, 12), u: String(m.u || '').slice(0, 8), a: m.a === 'last' ? 'last' : 'sum', d: (m.d || []).slice(-14) }; }), qk: (function () { var st = svc === 'pet' ? 'care.quick.use' : svc === 'senior' ? 'senior.quick.use' : 'baby.quick.use' + (/^preg/.test(rec.kind || pv.kind || '') ? '.preg' : ''), L = []; try { L = window.DS_QUICK && DS_QUICK.items ? DS_QUICK.items(st) : []; } catch (e) {} return (L.length ? L.slice(0, 40).map(function (x) { return [String(x.key).slice(0, 120), String(x.label).slice(0, 24)]; }) : (rec.qk || pv.qk || [])); })(), chk: (rec.chk || pv.chk || []).slice(0, 3), next: rec.next !== undefined ? rec.next : (pv.next || null), feed: feed, groups: rec.groups || pv.groups || null,
        alert: rec.alert !== undefined ? rec.alert : (pv.alert || null), ro: rec.ro ? 1 : 0, at: Date.now() };
      if (rec.cur) o.cur[svc] = id;
      if (rec.gone) delete o.t[svc][id];
      jset(KEY, o); setTimeout(widgetPut, 0);
    } catch (e) {}
  }
  /* 지워진 대상(서비스에서 삭제)은 그 서비스가 남긴 목록(ids)에 없으면 뺌 */
  function keep(svc, ids) { try { var o = store(), m = o.t[svc] || {}; Object.keys(m).forEach(function (id) { if (ids.indexOf(id) < 0) delete m[id]; }); o.full = o.full || {}; o.full[svc] = 1; o.ids = o.ids || {}; o.ids[svc] = ids.map(String).slice(0, 60); jset(KEY, o); setTimeout(widgetPut, 0); } catch (e) {} }   /* full: 그 서비스가 대상 전체를 남겼다는 표시 — 예전 요약으로 빈자리를 채우지 않음 */
  function arch() { return jget('ds.gs.arch.' + uid(), {}) || {}; }
  function setArch(k, on) { var a = arch(); if (on) a[k] = Date.now(); else delete a[k]; jset('ds.gs.arch.' + uid(), a); }
  /* 대상 목록: 서비스가 남긴 요약 + 예전 요약(DS_CROSS · 어르신 요약)으로 빈자리 채움 */
  function targets(withArch) {
    var o = store(), L = [], seen = {}, A = arch();
    var cx = {}; try { cx = JSON.parse(localStorage.getItem('ds.cross.v1') || '{}') || {}; } catch (e) {}
    (window.DS_SENIOR_OFF ? ['pet', 'baby'] : ['pet', 'baby', 'senior']).forEach(function (svc) { var m = o.t[svc] || {}; Object.keys(m).forEach(function (id) { var r = m[id]; if (!r || !r.name) return; seen[svc + ':' + id] = 1; var t = Object.assign({ svc: svc, id: id, k: svc + ':' + id }, r), c = (cx[svc] || {})[id];
      if (c) { if (c.name && /^(반려동물|아기|태아|어르신|우리 아이)$/.test(t.name)) t.name = c.name; if (!t.pic && c.pic) t.pic = c.pic; if (!t.next && c.hb && c.hb.length) { var h0 = c.hb.filter(function (x) { return (x.e || x.d) >= dk(Date.now()); })[0]; if (h0) t.next = { d: h0.d < dk(Date.now()) ? dk(Date.now()) : h0.d, t: h0.t || '건강 일정' }; } }
      L.push(t); }); });
    try { var c = JSON.parse(localStorage.getItem('ds.cross.v1') || '{}') || {};
      ['pet', 'baby'].forEach(function (svc) { var m = c[svc] || {}; Object.keys(m).forEach(function (id) { var r = m[id]; if (!r || !r.name || seen[svc + ':' + id] || !r.at || Date.now() - r.at > 120 * DAY) return; if (o.full && o.full[svc] && o.ids && o.ids[svc] && o.ids[svc].indexOf(String(id)) < 0) return;   /* 2026-11-28 「탄 · 비키 어디 갔어」: 서비스가 남긴 전체 목록에 있는 대상은 숫자를 아직 못 남겼어도 보임 — 목록에 없는(지운) 대상만 뺌 */   /* 2026-11-28 「같은 아이가 두 번 · 비키처럼 다르게」: 그 서비스가 이 기기에 목록을 남겼으면 예전 요약은 쓰지 않음(지운 대상이 되살아나지 않게) */ seen[svc + ':' + id] = 1;
        var d = (r.days || {})[dk(Date.now())] || {};
        L.push({ svc: svc, id: id, k: svc + ':' + id, name: r.name, kind: r.kind || '', pic: r.pic || '', sub: '', tiles: svc === 'pet' ? [{ l: '산책', v: (d.w || 0) + '분', s: (d.wn || 0) + '회' }, { l: '오늘 기록', v: (d.n || 0) + '건' }] : r.kind === 'preg' ? [{ l: '오늘 기록', v: (d.n || 0) + '건' }] : [{ l: '수유', v: (d.f || 0) + '회' }, { l: '잠', v: (d.sl || 0) + '시간' }], chk: [], feed: [], at: r.at }); }); });
    } catch (e) {}
    if (!window.DS_SENIOR_OFF) try { var s = jget('ds.senior.sum.' + uid(), {}) || {}; (s.ppl || []).filter(function (p) { return !(o.full && o.full.senior && o.ids && o.ids.senior && p && o.ids.senior.indexOf(String(p.id)) < 0); }).forEach(function (p) { if (!p || !p.id || seen['senior:' + p.id]) return; seen['senior:' + p.id] = 1;
      L.push({ svc: 'senior', id: p.id, k: 'senior:' + p.id, name: p.name || '어르신', sub: '', tiles: [{ l: '혈압', v: p.bp || '—' }, { l: '이번 주 기록', v: (p.wk || 0) + '건' }], next: p.next && p.next[0] ? { d: p.next[0].d, t: '병원 일정' } : null, chk: [], feed: [], at: s.at || 0 }); }); } catch (e) {}
    var ord = jget('ds.gs.ord.' + uid(), []) || [], rank = function (t) { var i = ord.indexOf(t.k); return i < 0 ? 999 : i; }, so = { pet: 0, baby: 1, senior: 2 };
    L.sort(function (a, b) { return rank(a) - rank(b) || so[a.svc] - so[b.svc] || String(a.name).localeCompare(String(b.name), 'ko'); });
    return L.filter(function (t) { return withArch ? true : !A[t.k]; });
  }
  function colOf(t) { return COL[t.kind === 'preg' || t.kind === 'pregdad' ? 'preg' : t.svc] || COL.ledger; }
  function nameOf(t) { return t.kind === 'preg' || t.kind === 'pregdad' ? '태아' : NAME[t.svc]; }
  /* 올린 사이트(/kr/… · 돌봄은 /kr/care/…)에서는 주소 앞에 언어 · care 를 붙여 옛 주소 · 404 를 거치지 않게(scripts/rename-services.js 와 짝) */
  var LANG = (/^\/(kr|en)\//.exec(P) || [])[1] || '';
  function U(h) {
    if (!LANG || typeof h !== 'string' || h.charAt(0) !== '/' || h.charAt(1) === '/') return h;
    if (!/^\/(kr|en)\//.test(h)) h = '/' + LANG + h;
    return h.replace(/^\/(kr|en)\/(pet|baby|senior)(?=[\/?#]|$)/, '/$1/care/$2').replace(/^\/(kr|en)\/ledger(?=[\/?#]|$)/, '/$1/home');
  }
  function hrefOf(t, extra) { return HREF[t.svc] + '?' + IDQ[t.svc] + '=' + encodeURIComponent(t.id) + (extra ? '&' + extra : ''); }
  function moneyOf(t) {
    var s = jget('ds.who.sum.' + uid(), {}) || {}, ym = dk(Date.now()).slice(0, 7);
    if (!s.ym) return null; if (s.ym !== ym || !s.by) s = { by: {} };
    var k = (t.svc === 'senior' ? 'parent' : t.svc) + ':' + t.id; return { a: +s.by[k] || 0, k: k };
  }

  /* ---------- 모양 ---------- */
  function css() {
    if (D.getElementById('gs-css')) return;
    var st = D.createElement('style'); st.id = 'gs-css';
    st.textContent = [
      'html.gs-on{--gs-bar:calc(66px + env(safe-area-inset-bottom,0px))}',
      '.gs-mets{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:4px}@media (max-width:360px){.gs-mets{grid-template-columns:1fr}}.gs-met{display:flex;flex-direction:column;gap:3px;padding:14px;border-radius:18px;background:var(--u-surf,#FBF8F2);border:1px solid var(--u-hair,rgba(31,27,22,.12));min-width:0}.gs-met .l{font-size:13px;font-weight:700;color:var(--u-mid)}.gs-met .l small{font-weight:500}.gs-met b{font-size:22px;color:var(--c);letter-spacing:-.02em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.gs-met .s{font-size:12px;color:var(--u-mid);min-height:16px}.gs-met .br{display:flex;align-items:flex-end;gap:4px;height:38px;margin-top:6px}.gs-met .br i{flex:1;border-radius:4px;background:var(--c)}',
      '.gs-allrow{display:flex;justify-content:center;flex-wrap:wrap;gap:2px 14px}.gs-allrow>.gs-all{width:auto}',
      /* 기록 · 통계의 대상 고르기: 프로필 사진 + 이름, 모두 보이게 줄 바꿈(2026-11-28 대표 「기준이 뭐여 · 프로필 어디 갔고」) */
      '.gs-chips:has(.gs-pchip){flex-wrap:wrap;overflow:visible}.gs-pchip{display:inline-flex;align-items:center;gap:7px;padding-left:5px!important}.gs-pchip .pa{width:26px;height:26px;border-radius:50%;overflow:hidden;flex:none;display:flex;align-items:center;justify-content:center;background:var(--c);color:#fff}.gs-pchip .pa img{width:100%;height:100%;object-fit:cover}.gs-pchip .pa svg{width:15px;height:15px}',
      /* 실시간 문의 단추는 하단바 위로(2026-11-28 대표 「메신저 마크가 가림」) · 창이 열리면 숨김 */
      'html.gs-on #ds-chat-btn{bottom:calc(var(--gs-bar) + 12px + var(--ds-chat-lift,0px))!important}html.gs-on #ds-chat{bottom:calc(var(--gs-bar) + 64px + var(--ds-chat-lift,0px))!important;max-height:calc(100dvh - var(--gs-bar) - 90px)}html.gs-over #ds-chat-btn{display:none!important}',
      /* 앱에서 내려 볼 때 글자가 상태 표시줄(시계 · 배터리) 밑으로 겹치지 않게 그 자리를 바탕색으로 덮음 */
      'html.gs-on body::before{content:"";position:fixed;left:0;right:0;top:0;height:env(safe-area-inset-top,0px);background:var(--u-bg,#F3EEE3);z-index:2147482500;pointer-events:none}',
      /* 예전 탭 · 떠 있는 기록 단추 · 서비스 바꾸기 줄 숨김(기능은 그대로) */
      'html.gs-on #ds-vfab,html.gs-on nav#tabs.tabs,html.gs-on #ds-tabs,html.gs-on #mobileNav,html.gs-on .mobile-bar,html.gs-on #fab,html.gs-on .fab{display:none!important}',
      'html.gs-on body{padding-bottom:calc(var(--gs-bar) + 16px)!important}',
      /* 로딩: 스켈레톤만 */
      '#gs-skel{position:fixed;inset:0;z-index:2147483000;background:var(--u-bg,#F3EEE3);padding:max(18px,env(safe-area-inset-top)) 16px 0;display:none;flex-direction:column;gap:14px;max-width:600px;margin:0 auto}',
      'html.gs-wait #gs-skel{display:flex}',
      '#gs-skel i{display:block;border-radius:18px;background:linear-gradient(90deg,rgba(31,27,22,.06),rgba(31,27,22,.11),rgba(31,27,22,.06));background-size:200% 100%;animation:gssk 1.2s linear infinite}',
      '@keyframes gssk{to{background-position:-200% 0}}@media (prefers-reduced-motion:reduce){#gs-skel i{animation:none}}',
      /* 하단바 */
      '#gs-bar{position:fixed;left:0;right:0;bottom:0;z-index:40;display:flex;align-items:stretch;background:var(--u-surf,#FBF8F2);border-top:1px solid var(--u-hair,rgba(31,27,22,.12));padding:0 max(6px,calc((100vw - 560px) / 2)) env(safe-area-inset-bottom,0px);height:var(--gs-bar);box-sizing:border-box;box-shadow:0 -8px 20px -16px rgba(31,27,22,.4)}',
      '#gs-bar>a,#gs-bar>button{all:unset;flex:1 1 0;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;color:var(--u-mid,#685F56);font-size:12.5px;font-weight:600;cursor:pointer;-webkit-tap-highlight-color:transparent;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '#gs-bar>a.on{color:var(--u-acc,#A8432F);font-weight:800}',
      'html.gs-over #gs-bar,html.gs-over #gs-two,html.gs-over #gs-dim{display:none!important}html.gs-over body{padding-bottom:0!important}',
      '#gs-bar>a:focus-visible,#gs-bar>button:focus-visible{outline:2px solid var(--u-ink);outline-offset:-4px;border-radius:12px}',
      '#gs-bar>.gs-plus{flex:0 0 76px;position:relative;overflow:visible}',
      '#gs-bar>.gs-plus>span{position:absolute;left:50%;top:-22px;transform:translateX(-50%);width:60px;height:60px;border-radius:50%;background:var(--u-acc,#A8432F);color:#FBF8F2;display:flex;align-items:center;justify-content:center;box-shadow:0 8px 18px -6px rgba(168,67,47,.55),0 0 0 4px var(--u-surf,#FBF8F2);transition:transform .15s}',
      '#gs-bar>.gs-plus:active>span{transform:translateX(-50%) scale(.94)}',
      'html.gs-plus-open #gs-bar>.gs-plus>span{background:var(--u-ink,#1F1B16)}',
      '@media (max-width:340px){#gs-bar>a{font-size:11.5px}#gs-bar>.gs-plus{flex-basis:66px}}',
      /* 아래에 떠 있는 안내 · 알림(홈 화면 추가 카드 등)은 하단바 · 가운데 + 위로(2026-11-28 대표 「불안정한 디자인」 — + 윗부분이 카드에 가려짐) */
      'html.gs-on .lvi-wrap,html.gs-on #os-toast,html.gs-on .sync-fail,html.gs-on #h-selbar,html.gs-on #ds-fb,html.gs-on .mac{bottom:calc(var(--gs-bar) + 34px)!important}',
      '@media (max-width:360px){html[data-ds-fs="3"] #gs-bar>a>small{display:none}}',
      /* 창 */
      '#gs-dim{position:fixed;inset:0;z-index:41;background:rgba(31,27,22,.42);display:none}#gs-dim.on{display:block}',
      '#gs-sh{position:fixed;left:0;right:0;bottom:var(--gs-bar);z-index:42;max-height:calc(100dvh - var(--gs-bar) - 40px);overflow:auto;background:var(--u-surf,#FBF8F2);border-radius:24px 24px 0 0;padding:18px 16px 18px;box-sizing:border-box;display:none;max-width:600px;margin:0 auto;box-shadow:0 -10px 30px -10px rgba(31,27,22,.25)}',
      '#gs-sh.on{display:block}#gs-sh .hd{display:flex;align-items:center;gap:8px;margin-bottom:12px}#gs-sh .hd b{flex:1;font-size:17px}',
      '#gs-sh .x{all:unset;width:34px;height:34px;border-radius:50%;border:1px solid var(--u-hair2);display:flex;align-items:center;justify-content:center;cursor:pointer}',
      '.gs-lbl{font-size:13px;font-weight:700;color:var(--u-mid);margin:14px 2px 8px}',
      '.gs-row{all:unset;box-sizing:border-box;width:100%;display:flex;align-items:center;gap:10px;min-height:52px;padding:8px 12px;border-radius:14px;background:var(--u-bg,#F3EEE3);border:1px solid var(--u-hair);cursor:pointer;margin-bottom:8px}',
      '.gs-row .av{flex:none;width:34px;height:34px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:#fff;overflow:hidden}.gs-row .av img{width:100%;height:100%;object-fit:cover}',
      '.gs-row .tx{flex:1;min-width:0;display:flex;flex-direction:column}.gs-row .tx b{font-size:14.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.gs-row .tx small{font-size:13px;color:var(--u-mid);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.gs-chips{display:flex;gap:6px;flex-wrap:wrap}.gs-chip{all:unset;box-sizing:border-box;height:36px;padding:0 14px;border-radius:18px;border:1px solid var(--u-hair2);background:var(--u-surf);font-size:13.5px;font-weight:700;display:inline-flex;align-items:center;gap:6px;cursor:pointer;white-space:nowrap;max-width:100%;overflow:hidden;text-overflow:ellipsis}',
      '.gs-chip.on{background:var(--c,var(--u-ink));border-color:var(--c,var(--u-ink));color:#fff}.gs-chip i{width:8px;height:8px;border-radius:50%;background:var(--c)}.gs-chip.on i{background:#fff}',
      '.gs-four{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}',
      '.gs-four>button{all:unset;box-sizing:border-box;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:12px 4px;min-height:84px;border-radius:18px;background:var(--u-surf);border:1px solid var(--u-hair);cursor:pointer;font-size:13.5px;font-weight:700;text-align:center;word-break:keep-all}',
      '.gs-four>button>i{width:38px;height:38px;border-radius:12px;background:var(--c);color:#fff;display:flex;align-items:center;justify-content:center}.gs-four>button:active{transform:scale(.97)}',
      '.gs-all{all:unset;display:block;text-align:center;font-size:13.5px;font-weight:700;color:var(--u-mid);padding:10px;cursor:pointer;margin:2px auto}',
      '.gs-ql{display:flex;align-items:center;gap:8px;height:56px;border-radius:28px;border:2px solid var(--u-acc);background:var(--u-surf);padding:0 6px 0 18px}',
      '.gs-ql input{all:unset;flex:1;min-width:0;font-size:16px}.gs-ql button{all:unset;flex:none;width:44px;height:44px;border-radius:50%;background:var(--u-acc);color:#FBF8F2;display:flex;align-items:center;justify-content:center;cursor:pointer}',
      '#gs-two{position:fixed;left:0;right:0;bottom:calc(var(--gs-bar) + 26px);z-index:42;display:none;flex-direction:column;align-items:center;gap:12px;pointer-events:none}#gs-two.on{display:flex}',
      '#gs-two button{all:unset;pointer-events:auto;box-sizing:border-box;width:min(280px,80vw);height:60px;border-radius:30px;background:var(--u-surf);box-shadow:0 10px 26px -10px rgba(31,27,22,.45);display:flex;align-items:center;gap:12px;padding:0 10px;font-size:16px;font-weight:800;cursor:pointer}',
      '#gs-two button>span{width:44px;height:44px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:#fff}',
      /* 「오늘」 */
      '#gs-view{display:none;max-width:600px;margin:0 auto;padding:6px 16px 20px;box-sizing:border-box}html.gs-v #gs-view{display:block}html.gs-v #view,html.gs-v #spbar{display:none!important}',
      '.gs-th{display:flex;align-items:center;gap:8px;margin:8px 2px 12px}.gs-th b{flex:1;font-size:15px}',
      '.gs-seg{display:inline-flex;padding:3px;border-radius:20px;border:1px solid var(--u-hair2);background:var(--u-surf)}.gs-seg button{all:unset;height:32px;padding:0 14px;border-radius:16px;font-size:13.5px;font-weight:700;cursor:pointer;color:var(--u-mid)}.gs-seg button.on{background:var(--u-ink);color:#FBF8F2}',
      '.gs-seg.w{display:flex}.gs-seg.w button{flex:1;text-align:center}',
      '.gs-blk{background:var(--u-surf);border:1px solid var(--u-hair);border-top:5px solid var(--c);border-radius:20px;padding:14px;margin-bottom:12px;display:flex;flex-direction:column;gap:10px}',
      '.gs-bh{display:flex;align-items:center;gap:10px}.gs-av{flex:none;width:42px;height:42px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:var(--c);background:color-mix(in srgb,var(--c) 14%,transparent);overflow:hidden}.gs-av img{width:100%;height:100%;object-fit:cover}',
      '.gs-bh .tx{flex:1;min-width:0;display:flex;flex-direction:column}.gs-bh .tx b{font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.gs-bh .tx small{font-size:13px;color:var(--u-mid);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.gs-go{all:unset;flex:none;height:32px;padding:0 12px;border-radius:16px;background:var(--c);color:#fff;font-size:13px;font-weight:800;display:inline-flex;align-items:center;gap:2px;cursor:pointer;white-space:nowrap}',
      '.gs-alert{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:8px;padding:10px 12px;border-radius:14px;background:#FFF6EC;border:1px solid #E7C9A6;cursor:pointer;font-size:13.5px}.gs-alert>i{flex:none;width:20px;height:20px;border-radius:50%;background:#B5652E;color:#fff;font-style:normal;font-weight:800;font-size:13px;display:flex;align-items:center;justify-content:center}.gs-alert>span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gs-tiles{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}',
      '.gs-tile{all:unset;box-sizing:border-box;min-width:0;display:flex;flex-direction:column;gap:2px;padding:9px 8px;border-radius:14px;background:var(--u-bg,#F3EEE3);border:1px solid var(--u-hair);cursor:pointer}',
      '.gs-tile .tl{display:flex;align-items:center;justify-content:space-between;gap:4px}.gs-tile .tl{align-items:flex-start}.gs-tile .tl span{font-size:13px;line-height:17px;color:var(--u-mid);word-break:keep-all;overflow-wrap:anywhere}',
      '.gs-tile .tl em{flex:none;width:18px;height:18px;line-height:18px!important;font-size:14px!important;border-radius:50%;background:var(--u-acc);color:#FBF8F2;font-style:normal;font-weight:800;font-size:15px;line-height:20px;text-align:center}',
      '.gs-tile b{font-size:18px;color:var(--c);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.gs-tile small{font-size:12.5px;color:var(--u-mid);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      'html[data-ds-fs="2"] .gs-tiles,html[data-ds-fs="3"] .gs-tiles{grid-template-columns:repeat(2,minmax(0,1fr))}html[data-ds-fs="2"] .gs-four,html[data-ds-fs="3"] .gs-four{grid-template-columns:repeat(2,minmax(0,1fr))}@media (max-width:340px){.gs-tiles{grid-template-columns:repeat(2,minmax(0,1fr))}}',
      '.gs-ck{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:14px;border:1px solid var(--u-hair);background:var(--u-bg);cursor:pointer}.gs-ck>i{flex:none;width:22px;height:22px;border-radius:50%;border:2px solid var(--u-hair2)}.gs-ck.on>i{background:var(--c);border-color:var(--c)}.gs-ck .tx{flex:1;min-width:0;display:flex;flex-direction:column}.gs-ck b{font-size:14px}.gs-ck small{font-size:13px;color:var(--u-mid)}',
      '.gs-nx{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:14px;border:1px solid var(--u-hair);font-size:14px}.gs-nx>b{color:var(--c);flex:none}.gs-nx>span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gs-mn{display:flex;align-items:center;gap:8px;padding:10px 12px;border-radius:14px;border:1px dashed var(--u-hair2);font-size:13px;color:var(--u-mid)}.gs-mn>a{all:unset;cursor:pointer}.gs-mn>a.v{margin-left:auto;font-weight:800;color:var(--u-ink);font-size:15px}.gs-mn>a.p{font-weight:800;color:var(--u-acc)}',
      '.gs-sum{display:flex;align-items:center;gap:8px;font-size:13.5px;color:var(--u-mid)}.gs-sum>span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.gs-sum>button{all:unset;font-weight:700;color:var(--u-ink);cursor:pointer;display:inline-flex;align-items:center;gap:2px;white-space:nowrap}',
      '.gs-badge{flex:none;height:22px;padding:0 8px;border-radius:11px;background:#FFF6EC;border:1px solid #E7C9A6;color:#B5652E;font-weight:800;font-size:12.5px;display:inline-flex;align-items:center}',
      '.gs-add{all:unset;box-sizing:border-box;display:block;width:100%;text-align:center;padding:16px;border-radius:18px;border:1.5px dashed var(--u-acc);color:var(--u-acc);font-weight:800;font-size:14.5px;cursor:pointer}',
      '.gs-addrow{display:grid;grid-template-columns:1fr 1fr;gap:8px}#gs-view .gs-row .gs-edit{padding:0 11px;height:34px}.gs-add.gs-mng{border-style:solid;border-color:var(--u-hair2);color:var(--u-ink2)}',
      '.gs-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-bottom:12px}',
      '.gs-card{all:unset;box-sizing:border-box;min-width:0;display:flex;flex-direction:column;gap:4px;padding:14px;border-radius:18px;background:var(--u-surf);border:1px solid var(--u-hair);border-top:5px solid var(--c);cursor:pointer}',
      '.gs-card .tp{display:flex;align-items:center;gap:8px}.gs-card .tp .gs-av{width:32px;height:32px}.gs-card .tp>span{display:flex;flex-direction:column;min-width:0}.gs-card .tp b{font-size:14.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.gs-card .tp small{font-size:12.5px;color:var(--c);font-weight:700}',
      '.gs-card>b{font-size:19px;color:var(--c);margin-top:6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.gs-card>small{font-size:13px;color:var(--u-mid);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.gs-empty{display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center;padding:24px 6px 12px}.gs-empty b{font-size:21px}.gs-empty span{font-size:13.5px;color:var(--u-mid)}',
      '.gs-pick{all:unset;box-sizing:border-box;width:100%;display:flex;align-items:center;gap:12px;min-height:64px;padding:0 14px;border-radius:18px;background:var(--u-surf);border:1px solid var(--u-hair);border-left:5px solid var(--c);cursor:pointer;margin-bottom:10px;font-size:16px;font-weight:800}.gs-pick>.gs-av{width:40px;height:40px}.gs-pick>span:nth-child(2){flex:1}',
      '.gs-hint{display:flex;flex-direction:column;align-items:center;gap:8px;padding:16px 10px;border-radius:16px;border:1.5px dashed var(--u-hair2);text-align:center;font-size:13.5px;color:var(--u-mid)}.gs-hint button{all:unset;height:38px;padding:0 16px;border-radius:19px;background:var(--c,var(--u-acc));color:#FBF8F2;font-size:13.5px;font-weight:800;cursor:pointer}',
      /* 기록 목록 */
      '.gs-dh{display:flex;justify-content:space-between;align-items:center;margin:16px 2px 8px;font-size:13.5px;color:var(--u-mid)}.gs-dh b{color:var(--u-ink);font-size:14px}',
      '.gs-li{all:unset;box-sizing:border-box;width:100%;display:flex;align-items:center;gap:10px;min-height:56px;padding:8px 12px;border-radius:14px;background:var(--u-surf);border:1px solid var(--u-hair);margin-bottom:8px;cursor:pointer}',
      '.gs-li>time{flex:none;width:44px;font-size:13px;color:var(--u-mid);font-variant-numeric:tabular-nums}.gs-li>i{flex:none;width:9px;height:9px;border-radius:50%;background:var(--c)}.gs-li>.gs-av{width:30px;height:30px}',
      '.gs-li .tx{flex:1;min-width:0;display:flex;flex-direction:column}.gs-li b{font-size:14.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.gs-li small{font-size:13px;color:var(--u-mid);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.gs-li>em{font-style:normal;color:var(--u-mid)}',
      '.gs-upr{gap:12px;padding:8px 14px 8px 10px}.gs-li>em.gs-dd{flex:none;min-width:60px;height:30px;padding:0 8px;box-sizing:border-box;border-radius:15px;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:800;color:var(--c);background:color-mix(in srgb,var(--c) 13%,var(--u-surf,#FBF8F2));font-variant-numeric:tabular-nums;white-space:nowrap}',
      '.gs-more{all:unset;display:block;text-align:center;padding:12px;font-size:13.5px;font-weight:700;color:var(--u-mid);cursor:pointer;width:100%}',
      /* 대상 화면 머리 */
      '#gs-top{max-width:600px;margin:0 auto;padding:max(12px,env(safe-area-inset-top)) 16px 4px;box-sizing:border-box;display:flex;flex-direction:column;gap:12px}',
      '.gs-nav{display:flex;align-items:center;gap:8px}.gs-back{all:unset;height:36px;padding:0 14px 0 8px;border-radius:18px;border:1px solid var(--u-hair2);background:var(--u-surf);font-size:14px;font-weight:700;display:inline-flex;align-items:center;gap:2px;cursor:pointer}',
      '.gs-tag{margin-left:auto;height:28px;padding:0 12px;border-radius:14px;background:var(--c);color:#fff;font-size:13px;font-weight:800;display:inline-flex;align-items:center}',
      '.gs-prof{display:flex;align-items:center;gap:12px}.gs-prof .gs-av{width:54px;height:54px}.gs-prof .tx{flex:1;min-width:0;display:flex;flex-direction:column}.gs-prof .tx b{font-size:21px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.gs-prof .tx small{font-size:13.5px;color:var(--u-mid);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.gs-edit{all:unset;flex:none;height:36px;padding:0 14px;border-radius:18px;border:1px solid var(--u-hair2);background:var(--u-surf);font-size:13.5px;font-weight:700;cursor:pointer}',
      '.gs-links{display:flex;gap:8px;justify-content:center}.gs-links button{all:unset;font-size:13.5px;font-weight:700;color:var(--u-mid);padding:6px 8px;cursor:pointer}',
      /* 대상 화면에서 서비스 첫 화면의 겹치는 부분은 숨김(기능 · 기록은 그대로) */
      'html.gs-t.gs-home:not(.gs-dash) #view>*:not(#gs-list),html.gs-t.gs-home:not(.gs-dash) .wrap#view>*:not(#gs-list){display:none!important}',
      'html.gs-t #ds-cbar,html.gs-t #ds-cbar-sp,html.gs-t #sf-petbar,html.gs-t header.top,html.gs-t #kidbar,html.gs-t #spbar,html.gs-t .topbar,html.gs-t .rail{display:none!important}',
      'html.gs-t .main{margin-left:0!important}',
      '#gs-list{width:100%;max-width:568px;margin:0 auto;padding:0;box-sizing:border-box;align-self:center}',
      'html.gs-ledger:not(.gs-today) body{padding-top:env(safe-area-inset-top,0px)!important}html.gs-ledger:not(.gs-today) header.top,html.gs-ledger #spbar{display:none!important}',
      'html.gs-ledger header.top .gl-bar,html.gs-ledger header.top .gl-dot{display:none!important}',
      '#gs-toast{position:fixed;left:50%;bottom:calc(var(--gs-bar) + 18px);transform:translateX(-50%) translateY(20px);opacity:0;z-index:2147483001;background:var(--u-ink);color:#FBF8F2;padding:12px 18px;border-radius:14px;font-size:14px;transition:.2s;pointer-events:none;max-width:86vw}#gs-toast.on{opacity:1;transform:translateX(-50%)}'
    ].join('\n');
    (D.head || H).appendChild(st);
  }
  css();
  function skel() {
    if (D.getElementById('gs-skel')) return;
    var s = D.createElement('div'); s.id = 'gs-skel'; s.setAttribute('aria-busy', 'true'); s.setAttribute('aria-label', '불러오는 중');
    s.innerHTML = '<i style="height:40px;width:50%"></i><i style="height:150px"></i><i style="height:84px"></i><i style="height:84px"></i><i style="height:120px"></i>';
    (D.body || H).appendChild(s);
  }
  if (D.body) skel(); else D.addEventListener('DOMContentLoaded', skel);
  var readyT0 = Date.now();
  function done() { H.classList.remove('gs-wait'); if (SVC === 'ledger') { try { if (window.DS_LOADER) DS_LOADER.hide(); } catch (e) {} } }
  setTimeout(done, 6000);   /* 어떤 경우에도 6초 뒤에는 화면을 보임 */

  /* ---------- 하단바 ---------- */
  var VIEW = 'today';
  function bar() {
    var b = D.getElementById('gs-bar'); if (!b) { b = D.createElement('nav'); b.id = 'gs-bar'; b.setAttribute('aria-label', '가록 메뉴'); D.body.appendChild(b); }
    var on = SVC === 'ledger' ? VIEW : 'rec';
    function a(k, href, icn, t) { return '<a href="' + href + '" data-gs-tab="' + k + '"' + (on === k ? ' class="on" aria-current="page"' : '') + '>' + ic(icn) + '<small>' + t + '</small></a>'; }
    b.innerHTML = a('today', '/ledger/', 'home', '오늘') + a('rec', '/ledger/#rec', 'list', '기록')
      + '<button type="button" class="gs-plus" data-gs-plus="1" aria-label="기록하기"><span>' + ic(H.classList.contains('gs-plus-open') ? 'x' : 'plus', 28) + '</span></button>'
      + a('cal', '/ledger/#cal', 'cal', '일정') + a('fam', '/ledger/#fam', 'fam', '가족');
  }

  /* ---------- 창 ---------- */
  function dim(on) { var d = D.getElementById('gs-dim'); if (!d) { d = D.createElement('div'); d.id = 'gs-dim'; d.setAttribute('data-gs-close', '1'); D.body.appendChild(d); } d.classList.toggle('on', !!on); }
  function closeAll() {
    var s = D.getElementById('gs-sh'); if (s) { s.classList.remove('on'); restoreQa(); }
    var t = D.getElementById('gs-two'); if (t) t.classList.remove('on');
    dim(false); H.classList.remove('gs-plus-open'); bar();
  }
  function sheet(title, body) {
    var s = D.getElementById('gs-sh'); if (!s) { s = D.createElement('div'); s.id = 'gs-sh'; s.setAttribute('role', 'dialog'); s.setAttribute('aria-modal', 'true'); D.body.appendChild(s); }
    s.setAttribute('aria-label', title);
    s.innerHTML = '<div class="hd"><b>' + esc(title) + '</b><button type="button" class="x" data-gs-close="1" aria-label="닫기">' + ic('x', 18) + '</button></div>' + body;
    s.classList.add('on'); dim(true); H.classList.add('gs-plus-open'); bar();
    return s;
  }

  /* 가운데 +: 「오늘」에서는 두 갈래, 대상 화면에서는 한 줄 기록 창 바로 */
  function plus() {
    if (H.classList.contains('gs-plus-open')) return closeAll();
    if (SVC !== 'ledger') return oneLine();
    var t = D.getElementById('gs-two'); if (!t) { t = D.createElement('div'); t.id = 'gs-two'; D.body.appendChild(t); }
    var L = targets();
    t.innerHTML = '<button type="button" data-gs-pick="1"><span style="background:#3C5A73">' + ic('grid', 22) + '</span>골라서 기록</button>'
      + '<button type="button" data-gs-one="1"><span style="background:var(--u-acc)">' + ic('mic', 22) + '</span>한 줄로 기록</button>';
    if (L.length === 1) t.firstChild.lastChild.textContent = L[0].name + ' 기록';
    t.classList.add('on'); dim(true); H.classList.add('gs-plus-open'); bar();
  }
  /* 한 줄 기록: 이 화면의 한 줄 기록 칸(#ds-qa-slot — 각 서비스가 그리는 것)을 창으로 옮겨 그대로 씀 */
  var QA_HOME = null;
  function restoreQa() { if (!QA_HOME) return; try { var f = D.getElementById('ds-qa-slot'); if (f && QA_HOME.parent && QA_HOME.parent.isConnected) QA_HOME.parent.insertBefore(f, QA_HOME.next && QA_HOME.next.parentNode === QA_HOME.parent ? QA_HOME.next : null); } catch (e) {} QA_HOME = null; }
  function oneLine(focusMic) {
    var t = D.getElementById('gs-two'); if (t) t.classList.remove('on');
    var L = targets(), now = nowList();
    var s = sheet('무엇을 기록할까요?', '<div id="gs-qa-at"></div>'
      + (now.length ? '<div class="gs-lbl">지금 자주</div>' + now.map(function (x) { return '<button type="button" class="gs-row" data-gs-go="' + esc(x.href) + '"><span class="av" style="background:' + x.c + '">' + tic(x.svc) + '</span><span class="tx"><b>' + esc(x.t) + '</b>' + (x.s ? '<small>' + esc(x.s) + '</small>' : '') + '</span>' + ic('chev', 18) + '</button>'; }).join('') : '')
      + (SVC === 'ledger' && L.length ? '<div class="gs-lbl">또는 대상 고르기</div><div class="gs-chips">' + L.map(function (x, i) { return '<button type="button" class="gs-chip gs-pchip" style="--c:' + colOf(x) + '" data-gs-tgt="' + esc(x.k) + '">' + '<span class="pa">' + (x.pic ? '<img src="' + esc(x.pic) + '" alt="">' : tic(x.svc)) + '</span>' + esc(x.name) + '</button>'; }).join('') + (MONEY_OFF ? '' : '<button type="button" class="gs-chip" data-gs-money="1"><i style="--c:var(--u-acc)"></i>우리 집 돈</button>') + '</div><div id="gs-tfour"></div>' : ''));
    var slot = D.getElementById('ds-qa-slot'), at = D.getElementById('gs-qa-at');
    if (slot && at) { QA_HOME = { parent: slot.parentNode, next: slot.nextSibling }; at.appendChild(slot); var i = D.getElementById('ds-qa-in'); if (i) setTimeout(function () { try { i.focus(); } catch (e) {} }, 60); }
    else if (at) at.innerHTML = '<div class="gs-hint">한 줄 기록은 이 화면을 다 불러온 뒤에 쓸 수 있습니다.</div>';
    if (focusMic && window.DS_VOICE && DS_VOICE.can && DS_VOICE.can()) try { DS_VOICE.start(); } catch (e) {}
    return s;
  }
  /* 지금 자주: 이 시간대에 이 기기에서 자주 남긴 기록(대상 이름 + 종류). 대상이 남긴 기록 목록에서 셈 */
  function nowList() {
    var h = new Date().getHours(), C = {}, out = [];
    targets().forEach(function (t) { (t.feed || []).forEach(function (f) { var fh = new Date(f.t).getHours(); if (Math.abs(fh - h) > 1 || !f.l) return; var k = t.k + '|' + f.l; if (!C[k]) C[k] = { n: 0, t: t, l: f.l, last: f }; C[k].n++; if (f.t > C[k].last.t) C[k].last = f; }); });
    Object.keys(C).map(function (k) { return C[k]; }).filter(function (x) { return x.n >= 2; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 3).forEach(function (x) {
      var q = (x.t.tiles || []).filter(function (tl) { return tl.l === x.l && tl.q; })[0];
      out.push({ svc: x.t.svc, c: colOf(x.t), t: x.t.name + ' ' + x.l, s: x.last.v ? '지난번 ' + x.last.v : '', href: hrefOf(x.t, q ? 'gq=' + encodeURIComponent(q.q) + '&from=' + (SVC === 'ledger' ? 'today' : 't') : '') });
    });
    return out;
  }
  function pickSheet() {
    var t = D.getElementById('gs-two'); if (t) t.classList.remove('on');
    var L = targets();
    if (!L.length) { closeAll(); return firstRun(); }
    sheet('누구의 기록인가요?', L.map(function (x) { return '<button type="button" class="gs-row" data-gs-tgt="' + esc(x.k) + '"><span class="av" style="background:' + colOf(x) + '">' + (x.pic ? '<img src="' + esc(x.pic) + '" alt="">' : tic(x.svc)) + '</span><span class="tx"><b>' + esc(x.name) + '</b><small>' + esc(nameOf(x)) + '</small></span>' + ic('chev', 18) + '</button>'; }).join('')
      + '<div id="gs-tfour"></div>' + (MONEY_OFF ? '' : '<button type="button" class="gs-row" data-gs-money="1"><span class="av" style="background:var(--u-acc)">₩</span><span class="tx"><b>우리 집 돈</b><small>지출 · 수입</small></span>' + ic('chev', 18) + '</button>'));
  }
  function tgtFour(k) {
    var t = targets().filter(function (x) { return x.k === k; })[0], box = D.getElementById('gs-tfour'); if (!t || !box) return;
    [].forEach.call(D.querySelectorAll('[data-gs-tgt]'), function (b) { b.classList.toggle('on', b.getAttribute('data-gs-tgt') === k); });
    var T = (t.tiles || []).filter(function (x) { return x.q; });
    box.innerHTML = '<div class="gs-lbl">' + esc(t.name) + '</div><div class="gs-four" style="--c:' + colOf(t) + '">' + (T.length ? T : [{ l: '기록 화면 열기' }]).map(function (x) { return '<button type="button" data-gs-go="' + esc(hrefOf(t, x.q ? 'gq=' + encodeURIComponent(x.q) + '&from=today' : '')) + '"><i style="background:' + colOf(t) + '">' + ic(qic(x.q, x.l), 22) + '</i>' + esc(x.l) + '</button>'; }).join('') + '</div>'
      + '<button type="button" class="gs-all" data-gs-go="' + esc(hrefOf(t, 'gall=1')) + '">' + esc(t.name) + ' 기록 종류 모두 보기 ›</button>';
  }

  /* ---------- 「오늘」 ---------- */
  function mode() { try { return localStorage.getItem('ds.gs.mode') || ''; } catch (e) { return ''; } }
  function vToday() {
    var L = targets(), m = mode() || (L.length > 4 ? 'grid' : 'open');
    if (!L.length) return firstHtml();
    var h = '<div class="gs-th"><b>돌봄 대상 ' + L.length + '</b>' + (L.length > 1 ? '<span class="gs-seg" role="group" aria-label="보는 방식"><button type="button" data-gs-mode="open" class="' + (m === 'open' ? 'on' : '') + '" aria-pressed="' + (m === 'open') + '">펼침</button><button type="button" data-gs-mode="grid" class="' + (m === 'grid' ? 'on' : '') + '" aria-pressed="' + (m === 'grid') + '">격자</button></span>' : '') + '</div>';
    if (m === 'grid' && L.length > 1) h += '<div class="gs-grid">' + L.map(card).join('') + '</div>';
    else { var open = jget('ds.gs.open', null); h += L.map(function (t, i) { return block(t, open ? !!open[t.k] : i === 0); }).join(''); }
    return h + '<div class="gs-addrow"><button type="button" class="gs-add" data-gs-first="1">+ 돌봄 대상 추가</button><button type="button" class="gs-add gs-mng" data-gs-view="manage">수정 · 삭제 · 순서</button></div>';
  }
  function head(t) { return '<div class="gs-bh"><span class="gs-av">' + (t.pic ? '<img src="' + esc(t.pic) + '" alt="">' : tic(t.svc)) + '</span><span class="tx"><b>' + esc(t.name) + '</b>' + (t.sub ? '<small>' + esc(t.sub) + '</small>' : '') + '</span><a class="gs-go" href="' + esc(hrefOf(t)) + '">' + esc(nameOf(t)) + ' ›</a></div>'; }
  function alertHtml(t) { return t.alert && t.alert.t ? '<a class="gs-alert" href="' + esc(hrefOf(t, 'gsig=1')) + '"><i>!</i><span><b>살펴볼 것' + (t.alert.n > 1 ? ' ' + t.alert.n : ' 1') + '</b> · ' + esc(t.alert.t) + '</span>' + ic('chev', 16) + '</a>' : ''; }
  function tileHtml(t, x) {
    var ro = t.ro || !x.q;
    return '<' + (ro ? 'a' : 'button type="button"') + ' class="gs-tile" ' + (ro ? 'href="' + esc(hrefOf(t)) + '"' : 'data-gs-go="' + esc(hrefOf(t, 'gq=' + encodeURIComponent(x.q) + '&from=today')) + '" aria-label="' + esc(x.l + ' 기록하기 · 오늘 ' + x.v) + '"') + '><span class="tl"><span>' + esc(x.l) + '</span>' + (ro ? '' : '<em aria-hidden="true">+</em>') + '</span><b>' + esc(x.v) + '</b>' + (x.s ? '<small>' + esc(x.s) + '</small>' : '') + '</' + (ro ? 'a' : 'button') + '>';
  }
  /* 「오늘」 칸 고르기(2026-11-28 대표 「이 구성도 직접 편집 · 숨겨진 기능이 많다」): 서비스가 남긴 칸 + 그 서비스의 모든 기록 종류(qk)가 후보, 고른 4개를 이 기기에 */
  function tnorm(x) { return String(x || '').replace(/\s*(기록|시작|하기|추가|등록)$/, '').replace(/\s+/g, ''); }
  function tCands(t) {
    var T = (t.tiles || []).slice(), have = {}; T.forEach(function (x) { have[tnorm(x.l)] = 1; });
    var T0 = new Date(new Date().toDateString()).getTime();
    (t.qk || []).forEach(function (q) { var n = tnorm(q[1]); if (!n || have[n] || /목록|보고서|점검|분석|칼로리|결과|모두 보기/.test(q[1])) return; have[n] = 1;
      var F = (t.feed || []).filter(function (f) { var fl = tnorm(f.l); return fl && (fl === n || n.indexOf(fl) >= 0 || fl.indexOf(n) >= 0); }), td = F.filter(function (f) { return f.t >= T0 && f.t <= Date.now(); });
      T.push({ l: q[1].replace(/\s*기록$/, ''), v: td.length + '회', s: F[0] ? (function () { var n = Math.round((T0 - new Date(dk(F[0].t) + 'T00:00:00').getTime()) / 864e5); return n <= 0 ? '오늘' : n === 1 ? '어제' : n + '일 전'; })() : '', q: q[0] }); });
    return T;
  }
  function tPick() { return jget('ds.gs.tl.' + uid(), {}) || {}; }
  function tilesOf(t) {
    var C = tCands(t), P = tPick()[t.k];
    if (!P || !P.length) return (t.tiles || []).slice(0, 4);
    var by = {}; C.forEach(function (x) { by[x.l] = x; });
    var R = P.map(function (l) { return by[l]; }).filter(Boolean);
    return R.length ? R.slice(0, 4) : (t.tiles || []).slice(0, 4);
  }
  function tileEdit(k) {
    var t = targets(true).filter(function (x) { return x.k === k; })[0]; if (!t) return;
    var C = tCands(t), cur = tilesOf(t).map(function (x) { return x.l; });
    var draw = function () {
      sheet(t.name + ' · 칸 고르기', '<p style="font-size:14px;color:var(--u-mid);margin:0 0 12px">「오늘」에 보일 칸을 4개까지 고릅니다. 고른 차례대로 보이며, 이 기기에만 저장합니다.</p><div class="gs-chips" style="flex-wrap:wrap;overflow:visible">'
        + C.map(function (x) { var i = cur.indexOf(x.l); return '<button type="button" class="gs-chip' + (i >= 0 ? ' on' : '') + '" style="--c:' + colOf(t) + '" data-gs-tpk="' + esc(x.l) + '" aria-pressed="' + (i >= 0) + '">' + (i >= 0 ? '<b style="margin-right:4px">' + (i + 1) + '</b>' : '') + esc(x.l) + '</button>'; }).join('')
        + '</div><p style="font-size:13px;color:var(--u-mid);margin:10px 0 0">' + cur.length + ' / 4</p><button type="button" class="gs-add" data-gs-tok="' + esc(k) + '" style="margin-top:12px;background:var(--u-ink);color:#FBF8F2;border:0">저장</button><button type="button" class="gs-more" data-gs-treset="' + esc(k) + '">처음대로</button>');
    };
    tileEdit.cur = cur; tileEdit.draw = draw; tileEdit.k = k; draw();
  }
  function block(t, open) {
    var c = colOf(t), T = tilesOf(t), h = '<section class="gs-blk" style="--c:' + c + '" data-gs-blk="' + esc(t.k) + '">' + head(t);
    if (!open) {
      var line = T.map(function (x) { return x.l + ' ' + x.v; }).join(' · ') + (t.next && t.next.d ? ' · ' + t.next.t + ' ' + dd(t.next.d) : '');
      return h + '<div class="gs-sum"><span>' + esc(line || '오늘 기록이 아직 없습니다') + '</span>' + (t.alert && t.alert.t ? '<span class="gs-badge" style="flex:none">! ' + (t.alert.n || 1) + '</span>' : '') + '<button type="button" data-gs-open="' + esc(t.k) + '" aria-expanded="false">펼치기 ' + ic('down', 16) + '</button></div></section>';
    }
    h += alertHtml(t);
    var empty = !T.length || T.every(function (x) { return /^0|^—$/.test(String(x.v)); }) && !(t.feed || []).some(function (f) { return dk(f.t) === dk(Date.now()); });
    if (!T.length) h += '<div class="gs-hint" style="--c:' + c + '">오늘 기록이 아직 없습니다<button type="button" data-gs-go="' + esc(hrefOf(t, 'gall=1')) + '">+ 첫 기록 남기기</button></div>';
    else h += '<div class="gs-tiles">' + T.map(function (x) { return tileHtml(t, x); }).join('') + '</div>';
    (t.chk || []).forEach(function (x) { h += '<button type="button" class="gs-ck' + (x.done ? ' on' : '') + '" data-gs-go="' + esc(hrefOf(t, 'ga=' + encodeURIComponent(x.a || '') + '&from=today')) + '"' + (x.done ? ' aria-pressed="true"' : '') + '><i aria-hidden="true"></i><span class="tx"><b>' + esc(x.l) + '</b><small>' + esc(x.s || (x.done ? '체크했습니다' : '누르면 체크')) + '</small></span></button>'; });
    if (t.next && t.next.d) { var na = t.next.a || (t.svc === 'pet' ? 'data-act="route" data-v="health"' : '');   /* 2026-11-28 대표 「누르면 바로 이동」 */
      h += '<div class="gs-nx" role="button" tabindex="0" data-gs-go="' + esc(hrefOf(t, na ? 'ga=' + encodeURIComponent(na) : '')) + '" style="cursor:pointer"><b>' + esc(dd(t.next.d)) + '</b><span style="flex:1;min-width:0">' + esc(t.next.t || '일정') + '</span>' + ic('chev', 16) + '</div>'; }
    var mo = moneyOf(t);
    /* 「누구를 위한 지출」(datasmith-who.js)이 열린 뒤에만 — 그 전에는 대상별 합계가 없어 0 으로 잘못 보이지 않게 줄을 감춤 */
    if (mo && !MONEY_OFF && window.DS_WHO && DS_WHO.open && DS_WHO.open()) h += '<div class="gs-mn"><span>이번 달 쓴 돈</span><a class="v" href="/ledger/?go=who&t=' + encodeURIComponent(mo.k) + '">' + W(mo.a) + '</a><a class="p" href="/ledger/?go=who&t=' + encodeURIComponent(mo.k) + '&add=1">+ 지출</a></div>';
    if (empty && T.length) { /* 숫자 0 은 크게 강조하지 않음 — 칸은 그대로(누르면 바로 기록) */ }
    return h + '<div style="display:flex;justify-content:center;gap:18px">' + (tCands(t).length > 4 ? '<button type="button" class="gs-more" data-gs-ted="' + esc(t.k) + '" style="padding:2px">칸 고르기</button>' : '') + '<button type="button" class="gs-more" data-gs-open="' + esc(t.k) + '" aria-expanded="true" style="padding:2px">접기</button></div></section>';
  }
  function card(t) {
    var T = tilesOf(t), a = T[0], b = T.slice(1, 3).map(function (x) { return x.l + ' ' + x.v; }).join(' · ');
    return '<a class="gs-card" href="' + esc(hrefOf(t)) + '" style="--c:' + colOf(t) + '"><span class="tp"><span class="gs-av">' + (t.pic ? '<img src="' + esc(t.pic) + '" alt="">' : tic(t.svc)) + '</span><span><b>' + esc(t.name) + '</b><small>' + esc(nameOf(t)) + '</small></span>' + (t.alert && t.alert.t ? '<span class="gs-badge" style="margin-left:auto">!</span>' : '') + '</span>'
      + '<b>' + esc(a ? a.l + ' ' + a.v : '기록 없음') + '</b><small>' + esc(b || (t.next && t.next.d ? t.next.t + ' ' + dd(t.next.d) : ' ')) + '</small></a>';
  }
  function dd(d) { var n = Math.round((new Date(d + 'T12:00:00') - new Date(dk(Date.now()) + 'T12:00:00')) / DAY); return n === 0 ? '오늘' : n > 0 ? 'D-' + n : 'D+' + (-n); }
  var FIRST = [['pet', '반려동물', '/pet/?new=1'], ['baby', '아이', '/baby/?new=baby'], ['preg', '태아', '/baby/?new=preg']].concat(window.DS_SENIOR_OFF ? [] : [['senior', '어르신', '/senior/?new=1']]);
  function firstHtml() {
    var sel = jget('ds.gs.onbsel', []) || [];
    return '<div class="gs-empty"><span style="display:flex;margin-bottom:6px">' + ['#3C5A73', '#8C4A5E', '#5E7A4C'].map(function (c, i) { return '<i style="width:46px;height:46px;border-radius:50%;background:color-mix(in srgb,' + c + ' 22%,transparent);margin-left:' + (i ? '-10px' : '0') + '"></i>'; }).join('') + '</span><b>누구를 돌보시나요?</b><span>여러 명 골라도 됩니다 · 나중에 더할 수 있습니다</span></div>'
      + FIRST.map(function (x) { var on = sel.indexOf(x[0]) >= 0; return '<button type="button" class="gs-pick" data-gs-fsel="' + x[0] + '" aria-pressed="' + on + '" style="--c:' + COL[x[0]] + (on ? ';border:2px solid ' + COL[x[0]] + ';border-left-width:5px' : '') + '"><span class="gs-av">' + tic(x[0] === 'preg' ? 'baby' : x[0]) + '</span><span>' + x[1] + '</span><span aria-hidden="true" style="width:24px;height:24px;border-radius:7px;border:2px solid ' + (on ? COL[x[0]] : 'var(--u-hair2)') + ';background:' + (on ? COL[x[0]] : 'transparent') + ';color:#fff;display:flex;align-items:center;justify-content:center;font-size:15px">' + (on ? '✓' : '') + '</span></button>'; }).join('')
      + '<button type="button" class="gs-add" data-gs-fgo="1" style="background:var(--u-acc);color:#FBF8F2;border:0;margin-top:6px' + (sel.length ? '' : ';opacity:.45') + '"' + (sel.length ? '' : ' aria-disabled="true"') + '>다음</button>';
  }
  function firstRun() { if (SVC === 'ledger') { setView('today'); } else location.href = U('/ledger/'); }
  function addSheet() {
    sheet('돌봄 대상 추가', [['pet', '반려동물', '/pet/?new=1'], ['baby', '아이', '/baby/?new=baby'], ['preg', '태아', '/baby/?new=preg']].concat(window.DS_SENIOR_OFF ? [] : [['senior', '어르신', '/senior/?new=1']]).map(function (x) { return '<a class="gs-pick" href="' + x[2] + '" style="--c:' + COL[x[0]] + '"><span class="gs-av">' + tic(x[0] === 'preg' ? 'baby' : x[0]) + '</span><span>' + x[1] + '</span>' + ic('chev', 18) + '</a>'; }).join('')
      + '<a class="gs-all" href="/ledger/#manage-targets">돌봄 대상 관리 · 보관함 ›</a>');
  }

  /* ---------- 기록 탭(모든 대상) ---------- */
  var REC = { seg: 'list', f: '', n: 60 };
  function vRec() {
    var L = targets();
    var h = '<h1 style="font-size:24px;margin:10px 2px 12px">기록</h1><div class="gs-seg w" role="tablist">' + [['list', '기록 목록'], ['stat', '통계']].concat(MONEY_OFF ? [] : [['money', '돈']]).map(function (x) { return '<button type="button" role="tab" data-gs-rseg="' + x[0] + '" class="' + (REC.seg === x[0] ? 'on' : '') + '" aria-selected="' + (REC.seg === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>';
    if (REC.seg === 'stat') return h + statHtml(L);
    h += '<div class="gs-chips" style="margin:12px 0 4px">' + (REC.seg === 'list' ? '<button type="button" class="gs-chip' + (!REC.f ? ' on' : '') + '" data-gs-rf="">전체</button>' : '') + L.map(function (t) { return '<button type="button" class="gs-chip gs-pchip' + (REC.f === t.k ? ' on' : '') + '" style="--c:' + colOf(t) + '" data-gs-rf="' + esc(t.k) + '"><span class="pa">' + (t.pic ? '<img src="' + esc(t.pic) + '" alt="">' : tic(t.svc)) + '</span>' + esc(t.name) + '</button>'; }).join('') + '</div>';
    return h + feedHtml(L.filter(function (t) { return !REC.f || t.k === REC.f; }), REC.n, true);
  }
  function feedHtml(L, n, withAv) {
    var all = []; L.forEach(function (t) { (t.feed || []).forEach(function (f) { if (f.t <= Date.now() + 60e3) all.push({ f: f, t: t }); }); });
    all.sort(function (a, b) { return b.f.t - a.f.t; });
    if (!all.length) return '<div class="gs-hint" style="margin-top:14px">' + (L.length ? '기록이 쌓이면 날짜별로 여기 모입니다' : '돌봄 대상을 추가하면 기록이 여기 모입니다') + (L.length === 1 ? (SVC !== 'ledger' ? '<button type="button" data-qall="' + esc(qs()) + '" style="--c:' + colOf(L[0]) + '">첫 기록 남기기</button>' : '<button type="button" data-gs-go="' + esc(hrefOf(L[0], 'gall=1')) + '" style="--c:' + colOf(L[0]) + '">첫 기록 남기기</button>') : '') + '</div>';
    var h = '', lastD = '', cnt = {}; all.forEach(function (x) { var d = dk(x.f.t); cnt[d] = (cnt[d] || 0) + 1; });
    all.slice(0, n).forEach(function (x) {
      var d = dk(x.f.t); if (d !== lastD) { lastD = d; h += '<div class="gs-dh"><b>' + esc(dayName(d)) + '</b><span>' + cnt[d] + '건</span></div>'; }
      var c = colOf(x.t);
      h += '<button type="button" class="gs-li" style="--c:' + c + '" data-gs-go="' + esc(hrefOf(x.t, x.f.a ? 'ga=' + encodeURIComponent(x.f.a) : 'gall=0')) + '"><time>' + hm(x.f.t) + '</time>' + (withAv ? '<span class="gs-av" style="--c:' + c + '">' + tic(x.t.svc) + '</span>' : '<i></i>') + '<span class="tx"><b>' + esc((withAv ? x.t.name + ' · ' : '') + x.f.l) + '</b>' + (x.f.v ? '<small>' + esc(x.f.v) + '</small>' : '') + '</span><em aria-hidden="true">' + ic('chev', 16) + '</em></button>';
    });
    if (all.length > n) h += '<button type="button" class="gs-more" data-gs-rmore="1">더 보기</button>';
    return h;
  }
  function dayName(d) { var t = dk(Date.now()), y = dk(Date.now() - DAY), x = new Date(d + 'T12:00:00'); return d === t ? '오늘 · ' + (x.getMonth() + 1) + '월 ' + x.getDate() + '일' : d === y ? '어제' : (x.getMonth() + 1) + '월 ' + x.getDate() + '일 (' + '일월화수목금토'[x.getDay()] + ')'; }
  function statHtml(L) {
    if (!L.length) return '<div class="gs-hint" style="margin-top:14px">돌봄 대상을 추가하면 통계가 보입니다</div>';
    var t = L.filter(function (x) { return x.k === REC.f; })[0] || L[0]; REC.f = t.k;
    var h = '<div class="gs-chips" style="margin:12px 0">' + L.map(function (x) { return '<button type="button" class="gs-chip gs-pchip' + (x.k === t.k ? ' on' : '') + '" style="--c:' + colOf(x) + '" data-gs-rf="' + esc(x.k) + '">' + '<span class="pa">' + (x.pic ? '<img src="' + esc(x.pic) + '" alt="">' : tic(x.svc)) + '</span>' + esc(x.name) + '</button>'; }).join('') + '</div>';
    if ((t.stats || []).some(function (m) { return (m.d || []).some(function (v) { return v; }); })) return h + '<div class="gs-mets">' + t.stats.filter(function (m, i) { return i < 2 || (m.d || []).some(function (v) { return v; }); }).map(function (m) { return metric(m, colOf(t)); }).join('') + '</div><a class="gs-all" href="' + esc(hrefOf(t, 'gtab=report')) + '">' + esc(t.name) + ' 자세한 통계 ›</a>';
    /* (서비스가 통계 칸을 아직 남기지 않았을 때) 최근 7일 — 대상 기록 목록에서 날마다 건수 · 기록한 날 */
    var days = [], c = colOf(t), F = t.feed || [];
    for (var i = 6; i >= 0; i--) { var d = dk(Date.now() - i * DAY); days.push({ d: d, n: F.filter(function (f) { return dk(f.t) === d; }).length }); }
    var mx = Math.max.apply(null, days.map(function (x) { return x.n; }).concat([1])), rec = days.filter(function (x) { return x.n; }).length, tot = days.reduce(function (s, x) { return s + x.n; }, 0);
    var top = {}; F.filter(function (f) { return f.t >= Date.now() - 7 * DAY; }).forEach(function (f) { top[f.l] = (top[f.l] || 0) + 1; });
    var tk = Object.keys(top).sort(function (a, b) { return top[b] - top[a]; }).slice(0, 3);
    h += '<div class="gs-blk" style="--c:' + c + ';border-top-width:1px"><span style="font-size:13.5px;color:var(--u-mid)">최근 7일 기록</span><b style="font-size:28px;color:' + c + '">' + tot + '건</b>'
      + '<div style="display:flex;align-items:flex-end;gap:6px;height:80px" aria-hidden="true">' + days.map(function (x, i) { return '<i style="flex:1;height:' + Math.max(6, Math.round(x.n / mx * 100)) + '%;border-radius:6px;background:' + c + (i === 6 ? '' : '55') + '"></i>'; }).join('') + '</div>'
      + '<div style="display:flex;justify-content:space-between;font-size:12.5px;color:var(--u-mid)">' + days.map(function (x) { return '<span>' + (+x.d.slice(8)) + '</span>'; }).join('') + '</div></div>'
      + '<div class="gs-blk" style="--c:' + c + ';border-top-width:1px;flex-direction:row;justify-content:space-around">' + ring(Math.round(rec / 7 * 100), c, '기록한 날') + tk.map(function (k) { return ring(Math.min(100, Math.round(top[k] / Math.max(1, tot) * 100)), c, k); }).join('') + '</div>'
      + '<a class="gs-all" href="' + esc(hrefOf(t, 'gtab=report')) + '">' + esc(t.name) + ' 자세한 통계 ›</a>';
    return h;
  }
  /* 통계 칸 하나: 이름 · 이번 주 숫자 · 지난주와 견줌 · 7일 막대(오늘 진하게) — 판단(좋다 · 나쁘다)은 말하지 않음 */
  function fmtN(v, u) {
    if (v == null) return '—';
    if (u === '분' && v >= 60) return Math.floor(v / 60) + '시간' + (Math.round(v % 60) ? ' ' + Math.round(v % 60) + '분' : '');
    var n = Math.round(v * 10) / 10; return n.toLocaleString('ko-KR') + (u ? (/^[a-zA-Z℃%]/.test(u) ? '' : '') + u : '');
  }
  function metric(m, c) {
    var d = (m.d || []).slice(-14); while (d.length < 14) d.unshift(m.a === 'last' ? null : 0);
    var w = d.slice(7), p = d.slice(0, 7), big, sub = '', bars;
    if (m.a === 'last') {
      var vs = d.filter(function (v) { return v != null; }), last = vs.length ? vs[vs.length - 1] : null, prev = vs.length > 1 ? vs[vs.length - 2] : null;
      big = fmtN(last, m.u); if (last != null && prev != null) { var df = Math.round((last - prev) * 10) / 10; sub = df === 0 ? '지난 기록과 같음' : '지난 기록보다 ' + (df > 0 ? '+' : '') + df.toLocaleString('ko-KR') + m.u; } else sub = last == null ? '최근 14일 기록 없음' : '최근 기록';
      var nn = w.filter(function (v) { return v != null; }), mx = Math.max.apply(null, nn.concat([0])), mn = Math.min.apply(null, nn.length ? nn : [0]);
      bars = w.map(function (v, i) { var hgt = v == null ? 0 : (mx === mn ? 60 : 20 + Math.round((v - mn) / (mx - mn) * 80)); return '<i style="height:' + Math.max(4, hgt) + '%;' + (v == null ? 'opacity:.18;' : '') + (i === 6 ? '' : 'opacity:' + (v == null ? .18 : .45) + ';') + '"></i>'; }).join('');
    } else {
      var sw = w.reduce(function (a, v) { return a + (v || 0); }, 0), sp = p.reduce(function (a, v) { return a + (v || 0); }, 0), mx2 = Math.max.apply(null, w.concat([1]));
      big = fmtN(sw, m.u); sub = '하루 평균 ' + fmtN(Math.round(sw / 7 * 10) / 10, m.u);
      if (sp > 0) { var pc = Math.round((sw - sp) / sp * 100); sub += pc === 0 ? ' · 지난주와 같음' : ' · 지난주보다 ' + (pc > 0 ? '▲' : '▼') + Math.abs(pc) + '%'; } else if (sw > 0) sub += ' · 지난주 기록 없음';
      bars = w.map(function (v, i) { return '<i style="height:' + Math.max(4, Math.round((v || 0) / mx2 * 100)) + '%;' + (i === 6 ? '' : 'opacity:.45;') + '"></i>'; }).join('');
    }
    return '<div class="gs-met" style="--c:' + c + '"><span class="l">' + esc(m.l) + (m.a === 'last' ? '' : ' <small>이번 주</small>') + '</span><b>' + esc(big) + '</b><span class="s">' + esc(sub) + '</span><span class="br" aria-hidden="true">' + bars + '</span></div>';
  }
  function ring(p, c, l) { var r = 26, C = 2 * Math.PI * r; return '<span style="display:flex;flex-direction:column;align-items:center;gap:4px;min-width:0"><svg width="62" height="62" viewBox="0 0 62 62" aria-hidden="true"><circle cx="31" cy="31" r="' + r + '" fill="none" stroke="' + c + '" stroke-opacity=".15" stroke-width="7"/><circle cx="31" cy="31" r="' + r + '" fill="none" stroke="' + c + '" stroke-width="7" stroke-linecap="round" stroke-dasharray="' + (C * p / 100).toFixed(1) + ' ' + C.toFixed(1) + '" transform="rotate(-90 31 31)"/><text x="50%" y="54%" text-anchor="middle" dominant-baseline="middle" font-size="13" font-weight="800" fill="currentColor">' + p + '%</text></svg><small style="font-size:12.5px;color:var(--u-mid);max-width:80px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(l) + '</small></span>'; }

  /* ---------- 가족 탭 ---------- */
  function vFam() {
    var h = '<h1 style="font-size:24px;margin:10px 2px 6px">가족</h1><p style="font-size:13.5px;color:var(--u-mid);margin:0 2px 14px">돌보는 대상의 약 · 사료 · 지병은 각 대상 화면의 「수정」에서 정합니다.</p>';
    var fc = ''; try { fc = window.DS_PARENT && DS_PARENT.familyCard ? DS_PARENT.familyCard() : ''; } catch (e) { fc = ''; }
    h += fc || '';
    h += '<div class="gs-lbl">돌봄 대상</div>' + targets(true).map(function (t) { var ar = !!arch()[t.k]; return '<a class="gs-row" href="' + esc(hrefOf(t, 'gtab=set')) + '"><span class="av" style="background:' + colOf(t) + '">' + (t.pic ? '<img src="' + esc(t.pic) + '" alt="">' : tic(t.svc)) + '</span><span class="tx"><b>' + esc(t.name) + '</b><small>' + esc(nameOf(t) + (ar ? ' · 보관함' : '') + ' · 권한 · 함께 쓰기') + '</small></span>' + ic('chev', 18) + '</a>'; }).join('')
      + '<a class="gs-row" href="/account.html#share"><span class="av" style="background:var(--u-ink)">' + ic('fam', 18) + '</span><span class="tx"><b>함께 쓰기 · 초대 링크</b><small>가족 · 권한 · 자동으로 함께 보기</small></span>' + ic('chev', 18) + '</a>'
      + '<a class="gs-row" href="/ledger/#manage-targets"><span class="av" style="background:#9A9184">' + ic('grid', 18) + '</span><span class="tx"><b>돌봄 대상 관리</b><small>순서 · 보관함</small></span>' + ic('chev', 18) + '</a>';
    return h;
  }
  /* 돌봄 대상 관리 · 보관(시안 「보관 ① ~ ③」) — 보관은 「오늘」에서만 빠짐, 기록은 그대로 */
  function vManage() {
    var A = arch(), L = targets(true), act = L.filter(function (t) { return !A[t.k]; }), ar = L.filter(function (t) { return A[t.k]; });
    var row = function (t, i, isAr) { var n = (t.feed || []).length; return '<div class="gs-row" style="cursor:default"><span class="av" style="background:' + colOf(t) + '">' + (t.pic ? '<img src="' + esc(t.pic) + '" alt="">' : tic(t.svc)) + '</span><span class="tx"><b>' + esc(t.name) + '</b><small>' + esc(nameOf(t)) + '</small></span>'
      + (isAr ? '<button type="button" class="gs-edit" data-gs-unarch="' + esc(t.k) + '">다시 꺼내기</button>' : (i > 0 ? '<button type="button" class="gs-edit" data-gs-up="' + esc(t.k) + '" aria-label="' + esc(t.name) + ' 위로">↑</button>' : '') + '<button type="button" class="gs-edit" data-gs-go="' + esc(hrefOf(t, 'gtab=set')) + '">수정</button><button type="button" class="gs-edit" data-gs-arch="' + esc(t.k) + '">보관 · 삭제</button>') + '</div>'; };
    return '<button type="button" class="gs-back" data-gs-view="fam">' + ic('back', 18) + '가족</button><h1 style="font-size:22px;margin:12px 2px 4px">돌봄 대상 관리</h1><p style="font-size:13.5px;color:var(--u-mid);margin:0 2px 12px">순서를 바꾸거나 보관합니다.</p>'
      + act.map(function (t, i) { return row(t, i, false); }).join('') + '<button type="button" class="gs-add" data-gs-first="1" style="margin:4px 0 8px">+ 돌봄 대상 더하기</button>'
      + (ar.length ? '<div class="gs-dh"><b>보관함</b><span>' + ar.length + '</span></div>' + ar.map(function (t) { return row(t, 0, true); }).join('') : '');
  }
  function archSheet(k) {
    var t = targets(true).filter(function (x) { return x.k === k; })[0]; if (!t) return;
    sheet(t.name + ' 보관하기', '<b style="font-size:16px;display:block;margin-bottom:6px">「오늘」에서만 보이지 않습니다</b><p style="font-size:14px;color:var(--u-mid);line-height:1.6;margin:0 0 14px">사진 · 기록 · 통계는 모두 그대로 간직합니다. 언제든 보관함에서 다시 꺼낼 수 있습니다.</p>'
      + '<button type="button" class="gs-add" data-gs-archok="' + esc(k) + '" style="background:var(--u-ink);color:#FBF8F2;border:0">보관하기</button><button type="button" class="gs-more" data-gs-close="1">취소</button>'
      + '<div style="border-top:1px solid var(--u-hair);margin-top:6px;padding-top:12px;display:flex;flex-direction:column;align-items:center;gap:4px"><button type="button" class="gs-more" data-gs-del="' + esc(k) + '" style="color:var(--u-err,#B3261E);font-weight:700">삭제하기</button><small style="font-size:12.5px;color:var(--u-mid);text-align:center">' + esc(t.name) + '의 프로필과 모든 기록을 지웁니다 · 되돌릴 수 없습니다</small></div>');
  }

  /* ---------- 가계부 화면(/ledger/)의 보기 바꾸기 ---------- */
  function setView(v, keepHash) {
    var same = VIEW === v, y0 = window.scrollY || 0;   /* 2026-11-28 대표 「스크롤하면 새로고침돼서 불편」: 같은 화면을 다시 그릴 때(새 기록 · 다른 기기 기록 도착)는 보던 자리 그대로 */
    VIEW = v; var host = D.getElementById('gs-view');
    if (!host) { var view = D.getElementById('view'); if (!view) return; host = D.createElement('main'); host.id = 'gs-view'; view.parentNode.insertBefore(host, view.nextSibling); }
    var shell = v === 'today' || v === 'rec' && REC.seg !== 'money' || v === 'fam' || v === 'manage';
    H.classList.toggle('gs-v', shell);
    H.classList.toggle('gs-today', v === 'today');
    if (shell) { host.innerHTML = v === 'today' ? vToday() : v === 'rec' ? vRec() : v === 'manage' ? vManage() : vFam(); }
    else if (window.DS_LEDGER && DS_LEDGER.show) {
      if (v === 'cal') { DS_LEDGER.show('cal'); setTimeout(calExtra, 50); } else if (v === 'rec') DS_LEDGER.show('money');
      if (v === 'rec') host.innerHTML = '';
    }
    if (v === 'rec' && REC.seg === 'money') moneyTop();
    else { var mt = D.getElementById('gs-mtop'); if (mt) mt.remove(); }
    if (!keepHash) { try { history.replaceState(null, '', location.pathname + (v === 'today' ? '' : '#' + (v === 'manage' ? 'manage-targets' : v === 'rec' && REC.seg === 'money' ? 'money' : v))); } catch (e) {} }
    bar(); try { window.scrollTo(0, same ? y0 : 0); } catch (e) {}
  }
  /* 「돈」 보기: 가계부 기록 화면 위에 기록 탭 머리(기록 목록 · 통계 · 돈) */
  function moneyTop() {
    var view = D.getElementById('view'); if (!view) return;
    var mt = D.getElementById('gs-mtop'); if (!mt) { mt = D.createElement('div'); mt.id = 'gs-mtop'; mt.style.cssText = 'max-width:600px;margin:0 auto;padding:6px 16px 0;box-sizing:border-box'; }
    if (mt.nextSibling !== view) view.parentNode.insertBefore(mt, view);
    mt.innerHTML = '<h1 style="font-size:24px;margin:10px 2px 12px">기록</h1><div class="gs-seg w" role="tablist">' + [['list', '기록 목록'], ['stat', '통계']].concat(MONEY_OFF ? [] : [['money', '돈']]).map(function (x) { return '<button type="button" role="tab" data-gs-rseg="' + x[0] + '" class="' + (x[0] === 'money' ? 'on' : '') + '" aria-selected="' + (x[0] === 'money') + '">' + x[1] + '</button>'; }).join('') + '</div>'
      + '<div class="gs-chips" style="margin:10px 0 2px">' + [['manage', '지출 · 고정비'], ['give', '주고받은 돈'], ['report', '돈 통계'], ['settings', '가계부 설정']].map(function (x) { var on = window.DS_LEDGER && DS_LEDGER.view && DS_LEDGER.view() === x[0]; return '<button type="button" class="gs-chip' + (on ? ' on' : '') + '" data-gs-lv="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>';
  }

  /* 「일정」: 가계부 캘린더 아래 「다가오는 일」 — 모든 대상의 다음 일정(각 화면이 남긴 날짜 · 짧은 이름만) */
  function upcomingHtml() {
    var T = dk(Date.now()), L = [];
    targets().forEach(function (t) { if (t.next && t.next.d >= T) L.push({ d: t.next.d, t: t.next.t, who: t.name, c: colOf(t), href: hrefOf(t) }); });
    try { var c = JSON.parse(localStorage.getItem('ds.cross.v1') || '{}') || {}; ['pet', 'baby'].forEach(function (svc) { Object.keys(c[svc] || {}).forEach(function (id) { var r = c[svc][id]; (r.hb || []).forEach(function (h) { if ((h.e || h.d) >= T && !L.some(function (x) { return x.who === r.name && x.d === h.d; })) L.push({ d: h.d < T ? T : h.d, t: h.t || '건강 일정', who: r.name || '', c: COL[svc], href: HREF[svc] + '?' + IDQ[svc] + '=' + encodeURIComponent(id) }); }); }); }); } catch (e) {}
    L.sort(function (a, b) { return a.d < b.d ? -1 : 1; });
    /* 같은 대상의 같은 일(매달 예방약 등)은 가장 가까운 한 번만(2026-11-28 대표 「불안정한 디자인」 — 같은 줄이 D-239 · D-270 · D-301 로 되풀이) */
    var seen = {}; L = L.filter(function (x) { var k = x.who + '|' + x.t; if (seen[k]) return false; seen[k] = 1; return true; });
    return '<section id="gs-up" style="width:100%;margin:6px 0 0;padding:0;box-sizing:border-box"><div class="gs-dh"><b>다가오는 일</b><span>' + L.length + '건</span></div>'
      + (L.length ? L.slice(0, 8).map(function (x) { return '<a class="gs-li gs-upr" href="' + esc(x.href) + '" style="--c:' + x.c + '"><em class="gs-dd">' + esc(dd(x.d)) + '</em><span class="tx"><b>' + esc(x.t) + '</b><small>' + esc(x.who + ' · ' + (+x.d.slice(5, 7)) + '월 ' + (+x.d.slice(8)) + '일') + '</small></span><span aria-hidden="true" style="flex:none;color:var(--u-mid)">›</span></a>'; }).join('') : '<div class="gs-hint">병원 · 접종 · 검진 일정을 기록하면 여기 모입니다</div>') + '</section>';
  }
  function calExtra() {
    var v = D.getElementById('view'); if (!v || VIEW !== 'cal' || !window.DS_LEDGER || DS_LEDGER.view() !== 'cal') { var o = D.getElementById('gs-up'); if (o) o.remove(); return; }
    var u = D.getElementById('gs-up'); if (u && u.parentNode === v) return;
    if (u) u.remove(); v.insertAdjacentHTML('beforeend', upcomingHtml());
  }
  /* ---------- 대상 화면(반려동물 · 육아 · 어르신) ---------- */
  var Q = (function () { try { return new URLSearchParams(location.search); } catch (e) { return { get: function () { return null; } }; } })();
  var FROM = Q.get('from') || '';
  var INIT = { gdel: Q.get('gdel'), gnew: Q.get('new'), gq: Q.get('gq'), ga: Q.get('ga'), gall: Q.get('gall'), gtab: Q.get('gtab'), gsig: Q.get('gsig') };
  function curT() { var o = store(), id = o.cur[SVC]; var L = targets(true).filter(function (t) { return t.svc === SVC; }); return L.filter(function (t) { return t.id === id; })[0] || L[0] || null; }
  function svcTab() { var b = D.querySelector('nav#tabs .on,nav#tabs [aria-selected="true"],#ds-tabs [aria-selected="true"],#ds-tabs .on'); return b ? (b.getAttribute('data-tab') || b.getAttribute('data-t') || '') : ''; }
  function clickTab(t) { var map = { report: ['report', 'rep'], set: ['set', 'settings'], manage: ['manage'], dash: ['dash'] }[t] || [t]; for (var i = 0; i < map.length; i++) { var b = D.querySelector('nav#tabs [data-tab="' + map[i] + '"],#ds-tabs [data-t="' + map[i] + '"]'); if (b) { b.click(); return true; } } if (SVC === 'pet') { var r = { report: 'report', set: 'settings', manage: 'records', dash: 'today' }[t]; var a = D.createElement('button'); a.hidden = true; a.setAttribute('data-act', 'route'); a.setAttribute('data-v', r || 'today'); D.body.appendChild(a); a.click(); a.remove(); return true; } return false; }
  /* 「돌봄 대상 관리」에서 두 번 확인한 삭제를 그 서비스의 삭제 단추로 실행(서비스가 지움 — 이 파일은 누르기만) */
  function delNow(t) {
    var back = function () { setTimeout(function () { var still = targets(true).some(function (x) { return x.k === t.k; }); if (!still) location.href = U('/ledger/#manage-targets'); }, 700); };
    var twice = function (sel) { var b = D.querySelector(sel); if (!b) return toast('삭제하지 못했습니다'); b.click(); setTimeout(function () { var b2 = D.querySelector(sel); if (b2) b2.click(); back(); }, 120); };
    if (SVC === 'pet') { var oc = window.confirm; window.confirm = function () { return true; }; try { clickAttrs('data-act="pet-del"'); } finally { setTimeout(function () { window.confirm = oc; }, 80); } return back(); }
    if (SVC === 'baby') { clickAttrs('data-editkid="1"'); return setTimeout(function () { twice('[data-delkid]'); }, 250); }
    if (SVC === 'senior') { clickAttrs('data-editp="1"'); return setTimeout(function () { twice('[data-pdel]'); }, 250); }
  }
  function clickAttrs(attrs) {
    if (!attrs) return false;
    var w = D.createElement('div'); w.hidden = true; w.innerHTML = '<button type="button" ' + attrs.replace(/[<>]/g, '') + '></button>'; var b = w.firstChild; D.body.appendChild(w);
    try { b.click(); } catch (e) {} setTimeout(function () { w.remove(); }, 50); return true;
  }
  function isHome() { var t = svcTab(); return SVC === 'pet' ? /(^|\b)(today|dash)$/.test(t) || !t && !D.querySelector('#view .page-records,#view [data-route="records"]') : t === 'dash' || !t; }
  function topHtml(t) {
    if (!t) return '<div class="gs-nav" style="--c:' + (COL[SVC] || COL.ledger) + '"><a class="gs-back" href="/ledger/">' + ic('back', 18) + '오늘</a><span class="gs-tag">' + esc(NAME[SVC] || '') + '</span></div>';
    var c = colOf(t), home = H.classList.contains('gs-home');
    return '<div class="gs-nav" style="--c:' + c + '">' + (home ? '<a class="gs-back" href="/ledger/">' + ic('back', 18) + '오늘</a>' : '<button type="button" class="gs-back" data-gs-thome="1">' + ic('back', 18) + esc(t.name) + '</button>') + '<span class="gs-tag">' + esc(nameOf(t)) + '</span></div>'
      + (home ? '<div class="gs-prof" style="--c:' + c + '"><span class="gs-av">' + (t.pic ? '<img src="' + esc(t.pic) + '" alt="">' : tic(t.svc)) + '</span><span class="tx"><b>' + esc(t.name) + '</b>' + (t.sub ? '<small>' + esc(t.sub) + '</small>' : '') + '</span><button type="button" class="gs-edit" data-gs-ttab="set">수정</button></div>' + alertHtml(t).replace(/href="[^"]*"/, 'href="#" data-gs-sig="1"') : '');
  }
  function fourHtml(t) {
    var st = qs(), L = window.DS_QUICK && DS_QUICK.list4 ? DS_QUICK.list4(st) : [];
    if (!L.length) return '';
    var n = DS_QUICK.count ? DS_QUICK.count(st) : 0;
    return '<div class="gs-four">' + L.map(function (x) { return '<button type="button" ' + x.attrs + ' data-gs-four="1"><i style="background:' + esc(x.color) + '">' + ic(qic(x.key || x.attrs, x.label), 22) + '</i>' + esc(x.label) + '</button>'; }).join('') + '</div>'
      + '<div class="gs-allrow"><button type="button" class="gs-all" data-qall="' + esc(st) + '">기록 종류 모두 보기' + (n ? ' (' + n + '가지)' : '') + ' ›</button>' + (DS_QUICK.editor ? '<button type="button" class="gs-all" data-gs-qed="' + esc(st) + '">대표 4개 고르기</button>' : '') + '</div>';   /* 2026-11-28 대표 「사용자가 직접 대표 4가지 지정」 — 반려동물 · 육아 · 어르신 모두 */
  }
  function qs() { var t = curT(); return SVC === 'baby' && t && (t.kind === 'preg' || t.kind === 'pregdad') ? 'baby.quick.use.preg' : QS[SVC]; }
  var TF = { g: '' };
  function listHtml(t) {
    if (!t) return '';
    var G = t.groups || [], h = '';
    if (G.length) h += '<div class="gs-chips" style="margin:4px 0">' + [['', '전체']].concat(G).map(function (g) { return '<button type="button" class="gs-chip' + (TF.g === g[0] ? ' on' : '') + '" data-gs-tg="' + esc(g[0]) + '">' + esc(g[1]) + '</button>'; }).join('') + '</div>';
    var T2 = Object.assign({}, t, { feed: (t.feed || []).filter(function (f) { return !TF.g || f.g === TF.g; }) });
    h += feedHtml([T2], 40, false);
    h += '<div class="gs-links"><button type="button" data-gs-ttab="manage">전체 기록</button><button type="button" data-gs-ttab="report">통계</button><button type="button" data-gs-ttab="set">설정</button><button type="button" data-gs-dash="1" aria-pressed="' + H.classList.contains('gs-dash') + '">' + (H.classList.contains('gs-dash') ? '요약 카드 접기' : '요약 카드') + '</button></div>';
    return h;
  }
  function paintTarget() {
    if (SVC === 'ledger') return;
    var y0 = window.scrollY || 0; setTimeout(function () { try { if (Math.abs((window.scrollY || 0) - y0) > 4 && y0 > 0) window.scrollTo(0, y0); } catch (e) {} }, 0);   /* 다시 그려도 보던 자리 유지 */
    var t = curT(), home = isHome() && !!t;
    try { if (t && window.DS_QUICK && DS_QUICK.items) { var QI = DS_QUICK.items(qs()).slice(0, 40).map(function (x) { return [String(x.key).slice(0, 120), String(x.label).slice(0, 24)]; }); if (QI.length && JSON.stringify(QI) !== JSON.stringify(t.qk || [])) { var so = store(); if (so.t[SVC] && so.t[SVC][t.id]) { so.t[SVC][t.id].qk = QI; jset(KEY, so); } } } } catch (eQ) {}   /* 「오늘」 칸 고르기 후보(그 서비스의 모든 기록 종류) */   /* 아직 등록한 대상이 없으면 서비스의 「처음 시작(등록)」 화면을 그대로 보임(2026-11-28 대표 「어르신 · 육아 등록이 안 돼」) */
    H.classList.add('gs-t'); H.classList.toggle('gs-home', home);
    var view = D.getElementById('view'); if (!view) return;
    var top = D.getElementById('gs-top'); if (!top) { top = D.createElement('div'); top.id = 'gs-top'; }
    var host = SVC === 'pet' ? (D.querySelector('.main') || view.parentNode) : view.parentNode, ref = SVC === 'pet' ? (D.querySelector('.main > .wrap#view') || view) : view;
    if (top.parentNode !== host || top.nextSibling !== ref) host.insertBefore(top, ref);
    top.innerHTML = topHtml(t);
    var li = D.getElementById('gs-list');
    if (home) {
      if (!li || li.parentNode !== view) { if (li) li.remove(); li = D.createElement('div'); li.id = 'gs-list'; view.appendChild(li); }
      var oq = jget('ds.gs.onbq', []) || [], on0 = oq.length && FIRST.filter(function (x) { return x[0] === oq[0]; })[0];
      li.innerHTML = (on0 && t ? '<div class="gs-nx" style="--c:' + COL[on0[0]] + ';margin-bottom:12px;background:var(--u-surf)"><span>다음 · <b>' + on0[1] + '</b> 등록하기</span><button type="button" class="gs-edit" data-gs-onbend="1">나중에</button><button type="button" class="gs-go" data-gs-onbnext="1" style="--c:' + COL[on0[0]] + '">다음 ›</button></div>' : '') + fourHtml(t) + listHtml(t);
    } else if (li) li.remove();
  }
  var paintT = null;
  function repaint() { setTimeout(widgetPut, 0); clearTimeout(paintT); paintT = setTimeout(function () { if (SVC === 'ledger') { if (H.classList.contains('gs-v')) setView(VIEW, true); else if (VIEW === 'cal') calExtra(); else if (VIEW === 'rec') moneyTop(); } else paintTarget(); }, 60); }

  /* 위젯 · 「오늘」 · 기록 탭에서 넘어온 주문(?gq= 기록 종류 · ?ga= 그 기록 · ?gall= 기록 종류 모두 · ?gtab= 탭) */
  function runInit() {
    if (SVC === 'ledger') return;
    var any = INIT.gdel || INIT.gnew || INIT.gq || INIT.ga || INIT.gall === '1' || INIT.gtab || INIT.gsig;
    if (!any) return;
    try { var u = new URL(location.href); ['gdel', 'new', 'gq', 'ga', 'gall', 'gtab', 'gsig', 'from'].forEach(function (k) { u.searchParams.delete(k); }); history.replaceState(null, '', u.pathname + u.search + u.hash); } catch (e) {}
    var tries = 0;
    (function go() {
      tries++;
      if (INIT.gdel) { var ct = curT(); if (ct && ct.id === Q.get(IDQ[SVC])) { INIT.gdel = null; return delNow(ct); } if (tries < 40) return setTimeout(go, 150); INIT.gdel = null; return toast('삭제할 대상을 찾지 못했습니다'); }
      if (INIT.gnew) { var nw = INIT.gnew; INIT.gnew = null; var onb = D.getElementById('onb'); if (SVC === 'pet' && onb && /\bon\b|show|open/.test(onb.className)) return; return clickAttrs(SVC === 'pet' ? 'data-act="pet-add"' : SVC === 'baby' ? 'data-newkid="' + (nw === 'preg' ? 'preg' : 'baby') + '"' : 'data-newp="1"'); }
      if (INIT.gtab) { clickTab(INIT.gtab); INIT.gtab = null; return repaint(); }
      if (INIT.gsig) { INIT.gsig = null; return sigOpen(); }
      if (INIT.gall === '1') { if (window.DS_QUICK && DS_QUICK.count && DS_QUICK.count(qs())) { INIT.gall = null; return DS_QUICK.all(qs()); } }
      else if (INIT.gq) { var a = window.DS_QUICK && DS_QUICK.attrsFor ? DS_QUICK.attrsFor(qs(), INIT.gq) : ''; if (!a && tries >= 8 && /^data-[a-z-]+="[^"]*"( data-[a-z-]+="[^"]*")*$/.test(INIT.gq)) a = INIT.gq;   /* 「자주 찾는」 목록에 없는 기록 창(예: 물 기록 창)은 그대로 엶 */ if (a) { INIT.gq = null; clickAttrs(a); return watchBack(); } }
      else if (INIT.ga) { var x = INIT.ga; INIT.ga = null; clickAttrs(x); return watchBack(); }
      if (tries < 40) setTimeout(go, 150);
    })();
  }
  /* 「오늘」에서 연 기록 창을 닫으면(저장 · 취소) 「오늘」로 돌아감 */
  function sheetOpen() { return !!D.querySelector('#sheetWrap:not([hidden]),#modal.on,#sheet.on,#dsq-all,.walk-live.on,#ds-vc'); }
  /* 서비스의 기록 창 · 창(시트)이 열려 있으면 하단바를 감춤 — 창 아래쪽 저장 단추가 하단바에 가리지 않게(2026-11-28 대표 「버튼이 없어」) */
  var OVER = '#sheetWrap:not([hidden]),#modal.on,#sheet.on,.overlay.on,#dsq-all,#dsq-ed,#ds-acsh,#fam-sh,#ds-vc,#onb.on,.onb.on,[role="dialog"][aria-modal="true"]:not(#gs-sh)';
  function overOpen() { try { var L = D.querySelectorAll(OVER); for (var i = 0; i < L.length; i++) { var r = L[i].getBoundingClientRect(); if (r.width && r.height && getComputedStyle(L[i]).visibility !== 'hidden') return true; } } catch (e) {} return false; }
  setInterval(function () { var o = overOpen(); if (o !== H.classList.contains('gs-over')) H.classList.toggle('gs-over', o); }, 200);
  function watchBack() {
    if (FROM !== 'today') return;
    var seen = false, n = 0;
    var iv = setInterval(function () { n++; var o = sheetOpen(); if (o) seen = true; if (seen && !o) { clearInterval(iv); setTimeout(function () { if (!sheetOpen()) location.href = U('/ledger/'); }, 900); } if (n > 2400) clearInterval(iv); }, 250);
  }
  function sigOpen() {
    var b = D.querySelector('[data-sig-open],[data-act="sig-open"],.ds-sig-card button,[data-wg="sig"],[data-wg="watch"]');
    if (b) { b.click(); return; }
    var t = curT(); if (t && t.alert) toast(t.alert.t);
  }

  /* ---------- 누르기 ---------- */
  D.addEventListener('click', function (e) {
    var an = e.target && e.target.closest ? e.target.closest('#gs-bar a[href],#gs-view a[href],#gs-top a[href],#gs-list a[href],#gs-sh a[href],#gs-up a[href]') : null;
    if (an && LANG) { var hh = an.getAttribute('href'), nu = U(hh); if (nu !== hh) an.setAttribute('href', nu); }
    var el = e.target && e.target.closest ? e.target.closest('[data-gs-plus],[data-gs-close],[data-gs-pick],[data-gs-one],[data-gs-tgt],[data-gs-go],[data-gs-money],[data-gs-mode],[data-gs-open],[data-gs-first],[data-gs-rseg],[data-gs-rf],[data-gs-rmore],[data-gs-tab],[data-gs-lv],[data-gs-ttab],[data-gs-thome],[data-gs-tg],[data-gs-sig],[data-gs-arch],[data-gs-del],[data-gs-archok],[data-gs-unarch],[data-gs-up],[data-gs-view],[data-gs-four],[data-gs-qed],[data-gs-ted],[data-gs-tpk],[data-gs-tok],[data-gs-treset],[data-gs-fsel],[data-gs-fgo],[data-gs-onbnext],[data-gs-onbend],[data-gs-wg],[data-gs-dash]') : null;
    if (!el) return;
    var A = function (k) { return el.getAttribute(k); };
    if (el.hasAttribute('data-gs-four')) { closeAll(); return; }
    if (el.hasAttribute('data-gs-ted')) { e.preventDefault(); return tileEdit(A('data-gs-ted')); }
    if (el.hasAttribute('data-gs-tpk')) { e.preventDefault(); var lb = A('data-gs-tpk'), cu = tileEdit.cur || [], ix = cu.indexOf(lb); if (ix >= 0) cu.splice(ix, 1); else if (cu.length < 4) cu.push(lb); else toast('4개까지 고를 수 있습니다'); return tileEdit.draw(); }
    if (el.hasAttribute('data-gs-tok')) { e.preventDefault(); if (!(tileEdit.cur || []).length) return toast('칸을 하나 이상 고르시길 바랍니다'); var pk = tPick(); pk[A('data-gs-tok')] = tileEdit.cur.slice(0, 4); jset('ds.gs.tl.' + uid(), pk); closeAll(); toast('저장했습니다'); widgetPut(); return repaint(); }
    if (el.hasAttribute('data-gs-treset')) { e.preventDefault(); var pr = tPick(); delete pr[A('data-gs-treset')]; jset('ds.gs.tl.' + uid(), pr); closeAll(); return repaint(); }
    if (el.hasAttribute('data-gs-qed')) { e.preventDefault(); try { DS_QUICK.editor(A('data-gs-qed')); } catch (eQ) {} return; }   /* 서비스 단추 그대로 — 서비스가 창을 엶 */
    e.preventDefault();
    if (el.hasAttribute('data-gs-plus')) return plus();
    if (el.hasAttribute('data-gs-close')) return closeAll();
    if (el.hasAttribute('data-gs-pick')) return pickSheet();
    if (el.hasAttribute('data-gs-one')) return oneLine();
    if (el.hasAttribute('data-gs-tgt')) return tgtFour(A('data-gs-tgt'));
    if (el.hasAttribute('data-gs-go')) { var href = A('data-gs-go'); closeAll(); location.href = U(href); return; }
    if (el.hasAttribute('data-gs-money')) { closeAll(); if (MONEY_OFF) return; if (SVC === 'ledger') { REC.seg = 'money'; setView('rec'); } else location.href = U('/ledger/#money'); return; }
    if (el.hasAttribute('data-gs-mode')) { try { localStorage.setItem('ds.gs.mode', A('data-gs-mode')); } catch (e2) {} return setView('today', true); }
    if (el.hasAttribute('data-gs-open')) { var k = A('data-gs-open'), o = jget('ds.gs.open', null) || {}; if (!jget('ds.gs.open', null)) { var L0 = targets(); if (L0[0]) o[L0[0].k] = 1; } o[k] = o[k] ? 0 : 1; jset('ds.gs.open', o); return setView('today', true); }
    if (el.hasAttribute('data-gs-first')) return addSheet();
    if (el.hasAttribute('data-gs-rseg')) { REC.seg = A('data-gs-rseg'); REC.n = 60; if (REC.seg !== 'stat' && REC.seg !== 'list') REC.f = ''; return setView('rec'); }
    if (el.hasAttribute('data-gs-rf')) { REC.f = A('data-gs-rf'); REC.n = 60; return setView('rec', true); }
    if (el.hasAttribute('data-gs-rmore')) { REC.n += 60; return setView('rec', true); }
    if (el.hasAttribute('data-gs-del')) {   /* 2026-11-28 대표 「여기서 바로 삭제」: 두 번 누르면 그 서비스 화면에서 지우고 이 목록으로 돌아옴 */
      if (el.getAttribute('data-armed') !== '1') { el.setAttribute('data-armed', '1'); el.textContent = '한 번 더 누르면 삭제합니다'; return; }
      var td = targets(true).filter(function (x) { return x.k === A('data-gs-del'); })[0]; if (!td) return closeAll();
      location.href = U(hrefOf(td, 'gdel=1')); return;
    }
    if (el.hasAttribute('data-gs-tab')) { var tb = A('data-gs-tab'); if (SVC !== 'ledger') { location.href = U(el.getAttribute('href')); return; } if (tb === 'rec' && REC.seg === 'money') REC.seg = 'list'; return setView(tb); }
    if (el.hasAttribute('data-gs-lv')) { if (window.DS_LEDGER && DS_LEDGER.show) DS_LEDGER.show(A('data-gs-lv')); return moneyTop(); }
    if (el.hasAttribute('data-gs-ttab')) { clickTab(A('data-gs-ttab')); return repaint(); }
    if (el.hasAttribute('data-gs-thome')) { clickTab('dash'); return repaint(); }
    if (el.hasAttribute('data-gs-tg')) { TF.g = A('data-gs-tg'); return paintTarget(); }
    if (el.hasAttribute('data-gs-sig')) return sigOpen();
    if (el.hasAttribute('data-gs-arch')) return archSheet(A('data-gs-arch'));
    if (el.hasAttribute('data-gs-archok')) { setArch(A('data-gs-archok'), true); closeAll(); toast('보관했습니다. 기록은 그대로 있습니다'); return setView('manage'); }
    if (el.hasAttribute('data-gs-unarch')) { setArch(A('data-gs-unarch'), false); toast('「오늘」에 다시 꺼냈습니다'); return setView('manage'); }
    if (el.hasAttribute('data-gs-up')) { var key = A('data-gs-up'), L = targets().map(function (t) { return t.k; }), i = L.indexOf(key); if (i > 0) { L.splice(i, 1); L.splice(i - 1, 0, key); jset('ds.gs.ord.' + uid(), L); } return setView('manage'); }
    if (el.hasAttribute('data-gs-view')) return setView(A('data-gs-view'));
    if (el.hasAttribute('data-gs-fsel')) { var sl = jget('ds.gs.onbsel', []) || [], v0 = A('data-gs-fsel'), ix = sl.indexOf(v0); if (ix >= 0) sl.splice(ix, 1); else sl.push(v0); jset('ds.gs.onbsel', sl); return setView('today', true); }
    if (el.hasAttribute('data-gs-fgo')) { var q0 = (jget('ds.gs.onbsel', []) || []).slice(); if (!q0.length) return toast('돌볼 대상을 하나 이상 골라 주시길 바랍니다'); var first = FIRST.filter(function (x) { return x[0] === q0[0]; })[0]; jset('ds.gs.onbq', q0.slice(1)); try { localStorage.removeItem('ds.gs.onbsel'); } catch (e3) {} location.href = U(first[2]); return; }
    if (el.hasAttribute('data-gs-onbnext')) { var q1 = jget('ds.gs.onbq', []) || [], nx = FIRST.filter(function (x) { return x[0] === q1[0]; })[0]; jset('ds.gs.onbq', q1.slice(1)); if (nx) location.href = U(nx[2]); return; }
    if (el.hasAttribute('data-gs-dash')) { H.classList.toggle('gs-dash'); return paintTarget(); }
    if (el.hasAttribute('data-gs-wg')) { closeAll(); return toast('휴대폰 홈 화면을 길게 누른 뒤 「가록」 위젯을 고르시길 바랍니다'); }
    if (el.hasAttribute('data-gs-onbend')) { jset('ds.gs.onbq', []); return paintTarget(); }
  }, true);
  D.addEventListener('keydown', function (e) { if (e.key === 'Escape' && H.classList.contains('gs-plus-open')) closeAll(); });

  /* 첫 기록 뒤 한 번(시안 「처음 1분 ④」): 위젯 · 함께 쓰기 안내. 「나중에」면 다시 묻지 않음 */
  function firstDone() {
    if (SVC !== 'ledger' || VIEW !== 'today') return;
    try { if (localStorage.getItem('ds.gs.first') === '1') return; } catch (e) { return; }
    var L = targets(), any = L.some(function (t) { return (t.feed || []).length; });
    if (!any) return;
    var many = L.some(function (t) { return (t.feed || []).length > 3; });
    try { localStorage.setItem('ds.gs.first', '1'); } catch (e) {}
    if (many) return;   /* 예전부터 쓰던 분에게는 띄우지 않음 */
    var nat = !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform());   /* 위젯은 앱에서만 — 웹에서는 줄을 보이지 않음 */
    sheet('첫 기록을 남겼습니다', (nat ? '<button type="button" class="gs-row" data-gs-wg="1"><span class="tx"><b>홈 화면에 위젯 놓기</b><small>앱을 열지 않고 오늘 숫자 보기</small></span>' + ic('chev', 18) + '</button>' : '')
      + '<a class="gs-row" href="/account.html#share"><span class="tx"><b>가족과 함께 쓰기</b><small>초대 링크 보내기</small></span>' + ic('chev', 18) + '</a><button type="button" class="gs-more" data-gs-close="1">나중에</button>');
  }
  /* 인터넷이 끊겼을 때(시안 「저장 실패 ①」) — 돌봄 기록은 이 기기에 먼저 저장, 가계부는 연결된 뒤에 저장 */
  function net() {
    var b = D.getElementById('gs-off'), off = navigator.onLine === false;
    if (!off) { if (b) b.remove(); return; }
    if (!b) { b = D.createElement('div'); b.id = 'gs-off'; b.setAttribute('role', 'status'); b.style.cssText = 'position:fixed;left:12px;right:12px;top:max(10px,env(safe-area-inset-top));z-index:2147482000;max-width:576px;margin:0 auto;display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:14px;background:#FFF6EC;border:1px solid #E7C9A6;font-size:13.5px;box-shadow:0 6px 18px -10px rgba(31,27,22,.4)'; D.body.appendChild(b); }
    b.innerHTML = '<i style="flex:none;width:10px;height:10px;border-radius:50%;background:#B5652E"></i><span style="flex:1"><b>인터넷 연결이 없습니다</b><br><span style="color:var(--u-mid)">' + (SVC === 'ledger' ? '가계부 기록은 연결된 뒤에 저장할 수 있습니다' : '돌봄 기록은 이 기기에 먼저 저장합니다') + '</span></span>';
  }
  window.addEventListener('online', net); window.addEventListener('offline', net);
  /* PC · 휴대폰을 오가도 「오늘」 숫자가 맞게(2026-11-28 대표 「왔다 갔다 해도 실시간으로」): 가계부 화면에서 반려동물 · 육아 · 어르신 화면을
     보이지 않는 틀로 차례로 열어, 각 서비스가 서버(계정 저장을 켠 경우)에서 받은 최신 기록으로 요약을 다시 남기게 함 — 3분에 한 번까지, 기록은 바꾸지 않음 */
  function bgSync(force) {
    try { if (SVC !== 'ledger' || window.top !== window.self || navigator.onLine === false) return; } catch (e) { return; }
    var last = 0; try { last = +sessionStorage.getItem('ds.gs.bg') || 0; } catch (e) {}
    if (!force && Date.now() - last < 180000) return;
    try { sessionStorage.setItem('ds.gs.bg', String(Date.now())); } catch (e) {}
    var o = store(), cx = {}; try { cx = JSON.parse(localStorage.getItem('ds.cross.v1') || '{}') || {}; } catch (e) {}
    var S2 = ['pet', 'baby'].concat(window.DS_SENIOR_OFF ? [] : ['senior']).filter(function (v) { return (o.t[v] && Object.keys(o.t[v]).length) || (cx[v] && Object.keys(cx[v]).length); });
    (function next() {
      var v = S2.shift(); if (!v) return;
      var f = D.createElement('iframe'); f.src = U(HREF[v] + '?gsbg=1'); f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1; f.title = '';
      f.style.cssText = 'position:fixed;left:-9999px;top:0;width:390px;height:700px;border:0;visibility:hidden;pointer-events:none';
      var gone = false, end = function () { if (gone) return; gone = true; try { f.remove(); } catch (e) {} setTimeout(next, 300); };
      f.onload = function () { setTimeout(end, 7000); }; setTimeout(end, 20000);
      D.body.appendChild(f);
    })();
  }
  D.addEventListener('visibilitychange', function () { if (D.visibilityState === 'visible') bgSync(); });
  /* ---------- 시작 ---------- */
  function hashView() { var h = (location.hash || '').slice(1); if (h === 'money') { REC.seg = MONEY_OFF ? 'list' : 'money'; return 'rec'; } if (h === 'manage-targets') return 'manage'; return ['rec', 'cal', 'fam'].indexOf(h) >= 0 ? h : 'today'; }
  function ready() {
    if (SVC === 'ledger') { var ap = D.getElementById('app'); return !!(window.DS_LEDGER && ap && !ap.hidden); }   /* 2026-11-28 대표 「로딩이 길다」: 「오늘」 · 기록 목록은 이 기기의 요약만 읽으므로 서버 기록을 다 받기 전에 바로 보임(받으면 다시 그림) */
    var v = D.getElementById('view'); return !!(v && v.children.length && !v.querySelector('.ds-loader,.skel,[aria-busy="true"]'));
  }
  function boot() {
    bar();
    var n = 0;
    (function wait() {
      n++;
      if (!ready() && n < 120) return setTimeout(wait, 40);
      if (SVC === 'ledger') {
        try { var nm = D.querySelector('header.top .gl-nm'); if (nm) nm.textContent = '가록'; var sv = D.getElementById('svBtn'); if (sv) { sv.setAttribute('aria-label', '가록 — 오늘'); sv.removeAttribute('aria-haspopup'); sv.addEventListener('click', function (e) { e.preventDefault(); e.stopImmediatePropagation(); setView('today'); }, true); } } catch (eL) {}
        /* 가계부 화면이 예전 첫 화면(한눈에 · 대시보드)으로 가면 「오늘」로 */
        var lv = D.getElementById('view'); if (lv && window.MutationObserver) new MutationObserver(function () { var d = lv.getAttribute('data-ldv'); if ((d === 'glance' || d === 'dash' && (!window.DS_LEDGER || DS_LEDGER.sp() !== 'me' || VIEW !== 'rec')) && !H.classList.contains('gs-v')) setView('today'); }).observe(lv, { attributes: true, attributeFilter: ['data-ldv'] });
        setView(hashView(), false); window.addEventListener('hashchange', function () { var v = hashView(); if (v !== VIEW || v === 'rec') setView(v, true); }); }
      else { try { var wid = Q.get(IDQ[SVC]); if (wid) { var so = store(); if (so.t[SVC] && so.t[SVC][wid]) { so.cur[SVC] = wid; jset(KEY, so); } } } catch (eW) {} paintTarget(); runInit(); }   /* 「오늘」에서 누른 대상을 바로 머리줄에(서비스가 그 대상으로 바꾸기 전에 다른 대상이 보이지 않게) */
      /* 서비스 화면이 다시 그려지면 머리 · 목록도 다시 */
      var mv = D.getElementById('view');
      if (mv && window.MutationObserver) new MutationObserver(function (m) { if (m.some(function (r) { return !(r.target && r.target.closest && r.target.closest('#gs-list,#gs-view,#gs-top')); })) repaint(); }).observe(mv, { childList: true });
      window.addEventListener('storage', function (e) { if (e.key === KEY) repaint(); });
      done(); net(); setTimeout(bgSync, 1500); setTimeout(firstDone, 1200);
    })();
  }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', boot); else boot();

  /* 내 계정 하단바의 「+」(?gsplus=1): 오늘 화면이 준비되면 기록 창을 엶 */
  try { if (SVC === 'ledger' && /[?&]gsplus=1/.test(location.search)) { history.replaceState(null, '', location.pathname + location.hash); var gpT = 0, gpI = setInterval(function () { if (++gpT > 40 || !H.classList.contains('gs-wait')) { clearInterval(gpI); try { plus(); } catch (e) {} } }, 150); } } catch (eGp) {}
  window.GS = { on: true, svc: SVC, pub: pub, keep: keep, days: days14, targets: targets, repaint: repaint, view: function () { return VIEW; }, setView: setView, oneLine: oneLine, closeAll: closeAll, done: done };
})();
