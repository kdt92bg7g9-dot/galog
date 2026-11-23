/* 가록 브라우저 알림 켜기 — 공통 모듈 (알림 센터 · 가입 후 첫 안내에서 사용)
   · 하는 일: 브라우저 알림 권한 요청 → 서비스 워커(/sw.js) 등록 → 푸시 구독을 datasmith_push_subs 에 저장.
   · 켜는 순간, 아직 고른 적 없는 서비스의 알림은 푸시도 함께 켜 둬요(기존에 직접 고른 설정은 건드리지 않습니다).
     알림 설정(OS 설정 → 알림)에서 종류별로 언제든 끌 수 있습니다.
   · 새 DB 변경 없음(기존 datasmith_push_subs · datasmith_notif_prefs 만 사용). 지원 안 되는 브라우저는 안내만 보여 주고 아무것도 하지 않습니다.
   · 모바일: Android Chrome 은 그대로 가능, iPhone(iOS 16.4+)은 홈 화면에 추가한 앱에서만 가능합니다. */
(function () {
  'use strict';
  if (window.DS_WEBPUSH) return;
  var VAPID = 'BK9fhbfED2DhYQlpg_WBb63ClvY-aOzhc37drsww_k8MEE0_z-toV9aBVqF0uwBDetSHQvKtRiDyk5AULdOUhZo';   /* 2026-11-12 새 키(알림 보내기를 데이터 서버로 옮기며 교체). 서버 함수 notify-run 의 VAPID_PUB 과 같은 값이어야 합니다. 예전 키로 켠 구독은 아래 비교 코드가 새 키로 바꿉니다 */
  var SVCS = ['os', 'asset', 'pet', 'cv', 'business', 'workout', 'envelope'];
  function b64u(b) { var p = '='.repeat((4 - b.length % 4) % 4), r = atob((b + p).replace(/-/g, '+').replace(/_/g, '/')), o = new Uint8Array(r.length), i; for (i = 0; i < r.length; i++) o[i] = r.charCodeAt(i); return o; }
  function isIOS() { return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
  function standalone() { return /GalogApp\//.test(navigator.userAgent || '') || (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true; }

  /* 'unsupported' | 'ios-add' | 'denied' | 'on' | 'off' | 'stale'(예전 키로 켜 둠 — 다시 켜야 함) */
  async function status() {
    if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) return isIOS() && !standalone() ? 'ios-add' : 'unsupported';
    if (Notification.permission === 'denied') return 'denied';
    if (Notification.permission !== 'granted') return 'off';
    try {
      var reg = await navigator.serviceWorker.getRegistration('/'); var sub = reg && await reg.pushManager.getSubscription();
      if (!sub) return 'off';
      /* 예전 알림 키로 켜 둔 구독은 더 이상 알림이 오지 않습니다(2026-11-12 키 교체) → 'stale': 한 번 다시 켜도록 안내 */
      try { var k = sub.options && sub.options.applicationServerKey; if (k) { var cur = new Uint8Array(k), want = b64u(VAPID); if (!(cur.length === want.length && cur.every(function (v, i) { return v === want[i]; }))) return 'stale'; } } catch (e2) {}
      return 'on';
    } catch (e) { return 'off'; }
  }

  async function optInAll(sb, uid) {
    try {
      var rows = SVCS.map(function (s) { return { user_id: uid, service: s, category: '*', event_key: '*', in_app_enabled: true, push_enabled: true, email_enabled: false }; });
      await sb.from('datasmith_notif_prefs').upsert(rows, { onConflict: 'user_id,service,category,event_key', ignoreDuplicates: true });
    } catch (e) { /* 설정 저장 실패는 알림 켜기 자체를 막지 않습니다 */ }
  }

  /* 반환: { ok:true } | { ok:false, why:'denied'|'unsupported'|'save'|'error' } — 반드시 이용자가 누른 버튼의 클릭 안에서 호출해야 합니다 */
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

  /* 상태별 안내 문구(알림 센터 줄 · 첫 안내 카드 공통) */
  function hint(st) {
    if (st === 'denied') return '브라우저에서 알림이 꺼져 있습니다. 주소창 왼쪽 자물쇠(사이트 설정)에서 알림을 「허용」으로 바꾸면 켤 수 있습니다.';
    if (st === 'ios-add') return 'iPhone·iPad는 공유 버튼 → 「홈 화면에 추가」로 앱처럼 설치한 뒤, 그 앱에서 켤 수 있습니다(iOS 16.4 이상). 홈 화면에 추가한 가록 앱이 여러 개여도 한곳에서만 켜면 모든 서비스의 알림을 받습니다.';
    if (st === 'stale') return '알림을 보내는 방식이 바뀌어, 이 기기에서 알림을 한 번 다시 켜야 합니다.';
    if (st === 'unsupported') return '이 브라우저는 알림을 지원하지 않습니다. 알림 센터의 알림은 그대로 받을 수 있습니다.';
    return '';
  }

  window.DS_WEBPUSH = { status: status, enable: enable, hint: hint };
})();
