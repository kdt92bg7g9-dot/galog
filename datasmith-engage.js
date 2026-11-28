/* 가록 사용 목표 · 연속 기록 — Asset · Pet · CV · Business · Workout · Envelope 공통 (sql/1060)
   · 왼쪽 아래 새로고침 버튼 바로 옆의 작은 칩(이번 주 n/목표) → 누르면 목표 정하기 · 이번 주 기록 · 연속 · 오랜만 안내 · 첫 7일 가이드 · 브라우저 알림 켜기
   · 「기록한 날」은 이용자가 이 서비스에 자료를 저장·수정한 날(서비스 이름 + 날짜)만 서버에 남기고, 내용은 저장하지 않습니다.
   · sql/1060 을 아직 안 돌렸으면 아무것도 보이지 않아요(오류도 없음). */
(function () {
  'use strict';
  if (window.DS_ENGAGE) return;
  var P = location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, ''), M = { 'asset': 'asset', 'pet': 'pet', 'cv': 'cv', 'workout': 'workout', 'business': 'business', 'envelope': 'envelope', 'project': 'project' };
  var SVC = null, k; for (k in M) if (P.indexOf('/' + k + '/') === 0) SVC = M[k];
  if (!SVC) return;
  var NAME = { asset: '가계부', pet: '다이어리', cv: '이력서', workout: '스포츠', business: '매출·손익 (Business)', envelope: '경조사 (Envelope)', project: '계획서 (Project)' }[SVC];
  var VAPID = 'BHB0raJJKss_mwywRSTJrTFRQUX_LY1vbKGlwRgOoPavLgAm6JIw__MIF3Ttb-YVkwAEBJIfNkis9u8xOxWY5J4';
  var sb = null, uid = null, S = null, CR = null, RS = null, chip = null, sheet = null;
  function ls(g, key, v) { try { if (g) return localStorage.getItem(key); localStorage.setItem(key, v); } catch (e) {} return null; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function kst() { return new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10); }
  function b64u(b) { var p = '='.repeat((4 - b.length % 4) % 4), r = atob((b + p).replace(/-/g, '+').replace(/_/g, '/')), o = new Uint8Array(r.length), i; for (i = 0; i < r.length; i++) o[i] = r.charCodeAt(i); return o; }
  function isIOS() { return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
  function standalone() { return /GalogApp\//.test(navigator.userAgent || '') || (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true; }
  function pushState() {
    if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) return isIOS() && !standalone() ? 'ios-add' : 'unsupported';
    if (Notification.permission === 'denied') return 'denied';
    return Notification.permission === 'granted' ? 'on' : 'off';
  }

  function css() {
    if (document.getElementById('ds-eng-css')) return;
    var s = document.createElement('style'); s.id = 'ds-eng-css';
    s.textContent = '#ds-eng{position:fixed;left:170px;bottom:calc(14px + env(safe-area-inset-bottom));z-index:900;height:44px;max-width:calc(100vw - var(--ds-eng-l,170px) - 14px);padding:0 14px;border-radius:22px;border:1px solid rgba(244,243,239,.3);background:rgba(20,20,22,.92);color:#F4F3EF;font-weight:600;font-size:12.5px;line-height:1;font-family:inherit;display:flex;align-items:center;gap:8px;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
      + '@media(max-width:520px){#ds-eng{max-width:calc(100vw - var(--ds-eng-l,170px) - 14px - 44px - 8px);padding:0 10px;gap:6px;font-size:11px;letter-spacing:-.2px}}'
      + 'html[data-ds-themed="1"][data-ds-theme="light"] #ds-eng{color:#1A1A1D;background:rgba(255,255,255,.97);border-color:rgba(10,10,11,.3);box-shadow:0 2px 10px rgba(0,0,0,.12)}'
      + '#ds-eng i{display:inline-block;width:7px;height:7px;border-radius:50%;background:#8E8D8A;flex:none}#ds-eng.ok i{background:#6CC28A}#ds-eng.warn i{background:#E8B04A}'
      + '#ds-engs{position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.55);display:flex;align-items:flex-end;justify-content:center}'
      + '#ds-engs .c{width:100%;max-width:480px;max-height:86vh;overflow:auto;background:#17171A;color:#F4F3EF;border:1px solid rgba(244,243,239,.18);border-radius:16px 16px 0 0;padding:20px 18px calc(20px + env(safe-area-inset-bottom));font-family:inherit}'
      + '#ds-engs h3{margin:0 0 4px;font-size:16px}#ds-engs p{margin:0 0 12px;font-size:13px;line-height:1.6;color:#B9B8B4}#ds-engs .x{float:right;background:none;border:0;color:#B9B8B4;font-size:20px;min-width:44px;min-height:44px;cursor:pointer;margin:-12px -10px 0 0}'
      + '#ds-engs .sec{margin-top:16px;padding-top:14px;border-top:1px solid rgba(244,243,239,.12)}#ds-engs .sec b{display:block;font-size:12.5px;margin-bottom:8px}'
      + '#ds-engs .g{display:flex;gap:6px;flex-wrap:wrap}#ds-engs .g button,#ds-engs .btn{min-height:44px;min-width:44px;padding:0 12px;border-radius:10px;border:1px solid rgba(244,243,239,.28);background:transparent;color:#F4F3EF;font:600 13px inherit;font-family:inherit;cursor:pointer}'
      + '#ds-engs .g button.on,#ds-engs .btn.pri{background:#F4F3EF;color:#0A0A0B;border-color:#F4F3EF}'
      + '#ds-engs .wk{display:flex;gap:6px}#ds-engs .wk span{flex:1;text-align:center;font-size:11px;color:#8E8D8A}#ds-engs .wk em{display:block;margin:4px auto 0;width:22px;height:22px;border-radius:50%;border:1px solid rgba(244,243,239,.28)}#ds-engs .wk .d em{background:#6CC28A;border-color:#6CC28A}#ds-engs .wk .t em{border-color:#F4F3EF}'
      + '#ds-engs ul{list-style:none;margin:0;padding:0}#ds-engs li{font-size:13px;line-height:1.5;padding:6px 0;color:#B9B8B4}#ds-engs li.d{color:#F4F3EF}#ds-engs li.d:before{content:"✓ ";color:#6CC28A}#ds-engs li:not(.d):before{content:"○ "}'
      + '#ds-eng .t{display:flex;flex-direction:column;gap:3px;min-width:0;line-height:1.1}#ds-eng .t>span,#ds-eng .t>small{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#ds-eng small{font-size:9.5px;font-weight:600;color:#E8B04A;letter-spacing:0}'
      + 'html[data-ds-themed="1"][data-ds-theme="light"] #ds-eng small{color:#8A5F10}'
      + '#ds-engs .cr{margin-top:12px;padding:14px;border:1px solid rgba(232,176,74,.45);border-radius:12px;background:rgba(232,176,74,.07)}#ds-engs .cr .crb{font-size:26px;font-weight:700;line-height:1.2}#ds-engs .cr .crb small{font-size:12px;font-weight:500;color:#B9B8B4}'
      + '#ds-engs .crd{display:flex;gap:5px}#ds-engs .crd span{flex:1;height:8px;border-radius:4px;background:rgba(244,243,239,.16)}#ds-engs .crd span.d{background:#E8B04A}'
      + '#ds-engs .s{font-size:12px;color:#8E8D8A;margin-top:8px;line-height:1.55}';
    document.head.appendChild(s);
  }

  function days(last) { return Math.round((Date.parse(kst()) - Date.parse(last)) / 864e5); }
  function chipText() {
    if (!S) return '';
    if (!S.goal) return '이번 주 목표 정하기';
    return '이번 주 ' + S.week_n + '/' + S.goal + '일' + (S.streak >= 2 ? ' · ' + S.streak + '일 연속' : '');
  }
  var placeT = null;
  function place() {
    if (!chip) return;
    if (chip.parentNode !== document.body) document.body.appendChild(chip);
    var r = document.getElementById('ds-reload'), x = r ? r.getBoundingClientRect() : null;   // 새로고침 버튼 바로 오른쪽(없으면 기본 위치)
    var l = x && x.width ? Math.round(x.right + 8) : 170;
    chip.style.left = l + 'px'; chip.style.setProperty('--ds-eng-l', l + 'px');
  }
  function drawChip() {
    if (chip && chip.parentNode) chip.parentNode.removeChild(chip); return;   /* 닫음(2026-11-19): 「이번 주 n/7일 · n일 연속」 알약은 보이지 않게(기록은 그대로) */
    if (!S) return;
    /* 목표를 아직 안 정했을 때의 「목표 정하기」는 안내 창이라 다른 안내와 겹치지 않게 한 번에 하나만(2026-11-13) */
    if (!S.goal && window.DS_NUDGE && !window.DS_NUDGE.take('goal')) { if (chip && chip.parentNode) chip.parentNode.removeChild(chip); return; }
    css();
    if (!chip) { chip = document.createElement('button'); chip.id = 'ds-eng'; chip.type = 'button'; chip.setAttribute('aria-label', NAME + ' 사용 목표'); chip.addEventListener('click', open); }
    place();
    if (!placeT) placeT = setInterval(place, 1500);
    var cl = crLine();
    chip.innerHTML = '<i></i>' + (cl ? '<span class="t"><span>' + esc(chipText()) + '</span><small>' + esc(cl) + '</small></span>' : esc(chipText()));
    chip.className = S.goal && S.week_n >= S.goal ? 'ok' : (S.goal && S.last_day && days(S.last_day) >= 7 ? 'warn' : '');
  }

  function open() {
    css(); close();
    sheet = document.createElement('div'); sheet.id = 'ds-engs'; sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true');
    var h = '<div class="c"><button class="x" type="button" aria-label="닫기">×</button><h3>' + NAME + ' 사용 목표</h3>';
    h += crSheet();
    var away = S.last_day ? days(S.last_day) : null;
    if (S.goal && away !== null && away >= 7) h += '<p>마지막 기록이 ' + away + '일 전입니다. 천천히 다시 시작해 보시겠습니까? 오늘은 한 줄만 남겨도 괜찮습니다.</p>';
    else if (S.goal && S.week_n >= S.goal) h += '<p>이번 주 목표를 채웠습니다.' + (S.weeks_met >= 2 ? ' ' + S.weeks_met + '주 연속입니다.' : '') + '</p>';
    else if (S.goal) h += '<p>이번 주 목표까지 ' + (S.goal - S.week_n) + '일 남았습니다.</p>';
    else h += '<p>일주일에 며칠 쓸지 정해 두면 꾸준히 이어가기 쉽습니다. 나중에 언제든 바꿀 수 있습니다.</p>';
    h += '<div class="g" id="eg">' + [1, 2, 3, 4, 5, 6, 7].map(function (n) { return '<button type="button" data-g="' + n + '" class="' + (S.goal === n ? 'on' : '') + '" aria-label="주 ' + n + '일">' + n + '일</button>'; }).join('') + '</div>';
    var DN = ['월', '화', '수', '목', '금', '토', '일'];
    h += '<div class="sec"><b>이번 주 기록한 날</b><div class="wk">' + DN.map(function (d, i) { return '<span class="' + (S.week[i] ? 'd' : '') + (i === S.today_idx ? ' t' : '') + '">' + d + '<em></em></span>'; }).join('') + '</div>'
      + '<div class="s">' + (S.streak ? S.streak + '일 연속 기록 중' : '연속 기록은 오늘부터 시작합니다') + (S.goal && S.weeks_met ? ' · 목표 달성 ' + S.weeks_met + '주 연속' : '') + '<br>자료를 저장하거나 수정한 날이 기록됩니다. 내용은 저장하지 않습니다.</div></div>';
    var ps = pushState();
    var firstWeek = !S.first_day || days(S.first_day) < 7;
    var items = [['서비스 둘러보기', ls(1, 'ds.tour.' + (SVC === 'cv' ? 'cv' : SVC) + '.v1') ? 1 : 0], ['첫 기록 남기기', S.days_total >= 1], ['이번 주 목표 정하기', !!S.goal], ['사흘 기록해 보기', S.days_total >= 3], ['알림 켜기', ps === 'on']];
    var done = items.filter(function (x) { return x[1]; }).length;
    if (firstWeek && done < items.length) h += '<div class="sec"><b>첫 7일 시작 가이드 (' + done + '/' + items.length + ')</b><ul>' + items.map(function (x) { return '<li class="' + (x[1] ? 'd' : '') + '">' + x[0] + '</li>'; }).join('') + '</ul></div>';
    h += '<div class="sec"><b>브라우저 알림</b>';
    if (ps === 'on') h += '<p>이 기기에서 알림을 받을 수 있습니다. 받을 알림 종류는 내 계정 > 알림 설정에서 고릅니다.</p><a class="btn" style="display:inline-flex;align-items:center;text-decoration:none" href="/account.html">알림 설정 열기</a>';
    else if (ps === 'off') h += '<p>목표를 알려 드릴 때 이 기기로 알림이 오게 할 수 있습니다. 켜도 알림 설정에서 종류별로 끌 수 있습니다.</p><button class="btn pri" type="button" id="egp">알림 켜기</button>';
    else if (ps === 'denied') h += '<p>이 브라우저에서 알림이 꺼져 있습니다. 주소창 옆 자물쇠 > 사이트 설정에서 알림을 허용으로 바꾼 뒤 다시 열어 주시길 바랍니다.</p>';
    else if (ps === 'ios-add') h += '<p>아이폰·아이패드는 Safari 공유 버튼 > 「홈 화면에 추가」로 앱처럼 추가한 뒤, 그 아이콘으로 열어야 알림을 켤 수 있어요(iOS 16.4 이상).</p>';
    else h += '<p>이 브라우저는 알림을 지원하지 않습니다. 서비스 안 알림은 그대로 받습니다.</p>';
    h += '<div class="s" id="egs"></div></div></div>';
    sheet.innerHTML = h; document.body.appendChild(sheet);
    sheet.addEventListener('click', function (e) { if (e.target === sheet) close(); });
    sheet.querySelector('.x').addEventListener('click', close);
    sheet.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    sheet.querySelectorAll('[data-g]').forEach(function (b) { b.addEventListener('click', function () { setGoal(+b.getAttribute('data-g')); }); });
    var pb = document.getElementById('egp'); if (pb) pb.addEventListener('click', enablePush);
    var f = sheet.querySelector('.x'); if (f) f.focus();
  }
  function close() { if (sheet) { sheet.remove(); sheet = null; } }
  function msg(t, bad) { var e = document.getElementById('egs'); if (e) { e.textContent = t; e.style.color = bad ? '#E5484D' : '#8E8D8A'; } }

  async function load() {
    var r = await sb.rpc('ds_engage_state', { p_service: SVC }); if (r.error || !r.data) return false; S = r.data;
    try { ls(0, 'ds.eng.wk.' + SVC, JSON.stringify({ n: S.week_n || 0, st: S.streak || 0, t: Date.now() })); } catch (e) {}   /* 홈 「이어서 하기」에 이번 주 기록을 보여 주려고 이 기기에만 남김(숫자만) */
    CR = null; RS = null;   /* 2026-11-19 대표 지시: 크레딧 · 기록 보상을 걷어냄 — 서버에 묻지 않습니다(쌓인 기록은 그대로 보관) */
    if (0) try { var rs = null; } catch (e) {}   // sql/1151 전이면 기록 보상 안내만 안 보입니다   // sql/1084 를 아직 안 돌렸으면 크레딧 안내만 안 보입니다
    if (CR && CR.just_earned) setTimeout(function () { if (S) { drawChip(); open(); } }, 400);
    return true;
  }
  function won(n) { return Number(n || 0).toLocaleString('ko-KR'); }
  function mm(m) { return m >= 60 && m % 60 === 0 ? (m / 60) + '시간' : m + '분'; }
  function crLine() {   // 칩 두 번째 줄: 아직 못 받았을 때만
    if (!CR || !CR.enabled || CR.earned || !(CR.reward > 0)) return '';
    return '+' + won(CR.reward) + ' 크레딧' + (S && S.goal ? ' · ' + Math.min(CR.streak || 0, CR.days) + '/' + CR.days + '일' : '');
  }
  function crSheet() {
    if (!CR || (!CR.enabled && !(CR.balance > 0))) return '';
    var exp = CR.expire_days ? '적립한 날부터 ' + CR.expire_days + '일 안에 써야 합니다' : '유효기간은 지금은 없어요(바뀌면 미리 알려 드립니다)';
    var note = '<div class="s">크레딧은 유료 서비스가 시작될 때 쓸 수 있도록 준비 중이에요(보장하지는 않습니다). 현금이 아니고 환불·양도는 안 됩니다. ' + exp + '. 운영 정책에 따라 바뀔 수 있습니다.</div>';
    var h = '<div class="sec cr"><b>크레딧</b>';
    if (CR.balance > 0 || CR.earned) {
      h += '<div class="crb">' + won(CR.balance) + '<small> 크레딧</small></div>';
      if (CR.next_expire) h += '<div class="s">가장 빠른 만료 ' + String(CR.next_expire).slice(0, 10) + '</div>';
      if (CR.recent && CR.recent.length) h += '<ul>' + CR.recent.slice(0, 4).map(function (x) { return '<li class="d">' + (x.amount > 0 ? '+' : '') + won(x.amount) + ' · ' + esc(x.note || '') + '</li>'; }).join('') + '</ul>';
    } else {
      var n = Math.min(CR.streak || 0, CR.days), i, dots = '';
      for (i = 0; i < CR.days; i++) dots += '<span class="' + (i < n ? 'd' : '') + '"></span>';
      h += '<p style="margin:0 0 8px"><b style="display:inline;color:#F4F3EF">' + CR.days + '일 연속 ' + (CR.basis === 'visit' ? '접속' : '기록') + (CR.min_minutes > 0 ? ' + 접속 ' + mm(CR.min_minutes) + ' 이상' : '') + '하면 +' + won(CR.reward) + ' 크레딧</b>을 드립니다. (1인 1회)</p><div class="crd">' + dots + '</div><div class="s">지금 ' + n + '일 연속' + (CR.min_minutes > 0 ? ' · 접속 ' + Math.min(CR.minutes || 0, CR.min_minutes) + '분 / ' + CR.min_minutes + '분' : '') + ' · 서비스 구분 없이 ' + (CR.basis === 'visit' ? '하루 한 번이라도 열어 보면' : '하루 한 번이라도 기록하면') + ' 이어집니다.</div>';
    }
    if (RS && RS.on && RS.svc && RS.svc[SVC]) {   /* 기록 보상(sql/1151) */
      var st = (RS.rules && RS.rules.step) || 10, tt = RS.svc[SVC].total || 0, cur = tt % st, k, bar = '';
      for (k = 0; k < st && k < 20; k++) bar += '<span class="' + (k < cur ? 'd' : '') + '"></span>';
      h += '<div class="s" style="color:inherit;margin-top:12px"><b style="display:inline">기록 보상</b> — 이 서비스 기록 ' + st + '개마다 +' + won((RS.rules && RS.rules.reward) || 10) + ' 크레딧 · 지금 ' + cur + '/' + st + '</div><div class="crd" style="margin-top:6px">' + bar + '</div><div class="s">하루에 서비스 ' + ((RS.rules && RS.rules.combo_n) || 3) + '곳에 기록하면 +' + won((RS.rules && RS.rules.combo) || 5) + ', 기록 ' + st + '개를 넘긴 서비스가 3곳·6곳이 되면 보너스가 있습니다. 홈의 크레딧을 누르면 전체를 볼 수 있습니다.</div>';
    }
    return h + note + '</div>';
  }
  async function setGoal(n) {
    var r = await sb.rpc('ds_engage_set', { p_service: SVC, p_goal: n });
    if (r.error) { msg('목표를 저장하지 못했습니다. 잠시 뒤 다시 해 주시길 바랍니다.', true); return; }
    await load(); drawChip(); open();
  }
  async function enablePush() {
    try {
      msg('알림을 켜는 중입니다…');
      var perm = await Notification.requestPermission();
      if (perm !== 'granted') { open(); return; }
      await navigator.serviceWorker.register('/sw.js');
      var reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription();
      if (sub && sub.options && sub.options.applicationServerKey) {
        var cur = new Uint8Array(sub.options.applicationServerKey), want = b64u(VAPID);
        if (!(cur.length === want.length && cur.every(function (v, i) { return v === want[i]; }))) { try { await sb.from('datasmith_push_subs').delete().eq('endpoint', sub.endpoint); } catch (_) {} await sub.unsubscribe(); sub = null; }
      }
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(VAPID) });
      var j = sub.toJSON();
      var r = await sb.from('datasmith_push_subs').upsert({ user_id: uid, endpoint: sub.endpoint, p256dh: j.keys && j.keys.p256dh, auth_key: j.keys && j.keys.auth });
      if (r.error) { msg('알림 설정을 저장하지 못했습니다. 잠시 뒤 다시 해 주시길 바랍니다.', true); return; }
      // 목표 알림 종류는 푸시도 함께 켜 둬요(알림 설정에서 언제든 끌 수 있습니다)
      try { await sb.from('datasmith_notif_prefs').upsert([{ user_id: uid, service: 'os', category: '목표·리마인드', event_key: 'engage.goal', in_app_enabled: true, push_enabled: true, email_enabled: false }, { user_id: uid, service: 'os', category: '목표·리마인드', event_key: 'engage.comeback', in_app_enabled: true, push_enabled: true, email_enabled: false }], { onConflict: 'user_id,service,category,event_key' }); } catch (_) {}
      open(); msg('알림을 켰습니다.');
    } catch (e) { msg('알림을 켜지 못했습니다. 이 브라우저에서는 지원되지 않을 수 있습니다.', true); }
  }

  var marking = false;
  async function mark() {
    var today = kst(), key = 'ds.eng.d.' + SVC;
    if (marking || ls(1, key) === today) return;
    marking = true;
    var before = S ? (S.days_total || 0) : null;
    try { var r = await sb.rpc('ds_engage_mark', { p_service: SVC }); if (!r.error) { ls(0, key, today); if (await load()) { drawChip(); try { firstAsk(before); } catch (e2) {} } } } catch (e) {}
    marking = false;
  }
  /* 처음 7일 안내(대표 지시 2026-11-15 — 가입 당일만 쓰고 다시 오지 않는 문제, 1·2·3 실행)
     ② 서비스에 처음 들어온 새 회원(가입 7일 안, 이 서비스 기록 0): 아래쪽에 「이것 하나로 시작」 안내와 ＋ 단추 강조
     ③ 첫 기록 직후 한 번: 크레딧·공방 안내 + 「내 공방 열기」 + (꺼져 있으면) 알림 켜기
     새로 저장하는 정보 없음(이 기기의 「봤음」 표시만). 색은 공통 토큰만. */
  var CORE = { asset: ['오늘 쓴 돈 한 줄', '쓴 돈이나 들어온 돈 하나만 적으면 됩니다. 금액과 분류만 있으면 됩니다.', function () { location.href = '/ledger/'; }],
    pet: ['오늘의 돌봄 한 줄', '산책이나 밥 먹은 것 하나만 남기면 됩니다.', null], cv: ['경력 한 줄', '지금 하는 일이나 지난 경력 하나만 적으면 됩니다.', null],
    workout: ['오늘 한 운동 하나', '종목과 횟수만 적어도 됩니다.', null], envelope: ['최근 경조사 하나', '이름과 금액만 적으면 됩니다.', null], business: ['오늘 매출 한 줄', '날짜와 금액만 적으면 됩니다.', null] }[SVC];
  var NEWBIE = false;
  function coachCss() {
    if (document.getElementById('ds-coach-css')) return;
    var c = document.createElement('style'); c.id = 'ds-coach-css';
    c.textContent = '#ds-coach{position:fixed;left:50%;bottom:calc(70px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:950;width:min(440px,calc(100vw - 24px));box-sizing:border-box;padding:14px 16px;border-radius:18px;border:1.5px solid var(--u-acc,var(--gold));background:var(--u-surf,var(--surf));color:var(--u-ink,var(--ink));box-shadow:0 14px 34px -16px var(--u-hair2,var(--hair2));font-family:inherit}'
      + '#ds-coach b{display:block;font-size:15px;margin-bottom:3px}#ds-coach p{margin:0 0 10px;font-size:13px;line-height:1.5;color:var(--u-mid,var(--mid))}'
      + '#ds-coach .r{display:flex;gap:8px}#ds-coach button{min-height:44px;border-radius:12px;font:inherit;font-size:14px;font-weight:700;cursor:pointer;padding:0 14px;border:1px solid var(--u-hair2,var(--hair2));background:transparent;color:inherit}'
      + '#ds-coach .go{flex:1;background:var(--u-acc,var(--gold));color:var(--u-on,var(--goldink));border-color:var(--u-acc,var(--gold))}'
      + '#ds-fab.ds-pulse{animation:dsPulse 1.6s ease-in-out infinite}@keyframes dsPulse{0%,100%{box-shadow:0 0 0 0 var(--u-acc,var(--gold))}50%{box-shadow:0 0 0 10px transparent}}'
      + '#ds-first .c h3{font-size:18px}#ds-first .r{display:flex;flex-direction:column;gap:8px;margin-top:6px}'
      + '@media (prefers-reduced-motion:reduce){#ds-fab.ds-pulse{animation:none;outline:3px solid var(--u-acc,var(--gold))}}';
    document.head.appendChild(c);
  }
  function coachOff() { var b = document.getElementById('ds-coach'); if (b) b.remove(); var f = document.getElementById('ds-fab'); if (f) f.classList.remove('ds-pulse'); }
  function coach() {
    if (!NEWBIE || !CORE || !S || (S.days_total || 0) > 0 || ls(1, 'ds.coach.' + SVC) || document.getElementById('ds-coach')) return;
    /* 첫 화면 만들기(반려동물 등록 등)가 열려 있으면 띄우지 않고 기다립니다(2026-11-20 대표 지적: 등록 화면 위를 덮음) */
    var onb = document.getElementById('onb'); if (onb && onb.getClientRects().length && getComputedStyle(onb).display !== 'none') { setTimeout(coach, 3000); return; }
    coachCss();
    var b = document.createElement('div'); b.id = 'ds-coach'; b.setAttribute('role', 'region'); b.setAttribute('aria-label', '처음 시작 안내'); b.setAttribute('data-ds-new', '2026-11-15');
    b.innerHTML = '<b>' + esc(CORE[0]) + '로 시작합니다</b><p>' + esc(CORE[1]) + ' 다른 기능은 익숙해진 뒤에 천천히 쓰셔도 됩니다.</p><div class="r"><button type="button" class="go">첫 기록 남기기</button><button type="button" class="no">나중에</button></div>';
    document.body.appendChild(b);
    var f = document.getElementById('ds-fab'); if (f) f.classList.add('ds-pulse');
    b.querySelector('.no').addEventListener('click', function () { ls(0, 'ds.coach.' + SVC, '1'); coachOff(); });
    b.querySelector('.go').addEventListener('click', function () {
      if (CORE[2]) return CORE[2]();
      var fb = document.getElementById('ds-fab'); if (fb) { b.style.display = 'none'; fb.click(); setTimeout(function () { if (document.getElementById('ds-coach')) b.style.display = ''; }, 15000); }
    });
  }
  /* ① 처음 7일 핵심만 — Business·Envelope 의 「관리」 메뉴 카드(.hub .hubc)도 앞의 3개만 보이고 나머지는 접습니다(다시 그려질 때마다 적용, 펼치면 이 화면에서는 유지) */
  var hubOpen = false;
  function foldHub() {
    if (!NEWBIE || hubOpen || (SVC !== 'business' && SVC !== 'envelope')) return;
    var hub = document.querySelector('.hub'); if (!hub || hub.querySelector('.ds-hubmore')) return;
    var cs = hub.querySelectorAll('.hubc'); if (cs.length <= 3) return;
    for (var i = 3; i < cs.length; i++) cs[i].hidden = true;
    var m = document.createElement('button'); m.type = 'button'; m.className = 'hubc ds-hubmore'; m.setAttribute('data-ds-new', '2026-11-15');
    m.innerHTML = '<b>다른 기능 더 보기 (' + (cs.length - 3) + ')</b><span>처음에는 위의 기능만으로 충분합니다</span><i aria-hidden="true">›</i>';
    m.addEventListener('click', function (e) { e.stopPropagation(); hubOpen = true; [].forEach.call(hub.querySelectorAll('.hubc[hidden]'), function (x) { x.hidden = false; }); m.remove(); });
    hub.appendChild(m);
  }
  function watchHub() { if (SVC !== 'business' && SVC !== 'envelope') return; foldHub(); try { new MutationObserver(function () { foldHub(); }).observe(document.body, { childList: true, subtree: true }); } catch (e) {} }
  function firstAsk(before) {
    if (before !== 0 || !S || (S.days_total || 0) < 1) return;
    coachOff(); ls(0, 'ds.coach.' + SVC, '1');
    if (ls(1, 'ds.eng.first.' + SVC)) return; ls(0, 'ds.eng.first.' + SVC, '1');
    setTimeout(function () {
      css(); coachCss(); close();
      var ps = pushState();
      sheet = document.createElement('div'); sheet.id = 'ds-engs'; sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true');
      sheet.innerHTML = '<div class="c" id="ds-first"><button class="x" type="button" aria-label="닫기">×</button><h3>첫 기록을 남기셨습니다</h3>'
        + '<p>기록이 쌓이면 대시보드와 분석 보고서에서 한눈에 볼 수 있습니다.</p>'
        + '<div class="r">'
        + (ps === 'off' ? '<button class="btn" type="button" id="egp">챙길 일 알림 켜기</button>' : '')
        + (/^(asset|pet|envelope|business)$/.test(SVC) ? '<a class="btn" style="display:flex;align-items:center;justify-content:center;text-decoration:none" href="/account.html#share">가족과 함께 쓰기</a>' : '')
        + (!standalone() && window.DS_A2HS_OPEN ? '<button class="btn" type="button" id="eg-a2hs">휴대폰 홈 화면에 앱처럼 추가</button>' : '')
        + '<button class="btn" type="button" data-x="1">계속 기록하기</button></div><p id="egs" style="margin-top:10px"></p></div>';
      document.body.appendChild(sheet);
      sheet.addEventListener('click', function (e) { if (e.target === sheet || (e.target.closest && e.target.closest('[data-x],.x'))) close(); });
      var pb = document.getElementById('egp'); if (pb) pb.addEventListener('click', enablePush);
      var ab = document.getElementById('eg-a2hs'); if (ab) ab.addEventListener('click', function () { close(); window.DS_A2HS_OPEN(); });
    }, 3600);
  }  /* 기록 보상(sql/1151): 저장할 때마다 서버가 세고, 보상 단계에 닿으면 크레딧 — 내용은 보내지 않고 서비스 이름만 */
  var recAt = 0, recDead = false;
  function recToast(html) {
    var t = document.getElementById('ds-rect');
    if (!t) { t = document.createElement('div'); t.id = 'ds-rect'; t.setAttribute('role', 'status'); document.body.appendChild(t);
      var c = document.createElement('style'); c.textContent = '#ds-rect{position:fixed;left:50%;bottom:calc(76px + env(safe-area-inset-bottom));transform:translate(-50%,12px);z-index:2147482000;max-width:calc(100vw - 32px);padding:11px 16px;border-radius:14px;border:1px solid var(--u-hair2,var(--hair2));background:var(--u-surf,var(--surf));color:var(--u-ink,var(--ink));font-size:13.5px;line-height:1.45;box-shadow:0 10px 30px -12px var(--u-hair2,var(--hair2));opacity:0;transition:opacity .25s,transform .35s cubic-bezier(.2,1.4,.4,1);pointer-events:none}#ds-rect.on{opacity:1;transform:translate(-50%,0)}#ds-rect b{color:var(--u-acc,var(--gold))}#ds-rect a{color:inherit;pointer-events:auto}@media (prefers-reduced-motion:reduce){#ds-rect{transition:none}}'; document.head.appendChild(c); }
    t.innerHTML = html; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(function () { t.classList.remove('on'); }, 3200);
  }
  function rec() {
    return;   /* 2026-11-19 대표 지시: 기록 보상(크레딧 · 칭호)을 걷어냄 — 더 세지 않습니다 */
    if (recDead || !sb || Date.now() - recAt < 20000) return; recAt = Date.now();
    Promise.resolve(sb.rpc('ds_rec_add', { p_service: SVC })).then(function (r) {
      if (!r || r.error) { if (r && r.error && /does not exist|not find|PGRST202|42883/i.test(String(r.error.message || r.error.code || ''))) recDead = true; return; }
      var d = r.data; if (!d || !d.counted) return;
      /* 기록 칭호(sql/1153): 셀 때마다 새로 얻은 칭호가 있는지 확인 */
      Promise.resolve(sb.rpc('ds_titles_sync')).then(function (t) { var nw = t && !t.error && t.data && t.data['new']; if (nw && nw.length) setTimeout(function () { recToast('<b>새 칭호</b> ' + nw.map(function (x) { return esc(x.n); }).join(', ') + '<br><small>홈 공방의 「기록 칭호」에서 대표 칭호로 고를 수 있습니다</small>'); }, d.earned && d.earned.length ? 3400 : 0); }, function () {});
      if (d.earned && d.earned.length) { recToast(d.earned.map(function (e) { return '<b>+' + won(e.amount) + ' 크레딧</b> ' + esc(e.why); }).join('<br>') + '<br><small>홈 공방 상점에서 쓸 수 있습니다</small>'); load().then(function (ok) { if (ok) drawChip(); }); return; }
      if (d.next && d.next <= 3) recToast('기록 +1 · 다음 보상까지 <b>' + d.next + '개</b>');
    }, function () {});
  }
  function onWrite() { rec(); if (sb && S) mark(); }
  window.addEventListener('ds:write', onWrite);

  /* 화면을 실제로 보고 있던 시간(체류 시간) — 화면이 보이고 최근 1분 안에 터치·클릭·스크롤·입력이 있을 때만 5초 단위로 재고, 서비스·날짜별 초 합계만 서버에 보내요(SQL 1068, 없으면 조용히 무시). 내용은 읽지 않습니다. */
  function dwell() {
    var acc = 0, last = Date.now(), dead = false;
    function act() { last = Date.now(); }
    ['pointerdown', 'keydown', 'scroll', 'touchstart', 'wheel'].forEach(function (ev) { window.addEventListener(ev, act, { passive: true, capture: true }); });
    function flush() {
      if (dead || acc < 5) return;
      var v = acc; acc = 0;
      try { Promise.resolve(sb.rpc('ds_dwell_add', { p_service: SVC, p_secs: v })).then(function (r) { if (r && r.error) dead = /does not exist|not find|PGRST202|42883/i.test(String(r.error.message || r.error.code || '')); }, function () {}); } catch (e) {}
    }
    setInterval(function () { if (!document.hidden && Date.now() - last < 60000) { acc += 5; if (acc >= 60) flush(); } }, 5000);
    document.addEventListener('visibilitychange', function () { if (document.hidden) flush(); });
    window.addEventListener('pagehide', flush);
  }

  async function boot() {
    var n = 0;
    while (n++ < 80) { sb = window.__dsGateSb; if (sb) { try { var s = await sb.auth.getSession(); if (s.data && s.data.session) { uid = s.data.session.user.id; break; } } catch (e) {} } await new Promise(function (r) { setTimeout(r, 500); }); }
    if (!uid) return;
    try { var cu = s.data.session.user, ca = Date.parse(cu && cu.created_at); NEWBIE = !!ca && Date.now() - ca < 7 * 864e5; ls(0, 'ds.newbie.until', NEWBIE ? String(ca + 7 * 864e5) : '0'); } catch (e) {}
    try { dwell(); } catch (e) {}
    try { if (!(await load())) return; } catch (e) { return; }
    drawChip();
    setTimeout(function () { try { coach(); } catch (e) {} }, 1500);
    try { if (NEWBIE) watchHub(); } catch (e) {}
    if (window.__dsWriteAt) mark();
  }
  window.DS_ENGAGE = { open: function () { if (S) open(); } , project: ['할 일 하나', '이번 계획에서 할 일 하나만 적으면 됩니다.', null] };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
