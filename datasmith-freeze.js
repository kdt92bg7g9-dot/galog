/* 화면 멈춤 대비(2026-11-29 대표 「서비스 이용 도중 클릭 먹통 · 먹통 되지 않게 백플랜을 마련해놔」)
   서비스 화면(가계부 · 반려동물 · 육아 · 내 계정)에서 아래 넷 가운데 하나가 보이면, 화면 아래에 「다시 불러오기」 안내를 띄웁니다.
   ① 눌러도 반응 없음: 단추 · 링크를 눌렀는데 1.5초 안에 화면이 하나도 바뀌지 않는 일이 15초 안에 3번
   ② 화면이 쉬지 않고 다시 그려짐: 1초에 400번 넘게 바뀌는 상태가 3초 이어짐(그리기 되풀이)
   ③ 화면이 오래 굳음: 4초 넘게 아무 일도 못 한 일이 30초 안에 2번
   ④ 프로그램 오류가 10초 안에 3번
   · 저장된 기록은 건드리지 않습니다. 「다시 불러오기」는 이용자가 눌러야만 합니다(저절로 새로 고치지 않음).
   · 오류 · 멈춤 종류는 익명 「화면 오류 자동 기록」(ds-errlog.js · 처리방침 그대로 — 계정 · 입력 내용 없음)으로 남겨 고치는 데 씁니다.
   · 끄기: localStorage ds.freeze.off=1. 보이지 않는 틀(?gsbg=1) 안에서는 쉽니다. */
(function () {
  'use strict';
  if (window.DS_FREEZE || window.top !== window) return;
  if (navigator.webdriver && !window.DS_FREEZE_TEST) return;   /* 자동 시험 중에는 쉼(시험이 일부러 켤 때만) */
  /* 정기 점검 안내(2026-11-29 대표 「점검 시간에는 간단한 팝업 — 느려질 수 있다고 양해 · 더 나은 서비스 제공을 위한 정기 점검」)
     예약 작업 「[2일마다] 가록 A-Z 점검 · 개선」과 같은 때: 한국 시간 홀수 날 03:40~06:00. 그날 한 번만(「확인」을 누르면 다시 안 뜸). 시각을 바꾸면 예약 작업도 함께 고친다. */
  (function () {
    try {
      var k = new Date((window.DS_FREEZE_TEST && DS_FREEZE_TEST.now) || Date.now() + 9 * 3600e3), d = k.getUTCDate(), m = k.getUTCHours() * 60 + k.getUTCMinutes();
      if (d % 2 !== 1 || m < 220 || m >= 360) return;
      var day = k.toISOString().slice(0, 10); if (localStorage.getItem('ds.mnt.seen') === day) return;
      var show = function () {
        if (document.getElementById('ds-mnt')) return;
        var st = document.createElement('style'); st.textContent = '#ds-mnt{position:fixed;inset:0;z-index:2147483001;display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(0,0,0,.32)}#ds-mnt>div{box-sizing:border-box;width:100%;max-width:340px;padding:24px 22px 18px;border-radius:22px;background:var(--u-surf,#FBF8F2);color:var(--u-ink,#1F1B16);text-align:center;font:inherit;box-shadow:0 16px 40px rgba(0,0,0,.22)}#ds-mnt b{display:block;font-size:17px;margin-bottom:8px}#ds-mnt p{margin:0 0 18px;font-size:14px;line-height:1.55;color:var(--u-ink2,#4A443C)}#ds-mnt button{width:100%;min-height:46px;border:0;border-radius:999px;background:var(--u-acc,#A8432F);color:var(--u-on,#fff);font:inherit;font-size:15px;font-weight:800;cursor:pointer}';
        document.head.appendChild(st);
        var w = document.createElement('div'); w.id = 'ds-mnt'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('data-no-report', '1');
        w.innerHTML = '<div><b>정기 점검 안내</b><p>더 나은 서비스 제공을 위한 정기 점검 중입니다.<br>점검 중에는 이용 도중 화면이 느려질 수 있습니다.<br>양해해 주시길 바랍니다.</p><button type="button">확인</button></div>';
        var close = function () { try { localStorage.setItem('ds.mnt.seen', day); } catch (e) {} w.remove(); };
        w.querySelector('button').addEventListener('click', close);
        w.addEventListener('click', function (e) { if (e.target === w) close(); });
        document.body.appendChild(w);
      };
      if (document.body) setTimeout(show, 600); else document.addEventListener('DOMContentLoaded', function () { setTimeout(show, 600); });
    } catch (e) {}
  })();
  try { if (localStorage.getItem('ds.freeze.off') === '1') return; } catch (e) {}
  var D = document, muts = 0, lastMut = Date.now(), shown = false, sent = {};
  /* 오류 자동 기록이 없는 화면이면 함께 실음 */
  if (!window.DS_ERRLOG && !D.querySelector('script[src^="/ds-errlog.js"]')) { var s0 = D.createElement('script'); s0.src = '/ds-errlog.js'; s0.defer = true; (D.head || D.documentElement).appendChild(s0); }
  function report(kind, detail) {
    if (sent[kind]) return; sent[kind] = 1;
    try {
      fetch('https://rnyfvhttbqkuaixotloc.supabase.co/rest/v1/rpc/report_client_error', {
        method: 'POST', keepalive: true,
        headers: { 'Content-Type': 'application/json', apikey: 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-', Authorization: 'Bearer sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-' },
        body: JSON.stringify({ p_page: location.pathname, p_msg: '[화면 멈춤] ' + kind, p_stack: String(detail || '').slice(0, 600), p_ua: navigator.userAgent.slice(0, 160) })
      }).catch(function () {});
    } catch (e) {}
  }
  function css() {
    if (D.getElementById('ds-freeze-css')) return;
    var st = D.createElement('style'); st.id = 'ds-freeze-css';
    st.textContent = '#ds-freeze{position:fixed;left:12px;right:12px;bottom:calc(96px + env(safe-area-inset-bottom));z-index:2147483000;max-width:520px;margin:0 auto;box-sizing:border-box;display:flex;align-items:center;gap:10px;padding:12px 12px 12px 16px;border-radius:18px;background:var(--u-ink,#1F1B16);color:var(--u-on,#FBF8F2);box-shadow:0 10px 30px rgba(0,0,0,.25);font:inherit;font-size:14px;line-height:1.4}'
      + '#ds-freeze span{flex:1;min-width:0}#ds-freeze button{flex:none;min-height:40px;padding:0 14px;border-radius:999px;border:0;font:inherit;font-size:14px;font-weight:800;cursor:pointer}'
      + '#ds-freeze .go{background:var(--u-acc,#A8432F);color:var(--u-on,#fff)}#ds-freeze .x{background:transparent;color:inherit;opacity:.75;padding:0 8px}';
    (D.head || D.documentElement).appendChild(st);
  }
  function bar(kind, detail) {
    report(kind, detail);
    if (shown || D.getElementById('ds-freeze')) return; shown = true; css();
    var b = D.createElement('div'); b.id = 'ds-freeze'; b.setAttribute('role', 'alert'); b.setAttribute('data-no-report', '1');
    b.innerHTML = '<span>화면이 잠시 멈춘 것 같습니다. 기록은 그대로 있습니다.</span><button type="button" class="go">다시 불러오기</button><button type="button" class="x" aria-label="닫기">닫기</button>';
    b.querySelector('.go').addEventListener('click', function () { try { sessionStorage.setItem('ds.freeze.reload', String(Date.now())); } catch (e) {} location.reload(); });
    b.querySelector('.x').addEventListener('click', function () { b.remove(); setTimeout(function () { shown = false; }, 30000); });
    (D.body || D.documentElement).appendChild(b);
  }
  /* 화면 바뀜 세기 — 우리 안내 상자 안의 바뀜은 세지 않음 */
  var mo = new MutationObserver(function (L) { for (var i = 0; i < L.length; i++) { var t = L[i].target; if (t && t.closest && t.closest('#ds-freeze')) continue; muts++; lastMut = Date.now(); } });
  function watch() { mo.observe(D.documentElement, { childList: true, subtree: true, attributes: true, characterData: true }); }
  if (D.body) watch(); else D.addEventListener('DOMContentLoaded', watch);
  /* ② 쉬지 않고 다시 그림 */
  var hot = 0, lastCount = 0;
  setInterval(function () { var n = muts - lastCount; lastCount = muts; if (D.hidden) { hot = 0; return; } hot = n > 400 ? hot + 1 : 0; if (hot >= 3) { hot = 0; bar('그리기 되풀이', n + '/s'); } }, 1000);
  /* ③ 오래 굳음 */
  var tick = Date.now(), stalls = [];
  setInterval(function () { var now = Date.now(), gap = now - tick; tick = now; if (D.hidden || gap < 4000 || gap > 60000) return; stalls = stalls.filter(function (t) { return now - t < 30000; }); stalls.push(now); if (stalls.length >= 2) bar('오래 굳음', Math.round(gap) + 'ms'); }, 500);
  D.addEventListener('visibilitychange', function () { tick = Date.now(); });
  /* ① 눌러도 반응 없음 */
  var dead = [];
  D.addEventListener('click', function (e) {
    var el = e.target && e.target.closest && e.target.closest('button, a[href], [role=button], [data-href], label');
    if (!el || el.closest('#ds-freeze') || el.disabled || el.getAttribute('aria-disabled') === 'true') return;
    if (el.tagName === 'A' && (el.target === '_blank' || /^(mailto|tel|sms):/i.test(el.getAttribute('href') || ''))) return;
    var m0 = muts, h0 = location.href, y0 = scrollY, at = Date.now(), who = (el.getAttribute('aria-label') || el.textContent || el.tagName).replace(/\s+/g, ' ').trim().slice(0, 40);
    setTimeout(function () {
      if (D.hidden || location.href !== h0 || muts !== m0 || Math.abs(scrollY - y0) > 2) { dead = []; return; }
      dead = dead.filter(function (x) { return at - x.at < 15000; }); dead.push({ at: at, who: who });
      if (dead.length >= 3) { var w = dead.map(function (x) { return x.who; }).join(' / '); dead = []; bar('눌러도 반응 없음', w); }
    }, 1500);
  }, true);
  /* ④ 오류가 몰림 */
  var errs = [];
  function err(msg) { var now = Date.now(); errs = errs.filter(function (t) { return now - t < 10000; }); errs.push(now); if (errs.length >= 3) bar('오류 몰림', msg); }
  window.addEventListener('error', function (e) { if (e && e.target && e.target !== window) return; err(e && e.message); });
  window.addEventListener('unhandledrejection', function (e) { var r = e && e.reason, m = String((r && (r.message || r)) || ''); if (/Failed to fetch|NetworkError|Load failed|AbortError/i.test(m)) return; err(m); });
  window.DS_FREEZE = { show: bar, stats: function () { return { muts: muts, dead: dead.length, stalls: stalls.length, errs: errs.length }; } };
})();
