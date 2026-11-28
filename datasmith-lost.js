/* 길 잃음 안내(2026-11-29 대표 「길을 잃은 것 같으면 혹시 찾으시는 기능이 있냐고 하면서 검색으로 유도해 찾고자 하는 서비스를 찾아 주게」)
   · 이 기기 안에서만 판단합니다 — 누른 곳 · 검색한 말을 서버로 보내거나 저장하지 않습니다(처리방침 변경 없음).
   · 길을 잃은 모습: 60초 안에 기록 없이 서로 다른 메뉴 · 탭 · 단추를 8번 넘게 오가거나, 창을 열었다 그냥 닫기를 3번.
     글자를 입력하거나 저장 · 기록 단추를 누르면 처음부터 다시 셉니다.
   · 보이는 것: 아래쪽 카드 「혹시 찾으시는 기능이 있나요?」 + 검색창. 결과는 기능 도움말(help/<서비스>.js)의 항목이고,
     누르면 그 기능의 도움말(바로가기 · ? 안내)을 엽니다(DS_HELP_CTX.open — 이동 · 조건 확인은 도움말이 함).
   · 한 화면 세션에 한 번. 「괜찮습니다」면 3일 동안, 「다시 묻지 않기」면 이 기기에서 더 묻지 않습니다.
   · 자동 시험(webdriver) 중에는 쉽니다(window.DS_LOST_TEST 로만 켬). 보이지 않는 틀(?gsbg=1) 안에서도 쉽니다. */
(function () {
  'use strict';
  if (window.DS_LOST || window.top !== window) return;
  if (navigator.webdriver && !window.DS_LOST_TEST) return;
  var LS = localStorage, now = Date.now, OFF = 'ds.lost.off', SNZ = 'ds.lost.snooze';
  try { if (LS.getItem(OFF) === '1' || now() < +(LS.getItem(SNZ) || 0)) return; } catch (e) {}
  var D = document, SVC = '', shown = false, born = now(), wander = [], closes = [];
  var EX = { ledger: ['지출', '고정비', '캘린더', '백업'], pet: ['산책', '병원', '몸무게', '사료'], baby: ['수유', '접종', '성장', '수첩'] };
  /* 같은 뜻 다른 말 — 이용자가 쓰는 말로도 찾게 */
  var SYN = { '돈': '지출', '쓴돈': '지출', '결제': '지출', '카드': '지출', '월급': '수입', '용돈': '수입', '매달': '고정비', '정기': '고정비', '일정': '캘린더', '달력': '캘린더', '약속': '캘린더',
    '밥': '사료', '먹이': '사료', '간식': '사료', '약': '투약', '주사': '접종', '예방': '접종', '체중': '몸무게', '키': '성장', '젖': '수유', '분유': '수유', '우유': '수유',
    '저장': '백업', '내보내기': '백업', '다운로드': '백업', '내려받기': '백업', '지우기': '삭제', '고치기': '수정', '바꾸기': '수정', '같이': '함께', '공유': '함께', '가족': '함께', '사진': '사진', '병원비': '진료' };

  function svc() { return (window.DS_HELP_CTX && DS_HELP_CTX.svc) || ''; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function vis(e) { if (!e) return false; var r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; }
  function busy() { return !!D.getElementById('ds-hp') || !!D.getElementById('ds-freeze') || !!D.getElementById('ds-mnt') || !!D.querySelector('.ds-tour') || [].some.call(D.querySelectorAll('.lvi-wrap, #ds-hi, #ds-sigw, #ds-help-intro, #ds-gd, #ds-intro'), vis) ||   /* 다른 안내 카드(즐겨찾기 · 다음 접속 창 · 첫 안내)가 떠 있으면 기다림 */
     [].some.call(D.querySelectorAll('#sheetWrap:not([hidden]), .sheet-wrap.open, .sheet.open, [role=dialog][aria-modal=true]'), vis); }

  /* ---------- 지켜보기 ---------- */
  var SAVE = /^(저장|등록|기록|추가|완료|확인|이대로 저장|보내기|만들기|시작)$/;
  function label(el) { return (el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim(); }
  function reset() { wander = []; closes = []; }
  D.addEventListener('input', function (e) { if (e.target && e.target.closest && !e.target.closest('#ds-lost')) reset(); }, true);
  D.addEventListener('submit', function (e) { if (!e.target.closest || !e.target.closest('#ds-lost')) reset(); }, true);
  D.addEventListener('click', function (e) {
    if (shown) return;
    var el = e.target && e.target.closest && e.target.closest('button, a[href], [role=button], [role=tab], [data-tab]');
    if (!el || el.closest('#ds-lost')) return;
    var t = label(el), t0 = now();
    if (SAVE.test(t) || (el.type === 'submit' && el.form)) return reset();   /* type 없는 단추도 submit 으로 읽히므로 폼 안의 것만 */
    if (/^(닫기|취소|✕|×)$/.test(t) || /닫기/.test(el.getAttribute('aria-label') || '')) { closes = closes.filter(function (x) { return t0 - x < 60000; }); closes.push(t0); }
    wander = wander.filter(function (x) { return t0 - x.at < 60000; }); wander.push({ at: t0, k: t.slice(0, 30) || el.tagName });
    var kinds = {}; wander.forEach(function (x) { kinds[x.k] = 1; });
    if ((wander.length >= 8 && Object.keys(kinds).length >= 4) || closes.length >= 3) setTimeout(tryShow, 900);
  }, true);
  window.addEventListener('popstate', function () { if (!shown) { wander.push({ at: now(), k: 'back:' + location.hash }); } });

  function tryShow() {
    if (shown || now() - born < 15000 || D.hidden) return;
    if (!window.DS_HELP_CTX || !(SVC = svc())) return;
    if (busy()) { setTimeout(tryShow, 2500); return; }
    show();
  }

  /* ---------- 기능 목록 읽기 (도움말 내용 파일) ---------- */
  var BASE = (function () { var s = D.querySelector('script[src*="help/ctx.js"]'); return s ? s.src.replace(/[?#].*$/, '').replace(/[^/]*$/, '') : '/help/'; })();
  function load(s) {
    var DATA = window.DS_HELP_DATA || {}; if (DATA[s]) return Promise.resolve();
    return new Promise(function (ok) { var sc = D.createElement('script'); sc.src = BASE + s + '.js'; sc.onload = sc.onerror = function () { ok(); }; D.head.appendChild(sc); });
  }
  var NAME = { ledger: '가계부', pet: '반려동물', baby: '태아 · 영유아' };
  function items() {
    var DATA = window.DS_HELP_DATA || {}, out = [];
    ['ledger', 'pet', 'baby'].forEach(function (s) {
      var d = DATA[s], ns = d && d.nodes || {};
      Object.keys(ns).forEach(function (k) { var n = ns[k]; if (!n || !n.t || n.hide || n.need === 'slim') return;   /* 걷어낸 기능은 찾기에서 뺌 */
        out.push({ id: s + ':' + k, s: s, t: n.t, d: n.d || '', w: [n.when || '', (n.how || []).join(' '), (n.fields || []).join(' ')].join(' ') }); });
    });
    return out;
  }
  function norm(s) { return String(s || '').toLowerCase().replace(/\s+/g, ''); }
  function search(q) {
    var words = String(q || '').trim().split(/\s+/).filter(Boolean); if (!words.length) return [];
    words = words.map(function (w) { var n = norm(w); return SYN[n] ? [n, norm(SYN[n])] : [n]; });
    return items().map(function (it) {
      var T = norm(it.t), Dd = norm(it.d), W = norm(it.w), sc = 0;
      words.forEach(function (alts) { var best = 0; alts.forEach(function (w) { var v = T.indexOf(w) >= 0 ? (T.indexOf(w) === 0 ? 12 : 9) : Dd.indexOf(w) >= 0 ? 4 : W.indexOf(w) >= 0 ? 1 : 0; if (v > best) best = v; }); sc += best ? best : -6; });
      if (it.s === SVC) sc += 1.5;
      return { it: it, sc: sc };
    }).filter(function (x) { return x.sc > 0; }).sort(function (a, b) { return b.sc - a.sc; }).slice(0, 5).map(function (x) { return x.it; });
  }

  /* ---------- 카드 ---------- */
  function css() {
    if (D.getElementById('ds-lost-css')) return;
    var st = D.createElement('style'); st.id = 'ds-lost-css';
    st.textContent = '#ds-lost{position:fixed;left:12px;right:12px;bottom:calc(92px + env(safe-area-inset-bottom));z-index:2147482990;max-width:520px;margin:0 auto;box-sizing:border-box;padding:18px 16px 14px;border-radius:22px;background:var(--u-surf,#FBF8F2);color:var(--u-ink,#1F1B16);box-shadow:0 14px 40px rgba(0,0,0,.2);border:1px solid var(--u-hair,rgba(0,0,0,.08));font:inherit;animation:dsLostIn .22s ease-out}'
      + '@keyframes dsLostIn{from{transform:translateY(14px);opacity:0}to{transform:none;opacity:1}}@media (prefers-reduced-motion:reduce){#ds-lost{animation:none}}'
      + '#ds-lost .lh{display:flex;align-items:center;gap:8px;margin:0 0 12px}#ds-lost .lh b{flex:1;font-size:16px;line-height:1.35}'
      + '#ds-lost .lx{flex:none;width:34px;height:34px;border-radius:50%;border:1px solid var(--u-hair2,rgba(0,0,0,.14));background:transparent;color:var(--u-ink2,#4A443C);font-size:16px;cursor:pointer}'
      + '#ds-lost form{display:flex;align-items:center;gap:8px;padding:4px 4px 4px 16px;border-radius:999px;background:var(--u-bg,#F3EEE3);border:1px solid var(--u-hair2,rgba(0,0,0,.12))}'
      + '#ds-lost input{flex:1;min-width:0;height:42px;border:0;background:transparent;font:inherit;font-size:16px;color:inherit;outline:none}'
      + '#ds-lost form button{flex:none;min-height:40px;padding:0 16px;border-radius:999px;border:0;background:var(--u-acc,#A8432F);color:var(--u-on,#fff);font:inherit;font-size:14px;font-weight:800;cursor:pointer}'
      + '#ds-lost .lc{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0 0}#ds-lost .lc button{min-height:34px;padding:0 13px;border-radius:999px;border:1px solid var(--u-hair2,rgba(0,0,0,.14));background:transparent;color:var(--u-ink2,#4A443C);font:inherit;font-size:13px;cursor:pointer}'
      + '#ds-lost ul{list-style:none;margin:10px 0 0;padding:0;max-height:min(46vh,300px);overflow:auto}#ds-lost li+li{border-top:1px solid var(--u-hair,rgba(0,0,0,.08))}'
      + '#ds-lost li button{display:flex;align-items:center;gap:10px;width:100%;min-height:52px;padding:8px 4px;border:0;background:transparent;text-align:left;font:inherit;color:inherit;cursor:pointer}'
      + '#ds-lost li i{flex:none;font-style:normal;font-size:11px;font-weight:800;padding:3px 8px;border-radius:999px;background:var(--u-soft,#F0E2DB);color:var(--u-acc,#A8432F)}'
      + '#ds-lost li span{flex:1;min-width:0}#ds-lost li b{display:block;font-size:15px}#ds-lost li small{display:block;font-size:12.5px;color:var(--u-mid,#7A7266);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#ds-lost li em{flex:none;font-style:normal;color:var(--u-mid,#7A7266)}'
      + '#ds-lost .le{margin:12px 2px 0;font-size:13px;color:var(--u-mid,#7A7266)}#ds-lost .lf{display:flex;justify-content:space-between;gap:8px;margin:12px 0 0}#ds-lost .lf button{min-height:36px;padding:0 6px;border:0;background:transparent;font:inherit;font-size:13px;color:var(--u-mid,#7A7266);cursor:pointer;text-decoration:underline;text-underline-offset:3px}';
    D.head.appendChild(st);
  }
  function close(why) {
    var w = D.getElementById('ds-lost'); if (w) w.remove();
    try { if (why === 'snooze') LS.setItem(SNZ, String(now() + 3 * 864e5)); if (why === 'off') LS.setItem(OFF, '1'); } catch (e) {}
  }
  function show() {
    shown = true; css();
    var w = D.createElement('section'); w.id = 'ds-lost'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-label', '기능 찾기'); w.setAttribute('data-no-report', '1');
    w.innerHTML = '<div class="lh"><b>혹시 찾으시는 기능이 있나요?</b><button type="button" class="lx" data-lost="x" aria-label="닫기">✕</button></div>'
      + '<form><input type="search" enterkeyhint="search" autocomplete="off" placeholder="찾는 기능을 입력하시길 바랍니다" aria-label="찾는 기능"><button type="submit">찾기</button></form>'
      + '<div class="lc">' + (EX[SVC] || EX.ledger).map(function (x) { return '<button type="button" data-lost-q="' + esc(x) + '">' + esc(x) + '</button>'; }).join('') + '</div>'
      + '<div class="lr"></div><div class="lf"><button type="button" data-lost="snooze">괜찮습니다</button><button type="button" data-lost="off">다시 묻지 않기</button></div>';
    D.body.appendChild(w);
    var inp = w.querySelector('input'), box = w.querySelector('.lr'), chips = w.querySelector('.lc'), ready = Promise.all(['ledger', 'pet', 'baby'].map(load));
    function run(q) {
      ready.then(function () {
        var r = search(q); chips.hidden = !!String(q).trim();
        if (!String(q).trim()) { box.innerHTML = ''; return; }
        box.innerHTML = r.length ? '<ul>' + r.map(function (it) { return '<li><button type="button" data-lost-go="' + esc(it.id) + '"><i>' + esc(NAME[it.s]) + '</i><span><b>' + esc(it.t) + '</b><small>' + esc(it.d) + '</small></span><em>›</em></button></li>'; }).join('') + '</ul>'
          : '<p class="le">찾는 기능이 없습니다. 다른 말로 찾아보시길 바랍니다.</p>';
      });
    }
    var tm; inp.addEventListener('input', function () { clearTimeout(tm); tm = setTimeout(function () { run(inp.value); }, 160); });
    w.querySelector('form').addEventListener('submit', function (e) { e.preventDefault(); run(inp.value); });
    w.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var a = b.getAttribute('data-lost'), q = b.getAttribute('data-lost-q'), g = b.getAttribute('data-lost-go');
      if (a === 'x' || a === 'snooze') return close('snooze');
      if (a === 'off') return close('off');
      if (q) { inp.value = q; run(q); return; }
      if (g) { close(); try { DS_HELP_CTX.open(g); } catch (x) {} }
    });
    D.addEventListener('keydown', function k(e) { if (e.key === 'Escape' && D.getElementById('ds-lost')) { close('snooze'); D.removeEventListener('keydown', k); } });
  }

  window.DS_LOST = { stats: function () { return { w: wander.length, c: closes.length, shown: shown, age: now() - born }; }, show: function () { SVC = svc() || 'ledger'; if (!D.getElementById('ds-lost')) show(); }, search: function (q) { SVC = SVC || svc(); return search(q); } };
})();
