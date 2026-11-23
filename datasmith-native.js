/* 앱 안에서만 쓰는 휴대폰 기능(2026-11-23 대표 「앱 심사 통과율 — 웹 껍데기로 보이지 않게」)
   아이폰 · 안드로이드 앱(UA GalogApp) 안에서만 datasmith-theme.js 가 불러온다. 웹 브라우저에서는 아무것도 하지 않는다.
   · 저장 · 기록 · 삭제 알림이 뜰 때 짧은 진동(Haptics) — 기기의 「진동」 설정을 따름
   · 가록 밖 주소(다른 사이트 · 메일 · 전화 말고 http 링크)는 앱 안에서 열지 않고 휴대폰 기본 브라우저(Safari 등)로 연다(Browser)
   · 공유 단추가 휴대폰 공유 창을 쓰도록 navigator.share 가 없을 때 채움(Share)
   · 단추를 길게 눌렀을 때 뜨는 글자 선택 · 미리보기 메뉴를 막아 앱처럼 동작
   서버로 보내는 것은 없다(처리방침 변경 없음). */
(function () {
  'use strict';
  if (window.DS_NATIVE || !/GalogApp\//.test(navigator.userAgent || '')) return;
  function P(n) { try { return (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins[n]) || null; } catch (e) { return null; } }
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
  async function resync() {
    var L = P('LocalNotifications'); if (!L) return false;
    var o = nGet(), list = [];
    try { var pend = await L.getPending(); var ids = ((pend && pend.notifications) || []).map(function (n) { return { id: n.id }; }).filter(function (n) { return n.id >= 7000 && n.id < 9000; }); if (ids.length) await L.cancel({ notifications: ids }); } catch (e) {}
    if (o.daily) { var hm = String(o.dailyAt || '21:00').split(':'); list.push({ id: 7001, title: '가록', body: '오늘의 지출과 돌봄 기록을 남겨 두시길 바랍니다', schedule: { on: { hour: +hm[0] || 21, minute: +hm[1] || 0 }, allowWhileIdle: true }, extra: { go: '/kr/ledger/?add=oneline' } }); }
    if (o.meds) medsAll().forEach(function (m, i) { var hm = m.t.split(':'); list.push({ id: 8000 + i, title: '투약 시각입니다', body: (m.pet ? m.pet + ' · ' : '') + m.name + ' · ' + m.t, schedule: { on: { hour: +hm[0], minute: +hm[1] }, allowWhileIdle: true }, extra: { go: '/kr/care/pet/' } }); });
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

  /* 4. 단추 길게 누르기 메뉴 막기(입력 칸 · 글은 그대로) */
  try { var s = document.createElement('style'); s.textContent = 'button,a,[role=button],.chip,.pill,.btn{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}'; (document.head || document.documentElement).appendChild(s); } catch (e) {}
})();
