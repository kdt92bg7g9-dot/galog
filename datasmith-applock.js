/* 앱 잠금(Face ID · Touch ID) — 아이폰 앱 안에서만(2026-11-23 대표 「Face ID 빌드 준비해」)
   · 켜고 끄기: 내 계정 「앱 잠금」 카드. 이 휴대폰에만 저장(localStorage 'ds.applock.v1') — 서버로 보내지 않음.
   · 얼굴 · 지문은 휴대폰(iOS)이 직접 확인하고, 가록은 「풀림 / 안 풀림」 결과만 받음. 휴대폰 암호로도 풀 수 있음(잠겨서 못 들어가는 일이 없게).
   · 잠그는 때: 앱을 새로 열 때 · 앱을 1분 넘게 떠났다 돌아올 때. 앱을 떠나는 순간에는 화면을 가려 앱 전환 화면에 기록이 비치지 않게 함.
   · 웹 브라우저 · 안드로이드 · 기능이 없는 휴대폰에서는 아무것도 하지 않음. datasmith-theme.js 가 켜 둔 휴대폰에서만 이 파일을 불러옴. */
(function () {
  if (window.DS_APPLOCK) return;
  var APP = /GalogApp\//.test(navigator.userAgent || '');
  var K = 'ds.applock.v1', OK = 'ds.applock.ok', AWAY = 'ds.applock.away', GRACE = 60000;
  var root = document.documentElement, busy = false, cover = null;
  function plug() { try { return (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.NativeBiometric) || null; } catch (e) { return null; } }
  function appPlug() { try { return (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App) || null; } catch (e) { return null; } }
  function on() { try { return localStorage.getItem(K) === '1'; } catch (e) { return false; } }
  function setOn(v) { try { if (v) localStorage.setItem(K, '1'); else localStorage.removeItem(K); } catch (e) {} }
  function okSet(v) { try { if (v) sessionStorage.setItem(OK, '1'); else sessionStorage.removeItem(OK); } catch (e) {} }
  function name(t) { return t === 2 ? 'Face ID' : t === 1 ? 'Touch ID' : '휴대폰 잠금'; }
  function tx(s, t) { return s.split('{t}').join(name(t)); }

  /* 이 휴대폰에서 쓸 수 있는지 — 쓸 수 있으면 종류 번호, 아니면 null */
  async function avail() {
    var p = plug(); if (!APP || !p) return null;
    try { var r = await p.isAvailable({ useFallback: true }); return r && r.isAvailable ? (+r.biometryType || 0) : null; } catch (e) { return null; }
  }
  async function verify(t) {
    var p = plug(); if (!p) return false;
    try { await p.verifyIdentity({ reason: '가록을 열려면 본인 확인이 필요합니다', title: '가록 잠금 풀기', subtitle: tx('{t}로 확인합니다', t), useFallback: true }); return true; } catch (e) { return false; }
  }

  var CSS = '#ds-lock{position:fixed;inset:0;z-index:2147483646;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:32px;'
    + 'background:var(--u-bg,var(--bg,#F3EEE3));color:var(--u-ink,var(--ink,#211C19));font-family:"Pretendard Variable",Pretendard,"Apple SD Gothic Neo",system-ui,sans-serif;text-align:center}'
    + '#ds-lock .lk-m{font-family:"Cormorant Garamond",serif;font-size:44px;line-height:1}#ds-lock h2{margin:4px 0 0;font-size:19px}#ds-lock p{margin:0;font-size:14px;color:var(--u-mid,var(--mid,#6E645C))}'
    + '#ds-lock button{min-height:48px;border-radius:999px;font:inherit;font-size:15px;font-weight:700;padding:0 26px;cursor:pointer}'
    + '#ds-lock .lk-go{border:0;background:var(--u-acc,var(--gold,#A8402E));color:var(--u-on,#fff);margin-top:6px}'
    + '#ds-lock .lk-out{border:0;background:none;color:var(--u-mid,var(--mid,#6E645C));font-weight:500;font-size:13px;text-decoration:underline}'
    + 'html.ds-locked body{visibility:hidden}';
  function css() { if (document.getElementById('ds-lock-css')) return; var s = document.createElement('style'); s.id = 'ds-lock-css'; s.textContent = CSS; (document.head || root).appendChild(s); }

  /* 가림막: ask 가 true 면 「열기」 단추까지, false 면 앱 전환 화면용 가림만 */
  function show(ask, t) {
    css(); root.classList.add('ds-locked');
    if (!cover) { cover = document.createElement('div'); cover.id = 'ds-lock'; cover.setAttribute('role', 'dialog'); cover.setAttribute('aria-modal', 'true'); cover.setAttribute('data-no-report', ''); root.appendChild(cover); }
    cover.innerHTML = '<div class="lk-m" aria-hidden="true">家</div><h2>가록이 잠겨 있습니다</h2>'
      + (ask ? '<p>' + tx('{t}로 본인을 확인하면 열립니다.', t) + '</p><button type="button" class="lk-go">' + tx('{t}로 열기', t) + '</button><button type="button" class="lk-out">' + '다른 계정으로 로그인' + '</button>' : '');
    if (!ask) return;
    cover.querySelector('.lk-go').onclick = function () { unlock(t); };
    cover.querySelector('.lk-out').onclick = function () {
      if (!confirm('로그아웃하고 로그인 화면으로 갑니다. 저장된 기록은 그대로 남습니다.')) return;
      try { Object.keys(localStorage).forEach(function (k) { if (/^sb-.*-auth-token$/.test(k)) localStorage.removeItem(k); }); } catch (e) {}
      okSet(true); hide(); location.replace('/login.html');
    };
  }
  function hide() { root.classList.remove('ds-locked'); if (cover) { cover.remove(); cover = null; } }
  async function unlock(t) {
    if (busy) return; busy = true;
    var ok = await verify(t); busy = false;
    if (ok) { okSet(true); hide(); } else show(true, t);
  }
  async function lockNow() {
    var t = await avail();
    if (t === null) { okSet(true); hide(); return; }   /* 기능이 꺼졌거나 없어진 휴대폰 — 잠그지 않음 */
    show(true, t); unlock(t);
  }

  /* 앱을 떠날 때 가리고, 1분 넘게 지나 돌아오면 다시 확인 */
  function watch() {
    var a = appPlug(); if (!a || !a.addListener) return;
    try {
      a.addListener('appStateChange', function (s) {
        if (!on()) return;
        if (!s || !s.isActive) { try { sessionStorage.setItem(AWAY, String(Date.now())); } catch (e) {} if (!busy) show(false); return; }
        var away = 0; try { away = +sessionStorage.getItem(AWAY) || 0; } catch (e) {}
        if (busy) return;   /* Face ID 창이 떠 있는 동안에도 앱이 잠깐 비활성이 됨 */
        if (away && Date.now() - away > GRACE) { okSet(false); lockNow(); } else { var ok0 = false; try { ok0 = sessionStorage.getItem(OK) === '1'; } catch (e) {} if (ok0) hide(); else lockNow(); }
      });
    } catch (e) {}
  }

  /* 내 계정 「앱 잠금」 카드 */
  async function mount(card) {
    if (!card) return;
    var t = await avail(); if (t === null) return;   /* 앱이 아니거나 쓸 수 없는 휴대폰에서는 카드를 숨긴 그대로 */
    var box = card.querySelector('#lock-on'), lab = card.querySelector('#lock-lab'), msg = card.querySelector('#lock-msg'), sub = card.querySelector('#lock-sub');
    if (lab) lab.textContent = tx('{t}로 잠그기', t);
    if (sub) sub.textContent = tx('앱을 열 때와 1분 넘게 다른 앱을 쓰다 돌아올 때 {t}로 본인을 확인합니다. 얼굴 · 지문 정보는 휴대폰이 확인하며 가록으로 보내지 않습니다. 이 휴대폰에만 적용됩니다.', t);
    box.checked = on(); card.hidden = false;
    box.onchange = async function () {
      var want = box.checked; box.disabled = true;
      var ok = await verify(t); box.disabled = false;   /* 켤 때도 끌 때도 본인 확인 — 휴대폰을 잠깐 빌린 사람이 끄지 못하게 */
      if (!ok) { box.checked = !want; if (msg) msg.textContent = '확인하지 못해 바꾸지 않았습니다.'; return; }
      setOn(want); okSet(true);
      if (msg) msg.textContent = want ? tx('켰습니다. 다음에 앱을 열 때부터 {t}로 확인합니다.', t) : '껐습니다.';
    };
  }

  window.DS_APPLOCK = { mount: mount, on: on };
  if (!APP) return;
  watch();
  try { if (on() && sessionStorage.getItem(OK) !== '1') { show(false); lockNow(); } } catch (e) {}
})();
