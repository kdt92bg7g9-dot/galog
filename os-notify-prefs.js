/* 가록 알림 받기 설정 (v2.26.0) — 계정 페이지(account.html) 전용.
   · 기존 통합 알림(datasmith_notifications·상단바 벨)의 "받기 범위"를 계정별로 저장합니다.
   · 카탈로그: datasmith_notif_events / 설정: datasmith_notif_prefs (RLS 본인만)
   · 우선순위: 개별 이벤트 > 카테고리 > 서비스 전체 (상위 OFF면 하위 발송 차단, 값은 보존)
   · 채널: 서비스 내 알림(기본 ON) · 브라우저 푸시(명시적 허용 시) · 이메일(동의 시)
   · 변경 즉시 저장 — 저장 중/완료/실패 표시. OFF→ON 시 이전 세부 선택 그대로 복구. */
(function () {
  "use strict";
  var SB_URL = 'https://rnyfvhttbqkuaixotloc.supabase.co';
  var SB_KEY = 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-';
  var VAPID_PUBLIC = 'BK9fhbfED2DhYQlpg_WBb63ClvY-aOzhc37drsww_k8MEE0_z-toV9aBVqF0uwBDetSHQvKtRiDyk5AULdOUhZo';   /* 2026-11-24: 2026-11-12 에 바뀐 새 키로 맞춤(예전 키로 켜면 알림이 오지 않았음 — datasmith-webpush.js · notify-run 과 같은 값) */
  var APP = /GalogApp\//.test(navigator.userAgent || '');   /* 아이폰 · 안드로이드 앱: 브라우저 푸시 대신 「휴대폰 알림」 카드 */
  var SVC_NAME = { asset: '가계부', pet: '다이어리', cv: '이력서', workout: '스포츠', envelope: '경조사 (Envelope)', business: '매출·손익 (Business)', project: '계획서 (Project)', os: '공통' };
  /* 2026-11-17 대표 지시: 알림 종류가 늘어도 화면이 길어지지 않게 — 서비스마다 상자 하나, 누르면 펼침. 순서는 A·P·C·W·E·B → 계획서 → 공통 */
  var SVC_ORDER = ['asset', 'pet', 'cv', 'workout', 'envelope', 'business', 'project', 'os'];
  var SVC_DOT = { asset: '#A8432F', pet: '#A8432F', cv: '#8E857B', workout: '#8E857B', envelope: '#8C4A5E', business: '#8A6416', project: '#3F4F86', os: '#685F56' };
  var openS = {};
  var CH_NAME = { in_app_enabled: '앱 내', push_enabled: '푸시', email_enabled: '이메일' };
  var secOpen = false, openC = {}, sb = null, uid = null, catalog = [], prefs = {}, root = null, statusEl = null;

  function client() { try { return window.supabase.createClient(SB_URL, SB_KEY); } catch (e) { return null; } }
  function pkey(s, c, e) { return s + '|' + c + '|' + e; }
  function pref(s, c, e) { return prefs[pkey(s, c, e)] || { in_app_enabled: true, push_enabled: false, email_enabled: false }; }
  function setStatus(t, bad) { if (statusEl) { statusEl.textContent = t; statusEl.style.color = bad ? '#e5484d' : '#8E8D8A'; } }

  async function save(s, c, e) {
    var row = pref(s, c, e);
    setStatus('저장하는 중…');
    var q = sb.from('datasmith_notif_prefs').upsert({
      user_id: uid, service: s, category: c, event_key: e,
      in_app_enabled: row.in_app_enabled, push_enabled: row.push_enabled, email_enabled: row.email_enabled,
      updated_at: new Date().toISOString()
    });
    var r = await q;
    if (r.error) { setStatus('저장하지 못했습니다 — ' + r.message, true); return; }
    setStatus('저장했습니다');
    try { localStorage.setItem('datasmith.notif.prefs.mirror', JSON.stringify({ uid: uid, rows: prefs })); } catch (err) {}
    if (window.__notifData !== undefined) window.__notifData = snapshotSync();
  }
  async function saveMany(keys) {
    setStatus('저장하는 중…');
    var now = new Date().toISOString(), rows = keys.map(function (kk) { var p = kk.split('|'), r = pref(p[0], p[1], p[2]); return { user_id: uid, service: p[0], category: p[1], event_key: p[2], in_app_enabled: r.in_app_enabled, push_enabled: r.push_enabled, email_enabled: r.email_enabled, updated_at: now }; });
    var r = await sb.from('datasmith_notif_prefs').upsert(rows);
    if (r.error) { setStatus('저장하지 못했습니다 — ' + r.error.message, true); return; }
    setStatus(keys.length > 1 ? '아래 항목까지 함께 저장했습니다' : '저장했습니다');
    try { localStorage.setItem('datasmith.notif.prefs.mirror', JSON.stringify({ uid: uid, rows: prefs })); } catch (err) {}
    if (window.__notifData !== undefined) window.__notifData = snapshotSync();
  }
  function snapshotSync() { var o = {}, k; for (k in prefs) o[k] = prefs[k]; return o; }
  function snapshot() { return Promise.resolve(snapshotSync()); }
  async function restore(rows) {
    if (!rows) return;
    for (var k in rows) {
      var p = k.split('|'); prefs[k] = rows[k];
      await save(p[0], p[1], p[2]);
    }
    render();
  }
  window.__notifSnapshot = snapshot; window.__notifRestore = restore;

  async function boot() {
    root = document.getElementById('notif-prefs-root'); if (!root) return;
    sb = client(); if (!sb) { root.innerHTML = '<p style="color:#8E8D8A">알림 설정을 불러오지 못했습니다.</p>'; return; }
    var s = await sb.auth.getSession();
    uid = s && s.data && s.data.session ? s.data.session.user.id : null;
    if (!uid) { root.innerHTML = '<p style="color:#8E8D8A">알림 받기 설정은 로그인하면 쓸 수 있습니다.</p>'; return; }
    var cat = await sb.from('datasmith_notif_events').select('service,category,event_key,label').order('service').order('category').order('event_key');
    catalog = cat.data || [];
    var pr = await sb.from('datasmith_notif_prefs').select('*').eq('user_id', uid);
    (pr.data || []).forEach(function (r) { prefs[pkey(r.service, r.category, r.event_key)] = r; });
    if (/notif/.test(location.hash)) secOpen = true;
    render();
    if (/notif/.test(location.hash)) setTimeout(function () { try { root.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (e) {} }, 300);
  }

  function svcOn(s) { return pref(s, '*', '*').in_app_enabled !== false; }
  function catOn(s, c) { return pref(s, c, '*').in_app_enabled !== false; }

  function injectCss() {
    if (document.getElementById('np-css')) return;
    var st = document.createElement('style'); st.id = 'np-css';
    st.textContent = '#notif-prefs-root .np-sum{list-style:none;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:16px 18px;cursor:pointer}'
      + '#notif-prefs-root .np-sum::-webkit-details-marker{display:none}'
      + '#notif-prefs-root .np-sum b{display:block;font-size:15px;letter-spacing:-.01em}'
      + '#notif-prefs-root .np-sum small{display:block;margin-top:3px;font-size:11.5px;color:#8E8D8A;line-height:1.5}'
      + '#notif-prefs-root .np-sum i{font-style:normal;font-size:22px;color:#8E8D8A;transition:transform .2s}'
      + '#notif-prefs-root #np-sec[open]>.np-sum i{transform:rotate(90deg)}'
      + '#notif-prefs-root .np-body{padding:0 14px 16px}'
      + '#notif-prefs-root .np-push{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 14px;margin-bottom:10px;border:1px solid rgba(244,243,239,.12);border-radius:12px;background:rgba(244,243,239,.03)}'
      + '#notif-prefs-root .np-push b{font-size:13px}#notif-prefs-root .np-push small{display:block;margin-top:2px;font-size:11px;color:#8E8D8A;line-height:1.5}'
      + '#notif-prefs-root #np-push{flex:0 0 auto;white-space:nowrap;font:inherit;font-size:12px;padding:9px 14px;border-radius:8px;border:1px solid rgba(127,127,127,.5);background:transparent;color:inherit;cursor:pointer}'
      + '#notif-prefs-root .np-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;align-items:start}@media(min-width:680px){#notif-prefs-root .np-grid{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}}'
      + '#notif-prefs-root .np-svc{min-width:0;border:1px solid rgba(127,127,127,.3);border-radius:14px;background:rgba(244,243,239,.02)}#notif-prefs-root .np-svc[open]{border-color:rgba(195,180,242,.5)}'
      + '#notif-prefs-root .np-cs{gap:10px;padding:12px 12px 12px 14px;min-height:60px!important;cursor:pointer}'
      + '#notif-prefs-root .np-dot{flex:none;width:10px;height:10px;border-radius:50%}'
      + '#notif-prefs-root .np-cn{flex:1;min-width:0}#notif-prefs-root .np-cn b{display:block;font-size:14px;letter-spacing:-.01em;word-break:keep-all}#notif-prefs-root .np-cn small{display:block;margin-top:2px;font-size:12px;color:inherit;opacity:.68}'
      + '#notif-prefs-root .np-all{flex:none;display:inline-grid;place-items:center;width:44px;height:44px;min-height:44px;cursor:pointer}'
      + '#notif-prefs-root .np-ch{flex:none;font-style:normal;font-size:20px;color:#8E8D8A;transition:transform .2s}#notif-prefs-root .np-svc[open]>.np-cs .np-ch{transform:rotate(90deg)}'
      + '#notif-prefs-root .np-in{padding:0 14px 12px;border-top:1px solid rgba(127,127,127,.2)}'
      /* 켬·끔 색을 확실히 다르게(2026-11-15 대표 지시): 끔 = 빈 칸(회색 테두리) · 켬 = 보라 칸 + 검은 체크 · 쓸 수 없음 = 흐리게 */
      + '#notif-prefs-root input[type=checkbox]{-webkit-appearance:none;appearance:none;width:22px!important;height:22px!important;min-height:0!important;padding:0!important;margin:0!important;flex:0 0 auto;border-radius:6px;border:2px solid #6A6970;background:transparent;cursor:pointer;display:inline-grid;place-content:center;transition:background .15s,border-color .15s}'
      + '#notif-prefs-root input[type=checkbox]:checked{background:#A8432F;border-color:#A8432F}'
      + '#notif-prefs-root input[type=checkbox]:checked::after{content:"";width:6px;height:11px;border:solid #FFFDF8;border-width:0 2.5px 2.5px 0;transform:translateY(-1px) rotate(45deg)}'
      + '#notif-prefs-root input[type=checkbox]:disabled{opacity:.35;cursor:not-allowed}'
      + '#notif-prefs-root input[type=checkbox]:focus-visible{outline:2px solid #A8432F;outline-offset:2px}'
      + '#notif-prefs-root label{white-space:nowrap;word-break:keep-all;min-height:32px}'
      + '#notif-prefs-root details>summary{list-style:none;display:flex;align-items:center;min-height:36px}'
      + '#notif-prefs-root details>summary::-webkit-details-marker{display:none}'
      + '#notif-prefs-root .np-evt{display:flex;flex-wrap:wrap;align-items:center;gap:4px 14px;padding:8px 0;border-top:1px dashed rgba(127,127,127,.25)}'
      + '#notif-prefs-root .np-evt>span.np-lbl{flex:1 1 100%;min-width:0;word-break:keep-all;line-height:1.4}'
      + '#notif-prefs-root .np-evt>label{flex:0 0 auto;gap:6px!important;font-size:12px!important}'
      + '@media(min-width:640px){#notif-prefs-root .np-evt>span.np-lbl{flex:1 1 0}}'
      + '@media(max-width:480px){#notif-prefs-root section{padding:16px 14px!important}#notif-prefs-root details{margin-left:4px!important}#notif-prefs-root details>div{margin-left:4px!important}}';
    document.head.appendChild(st);
  }
  function b64u(b) {
    var p = '='.repeat((4 - b.length % 4) % 4), r = atob((b + p).replace(/-/g, '+').replace(/_/g, '/')), o = new Uint8Array(r.length);
    for (var i = 0; i < r.length; i++) o[i] = r.charCodeAt(i);
    return o;
  }
  function render() {
    var svcs = [], seen = {};
    catalog.forEach(function (e) { if (!seen[e.service]) { seen[e.service] = 1; svcs.push(e.service); } });
    svcs = svcs.filter(function (k) { return k !== 'envelope' && k !== 'business' && k !== 'project' && k !== 'cv' && k !== 'workout'; });   /* 이력서 · 스포츠도 뺌(2026-11-19 종료 예정) */   /* 2026-11-19 대표 지시(화면 캡처에 X 표시) — 메뉴에서 뺀 서비스의 알림 묶음은 보이지 않게(저장된 설정은 그대로) */
    svcs.sort(function (a, b) { var x = SVC_ORDER.indexOf(a), y = SVC_ORDER.indexOf(b); return (x < 0 ? 99 : x) - (y < 0 ? 99 : y); });
    injectCss();
    var h = '<section style="border:1px solid rgba(244,243,239,.16);border-radius:14px;background:#121214;color:#F4F3EF;padding:0;margin:18px 0;font-family:\'Pretendard Variable\',Pretendard,system-ui,sans-serif">'
      + '<details id="np-sec"' + (secOpen ? ' open' : '') + '><summary class="np-sum"><span><b>알림 받기 설정</b><small>받고 싶은 알림만 고릅니다 · 바꾸면 바로 저장됩니다 <span id="np-status" style="margin-left:4px"></span></small></span><i aria-hidden="true">›</i></summary>'
      + '<div class="np-body">'
      + (APP ? '<div class="np-push"><div><b>휴대폰 알림</b><small>위 「휴대폰 알림」 카드에서 켠 뒤, 아래에서 알림별로 「푸시」를 고릅니다.</small></div>'
        + '<button id="np-goapp" type="button">켜는 곳</button></div><div class="np-grid">'
      : '<div class="np-push"><div><b>브라우저 푸시</b><small>푸시·이메일은 아래에서 알림별로 켠 경우에만 보냅니다.</small></div>'
      + '<button id="np-push" type="button">푸시 켜기</button></div><div class="np-grid">');
    svcs.forEach(function (s) {
      var on = svcOn(s);
      var cats = [], seenC = {};
      catalog.forEach(function (e) { if (e.service === s && !seenC[e.category]) { seenC[e.category] = 1; cats.push(e.category); } });
      var nOn = on ? cats.filter(function (c) { return catOn(s, c); }).length : 0;
      h += '<details class="np-svc" data-os="' + s + '"' + (openS[s] ? ' open' : '') + '><summary class="np-cs">'
        + '<i class="np-dot" style="background:' + (SVC_DOT[s] || '#8E8D8A') + '" aria-hidden="true"></i>'
        + '<span class="np-cn"><b>' + (SVC_NAME[s] || s) + '</b><small>' + (nOn ? '켜짐 ' + nOn + '/' + cats.length : '모두 끔') + '</small></span>'
        + '<label class="np-all" onclick="event.stopPropagation()"><input type="checkbox" data-svc="' + s + '" data-all="1" aria-label="' + (SVC_NAME[s] || s) + ' 전체 알림"' + (on ? ' checked' : '') + '></label>'
        + '<i class="np-ch" aria-hidden="true">›</i></summary><div class="np-in">';
      cats.forEach(function (c) {
        var con = on && catOn(s, c);
        h += '<details data-ok="' + s + '|' + c + '"' + (openC[s + '|' + c] ? ' open' : '') + ' style="margin:8px 0 0 0"><summary style="cursor:pointer;font-size:12.5px;font-weight:600;color:' + (on ? 'inherit' : '#8E8D8A') + '">'
          + '<label style="display:inline-flex;align-items:center;gap:6px" onclick="event.stopPropagation()">'
          + '<input type="checkbox" data-svc="' + s + '" data-cat="' + c + '"' + (on && catOn(s, c) ? ' checked' : '') + (on ? '' : ' disabled') + '> ' + c + '</label></summary>'
          + '<div style="margin:6px 0 0 18px">';
        catalog.forEach(function (e) {
          if (e.service !== s || e.category !== c) return;
          var p = pref(s, c, e.event_key);
          h += '<div class="np-evt" style="font-size:12px;color:' + (con ? 'inherit' : '#8E8D8A') + '">'
            + '<span class="np-lbl">' + e.label + '</span>'
            + ['in_app_enabled', 'push_enabled', 'email_enabled'].map(function (ch) {
                return '<label style="display:inline-flex;align-items:center;gap:3px;font-size:11px;color:#8E8D8A;cursor:' + (con ? 'pointer' : 'not-allowed') + '">'
                  + '<input type="checkbox" data-svc="' + s + '" data-cat="' + c + '" data-evt="' + e.event_key + '" data-ch="' + ch + '"' + (con && p[ch] ? ' checked' : '') + (con ? '' : ' disabled') + '> ' + CH_NAME[ch] + '</label>';
              }).join('')
            + '</div>';
        });
        h += '</div></details>';
      });
      h += '</div></details>';
    });
    h += '</div></div></details></section>';
    root.innerHTML = h;
    var sec = document.getElementById('np-sec'); if (sec) sec.addEventListener('toggle', function () { secOpen = sec.open; });
    root.querySelectorAll('details[data-os]').forEach(function (d) { d.addEventListener('toggle', function () { openS[d.getAttribute('data-os')] = d.open; }); });
    root.querySelectorAll('details[data-ok]').forEach(function (d) { d.addEventListener('toggle', function () { openC[d.getAttribute('data-ok')] = d.open; }); });
    statusEl = document.getElementById('np-status');
    root.querySelectorAll('input[type=checkbox]').forEach(function (el) {
      el.addEventListener('change', function () {
        var s = el.getAttribute('data-svc'), all = el.getAttribute('data-all'), c = el.getAttribute('data-cat'), e = el.getAttribute('data-evt'), ch = el.getAttribute('data-ch');
        var k = all ? pkey(s, '*', '*') : e ? pkey(s, c, e) : pkey(s, c, '*');
        if (!prefs[k]) prefs[k] = { in_app_enabled: true, push_enabled: false, email_enabled: false };
        prefs[k][all || ch ? (all ? 'in_app_enabled' : ch) : 'in_app_enabled'] = el.checked;
        /* 위 칸을 켜고 끄면 아래 칸도 모두 같이(2026-11-15 대표 지시): 서비스 전체 → 분류·알림 / 분류 → 그 안의 알림 (앱 내 알림 기준) */
        var keys = [k];
        if (!e) catalog.forEach(function (ev) {
          if (ev.service !== s || (!all && ev.category !== c)) return;
          [pkey(s, ev.category, '*'), pkey(s, ev.category, ev.event_key)].forEach(function (kk) {
            if (keys.indexOf(kk) >= 0) return; keys.push(kk);
            if (!prefs[kk]) prefs[kk] = { in_app_enabled: true, push_enabled: false, email_enabled: false };
            prefs[kk].in_app_enabled = el.checked;
          });
        });
        saveMany(keys).then(render);
      });
    });
    var ga = document.getElementById('np-goapp');
    if (ga) ga.addEventListener('click', function () { var c = document.getElementById('notify-card'); if (c) try { c.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (e) {} });
    window.DS_NOTIF_OPEN = function () { secOpen = true; var d = document.getElementById('np-sec'); if (d) d.open = true; try { root.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (e) {} };
    var pb = document.getElementById('np-push');
    if (pb) pb.addEventListener('click', async function () {
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) { alert('이 브라우저는 푸시를 지원하지 않습니다. 서비스 안 알림은 그대로 받을 수 있습니다.'); return; }
      var perm = await Notification.requestPermission();
      if (perm !== 'granted') { alert('푸시 권한이 거부됐습니다. 서비스 안 알림은 그대로 받을 수 있습니다.'); return; }
      try {
        setStatus('푸시를 켜는 중…');
        await navigator.serviceWorker.register('/sw.js');
        var reg = await navigator.serviceWorker.ready;
        var sub = await reg.pushManager.getSubscription();
        if (sub && sub.options && sub.options.applicationServerKey) {
          // 서버 키가 교체된 경우 이전 구독은 무효 → 해지 후 새 키로 재구독
          var cur = new Uint8Array(sub.options.applicationServerKey), want = b64u(VAPID_PUBLIC);
          var same = cur.length === want.length && cur.every(function (v, i) { return v === want[i]; });
          if (!same) { try { await sb.from('datasmith_push_subs').delete().eq('endpoint', sub.endpoint); } catch (_) {} await sub.unsubscribe(); sub = null; }
        }
        if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(VAPID_PUBLIC) });
        var j = sub.toJSON();
        var r = await sb.from('datasmith_push_subs').upsert({ user_id: uid, endpoint: sub.endpoint, p256dh: j.keys && j.keys.p256dh, auth_key: j.keys && j.keys.auth });
        if (r.error) { setStatus('푸시 설정을 저장하지 못했습니다 — ' + r.error.message, true); return; }
        setStatus('푸시를 켰습니다');
        alert('브라우저 푸시를 켰습니다. "푸시"로 골라 둔 알림이 이 브라우저로 옵니다.');
      } catch (e) { setStatus('푸시를 켜지 못했습니다 — ' + e.message, true); }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(boot, 600); });
  else setTimeout(boot, 600);
})();
