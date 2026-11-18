/* DATASMITH 가족 공간 (v3.47.0, 2026-11-16 대표 지시)
   · 흩어져 있던 함께 쓰기(가계부 함께 보기 · 반려동물 · 운동 · 매출·손익)와 캘린더 공유를 한 화면에 모아 봅니다.
   · 읽기만 합니다: 연결 목록(ds_link_list)과 공유받은 일정(ds_calendar_shared). 켜고 끄기는 지금처럼 「내 계정 → 함께 쓰기」 한 곳에서만 합니다.
   · 사용자·상대가 쓴 글자는 esc() 로 거릅니다. */
(function () {
  'use strict';
  var SB_URL = 'https://rnyfvhttbqkuaixotloc.supabase.co';
  var SB_KEY = 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-';
  var SV = [['asset', '가계부', '#8FBFE3', '/asset/'], ['pet', '펫케어', '#7FD1B9', '/pet/'], ['workout', '스포츠', '#F0A58F', '/workout/'], ['business', '매출·손익', '#E8B04B', '/business/']];
  var WD = ['일', '월', '화', '수', '목', '금', '토'];
  var S = { sb: null, L: null, E: null };
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function z(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()); }
  function md(s) { var d = new Date(String(s).slice(0, 10) + 'T00:00:00'); return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 (' + WD[d.getDay()] + ')'; }

  function draw() {
    var el = $('app'), h = '<div class="yr-top"><h1>가족 공간</h1><a href="/">홈</a></div><p class="yr-sub">함께 쓰는 사람과 서로 나누는 기록·일정을 한곳에서 봅니다.</p>';
    if (!S.L) { el.innerHTML = h + '<p class="yr-sub">불러오는 중입니다.</p>'; return; }
    var ok = S.L.filter(function (x) { return x.status === 'accepted'; }), wait = S.L.filter(function (x) { return x.status === 'pending' && !x.mine; });
    if (wait.length) h += '<div class="fm-p" style="border-color:var(--gold)"><h2>받은 연결 요청 ' + wait.length + '개</h2><p class="yr-sub" style="margin:6px 0 0">수락하거나 거절하려면 「함께 쓰기 설정」에서 해 주시길 바랍니다.</p></div>';
    if (!ok.length) {
      h += '<div class="yr-empty" style="margin-top:12px;text-align:left;line-height:1.7">아직 함께 쓰는 사람이 없습니다. 가족이나 믿을 수 있는 사람의 DATASMITH 계정과 연결하면, 서로 켠 서비스의 기록과 공유한 일정을 여기에서 함께 볼 수 있습니다. 상대가 수락하기 전에는 아무것도 공유되지 않습니다.</div>';
    }
    ok.forEach(function (x) {
      var their = x.their || {}, my = x.my || {};
      var tIn = SV.filter(function (v) { return their[v[0]]; }), tOut = SV.filter(function (v) { return my[v[0]]; });
      h += '<section class="fm-p"><h2>' + esc(x.name) + '</h2>'
        + '<h3>나에게 공유 중</h3><div class="fm-chips">' + (tIn.length ? tIn.map(function (v) { return '<a href="' + v[3] + '"><i style="background:' + v[2] + '" aria-hidden="true"></i>' + v[1] + ' 열기</a>'; }).join('') : '<span>공유받는 서비스가 없습니다</span>') + '</div>'
        + '<h3>내가 공유 중</h3><div class="fm-chips">' + (tOut.length ? tOut.map(function (v) { return '<span style="border-style:solid;color:var(--ink)"><i style="background:' + v[2] + '" aria-hidden="true"></i>' + v[1] + '</span>'; }).join('') : '<span>공유하는 서비스가 없습니다</span>') + '</div></section>';
    });
    if (S.E && S.E.length) {
      h += '<section class="fm-p"><h2>앞으로 2주, 함께 보는 일정</h2><ul class="fm-ev">' + S.E.slice(0, 20).map(function (e) {
        return '<li><b>' + esc(md(e.day)) + '</b><span>' + esc(e.title || '일정') + '</span><small>' + esc(e.owner || '') + (e.at_time ? ' · ' + esc(String(e.at_time).slice(0, 5)) : '') + '</small></li>';
      }).join('') + '</ul></section>';
    }
    h += '<a class="fm-go" href="/account.html#share">함께 쓰기 설정</a>'
      + '<p class="yr-note">켜고 끄기와 연결 끊기는 「함께 쓰기 설정」에서만 할 수 있습니다. 서비스를 끄거나 연결을 끊으면 상대는 바로 내 기록을 볼 수 없게 되고, 각자의 기록은 지워지지 않습니다.</p>';
    el.innerHTML = h;
  }
  function load() {
    var t = new Date(), to = new Date(t.getTime() + 13 * 864e5);
    return Promise.all([
      Promise.resolve(S.sb.rpc('ds_link_list')).then(function (r) { return (r && !r.error && r.data) || []; }).catch(function () { return []; }),
      Promise.resolve(S.sb.rpc('ds_calendar_shared', { p_from: ymd(t), p_to: ymd(to) })).then(function (r) { return (r && !r.error && Array.isArray(r.data)) ? r.data : []; }).catch(function () { return []; })
    ]).then(function (a) { S.L = a[0]; S.E = a[1].filter(function (e) { return e && e.day; }).sort(function (x, y) { return String(x.day).localeCompare(String(y.day)) || String(x.at_time || '').localeCompare(String(y.at_time || '')); }); draw(); });
  }
  function init() {
    if (!window.supabase || !window.supabase.createClient) return setTimeout(init, 150);
    S.sb = window.__dsGateSb || (window.__dsGateSb = window.supabase.createClient(SB_URL, SB_KEY));
    draw();
    S.sb.auth.getSession().then(function (r) {
      var s = r && r.data && r.data.session;
      if (!s) { location.replace('/login.html?next=' + encodeURIComponent(location.pathname)); return; }
      load();
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
