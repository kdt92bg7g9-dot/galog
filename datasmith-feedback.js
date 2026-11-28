/* 가록 서비스 평가 카드 (v2.82.0 · 2026-11-20 가계부 · 다이어리만, 희망 금액 질문은 플랜 종료로 뺌)
   · 서비스를 몇 분 이용했고 몇 번 방문한 이용자에게, 불쾌하지 않은 간격으로 별점·한 줄 의견을 묻습니다.
   · 표시 여부·간격·단계(초창기=여러 번 / 유료화 후=1번)는 서버(SQL 1037, ds_feedback_my_state)가 정합니다. SQL 이 없으면 아무것도 표시하지 않습니다.
   · 입력 중이거나 창이 열려 있으면 띄우지 않고, "나중에"·"다시 보지 않기"를 언제든 고를 수 있습니다. 외부 호출 없음(자사 Supabase 만).
   · 되돌리기: global-nav.js 의 "v2.82.0 FEEDBACK" 블록 삭제. */
(function () {
  'use strict';
  if (window.__DS_FB__) return; window.__DS_FB__ = true;
  /* 2026-11-20 대표 지시: 가계부 · 다이어리에만(이력서 · 스포츠는 종료 예정, Envelope · Business · Project 는 가계부로 묶음) */
  var m = /^\/(semteo|ledger|asset|pet|baby)(\/|$)/.exec(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '')); if (!m) return;
  var SVC = m[1] === 'semteo' || m[1] === 'ledger' || m[1] === 'asset' ? 'asset' : 'pet';
  var NAME = SVC === 'asset' ? '가계부' : '다이어리';
  var VKEY = 'ds.fb.v.' + SVC, TKEY = 'ds.fb.t.' + SVC, SKEY = 'ds.fb.s.' + SVC;
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) {} return null; }
  function ss(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (e) {} return null; }

  /* 방문 횟수: 마지막 방문 후 30분이 지났거나 새 탭 세션일 때 1회 증가 */
  var visits = parseInt(ls(VKEY) || '0', 10) || 0, lastT = parseInt(ls(TKEY) || '0', 10) || 0;
  if (!ss(SKEY)) { if (Date.now() - lastT > 30 * 60 * 1000 || !visits) { visits++; ls(VKEY, String(visits)); } ss(SKEY, '1'); }
  ls(TKEY, String(Date.now()));

  var secs = 0, shown = false, state = null, asked = false, sb = null;
  function busy() {
    var a = document.activeElement; if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return true;
    return [].some.call(document.querySelectorAll('dialog[open],[aria-modal="true"],.ov.on,.ov.open,.sheet.on,.sheet.open,.dsq-ov,.ds-modal'), function (el) { return el.getClientRects().length > 0; });   /* 숨겨진 창(hidden 안의 시트)은 열린 것으로 보지 않음 */
  }
  function client() {
    if (sb) return sb; if (window.__dsGateSb) return (sb = window.__dsGateSb); if (window.__dsBlockSb) return (sb = window.__dsBlockSb);
    if (window.supabase && window.supabase.createClient) return (sb = window.__dsBlockSb = window.supabase.createClient('https://rnyfvhttbqkuaixotloc.supabase.co', 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-'));
    return null;
  }
  function loadState(cb) {
    var c = client(); if (!c) return;
    asked = true;
    c.auth.getSession().then(function (r) {
      if (!(r && r.data && r.data.session)) return;
      return c.rpc('ds_feedback_my_state', { p_service: SVC }).then(function (x) { if (!x || x.error || !x.data) return; state = x.data; cb(); });
    }).catch(function () {});
  }
  function tick() {
    if (shown) return;
    if (document.visibilityState === 'visible') secs += 5;
    if (!asked && secs >= 30 && visits >= 1) loadState(function () {});   // 판단용 정보를 미리 받아 둠
    if (!state || !state.eligible) return;
    if (secs < state.min_seconds || visits < state.min_visits) return;
    if (busy()) return;
    show();
  }
  setInterval(tick, 5000);

  function log(action, extra) {
    var c = client(); if (!c) return;
    var a = { p_service: SVC, p_action: action, p_version: '2.82' };
    for (var k in (extra || {})) a[k] = extra[k];
    try { c.rpc('ds_feedback_submit', a).then(function () {}, function () {}); } catch (e) {}
  }

  function css() {
    if (document.getElementById('ds-fb-css')) return;
    var s = document.createElement('style'); s.id = 'ds-fb-css';
    s.textContent = '#ds-fb{position:fixed;right:14px;bottom:14px;width:min(400px,calc(100vw - 28px));max-height:calc(100vh - 28px);overflow:auto;z-index:2147483000;background:var(--u-surf,var(--surf));color:var(--u-ink,var(--ink));border:1px solid var(--u-hair2,var(--hair2));border-radius:18px;box-shadow:0 14px 44px rgba(31,27,22,.18);padding:18px 18px 16px;font-family:inherit;font-size:14px;line-height:1.6}'
      + '#ds-fb b.t{display:block;font-size:16px;font-weight:700;margin-bottom:2px}#ds-fb .s{font-size:13px;color:var(--u-mid,var(--mid))}'
      + '#ds-fb .q{font-size:13.5px;font-weight:700;margin:14px 0 6px}#ds-fb .stars{display:flex;gap:6px;margin-top:10px}'
      + '#ds-fb .stars button{flex:1;font-size:24px;line-height:1;padding:9px 0;background:none;border:1px solid var(--u-hair2,var(--hair2));border-radius:12px;color:var(--u-mid,var(--mid));cursor:pointer}'
      + '#ds-fb .stars button.on{color:var(--u-acc,var(--gold));border-color:var(--u-acc,var(--gold));background:var(--u-soft,transparent)}'
      + '#ds-fb textarea{width:100%;font:inherit;font-size:14px;padding:10px 12px;background:var(--u-bg,transparent);color:inherit;border:1px solid var(--u-hair2,var(--hair2));border-radius:12px;box-sizing:border-box;min-height:64px;resize:vertical}'
      + '#ds-fb .act{display:flex;gap:8px;margin-top:14px;flex-wrap:wrap}'
      + '#ds-fb .act button{font:inherit;font-size:14px;font-weight:700;padding:10px 16px;background:none;border:1px solid var(--u-hair2,var(--hair2));border-radius:12px;color:inherit;cursor:pointer;min-height:44px}'
      + '#ds-fb .act .go{background:var(--u-acc,var(--gold));border-color:var(--u-acc,var(--gold));color:var(--u-on,var(--coal));flex:1}#ds-fb .act .go:disabled{opacity:.45}'
      + '#ds-fb .nv{display:block;margin-top:10px;background:none;border:0;color:var(--u-mid,var(--mid));font:inherit;font-size:12.5px;text-decoration:underline;cursor:pointer;padding:0;min-height:32px}'
      + '#ds-fb .er{color:var(--u-acc,var(--gold));font-size:13px;margin-top:6px}'
      + '@media(max-width:560px){#ds-fb{left:10px;right:10px;width:auto;bottom:10px}}';
    document.head.appendChild(s);
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  function show() {
    shown = true; css();
    var d = document.createElement('div'); d.id = 'ds-fb'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', '서비스 평가');
        d.innerHTML = '<b class="t">가록 ' + esc(NAME) + ', 어떠셨습니까?</b><span class="s">별점과 한 줄이면 됩니다. 남겨 주신 의견은 서비스를 더 좋게 만드는 데 씁니다.</span>'
      + '<div class="stars" role="radiogroup" aria-label="별점">' + [1, 2, 3, 4, 5].map(function (n) { return '<button type="button" role="radio" aria-checked="false" aria-label="' + n + '점" data-n="' + n + '">★</button>'; }).join('') + '</div>'
      + '<div id="ds-fb-more" style="display:none">'
      + '<div class="q">좋았던 점이나 바라는 점 (선택)</div><textarea id="ds-fb-c" maxlength="300" placeholder="연락처·계좌번호·주민번호는 적지 마시길 바랍니다"></textarea>'
      + '<div class="er" id="ds-fb-er" role="alert"></div>'
      + '<div class="act"><button type="button" class="go" id="ds-fb-go">보내기</button><button type="button" id="ds-fb-later">나중에</button></div></div>'
      + '<div class="act" id="ds-fb-act0"><button type="button" id="ds-fb-later0">나중에</button></div>'
      + '<button type="button" class="nv" id="ds-fb-never">다시 보지 않기</button>'
      + '';
    document.body.appendChild(d);
    var stars = 0, $ = function (id) { return document.getElementById(id); };
    function close() { if (d.parentNode) d.parentNode.removeChild(d); }
    d.addEventListener('click', function (e) {
      var s = e.target.closest('.stars button');
      if (s) { stars = +s.dataset.n; d.querySelectorAll('.stars button').forEach(function (b) { var on = +b.dataset.n <= stars; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(+b.dataset.n === stars)); }); $('ds-fb-more').style.display = 'block'; $('ds-fb-act0').style.display = 'none'; return; }
    });
    function later() { log('later'); close(); }
    $('ds-fb-later').onclick = later; $('ds-fb-later0').onclick = later;
    $('ds-fb-never').onclick = function () { log('never'); close(); };
    $('ds-fb-go').onclick = function () {
      if (!stars) return;
      var cm = ($('ds-fb-c').value || '').trim(), er = $('ds-fb-er'); er.textContent = '';
      if (cm && window.DS_GUARD && DS_GUARD.screen) { try { var r = DS_GUARD.screen([cm]); if (!r.ok) { er.textContent = r.message || '의견 내용을 확인해 주시길 바랍니다.'; return; } cm = (r.values && r.values[0]) || cm; } catch (e) {} }
      log('submit', { p_stars: stars, p_intent: null, p_price_band: null, p_price_krw: null, p_comment: cm || null });
      d.innerHTML = '<b class="t">의견 감사합니다</b><span class="s">보내 주신 내용으로 더 쓰기 편하게 다듬겠습니다.</span>';
      setTimeout(close, 3000);   /* 3초 뒤 자동으로 사라짐 */
    };
    document.addEventListener('keydown', function esc2(e) { if (e.key === 'Escape' && d.parentNode) { later(); document.removeEventListener('keydown', esc2); } });
  }
})();
