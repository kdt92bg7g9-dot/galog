/* 가록 — 한 번에 등록(함께 처리하기) 공통 엔진 (2026-11-26 대표 지시 「한 번 등록할 때 이어지는 곳까지 사용자 선택 하에 한 번에」)
   · 기록 창 안에 「함께 처리하기」 목록을 붙입니다. 줄마다 체크로 켜고 끄며, 저장 단추를 누를 때 체크된 곳만 함께 남깁니다.
   · 이용자가 저장을 누르기 전에는 아무 곳에도 남기지 않습니다. 남긴 곳마다 되돌리기 · 실패한 곳은 다시 남기기가 있습니다.
   · 다른 서비스로 넘기는 정보는 금액 · 날짜 · 뭉뚱그린 이름(「병원 예약」 등)만 — 진료 내용 · 증상 · 약 이름은 원래 기록에만 남깁니다.
   · 고른 것은 이 기기에 기억해(ds.chain.v1) 다음 같은 기록에서 그대로 골라 둡니다(「다음에도 이대로 고르기」를 끄면 기억하지 않음).
   · 쓰는 곳: 반려동물 진료 · 접종 · 미용(pet/js/chain.js), 육아 병원 · 접종 · 예비 엄마 진료(baby/app.js). 되돌리기: 화면에서 이 파일을 빼면 예전처럼 동작합니다. */
(function () {
  'use strict';
  if (window.DS_CHAIN) return;
  var KEY = 'ds.chain.v1';
  var cur = {};   /* 지금 열린 창의 선택: cur[flow] = { k: { on: bool, v: { 이름: 값 } } } */
  var spec = {};  /* spec[flow] = [줄 정의] */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function mem() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } }
  function memSet(m) { try { localStorage.setItem(KEY, JSON.stringify(m)); } catch (e) {} }
  function num(s) { var n = Number(String(s == null ? '' : s).replace(/[^0-9]/g, '')); return Number.isSafeInteger(n) && n > 0 ? n : 0; }
  var EN = function () { return window.DS_LANG === 'en'; };
  function won(n) { return EN() ? '₩' + Number(n || 0).toLocaleString('en-US') : Number(n || 0).toLocaleString('ko-KR') + '원'; }
  function p2(n) { return String(n).padStart(2, '0'); }
  function ymd(d) { return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
  function addDays(k, n) { var d = new Date((k || ymd(new Date())) + 'T00:00:00'); d.setDate(d.getDate() + n); return ymd(d); }
  function mdLabel(k) { if (!/^\d{4}-\d{2}-\d{2}$/.test(k || '')) return ''; var d = new Date(k + 'T00:00:00'); if (EN()) { try { return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }); } catch (e) {} } return (d.getMonth() + 1) + '월 ' + d.getDate() + '일(' + ['일', '월', '화', '수', '목', '금', '토'][d.getDay()] + ')'; }
  function uuid() { try { if (crypto && crypto.randomUUID) return crypto.randomUUID(); } catch (e) {} return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) { var r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }); }
  var getSb = function () { return window.__dsGateSb || (window.DS_HOME && window.DS_HOME.sb) || null; };

  /* ---------- 줄 정의 ----------
     { k, ic(글자 1~2), color, t(제목 — 함수면 값으로 계산), s(아래 줄), on(처음 체크), need(보일 조건 함수 — 창의 칸을 읽음),
       more(체크했을 때 펼쳐지는 칸의 HTML — 함수, 받는 값: 지금 값 v), def(처음 값 v), keepV(기억할 값 이름), noKeep(빈칸을 채워야 하는 줄 — 켬/끔을 기억하지 않음) } */
  function start(flow, rows) {
    spec[flow] = (rows || []).filter(function (r) { return !(window.DS_MONEY_OFF && r && r.k === 'ledger'); });   /* 지출 잠시 감춤(2026-11-28) */
    var m = mem(), mode = m.mode || 'last', pick = (m.f && m.f[flow]) || null, st = {};
    spec[flow].forEach(function (r) {
      /* 처음 고를 때(설정): last = 지난번 고른 대로(처음엔 기본값) · none = 모두 끈 채로 · all = 빈칸이 없는 곳은 모두 켠 채로 */
      var on = mode === 'none' ? false : mode === 'all' ? !r.noKeep : (pick && typeof pick[r.k] === 'boolean' ? pick[r.k] : !!r.on);
      var v = Object.assign({}, r.def || {}, (m.v && m.v[flow + '.' + r.k]) || {});
      st[r.k] = { on: on, v: v };
    });
    cur[flow] = st;
  }
  function vis(flow) { return (spec[flow] || []).filter(function (r) { try { return !r.need || r.need(); } catch (e) { return false; } }); }
  function rowHtml(flow, r) {
    var st = cur[flow][r.k], on = st.on, t = typeof r.t === 'function' ? r.t(st.v) : r.t, s = typeof r.s === 'function' ? r.s(st.v) : r.s;
    return '<div class="dsc-row' + (on ? ' on' : '') + '" data-dsc-row="' + esc(r.k) + '">'
      + '<button type="button" class="dsc-tg" data-dsc="' + esc(r.k) + '" aria-pressed="' + on + '">'
      + '<span class="dsc-ic" style="background:' + esc(r.color || 'var(--u-acc)') + '" aria-hidden="true">' + esc(r.ic || '') + '</span>'
      + '<span class="dsc-tx"><b>' + esc(t) + '</b>' + (s ? '<small>' + esc(s) + '</small>' : '') + '</span>'
      + '<span class="dsc-ck" aria-hidden="true"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg></span></button>'
      + (on && r.more ? '<div class="dsc-more">' + r.more(st.v) + '</div>' : '') + '</div>';
  }
  function inner(flow) {
    var R = vis(flow), n = R.filter(function (r) { return cur[flow][r.k].on; }).length, all = R.length && n === R.length;
    if (!R.length) return '';
    var keep = mem().keep !== false;
    var head = flow === 'pet.visit' ? '병원 기록 저장 후 이어서 남기기' : '함께 처리하기';
    var desc = flow === 'pet.visit' ? '병원 기록을 저장한 뒤 이어서 남길 항목을 확인하는 창이 열립니다. 각 항목은 저장 단추를 눌러야 추가됩니다.' : '저장할 때 체크한 곳에도 함께 남깁니다';
    return '<div class="dsc-head"><div><b>' + head + ' <span>' + n + '곳</span></b><small>' + desc + '</small></div>'
      + '<button type="button" class="dsc-all" data-dsc-all="1">' + (all ? '모두 해제' : '모두 선택') + '</button></div>'
      + R.map(function (r) { return rowHtml(flow, r); }).join('')
      + '<div class="dsc-foot"><button type="button" class="dsc-keep" data-dsc-keep="1" aria-pressed="' + keep + '"><span class="dsc-ck sm" aria-hidden="true"><svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg></span>다음에도 이대로 고르기</button>'
      + '<small>가계부 · 캘린더에는 금액 · 날짜 · 「병원 예약」 같은 이름만 넘어갑니다</small></div>';
  }
  /* 창 안에 넣을 자리. 값이 바뀌면 refresh(flow) 로 다시 그립니다 */
  function block(flow) { css(); return '<div class="dsc" data-dsc-flow="' + esc(flow) + '" data-ds-new="2026-11-26">' + (cur[flow] ? inner(flow) : '') + '</div>'; }
  function refresh(flow) {
    var el = document.querySelector('.dsc[data-dsc-flow="' + flow + '"]'); if (!el || !cur[flow]) return;
    pullVals(flow, el);
    var h = inner(flow); if (el.__dscLast === h) return;   /* 바뀐 것이 없으면 그대로(입력 중인 칸을 지우지 않게) */
    var ae = document.activeElement, fk = ae && el.contains(ae) && ae.getAttribute('data-dsc-v') ? [ae.closest('[data-dsc-row]').getAttribute('data-dsc-row'), ae.getAttribute('data-dsc-v'), ae.selectionStart] : null;
    el.innerHTML = h; el.__dscLast = h;
    if (fk) { var re = el.querySelector('[data-dsc-row="' + fk[0] + '"] [data-dsc-v="' + fk[1] + '"]'); if (re) { try { re.focus(); if (fk[2] != null && re.setSelectionRange) re.setSelectionRange(fk[2], fk[2]); } catch (e) {} } }
  }
  /* 펼친 칸의 값을 읽어 둡니다(data-dsc-v="이름") */
  function pullVals(flow, el) {
    if (!cur[flow]) return; el = el || document.querySelector('.dsc[data-dsc-flow="' + flow + '"]'); if (!el) return;
    el.querySelectorAll('[data-dsc-row]').forEach(function (row) {
      var k = row.getAttribute('data-dsc-row'), st = cur[flow][k]; if (!st) return;
      row.querySelectorAll('[data-dsc-v]').forEach(function (inp) { st.v[inp.getAttribute('data-dsc-v')] = inp.value; });
    });
  }
  /* 저장 단추를 누를 때: 보이는 줄 가운데 체크된 것과 그 값. 창이 닫히기 전에 부릅니다 */
  function collect(flow) {
    if (!cur[flow]) return {};
    pullVals(flow);
    var out = {}, m = mem(), keep = m.keep !== false, R = vis(flow);
    m.f = m.f || {}; m.v = m.v || {};
    if (keep) m.f[flow] = Object.assign(m.f[flow] || {}, {});
    R.forEach(function (r) {
      var st = cur[flow][r.k];
      if (keep) { if (!r.noKeep) m.f[flow][r.k] = st.on; var kept = {}; (r.keepV || []).forEach(function (n) { if (st.v[n] != null && st.v[n] !== '') kept[n] = st.v[n]; }); if (Object.keys(kept).length) m.v[flow + '.' + r.k] = kept; }
      if (st.on) out[r.k] = Object.assign({}, st.v);
    });
    memSet(m);
    return out;
  }
  function end(flow) { delete cur[flow]; }

  /* ---------- 누르기 ---------- */
  document.addEventListener('click', function (e) {
    var box = e.target.closest && e.target.closest('.dsc'); if (!box) return;
    var flow = box.getAttribute('data-dsc-flow'); if (!cur[flow]) return;
    var b = e.target.closest('[data-dsc]'), a = e.target.closest('[data-dsc-all]'), kp = e.target.closest('[data-dsc-keep]'), ch = e.target.closest('[data-dsc-set]');
    if (b) { e.preventDefault(); pullVals(flow, box); var st = cur[flow][b.getAttribute('data-dsc')]; if (st) st.on = !st.on; refresh(flow); }
    else if (a) { e.preventDefault(); pullVals(flow, box); var R = vis(flow), all = R.every(function (r) { return cur[flow][r.k].on; }); R.forEach(function (r) { cur[flow][r.k].on = !all; }); refresh(flow); }
    else if (kp) { e.preventDefault(); var m = mem(); m.keep = m.keep === false; memSet(m); refresh(flow); }
    else if (ch) {   /* 칩: data-dsc-set="줄:이름:값" */
      e.preventDefault(); pullVals(flow, box);
      var p = ch.getAttribute('data-dsc-set').split(':'), st2 = cur[flow][p[0]]; if (st2) { st2.v[p[1]] = p.slice(2).join(':'); refresh(flow); }
    }
  });
  /* 창의 다른 칸(금액 등)이 바뀌면 보일 줄 · 금액을 다시 셉니다 */
  var tm = null;
  document.addEventListener('input', function (e) {
    if (e.target.closest && e.target.closest('.dsc')) { if (e.target.hasAttribute('data-dsc-comma')) { var n = num(e.target.value); e.target.value = n ? n.toLocaleString('ko-KR') : ''; } return; }
    clearTimeout(tm); tm = setTimeout(function () { Object.keys(cur).forEach(refresh); }, 120);
  }, true);
  document.addEventListener('change', function (e) {
    if (e.target.closest && e.target.closest('.dsc')) return;
    Object.keys(cur).forEach(refresh);
  }, true);

  /* ---------- 칸 그리기 도우미 ---------- */
  function chips(k, name, list, now) {
    return '<div class="dsc-chips">' + list.map(function (x) { var on = String(now) === String(x[0]); return '<button type="button" data-dsc-set="' + esc(k + ':' + name + ':' + x[0]) + '" class="' + (on ? 'on' : '') + '" aria-pressed="' + on + '">' + esc(x[1]) + '</button>'; }).join('') + '</div>';
  }
  function input(name, val, attrs) { return '<input class="dsc-in" data-dsc-v="' + esc(name) + '" value="' + esc(val == null ? '' : val) + '" ' + (attrs || '') + '>'; }
  function label(t, h) { return '<label class="dsc-fld"><span>' + esc(t) + '</span>' + h + '</label>'; }
  var PAYS = [['card', '카드'], ['cash', '현금'], ['transfer', '계좌이체'], ['easy', '간편결제']];
  var NEXT = [['7', '1주 뒤'], ['14', '2주 뒤'], ['30', '한 달 뒤'], ['day', '직접']];
  /* 다음 날짜 고르기(1주 · 2주 · 한 달 · 직접) — v.after(칩) · v.day(직접) */
  function nextPick(k, v, base, list) {
    var L = list || NEXT;
    return chips(k, 'after', L, v.after || L[0][0]) + (v.after === 'day' ? label('날짜', input('day', v.day || '', 'type="date"')) : '');
  }
  /* 고른 날짜가 오늘보다 앞이면(지난 기록을 늦게 남길 때) 캘린더 줄 제목에 알리고, 저장 전에 막습니다(2026-11-26 검토) */
  function past(day) { return /^\d{4}-\d{2}-\d{2}$/.test(day || '') && day < ymd(new Date()); }
  function calTitle(day) { return '캘린더 · ' + (day ? mdLabel(day) + (past(day) ? ' (지난 날짜)' : '') : '날짜 고르기'); }
  function pastErr(day) { return past(day) ? '캘린더 날짜(' + mdLabel(day) + ')가 이미 지났습니다. 날짜를 다시 고르거나 캘린더 줄을 꺼 주시길 바랍니다' : ''; }
  function nextDay(v, base) {
    if (v.after === 'day') return /^\d{4}-\d{2}-\d{2}$/.test(v.day || '') ? v.day : '';
    var n = +(v.after || NEXT[0][0]); return n > 0 ? addDays(base, n) : '';
  }

  /* ---------- 남기는 곳 ---------- */
  async function uidOf(c) { try { var r = await c.auth.getSession(); return r && r.data && r.data.session && r.data.session.user ? r.data.session.user.id : null; } catch (e) { return null; } }
  /* 가계부 「나」에 지출 한 줄(가계부 화면과 같은 저장 방식) */
  async function ledger(o) {
    var c = getSb(); if (!c) throw new Error('로그인 정보를 확인하지 못했습니다');
    var amt = Math.round(+o.amount || 0); if (!(amt > 0) || amt > 100000000000) throw new Error('금액을 확인해 주시길 바랍니다');
    var day = /^\d{4}-\d{2}-\d{2}$/.test(o.date || '') ? o.date : ymd(new Date());
    var id = 'bk_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
    var row = { id: id, type: 'entry', kind: 'expense', date: day, amount: amt, category: o.cat || 'etc', createdAt: new Date().toISOString() };
    if (o.pay && PAYS.some(function (p) { return p[0] === o.pay; })) row.pay = o.pay;
    var memo = String(o.memo || '').slice(0, 80); if (memo) row.memo = memo;
    var AS = c.schema('datasmith_asset');
    var r = await AS.rpc('sync_account_changes', { ops: [{ collection: 'book', id: id, value: row, deleted: false, base: 0, change_id: uuid() }] });
    if (r.error) throw r.error;
    if (r.data && r.data.conflicts && r.data.conflicts.length) throw new Error('가계부에 같은 기록이 있어 남기지 않았습니다');
    var rev = 0; try { rev = r.data.entries['book/' + id].revision || 0; } catch (e) {}
    try { if (o.who && window.DS_WHO) DS_WHO.set(id, o.who); } catch (e) {}   /* 누구를 위한 지출(2026-11-28 — 이 기기에만) */
    return { href: '/ledger/', undo: async function () { var u = await AS.rpc('sync_account_changes', { ops: [{ collection: 'book', id: id, value: null, deleted: true, base: rev, change_id: uuid() }] }); if (u.error) throw u.error; if (u.data && u.data.conflicts && u.data.conflicts.length) throw new Error('가계부에서 이미 바뀌어 되돌리지 못했습니다. 가계부에서 직접 삭제해 주시길 바랍니다'); } };
  }
  /* 캘린더 일정 하나 */
  async function calendar(o) {
    var c = getSb(); if (!c) throw new Error('로그인 정보를 확인하지 못했습니다');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(o.day || '')) throw new Error('날짜를 골라 주시길 바랍니다');
    var row = { day: o.day, kind: 'event', title: String(o.title || '일정').slice(0, 80), body: '', at_time: o.at_time || null }, u = await uidOf(c); if (u) row.user_id = u;
    var r = await c.from('ds_calendar_items').insert(row).select('id').single();
    if (r.error) throw r.error;
    var id = r.data && r.data.id;
    return { href: '/ledger/?go=cal&day=' + o.day, undo: async function () { if (!id) return; var d = await c.from('ds_calendar_items').delete().eq('id', id); if (d.error) throw d.error; } };
  }
  /* 가계부 「계획」 할 일 하나 — 같은 이름의 계획이 있으면 거기에 잇습니다 */
  async function plan(o) {
    var c = getSb(); if (!c) throw new Error('로그인 정보를 확인하지 못했습니다');
    var title = String(o.plan || '계획').slice(0, 60), made = false, pid = null;
    var me = await uidOf(c); if (!me) throw new Error('로그인 정보를 확인하지 못했습니다');
    var q = await c.from('ds_proj').select('id,title,status').eq('user_id', me).eq('title', title).neq('status', 'archived').limit(1);   /* 내가 만든 계획에만 잇습니다(함께 쓰는 남의 계획에 넣지 않게) */
    if (q.error) throw q.error;
    if (q.data && q.data[0]) pid = q.data[0].id;
    else { var p = await c.from('ds_proj').insert({ title: title, kind: 'etc', due_on: null }).select('id').single(); if (p.error) throw p.error; pid = p.data.id; made = true; }
    var it = await c.from('ds_proj_items').insert({ proj_id: pid, type: 'task', title: String(o.task || '할 일').slice(0, 80), due_on: /^\d{4}-\d{2}-\d{2}$/.test(o.due || '') ? o.due : null, sort: 999 }).select('id').single();
    if (it.error) { if (made) { try { await c.from('ds_proj').delete().eq('id', pid); } catch (e) {} } throw it.error; }
    var iid = it.data && it.data.id;
    return { href: '/ledger/?go=plan', undo: async function () { var d = await c.from('ds_proj_items').delete().eq('id', iid); if (d.error) throw d.error; if (made) { try { await c.from('ds_proj').delete().eq('id', pid); } catch (e) {} } } };
  }

  /* ---------- 저장 뒤: 차례로 남기고 결과 카드 ---------- */
  /* tasks: [{ k, label, go: async () => ({ undo, href }) }] — 원래 기록을 저장한 다음에 부릅니다 */
  function showPending(tasks, opts) {
    css();
    var old = document.getElementById('dsc-res'); if (old) old.remove();
    var res = tasks.map(function (t) { return { t: t, status: 'pending', ok: false }; });
    var el = document.createElement('div'); el.id = 'dsc-res'; el.className = 'dsc-pending';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', '병원 기록 저장 후 이어서 남기기');
    function draw() {
      var saved = res.filter(function (r) { return r.status === 'saved'; }).length;
      var allDone = res.every(function (r) { return r.status === 'saved' || r.status === 'undone'; });
      el.innerHTML = '<div class="dsc-pending-box"><div class="dsc-rh"><div><b>' + (allDone ? '선택한 항목을 확인했습니다' : '병원 기록을 저장했습니다') + '</b><small class="dsc-pending-intro">이어 남길 기록을 하나씩 확인해 주세요. 각 저장 버튼을 누르기 전에는 추가되지 않습니다.</small></div><button type="button" class="dsc-x" data-pend="close" aria-label="닫기">✕</button></div>'
        + '<div class="dsc-pending-list">' + res.map(function (r, i) {
          var state = r.status === 'saved' ? (r.note || '저장했습니다') : r.status === 'undone' ? '되돌렸습니다' : r.status === 'saving' ? '저장하고 있습니다…' : r.status === 'undoing' ? '되돌리고 있습니다…' : r.status === 'failed' ? (r.err || '저장하지 못했습니다') : '아직 저장하지 않았습니다';
          var action = r.status === 'pending' ? '<button type="button" data-pend="save" data-i="' + i + '">저장하기</button>'
            : r.status === 'failed' ? '<button type="button" data-pend="save" data-i="' + i + '">다시 시도</button>'
            : r.status === 'saving' || r.status === 'undoing' ? '<button type="button" disabled>처리 중…</button>'
            : r.status === 'saved' ? (r.undo ? '<button type="button" data-pend="undo" data-i="' + i + '">되돌리기</button>' : '<span class="dsc-pending-done">저장 완료</span>') + (r.href ? '<a href="' + esc(r.href) + '">보기 ›</a>' : '')
            : '<span class="dsc-pending-done">건너뜀</span>';
          return '<div class="dsc-pending-row"><span class="dsc-ic sm" style="background:' + esc(r.t.color || 'var(--u-acc)') + '" aria-hidden="true">' + esc(r.t.ic || '') + '</span><span class="dsc-tx"><b>' + esc(r.t.label) + '</b><small>' + esc(state) + '</small></span><span class="dsc-pending-actions">' + action + '</span></div>';
        }).join('') + '</div><div class="dsc-pending-foot"><small>건너뛴 항목은 저장되지 않습니다. 병원 기록은 그대로 남아 있습니다.</small><button type="button" class="dsc-pending-close" data-pend="close">' + (allDone ? '닫기' : saved ? '여기까지 마치기' : '나중에') + '</button></div></div>';
    }
    draw(); document.body.appendChild(el);
    el.addEventListener('click', async function (e) {
      if (e.target === el) { el.remove(); return; }
      var b = e.target.closest && e.target.closest('[data-pend]'); if (!b) return;
      var act = b.getAttribute('data-pend'), i = +b.getAttribute('data-i'), r = res[i];
      if (act === 'close') { el.remove(); return; }
      if (!r || r.status === 'saving' || r.status === 'undoing') return;
      if (act === 'save') {
        r.status = 'saving'; draw();
        try { var out = await r.t.go(); r.status = 'saved'; r.ok = true; r.undo = out && out.undo; r.href = out && out.href; r.note = out && out.note; r.err = ''; }
        catch (er) { r.status = 'failed'; r.err = (er && er.message && /[가-힣]/.test(er.message)) ? er.message : '저장하지 못했습니다. 다시 시도해 주세요.'; }
        draw(); return;
      }
      if (act === 'undo' && r.undo) {
        r.status = 'undoing'; draw();
        try { await r.undo(); r.status = 'undone'; r.ok = false; r.undo = null; }
        catch (er2) { r.status = 'saved'; r.err = (er2 && er2.message && /[가-힣]/.test(er2.message)) ? er2.message : '되돌리지 못했습니다. 해당 서비스에서 직접 확인해 주세요.'; }
        draw();
      }
    });
    el.addEventListener('keydown', function (e) { if (e.key === 'Escape') el.remove(); });
    var first = el.querySelector('[data-pend="save"]'); if (first) try { first.focus({ preventScroll: true }); } catch (e) {}
    return res;
  }
  async function run(tasks, opts) {
    tasks = (tasks || []).filter(Boolean).filter(function (t) { return !(window.DS_MONEY_OFF && t.k === 'ledger'); });   /* 지출 잠시 감춤(2026-11-28) — 가계부 지출로 넘기기 빼기 */ if (!tasks.length) return [];
    opts = opts || {};
    if (opts.flow === 'pet.visit') return showPending(tasks, opts);
    var res = [];
    for (var i = 0; i < tasks.length; i++) {
      var t = tasks[i], r = { t: t, ok: false };
      try { var out = await t.go(); r.ok = true; r.undo = out && out.undo; r.href = out && out.href; r.note = out && out.note; }
      catch (e) { r.err = (e && e.message && /[가-힣]/.test(e.message)) ? e.message : '남기지 못했습니다'; }
      res.push(r);
    }
    show(res, opts);
    return res;
  }
  function msg(t) { try { if (typeof window.toast === 'function') return window.toast(t); } catch (e) {} }
  function show(res, opts) {
    css(); var old = document.getElementById('dsc-res'); if (old) old.remove();
    var el = document.createElement('div'); el.id = 'dsc-res'; el.setAttribute('role', 'status');
    var draw = function () {
      var okN = res.filter(function (r) { return r.ok && !r.undone; }).length, bad = res.filter(function (r) { return !r.ok; }).length;
      el.innerHTML = '<div class="dsc-rh"><b>' + (bad ? '함께 남기기 ' + okN + '곳 · 못 남김 ' + bad + '곳' : '함께 남겼습니다 · ' + okN + '곳') + '</b><button type="button" class="dsc-x" data-r="close" aria-label="닫기">✕</button></div>'
        + res.map(function (r, i) {
          var st = r.undone ? '되돌렸습니다' : r.ok ? (r.note || '') : r.err;
          return '<div class="dsc-rr' + (r.ok && !r.undone ? '' : ' off') + '"><span class="dsc-ic sm" style="background:' + esc(r.t.color || 'var(--u-acc)') + '" aria-hidden="true">' + esc(r.t.ic || '') + '</span>'
            + '<span class="dsc-tx"><b>' + esc(r.t.label) + '</b>' + (st ? '<small>' + esc(st) + '</small>' : '') + '</span>'
            + (r.ok && !r.undone ? (r.undo ? '<button type="button" data-r="undo" data-i="' + i + '">되돌리기</button>' : '') + (r.href ? '<a href="' + esc(r.href) + '">보기 ›</a>' : '')
              : r.ok && r.undone ? '' : '<button type="button" data-r="retry" data-i="' + i + '">다시 남기기</button>') + '</div>';
        }).join('') + '<small class="dsc-rf">되돌리면 그곳에 남긴 것만 지웁니다. ' + esc(opts.src || '원래 기록') + '은 그대로입니다.</small>';
    };
    draw(); document.body.appendChild(el);
    var timer = res.some(function (r) { return !r.ok; }) ? null : setTimeout(function () { if (el.isConnected && !el.matches(':hover')) el.remove(); }, 25000);   /* 못 남긴 곳이 있으면 「다시 남기기」를 누를 수 있게 저절로 닫지 않음(2026-11-26 검토) */
    el.addEventListener('click', async function (e) {
      var b = e.target.closest('[data-r]'); if (!b) return;
      var act = b.getAttribute('data-r'), r = res[+b.getAttribute('data-i')];
      if (act === 'close') { clearTimeout(timer); el.remove(); return; }
      clearTimeout(timer); b.disabled = true;
      if (act === 'undo' && r && r.undo) { try { await r.undo(); r.undone = true; } catch (er) { msg((er && er.message && /[가-힣]/.test(er.message)) ? er.message : '되돌리지 못했습니다. 그곳에서 직접 삭제해 주시길 바랍니다'); } }
      else if (act === 'retry' && r) { try { var out = await r.t.go(); r.ok = true; r.err = ''; r.undo = out && out.undo; r.href = out && out.href; } catch (er2) { r.err = (er2 && er2.message && /[가-힣]/.test(er2.message)) ? er2.message : '남기지 못했습니다'; } }
      draw();
    });
  }

  /* ---------- 저장한 뒤 한 번 묻기(다른 서비스에서 이어 쓰기) — key 마다 「괜찮습니다」 세 번이면 30일 쉼 ---------- */
  function offer(key, title, sub, yesTxt, onYes) {
    var m = mem(); m.no = m.no || {}; var nk = m.no[key] || {}; if (nk.until && Date.now() < nk.until) return;
    css(); var old = document.getElementById('dsc-res'); if (old) old.remove();
    var el = document.createElement('div'); el.id = 'dsc-res'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', title);
    el.innerHTML = '<div class="dsc-rh"><b>' + esc(title) + '</b></div><small class="dsc-rf" style="padding:0 0 10px">' + esc(sub) + '</small><div style="display:flex;gap:8px;justify-content:flex-end"><button type="button" class="dsc-ob" data-o="no">괜찮습니다</button><button type="button" class="dsc-ob y" data-o="yes">' + esc(yesTxt) + '</button></div>';
    document.body.appendChild(el);
    var tm = setTimeout(function () { if (el.isConnected) el.remove(); }, 20000);
    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-o]'); if (!b) return; clearTimeout(tm); el.remove();
      var m2 = mem(); m2.no = m2.no || {}; var n2 = m2.no[key] || {};
      if (b.getAttribute('data-o') === 'no') { n2.n = (n2.n || 0) + 1; if (n2.n >= 3) { n2 = { until: Date.now() + 30 * 864e5 }; } m2.no[key] = n2; memSet(m2); return; }
      delete m2.no[key]; memSet(m2); try { onYes(); } catch (er) {}
    });
  }
  /* ---------- 설정 카드(반려동물 · 육아 설정 화면) ---------- */
  var MODES = [['last', '지난번 선택 그대로', '기록마다 마지막에 고른 대로 체크해 둡니다'], ['none', '아무것도 고르지 않기', '기록만 저장하고, 필요할 때 직접 고릅니다'], ['all', '모두 골라 두기', '빈칸을 채울 필요가 없는 곳은 모두 체크해 둡니다']];
  function settingsHtml() {
    css(); var m = mem(), mode = m.mode || 'last', n = Object.keys(m.f || {}).length;
    return '<div class="card dsc-set" data-dsc-set-card="1" data-ds-new="2026-11-26"><b class="dsc-set-h">한 번에 등록 · 처음 고를 때</b>'
      + MODES.map(function (x) { var on = x[0] === mode; return '<button type="button" class="dsc-mode" data-dsc-mode="' + x[0] + '" aria-pressed="' + on + '"><span class="dsc-rd' + (on ? ' on' : '') + '" aria-hidden="true"></span><span class="dsc-tx"><b>' + x[1] + '</b><small>' + x[2] + '</small></span></button>'; }).join('')
      + (n ? '<button type="button" class="dsc-forget" data-dsc-forget="1">기억한 선택 지우기 · ' + n + '종류</button>' : '') + '</div>';
  }
  function paintSet() { document.querySelectorAll('[data-dsc-set-card]').forEach(function (c) { var t = document.createElement('div'); t.innerHTML = settingsHtml(); c.replaceWith(t.firstChild); }); }
  document.addEventListener('click', function (e) {
    var md = e.target.closest && e.target.closest('[data-dsc-mode]'), fg = e.target.closest && e.target.closest('[data-dsc-forget]');
    if (md) { e.preventDefault(); var m = mem(); m.mode = md.getAttribute('data-dsc-mode'); memSet(m); paintSet(); msg('「' + (MODES.filter(function (x) { return x[0] === m.mode; })[0] || MODES[0])[1] + '」으로 바꿨습니다'); }
    else if (fg) { e.preventDefault(); var m2 = mem(); delete m2.f; delete m2.v; memSet(m2); paintSet(); msg('기억한 선택을 지웠습니다'); }
  });
  function css() {
    if (document.getElementById('dsc-css')) return;
    var s = document.createElement('style'); s.id = 'dsc-css';
    s.textContent = '.dsc{margin-top:16px;padding:12px 12px 8px;border-radius:18px;background:var(--u-soft2,rgba(127,127,127,.07));border:1px solid var(--u-hair,rgba(127,127,127,.18))}.dsc:empty{display:none}'
      + '.dsc-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:2px}.dsc-head b{font-size:15px}.dsc-head b span{color:var(--u-acc)}.dsc-head small{display:block;font-size:11.5px;color:var(--u-mid);margin-top:1px}'
      + '.dsc-all{flex:none;font:inherit;font-size:12px;font-weight:700;min-height:34px;padding:0 12px;border-radius:999px;border:1px solid var(--u-hair2,rgba(127,127,127,.3));background:var(--u-surf);color:var(--u-ink);cursor:pointer}'
      + '.dsc-row{border-top:1px solid var(--u-hair,rgba(127,127,127,.18))}.dsc-tg{all:unset;box-sizing:border-box;width:100%;display:flex;align-items:center;gap:11px;padding:10px 2px;min-height:52px;cursor:pointer;-webkit-tap-highlight-color:transparent}'
      + '.dsc-row:not(.on) .dsc-tg{opacity:.6}.dsc-ic{flex:none;width:34px;height:34px;border-radius:11px;display:flex;align-items:center;justify-content:center;color:#fff;font-size:12.5px;font-weight:800}.dsc-ic.sm{width:28px;height:28px;border-radius:9px;font-size:11px}'
      + '.dsc-tx{flex:1;min-width:0}.dsc-tx b{display:block;font-size:14px;font-weight:700;line-height:1.35}.dsc-tx small{display:block;font-size:12px;color:var(--u-mid);line-height:1.45;margin-top:1px}'
      + '.dsc-ck{flex:none;width:24px;height:24px;border-radius:8px;box-sizing:border-box;border:2px solid var(--u-hair2,rgba(127,127,127,.4));display:flex;align-items:center;justify-content:center;color:transparent}.dsc-ck.sm{width:18px;height:18px;border-radius:6px}'
      + '.dsc-row.on .dsc-ck,.dsc-keep[aria-pressed="true"] .dsc-ck{background:var(--u-ink);border-color:var(--u-ink);color:var(--u-surf)}'
      + '.dsc-more{padding:0 2px 12px 45px;display:flex;flex-direction:column;gap:8px}.dsc-chips{display:flex;flex-wrap:wrap;gap:6px}.dsc-chips button{font:inherit;font-size:13px;min-height:36px;padding:0 12px;border-radius:999px;border:1px solid var(--u-hair2,rgba(127,127,127,.3));background:var(--u-surf);color:var(--u-ink);cursor:pointer}.dsc-chips button.on{background:var(--u-ink);border-color:var(--u-ink);color:var(--u-surf);font-weight:700}'
      + '#modalIn .dsc .dsc-fld,#sheet .dsc .dsc-fld,.dsc .dsc-fld{display:flex;align-items:center;gap:8px;margin:0;font-size:12.5px;color:var(--u-mid)}.dsc .dsc-fld span{flex:none;min-width:52px}.dsc .dsc-in{flex:1;width:auto;max-width:100%;min-width:0;margin:0;box-sizing:border-box;font:inherit;font-size:14px;min-height:40px;padding:0 10px;border-radius:10px;border:1px solid var(--u-hair2,rgba(127,127,127,.3));background:var(--u-surf);color:var(--u-ink)}'
      + '.dsc-foot{border-top:1px solid var(--u-hair,rgba(127,127,127,.18));padding:10px 2px 4px;display:flex;flex-direction:column;gap:4px}.dsc-foot small{font-size:11.5px;color:var(--u-mid);line-height:1.5}'
      + '.dsc-keep{all:unset;display:flex;align-items:center;gap:8px;font-size:12.5px;cursor:pointer;min-height:32px}'
      + '#dsc-res{position:fixed;left:12px;right:12px;margin:0 auto;bottom:calc(84px + env(safe-area-inset-bottom));z-index:2147482001;max-width:440px;box-sizing:border-box;padding:12px 14px 10px;border-radius:20px;background:var(--u-surf,#FFFDF8);color:var(--u-ink,#2B2622);border:1px solid var(--u-hair,rgba(127,127,127,.2));box-shadow:0 12px 34px rgba(0,0,0,.18);animation:dscIn .22s ease-out}'
      + '#dsc-res.dsc-pending{inset:0;left:0;right:0;bottom:0;max-width:none;margin:0;padding:12px 12px calc(12px + env(safe-area-inset-bottom));box-sizing:border-box;display:flex;align-items:flex-end;justify-content:center;border:0;border-radius:0;background:rgba(0,0,0,.42);box-shadow:none;animation:none}'
      + '#dsc-res .dsc-pending-box{width:min(560px,100%);max-height:86vh;overflow:auto;box-sizing:border-box;padding:16px;border:1px solid var(--u-hair);border-radius:22px;background:var(--u-surf);color:var(--u-ink)}'
      + '#dsc-res .dsc-pending-intro{display:block;font-size:12px;font-weight:400;color:var(--u-mid);margin-top:4px;line-height:1.5}'
      + '#dsc-res .dsc-pending-list{display:grid;gap:0;margin-top:8px}'
      + '#dsc-res .dsc-pending-row{display:flex;align-items:center;gap:9px;padding:12px 0;border-top:1px solid var(--u-hair)}'
      + '#dsc-res .dsc-pending-actions{display:flex;align-items:center;gap:7px;flex:none}'
      + '#dsc-res .dsc-pending-actions button,#dsc-res .dsc-pending-actions a{font:inherit;font-size:12px;font-weight:700;min-height:38px;padding:0 11px;border-radius:999px;border:1px solid var(--u-hair2);background:transparent;color:var(--u-ink);text-decoration:none;display:inline-flex;align-items:center;justify-content:center}'
      + '#dsc-res .dsc-pending-done{font-size:12px;font-weight:700;color:var(--u-acc);white-space:nowrap}'
      + '#dsc-res .dsc-pending-foot{display:flex;align-items:center;justify-content:space-between;gap:12px;border-top:1px solid var(--u-hair);padding-top:12px;margin-top:8px}'
      + '#dsc-res .dsc-pending-foot small{font-size:11px;color:var(--u-mid);line-height:1.4}'
      + '#dsc-res .dsc-pending-close{font:inherit;font-size:13px;font-weight:700;min-height:42px;padding:0 18px;border-radius:999px;border:0;background:var(--u-ink);color:var(--u-surf);white-space:nowrap}';
      + 'body:has(.modal.on) #dsc-res,body:has(#sheetWrap:not([hidden])) #dsc-res{top:calc(12px + env(safe-area-inset-top));bottom:auto}'   /* 이어서 다른 창이 열리면 그 창의 단추를 가리지 않게 위쪽으로 */
      + '@keyframes dscIn{from{opacity:0;transform:translateY(10px)}}@media (prefers-reduced-motion:reduce){#dsc-res{animation:none}}'
      + '.dsc-rh{display:flex;align-items:center;justify-content:space-between;margin-bottom:4px}.dsc-rh b{font-size:15px}.dsc-x{width:34px;height:34px;border-radius:50%;border:1px solid var(--u-hair2,rgba(127,127,127,.3));background:none;color:inherit;font-size:14px;cursor:pointer}'
      + '.dsc-rr{display:flex;align-items:center;gap:10px;padding:8px 0;border-top:1px solid var(--u-hair,rgba(127,127,127,.15))}.dsc-rr.off .dsc-tx{opacity:.6}'
      + '.dsc-rr button,.dsc-rr a{flex:none;font:inherit;font-size:12px;font-weight:700;min-height:32px;padding:0 10px;border-radius:999px;border:1px solid var(--u-hair2,rgba(127,127,127,.3));background:none;color:var(--u-ink);text-decoration:none;display:inline-flex;align-items:center;cursor:pointer}.dsc-rr a{border:0;padding:0 4px}'
      + '.dsc-rf{display:block;font-size:11.5px;color:var(--u-mid);padding-top:6px}'
      + '.dsc-ob{font:inherit;font-size:14px;font-weight:700;min-height:42px;padding:0 16px;border-radius:12px;border:1px solid var(--u-hair2,rgba(127,127,127,.3));background:none;color:var(--u-ink);cursor:pointer}.dsc-ob.y{border:0;background:var(--u-ink);color:var(--u-surf)}'
      /* 설정 카드는 어느 화면의 .card 에 들어가도 같은 모양(2026-11-26 대표 지적 — 글이 테두리에 붙고 New · 의견 단추가 잘림): 안쪽 여백 · 둥근 칸 · 고른 칸은 서비스 색 */
      + '.dsc-set{display:flex;flex-direction:column;gap:8px;margin-top:14px;padding:18px 16px 16px!important;border-radius:20px;background:var(--u-surf,#fff);border:1px solid var(--u-hair,rgba(127,127,127,.18));box-sizing:border-box;overflow:visible!important;position:relative}.dsc-set-h{font-size:15px;font-weight:800;margin:0 0 2px;padding-right:44px}'
      + '.dsc-mode{all:unset;box-sizing:border-box;width:100%;display:flex;align-items:center;gap:12px;padding:12px 14px;min-height:56px;border-radius:14px;border:1.5px solid var(--u-hair2,rgba(127,127,127,.3));background:var(--u-bg,transparent);cursor:pointer}.dsc-mode[aria-pressed=true]{border-color:var(--u-acc,var(--u-ink));background:var(--u-soft,rgba(127,127,127,.08))}.dsc-mode:focus-visible{outline:2px solid var(--u-acc,var(--u-ink));outline-offset:2px}'
      + '.dsc-rd{flex:none;width:20px;height:20px;border-radius:50%;box-sizing:border-box;border:2px solid var(--u-hair2,rgba(127,127,127,.4));display:flex;align-items:center;justify-content:center}.dsc-rd.on{border-color:var(--u-acc,var(--u-ink))}.dsc-rd.on::after{content:"";width:10px;height:10px;border-radius:50%;background:var(--u-acc,var(--u-ink))}'
      + '.dsc-forget{align-self:flex-start;margin-top:4px;font:inherit;font-size:12.5px;font-weight:700;min-height:36px;padding:0 14px;border-radius:999px;border:1px solid var(--u-hair2,rgba(127,127,127,.3));background:none;color:var(--u-ink);cursor:pointer}';
    document.head.appendChild(s);
  }

  window.DS_CHAIN = { offer: offer, settingsHtml: settingsHtml, start: start, block: block, refresh: refresh, collect: collect, end: end, run: run, ledger: ledger, calendar: calendar, plan: plan,
    chips: chips, input: input, label: label, nextPick: nextPick, nextDay: nextDay, past: past, calTitle: calTitle, pastErr: pastErr, PAYS: PAYS, num: num, won: won, mdLabel: mdLabel, addDays: addDays, ymd: ymd, setSb: function (f) { if (typeof f === 'function') getSb = f; } };
})();
