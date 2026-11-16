/* DATASMITH 홈 튜토리얼 — 처음 1회 자동 표시, 언제든 건너뛰기, 설정에서 다시 보기.
   완료/건너뜀 여부는 이 기기 브라우저(localStorage 'ds.tour.v1')에만 저장되며 서버로 전송되지 않습니다. */
(function () {
  'use strict';
  var KEY = 'ds.tour.v1';
  /* v3.48.2(대표 지시 「튜토리얼 다시 손봐 줘」): 지금 홈 모습(공방 · 한 줄 적기 · 팩스 · 올해의 기록 · 가족 공간 · 챌린지)에 맞춤. 화면에 없는 단계는 건너뜁니다 */
  /* v3.49.0: 홈 접기·펼치기 단계 추가 — 튜토리얼 동안은 접힌 칸을 잠깐 펼쳐 보여 줍니다 */
  var STEPS = [
    { t: 'DATASMITH에 오신 걸 환영합니다', d: '흩어진 기록을 한곳에 모아 정리하는 홈입니다. 1분이면 끝나는 짧은 안내를 드리겠습니다. 원치 않으면 언제든 건너뛸 수 있습니다.' },
    { s: '#ds-qa', t: '한 줄로 바로 적기', d: '「산책 30분」 「점심 9,000원」처럼 한 줄만 적으면 알맞은 서비스에 바로 기록합니다. 마이크 단추로 말하거나, 사진 단추로 영수증·청첩장 사진을 올려도 됩니다.' },
    { s: '#ds-hfold', t: '펼치기 · 접기', d: '이어서 하기, 내 공방, 기록 챌린지는 이 단추 아래에 접혀 있습니다. 누르면 펼치고, 다시 누르면 접습니다. 평소에는 접어 두고 한 줄 적기를 먼저 쓰시길 바랍니다.' },
    { s: '#ds-ws-home', t: '내 공방', d: '공방의 물건이 곧 서비스입니다. 물건을 한 번 누르면 이름이 보이고, 한 번 더 누르면 그 서비스가 열립니다. 기록할수록 공방을 꾸밀 크레딧이 쌓입니다.' },
    { s: '#ds-fax-dev', t: '팩스 보고서', d: '가입한 날을 기준으로 주간·월간 분석 보고서가 팩스로 옵니다. 종이가 나와 있으면 새 보고서입니다.' },
    { s: '#ds-ws-cred', t: '가족 공간 · 올해의 기록 · 크레딧', d: '함께 쓰는 사람과 나누는 기록, 한 해를 한 장으로 모은 결산, 기록으로 모은 크레딧을 여기서 봅니다.' },
    { s: '#ds-chal', t: '기록 챌린지', d: '7일·14일·30일 동안 기록에 도전해 보시길 바랍니다. 완주하면 크레딧과 공방 칭호를 받을 수 있습니다.' },
    { s: '#os-bell', t: '알림', d: '서비스 소식과 중요한 안내가 모입니다. 안 읽은 알림은 숫자로 보입니다.' },
    { s: '#os-acct', t: '내 계정 · 플랜', d: '플랜, 이용 코드, 함께 쓰기 설정은 여기서 합니다. 이 안내는 왼쪽 아래 「?」를 누르면 언제든 다시 볼 수 있습니다. 이제 시작해 보시겠습니까?' }
  ];
  var st = null;

  function get() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function set(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }
  function vis(el) {
    if (!el) return false;
    var r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none';
  }
  function css() {
    if (document.getElementById('ds-tour-css')) return;
    var s = document.createElement('style'); s.id = 'ds-tour-css';
    s.textContent =
      '#ds-tour{position:fixed;inset:0;z-index:2147483600}' +
      '#ds-tour .hole{position:fixed;border-radius:10px;box-shadow:0 0 0 9999px rgba(8,8,10,.74);border:1.5px solid var(--os-accent,#E3C98F);transition:all .22s ease;pointer-events:none}' +
      '#ds-tour .hole.none{border-color:transparent;border-radius:0;width:0!important;height:0!important}' +
      '#ds-tour .card{position:fixed;box-sizing:border-box;width:min(340px,calc(100vw - 32px));background:var(--bg,#0a0a0b);color:var(--white,#f4f3ef);border:1px solid var(--hair2,rgba(255,255,255,.2));border-radius:12px;padding:18px 18px 14px;box-shadow:0 14px 40px rgba(0,0,0,.45);font-family:inherit}' +
      '#ds-tour .k{font-size:10.5px;letter-spacing:.14em;color:var(--os-accent,#E3C98F);margin-bottom:8px}' +
      '#ds-tour h3{margin:0 0 8px;font-size:15px;font-weight:600;line-height:1.4;word-break:keep-all}' +
      '#ds-tour p{margin:0;font-size:12.5px;line-height:1.75;color:var(--mid,#a8a8a0);word-break:keep-all}' +
      '#ds-tour .bar{display:flex;align-items:center;gap:8px;margin-top:16px}' +
      '#ds-tour .ask{display:flex;gap:8px;margin-top:12px}#ds-tour .ask button{flex:1}' +
      '#ds-tour .dots{display:flex;gap:5px;flex:1}' +
      '#ds-tour .dots i{width:6px;height:6px;border-radius:50%;background:var(--hair2,rgba(255,255,255,.25))}' +
      '#ds-tour .dots i.on{background:var(--os-accent,#E3C98F)}' +
      '#ds-tour button{font:inherit;font-size:14px;min-height:42px;padding:0 14px;border-radius:8px;cursor:pointer;border:1px solid var(--hair2,rgba(255,255,255,.25));background:none;color:var(--white,#f4f3ef)}' +
      '#ds-tour button.pri{background:var(--os-accent,#E3C98F);border-color:var(--os-accent,#E3C98F);color:#111;font-weight:600}' +
      '#ds-tour button.skip{border-color:transparent;color:var(--mid,#a8a8a0);padding:0 8px}' +
      /* 버튼 위계(v3.13.2 시안): 주 버튼 하나만 채우고, 이전·건너뛰기는 글자만, 문의는 작은 아이콘 줄 */
      '#ds-tour .card{border-radius:20px;padding:20px 20px 16px}' +
      '#ds-tour button.pri{min-height:42px;padding:0 20px;border-radius:999px}' +
      '#ds-tour .bar button:not(.pri){border-color:transparent;color:var(--mid,#a8a8a0);padding:0 10px}' +
      '#ds-tour .bar button:not(.pri):hover{color:var(--white,#f4f3ef)}' +
      '#ds-tour .ask{display:flex;gap:6px;margin-top:14px;padding-top:12px;border-top:1px solid var(--hair,rgba(255,255,255,.1))}' +
      '#ds-tour .ask button{flex:1;display:flex;align-items:center;justify-content:center;gap:7px;min-height:40px;padding:0 8px;border:0;border-radius:12px;background:rgba(244,243,239,.06);color:var(--white,#f4f3ef);font-size:12px}' +
      '#ds-tour .ask button:hover{background:rgba(244,243,239,.12)}' +
      '#ds-tour .ask svg{flex:none;color:var(--os-accent,#C3B4F2)}' +
      '#ds-nudge{position:fixed;z-index:2147483500;left:50%;transform:translateX(-50%);bottom:calc(84px + env(safe-area-inset-bottom));width:min(360px,calc(100vw - 32px));box-sizing:border-box;background:var(--bg,#0a0a0b);color:var(--white,#f4f3ef);border:1px solid var(--os-accent,#E3C98F);border-radius:12px;padding:16px;box-shadow:0 14px 40px rgba(0,0,0,.45)}' +
      '#ds-nudge b{font-size:14px}#ds-nudge p{margin:6px 0 0;font-size:12.5px;line-height:1.7;color:var(--mid,#a8a8a0);word-break:keep-all}#ds-nudge .r{display:flex;gap:8px;justify-content:flex-end;margin-top:12px}' +
      '#ds-nudge button{font:inherit;font-size:12px;min-height:38px;padding:0 14px;border-radius:8px;cursor:pointer;border:1px solid var(--hair2,rgba(255,255,255,.25));background:none;color:var(--white,#f4f3ef)}#ds-nudge button.pri{background:var(--os-accent,#E3C98F);border-color:var(--os-accent,#E3C98F);color:#111;font-weight:600}' +
      '#ds-tour button:focus-visible{outline:2px solid var(--os-accent,#E3C98F);outline-offset:2px}';
    document.head.appendChild(s);
  }
  function steps() {
    try { if (window.DS_HFOLD) window.DS_HFOLD.peek(true); } catch (e) {}   /* 튜토리얼 동안만 접힌 칸을 펼쳐 보여 줍니다(v3.49.0) */
    return STEPS.filter(function (x) {
      if (!x.s) return true;
      if (vis(document.querySelector(x.s))) return true;
      if (x.alt && vis(document.querySelector(x.alt))) { x.use = x.alt; return true; }
      return false;
    });
  }
  function place() {
    if (!st) return;
    var x = st.list[st.i], hole = st.hole, card = st.card, vw = innerWidth, vh = innerHeight, M = 16;
    var el = x.s ? document.querySelector(x.use || x.s) : null;
    if (el && vis(el)) {
      var r = el.getBoundingClientRect(), p = 6;
      hole.className = 'hole';
      hole.style.cssText = 'left:' + (r.left - p) + 'px;top:' + (r.top - p) + 'px;width:' + (r.width + p * 2) + 'px;height:' + (r.height + p * 2) + 'px';
      var ch = card.offsetHeight, cw = card.offsetWidth, top;
      var below = vh - r.bottom - p, above = r.top - p;
      if (below >= ch + M) top = r.bottom + p + 12;
      else if (above >= ch + M) top = r.top - p - 12 - ch;
      else top = Math.max(M, (vh - ch) / 2);
      var left = Math.min(Math.max(M, r.left + r.width / 2 - cw / 2), vw - cw - M);
      card.style.top = Math.max(M, Math.min(top, vh - ch - M)) + 'px';
      card.style.left = left + 'px';
    } else {
      hole.className = 'hole none'; hole.style.cssText = 'left:50%;top:50%';
      card.style.left = Math.max(M, (vw - card.offsetWidth) / 2) + 'px';
      card.style.top = Math.max(M, (vh - card.offsetHeight) / 2) + 'px';
    }
  }
  function render() {
    var x = st.list[st.i], n = st.list.length, last = st.i === n - 1;
    var el = x.s ? document.querySelector(x.use || x.s) : null;
    if (el && vis(el)) { try { el.scrollIntoView({ block: 'center', behavior: 'instant' }); } catch (e) { el.scrollIntoView(); } }
    var dots = ''; for (var k = 0; k < n; k++) dots += '<i' + (k === st.i ? ' class="on"' : '') + '></i>';
    st.card.innerHTML = '<div class="k">TUTORIAL ' + (st.i + 1) + ' / ' + n + '</div><h3></h3><p></p>' + (last ? '<div class="ask"><button type="button" data-a="community"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9.5" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>커뮤니티</button><button type="button" data-a="messenger"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 0 1-12.3 7.4L3 21l2.1-5.7A8.4 8.4 0 1 1 21 11.5z"/></svg>메신저 문의</button></div>' : '') +
      '<div class="bar"><div class="dots">' + dots + '</div>' +
      (last ? '' : '<button type="button" class="skip" data-a="skip">건너뛰기</button>') +
      (st.i > 0 ? '<button type="button" data-a="prev">이전</button>' : '') +
      (x.act === 'dock' ? '<button type="button" data-a="dock">직접 정하기</button>' : '') + '<button type="button" class="pri" data-a="next">' + (last ? '시작하기' : '다음') + '</button></div>';
    st.card.querySelector('h3').textContent = x.t;
    st.card.querySelector('p').textContent = x.d;
    place();
    var nb = st.card.querySelector('[data-a=next]'); if (nb) nb.focus({ preventScroll: true });
  }
  function confirmSkip() {
    if (!st || st.confirm) return;
    st.confirm = true;
    st.card.innerHTML = '<div class="k">TUTORIAL</div><h3>튜토리얼을 건너뛰시겠습니까?</h3><p>나중에 필요하면 오른쪽 아래 <b>「?」</b>를 누르면 언제든 다시 볼 수 있습니다.</p>' +
      '<div class="bar"><div class="dots"></div><button type="button" data-a="stay">계속 보기</button><button type="button" class="pri" data-a="yes">건너뛰기</button></div>';
    var b = st.card.querySelector('[data-a=stay]'); if (b) b.focus({ preventScroll: true });
    place();
  }
  function end(why) {
    if (!st) return;
    document.removeEventListener('keydown', st.key, true);
    removeEventListener('resize', st.rs); removeEventListener('scroll', st.rs, true);
    st.root.remove(); st = null;
    try { if (window.DS_HFOLD) window.DS_HFOLD.peek(false); } catch (e) {}
    set(why === 'done' ? 'done' : 'skipped');
    if (why === 'skip') {
      var t = document.getElementById('os-toast');
      if (t) { t.textContent = '튜토리얼을 건너뛰었습니다. 왼쪽 아래 「?」를 누르면 다시 볼 수 있습니다.'; t.hidden = false; setTimeout(function () { t.hidden = true; }, 3500); }
    }
  }
  function start() {
    if (st) return;
    css();
    var list = steps(); if (!list.length) { try { if (window.DS_HFOLD) window.DS_HFOLD.peek(false); } catch (e) {} return; }
    var root = document.createElement('div'); root.id = 'ds-tour';
    root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', '튜토리얼');
    root.innerHTML = '<div class="hole none"></div><div class="card"></div>';
    document.body.appendChild(root);
    st = { list: list, i: 0, root: root, hole: root.firstChild, card: root.lastChild };
    st.rs = function () { place(); };
    st.key = function (e) {
      if (e.key === 'Escape') { e.preventDefault(); if (st.confirm) { st.confirm = false; render(); } else confirmSkip(); }
      else if (st.confirm) { return; }
      else if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
    };
    document.addEventListener('keydown', st.key, true);
    addEventListener('resize', st.rs); addEventListener('scroll', st.rs, true);
    root.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('button[data-a]'); if (!b) return;
      var a = b.getAttribute('data-a');
      if (a === 'community') { end('done'); location.href = '/community/'; } else if (a === 'messenger') { end('done'); setTimeout(function () { var m = document.getElementById('ds-chat-btn'); if (m) m.click(); else location.href = '/support.html'; }, 200); } else if (a === 'dock') { end('done'); setTimeout(function () { if (window.DS_dockEdit) window.DS_dockEdit(); }, 150); } else if (a === 'skip') confirmSkip(); else if (a === 'yes') end('skip'); else if (a === 'stay') { st.confirm = false; render(); } else if (a === 'prev') go(-1); else go(1);
    });
    render();
  }
  function go(d) {
    var j = st.i + d;
    if (j >= st.list.length) return end('done');
    if (j < 0) return;
    st.i = j; render();
  }
  window.DS_tour = { start: start, reset: function () { try { localStorage.removeItem(KEY); } catch (e) {} } };

  /* 「?」 — BETA 알약 옆에 늘 떠 있습니다. 누르면 홈 안내를 다시 보여 줍니다(다른 서비스의 「?」와 같은 역할) */
  (function () {
    function add() {
      if (document.getElementById('os-help') || !document.body || !document.getElementById('os-main')) return;
      var b = document.createElement('button'); b.type = 'button'; b.id = 'os-help'; b.textContent = '?'; b.setAttribute('aria-label', '홈 사용법 안내 보기');
      b.addEventListener('click', function () { start(); }); document.body.appendChild(b);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', add); else add();
  })();

  /* 설정의 「튜토리얼 다시 보기」 */
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('#os-tour-replay'); if (!b) return;
    var x = document.querySelector('#os-settings .x'); if (x) x.click();
    setTimeout(start, 250);
  });

  function ready() {
    var ov = document.getElementById('ov');
    if (ov && !ov.classList.contains('hide')) return false;
    if (!document.querySelector('#os-widgets .os-w') && !document.getElementById('ds-ws-home')) return false;   /* v3.48.2: 홈이 공방이 된 뒤에는 위젯 대신 공방이 뜨면 시작 */
    if (window.__dsNotice === 'pending' || window.__dsNotice === 'shown') return false;
    if (window.__dsCs === 'checking' || document.getElementById('ds-cs')) return false;   /* 약관 동의 창이 먼저(v3.50.2 대표 지시) */
    if (window.__dsOnb === 'pending' || window.__dsOnb === 'shown' || document.getElementById('os-onb')) return false;   // 관심 분야 고르기를 마친 뒤에 안내 시작   // 공지 팝업을 먼저 보고(닫고) 나서 안내 시작
    if (document.getElementById('ds-intro') || document.querySelector('.os-panel.show')) return false;
    return true;
  }
  function when(fn) {
    var tries = 0, iv = setInterval(function () {
      if (window.__dsNotice === 'shown' || window.__dsOnb === 'shown' || window.__dsCs === 'checking' || document.getElementById('ds-cs')) tries = Math.min(tries, 30);   // 공지를 읽는 동안은 기다림
      if (++tries > 60) return clearInterval(iv);
      if (!ready()) return;
      clearInterval(iv); setTimeout(fn, 600);
    }, 500);
  }

  var q = /[?&]tour=1\b/.test(location.search);
  if (q) { try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) {} when(function () { try { if (window.DS_user && window.DS_user.id) localStorage.setItem('ds.tour.home.' + window.DS_user.id, '1'); } catch (e) {} start(); }); return; }

  /* 홈 튜토리얼 자동 표시 = 이 계정의 「최초 접속」 1번만(가입 시점과 무관). 그 뒤에는 설정 > 튜토리얼 다시 보기로만 열립니다.
     봤는지는 이 기기에 계정별로 기록(ds.tour.home.<계정>) — 보여 주는 순간 기록해 중간에 닫아도 다시 뜨지 않음 */
  var iv0 = setInterval(function () {
    if (!window.DS_user || !window.DS_user.id) return; clearInterval(iv0);
    var hk = 'ds.tour.home.' + window.DS_user.id, seen = null;
    try { seen = localStorage.getItem(hk); } catch (e) {}
    if (seen) return;
    when(function () { try { if (localStorage.getItem(hk)) return; localStorage.setItem(hk, '1'); } catch (e) {} set('seen'); start(); });
  }, 300);
  setTimeout(function () { clearInterval(iv0); }, 15000);
})();
