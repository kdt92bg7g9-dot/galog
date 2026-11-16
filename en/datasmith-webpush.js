/**/
(function () {
  'use strict';
  if (window.DS_WEBPUSH) return;
  var VAPID = 'BK9fhbfED2DhYQlpg_WBb63ClvY-aOzhc37drsww_k8MEE0_z-toV9aBVqF0uwBDetSHQvKtRiDyk5AULdOUhZo';   /**/
  var SVCS = ['os', 'asset', 'pet', 'cv', 'business', 'workout', 'envelope'];
  function b64u(b) { var p = '='.repeat((4 - b.length % 4) % 4), r = atob((b + p).replace(/-/g, '+').replace(/_/g, '/')), o = new Uint8Array(r.length), i; for (i = 0; i < r.length; i++) o[i] = r.charCodeAt(i); return o; }
  function isIOS() { return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
  function standalone() { return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true; }

  /**/
  async function status() {
    if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) return isIOS() && !standalone() ? 'ios-add' : 'unsupported';
    if (Notification.permission === 'denied') return 'denied';
    if (Notification.permission !== 'granted') return 'off';
    try {
      var reg = await navigator.serviceWorker.getRegistration('/'); var sub = reg && await reg.pushManager.getSubscription();
      if (!sub) return 'off';
      /**/
      try { var k = sub.options && sub.options.applicationServerKey; if (k) { var cur = new Uint8Array(k), want = b64u(VAPID); if (!(cur.length === want.length && cur.every(function (v, i) { return v === want[i]; }))) return 'stale'; } } catch (e2) {}
      return 'on';
    } catch (e) { return 'off'; }
  }

  async function optInAll(sb, uid) {
    try {
      var rows = SVCS.map(function (s) { return { user_id: uid, service: s, category: '*', event_key: '*', in_app_enabled: true, push_enabled: true, email_enabled: false }; });
      await sb.from('datasmith_notif_prefs').upsert(rows, { onConflict: 'user_id,service,category,event_key', ignoreDuplicates: true });
    } catch (e) { /**/ }
  }

  /**/
  async function enable(sb, uid) {
    try {
      var st = await status();
      if (st === 'unsupported' || st === 'ios-add') return { ok: false, why: 'unsupported' };
      var perm = await Notification.requestPermission();
      if (perm !== 'granted') return { ok: false, why: 'denied' };
      await navigator.serviceWorker.register('/sw.js');
      var reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription();
      if (sub && sub.options && sub.options.applicationServerKey) {
        var cur = new Uint8Array(sub.options.applicationServerKey), want = b64u(VAPID);
        if (!(cur.length === want.length && cur.every(function (v, i) { return v === want[i]; }))) { try { await sb.from('datasmith_push_subs').delete().eq('endpoint', sub.endpoint); } catch (_) {} await sub.unsubscribe(); sub = null; }
      }
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(VAPID) });
      var j = sub.toJSON();
      var r = await sb.from('datasmith_push_subs').upsert({ user_id: uid, endpoint: sub.endpoint, p256dh: j.keys && j.keys.p256dh, auth_key: j.keys && j.keys.auth });
      if (r.error) return { ok: false, why: 'save' };
      await optInAll(sb, uid);
      return { ok: true };
    } catch (e) { return { ok: false, why: 'error' }; }
  }

  /**/
  function hint(st) {
    if (st === 'denied') return '브라우저에서 알림이 꺼져 있습니다. 주소창 왼쪽 자물쇠(사이트 설정)에서 알림을 「허용」으로 바꾸면 켤 수 있습니다.';
    if (st === 'ios-add') return 'iPhone·iPad는 공유 버튼 → 「홈 화면에 추가」로 앱처럼 설치한 뒤, 그 앱에서 켤 수 있습니다(iOS 16.4 이상). 홈 화면에 추가한 DATASMITH 앱이 여러 개여도 한 곳에서만 켜면 모든 서비스의 알림을 받습니다.';
    if (st === 'stale') return '알림을 보내는 방식이 바뀌어, 이 기기에서 알림을 한 번 다시 켜야 합니다.';
    if (st === 'unsupported') return '이 브라우저는 알림을 지원하지 않습니다. 알림 센터의 알림은 그대로 받을 수 있습니다.';
    return '';
  }

  window.DS_WEBPUSH = { status: status, enable: enable, hint: hint };
})();
