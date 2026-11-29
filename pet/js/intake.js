/* =============================================================
   Pet · 음수량 관리 + 급여 칼로리 자동 계산 + 통합 건강 분석 (v2.0.0)
   · 물 섭취는 기록한 만큼만 계산합니다 — 기록 없는 날을 0ml로 확정하지 않습니다.
   · 사료 카탈로그(S.foods, 사용자 공유) — 1kg당 칼로리(kcal/kg)로 1g당 칼로리 자동 계산(÷1000), 총중량이 있으면 봉투 전체 칼로리도.
   · 급여 기록(S.logs)에 사료가 연결되면 급여량(g) × 1g당 칼로리로 섭취 칼로리를 자동 계산하고,
     기록에 당시 계산 스냅샷(perG·kcal)을 저장해 사료 정보가 바뀌어도 과거값은 보존됩니다.
   · 모든 수치는 기록에 기반한 참고치이며 진단·처방이 아닙니다.
   ============================================================= */
window.DS_PET_INTAKE = (function () {
  const nf = (x) => { const n = Number(x); return (x !== '' && x != null && isFinite(n)) ? n.toLocaleString('ko-KR') : x; };   /* 큰 숫자에 천 단위 쉼표 */
  const WATER_METHODS = ['물그릇', '급수기', '기타'];
  const FOOD_TYPES = ['건식', '습식', '간식', '기타'];
  const DAY = 864e5;

  /* ---------- 순수 계산 코어 (__test 로 검증) ---------- */
  function dayKey(ts) { const d = new Date(ts); const z = (n) => (n < 10 ? '0' : '') + n; return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()); }
  function latestWeight(weights) {
    const ws = (weights || []).filter((w) => w && w.kg > 0).slice().sort((a, b) => new Date(b.date) - new Date(a.date));
    return ws.length ? { kg: ws[0].kg, date: ws[0].date } : null;
  }
  function perKgToG(kcalKg) { return kcalKg > 0 ? Math.round(kcalKg / 1000 * 100) / 100 : null; }
  function perGram(totalG, totalKcal) {
    if (!(totalG > 0) || totalKcal == null || !(totalKcal >= 0)) return null;
    return Math.round((totalKcal / totalG) * 100) / 100;
  }
  function kcalFor(grams, perG) { return (grams > 0 && perG > 0) ? Math.round(grams * perG * 10) / 10 : null; }
  // 물 기반 참고 섭취량 — 개 50~60, 고양이 40~60 ml/kg 의 일반 참고 범위에서 중간값(개 55·고양이 50) 사용
  function waterBase(species, kg) {
    if (!(kg > 0)) return null;
    const perKg = species === 'cat' ? 50 : 55;
    return { totalMl: Math.round(kg * perKg), perKg };
  }
  // 음식 수분 — 수분 함량을 등록한 사료를 실제 급여한 만큼만 계산 (모르면 추정하지 않음)
  function foodWaterMl(logs, foods) {
    const fmap = {}; (foods || []).forEach((f) => { fmap[f.id] = f; });
    let ml = 0, known = false;
    (logs || []).forEach((l) => {
      if (!l || !l.foodId || !(l.grams > 0)) return;
      const f = fmap[l.foodId];
      if (f && f.moisture != null && f.moisture !== '') { ml += l.grams * (Number(f.moisture) / 100); known = true; }
    });
    return known ? Math.round(ml) : null;
  }
  function waterTarget(species, weights, logs, foods, walkMinAvg7) {
    const lw = latestWeight(weights);
    if (!lw) return { goal: null, basis: null, reason: '체중 기록이 먼저 필요합니다.' };
    const base = waterBase(species, lw.kg);
    let total = base.totalMl;
    const fw = foodWaterMl(logs, foods);
    const adj = [];
    if (fw != null) { total -= fw; adj.push('음식 수분 -' + fw + 'ml'); }
    if (walkMinAvg7 != null && walkMinAvg7 >= 60) { total = total * 1.1; adj.push('활동량 보정 +10%'); }
    return { goal: Math.max(Math.round(total), 0), basis: { weightKg: lw.kg, weightDate: lw.date, perKg: base.perKg, foodWaterMl: fw, adj } };
  }
  function sumByDay(recs, val) {
    const m = {};
    (recs || []).forEach((r) => { if (!r) return; const ts = r.ts || r.date; if (!ts) return; const k = dayKey(ts); m[k] = (m[k] || 0) + (val(r) || 0); });
    return m;
  }
  const waterByDay = (ws) => sumByDay(ws, (r) => Number(r.ml) || 0);
  const kcalByDay = (ls) => sumByDay((ls || []).filter((l) => l.kcal != null), (l) => Number(l.kcal));
  const gramsByDay = (ls) => sumByDay((ls || []).filter((l) => l.grams != null), (l) => Number(l.grams));
  const walkMinByDay = (ws) => sumByDay(ws, (w) => Number(w.durationMin) || 0);
  // 최근 offsetDays 일 전부터 len일 창의 평균 — 기록이 있는 날만 평균 (없는 날 0 확정 금지)
  function windowAvg(byDay, offsetDays, len) {
    let sum = 0, cnt = 0;
    for (let i = offsetDays; i < offsetDays + len; i++) {
      const k = dayKey(Date.now() - i * DAY);
      if (byDay[k] != null) { sum += byDay[k]; cnt++; }
    }
    return cnt ? { avg: Math.round(sum / cnt), days: cnt } : null;
  }
  function achievement(dayMl, goal) {
    if (goal == null || !(goal > 0) || dayMl == null) return null;
    return { rate: Math.round((dayMl / goal) * 100), lack: Math.max(goal - dayMl, 0), over: Math.max(dayMl - goal, 0) };
  }
  function streak(byDay, goal, dir) { // dir: 'under'|'over' — 오늘부터 기록이 있는 날만 연속 계산
    if (goal == null) return 0;
    let n = 0;
    for (let i = 0; i < 90; i++) {
      const k = dayKey(Date.now() - i * DAY);
      const v = byDay[k];
      if (v == null) break;
      if (dir === 'under' ? v < goal : v > goal) n++; else break;
    }
    return n;
  }
  function mealSplit(logs, dkeyStr) {
    const rows = (logs || []).filter((l) => l && l.kcal != null && dayKey(l.ts) === dkeyStr);
    const m = {};
    rows.forEach((l) => { const lb = l.type || l.name || '급여'; m[lb] = (m[lb] || 0) + Number(l.kcal); });
    return Object.keys(m).map((k) => ({ label: k, kcal: Math.round(m[k]) }));
  }
  function mer(pet, weights) {
    const lw = latestWeight(weights);
    if (!lw || !pet) return null;
    const rer = Math.round(70 * Math.pow(lw.kg, 0.75));
    if (pet.sex === '없음') return { rer, mer: null, note: '성별을 「선택 안함」으로 두면 성별·중성화에 따른 권장 칼로리는 계산하지 않습니다.' };
    if (pet.neutered !== true && pet.neutered !== false) return { rer, mer: null, note: '중성화 여부를 넣으면 권장 칼로리를 계산합니다.' };
    const R = window.DS_PET_REF, f = R && R.kcal[pet.species || 'dog'];
    if (!f) return { rer, mer: null, note: '권장 칼로리 계산은 강아지와 고양이만 지원합니다.' };
    const factor = pet.neutered ? f.neutered : f.intact;
    return { rer, mer: Math.round(rer * factor), note: pet.neutered ? '중성화 완료 기준 계수(' + factor + ')를 적용했습니다. 중성화 후에는 살이 찌기 쉬우니 체중 변화도 함께 봐 주시길 바랍니다.' : '중성화 전 기준 계수(' + factor + ')를 적용했습니다.' };
  }
  function analyses(o) {
    const out = [];
    const w = waterByDay(o.waters || []);
    const w7 = windowAvg(w, 0, 7), p7 = windowAvg(w, 7, 7);
    if (w7 && w7.days >= 3 && p7 && p7.days >= 3) {
      const diff = Math.round((w7.avg - p7.avg) / p7.avg * 100);
      if (Math.abs(diff) >= 15) out.push('최근 7일 평균 음수량은 하루 ' + w7.avg + 'ml입니다. 이전 7일 평균보다 ' + Math.abs(diff) + '% ' + (diff < 0 ? '줄었습니다.' : '늘었습니다.'));
    }
    const t = o.target;
    if (t != null && t > 0) {
      const under = streak(w, t, 'under');
      if (under >= 3) out.push('최근 ' + under + '일 연속 참고 목표량(' + t + 'ml)보다 적게 기록됐습니다. 기록으로 본 참고 값입니다. 갈증·배뇨·식욕·무기력 같은 아이 모습도 함께 살펴봐 주시길 바랍니다.');
      const over = streak(w, t, 'over');
      if (over >= 3) out.push('최근 ' + over + '일 연속 평소 목표량보다 많이 기록됐습니다. 계속 갈증이 심하거나 소변량이 달라 보이면 수의사와 상담해 보시길 바랍니다.');
    }
    const w2 = windowAvg(w, 0, 2), wp = windowAvg(w, 2, 7);
    if (w2 && w2.days >= 2 && wp && wp.days >= 3) {
      const d = (w2.avg - wp.avg) / wp.avg;
      if (d <= -0.4) out.push('최근 이틀 평균 음수량이 평소보다 ' + Math.round(-d * 100) + '% 낮습니다. 물을 못 마시거나 탈수가 의심되면 수의사와 상담해 보시길 바랍니다.');
      if (d >= 0.6) out.push('최근 이틀 평균 음수량이 평소보다 ' + Math.round(d * 100) + '% 높습니다. 갑자기 물을 너무 많이 마시고 소변량이 달라진 채 계속되면 수의사와 상담해 보시길 바랍니다.');
    }
    // 산책·활동량과의 동반 변화 (관찰 표현만)
    const wm = walkMinByDay(o.walks || []);
    const days14 = Object.keys(w).filter((k) => k >= dayKey(Date.now() - 14 * DAY));
    if (days14.length >= 6 && Object.keys(wm).length >= 4) {
      const vals = days14.map((k) => wm[k] || 0).sort((a, b) => a - b);
      const med = vals[Math.floor(vals.length / 2)];
      const hi = days14.filter((k) => (wm[k] || 0) > med), lo = days14.filter((k) => (wm[k] || 0) <= med);
      if (hi.length >= 2 && lo.length >= 2) {
        const ah = hi.reduce((s, k) => s + w[k], 0) / hi.length, al = lo.reduce((s, k) => s + w[k], 0) / lo.length;
        if (ah - al >= 60) out.push('산책을 많이 한 날은 물도 더 많이 마시는 편입니다.');
      }
    }
    // 체중 변화 따라 음수량 — 체중 기록 기준 단순 비교
    const lw = latestWeight(o.weights || []);
    const first = (o.weights || []).slice().sort((a, b) => new Date(a.date) - new Date(b.date))[0];
    if (lw && first && (o.weights || []).length >= 2 && Math.abs(lw.kg - first.kg) >= 0.5) {
      out.push('체중이 ' + (lw.kg > first.kg ? '+' : '') + (lw.kg - first.kg).toFixed(1) + 'kg 달라졌습니다. 체중이 바뀌면 목표 음수량도 함께 바뀝니다.');
    }
    return out;
  }

  /* ---------- 런타임 바로가기 ---------- */
  const G = () => ({ S, ensurePets, save, toast, esc, openModal, closeModal, dkey, dparse, fmtLong, pad, hhmm, uid });
  function active() { ensurePets(); return S; }
  const foods = () => (S.foods = S.foods || []);
  const waters = () => (S.waters = S.waters || []);

  /* ---------- 급여 기록 자동 연결 (logSheet 저장 직전에 호출) ---------- */
  function linkLog(rec) {
    try {
      if (!rec || !rec.name) return;
      const f = foods().filter((x) => x.name === rec.name)[0];
      if (!f) return;
      rec.foodId = f.id;
      if (rec.unit === 'g' && rec.amount > 0) {
        rec.grams = rec.amount;
        rec.perG = f.perG;
        rec.kcal = kcalFor(rec.grams, f.perG);
      }
    } catch (e) {}
  }

  /* ---------- 공통 UI 조각 ---------- */
  let cssIn = false;
  function css() {
    if (cssIn) return; cssIn = true;
    const st = document.createElement('style');
    st.textContent = [
      '.mi-bars{display:flex;align-items:flex-end;gap:6px;height:120px;padding:14px 4px 4px}',
      '.mi-bars .mb{flex:1 1 0;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:4px;min-width:0}',
      '.mi-bars .mb i{display:block;width:100%;max-width:34px;background:var(--green,#A8432F);border-radius:4px 4px 0 0}',
      '.mi-bars .mb span{font-size:9.5px;color:var(--ink-3);white-space:nowrap}',
      '.mi-bars .mb b{font-size:10px;color:var(--ink-2);font-weight:600}',
      '.mi-bars.mi-long .mb:last-child span{align-self:flex-end}.mi-bars.mi-long{gap:2px}.mi-bars.mi-long .mb span{overflow:visible;min-height:12px}.mi-bars.mi-long .mb i{border-radius:3px 3px 0 0}',
      '.mi-goal{border-top:1px dashed var(--line);position:relative}',
      /* 오른쪽 단추 칸: 「사료/간식 등록 · 연결」 글자가 잘리지 않게 폭을 맞추고 세로로 같은 너비(2026-11-23 「버튼 정렬」 · 이후 이름 길어짐 반영) */
      '.mi-list .act-row{align-items:center;padding:11px 16px;gap:10px;border-bottom:1px solid var(--line,#DEE3DC)}',
      '.mi-list .act-row:last-child{border-bottom:0}',
      '.mi-list .act-row>div{min-width:0}',
      '.mi-list .act-row .tiny{margin-top:2px;line-height:1.55}',
      '.mi-list .linkbtn{padding:7px 8px;flex:none}',
      '.mi-list .mi-acts{display:flex;flex-direction:column;align-items:stretch;gap:6px;flex:0 0 auto;min-width:132px;width:max(132px,32%);max-width:46%;box-sizing:border-box}',
      '.mi-list .mi-acts .linkbtn{position:relative;width:100%;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;text-align:center;white-space:nowrap;font-size:12px;letter-spacing:-.02em;line-height:1.25;padding:8px 8px;margin:0;border-radius:999px}',
      '.mi-list .mi-acts .linkbtn::after{left:-2px;right:-2px;top:-4px;bottom:-4px}',
      '@media(max-width:360px){.mi-list .mi-acts{min-width:120px;width:38%;max-width:48%}.mi-list .mi-acts .linkbtn{font-size:11.5px;padding:7px 6px}}',
      '.mi-list .act-ic{flex:none}',
      '.mi-bowl{display:flex;align-items:center;gap:14px;margin:4px 0 12px}',
      '.mi-bowl svg{flex:none;width:112px;height:auto}',
      '.mi-bowl .bw{fill:var(--sky,#6BB6E8)}',
      '.mi-bowl .bw.mv{animation:mi-wl .9s cubic-bezier(.3,.7,.3,1) both}',
      '@keyframes mi-wl{from{transform:translateY(var(--from))}to{transform:translateY(var(--to))}}',
      '.mi-bowl .bt{font-size:12.5px;line-height:1.65;color:var(--ink-2)}',
      '.mi-bowl .bt b{color:var(--ink);font-weight:700}',
      '@media(prefers-reduced-motion:reduce){.mi-bowl .bw.mv{animation:none}}',
      '@media(max-width:480px){.mi-list .act-row{padding:10px 12px}}'
    ].join('');
    document.head.appendChild(st);
  }
  function bars(byDay, len, unit, goal) {
    const keys = [];
    for (let i = len - 1; i >= 0; i--) keys.push(dayKey(Date.now() - i * DAY));
    const vals = keys.map((k) => byDay[k]).filter((v) => v != null);
    /* 2026-11-23 대표 지적(30일 막대의 날짜 · 점이 겹쳐 보임): 기록이 없으면 빈 막대 대신 안내 한 줄만,
       14일보다 길면 숫자는 막대를 눌렀을 때(title)만, 날짜는 7일마다와 오늘만 */
    if (!vals.length) return '<div class="empty" style="padding:18px"><p>이 구간 기록이 아직 없습니다.</p></div>';
    const max = Math.max.apply(null, vals.concat(goal || [])) || 1, long = len > 14;
    return '<div class="mi-bars' + (long ? ' mi-long' : '') + '">' + keys.map((k, i) => {
      const v = byDay[k], lab = k.slice(5).replace('-', '/'), showD = !long || i === keys.length - 1 || (keys.length - 1 - i) % 7 === 0;
      return '<div class="mb"' + (long && v != null ? ' title="' + lab + ' · ' + v + unit + '"' : '') + '>' + (long ? '' : (v == null ? '<b>·</b>' : '<b>' + v + '</b>')) +
        '<u class="tk">' + (v == null ? '' : '<i style="height:' + Math.max(Math.round(v / max * 100), 2) + '%"></i>') + '</u>' +
        '<span>' + (showD ? lab : '') + '</span></div>';
    }).join('') + '</div>';
  }
  function stat(k, v) { return '<div class="statline"><span class="k">' + k + '</span><span class="v">' + v + '</span></div>'; }
  /* 목표 대비 한눈에: 큰 숫자 + 굵은 막대 + 달성률 (v3.15.11). 값이나 목표가 없으면 있는 것만 보여 줍니다(지어내지 않음). */
  function meter(k, val, goal, unit, goalLabel) {
    var has = val != null, pct = has && goal > 0 ? Math.round(val / goal * 100) : null;
    return '<div class="vz-meter"><div class="vz-mh"><span>' + k + '</span>' + (pct != null ? '<em class="' + (pct >= 100 ? 'ok' : pct >= 60 ? '' : 'low') + '">' + pct + '%</em>' : '') + '</div>'
      + '<div class="vz-mv"><b>' + (has ? val : '—') + '</b>' + (has ? '<small>' + unit + '</small>' : '') + (goal > 0 ? '<i>/ ' + goalLabel + ' ' + goal + unit + '</i>' : '') + '</div>'
      + (goal > 0 ? '<div class="vz-mb"><u style="width:' + Math.max(has && val > 0 ? 3 : 0, Math.min(100, pct || 0)) + '%"></u></div>' : '') + '</div>';
  }
  function targetInfo() {
    const s = active();
    const w7 = windowAvg(walkMinByDay(s.walks || []), 0, 7);
    let ws = s.weights || [];
    if (!latestWeight(ws) && s.pet && Number(s.pet.weight) > 0) ws = ws.concat([{ kg: Number(s.pet.weight), date: dkey() }]);   /* 체중 기록이 없으면 프로필 체중을 씁니다 */
    const t = waterTarget(s.pet.species, ws, s.logs, foods(), w7 ? w7.avg : null);
    const c = waterCfg();
    if (c.goalMl > 0) { t.auto = t.goal; t.goal = Math.round(c.goalMl); t.manual = true; }
    return t;
  }
  /* 물 설정(아이별): 그릇에 새로 갈아 주는 양 · 하루 목표(직접) · 마시는 횟수 가정 · 1회 마신 양(직접). 비우면 자동 계산 */
  function waterCfg() {
    const c = (S.pet && S.pet.water) || {};
    return { bowlMl: Number(c.bowlMl) > 0 ? Number(c.bowlMl) : 0, goalMl: Number(c.goalMl) > 0 ? Number(c.goalMl) : 0, times: Number(c.times) >= 1 ? Math.min(20, Math.round(Number(c.times))) : 6, drinkMl: Number(c.drinkMl) > 0 ? Number(c.drinkMl) : 0 };
  }
  /* 한 번 마셨다고 눌렀을 때 더해지는 양(추정): 직접 입력 > 하루 목표 ÷ 마시는 횟수(5ml 단위, 10~300ml, 그릇 양 이하) */
  function drinkEst() {
    const c = waterCfg(); let ml = c.drinkMl, src = 'manual';
    if (!(ml > 0)) {
      const g = targetInfo().goal; if (!(g > 0)) return null;
      ml = Math.round(g / c.times / 5) * 5; src = 'auto';
    }
    ml = Math.max(10, Math.min(300, ml)); if (c.bowlMl > 0) ml = Math.min(ml, c.bowlMl);
    return { ml: Math.round(ml), src, times: c.times };
  }
  function quickWater(kind) {
    const c = waterCfg(); let ml;
    if (kind === 'bowl') { if (!(c.bowlMl > 0)) { toast('먼저 그릇에 채우는 양을 설정해 주시길 바랍니다'); return; } ml = c.bowlMl; }
    else { const d = drinkEst(); if (!d) { toast('체중을 먼저 등록하면 자동으로 계산됩니다. 또는 1회 마신 양을 직접 입력해 주시길 바랍니다'); return; } ml = d.ml; }
    waters().push({ id: uid(), ts: new Date().toISOString(), ml, method: '물그릇', est: true, memo: kind === 'bowl' ? '그릇 다 마심(채운 양 기준)' : '마셨어요(자동 추정)' });
    save(); render(); toast('물 ' + ml + 'ml(1회 추정) 기록했습니다');
  }
  function saveWaterCfg() {
    const n = (id) => { const v = Number((document.getElementById(id) || {}).value); return v > 0 ? v : 0; };
    S.pet.water = { bowlMl: n('iwc-bowl'), goalMl: n('iwc-goal'), times: n('iwc-times') || 6, drinkMl: n('iwc-drink') };
    save(); render(); toast('물 설정을 저장했습니다');
  }
  function cfgCard(t) {
    const c = waterCfg(), d = drinkEst(), mr = mer(S.pet, S.weights);
    const inp = (id, v, ph) => '<input class="input" id="' + id + '" type="number" min="0" step="1" inputmode="numeric" value="' + (v || '') + '" placeholder="' + ph + '" style="font-family:var(--mono)">';
    const basis = t.basis ? ('체중 ' + t.basis.weightKg + 'kg × ' + t.basis.perKg + 'ml/kg' + (t.basis.foodWaterMl != null ? ' − 음식 수분 ' + t.basis.foodWaterMl + 'ml' : '') + (t.basis.adj && t.basis.adj.indexOf('활동량 보정 +10%') >= 0 ? ' + 활동량 10%' : '')) : '';
    return '<div class="sec-head"><h2>물 마셨습니다' + qh('마셨을 때 한 번 누르면 1회 추정량(하루 목표 ÷ 마시는 횟수)만큼 더합니다. 추정값입니다.' + (d ? '<br>지금 1회 추정량 ' + d.ml + 'ml — ' + (d.src === 'manual' ? '직접 입력한 값' : '하루 목표 ' + nf(t.goal) + 'ml ÷ ' + d.times + '번') : '')) + '</h2><span class="rule"></span></div>' +
      '<div class="card" style="padding:14px 18px">' +
      '<div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn btn-primary" data-iact="w-quick"' + (d ? '' : ' disabled') + '>물 마셨습니다 · ' + (d ? '1회 +' + d.ml + 'ml' : '1회 추정량 계산 전') + '</button>' +
      (c.bowlMl > 0 ? '<button class="btn btn-line" data-iact="w-quick" data-v="bowl">그릇 다 마셨습니다 +' + c.bowlMl + 'ml</button>' : '') + '</div>' +
      (d ? ''  : '<div class="tiny" style="margin-top:8px;color:var(--ink-3)">체중(프로필 또는 체중 기록)을 등록하면 자동 계산됩니다. <button type="button" class="linkbtn" data-act="add-weight" data-ds-new="2026-11-16">체중 기록하러 가기</button></div>') +
      '<details class="mi-more" style="margin-top:12px"><summary style="cursor:pointer;font-size:13.5px;font-weight:700;min-height:40px;display:flex;align-items:center">설정 · 계산 방법 ›</summary>' +
      '<div class="grid2" style="margin-top:8px"><div class="field"><label>그릇에 새로 갈아 주는 양 (ml)</label>' + inp('iwc-bowl', c.bowlMl, '예: 300') + '</div>' +
      '<div class="field"><label>하루 목표 직접 입력 (ml · 하루 전체)</label>' + inp('iwc-goal', c.goalMl, t.auto != null ? '자동 ' + t.auto : (t.goal != null ? '자동 ' + t.goal : '비우면 자동')) + '</div></div>' +
      '<div class="grid2" style="margin-top:10px"><div class="field"><label>하루 마시는 횟수 (가정)</label>' + inp('iwc-times', c.times, '6') + '</div>' +
      '<div class="field"><label>1회 마신 양 직접 입력 (ml · 한 번에)</label>' + inp('iwc-drink', c.drinkMl, d ? '자동 ' + d.ml : '비우면 자동') + '</div></div>' +
      '<div class="row" style="margin-top:12px"><button class="btn btn-line" data-iact="w-cfg-save">설정 저장</button></div>' +
      '<div class="tiny" style="margin-top:12px;color:var(--ink-3);line-height:1.75"><b style="color:var(--ink-2)">어떤 공식입니까</b><br>' +
      '· 하루 목표(하루 전체) = 체중 × 55ml(강아지) · 50ml(고양이). 수의영양학에서 일반 참고 범위로 널리 인용되는 값(강아지 약 50~60ml/kg, 고양이 약 40~60ml/kg)의 중간값입니다.<br>' +
      '· 습식·수분 함량을 등록한 사료를 급여한 날은 음식으로 먹은 수분만큼 빼고, 최근 7일 산책이 하루 평균 60분 이상이면 10% 더합니다.<br>' +
      (mr && mr.mer ? '· 대조값: 미국 NRC(2006) 「개·고양이 영양 요구량」은 물 필요량을 대사 에너지 1kcal당 약 1ml로 봅니다. 이 아이의 권장 ' + mr.mer + 'kcal 기준 약 ' + mr.mer + 'ml(음식 속 수분 포함)입니다.<br>' : '') +
      (basis ? '· 지금 계산: ' + esc(basis) + (t.manual ? ' → 직접 입력한 ' + nf(t.goal) + 'ml 사용 중' : ' = ' + nf(t.goal) + 'ml') + '<br>' : '') +
      '· 더운 날, 습식 위주 식사, 운동량, 나이·건강 상태에 따라 실제 필요량은 다릅니다. 참고용이며 진단이 아닙니다. 갑자기 많이 마시거나 거의 안 마시면 수의사와 상담해 주시길 바랍니다.</div></details></div>';
  }
  /* 강아지 물그릇 아이콘: 하루 목표를 「마시는 횟수」 칸으로 나눠, 물 마셨어요를 누를 때마다 한 칸씩 줄어요(물그릇이 바닥나는 그림) */
  let bowlUid = 0, bowlPrev = null;
  function bowlCard(t, tw) {
    const c = waterCfg();
    if (!(t && t.goal > 0)) return '';
    const n = c.times, used = Math.min(n, Math.round(tw.ml / t.goal * n)), left = n - used, frac = left / n;
    const H = 38, to = Math.round((1 - frac) * H), from = bowlPrev == null ? to : bowlPrev;
    bowlPrev = to;
    const id = 'mib' + (++bowlUid), body = 'M10 22H110Q108 62 60 64Q12 62 10 22Z';
    return '<div class="mi-bowl"><svg viewBox="0 0 120 76" role="img" aria-label="물그릇 남은 물 ' + left + '/' + n + '칸">' +
      '<defs><clipPath id="' + id + '"><path d="' + body + '"/></clipPath></defs>' +
      '<g clip-path="url(#' + id + ')"><rect class="bw' + (from !== to ? ' mv' : '') + '" x="0" y="24" width="120" height="60" style="--from:' + from + 'px;--to:' + to + 'px;transform:translateY(' + to + 'px)"/></g>' +
      '<path d="' + body + '" fill="none" stroke="var(--ink-2,#555)" stroke-width="3" stroke-linejoin="round"/>' +
      '<path d="M6 22H114" stroke="var(--ink-2,#555)" stroke-width="4" stroke-linecap="round"/>' +
      '<path d="M40 68H80" stroke="var(--ink-2,#555)" stroke-width="4" stroke-linecap="round"/>' +
      (left === 0 ? '<text x="60" y="50" text-anchor="middle" font-size="11" fill="var(--ink-2,#555)">바닥입니다</text>' : '') +
      '</svg><div class="bt"><b>물그릇 ' + left + '/' + n + '칸 남음</b><br>' + tw.ml + ' / ' + nf(t.goal) + 'ml' + (left === 0 ? ' · 오늘 목표를 다 채웠습니다' : '') + '</div></div>';
  }
  function todayWater() {
    const k = dkey();
    const recs = waters().filter((w) => dkey(new Date(w.ts)) === k);
    return { recs, ml: recs.reduce((s2, r) => s2 + (Number(r.ml) || 0), 0) };
  }
  function todayKcal() {
    const k = dkey();
    const recs = (S.logs || []).filter((l) => l.kcal != null && dkey(new Date(l.ts)) === k);
    return { recs, kcal: recs.reduce((s2, r) => s2 + Number(r.kcal), 0), grams: recs.reduce((s2, r) => s2 + (Number(r.grams) || 0), 0) };
  }

  /* ---------- 홈 화면 카드 ---------- */
  function homeCards() {
    css();
    const s = active();
    const t = targetInfo();
    const tw = todayWater();
    const ach = achievement(tw.ml, tw.recs.length ? t.goal : (t.goal != null ? t.goal : null));
    const tk = todayKcal();
    const m = mer(s.pet, s.weights);
    const w7 = windowAvg(waterByDay(waters()), 0, 7);
    const k7 = windowAvg(kcalByDay(s.logs || []), 0, 7);
    const an = analyses({ waters: waters(), logs: s.logs || [], walks: s.walks || [], weights: s.weights || [], target: t.goal });
    const wLine = tw.recs.length
      ? ('오늘 ' + tw.ml + 'ml 기록' + (t.goal != null ? ' · 하루 목표 ' + nf(t.goal) + 'ml · 달성률 ' + (ach ? ach.rate : '-') + '%' : ''))
      : '아직 기록이 없습니다' + (t.goal != null ? ' (하루 목표 ' + nf(t.goal) + 'ml)' : '');
    const split = mealSplit(s.logs || [], dkey());
    const fLine = tk.recs.length
      ? ('오늘 총 ' + nf(Math.round(tk.kcal)) + 'kcal · ' + nf(Math.round(tk.grams)) + 'g · ' + tk.recs.length + '회' + (split.length ? ' — ' + split.map((x) => esc(x.label) + ' ' + nf(x.kcal)).join(' · ') : ''))
      : '아직 기록이 없습니다' + (m && m.mer ? ' (참고 권장 ' + nf(m.mer) + 'kcal)' : '');
    return '' +
      '<div class="sec-head"><h2 data-fold-label="수분">오늘의 수분</h2><span class="rule"></span><span class="side"><button class="linkbtn" data-act="route" data-v="water">상세 보기</button></span></div>' +
      '<div class="card" style="padding:14px 18px;cursor:pointer" data-act="route" data-v="water">' +
      meter('오늘 마신 물', tw.recs.length ? tw.ml : null, t.goal != null ? t.goal : 0, 'ml', '하루 목표') +
      bowlCard(t, tw) +
      '<div class="tiny" style="color:var(--ink-3);line-height:1.6">' + esc(wLine) + (w7 ? ' · 최근 7일 평균 ' + nf(w7.avg) + 'ml' : '') + '</div>' +
      (an.length ? '<div class="tiny" style="margin-top:6px;color:var(--ink-2)">' + esc(an[0]) + '</div>' : '') +
      '</div>' +
      (drinkEst() ? '<div style="margin-top:8px"><button class="btn btn-line btn-sm" data-iact="w-quick">물 마셨습니다 · 1회 +' + drinkEst().ml + 'ml (추정)</button></div>' : '') +
      '<div class="sec-head"><h2 data-fold-label="급여·칼로리">오늘의 급여 · 칼로리</h2><span class="rule"></span><span class="side"><button class="linkbtn" data-act="route" data-v="food">상세 보기</button></span></div>' +
      '<div class="card" style="padding:14px 18px;cursor:pointer" data-act="route" data-v="food">' +
      meter('오늘 섭취 칼로리', tk.recs.length ? Math.round(tk.kcal) : null, m && m.mer ? m.mer : 0, 'kcal', '참고 권장') +
      '<div class="tiny" style="color:var(--ink-3);line-height:1.6">' + fLine + (k7 ? ' · 최근 7일 평균 ' + nf(k7.avg) + 'kcal' : '') + '</div>' +
      '</div>';
  }

  /* 설명은 제목 옆 ? 안으로(2026-11-26 대표 「글이 너무 많아」 — datasmith-fit.css .dsq) */
  const qh = (html) => '<details class="dsq"><summary aria-label="설명 보기">?</summary><div>' + html + '</div></details>';
  /* ---------- 음수량 상세 ---------- */
  function viewWater() {
    css();
    const s = active();
    const t = targetInfo();
    const tw = todayWater();
    const ach = achievement(tw.ml, tw.recs.length ? t.goal : null);
    const wd = waterByDay(waters());
    const w7 = windowAvg(wd, 0, 7), w30 = windowAvg(wd, 0, 30);
    const an = analyses({ waters: waters(), logs: s.logs || [], walks: s.walks || [], weights: s.weights || [], target: t.goal });
    const groups = {};
    waters().slice().sort((a, b) => new Date(b.ts) - new Date(a.ts)).forEach((w) => { const k = dkey(new Date(w.ts)); (groups[k] = groups[k] || []).push(w); });
    return '' +
      '<div class="sec-head"><h2>음수량' + (t.basis ? qh('하루 목표 계산 기준(한 번에 마시는 양이 아닙니다) — 체중 ' + t.basis.weightKg + 'kg(' + esc(fmtLong(t.basis.weightDate)) + ' 측정) × ' + t.basis.perKg + 'ml/kg' + (t.basis.foodWaterMl != null ? ' · 음식 수분 ' + t.basis.foodWaterMl + 'ml 제외' : ' · 사료 수분 함량 미등록 (추정하지 않습니다)') + (t.basis.adj && t.basis.adj.length ? ' · ' + esc(t.basis.adj.join(', ')) : '') + '. 수의학적 일반 참고 범위이며 처방이 아닙니다.') : '') + '</h2><span class="rule"></span><span class="side"><button class="btn btn-primary btn-sm" data-iact="w-add">＋ 기록 추가</button></span></div>' +
      '<div class="card" style="padding:14px 18px">' +
      stat('오늘 마신 합계', tw.recs.length ? tw.ml + '<small>ml</small>' : '기록 없음') +
      stat('하루 목표(하루 전체)', t.goal != null ? t.goal + '<small>ml</small>' : '—') +
      bowlCard(t, tw) +
      (t.goal == null ? '<div class="tiny" style="color:var(--ink-3)">' + esc(t.reason || '') + ' 몸무게를 먼저 기록하시길 바랍니다.</div>' : '') +
      (ach ? stat('목표 대비', (ach.lack ? '−' + ach.lack : '+' + ach.over) + '<small>ml · 달성률 ' + ach.rate + '%</small>') : '') +
      stat('최근 7일 평균', w7 ? nf(w7.avg) + '<small>ml · 기록 ' + w7.days + '일</small>' : '—') +
      stat('최근 30일 평균', w30 ? w30.avg + '<small>ml · 기록 ' + w30.days + '일</small>' : '—') +
      '</div>' +
      cfgCard(t) +
      '<div class="sec-head"><h2>최근 7일</h2><span class="rule"></span></div><div class="card">' + bars(wd, 7, 'ml', t.goal) + '</div>' +
      '<div class="sec-head"><h2>최근 30일</h2><span class="rule"></span></div><div class="card">' + bars(wd, 30, 'ml', t.goal) + '</div>' +
      '<div class="sec-head"><h2>기록 목록</h2><span class="rule"></span></div>' +
      '<div class="card mi-list">' + (Object.keys(groups).length ?
        Object.keys(groups).map((k) => '<div style="padding:8px 16px 2px;border-bottom:1px solid var(--line)"><div class="tiny" style="font-weight:700;color:var(--ink-2)">' + esc(k) + ' · 합계 ' + groups[k].reduce((s2, r) => s2 + (Number(r.ml) || 0), 0) + 'ml</div>' +
          groups[k].map((w) => '<div class="act-row"><div class="act-ic">' + petIc('water') + '</div><div style="flex:1"><div style="font-size:13px;font-weight:600">' + (w.ml || 0) + 'ml · ' + esc(w.method || '물그릇') + (w.est ? ' · 추정' : '') + '</div><div class="tiny" style="color:var(--ink-3)">' + esc(hhmm(new Date(w.ts))) + (w.memo ? ' · ' + esc(w.memo) : '') + '</div></div><button class="linkbtn" data-iact="w-edit" data-v="' + w.id + '">수정</button><button class="linkbtn" data-iact="w-del" data-v="' + w.id + '">삭제</button></div>').join('') + '</div>').join('')
        : '<div class="empty" style="padding:22px"><p>아직 음수량 기록이 없습니다.</p></div>') + '</div>' +
      '<div class="sec-head"><h2>분석' + qh('음수량 변화는 기록으로 본 참고이며 진단이 아닙니다. 물을 제한하거나 억지로 먹이지 마시고, 탈수가 의심되거나 갈증 · 소변량 변화가 이어지면 수의사와 상담하시길 바랍니다.') + '</h2><span class="rule"></span></div>' +
      '<div class="card" style="padding:14px 18px">' + (an.length ? an.map((x) => '<div class="tiny" style="line-height:1.8;color:var(--ink-2)">· ' + esc(x) + '</div>').join('') : '<div class="tiny" style="color:var(--ink-3)">기록이 쌓이면 흐름을 보여 드립니다.</div>') + '<div class="tiny" style="margin-top:6px;color:var(--ink-3)">참고용이며 진단이 아닙니다.</div></div>';
  }

  /* ---------- 급여·칼로리 상세 ---------- */
  function viewFood() {
    css();
    const s = active();
    const tk = todayKcal();
    const m = mer(s.pet, s.weights);
    const kd = kcalByDay(s.logs || []);
    const k7 = windowAvg(kd, 0, 7), k30 = windowAvg(kd, 0, 30);
    const split = mealSplit(s.logs || [], dkey());
    const splitMax = Math.max.apply(null, split.map((x) => x.kcal).concat(1));
    const linked = (s.logs || []).filter((l) => l.kcal != null).sort((a, b) => new Date(b.ts) - new Date(a.ts)).slice(0, 40);
    /* 연결 안 된 기록(2026-11-23 대표 「한 번 등록해 놓으면 굳이 띄워야 될까」): 이미 등록한 사료와 이름이 같은 기록은 줄마다 보이지 않고 「한 번에 연결」 한 줄로, 나머지는 이름마다 한 줄(횟수) */
    const nameOf = (l) => String(l.name || '').trim();
    const foodNames = {}; foods().forEach((f) => { foodNames[String(f.name || '').trim()] = 1; });
    const unl = (s.logs || []).filter((l) => l.kcal == null && l.unit === 'g' && l.amount > 0);
    const sameN = unl.filter((l) => foodNames[nameOf(l)]).length;
    const byName = {}; unl.filter((l) => !foodNames[nameOf(l)]).sort((a, b) => new Date(b.ts) - new Date(a.ts)).forEach((l) => { const k = nameOf(l); if (!byName[k]) byName[k] = { l, n: 0 }; byName[k].n++; });
    const unlinked = Object.keys(byName).slice(0, 10).map((k) => byName[k]);
    return '' +
      '<div class="sec-head"><h2>급여 · 칼로리' + qh('권장 칼로리는 체중과 중성화 여부가 있을 때만 RER/MER 일반식으로 계산한 참고 값입니다. ' + (window.DS_PET_REF ? '계수는 ' + esc(window.DS_PET_REF.source) + ' 기준이고, ' + esc(window.DS_PET_REF.checked) + '에 확인했습니다.' : '') + ' 성장기·임신·수유 중이거나 질환 관리 중에는 맞지 않을 수 있으니 급여량은 수의사와 상담해 주시길 바랍니다.') + '</h2><span class="rule"></span><span class="side"><button class="btn btn-primary btn-sm" data-iact="f-add">＋ 사료 등록</button></span></div>' +
      '<div class="card" style="padding:14px 18px">' +
      stat('오늘 총 섭취 칼로리', tk.recs.length ? nf(Math.round(tk.kcal)) + '<small>kcal</small>' : '기록 없음') +
      stat('오늘 총 급여량', tk.recs.length ? nf(Math.round(tk.grams)) + '<small>g · ' + tk.recs.length + '회</small>' : '—') +
      stat('참고 권장 칼로리', m ? (m.mer ? nf(m.mer) + '<small>kcal · RER ' + m.rer + '</small>' : '—') : '—') +
      (m && !m.mer ? '<div class="tiny" style="color:var(--ink-3)">' + esc(m.note) + ' <button type="button" class="linkbtn" data-act="route" data-v="profile" data-ds-new="2026-11-16">프로필에서 입력하기</button></div>' : '') +
      (k7 ? stat('최근 7일 평균', nf(k7.avg) + '<small>kcal · 기록 ' + k7.days + '일</small>') : '') +
      (k30 ? stat('최근 30일 평균', nf(k30.avg) + '<small>kcal · 기록 ' + k30.days + '일</small>') : '') +
      '<div class="tiny" style="color:var(--ink-3)">권장 칼로리는 참고 값입니다.</div>' +
      '</div>' +
      '<div class="sec-head"><h2>오늘 사료별 비중</h2><span class="rule"></span></div>' +
      '<div class="card" style="padding:14px 18px">' + (split.length ? split.map((x) =>
        '<div style="margin-bottom:8px"><div class="row" style="justify-content:space-between"><span class="tiny" style="font-weight:600">' + esc(x.label) + '</span><span class="mono" style="font-size:12px">' + x.kcal + 'kcal</span></div><div style="height:6px;background:var(--line);border-radius:3px;margin-top:4px"><div style="height:6px;border-radius:3px;background:var(--green,#A8432F);width:' + Math.max(Math.round(x.kcal / splitMax * 100), 3) + '%"></div></div></div>').join('') : '<div class="tiny" style="color:var(--ink-3)">아직 없습니다. 사료를 등록하면 g으로 남긴 급여의 칼로리를 셉니다.</div>') + '</div>' +
      '<div class="sec-head"><h2>급여 기록 · 칼로리 연결</h2><span class="rule"></span></div>' +
      '<div class="card mi-list">' + (linked.length ? linked.map((l) =>
        '<div class="act-row"><div class="act-ic">' + petIc('kcal') + '</div><div style="flex:1"><div style="font-size:13px;font-weight:600">' + esc(l.name) + ' · ' + nf(Math.round(l.kcal)) + 'kcal</div><div class="tiny" style="color:var(--ink-3)">' + esc(fmtLong(l.ts)) + ' ' + esc(hhmm(new Date(l.ts))) + ' · ' + (l.grams || l.amount || '?') + 'g × ' + (l.perG || '?') + 'kcal/g (그때 기준 그대로)</div></div><span class="mi-acts"><button class="linkbtn" data-iact="l-detach" data-v="' + l.id + '">연결 해제</button></span></div>').join('')
        : '<div class="empty" style="padding:22px"><p>아직 없습니다.</p></div>') +
        ((sameN || unlinked.length) ? '<div style="border-top:2px solid var(--line)">' +
          (sameN ? '<div class="act-row"><div class="act-ic">' + petIc('kcal') + '</div><div style="flex:1"><div style="font-size:13px;font-weight:600">등록한 사료와 이름이 같은 기록 ' + sameN + '개</div><div class="tiny" style="color:var(--ink-3)">사료를 등록하기 전에 남긴 기록입니다</div></div><span class="mi-acts"><button class="linkbtn" data-iact="l-linkall" data-ds-new="2026-11-23">한 번에 연결</button></span></div>' : '') +
          unlinked.map((x) => '<div class="act-row"><div class="act-ic">' + petIc('unknown') + '</div><div style="flex:1"><div style="font-size:13px;font-weight:600">' + esc(x.l.name) + '</div><div class="tiny" style="color:var(--ink-3)">' + (x.n > 1 ? '기록 ' + x.n + '번 · 최근 ' + esc(fmtLong(x.l.ts)) : esc(fmtLong(x.l.ts)) + ' · ' + x.l.amount + 'g') + '</div></div><span class="mi-acts"><button class="linkbtn" data-iact="f-fromlog" data-v="' + x.l.id + '">사료/간식 등록</button><button class="linkbtn" data-iact="l-attach" data-v="' + x.l.id + '">사료/간식 연결</button></span></div>').join('') + '</div>' : '') + '</div>' +
      '<div class="sec-head"><h2>사료 목록</h2><span class="rule"></span><span class="side"><button class="linkbtn" data-iact="f-add">＋ 추가</button></span></div>' +
      '<div class="card mi-list">' + (foods().length ? foods().map((f) =>
        '<div class="act-row"><div class="act-ic">' + petIc('food') + '</div><div style="flex:1"><div style="font-size:13px;font-weight:600">' + esc(f.name) + (f.maker ? ' <span class="tiny" style="color:var(--ink-3)">· ' + esc(f.maker) + '</span>' : '') + '</div><div class="tiny" style="color:var(--ink-3)">' + [esc(f.type || ''), f.totalG && f.totalKcal ? '총 ' + f.totalG + 'g / ' + f.totalKcal + 'kcal' : '', f.perG ? '<b>1g당 ' + f.perG + 'kcal</b>' : '칼로리 미입력'].filter(Boolean).join(' · ') + (f.moisture != null && f.moisture !== '' ? ' · 수분 ' + f.moisture + '%' : '') + '</div>' + ingLine(f) + '</div><span class="mi-acts"><button class="linkbtn" data-iact="f-edit" data-v="' + f.id + '">수정</button><button class="linkbtn" data-iact="f-del" data-v="' + f.id + '">삭제</button></span></div>').join('')
        : '<div class="empty" style="padding:22px"><p>등록한 사료가 없습니다.</p></div>') + '</div>';
  }

  /* ---------- 모달 ---------- */
  /* 표준 모달 틀(m-head/m-body/m-foot)로 감싸 여백·스크롤·하단 버튼 고정을 다른 입력 창과 동일하게 맞춥니다 */
  function openStd(html) {
    var h3 = html.match(/<h3[^>]*>([\s\S]*?)<\/h3>/);
    var foot = html.match(/<div class="row"[^>]*>(<button[\s\S]*?)<\/div>$/);
    var body = html.replace(h3 ? h3[0] : '', '');
    if (foot) body = body.slice(0, body.lastIndexOf(foot[0]));
    var btns = foot ? foot[1].replace(/ btn-sm/g, '') : '';
    openModal('<div class="m-head"><div><h3>' + (h3 ? h3[1] : '') + '</h3></div><button class="icon-btn x" data-iact="close">✕</button></div>' +
      '<div class="m-body">' + body + '</div>' + (btns ? '<div class="m-foot">' + btns + '</div>' : ''));
  }
  function wModal(editId) {
    const s = active();
    const e = editId ? waters().filter((w) => w.id === editId)[0] : null;
    const d = new Date();
    openStd('' +
      '<h3 style="font-size:15px;font-weight:700">' + (e ? '음수량 수정' : '음수량 기록') + '</h3>' +
      '<div class="field" style="margin-top:10px"><label>날짜 · 시간</label><input class="input" id="iw-ts" type="datetime-local" value="' + (e ? new Date(new Date(e.ts).getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16) : new Date(Date.now() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)) + '"></div>' +
      '<div class="grid2" style="margin-top:10px"><div class="field"><label>음수량 (ml)</label><input class="input" id="iw-ml" type="number" min="0" step="1" inputmode="numeric" value="' + (e ? e.ml : '') + '" placeholder="예: 80"></div>' +
      '<div class="field"><label>음수 방식</label><select class="input" id="iw-mt">' + WATER_METHODS.map((x) => '<option ' + (e && e.method === x ? 'selected' : '') + '>' + x + '</option>').join('') + '</select></div></div>' +
      '<div class="field" style="margin-top:10px"><label>메모</label><input class="input" id="iw-memo" value="' + (e ? esc(e.memo || '') : '') + '" placeholder="선택"></div>' +
      '<div class="tiny" style="margin-top:8px;color:var(--ink-3)">하루에 여러 번 나눠 기록하면 자동으로 합쳐집니다. 재지 않은 양은 임의로 채우지 않습니다.</div>' +
      '<div class="row" style="justify-content:flex-end;gap:8px;margin-top:14px"><button class="btn btn-line btn-sm" data-iact="close">취소</button><button class="btn btn-primary btn-sm" data-iact="w-save" data-v="' + (e ? e.id : '') + '">저장</button></div>');
  }
  /* 급여 기록에서 「사료/간식 등록」(2026-11-23 대표 「먼저 기록해 둔 걸 사료로 전환하는 단추」): 그 기록의 이름 · 제조사 · 원재료를 채우고, 이름에 적힌 무게(예: 1.3kg)는 총중량으로 */
  let fromLog = null;
  function sameLogs(name) { return (S.logs || []).filter((l) => String(l.name || '').trim() === String(name || '').trim() && !l.foodId); }
  function foodFromLog(logId) {
    const l = (S.logs || []).filter((x) => x.id === logId)[0];
    if (!l) return;
    const ex = foods().filter((f) => String(f.name || '').trim() === String(l.name || '').trim())[0];
    if (ex) { toast('같은 이름의 사료가 이미 있습니다. 「사료/간식 연결」로 이어 주시길 바랍니다'); attachModal(logId); return; }
    const m = String(l.name || '').match(/(\d+(?:[.,]\d+)?)\s*(kg|g)\b/i);
    const g = m ? Math.round(Number(m[1].replace(',', '.')) * (/kg/i.test(m[2]) ? 1000 : 1)) : 0;
    fromLog = { name: String(l.name || '').trim(), maker: l.brand || '', totalG: g, ingredients: l.ingredients || '', type: l.type === '습식' ? '습식' : l.type === '간식' ? '간식' : '건식' };
    foodModal(null, fromLog);
  }
  function foodModal(editId, pre) {
    if (!pre) fromLog = null;
    const e = editId ? foods().filter((f) => f.id === editId)[0] : (pre ? { name: pre.name, maker: pre.maker, type: pre.type, totalG: pre.totalG, totalKcal: 0, perG: '—', memo: '' } : null);
    const nSame = pre ? sameLogs(pre.name).filter((l) => l.unit === 'g' && l.amount > 0).length : 0;
    openStd('' +
      '<h3 style="font-size:15px;font-weight:700">' + (editId ? '사료 정보 수정' : '사료 등록') + '</h3>' +
      (window.DS_OCR ? '<div style="margin-top:8px" data-ds-new="2026-11-16"><button class="btn btn-line btn-sm" data-iact="f-ocr">사료 봉투 사진으로 채우기</button><div class="tiny" id="if-ocr-st" role="status" style="margin-top:6px;color:var(--ink-3)"></div></div>' : '') +
      '<div class="grid2" style="margin-top:10px"><div class="field"><label>사료명</label><input class="input" id="if-name" value="' + (e ? esc(e.name) : '') + '" placeholder="예: A 사료"></div>' +
      '<div class="field"><label>제조사 (선택)</label><input class="input" id="if-maker" value="' + (e ? esc(e.maker || '') : '') + '"></div></div>' +
      '<div class="field" style="margin-top:10px"><label>사료 종류</label><div class="seg" id="if-type">' + FOOD_TYPES.map((x) => '<button class="' + ((e ? e.type : '건식') === x ? 'on' : '') + '" data-iact="f-type" data-v="' + x + '">' + x + '</button>').join('') + '</div></div>' +
      '<div class="grid2" style="margin-top:10px"><div class="field"><label>총중량 (g)</label><input class="input" id="if-g" type="text" maxlength="9" data-comma inputmode="numeric" value="' + (e && e.totalG ? Number(e.totalG).toLocaleString('ko-KR') : '') + '" placeholder="예: 2,000"></div>' +
      /* 칼로리는 봉투에 적힌 대로 1kg당(kcal/kg)으로 받음(2026-11-29 대표 「보통 키로당 기준 — 그렇게 적게 하고 알아서 계산」): 1g당 = ÷1000, 봉투 전체 = × 총중량 */
      '<div class="field"><label>1kg당 칼로리 (kcal/kg)</label><input class="input" id="if-k" type="text" maxlength="9" data-comma inputmode="numeric" value="' + (e && Number(e.perG) > 0 ? Math.round(Number(e.perG) * 1000).toLocaleString('ko-KR') : '') + '" placeholder="예: 3,800"></div></div>' +
      '<div class="statline"><span class="k">1g당 칼로리</span><span class="v" id="if-perg">' + (editId && e ? e.perG + '<small>kcal</small>' : '—') + '</span></div>' +
      '<div class="statline" style="margin-top:0"><span class="k">봉투 전체 칼로리</span><span class="v" id="if-tot">' + (editId && e && e.totalKcal ? Number(e.totalKcal).toLocaleString('ko-KR') + '<small>kcal</small>' : '—') + '</span></div>' +
      '<div class="tiny" style="color:var(--ink-3);margin-top:4px">봉투의 「대사 에너지 ○○ kcal/kg」 숫자를 그대로 넣으시길 바랍니다. 총중량은 몰라도 저장할 수 있습니다.</div>' +
      '<div class="field" style="margin-top:10px"><label>수분 함량 % (선택 — 아는 경우만)</label><input class="input" id="if-mo" type="number" min="0" max="100" inputmode="numeric" value="' + (e && e.moisture != null ? e.moisture : '') + '" placeholder="예: 10 (건식) / 80 (습식)"></div>' +
      /* 2026-11-26 대표 「여기 입력한 성분이 모든 기록의 성분 기준 — 성분 입력란이 없어」: 원재료를 여기서 넣고 고치면, 이 사료로 남긴 모든 급여 기록의 알러지 분석이 이 성분을 따릅니다 */
      '<div class="field" style="margin-top:10px" data-ds-new="2026-11-26"><label>원재료 · 성분 <span style="font-weight:400;color:var(--ink-3);font-size:11px">— 이 사료로 남긴 모든 급여 기록의 알러지 분석 기준</span></label><textarea class="textarea" id="if-ing" rows="3" maxlength="3000" placeholder="성분표의 원재료를 쉼표로 붙여넣으시길 바랍니다" style="font-size:12.5px;line-height:1.6">' + esc((e && e.ingredients) || (pre && pre.ingredients) || '') + '</textarea><div class="tiny" id="if-ing-hit" style="margin-top:6px"></div></div>' +
      '<div class="field" style="margin-top:10px"><label>메모</label><input class="input" id="if-memo" value="' + (e ? esc(e.memo || '') : '') + '"></div>' +
      (nSame ? '<label style="display:flex;gap:8px;align-items:center;margin-top:12px;font-size:13px;cursor:pointer"><input type="checkbox" id="if-link" checked style="width:18px;height:18px;accent-color:var(--ink)">같은 이름의 급여 기록 ' + nSame + '개도 이 사료로 칼로리 계산</label>' : '') +
      (!editId && window.PetChain ? PetChain.block('pet.food') : '') +   /* 2026-11-26 한 번에 등록: 사료 구입비 → 가계부 · 다시 살 날 → 캘린더 */
      '<div class="tiny" style="margin-top:8px;color:var(--ink-3)">급여 기록의 이름을 사료명과 똑같이 쓰면 급여량(g)에 맞춰 칼로리를 자동으로 계산합니다. 사료 정보를 수정해도 지난 기록의 계산값은 그대로입니다.</div>' +
      '<div class="row" style="justify-content:flex-end;gap:8px;margin-top:14px"><button class="btn btn-line btn-sm" data-iact="close">취소</button><button class="btn btn-primary btn-sm" data-iact="f-save" data-v="' + (editId && e ? e.id : '') + '">저장</button></div>');
    setTimeout(ingHit, 30);
  }
  function attachModal(logId) {
    const l = (S.logs || []).filter((x) => x.id === logId)[0];
    if (!l) return;
    if (!foods().length) { toast('먼저 사료를 등록해 주시길 바랍니다'); foodModal(); return; }
    openStd('' +
      '<h3 style="font-size:15px;font-weight:700">사료/간식 연결 · 칼로리 계산</h3>' +
      '<div class="tiny" style="margin-top:6px;color:var(--ink-3)">' + esc(fmtLong(l.ts)) + ' · ' + esc(l.name) + '</div>' +
      '<div class="field" style="margin-top:10px"><label>사료</label><select class="input" id="ia-food">' + foods().map((f) => '<option value="' + f.id + '">' + esc(f.name) + ' (1g당 ' + f.perG + 'kcal)</option>').join('') + '</select></div>' +
      '<div class="field" style="margin-top:10px"><label>급여량 (g)</label><input class="input" id="ia-g" type="number" min="1" inputmode="numeric" value="' + (l.unit === 'g' && l.amount > 0 ? l.amount : '') + '"></div>' +
      '<div class="statline"><span class="k">자동 계산된 섭취 칼로리</span><span class="v" id="ia-kcal">—</span></div>' +
      '<div class="row" style="justify-content:flex-end;gap:8px;margin-top:14px"><button class="btn btn-line btn-sm" data-iact="close">취소</button><button class="btn btn-primary btn-sm" data-iact="a-save" data-v="' + l.id + '">저장</button></div>');
    updAttach();
  }
  function updAttach() {
    const el = document.getElementById('ia-kcal');
    const g = Number((document.getElementById('ia-g') || {}).value);
    const fid = (document.getElementById('ia-food') || {}).value;
    const f = foods().filter((x) => x.id === fid)[0];
    if (el) el.innerHTML = (g > 0 && f) ? kcalFor(g, f.perG) + '<small>kcal</small>' : '—';
  }
  function updFood() {
    const el = document.getElementById('if-perg');
    const g = Number(String((document.getElementById('if-g') || {}).value || '').replace(/,/g, ''));
    const k = Number(String((document.getElementById('if-k') || {}).value || '').replace(/,/g, ''));
    const pg = perKgToG(k), tot = document.getElementById('if-tot');
    if (el) el.innerHTML = pg ? pg + '<small>kcal</small>' : '—';
    if (tot) tot.innerHTML = pg && g > 0 ? Math.round(g * k / 1000).toLocaleString('ko-KR') + '<small>kcal</small>' : '—';
  }

  /* ---------- 저장 액션 ---------- */
  function saveWater(editId) {
    const ts = (document.getElementById('iw-ts') || {}).value;
    const ml = Number((document.getElementById('iw-ml') || {}).value);
    const mt = (document.getElementById('iw-mt') || {}).value;
    const memo = ((document.getElementById('iw-memo') || {}).value || '').trim();
    if (!ts || !(ml > 0)) { toast('날짜·시간과 음수량(ml)을 확인해 주시길 바랍니다'); return; }
    const s = active();
    if (editId) { const w = waters().filter((x) => x.id === editId)[0]; if (w) { Object.assign(w, { ts: new Date(ts).toISOString(), ml, method: mt, memo }); } }
    else waters().push({ id: uid(), ts: new Date(ts).toISOString(), ml, method: mt, memo });
    save(); closeModal(); render(); toast('음수량 기록을 저장했습니다');
  }
  function saveFood(editId) {
    const name = ((document.getElementById('if-name') || {}).value || '').trim();
    const g = Number(String((document.getElementById('if-g') || {}).value || '').replace(/,/g, ''));
    const k = Number(String((document.getElementById('if-k') || {}).value || '').replace(/,/g, ''));
    const pg = perKgToG(k);
    if (!name || !pg) { toast('사료명과 1kg당 칼로리를 확인해 주시길 바랍니다'); return; }
    if (k > 9000 || k < 100) { if (!window.confirm('1kg당 칼로리가 ' + k.toLocaleString('ko-KR') + 'kcal 로 적혀 있습니다. 보통 건식은 3,000~4,500, 습식은 700~1,300 안팎입니다. 이대로 저장하시겠습니까?')) return; }
    const typeBtn = document.querySelector('#if-type .on');
    const vals = {
      name, maker: ((document.getElementById('if-maker') || {}).value || '').trim(), type: typeBtn ? typeBtn.dataset.v : '건식',
      totalG: g > 0 ? g : 0, totalKcal: g > 0 ? Math.round(g * k / 1000) : 0, perG: pg,
      moisture: (document.getElementById('if-mo') || {}).value === '' ? null : Number(document.getElementById('if-mo').value),
      memo: ((document.getElementById('if-memo') || {}).value || '').trim(),
      ingredients: String((document.getElementById('if-ing') || {}).value || '').trim().slice(0, 3000)
    };
    const chF = !editId && window.PetChain && document.querySelector('.dsc[data-dsc-flow="pet.food"]') ? PetChain.check('pet.food') : null;
    if (chF && chF.err) { toast(chF.err); return; }
    let nl = 0;
    if (editId) { const f = foods().filter((x) => x.id === editId)[0]; if (f) Object.assign(f, vals); }
    else {
      const nf = Object.assign({ id: uid() }, vals, !vals.ingredients && fromLog && fromLog.ingredients ? { ingredients: fromLog.ingredients } : {});
      foods().push(nf);
      const lk = document.getElementById('if-link');
      if (fromLog && lk && lk.checked) sameLogs(fromLog.name).forEach((l) => { if (l.unit === 'g' && l.amount > 0) { l.foodId = nf.id; l.grams = l.amount; l.perG = nf.perG; l.kcal = kcalFor(l.amount, nf.perG); nl++; } });
    }
    fromLog = null;
    if (chF) { try { const td = new Date(), dk0 = td.getFullYear() + '-' + String(td.getMonth() + 1).padStart(2, '0') + '-' + String(td.getDate()).padStart(2, '0'); PetChain.go('pet.food', chF.picks, { date: dk0, calTitle: '사료 구매', memo: ('사료 구입 · ' + name).slice(0, 60), src: '사료 정보' }); } catch (e) {} }
    save(); closeModal(); render(); toast(nl ? '사료/간식으로 등록하고 급여 기록 ' + nl + '개의 칼로리를 계산했습니다' : '사료 정보를 저장했습니다. 지난 기록의 계산값은 그대로입니다');
  }
  function saveAttach(logId) {
    const l = (S.logs || []).filter((x) => x.id === logId)[0];
    const g = Number((document.getElementById('ia-g') || {}).value);
    const fid = (document.getElementById('ia-food') || {}).value;
    const f = foods().filter((x) => x.id === fid)[0];
    if (!l || !f || !(g > 0)) { toast('사료와 급여량(g)을 확인해 주시길 바랍니다'); return; }
    l.foodId = f.id; l.grams = g; l.perG = f.perG; l.kcal = kcalFor(g, f.perG);
    save(); closeModal(); render(); toast('칼로리를 계산해 급여 기록에 저장했습니다');
  }
  function detach(logId) {
    const l = (S.logs || []).filter((x) => x.id === logId)[0];
    if (!l) return;
    delete l.foodId; delete l.grams; delete l.perG; delete l.kcal;
    save(); render(); toast('칼로리 연결을 해제했습니다');
  }

  /* ---------- 이벤트 ---------- */
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-iact]');
    if (!b) return;
    const a = b.dataset.iact, v = b.dataset.v;
    if (a === 'w-add') wModal();
    else if (a === 'w-edit') wModal(v);
    else if (a === 'w-del') { const s = active(); const i = waters().findIndex((x) => x.id === v); if (i >= 0 && window.confirm('이 음수량 기록을 삭제하시겠습니까?\n삭제하면 되돌릴 수 없습니다.')) { waters().splice(i, 1); save(); render(); toast('기록을 삭제했습니다'); } }
    else if (a === 'w-save') saveWater(v || null);
    else if (a === 'w-quick') quickWater(v || '');
    else if (a === 'w-cfg-save') saveWaterCfg();
    else if (a === 'f-add') foodModal();
    else if (a === 'f-edit') foodModal(v);
    else if (a === 'f-del') { const i = foods().findIndex((x) => x.id === v); if (i >= 0 && window.confirm('이 사료를 삭제하시겠습니까? 급여 기록의 지난 계산값은 그대로 남습니다')) { foods().splice(i, 1); save(); render(); toast('사료를 삭제했습니다. 급여 기록의 지난 계산값은 그대로 남습니다'); } }
    else if (a === 'f-save') saveFood(v || null);
    else if (a === 'f-ocr' && window.DS_OCR) {   /* 사진 한 장으로 기록하기(v3.46.0): 봉투의 이름·총중량·칼로리·수분을 읽어 칸을 채움. 사진은 이 기기 안에서만 읽고, 저장은 직접 누릅니다 */
      const st = document.getElementById('if-ocr-st'); b.disabled = true;
      window.DS_OCR.pick((t) => {
        b.disabled = false;
        const f = window.DS_OCR.petFood(t), got = [];
        const set = (id, val, lab) => { const el = document.getElementById(id); if (el && val != null && val !== '' && !el.value) { el.value = val; el.dispatchEvent(new Event('input', { bubbles: true })); got.push(lab); } };
        set('if-name', f.name, '사료명'); set('if-g', f.totalG, '총중량'); set('if-k', f.kcalKg || (f.totalKcal && f.totalG ? Math.round(f.totalKcal / f.totalG * 1000) : null), '1kg당 칼로리'); set('if-mo', f.moisture, '수분');
        if (st) st.textContent = got.length ? got.join(' · ') + ' 칸을 채웠습니다. 봉투와 같은지 확인하고 저장을 눌러 주시길 바랍니다.' : '봉투에서 무게나 칼로리를 찾지 못했습니다. 성분 표시가 잘 보이게 다시 찍어 주시길 바랍니다.';
      }, (state, p) => {
        if (!st) return;
        if (state === 'reading') st.textContent = '사진 속 글자를 읽는 중입니다' + (p ? ' (' + Math.round(p * 100) + '%)' : '') + '. 사진은 이 기기 안에서만 읽습니다.';
        if (state === 'fail') { b.disabled = false; st.textContent = '사진을 읽지 못했습니다. 다시 해 주시길 바랍니다.'; }
      });
    }
    else if (a === 'f-type') { document.querySelectorAll('#if-type .seg button, #if-type button').forEach((x) => x.classList.remove('on')); b.classList.add('on'); }
    else if (a === 'l-attach') attachModal(v);
    else if (a === 'f-fromlog') foodFromLog(v);
    else if (a === 'l-linkall') {   /* 이용자가 누를 때만: 등록한 사료와 이름이 같은 g 기록에 그 사료의 1g당 칼로리로 계산 */
      let n = 0; const by = {}; foods().forEach((f) => { by[String(f.name || '').trim()] = f; });
      (S.logs || []).forEach((l) => { const f = by[String(l.name || '').trim()]; if (f && l.kcal == null && l.unit === 'g' && l.amount > 0 && f.perG) { l.foodId = f.id; l.grams = l.amount; l.perG = f.perG; l.kcal = kcalFor(l.amount, f.perG); n++; } });
      save(); render(); toast(n ? '급여 기록 ' + n + '개를 사료와 연결해 칼로리를 계산했습니다' : '연결할 기록이 없습니다');
    }
    else if (a === 'l-detach') detach(v);
    else if (a === 'a-save') saveAttach(v);
    else if (a === 'close') closeModal();
  });
  document.addEventListener('input', (e) => {
    if (['if-g', 'if-k'].indexOf(e.target.id) >= 0) updFood();
    if (['ia-g', 'ia-food'].indexOf(e.target.id) >= 0) updAttach();
    if (e.target.id === 'if-ing') ingHit();
  });
  /* 사료 목록 줄: 원재료가 있으면 알러지 겹침을 한 줄로, 없으면 「원재료 넣기」(눌러 바로 수정 창) */
  function ingLine(f) {
    const ing = String(f.ingredients || '').trim();
    if (!ing) return '<button type="button" class="linkbtn" data-iact="f-edit" data-v="' + f.id + '" style="font-size:12px;margin-top:3px">원재료 넣기 ›</button>';
    let an = null; try { an = analyzeIngredients(ing); } catch (e) { return ''; }
    const labs = []; (an.hits || []).forEach((h) => { if (labs.indexOf(h.petLabel) < 0) labs.push(h.petLabel); });
    return '<div class="tiny" style="margin-top:3px;color:' + (labs.length ? 'var(--signal)' : 'var(--ok,var(--ink-3))') + '">' + (labs.length ? '알러지 겹침 · ' + labs.slice(0, 4).map(esc).join(', ') + (labs.length > 4 ? ' 외 ' + (labs.length - 4) + '개' : '') : '원재료 ' + an.total + '개 · 등록한 알러지와 겹침 없음') + '</div>';
  }
  function ingHit() { const el = document.getElementById('if-ing-hit'), v = String((document.getElementById('if-ing') || {}).value || '').trim(); if (!el) return; try { el.innerHTML = v && typeof feedAiHits === 'function' ? feedAiHits(v).replace(/^<br>/, '') : ''; } catch (e) { el.innerHTML = ''; } }

  /* ---------- 실이벤트 알림 (하루 1회 · 로그인 시에만 · 중복 키 서버 처리) ---------- */
  let notified = false, waitTries = 0;
  function notifyRules() {
    if (notified) return;
    /* 계정 기록을 받기 전(오래된 기기 기록)이거나 삭제한 프로필이면 알림을 만들지 않는다 */
    if (!window.__dsPetSynced) { if (++waitTries <= 24) setTimeout(notifyRules, 5000); return; }
    if (window.dsPetIsGone && window.dsPetIsGone()) return;
    try {
      const today = 'inr.' + dayKey(Date.now());
      if (localStorage.getItem(today)) return;
      const CFG = window.DATASMITH_CONFIG || {};
      if (!CFG.supabaseUrl || !window.supabase || !window.supabase.createClient) return;
      const sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey);
      sb.auth.getSession().then((r) => {
        if (!r || !r.data || !r.data.session) return;
        const s = active();
        if (!s.pet || !s.pet.name) return;
        const t = targetInfo();
        const w = waterByDay(waters());
        const kd = kcalByDay(s.logs || []);
        const push = (type, title, body, key, imp) => sb.rpc('push_service_notification', { p_svc: 'pet', p_type: type, p_title: title, p_body: body || '', p_href: '/pet/', p_dedupe: key, p_important: !!imp })
          .then((x) => { if (x && x.error) console.warn('[ds-pet-intake]', x.error.message); }).catch(() => {});
        const w2 = windowAvg(w, 0, 2), wp = windowAvg(w, 2, 7);
        if (w2 && w2.days >= 2 && wp && wp.days >= 3) {
          const d = (w2.avg - wp.avg) / wp.avg;
          if (d <= -0.4) push('water_drop', s.petI(pet.name) + '의 음수량이 평소보다 적습니다', '최근 이틀 평균 ' + w2.avg + 'ml (평소 ' + wp.avg + 'ml). 탈수가 의심되면 수의사와 상담해 보시길 바랍니다.', 'moapet:water:low:' + dayKey(Date.now()), false);
          if (d >= 0.6) push('water_spike', s.petI(pet.name) + '의 음수량이 평소보다 많습니다', '최근 이틀 평균 ' + w2.avg + 'ml (평소 ' + wp.avg + 'ml). 물을 너무 많이 마시거나 소변량이 계속 달라지면 수의사와 상담해 보시길 바랍니다.', 'moapet:water:high:' + dayKey(Date.now()), false);
        }
        const k2 = windowAvg(kd, 0, 2), kp = windowAvg(kd, 2, 7);
        if (k2 && k2.days >= 2 && kp && kp.days >= 3) {
          const d2 = (k2.avg - kp.avg) / kp.avg;
          if (Math.abs(d2) >= 0.5) push('kcal_shift', s.petI(pet.name) + '의 급여 칼로리가 평소와 많이 다릅니다', '최근 이틀 평균 ' + k2.avg + 'kcal (평소 ' + kp.avg + 'kcal). 기록으로 본 참고입니다.', 'moapet:kcal:shift:' + dayKey(Date.now()), false);
        }
        let miss = 0;
        for (let i = 1; i <= 3; i++) { if (w[dayKey(Date.now() - i * DAY)] == null) miss++; else break; }
        if (miss >= 3) push('water_missing', s.petI(pet.name) + '의 음수량 기록이 3일째 없습니다', '기록이 있어야 음수량 변화를 볼 수 있습니다. 재지 않은 날은 채우지 않아도 됩니다.', 'moapet:water:miss:' + dayKey(Date.now()), false);
        try { localStorage.setItem(today, '1'); } catch (e) {}
        notified = true;
      }).catch(() => {});
    } catch (e) {}
  }
  setTimeout(notifyRules, 9000);

  return {
    viewWater, viewFood, homeCards, linkLog,
    newFood: function (ing) { foodModal(); const t = document.getElementById('if-ing'); if (t) t.value = String(ing || '').slice(0, 3000); const n = document.getElementById('if-name'); if (n) setTimeout(() => { try { n.focus(); } catch (e) {} }, 60); },
    todaySummary: function () { try { const t = targetInfo(), w = todayWater(), k = todayKcal(), m = mer(active().pet, active().weights); return { ml: w.ml, has: w.recs.length > 0, goal: t.goal != null ? t.goal : null, kcal: k.recs.length ? Math.round(k.kcal) : null, mer: m && m.mer ? m.mer : null }; } catch (e) { return null; } },
    view: function () { return S.route === 'water' ? viewWater() : viewFood(); },
    __test: {
      dayKey, latestWeight, perGram, kcalFor, waterBase, foodWaterMl, waterTarget,
      waterByDay, kcalByDay, gramsByDay, walkMinByDay, windowAvg, achievement, streak, mealSplit, mer, analyses,
      WATER_METHODS, FOOD_TYPES
    }
  };
})();
