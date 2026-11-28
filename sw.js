/* 가록 서비스 워커 — 웹푸시 수신 + 판 번호(?v=)가 붙은 화면 코드 · 모양 파일을 기기에 담아 두기(2026-11-23 「가계부 화면 빨리 뜨게」) */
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
var DS_STATIC = 'ds-static-v3';   /* 2026-11-27 「화면 빨리 켜지게」: 담아 둔 파일을 바로 쓰고, 뒤에서 새 파일을 받아 다음 번에 씀(판 번호를 깜빡 안 올려도 한 번 뒤엔 새것) */
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return /^ds-static-/.test(k) && k !== DS_STATIC; }).map(function (k) { return caches.delete(k); })); })); });
self.addEventListener('fetch', function (e) {
  var q = e.request; if (q.method !== 'GET') return;
  var u; try { u = new URL(q.url); } catch (er) { return; }
  if (u.origin !== self.location.origin || !/(^|&)v=/.test(u.search.slice(1)) || !/\.(js|css)$/.test(u.pathname)) return;
  e.respondWith(caches.open(DS_STATIC).then(function (c) {
    return c.match(q).then(function (hit) {
      var fresh = false; try { fresh = !!hit && Date.now() - Date.parse(hit.headers.get('date') || '') < 864e5; } catch (er) {}
      if (fresh) return hit;   /* 2026-11-28 대표 「로딩이 길다」: 담은 지 하루가 안 된 파일은 뒤에서 다시 받지 않음 — 열 때마다 50개 파일을 다시 받아 휴대폰에서 서버 요청과 겹쳐 느려지던 것 */
      var net = fetch(q).then(function (res) {
        if (res && res.ok && res.type === 'basic') {
          var keep = res.clone();
          c.keys().then(function (ks) { ks.forEach(function (k) { try { var ku = new URL(k.url); if (ku.pathname === u.pathname && ku.search !== u.search) c.delete(k); } catch (er) {} }); });
          c.put(q, keep);
        }
        return res;
      });
      if (hit) { net.catch(function () {}); return hit; }
      return net;
    });
  }).catch(function () { return fetch(q); }));
});
