/* DATASMITH 웹푸시 서비스 워커 (v2.30.0) — 데스크톱·모바일 브라우저 푸시 수신 */
self.addEventListener('install', function (e) { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('push', function (e) {
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { title: 'DATASMITH', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(String(d.title || 'DATASMITH'), {
    body: String(d.body || ''),
    icon: '/datasmith-asset/icon-192.png',
    badge: '/datasmith-asset/icon-192.png',
    tag: String(d.tag || 'datasmith-notice'),
    renotify: true,
    data: { url: String(d.url || '/') }
  }));
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var url = (e.notification.data && e.notification.data.url) || '/';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) { if ('focus' in list[i]) return list[i].focus(); }
    return self.clients.openWindow(url);
  }));
});
