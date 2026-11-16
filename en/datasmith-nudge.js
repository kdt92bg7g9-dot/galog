/**/
(function () {
  'use strict';
  if (window.__dsNudge) return; window.__dsNudge = 1;
  try { if (window.top !== window.self) return; } catch (e) { return; }
  var P = location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '');
  var NAME = { asset: 'Budget', pet: 'Pets', cv: 'Résumé', workout: 'Workouts', envelope: 'Life events', business: 'Sales & P&L' };
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function css(t) { var s = document.createElement('style'); s.textContent = t; document.head.appendChild(s); }
  function ready(f) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', f); else f(); }

  /**/
  var m = /^\/(asset|pet|cv|workout|envelope|business)(\/|$)/.exec(P);
  if (m) { ls('ds.lastsvc', JSON.stringify({ k: m[1], t: Date.now() })); return; }

  /**/
  if (/^\/(index\.html)?$/.test(P)) {
    var tries = 0;
    var put = function () {
      var lede = document.getElementById('os-lede'); if (!lede) { if (++tries < 40) setTimeout(put, 250); return; }
      if (document.getElementById('ds-resume')) return;
      var last = null; try { last = JSON.parse(ls('ds.lastsvc') || 'null'); } catch (e) {}
      /**/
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

    /**/
    var QK = [['envelope', /\ucd95\uc758\uae08|\ubd80\uc758\uae08|\uc870\uc758\uae08|\uacb0\ud63c\uc2dd|\uc7a5\ub840|\ub3cc\uc794\uce58|\uacbd\uc870\uc0ac/], ['pet', /\uc0b0\ucc45|\uc0ac\ub8cc|\uc811\uc885|\ubaa9\uc695|\uac15\uc544\uc9c0|\uace0\uc591\uc774|\ubc18\ub824|\ub3d9\ubb3c\ubcd1\uc6d0|\ubc30\ubcc0/], ['workout', /\uc6b4\ub3d9|\ud5ec\uc2a4|\uc6e8\uc774\ud2b8|\ub7ec\ub2dd|\ub2ec\ub9ac\uae30|\uc870\uae45|\ub9c8\ub77c\ud1a4|\uc2a4\ucffc\ud2b8|\ubca4\uce58|\ub370\ub4dc|\uc694\uac00|\ud544\ub77c\ud14c\uc2a4|\uc218\uc601|\uc790\uc804\uac70|\ub4f1\uc0b0|\uace8\ud504|\uc57c\uad6c|\ucd95\uad6c|\ud48b\uc0b4|\ud14c\ub2c8\uc2a4|\ubc30\ub4dc\ubbfc\ud134|\ud0c1\uad6c|\ud074\ub77c\uc774\ubc0d|\d+\s*km/i],
      ['business', /\ub9e4\ucd9c|\ud310\ub9e4|\uc7ac\uace0|\uc190\ub2d8|\uac00\uac8c/], ['cv', /\uacbd\ub825|\uc774\ub825\uc11c|\uc790\uaca9\uc99d|\ud3ec\ud2b8\ud3f4\ub9ac\uc624/]];
    var CAT = [['cafe', /\ucee4\ud53c|\uce74\ud398|\ub77c\ub5bc|\uc544\uba54\ub9ac\uce74\ub178|\ube75|\ub514\uc800\ud2b8|\uac04\uc2dd/], ['food', /\uc810\uc2ec|\uc800\ub141|\uc544\uce68|\uc2dd\uc0ac|\ubc25|\ubc30\ub2ec|\ub9c8\ud2b8|\uc7a5\ubcf4\uae30|\uc678\uc2dd|\uce58\ud0a8|\ud53c\uc790/], ['transport', /\ud0dd\uc2dc|\ubc84\uc2a4|\uc9c0\ud558\ucca0|\uae30\ucc28|\uc8fc\uc720|\uc8fc\ucc28|\uad50\ud1b5|\ud1a8\uac8c\uc774\ud2b8/], ['health', /\ubcd1\uc6d0|\uc57d\uad6d|\uc57d\uac12|\uce58\uacfc/],
      ['leisure', /\uc601\ud654|\uacf5\uc5f0|\uc5ec\ud589|\uac8c\uc784|\uc219\uc18c|\ud638\ud154/], ['beauty', /\uc637|\ubbf8\uc6a9|\ud654\uc7a5\ud488|\ud5e4\uc5b4|\ub124\uc77c/], ['housing', /\uad00\ub9ac\ube44|\uc6d4\uc138|\uc804\uae30|\uac00\uc2a4|\uc218\ub3c4/], ['living', /\uc0dd\ud65c|\ud734\uc9c0|\uc138\uc81c|\ub2e4\uc774\uc18c/], ['education', /\ud559\uc6d0|\uac15\uc758|\ucc45|\uad50\uc7ac/]];
    var INC = [['salary', /\uc6d4\uae09|\uae09\uc5ec/], ['allowance', /\uc6a9\ub3c8/], ['finance', /\uc774\uc790|\ubc30\ub2f9/], ['side', /\ubd80\uc218\uc785|\uc54c\ubc14|\uc785\uae08|\ubc1b\uc74c/]];
    function moneyM(t) {
      var m = /(\d+(?:\.\d+)?)\s*\ub9cc(?:\s*(\d+)\s*\ucc9c)?\s*\uc6d0?/.exec(t); if (m) return { v: Math.round(parseFloat(m[1]) * 10000) + (m[2] ? parseInt(m[2], 10) * 1000 : 0), raw: m[0] };
      m = /(\d+)\s*\ucc9c\s*\uc6d0?/.exec(t); if (m) return { v: parseInt(m[1], 10) * 1000, raw: m[0] };
      m = /(\d{1,3}(?:,\d{3})+|\d{3,})\s*\uc6d0?/.exec(t); if (m) return { v: parseInt(m[1].replace(/,/g, ''), 10), raw: m[0] };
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
        var inc = INC.filter(function (x) { return x[1].test(t); })[0], cat = inc ? inc[0] : ((CAT.filter(function (x) { return x[1].test(t); })[0] || ['etc'])[0]);
        location.href = '/asset/book/?add=1&qa=1&amt=' + amt + '&kind=' + (inc ? 'income' : 'expense') + '&cat=' + cat + '&memo=' + encodeURIComponent(strip(t).slice(0, 60)); return;
      }
      if (svc) { try { navigator.clipboard.writeText(t); } catch (e) {} ls('ds.qa', JSON.stringify({ svc: svc, t: t, amt: amt, memo: strip(t).slice(0, 200), at: Date.now() })); location.href = (H.urls && H.urls[svc]) || ('/' + svc + '/'); return; }
      if (!H.sb || !H.uid) { location.href = '/diary/?tab=memo'; return; }
      var d = new Date(), day = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      H.sb.from('ds_calendar_items').insert({ user_id: H.uid, day: day, kind: 'memo', title: '', body: t.slice(0, 1000), color: 'y' }).then(function (r) { var m = document.getElementById('ds-qa-msg'); if (m) m.innerHTML = r.error ? '붙이지 못했습니다. 다시 해 주시길 바랍니다.' : '오늘 메모지로 붙였습니다. <a href="/diary/?tab=memo">메모판 보기</a>'; var q = document.getElementById('ds-qa-in'); if (q && !r.error) q.value = ''; });
    }
    var putQA = function () {
      if (window.DS_QA) return;   /**/
      var lede = document.getElementById('os-lede'); if (!lede || document.getElementById('ds-qa')) return;
      css('#ds-qa{display:flex;gap:8px;width:100%;max-width:520px;margin:12px 0 2px}#ds-qa input{flex:1;min-width:0;min-height:48px;padding:0 14px;border-radius:14px;border:1.5px solid var(--hair2,rgba(127,127,127,.3));background:var(--coal,transparent);color:var(--white,inherit);font:inherit;font-size:15px}'
        + '#ds-qa input:focus{outline:2px solid #C3B4F2;outline-offset:1px}#ds-qa button{flex:none;min-height:48px;padding:0 18px;border-radius:14px;border:0;background:#C3B4F2;color:#141416;font:inherit;font-size:15px;font-weight:800;cursor:pointer}'
        + '#ds-qa-msg{font-size:12.5px;color:var(--mid,inherit);margin:4px 2px 0;min-height:1em}#ds-qa-msg a{color:inherit}');
      var f = document.createElement('form'); f.id = 'ds-qa'; f.setAttribute('role', 'search'); f.setAttribute('aria-label', '한 줄로 바로 적기');
      f.innerHTML = '<input id="ds-qa-in" type="text" maxlength="400" autocomplete="off" enterkeyhint="done" placeholder="예: 점심 9000 · 산책 30분" aria-label="한 줄로 바로 적기"><button type="submit">적기</button>';
      f.addEventListener('submit', function (e) { e.preventDefault(); quickGo(document.getElementById('ds-qa-in').value); });
      var msg = document.createElement('p'); msg.id = 'ds-qa-msg'; msg.setAttribute('role', 'status'); msg.textContent = '한 줄로 바로 적기 — 돈은 가계부로, 산책·운동·축의금은 그 서비스로, 나머지는 메모지로 갑니다.';
      lede.parentNode.insertBefore(msg, lede.nextSibling); lede.parentNode.insertBefore(f, lede.nextSibling);
    };
    ready(function () { var n = 0; (function tryQA() { if (document.getElementById('os-lede')) putQA(); else if (++n < 40) setTimeout(tryQA, 250); })(); });
    window.addEventListener('ds:home-ready', function () { putQA(); });
    ready(function () { setTimeout(put, 600); });
    window.addEventListener('ds:home-ready', function () { var o = document.getElementById('ds-resume'); if (o) o.remove(); tries = 0; put(); });
    return;
  }

  /**/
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
      d.innerHTML = '<summary>로그인이 안 되시나요?</summary><div class="opts">'
        + '<button type="button" data-lh="pw">비밀번호가 생각나지 않습니다<small>이메일로 가입했다면 비밀번호를 다시 정하는 메일을 보내 드립니다</small></button>'
        + '<button type="button" data-lh="which">어떤 방법으로 가입했는지 모르겠습니다<small>구글을 눌러 가입했다면 「구글로 계속하기」, 이메일을 적어 가입했다면 「이메일로 계속하기」입니다</small></button>'
        + '<button type="button" data-lh="new">처음입니다<small>회원가입으로 바로 갑니다</small></button>'
        + '<a href="/support.html">그래도 안 됩니다 — 문의하기<small>상황을 적어 주시면 확인해 드립니다</small></a></div>';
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

  /**/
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
