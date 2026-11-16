/* DATASMITH 공방 팩스 · 분석 보고서(v3.38.0, 2026-11-15 대표 지시)
   · 공방 그림 오른쪽 위에 팩스가 놓입니다(내 배치에 저장하지 않는 고정 물건). 새 보고서가 오면 종이가 나오고 숫자가 붙습니다.
   · 누르면 「팩스함」: 수신 {이름} · 발신 DATASMITH 로 일간·주간·월간·분기·연간 보고서를 봅니다(가입한 날 기준, 서버가 매일 아침 보냄).
   · 받을 보고서와 알림은 팩스함 아래에서 고릅니다. 「지금 받아 보기」로 가장 최근에 끝난 기간을 바로 받을 수 있습니다.
   · 숫자는 이용자 본인 기록을 모은 것이고 참고용입니다. 기록을 바꾸지 않습니다. */
(function () {
  if (window.DS_FAX) return;
  var P = { daily: '일간', weekly: '주간', monthly: '월간', quarterly: '분기', yearly: '연간' }, ORDER = ['daily', 'weekly', 'monthly', 'quarterly', 'yearly'];
  var SV = [['asset', 'Asset'], ['pet', 'Pet'], ['cv', 'CV'], ['workout', 'Workout'], ['envelope', 'Envelope'], ['business', 'Business'], ['project', 'Project']];
  var D = null, sbx = null;
  function sb() { return sbx || (window.DS_HOME && DS_HOME.sb) || window.__dsGateSb || null; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function n0(v) { return Number(v) || 0; }
  function fmt(v) { return Math.round(n0(v)).toLocaleString('ko-KR'); }
  function md(s) { var p = String(s).split('-'); return +p[1] + '월 ' + +p[2] + '일'; }
  function range(s, e) { return s === e ? md(s) : md(s) + ' ~ ' + md(e); }
  function delta(a, b, unit) { a = n0(a); b = n0(b); if (a === b) return '<i class="fx-eq">지난 기간과 같음</i>'; var d = a - b; return '<i class="' + (d > 0 ? 'fx-up' : 'fx-dn') + '">지난 기간보다 ' + fmt(Math.abs(d)) + (unit || '') + (d > 0 ? ' 많음' : ' 적음') + '</i>'; }

  var css = '#ds-fax-dev{position:absolute;right:10px;top:14px;width:52px;height:66px;display:flex;flex-direction:column;align-items:center;gap:2px;color:inherit;border:0;padding:0;background:none;cursor:pointer;z-index:3;image-rendering:pixelated}'
    + '#ds-fax-dev svg{width:46px;height:46px;display:block;filter:drop-shadow(0 2px 0 rgba(0,0,0,.35))}'
    + '#ds-fax-dev:focus-visible{outline:2px solid var(--u-acc,var(--os-accent,currentColor));outline-offset:3px;border-radius:8px}'
    + '#ds-fax-dev .pp{transform-origin:50% 100%;transition:transform .5s}#ds-fax-dev.has .pp{animation:fxOut 2.4s ease-in-out infinite}'
    + '@keyframes fxOut{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}@media (prefers-reduced-motion:reduce){#ds-fax-dev.has .pp{animation:none}}'
    + '#ds-fax-dev span{font:700 11px/1.4 system-ui,sans-serif;padding:1px 7px;border-radius:999px;background:rgba(0,0,0,.55);color:#F2F0EA}#ds-fax-dev b{position:absolute;left:-6px;top:-4px;min-width:18px;height:18px;padding:0 5px;border-radius:9px;background:var(--u-acc,var(--os-accent,#C3B4F2));color:var(--u-on,#141218);font:700 11px/18px system-ui,sans-serif;text-align:center}'
    + '#ds-fax-w{position:fixed;inset:0;z-index:2147483646;display:flex;align-items:flex-end;justify-content:center;background:rgba(0,0,0,.55)}'
    + '#ds-fax-w .fx-sh{width:min(560px,100%);max-height:92vh;overflow:auto;background:var(--u-bg,var(--bg,#0A0A0B));color:var(--u-ink,var(--white,#F2F0EA));border-radius:20px 20px 0 0;padding:16px 16px 28px;box-sizing:border-box}'
    + '@media (min-width:700px){#ds-fax-w{align-items:center}#ds-fax-w .fx-sh{border-radius:20px}}'
    + '#ds-fax-w .fx-hd{display:flex;align-items:center;gap:8px;margin-bottom:10px}#ds-fax-w .fx-hd h2{flex:1;margin:0;font-size:18px}'
    + '#ds-fax-w button{font:inherit;cursor:pointer}#ds-fax-w .fx-x{min-width:44px;min-height:44px;border:0;background:none;color:inherit;font-size:20px}'
    + '#ds-fax-w .fx-li{list-style:none;margin:0 0 14px;padding:0;display:grid;gap:8px}'
    + '#ds-fax-w .fx-li button{width:100%;min-height:52px;display:flex;align-items:center;gap:10px;text-align:left;padding:10px 12px;border-radius:12px;border:1px solid var(--u-hair,var(--hair,rgba(128,128,128,.3)));background:var(--u-surf,var(--coal,transparent));color:inherit}'
    + '#ds-fax-w .fx-li em{font-style:normal;font-weight:700}#ds-fax-w .fx-li small{color:var(--u-mid,var(--mid,#999));margin-left:auto}#ds-fax-w .fx-li i{width:8px;height:8px;border-radius:50%;background:var(--u-acc,var(--os-accent,#C3B4F2))}'
    + '#ds-fax-w .fx-paper{background:var(--u-surf,var(--coal,#141418));border:1px solid var(--u-hair,var(--hair,rgba(128,128,128,.3)));border-radius:6px;padding:18px 16px 20px;font-size:14px;line-height:1.65;box-shadow:0 1px 0 var(--u-hair2,rgba(128,128,128,.2)),0 6px 18px rgba(0,0,0,.25);background-image:repeating-linear-gradient(transparent 0 27px,var(--u-hair2,rgba(128,128,128,.12)) 27px 28px)}'
    + '#ds-fax-w .fx-tt{display:flex;justify-content:space-between;align-items:baseline;border-bottom:2px solid currentColor;padding-bottom:6px;margin-bottom:8px;letter-spacing:.08em}#ds-fax-w .fx-tt b{font-size:22px}'
    + '#ds-fax-w table.fx-to{width:100%;border-collapse:collapse;margin-bottom:12px;font-size:13px}#ds-fax-w table.fx-to th{width:54px;text-align:left;color:var(--u-mid,var(--mid,#999));font-weight:500;padding:2px 0}'
    + '#ds-fax-w .fx-s{margin:12px 0 0;padding-top:10px;border-top:1px dashed var(--u-hair,var(--hair,rgba(128,128,128,.4)))}#ds-fax-w .fx-s h3{margin:0 0 4px;font-size:14px}'
    + '#ds-fax-w .fx-s p{margin:2px 0}#ds-fax-w .fx-s i{font-style:normal;font-size:12px;color:var(--u-mid,var(--mid,#999));margin-left:6px}#ds-fax-w .fx-up{color:var(--u-acc,var(--os-accent,#C3B4F2))!important}'
    + '#ds-fax-w .fx-ft{margin-top:14px;font-size:12px;color:var(--u-mid,var(--mid,#999))}'
    + '#ds-fax-w .fx-now{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 14px}#ds-fax-w .fx-now button,#ds-fax-w .fx-back{min-height:40px;padding:0 14px;border-radius:999px;border:1px solid var(--u-hair,var(--hair,rgba(128,128,128,.4)));background:none;color:inherit}'
    + '#ds-fax-w .fx-set{display:grid;gap:4px;margin-top:6px}#ds-fax-w .fx-set label{display:flex;align-items:center;gap:10px;min-height:40px}#ds-fax-w .fx-set input{width:20px;height:20px;accent-color:var(--u-acc,var(--os-accent,#C3B4F2))}'
    + '#ds-fax-w h4{margin:16px 0 4px;font-size:13px;color:var(--u-ink2,var(--mid,#bbb))}';
  function style() { if (document.getElementById('ds-fax-css')) return; var s = document.createElement('style'); s.id = 'ds-fax-css'; s.textContent = css; document.head.appendChild(s); }

  /* 픽셀 팩스(아이템 그림 색) */
  var ICON = '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">'
    + '<g class="pp"><rect x="5" y="1" width="6" height="5" fill="#F4F1E8"/><rect x="6" y="2" width="4" height="1" fill="#B9B4A6"/><rect x="6" y="4" width="3" height="1" fill="#B9B4A6"/></g>'
    + '<rect x="2" y="6" width="12" height="7" fill="#5B5F6B"/><rect x="2" y="6" width="12" height="1" fill="#7A7F8C"/><rect x="4" y="5" width="8" height="2" fill="#3C3F48"/>'
    + '<rect x="3" y="8" width="5" height="3" fill="#9FD3C0"/><rect x="9" y="8" width="1" height="1" fill="#E8E4D8"/><rect x="11" y="8" width="1" height="1" fill="#E8E4D8"/><rect x="9" y="10" width="1" height="1" fill="#E8E4D8"/><rect x="11" y="10" width="1" height="1" fill="#E8E4D8"/>'
    + '<rect x="2" y="13" width="12" height="1" fill="#3C3F48"/></svg>';

  function placeDev() {
    var host = document.getElementById('ws-stage') || document.getElementById('ds-ws-home'), old = document.getElementById('ds-fax-dev'); if (!host) return;
    var cv = host.querySelector('canvas'); if (cv && /이웃/.test(cv.getAttribute('aria-label') || '')) { if (old) old.remove(); return; }   /* 이웃 공방에서는 보이지 않음 */
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    var b = document.getElementById('ds-fax-dev');
    if (!b) { b = document.createElement('button'); b.type = 'button'; b.id = 'ds-fax-dev'; b.innerHTML = ICON + '<span>팩스</span><b hidden></b>'; b.addEventListener('click', function (e) { e.stopPropagation(); open(); }); }
    if (b.parentNode !== host) host.appendChild(b);
    paintDev();
  }
  function paintDev() {
    var b = document.getElementById('ds-fax-dev'); if (!b) return; var u = D ? n0(D.unread) : 0, c = b.querySelector('b');
    b.classList.toggle('has', u > 0); c.hidden = !u; c.textContent = u > 9 ? '9+' : u;
    b.setAttribute('aria-label', '팩스 — 분석 보고서' + (u ? ' 새 보고서 ' + u + '장' : ''));
  }
  function load() {
    var c = sb(); if (!c) return Promise.resolve(null);
    return Promise.resolve(c.rpc('ds_fax_list', { p_limit: 40 })).then(function (r) { if (r && r.data) { D = r.data; paintDev(); } return D; }).catch(function () { return null; });
  }

  function sections(R) {
    var c = R.cur || {}, p = R.prev || {}, out = [], has = function (o) { return o && Object.keys(o).some(function (k) { var v = o[k]; return typeof v === 'number' ? v > 0 : Array.isArray(v) ? false : !!v; }); };
    out.push('<div class="fx-s"><h3>한눈에</h3><p>기록한 날 <b>' + n0(c.active_days) + '일</b>' + delta(c.active_days, p.active_days, '일') + '</p>'
      + (n0(c.diary) ? '<p>일기 ' + n0(c.diary) + '번' + (c.mood != null ? ' · 기분 평균 ' + c.mood + '점' : '') + '</p>' : '')
      + (n0(c.cal_done) ? '<p>캘린더에서 끝낸 일 ' + n0(c.cal_done) + '개</p>' : '') + '</div>');
    SV.forEach(function (sv) {
      var k = sv[0], a = c[k], b = p[k] || {}; if (!has(a) && !has(b)) return;
      var L = [];
      if (k === 'asset') { if (a.new_n) L.push('새로 등록한 자산 ' + a.new_n + '개 · 구매가 합계 ' + fmt(a.new_sum) + '원'); L.push('등록된 자산 ' + n0(a.total_n) + '개'); if (a.warranty_soon) L.push('30일 안에 보증이 끝나는 자산 ' + a.warranty_soon + '개'); if (n0(a.tx_net)) L.push('처분·이전으로 정리된 금액 ' + fmt(a.tx_net) + '원'); }
      if (k === 'pet') { L.push('산책 ' + n0(a.walk_n) + '번 · ' + fmt(a.walk_min) + '분 · ' + n0(a.walk_km) + 'km' + delta(a.walk_min, b.walk_min, '분')); if (a.feed_n) L.push('급여 기록 ' + a.feed_n + '번'); if (a.water_ml) L.push('물 ' + fmt(a.water_ml) + 'ml'); if (a.behav_n) L.push('행동 기록 ' + a.behav_n + '번' + delta(a.behav_n, b.behav_n, '번')); if (a.poop_bad) L.push('묽거나 이상한 배변 ' + a.poop_bad + '번' + delta(a.poop_bad, b.poop_bad, '번')); if (a.groom_n) L.push('그루밍 ' + a.groom_n + '번'); }
      if (k === 'cv') { L.push('이력서 열람 ' + n0(a.views) + '번' + delta(a.views, b.views, '번')); if (a.requests) L.push('정보 요청 ' + a.requests + '건'); if (a.items_new) L.push('새로 적은 항목 ' + a.items_new + '개(전체 ' + n0(a.items) + '개)'); }
      if (k === 'workout') { L.push('운동 ' + n0(a.sessions) + '번 · ' + fmt(a.minutes) + '분' + delta(a.minutes, b.minutes, '분')); if (a.volume) L.push('들어 올린 무게 합계 ' + fmt(a.volume) + 'kg' + (a.top_part ? ' · 가장 많이 한 부위 ' + esc(a.top_part) : '')); if (a.meal_days) L.push('식단 기록 ' + a.meal_days + '일' + (a.kcal_day ? ' · 하루 평균 ' + fmt(a.kcal_day) + 'kcal' : '')); if (a.body_n) L.push('체성분 기록 ' + a.body_n + '번'); }
      if (k === 'envelope') { if (a.out_n) L.push('보낸 경조사비 ' + a.out_n + '건 · ' + fmt(a.out_sum) + '원'); if (a.in_n) L.push('받은 경조사비 ' + a.in_n + '건 · ' + fmt(a.in_sum) + '원'); if (!a.out_n && !a.in_n) L.push('이번 기간 기록 없음'); }
      if (k === 'business') { L.push('매출 ' + fmt(a.revenue) + '원' + delta(a.revenue, b.revenue, '원')); L.push('지출 ' + fmt(a.expense) + '원' + (a.top_exp ? ' · 가장 큰 지출 ' + esc(a.top_exp) : '')); L.push('남은 돈 ' + fmt(n0(a.revenue) - n0(a.expense)) + '원'); }
      if (k === 'project') { L.push('진행 중인 계획 ' + n0(a.plans) + '개'); L.push('마친 할 일 ' + n0(a.done) + '개' + delta(a.done, b.done, '개') + (a.added ? ' · 새로 적은 할 일 ' + a.added + '개' : '')); if (a.spent) L.push('낸 것으로 표시한 예산 ' + fmt(a.spent) + '원'); if (a.next_title) L.push('가장 가까운 목표일 ' + esc(a.next_title) + ' · ' + esc(String(a.next_due || '').slice(5).replace('-', '.'))); }
      out.push('<div class="fx-s"><h3>' + sv[1] + '</h3>' + L.map(function (x) { return '<p>' + x + '</p>'; }).join('') + '</div>');
    });
    if (out.length === 1 && !n0(c.active_days)) out.push('<div class="fx-s"><p>이번 기간에는 모을 기록이 없었습니다. 한 줄 기록부터 시작해 보시길 바랍니다.</p></div>');
    return out.join('');
  }
  function paper(it) {
    var R = it.report || {}, at = new Date(it.at);
    return '<div class="fx-paper"><div class="fx-tt"><b>FAX</b><span>' + esc(R.label || P[it.period] + ' 보고서') + '</span></div>'
      + '<table class="fx-to"><tr><th>수신</th><td>' + esc(R.to || '이용자') + ' 님</td></tr><tr><th>발신</th><td>DATASMITH</td></tr>'
      + '<tr><th>기간</th><td>' + range(it.s, it.e) + '</td></tr><tr><th>보낸 시각</th><td>' + at.getFullYear() + '. ' + (at.getMonth() + 1) + '. ' + at.getDate() + '.</td></tr></table>'
      + sections(R) + '<p class="fx-ft">본인 기록을 모은 참고용 요약입니다. 지난 기간은 바로 앞 같은 길이의 기간입니다. 각 서비스의 자세한 분석은 서비스의 보고서에서 볼 수 있습니다.</p></div>';
  }

  function sheet(html) {
    var w = document.getElementById('ds-fax-w');
    if (!w) { w = document.createElement('div'); w.id = 'ds-fax-w'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', '팩스함');
      w.addEventListener('click', function (e) { if (e.target === w || e.target.closest('.fx-x')) close(); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && document.getElementById('ds-fax-w')) close(); });
      document.body.appendChild(w); }
    w.innerHTML = '<div class="fx-sh">' + html + '</div>'; return w;
  }
  function close() { var w = document.getElementById('ds-fax-w'); if (w) w.remove(); try { if (/[?&]fax=/.test(location.search)) history.replaceState(null, '', location.pathname); } catch (e) {} }

  function list() {
    var items = (D && D.items) || [], pf = (D && D.prefs) || {};
    var h = '<div class="fx-hd"><h2 data-ds-new="2026-11-15">팩스함</h2><button type="button" class="fx-x" aria-label="닫기">✕</button></div>';
    h += items.length ? '<ul class="fx-li">' + items.map(function (it) { return '<li><button type="button" data-fx="' + it.id + '">' + (it.read ? '' : '<i aria-label="새 보고서"></i>') + '<em>' + P[it.period] + ' 보고서</em><span>' + range(it.s, it.e) + '</span><small>' + md(String(it.at).slice(0, 10)) + '</small></button></li>'; }).join('') + '</ul>'
      : '<p style="margin:0 0 12px;line-height:1.65">아직 받은 보고서가 없습니다. 가입한 날을 기준으로 정해진 날 아침에 팩스로 보내 드립니다. 아래에서 바로 받아 볼 수도 있습니다.</p>';
    h += '<a href="/year/" data-ds-new="2026-11-16" style="display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:52px;margin:0 0 14px;padding:10px 14px;border-radius:12px;border:1.5px solid var(--u-acc,var(--os-accent,#C3B4F2));color:inherit;text-decoration:none"><span><b style="display:block">' + new Date().getFullYear() + ' 올해의 기록</b><small style="color:var(--u-mid,var(--mid,#999))">한 해를 한 장으로 · 공유 이미지</small></span><span aria-hidden="true">›</span></a>';
    h += '<h4>지금 받아 보기 — 가장 최근에 끝난 기간</h4><div class="fx-now">' + ORDER.map(function (k) { return '<button type="button" data-now="' + k + '">' + P[k] + '</button>'; }).join('') + '</div>';
    h += '<h4>받을 보고서</h4><div class="fx-set">' + ORDER.map(function (k) { return '<label><input type="checkbox" data-pf="' + k + '"' + (pf[k] ? ' checked' : '') + '> ' + P[k] + ' 보고서' + (k === 'daily' ? ' (매일 아침)' : k === 'weekly' ? ' (가입한 요일마다)' : k === 'monthly' ? ' (가입한 날마다)' : k === 'quarterly' ? ' (3개월마다)' : ' (가입 기념일)') + '</label>'; }).join('')
      + '<label><input type="checkbox" data-pf="notify"' + (pf.notify ? ' checked' : '') + '> 보고서가 오면 알림 받기</label></div>';
    var w = sheet(h);
    w.querySelectorAll('[data-fx]').forEach(function (b) { b.addEventListener('click', function () { show(+b.dataset.fx); }); });
    w.querySelectorAll('[data-now]').forEach(function (b) { b.addEventListener('click', function () {
      b.disabled = true; b.textContent = '받는 중…';
      Promise.resolve(sb().rpc('ds_fax_now', { p_period: b.dataset.now })).then(function (r) { return load().then(function () { if (r && r.data && r.data.id) show(r.data.id); else list(); }); });
    }); });
    w.querySelectorAll('[data-pf]').forEach(function (c) { c.addEventListener('change', function () {
      var p = {}; w.querySelectorAll('[data-pf]').forEach(function (x) { p[x.dataset.pf] = x.checked; });
      Promise.resolve(sb().rpc('ds_fax_set_prefs', { p: p })).then(function (r) { if (r && r.data && D) D.prefs = r.data; });
    }); });
  }
  function show(id) {
    var it = ((D && D.items) || []).filter(function (x) { return x.id === id; })[0]; if (!it) return list();
    var w = sheet('<div class="fx-hd"><button type="button" class="fx-back">← 팩스함</button><h2></h2><button type="button" class="fx-x" aria-label="닫기">✕</button></div>' + paper(it));
    w.querySelector('.fx-back').addEventListener('click', list);
    if (!it.read) { it.read = true; D.unread = Math.max(0, n0(D.unread) - 1); paintDev(); Promise.resolve(sb().rpc('ds_fax_read', { p_id: id })).catch(function () {}); }
  }
  function open(id) { style(); var go = function () { if (id) show(id); else list(); }; if (D) go(); else load().then(go); }

  function boot(tries) {
    if (!sb()) { if ((tries || 0) < 60) setTimeout(function () { boot((tries || 0) + 1); }, 250); return; }
    style(); load().then(function () {
      placeDev();
      var m = /[?&]fax=(\d+)/.exec(location.search); if (m) open(+m[1]);
    });
    /* 공방 그림이 다시 그려져도(캐시 → 서버) 팩스가 남게 */
    var host = document.getElementById('ds-ws-home') || document.getElementById('ws-root') || document.body;
    var t = 0; try { new MutationObserver(function () { clearTimeout(t); t = setTimeout(function () { var d = document.getElementById('ds-fax-dev'), h = document.getElementById('ws-stage') || document.getElementById('ds-ws-home'); if (!h) return; var cv = h.querySelector('canvas'); if (!d || d.parentNode !== h || (cv && /이웃/.test(cv.getAttribute('aria-label') || ''))) placeDev(); }, 60); }).observe(host, { childList: true, subtree: true }); } catch (e) {}
  }
  window.DS_FAX = { open: open, reload: load, use: function (c) { sbx = c; } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { boot(0); }); else boot(0);
})();
