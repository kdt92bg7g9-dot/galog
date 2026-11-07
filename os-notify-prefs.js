/* DATASMITH 알림 받기 설정 (v2.26.0) — 계정 페이지(account.html) 전용.
   · 기존 통합 알림(livera_notifications·상단바 벨)의 "받기 범위"를 계정별로 저장합니다.
   · 카탈로그: livera_notif_events / 설정: livera_notif_prefs (RLS 본인만)
   · 우선순위: 개별 이벤트 > 카테고리 > 서비스 전체 (상위 OFF면 하위 발송 차단, 값은 보존)
   · 채널: 서비스 내 알림(기본 ON) · 브라우저 푸시(명시적 허용 시) · 이메일(동의 시)
   · 변경 즉시 저장 — 저장 중/완료/실패 표시. OFF→ON 시 이전 세부 선택 그대로 복구. */
(function () {
  "use strict";
  var SB_URL = 'https://rnyfvhttbqkuaixotloc.supabase.co';
  var SB_KEY = 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-';
  var VAPID_PUBLIC = 'BPGhdHPd7fLkTLb2EF52NT2rczqvwxlfjueGF0L796MV_B4yNwiBJSnGCoY0zTez69sxYtmQnD5jhlN_-kTXh9w';
  var SVC_NAME = { livfolio: 'DATASMITH Asset', moapet: 'DATASMITH Pet', resume: 'DATASMITH CV', os: 'DATASMITH 공통' };
  var CH_NAME = { in_app_enabled: '앱 내', push_enabled: '푸시', email_enabled: '이메일' };
  var sb = null, uid = null, catalog = [], prefs = {}, root = null, statusEl = null;

  function client() { try { return window.supabase.createClient(SB_URL, SB_KEY); } catch (e) { return null; } }
  function pkey(s, c, e) { return s + '|' + c + '|' + e; }
  function pref(s, c, e) { return prefs[pkey(s, c, e)] || { in_app_enabled: true, push_enabled: false, email_enabled: false }; }
  function setStatus(t, bad) { if (statusEl) { statusEl.textContent = t; statusEl.style.color = bad ? '#e5484d' : '#8E8D8A'; } }

  async function save(s, c, e) {
    var row = pref(s, c, e);
    setStatus('저장 중…');
    var q = sb.from('livera_notif_prefs').upsert({
      user_id: uid, service: s, category: c, event_key: e,
      in_app_enabled: row.in_app_enabled, push_enabled: row.push_enabled, email_enabled: row.email_enabled,
      updated_at: new Date().toISOString()
    });
    var r = await q;
    if (r.error) { setStatus('저장 실패 — ' + r.message, true); return; }
    setStatus('저장 완료');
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
    sb = client(); if (!sb) { root.innerHTML = '<p style="color:#8E8D8A">알림 설정을 불러올 수 없습니다.</p>'; return; }
    var s = await sb.auth.getSession();
    uid = s && s.data && s.data.session ? s.data.session.user.id : null;
    if (!uid) { root.innerHTML = '<p style="color:#8E8D8A">알림 받기 설정은 로그인 후 사용할 수 있습니다.</p>'; return; }
    var cat = await sb.from('livera_notif_events').select('service,category,event_key,label').order('service').order('category').order('event_key');
    catalog = cat.data || [];
    var pr = await sb.from('livera_notif_prefs').select('*').eq('user_id', uid);
    (pr.data || []).forEach(function (r) { prefs[pkey(r.service, r.category, r.event_key)] = r; });
    render();
  }

  function svcOn(s) { return pref(s, '*', '*').in_app_enabled !== false; }
  function catOn(s, c) { return pref(s, c, '*').in_app_enabled !== false; }

  function render() {
    var svcs = [], seen = {};
    catalog.forEach(function (e) { if (!seen[e.service]) { seen[e.service] = 1; svcs.push(e.service); } });
    var h = '<section style="border:1px solid rgba(244,243,239,.16);border-radius:14px;background:#121214;color:#F4F3EF;padding:20px;margin:18px 0;font-family:\'Pretendard Variable\',Pretendard,system-ui,sans-serif">'
      + '<h2 style="margin:0 0 4px;font-size:15px;letter-spacing:-.01em">알림 받기 설정</h2>'
      + '<p style="margin:0 0 12px;font-size:12px;color:#8E8D8A">받고 싶은 활동만 선택하세요. 설정은 계정에 저장되어 모든 기기에서 유지됩니다. 변경 즉시 저장됩니다. <span id="np-status" style="margin-left:6px"></span></p>'
      + '<div style="display:flex;gap:8px;align-items:center;margin-bottom:14px;flex-wrap:wrap">'
      + '<button id="np-push" type="button" style="font:inherit;font-size:12px;padding:8px 12px;border-radius:8px;border:1px solid rgba(244,243,239,.24);background:transparent;color:#F4F3EF;cursor:pointer">브라우저 푸시 켜기</button>'
      + '<span style="font-size:11px;color:#8E8D8A">푸시·이메일은 이벤트별로 켠 경우에만 발송됩니다.</span></div>';
    svcs.forEach(function (s) {
      var on = svcOn(s);
      h += '<div style="border-top:1px solid rgba(244,243,239,.12);padding:12px 0">'
        + '<label style="display:flex;align-items:center;gap:8px;font-weight:700;font-size:13px;cursor:pointer">'
        + '<input type="checkbox" data-svc="' + s + '" data-all="1"' + (on ? ' checked' : '') + '> ' + SVC_NAME[s]
        + '<span style="font-weight:400;font-size:11px;color:#8E8D8A">전체 알림</span></label>';
      var cats = [], seenC = {};
      catalog.forEach(function (e) { if (e.service === s && !seenC[e.category]) { seenC[e.category] = 1; cats.push(e.category); } });
      cats.forEach(function (c) {
        var con = on && catOn(s, c);
        h += '<details' + (on ? ' open' : '') + ' style="margin:8px 0 0 16px"><summary style="cursor:pointer;font-size:12.5px;font-weight:600;color:' + (on ? '#F4F3EF' : '#5f5e5c') + '">'
          + '<label style="display:inline-flex;align-items:center;gap:6px" onclick="event.stopPropagation()">'
          + '<input type="checkbox" data-svc="' + s + '" data-cat="' + c + '"' + (catOn(s, c) ? ' checked' : '') + (on ? '' : ' disabled') + '> ' + c + '</label></summary>'
          + '<div style="margin:6px 0 0 18px">';
        catalog.forEach(function (e) {
          if (e.service !== s || e.category !== c) return;
          var p = pref(s, c, e.event_key);
          h += '<div style="display:flex;align-items:center;gap:10px;padding:4px 0;font-size:12px;color:' + (con ? '#F4F3EF' : '#5f5e5c') + '">'
            + '<span style="flex:1;min-width:0">' + e.label + '</span>'
            + ['in_app_enabled', 'push_enabled', 'email_enabled'].map(function (ch) {
                return '<label style="display:inline-flex;align-items:center;gap:3px;font-size:11px;color:#8E8D8A;cursor:' + (con ? 'pointer' : 'not-allowed') + '">'
                  + '<input type="checkbox" data-svc="' + s + '" data-cat="' + c + '" data-evt="' + e.event_key + '" data-ch="' + ch + '"' + (p[ch] ? ' checked' : '') + (con ? '' : ' disabled') + '> ' + CH_NAME[ch] + '</label>';
              }).join('')
            + '</div>';
        });
        h += '</div></details>';
      });
      h += '</div>';
    });
    h += '</section>';
    root.innerHTML = h;
    statusEl = document.getElementById('np-status');
    root.querySelectorAll('input[type=checkbox]').forEach(function (el) {
      el.addEventListener('change', function () {
        var s = el.getAttribute('data-svc'), all = el.getAttribute('data-all'), c = el.getAttribute('data-cat'), e = el.getAttribute('data-evt'), ch = el.getAttribute('data-ch');
        var k = all ? pkey(s, '*', '*') : e ? pkey(s, c, e) : pkey(s, c, '*');
        if (!prefs[k]) prefs[k] = { in_app_enabled: true, push_enabled: false, email_enabled: false };
        prefs[k][all || ch ? (all ? 'in_app_enabled' : ch) : 'in_app_enabled'] = el.checked;
        save(s, all ? '*' : c, all ? '*' : (e || '*')).then(render);
      });
    });
    var pb = document.getElementById('np-push');
    if (pb) pb.addEventListener('click', async function () {
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) { alert('이 브라우저는 푸시를 지원하지 않습니다. 서비스 내 알림은 정상 동작합니다.'); return; }
      var perm = await Notification.requestPermission();
      if (perm !== 'granted') { alert('푸시 권한이 거부되었습니다. 서비스 내 알림은 계속 동작합니다.'); return; }
      try {
        var reg = await navigator.serviceWorker.register('/sw.js');
        var sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: VAPID_PUBLIC });
        var j = sub.toJSON();
        var r = await sb.from('livera_push_subs').upsert({ user_id: uid, endpoint: sub.endpoint, p256dh: j.keys && j.keys.p256dh, auth_key: j.keys && j.keys.auth });
        if (r.error) { setStatus('푸시 구독 저장 실패 — ' + r.message, true); return; }
        setStatus('푸시 구독 완료');
        alert('브라우저 푸시가 켜졌습니다. 이벤트별 "푸시"를 선택한 알림이 이 브라우저로 전송됩니다.');
      } catch (e) { setStatus('푸시 구독 실패 — ' + e.message, true); }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(boot, 600); });
  else setTimeout(boot, 600);
})();
