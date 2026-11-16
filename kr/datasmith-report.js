/* DATASMITH 오류 보고 — 화면에 「못했습니다·실패」 같은 문구가 뜨면 그 옆에 「DATASMITH팀에 보고하기」 버튼을 보여 줍니다.
 *  - 이용자가 버튼을 누르고, 보낼 내용을 확인한 뒤 「보내기」를 눌러야만 전송됩니다. (자동 전송 없음)
 *  - 보내는 내용: 화면 문구, 서비스·화면 주소(경로만), 앱 버전, 오류 메시지·코드 위치, 실패한 요청(주소 경로·상태·오류 문구), 브라우저 종류, 계정 ID.
 *    이메일 주소·비밀번호·입력한 내용·주소 뒤 인자(쿼리)·토큰은 보내지 않고, 보일 법한 값은 가려서 보냅니다.
 *  - 로그인한 회원은 서버(ds_error_report, sql/1055)로 접수 → 최고관리자에게 보고 양식 메일. 로그인 전에는 메일 앱(mailto)으로 넘깁니다.
 *  - 끄는 방법: 이 파일을 지우고 datasmith-back.js 끝의 불러오는 줄(DS-REPORT)을 지우면 됩니다. */
(function () {
  'use strict';
  if (window.DS_REPORT_LOADED) return; window.DS_REPORT_LOADED = 1;
  var MAIL = 'admin@datasmith.co.kr';
  var FAIL = /(못했|못해요|못합니다|못 했|실패|오류|에러|불러오지 못|저장하지 못|처리하지 못|문제가 (생|발생))/;
  var SEL = '.toast,#toast,[role="alert"],.err,.error,.er,.erm,.ds-err,.msg.bad,.msg.err,#ds-chat-err,#msg,#msgbox';
  var P = location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, ''), MARK = 'data-ds-rp';
  var errs = [], reqs = [];

  /* ---------- 가리기: 이메일·토큰·긴 영숫자 키·주소 인자 ---------- */
  function red(s) {
    return String(s == null ? '' : s)
      .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[이메일]')
      .replace(/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}/g, '[토큰]')
      .replace(/(sb_[a-z]+_|sk-|key=|apikey=|token=|access_token=)[A-Za-z0-9._-]{8,}/gi, '$1[가림]')
      .replace(/[A-Za-z0-9_-]{40,}/g, '[긴값]');
  }
  function pathOnly(u) { try { var a = new URL(u, location.href); return a.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, ''); } catch (e) { return red(String(u).split('?')[0]); } }
  function clip(s, n) { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n - 1) + '…' : s; }

  /* ---------- 문제 코드 수집 ---------- */
  function stackTop(e) { try { return String((e && e.stack) || '').split('\n').slice(0, 5).map(function (l) { return red(l.trim()).replace(/https?:\/\/[^/\s]+/g, ''); }).join(' | '); } catch (x) { return ''; } }
  window.addEventListener('error', function (e) {
    errs.push({ m: clip(red(e.message), 200), at: red((e.filename || '').replace(/^https?:\/\/[^/]+/, '').split('?')[0]) + ':' + (e.lineno || 0) + ':' + (e.colno || 0), st: clip(stackTop(e.error), 400), t: Date.now() });
    if (errs.length > 6) errs.shift();
  });
  window.addEventListener('unhandledrejection', function (e) {
    var r = e && e.reason; errs.push({ m: clip(red((r && (r.message || r)) || '처리되지 않은 오류'), 200), at: '(비동기)', st: clip(stackTop(r), 400), t: Date.now() });
    if (errs.length > 6) errs.shift();
  });
  try {
    var of = window.fetch;
    if (of) window.fetch = function (input, init) {
      var url = (typeof input === 'string') ? input : (input && input.url) || '', method = ((init && init.method) || (input && input.method) || 'GET').toUpperCase();
      var skip = /ds_error_report/.test(url);
      return of.apply(this, arguments).then(function (res) {
        if (!skip && res && res.status >= 400) {
          try { res.clone().json().then(function (j) { push(res.status, j && (j.message || j.error_description || j.error) || '', j && j.code || ''); }, function () { push(res.status, '', ''); }); } catch (x) { push(res.status, '', ''); }
        }
        return res;
      }, function (err) { if (!skip) push(0, (err && err.message) || '연결 실패', ''); throw err; });
      function push(st, m, c) { reqs.push({ s: method + ' ' + pathOnly(url), st: st, m: clip(red(m), 160), c: clip(red(c), 40), t: Date.now() }); if (reqs.length > 6) reqs.shift(); }
    };
  } catch (e) {}

  /* ---------- 보낼 내용 만들기 ---------- */
  function svcKey() { var m = /^\/(asset|pet|cv|workout|business|envelope)(\/|$)/.exec(P); return m ? m[1] : 'os'; }
  function build(msg) {
    var recent = Date.now() - 10 * 60 * 1000;
    var e = errs.filter(function (x) { return x.t > recent; }).slice(-3).map(function (x) { return x.m + ' — ' + x.at + (x.st ? '\n  ' + x.st : ''); }).join('\n');
    var q = reqs.filter(function (x) { return x.t > recent; }).slice(-3).map(function (x) { return x.s + ' → ' + (x.st || '연결 실패') + (x.c ? ' [' + x.c + ']' : '') + (x.m ? ' ' + x.m : ''); }).join('\n');
    return { service: svcKey(), page: P, message: clip(red(msg), 300), code: e, request: q,
      env: clip(red((navigator.userAgent || '') + ' · ' + innerWidth + 'x' + innerHeight + (matchMedia && matchMedia('(display-mode: standalone)').matches ? ' · 앱 모드' : '')), 240) };
  }
  function version(cb) { var done = 0; function fin(v) { if (!done) { done = 1; cb(v); } } if (window.DATASMITH_VERSION) return fin(String(window.DATASMITH_VERSION)); try { fetch('/kr/datasmith-version.js', { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : ''; }).then(function (t) { var m = /DATASMITH_VERSION\s*=\s*'([^']+)'/.exec(String(t)); if (m) { fin(m[1]); throw 0; } return ''; }).catch(function () {}); if (0) fetch('/VERSION', { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : ''; }).then(function (t) { fin(clip(String(t).trim(), 20) || '-'); }, function () { fin('-'); }); setTimeout(function () { fin('-'); }, 2500); } catch (e) { fin('-'); } }
  function client() { return window.__dsGateSb || window.__dsIntroSb || null; }

  /* ---------- 화면(대화상자) ---------- */
  function css() {
    if (document.getElementById('ds-rp-css')) return;
    var s = document.createElement('style'); s.id = 'ds-rp-css';
    s.textContent =
      '.ds-rp-btn{display:inline-block;margin:6px 0 0;padding:6px 11px;border-radius:999px;border:1px solid currentColor;background:transparent;color:inherit;font:600 12px/1.2 system-ui,-apple-system,"Segoe UI",sans-serif;cursor:pointer;opacity:.95}' +
      '.ds-rp-btn:hover{opacity:1;background:rgba(127,127,127,.16)}.ds-rp-btn:focus-visible{outline:2px solid currentColor;outline-offset:2px}' +
      '#ds-rp-chip{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(70px + env(safe-area-inset-bottom));z-index:2147483200;background:#18181B;color:#F4F3EF;border:1px solid rgba(244,243,239,.3);border-radius:999px;padding:6px 8px 6px 14px;display:flex;gap:8px;align-items:center;box-shadow:0 4px 18px rgba(0,0,0,.35);font:500 12px/1.2 system-ui,-apple-system,"Segoe UI",sans-serif}' +
      '#ds-rp-chip button{font:600 12px/1.2 system-ui,sans-serif;border-radius:999px;border:1px solid #C3B4F2;background:transparent;color:#C3B4F2;padding:7px 12px;cursor:pointer}#ds-rp-chip .x{border:0;color:#F4F3EF;opacity:.7;padding:6px 8px;font-size:15px}' +
      '#ds-rp-ov{position:fixed;inset:0;z-index:2147483600;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:16px}' +
      '#ds-rp-ov .bx{width:100%;max-width:480px;max-height:90vh;overflow:auto;box-sizing:border-box;background:#fff;color:#0A0A0B;border-radius:16px;padding:20px;font:400 14px/1.6 system-ui,-apple-system,"Segoe UI",sans-serif}' +
      'html[data-ds-theme=dark] #ds-rp-ov .bx{background:#18181B;color:#F4F3EF}' +
      '#ds-rp-ov h2{margin:0 0 6px;font-size:16px}#ds-rp-ov p{margin:0 0 10px;font-size:13px;opacity:.8}' +
      '#ds-rp-ov pre{margin:0 0 12px;padding:10px;border-radius:10px;background:rgba(127,127,127,.12);white-space:pre-wrap;word-break:break-all;font:12px/1.55 ui-monospace,Menlo,Consolas,monospace;max-height:36vh;overflow:auto}' +
      '#ds-rp-ov .act{display:flex;gap:8px}#ds-rp-ov .act button{flex:1;height:44px;border-radius:12px;border:1px solid rgba(127,127,127,.5);background:transparent;color:inherit;font:600 14px system-ui,sans-serif;cursor:pointer}#ds-rp-ov .act .go{background:#6E58B8;border-color:#6E58B8;color:#fff}#ds-rp-ov .act button:disabled{opacity:.5}' +
      '@media print{.ds-rp-btn,#ds-rp-chip,#ds-rp-ov{display:none!important}}';
    document.head.appendChild(s);
  }
  function fmt(r, ver) {
    return '증상: ' + r.message + '\n서비스: ' + r.service.toUpperCase() + ' · 화면: ' + r.page + ' · 버전: ' + ver +
      '\n문제 코드: ' + (r.code || '(잡힌 코드 없음)') + '\n실패한 요청: ' + (r.request || '(없음)') + '\n환경: ' + r.env;
  }
  function open(msg) {
    css(); if (document.getElementById('ds-rp-ov')) return;
    var r = build(msg);
    version(function (ver) {
      r.version = ver;
      var ov = document.createElement('div'); ov.id = 'ds-rp-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'DATASMITH팀에 보고하기');
      ov.innerHTML = '<div class="bx"><h2>DATASMITH팀에 보고하기</h2><p>아래 내용이 DATASMITH팀에 메일로 전달됩니다. 이메일 주소와 입력하신 내용은 포함되지 않습니다.</p><pre></pre><div class="st" style="font-size:12.5px;min-height:18px;margin-bottom:8px" role="status"></div><div class="act"><button type="button" class="no">닫기</button><button type="button" class="go">보내기</button></div></div>';
      ov.querySelector('pre').textContent = fmt(r, ver);
      document.body.appendChild(ov);
      var st = ov.querySelector('.st'), go = ov.querySelector('.go'), no = ov.querySelector('.no');
      function close() { ov.remove(); document.removeEventListener('keydown', key, true); }
      function key(e) { if (e.key === 'Escape') close(); }
      document.addEventListener('keydown', key, true);
      no.onclick = close; ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
      function viaMail() {
        var body = '[오류 보고]\n' + fmt(r, ver);
        go.textContent = '메일 앱으로 보내기'; go.disabled = false;
        go.onclick = function () { location.href = 'mailto:' + MAIL + '?subject=' + encodeURIComponent('[오류 보고] ' + r.service.toUpperCase() + ' · ' + clip(r.message, 40)) + '&body=' + encodeURIComponent(clip(body, 1800)); };
      }
      var c = client();
      if (!c || !c.auth) { st.textContent = '로그인하지 않아 메일 앱으로 보냅니다.'; return viaMail(); }
      go.disabled = true; c.auth.getSession().then(function (x) {
        if (!(x && x.data && x.data.session)) { st.textContent = '로그인하지 않아 메일 앱으로 보냅니다.'; return viaMail(); }
        go.disabled = false;
        go.onclick = function () {
          go.disabled = true; st.textContent = '보내는 중입니다…';
          c.rpc('ds_error_report', { p_service: r.service, p_page: r.page, p_version: r.version, p_message: r.message, p_code: r.code, p_request: r.request, p_env: r.env }).then(function (res) {
            if (res && res.error) {
              var m = String(res.error.message || '');
              if (/RATE_LIMITED/.test(m)) st.textContent = '짧은 시간에 여러 번 보냈습니다. 잠시 뒤에 다시 눌러 주시길 바랍니다.';
              else st.textContent = '접수하지 못했습니다. 메일 앱으로 대신 보낼 수 있습니다.';
              if (!/RATE_LIMITED/.test(m)) viaMail(); else go.disabled = false;
              return;
            }
            st.textContent = '보고했습니다. 확인하고 고치겠습니다.'; go.style.display = 'none'; no.textContent = '닫기';
          }, function () { st.textContent = '접수하지 못했습니다. 메일 앱으로 대신 보낼 수 있습니다.'; viaMail(); });
        };
      }, function () { viaMail(); });
    });
  }

  /* ---------- 실패 문구 옆에 버튼 달기 ---------- */
  function isMine(n) { return n.closest && n.closest('#ds-rp-ov,#ds-rp-chip,.ds-rp-btn'); }
  function failText(n) { var t = (n.textContent || '').replace(/\s+/g, ' ').trim(); return (t && t.length <= 240 && FAIL.test(t)) ? t : ''; }
  function transient(n) { try { return /toast/i.test(n.className + ' ' + n.id) || /^(fixed|sticky)$/.test(getComputedStyle(n).position); } catch (e) { return false; } }
  function chip(msg) {
    css(); var old = document.getElementById('ds-rp-chip'); if (old) old.remove();
    var c = document.createElement('div'); c.id = 'ds-rp-chip';
    c.innerHTML = '<span>문제가 계속됩니까?</span><button type="button" class="go">DATASMITH팀에 보고하기</button><button type="button" class="x" aria-label="닫기">×</button>';
    c.querySelector('.go').onclick = function () { c.remove(); open(msg); };
    c.querySelector('.x').onclick = function () { c.remove(); };
    document.body.appendChild(c); setTimeout(function () { if (c.parentNode) c.remove(); }, 15000);
  }
  function attach(n) {
    if (!n || n.nodeType !== 1 || isMine(n) || (n.closest && n.closest('#ds-beta-ov,.ds-beta-note'))) return;
    var t = failText(n);
    var nx = n.nextElementSibling, has = nx && nx.hasAttribute && nx.hasAttribute(MARK);
    if (!t) { if (has) nx.remove(); return; }
    if (transient(n)) { chip(t); return; }
    css();
    if (has) { nx.onclick = function () { open(t); }; return; }
    var b = document.createElement('button'); b.type = 'button'; b.className = 'ds-rp-btn'; b.setAttribute(MARK, '1'); b.textContent = 'DATASMITH팀에 보고하기';
    b.onclick = function () { open(t); };
    if (n.parentNode) n.parentNode.insertBefore(b, n.nextSibling);
  }
  function scan(root) {
    if (!root || root.nodeType !== 1) return;
    try { if (root.matches && root.matches(SEL)) attach(root); var l = root.querySelectorAll ? root.querySelectorAll(SEL) : []; for (var i = 0; i < l.length && i < 40; i++) attach(l[i]); } catch (e) {}
  }
  function start() {
    var q = null;
    new MutationObserver(function (ms) {
      if (q) return; q = setTimeout(function () {
        q = null; var seen = [];
        ms.forEach(function (m) {
          var el = m.target && (m.target.nodeType === 1 ? m.target : m.target.parentElement);
          if (el && !isMine(el)) { var host = el.closest ? (el.closest(SEL) || el) : el; if (seen.indexOf(host) < 0) { seen.push(host); scan(host); } }
          (m.addedNodes || []).forEach && m.addedNodes.forEach(function (a) { if (a.nodeType === 1 && !isMine(a) && seen.indexOf(a) < 0) { seen.push(a); scan(a); } });
        });
      }, 250);
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
    scan(document.body);
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
  window.DS_REPORT = { open: open };   /* 화면 코드가 직접 부를 때: DS_REPORT.open('못했습니다 …') */
})();
