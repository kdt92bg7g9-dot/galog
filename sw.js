/* 가록 서비스 워커 — 웹푸시 수신 + 판 번호(?v=)가 붙은 화면 코드 · 모양 파일을 기기에 담아 두기(2026-11-23 「장부 화면 빨리 뜨게」) */
self.addEventListener('install', function (e) { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('push', function (e) {
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { title: '가록', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(String(d.title || '가록'), {
    body: String(d.body || ''),
    icon: '/icon-192.png',
    badge: '/icon-192.png',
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

/* 판 번호가 붙은 같은 사이트의 .js · .css 만 기기에 담아 두고 다음부터 바로 씀(판이 바뀌면 주소가 바뀌어 새로 받음). 화면(html) · 서버 요청 · 이용자 기록은 담지 않음 */
var DS_STATIC = 'ds-static-v1';
self.addEventListener('fetch', function (e) {
  var q = e.request; if (q.method !== 'GET') return;
  var u; try { u = new URL(q.url); } catch (er) { return; }
  if (u.origin !== self.location.origin || !/(^|&)v=/.test(u.search.slice(1)) || !/\.(js|css)$/.test(u.pathname)) return;
  e.respondWith(caches.open(DS_STATIC).then(function (c) {
    return c.match(q).then(function (hit) {
      if (hit) return hit;
      return fetch(q).then(function (res) {
        if (res && res.ok && res.type === 'basic') {
          var keep = res.clone();
          c.keys().then(function (ks) { ks.forEach(function (k) { try { var ku = new URL(k.url); if (ku.pathname === u.pathname && ku.search !== u.search) c.delete(k); } catch (er) {} }); });
          c.put(q, keep);
        }
        return res;
      });
    });
  }).catch(function () { return fetch(q); }));
});
