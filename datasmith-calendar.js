/* 가록 홈 캘린더 (v3.14.53)
   · 홈 위쪽 가로 캘린더: 이용 중인 서비스에 이미 있는 일정(결제일·접종 예정·경조사·운동 계획·청구 기한 등)을 하루 단위로 모아 보여 줍니다.
     각 서비스 기록은 읽기만 합니다(각 앱과 같은 방식·같은 권한). 새로 저장하는 것은 「내 일정」「메모」와 표시 설정뿐입니다(SQL 1113).
   · 서비스별 끄기 · 빠른 입력(일정) · 빠른 메모. 표가 없으면(SQL 1113 미적용) 서비스 일정만 보여 주고 입력 칸은 숨깁니다.
   · datasmith-os.js 가 준비되면(ds:home-ready) 시작합니다. 화면 말투: 합니다체. */
(function () {
  'use strict';
  if (window.__DS_CAL__) return; window.__DS_CAL__ = true;

  var ORDER = ['asset', 'pet', 'cv', 'workout', 'envelope', 'business', 'project', 'mine', 'shared'];
  var SVC = {
    asset: { l: 'A', n: 'Asset', k: '가계부', d: '#8FBFE3', c: '#2E6E99' },
    pet: { l: 'P', n: 'Pet', k: '다이어리', d: '#7FD1B9', c: '#0F4A3F' },
    cv: { l: 'C', n: 'CV', k: '이력서', d: '#C0CE7A', c: '#5F6E1E' },
    workout: { l: 'W', n: 'Workout', k: '스포츠', d: '#F0A58F', c: '#9A3D2B' },
    envelope: { l: 'E', n: 'Envelope', k: '경조사', d: '#D79AAE', c: '#94506A' },
    business: { l: 'B', n: 'Business', k: '매출·손익', d: '#E8B04B', c: '#8A5F10' },
    project: { l: '/', n: 'Project', k: '계획서', d: '#9AA6F2', c: '#3B4699' },
    mine: { l: '', n: '내 일정', d: '#C3B4F2', c: '#6E58B8' },
    shared: { l: '', n: '공유받은 일정', d: '#9AD0E0', c: '#2C6C80' }   /* 연결된 계정이 「캘린더 공유」를 켠 경우에만(SQL 1123). 보기 전용 */
  };
  /* 영어판(/en): 요일·달 이름과 날짜 순서를 영어식으로(2026-11-16) */
  var EN = /^\/en(\/|$)/.test(location.pathname);
  var MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var WD = EN ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] : ['일', '월', '화', '수', '목', '금', '토'];
  function mdEn(d) { return MN[d.getMonth()] + ' ' + d.getDate(); }
  var DAYS = 14;
  var H = null, root = null;
  var hidden = {}, prefsTable = true, mineTable = true, sharedFn = true, sharedSeen = false, mentionNames = [];   /* mentionNames: 내가 캘린더 공유를 켠 연결 계정 이름(SQL 1124). 비어 있으면 @이름 안내를 보이지 않음 */
  var start = null, sel = null, mode = 'event', busy = false;
  /* 주·월 보기(2026-11-13 대표 지시): 고른 보기는 이 기기에 기억해 다음에 들어와도 그대로 보입니다 */
  var view = 'week'; try { var v0 = localStorage.getItem('ds.cal.view'); if (v0 === 'month' || v0 === 'list') view = v0; } catch (e) {}
  function byMonth() { return view === 'month' || view === 'list'; }   /* 월·목록 보기는 한 달 단위로 움직입니다 */
  function monthGrid(d) { var f = new Date(d.getFullYear(), d.getMonth(), 1), l = new Date(d.getFullYear(), d.getMonth() + 1, 0), a = monday(f), b = addD(monday(l), 6); return { first: f, from: a, to: b }; }
  var base = [];                 // 날짜와 무관하게 한 번 읽는 것(반복·예정)
  var ranged = {};               // 기간별로 읽는 것: key → items
  var mine = {};                 // 내 일정·메모: id → row
  var loadedWin = {};
  var rem = { on: true, rh: 20, dh: 8 }, remCols = true;   // 내 일정 알림 설정(전날 시각·당일 시각, 한국 시간)

  /* ---------- 날짜 ---------- */
  function z(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()); }
  function parse(s) { var a = String(s || '').slice(0, 10).split('-'); if (a.length < 3) return null; var d = new Date(+a[0], +a[1] - 1, +a[2]); return isNaN(d.getTime()) ? null : d; }
  function addD(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  function today() { var t = new Date(); return new Date(t.getFullYear(), t.getMonth(), t.getDate()); }
  function monday(d) { var w = (d.getDay() + 6) % 7; return addD(d, -w); }
  function diff(a, b) { return Math.round((a - b) / 864e5); }
  function dLabel(d) { return EN ? WD[d.getDay()] + ', ' + mdEn(d) : (d.getMonth() + 1) + '월 ' + d.getDate() + '일 (' + WD[d.getDay()] + ')'; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function lastDay(y, m) { return new Date(y, m + 1, 0).getDate(); }
  function onDay(y, m, day) { return new Date(y, m, Math.min(day, lastDay(y, m))); }

  /* ---------- 서비스에서 읽기 (읽기 전용) ---------- */
  function ok(k) { return H.access[k] === true; }
  function push(arr, svc, date, title, meta, href) { if (date) arr.push({ svc: svc, day: ymd(date), title: title, meta: meta || '', href: href || appUrl(svc) }); }
  function appUrl(k) { return (H.urls && H.urls[k]) || '/'; }
  function safe(p, tag) { return Promise.resolve(p).catch(function (e) { try { console.warn('[cal:' + tag + ']', e && e.message || e); } catch (x) {} }); }

  function loadBase() {
    var out = [], jobs = [];
    if (ok('asset')) jobs.push(safe(H.sb.schema('datasmith_asset').from('account_sync_state').select('entries').eq('user_id', H.uid).maybeSingle().then(function (r) {
      if (r.error) throw r.error;
      var en = (r.data && r.data.entries) || {}, gone = { sold: 1, gifted: 1, traded_in: 1, returned: 1, donated: 1, disposed: 1, closed: 1, used_up: 1 };
      Object.keys(en).forEach(function (k) {
        if (k.indexOf('assets/') !== 0) return;
        var e = en[k]; if (!e || e.deleted) return;
        var a = e.value; if (!a || gone[a.status]) return;
        if (a.billingDay) out.push({ svc: 'asset', rule: 'bill', a: a });
        if (a.warrantyEndDate) push(out, 'asset', parse(a.warrantyEndDate), (a.name || '물품') + ' 보증 만료', '보증');
        if (a.contractMonths && a.useStartDate) { var s = parse(a.useStartDate); if (s) push(out, 'asset', new Date(s.getFullYear(), s.getMonth() + (+a.contractMonths), s.getDate()), (a.name || '고정비') + ' 약정 끝', '약정'); }
      });
    }), 'asset'));
    if (ok('pet')) jobs.push(safe(H.sb.schema('datasmith_pet').from('user_state').select('payload').eq('user_id', H.uid).maybeSingle().then(function (r) {
      if (r.error) throw r.error;
      var pl = r.data && r.data.payload; if (!pl) return;
      var pets = Array.isArray(pl.pets) ? pl.pets : [], st = pl.store || {}, tomb = pl.tomb || {};
      pets.forEach(function (p) {
        if (!p || !p.id || tomb['pets:' + p.id]) return;
        var b = st[p.id] || (p.id === pl.activePetId ? pl : null) || {}, nm = p.name || '반려동물';
        (Array.isArray(b.vax) ? b.vax : []).forEach(function (v) {
          if (!v || !v.date) return;
          var nx = v.nextDue ? parse(v.nextDue) : null;
          if (!nx && v.months) { var d0 = parse(v.date); if (d0) nx = new Date(d0.getFullYear(), d0.getMonth() + (+v.months), d0.getDate()); }
          push(out, 'pet', nx, nm + ' ' + (v.name || '예방접종'), '접종 예정');
        });
        (Array.isArray(b.visits) ? b.visits : []).forEach(function (v) { if (v && v.date) push(out, 'pet', parse(v.date), nm + ' 병원' + (v.reason ? ' · ' + v.reason : ''), v.hospital || '병원'); });
        /* 목욕·양치 기록(v3.15.3): 최근 400일 */
        (Array.isArray(b.grooms) ? b.grooms : []).forEach(function (g) {
          if (!g || !g.ts) return; var gd = new Date(g.ts); if (isNaN(+gd) || (Date.now() - gd) > 400 * 864e5) return;
          push(out, 'pet', gd, nm + (g.kind === 'bath' ? ' 목욕' : ' 양치'), g.kind === 'bath' ? (g.how || '목욕') : (g.tartar ? '치석 ' + g.tartar : '양치'));
        });
      });
    }), 'pet'));
    if (ok('cv')) jobs.push(safe(H.sb.schema('datasmith_cv').from('access_codes').select('label,expires_at,revoked').eq('owner_id', H.uid).eq('revoked', false).limit(200).then(function (r) {
      if (r.error) throw r.error;
      (r.data || []).forEach(function (c) { if (c.expires_at) push(out, 'cv', new Date(c.expires_at), '보기 코드 만료' + (c.label ? ' · ' + c.label : ''), '공유'); });
    }), 'cv'));
    if (ok('workout')) jobs.push(safe(H.sb.from('wk_plans').select('split').maybeSingle().then(function (r) {
      if (r.error) throw r.error;
      ((r.data && r.data.split) || []).forEach(function (x) { if (x && x.day && x.parts && x.parts.length) out.push({ svc: 'workout', rule: 'plan', wd: ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].indexOf(x.day), parts: x.parts }); });
    }), 'workout'));
    if (ok('business')) jobs.push(safe(H.sb.from('biz_fixed_costs').select('name,day_of_month,start_date,end_date,active').eq('active', true).limit(300).then(function (r) {
      if (r.error) throw r.error;
      (r.data || []).forEach(function (f) { if (f.day_of_month) out.push({ svc: 'business', rule: 'fixed', f: f }); });
    }), 'business'));
    return Promise.all(jobs).then(function () { base = out; });
  }

  function loadRange(from, to) {
    var key = ymd(from) + '_' + ymd(to); if (loadedWin[key]) return Promise.resolve();
    loadedWin[key] = 1;
    var out = [], jobs = [], a = ymd(from), b = ymd(to);
    if (ok('envelope')) jobs.push(safe(H.sb.from('envelope_entries').select('person,kind,kind_label,event_date,direction').gte('event_date', a).lte('event_date', b).limit(300).then(function (r) {
      if (r.error) throw r.error;
      var K = { wedding: '결혼', funeral: '장례', baby: '돌잔치·출산', birthday: '생신·환갑', housewarm: '집들이·개업', etc: '기타' };
      (r.data || []).forEach(function (e) { push(out, 'envelope', parse(e.event_date), String(e.person || '') + ' ' + (e.kind === 'etc' && e.kind_label ? e.kind_label : (K[e.kind] || '경조사')), e.direction === 'out' ? '보낼 경조사' : '경조사'); });
    }), 'envelope'));
    if (ok('business')) jobs.push(safe(H.sb.from('biz_bills').select('direction,title,amount,paid_amount,due_date').gte('due_date', a).lte('due_date', b).limit(300).then(function (r) {
      if (r.error) throw r.error;
      (r.data || []).forEach(function (x) { var rest = (+x.amount || 0) - (+x.paid_amount || 0); if (rest > 0) push(out, 'business', parse(x.due_date), (x.direction === 'receivable' ? '받을 돈' : '줄 돈') + (x.title ? ' · ' + x.title : ''), Math.round(rest).toLocaleString('ko-KR') + '원'); });
    }), 'business'));
    if (ok('workout')) jobs.push(safe(H.sb.from('wk_sessions').select('title,sport,parts,started_at,duration_sec').gte('started_at', from.toISOString()).lt('started_at', addD(to, 1).toISOString()).limit(300).then(function (r) {
      if (r.error) throw r.error;
      (r.data || []).forEach(function (s) { push(out, 'workout', new Date(s.started_at), s.title || (s.parts && s.parts.length ? s.parts.join('·') + ' 운동' : '운동'), s.duration_sec ? Math.round(s.duration_sec / 60) + '분 기록' : '기록'); });
    }), 'workout'));
    /* 계획서(2026-11-16 대표 지시): 마치지 않은 할 일의 기한과 계획의 목표일(D-day)을 자동으로 보여 줍니다(읽기만). 함께 계획하는 계획도 포함. 한국어판만 */
    if (ok('project')) jobs.push(safe(Promise.all([H.sb.from('ds_proj').select('id,title,due_on,status').neq('status', 'archived').limit(100),
      H.sb.from('ds_proj_items').select('proj_id,title,due_on,done,link_svc').eq('type', 'task').eq('done', false).gte('due_on', a).lte('due_on', b).limit(500)]).then(function (r) {
      if (r[0].error) throw r[0].error;
      var PJ = {}; (r[0].data || []).forEach(function (p) { PJ[p.id] = p; if (p.status === 'on' && p.due_on && p.due_on >= a && p.due_on <= b) push(out, 'project', parse(p.due_on), (p.title || '계획') + ' D-day', '계획서 목표일', '/project/'); });
      if (!r[1].error) (r[1].data || []).forEach(function (x) { var p = PJ[x.proj_id]; if (!p || x.link_svc === 'cal') return;   /* 「캘린더에 넣기」로 내 일정에 이미 넣은 할 일은 두 번 보이지 않게 */ push(out, 'project', parse(x.due_on), x.title, p.title || '계획서', '/project/'); });
    }), 'project'));
    if (mineTable) jobs.push(H.sb.from('ds_calendar_items').select(SEL()).gte('day', a).lte('day', b).order('day').limit(1000).then(function (r) {
      if (r.error && shareCol && shareMissing(r.error)) { shareCol = false; return H.sb.from('ds_calendar_items').select(SEL()).gte('day', a).lte('day', b).order('day').limit(1000).then(function (r2) { if (!r2.error) (r2.data || []).forEach(function (x) { mine[x.id] = x; }); }); }
      if (r.error && extCols && extMissing(r.error)) { extCols = false; return H.sb.from('ds_calendar_items').select(SEL()).gte('day', a).lte('day', b).order('day').limit(1000).then(function (r2) { if (!r2.error) (r2.data || []).forEach(function (x) { mine[x.id] = x; }); }); }
      if (r.error) { if (/ds_calendar_items|schema cache|PGRST20[25]|does not exist/i.test(r.error.message + ' ' + r.error.code)) { mineTable = false; return; } throw r.error; }
      (r.data || []).forEach(function (x) { mine[x.id] = x; });
    }).catch(function () {}));
    /* 연결된 계정이 공유한 일정(보기 전용). 서버 준비 전(SQL 1123 실행 전)이면 조용히 건너뜁니다 */
    if (sharedFn) jobs.push(H.sb.rpc('ds_calendar_shared', { p_from: a, p_to: b }).then(function (r) {
      if (r.error) { if (/ds_calendar_shared|schema cache|PGRST20[25]|does not exist/i.test(r.error.message + ' ' + r.error.code)) sharedFn = false; return; }
      (Array.isArray(r.data) ? r.data : []).forEach(function (x) { if (!x || !x.day || !parse(x.day)) return; sharedSeen = true; out.push({ svc: 'shared', day: ymd(parse(x.day)), title: x.title || '일정', owner: x.owner || '연결된 계정', sh: !!x.shared, meta: (x.at_time ? String(x.at_time).slice(0, 5) : '하루 종일') + (x.place ? ' · ' + x.place : ''), href: '/account.html#share' }); });
    }).catch(function () {}));
    return Promise.all(jobs).then(function () { ranged[key] = out; });
  }

  /* 화면에 보일 날짜 범위의 항목 계산 */
  function itemsFor(dayStr) {
    var d = parse(dayStr), y = d.getFullYear(), m = d.getMonth(), list = [];
    base.forEach(function (x) {
      if (x.rule === 'bill') {
        var a = x.a, cyc = a.billingCycle || 'monthly', bd = +a.billingDay;
        if (cyc === 'weekly' || !bd) return;
        if (onDay(y, m, bd).getDate() !== d.getDate()) return;
        if (cyc !== 'monthly') {
          var an = parse(a.useStartDate || a.purchaseDate); if (!an) return;
          var mm = (y - an.getFullYear()) * 12 + (m - an.getMonth()); if (mm < 0) return;
          if (cyc === 'yearly' && mm % 12) return; if (cyc === 'quarterly' && mm % 3) return;
        }
        list.push({ svc: 'asset', title: (a.name || '고정비') + ' 결제일', meta: cyc === 'yearly' ? '매년' : cyc === 'quarterly' ? '3개월마다' : '매달', href: appUrl('asset') });
      } else if (x.rule === 'plan') {
        if (x.wd === d.getDay() && d >= today()) list.push({ svc: 'workout', title: x.parts.join('·') + ' 운동', meta: '운동 계획', href: appUrl('workout') });
      } else if (x.rule === 'fixed') {
        var f = x.f, s = parse(f.start_date), e = parse(f.end_date);
        if ((s && d < s) || (e && d > e)) return;
        if (onDay(y, m, +f.day_of_month).getDate() === d.getDate()) list.push({ svc: 'business', title: (f.name || '고정비') + ' 결제일', meta: '고정비', href: appUrl('business') });
      } else if (x.day === dayStr) list.push(x);
    });
    Object.keys(ranged).forEach(function (k) { ranged[k].forEach(function (x) { if (x.day === dayStr) list.push(x); }); });
    var seen = {};
    list = list.filter(function (x) { var k = x.svc + '|' + x.title + '|' + x.meta; if (seen[k]) return false; seen[k] = 1; return true; });
    Object.keys(mine).forEach(function (id) { var r = mine[id]; if (r && r.day === dayStr) list.push({ svc: 'mine', mine: r, title: r.kind === 'memo' ? r.body : r.title, meta: r.kind === 'memo' ? '메모' : ((r.at_time ? r.at_time + (r.end_time ? '–' + r.end_time : '') : '하루 종일') + (r.place ? ' · ' + r.place : '')) }); });
    return list.filter(function (x) { return !hidden[x.svc]; }).sort(function (a, b) { return ORDER.indexOf(a.svc) - ORDER.indexOf(b.svc) || String(a.meta).localeCompare(String(b.meta)); });
  }

  /* ---------- 화면 ---------- */
  var ICON = {
    prev: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>',
    next: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>',
    filter: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg>',
    x: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    check: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
    people: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3"/><path d="M3 19c0-3 2.7-5 6-5s6 2 6 5"/><path d="M16 5.5a3 3 0 0 1 0 5.5M18 14.5c1.8.7 3 2.300 3 4.500"/></svg>',
    memo: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h14v11l-5 5H5z"/><path d="M14 20v-5h5"/></svg>'
  };
  function badge(k) {
    if (k === 'mine') return '<span class="cb mine" aria-hidden="true">' + ICON.memo + '</span>';
    if (k === 'shared') return '<span class="cb" style="color:var(--cal-shared)" aria-hidden="true">' + ICON.people + '</span>';
    /* 서비스 마크: 화면 위쪽·홈과 같은 「/ + 그림」(DS_LOGO). 내 일정은 메모 그림 */
    var lg = (window.DS_LOGO && window.DS_LOGO.bare) ? window.DS_LOGO.bare(k, 14) : '';
    return '<span class="cb" style="--sc:var(--cal-' + k + ')" aria-hidden="true">' + (lg || (SVC[k].l + '<i>/</i>')) + '</span>';
  }
  function css() {
    if (document.getElementById('ds-cal-css')) return;
    var s = document.createElement('style'); s.id = 'ds-cal-css';
    var vars = ORDER.map(function (k) { return '--cal-' + k + ':' + SVC[k].d; }).join(';'), lv = ORDER.map(function (k) { return '--cal-' + k + ':' + SVC[k].c; }).join(';');
    s.textContent = [
      '#ds-cal{' + vars + ';--cal-ac:#C3B4F2;--cal-ac-ink:#0A0A0B;margin-top:22px;background:var(--coal);border:1px solid var(--hair);border-radius:22px;padding:16px 16px 14px;box-sizing:border-box;min-width:0;color:var(--white)}',
      'html[data-theme="light"] #ds-cal{' + lv + ';--cal-ac:#6E58B8;--cal-ac-ink:#fff}',
      '#ds-cal .ch{display:flex;align-items:center;gap:8px;flex-wrap:wrap}',
      '#ds-cal .ch b{font-size:14px;font-weight:600;letter-spacing:-.01em;margin-right:auto}',
      '#ds-cal .ch b span{color:var(--mid);font-weight:500;margin-left:6px;font-size:12.5px}',
      '#ds-cal .ib{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-width:36px;height:36px;padding:0 10px;border-radius:12px;border:1px solid var(--hair);background:none;color:var(--white);font:inherit;font-size:12px;cursor:pointer}',
      '#ds-cal .ib:hover{border-color:var(--cal-ac)}',
      '#ds-cal .ib[aria-pressed="true"]{border-color:var(--cal-ac);color:var(--cal-ac)}',
      '#ds-cal .strip{display:grid;grid-template-columns:repeat(' + DAYS + ',minmax(42px,1fr));gap:4px;margin-top:12px;overflow-x:auto;scrollbar-width:none;padding:2px 1px 4px;scroll-snap-type:x mandatory}',
      '#ds-cal .strip::-webkit-scrollbar{display:none}',
      '#ds-cal .dc{scroll-snap-align:start;display:flex;flex-direction:column;align-items:center;gap:5px;padding:8px 0 9px;border-radius:14px;border:1px solid transparent;background:none;color:var(--white);font:inherit;cursor:pointer;min-height:76px;position:relative}',
      '#ds-cal .dc:hover{border-color:var(--hair)}',
      '#ds-cal .dc .w{font-size:10.5px;color:var(--mid);letter-spacing:.04em}',
      '#ds-cal .dc .n{font-size:15px;font-weight:600;line-height:1;width:28px;height:28px;display:grid;place-items:center;border-radius:50%}',
      '#ds-cal .dc.sun .w,#ds-cal .dc.sun .n{color:#E58C8C}',
      'html[data-theme="light"] #ds-cal .dc.sun .w,html[data-theme="light"] #ds-cal .dc.sun .n{color:#B23B3B}',
      '#ds-cal .dc.past .n{opacity:.55}',
      '#ds-cal .dc.today .n{box-shadow:inset 0 0 0 1.5px var(--cal-ac);color:var(--cal-ac)}',
      '#ds-cal .dc.sel{background:color-mix(in srgb,var(--cal-ac) 14%,transparent);border-color:color-mix(in srgb,var(--cal-ac) 40%,transparent)}',
      '#ds-cal .dc.sel .n{background:var(--cal-ac);color:var(--cal-ac-ink);box-shadow:none}',
      '#ds-cal .dc.mon1::before{content:attr(data-m);position:absolute;top:-1px;left:4px;font-size:9.5px;color:var(--cal-ac);font-weight:600}',
      '#ds-cal .dots{display:flex;gap:3px;height:6px;align-items:center}',
      '#ds-cal .dots i{width:6px;height:6px;border-radius:50%;background:var(--sc)}',
      '#ds-cal .dots em{font-style:normal;font-size:9px;color:var(--mid);line-height:6px}',
      '#ds-cal .ag{margin-top:10px;border-top:1px solid var(--hair);padding-top:12px}',
      '#ds-cal .ag h3{margin:0 0 8px;font-size:12.5px;font-weight:600;color:var(--mid);letter-spacing:.02em}',
      '#ds-cal .it{display:flex;align-items:center;gap:10px;min-height:44px;padding:6px 4px;border-radius:12px;text-decoration:none;color:var(--white)}',
      '#ds-cal a.it:hover{background:color-mix(in srgb,var(--white) 5%,transparent)}',
      '#ds-cal .cb{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;width:34px;height:28px;border-radius:9px;border:1px solid var(--hair);font-size:12px;font-weight:700;letter-spacing:-.02em;color:var(--white)}',
      '#ds-cal .cb i{font-style:normal;color:var(--sc);margin-left:1px}',
      '#ds-cal .cb.mine{color:var(--cal-ac)}',
      '#ds-cal .it .tx{flex:1;min-width:0;font-size:13px;line-height:1.45;word-break:keep-all;overflow-wrap:anywhere}',
      '#ds-cal .it .tx small{display:block;font-size:11px;color:var(--mid)}',
      '#ds-cal .it.done .tx{opacity:.5;text-decoration:line-through}',
      '#ds-cal .ck{flex:0 0 22px;align-self:center;width:22px;height:22px;min-height:0!important;min-width:0;box-sizing:border-box;margin:0 6px;border-radius:7px;border:1.5px solid var(--hair2,var(--mid));background:none;color:var(--cal-ac-ink);display:grid;place-items:center;cursor:pointer;padding:0}',
      '#ds-cal .ck.on{background:var(--cal-ac);border-color:var(--cal-ac)}',
      '#ds-cal .act{flex:0 0 auto;display:flex;gap:6px}',
      '#ds-cal .act .ib{min-height:40px;padding:0 12px;font-size:13px}',
      '#ds-cal .act .del{color:#E58C8C;border-color:color-mix(in srgb,#E58C8C 45%,transparent)}',
      'html[data-theme="light"] #ds-cal .act .del{color:#B23B3B;border-color:color-mix(in srgb,#B23B3B 40%,transparent)}',
      '#ds-cal .who{display:inline-block;margin-right:6px;padding:1px 7px;border-radius:999px;font-size:10.5px;font-weight:700;background:color-mix(in srgb,var(--cal-shared) 20%,transparent);color:var(--cal-shared)}',
      '#ds-cal .who.me{background:color-mix(in srgb,var(--cal-ac) 20%,transparent);color:var(--cal-ac)}',
      '#ds-cal .it.sh{border-left:3px solid var(--cal-shared);padding-left:8px}',
      '#ds-cal .it small.ro{opacity:.75;margin-top:2px}',
      '#ds-cal .vw{display:inline-flex;border:1px solid var(--hair);border-radius:12px;padding:3px;gap:2px}',
      '#ds-cal .vw button{min-height:30px;padding:0 12px;border-radius:9px;border:0;background:none;color:var(--mid);font:inherit;font-size:12.5px;font-weight:600;cursor:pointer}',
      '#ds-cal .vw button[aria-pressed="true"]{background:var(--cal-ac);color:var(--cal-ac-ink)}',
      '#ds-cal .lv{margin-top:12px;max-height:min(60vh,520px);overflow:auto;border:1px solid var(--hair);border-radius:14px}',
      '#ds-cal .lv table{width:100%;border-collapse:collapse;font-size:13.5px}',
      '#ds-cal .lv caption{text-align:left;padding:10px 12px 6px;font-size:12px;color:var(--mid)}',
      '#ds-cal .lv thead th{position:sticky;top:0;background:var(--coal,#121214);text-align:left;font-size:12px;font-weight:600;color:var(--mid);padding:8px 12px;border-bottom:1px solid var(--hair);z-index:1}',
      '#ds-cal .lv tbody th{width:64px;padding:0;vertical-align:top;border-top:1px solid var(--hair);font-weight:700}',
      '#ds-cal .lv tbody th button{display:flex;flex-direction:column;align-items:flex-start;gap:1px;width:100%;min-height:48px;padding:9px 6px 9px 12px;border:0;background:none;color:inherit;font:inherit;font-weight:700;cursor:pointer;text-align:left}',
      '#ds-cal .lv tbody th small{font-size:11.5px;font-weight:500;color:var(--mid)}#ds-cal .lv tbody th small.sun{color:#E5697A}',
      '#ds-cal .lv td{padding:9px 12px;border-top:1px solid var(--hair);border-left:3px solid var(--sc,var(--hair));word-break:keep-all;overflow-wrap:anywhere}',
      '#ds-cal .lv td b{display:block;font-weight:600}#ds-cal .lv td b.done{text-decoration:line-through;opacity:.6}#ds-cal .lv td small{display:block;margin-top:2px;font-size:12px;color:var(--mid)}',
      '#ds-cal .lv tr.past td,#ds-cal .lv tr.past th{opacity:.62}#ds-cal .lv tr.today th button{color:var(--cal-ac)}#ds-cal .lv tr.sel th button{text-decoration:underline;text-underline-offset:4px}',
      '#ds-cal .lv .empty{padding:14px 12px;margin:0}',
      '#ds-cal .mg{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:3px;margin-top:12px}',
      '#ds-cal .mg .mw{text-align:center;font-size:11px;color:var(--mid);padding:2px 0 4px}',
      '#ds-cal .mg .mw.sun{color:#E58C8C}html[data-theme="light"] #ds-cal .mg .mw.sun{color:#B23B3B}',
      '#ds-cal .md{display:flex;flex-direction:column;align-items:center;gap:4px;min-height:54px;padding:6px 0 5px;border-radius:12px;border:1px solid transparent;background:none;color:var(--white);font:inherit;cursor:pointer}',
      '#ds-cal .md .n{font-size:14px;font-weight:600;width:26px;height:26px;display:grid;place-items:center;border-radius:50%}',
      '#ds-cal .md.out{opacity:.35}',
      '#ds-cal .md.sun .n{color:#E58C8C}html[data-theme="light"] #ds-cal .md.sun .n{color:#B23B3B}',
      '#ds-cal .md.today .n{box-shadow:inset 0 0 0 1.5px var(--cal-ac);color:var(--cal-ac)}',
      '#ds-cal .md.sel{background:color-mix(in srgb,var(--cal-ac) 14%,transparent);border-color:color-mix(in srgb,var(--cal-ac) 40%,transparent)}',
      '#ds-cal .md.sel .n{background:var(--cal-ac);color:var(--cal-ac-ink);box-shadow:none}',
      '#ds-cal .empty{font-size:12.5px;color:var(--mid);padding:6px 4px 2px}',
      '#ds-cal .qa{display:flex;gap:6px;margin-top:10px;flex-wrap:wrap}',
      '#ds-cal .seg{display:inline-flex;border:1px solid var(--hair);border-radius:12px;padding:3px;gap:2px;flex:0 0 auto}',
      '#ds-cal .seg button{min-height:36px;padding:0 12px;border-radius:9px;border:0;background:none;color:var(--mid);font:inherit;font-size:12px;cursor:pointer}',
      '#ds-cal .seg button[aria-pressed="true"]{background:var(--cal-ac);color:var(--cal-ac-ink);font-weight:600}',
      '#ds-cal .qa input{flex:1 1 160px;min-width:0;min-height:44px;padding:0 14px;border-radius:12px;border:1px solid var(--hair);background:var(--bg);color:var(--white);font:inherit;font-size:13px;box-sizing:border-box}',
      '#ds-cal .qa input[type=time]{flex:0 0 112px}',
      '#ds-cal .qa input:focus{outline:none;border-color:var(--cal-ac)}',
      '#ds-cal .qa input::placeholder{color:var(--mid);opacity:1}',
      '#ds-cal{color-scheme:dark}html[data-theme="light"] #ds-cal{color-scheme:light}',
      '#ds-cal .qa .go{flex:0 0 auto;min-height:44px;padding:0 18px;border-radius:12px;border:0;background:var(--cal-ac);color:var(--cal-ac-ink);font:inherit;font-size:13px;font-weight:600;cursor:pointer}',
      '#ds-cal .qa .go:disabled{opacity:.5;cursor:default}',
      '#ds-cal .flt{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px;padding:10px;border:1px dashed var(--hair);border-radius:14px}',
      '#ds-cal .flt p{width:100%;margin:0 0 2px;font-size:11.5px;color:var(--mid)}',
      '#ds-cal .fc{display:inline-flex;align-items:center;gap:7px;min-height:36px;padding:0 12px;border-radius:18px;border:1px solid var(--hair);background:none;color:var(--white);font:inherit;font-size:12px;cursor:pointer}',
      '#ds-cal .fc i{width:8px;height:8px;border-radius:50%;background:var(--sc)}','#ds-cal .fc .fl{display:inline-flex;align-items:center}','#ds-cal .rmg{display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--mid);margin-left:6px}','#ds-cal .fc[data-rmh][aria-pressed="true"],#ds-cal .fc[data-rmd][aria-pressed="true"],#ds-cal .fc[data-rm][aria-pressed="true"]{background:var(--cal-ac);border-color:var(--cal-ac);color:var(--cal-ac-ink);font-weight:600}','#ds-cal .fc[data-rmh][aria-pressed="false"],#ds-cal .fc[data-rmd][aria-pressed="false"],#ds-cal .fc[data-rm][aria-pressed="false"]{opacity:1;text-decoration:none}','#ds-cal .flt+.flt{margin-top:8px}','#ds-cal .cb svg{display:block}',
      '#ds-cal .fc[aria-pressed="false"]{opacity:.45;text-decoration:line-through}',
      '#ds-cal .note{font-size:11px;color:var(--mid);margin-top:8px}',
      '.os-hero{display:block}',
      '@media (min-width:960px){.os-hero{display:grid;grid-template-columns:minmax(240px,300px) minmax(0,1fr);gap:28px;align-items:start}.os-hero #ds-cal{margin-top:6px}}',
      '@media (max-width:560px){#ds-cal .ch b{flex:1 1 100%;margin-bottom:2px}#ds-cal .ch .vw{margin-right:auto}}',
      /* 아이폰에서 시간 칸이 제 너비를 고집해 「저장」과 「펼치기」가 겹치던 것(2026-11-13) — 시간 칸이 줄어들 수 있게, 좁은 화면에서는 「펼치기」를 다음 줄 전체로 */
      '#ds-cal .qa input[type=time]{min-width:0;-webkit-appearance:none;appearance:none}',
      '@media (max-width:560px){#ds-cal .qa [data-more]{flex:1 1 100%;min-height:44px}}',
      '@media (max-width:560px){#ds-cal{padding:14px 12px 12px;border-radius:18px}#ds-cal .strip{grid-template-columns:repeat(' + DAYS + ',46px)}#ds-cal .qa input[type=time]{flex:1 1 100px}#ds-cal .qa .go{flex:0 0 auto}}'
    ].join('\n');
    document.head.appendChild(s);
  }

  function visibleSvcs() { return ORDER.filter(function (k) { return k === 'mine' ? mineTable : k === 'shared' ? (sharedFn && sharedSeen) : ok(k); }); }

  function render() {
    if (!root) return;
    var t = today(), days = [], i;
    for (i = 0; i < DAYS; i++) days.push(addD(start, i));
    var first = days[0], last = days[DAYS - 1];
    var mLab = EN ? (first.getMonth() === last.getMonth() ? MN[first.getMonth()] + ' ' + first.getFullYear() : MN[first.getMonth()] + ' – ' + MN[last.getMonth()]) : first.getMonth() === last.getMonth() ? first.getFullYear() + '년 ' + (first.getMonth() + 1) + '월' : (first.getMonth() + 1) + '월 – ' + (last.getMonth() + 1) + '월';
    var sd0 = parse(sel), mg = monthGrid(sd0);
    if (byMonth()) mLab = EN ? MN[sd0.getMonth()] + ' ' + sd0.getFullYear() : sd0.getFullYear() + '년 ' + (sd0.getMonth() + 1) + '월';
    /* 월 보기: 월요일부터 일요일까지 7칸, 그 달 앞뒤 날짜는 흐리게 */
    var monthH = '';
    if (view === 'month') {
      var cells = (EN ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] : ['월', '화', '수', '목', '금', '토', '일']).map(function (w, wi) { return '<span class="mw' + (wi === 6 ? ' sun' : '') + '" aria-hidden="true">' + w + '</span>'; }).join('');
      for (var md = mg.from; md <= mg.to; md = addD(md, 1)) {
        var mk = ymd(md), mit = itemsFor(mk), msv = [];
        mit.forEach(function (x) { if (msv.indexOf(x.svc) < 0) msv.push(x.svc); });
        var mcls = 'md' + (md.getMonth() !== mg.first.getMonth() ? ' out' : '') + (md.getDay() === 0 ? ' sun' : '') + (+md === +t ? ' today' : '') + (mk === sel ? ' sel' : '');
        var mdots = msv.slice(0, 3).map(function (sv) { return '<i style="--sc:var(--cal-' + sv + ')"></i>'; }).join('') + (msv.length > 3 ? '<em>+</em>' : '');
        cells += '<button type="button" class="' + mcls + '" data-day="' + mk + '" aria-label="' + esc(dLabel(md) + (mit.length ? ' · 일정 ' + mit.length + '개' : ' · 일정 없음')) + '" aria-pressed="' + (mk === sel) + '"><span class="n">' + md.getDate() + '</span><span class="dots">' + mdots + '</span></button>';
      }
      monthH = '<div class="mg" role="group" aria-label="날짜 선택">' + cells + '</div>';
    }
    /* 목록 보기(2026-11-17 대표 지시 「일정만 목록표로」): 고른 달의 일정을 날짜순 표로. 메모는 빼고 일정만. 날짜를 누르면 아래에 그날 일정이 열립니다 */
    var listH = '';
    if (view === 'list') {
      var lr = '', ln = 0;
      for (var ld = new Date(mg.first.getFullYear(), mg.first.getMonth(), 1); ld.getMonth() === mg.first.getMonth(); ld = addD(ld, 1)) {
        var lk = ymd(ld), lit = itemsFor(lk).filter(function (x) { return !(x.svc === 'mine' && x.mine && x.mine.kind === 'memo'); });
        lit.forEach(function (x, xi) {
          ln++;
          var who = x.svc === 'mine' ? (x.mine && x.mine.share === 'shared' ? '공동 일정' : '내 일정') : x.svc === 'shared' ? esc(x.owner) + '님의 일정' : esc(SVC[x.svc].k || SVC[x.svc].n);
          lr += '<tr class="' + (+ld === +t ? 'today' : '') + (lk === sel ? ' sel' : '') + (ld < t ? ' past' : '') + '">'
            + (xi ? '' : '<th scope="row" rowspan="' + lit.length + '"><button type="button" data-day="' + lk + '" aria-pressed="' + (lk === sel) + '">' + (EN ? mdEn(ld) : (ld.getMonth() + 1) + '.' + ld.getDate()) + '<small' + (ld.getDay() === 0 ? ' class="sun"' : '') + '>' + WD[ld.getDay()] + '</small></button></th>')
            + '<td style="--sc:var(--cal-' + x.svc + ')"><b' + (x.svc === 'mine' && x.mine && x.mine.done ? ' class="done"' : '') + '>' + esc(x.title) + '</b><small>' + who + (x.meta ? ' · ' + esc(x.meta) : '') + '</small></td></tr>';
        });
      }
      listH = '<div class="lv" data-ds-new="2026-11-17">' + (ln ? '<table><caption>' + esc(mLab) + ' 일정 ' + ln + '개</caption><thead><tr><th scope="col">날짜</th><th scope="col">일정</th></tr></thead><tbody>' + lr + '</tbody></table>' : '<p class="empty">' + (root.dataset.ld ? '불러오는 중입니다.' : '이 달에는 일정이 없습니다.') + '</p>') + '</div>';
    }
    var strip = days.map(function (d) {
      var k = ymd(d), it = itemsFor(k), svcs = [];
      it.forEach(function (x) { if (svcs.indexOf(x.svc) < 0) svcs.push(x.svc); });
      var cls = 'dc' + (d.getDay() === 0 ? ' sun' : '') + (d < t ? ' past' : '') + (+d === +t ? ' today' : '') + (k === sel ? ' sel' : '') + (d.getDate() === 1 ? ' mon1' : '');
      var dots = svcs.slice(0, 4).map(function (s) { return '<i style="--sc:var(--cal-' + s + ')"></i>'; }).join('') + (svcs.length > 4 ? '<em>+</em>' : '');
      var aria = dLabel(d) + (it.length ? ' · 일정 ' + it.length + '개' : ' · 일정 없음');
      return '<button type="button" class="' + cls + '" data-day="' + k + '" data-m="' + (EN ? MN[d.getMonth()] : (d.getMonth() + 1) + '월') + '" aria-label="' + esc(aria) + '" aria-pressed="' + (k === sel) + '"><span class="w">' + WD[d.getDay()] + '</span><span class="n">' + d.getDate() + '</span><span class="dots">' + dots + '</span></button>';
    }).join('');
    var sd = parse(sel), items = itemsFor(sel);
    var rows = items.map(function (x) {
      if (x.svc === 'mine') {
        var r = x.mine, done = !!r.done;
        return '<div class="it' + (done ? ' done' : '') + '">' + (r.kind === 'event' ? '<button type="button" class="ck' + (done ? ' on' : '') + '" data-done="' + r.id + '" aria-pressed="' + done + '" aria-label="' + (done ? '완료 취소' : '완료로 표시') + '">' + (done ? ICON.check : '') + '</button>' : badge('mine'))
          + '<span class="tx">' + esc(x.title) + '<small><span class="who me">' + (r.kind === 'memo' ? '내 메모' : r.share === 'shared' ? '공동 일정' : '내 일정') + '</span>' + esc(r.kind === 'memo' ? '' : x.meta) + '</small>'
          + (x.mine && x.mine.kind !== 'memo' && (x.mine.body || x.mine.url) ? '<small style="display:block;margin-top:3px;white-space:pre-wrap;opacity:.85">' + (x.mine.body ? esc(String(x.mine.body).slice(0, 200)) : '') + (x.mine.url && /^https?:\/\//i.test(x.mine.url) ? (x.mine.body ? '<br>' : '') + '<a href="' + esc(x.mine.url) + '" target="_blank" rel="noopener noreferrer" style="color:inherit;text-decoration:underline;text-underline-offset:3px">링크 열기</a>' : '') + '</small>' : '') + '</span>'
          + '<span class="act"><button type="button" class="ib" data-edit="' + r.id + '">수정</button>'
          + '<button type="button" class="ib del" data-del="' + r.id + '">삭제</button></span></div>';
      }
      if (x.svc === 'shared') return '<div class="it sh">' + badge('shared') + '<span class="tx">' + esc(x.title) + '<small><span class="who">' + esc(x.owner) + (x.sh ? '님의 공동 일정' : '님의 일정') + '</span>' + esc(x.meta) + '</small><small class="ro">' + esc(x.owner) + '님이 넣은 일정이라 여기서는 보기만 할 수 있습니다.</small></span></div>';
      return '<a class="it" href="' + esc(x.href) + '">' + badge(x.svc) + '<span class="tx">' + esc(x.title) + '<small>' + esc((SVC[x.svc].k || SVC[x.svc].n) + ' · ' + x.meta) + '</small></span></a>';
    }).join('');
    var flt = '';
    if (root.dataset.flt === '1') {
      flt = '<div class="flt" role="group" aria-label="캘린더에 보일 서비스"><p>누르면 캘린더에서 숨기거나 다시 보입니다. 기록은 그대로입니다.</p>' + visibleSvcs().map(function (k) {
        return '<button type="button" class="fc" data-tog="' + k + '" aria-pressed="' + !hidden[k] + '" style="--sc:var(--cal-' + k + ')">' + ((k !== 'mine' && k !== 'shared' && window.DS_LOGO && window.DS_LOGO.bare) ? '<span class="fl">' + window.DS_LOGO.bare(k, 13) + '</span>' : '<i></i>') + esc(SVC[k].k || SVC[k].n) + '</button>';
      }).join('') + '</div>'
        + (mineTable ? '<div class="flt" role="group" aria-label="내 일정 알림"><p>내 일정을 전날 한 번, 당일 한 번 알려 드립니다. 브라우저 알림이 켜져 있어야 받을 수 있고, 조금 늦게 올 수 있습니다.</p>'
          + '<button type="button" class="fc" data-rm="on" aria-pressed="' + rem.on + '">' + (rem.on ? '알림 켬' : '알림 끔') + '</button>'
          + (rem.on && remCols ? '<span class="rmg">전날 ' + [18, 20, 22].map(function (h) { return '<button type="button" class="fc" data-rmh="' + h + '" aria-pressed="' + (rem.rh === h) + '">' + (h - 12) + '시</button>'; }).join('') + '</span>'
            + '<span class="rmg">당일 ' + [7, 8, 9].map(function (h) { return '<button type="button" class="fc" data-rmd="' + h + '" aria-pressed="' + (rem.dh === h) + '">' + h + '시</button>'; }).join('') + '</span>' : '')
          + '</div>'
          + '<div class="flt" role="group" aria-label="캘린더 파일"><p>다른 캘린더(구글·애플·네이버 등)에서 내보낸 .ics 파일을 불러오거나, 내 일정을 .ics 파일로 내보냅니다. 반복 일정은 첫 번째 날만 들어옵니다.</p>'
          + '<button type="button" class="fc" data-ics="in">캘린더 파일 불러오기</button><button type="button" class="fc" data-ics="out">캘린더 내보내기</button></div>' : '');
    }
    /* 시간 칸은 비워 두지 않고 지금 시각으로 채워 둡니다(대표 지시 2026-11-12). 지우면 「하루 종일」로 저장됩니다. */
    var nowHM = function () { var n = new Date(); return ('0' + n.getHours()).slice(-2) + ':' + ('0' + n.getMinutes()).slice(-2); };
    /* 연·월 고르기(2026-11-12 대표 지시: 숨은 날짜 칸은 기기에 따라 열리지 않아, 직접 고르는 칸으로 바꿈) */
    var jmpH = '';
    if (root.dataset.jmp === '1') {
      var jy = sd.getFullYear(), jm = sd.getMonth() + 1, yo = '', mo = '', ty = today().getFullYear();
      for (var yy = Math.max(2000, Math.min(jy, ty) - 10); yy <= Math.min(2100, Math.max(jy, ty) + 10); yy++) yo += '<option value="' + yy + '"' + (yy === jy ? ' selected' : '') + '>' + yy + (EN ? '</option>' : '년</option>');
      for (var m2 = 1; m2 <= 12; m2++) mo += '<option value="' + m2 + '"' + (m2 === jm ? ' selected' : '') + '>' + (EN ? MN[m2 - 1] + '</option>' : m2 + '월</option>');
      var ss = 'height:40px;padding:0 10px;border-radius:10px;border:1px solid var(--hair);background:var(--ink,#0A0A0B);color:inherit;font:inherit;font-size:16px';
      jmpH = '<div class="flt" role="group" aria-label="연도와 월 고르기" style="display:flex;flex-wrap:wrap;gap:8px;align-items:center"><select id="ds-cal-jy" aria-label="연도" style="' + ss + '">' + yo + '</select><select id="ds-cal-jm" aria-label="월" style="' + ss + '">' + mo + '</select>'
        + '<input id="ds-cal-jd" type="number" inputmode="numeric" min="1" max="31" value="' + sd.getDate() + '" aria-label="일" style="' + ss + ';width:72px"><span style="font-size:13px;opacity:.8">일</span>'
        + '<button type="button" class="go" data-jgo="1" style="height:40px">이동</button><button type="button" class="ib" data-jmp="1">닫기</button></div>';
    }
    var qa = mineTable ? '<form class="qa" autocomplete="off"><span class="seg" role="group" aria-label="입력 종류"><button type="button" data-mode="event" aria-pressed="' + (mode === 'event') + '">일정</button><button type="button" data-mode="memo" aria-pressed="' + (mode === 'memo') + '">메모</button></span>'
      + ((mode === 'event' && shareCol) ? '<span class="seg" role="group" aria-label="누구의 일정"><button type="button" data-scope="mine" aria-pressed="' + (scope === 'mine') + '">내 일정</button><button type="button" data-scope="shared" aria-pressed="' + (scope === 'shared') + '">공동 일정</button></span>' : '')
      + '<input id="ds-cal-in" maxlength="' + (mode === 'memo' ? 1000 : 80) + '" placeholder="' + esc((EN ? mdEn(sd) + ' — ' : (sd.getMonth() + 1) + '월 ' + sd.getDate() + '일 ') + (mode === 'memo' ? '메모를 입력해 주시길 바랍니다' : '일정을 입력해 주시길 바랍니다')) + '" aria-label="' + (mode === 'memo' ? '빠른 메모' : '빠른 일정 입력') + '">'
      + (mode === 'event' ? '<input id="ds-cal-tm" type="time" aria-label="시간 (선택)" value="' + nowHM() + '">' : '')
      + (editId ? '<label class="ds-cal-dtw" data-ds-new="2026-11-17" style="flex:1 1 100%;display:flex;align-items:center;gap:10px;position:relative;font-size:13px;color:var(--mid)"><span style="flex:0 0 auto">날짜</span><input id="ds-cal-dt" type="date" aria-label="날짜" title="날짜를 바꾸면 그날로 옮깁니다" style="flex:1 1 auto;min-width:0;width:100%;-webkit-appearance:none;appearance:none;text-align:left"></label>' : '')   /* 한 줄을 다 쓰게(2026-11-17 대표 지적 — 날짜가 잘리고 New 표시가 겹침) */
      + '<button type="submit" class="go"' + (busy ? ' disabled' : '') + '>' + (busy ? '저장 중입니다' : editId ? '고친 내용 저장' : '저장') + '</button>'
      + (editId ? '<button type="button" class="ib" data-editx="1" style="flex:0 0 auto">수정 취소</button>' : '')
      + ((mode === 'event' && extCols) ? '<button type="button" class="ib" data-more="1" aria-expanded="' + (root.dataset.more === '1') + '" data-ds-new="2026-11-13" style="flex:0 0 auto">' + (root.dataset.more === '1' ? '접기 ▴' : '펼치기 ▾') + '</button>'
        + (root.dataset.more === '1' ? '<div class="qx" style="flex:1 1 100%;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:8px;margin-top:4px">'
          + '<label style="display:grid;gap:4px;font-size:12px;opacity:.9">끝나는 시각 (선택)<input id="ds-cal-et" type="time" aria-label="끝나는 시각"></label>'
          + '<label style="display:grid;gap:4px;font-size:12px;opacity:.9">장소 (선택)<input id="ds-cal-pl" maxlength="120" placeholder="예: 동네 동물병원" aria-label="장소"></label>'
          + '<label style="display:grid;gap:4px;font-size:12px;opacity:.9">링크 (선택)<input id="ds-cal-ur" type="url" inputmode="url" maxlength="500" placeholder="https://" aria-label="링크"></label>'
          + (editId ? '' : '<label style="display:grid;gap:4px;font-size:12px;opacity:.9">반복 (선택)<span style="display:flex;gap:6px"><select id="ds-cal-rp" aria-label="반복" style="flex:1;min-height:44px;padding:0 10px;border-radius:12px;border:1px solid var(--hair);background:var(--bg);color:var(--white);font:inherit;font-size:13px"><option value="">반복 안 함</option><option value="d">매일</option><option value="w">매주</option><option value="m">매달</option><option value="y">매년</option></select><input id="ds-cal-rn" type="number" inputmode="numeric" min="2" max="24" value="4" aria-label="반복 횟수" style="flex:0 0 72px"><span style="align-self:center;font-size:12px">번</span></span></label>')
          + '<label style="display:grid;gap:4px;font-size:12px;opacity:.9;grid-column:1/-1">설명 (선택)<textarea id="ds-cal-nt" maxlength="500" rows="2" placeholder="준비물, 참석자, 메모" aria-label="설명" style="min-height:64px;padding:10px 12px;border-radius:12px;border:1px solid var(--hair);background:var(--bg);color:var(--white);font:inherit;font-size:13px;resize:vertical;box-sizing:border-box;width:100%"></textarea></label></div>' : '') : '')
      + '</form>'
      + ((mode === 'event' && shareCol && scope === 'shared') ? '<p style="margin:8px 2px 0;font-size:12px;line-height:1.7;opacity:.85">' + (mentionNames.length ? '공동 일정은 ' + mentionNames.map(esc).join(', ') + '님께도 보이고, 저장하면 알림이 갑니다.' : '공동 일정은 「내 계정 → 함께 쓰기」에서 캘린더를 켠 분께 보이고 알림이 갑니다. 아직 켠 분이 없습니다. <a href="/account.html" style="color:inherit;text-decoration:underline">함께 쓰기 열기</a>') + '</p>' : '')
      + ((mode === 'event' && mentionNames.length) ? '<p style="margin:8px 2px 0;font-size:12px;line-height:1.7;opacity:.8">「@이름」을 입력하면 그분께 알림이 갑니다 ' + mentionNames.map(function (n) { return '<button type="button" data-men="' + esc(n) + '" style="margin:2px 4px 0 0;padding:3px 9px;border-radius:999px;border:1px solid var(--hair);background:none;color:inherit;font:inherit;font-size:12px;cursor:pointer">@' + esc(n) + '</button>'; }).join('') + '</p>' : '') : '';
    root.innerHTML = '<div class="ch"><b>일정<button type="button" class="jmp" data-jmp="1" aria-expanded="' + (root.dataset.jmp === '1') + '" aria-label="연도와 월을 골라 이동" style="display:inline-flex;align-items:center;gap:4px;cursor:pointer;background:none;border:0;padding:4px 2px;margin:0 0 0 8px;color:inherit;font:inherit;opacity:.85"><span style="text-decoration:underline;text-underline-offset:4px;text-decoration-color:rgba(127,127,127,.5)">' + esc(mLab) + ' ▾</span></button></b>'
      + '<span class="vw" role="group" aria-label="보기 방식" data-ds-new="2026-11-13"><button type="button" data-view="week" aria-pressed="' + (view === 'week') + '">주</button><button type="button" data-view="month" aria-pressed="' + (view === 'month') + '">월</button><button type="button" data-view="list" aria-pressed="' + (view === 'list') + '" aria-label="목록으로 보기">목록</button></span>'
      + '<button type="button" class="ib" data-nav="-7" aria-label="' + (byMonth() ? '이전 달' : '이전 주') + '">' + ICON.prev + '</button>'
      + '<button type="button" class="ib" data-nav="0">오늘</button>'
      + '<button type="button" class="ib" data-nav="7" aria-label="' + (byMonth() ? '다음 달' : '다음 주') + '">' + ICON.next + '</button>'
      + '<button type="button" class="ib" data-flt aria-pressed="' + (root.dataset.flt === '1') + '" aria-label="서비스별 표시 설정">' + ICON.filter + '</button></div>'
      + jmpH + flt
      + (view === 'list' ? listH : view === 'month' ? monthH : '<div class="strip" role="group" aria-label="날짜 선택">' + strip + '</div>')
      + '<div class="ag"><h3>' + esc(dLabel(sd)) + (+sd === +t ? ' · 오늘' : '') + '</h3>' + (rows || '<p class="empty">' + (root.dataset.ld ? '불러오는 중입니다.' : '이날은 일정이 없습니다.') + '</p>') + qa + '</div>';
    var se = root.querySelector('.dc.sel'); if (se && se.scrollIntoView && root.dataset.scroll !== '0') { try { var st = root.querySelector('.strip'); st.scrollLeft = Math.max(0, se.offsetLeft - st.clientWidth / 2 + se.clientWidth / 2); } catch (e) {} }

  }

  /* 일정 자세히(장소·종료 시각·링크·설명) — 서버에 칸이 있을 때만 씁니다(SQL 1132 전에는 예전 칸만) */
  var extCols = true, editId = null;   /* editId: 고치는 중인 내 일정·메모 */
  /* 내 일정 / 공동 일정(SQL 1149, 2026-11-14): 서버에 share 칸이 없으면 고르기를 보이지 않음 */
  var shareCol = true, scope = 'mine'; try { scope = localStorage.getItem('ds.cal.scope') === 'shared' ? 'shared' : 'mine'; } catch (e) {}
  function SEL() { return 'id,day,at_time,kind,title,body,done' + (extCols ? ',end_time,place,url' : '') + (shareCol ? ',share' : ''); }
  function shareMissing(e) { var m = String((e && ((e.message || '') + ' ' + (e.code || ''))) || ''); return /share/i.test(m) && /column|schema cache|PGRST204|42703/i.test(m); }
  function extMissing(e) { return /end_time|place|url/i.test(String((e && (e.message || '')) || '')) && /column|schema cache|PGRST204|42703/i.test(String((e && ((e.message || '') + ' ' + (e.code || ''))) || '')); }
  /* 이전 SQL 버전과의 호환: 선택 칸이 서버에 아직 없으면 해당 칸만 빼고 한 번 더 저장합니다.
     기본 일정·메모 저장은 선택 기능의 스키마 적용 여부 때문에 실패하지 않게 합니다. */
  function insertCalendarRows(rows, single) {
    var payload = rows.map(function (r) { var x = {}; Object.keys(r).forEach(function (k) { x[k] = r[k]; }); return x; });
    var droppedShare = false, droppedDetails = false;
    function attempt() {
      return H.sb.from('ds_calendar_items').insert(payload).select(SEL()).then(function (r) {
        if (r && r.error && shareCol && shareMissing(r.error)) {
          shareCol = false; droppedShare = true;
          payload.forEach(function (x) { delete x.share; });
          return attempt();
        }
        if (r && r.error && extCols && extMissing(r.error)) {
          extCols = false; droppedDetails = true;
          payload.forEach(function (x) { delete x.end_time; delete x.place; delete x.url; });
          return attempt();
        }
        if (r) { r._dsCalendarFallback = { share: droppedShare, details: droppedDetails }; if (single && !r.error) r.data = (r.data || [])[0] || null; }
        return r;
      });
    }
    return attempt();
  }
  function savedToast(r, normal) {
    var f = r && r._dsCalendarFallback;
    if (f && (f.share || f.details)) {
      var lost = [];
      if (f.details) lost.push('장소·종료 시각·링크');
      if (f.share) lost.push('공유 설정');
      toast(normal + ' 다만 서버에 아직 적용되지 않은 ' + lost.join('·') + '은 저장하지 못했습니다.');
    } else toast(normal);
  }
  function shareNotify(id) {   /* 공동 일정: 캘린더를 함께 쓰는 분께 알림(SQL 1149). 같은 일정·같은 분께는 한 번만 */
    H.sb.rpc('ds_calendar_share_notify', { p_item: id }).then(function (m) {
      if (!m || m.error) return;
      if (m.data > 0) toast('공동 일정을 저장하고 ' + m.data + '명에게 알렸습니다.');
      else if (m.data === -1) toast('공동 일정을 저장했습니다. 「내 계정 → 함께 쓰기」에서 캘린더를 켠 분께 보이고 알림이 갑니다.');
    }).catch(function () {});
  }
  function toast(m) { try { if (window.DS_TOAST) return window.DS_TOAST(m); } catch (e) {} var t = document.createElement('div'); t.textContent = m; t.setAttribute('role', 'status'); t.style.cssText = 'position:fixed;left:50%;bottom:calc(96px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:9500;background:var(--white);color:var(--coal);padding:10px 16px;border-radius:12px;font-size:12.5px;max-width:86vw'; document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2400); }
  function errText(e) { var m = String((e && (e.message || e.code)) || ''); if (/CAL_LIMIT/.test(m)) return '내 일정은 3,000개까지 저장할 수 있습니다.'; if (/CAL_EMPTY/.test(m)) return '내용을 입력해 주시길 바랍니다.'; if (/network|fetch|Load failed/i.test(m)) return '저장하지 못했습니다. 연결을 확인하고 다시 눌러 주시길 바랍니다.'; return '저장하지 못했습니다. 잠시 후 다시 눌러 주시길 바랍니다.'; }

  /* 날짜를 골라 그 주로 바로 이동(일정 옆 「2026년 9월 ▾」) — 2026-11-12 대표 지시 */
  function goDate(v) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v || '')) return; var d = parse(v); if (!d || isNaN(+d)) return;
    start = monday(d); sel = ymd(d); if (!editId) root.dataset.more = ''; root.dataset.ld = '1'; render();
    loadRange(addD(start, -1), addD(start, DAYS)).then(function () { delete root.dataset.ld; render(); });
    if (byMonth()) { var g0 = monthGrid(d); loadRange(addD(g0.from, -1), addD(g0.to, 1)).then(function () { render(); }); }
  }
  function go(n) {
    if (!editId) root.dataset.more = '';   /* 다른 주·달로 가면 접기 */
    if (byMonth() && n !== 0) {
      var c = parse(sel), nm = new Date(c.getFullYear(), c.getMonth() + (n > 0 ? 1 : -1), 1), tdy = today();
      sel = ymd(nm.getFullYear() === tdy.getFullYear() && nm.getMonth() === tdy.getMonth() ? tdy : nm); start = monday(parse(sel));
      root.dataset.ld = '1'; render(); var g = monthGrid(parse(sel));
      loadRange(addD(g.from, -1), addD(g.to, 1)).then(function () { delete root.dataset.ld; render(); });
      return;
    }
    if (n === 0) { start = monday(today()); sel = ymd(today()); }
    else { start = addD(start, n); var s = parse(sel); if (s < start || s > addD(start, DAYS - 1)) sel = ymd(n > 0 ? start : addD(start, DAYS - 1)); }
    root.dataset.ld = '1'; render();
    loadRange(addD(start, -1), addD(start, DAYS)).then(function () { delete root.dataset.ld; render(); });
    if (byMonth()) { var g1 = monthGrid(parse(sel)); loadRange(addD(g1.from, -1), addD(g1.to, 1)).then(function () { render(); }); }
  }
  function setView(v) {
    view = v === 'month' ? 'month' : v === 'list' ? 'list' : 'week'; try { localStorage.setItem('ds.cal.view', view); } catch (e) {}
    start = monday(parse(sel)); render();
    var g = byMonth() ? monthGrid(parse(sel)) : { from: start, to: addD(start, DAYS - 1) };
    loadRange(addD(g.from, -1), addD(g.to, 1)).then(function () { render(); });
  }

  function savePrefs() {
    var h = ORDER.filter(function (k) { return hidden[k]; });
    try { localStorage.setItem('ds.cal.hidden.' + H.uid, JSON.stringify(h)); } catch (e) {}
    if (!prefsTable) return;
    var row = { user_id: H.uid, hidden: h, updated_at: new Date().toISOString() };
    if (remCols) { row.remind = rem.on; row.remind_hour = rem.rh; row.day_hour = rem.dh; }
    H.sb.from('ds_calendar_prefs').upsert(row, { onConflict: 'user_id' }).then(function (r) {
      if (r && r.error) { if (remCols && /remind|day_hour|column/i.test(r.error.message || '')) { remCols = false; savePrefs(); return; } console.warn('[cal:prefs]', r.error.message); }
    });
  }

  /* ---------- 캘린더 파일(.ics) 내보내기·불러오기 ----------
     · 내보내기: 내 일정·메모 전부(최대 3,000개)를 표준 캘린더 파일로. 시간은 기기 시간 그대로 적습니다.
     · 불러오기: 파일의 일정을 「내 일정」에 더합니다(한 번에 500개까지, 이미 있는 같은 날·시간·제목은 건너뜀). 반복 일정은 첫 번째 날만.
       다른 시간대(TZID)가 적힌 일정은 적힌 시각 그대로 들어옵니다. 파일은 이 기기에서만 읽습니다. */
  function icsEsc(v) { return String(v == null ? '' : v).replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1'); }
  function icsUnesc(v) { return String(v == null ? '' : v).replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1'); }
  function icsFold(l) { var out = []; while (l.length > 70) { out.push(l.slice(0, 70)); l = ' ' + l.slice(70); } out.push(l); return out.join('\r\n'); }
  function icsBuild(rows) {
    var st = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z'), L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//DATASMITH//Home Calendar//KO', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:가록 내 일정'];
    rows.forEach(function (r) {
      var d = String(r.day || '').replace(/-/g, ''); if (d.length !== 8) return;
      var nx = ymd(addD(parse(r.day), 1)).replace(/-/g, ''), memo = r.kind === 'memo', t = !memo && /^\d\d:\d\d$/.test(r.at_time || '') ? r.at_time.replace(':', '') + '00' : '';
      L.push('BEGIN:VEVENT', 'UID:' + r.id + '@datasmith.co.kr', 'DTSTAMP:' + st);
      if (t && /^\d\d:\d\d$/.test(r.end_time || '') && r.end_time > r.at_time) L.push('DTSTART:' + d + 'T' + t, 'DTEND:' + d + 'T' + r.end_time.replace(':', '') + '00');
      else if (t) { var eh = Math.min(23, +t.slice(0, 2) + 1); L.push('DTSTART:' + d + 'T' + t, 'DTEND:' + d + 'T' + (eh === +t.slice(0, 2) ? '235900' : z(eh) + t.slice(2))); }
      else L.push('DTSTART;VALUE=DATE:' + d, 'DTEND;VALUE=DATE:' + nx);
      L.push(icsFold('SUMMARY:' + icsEsc(memo ? '메모: ' + String(r.body || '').split('\n')[0].slice(0, 60) : r.title)));
      if (memo || r.body) L.push(icsFold('DESCRIPTION:' + icsEsc(r.body)));
      if (!memo && r.place) L.push(icsFold('LOCATION:' + icsEsc(r.place)));
      if (!memo && r.url && /^https?:\/\//i.test(r.url)) L.push(icsFold('URL:' + r.url));
      if (r.done) L.push('STATUS:CONFIRMED', 'X-DATASMITH-DONE:1');
      L.push('END:VEVENT');
    });
    L.push('END:VCALENDAR'); return L.join('\r\n') + '\r\n';
  }
  function icsAll() { return H.sb.from('ds_calendar_items').select(SEL()).order('day').limit(3000).then(function (r) { if (r.error) throw r.error; return r.data || []; }); }
  function icsSave(rows, n, label) {
    var blob = new Blob([icsBuild(rows)], { type: 'text/calendar;charset=utf-8' }), u = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = u; a.download = '가록_내일정_' + ymd(today()) + '.ics'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 30000);
    toast(label + ' ' + n + '개를 파일로 내보냈습니다.');
  }
  /* 내보내기 범위 고르기(2026-11-12 대표 지시): 직접 넣은 것만 / 각 서비스 내역도 함께 */
  function icsExportAsk() {
    return new Promise(function (res) {
      var ov = document.createElement('div'); ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', '캘린더 내보내기 범위');
      ov.style.cssText = 'position:fixed;inset:0;z-index:9600;background:rgba(10,10,11,.72);display:flex;align-items:center;justify-content:center;padding:16px';
      var bs = 'display:block;width:100%;text-align:left;padding:14px 16px;margin-top:10px;border-radius:14px;border:1px solid rgba(127,127,127,.35);background:none;color:inherit;font:inherit;cursor:pointer';
      ov.innerHTML = '<div style="width:min(440px,100%);background:var(--surface,#17171a);color:var(--white,#F4F3EF);border:1px solid rgba(127,127,127,.3);border-radius:18px;padding:20px 18px;font-size:14px;line-height:1.6;word-break:keep-all">'
        + '<b style="font-size:17px">무엇을 내보내시겠습니까?</b>'
        + '<button type="button" data-v="mine" style="' + bs + '"><b>직접 넣은 것만</b><br><span style="opacity:.75;font-size:13px">내가 캘린더에 직접 등록한 일정과 메모 전부를 내보냅니다.</span></button>'
        + '<button type="button" data-v="all" style="' + bs + '"><b>각 서비스 내역도 함께</b><br><span style="opacity:.75;font-size:13px">직접 넣은 일정·메모에 더해, 지금 캘린더에 보이게 해 둔 서비스의 내역(접종 예정일·결제일·경조사·운동 등)을 지난 1개월부터 앞으로 12개월까지 함께 내보냅니다. 공유받은 일정은 넣지 않습니다.</span></button>'
        + '<button type="button" data-v="" style="' + bs + ';text-align:center;border-color:transparent;opacity:.8">취소</button></div>';
      ov.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b && e.target !== ov) return; ov.remove(); res(b ? b.getAttribute('data-v') : ''); });
      document.body.appendChild(ov);
    });
  }
  function icsExport() {
    icsExportAsk().then(function (v) {
      if (!v) return;
      icsAll().then(function (rows) {
        if (v === 'mine') { if (!rows.length) { toast('내보낼 내 일정이 없습니다.'); return; } icsSave(rows, rows.length, '내 일정'); return; }
        var from = addD(today(), -31), to = addD(today(), 366), before = Object.keys(ranged);
        toast('서비스 내역을 모으고 있습니다.');
        loadRange(from, to).then(function () {
          var added = Object.keys(ranged).filter(function (k) { return before.indexOf(k) < 0; }), seen = {}, svcRows = [], n = 0;
          for (var d = new Date(from); d <= to; d = addD(d, 1)) {
            itemsFor(ymd(d)).forEach(function (x) {
              if (x.svc === 'mine' || x.svc === 'shared') return;
              var k = x.svc + '|' + ymd(d) + '|' + x.title + '|' + x.meta; if (seen[k]) return; seen[k] = 1;
              svcRows.push({ id: 'svc-' + x.svc + '-' + ymd(d).replace(/-/g, '') + '-' + (n++), day: ymd(d), at_time: null, kind: 'event', title: '[' + (SVC[x.svc].k || SVC[x.svc].n) + '] ' + x.title + (x.meta ? ' · ' + x.meta : ''), body: '', done: false });
            });
          }
          added.forEach(function (k) { delete ranged[k]; delete loadedWin[k]; });   /* 내보내려고 읽은 범위는 화면에 겹쳐 보이지 않게 지웁니다 */
          render();
          var all = rows.concat(svcRows.slice(0, 3000));
          if (!all.length) { toast('내보낼 일정이 없습니다.'); return; }
          icsSave(all, all.length, '내 일정 ' + rows.length + '개와 서비스 내역 ' + Math.min(svcRows.length, 3000) + '개, 모두');
        }).catch(function (e) { toast(errText(e)); });
      }).catch(function (e) { toast(errText(e)); });
    });
  }
  function icsParse(text) {
    var lines = String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').replace(/\n[ \t]/g, '').split('\n'), ev = null, out = [], rec = 0;
    lines.forEach(function (ln) {
      if (/^BEGIN:VEVENT/i.test(ln)) { ev = {}; return; }
      if (/^END:VEVENT/i.test(ln)) {
        if (ev && ev.day && (ev.title || ev.desc)) { if (ev.rr) rec++; out.push({ day: ev.day, at_time: ev.tm || null, title: (ev.title || ev.desc.split('\n')[0]).slice(0, 80), place: (ev.loc || '').slice(0, 120), note: ev.title ? (ev.desc || '').slice(0, 500) : '', url: /^https?:\/\//i.test(ev.url || '') ? ev.url.slice(0, 500) : '', end_time: (ev.tm && ev.etm && ev.eday === ev.day && ev.etm > ev.tm) ? ev.etm : null }); }
        ev = null; return;
      }
      if (!ev) return;
      var m = /^([A-Za-z-]+)((?:;[^:]*)?):(.*)$/.exec(ln); if (!m) return;
      var k = m[1].toUpperCase(), par = m[2] || '', v = m[3];
      if (k === 'SUMMARY') ev.title = icsUnesc(v).trim();
      else if (k === 'DESCRIPTION') ev.desc = icsUnesc(v).trim();
      else if (k === 'RRULE') ev.rr = 1;
      else if (k === 'LOCATION') ev.loc = icsUnesc(v).trim();
      else if (k === 'URL') ev.url = v.trim();
      else if (k === 'DTEND') { var de = /^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)?(Z)?/.exec(v.trim()); if (de) { if (de[7]) { var ue = new Date(Date.UTC(+de[1], +de[2] - 1, +de[3], +de[4], +de[5])); ev.eday = ymd(ue); ev.etm = z(ue.getHours()) + ':' + z(ue.getMinutes()); } else { ev.eday = de[1] + '-' + de[2] + '-' + de[3]; ev.etm = de[4] + ':' + de[5]; } } }
      else if (k === 'DTSTART') {
        var d = /^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)?(Z)?)?/.exec(v.trim()); if (!d) return;
        if (!d[4] || /VALUE=DATE(?!-)/i.test(par)) { ev.day = d[1] + '-' + d[2] + '-' + d[3]; }
        else if (d[7]) { var u = new Date(Date.UTC(+d[1], +d[2] - 1, +d[3], +d[4], +d[5])); ev.day = ymd(u); ev.tm = z(u.getHours()) + ':' + z(u.getMinutes()); }
        else { ev.day = d[1] + '-' + d[2] + '-' + d[3]; ev.tm = d[4] + ':' + d[5]; }
        if (!parse(ev.day) || ev.day < '2000-01-01' || ev.day > '2100-12-31') ev.day = null;
      }
    });
    return { items: out, recurring: rec };
  }
  /* 불러오기 방식 고르기: 더하기(지금 일정은 그대로) / 대체하기(파일이 기준) — 2026-11-12 대표 지시 */
  function icsAsk(nFile, nCur) {
    return new Promise(function (res) {
      var ov = document.createElement('div'); ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', '캘린더 파일 불러오기 방식');
      ov.style.cssText = 'position:fixed;inset:0;z-index:9600;background:rgba(10,10,11,.72);display:flex;align-items:center;justify-content:center;padding:16px';
      var bs = 'display:block;width:100%;text-align:left;padding:14px 16px;margin-top:10px;border-radius:14px;border:1px solid rgba(127,127,127,.35);background:none;color:inherit;font:inherit;cursor:pointer';
      ov.innerHTML = '<div style="width:min(440px,100%);background:var(--surface,#17171a);color:var(--white,#F4F3EF);border:1px solid rgba(127,127,127,.3);border-radius:18px;padding:20px 18px;font-size:14px;line-height:1.6;word-break:keep-all">'
        + '<b style="font-size:17px">어떻게 불러오시겠습니까?</b><p style="margin:6px 0 4px;opacity:.75;font-size:13px">파일의 일정 ' + nFile + '개 · 내가 직접 넣은 일정 ' + nCur + '개</p>'
        + '<button type="button" data-v="add" style="' + bs + '"><b>추가</b><br><span style="opacity:.75;font-size:13px">지금 일정은 그대로 두고, 파일에만 있는 일정을 더합니다. 이미 있는 일정은 건너뜁니다.</span></button>'
        + '<button type="button" data-v="replace" style="' + bs + '"><b>대체하기</b><br><span style="opacity:.75;font-size:13px">내가 직접 넣은 일정만 지우고, 파일의 일정으로 바꿉니다. 각 서비스에서 온 내역(운동·투약·경조사 등)과 메모는 그대로 둡니다. 되돌릴 수 없어 한 번 더 확인합니다.</span></button>'
        + '<button type="button" data-v="" style="' + bs + ';text-align:center;border-color:transparent;opacity:.8">취소</button></div>';
      ov.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b && e.target !== ov) return; ov.remove(); res(b ? b.getAttribute('data-v') : ''); });
      document.body.appendChild(ov);
    });
  }
  function icsPick() {
    var inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.ics,text/calendar'; inp.style.display = 'none';
    inp.onchange = function () {
      var f = inp.files && inp.files[0]; inp.remove(); if (!f) return;
      if (f.size > 5 * 1048576) { toast('파일이 너무 큽니다(5MB까지).'); return; }
      var fr = new FileReader();
      fr.onload = function () {
        var p; try { p = icsParse(fr.result); } catch (e) { p = { items: [] }; }
        if (!p.items.length) { toast('불러올 일정을 찾지 못했습니다. .ics 파일인지 확인해 주시길 바랍니다.'); return; }
        icsAll().then(function (cur) {
          var curEv = cur.filter(function (r) { return r.kind === 'event'; }), curMemo = cur.length - curEv.length;
          function ins(rows, msg) {   /* 100개씩 나눠 넣습니다 */
            var done = 0, warnedFallback = false;
            (function next() {
              var part = rows.splice(0, 100); if (!part.length) { toast(msg.replace('#', done)); render(); return; }
              insertCalendarRows(part).then(function (r) {
                if (r.error) { toast((done ? done + '개까지 불러온 뒤 멈췄습니다. ' : '') + errText(r.error)); render(); return; }
                (r.data || []).forEach(function (x) { mine[x.id] = x; }); done += (r.data || []).length; if (!warnedFallback && r._dsCalendarFallback && (r._dsCalendarFallback.share || r._dsCalendarFallback.details)) { savedToast(r, '일정을 불러오고 있습니다.'); warnedFallback = true; } next();
              }).catch(function (e) { toast(errText(e)); render(); });
            })();
          }
          function row(x) { var o = { user_id: H.uid, day: x.day, kind: 'event', title: x.title, body: extCols ? (x.note || '') : '', at_time: x.at_time }; if (extCols) { o.place = x.place || null; o.url = x.url || null; o.end_time = x.end_time || null; } return o; }
          function doAdd() {   /* 더하기: 지금 일정은 그대로 두고, 파일에만 있는 일정을 더합니다 */
            var seen = {}; cur.forEach(function (r) { seen[r.day + '|' + (r.at_time || '') + '|' + (r.title || '')] = 1; });
            var add = [], dup = 0;
            p.items.forEach(function (x) { var k = x.day + '|' + (x.at_time || '') + '|' + x.title; if (seen[k]) { dup++; return; } seen[k] = 1; add.push(x); });
            var over = Math.max(0, add.length - 500); add = add.slice(0, 500);
            if (cur.length + add.length > 3000) { toast('내 일정은 3,000개까지 저장할 수 있습니다. 지금 ' + cur.length + '개가 있습니다.'); return; }
            if (!add.length) { toast('새로 더할 일정이 없습니다(' + dup + '개는 이미 있습니다).'); return; }
            if (!window.confirm('일정 ' + add.length + '개를 내 일정에 더합니다.' + (dup ? '\n이미 있는 ' + dup + '개는 건너뜁니다.' : '') + (p.recurring ? '\n반복 일정 ' + p.recurring + '개는 첫 번째 날만 들어옵니다.' : '') + (over ? '\n한 번에 500개까지라 ' + over + '개는 다음에 다시 불러와 주시길 바랍니다.' : '') + '\n\n더하시겠습니까?')) return;
            ins(add.map(row), '일정 #개를 불러왔습니다.');
          }
          function doReplace() {   /* 대체하기: 내 일정(메모 제외)을 모두 지우고 파일의 일정으로 바꿉니다 — 이용자가 직접 고르고 한 번 더 확인한 경우에만. 지우기 전에 지금 일정을 파일로 내려받아 둡니다 */
            var uq = {}, list = [];
            p.items.forEach(function (x) { var k = x.day + '|' + (x.at_time || '') + '|' + x.title; if (uq[k]) return; uq[k] = 1; list.push(x); });
            if (list.length + curMemo > 3000) { toast('내 일정은 3,000개까지 저장할 수 있습니다. 파일의 일정이 ' + list.length + '개입니다.'); return; }
            if (!window.confirm('내가 직접 넣은 일정 ' + curEv.length + '개를 지우고, 파일의 일정 ' + list.length + '개로 바꿉니다.\n각 서비스에서 온 내역과 메모는 그대로 둡니다.' + (p.recurring ? '\n반복 일정 ' + p.recurring + '개는 첫 번째 날만 들어옵니다.' : '') + '\n\n삭제한 일정은 되돌릴 수 없습니다. 삭제 전에 지금 일정을 파일(.ics)로 내려받아 둡니다.\n\n바꾸시겠습니까?')) return;
            try {   /* 지우기 전에, 방금 읽어 둔 지금 일정(메모 포함)을 그대로 파일로 내려받습니다 */
              if (cur.length) { var bb = new Blob([icsBuild(cur)], { type: 'text/calendar;charset=utf-8' }), bu = URL.createObjectURL(bb), ba = document.createElement('a'); ba.href = bu; ba.download = '가록_내일정_대체전_' + ymd(today()) + '.ics'; document.body.appendChild(ba); ba.click(); ba.remove(); setTimeout(function () { URL.revokeObjectURL(bu); }, 30000); }
            } catch (e) { if (!window.confirm('지금 일정을 파일로 내려받지 못했습니다. 그래도 바꾸시겠습니까?')) return; }
            var ids = curEv.map(function (r) { return r.id; });
            (function del() {
              var part = ids.splice(0, 100); if (!part.length) { ins(list.map(row), '내 일정을 파일의 일정 #개로 바꿨습니다.'); return; }
              H.sb.from('ds_calendar_items').delete().in('id', part).then(function (r) {
                if (r && r.error) { toast('지우는 중에 멈췄습니다. ' + errText(r.error)); render(); return; }
                part.forEach(function (id) { delete mine[id]; }); del();
              }).catch(function (e) { toast(errText(e)); render(); });
            })();
          }
          if (!curEv.length) return doAdd();
          icsAsk(p.items.length, curEv.length).then(function (v) { if (v === 'add') doAdd(); else if (v === 'replace') doReplace(); });
        }).catch(function (e) { toast(errText(e)); });
      };
      fr.readAsText(f);
    };
    document.body.appendChild(inp); inp.click();
  }
  window.DS_CAL_ICS = { build: icsBuild, parse: icsParse };   /* 시험용 */

  function bind() {
    root.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b || !root.contains(b)) return;
      if (b.dataset.day) {
        var pm = parse(sel).getMonth(); if (sel !== b.dataset.day && !editId) root.dataset.more = '';   /* 다른 날로 가면 펼친 입력 칸을 접습니다(2026-11-13) */
        sel = b.dataset.day; root.dataset.scroll = '0'; render(); delete root.dataset.scroll;
        if (byMonth() && parse(sel).getMonth() !== pm) { var gx = monthGrid(parse(sel)); loadRange(addD(gx.from, -1), addD(gx.to, 1)).then(function () { render(); }); }
        return;
      }
      if (b.dataset.nav != null) { go(+b.dataset.nav); return; }
      if (b.dataset.view) { setView(b.dataset.view); return; }
      if (b.dataset.scope) { var kv = (document.getElementById('ds-cal-in') || {}).value || '', kt2 = (document.getElementById('ds-cal-tm') || {}).value; scope = b.dataset.scope === 'shared' ? 'shared' : 'mine'; try { localStorage.setItem('ds.cal.scope', scope); } catch (eS) {} render(); var ki2 = document.getElementById('ds-cal-in'), kt3 = document.getElementById('ds-cal-tm'); if (ki2) ki2.value = kv; if (kt3 && kt2) kt3.value = kt2; return; }
      if (b.hasAttribute('data-flt')) { root.dataset.flt = root.dataset.flt === '1' ? '' : '1'; render(); return; }
      if (b.dataset.jmp) { root.dataset.jmp = root.dataset.jmp === '1' ? '' : '1'; render(); return; }
      if (b.dataset.more) { var keepV = (document.getElementById('ds-cal-in') || {}).value || '', keepT = (document.getElementById('ds-cal-tm') || {}).value; root.dataset.more = root.dataset.more === '1' ? '' : '1'; render(); var ki = document.getElementById('ds-cal-in'), kt = document.getElementById('ds-cal-tm'); if (ki) ki.value = keepV; if (kt && keepT != null) kt.value = keepT; return; }
      if (b.dataset.jgo) {
        var gy = +(document.getElementById('ds-cal-jy') || {}).value, gm = +(document.getElementById('ds-cal-jm') || {}).value, gd = +(document.getElementById('ds-cal-jd') || {}).value || 1;
        if (!gy || !gm) return; gd = Math.max(1, Math.min(gd, new Date(gy, gm, 0).getDate()));
        root.dataset.jmp = ''; goDate(gy + '-' + ('0' + gm).slice(-2) + '-' + ('0' + gd).slice(-2)); return;
      }
      if (b.dataset.men) { var mi = document.getElementById('ds-cal-in'); if (mi) { mi.value = (mi.value ? mi.value.replace(/\s+$/, '') + ' ' : '') + '@' + b.dataset.men + ' '; mi.focus(); } return; }
      if (b.dataset.tog) { hidden[b.dataset.tog] = !hidden[b.dataset.tog]; savePrefs(); render(); return; }
      if (b.dataset.rm) { rem.on = !rem.on; savePrefs(); render(); toast(rem.on ? '내 일정 알림을 켰습니다.' : '내 일정 알림을 껐습니다.'); return; }
      if (b.dataset.rmh) { rem.rh = +b.dataset.rmh; savePrefs(); render(); return; }
      if (b.dataset.rmd) { rem.dh = +b.dataset.rmd; savePrefs(); render(); return; }
      if (b.dataset.ics === 'out') { icsExport(); return; }
      if (b.dataset.ics === 'in') { icsPick(); return; }
      if (b.dataset.mode) { mode = b.dataset.mode; render(); var i = document.getElementById('ds-cal-in'); if (i) i.focus(); return; }
      if (b.dataset.done) {
        var r = mine[b.dataset.done]; if (!r) return; var nv = !r.done; r.done = nv; render();
        H.sb.from('ds_calendar_items').update({ done: nv }).eq('id', r.id).then(function (x) { if (x && x.error) { r.done = !nv; render(); toast(errText(x.error)); } });
        return;
      }
      if (b.dataset.editx) { editId = null; root.dataset.more = ''; render(); return; }
      if (b.dataset.edit) {
        var er = mine[b.dataset.edit]; if (!er) return;
        editId = er.id; mode = er.kind === 'memo' ? 'memo' : 'event'; if (shareCol) scope = er.share === 'shared' ? 'shared' : 'mine'; root.dataset.more = (mode === 'event' && extCols && (er.end_time || er.place || er.url || er.body)) ? '1' : (mode === 'event' && extCols ? '1' : '');
        render();
        var sv = function (id, v) { var el = document.getElementById(id); if (el) el.value = v == null ? '' : v; };
        sv('ds-cal-dt', er.day || sel);
        sv('ds-cal-in', mode === 'memo' ? er.body : er.title); if (mode === 'event') { sv('ds-cal-tm', er.at_time || ''); sv('ds-cal-et', er.end_time || ''); sv('ds-cal-pl', er.place || ''); sv('ds-cal-ur', er.url || ''); sv('ds-cal-nt', er.body || ''); }
        var fi = document.getElementById('ds-cal-in'); if (fi) { try { fi.focus(); fi.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (eF) {} }
        toast('고칠 내용을 바꾼 뒤 「고친 내용 저장」을 눌러 주시길 바랍니다.');
        return;
      }
      if (b.dataset.del) {
        var d = mine[b.dataset.del]; if (!d) return;
        if (!window.confirm('「' + String(d.kind === 'memo' ? d.body : d.title).slice(0, 30) + '」을(를) 삭제하시겠습니까?\n삭제하면 되돌릴 수 없습니다.')) return;
        H.sb.from('ds_calendar_items').delete().eq('id', d.id).then(function (x) { if (x && x.error) { toast(errText(x.error)); return; } delete mine[d.id]; render(); toast('삭제했습니다.'); });
      }
    });
    root.addEventListener('submit', function (e) {
      e.preventDefault(); if (busy) return;
      var inp = document.getElementById('ds-cal-in'), tm = document.getElementById('ds-cal-tm'), v = (inp && inp.value || '').trim();
      if (!v) { if (inp) inp.focus(); return; }
      var row = { user_id: H.uid, day: sel, kind: mode, title: mode === 'event' ? v.slice(0, 80) : '', body: mode === 'memo' ? v.slice(0, 1000) : '', at_time: mode === 'event' && tm && tm.value ? tm.value.slice(0, 5) : null };
      if (shareCol && mode === 'event') row.share = scope;
      if (mode === 'event' && extCols && root.dataset.more === '1') {
        var gv = function (id) { var el = document.getElementById(id); return el ? String(el.value || '').trim() : ''; }, et = gv('ds-cal-et'), ur = gv('ds-cal-ur');
        if (ur && !/^https?:\/\//i.test(ur)) { toast('링크는 https:// 로 시작하는 주소로 입력해 주시길 바랍니다.'); return; }
        if (et && row.at_time && et <= row.at_time) { toast('끝나는 시각은 시작 시각보다 뒤여야 합니다.'); return; }
        if (et && !row.at_time) { toast('끝나는 시각을 쓰려면 시작 시각도 입력해 주시길 바랍니다.'); return; }
        row.end_time = et ? et.slice(0, 5) : null; row.place = gv('ds-cal-pl').slice(0, 120) || null; row.url = ur.slice(0, 500) || null; row.body = gv('ds-cal-nt').slice(0, 500);
      }
      if (editId && mine[editId]) {   /* 고치기: 내용과 날짜(2026-11-17 대표 지시 — 날짜 칸을 바꾸면 그날로 옮김) */
        var eid = editId, wasSh = mine[eid].share === 'shared', up = { title: row.title, body: row.body, at_time: row.at_time };
        var dtEl = document.getElementById('ds-cal-dt'), nd = dtEl && /^\d{4}-\d{2}-\d{2}$/.test(dtEl.value) ? dtEl.value : '';
        if (nd && nd !== mine[eid].day) up.day = nd;
        if (shareCol && mode === 'event') up.share = scope;
        if (mode === 'event' && extCols) { up.end_time = row.end_time === undefined ? mine[eid].end_time : row.end_time; up.place = row.place === undefined ? mine[eid].place : row.place; up.url = row.url === undefined ? mine[eid].url : row.url; if (root.dataset.more !== '1') up.body = mine[eid].body || ''; }
        busy = true; render();
        H.sb.from('ds_calendar_items').update(up).eq('id', eid).select(SEL()).single().then(function (x) {
          busy = false;
          if (x && x.error) { render(); toast(errText(x.error)); return; }
          mine[eid] = x.data; editId = null; root.dataset.more = ''; if (up.day) { goDate(up.day); toast('고친 내용을 저장하고 ' + up.day.slice(5).replace('-', '/') + '로 옮겼습니다.'); } else { render(); toast('고친 내용을 저장했습니다.'); }
          if (x.data.share === 'shared' && !wasSh) shareNotify(x.data.id);
        }).catch(function (er2) { busy = false; render(); toast(errText(er2)); });
        return;
      }
      /* 반복: 같은 일정을 정한 횟수만큼 따로따로 만듭니다(하나씩 고치거나 지울 수 있음) */
      var rpS = document.getElementById('ds-cal-rp'), rpN = document.getElementById('ds-cal-rn'), rp = mode === 'event' && rpS ? rpS.value : '', rn = Math.max(2, Math.min(24, parseInt(rpN && rpN.value, 10) || 0));
      if (rp) {
        var base = parse(sel), many = [];
        for (var ri = 0; ri < rn; ri++) {
          var dd;
          if (rp === 'd') dd = addD(base, ri); else if (rp === 'w') dd = addD(base, ri * 7);
          else { var ty = base.getFullYear() + (rp === 'y' ? ri : 0), tm0 = base.getMonth() + (rp === 'm' ? ri : 0); ty += Math.floor(tm0 / 12); tm0 = ((tm0 % 12) + 12) % 12; dd = new Date(ty, tm0, Math.min(base.getDate(), new Date(ty, tm0 + 1, 0).getDate())); }
          var cp = {}; Object.keys(row).forEach(function (k) { cp[k] = row[k]; }); cp.day = ymd(dd); many.push(cp);
        }
        busy = true; render();
        insertCalendarRows(many).then(function (x) {
          busy = false;
          if (x && x.error) { render(); toast(errText(x.error)); var i4 = document.getElementById('ds-cal-in'); if (i4) i4.value = v; return; }
          (x.data || []).forEach(function (r0) { mine[r0.id] = r0; }); root.dataset.more = ''; render(); savedToast(x, '반복 일정 ' + (x.data || []).length + '건을 저장했습니다.'); if (x.data && x.data[0] && x.data[0].share === 'shared') shareNotify(x.data[0].id);
        }).catch(function (er3) { busy = false; render(); toast(errText(er3)); });
        return;
      }
      busy = true; render();
      insertCalendarRows([row], true).then(function (x) {
        busy = false;
        if (x && x.error) { render(); toast(errText(x.error)); var i2 = document.getElementById('ds-cal-in'); if (i2) i2.value = v; return; }
        mine[x.data.id] = x.data; root.dataset.more = ''; render(); savedToast(x, mode === 'memo' ? '메모를 저장했습니다.' : '일정을 저장했습니다.');
        if (x.data.share === 'shared') shareNotify(x.data.id);
        /* 「@이름」: 내가 캘린더 공유를 켠 연결 계정을 부르면 그 계정에 알림(서버가 이름을 확인) */
        if (x.data.kind === 'event' && mentionNames.length && String(x.data.title || '').indexOf('@') >= 0) {
          H.sb.rpc('ds_calendar_mention', { p_item: x.data.id }).then(function (m) { if (m && !m.error && m.data > 0) toast('일정을 저장하고 ' + m.data + '명에게 알렸습니다.'); }).catch(function () {});
        }
        var i3 = document.getElementById('ds-cal-in'); if (i3) i3.focus();
      }).catch(function (er) { busy = false; render(); toast(errText(er)); });
    });
  }

  function start0(ctx) {
    H = ctx; if (!H || !H.sb || !H.uid) return;
    var mount = document.getElementById('ds-cal'); if (!mount) return;
    root = mount; root.hidden = false; css();
    try { (JSON.parse(localStorage.getItem('ds.cal.hidden.' + H.uid) || '[]') || []).forEach(function (k) { hidden[k] = true; }); } catch (e) {}
    start = monday(today()); sel = ymd(today()); root.dataset.ld = '1';
    bind(); render();
    var applyPrefs = function (d) {
      if (d && Array.isArray(d.hidden)) { hidden = {}; d.hidden.forEach(function (k) { hidden[k] = true; }); }
      if (d && typeof d.remind === 'boolean') { rem.on = d.remind; rem.rh = +d.remind_hour || 20; rem.dh = +d.day_hour || 8; }
    };
    var pp = H.sb.from('ds_calendar_prefs').select('hidden,remind,remind_hour,day_hour').eq('user_id', H.uid).maybeSingle().then(function (r) {
      if (r.error) {   /* 알림 칸이 아직 없는 서버(SQL 1116 전)에서는 숨김 설정만 읽습니다 */
        remCols = false;
        return H.sb.from('ds_calendar_prefs').select('hidden').eq('user_id', H.uid).maybeSingle().then(function (r2) { if (r2.error) { prefsTable = false; return; } applyPrefs(r2.data); });
      }
      applyPrefs(r.data);
    }).catch(function () { prefsTable = false; });
    H.sb.rpc('ds_calendar_mention_names').then(function (r) { if (r && !r.error && Array.isArray(r.data) && r.data.length) { mentionNames = r.data.filter(function (n) { return typeof n === 'string' && n; }).slice(0, 8); if (!root.dataset.ld) render(); } }).catch(function () {});
    var g0 = monthGrid(today()), wins = [loadRange(addD(start, -1), addD(start, DAYS))];
    if (byMonth()) wins.push(loadRange(addD(g0.from, -1), addD(g0.to, 1)));
    Promise.all([pp, loadBase()].concat(wins)).then(function () { delete root.dataset.ld; render(); deepLink(); });
  }
  /* 홈 한 줄 기록에서 넘어온 일정 고치기·옮기기·지우기(2026-11-17): /?cal=1&day=YYYY-MM-DD&edit=<id>[&to=YYYY-MM-DD][&del=1]
     그날로 가서 그 일정의 고치기 칸을 열고(옮기기는 날짜 칸을 미리 바꿔 둠), 저장·삭제는 이용자가 누릅니다. */
  function deepLink() {
    var q; try { q = new URLSearchParams(location.search); } catch (e) { return; }
    var id = q.get('edit'), day = q.get('day') || '', to = q.get('to') || '', del = q.get('del') === '1';
    if (!id) { if (/^\d{4}-\d{2}-\d{2}$/.test(day)) { try { history.replaceState(null, '', location.pathname + '?cal=1'); } catch (e) {} goDate(day); } return; }   /* 「내일 일정 뭐야」(2026-11-17): 그날로 바로 */
    try { history.replaceState(null, '', location.pathname + '?cal=1'); } catch (e) {}
    if (/^\d{4}-\d{2}-\d{2}$/.test(day)) goDate(day);
    var n = 0;
    (function w() {
      var b = root && root.querySelector('[data-' + (del ? 'del' : 'edit') + '="' + id + '"]');
      if (!b) { if (++n < 40) return setTimeout(w, 150); toast('그 일정을 찾지 못했습니다. 날짜를 골라 직접 고쳐 주시길 바랍니다.'); return; }
      b.click();
      if (!del && /^\d{4}-\d{2}-\d{2}$/.test(to)) setTimeout(function () { var dt = document.getElementById('ds-cal-dt'); if (dt) { dt.value = to; toast(to.slice(5).replace('-', '/') + '로 옮기려면 「고친 내용 저장」을 눌러 주시길 바랍니다.'); } }, 120);
    })();
  }

  /* 실시간 반영(2026-11-13): 연결된 사람이 일정을 바꾸면(datasmith-sync.js 신호) 보이는 기간을 다시 읽습니다. 화면으로 돌아왔을 때도 한 번 */
  function reloadVisible() {
    if (!root || !H || busy || editId) return;
    Object.keys(loadedWin).forEach(function (k) { delete loadedWin[k]; }); ranged = {}; mine = {};
    var g = byMonth() ? monthGrid(parse(sel)) : { from: start, to: addD(start, DAYS - 1) };
    var wins = [loadRange(addD(start, -1), addD(start, DAYS))]; if (byMonth()) wins.push(loadRange(addD(g.from, -1), addD(g.to, 1)));
    Promise.all(wins).then(function () { if (!editId) render(); });
  }
  var hiddenAt = 0;
  window.addEventListener('ds:shared-changed', function (e) { if (e && e.detail && e.detail.svc === 'calendar') reloadVisible(); });
  document.addEventListener('visibilitychange', function () { if (document.hidden) hiddenAt = Date.now(); else if (hiddenAt && Date.now() - hiddenAt > 30000) reloadVisible(); });
  window.addEventListener('ds:home-ready', function (e) { if (!root) start0(e.detail); });
  if (window.DS_HOME && !root) start0(window.DS_HOME);
})();
