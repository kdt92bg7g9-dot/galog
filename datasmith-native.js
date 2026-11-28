/* 앱 안에서만 쓰는 휴대폰 기능(2026-11-23 대표 「앱 심사 통과율 — 웹 껍데기로 보이지 않게」)
   아이폰 · 안드로이드 앱(UA GalogApp) 안에서만 datasmith-theme.js 가 불러온다. 웹 브라우저에서는 아무것도 하지 않는다.
   · 저장 · 기록 · 삭제 알림이 뜰 때 짧은 진동(Haptics) — 기기의 「진동」 설정을 따름
   · 가록 밖 주소(다른 사이트 · 메일 · 전화 말고 http 링크)는 앱 안에서 열지 않고 휴대폰 기본 브라우저(Safari 등)로 연다(Browser)
   · 공유 단추가 휴대폰 공유 창을 쓰도록 navigator.share 가 없을 때 채움(Share)
   · 단추를 길게 눌렀을 때 뜨는 글자 선택 · 미리보기 메뉴를 막아 앱처럼 동작
   서버로 보내는 것은 6번(휴대폰 알림 토큰 — 이용자가 켰을 때만)뿐이다. */
(function () {
  'use strict';
  if (window.DS_NATIVE || !/GalogApp\//.test(navigator.userAgent || '')) return;
  var AND = !!(window.Capacitor && window.Capacitor.getPlatform && window.Capacitor.getPlatform() === 'android'), FCM_OK = false, fcmP = Promise.resolve();
  /* 안드로이드 서버 알림(FCM, 2026-11-27): Firebase 설정이 들어간 앱 판에서만(GalogWidget.fcmReady) — 없는 판에서 알림 등록을 부르면 앱이 멈춤. 확인 전 · 옛 판은 지금처럼 끔(기기 안 알림은 그대로) */
  try { if (AND && window.Capacitor.Plugins && window.Capacitor.Plugins.GalogWidget && window.Capacitor.Plugins.GalogWidget.fcmReady) fcmP = Promise.resolve(window.Capacitor.Plugins.GalogWidget.fcmReady()).then(function (r) { FCM_OK = !!(r && r.ok); if (FCM_OK) actL(); }, function () {}); } catch (e) {}
  function P(n) { try { if (n === 'PushNotifications' && AND && !FCM_OK) return null;   /* 안드로이드 앱(1.1, 2026-11-25)은 푸시 열쇠(FCM)가 아직 없어 끔 — 기기 안 알림은 그대로 */
    return (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins[n]) || null; } catch (e) { return null; } }
  var last = 0;
  function tap(kind) {
    var h = P('Haptics'); if (!h) return; var now = Date.now(); if (now - last < 400) return; last = now;
    try { if (kind === 'warn' && h.notification) h.notification({ type: 'WARNING' }); else if (kind === 'ok' && h.notification) h.notification({ type: 'SUCCESS' }); else if (h.impact) h.impact({ style: 'LIGHT' }); } catch (e) {}
  }
  window.DS_NATIVE = { tap: tap };

  /* 1. 알림 글(토스트)을 보고 진동: 「저장했습니다 · 기록했습니다 · 추가했습니다 · 삭제했습니다」는 성공, 「못했습니다」는 경고 */
  var OK = /(저장했습니다|기록했습니다|추가했습니다|등록했습니다|삭제했습니다|수정했습니다|만들었습니다|완료했습니다|복원했습니다)/, NG = /못했습니다|입력해 주시길|선택해 주시길/;
  function watch(el) {
    if (!el || el.__dsn) return; el.__dsn = 1;
    try { new MutationObserver(function () { var s = (el.textContent || '').trim(); if (!s) return; if (NG.test(s)) tap('warn'); else if (OK.test(s)) tap('ok'); }).observe(el, { childList: true, characterData: true, subtree: true }); } catch (e) {}
  }
  function scan() { ['toast', 'ds-toast'].forEach(function (id) { watch(document.getElementById(id)); }); [].forEach.call(document.querySelectorAll('.toast'), watch); }
  document.addEventListener('DOMContentLoaded', scan); setTimeout(scan, 1500); setTimeout(scan, 5000);

  /* 2. 가록 밖 링크는 휴대폰 기본 브라우저로 */
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null; if (!a || e.defaultPrevented) return;
    var href = a.getAttribute('href') || ''; if (!/^https?:\/\//i.test(href)) return;
    var u; try { u = new URL(href); } catch (x) { return; }
    if (/(^|\.)galog\.kr$/i.test(u.hostname)) return;
    var b = P('Browser'); if (!b) return;
    e.preventDefault(); try { b.open({ url: u.href }); } catch (x) { location.href = u.href; }
  }, true);

  /* 3. 공유 창 */
  if (!navigator.share && P('Share')) {
    try { navigator.share = function (d) { d = d || {}; return P('Share').share({ title: d.title || '', text: d.text || '', url: d.url || '', dialogTitle: '공유' }); }; } catch (e) {}
  }

  /* 5. 휴대폰 알림(새 앱 빌드부터 — LocalNotifications 가 있을 때만): 서버를 거치지 않고 이 휴대폰 안에서만 예약
     · 매일 기록 알림(이용자가 고른 시각) · 반려동물 투약 시각 알림(이용자가 등록한 약 · 시각만 — 매일 먹이는 약, 끝난 약 · 며칠 간격 약 제외)
     · 설정은 이 휴대폰에만(localStorage ds.notify.v1), 내 계정 「휴대폰 알림」 카드에서 켜고 끔 */
  var NK = 'ds.notify.v1';
  function nGet() { try { return JSON.parse(localStorage.getItem(NK) || '{}') || {}; } catch (e) { return {}; } }
  function nSet(o) { try { localStorage.setItem(NK, JSON.stringify(o)); } catch (e) {} }
  function medsAll() {
    var out = [], today = new Date(), dk = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i); if (!/^pet\.v1\./.test(k) || /\.(guest|preview|displaced)$/.test(k)) continue;
        var s = JSON.parse(localStorage.getItem(k) || 'null'); if (!s) continue;
        (s.pets || (s.pet ? [s.pet] : [])).forEach(function (p) {
          var b = p.id === s.activePetId ? s : ((s.store || {})[p.id] || {});
          (b.meds || []).forEach(function (m) {
            if (!m || m.off || m.gap > 1 || (m.end && m.end < dk) || (m.start && m.start > dk)) return;
            (m.times || []).forEach(function (tm) { if (/^\d\d:\d\d$/.test(tm)) out.push({ pet: p.name || '', name: m.name || '약', t: tm }); });
          });
        });
      }
    } catch (e) {}
    return out.slice(0, 40);
  }
  /* 부모님 복약 시각 · 병원 일정(2026-11-27 대표 「부모님 투약 시간 알림 잘 가게」): 부모님 화면이 이 기기에 남긴 작은 목록(ds.senior.remind.<계정>)만 읽음 */
  function seniorAll() {
    if (window.DS_SENIOR_OFF !== false) return { meds: [], clinic: [] };   /* 어르신 걷어냄(2026-11-28) — 복약 · 병원 알림도 멈춤 */
    var o = { meds: [], clinic: [] };
    try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (!/^ds\.senior\.remind\./.test(k)) continue; var r = JSON.parse(localStorage.getItem(k) || 'null'); if (!r) continue; o.meds = o.meds.concat(r.meds || []); o.clinic = o.clinic.concat(r.clinic || []); } } catch (e) {}
    return o;
  }
  async function resync() {
    var L = P('LocalNotifications'); if (!L) return false;
    var o = nGet(), list = [];
    try { var pend = await L.getPending(); var ids = ((pend && pend.notifications) || []).map(function (n) { return { id: n.id }; }).filter(function (n) { return n.id >= 7000 && n.id < 9000; }); if (ids.length) await L.cancel({ notifications: ids }); } catch (e) {}
    if (o.daily) { var hm = String(o.dailyAt || '21:00').split(':'); list.push({ id: 7001, title: '가록', body: '오늘의 지출과 돌봄 기록을 남겨 두시길 바랍니다', schedule: { on: { hour: +hm[0] || 21, minute: +hm[1] || 0 }, allowWhileIdle: true }, extra: { go: '/kr/ledger/?add=oneline' } }); }
    if (o.meds) medsAll().forEach(function (m, i) { var hm = m.t.split(':'); list.push({ id: 8000 + i, title: '투약 시각입니다', body: (m.pet ? m.pet + ' · ' : '') + m.name + ' · ' + m.t, schedule: { on: { hour: +hm[0], minute: +hm[1] }, allowWhileIdle: true }, extra: { go: '/kr/care/pet/' } }); });
    if (o.meds) { var SN = seniorAll(), now = Date.now();
      SN.meds.slice(0, 40).forEach(function (m, i) { var hm = m.t.split(':'); list.push({ id: 8100 + i, title: '복약 시각입니다', body: m.who + ' · ' + m.name + ' · ' + m.t, schedule: { on: { hour: +hm[0], minute: +hm[1] }, allowWhileIdle: true }, extra: { go: '/kr/care/senior/?p=' + encodeURIComponent(m.p || '') } }); });
      var ci = 0; SN.clinic.forEach(function (c) { var d = new Date(c.at), eve = new Date(d); eve.setDate(eve.getDate() - 1); eve.setHours(19, 0, 0, 0); var hr = new Date(c.at - 3600000), hm2 = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
        [[eve, '내일 ' + hm2 + ' 병원 일정'], [hr, '1시간 뒤 병원 일정']].forEach(function (x) { if (x[0].getTime() > now + 60000 && ci < 40) list.push({ id: 7100 + (ci++), title: x[1], body: c.who + ' · ' + c.t, schedule: { at: x[0], allowWhileIdle: true }, extra: { go: '/kr/care/senior/?p=' + encodeURIComponent(c.p || '') } }); }); }); }
    if (list.length) { try { await L.schedule({ notifications: list }); } catch (e) { return false; } }
    return true;
  }
  /* 알림을 누르면 그 화면으로 */
  try { var L0 = P('LocalNotifications'); if (L0 && L0.addListener) L0.addListener('localNotificationActionPerformed', function (ev) { var g = ev && ev.notification && ev.notification.extra && ev.notification.extra.go; if (g && /^\/kr\//.test(g)) location.href = g; }); } catch (e) {}
  /* 앱을 열 때마다 투약 알림을 지금 기록에 맞춰 다시 예약(약을 더하거나 끝내도 저절로 맞음) */
  setTimeout(function () { var o = nGet(); if (o.daily || o.meds) resync(); }, 4000);
  async function mountNotify(card) {
    var L = P('LocalNotifications'); if (!card || !L) return;   /* 예전 앱 빌드 · 웹에서는 카드를 숨긴 그대로 */
    var o = nGet(), d = card.querySelector('#nt-daily'), at = card.querySelector('#nt-at'), md = card.querySelector('#nt-meds'), msg = card.querySelector('#nt-msg');
    d.checked = !!o.daily; at.value = o.dailyAt || '21:00'; md.checked = !!o.meds; card.hidden = false;
    async function apply() {
      var n = nGet(); n.daily = d.checked; n.dailyAt = at.value || '21:00'; n.meds = md.checked;
      if (n.daily || n.meds) {
        try { var pr = await L.requestPermissions(); if (!pr || pr.display !== 'granted') { d.checked = md.checked = false; msg.textContent = '휴대폰 설정에서 가록 알림을 허용해 주시길 바랍니다.'; n.daily = n.meds = false; nSet(n); await resync(); return; } } catch (e) {}
      }
      nSet(n); var ok = await resync();
      msg.textContent = !ok ? '알림을 예약하지 못했습니다. 잠시 뒤 다시 해 주시길 바랍니다.' : (n.daily || n.meds) ? '저장했습니다. 이 휴대폰에서만 알려 드립니다.' : '알림을 껐습니다.';
    }
    d.onchange = apply; md.onchange = apply; at.onchange = function () { if (d.checked) apply(); };
  }
  window.DS_NATIVE.mountNotify = mountNotify; window.DS_NATIVE.resync = resync;

  /* 6. 서버 알림을 휴대폰으로(APNs — 2026-11-24 대표 「테스트 기준에서 알림받기 활성화」)
     · 알림 센터에 오는 알림(투약 · 일정 · 함께 쓰기 등)을 휴대폰 알림으로도 받는다. 이용자가 「휴대폰으로도 받기」를 켰을 때만.
     · 휴대폰이 준 알림 토큰만 datasmith_push_subs 에 'apns:토큰' 으로 저장(브라우저 알림과 같은 표 · 같은 「본인 구독만」 규칙). 끄면 지운다. 탈퇴하면 함께 지워짐.
     · 처리방침 12월 16일판(휴대폰 알림 토큰, 12월 23일부터) 전까지는 시험 계정(최고관리자 · 심사 계정 · sql/1247 시험 계정 표)에만 보인다 — PUSH_ALL 날짜부터 모두. */
  var PUSH_ALL = '2026-12-23', REVIEW_H = '639c86ea499f9fb0138bf247efaab18db2415bb6d2afa44fca605301afaaccc3';
  function sbc() { if (window.__dsSb) return window.__dsSb; if (window.sb && window.sb.auth) return window.sb; if (!window.__dsnSb && window.supabase && window.supabase.createClient) { try { window.__dsnSb = window.supabase.createClient('https://rnyfvhttbqkuaixotloc.supabase.co', 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-'); } catch (e) {} } return window.__dsnSb || null; }
  async function me() { var c = sbc(); if (!c) return null; try { var r = await c.auth.getUser(); return (r && r.data && r.data.user) || null; } catch (e) { return null; } }
  async function sha(t) { try { var b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); return [].map.call(new Uint8Array(b), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); } catch (e) { return ''; } }
  async function pushAllowed(u) {
    if (!u) return false;
    var kd = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); if (kd >= PUSH_ALL) return true;
    if ((await sha(String(u.email || '').toLowerCase())) === REVIEW_H) return true;
    if (window.DS_EARLY) { try { if (await DS_EARLY.check(sbc())) return true; } catch (e) {} }   /* 시험 계정 표(sql/1247) */
    try { var r = await sbc().rpc('datasmith_is_super_admin'); return !!(r && !r.error && r.data === true); } catch (e) { return false; }
  }
  function PFX() { return AND ? 'fcm:' : 'apns:'; }   /* 아이폰 'apns:' · 안드로이드 'fcm:' — 서버 notify-run 이 앞머리로 보낼 곳을 고름 */
  var tokWait = null;
  function getToken(PN) {
    return new Promise(function (res) {
      var done = false, hs = [];
      function fin(v) { if (done) return; done = true; hs.forEach(function (h) { try { h.remove(); } catch (e) {} }); res(v); }
      try { Promise.resolve(PN.addListener('registration', function (t) { fin(t && t.value); })).then(function (h) { hs.push(h); }); } catch (e) {}
      try { Promise.resolve(PN.addListener('registrationError', function () { fin(null); })).then(function (h) { hs.push(h); }); } catch (e) {}
      setTimeout(function () { try { PN.register(); } catch (e) { fin(null); } }, 50);
      setTimeout(function () { fin(null); }, 15000);
    });
  }
  async function pushSave(u, tok) {
    var c = sbc(); if (!c || !u || !tok) return false;
    var r = await c.from('datasmith_push_subs').upsert({ user_id: u.id, endpoint: PFX() + tok, p256dh: AND ? 'android' : 'ios', auth_key: null });
    if (r.error) return false;
    try { await c.from('datasmith_notif_prefs').upsert(['os', 'asset', 'pet', 'cv', 'business', 'workout', 'envelope'].map(function (sv) { return { user_id: u.id, service: sv, category: '*', event_key: '*', in_app_enabled: true, push_enabled: true, email_enabled: false }; }), { onConflict: 'user_id,service,category,event_key', ignoreDuplicates: true }); } catch (e) {}
    var o = nGet(); o.push = true; o.pushTok = tok; o.pushUid = u.id; nSet(o); return true;
  }
  async function pushOn() {
    var PN = P('PushNotifications'); if (!PN) return 'none';
    var u = await me(); if (!(await pushAllowed(u))) return 'none';
    try { var pr = await PN.requestPermissions(); if (!pr || pr.receive !== 'granted') return 'denied'; } catch (e) { return 'error'; }
    var tok = await getToken(PN); if (!tok) return 'notoken';
    return (await pushSave(u, tok)) ? 'ok' : 'error';
  }
  async function pushOff() {
    var o = nGet(), c = sbc();
    if (o.pushTok && c) { try { await c.from('datasmith_push_subs').delete().eq('endpoint', PFX() + o.pushTok); } catch (e) {} }
    o.push = false; delete o.pushTok; delete o.pushUid; nSet(o);
    try { var PN = P('PushNotifications'); if (PN && PN.unregister) await PN.unregister(); } catch (e) {}
  }
  /* 알림을 누르면 그 화면으로(가록 안 주소만) */
  function actL() { try { var PN0 = P('PushNotifications'); if (PN0 && PN0.addListener && !actL.on) { actL.on = 1; PN0.addListener('pushNotificationActionPerformed', function (ev) { var d = (ev && ev.notification && ev.notification.data) || {}, g = String(d.go || ''); if (/^\/[a-z]/i.test(g) && !/^\/\//.test(g)) location.href = g; }); } } catch (e) {} }
  actL();
  /* 켜 둔 휴대폰이면 앱을 열 때 토큰을 다시 받아 맞춤(토큰이 바뀌거나 다른 계정으로 로그인한 경우) */
  setTimeout(async function () {
    await fcmP; var o = nGet(), PN = P('PushNotifications'); if (!o.push || !PN) return;
    try { var ps = await PN.checkPermissions(); if (!ps || ps.receive !== 'granted') return; } catch (e) { return; }
    var u = await me(); if (!u) return;
    if (!(await pushAllowed(u))) return;
    var tok = await getToken(PN); if (!tok) return;
    if (tok !== o.pushTok || u.id !== o.pushUid) { var c = sbc(); if (o.pushTok && c && tok !== o.pushTok) { try { await c.from('datasmith_push_subs').delete().eq('endpoint', PFX() + o.pushTok); } catch (e) {} } await pushSave(u, tok); }
  }, 6000);
  async function mountPush(card) {
    await fcmP; var row = card && card.querySelector('#nt-push-row'), box = card && card.querySelector('#nt-push'), msg = card && card.querySelector('#nt-msg');
    if (!row || !box || !P('PushNotifications')) return;
    var u = await me(); if (!(await pushAllowed(u))) {
      /* 날짜 전(개편 전에 앱을 받은 분): 켜는 칸 대신 언제부터 되는지만 알립니다(2026-11-26 대표 지시) */
      if (u && !card.querySelector('#nt-push-soon')) { var n = document.createElement('p'); n.id = 'nt-push-soon'; n.style.cssText = 'margin:12px 0 0;font-size:13px;line-height:1.6;color:var(--mid,inherit)'; n.textContent = '2026년 12월 23일부터는 허용하시면 알림 센터 알림을 휴대폰 알림으로도 받을 수 있습니다(개인정보 처리방침 개정).'; row.parentNode.insertBefore(n, row.nextSibling); }
      return;
    }
    var more = card.querySelector('#nt-push-more');
    function sync() { if (more) more.hidden = !box.checked; }
    if (more) more.onclick = function () { try { if (window.DS_NOTIF_OPEN) window.DS_NOTIF_OPEN(); } catch (e) {} };
    box.checked = !!nGet().push; row.hidden = false; sync();
    box.onchange = async function () {
      box.disabled = true;
      if (box.checked) { msg.textContent = '휴대폰 알림을 켜는 중입니다.'; var r = await pushOn(); if (r !== 'ok') box.checked = false; msg.textContent = r === 'ok' ? '켰습니다. 알림 센터의 새 알림을 이 휴대폰으로도 보내 드립니다.' : r === 'denied' ? '휴대폰 설정에서 가록 알림을 허용해 주시길 바랍니다.' : r === 'notoken' ? '켜지 못했습니다. 앱을 최신 판으로 업데이트한 뒤 다시 해 주시길 바랍니다.' : '켜지 못했습니다. 잠시 뒤 다시 해 주시길 바랍니다.'; }
      else { await pushOff(); msg.textContent = '휴대폰으로 받기를 껐습니다.'; }
      box.disabled = false; sync();
    };
  }
  window.DS_NATIVE.mountPush = mountPush;

  /* 4. 단추 길게 누르기 메뉴 막기(입력 칸 · 글은 그대로) */
  try { var s = document.createElement('style'); s.textContent = 'button,a,[role=button],.chip,.pill,.btn{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}'; (document.head || document.documentElement).appendChild(s); } catch (e) {}
})();
