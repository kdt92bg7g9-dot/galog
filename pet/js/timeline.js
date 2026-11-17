/* Pet — 기록 사이의 연관 보기 (v3.15.6, 2026-11-13 대표 지시)
   「모든 기록을 서로 겹쳐 본다」: 어떤 일(접종·병원·목욕·약 시작/변경)이 있은 뒤 이틀 안에
   급여·행동·배변이 평소와 달랐는지를 기기에서 계산해 문장으로 보여 줍니다.
   · 쓰는 기록: 접종(S.vax) · 내원(S.visits) · 목욕(S.grooms) · 투약(S.meds) / 급여(S.logs — 메모·반응 포함) · 행동(S.behaviors) · 배변(S.poops) · 산책(S.walks) · 음수(S.waters)
   · 계산: 그 일이 있은 날부터 48시간을, 그 전 14일의 평소와 비교합니다. 같은 일이 여러 번 있었으면 「n번 중 k번」으로 셉니다.
   · 덧붙이는 설명(KNOW)은 널리 알려진 일반 정보만 조심스럽게 적은 것입니다. 원인을 확정하지 않으며 진단이 아닙니다(수의사 검토 전 — 참고용).
   · 서버로 보내지 않고 이 기기에서만 계산합니다. */
window.DS_PET_TIMELINE = (function () {
  'use strict';
  var DAY = 864e5, WIN = 2 * DAY, BASE = 14 * DAY, SPAN = 180 * DAY;
  var MEMO_RE = /(안 ?먹|못 ?먹|남김|남겼|거부|식욕|입맛|구토|토함|토했|설사|무른|기운|축 ?처|무기력|힘들|떨|헐떡)/;
  var KNOW = {
    vax: '접종 뒤 하루이틀 식욕이 줄거나 기운이 없는 것은 흔히 알려진 반응입니다. 이틀 넘게 이어지거나, 얼굴이 붓고 숨쉬기 힘들어하거나 계속 토하면 바로 병원에 연락해 주시길 바랍니다.',
    visit: '병원에 다녀온 날은 긴장과 처치 때문에 식욕이나 행동이 잠시 달라질 수 있습니다. 처방받은 약이 있으면 주의 사항도 함께 확인해 보시길 바랍니다.',
    bath: '목욕 뒤에 긁거나 핥는 일이 늘었다면 피부가 건조해졌거나 제품이 맞지 않을 수 있습니다. 사용한 제품을 기록해 두고 날마다 비교해 보시길 바랍니다.',
    med: '약을 새로 시작하거나 바꾼 뒤 식욕·배변·행동이 달라졌다면 처방한 수의사에게 알려 주시길 바랍니다. 약을 임의로 끊지는 마시길 바랍니다.'
  };
  var LABEL = { vax: '예방접종', visit: '병원 방문', bath: '목욕', med: '약 시작·변경' };

  function ms(v) { var t = v ? new Date(String(v).length <= 10 ? v + 'T00:00:00' : v).getTime() : NaN; return isFinite(t) ? t : NaN; }
  function dayStart(t) { var d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }
  function md(t) { var d = new Date(t); return (d.getMonth() + 1) + '월 ' + d.getDate() + '일'; }
  function arr(k) { try { return Array.isArray(S[k]) ? S[k] : []; } catch (e) { return []; } }

  function events() {
    var out = [], now = Date.now();
    arr('vax').forEach(function (v) { var t = ms(v && v.date); if (isFinite(t)) out.push({ type: 'vax', t: dayStart(t), name: (v.name || '') }); });
    arr('visits').forEach(function (v) { var t = ms(v && v.date); if (isFinite(t)) out.push({ type: 'visit', t: dayStart(t), name: (v.reason || v.hospital || '') }); });
    arr('grooms').forEach(function (g) { var t = ms(g && g.ts); if (g && g.kind === 'bath' && isFinite(t)) out.push({ type: 'bath', t: t, name: (g.how || '') }); });
    arr('meds').forEach(function (m) {
      if (!m) return; var t = ms(m.start); if (isFinite(t)) out.push({ type: 'med', t: dayStart(t), name: (m.name || '') + ' 시작' });
      (m.hist || []).forEach(function (h) { var t2 = ms(h && h.d); if (isFinite(t2)) out.push({ type: 'med', t: dayStart(t2), name: (m.name || '') + ' 변경' }); });
    });
    return out.filter(function (e) { return e.t <= now && now - e.t <= SPAN; }).sort(function (a, b) { return b.t - a.t; });
  }
  function feeds() { return arr('logs').filter(function (l) { return l && l.type !== '약' && isFinite(ms(l.ts)); }); }
  function symptoms() {
    var out = [];
    arr('signs').forEach(function (g) { var t = ms(g && g.ts); if (isFinite(t)) out.push({ t: t, k: '산책 중 ' + (g.kind || '이상한 점') }); });
    arr('behaviors').forEach(function (b) { var t = ms(b && b.ts); if (isFinite(t)) out.push({ t: t, k: b.kind || '행동' }); });
    arr('poops').forEach(function (p) { var t = ms(p && p.ts); if (!isFinite(t)) return; var bad = Number(p.shape) >= 6 || p.diarrhea || p.blood || p.mucus; if (bad) out.push({ t: t, k: '이상 배변' }); });
    arr('logs').forEach(function (l) { var t = ms(l && l.ts), r = (l && l.reaction || []).filter(function (x) { return x && x !== '없음'; }); if (isFinite(t) && r.length) out.push({ t: t, k: '급여 반응 ' + r.join('·') }); });
    return out;
  }
  function inWin(t, a, b) { return t >= a && t < b; }
  function walks() { return arr('walks').map(function (w) { return { t: ms(w && w.start), v: Number(w && w.durationMin) || 0 }; }).filter(function (x) { return isFinite(x.t) && x.v > 0; }); }
  function waters() { return arr('waters').map(function (w) { return { t: ms(w && w.ts), v: Number(w && w.ml) || 0 }; }).filter(function (x) { return isFinite(x.t) && x.v > 0; }); }
  /* 뒤 구간의 하루 평균 ÷ 앞 14일(기록한 날)의 하루 평균. 견줄 만큼 기록이 없으면 null */
  function amount(list, a, b, b0, el) {
    var days = {}, before = 0, after = 0;
    list.forEach(function (x) { if (inWin(x.t, b0, a)) { days[dayStart(x.t)] = 1; before += x.v; } else if (inWin(x.t, a, b)) after += x.v; });
    var n = Object.keys(days).length; if (n < 4 || !(before > 0)) return null;
    return { ratio: (after / el) / (before / n) };
  }

  /* 한 가지 일(e) 뒤 48시간을 그 전 14일과 비교 */
  function look(e, F, SY, X) {
    var a = e.t, b = e.t + WIN, b0 = e.t - BASE, r = { e: e, lowFeed: false, memo: '', sym: 0, symKinds: [], enough: false };
    var after = F.filter(function (l) { return inWin(ms(l.ts), a, b); }), before = F.filter(function (l) { return inWin(ms(l.ts), b0, a); });
    var days = {}; before.forEach(function (l) { days[dayStart(ms(l.ts))] = 1; });
    var nDays = Object.keys(days).length;
    var el = Math.min(WIN, Date.now() - a) / DAY;   /* 지금까지 지난 날 수(최대 2일) — 아직 이틀이 안 지났으면 지난 만큼만 견줍니다 */
    if (nDays >= 4 && el >= 1) {   /* 평소 기록이 4일 이상 있고, 하루 이상 지났을 때만 「적다」를 판단 */
      r.enough = true;
      var exp = before.length / nDays * el;
      if (exp >= 2 && after.length < exp * 0.6) r.lowFeed = true;
    }
    after.forEach(function (l) { var txt = String(l.memo || l.note || ''); var m = txt.match(MEMO_RE); if (m && !r.memo) r.memo = txt.slice(0, 40); });
    var sa = SY.filter(function (s) { return inWin(s.t, a, b); }), sb = SY.filter(function (s) { return inWin(s.t, b0, a); });
    var rate2 = sb.length / 7;   /* 평소 이틀 동안의 횟수(14일 ÷ 7) */
    if (sa.length >= 2 && sa.length > Math.max(1, rate2) * 1.5) { r.sym = sa.length; sa.forEach(function (s) { if (r.symKinds.indexOf(s.k) < 0 && r.symKinds.length < 3) r.symKinds.push(s.k); }); }
    /* 산책 시간·음수량: 그 전 14일 가운데 기록한 날이 4일 이상일 때만, 하루 평균과 견줍니다 */
    if (el >= 1) {
      var wk = amount(X.walks, a, b, b0, el), wt = amount(X.waters, a, b, b0, el);
      if (wk && wk.ratio < 0.5) r.lowWalk = true;
      if (wt && wt.ratio > 1.5) r.water = 'up'; else if (wt && wt.ratio < 0.5) r.water = 'down';
    }
    r.any = r.lowFeed || !!r.memo || r.sym > 0 || !!r.lowWalk || !!r.water;
    return r;
  }
  function compute() {
    var E = events(), F = feeds(), SY = symptoms(), X = { walks: walks(), waters: waters() }, by = {}, recent = [], now = Date.now();
    E.forEach(function (e) {
      var r = look(e, F, SY, X), g = by[e.type] || (by[e.type] = { n: 0, low: 0, memo: 0, sym: 0, walk: 0, water: 0, any: 0, judged: 0 });
      g.n++; if (r.enough) g.judged++; if (r.lowFeed) g.low++; if (r.memo) g.memo++; if (r.sym) g.sym++; if (r.lowWalk) g.walk++; if (r.water) g.water++; if (r.any) g.any++;
      if (now - e.t <= 3 * DAY && r.any) recent.push(r);
    });
    return { by: by, recent: recent, total: E.length };
  }
  function lines() {
    var C = compute(), out = [], shown = {};
    C.recent.slice(0, 3).forEach(function (r) {
      var bits = [];
      if (r.lowFeed) bits.push('급여 기록이 평소보다 적었습니다.');
      if (r.memo) bits.push('급여 메모에 「' + esc(r.memo) + '」라고 적혀 있습니다.');
      if (r.sym) bits.push(esc(r.symKinds.join('·')) + ' 기록이 ' + r.sym + '번으로 평소보다 많았습니다.');
      if (r.lowWalk) bits.push('산책 시간이 평소의 절반에 못 미쳤습니다.');
      if (r.water) bits.push('음수량이 평소보다 ' + (r.water === 'up' ? '많았습니다.' : '적었습니다.'));
      shown[r.e.type] = 1;
      out.push({ head: md(r.e.t) + ' ' + LABEL[r.e.type] + (r.e.name ? '(' + esc(String(r.e.name).slice(0, 20)) + ')' : '') + ' 뒤 이틀 사이 — ' + bits.join(' '), know: KNOW[r.e.type], hot: true });
    });
    Object.keys(C.by).forEach(function (t) {
      var g = C.by[t]; if (!g.any || (g.n < 2 && shown[t])) return;
      var bits = [];
      if (g.low) bits.push('급여가 평소보다 적었던 적이 ' + g.low + '번');
      if (g.memo) bits.push('급여 메모에 특이 사항이 있던 적이 ' + g.memo + '번');
      if (g.sym) bits.push('행동·배변 이상이 늘었던 적이 ' + g.sym + '번');
      if (g.walk) bits.push('산책이 평소보다 적었던 적이 ' + g.walk + '번');
      if (g.water) bits.push('음수량이 평소와 달랐던 적이 ' + g.water + '번');
      out.push({ head: '최근 6개월 ' + LABEL[t] + ' ' + g.n + '번 가운데, 그 뒤 이틀 안에 ' + bits.join(', ') + ' 있었습니다.', know: shown[t] ? '' : KNOW[t], hot: false });
    });
    return { lines: out, total: C.total };
  }
  /* 대시보드에 항상 보이는 한 영역(메뉴·타일이 아님). 찾은 것이 있을 때만 나옵니다. */
  function card() {
    try {
      var L = lines(); if (!L.lines.length) return '';
      var know = [], seen = {};
      L.lines.forEach(function (x) { if (x.know && !seen[x.know]) { seen[x.know] = 1; know.push(x.know); } });
      return '<section class="ptl" data-ds-new="2026-11-13" aria-label="기록 사이의 연관"><div class="ptl-h"><i aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="7" r="2.5"/><circle cx="18" cy="17" r="2.5"/><path d="M8.2 8.6l7.6 6.8"/></svg></i>기록 사이의 연관<span>참고용</span></div>'
        + '<ul class="ptl-l">' + L.lines.slice(0, 4).map(function (x) { return '<li' + (x.hot ? '' : ' class="sub"') + '>' + x.head + '</li>'; }).join('') + '</ul>'
        + '<details><summary>이럴 때 알아 둘 점</summary>' + know.map(function (k) { return '<p style="margin:4px 0">' + k + '</p>'; }).join('')
        + '<p style="margin:6px 0 0">접종·병원·목욕·약 기록 ' + L.total + '건을 급여·행동·배변·산책·음수 기록과 시간 순서로 겹쳐 본 참고 정보입니다. 원인을 확정하지 않으며 진단이 아닙니다. 걱정되는 증상은 수의사와 상의해 주시길 바랍니다.</p></details></section>';
    } catch (e) { return ''; }
  }
  return { card: card, _lines: lines, _compute: compute };
})();
