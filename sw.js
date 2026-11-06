/* DATASMITH service worker (v2.15.0) — 홈 화면 설치 가능성 확보용.
   어떤 요청도 가로채거나 캐시하지 않습니다(항상 네트워크) — 화면·데이터가 구버전에 머무는 일이 없습니다. */
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', function () {});
