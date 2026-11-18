/* DATASMITH 올해의 기록 (v3.43.0, 2026-11-16 대표 지시)
   · 서버 함수 ds_year_wrap(sql/1172)이 본인의 그해 숫자를 모아 줍니다(팩스 보고서와 같은 계산). 이 화면은 읽기만 합니다.
   · 「공유 이미지」는 이 기기에서 그림으로 만들고 서버로 보내지 않습니다. 금액·이름(반려동물 이름 포함)은 넣지 않고 횟수·날 수만 넣습니다.
   · 사용자가 쓴 글자는 화면에 넣을 때 esc() 로 거릅니다. 서버 호출은 Supabase 만 씁니다. */
(function () {
  'use strict';
  var SB_URL = 'https://rnyfvhttbqkuaixotloc.supabase.co';
  var SB_KEY = 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-';
  var SV = [['asset', '가계부', '#8FBFE3'], ['pet', '펫케어', '#7FD1B9'], ['cv', '이력서', '#C0CE7A'], ['workout', '스포츠', '#F0A58F'], ['envelope', '경조사', '#D79AAE'], ['business', '매출·손익', '#E8B04B'], ['project', '계획서', '#9AA6F2']];
  var NM = { project: '계획서' }; SV.forEach(function (s) { NM[s[0]] = s[1]; });
  var S = { sb: null, y: new Date().getFullYear(), W: null, img: null };
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function n0(v) { return Number(v) || 0; }
  function num(v) { return Math.round(n0(v)).toLocaleString('ko-KR'); }
  function md(s) { var p = String(s || '').split('-'); return p.length < 3 ? '' : (+p[1]) + '월 ' + (+p[2]) + '일'; }
  function hm(min) { min = Math.round(n0(min)); var h = Math.floor(min / 60); return h ? h + '시간' + (min % 60 ? ' ' + (min % 60) + '분' : '') : min + '분'; }

  /* 서비스별 줄: [화면 글, 공유 이미지에 넣어도 되는가(금액·이름 없음)] */
  function lines(W) {
    var N = W.nums || {}, o = {};
    var a = N.asset || {}; o.asset = [];
    if (n0(a.new_n)) o.asset.push(['새로 등록한 자산', num(a.new_n) + '개', 1]);
    if (n0(a.new_sum)) o.asset.push(['등록한 자산 금액', num(a.new_sum) + '원', 0]);
    var p = N.pet || {}; o.pet = [];
    if (n0(p.walk_n)) o.pet.push(['산책', num(p.walk_n) + '번', 1]);
    if (n0(p.walk_km)) o.pet.push(['함께 걸은 거리', (Math.round(n0(p.walk_km) * 10) / 10).toLocaleString('ko-KR') + 'km', 1]);
    if (n0(p.walk_min)) o.pet.push(['함께 걸은 시간', hm(p.walk_min), 1]);
    if (n0(p.feed_n)) o.pet.push(['급여 기록', num(p.feed_n) + '번', 1]);
    var c = N.cv || {}; o.cv = [];
    if (n0(c.views)) o.cv.push(['이력서 열람', num(c.views) + '번', 1]);
    if (n0(c.items_new)) o.cv.push(['새로 더한 경력 항목', num(c.items_new) + '개', 1]);
    var w = N.workout || {}; o.workout = [];
    if (n0(w.sessions)) o.workout.push(['운동 기록', num(w.sessions) + '번', 1]);
    if (n0(w.minutes)) o.workout.push(['운동한 시간', hm(w.minutes), 1]);
    if (w.top_part) o.workout.push(['가장 많이 한 부위', esc(w.top_part), 1]);
    var e = N.envelope || {}; o.envelope = [];
    if (n0(e.out_n) + n0(e.in_n)) o.envelope.push(['주고받은 마음', num(n0(e.out_n) + n0(e.in_n)) + '번', 1]);
    if (n0(e.out_sum)) o.envelope.push(['보낸 마음', num(e.out_sum) + '원', 0]);
    var b = N.business || {}; o.business = [];
    if (n0(b.entries)) o.business.push(['매출·비용 기록', num(b.entries) + '건', 1]);
    if (n0(b.revenue)) o.business.push(['매출', num(b.revenue) + '원', 0]);
    var pj = N.project || {}; o.project = [];   /* 계획서(sql/1184) */
    if (n0(pj.done)) o.project.push(['마친 할 일', num(pj.done) + '개', 1]);
    if (n0(pj.added)) o.project.push(['새로 적은 할 일', num(pj.added) + '개', 1]);
    if (n0(pj.spent)) o.project.push(['계획에 쓴 돈', num(pj.spent) + '원', 0]);
    return o;
  }

  function draw() {
    var W = S.W, el = $('app');
    var head = '<div class="yr-top"><h1>올해의 기록</h1><a href="/">홈</a></div>';
    var yrs = ''; var cy = new Date().getFullYear();
    if (cy > 2026) { yrs = '<div class="yr-yrs" role="group" aria-label="연도">'; for (var y = cy; y >= 2026; y--) yrs += '<button type="button" data-y="' + y + '" aria-pressed="' + (y === S.y) + '">' + y + '</button>'; yrs += '</div>'; }
    if (!W) { el.innerHTML = head + '<p class="yr-sub">불러오는 중입니다.</p>'; return; }
    if (!W.ok) { el.innerHTML = head + '<div class="yr-empty">지금은 올해의 기록을 불러올 수 없습니다. 잠시 후 다시 열어 주시길 바랍니다.</div>'; return; }
    var L = lines(W), any = SV.some(function (s) { return L[s[0]].length; });
    var h = head + '<p class="yr-sub">' + W.year + '년 ' + md(W.s) + ' ~ ' + md(W.e) + (W.full ? '' : ' · 지금까지') + '</p>' + yrs;
    h += '<section class="yr-hero" aria-label="한 해 요약"><i class="sl" aria-hidden="true"></i><div class="y">' + W.year + ' 올해의 기록</div>'
      + '<div class="big"><b>' + num(W.days) + '</b><span>일 기록했습니다</span></div>'
      + (W.first_day ? '<p>첫 기록은 ' + md(W.first_day) + '이었습니다.</p>' : '<p>올해 남긴 기록이 아직 없습니다. 오늘 한 줄부터 시작해 보시길 바랍니다.</p>')
      + '<div class="row"><div><small>가장 긴 연속 기록</small><strong>' + num(W.streak) + '일</strong></div><div><small>가장 많이 기록한 달</small><strong>' + (W.best_month ? W.best_month + '월' : '-') + '</strong></div></div>'
      + (W.top_svc && NM[W.top_svc] ? '<p style="margin-top:12px">가장 자주 연 곳은 <b style="color:var(--ink)">' + NM[W.top_svc] + '</b>입니다.</p>' : '')
      + '</section>';
    h += '<div class="yr-cards">' + (any ? SV.filter(function (s) { return L[s[0]].length; }).map(function (s) {
      return '<section class="yr-c"><i style="background:' + s[2] + '" aria-hidden="true"></i><div><h2>' + s[1] + '</h2><ul>' + L[s[0]].map(function (x) { return '<li>' + x[0] + ' <b>' + x[1] + '</b></li>'; }).join('') + '</ul></div></section>';
    }).join('') : '<div class="yr-empty">서비스별 숫자는 기록이 쌓이면 여기에 모입니다.</div>') + '</div>';
    h += '<section class="yr-share" data-ds-new="2026-11-16"><h2>공유 이미지</h2><p>인스타그램 등에 올릴 수 있는 한 장을 이 기기에서 만듭니다. 금액과 이름은 넣지 않고, 날 수와 횟수만 넣습니다.</p>'
      + '<div class="r"><button type="button" class="pri" id="yr-make">이미지 만들기</button></div><div id="yr-out"></div></section>'
      + '<p class="yr-note">숫자는 내가 남긴 기록을 모은 참고용이며, 기록을 고치면 함께 바뀝니다. 기록한 날은 서비스에 기록을 남긴 날을 셉니다.</p>';
    el.innerHTML = h;
  }

  /* 공유 이미지(1080×1350): 금액·이름 없이 날 수·횟수만 */
  function make() {
    var W = S.W, L = lines(W), cv = document.createElement('canvas'); cv.width = 1080; cv.height = 1350;
    var g = cv.getContext('2d'), F = '"Pretendard Variable",Pretendard,"Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif';
    g.fillStyle = '#0A0A0B'; g.fillRect(0, 0, 1080, 1350);
    g.save(); g.globalAlpha = .14; g.fillStyle = '#C3B4F2'; g.beginPath(); g.moveTo(820, -40); g.lineTo(980, -40); g.lineTo(760, 560); g.lineTo(600, 560); g.closePath(); g.fill(); g.restore();
    g.fillStyle = '#C3B4F2'; g.font = '700 40px ' + F; g.fillText(W.year + ' 올해의 기록', 90, 170);
    g.fillStyle = '#F4F3EF'; g.font = '800 220px ' + F; var dn = num(W.days); g.fillText(dn, 80, 420);
    var dw = g.measureText(dn).width; g.font = '600 48px ' + F; g.fillStyle = '#9A9994'; g.fillText('일 기록했습니다', 100 + dw, 420);
    var cells = [['가장 긴 연속 기록', num(W.streak) + '일'], ['가장 많이 기록한 달', W.best_month ? W.best_month + '월' : '-']];
    SV.forEach(function (s) { var x = (L[s[0]] || []).filter(function (r) { return r[2]; })[0]; if (x) cells.push([(x[0].indexOf(s[1]) === 0 || x[0] === s[1] ? x[0] : s[1] + ' · ' + x[0]), x[1].replace(/<[^>]*>/g, ''), s[2]]); });
    cells = cells.slice(0, 6);
    cells.forEach(function (c, i) {
      var x = 90 + (i % 2) * 460, y = 520 + Math.floor(i / 2) * 210;
      g.strokeStyle = 'rgba(244,243,239,.18)'; g.lineWidth = 2; round(g, x, y, 430, 180, 28); g.stroke();
      if (c[2]) { g.fillStyle = c[2]; g.beginPath(); g.arc(x + 40, y + 52, 10, 0, 7); g.fill(); }
      g.fillStyle = '#9A9994'; g.font = '500 30px ' + F; g.fillText(fit(g, c[0], c[2] ? 340 : 370), x + (c[2] ? 62 : 32), y + 62);
      g.fillStyle = '#F4F3EF'; g.font = '800 64px ' + F; g.fillText(fit(g, c[1], 370), x + 32, y + 146);
    });
    g.fillStyle = '#9A9994'; g.font = '500 28px ' + F; g.fillText(md(W.s) + ' ~ ' + md(W.e) + (W.full ? '' : ' · 지금까지'), 90, 1210);
    g.fillStyle = '#F4F3EF'; g.font = '800 44px ' + F; var a = 'DATASM', tx = 90; g.fillText(a, tx, 1280); tx += g.measureText(a).width;
    g.fillStyle = '#C3B4F2'; g.fillText('/', tx, 1280); tx += g.measureText('/').width; g.fillStyle = '#F4F3EF'; g.fillText('TH', tx, 1280);
    g.fillStyle = '#9A9994'; g.font = '500 26px ' + F; g.textAlign = 'right'; g.fillText('Craft Your Life with Data.', 990, 1278);
    return cv;
  }
  function round(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function fit(g, t, w) { t = String(t); while (t.length > 1 && g.measureText(t).width > w) t = t.slice(0, -2) + '…'; return t; }

  document.addEventListener('click', function (e) {
    var t = e.target;
    var yb = t.closest && t.closest('[data-y]'); if (yb) { S.y = +yb.getAttribute('data-y'); S.W = null; draw(); return load(); }
    if (t.closest && t.closest('#yr-make')) {
      var out = $('yr-out'); if (!out || !S.W) return;
      var cv = make(), name = 'DATASMITH_' + S.W.year + '_올해의기록.png';
      cv.toBlob(function (blob) {
        if (!blob) return;
        var url = URL.createObjectURL(blob), file = null; try { file = new File([blob], name, { type: 'image/png' }); } catch (x) {}
        var canShare = !!(file && navigator.canShare && navigator.canShare({ files: [file] }));
        out.innerHTML = '<img alt="' + S.W.year + ' 올해의 기록 공유 이미지 미리 보기" src="' + url + '"><div class="r" style="margin-top:12px">' + (canShare ? '<button type="button" class="pri" id="yr-sh">공유하기</button>' : '') + '<a class="dl" href="' + url + '" download="' + name + '">이미지 저장</a></div>';
        S.file = file;
      }, 'image/png');
      return;
    }
    if (t.closest && t.closest('#yr-sh') && S.file) { try { navigator.share({ files: [S.file], title: '올해의 기록' }).catch(function () {}); } catch (x) {} }
  });

  function load() {
    return Promise.resolve(S.sb.rpc('ds_year_wrap', { p_year: S.y })).then(function (r) { S.W = (r && !r.error && r.data) || { ok: false }; draw(); }).catch(function () { S.W = { ok: false }; draw(); });
  }
  function init() {
    if (!window.supabase || !window.supabase.createClient) return setTimeout(init, 150);
    S.sb = window.__dsGateSb || (window.__dsGateSb = window.supabase.createClient(SB_URL, SB_KEY));
    draw();
    S.sb.auth.getSession().then(function (r) {
      var s = r && r.data && r.data.session;
      if (!s) { location.replace('/login.html?next=' + encodeURIComponent(location.pathname + location.search)); return; }
      load();
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
