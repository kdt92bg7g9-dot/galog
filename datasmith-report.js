/* 가록 오류 보고 · 의견 보내기 — ① 화면에 「못했습니다·실패」 같은 문구가 뜨면 그 옆에 「가록팀에 보고하기」 버튼을, ② 각 화면의 카드 아래에 작은 「의견 · 오류 보내기」를 보여 줍니다(2026-11-20 대표 지시).
 *  - 의견을 적어 보내면, 최근 10분 안에 잡힌 오류 코드 · 실패한 요청이 있으면 함께, 없으면 「어느 기능(화면 · 탭 · 카드 · 요소 위치 · 불러온 코드 판)」인지를 함께 보냅니다 — 받은 메일을 그대로 붙여 넣으면 바로 고칠 수 있게.
 *  - 서버(ds_error_report)가 운영 문의함 hello@galog.kr 로 메일을 보냅니다(notify-run). 로그인 전이거나 서버 접수가 안 되면 메일 앱으로 hello@galog.kr 에 보냅니다.
 *  - 이용자가 버튼을 누르고, 보낼 내용을 확인한 뒤 「보내기」를 눌러야만 전송됩니다. (자동 전송 없음)
 *  - 보내는 내용: 화면 문구, 서비스·화면 주소(경로만), 앱 버전, 오류 메시지·코드 위치, 실패한 요청(주소 경로·상태·오류 문구), 브라우저 종류, 계정 ID.
 *    이메일 주소·비밀번호·입력한 내용·주소 뒤 인자(쿼리)·토큰은 보내지 않고, 보일 법한 값은 가려서 보냅니다.
 *  - 로그인한 회원은 서버(ds_error_report, sql/1055)로 접수 → 최고관리자에게 보고 양식 메일. 로그인 전에는 메일 앱(mailto)으로 넘깁니다.
 *  - 끄는 방법: 이 파일을 지우고 datasmith-back.js 끝의 불러오는 줄(DS-REPORT)을 지우면 됩니다. */
(function () {
  'use strict';
  if (window.DS_REPORT_LOADED) return; window.DS_REPORT_LOADED = 1;
  var MAIL = 'hello@galog.kr';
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
  function svcKey() { var m = /^\/(asset|pet|cv|workout|business|envelope|semteo|ledger|baby|care|closed-test)(\/|$)/.exec(P); if (!m) return 'os'; return ({ semteo: 'ledger', 'closed-test': 'os' })[m[1]] || m[1]; }
  /* ---------- 어느 기능인지(의견을 보낼 때) ---------- */
  function txt(n, k) { return clip(red(String((n && (n.innerText || n.textContent)) || '').replace(/\s+/g, ' ').trim()), k || 60); }
  function cssPath(n) {
    var out = [], i = 0;
    while (n && n.nodeType === 1 && n !== document.body && i < 5) {
      var t = n.tagName.toLowerCase();
      if (n.id && !/^ds-rp/.test(n.id)) { out.unshift(t + '#' + n.id); break; }
      var c = String(n.className || '').split(/\s+/).filter(function (x) { return x && !/^(on|rv|on-v|fade-in|go|js)$/.test(x); }).slice(0, 2).join('.');
      var k = 1, sb = n; while ((sb = sb.previousElementSibling)) if (sb.tagName === n.tagName) k++;
      out.unshift(t + (c ? '.' + c : '') + (k > 1 ? ':nth-of-type(' + k + ')' : '')); n = n.parentElement; i++;
    }
    return out.join(' > ');
  }
  function dataAttrs(n) { var o = []; try { for (var i = 0; i < n.attributes.length && o.length < 4; i++) { var a = n.attributes[i]; if (/^data-/.test(a.name) && !/^data-ds-(rp|new)/.test(a.name)) o.push(a.name + '="' + clip(red(a.value), 30) + '"'); } } catch (e) {} return o.join(' '); }
  function where(card) {
    var L = [];
    L.push('화면: ' + P + (location.hash ? ' ' + clip(red(location.hash), 40) : ''));
    try { var tb = document.querySelector('#tabs .on, #tabs [aria-selected="true"], [role="tab"][aria-selected="true"], .tabs .on, nav .on'); if (tb) L.push('탭: ' + txt(tb, 30)); } catch (e) {}
    try { var sub = document.querySelector('.chips .on, .seg .on, [data-sub].on'); if (sub) L.push('하위 칩: ' + txt(sub, 30)); } catch (e) {}
    try { var sh = document.querySelector('.sheet.open h2, .sheet.on h2, [role="dialog"]:not(#ds-rp-ov) h2, .sh-h b, .sheet-head b'); if (sh && sh.offsetParent) L.push('열린 창: ' + txt(sh, 40)); } catch (e) {}
    if (card) {
      var h = card.querySelector('h1,h2,h3,h4,b,strong,.card-title,.t'); L.push('카드: ' + (h ? txt(h, 50) : '(제목 없음)'));
      L.push('요소 위치: ' + cssPath(card) + (dataAttrs(card) ? ' [' + dataAttrs(card) + ']' : ''));
      L.push('카드 글(앞부분): ' + txt(card, 160).replace(/\s*의견 · 오류 보내기\s*/g, ' ').trim());
    }
    try { var sc = [].slice.call(document.scripts).map(function (x) { return x.getAttribute('src') || ''; }).filter(function (x) { return x && x.charAt(0) === '/'; }).map(function (x) { return x.replace(/^\/(?:kr|en)(?=\/)/, ''); }).slice(0, 14); if (sc.length) L.push('불러온 코드: ' + sc.join(', ')); } catch (e) {}
    return L.join('\n');
  }
  function build(msg, card, note) {
    var recent = Date.now() - 10 * 60 * 1000;
    var e = errs.filter(function (x) { return x.t > recent; }).slice(-3).map(function (x) { return x.m + ' — ' + x.at + (x.st ? '\n  ' + x.st : ''); }).join('\n');
    var q = reqs.filter(function (x) { return x.t > recent; }).slice(-3).map(function (x) { return x.s + ' → ' + (x.st || '연결 실패') + (x.c ? ' [' + x.c + ']' : '') + (x.m ? ' ' + x.m : ''); }).join('\n');
    var w = where(card), kind = (e || q) ? '오류' : '의견';
    return { kind: kind, note: clip(red(note || ''), 1000), where: w, service: svcKey(), page: P, message: clip(red(msg), 300), code: e, request: q,
      env: clip(red((navigator.userAgent || '') + ' · ' + innerWidth + 'x' + innerHeight + (matchMedia && matchMedia('(display-mode: standalone)').matches ? ' · 앱 모드' : '')), 240) };
  }
  function version(cb) { var done = 0; function fin(v) { if (!done) { done = 1; cb(v); } }
    /* 지금 판은 업데이트 소식(UPDATES.md) 맨 위에서 읽습니다 — 예전 datasmith-version.js 는 더 이상 올리지 않아 오래된 값이 남아 있음 */
    var lp = (/^\/(kr|en)\//.exec(location.pathname) || ['/'])[0];
    try { fetch(lp + 'UPDATES.md', { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : ''; }).then(function (t) { var m = /##\s*v([0-9.]+)/.exec(String(t)); fin(m ? m[1] : '(알 수 없음)'); }, function () { fin('(알 수 없음)'); }); } catch (e) { fin('(알 수 없음)'); }
    setTimeout(function () { fin('(알 수 없음)'); }, 2500); }
  var OWN = null;
  function client() { var c = window.__dsGateSb || window.__dsIntroSb || (window.DS_HOME && window.DS_HOME.sb) || null; if (c) return c;
    try { if (!OWN && window.supabase && window.supabase.createClient) OWN = window.supabase.createClient('https://rnyfvhttbqkuaixotloc.supabase.co', 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-'); } catch (e) {} return OWN; }

  /* ---------- 화면(대화상자) ---------- */
  function css() {
    if (document.getElementById('ds-rp-css')) return;
    var s = document.createElement('style'); s.id = 'ds-rp-css';
    s.textContent =
      '.ds-rp-btn{display:inline-block;margin:6px 0 0;padding:6px 11px;border-radius:999px;border:1px solid currentColor;background:transparent;color:inherit;font:600 12px/1.2 system-ui,-apple-system,"Segoe UI",sans-serif;cursor:pointer;opacity:.95}' +
      '.ds-rp-btn:hover{opacity:1;background:rgba(127,127,127,.16)}.ds-rp-btn:focus-visible{outline:2px solid currentColor;outline-offset:2px}' +
      '#ds-rp-chip{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(108px + env(safe-area-inset-bottom));max-width:calc(100vw - 24px);white-space:nowrap;z-index:2147483200;background:#1F1B16;color:#FBF8F2;border:1px solid rgba(244,243,239,.3);border-radius:999px;padding:6px 8px 6px 14px;display:flex;gap:8px;align-items:center;box-shadow:0 4px 18px rgba(0,0,0,.35);font:500 12px/1.2 system-ui,-apple-system,"Segoe UI",sans-serif}' +
      '#ds-rp-chip button{font:600 12px/1.2 system-ui,sans-serif;border-radius:999px;border:1px solid #E8B7A9;background:transparent;color:#E8B7A9;padding:7px 12px;cursor:pointer}#ds-rp-chip .x{border:0;color:#FBF8F2;opacity:.8;min-width:36px;min-height:36px;padding:6px 10px;font-size:17px}' +
      '#ds-rp-ov{position:fixed;inset:0;z-index:2147483600;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:16px}' +
      '#ds-rp-ov .bx{width:100%;max-width:480px;max-height:90vh;overflow:auto;box-sizing:border-box;background:var(--u-surf,#FBF8F2);color:var(--u-ink,#1F1B16);border-radius:18px;padding:20px;font:400 14px/1.6 system-ui,-apple-system,"Segoe UI",sans-serif}' +
      'html[data-ds-theme=dark] #ds-rp-ov .bx{background:#1F1B16;color:#FBF8F2}' +
      '#ds-rp-ov h2{margin:0 0 6px;font-size:16px}#ds-rp-ov p{margin:0 0 10px;font-size:13px;opacity:.8}' +
      '#ds-rp-ov pre{margin:0 0 12px;padding:10px;border-radius:10px;background:rgba(127,127,127,.12);white-space:pre-wrap;word-break:break-all;font:12px/1.55 ui-monospace,Menlo,Consolas,monospace;max-height:36vh;overflow:auto}' +
      '#ds-rp-ov .act{display:flex;gap:8px}#ds-rp-ov .act button{flex:1;height:44px;border-radius:12px;border:1px solid rgba(127,127,127,.5);background:transparent;color:inherit;font:600 14px system-ui,sans-serif;cursor:pointer}#ds-rp-ov .act .go{background:var(--u-acc,#A8432F);border-color:var(--u-acc,#A8432F);color:#fff}#ds-rp-ov .act button:disabled{opacity:.5}' +
      '#ds-rp-ov .ds-rp-ph{margin:10px 0 4px;display:flex;flex-direction:column;gap:6px}#ds-rp-ov .ds-rp-pick{align-self:flex-start;display:inline-flex;align-items:center;min-height:42px;padding:0 14px;border-radius:12px;border:1.5px dashed var(--u-hair2,rgba(127,127,127,.5));font-size:14px;font-weight:700;cursor:pointer}#ds-rp-ov .ds-rp-ht{font-size:12.5px;line-height:1.55;opacity:.75}#ds-rp-ov .ds-rp-th{display:flex;gap:8px;flex-wrap:wrap}#ds-rp-ov .ds-rp-th span{position:relative}#ds-rp-ov .ds-rp-th img{width:72px;height:72px;object-fit:cover;border-radius:10px;border:1px solid var(--u-hair,rgba(127,127,127,.3))}#ds-rp-ov .ds-rp-th button{position:absolute;top:-6px;right:-6px;width:24px;height:24px;border-radius:50%;border:0;background:var(--u-ink,#1F1B16);color:var(--u-surf,#FBF8F2);font-size:14px;line-height:1;cursor:pointer}' +
      '#ds-rp-ov textarea{width:100%;box-sizing:border-box;border:1.5px solid rgba(127,127,127,.45);border-radius:12px;padding:10px 12px;font-family:inherit;font-size:15px;line-height:1.55;background:transparent;color:inherit;margin:0 0 10px;resize:vertical}' +
      '#ds-rp-ov .ds-rp-pv{font-size:12px;opacity:.8}' +
      '.ds-fb{align-self:flex-end;display:grid;place-items:center;width:28px;height:24px;margin:2px -6px -6px auto;padding:0;border:0;border-radius:8px;background:none;color:var(--u-mid,var(--mid,#777));opacity:.55;cursor:pointer}.ds-fb:hover,.ds-fb:focus-visible{opacity:1;background:rgba(127,127,127,.12)}.ds-fb svg{display:block}' +
      '@media print{.ds-rp-btn,#ds-rp-chip,#ds-rp-ov,.ds-fb{display:none!important}}';
    document.head.appendChild(s);
  }
  function fmt(r, ver) {
    return '[가록 ' + r.kind + '] ' + r.service.toUpperCase() + ' · 버전 ' + ver +
      (r.note ? '\n■ 이용자 의견\n' + r.note : '') +
      (r.message ? '\n■ 화면에 뜬 문구\n' + r.message : '') +
      '\n■ 기능 위치\n' + r.where +
      '\n■ 문제 코드\n' + (r.code || '(최근 10분 안에 잡힌 코드 없음)') + '\n■ 실패한 요청\n' + (r.request || '(없음)') + '\n■ 환경\n' + r.env;
  }
  function open(msg, card) {
    css(); if (document.getElementById('ds-rp-ov')) return;
    msg = msg || '';
    version(function (ver) {
      var ov = document.createElement('div'); ov.id = 'ds-rp-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', '의견 · 오류 보내기');
      ov.innerHTML = '<div class="bx"><h2>' + (msg ? '가록팀에 보고하기' : '의견 · 오류 보내기') + '</h2><p>이 기능에 대한 의견이나 겪으신 문제를 적어 주시길 바랍니다. 어느 화면 · 기능인지와, 최근에 생긴 오류가 있으면 그 내용도 함께 보내집니다.</p>'
        + '<textarea class="nt" rows="4" maxlength="1000" placeholder="예: 이 단추를 눌렀는데 아무 일도 없었습니다 / 이런 기능이 있으면 좋겠습니다"></textarea>'
        + '<div class="ds-rp-ph" data-ds-new="2026-11-20"><label class="ds-rp-pick"><input type="file" accept="image/*" multiple hidden>화면 사진 첨부 (선택 · 3장까지)</label><span class="ds-rp-ht">화면을 캡처해 붙이시면 더 빨리 고칠 수 있습니다. 다른 사람 정보 · 계좌번호가 보이면 가리고 올려 주시길 바랍니다.</span><div class="ds-rp-th"></div></div>'
        + '<p class="ds-rp-pv">이메일 주소 · 비밀번호 · 다른 칸에 입력한 내용은 보내지 않습니다.</p>'
        + '<div class="st" style="font-size:12.5px;min-height:1.2em;margin:0 0 10px"></div><div class="act"><button type="button" class="no">닫기</button><button type="button" class="go">보내기</button></div></div>';
      document.body.appendChild(ov);
      var ta = ov.querySelector('.nt'), st = ov.querySelector('.st'), go = ov.querySelector('.go'), no = ov.querySelector('.no');
      var r = null;
      function refresh() { r = build(msg, card, ta.value); r.version = ver; }   /* 함께 보내는 내용(코드 위치 등)은 화면에 보이지 않습니다 — 2026-11-20 대표 지시 */
      refresh(); ta.addEventListener('input', refresh); setTimeout(function () { try { ta.focus(); } catch (e) {} }, 50);
      /* 화면 사진(2026-11-20 대표 지시): 기기에서 줄여(긴 변 1600px · JPEG) 최대 3장. 접수 뒤 서버 함수 report-photo 가 운영 메일로만 보내고 저장하지 않습니다 */
      var shots = [], th = ov.querySelector('.ds-rp-th'), fi = ov.querySelector('.ds-rp-pick input');
      function drawTh() { th.innerHTML = shots.map(function (u, i) { return '<span><img src="' + u + '" alt="첨부한 화면 사진 ' + (i + 1) + '"><button type="button" data-rm="' + i + '" aria-label="사진 빼기">×</button></span>'; }).join(''); }
      th.addEventListener('click', function (e) { var b = e.target.closest('[data-rm]'); if (!b) return; shots.splice(+b.getAttribute('data-rm'), 1); drawTh(); });
      function shrink(f) { return new Promise(function (ok) { var fr = new FileReader(); fr.onload = function () { var im = new Image(); im.onload = function () { var k = Math.min(1, 1600 / Math.max(im.width, im.height)), cv = document.createElement('canvas'); cv.width = Math.round(im.width * k); cv.height = Math.round(im.height * k); cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); var q = .82, u = cv.toDataURL('image/jpeg', q); while (u.length > 800000 && q > .4) { q -= .12; u = cv.toDataURL('image/jpeg', q); } ok(u.length > 800000 ? null : u); }; im.onerror = function () { ok(null); }; im.src = fr.result; }; fr.onerror = function () { ok(null); }; fr.readAsDataURL(f); }); }
      fi.addEventListener('change', async function () { var fs = [].slice.call(fi.files || []); fi.value = ''; for (var i = 0; i < fs.length && shots.length < 3; i++) { if (!/^image\//.test(fs[i].type)) continue; var u = await shrink(fs[i]); if (u) shots.push(u); } if (fs.length && shots.length >= 3) st.textContent = '사진은 3장까지 붙일 수 있습니다.'; if (shots.length && go.textContent === '메일 앱으로 보내기') st.textContent = '로그인하지 않아 메일 앱으로 보냅니다. 화면 사진은 메일 앱에서 직접 첨부해 주시길 바랍니다.'; drawTh(); });
      function sendShots(id, cb) {
        if (!shots.length || !id) return cb('');
        var tk = ''; try { for (var k = 0; k < localStorage.length; k++) { var n = localStorage.key(k) || ''; if (/^sb-.*-auth-token$/.test(n)) { var j = JSON.parse(localStorage.getItem(n) || 'null'); if (j && j.access_token) tk = j.access_token; } } } catch (e) {}
        if (!tk) return cb(' 사진은 보내지 못했습니다.');
        fetch('https://rnyfvhttbqkuaixotloc.supabase.co/functions/v1/report-photo', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-', Authorization: 'Bearer ' + tk }, body: JSON.stringify({ id: String(id), photos: shots }) })
          .then(function (x) { return x.json().then(function (d) { cb(x.ok && d && d.ok ? ' 화면 사진 ' + d.n + '장도 함께 보냈습니다.' : ' 사진은 보내지 못했습니다. hello@galog.kr 로 보내 주셔도 됩니다.'); }); }, function () { cb(' 사진은 보내지 못했습니다. hello@galog.kr 로 보내 주셔도 됩니다.'); });
      }
      function close() { ov.remove(); document.removeEventListener('keydown', key, true); }
      function key(e) { if (e.key === 'Escape') close(); }
      document.addEventListener('keydown', key, true);
      no.onclick = close; ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
      function ready() { refresh(); if (!r.note && !r.message) { st.textContent = '보내실 의견을 한 줄이라도 적어 주시길 바랍니다.'; ta.focus(); return false; } return true; }
      function viaMail() {
        go.textContent = '메일 앱으로 보내기'; go.disabled = false; if (shots.length) st.textContent = (st.textContent ? st.textContent + ' ' : '') + '화면 사진은 메일 앱에서 직접 첨부해 주시길 바랍니다.';
        go.onclick = function () { if (!ready()) return; location.href = 'mailto:' + MAIL + '?subject=' + encodeURIComponent('[가록 ' + r.kind + '] ' + r.service.toUpperCase() + ' · ' + clip(r.note || r.message, 40)) + '&body=' + encodeURIComponent(clip('[가록 ' + r.kind + '] ' + r.service.toUpperCase() + ' · 버전 ' + ver + (r.note ? '\n■ 의견\n' + r.note : '') + (r.message ? '\n■ 화면에 뜬 문구\n' + r.message : '') + '\n■ 화면\n' + P, 1800)); };   /* 메일 앱으로 보낼 때는 이용자 메일에 남으므로 코드 위치 · 불러온 코드는 넣지 않습니다 */
      }
      var c = client();
      if (!c || !c.auth) { st.textContent = '로그인하지 않아 메일 앱으로 보냅니다.'; return viaMail(); }
      go.disabled = true; c.auth.getSession().then(function (x) {
        if (!(x && x.data && x.data.session)) { st.textContent = '로그인하지 않아 메일 앱으로 보냅니다.'; return viaMail(); }
        go.disabled = false;
        go.onclick = function () {
          if (!ready()) return;
          go.disabled = true; st.textContent = '보내는 중입니다…';
          var head = (r.kind === '의견' ? '[의견] ' : '') + (r.note || r.message);
          var code = '■ 기능 위치\n' + r.where + (r.note && r.message ? '\n\n■ 화면에 뜬 문구\n' + r.message : '') + (r.note.length > 280 ? '\n\n■ 의견 전체\n' + r.note : '') + (r.code ? '\n\n■ 오류 코드\n' + r.code : '');
          c.rpc('ds_error_report', { p_service: r.service, p_page: r.page, p_version: r.version, p_message: clip(head, 300), p_code: clip(code, 1800), p_request: r.request, p_env: r.env }).then(function (res) {
            if (res && res.error) {
              var m = String(res.error.message || '');
              if (/RATE_LIMITED/.test(m)) { st.textContent = '짧은 시간에 여러 번 보냈습니다. 잠시 뒤에 다시 눌러 주시길 바랍니다.'; go.disabled = false; return; }
              st.textContent = '접수하지 못했습니다. 메일 앱으로 대신 보낼 수 있습니다.'; return viaMail();
            }
            var done = function (extra) { st.textContent = '보냈습니다. 확인하고 고치겠습니다. 감사합니다.' + extra; go.style.display = 'none'; ta.disabled = true; no.textContent = '닫기'; var ph = ov.querySelector('.ds-rp-ph'); if (ph) ph.style.display = 'none'; };
            if (shots.length) { st.textContent = '사진을 보내는 중입니다…'; sendShots(res && res.data, done); } else done('');
          }, function () { st.textContent = '접수하지 못했습니다. 메일 앱으로 대신 보낼 수 있습니다.'; viaMail(); });
        };
      }, function () { viaMail(); });
    });
  }

  /* ---------- 카드마다 「의견 · 오류 보내기」 ---------- */
  var CARD = '.card', NOCARD = '.sheet,[role="dialog"],#ds-rp-ov,.ov,.modal,header,nav,.ds-noreport,[data-no-report]';
  function cardBtns(root) {
    if (!window.DS_REPORT_CARDS) return;   /* 2026-11-28 대표 「덜어내기」: 카드마다 달던 말풍선은 끄고, 「내 계정」 창의 「의견 · 오류 보내기」 한 줄로 받음(지금 보던 화면 · 탭 · 최근 오류는 그대로 함께 보냄) */
    try {
      /* 로그인 전 화면(로그인 · 소개 · 약관 · 탈퇴 · 수신 거부 · 휴면)에는 카드마다 다는 단추를 넣지 않습니다 — 로그인 화면에서 꾸밈 없는 회색 단추로 보였음(2026-11-20 대표 지적) */
      if (/(?:^|\/)(?:login|welcome|delete-account|unsubscribe|dormant|try)\.html$|\/policies\//.test(location.pathname)) return;
      var l = (root || document).querySelectorAll(CARD);
      for (var i = 0; i < l.length && i < 80; i++) {
        var cd = l[i];
        if (cd.closest(NOCARD) || (cd.parentElement && cd.parentElement.closest(CARD))) continue;
        if (cd.querySelector(':scope > .ds-fb')) continue;
        if (/^(BUTTON|A|LABEL|SUMMARY)$/.test(cd.tagName) || cd.getAttribute('role') === 'button') continue;   /* 누르는 카드 안에 단추를 또 넣지 않습니다(단추 속 단추 — 2026-11-20 QA) */
        if (cd.offsetHeight && cd.offsetHeight < 90) continue;
        var b = document.createElement('button'); b.type = 'button'; b.className = 'ds-fb'; b.title = '의견 · 오류 보내기'; b.setAttribute('aria-label', '의견 · 오류 보내기');   /* 글자 대신 작은 말풍선 그림(2026-11-23 대표 「더 예쁘게」 — 카드마다 글자가 붙어 어수선함) */
        b.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.4A8 8 0 1 1 21 12z"/><path d="M12 8v4M12 15.5v.01"/></svg>';
        b.onclick = (function (k) { return function (e) { e.preventDefault(); e.stopPropagation(); open('', k); }; })(cd);
        cd.appendChild(b);
      }
    } catch (e) {}
  }

  /* ---------- 실패 문구 옆에 버튼 달기 ---------- */
  function isMine(n) { return n.closest && n.closest('#ds-rp-ov,#ds-rp-chip,.ds-rp-btn'); }
  function failText(n) { var t = (n.textContent || '').replace(/\s+/g, ' ').trim(); return (t && t.length <= 240 && FAIL.test(t)) ? t : ''; }
  function transient(n) { try { return /toast/i.test(n.className + ' ' + n.id) || /^(fixed|sticky)$/.test(getComputedStyle(n).position); } catch (e) { return false; } }
  /* 닫은 안내는 다시 띄우지 않음(2026-11-29 대표 「X를 계속 눌러도 안 없어져」): 닫을 때 화면이 바뀐 것으로 읽혀, 숨어 있는 지난 알림 글을 다시 읽고 또 띄우던 문제.
     ① 지금 눈에 보이는 알림 글에만 붙임 ② 같은 알림 글에는 한 번만 ③ 닫은 글은 10분 동안 다시 묻지 않음 */
  var DISM = {}, SHOWN = typeof WeakMap === 'function' ? new WeakMap() : null;
  function vis(n) { try { if (!document.body.contains(n) || n.hidden || !n.getClientRects().length) return false; var cs = getComputedStyle(n); if (cs.display === 'none' || cs.visibility === 'hidden') return false; return parseFloat(cs.opacity) > 0.05 || n.classList.contains('on'); } catch (e) { return false; } }   /* 떠 있는 알림은 offsetParent 가 늘 비어 있어 그것으로 보지 않음 */
  function chip(msg) {
    if (DISM[msg] && Date.now() - DISM[msg] < 600000) return;
    css(); var old = document.getElementById('ds-rp-chip'); if (old) old.remove();
    var c = document.createElement('div'); c.id = 'ds-rp-chip';
    c.innerHTML = '<span>문제가 계속됩니까?</span><button type="button" class="go">가록팀에 보고하기</button><button type="button" class="x" aria-label="닫기">×</button>';
    var shut = function (e) { if (e) { e.preventDefault(); e.stopPropagation(); } DISM[msg] = Date.now(); if (c.parentNode) c.remove(); };
    c.querySelector('.go').onclick = function (e) { shut(e); open(msg); };
    c.querySelector('.x').onclick = shut;
    document.body.appendChild(c); setTimeout(function () { if (c.parentNode) c.remove(); }, 15000);
  }
  function attach(n) {
    if (!n || n.nodeType !== 1 || isMine(n) || (n.closest && n.closest('#ds-beta-ov,.ds-beta-note'))) return;
    var t = failText(n);
    var nx = n.nextElementSibling, has = nx && nx.hasAttribute && nx.hasAttribute(MARK);
    if (!t) { if (has) nx.remove(); return; }
    if (transient(n)) {
      if (!vis(n) || n._rpWait || (SHOWN && SHOWN.get(n) === t)) return;   /* 숨어 있는 지난 알림 글 · 이미 물은 글은 건너뜀 */
      n._rpWait = 1; if (SHOWN) SHOWN.set(n, t);
      var w0 = Date.now(), wt = function () { if (vis(n) && Date.now() - w0 < 9000) return setTimeout(wt, 350); n._rpWait = 0; if (SHOWN) SHOWN.delete(n); if (!vis(n)) chip(t); }; wt(); return;   /* 알림 글이 사라진 뒤에 띄움 — 겹쳐서 글을 가리지 않게(2026-11-23 대표 「이거 왜 그러는겨?」) */
    }
    css();
    if (has) { nx.onclick = function () { open(t); }; return; }
    var b = document.createElement('button'); b.type = 'button'; b.className = 'ds-rp-btn'; b.setAttribute(MARK, '1'); b.textContent = '가록팀에 보고하기';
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
    scan(document.body); css(); cardBtns(document);
    var cq = null; new MutationObserver(function () { if (cq) return; cq = setTimeout(function () { cq = null; cardBtns(document); }, 400); }).observe(document.body, { childList: true, subtree: true });
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
  window.DS_REPORT = { open: open };   /* 화면 코드가 직접 부를 때: DS_REPORT.open('못했습니다 …') */
})();
