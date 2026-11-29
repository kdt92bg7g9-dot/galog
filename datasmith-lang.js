/* 가록 언어 전환 KR / EN (2026-11-16)
 *  - 지금 화면이 어느 언어판인지(window.DS_LANG = 'kr' | 'en') 알려 줍니다. 원본(주소에 /kr·/en 없음)은 'kr'.
 *  - [data-ds-lang-to="kr|en"] 를 누르면 같은 화면의 다른 언어판으로 갑니다(주소 뒤 ?…·#… 유지).
 *  - KR/EN 을 직접 누른 경우만 기기에 기억(ds-lang-pick). 그 전에는 브라우저 언어를 따릅니다(2026-11-16 대표 지시).
 * 이용자 데이터와 무관합니다. */
(function () {
  if (window.DS_LANG_READY) return; window.DS_LANG_READY = 1;
  /* 영어판 잠시 닫음(2026-11-16 대표 지시 「영어 버전 숨겨 두자 — 남겨는 두고, 글로벌 확장 때 쓴다」).
     다시 열 때: 여기 EN_OPEN 과 scripts/build-locales.js 의 EN_PUBLIC 을 true 로. 번역(i18n/en)은 지금도 함께 갱신합니다. */
  var EN_OPEN = false;   /* 2026-11-27 대표 「영어 일단 닫아 놔 — 전체에」로 다시 닫음(11-25 에 열었던 것). 다시 열 때 여기와 build-locales.js EN_PUBLIC 을 true 로 */
  /* 가록 앱(아이폰 · 안드로이드) 안에서는 한국어만(2026-11-27 대표 「심사관이 외국인인데 영어 버전 있으면 꼬투리」): 앱은 한국에서만 내고 장터 글도 한국어라,
     앱 안에서는 언어 고르기 · 한영 단추를 감추고 /en 주소는 /kr 로 보냅니다. 웹은 그대로 두 언어. */
  if (/GalogApp\//.test(navigator.userAgent || '')) EN_OPEN = false;
  window.DS_EN_OPEN = EN_OPEN;
  if (!EN_OPEN) {
    if (/^\/en(?=\/|$)/.test(location.pathname)) { location.replace('/kr' + (location.pathname.replace(/^\/en/, '') || '/') + location.search + location.hash); return; }
    try { if (localStorage.getItem('ds-lang-pick') === 'en') localStorage.removeItem('ds-lang-pick'); if (localStorage.getItem('ds-lang-last') === 'en') localStorage.setItem('ds-lang-last', 'kr'); } catch (e) {}
    var hs = document.createElement('style'); hs.textContent = '.cb-lang,.langsw,[data-ds-lang-to],[data-ds-lang-flip]{display:none!important}'; (document.head || document.documentElement).appendChild(hs);
  }
  var m = location.pathname.match(/^\/(kr|en)(?=\/|$)/);
  var cur = m ? m[1] : (document.documentElement.getAttribute('data-ds-lang') || 'kr');
  window.DS_LANG = cur;
  window.DS_switchLang = function (to) {
    if (to !== 'kr' && to !== 'en') return;
    try { localStorage.setItem('ds-lang-pick', to); localStorage.setItem('ds-lang-last', to); } catch (e) {}
    if (to === cur) return;
    var rest = location.pathname.replace(/^\/(kr|en)(?=\/|$)/, '') || '/';
    location.href = '/' + to + rest + location.search + location.hash;
  };
  function mark() {
    var a = document.querySelectorAll('[data-ds-lang-to]');
    for (var i = 0; i < a.length; i++) {
      var on = a[i].getAttribute('data-ds-lang-to') === cur;
      a[i].classList.toggle('on', on);
      if (on) a[i].setAttribute('aria-current', 'true'); else a[i].removeAttribute('aria-current');
    }
  }
  /* 머리줄 한 · 영 단추(2026-11-27 대표 「한영 버튼은 위에」): [data-ds-lang-flip] — 한국어 화면에서는 EN, 영어 화면에서는 KR 이 보이고 누르면 다른 언어로 */
  try { var fs = document.createElement('style'); fs.textContent = '[data-ds-lang-flip] .lf-' + (cur === 'en' ? 'en' : 'kr') + '{display:none}[data-ds-lang-flip]{font-weight:800;letter-spacing:.04em;text-decoration:none}'; (document.head || document.documentElement).appendChild(fs); } catch (e) {}
  document.addEventListener('click', function (e) {
    var f = e.target && e.target.closest && e.target.closest('[data-ds-lang-flip]');
    if (f) { e.preventDefault(); window.DS_switchLang(cur === 'en' ? 'kr' : 'en'); return; }
    var a = e.target && e.target.closest && e.target.closest('[data-ds-lang-to]');
    if (!a) return;
    e.preventDefault();
    window.DS_switchLang(a.getAttribute('data-ds-lang-to'));
  });
  /* 로그인한 계정에 언어 기억(서버 알림·메일을 이 언어로 보내기 위해, sql/1179). 기기마다 한 번만, 바뀌었을 때만. */
  function syncLang(tries) {
    var sb = window.__dsGateSb;
    if (!sb || !sb.auth) { if ((tries || 0) < 20) setTimeout(function () { syncLang((tries || 0) + 1); }, 500); return; }
    sb.auth.getSession().then(function (r) {
      var s = r && r.data && r.data.session; if (!s) return;
      var key = 'ds-lang-synced:' + s.user.id;
      try { if (localStorage.getItem(key) === cur) return; } catch (e) {}
      var meta = (s.user.user_metadata || {}).lang;
      /* 서버에 저장 함수가 아직 없다는 답(PGRST202)을 받았으면 7일 동안 다시 부르지 않습니다 — 화면을 열 때마다 실패하는 요청이 되풀이되지 않게. */
      var NF = 'ds-lang-nofn', skip = false; try { var nf = +localStorage.getItem(NF) || 0; skip = nf > 0 && Date.now() - nf < 7 * 864e5; } catch (e) {}
      if (skip && meta === cur) return;
      var p1 = meta === cur ? Promise.resolve() : sb.auth.updateUser({ data: { lang: cur } });
      Promise.resolve(p1).then(function () { return skip ? null : sb.rpc('ds_set_lang', { p_lang: cur }); })
        .then(function (x) { if (x && !x.error) { try { localStorage.setItem(key, cur); localStorage.removeItem(NF); } catch (e) {} } else if (x && x.error && (x.error.code === 'PGRST202' || x.status === 404)) { try { localStorage.setItem(NF, String(Date.now())); } catch (e) {} } }, function () {});
    }, function () {});
  }
  syncLang(0);

  /* 영어판 가입 기준 (2026-11-16 대표 결정 — 한국 기준으로 운영, docs/LEGAL-GLOBAL.md)
     ① 한국에 사는 사람만 가입(한국에 사는 외국인이 영어 화면으로 쓰도록). 이용자가 직접 고른 거주 국가로만 판단(위치 조회 없음).
        해외를 열 때는 ALLOW 에 나라를 더하기 전에 그 나라 법·약관(영어판 전용 약관 등)을 먼저 준비 — 기록: git v3.53.12~18.
     ② 나이는 한국어판과 같은 만 14세 이상(태어난 해로 확인, 미만이면 이 기기에서 30일 동안 다시 고를 수 없음).
     ③ 영어판에서는 광고(마케팅) 메일 동의 칸을 숨기고 늘 「동의 안 함」. */
  if (cur === 'en') {
    var ALLOW = ['KR'];
    function region() { var el = document.getElementById('ds-region'); return el ? el.value : ''; }
    function mountRegion() {
      var all = document.getElementById('cs-all');
      if (!all || document.getElementById('ds-region')) return;
      var lab = all.closest('label') || all;
      var w = document.createElement('div');
      w.style.cssText = 'margin:0 0 12px';
      var opts = '<option value="KR">South Korea</option><option value="OTHER">Another country</option>';   /* 한국만 받으므로 나라 목록 대신 두 가지(2026-11-16) */
      w.innerHTML = '<label for="ds-region" style="display:block;font-size:13px;font-weight:600;margin:0 0 6px">Where do you live? <em style="font-style:normal;opacity:.7">(required)</em></label>'
        + '<select id="ds-region" required style="width:100%;min-height:46px;padding:0 12px;border-radius:12px;font:inherit;font-size:14px;box-sizing:border-box"><option value="">Choose…</option>' + opts + '</select>'
        + '<p id="ds-region-msg" role="status" style="margin:8px 0 0;font-size:12.5px;line-height:1.6;display:none"></p>';
      var yNow = new Date().getFullYear(), yo = '';
      for (var y = yNow; y >= yNow - 100; y--) yo += '<option value="' + y + '">' + y + '</option>';
      w.innerHTML += '<label for="ds-byear" style="display:block;font-size:13px;font-weight:600;margin:12px 0 6px">Year of birth <em style="font-style:normal;opacity:.7">(required)</em></label>'
        + '<select id="ds-byear" required style="width:100%;min-height:46px;padding:0 12px;border-radius:12px;font:inherit;font-size:14px;box-sizing:border-box"><option value="">Choose…</option>' + yo + '</select>';
      lab.parentNode.insertBefore(w, lab);
      w.querySelector('#ds-byear').addEventListener('change', function () { ageSet(); check(false); });
      try { var saved = localStorage.getItem('ds-region'); if (saved) w.querySelector('select').value = saved; } catch (e) {}
      w.querySelector('select').addEventListener('change', function () { try { localStorage.setItem('ds-region', this.value); } catch (e) {} check(false); });
    }
    /* 나이: 태어난 해를 중립적으로 묻고, 만 14세 미만일 수 있으면 이 기기에서 30일 동안 가입을 막음 */
    function ageBlocked() { try { return +(localStorage.getItem('ds-age-block') || 0) > Date.now(); } catch (e) { return false; } }
    function ageOk() { var el = document.getElementById('ds-byear'); if (!el || !el.value) return null; return (new Date().getFullYear() - (+el.value)) > 14; }
    function ageSet() {
      var ok = ageOk(), cb = document.getElementById('cs-age');
      if (ok === false) { try { localStorage.setItem('ds-age-block', String(Date.now() + 30 * 864e5)); } catch (e) {} }
      if (cb) { cb.checked = ok === true && !ageBlocked(); try { cb.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) {} }
    }
    function check(show) {
      var m = document.getElementById('ds-region-msg'), r = region();
      var ag = ageOk();
      if (ageBlocked() || ag === false) { if (m) { m.textContent = 'Sorry, you must be at least 14 years old to use Galog.'; m.style.display = 'block'; } return false; }
      if (r && ag === null && show) { if (m) { m.textContent = 'Choose your year of birth.'; m.style.display = 'block'; } return false; }
      var bad = !r ? 'Choose where you live.' : ALLOW.indexOf(r) < 0 ? 'During the open beta, Galog is available only to people who live in South Korea.' : '';
      if (m) { m.textContent = bad; m.style.display = bad && (show || r) ? 'block' : 'none'; }
      return !bad;
    }
    function noMkt() {
      ['cs-mkt', 'cs2-mkt', 'mkt-on'].forEach(function (id) { var el = document.getElementById(id); if (el) el.checked = false; });
    }
    var st = document.createElement('style');
    st.textContent = 'label:has(#cs-age),label:has(#cs-mkt),label:has(#cs-mkt)+p.mk,label:has(#cs2-mkt),#mkt-card{display:none!important}';
    document.head.appendChild(st);
    document.addEventListener('click', function (e) {
      var t = e.target && e.target.closest && e.target.closest('#up-btn,[data-sso][data-m="up"],#cs2-ok,#cs-all,#cs2-all');
      if (!t) return;
      if (t.id === 'cs-all' || t.id === 'cs2-all') { setTimeout(noMkt, 0); return; }
      noMkt();
      if ((t.id === 'up-btn' || t.getAttribute('data-m') === 'up') && document.getElementById('cs-all') && !check(true)) {
        e.preventDefault(); e.stopImmediatePropagation();
        var sel = document.getElementById('ds-region'); if (sel) sel.focus();
      }
    }, true);
    var tries = 0, iv = setInterval(function () { mountRegion(); noMkt(); if (++tries > 40) clearInterval(iv); }, 500);
    if (document.readyState !== 'loading') mountRegion(); else document.addEventListener('DOMContentLoaded', mountRegion);
  }
  /* 처음 한 번 언어 고르기(2026-11-25 대표 지시): 이 기기에서 KR/EN 을 고른 적이 없으면 한 번만 묻습니다. 고른 값은 이 기기에만(ds-lang-pick). 관리자 · 약관 화면 · 앱 로그인 중간 화면에서는 묻지 않음 */
  function askOnce() {
    if (!EN_OPEN) return;
    try { if (localStorage.getItem('ds-lang-pick')) return; } catch (e) { return; }
    var p = location.pathname.replace(/^\/(kr|en)(?=\/|$)/, '');
    if (/^\/(admin-|policies\/|app-auth|unsubscribe|delete-account)/.test(p) || document.getElementById('ds-langask')) return;
    var w = document.createElement('div'); w.id = 'ds-langask'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', '\uc5b8\uc5b4 \uace0\ub974\uae30 · Choose language');
    w.innerHTML = '<div class="la-c"><b>\uc5b8\uc5b4\ub97c \uace0\ub974\uc2dc\uae38 \ubc14\ub78d\ub2c8\ub2e4</b><span>Choose your language</span><div class="la-b"><button type="button" data-la="kr">\ud55c\uad6d\uc5b4</button><button type="button" data-la="en">English</button></div><small>\ub0b4 \uacc4\uc815\uc5d0\uc11c \uc5b8\uc81c\ub4e0 \ubc14\uafc0 \uc218 \uc788\uc2b5\ub2c8\ub2e4 · You can change this anytime in Account.</small></div>';
    var st = document.createElement('style');
    st.textContent = '#ds-langask{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;padding:20px;background:rgba(20,18,14,.42)}#ds-langask .la-c{width:min(360px,100%);background:var(--u-surf,#fffdf8);color:var(--u-ink,#1d1b17);border-radius:22px;padding:24px 20px 18px;display:flex;flex-direction:column;gap:6px;text-align:center;box-shadow:0 20px 50px rgba(0,0,0,.18)}#ds-langask b{font-size:18px}#ds-langask span{font-size:14px;color:var(--u-mid,#6b665c)}#ds-langask .la-b{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:14px 0 6px}#ds-langask button{min-height:52px;border-radius:14px;border:1px solid var(--u-hair2,#d9d2c3);background:var(--u-bg,#f3eee3);color:inherit;font:inherit;font-size:16px;font-weight:700;cursor:pointer}#ds-langask button[data-la="' + cur + '"]{background:var(--u-acc,#b8452f);color:var(--u-on,#fff);border-color:transparent}#ds-langask small{font-size:12px;color:var(--u-mid,#6b665c);line-height:1.5}';
    document.head.appendChild(st); document.body.appendChild(w);
    w.addEventListener('click', function (e) { var b = e.target.closest('[data-la]'); if (!b) return; var to = b.getAttribute('data-la'); w.remove(); window.DS_switchLang(to); });
  }
  /* 머리줄이 없는 화면(로그인 · 소개 등)에도 맨 위 오른쪽에 한국어 · English 고르기(2026-11-27 대표 「인스타로 들어가면 영어로 켜짐 — 상단에서 바꿀 수 있게」) */
  function floatSw() {
    if (!EN_OPEN || document.getElementById('ds-langfl')) return;
    var p = location.pathname.replace(/^\/(kr|en)(?=\/|$)/, '');
    if (/^\/(admin-|app-auth)/.test(p)) return;
    var vis = [].some.call(document.querySelectorAll('[data-ds-lang-flip],[data-ds-lang-to]'), function (el) { return el.offsetParent !== null; });
    if (vis) return;
    var w = document.createElement('div'); w.id = 'ds-langfl'; w.setAttribute('role', 'group'); w.setAttribute('aria-label', 'Language');
    w.innerHTML = '<a href="#" data-ds-lang-to="kr" lang="ko"' + (cur === 'kr' ? ' aria-current="true"' : '') + '>\ud55c\uad6d\uc5b4</a><a href="#" data-ds-lang-to="en" lang="en"' + (cur === 'en' ? ' aria-current="true"' : '') + '>English</a>';
    var st = document.createElement('style');
    st.textContent = '#ds-langfl{position:fixed;top:calc(10px + env(safe-area-inset-top));right:12px;z-index:2147483600;display:flex;padding:3px;border-radius:999px;background:var(--u-surf,#fffdf8);border:1px solid var(--u-hair2,rgba(0,0,0,.18));box-shadow:0 6px 16px -10px rgba(0,0,0,.35)}#ds-langfl a{display:grid!important;place-items:center;min-height:34px;padding:0 12px;border-radius:999px;font:700 13px/1 Pretendard,system-ui,sans-serif;color:var(--u-mid,#6b6359);text-decoration:none}#ds-langfl a[aria-current]{background:var(--u-ink,#1d1b17);color:var(--u-surf,#fffdf8)}';
    document.head.appendChild(st); document.body.appendChild(w);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(floatSw, 400); }); else setTimeout(floatSw, 400);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(askOnce, 600); }); else setTimeout(askOnce, 600);
  mark();
  var raf = 0;
  try { new MutationObserver(function () { if (!raf) raf = (window.requestAnimationFrame || setTimeout)(function () { raf = 0; mark(); }, 60); }).observe(document.documentElement, { childList: true, subtree: true }); } catch (e) {}
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mark);
})();
