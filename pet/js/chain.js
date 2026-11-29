/* 반려동물 — 한 번에 등록(함께 처리하기) 줄 정의 (2026-11-26 대표 지시 · 공통 엔진 /datasmith-chain.js)
   · 진료(내원) · 접종 · 미용(목욕 미용실 포함) 새 기록 창에 「함께 처리하기」를 붙입니다. 수정할 때는 붙이지 않습니다(같은 곳에 두 번 남지 않게).
   · 가계부 지출 · 캘린더 일정 · 계획 할 일은 서버, 투약 알림 · 몸무게는 이 반려동물 기록(S.meds · S.weights — 기존 동기화 · 백업 그대로)에 남깁니다.
   · 가계부 · 캘린더 · 계획으로는 금액 · 날짜 · 「병원 예약」 같은 이름만 — 진료 이유 · 진단 · 약 이름은 넘기지 않습니다. */
window.PetChain = (function () {
  'use strict';
  var C = function () { return window.DS_CHAIN; };
  function pet() { return (S && S.pet && S.pet.name) || '반려동물'; }
  function val(sel) { var e = document.querySelector(sel); return e ? String(e.value || '').trim() : ''; }
  function cost(sel) { return C().num(val(sel)); }
  function payName(k) { var p = C().PAYS.filter(function (x) { return x[0] === k; })[0]; return p ? p[1] : '결제 수단 고르기'; }
  var TIMES = { 1: ['08:00'], 2: ['08:00', '20:00'], 3: ['08:00', '14:00', '20:00'], 4: ['08:00', '12:00', '16:00', '20:00'] };   /* 투약 기록(meds.js PRESET)과 같은 시각 */
  var GROOM_NEXT = [['14', '2주 뒤'], ['28', '4주 뒤'], ['42', '6주 뒤'], ['56', '8주 뒤'], ['day', '직접']];

  /* ---------- 줄 ---------- */
  /* 가계부에서 넘어온 진료비(이미 가계부에 있음)면 가계부 줄을 감춥니다 — 10분 안 · 같은 금액 */
  function skipped(a) { try { var k = JSON.parse(localStorage.getItem('ds.chain.skip') || 'null'); return !!(k && k.k === 'ledger' && Date.now() - k.at < 6e5 && +k.amt === +a); } catch (e) { return false; } }
  function rLedger(amtSel, withAmt) {
    var D = C();
    return { k: 'ledger', ic: '장', color: '#A8432F', on: !withAmt, noKeep: !!withAmt, def: { pay: 'card' }, keepV: ['pay'],
      need: withAmt ? null : function () { var c = cost(amtSel); return c > 0 && !skipped(c); },
      t: function (v) { var a = withAmt ? D.num(v.amt) : cost(amtSel); return '가계부 · 지출' + (a ? ' ' + D.won(a) : ''); },
      s: function (v) { return '분류 「반려동물」 · ' + payName(v.pay); },
      more: function (v) { return (withAmt ? D.label('금액', D.input('amt', v.amt || '', 'type="text" inputmode="numeric" maxlength="13" placeholder="예: 30,000" data-dsc-comma')) : '') + D.chips('ledger', 'pay', D.PAYS, v.pay || 'card'); } };
  }
  function rCal(title, baseSel, list, onDef, fixedSel) {
    var D = C();
    var dayOf = function (v) { if (fixedSel) return val(fixedSel); return D.nextDay(v, val(baseSel).slice(0, 10) || D.ymd(new Date())); };
    return { k: 'cal', ic: '캘', color: '#6B7A3A', on: !!onDef, def: { after: (list || [['7']])[0][0] }, keepV: ['after'],
      need: fixedSel ? function () { return /^\d{4}-\d{2}-\d{2}$/.test(val(fixedSel)); } : null,
      t: function (v) { return D.calTitle(dayOf(v)); },
      s: function () { return '「' + pet() + ' ' + title + '」으로 남깁니다'; },
      more: fixedSel ? null : function (v) { return D.nextPick('cal', v, val(baseSel).slice(0, 10), list); },
      day: dayOf };
  }
  function rMed() {
    var D = C();
    return { k: 'med', ic: '약', color: '#3C5A73', on: false, noKeep: true, def: { n: '2', days: '7' }, keepV: ['n', 'days'],
      t: function (v) { return '투약 알림' + (v.name ? ' · ' + v.name : ''); },
      s: function (v) { return '하루 ' + (v.n || 2) + '번 · ' + (v.days || 7) + '일 · 처방받은 대로 입력하시길 바랍니다'; },
      more: function (v) { return D.label('약 이름', D.input('name', v.name || '', 'type="text" maxlength="40" placeholder="예: 처방받은 연고"')) + D.chips('med', 'n', [['1', '하루 1번'], ['2', '2번'], ['3', '3번'], ['4', '4번']], v.n || '2') + D.chips('med', 'days', [['3', '3일'], ['5', '5일'], ['7', '7일'], ['14', '14일'], ['0', '끝나는 날 없음']], v.days || '7'); } };
  }
  function rWeight() {
    var D = C();
    return { k: 'kg', ic: 'kg', color: '#7A6A55', on: false, noKeep: true,
      t: function (v) { return '몸무게' + (+v.kg > 0 ? ' · ' + v.kg + 'kg' : ''); },
      s: '체중 기록 · 그래프에 함께 남깁니다',
      more: function (v) { return D.label('몸무게', D.input('kg', v.kg || '', 'type="number" step="0.01" inputmode="decimal" placeholder="예: 4.2"')); } };
  }
  function rPlan(calRow) {
    return { k: 'plan', ic: '계', color: '#5B5196', on: false,
      t: '계획 · 다음 진료 준비',
      s: function () { return '가계부 「계획」의 「' + pet() + ' 병원」에 할 일로'; } };
  }

  /* ---------- 창마다 ---------- */
  var FLOWS = {
    'pet.visit': function () { return [rLedger('#viCost'), rCal('병원 예약', '#viDate', null, false), rMed(), rWeight(), rPlan()]; },
    'pet.vax': function () { return [rCal('예방접종', null, null, true, '#vaxNext'), rLedger(null, true), rWeight()]; },
    'pet.food': function () { var l = rLedger(null, true); l.s = function (v) { return '분류 「반려동물」 · 사료 구입비 · ' + payName(v.pay); }; var c = rCal('사료 구매', null, GROOM_NEXT, false); c.t = function (v) { var d = c.day(v); return '캘린더 · 다시 살 날 ' + (d ? C().mdLabel(d) : ''); }; return [l, c]; },
    'pet.groom': function () { var c = rCal('미용실 예약', '#gr-ts', GROOM_NEXT, false); c.need = function () { return !!document.getElementById('gr-shop'); }; return [rLedger('#gr-cost'), c]; }
  };
  function block(flow) { if (!C()) return ''; C().start(flow, FLOWS[flow]()); return C().block(flow); }
  function start(flow) { if (C()) C().start(flow, FLOWS[flow]()); }
  function html(flow) { return C() ? C().block(flow) : ''; }   /* 다시 그릴 때(고른 것은 그대로) */
  function rowsOf(flow) { return FLOWS[flow] ? FLOWS[flow]() : []; }
  /* 저장 전에 확인: 고른 줄에 빈칸이 있으면 막습니다. 돌려주는 값: { err } 또는 { picks } */
  function check(flow) {
    if (!C()) return { picks: {} };
    var p = C().collect(flow), D = C();
    try { localStorage.removeItem('ds.chain.skip'); } catch (e) {}
    if (p.med && !String(p.med.name || '').trim()) return { err: '투약 알림의 약 이름을 입력해 주시길 바랍니다' };
    if (p.kg && !(+p.kg.kg > 0 && +p.kg.kg < 200)) return { err: '몸무게를 다시 확인해 주시길 바랍니다' };
    if (p.ledger && flow === 'pet.vax' && !D.num(p.ledger.amt)) return { err: '가계부에 남길 접종비를 입력해 주시길 바랍니다' };
    if (p.ledger && flow === 'pet.food' && !D.num(p.ledger.amt)) return { err: '가계부에 남길 구입비를 입력해 주시길 바랍니다' };
    if (p.cal && p.cal.after === 'day' && !/^\d{4}-\d{2}-\d{2}$/.test(p.cal.day || '')) return { err: '캘린더에 넣을 날짜를 골라 주시길 바랍니다' };
    if (p.cal) { var rc = rowsOf(flow).filter(function (r) { return r.k === 'cal'; })[0]; p.cal._day = rc && rc.day ? rc.day(p.cal) : ''; }   /* 창이 닫히기 전에 날짜를 정해 둡니다 */
    if (p.cal && D.pastErr(p.cal._day)) return { err: D.pastErr(p.cal._day) };
    return { picks: p };
  }
  /* 원래 기록을 저장한 뒤: 고른 곳에 남깁니다. ctx = { date, amount, memo, base, calDay } */
  function go(flow, picks, ctx) {
    var D = C(); if (!D || !picks) return;
    var R = {}; rowsOf(flow).forEach(function (r) { R[r.k] = r; });
    var nm = pet(), T = [], calDay = '';
    if (picks.cal) { calDay = ctx.calDay || picks.cal._day || ''; }
    if (picks.ledger) { var amt = ctx.amount || D.num(picks.ledger.amt); T.push({ k: 'ledger', ic: '장', color: '#A8432F', label: '가계부 지출 ' + D.won(amt), go: function () { return D.ledger({ date: ctx.date, amount: amt, cat: 'pet', memo: ctx.memo, pay: picks.ledger.pay, who: (typeof S !== 'undefined' && S && S.activePetId) ? 'pet:' + S.activePetId : '' }); } }); }
    if (picks.cal && calDay) { var title = nm + ' ' + (ctx.calTitle || '병원 예약'); T.push({ k: 'cal', ic: '캘', color: '#6B7A3A', label: '캘린더 ' + D.mdLabel(calDay), go: function () { return D.calendar({ day: calDay, title: title }); } }); }
    if (picks.med) {
      var mv = picks.med; T.push({ k: 'med', ic: '약', color: '#3C5A73', label: '투약 알림 · ' + String(mv.name).slice(0, 20), go: function () {
        S.meds = S.meds || []; if (S.meds.length >= 30) throw new Error('약은 30개까지 적을 수 있습니다');
        var st = ctx.date && ctx.date >= D.ymd(new Date()) ? ctx.date : D.ymd(new Date()), days = +mv.days || 0;
        var m = { id: uid(), name: String(mv.name).trim().slice(0, 40), dose: '', times: (TIMES[+mv.n] || TIMES[2]).slice(), start: st, end: days ? D.addDays(st, days - 1) : '', memo: '', hist: [] };
        S.meds.push(m); save(); try { render(); } catch (e) {}
        return Promise.resolve({ undo: function () { S.meds = (S.meds || []).filter(function (x) { return x.id !== m.id; }); save(); try { render(); } catch (e) {} return Promise.resolve(); } });
      } });
    }
    if (picks.kg) {
      var kg = Math.round(+picks.kg.kg * 100) / 100; T.push({ k: 'kg', ic: 'kg', color: '#7A6A55', label: '몸무게 ' + kg + 'kg', go: function () {
        S.weights = S.weights || []; var last = S.weights[S.weights.length - 1] || {};
        var w = { id: uid(), date: ctx.date || D.ymd(new Date()), kg: kg, bcs: last.bcs || 5, memo: ctx.kgMemo || '진료 때 잰 몸무게', by: '나' };
        S.weights.push(w); save(); try { render(); } catch (e) {}
        return Promise.resolve({ undo: function () { S.weights = (S.weights || []).filter(function (x) { return x.id !== w.id; }); save(); try { render(); } catch (e) {} return Promise.resolve(); } });
      } });
    }
    if (picks.plan) { var due = calDay ? D.addDays(calDay, -1) : ''; T.push({ k: 'plan', ic: '계', color: '#5B5196', label: '계획 · 다음 진료 준비', go: function () { return D.plan({ plan: nm + ' 병원', task: '다음 진료 준비' + (calDay ? ' · ' + D.mdLabel(calDay) : ''), due: due }); } }); }
    D.run(T, { src: ctx.src || '반려동물 기록', flow: flow });
  }
  return { block: block, start: start, html: html, check: check, go: go, end: function (f) { if (C()) C().end(f); } };
})();
