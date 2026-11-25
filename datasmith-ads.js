/* 가록 앱 안 광고(Google AdMob) — 2026-11-26 대표 「배너 네 곳 + 앱 열 때 전면 한 번」
   처리방침 12월 16일판 제9조 「앱 안 광고」 · 약관 제12조와 짝입니다. 이 약속을 바꾸면 그 문서도 같은 판에서 고칩니다.
   · 앱(아이폰 · 안드로이드) 안에서만. 웹사이트에서는 아무것도 하지 않습니다.
   · START(2026-12-27, 공지 30일 뒤) 전에는 광고를 부르지도 않습니다.
   · 모든 광고는 맞춤형이 아님(npa=1 — 앱 열기 광고는 native/patch-admob.js 가 같은 값을 넣음). 아이폰 「추적 허용」은 묻지 않습니다.
   · 배너: 설정 탭 · 알림 센터 · 내 계정 창이 보일 때만 화면 맨 아래. 기록 입력 창 등 다른 창이 열려 있으면 숨깁니다.
     (대시보드 · 기록 · 통계에는 넣지 않음 — 공지 약속 + 실수로 누르게 하는 배치 금지)
   · 앱 열기 광고: 하루 한 번까지, 처음 본 날로부터 7일 동안은 없음, 위젯 · 알림으로 기록 창을 열며 들어올 때 · 입력 중 · 창이 열려 있을 때는 없음.
   · 시험: localStorage 'ds.ads.test' = '1' 이면 날짜 · 7일 규칙 없이 Google 시험용 광고로만 보입니다(진짜 광고를 직접 누르면 계정이 정지될 수 있음).
   · 이용자 기록 · 이메일 · 이름은 광고 쪽에 하나도 넘기지 않습니다(이 파일은 광고 단위 ID 와 위치만 넘김). */
(function () {
  'use strict';
  if (window.__dsAds) return; window.__dsAds = 1;
  var C = window.Capacitor;
  if (!C || !C.isNativePlatform || !C.isNativePlatform()) return;
  var AM = C.Plugins && C.Plugins.AdMob; if (!AM) return;
  var OS = C.getPlatform && C.getPlatform();
  var START = new Date('2026-12-27T00:00:00+09:00').getTime(), WEEK = 7 * 864e5;
  var IDS = {
    ios: { banner: 'ca-app-pub-5981177792420710/3113909497', open: 'ca-app-pub-5981177792420710/8038933113' },
    android: { banner: '', open: 'ca-app-pub-5981177792420710/9679317849' }   /* 안드로이드 배너 ID 는 아직 받지 않음 — 비어 있으면 배너만 건너뜀 */
  };
  var TEST = { ios: { banner: 'ca-app-pub-3940256099942544/2934735716', open: 'ca-app-pub-3940256099942544/5575463023' }, android: { banner: 'ca-app-pub-3940256099942544/6300978111', open: 'ca-app-pub-3940256099942544/9257395921' } };
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  var testing = ls('ds.ads.test') === '1';
  var first = +ls('ds.ads.first') || 0; if (!first) { first = Date.now(); ls('ds.ads.first', String(first)); }
  if (!testing && Date.now() < START) return;
  var ID = (testing ? TEST : IDS)[OS]; if (!ID) return;
  function today() { var d = new Date(Date.now() + 9 * 36e5); return d.toISOString().slice(0, 10); }   /* 한국 날짜 */

  var ready = null;
  function init() {
    if (ready) return ready;
    ready = Promise.resolve().then(function () {
      return AM.requestConsentInfo ? AM.requestConsentInfo().then(function (ci) {   /* 유럽 등 동의가 필요한 곳에서만 Google 동의 창이 뜸 */
        if (ci && ci.isConsentFormAvailable && ci.status === 'REQUIRED' && AM.showConsentForm) return AM.showConsentForm();
        return ci;
      }).catch(function () { return { canRequestAds: true }; }) : { canRequestAds: true };
    }).then(function (ci) {
      if (ci && ci.canRequestAds === false) throw new Error('consent');
      return AM.initialize({ maxAdContentRating: 'ParentalGuidance', tagForUnderAgeOfConsent: false });
    });
    return ready;
  }

  /* ---- 다른 창이 열려 있거나 입력 중인가 ---- */
  function vis(el) { if (!el) return false; var r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; }
  function busy(allow) {
    var a = document.activeElement;
    if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && !(allow && allow.contains(a))) return true;
    var ds = document.querySelectorAll('[role=dialog],dialog[open],.sheet.on,.modal.on,.overlay.on,#ds-help-tour');   /* 장부 · 육아 #sheetWrap(hidden 이면 안 보임) · 반려동물 .sheet.on/.modal.on */
    for (var i = 0; i < ds.length; i++) { if (allow && (ds[i] === allow || ds[i].contains(allow))) continue; if (vis(ds[i])) return true; }
    return false;
  }

  /* ---- 배너: 설정 탭 · 알림 센터 · 내 계정 창 ---- */
  function spot() {
    var acct = document.getElementById('ds-acsh'); if (acct && vis(acct)) return busy(acct) ? null : acct;
    var pop = document.getElementById('ds-cnpop'); if (pop && vis(pop)) return busy(pop) ? null : pop;
    var on = document.querySelector(':is(.ds-tabs,.tabs) > button.on, :is(.ds-tabs,.tabs) > button[aria-selected="true"]');
    if (on && vis(on) && /^(설정|Settings)$/.test((on.textContent || '').trim())) return busy() ? null : on;
    if (/\/updates(\.html|\/)?$/i.test(location.pathname)) return busy() ? null : document.body;
    return null;
  }
  var shown = false, loaded = false, bh = 0;
  function css() {
    if (document.getElementById('ds-ads-css')) return;
    var s = document.createElement('style'); s.id = 'ds-ads-css';
    s.textContent = 'html.ds-ad-on body{padding-bottom:calc(var(--ds-ad-h,60px) + env(safe-area-inset-bottom,0px))!important}'
      + 'html.ds-ad-on #ds-acsh .sh{padding-bottom:calc(var(--ds-ad-h,60px) + 22px + env(safe-area-inset-bottom,0px))!important}'
      + 'html.ds-ad-on #ds-cnpop{max-height:calc(100dvh - var(--ds-ad-h,60px) - 90px)!important;overflow:auto}';
    document.head.appendChild(s);
  }
  function setH(h) { bh = h || bh || 60; document.documentElement.style.setProperty('--ds-ad-h', bh + 'px'); }
  function show() {
    if (!ID.banner) return;
    init().then(function () {
      css();
      if (loaded) return AM.resumeBanner().then(function () { shown = true; document.documentElement.classList.add('ds-ad-on'); });
      return AM.showBanner({ adId: ID.banner, adSize: 'ADAPTIVE_BANNER', position: 'BOTTOM_CENTER', margin: 0, npa: true, isTesting: testing }).then(function () { loaded = true; shown = true; document.documentElement.classList.add('ds-ad-on'); setH(); });
    }).catch(function () {});
  }
  function hide() { shown = false; document.documentElement.classList.remove('ds-ad-on'); if (loaded) AM.hideBanner().catch(function () {}); }
  try { AM.addListener('bannerAdSizeChanged', function (r) { if (r && r.height) setH(r.height); }); } catch (e) {}
  var want = false;
  function tick() { var w = !!spot(); if (w !== want) { want = w; if (w) show(); else hide(); } }
  setInterval(tick, 600);
  document.addEventListener('click', function () { setTimeout(tick, 80); }, true);

  /* ---- 앱 열기 광고: 하루 한 번 ---- */
  var touched = false;
  ['pointerdown', 'keydown'].forEach(function (e) { document.addEventListener(e, function () { touched = true; }, true); });
  function openOK() {
    if (!ID.open) return false;
    if (!testing && Date.now() - first < WEEK) return false;
    if (!testing && ls('ds.ads.openDay') === today()) return false;
    if (/[?&](add|go|day|invite|link)=/.test(location.search)) return false;   /* 위젯 · 알림 · 초대로 바로 기록 창을 여는 길 */
    if (document.documentElement.classList.contains('ds-locked') || document.getElementById('ds-lock')) return false;
    return !busy();
  }
  function tryOpen(maxWait) {
    if (!openOK()) return;
    var t0 = Date.now();
    init().then(function () { return AM.loadAppOpen({ adId: ID.open }); }).then(function () {
      if (Date.now() - t0 > maxWait || touched || !openOK()) return;   /* 늦게 도착했거나 이미 쓰기 시작했으면 보이지 않음 */
      ls('ds.ads.openDay', today());
      if (shown) hide();
      return AM.showAppOpen();
    }).catch(function () {});
  }
  var cold = false; try { cold = !sessionStorage.getItem('ds.ads.s'); sessionStorage.setItem('ds.ads.s', '1'); } catch (e) {}
  if (cold) setTimeout(function () { tryOpen(3500); }, 300);
  var away = 0, App = C.Plugins.App;
  if (App && App.addListener) App.addListener('appStateChange', function (s) {
    if (!s.isActive) { away = Date.now(); return; }
    if (away && Date.now() - away > 4 * 36e5) { touched = false; tryOpen(3500); }   /* 4시간 넘게 떠났다 돌아왔을 때도 새로 연 것으로 봄 */
  });
  window.DS_ADS = { test: function (on) { ls('ds.ads.test', on ? '1' : '0'); location.reload(); } };
})();
