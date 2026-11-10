/* DATASMITH 트래픽 집계 — 화면이 열릴 때 「서비스 · 화면 주소(주소 뒤 값 제외) · 기기 종류 · 로그인 여부」만 숫자로 세요.
   · 계정·이메일·IP·쿠키·기기 식별값은 보내지도 저장하지도 않아요. 같은 탭에서 처음 열릴 때만 「방문」으로 한 번 더 세요(탭 안에서만 쓰는 표시).
   · 관리자 화면, 개발용 주소, 봇, 브라우저의 「추적 안 함」 설정은 세지 않아요. SQL 1061 실행 전에는 조용히 무시돼요.
   · 최고관리자는 ADMIN CONSOLE ▸ 「트래픽 분석」에서 확인해요. */
(function () {
  'use strict';
  if (window.DS_TRAFFIC) return; window.DS_TRAFFIC = 1;
  try {
    var h = location.hostname, p = location.pathname || '/';
    if (!/(^|\.)datasmith\.co\.kr$/i.test(h)) return; /* 운영 주소만 — 개발·시험 주소는 세지 않아요 */
    if (/^\/admin-/.test(p)) return;
    if (navigator.doNotTrack === '1' || window.doNotTrack === '1') return;
    var ua = navigator.userAgent || '';
    if (/bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit/i.test(ua)) return;
    var svc = 'platform', S = window.DS_SERVICES || [];
    if (p === '/' || p === '/index.html') svc = 'home';
    else if (p.indexOf('/community') === 0) svc = 'community';
    else for (var i = 0; i < S.length; i++) if (S[i].key !== 'home' && S[i].prefix && p.indexOf(S[i].prefix) === 0) svc = S[i].key === 'asset' ? 'asset' : S[i].key;
    var authed = false;
    try { for (var k = 0; k < localStorage.length; k++) { var n = localStorage.key(k) || ''; if (/^sb-.*-auth-token$/.test(n)) { authed = true; break; } } } catch (e) {}
    var isNew = true;
    try { isNew = !sessionStorage.getItem('ds-tr'); sessionStorage.setItem('ds-tr', '1'); } catch (e) {}
    var mobile = /Mobi|Android|iPhone|iPad|iPod/i.test(ua) || (window.matchMedia && matchMedia('(max-width: 760px)').matches);
    fetch('https://rnyfvhttbqkuaixotloc.supabase.co/rest/v1/rpc/ds_traffic_hit', {
      method: 'POST', keepalive: true,
      headers: { 'Content-Type': 'application/json', apikey: 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-', Authorization: 'Bearer sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-' },
      body: JSON.stringify({ p_service: svc, p_path: p.slice(0, 80), p_device: mobile ? 'mobile' : 'desktop', p_authed: authed, p_new: isNew })
    }).catch(function () {});
  } catch (e) {}
})();
