/* 가록 저장 실패 안내 — 모든 서비스 공통
   · 평소에는 아무 안내도 띄우지 않습니다(저장됨 표시 없음). 저장이 정말 실패했을 때만 창을 하나 띄웁니다.
   · 실패 원인(종류·상태 번호·오류 메시지·화면 위치)을 관리팀(admin@datasmith.co.kr)에 자동 전송합니다.
   · 전송 내용: 실패 시각·서비스·화면 주소·대상 표 이름·오류 번호/메시지·브라우저 종류·계정 이메일(답변용). 입력한 내용 자체는 보내지 않습니다.
   · 일시적 끊김(앱 전환·약한 신호)은 잠시 기다렸다가 곧 저장되면 알리지 않습니다. */
(function () {
  if (window.DS_SAVEGUARD) return;
  var HOST = 'rnyfvhttbqkuaixotloc.supabase.co', MAIL_FN = 'https://' + HOST + '/functions/v1/send-mail', TO = 'hello@galog.kr';
  var origFetch = window.fetch ? window.fetch.bind(window) : null; if (!origFetch) return;
  var okAt = 0, pending = null, shown = {}, count = 0, WAIT = 8000, email = '';
  var SVC = [['/asset', 'Asset'], ['/pet', 'Pet'], ['/cv', 'CV'], ['/business', 'Business'], ['/workout', 'Workout'], ['/envelope', 'Envelope'], ['/project', 'Project']];
  function svc() { var p = location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, ''); for (var i = 0; i < SVC.length; i++) if (p.indexOf(SVC[i][0]) === 0) return SVC[i][1]; return '가록'; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  var unloading = false; window.addEventListener('pagehide', function () { unloading = true; }); window.addEventListener('beforeunload', function () { unloading = true; });
  function classify(url, method, status, body, netErr) {
    var u; try { u = new URL(url, location.href); } catch (e) { return null; }
    if (u.hostname !== HOST) return null;
    var path = u.pathname;
    if (path.indexOf('/auth/v1/') === 0 || path.indexOf('/functions/v1/send-mail') === 0) return null;      // 로그인·메일 발송 자체는 제외
    var isRest = path.indexOf('/rest/v1/') === 0, isStore = path.indexOf('/storage/v1/') === 0;
    if (!isRest && !isStore) return null;
    var m = String(method || 'GET').toUpperCase(); if (m === 'GET' || m === 'HEAD' || m === 'OPTIONS') return null;
    var isRpc = path.indexOf('/rest/v1/rpc/') === 0;
    /* 조회용 함수(내 플랜·안 읽은 알림 수·상태 확인 등)는 「저장」이 아니므로 실패해도 알리지 않음 */
    if (isRpc && /^(my_|is_|can_|get_|list_|check_|search_|has_|datasmith_my_|ds_feedback_my_)|(_count|_state|_status|_export|_list|_me|_info|_summary)$/.test(path.slice(13))) return null;
    /* 화면 열람 · 사용 횟수 세기(이용자가 남긴 기록이 아님)는 끊겨도 알리지 않음 — 로그인 화면의 ds_event_hit 끊김이 오류 메일로 오던 것(2026-11-26) */
    if (isRpc && /^(ds_event_hit|ds_touch|ds_track|ew_track|ds_page_hit)$/.test(path.slice(13))) return null;
    var target = isRpc ? '함수 ' + path.slice(13) : (isStore ? '파일 저장소' : '표 ' + path.slice(9));
    if (netErr && (document.visibilityState === 'hidden' || unloading)) return null;   // 화면을 떠나거나 앱을 전환하는 중의 끊김은 알리지 않음
    if (netErr) return { kind: 'net', target: target, status: 0, detail: String(netErr) };
    if (status < 400) return null;
    var j = {}; try { j = JSON.parse(body); } catch (e) {}
    var detail = [j.code, j.message || j.error || j.msg, j.hint].filter(Boolean).join(' · ') || ('HTTP ' + status);
    if (status >= 500 || status === 429 || status === 408) return { kind: status >= 500 ? 'server' : 'busy', target: target, status: status, detail: detail };
    if (!isRpc && (status === 401 || status === 403)) return { kind: status === 401 ? 'auth' : 'perm', target: target, status: status, detail: detail };
    return null;   // 입력값 검증(400·409·422)·없는 표(404) 등은 각 화면이 자체 안내
  }
  var WHY = {
    net: '인터넷 연결이 끊겼거나 신호가 약해서 서버에 연결하지 못했습니다.',
    server: '서버가 잠시 응답하지 못했습니다.',
    busy: '요청이 몰려서 서버가 잠시 저장을 받지 못했습니다.',
    auth: '로그인이 만료돼서 저장 권한을 확인하지 못했습니다. 다시 로그인하면 해결될 수 있습니다.',
    perm: '이 계정에는 이 데이터를 저장할 권한이 없다고 서버가 응답했습니다. (파일 저장소라면 저장 용량이 가득 찬 경우에도 이렇게 보일 수 있습니다. 내 계정 > 저장 용량을 확인해 주시길 바랍니다.)'
  };

  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : (input && input.url) || '', method = (init && init.method) || (input && input.method) || 'GET';
    var p = origFetch(input, init);
    var watch = false; try { watch = url.indexOf(HOST) >= 0; } catch (e) {}
    if (!watch) return p;
    p.then(function (res) {
      var c0 = classify(url, method, 200, '', null);   // 저장 요청인지 먼저 확인 (성공 기록용)
      var isW = /^(POST|PATCH|PUT|DELETE)$/i.test(method) && url.indexOf('/auth/v1/') < 0 && url.indexOf('/send-mail') < 0;
      if (res.ok) { if (isW) okAt = Date.now(); return; }
      if (!isW) return;
      res.clone().text().then(function (t) { if (t.indexOf('quota_exceeded') >= 0) return quotaNotice(); var c = classify(url, method, res.status, t, null); if (c) fail(c); }, function () {});
    }, function (err) {
      if (/abort/i.test(String(err && err.name))) return;
      var isW = /^(POST|PATCH|PUT|DELETE)$/i.test(method);
      if (!isW) return; var c = classify(url, method, 0, '', (err && (err.message || err.name)) || 'network'); if (c) fail(c);
    });
    return p;
  };

  var quotaAt = 0;
  function quotaNotice() {   // 저장 용량 초과 — 오류가 아니므로 관리팀 전송 없이 안내만
    if (Date.now() - quotaAt < 60000 || document.getElementById('ds-qt')) return; quotaAt = Date.now();
    var ov = document.createElement('div'); ov.id = 'ds-qt'; ov.setAttribute('role', 'alertdialog'); ov.setAttribute('aria-modal', 'true');
    var dark = document.documentElement.getAttribute('data-ds-theme') !== 'light';
    ov.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:20px;font-family:inherit';
    ov.innerHTML = '<div style="width:100%;max-width:400px;box-sizing:border-box;padding:22px 20px 18px;border-radius:16px;background:' + (dark ? '#1A1A1E' : '#FFFFFF') + ';color:' + (dark ? '#F4F3EF' : '#0A0A0B') + '"><h2 style="margin:0 0 10px;font-size:17px;line-height:1.5">저장 공간이 가득 찼습니다</h2><p style="margin:0 0 6px;font-size:13.5px;line-height:1.75;word-break:keep-all">기본 용량을 모두 써서 새 사진·파일을 저장하지 못했습니다. 기존 기록은 그대로 보고 수정하고 삭제할 수 있습니다. 쓰지 않는 사진을 지우거나 플랜을 바꾸면 다시 저장할 수 있습니다.</p><div style="display:flex;gap:8px;margin-top:14px"><a href="/account.html#storage" style="flex:1;text-align:center;line-height:46px;border-radius:10px;border:1px solid currentColor;color:inherit;text-decoration:none;font-size:14px">용량 확인</a><button type="button" id="ds-qt-x" style="flex:1;min-height:46px;border-radius:10px;border:1px solid currentColor;background:none;color:inherit;font:inherit;font-size:14px;cursor:pointer">닫기</button></div></div>';
    document.body.appendChild(ov); ov.querySelector('#ds-qt-x').onclick = function () { ov.remove(); };
  }
  function fail(c) {
    var t0 = Date.now();
    if (pending) return;   // 이미 확인 중인 실패가 있으면 묶어서 처리
    pending = c; c.at = t0;
    setTimeout(function () {
      var cur = pending; pending = null;
      if (okAt > t0) return;                       // 그 사이 다시 저장되었으면 알리지 않음
      var key = cur.kind + '|' + cur.target + '|' + cur.status;
      if (shown[key] && Date.now() - shown[key] < 10 * 60000) return;
      if (count >= 3) return;
      shown[key] = Date.now(); count++;
      try { window.dispatchEvent(new Event('ds:savefail')); } catch (e) {}
      report(cur);
    }, WAIT);
  }

  function getEmail() {
    return new Promise(function (res) {
      try {
        var k = Object.keys(localStorage).filter(function (x) { return /^sb-.*-auth-token$/.test(x); })[0];
        var s = k && JSON.parse(localStorage.getItem(k) || 'null'); var u = s && (s.user || (s.currentSession && s.currentSession.user));
        if (u && u.email) return res(u.email);
      } catch (e) {}
      try { var m = JSON.parse(localStorage.getItem('pet.session.v2') || 'null'); if (m && m.user && m.user.email) return res(m.user.email); } catch (e) {}
      res('');
    });
  }
  function payload(c, mail) {
    var why = WHY[c.kind] || '';
    var lines = ['서비스: ' + (svc() === '가록' ? '가록' : '가록 ' + svc()), '시각: ' + new Date().toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' }) + ' (KST)', '화면: ' + location.pathname + location.hash, '저장 대상: ' + c.target,
      '종류: ' + c.kind + (c.status ? ' (HTTP ' + c.status + ')' : ''), '오류 내용: ' + c.detail, '원인 안내: ' + why, '앱 버전: ' + (window.DATASMITH_VERSION || '-'), '브라우저: ' + navigator.userAgent.slice(0, 160), '온라인 상태: ' + (navigator.onLine ? '온라인' : '오프라인'), '계정: ' + (mail || '(확인 안 됨)')];
    return { kind: 'bug', item_title: '[저장 실패] ' + svc() + ' · ' + c.target + (c.status ? ' · ' + c.status : ''), message: lines.join('\n'), requester_email: mail || '', owner_email: TO };
  }
  function send(p) {
    return origFetch(MAIL_FN, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(p) }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return true; });
  }
  function queueGet() { try { return JSON.parse(localStorage.getItem('ds-bugq') || '[]'); } catch (e) { return []; } }
  function queueSet(q) { try { localStorage.setItem('ds-bugq', JSON.stringify(q.slice(-5))); } catch (e) {} }
  function flush() { var q = queueGet(); if (!q.length || !navigator.onLine) return; queueSet([]); q.forEach(function (p) { send(p).catch(function () { var n = queueGet(); n.push(p); queueSet(n); }); }); }
  window.addEventListener('online', flush);

  function report(c) {
    getEmail().then(function (mail) {
      var p = payload(c, mail), box = dialog(c, 'sending');
      send(p).then(function () { box.done(true); }).catch(function () { var q = queueGet(); q.push(p); queueSet(q); box.done(false, p); });
    });
  }
  function dialog(c, st) {
    var ov = document.createElement('div'); ov.id = 'ds-sg'; ov.setAttribute('role', 'alertdialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-labelledby', 'ds-sg-t');
    var dark = document.documentElement.getAttribute('data-ds-theme') !== 'light' || document.documentElement.getAttribute('data-ds-themed') !== '1';
    ov.innerHTML = '<style>#ds-sg{position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:20px;font-family:inherit}'
      + '#ds-sg .b{width:100%;max-width:420px;max-height:88vh;overflow:auto;box-sizing:border-box;padding:22px 20px 18px;border-radius:16px;background:' + (dark ? '#1A1A1E' : '#FFFFFF') + ';color:' + (dark ? '#F4F3EF' : '#1A1A1D') + ';border:1px solid ' + (dark ? 'rgba(244,243,239,.22)' : 'rgba(10,10,11,.18)') + '}'
      + '#ds-sg h2{margin:0 0 10px;font-size:17px;line-height:1.5}#ds-sg p{margin:0 0 10px;font-size:13.5px;line-height:1.75;word-break:keep-all}'
      + '#ds-sg .why{padding:10px 12px;border-radius:10px;background:' + (dark ? 'rgba(244,243,239,.07)' : 'rgba(10,10,11,.05)') + ';font-size:12.5px;line-height:1.7;overflow-wrap:anywhere}#ds-sg .why b{display:block;margin-bottom:2px}'
      + '#ds-sg .st{margin-top:12px;font-size:13px;line-height:1.75;word-break:keep-all}#ds-sg .ok{color:' + (dark ? '#4CC38A' : '#1F8A5B') + '}#ds-sg .no{color:' + (dark ? '#E5697A' : '#C2384B') + '}'
      + '#ds-sg button{margin-top:14px;width:100%;min-height:46px;border-radius:10px;border:1px solid ' + (dark ? 'rgba(244,243,239,.3)' : 'rgba(10,10,11,.28)') + ';background:none;color:inherit;font:inherit;font-size:14px;font-weight:700;cursor:pointer}#ds-sg a{color:inherit}</style>'
      + '<div class="b"><h2 id="ds-sg-t">저장하지 못했습니다.</h2><div class="why"><b>이유</b>' + esc(WHY[c.kind] || '') + '<br><span style="opacity:.75">' + esc(c.target + (c.status ? ' · HTTP ' + c.status : '') + ' · ' + c.detail) + '</span></div>'
      + '<div class="st" id="ds-sg-s">실패 내용을 관리팀에 보내는 중입니다…</div><button type="button" id="ds-sg-x">확인</button></div>';
    document.body.appendChild(ov);
    var x = ov.querySelector('#ds-sg-x'); x.onclick = function () { ov.remove(); }; try { x.focus(); } catch (e) {}
    return {
      done: function (ok, p) {
        var s = ov.querySelector('#ds-sg-s'); if (!s) return;
        if (ok) { s.className = 'st ok'; s.innerHTML = '실패 내용을 관리팀에 보냈습니다. 최대한 빨리 해결하겠습니다.<br>해결되면 따로 답변드리겠습니다.'; }
        else {
          var body = encodeURIComponent((p && p.message) || ''), sub = encodeURIComponent((p && p.item_title) || '[저장 실패]');
          s.className = 'st no'; s.innerHTML = '지금은 관리팀에 자동으로 보내지 못했습니다. 연결이 돌아오면 다시 보내고, 급하시면 <a href="mailto:' + TO + '?subject=' + sub + '&body=' + body + '">관리팀에 직접 메일 보내기</a>를 눌러 주시길 바랍니다.';
        }
      }
    };
  }
  window.DS_SAVEGUARD = { flush: flush };
  setTimeout(flush, 4000);
})();
