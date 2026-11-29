/* 휴대폰 캘린더에 넣기(2026-11-28 대표 「어플 기준 시스템 캘린더 — 1번만」: 가록 일정 → 휴대폰 캘린더, 한쪽 방향)
   · 가록 앱(아이폰 · 안드로이드) 안에서만 돈다 — 앱의 캘린더 기능(CapacitorCalendar)이 없으면(웹 브라우저) 아무것도 보이지 않는다.
   · 이용자가 설정에서 켤 때만: 휴대폰이 캘린더 권한을 묻고, 허락하면 휴대폰 캘린더에 「가록」 캘린더를 하나 만들어 가계부 캘린더의 일정을 넣고 계속 맞춘다.
     가록이 만든 「가록」 캘린더 밖의 일정은 읽거나 고치지 않는다. 가록 서버로 보내는 것은 없다(넣는 일은 휴대폰 안에서).
   · 넣는 내용: 제목 · 날짜 · 시각만(메모 · 금액 · 장소 · 설명은 넣지 않음).
   · 끄면 휴대폰에서 「가록」 캘린더를 지울지 묻는다(지우지 않으면 그대로 남음). 가록 안의 기록은 그대로.
   · 맞추기는 오늘부터 앞으로의 일정만(지난 일정은 건드리지 않음). 같은 내용이면 다시 쓰지 않는다. */
(function () {
  'use strict';
  if (window.DS_DEVCAL) return;
  var K = 'ds.devcal.v1';
  var plug = function () { var C = window.Capacitor; return C && C.isNativePlatform && C.isNativePlatform() && C.Plugins && C.Plugins.CapacitorCalendar; };
  function st() { try { return JSON.parse(localStorage.getItem(K) || '{}') || {}; } catch (e) { return {}; } }
  function put(v) { try { localStorage.setItem(K, JSON.stringify(v)); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function toast(m) { try { if (window.toast) return window.toast(m); } catch (e) {} var t = document.getElementById('toast'); if (t) { t.textContent = m; t.classList.add('on'); setTimeout(function () { t.classList.remove('on'); }, 2200); } }
  var last = [], busy = false, again = false, tm = 0;
  function hash(e) { return [e.t, e.d, e.time || ''].join('|'); }
  function times(e) {
    var p = e.d.split('-'), m = /^(\d{1,2}):(\d{2})/.exec(e.time || '');
    if (m) { var s = new Date(+p[0], +p[1] - 1, +p[2], +m[1], +m[2]).getTime(); return { startDate: s, endDate: s + 3600000, isAllDay: false }; }
    var a = new Date(+p[0], +p[1] - 1, +p[2]).getTime(); return { startDate: a, endDate: a + 86400000 - 60000, isAllDay: true };
  }
  async function ensureCal(P, s) {
    var L = []; try { L = ((await P.listCalendars()) || {}).result || []; } catch (e) { L = []; }
    if (s.cal && L.some(function (c) { return c.id === s.cal; })) return s.cal;
    /* 안드로이드는 계정 이름 · 소유 계정이 있어야 만들어지고, 아이폰은 iCloud 캘린더를 꺼 둔 기기에서 기본 자리에 못 만들 수 있어 다른 자리를 차례로 시도(2026-11-29 대표 「오류 발생」) */
    var base = { title: '가록', color: '#A8432F', accountName: '가록', ownerAccount: '가록' }, r = null, er = null;
    try { r = await P.createCalendar(base); } catch (e) { er = e; r = null; }
    if (!(r && r.id) && P.fetchAllCalendarSources) {
      var SR = []; try { SR = ((await P.fetchAllCalendarSources()) || {}).result || []; } catch (e) { SR = []; }
      SR.sort(function (x, y) { return (x.type === 0 ? 0 : 1) - (y.type === 0 ? 0 : 1); });   /* 이 휴대폰 안 자리 먼저 */
      for (var i = 0; i < SR.length && !(r && r.id); i++) { if (SR[i].type > 2) continue; try { r = await P.createCalendar(Object.assign({ sourceId: SR[i].id }, base)); } catch (e) { er = e; r = null; } }
    }
    if (!(r && r.id)) throw (er || new Error('no calendar'));
    s.cal = r.id; s.map = {}; put(s); return s.cal;
  }
  async function run() {
    var P = plug(), s = st(); if (!P || !s.on) return;
    if (busy) { again = true; return; } busy = true;
    var stg = 'cal';   /* 어느 단계에서 막혔는지(cal = 「가록」 캘린더 만들기 · ev = 일정 넣기) — 실패 글을 단계마다 다르게 보여 줌(2026-11-29 같은 아이폰에서 다시 실패) */
    try {
      var cal = await ensureCal(P, s); if (!cal) throw new Error('no calendar');
      stg = 'ev';
      var map = s.map || {}, want = {};
      last.forEach(function (e) { want[e.uid] = e; });
      for (var uid in want) {
        var e = want[uid], h = hash(e), m = map[uid], tt = times(e);
        if (m && m.h === h) continue;
        if (m && m.id) { try { await P.modifyEvent(Object.assign({ id: m.id, title: e.t, calendarId: cal }, tt)); map[uid] = { id: m.id, h: h, d: e.d }; continue; } catch (x) { /* 휴대폰에서 지운 일정이면 새로 넣음 */ } }
        var r = await P.createEvent(Object.assign({ title: e.t, calendarId: cal }, tt)); if (r && r.id) map[uid] = { id: r.id, h: h, d: e.d };
      }
      var today = new Date(); today.setHours(0, 0, 0, 0); var T = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
      for (var k in map) { if (want[k] || map[k].d < T) continue; try { await P.deleteEvent({ id: map[k].id }); } catch (x) {} delete map[k]; }   /* 가록에서 지우거나 바꾼 앞으로의 일정만 정리 */
      s.map = map; s.at = Date.now(); s.err = ''; s.stg = ''; put(s);
    } catch (e) { s.err = String(e && e.message || e).slice(0, 80); s.stg = stg; put(s); }
    busy = false; if (again) { again = false; run(); }
  }
  /* 실패 글: 권한 · 캘린더 만들기 · 일정 넣기를 나눠 말함(l = 카드 한 줄용 짧은 글) */
  function failTx(l) {
    var s = st();
    if (/denied|not authori|permission/i.test(s.err || '')) return l ? '캘린더 권한이 없어 넣지 못했습니다' : '캘린더 권한이 없어 휴대폰 캘린더에 넣지 못했습니다';
    if (s.stg === 'cal') return l ? '「가록」 캘린더를 만들지 못했습니다' : '휴대폰에 「가록」 캘린더를 만들지 못했습니다';
    if (s.stg === 'ev') return l ? '일정을 넣지 못했습니다' : '휴대폰 캘린더에 일정을 넣지 못했습니다';
    return l ? '넣지 못했습니다' : '휴대폰 캘린더에 넣지 못했습니다';
  }
  async function turnOn() {
    var P = plug(); if (!P) return;
    var r = null; try { r = await P.requestFullCalendarAccess(); } catch (e) { r = null; }
    if (!r || r.result !== 'granted') { toast('휴대폰 설정에서 가록의 캘린더 권한을 허용하시길 바랍니다'); return; }
    var s = st(); s.on = true; s.err = ''; put(s); last = [];
    try { if (window.DS_LEDGER_RERENDER) window.DS_LEDGER_RERENDER(); } catch (e) {}   /* 가계부가 앞으로의 일정을 다시 넘기게 */
    await new Promise(function (r) { setTimeout(r, 1800); }); await run();
    for (var i = 0; i < 80 && busy; i++) await new Promise(function (r) { setTimeout(r, 250); });
    toast(st().err ? failTx() : '휴대폰 캘린더에 넣었습니다'); refresh();
  }
  async function retry() {
    var s = st(); if (!s.on) return; var c = document.getElementById('ds-devcal'), n = c && c.querySelector('[data-dc-line]'); if (n) n.textContent = '맞추는 중입니다';
    try { if (window.DS_LEDGER_RERENDER) window.DS_LEDGER_RERENDER(); } catch (e) {}
    await new Promise(function (r) { setTimeout(r, 600); }); await run();
    for (var i = 0; i < 80 && busy; i++) await new Promise(function (r) { setTimeout(r, 250); });
    toast(st().err ? failTx() : '휴대폰 캘린더에 넣었습니다'); refresh();
  }
  async function turnOff(rm) {
    var P = plug(), s = st(); s.on = false;
    if (rm && P && s.cal) { try { await P.deleteCalendar({ id: s.cal }); } catch (e) {} s.cal = ''; s.map = {}; }
    put(s); toast(rm ? '휴대폰 캘린더에서 「가록」 캘린더를 지웠습니다' : '휴대폰 캘린더에 넣기를 껐습니다'); refresh();
  }
  function refresh() { var c = document.getElementById('ds-devcal'); if (c) c.outerHTML = card(); }
  function card() {
    if (!plug()) return '';
    var s = st(), on = !!s.on, at = s.at ? new Date(s.at) : null;
    var bad = on && !!s.err;
    var line = on ? (bad ? failTx(1) : at ? '마지막으로 맞춘 때 ' + (at.getMonth() + 1) + '.' + at.getDate() + ' ' + String(at.getHours()).padStart(2, '0') + ':' + String(at.getMinutes()).padStart(2, '0') : '맞추는 중입니다') : '가계부 일정을 휴대폰 캘린더에서도 봅니다';
    var ic = '<span aria-hidden="true" style="flex:none;width:40px;height:40px;border-radius:12px;display:grid;place-items:center;background:var(--u-soft);color:var(--u-acc)"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17"/></svg></span>';
    var B = 'flex:none;width:auto;min-height:40px;padding:0 16px;font-size:14.5px;white-space:nowrap';
    return '<div class="card" id="ds-devcal" data-fold-label="휴대폰 캘린더" data-ds-new="2026-11-28" style="gap:12px">'
      + '<div style="display:flex;align-items:center;gap:12px">' + ic + '<div style="flex:1;min-width:0"><b style="display:block;font-size:15.5px;line-height:1.3">휴대폰 캘린더에 넣기</b><div class="note" data-dc-line style="margin-top:2px' + (bad ? ';color:var(--u-err)' : '') + '">' + esc(line) + '</div></div>'
      + '<button type="button" class="btn' + (on ? ' ghost' : '') + '" data-devcal="' + (on ? 'off' : 'on') + '" style="' + B + '">' + (on ? '끄기' : '켜기') + '</button></div>'
      + (bad ? '<button type="button" class="btn" data-devcal="retry" style="min-height:44px;font-size:15px">다시 시도</button><p class="note" style="margin:0">계속 넣지 못하면 휴대폰 설정에서 가록의 캘린더 권한이 「전체 접근」인지 확인하시길 바랍니다.</p>'
        : on ? '<p class="note" style="margin:0">휴대폰 캘린더의 「가록」 캘린더에 제목 · 날짜 · 시각만 넣습니다.</p>' : '')
      + '</div>';
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-devcal]'); if (!b) return; e.preventDefault();
    var a = b.getAttribute('data-devcal');
    if (a === 'on') return turnOn();
    if (a === 'retry') return retry();
    if (a === 'off') { var c = document.getElementById('ds-devcal'); if (c && !c.querySelector('[data-devcal="rm"]')) { c.insertAdjacentHTML('beforeend', '<div class="two" style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button type="button" class="btn ghost" data-devcal="keep">일정은 남기고 끄기</button><button type="button" class="btn ghost del" data-devcal="rm">「가록」 캘린더 지우고 끄기</button></div>'); } return; }
    if (a === 'keep') return turnOff(false);
    if (a === 'rm') return turnOff(true);
  });
  document.addEventListener('visibilitychange', function () { if (!document.hidden && st().on) { clearTimeout(tm); tm = setTimeout(run, 1500); } });
  window.DS_DEVCAL = {
    on: function () { return !!plug(); },
    enabled: function () { return !!(plug() && st().on); },
    card: card,
    /* 가계부가 넘기는 앞으로의 일정: [{ uid, t, d: 'YYYY-MM-DD', time: 'HH:MM' | '' }] — 같은 목록이면 다시 쓰지 않음 */
    sync: function (list) {
      if (!plug() || !st().on || !Array.isArray(list)) return;
      var L = list.filter(function (e) { return e && e.uid && e.t && /^\d{4}-\d{2}-\d{2}$/.test(e.d); }).slice(0, 500), sig = JSON.stringify(L);
      if (sig === JSON.stringify(last)) return; last = L; clearTimeout(tm); tm = setTimeout(run, 1500);
    }
  };
})();
