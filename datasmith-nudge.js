/* 가록 이탈 줄이기 장치 (v3.16.13, 2026-11-13 대표 지시 — 관리자 화면 「이탈 구간」 기준)
   최근 14일에 가장 많이 나간 화면: 홈(74번, 그중 33번은 한 화면만 보고 나감) · 로그인(26번, 23번이 한 화면만) · 내 계정(11번).
   · 홈: 인사말 아래에 「이어서 하기」 — 이 기기에서 마지막으로 쓴 서비스로 바로 가는 큰 단추.
   · 로그인: 지난번에 쓴 로그인 방법에 「지난번에 쓴 방법」 표시 + 「로그인이 안 되시나요?」 도움(비밀번호 다시 정하기 · 처음이면 가입 · 문의).
   · 내 계정의 플랜 화면: 1분 넘게 머무르면 「고르기 어려우신가요?」 — 묻기 · 지금 플랜으로 홈에 돌아가기.
   · 기억하는 것은 이 기기 브라우저에만(마지막 서비스·로그인 방법 종류). 서버로 보내지 않고, 이메일·비밀번호는 저장하지 않습니다.
   · 되돌리기: global-nav.js 의 datasmith-nudge.js 로더 한 줄 삭제 */
(function () {
  'use strict';
  if (window.__dsNudge) return; window.__dsNudge = 1;
  try { if (window.top !== window.self) return; } catch (e) { return; }
  var P = location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '');
  var NAME = { asset: '가계부', pet: '다이어리', cv: '이력서', workout: '스포츠', envelope: '경조사', business: '매출·손익' };
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function css(t) { var s = document.createElement('style'); s.textContent = t; document.head.appendChild(s); }
  function ready(f) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', f); else f(); }

  /* 1) 서비스에 들어오면 「마지막으로 쓴 서비스」로 기억 */
  var m = /^\/(asset|pet|cv|workout|envelope|business)(\/|$)/.exec(P);
  if (m) { ls('ds.lastsvc', JSON.stringify({ k: m[1], t: Date.now() })); return; }

  /* 2) 홈: 이어서 하기 */
  if (/^\/(index\.html)?$/.test(P)) {
    var tries = 0;
    var put = function () {
      var lede = document.getElementById('os-lede'); if (!lede) { if (++tries < 40) setTimeout(put, 250); return; }
      if (document.getElementById('ds-resume')) return;
      var last = null; try { last = JSON.parse(ls('ds.lastsvc') || 'null'); } catch (e) {}
      /* 아직 어느 서비스에도 들어가 보지 않은 새 회원: 가입 때 고른 관심 분야의 첫 기록으로 안내(2026-11-15 대표 지시) */
      var first = false;
      if (!last || !NAME[last.k]) { var it = null; try { it = JSON.parse(ls('ds.interests') || 'null'); } catch (e) {} if (it && it.length && NAME[it[0]]) { last = { k: it[0], t: Date.now() }; first = true; } else return; }
      var H = window.DS_HOME; if (H && H.access && H.access[last.k] === false) return;
      var url = (H && H.urls && H.urls[last.k]) || ('/' + last.k + '/');
      var days = Math.floor((Date.now() - (+last.t || 0)) / 864e5), when = days <= 0 ? '오늘' : days === 1 ? '어제' : days + '일 전';
      css('#ds-resume{display:flex;align-items:center;gap:12px;width:100%;max-width:420px;margin:14px 0 4px;min-height:64px;padding:12px 16px;border-radius:16px;border:1.5px solid var(--hair2,rgba(127,127,127,.3));background:var(--coal,transparent);color:var(--white,inherit);font:inherit;text-align:left;cursor:pointer;box-sizing:border-box}'
        + '#ds-resume .t{display:flex;flex-direction:column;gap:2px;flex:1;min-width:0}#ds-resume b{font-size:16px;font-weight:700}#ds-resume small{font-size:12.5px;color:var(--mid,inherit)}'
        + '#ds-resume .ic{flex:none;display:grid;place-items:center;width:40px;height:40px;border-radius:12px;background:color-mix(in srgb,var(--white,#fff) 8%,transparent)}#ds-resume .go{flex:none;font-size:20px;opacity:.7}'
        + '#ds-resume:focus-visible{outline:2px solid #C3B4F2;outline-offset:2px}');
      var b = document.createElement('button'); b.type = 'button'; b.id = 'ds-resume'; b.setAttribute('data-ds-new', '2026-11-13');
      var mk = (window.DS_LOGO && window.DS_LOGO.bare) ? window.DS_LOGO.bare(last.k, 22) : '';
      var wk = null; try { wk = JSON.parse(ls('ds.eng.wk.' + last.k) || 'null'); } catch (e) {}
      var extra = wk && Date.now() - (+wk.t || 0) < 7 * 864e5 ? (wk.st >= 2 ? ' · ' + wk.st + '일 연속 기록 중' : wk.n ? ' · 이번 주 ' + wk.n + '일 기록' : '') : '';
      b.innerHTML = '<span class="ic" aria-hidden="true">' + mk + '</span><span class="t"><b>' + esc(NAME[last.k]) + (first ? ' 첫 기록 남기기' : ' 이어서 하기') + '</b><small>' + (first ? '고르신 관심 분야부터 시작합니다' : when + ' 마지막으로 쓰셨습니다' + extra) + '</small></span><span class="go" aria-hidden="true">›</span>';
      b.addEventListener('click', function () { location.href = url; });
      lede.parentNode.insertBefore(b, lede.nextSibling);
    };

    /* 한 줄로 바로 적기(2026-11-15 대표 지시 ①): 홈 인사말 아래 입력칸 하나.
       · 돈이 들어 있으면 가계부 적기 칸을 미리 채워서 엽니다(저장은 가계부에서 이용자가 누름).
       · 반려동물·운동·경조사·매출·이력서 낱말이면 그 서비스를 엽니다(적은 글은 복사해 둡니다).
       · 그 밖의 한 줄은 오늘 날짜 메모지로 붙입니다(캘린더 메모와 같음). */
    var QK = [['envelope', /축의금|부의금|조의금|결혼식|장례|돌잔치|경조사/], ['pet', /산책|사료|접종|목욕|강아지|고양이|반려|동물병원|배변/], ['workout', /운동|헬스|웨이트|러닝|달리기|조깅|마라톤|스쿼트|벤치|데드|요가|필라테스|수영|자전거|등산|골프|야구|축구|풋살|테니스|배드민턴|탁구|클라이밍|\d+\s*km/i],
      ['business', /매출|판매|재고|손님|가게/], ['cv', /경력|이력서|자격증|포트폴리오/]];
    var CAT = [['cafe', /커피|카페|라떼|아메리카노|빵|디저트|간식/], ['food', /점심|저녁|아침|식사|밥|배달|마트|장보기|외식|치킨|피자/], ['transport', /택시|버스|지하철|기차|주유|주차|교통|톨게이트/], ['health', /병원|약국|약값|치과/],
      ['leisure', /영화|공연|여행|게임|숙소|호텔/], ['beauty', /옷|미용|화장품|헤어|네일/], ['housing', /관리비|월세|전기|가스|수도/], ['living', /생활|휴지|세제|다이소/], ['education', /학원|강의|책|교재/]];
    var INC = [['support', /(?:부모\s*급여|아동\s*(?:기본\s*)?수당|(?:가정\s*)?양육\s*수당|육아\s*휴직\s*급여|육휴\s*급여|출산\s*(?:전후\s*)?휴가\s*급여|출산\s*(?:축하|장려|지원)\s*금|아이\s*맞이\s*지원금|첫\s*만남\s*(?:이용권|바우처)|장려금|보조금|지원금)(?!\s*(?:으로|로)(?:\s|$|[^가-힣]))/], ['salary', /월급|급여/], ['allowance', /용돈/], ['finance', /이자|배당/], ['side', /부수입|알바|입금|받음/]];
    function moneyM(t) {
      var m = /(\d+(?:\.\d+)?)\s*만(?:\s*(\d+)\s*천)?\s*원?/.exec(t); if (m) return { v: Math.round(parseFloat(m[1]) * 10000) + (m[2] ? parseInt(m[2], 10) * 1000 : 0), raw: m[0] };
      m = /(\d+)\s*천\s*원?/.exec(t); if (m) return { v: parseInt(m[1], 10) * 1000, raw: m[0] };
      m = /(\d{1,3}(?:,\d{3})+|\d{3,})\s*원?/.exec(t); if (m) return { v: parseInt(m[1].replace(/,/g, ''), 10), raw: m[0] };
      return { v: 0, raw: '' };
    }
    function money(t) { return moneyM(t).v; }
    function strip(t) { var r = moneyM(t).raw; return (r ? t.replace(r, ' ') : t).replace(/\s+/g, ' ').trim(); }
    function quickGo(t) {
      t = String(t || '').trim(); if (!t) return;
      var H = window.DS_HOME || {}, svc = null, i;
      for (i = 0; i < QK.length; i++) if (QK[i][1].test(t)) { svc = QK[i][0]; break; }
      var amt = money(t);
      if (!svc && amt) {
        var t2 = t.replace(/부모\s*급여|육아\s*휴직\s*급여|육휴\s*급여|휴가\s*급여/g, ' '), inc = INC.filter(function (x) { return x[1].test(x[0] === 'support' ? t : t2); })[0], cat = inc ? inc[0] : ((CAT.filter(function (x) { return x[1].test(t); })[0] || ['etc'])[0]);
        ls('ds.qa', JSON.stringify({ svc: 'asset', act: inc ? 'income' : 'expense', amt: amt, cat: cat, t: t, memo: strip(t).slice(0, 60), at: Date.now(), v: 2 })); location.href = '/ledger/'; return;   /* 옛 가계부 화면을 닫음(2026-11-20) — 가계부가 받아 입력 창을 엶 */
      }
      if (svc) { try { navigator.clipboard.writeText(t); } catch (e) {} ls('ds.qa', JSON.stringify({ svc: svc, t: t, amt: amt, memo: strip(t).slice(0, 200), at: Date.now() })); location.href = (H.urls && H.urls[svc]) || ('/' + svc + '/'); return; }
      if (!H.sb || !H.uid) { location.href = '/?cal=1'; return; }
      var d = new Date(), day = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      H.sb.from('ds_calendar_items').insert({ user_id: H.uid, day: day, kind: 'memo', title: '', body: t.slice(0, 1000), color: 'y' }).then(function (r) { var m = document.getElementById('ds-qa-msg'); if (m) m.innerHTML = r.error ? '붙이지 못했습니다. 다시 해 주시길 바랍니다.' : '오늘 메모지로 붙였습니다. <a href="/?cal=1">메모판 보기</a>'; var q = document.getElementById('ds-qa-in'); if (q && !r.error) q.value = ''; });
    }
    var putQA = function () {
      if (window.DS_QA) return;   /* v3.33.0: 새 한 줄 적기(datasmith-qa.js)가 맡습니다 */
      var lede = document.getElementById('os-lede'); if (!lede || document.getElementById('ds-qa')) return;
      css('#ds-qa{display:flex;gap:8px;width:100%;max-width:520px;margin:12px 0 2px}#ds-qa input{flex:1;min-width:0;min-height:48px;padding:0 14px;border-radius:14px;border:1.5px solid var(--hair2,rgba(127,127,127,.3));background:var(--coal,transparent);color:var(--white,inherit);font:inherit;font-size:15px}'
        + '#ds-qa input:focus{outline:2px solid #C3B4F2;outline-offset:1px}#ds-qa button{flex:none;min-height:48px;padding:0 18px;border-radius:14px;border:0;background:#C3B4F2;color:#141416;font:inherit;font-size:15px;font-weight:800;cursor:pointer}'
        + '#ds-qa-msg{font-size:12.5px;color:var(--mid,inherit);margin:4px 2px 0;min-height:1em}#ds-qa-msg a{color:inherit}');
      var f = document.createElement('form'); f.id = 'ds-qa'; f.setAttribute('role', 'search'); f.setAttribute('aria-label', '한 줄로 바로 기록');
      f.innerHTML = '<input id="ds-qa-in" type="text" maxlength="400" autocomplete="off" enterkeyhint="done" placeholder="예: 점심 9000 · 산책 30분" aria-label="한 줄로 바로 기록"><button type="submit">적기</button>';
      f.addEventListener('submit', function (e) { e.preventDefault(); quickGo(document.getElementById('ds-qa-in').value); });
      var msg = document.createElement('p'); msg.id = 'ds-qa-msg'; msg.setAttribute('role', 'status'); msg.textContent = '한 줄로 바로 기록 — 돈은 가계부로, 산책·운동·축의금은 그 서비스로, 나머지는 메모지로 갑니다.';
      lede.parentNode.insertBefore(msg, lede.nextSibling); lede.parentNode.insertBefore(f, lede.nextSibling);
    };
    ready(function () { var n = 0; (function tryQA() { if (document.getElementById('os-lede')) putQA(); else if (++n < 40) setTimeout(tryQA, 250); })(); });
    window.addEventListener('ds:home-ready', function () { putQA(); });
    ready(function () { setTimeout(put, 600); });
    window.addEventListener('ds:home-ready', function () { var o = document.getElementById('ds-resume'); if (o) o.remove(); tries = 0; put(); });
    return;
  }

  /* 3) 로그인: 지난번 방법 표시 + 도움 */
  if (/^\/login\.html$/.test(P)) {
    css('.ds-lastm{display:inline-block;margin-left:8px;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700;background:#C3B4F2;color:#141416}'
      + '#ds-lhelp{margin:14px auto 0;max-width:420px;font-size:14px;line-height:1.6;color:var(--white,#F4F3EF)}#ds-lhelp summary{cursor:pointer;min-height:44px;display:flex;align-items:center;justify-content:center;font-weight:600;color:var(--mid,#B9B8B4);text-decoration:underline;text-underline-offset:4px}'
      + '#ds-lhelp .opts{display:flex;flex-direction:column;gap:8px;margin-top:6px}#ds-lhelp button,#ds-lhelp a{display:block;width:100%;min-height:48px;padding:10px 14px;border-radius:12px;border:1px solid var(--hair2,rgba(244,243,239,.22));background:none;color:inherit;font:inherit;font-size:14px;text-align:left;text-decoration:none;cursor:pointer;box-sizing:border-box}'
      + '#ds-lhelp small{display:block;font-size:12px;opacity:.7;margin-top:2px}');
    var mark = function () {
      var lastM = ls('ds.login.method');
      document.querySelectorAll('[data-sso]').forEach(function (b) {
        if (!b.__dsN) { b.__dsN = 1; b.addEventListener('click', function () { ls('ds.login.method', b.getAttribute('data-sso')); }); }
        var on = lastM && b.getAttribute('data-sso') === lastM && b.getAttribute('data-m') === 'in';
        var tag = b.querySelector('.ds-lastm'); if (on && !tag) b.insertAdjacentHTML('beforeend', '<span class="ds-lastm">지난번에 쓴 방법</span>'); else if (!on && tag) tag.remove();
      });
      var card = document.querySelector('.card'); if (!card || document.getElementById('ds-lhelp')) return;
      var d = document.createElement('details'); d.id = 'ds-lhelp'; d.setAttribute('data-ds-new', '2026-11-13');
      d.innerHTML = '<summary>로그인이 어려우십니까?</summary><div class="opts">'
        + '<button type="button" data-lh="pw">비밀번호가 생각나지 않습니다<small>이메일로 가입했다면 비밀번호를 다시 정하는 메일을 보내 드립니다</small></button>'
        + '<button type="button" data-lh="which">어떤 방법으로 가입했는지 모르겠습니다<small>구글을 눌러 가입했다면 「구글로 계속하기」, 이메일을 적어 가입했다면 「이메일로 계속하기」입니다</small></button>'
        + '<button type="button" data-lh="new">처음입니다<small>회원가입으로 바로 갑니다</small></button>'
        + '<a href="/support.html">그래도 안 됩니다 — 문의하기<small>상황을 입력해 주시면 확인해 드립니다</small></a></div>';
      card.parentNode.insertBefore(d, card.nextSibling);
      d.addEventListener('click', function (e) {
        var b = e.target.closest('[data-lh]'); if (!b) return; var k = b.getAttribute('data-lh');
        if (k === 'new') { var u = document.getElementById('tab-up'); if (u) u.click(); d.open = false; try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (x) {} return; }
        var i = document.getElementById('tab-in'); if (i) i.click();
        var em = document.querySelector('[data-sso="email"][data-m="in"]');
        if (k === 'pw') { if (em) em.click(); setTimeout(function () { var r = document.getElementById('to-reset'), f = document.getElementById('in-email'); if (r) { r.style.fontWeight = '700'; try { r.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (x) {} } if (f) try { f.focus(); } catch (x) {} }, 150); d.open = false; return; }
        if (k === 'which') { b.querySelector('small').textContent = '구글을 눌러 가입했다면 「구글로 계속하기」, 이메일과 비밀번호를 적어 가입했다면 「이메일로 계속하기」입니다. 이 기기에서 전에 로그인했다면 그 단추에 「지난번에 쓴 방법」이 붙어 있습니다.'; }
      });
    };
    ready(function () { mark(); try { new MutationObserver(function () { clearTimeout(mark.t); mark.t = setTimeout(mark, 150); }).observe(document.body, { childList: true, subtree: true }); } catch (e) {} });
    return;
  }

  /* 4) 내 계정 · 플랜 화면에 오래 머무르면 */
  if (/^\/account\.html$/.test(P)) {
    var shown = false, t0 = 0;
    setInterval(function () {
      if (shown || document.hidden) return;
      var pl = document.getElementById('ms-plans'); var vis = false;
      if (pl) { var r = pl.getBoundingClientRect(); vis = r.height > 0 && r.top < innerHeight && r.bottom > 0 && getComputedStyle(pl).display !== 'none'; }
      if (!vis) { t0 = 0; return; } if (!t0) t0 = Date.now(); if (Date.now() - t0 < 60000) return;
      if (window.DS_NUDGE && !window.DS_NUDGE.take('plan-help')) return;
      shown = true;
      css('#ds-planhelp{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(84px + env(safe-area-inset-bottom));z-index:1200;width:min(420px,calc(100vw - 24px));box-sizing:border-box;padding:14px 16px;border-radius:16px;background:#17171A;color:#F4F3EF;border:1px solid rgba(244,243,239,.2);box-shadow:0 16px 40px -12px rgba(0,0,0,.7);font-size:14px;line-height:1.6}'
        + '#ds-planhelp .r{display:flex;gap:8px;margin-top:10px}#ds-planhelp button{flex:1;min-height:44px;border-radius:12px;border:1px solid rgba(244,243,239,.25);background:none;color:inherit;font:inherit;font-size:13.5px;font-weight:600;cursor:pointer}#ds-planhelp button.p{background:#C3B4F2;border-color:#C3B4F2;color:#141416}#ds-planhelp .x{position:absolute;top:6px;right:8px;flex:none;width:36px;min-height:36px;border:0}');
      var box = document.createElement('div'); box.id = 'ds-planhelp'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', '플랜 고르기 도움');
      box.innerHTML = '<b>플랜 고르기가 어려우신가요?</b><div>궁금한 점을 물어보시면 답해 드립니다. 지금 플랜 그대로 계속 쓰셔도 됩니다.</div>'
        + '<div class="r"><button type="button" class="p" data-ph="ask">물어보기</button><button type="button" data-ph="home">지금 플랜으로 계속</button></div><button type="button" class="x" data-ph="x" aria-label="닫기">✕</button>';
      document.body.appendChild(box);
      box.addEventListener('click', function (e) {
        var b = e.target.closest('[data-ph]'); if (!b) return; var k = b.getAttribute('data-ph'); box.remove();
        if (k === 'ask') { if (!(window.DS_CHAT && window.DS_CHAT.open({ topic: 'billing' }))) location.href = '/support.html'; }
        else if (k === 'home') location.href = '/';
      });
    }, 5000);
  }
})();
