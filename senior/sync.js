/* 어르신 돌봄 — 계정 저장 · 가족과 함께 쓰기(선택 · 2026-12-28부터, 시험 계정 먼저)
   2026-11-27 대표 지시 「우선 기기 저장으로 하다가 서버 저장되게」 · 「시니어 화면 하나로 · 이름은 어르신」.
   · 그 전에는 아무것도 서버로 보내지 않습니다(서버도 날짜로 막음 — sql/1256).
   · 켜려면 일반 · 건강 정보(민감정보) · 어르신께 알림 세 가지에 따로 동의해야 합니다(처리방침 12월 16일판 제2조 3-4).
   · 각자 자기 줄(ds_parent_state)에만 쓰고, 받는 쪽이 합칩니다(육아와 같은 규칙):
     내 어르신 정보는 남이 고치지 못하고, 제3자의 기록은 받지 않고, 공유가 끝나도 이 기기의 사본은 지우지 않습니다(보기만으로 바뀜).
   · 끄면 계정에 저장된 사본만 지우고 이 기기의 기록은 그대로 둡니다.
   · 연결 고리는 senior/app.js 의 window.DS_SENIOR_HOOK. */
(function () {
  'use strict';
  if (window.DS_SENIOR_SYNC) return;
  var SYNC_FROM = '2026-12-28', CONSENT_V = 'parent-2026-12-28', DAY = 864e5;
  var SB = null, LASTH = null, SY = { up: null, busy: false, err: '' }, BOOT = false;
  function H() { return window.DS_SENIOR_HOOK; }
  function D() { return H() && H().D(); }
  function UID() { return H() ? H().uid() : ''; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function today() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function sb() { if (SB) return SB; if (!window.supabase || !window.supabase.createClient) return null; SB = window.supabase.createClient('https://rnyfvhttbqkuaixotloc.supabase.co', 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-'); return SB; }
  function open() { return today() >= SYNC_FROM || !!(window.DS_EARLY && DS_EARLY.on()); }
  function meta() { var d = D(); if (!d) return {}; d.sync = d.sync || {}; d.del = d.del || {}; d.delp = d.delp || {}; return d; }
  function toast(m) { if (H()) H().toast(m); }

  /* ---------- 바뀐 것 표시 ---------- */
  function hk(o) { var c = {}; for (var k in o) if (k !== 'u' && k !== 'mode' && k !== 'ownName') c[k] = o[k]; return JSON.stringify(c); }
  function rebase() { var d = meta(); LASTH = {}; (d.ev || []).forEach(function (e) { LASTH['e:' + e.id] = hk(e); }); (d.ppl || []).forEach(function (p) { LASTH['p:' + p.id] = hk(p); }); }
  function stamp() {
    var d = meta(); if (!d.ppl) return; if (!LASTH) return rebase();
    var now = Date.now(), seen = {};
    d.ev.forEach(function (e) { var k = 'e:' + e.id, h = hk(e); if (LASTH[k] !== h) { e.u = now; LASTH[k] = h; } seen[k] = 1; });
    d.ppl.forEach(function (p) { var k = 'p:' + p.id, h = hk(p); if (LASTH[k] !== h) { p.u = now; LASTH[k] = h; } seen[k] = 1; });
    Object.keys(LASTH).forEach(function (k) { if (seen[k]) return; var id = k.slice(2); if (k.charAt(0) === 'e') d.del[id] = now; else d.delp[id] = now; delete LASTH[k]; });
    var old = now - 120 * DAY; ['del', 'delp'].forEach(function (f) { Object.keys(d[f]).forEach(function (id) { if (d[f][id] < old) delete d[f][id]; }); });
  }
  function pBy(id) { return (meta().ppl || []).filter(function (p) { return p.id === id; })[0] || null; }
  function ownerOf(pid) { var p = pBy(pid); return p ? (p.own || UID()) : ''; }
  function mine(p) { return p && (!p.own || p.own === UID() || p.mode === 'edit'); }
  function payload() {
    var d = meta();
    var ps = d.ppl.filter(mine).map(function (p) { var c = Object.assign({}, p); delete c.mode; delete c.ownName; return c; }), ev = d.ev.filter(function (e) { return mine(pBy(e.p)); });
    /* 특별한 돌봄(2026-11-28)은 시행일(DS_SC.FROM) 뒤 · 따로 동의한 분만 계정에 — 그 전에는 칸 · 기록을 빼고 보냄 */
    var scOk = !!(d.sync && d.sync.sc), st = window.DS_SC ? DS_SC.strip(ps, ev, scOk) : { ppl: ps.map(function (p) { var q = Object.assign({}, p); delete q.sc; return q; }), ev: ev.filter(function (e) { return e.type !== 'sc'; }) };
    if (window.DS_SPLIT) st.ev = DS_SPLIT.strip(st.ev, !!(window.DS_SC && DS_SC.open()));   /* 진료비 나누기(나눈 사람 호칭 · 몫)는 처리방침 예고 30일 뒤(DS_SC.FROM)부터 계정에 */
    var out = { v: 1, ps: st.ppl, ev: st.ev, del: d.del, delp: d.delp }; if (scOk && window.DS_SC && DS_SC.open()) out.scc = d.sync.sc; return out;
  }
  function mergeIn(pl, who, may, mt) {
    if (!pl || typeof pl !== 'object') return 0;
    var d = meta(), me = UID(), n = 0, byP = {}; d.ppl.forEach(function (p) { byP[p.id] = p; });
    (Array.isArray(pl.ps) ? pl.ps : []).forEach(function (tp) {
      if (!tp || !tp.id) return; var owner = tp.own || who; if (owner === me && who !== me) return;   /* 내 어르신 정보는 내가 정합니다 */
      if (owner !== who && who !== me) return;   /* 제3자의 기록은 받지 않습니다 */
      var lp = byP[tp.id];
      if (!lp) { lp = Object.assign({ meds: [] }, tp); if (owner !== me) { lp.own = owner; lp.ownName = mt && mt.name || ''; lp.mode = mt && mt.mode || 'view'; } d.ppl.push(lp); byP[tp.id] = lp; n++; }
      else if ((+tp.u || 0) > (+lp.u || 0)) { var keep = { own: lp.own, ownName: lp.ownName, mode: lp.mode }; Object.assign(lp, tp); if (keep.own) { lp.own = keep.own; lp.ownName = keep.ownName; lp.mode = keep.mode; } n++; }
      if (owner !== me && mt) { lp.mode = mt.mode || lp.mode; lp.ownName = mt.name || lp.ownName; }
    });
    var byE = {}; d.ev.forEach(function (e) { byE[e.id] = e; });
    (Array.isArray(pl.ev) ? pl.ev : []).forEach(function (te) {
      if (!te || !te.id || !byP[te.p] || !may(ownerOf(te.p))) return;
      if (d.del[te.id] && d.del[te.id] >= (+te.u || 0)) return;
      var le = byE[te.id];
      if (!le) { var ne = Object.assign({}, te); d.ev.push(ne); byE[te.id] = ne; n++; }
      else if ((+te.u || 0) > (+le.u || 0)) { Object.assign(le, te); n++; }
    });
    var d0 = pl.del || {}; Object.keys(d0).forEach(function (id) { var e = byE[id]; if (!e || !may(ownerOf(e.p))) return; if (+d0[id] > (+e.u || 0)) { d.ev = d.ev.filter(function (x) { return x.id !== id; }); d.del[id] = Math.max(+d.del[id] || 0, +d0[id]); n++; } });
    var dp = pl.delp || {}; Object.keys(dp).forEach(function (id) { var p = byP[id]; if (!p || (p.own || me) !== who) return; if (+dp[id] > (+p.u || 0)) { d.ppl = d.ppl.filter(function (x) { return x.id !== id; }); d.ev = d.ev.filter(function (x) { return x.p !== id; }); n++; } });
    return n;
  }

  /* ---------- 올리기 · 받기 ---------- */
  function on() { var d = meta(); return !!(d.sync && d.sync.on); }
  function changed() { if (!on()) return; stamp(); clearTimeout(SY.up); SY.up = setTimeout(up, 2500); }
  async function up() {
    var c = sb(); if (!c || !on() || !open()) return;
    try { var r = await c.from('ds_parent_state').update({ payload: payload(), updated_at: new Date().toISOString() }).eq('user_id', UID()).select('user_id'); if (r.error) throw r.error; if (!r.data || !r.data.length) { meta().sync.on = false; H().quiet(); SY.err = '계정 저장이 꺼져 있습니다'; } else SY.err = ''; }
    catch (e) { SY.err = '계정에 저장하지 못했습니다. 이 기기에는 저장되어 있습니다'; }
  }
  async function pull() {
    var c = sb(); if (!c || !on() || !open() || SY.busy) return; SY.busy = true;
    try {
      var n = 0, own = await c.from('ds_parent_state').select('payload').eq('user_id', UID()).maybeSingle(); if (own.error) throw own.error;
      if (!own.data) { meta().sync.on = false; H().quiet(); SY.busy = false; return H().render(); }
      n += mergeIn(own.data.payload, UID(), function () { return true; }, null);
      var r = await c.rpc('ds_parent_partner_states'); if (r.error) throw r.error;
      var list = Array.isArray(r.data) ? r.data : [], live = {}, me = UID();
      list.forEach(function (p) { if (!p || !p.owner_id) return; live[p.owner_id] = p;
        n += mergeIn(p.payload, p.owner_id, function (owner) { return owner === p.owner_id ? (p.mode === 'view' || p.mode === 'edit') : owner === me ? p.my_mode === 'edit' : false; }, { name: p.name, mode: p.mode }); });
      meta().ppl.forEach(function (p) { if (p.own && p.own !== me && !(live[p.own] && live[p.own].mode)) p.mode = 'off'; });   /* 공유가 끝난 분: 사본은 지우지 않고 보기만 */
      SY.err = ''; rebase(); H().quiet(); if (n) H().render();
    } catch (e) { SY.err = '함께 쓰는 기록을 불러오지 못했습니다'; }
    SY.busy = false;
  }
  function boot() {
    try { if (window.DS_EARLY && sb()) DS_EARLY.check(sb()).then(function () { if (open()) H().render(); }); } catch (e) {}
    if (BOOT || !open() || !on()) return; BOOT = true; rebase();
    setTimeout(pull, 600); setInterval(function () { if (!document.hidden) pull(); }, 60000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) pull(); });
  }
  window.addEventListener('ds-early', function () { try { H().render(); } catch (e) {} });

  /* ---------- 설정 탭 카드 ---------- */
  function box() {
    if (!open()) return '<span class="bb-note" style="padding:0 4px" data-ds-new="2026-11-27">어르신 기록은 이 기기에만 저장되며 서버로 보내지 않습니다. 2026년 12월 28일부터는 따로 동의하시면 계정에 저장해 가족과 함께 보실 수 있습니다.</span>';
    if (!on()) return '<div class="card" style="gap:8px" data-ds-new="' + SYNC_FROM + '"><b style="font-size:15px">계정 저장 · 가족과 함께 쓰기 (선택)</b><span class="sub">켜면 다른 기기에서도 보고, 연결한 가족과 함께 기록할 수 있습니다. 켜지 않아도 지금처럼 이 기기에서 쓰실 수 있습니다.</span><button type="button" class="btn sp" data-snsync="on">자세히 보고 켜기</button></div>';
    setTimeout(shareLoad, 0);
    var scBox = window.DS_SC && DS_SC.open() && !(meta().sync && meta().sync.sc) && (meta().ppl || []).some(function (p) { return DS_SC.on(p.sc); }) ? '<div class="card" style="gap:8px" data-ds-new="2026-12-29"><b style="font-size:15px">특별한 돌봄 기록도 함께 저장 (선택)</b><span class="sub">행동 · 발작 · 교대 인계 같은 특별한 돌봄 기록은 따로 동의하신 뒤에만 계정에 저장하고 가족과 함께 봅니다.</span><button type="button" class="btn sp" data-snsync="sc">자세히 보고 켜기</button></div>' : '';
    return scBox + '<div class="card" style="gap:8px"><b style="font-size:15px">계정 저장 켜짐</b><span class="sub">' + esc(SY.err || '이 기기와 계정에 함께 저장됩니다.') + '</span><div id="snShare"><span class="sub">함께 쓰는 사람을 불러오는 중입니다</span></div><button type="button" class="bb-del" data-snsync="off" style="color:var(--u-mid);font-weight:600;font-size:13.5px;align-self:center;background:none;border:0;min-height:44px;cursor:pointer;font-family:inherit">계정 저장 끄기</button><span class="bb-note" style="text-align:center;margin-top:-6px">끄면 계정의 어르신 기록을 지우며, 이 기기의 기록은 그대로입니다.</span></div>';
  }
  function consent() {
    var ck = function (id, title, body) { return '<label class="ck" style="align-items:flex-start;gap:10px"><input type="checkbox" id="' + id + '" style="margin-top:4px"><span style="display:flex;flex-direction:column;gap:4px"><b style="font-size:14.5px">' + title + '</b><span class="sub" style="font-size:13px;line-height:1.6">' + body + '</span></span></label>'; };
    H().sheet('어르신 기록 저장 · 함께 쓰기', '<span class="sub">세 가지에 모두 동의하시면 어르신 기록을 계정에도 저장합니다. 동의하지 않아도 이 기기에서 지금처럼 쓰실 수 있습니다. 자세한 내용은 <a class="lnk" href="/policies/privacy.html" target="_blank" rel="noopener">개인정보 처리방침</a> 「3-4. 어르신 돌봄 기록 저장」에 있습니다.</span>'
      + ck('snC1', '[필수] 어르신 기록 저장을 위한 개인정보 수집 · 이용 동의', '저장하는 정보: 어르신 이름(호칭) · 관계 · 태어난 해 · 메모, 복용 약 이름과 시각, 식사 · 수면 · 하루 메모 · 방문 · 돌봄 일지. 목적: 계정에 저장해 여러 기기에서 보고 함께 쓰기. 보유 기간: 저장을 끄거나 회원 탈퇴할 때까지. 동의를 거부할 수 있으며, 거부해도 이 기기 저장으로 계속 쓰실 수 있습니다.')
      + ck('snC2', '[필수] 건강에 관한 정보(민감정보) 처리 동의', '저장하는 정보: 복약 기록, 병원 일정(병원 · 진료과 · 진료비), 혈압 · 맥박 · 혈당 · 체중. 목적과 보유 기간은 위와 같으며, 광고 · 분석 · AI 학습에 쓰지 않고 운영자도 관리 화면에서 열어 볼 수 없습니다. 동의를 거부할 수 있습니다.')
      + ck('snC3', '[필수] 어르신께 알림', '어르신께 기록을 계정에 저장하고 가족과 함께 본다는 것을 알려 드렸고, 어르신이 동의하셨습니다.')
      + '<button type="button" class="btn sp" data-snsync="go">동의하고 켜기</button>');
  }
  /* 특별한 돌봄 기록 저장 동의(2026-11-28 · 시행 DS_SC.FROM) — 처리방침 「3-4」 특별한 돌봄 줄 */
  function scConsent() {
    H().sheet('특별한 돌봄 기록 저장', '<span class="sub">특별한 돌봄 기록은 건강 · 장애에 관한 정보일 수 있어 따로 동의를 받습니다. 동의하지 않아도 이 기기에서 지금처럼 쓰실 수 있고, 다른 어르신 기록의 계정 저장도 그대로입니다. 자세한 내용은 <a class="lnk" href="/policies/privacy.html" target="_blank" rel="noopener">개인정보 처리방침</a> 「3-4」에 있습니다.</span>'
      + '<label class="ck" style="align-items:flex-start;gap:10px"><input type="checkbox" id="scC1" style="margin-top:4px"><span style="display:flex;flex-direction:column;gap:4px"><b style="font-size:14.5px">[선택] 특별한 돌봄 기록(민감정보) 저장 · 함께 쓰기 동의</b><span class="sub" style="font-size:13px;line-height:1.6">저장하는 정보: 특별한 돌봄을 켰는지, 고른 살필 것과 직접 추가한 이름, 행동 · 발작 · 교대 인계 · 재활 · 치료 · 보조기기 · 의사소통 · 식사 도움 · 직접 추가한 기록. 목적: 계정에 저장해 여러 기기와 함께 쓰는 가족이 보기. 보유 기간: 이 동의를 끄거나 계정 저장을 끄거나 회원 탈퇴할 때까지. 광고 · 분석 · AI 학습에 쓰지 않습니다. 동의를 거부할 수 있습니다.</span></span></label>'
      + '<label class="ck" style="align-items:flex-start;gap:10px"><input type="checkbox" id="scC2" style="margin-top:4px"><span style="display:flex;flex-direction:column;gap:4px"><b style="font-size:14.5px">[선택] 당사자께 알림</b><span class="sub" style="font-size:13px;line-height:1.6">기록하는 분(당사자)께 특별한 돌봄 기록을 계정에 저장하고 함께 본다는 것을 알려 드렸습니다.</span></span></label>'
      + '<button type="button" class="btn sp" data-snsync="scgo">동의하고 켜기</button>');
  }
  function scEnable() {
    var a = document.getElementById('scC1'), b = document.getElementById('scC2');
    if (!(a && a.checked && b && b.checked)) return toast('두 가지 모두 동의해 주셔야 켤 수 있습니다');
    if (!(window.DS_SC && DS_SC.open())) return toast('아직 켤 수 없습니다');
    meta().sync.sc = { at: new Date().toISOString(), v: 'sc-2026-12-29' }; H().close(); H().commit(); toast('켰습니다. 특별한 돌봄 기록도 계정에 저장됩니다');
  }
  async function enable(btn) {
    var g = function (id) { var el = document.getElementById(id); return el && el.checked; };
    if (!(g('snC1') && g('snC2') && g('snC3'))) return toast('세 가지 모두 동의해 주셔야 켤 수 있습니다');
    var c = sb(); if (!c || !UID()) return toast('지금은 켤 수 없습니다. 잠시 뒤 다시 해 주시길 바랍니다');
    btn.disabled = true;
    try {
      rebase(); var now = new Date().toISOString();
      var r = await c.from('ds_parent_state').upsert({ user_id: UID(), payload: payload(), consent_basic_at: now, consent_health_at: now, consent_notice_at: now, consent_version: CONSENT_V, updated_at: now }, { onConflict: 'user_id' }).select('user_id');
      if (r.error) throw r.error;
      meta().sync = { on: true, at: Date.now() }; H().quiet(); H().close(); toast('켰습니다. 이제 계정에도 저장됩니다'); boot(); await pull(); H().render();
    } catch (e) { btn.disabled = false; toast('켜지 못했습니다. 잠시 뒤 다시 해 주시길 바랍니다'); }
  }
  async function disable() {
    var c = sb(); if (!c) return toast('지금은 끌 수 없습니다. 잠시 뒤 다시 해 주시길 바랍니다');
    try {
      var L = await c.rpc('ds_link_list'); (Array.isArray(L.data) ? L.data : []).forEach(function (l) { if (l && l.my && l.my.parent) c.rpc('ds_link_set_share', { p_link: l.id, p_service: 'parent', p_enabled: false, p_scope: null }); });
      var r = await c.from('ds_parent_state').delete().eq('user_id', UID()); if (r.error) throw r.error;
      meta().sync = { on: false }; H().quiet(); H().render(); toast('껐습니다. 계정에 저장된 어르신 기록을 지웠고, 이 기기의 기록은 그대로 있습니다');
    } catch (e) { toast('끄지 못했습니다. 잠시 뒤 다시 해 주시길 바랍니다'); }
  }
  async function shareLoad() {
    var bx = document.getElementById('snShare'), c = sb(); if (!bx || !c) return;
    try {
      var r = await c.rpc('ds_link_list'); if (r.error) throw r.error;
      var L = (Array.isArray(r.data) ? r.data : []).filter(function (l) { return l && l.status === 'accepted'; });
      if (!L.length) { bx.innerHTML = '<span class="sub">함께 쓸 가족을 먼저 연결해 주시길 바랍니다. 살림 「오늘」의 「우리 가족」에서 초대할 수 있습니다.</span>'; return; }
      bx.innerHTML = L.map(function (l) { var o = l.my && l.my.parent, m = o ? ((l.my_scope && l.my_scope.parent && l.my_scope.parent.mode) || 'view') : 'off';
        return '<div class="fld" style="gap:6px"><span style="font-size:14.5px;font-weight:700">' + esc(l.name || '연결한 사람') + '</span><div class="bb-seg">' + [['off', '끔'], ['view', '보기만'], ['edit', '함께 기록']].map(function (x) { return '<button type="button" data-snshm="' + x[0] + '" data-link="' + esc(l.id) + '"' + (m === x[0] ? ' class="on"' : '') + '>' + x[1] + '</button>'; }).join('') + '</div></div>'; }).join('')
        + '<span class="bb-note">끄면 그 분께 더 보이지 않으며, 그 분 기기에 이미 있는 사본은 지워지지 않습니다.</span>';
    } catch (e) { bx.innerHTML = '<span class="sub">함께 쓰는 사람을 불러오지 못했습니다</span>'; }
  }
  async function shareSet(b) {
    var c = sb(), m = b.getAttribute('data-snshm'); if (!c) return;
    try { var r = await c.rpc('ds_link_set_share', { p_link: b.getAttribute('data-link'), p_service: 'parent', p_enabled: m !== 'off', p_scope: m === 'off' ? null : { mode: m } }); if (r.error) throw r.error; toast(m === 'off' ? '함께 쓰기를 껐습니다' : m === 'edit' ? '함께 기록하도록 켰습니다' : '보기 전용으로 설정했습니다'); }
    catch (e) { toast(/NOT_YET/.test((e && e.message) || '') ? '2026년 12월 28일부터 켤 수 있습니다' : '바꾸지 못했습니다'); }
    shareLoad();
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-snsync],[data-snshm]'); if (!b || !H()) return;
    e.stopPropagation();
    if (b.hasAttribute('data-snshm')) return shareSet(b);
    var v = b.getAttribute('data-snsync');
    if (v === 'on') return consent();
    if (v === 'sc') return scConsent();
    if (v === 'scgo') return scEnable();
    if (v === 'go') return enable(b);
    if (v === 'off') { if (b.getAttribute('data-arm') !== '1') { b.setAttribute('data-arm', '1'); b.textContent = '한 번 더 누르면 끕니다'; return; } return disable(); }
  }, true);

  window.DS_SENIOR_SYNC = { box: box, changed: changed, boot: boot, open: open, on: on };
})();
