/* DATASMITH 서비스 평가 카드 (v2.82.0)
   · 서비스를 몇 분 이용했고 몇 번 방문한 이용자에게, 불쾌하지 않은 간격으로 별점·희망 월 구독료·한 줄 의견을 묻습니다.
   · 표시 여부·간격·단계(초창기=여러 번 / 유료화 후=1번)는 서버(SQL 1037, ds_feedback_my_state)가 정합니다. SQL 이 없으면 아무것도 표시하지 않습니다.
   · 입력 중이거나 창이 열려 있으면 띄우지 않고, "나중에"·"다시 보지 않기"를 언제든 고를 수 있습니다. 외부 호출 없음(자사 Supabase 만).
   · 되돌리기: global-nav.js 의 "v2.82.0 FEEDBACK" 블록 삭제. */
(function () {
  'use strict';
  if (window.__DS_FB__) return; window.__DS_FB__ = true;
  var m = /^\/datasmith-(asset|pet|cv|workout|business|cnc|envelope)(\/|$)/.exec(location.pathname); if (!m) return; if (m[1] === 'envelope') m[1] = 'cnc';
  var SVC = { asset: 'livfolio', pet: 'moapet', cv: 'resume', workout: 'workout', business: 'business', cnc: 'cnc' }[m[1]];
  var NAME = { asset: 'Asset', pet: 'Pet', cv: 'CV', workout: 'Workout', business: 'Business', cnc: 'Envelope' }[m[1]];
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
    return !!document.querySelector('dialog[open],[aria-modal="true"],.ov.on,.ov.open,.sheet.on,.sheet.open,.dsq-ov,.ds-modal');
  }
  function client() {
    if (sb) return sb; if (window.__liveraGateSb) return (sb = window.__liveraGateSb);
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
    s.textContent = '#ds-fb{position:fixed;right:14px;bottom:14px;width:min(400px,calc(100vw - 28px));max-height:calc(100vh - 28px);overflow:auto;z-index:2147483000;background:#121214;color:#F4F3EF;border:1px solid rgba(244,243,239,.28);box-shadow:0 14px 44px rgba(0,0,0,.5);padding:18px 18px 16px;font-family:inherit;font-size:13px;line-height:1.65;box-sizing:border-box}'
      + 'html[data-ds-theme="light"] #ds-fb{background:#fff;color:#1A1A1D;border-color:rgba(10,10,11,.2)}'
      + '#ds-fb b.t{display:block;font-size:15px;font-weight:700;margin-bottom:2px}#ds-fb .s{font-size:11.5px;opacity:.7}'
      + '#ds-fb .q{font-size:12px;font-weight:600;margin:14px 0 6px}#ds-fb .stars{display:flex;gap:4px;margin-top:10px}'
      + '#ds-fb .stars button{flex:1;font-size:24px;line-height:1;padding:8px 0;background:none;border:1px solid rgba(127,127,127,.35);color:inherit;cursor:pointer;opacity:.55}'
      + '#ds-fb .stars button.on{opacity:1;color:#E3C98F;border-color:#E3C98F}html[data-ds-theme="light"] #ds-fb .stars button.on{color:#8A5F10;border-color:#8A5F10}'
      + '#ds-fb .chips{display:flex;flex-wrap:wrap;gap:6px}#ds-fb .chips button{font:inherit;font-size:12px;padding:7px 11px;background:none;border:1px solid rgba(127,127,127,.4);color:inherit;cursor:pointer}'
      + '#ds-fb .chips button.on{border-color:#E3C98F;color:#E3C98F;font-weight:600}html[data-ds-theme="light"] #ds-fb .chips button.on{border-color:#8A5F10;color:#8A5F10}'
      + '#ds-fb input,#ds-fb textarea{width:100%;font:inherit;font-size:13px;padding:9px 10px;background:transparent;color:inherit;border:1px solid rgba(127,127,127,.4);box-sizing:border-box;border-radius:0}'
      + '#ds-fb textarea{min-height:56px;resize:vertical}#ds-fb .act{display:flex;gap:8px;margin-top:14px;flex-wrap:wrap}'
      + '#ds-fb .act button{font:inherit;font-size:12px;font-weight:600;padding:10px 14px;background:none;border:1px solid rgba(127,127,127,.45);color:inherit;cursor:pointer;min-height:40px}'
      + '#ds-fb .act .go{background:#E3C98F;border-color:#E3C98F;color:#0A0A0B;flex:1}#ds-fb .act .go:disabled{opacity:.45}html[data-ds-theme="light"] #ds-fb .act .go{background:#8A5F10;border-color:#8A5F10;color:#fff}'
      + '#ds-fb .nv{display:block;margin-top:10px;background:none;border:0;color:inherit;opacity:.6;font:inherit;font-size:11px;text-decoration:underline;cursor:pointer;padding:0}'
      + '#ds-fb .fine{font-size:10.5px;opacity:.6;margin-top:10px;line-height:1.55}#ds-fb .er{color:#FF9B8F;font-size:11.5px;margin-top:6px}'
      + '@media(max-width:560px){#ds-fb{left:10px;right:10px;width:auto;bottom:10px}}';
    document.head.appendChild(s);
  }
  var BANDS = [['free', '무료로만 쓸래요'], ['p1', '3천원 이하'], ['p2', '3천~5천원'], ['p3', '5천~1만원'], ['p4', '1만~2만원'], ['p5', '2만원 초과']];
  var INTENT = [['yes', '계속 쓸 것 같아요'], ['maybe', '고민돼요'], ['no', '어려울 것 같아요']];
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function chips(name, arr) { return '<div class="chips" data-g="' + name + '">' + arr.map(function (x) { return '<button type="button" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>'; }

  function show() {
    shown = true; css();
    var d = document.createElement('div'); d.id = 'ds-fb'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', '서비스 평가');
    var paid = state && state.phase === 'paid';
    d.innerHTML = '<b class="t">DATASMITH ' + esc(NAME) + ', 어떠셨나요?</b><span class="s">1분이면 돼요. 남겨 주신 의견은 서비스를 더 좋게 만드는 데 써요.</span>'
      + '<div class="stars" role="radiogroup" aria-label="별점">' + [1, 2, 3, 4, 5].map(function (n) { return '<button type="button" role="radio" aria-checked="false" aria-label="' + n + '점" data-n="' + n + '">★</button>'; }).join('') + '</div>'
      + '<div id="ds-fb-more" style="display:none">'
      + '<div class="q">나중에 유료가 되어도 계속 쓰실 것 같나요?</div>' + chips('intent', INTENT)
      + '<div class="q">한 달에 어느 정도면 기분 좋게 쓰실 수 있을까요?</div>' + chips('band', BANDS)
      + '<input id="ds-fb-krw" type="number" inputmode="numeric" min="0" max="1000000" placeholder="직접 입력 (원, 선택)" aria-label="희망 월 구독료(원)" style="margin-top:8px">'
      + '<div class="q">좋았던 점이나 바라는 점 (선택)</div><textarea id="ds-fb-c" maxlength="300" placeholder="연락처·계좌번호·주민번호는 적지 마세요"></textarea>'
      + '<div class="er" id="ds-fb-er" role="alert"></div>'
      + '<div class="act"><button type="button" class="go" id="ds-fb-go">보내기</button><button type="button" id="ds-fb-later">나중에</button></div></div>'
      + '<div class="act" id="ds-fb-act0"><button type="button" id="ds-fb-later0">나중에</button></div>'
      + '<button type="button" class="nv" id="ds-fb-never">다시 보지 않기</button>'
      + '<div class="fine">※ 희망 금액은 의견을 듣기 위한 질문이에요. 실제 요금을 약속하거나 정하는 것은 아니에요.' + (paid ? '' : ' 이 질문은 가끔 다시 나올 수 있어요.') + '</div>';
    document.body.appendChild(d);
    var stars = 0, band = '', intent = '', $ = function (id) { return document.getElementById(id); };
    function close() { if (d.parentNode) d.parentNode.removeChild(d); }
    d.addEventListener('click', function (e) {
      var s = e.target.closest('.stars button');
      if (s) { stars = +s.dataset.n; d.querySelectorAll('.stars button').forEach(function (b) { var on = +b.dataset.n <= stars; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(+b.dataset.n === stars)); }); $('ds-fb-more').style.display = 'block'; $('ds-fb-act0').style.display = 'none'; return; }
      var c = e.target.closest('.chips button');
      if (c) { var g = c.parentNode, on = !c.classList.contains('on'); g.querySelectorAll('button').forEach(function (b) { b.classList.remove('on'); }); if (on) c.classList.add('on'); var v = on ? c.dataset.v : ''; if (g.dataset.g === 'band') { band = v; if (v) $('ds-fb-krw').value = ''; } else intent = v; return; }
    });
    $('ds-fb-krw').addEventListener('input', function () { if (this.value) { band = ''; d.querySelectorAll('[data-g=band] button').forEach(function (b) { b.classList.remove('on'); }); } });
    function later() { log('later'); close(); }
    $('ds-fb-later').onclick = later; $('ds-fb-later0').onclick = later;
    $('ds-fb-never').onclick = function () { log('never'); close(); };
    $('ds-fb-go').onclick = function () {
      if (!stars) return;
      var cm = ($('ds-fb-c').value || '').trim(), er = $('ds-fb-er'); er.textContent = '';
      if (cm && window.DS_GUARD && DS_GUARD.screen) { try { var r = DS_GUARD.screen([cm]); if (!r.ok) { er.textContent = r.message || '의견 내용을 확인해 주세요.'; return; } cm = (r.values && r.values[0]) || cm; } catch (e) {} }
      var krw = $('ds-fb-krw').value ? Math.max(0, Math.min(1000000, parseInt($('ds-fb-krw').value, 10) || 0)) : null;
      log('submit', { p_stars: stars, p_intent: intent || null, p_price_band: krw != null ? 'custom' : (band || null), p_price_krw: krw, p_comment: cm || null });
      d.innerHTML = '<b class="t">소중한 의견 감사합니다</b><span class="s">더 좋은 서비스로 거듭나겠습니다.</span>';
      setTimeout(close, 3000);   /* 3초 뒤 자동으로 사라짐 */
    };
    document.addEventListener('keydown', function esc2(e) { if (e.key === 'Escape' && d.parentNode) { later(); document.removeEventListener('keydown', esc2); } });
  }
})();
