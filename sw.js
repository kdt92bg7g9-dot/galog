/* DATASMITH service worker (v2.15.0) — 홈 화면 설치 가능성 확보용.
   어떤 요청도 가로채거나 캐시하지 않습니다(항상 네트워크) — 화면·데이터가 구버전에 머무는 일이 없습니다. */
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', function () {});

// v2.26.0: 브라우저 푸시 수신 + 클릭 시 관련 화면 이동
self.addEventListener('push', function (e) {
  var d = {}; try { d = e.data.json(); } catch (_) {}
  e.waitUntil(self.registration.showNotification(d.title || 'DATASMITH', { body: d.body || '', data: { url: d.url || '/' } }));
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var url = (e.notification.data && e.notification.data.url) || '/';
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (cs) {
    for (var i = 0; i < cs.length; i++) { if (cs[i].navigate) return cs[i].navigate(url).then(function (f) { return f && f.focus(); }); }
    return clients.openWindow(url);
  }));
});
