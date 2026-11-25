/* Pet · 건강 분석 모듈 (산책·몸무게·배변·배뇨·소변 pH)
   - 실제 기록된 데이터만 사용하며, 측정하지 않은 값을 임의로 만들지 않습니다.
   - 모든 분석은 수의학적 진단이 아니라 기록 기반의 참고용 인사이트입니다.
   - 몸무게는 '직접 측정(measured)'과 '이전 측정값 재사용(carried)'을 구분해 저장합니다. */
window.DS_PET_HEALTH = (function () {
  /* 변 모양 그림(직접 그린 단순 선 그림): 알갱이 → 울퉁불퉁 → 금 간 막대 → 매끈한 막대 → 부드러운 덩어리 → 퍼진 모양 → 물 */
  const SHAPE_IC = { 1: '<circle cx="6" cy="14" r="2.3"/><circle cx="12" cy="9" r="2.3"/><circle cx="18" cy="14" r="2.3"/>',
    2: '<circle cx="7" cy="12" r="3.6"/><circle cx="12" cy="12" r="3.6"/><circle cx="17" cy="12" r="3.6"/>',
    3: '<rect x="3" y="8" width="18" height="8" rx="4"/><path d="M9 8.5v3M14 16v-3"/>',
    4: '<rect x="3" y="8" width="18" height="8" rx="4"/>',
    5: '<ellipse cx="8" cy="13" rx="4.5" ry="3.2"/><ellipse cx="16.5" cy="11.5" rx="4" ry="3"/>',
    6: '<path d="M3 15c0-2.5 2.5-3 4.5-3 1 0 1.2-2 4.5-2s3.5 2 4.5 2c2 0 4.5.5 4.5 3s-4 3-9 3-9-.5-9-3z"/>',
    7: '<path d="M8 4s-3.5 4-3.5 6.5a3.5 3.5 0 0 0 7 0C11.5 8 8 4 8 4zM17 11s-2.5 3-2.5 5a2.5 2.5 0 0 0 5 0c0-2-2.5-5-2.5-5z"/>' };
  const SHAPES = [
    { v: 1, t: '매우 딱딱함', s: '매우 딱딱', d: '작고 단단한 알갱이 모양' },
    { v: 2, t: '딱딱함', s: '딱딱', d: '단단하고 건조한 형태' },
    { v: 3, t: '약간 단단함', s: '약간 단단', d: '형태는 유지하지만 다소 건조함' },
    { v: 4, t: '적정 형태', s: '적정', d: '촉촉하고 형태가 잘 유지됨' },
    { v: 5, t: '부드러움', s: '부드러움', d: '형태는 있으나 쉽게 변형됨' },
    { v: 6, t: '매우 무름', s: '무름', d: '형태가 거의 없는 무른 변' },
    { v: 7, t: '물설사', s: '물설사', d: '형태 없이 액체에 가까움' }
  ];
  const POOP_COLORS = ['갈색(정상)', '검은색', '흰색·회색', '초록색', '붉은색(혈변)', '노란색', '기타'];
  const PEE_COLORS = ['매우 옅은 노란색', '옅은 노란색', '일반적인 노란색', '진한 노란색', '붉은색 또는 분홍색', '갈색', '기타'];
  const PEE_STATUS = ['정상적으로 배뇨', '소변량이 적음', '평소보다 자주 배뇨', '배뇨 시 힘을 줌', '배뇨 시 불편해 보임', '기타'];
  const UT_METHODS = ['시험지', '측정 기기', '동물병원', '기타'];
  const DISCLAIMER = '건강 분석은 기록한 내용을 바탕으로 한 참고용입니다. 진단을 대신하지 않습니다.';
  let PERIOD = 7;
  let SEL = Object.create(null); // 내역 다중 선택 상태 — UI 전용 휘발성 값(백업 스키마 불변)

  const H = {}; // helpers (앱 전역 함수는 호출 시점에 접근)
  const dt = (iso) => new Date(iso);
  const dts = (iso) => { const d = dt(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const dtl = (iso) => { const d = dt(iso); return `${dts(iso)}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  const ago = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d; };
  const within = (iso, days) => !days || days === 0 || dt(iso) >= ago(days);
  const srt = (arr) => (arr || []).slice().sort((a, b) => dt(b.ts) - dt(a.ts));
  const shapeOf = (v) => SHAPES.find(s => s.v === Number(v)) || SHAPES[3];

  /* ---------- 통계 ---------- */
  function walkStats(days) {
    const w = (S.walks || []).filter(x => within(x.start, days));
    return { n: w.length, min: w.reduce((s, x) => s + (x.durationMin || 0), 0), km: w.reduce((s, x) => s + (x.distanceKm || 0), 0) };
  }
  function weeklyMin() {
    const out = [];
    for (let i = 6; i >= 0; i--) {
      const d = ago(i), k = dts(d.toISOString());
      const mins = (S.walks || []).filter(x => dts(x.start) === k).reduce((s, x) => s + (x.durationMin || 0), 0);
      out.push({ label: ['일', '월', '화', '수', '목', '금', '토'][d.getDay()], v: mins });
    }
    return out;
  }
  function weightSeries() {
    return (S.weights || []).slice().sort((a, b) => a.date < b.date ? -1 : 1)
      .map(w => ({ x: dts(w.date + 'T00:00:00'), y: Number(w.kg), label: `${w.kg}kg` }));
  }
  function weightStats() {
    const ws = (S.weights || []).slice().sort((a, b) => (a.date < b.date ? 1 : -1));
    const cur = ws[0] || null, prev = ws[1] || null;
    const delta = cur && prev ? +(cur.kg - prev.kg).toFixed(2) : null;
    const pct = cur && prev && prev.kg ? +((cur.kg - prev.kg) / prev.kg * 100).toFixed(1) : null;
    return { cur, prev, delta, pct, n: ws.length };
  }
  function poopStats(days) {
    const rows = srt((S.poops || []).filter(p => within(p.ts, days)));
    const n3 = rows.slice(0, 3);
    const avg3 = n3.length ? n3.reduce((s, p) => s + Number(p.shape || 4), 0) / n3.length : null;
    const flags = rows.filter(p => p.blood || p.mucus || p.straining || p.diarrhea).length;
    const softRun = rows.slice(0, 3).filter(p => Number(p.shape) >= 6).length;
    const hardRun = rows.slice(0, 3).filter(p => Number(p.shape) <= 2).length;
    const bloodEver = (S.poops || []).some(p => p.blood);
    return { rows, last: rows[0] || null, avg3, flags, softRun, hardRun, bloodEver, n7: (S.poops || []).filter(p => within(p.ts, 7)).length };
  }
  function peeStats(days) {
    const rows = srt((S.pees || []).filter(p => within(p.ts, days)));
    const tests = srt((S.utests || []).filter(t => within(t.ts, days)));
    const discomfort = rows.filter(p => p.discomfort || p.status === '배뇨 시 힘을 줌' || p.status === '배뇨 시 불편해 보임').length;
    const red = rows.some(p => (p.color || '').indexOf('붉은색') >= 0);
    const dark = rows.slice(0, 3).filter(p => p.color === '진한 노란색' || p.color === '갈색').length;
    const phCur = tests[0] || null, phPrev = tests[1] || null;
    return { rows, tests, last: rows[0] || null, discomfort, red, dark, phCur, phPrev, noVoid: rows.some(p => p.status === '소변량이 적음' && p.discomfort) };
  }

  /* ---------- 인사이트 (참고용 · 기록 기반) ---------- */
  function insights() {
    const out = [];
    const w7 = walkStats(7), wPrev = walkStatsByRange(7, 14);
    const wst = weightStats(), pst = poopStats(30), pe = peeStats(30);
    if (w7.n && wPrev.min >= 0 && (wPrev.n || w7.n)) {
      if (w7.min > wPrev.min * 1.2) out.push({ t: 'g', m: '이전 7일보다 산책 시간이 증가했습니다.' });
      else if (w7.min < wPrev.min * 0.8) out.push({ t: 'a', m: '이전 7일보다 산책 시간이 줄었습니다. 컨디션을 관찰해 주시길 바랍니다.' });
      else out.push({ t: 'n', m: '산책 활동량이 비교적 일정하게 유지되고 있습니다.' });
    } else if (!w7.n) out.push({ t: 'n', m: '산책 기록이 더 쌓이면 건강 분석을 보여 드립니다.' });
    if (wst.cur && wst.prev && wst.delta !== null) {
      const d = wst.delta;
      if (Math.abs(d) >= 0.05) out.push({ t: Math.abs(d) > wst.cur.kg * 0.05 ? 'a' : 'n', m: `몸무게가 지난 실측보다 ${d > 0 ? '+' : ''}${d}kg (${wst.pct > 0 ? '+' : ''}${wst.pct}%) 달라졌습니다.` });
      else out.push({ t: 'g', m: '몸무게가 이전 실측과 비슷하게 유지되고 있습니다.' });
    } else if (wst.n < 2) out.push({ t: 'n', m: '몸무게를 잰 기록이 적어서 변화를 보기 어렵습니다. (산책이 끝날 때 몸무게를 남기면 자동으로 쌓입니다)' });
    if (pst.last) {
      if (pst.softRun >= 2) out.push({ t: 'a', m: '최근 무른 변이 자꾸 나옵니다. 사료와 간식을 살펴봐 주시길 바랍니다.' });
      else if (pst.hardRun >= 2) out.push({ t: 'a', m: '최근 딱딱한 변이 자꾸 나옵니다. 물을 잘 마시는지 봐 주시길 바랍니다.' });
      else out.push({ t: 'g', m: `최근 대변 형태는 ${shapeOf(pst.last.shape).t}에 가깝게 유지되고 있습니다.` });
      if (pst.bloodEver || pst.flags >= 2) out.push({ t: 'r', m: '혈변·점액·힘주기 같은 주의 기록이 있습니다. 반복되면 수의사와 상담해 보시길 바랍니다.' });
    } else out.push({ t: 'n', m: '아직 대변 기록이 없습니다.' });
    if (pe.last) {
      if (pe.red || pe.noVoid) out.push({ t: 'r', m: '소변에 피가 보이거나 소변보기 힘들어한 기록이 있습니다. 소변을 아예 못 보면 응급일 수 있으니 빨리 병원에 가 보시길 바랍니다.' });
      else if (pe.discomfort >= 2) out.push({ t: 'a', m: '소변볼 때 불편해한 기록이 반복됩니다. 계속되면 수의사와 상담해 보시길 바랍니다.' });
      else if (pe.dark >= 2) out.push({ t: 'a', m: '최근 소변 색이 진하게 기록됐습니다. 물을 얼마나 마시는지 봐 주시길 바랍니다.' });
      if (pe.phCur && pe.phPrev && Math.abs(pe.phCur.ph - pe.phPrev.ph) >= 0.5) out.push({ t: 'a', m: `소변 pH가 이전 측정(${pe.phPrev.ph}) 대비 ${pe.phCur.ph}로 변화했습니다. 측정 시점·식단에 따라 달라질 수 있습니다.` });
      else if (pe.phCur) out.push({ t: 'n', m: `최근 소변 pH는 ${pe.phCur.ph}로 나왔습니다.` });
    } else out.push({ t: 'n', m: '아직 소변 기록이 없습니다.' });
    try { if (window.DS_PET_MEDS) window.DS_PET_MEDS.insights().forEach(x => out.push(x)); } catch (e) {}   /* 투약: 먹인 비율·바뀐 내역(참고용) */
    return out;
  }
  function walkStatsByRange(a, b) { // [a일 전, b일 전) 구간
    const lo = ago(b), hi = ago(a);
    const w = (S.walks || []).filter(x => { const t = dt(x.start); return t >= lo && t < hi; });
    return { n: w.length, min: w.reduce((s, x) => s + (x.durationMin || 0), 0), km: w.reduce((s, x) => s + (x.distanceKm || 0), 0) };
  }

  /* ---------- 차트 (SVG · 실측값만) ---------- */
  function lineChart(pts, unit, color) {
    if (!pts || pts.length < 2) return `<div class="h-empty">기록이 적어서 그래프를 그리지 않았습니다. 실측 기록이 2회 이상 쌓이면 보여 드립니다.</div>`;
    const W = 360, Hh = 170, P = 24;   /* 2026-11-25 대표 「통계 아래 시각화」: 휴대폰에서 글자가 읽히는 크기 */
    const ys = pts.map(p => p.y), ymin = Math.min(...ys), ymax = Math.max(...ys), span = (ymax - ymin) || 1;
    const X = i => P + i * (W - P * 2) / (pts.length - 1);
    const Y = v => Hh - P - (v - ymin) / span * (Hh - P * 2);
    const poly = pts.map((p, i) => `${X(i).toFixed(1)},${Y(p.y).toFixed(1)}`).join(' ');
    return `<svg viewBox="0 0 ${W} ${Hh}" style="width:100%;height:auto;display:block">
      <line x1="${P}" y1="${Hh - P}" x2="${W - P}" y2="${Hh - P}" stroke="#D8E0DA" stroke-width="1"/>
      ${pts.map((p, i) => `<circle cx="${X(i)}" cy="${Y(p.y)}" r="4" fill="${color || '#A8432F'}"/><text x="${X(i)}" y="${Y(p.y) - 10}" font-size="11.5" font-weight="700" text-anchor="middle" fill="var(--u-ink2,#3D362E)">${p.label || p.y}</text>${i % Math.ceil(pts.length / 6) === 0 || i === pts.length - 1 ? `<text x="${X(i)}" y="${Hh - 8}" font-size="10.5" text-anchor="middle" fill="var(--u-mid,#6B6359)">${p.x.slice(5).replace('-', '.')}</text>` : ''}`).join('')}
      <polygon points="${X(0).toFixed(1)},${Hh - P} ${poly} ${X(pts.length - 1).toFixed(1)},${Hh - P}" fill="${color || '#A8432F'}" opacity=".1"/><polyline points="${poly}" fill="none" stroke="${color || '#A8432F'}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>
    </svg>`;
  }
  function barChart(data, unit) {
    const max = Math.max(1, ...data.map(d => d.v));
    return `<div class="h-bars">${data.map(d => `<div class="h-bar" title="${d.v}${unit}"><i style="height:${Math.round(d.v / max * 100)}%"></i><span>${d.label}</span></div>`).join('')}</div>`;
  }

  /* ---------- 홈 요약 카드 ---------- */
  function homeCard() {
    const w7 = walkStats(7), wst = weightStats(), pst = poopStats(7), pe = peeStats(30), ins = insights();
    const urgent = ins.find(i => i.t === 'r');
    const wt = wst.cur ? `${wst.cur.kg}<small>kg</small>${wst.delta !== null && Math.abs(wst.delta) >= 0.05 ? `<em style="font-style:normal;font-size:11px;color:var(--ink-3)"> · 이전 실측 대비 ${wst.delta > 0 ? '+' : ''}${wst.delta}kg</em>` : wst.n < 2 ? '<em style="font-style:normal;font-size:11px;color:var(--ink-3)"> · 실측 1회</em>' : ''}` : '아직 기록이 없습니다';
    const wk = w7.n ? `${w7.n}회 · 총 ${w7.min}분 · ${w7.km.toFixed(1)}km` : '아직 기록이 없습니다';
    const pp = pst.last ? `${shapeOf(pst.last.shape).t} · ${esc(pst.last.color || '')}${pst.softRun >= 2 ? ' · 무른 변 반복' : pst.hardRun >= 2 ? ' · 딱딱한 변 반복' : ''}` : '아직 기록이 없습니다';
    const uu = pe.last ? `${esc(pe.last.color || '')} · ${esc(pe.last.status || '')}${pe.phCur ? ` · pH ${pe.phCur.ph}` : ''}` : '아직 기록이 없습니다';
    const one = urgent ? urgent.m : (ins.find(i => i.t === 'a') || ins.find(i => i.t === 'g') || ins[0] || {}).m || '기록이 쌓이면 건강 인사이트를 보여 드립니다.';
    return `<div class="sec-head"><h2 data-fold-label="건강">건강 분석</h2><span class="rule"></span><span class="side"><button class="linkbtn" data-act="route" data-v="report">상세 보고서</button></span></div>
    <div class="card h-card">
      <div class="h-grid">
        <div class="h-cell"><div class="k">현재 몸무게</div><div class="v">${wt}</div></div>
        <div class="h-cell"><div class="k">최근 7일 산책</div><div class="v">${wk}</div></div>
        <div class="h-cell"><div class="k">최근 대변</div><div class="v">${pp}</div></div>
        <div class="h-cell"><div class="k">최근 소변</div><div class="v">${uu}</div></div>
      </div>
      <div class="alert ${urgent ? 'r' : 'g'}" style="margin-top:12px"><span class="ai">${urgent ? '▲' : 'i'}</span><div>${esc(one)}<div class="tiny" style="margin-top:4px;color:var(--ink-3)">${esc(DISCLAIMER)}</div></div></div>
    </div>`;
  }

  /* ---------- 산책 종료 모달 (몸무게 입력 · 선택) ---------- */
  function walkEndModal(id) {
    const w = (S.walks || []).find(x => x.id === id);
    if (!w) return;
    const ws = (S.weights || []).slice().sort((a, b) => (a.date < b.date ? 1 : -1));
    const latest = ws[0] ? ws[0].kg : '';
    openModal(`<div class="m-head"><div><h3>산책 종료 · ${w.durationMin}분 ${w.distanceKm}km</h3><div class="s">몸무게는 선택입니다. 재지 않았다면 그대로 두시길 바랍니다</div></div>
      <button class="icon-btn x" data-act="close-modal">✕</button></div>
    <div class="m-body">
      <div class="field"><label>몸무게 (kg) — 선택</label>
        <input class="input" type="number" step="0.05" id="hwKg" value="${window.__hEndKg != null ? window.__hEndKg : latest}" style="font-family:var(--mono)">
        <div class="tiny muted" style="margin-top:6px">${latest ? '보이는 값은 지난번에 잰 몸무게입니다. 새로 쟀다면 고쳐 주시길 바랍니다. 그대로 저장하면 “이전 값 재사용”으로 기록됩니다.' : '이전 몸무게 기록이 없습니다. 비워 두면 몸무게 없이 저장됩니다.'}</div>
      </div>
      <div class="field" style="margin-top:12px"><label>산책 중 배변·배뇨 — 선택</label>
        <div class="chip-wrap">
          <button class="chip" data-act="h-end-poop" data-v="${w.id}">배변 기록하기</button>
          <button class="chip" data-act="h-end-pee" data-v="${w.id}">배뇨 기록하기</button>
        </div>
        ${(() => { const np = (S.poops || []).filter(x => x.walkId === w.id).length, nu = (S.pees || []).filter(x => x.walkId === w.id).length; return (np || nu) ? `<div class="tiny" style="margin-top:8px;color:var(--green)">이번 산책에 기록했습니다: 대변 ${np}번 · 소변 ${nu}번. 더 있으면 이어서 기록하고, 다 했으면 아래 「저장」을 눌러 주시길 바랍니다.</div>` : '<div class="tiny muted" style="margin-top:8px">여러 번 기록할 수 있습니다. 기록한 뒤 이 창으로 돌아옵니다.</div>'; })()}
      </div>
      ${window.PetWalkSigns ? window.PetWalkSigns.endField(w.id) : ''}
      ${window.DS_PET_GROOM && DS_PET_GROOM.open ? `<div class="field" style="margin-top:12px" data-ds-new="2026-11-25"><label>목욕 · 그루밍 — 선택</label>
        <div class="chip-wrap">${['bath', 'brush', 'nail', 'cut', 'teeth'].map(k => `<button class="chip" data-act="h-end-groom" data-k="${k}" data-v="${w.id}">${DS_PET_GROOM.label(k)}</button>`).join('')}</div>
        ${(() => { const g = (S.grooms || []).filter(x => x.walkId === w.id); return g.length ? `<div class="tiny" style="margin-top:8px;color:var(--green)">이번 산책에 기록했습니다 · ${g.map(x => esc(DS_PET_GROOM.label(x.kind))).join(', ')}</div>` : ''; })()}
      </div>` : ''}
      <div class="field" style="margin-top:12px"><label>메모</label><input class="input" id="hwNote" value="${esc(w.note || '')}" placeholder="예: 공원에서 배변 1회"></div>
    </div>
    <div class="m-foot"><button class="btn btn-line" data-act="close-modal">건너뛰기</button>
      <button class="btn btn-primary" style="flex:1" data-act="h-walk-end-save" data-v="${w.id}">저장</button></div>`, true);
  }
  function applyWalkWeight(w, raw, dateISO) {
    const v = Number(raw);
    if (!raw || !(v > 0)) { w.weightKg = null; w.weightSrc = null; return null; }
    const ws = (S.weights || []).slice().filter(x => x.kg).sort((a, b) => (a.date < b.date ? 1 : -1));
    const latest = ws[0] ? ws[0].kg : null;
    w.weightKg = v;
    w.weightSrc = (latest !== null && v === latest) ? 'carried' : 'measured';
    if (w.weightSrc === 'measured') {
      S.weights = S.weights || [];
      S.weights.push({ id: uid(), date: dts(dateISO || w.end || new Date().toISOString()), kg: v, bcs: (S.weights[S.weights.length - 1] || {}).bcs || 5, memo: '산책 기록에서 직접 측정', by: w.by || '나' });
    }
    return w.weightSrc;
  }

  /* ---------- 기록 폼 ---------- */
  function poopModal(editId, pre) {
    window.__hPhoto = null;
    const p = editId ? (S.poops || []).find(x => x.id === editId) : null;
    const d = p ? dtl(p.ts) : dtl((pre && pre.ts) || new Date().toISOString());
    openModal(`<div class="m-head"><div><h3>${p ? '대변 기록 수정' : '대변 기록'}</h3><div class="s">형태는 수의학 7단계 척도를 참고합니다</div></div>
      <button class="icon-btn x" data-act="close-modal">✕</button></div>
    <div class="m-body">
      <div class="field"><label>날짜 · 시간</label><input class="input" type="datetime-local" id="hpTs" value="${d}" style="font-family:var(--mono)"></div>
      <div class="field" style="margin-top:12px"><label>형태 · 단단함 (1~7)</label>
        <div class="chip-wrap" id="hpShapes">${SHAPES.map(s => `<button class="chip sm shp ${((p ? p.shape : (pre && pre.shape)) || 4) === s.v ? 'on' : ''}" data-act="h-pick-shape" data-v="${s.v}" aria-label="${s.v} · ${s.t}" title="${s.t} — ${s.d}"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SHAPE_IC[s.v]}</svg><span>${s.s}</span></button>`).join('')}</div>
        <div class="tiny muted" id="hpShapeDesc" style="margin-top:6px">${shapeOf((p ? p.shape : 4)).d}</div>
      </div>
      <div class="field" style="margin-top:12px"><label>색상</label>
        <select class="select" id="hpColor">${POOP_COLORS.map(c => `<option ${(p ? p.color : '') === c ? 'selected' : ''}>${c}</option>`).join('')}</select>
      </div>
      <div class="field" style="margin-top:12px"><label>특이 항목</label>
        <div class="chip-wrap">
          <label class="h-check"><input type="checkbox" id="hpMucus" ${(p && p.mucus) ? 'checked' : ''}> 점액</label>
          <label class="h-check"><input type="checkbox" id="hpBlood" ${(p && p.blood) ? 'checked' : ''}> 혈변</label>
          <label class="h-check"><input type="checkbox" id="hpStrain" ${(p && p.straining) ? 'checked' : ''}> 힘줌</label>
          <label class="h-check"><input type="checkbox" id="hpDiarr" ${(p && p.diarrhea) ? 'checked' : ''}> 설사</label>
        </div>
      </div>
      <div class="field" style="margin-top:12px"><label>사진 — 선택</label><input type="file" accept="image/*" id="hpPhoto" class="input" style="padding:8px"><div id="hpThumb"></div></div>
      <div class="field" style="margin-top:12px"><label>메모 — 선택</label><input class="input" id="hpMemo" value="${esc((p && p.memo) || '')}" placeholder="예: 산책 중 배변"></div>
      <div class="alert a" style="margin-top:12px"><span class="ai">i</span><div>혈변이나 반복 설사를 기록하면 건강 분석에서 수의사 상담을 안내해 드립니다. 기록 한 번만으로 판단하지는 않습니다.</div></div>
    </div>
    <div class="m-foot">${p ? `<button class="btn btn-line" data-act="h-poop-del" data-v="${p.id}" style="color:var(--signal)">삭제</button>` : ''}
      <button class="btn btn-line" data-act="close-modal">취소</button>
      <button class="btn btn-primary" style="flex:1" data-act="h-save-poop" data-v="${editId || ''}" data-walk="${(pre && pre.walkId) || (p && p.walkId) || ''}">저장</button></div>`, true);
  }
  function peeModal(editId, pre) {
    const p = editId ? (S.pees || []).find(x => x.id === editId) : null;
    const d = p ? dtl(p.ts) : dtl((pre && pre.ts) || new Date().toISOString());
    openModal(`<div class="m-head"><div><h3>${p ? '소변 기록 수정' : '소변 기록'}</h3><div class="s">색상과 배뇨 상태를 기록합니다</div></div>
      <button class="icon-btn x" data-act="close-modal">✕</button></div>
    <div class="m-body">
      <div class="field"><label>날짜 · 시간</label><input class="input" type="datetime-local" id="huTs" value="${d}" style="font-family:var(--mono)"></div>
      <div class="grid2" style="margin-top:12px">
        <div class="field"><label>소변 색상</label><select class="select" id="huColor">${PEE_COLORS.map(c => `<option value="${c}" ${(p ? p.color : '') === c ? 'selected' : ''}>${c === '붉은색 또는 분홍색' ? c + '(혈뇨)' : c}</option>`).join('')}</select></div>
        <div class="field"><label>배뇨 상태</label><select class="select" id="huStatus">${PEE_STATUS.map(c => `<option ${(p ? p.status : '') === c ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
      </div>
      <div class="grid2" style="margin-top:12px">
        <div class="field"><label>소변량 — 선택</label><input class="input" id="huAmount" value="${esc((p && p.amount) || '')}" placeholder="예: 적음 · 보통"></div>
        <div class="field"><label>배뇨 시 불편함</label><label class="h-check" style="margin-top:10px"><input type="checkbox" id="huDis" ${(p && p.discomfort) ? 'checked' : ''}> 불편해 보임</label></div>
      </div>
      <div class="field" style="margin-top:12px"><label>메모 — 선택</label><input class="input" id="huMemo" value="${esc((p && p.memo) || '')}"></div>
      <div class="alert r" style="margin-top:12px"><span class="ai">▲</span><div>소변에 피가 보이거나 소변을 전혀 못 보면 응급일 수 있습니다. 바로 수의사에게 가 보시길 바랍니다.</div></div>
    </div>
    <div class="m-foot">${p ? `<button class="btn btn-line" data-act="h-pee-del" data-v="${p.id}" style="color:var(--signal)">삭제</button>` : ''}
      <button class="btn btn-line" data-act="close-modal">취소</button>
      <button class="btn btn-primary" style="flex:1" data-act="h-save-pee" data-v="${editId || ''}" data-walk="${(pre && pre.walkId) || (p && p.walkId) || ''}">저장</button></div>`, true);
  }
  function utestModal(editId) {
    const t = editId ? (S.utests || []).find(x => x.id === editId) : null;
    const d = t ? dtl(t.ts) : dtl(new Date().toISOString());
    openModal(`<div class="m-head"><div><h3>${t ? '소변 pH 검사 수정' : '소변 pH 검사'}</h3><div class="s">실제로 잰 값만 저장합니다 (선택)</div></div>
      <button class="icon-btn x" data-act="close-modal">✕</button></div>
    <div class="m-body">
      <div class="grid2">
        <div class="field"><label>검사 날짜 · 시간</label><input class="input" type="datetime-local" id="htTs" value="${d}" style="font-family:var(--mono)"></div>
        <div class="field"><label>pH 수치</label><input class="input" type="number" step="0.1" min="1" max="14" id="htPh" value="${t ? t.ph : ''}" style="font-family:var(--mono)"></div>
      </div>
      <div class="grid2" style="margin-top:12px">
        <div class="field"><label>검사 방법 — 선택</label><select class="select" id="htMethod">${UT_METHODS.map(m => `<option ${(t ? t.method : '') === m ? 'selected' : ''}>${m}</option>`).join('')}</select></div>
        <div class="field"><label>검사 키트 · 제품 — 선택</label><input class="input" id="htKit" value="${esc((t && t.kit) || '')}"></div>
      </div>
      <div class="field" style="margin-top:12px"><label>메모 — 선택</label><input class="input" id="htMemo" value="${esc((t && t.memo) || '')}"></div>
      <div class="alert g" style="margin-top:12px"><span class="ai">i</span><div>pH는 식단·측정 시점·소변 상태에 따라 달라집니다. 달라지는 흐름 위주로 기록해 주시길 바랍니다. pH만으로 질환을 판단하지 않습니다.</div></div>
    </div>
    <div class="m-foot">${t ? `<button class="btn btn-line" data-act="h-utest-del" data-v="${t.id}" style="color:var(--signal)">삭제</button>` : ''}
      <button class="btn btn-line" data-act="close-modal">취소</button>
      <button class="btn btn-primary" style="flex:1" data-act="h-save-utest" data-v="${editId || ''}">저장</button></div>`, true);
  }


  /* 통계 맨 위 네 칸(2026-11-25 대표 「반려동물 통계 아래쪽 시각화」): 아이콘 칸 · 큰 숫자 · 작은 그림(7일 점 · 몸무게 흐름) — 누르면 그 기록으로 */
  function grTiles(w, wst, pst, pe, wm, wmPrev, series) {
    const dif = wm.n && wmPrev.n ? wm.min - wmPrev.min : null;
    const chip = (t, c) => `<em class="gk-chip" style="--c:${c}">${t}</em>`;
    const dots = (list, k) => { let o = ''; for (let i = 6; i >= 0; i--) { const d = dts(ago(i).toISOString()), n = list.filter(x => dts(x[k]) === d).length; o += `<i class="${n ? 'on' : ''}" title="${n}"></i>`; } return `<span class="gk-dots">${o}</span>`; };
    const spark = () => { const p = series.slice(-6); if (p.length < 2) return ''; const ys = p.map(x => x.y), mn = Math.min(...ys), mx = Math.max(...ys), sp = (mx - mn) || 1; return `<svg class="gk-sp" viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true"><polyline points="${p.map((x, i) => (i * 100 / (p.length - 1)).toFixed(1) + ',' + (24 - (x.y - mn) / sp * 20).toFixed(1)).join(' ')}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>`; };
    const T = (c, ic, k, v, u, sub, extra, go) => `<button type="button" class="gk" style="--c:${c}" data-act="route" data-v="${go}"><span class="gk-h"><span class="gk-ic">${GR.icon(ic, 17)}</span><span class="gk-k">${k}</span></span><b class="gk-v">${v}<small>${u}</small></b><span class="gk-s">${sub}</span>${extra}</button>`;
    return `<div class="gk4">`
      + T('#4F7A5A', 'walk', '산책 · ' + (PERIOD === 0 ? '전체' : PERIOD + '일'), w.n ? w.min : '0', '분', w.n ? `${w.n}회 · ${w.km.toFixed(1)}km` : '기록 없음', dif === null ? dots(S.walks || [], 'start') : chip((dif >= 0 ? '▲ ' : '▼ ') + Math.abs(dif) + '분 · 전주 대비', dif >= 0 ? '#4F7A5A' : '#B7862C'), 'activity')
      + T('#3C5A73', 'ruler', '몸무게', wst.cur ? wst.cur.kg : '—', wst.cur ? 'kg' : '', wst.delta !== null ? `이전 ${wst.prev.kg}kg 대비 ${wst.delta > 0 ? '+' : ''}${wst.delta}kg` : '실측 2회부터 비교', spark(), 'health')
      + T('#8A5A3C', 'paw', '대변 · 7일', pst.n7, '회', pst.last ? shapeOf(pst.last.shape).t : '기록 없음', pst.softRun >= 2 ? chip('무른 변 반복', '#B5473A') : pst.hardRun >= 2 ? chip('딱딱한 변 반복', '#B7862C') : dots(S.poops || [], 'ts'), 'excreta')
      + T('#B7862C', 'drop', '소변 · pH', pe.phCur ? pe.phCur.ph : '—', pe.phCur ? 'pH' : '', pe.last ? esc([pe.last.color, pe.last.status].filter(Boolean).join(' · ')) : '기록 없음', pe.phCur && pe.phPrev ? chip('이전 ' + pe.phPrev.ph, '#B7862C') : dots(S.pees || [], 'ts'), 'excreta')
      + `</div>`;
  }

  /* ---------- 상세 보고서 ---------- */
  function viewReport() {
    const days = PERIOD === 0 ? 0 : PERIOD;
    const w = walkStats(days), wst = weightStats(), pst = poopStats(days), pe = peeStats(days), ins = insights();
    const series = weightSeries();
    const wm = walkStatsByRange(0, 7), wmPrev = walkStatsByRange(7, 14);
    const merged = [].concat(
      (S.poops || []).map(p => ({ ts: p.ts, k: 'poop', r: p })),
      (S.pees || []).map(p => ({ ts: p.ts, k: 'pee', r: p })),
      (S.utests || []).map(t => ({ ts: t.ts, k: 'utest', r: t }))
    ).sort((a, b) => dt(b.ts) - dt(a.ts)).filter(x => within(x.ts, days));
    const phPts = (S.utests || []).slice().sort((a, b) => dt(a.ts) - dt(b.ts)).map(t => ({ x: dts(t.ts), y: Number(t.ph), label: String(t.ph) }));
    let walkDays = [];
    if (days !== 0) { for (let i = days - 1; i >= 0; i--) { const d = ago(i), k = dts(d.toISOString()); walkDays.push({ label: String(d.getMonth() + 1) + '.' + String(d.getDate()).slice(-2), v: (S.walks || []).filter(x => dts(x.start) === k).reduce((s, x) => s + (x.durationMin || 0), 0) }); } }
    else { for (let i = 29; i >= 0; i--) { const d = ago(i), k = dts(d.toISOString()); walkDays.push({ label: i % 5 === 0 ? String(d.getMonth() + 1) + '.' + String(d.getDate()).slice(-2) : '', v: (S.walks || []).filter(x => dts(x.start) === k).reduce((s, x) => s + (x.durationMin || 0), 0) }); } }
    return `<div class="page-head"><div><div class="eyebrow">Health report · ${esc(S.pet.name)}</div><h1>건강 보고서</h1></div>
      <div class="ph-right"><div class="chip-wrap">
        ${[['7', 7], ['30', 30], ['전체', 0]].map(x => `<button class="chip sm ${PERIOD === x[1] ? 'on' : ''}" data-act="h-period" data-v="${x[1]}">${x[0]}${x[1] ? "일" : ""}</button>`).join('')}
      </div>
        <button class="btn btn-line" data-act="route" data-v="bulk">일괄 등록</button>
        <button class="btn btn-primary" data-act="h-add-menu">＋ 기록 추가</button>
      </div></div>

    ${window.GR ? grTiles(w, wst, pst, pe, wm, wmPrev, series) : `<div class="card h-card" style="margin-top:12px"><div class="h-grid">
      <div class="h-cell"><div class="k">활동량 (${PERIOD === 0 ? '전체' : '최근 ' + PERIOD + '일'})</div><div class="v">${w.n ? `${w.n}회 · ${w.min}분 · ${w.km.toFixed(1)}km` : '아직 기록이 없습니다'}</div>
        <div class="tiny" style="color:var(--ink-3);margin-top:4px">${wm.n && wmPrev.n ? (wm.min > wmPrev.min ? '이전 주보다 산책 시간이 증가했습니다.' : wm.min < wmPrev.min ? '이전 주보다 산책 시간이 줄었습니다.' : '이전 주와 비슷합니다.') : ''}</div></div>
      <div class="h-cell"><div class="k">몸무게</div><div class="v">${wst.cur ? `${wst.cur.kg}kg` : '아직 기록이 없습니다'}</div>
        <div class="tiny" style="color:var(--ink-3);margin-top:4px">${wst.delta !== null ? `이전 실측(${wst.prev.kg}kg) 대비 ${wst.delta > 0 ? '+' : ''}${wst.delta}kg (${wst.pct > 0 ? '+' : ''}${wst.pct}%)` : '실측 기록이 적어서 변화를 보기 어렵습니다'}</div></div>
      <div class="h-cell"><div class="k">대변</div><div class="v">${pst.last ? `${shapeOf(pst.last.shape).t} · 배변 ${pst.n7}회/7일` : '아직 기록이 없습니다'}</div>
        <div class="tiny" style="color:var(--ink-3);margin-top:4px">${pst.softRun >= 2 ? '무른 변이 반복되고 있습니다' : pst.hardRun >= 2 ? '딱딱한 변이 반복되고 있습니다' : '형태가 비교적 일정하게 유지되고 있습니다'}</div></div>
      <div class="h-cell"><div class="k">소변 · pH</div><div class="v">${pe.last ? `${esc(pe.last.color || '')} · ${esc(pe.last.status || '')}` : '아직 기록이 없습니다'}</div>
        <div class="tiny" style="color:var(--ink-3);margin-top:4px">${pe.phCur ? `최근 pH ${pe.phCur.ph}${pe.phPrev ? ` · 이전 ${pe.phPrev.ph}` : ''} (${dts(pe.phCur.ts)})` : 'pH 측정 기록이 없습니다'}</div></div>
    </div></div>`}

    <div class="sec-head" id="h-flow" style="scroll-margin-top:70px" data-ds-new="2026-11-21"><h2>기록으로 본 흐름</h2><span class="rule"></span></div>
    ${window.DS_SIGNALS ? DS_SIGNALS.cardHtml('pet', window.PetInsight ? '<div style="margin-top:12px">' + PetInsight.html() + '</div>' : '') : ''}

    <div class="sec-head"><h2>몸무게 변화 <span style="font-weight:400;font-size:11px;color:var(--ink-3)">— 실측값만 표시</span></h2><span class="rule"></span></div>
    <div class="card">${lineChart(series, 'kg')}</div>

    <div class="sec-head"><h2>산책 활동량 (분/일)</h2><span class="rule"></span></div>
    <div class="card">${barChart(walkDays, '분')}</div>

    <div class="sec-head"><h2>소변 pH 변화 <span style="font-weight:400;font-size:11px;color:var(--ink-3)">— 측정한 날짜만</span></h2><span class="rule"></span></div>
    <div class="card">${lineChart(phPts, 'pH', '#42544E')}</div>

    <div class="sec-head"><h2>건강 인사이트</h2><span class="rule"></span></div>
    <div class="card h-card h-ins">${window.GR && ins.length ? GR.ins(ins.map(i => ({ t: i.m, c: { r: '#B5473A', a: '#B7862C', g: '#4F7A5A' }[i.t] || '#3C5A73', i: /산책|활동/.test(i.m) ? 'walk' : /몸무게|체중/.test(i.m) ? 'ruler' : /소변|pH/.test(i.m) ? 'drop' : /대변|배변/.test(i.m) ? 'paw' : /급여|사료|칼로리/.test(i.m) ? 'bowl' : /약|투약/.test(i.m) ? 'pill' : 'heart', attrs: 'data-act="route" data-v="' + (/산책|활동/.test(i.m) ? 'activity' : /대변|배변|소변|pH/.test(i.m) ? 'excreta' : 'health') + '"' }))) : ins.map(i => `<div class="alert ${i.t === 'r' ? 'r' : i.t === 'a' ? 'a' : i.t === 'g' ? 'g' : 'n'}" style="margin-bottom:8px"><span class="ai">${i.t === 'r' ? '▲' : i.t === 'a' ? '!' : 'i'}</span><div>${esc(i.m)}</div></div>`).join('') || '<div class="h-empty">기록이 더 쌓이면 건강 분석을 보여 드립니다.</div>'}
      <div class="tiny" style="color:var(--ink-3);margin-top:6px">${esc(DISCLAIMER)} 품종·나이·체형 정보가 부족해서 적정 체중이나 비만인지는 판단하지 않습니다.</div></div>
    <p class="tiny" style="color:var(--ink-3);margin:14px 2px 0">대변 · 소변 · pH 기록 목록은 <button class="linkbtn" data-act="route" data-v="excreta">기록 › 배변 기록</button>에서 고치고 지웁니다.</p>`;
  }

  /* 배변 기록(2026-11-23 대표 「통계는 분석만 · 기록은 기록 탭」 — UX 점검): 통계(건강 보고서)에 있던 대변 · 소변 · pH 기록 목록을
     「기록 › 배변 기록」 한 곳으로 옮겼습니다. 목록 · 선택 · 일괄 수정/삭제 동작은 예전 것을 그대로 씁니다. */
  function viewExcreta() {
    const days = PERIOD === 0 ? 0 : PERIOD;
    const merged = [].concat(
      (S.poops || []).map(p => ({ ts: p.ts, k: 'poop', r: p })),
      (S.pees || []).map(p => ({ ts: p.ts, k: 'pee', r: p })),
      (S.utests || []).map(t => ({ ts: t.ts, k: 'utest', r: t }))
    ).sort((a, b) => dt(b.ts) - dt(a.ts)).filter(x => within(x.ts, days));
    return `<div class="page-head"><div><div class="eyebrow">Records · ${esc(S.pet.name)}</div><h1>배변 기록</h1></div></div>
    <div class="row wrap h-exq" style="gap:8px;margin:10px 0 4px">
      <button class="btn btn-primary btn-sm" data-act="h-poop-add">＋ 대변</button>
      <button class="btn btn-line btn-sm" data-act="h-pee-add">＋ 소변</button>
      <button class="btn btn-line btn-sm" data-act="h-utest-add">＋ pH 검사</button>
    </div>
    <div class="sec-head"><h2>기록 ${merged.length}건</h2><span class="rule"></span><span class="side"><div class="chip-wrap">
      ${[['7', 7], ['30', 30], ['전체', 0]].map(x => `<button class="chip sm ${PERIOD === x[1] ? 'on' : ''}" data-act="h-period" data-v="${x[1]}">${x[0]}${x[1] ? '일' : ''}</button>`).join('')}
    </div></span></div>
    <div class="row" style="justify-content:space-between;align-items:center;margin:0 2px 6px"><label class="h-check"><input type="checkbox" id="hSelAll" data-act="h-sel-all"> 전체 선택</label>
      <span class="row" style="gap:10px"><button class="linkbtn" data-act="b-open" data-v="poops">대변 일괄 관리</button><button class="linkbtn" data-act="b-open" data-v="pees">소변 일괄 관리</button></span></div>
    <div class="card h-list">${merged.length ? `<div class="h-rows">${merged.map(x => rowHtml(x.k, x.r, true)).join('')}</div>` : '<div class="h-empty">이 기간의 기록이 없습니다. 위 단추로 첫 기록을 남기시길 바랍니다.</div>'}</div>`;
  }
  function rowHtml(kind, r, selOn) {
    const d = dt(r.ts);
    const label = kind === 'poop' ? `대변 · ${shapeOf(r.shape).v}단계 ${shapeOf(r.shape).t}` : kind === 'pee' ? `소변 · ${esc(r.color || '')}${/붉은색/.test(r.color || '') ? '(혈뇨)' : ''}` : `소변 pH 검사 · ${r.ph}`;
    const sub = kind === 'poop' ? `${esc(r.color || '')}${r.blood ? ' · 혈변' : ''}${r.mucus ? ' · 점액' : ''}${r.straining ? ' · 힘줌' : ''}${r.diarrhea ? ' · 설사' : ''}${r.walkId ? ' · 산책 중' : ''}` :
      kind === 'pee' ? `${esc(r.status || '')}${r.amount ? ' · 양 ' + esc(r.amount) : ''}${r.discomfort ? ' · 불편함' : ''}${r.walkId ? ' · 산책 중' : ''}` :
      `${esc(r.method || '')}${r.kit ? ' · ' + esc(r.kit) : ''}`;
    const acts = { poop: ['h-poop-edit', 'h-poop-del'], pee: ['h-pee-edit', 'h-pee-del'], utest: ['h-utest-edit', 'h-utest-del'] }[kind];
    const on = !!SEL[kind + ':' + r.id];
    return `<div class="act-row${selOn && on ? ' sel' : ''}">${selOn ? `<input type="checkbox" class="h-sel" data-act="h-sel" data-kind="${kind}" data-v="${r.id}"${on ? ' checked' : ''} aria-label="기록 선택">` : ''}<div class="act-ic">${petIc(kind === 'poop' ? 'poop' : kind === 'pee' ? 'pee' : 'ph')}</div>
      <div style="flex:1;min-width:0"><div style="font-size:13px;font-weight:600">${label}</div>
        <div class="tiny" style="color:var(--ink-3)">${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${hhmm(d)} · ${sub}${r.memo ? ` · ${esc(r.memo)}` : ''}</div>
        ${r.photo ? `<img src="${r.photo}" alt="기록 사진" style="max-width:120px;border-radius:6px;border:1px solid var(--line);margin-top:6px">` : ''}</div>
      <div class="h-acts"><button class="h-ab" data-act="${acts[0]}" data-v="${r.id}">수정</button><button class="h-ab del" data-act="${acts[1]}" data-v="${r.id}">삭제</button></div></div>`;
  }

  /* ---------- 개별 등록 메뉴 · 내역 다중 선택 · 일괄 작업 (v2.2.0) ---------- */
  function selCount() { return Object.keys(SEL).length; }
  function partitionKeys() {
    const out = { poops: [], pees: [], utests: [] };
    Object.keys(SEL).forEach(k => { const i = k.indexOf(':'), kind = k.slice(0, i), id = k.slice(i + 1);
      if (kind === 'poop') out.poops.push(id); else if (kind === 'pee') out.pees.push(id); else if (kind === 'utest') out.utests.push(id); });
    return out;
  }
  function bulkDelete(arrs, keys) {            // 지정 유형 배열에서 해당 id 만 제거 — 다른 유형·없는 id 는 무시
    let n = 0;
    ['poops', 'pees', 'utests'].forEach(key => {
      const ids = new Set(keys[key] || []); if (!ids.size) return;
      const before = (arrs[key] || []).length;
      arrs[key] = (arrs[key] || []).filter(x => !ids.has(x.id));
      n += before - arrs[key].length;
    });
    return n;
  }
  function bulkEditApply(arrs, keys, patch) {  // 체크된 필드만 변경 — 나머지는 각 기록의 원래 값 보존
    let n = 0;
    ['poops', 'pees', 'utests'].forEach(key => {
      const ids = new Set(keys[key] || []); if (!ids.size) return;
      (arrs[key] || []).forEach(rec => {
        if (!ids.has(rec.id)) return;
        let ch = false;
        if (patch.ts) { rec.ts = patch.ts; ch = true; }
        if (patch.memo !== null && patch.memo !== undefined) { rec.memo = patch.memo; ch = true; }
        if (ch) n++;
      });
    });
    return n;
  }
  function addMenuModal() {
    openModal(`<div class="m-head"><div><h3>기록 추가</h3><div class="s">기록 종류를 고르면 입력 화면이 열립니다</div></div>
      <button class="icon-btn x" data-act="close-modal">✕</button></div>
    <div class="m-body"><div class="quick-grid">
      <button class="qbtn" data-act="walk-start"><div class="t">활동 · 산책</div><div class="d">타이머로 시작 · 종료 시 자동 기록</div></button>
      <button class="qbtn" data-act="add-weight"><div class="t">체중</div><div class="d">kg · BCS</div></button>
      <button class="qbtn" data-act="h-poop-add"><div class="t">배변</div><div class="d">형태 7단계 · 색상 · 사진</div></button>
      <button class="qbtn" data-act="h-pee-add"><div class="t">소변</div><div class="d">색상 · 배뇨 상태</div></button>
      <button class="qbtn" data-act="h-utest-add"><div class="t">소변 pH</div><div class="d">측정값 · 검사 방법</div></button>
    </div>
    <div class="tiny" style="color:var(--ink-3);margin-top:12px">여러 날짜의 기록을 한 번에 넣을 땐 <b>일괄 등록</b>을 써 보시길 바랍니다.</div></div>`);
  }
  function toggleSelAll() {
    const all = Array.prototype.slice.call(document.querySelectorAll('#view .h-sel'));
    if (!all.length) return;
    const every = all.every(c => c.checked);
    all.forEach(c => { c.checked = !every; const k = c.dataset.kind + ':' + c.dataset.v; if (!every) SEL[k] = 1; else delete SEL[k]; });
    syncSelUi();
  }
  function syncSelUi() {
    const live = {};
    document.querySelectorAll('#view .h-sel').forEach(c => {
      const k = c.dataset.kind + ':' + c.dataset.v; live[k] = 1;
      const row = c.closest('.act-row');
      if (SEL[k]) { c.checked = true; if (row) row.classList.add('sel'); }
      else if (row) row.classList.remove('sel');
    });
    Object.keys(SEL).forEach(k => { if (!live[k]) delete SEL[k]; });
    const all = document.getElementById('hSelAll');
    if (all) { const total = Object.keys(live).length, n = selCount(); all.checked = total > 0 && n === total; all.indeterminate = n > 0 && n < total; }
    let bar = document.getElementById('h-selbar');
    const n = selCount();
    if (n > 0) {
      if (!bar) {
        bar = document.createElement('div'); bar.id = 'h-selbar';
        bar.innerHTML = '<span class="h-selbar-n"></span><div class="h-selbar-acts"><button class="btn btn-line btn-sm" data-act="h-clear-sel">선택 해제</button><button class="btn btn-line btn-sm" data-act="h-bulk-edit">일괄 수정</button><button class="btn btn-line btn-sm" data-act="h-bulk-del" style="color:var(--signal)">삭제</button></div>';
        document.body.appendChild(bar);
      }
      bar.querySelector('.h-selbar-n').textContent = n + '개 선택됨';
      bar.hidden = false;
    } else if (bar) bar.hidden = true;
  }
  function watchView() {
    const v = document.getElementById('view');
    if (!v) { setTimeout(watchView, 300); return; }
    new MutationObserver(() => setTimeout(syncSelUi, 0)).observe(v, { childList: true });
    syncSelUi();
  }
  function bulkEditModal() {
    const n = selCount();
    openModal(`<div class="m-head"><div><h3>${n}개 기록 일괄 수정</h3><div class="s">체크한 항목만 바뀝니다. 체크하지 않은 값은 그대로 남습니다</div></div>
      <button class="icon-btn x" data-act="close-modal">✕</button></div>
    <div class="m-body">
      <div class="field"><label class="h-check"><input type="checkbox" id="heTsOn"> 날짜·시간 변경</label>
        <input class="input" type="datetime-local" id="heTs" style="margin-top:6px;font-family:var(--mono)" disabled></div>
      <div class="field" style="margin-top:12px"><label class="h-check"><input type="checkbox" id="heMemoOn"> 메모 변경</label>
        <input class="input" id="heMemo" placeholder="변경할 메모" style="margin-top:6px" disabled></div>
      <div class="tiny" style="color:var(--ink-3);margin-top:10px">형태·색상·pH처럼 기록마다 다른 값은 한꺼번에 고칠 수 없습니다. 각 기록의 수정 버튼을 눌러 주시길 바랍니다.</div>
    </div>
    <div class="m-foot"><button class="btn btn-line" data-act="close-modal">취소</button><button class="btn btn-primary" data-act="h-bulk-edit-save">저장</button></div>`, true);
  }
  function bulkEditGo() {
    const patch = {};
    if ((ph('heTsOn') || {}).checked) { const v = (ph('heTs') || {}).value; if (!v) { toast('변경할 날짜·시간을 입력해 주시길 바랍니다'); return; } patch.ts = new Date(v).toISOString(); }
    if ((ph('heMemoOn') || {}).checked) patch.memo = ((ph('heMemo') || {}).value || '').trim();
    if (!patch.ts && patch.memo === undefined) { toast('변경할 항목을 체크해 주시길 바랍니다'); return; }
    const n = bulkEditApply({ poops: S.poops || [], pees: S.pees || [], utests: S.utests || [] }, partitionKeys(), patch);
    SEL = Object.create(null); closeModal(); save(); render(); toast(n + '개 기록을 수정했습니다');
  }
  function bulkDelModal() {
    const n = selCount();
    openModal(`<div class="m-head"><div><h3>기록 삭제 확인</h3></div><button class="icon-btn x" data-act="close-modal">✕</button></div>
    <div class="m-body"><div class="alert r"><span class="ai">▲</span><div>선택한 <b>${n}개</b> 기록을 삭제하시겠습니까? 삭제하면 되돌릴 수 없습니다.</div></div>
    <div class="tiny" style="color:var(--ink-3);margin-top:10px">선택한 기록만 삭제됩니다. 다른 종류나 다른 반려동물의 기록은 그대로입니다.</div></div>
    <div class="m-foot"><button class="btn btn-line" data-act="close-modal">취소</button><button class="btn btn-sig" data-act="h-bulk-del-go">삭제</button></div>`, true);
  }
  function bulkDelGo() {
    const arrs = { poops: S.poops || [], pees: S.pees || [], utests: S.utests || [] };
    const n = bulkDelete(arrs, partitionKeys());
    S.poops = arrs.poops; S.pees = arrs.pees; S.utests = arrs.utests;
    SEL = Object.create(null); closeModal(); save(); render(); toast(n + '개 기록을 삭제했습니다. 건강 분석에도 바로 반영됩니다');
  }

  /* ---------- 산책 기록 수정 창에 붙는 「배변 · 배뇨」 칸 — 이 산책에 연결된 기록을 보여 주고, 추가·수정하면 건강(배변·배뇨) 내역에 그대로 쌓입니다 ---------- */
  function walkLogHtml(walkId) {
    const ps = (S.poops || []).filter(x => x.walkId === walkId).map(x => ({ k: 'poop', r: x }));
    const us = (S.pees || []).filter(x => x.walkId === walkId).map(x => ({ k: 'pee', r: x }));
    const all = ps.concat(us).sort((a, b) => (a.r.ts < b.r.ts ? -1 : 1));
    const rows = all.map(o => {
      const r = o.r, d = dt(r.ts), tm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
      const t = o.k === 'poop' ? `대변 · ${shapeOf(r.shape).v}단계 ${shapeOf(r.shape).t}${r.color ? ' · ' + esc(r.color) : ''}` : `소변 · ${esc(r.color || '')}${r.status ? ' · ' + esc(r.status) : ''}`;
      return `<button type="button" class="act-row" data-act="h-walk-rec" data-k="${o.k}" data-v="${r.id}" data-walk="${walkId}" style="width:100%;text-align:left;margin-top:6px"><div style="flex:1;min-width:0"><div style="font-size:13px;font-weight:600">${t}</div><div class="tiny muted">${tm} · 눌러서 수정</div></div></button>`;
    }).join('');
    return `<div class="field" style="margin-top:12px"><label>배변 · 배뇨 — 이 산책 중 기록 ${all.length}건</label>${rows || '<div class="tiny muted" style="margin-top:6px">연결된 기록이 없습니다.</div>'}
      <div class="chip-wrap" style="margin-top:8px"><button type="button" class="chip" data-act="h-walk-add" data-k="poop" data-v="${walkId}">대변 추가</button><button type="button" class="chip" data-act="h-walk-add" data-k="pee" data-v="${walkId}">소변 추가</button></div>
      <div class="tiny muted" style="margin-top:6px">추가·수정한 기록은 건강 탭의 배변·배뇨 내역에도 쌓입니다. 위에서 수정한 내용은 그대로 이어서 저장할 수 있습니다.</div></div>`;
  }
  function stashWalk() {
    const ids = ['wnDate', 'wnTime', 'wnMin', 'wnKm', 'wnPlace', 'wnMet', 'wnKg', 'wnNote'], o = {};
    ids.forEach(i => { const e = ph(i); if (e) o[i] = e.value; });
    window.__wnDraft = o;
  }
  window.__wnRestore = function () {
    const o = window.__wnDraft; window.__wnDraft = null; if (!o) return;
    Object.keys(o).forEach(i => { const e = ph(i); if (e) { e.value = o[i]; if (i === 'wnKm') e.dataset.t = '1'; } });
  };
  window.PetHealthBack = function () { return backToWalk(); };   /* 「특이사항」 기록 뒤 산책 종료 창으로 돌아오기(walksigns.js) */
  function backToWalk() {
    /* 산책 종료 창에서 배변·배뇨를 기록하러 갔다면, 저장하거나 취소한 뒤 다시 산책 종료 창으로 돌아옵니다(여러 번 기록할 수 있게 — 2026-11-12 대표 지시) */
    const eid = window.__hEndBack; if (eid) { window.__hEndBack = null; setTimeout(() => { walkEndModal(eid); window.__hEndKg = null; }, 0); return true; }
    const id = window.__hBackWalk; window.__hBackWalk = null;
    if (id && typeof walkNoteModal === 'function') { setTimeout(() => { walkNoteModal(id); if (window.__wnRestore) window.__wnRestore(); }, 0); return true; }
    return false;
  }

  /* ---------- 저장 · 삭제 · 이벤트 ---------- */
  function ph(c) { return document.getElementById(c); }
  function savePoop(editId, walkId) {
    const ts = (ph('hpTs') || {}).value; if (!ts) { toast('날짜를 확인해 주시길 바랍니다'); return; }
    const shape = Number((document.querySelector('#hpShapes .chip.on') || { dataset: {} }).dataset.v || 4);
    const rec = {
      id: editId || uid(), ts: new Date(ts).toISOString(), shape,
      color: (ph('hpColor') || {}).value || '', mucus: !!(ph('hpMucus') || {}).checked,
      blood: !!(ph('hpBlood') || {}).checked, straining: !!(ph('hpStrain') || {}).checked,
      diarrhea: !!(ph('hpDiarr') || {}).checked, photo: window.__hPhoto || (editId ? ((S.poops || []).find(x => x.id === editId) || {}).photo || '' : ''),
      memo: ((ph('hpMemo') || {}).value || '').trim(), walkId: walkId || (editId ? ((S.poops || []).find(x => x.id === editId) || {}).walkId || '' : ''), by: '나'
    };
    S.poops = S.poops || [];
    if (editId) { const i = S.poops.findIndex(x => x.id === editId); if (i >= 0) S.poops[i] = rec; }
    else S.poops.push(rec);
    window.__hPhoto = null; closeModal(); save(); render(); toast(editId ? '대변 기록을 수정했습니다' : '대변 기록을 저장했습니다'); backToWalk();
  }
  function savePee(editId, walkId) {
    const ts = (ph('huTs') || {}).value; if (!ts) { toast('날짜를 확인해 주시길 바랍니다'); return; }
    const rec = {
      id: editId || uid(), ts: new Date(ts).toISOString(), color: (ph('huColor') || {}).value || '', status: (ph('huStatus') || {}).value || '',
      amount: ((ph('huAmount') || {}).value || '').trim(), discomfort: !!(ph('huDis') || {}).checked,
      memo: ((ph('huMemo') || {}).value || '').trim(), walkId: walkId || (editId ? ((S.pees || []).find(x => x.id === editId) || {}).walkId || '' : ''), by: '나'
    };
    S.pees = S.pees || [];
    if (editId) { const i = S.pees.findIndex(x => x.id === editId); if (i >= 0) S.pees[i] = rec; }
    else S.pees.push(rec);
    closeModal(); save(); render(); toast(editId ? '소변 기록을 수정했습니다' : '소변 기록을 저장했습니다'); backToWalk();
  }
  function saveUtest(editId) {
    const ts = (ph('htTs') || {}).value; if (!ts) { toast('검사 날짜를 확인해 주시길 바랍니다'); return; }
    const v = Number((ph('htPh') || {}).value);
    if (!(v > 0) || v > 14) { toast('실제로 잰 pH 수치를 입력해 주시길 바랍니다'); return; }
    const rec = { id: editId || uid(), ts: new Date(ts).toISOString(), ph: +v.toFixed(2), method: (ph('htMethod') || {}).value || '', kit: ((ph('htKit') || {}).value || '').trim(), memo: ((ph('htMemo') || {}).value || '').trim(), by: '나' };
    S.utests = S.utests || [];
    if (editId) { const i = S.utests.findIndex(x => x.id === editId); if (i >= 0) S.utests[i] = rec; }
    else S.utests.push(rec);
    closeModal(); save(); render(); toast('pH 검사 기록을 저장했습니다');
  }
  function del(kind, id) {
    const nm = { poop: '대변', pee: '소변', utest: 'pH 검사' }[kind];
    if (!window.confirm(nm + ' 기록을 삭제하시겠습니까?\n삭제하면 되돌릴 수 없습니다.')) return;
    const key = { poop: 'poops', pee: 'pees', utest: 'utests' }[kind];
    S[key] = (S[key] || []).filter(x => x.id !== id);
    save(); render(); toast('삭제했습니다. 건강 분석에도 바로 반영됩니다');
  }
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]'); if (!el) return;
    const act = el.dataset.act, v = el.dataset.v;
    if (act === 'close-modal' && window.__hEndBack) { if (ph('hpTs') || ph('huTs') || ph('gr-ts')) backToWalk(); else { window.__hEndBack = null; window.__hEndKg = null; } }
    if (act === 'close-modal' && window.__hBackWalk) { if (ph('hpTs') || ph('huTs')) backToWalk(); else window.__hBackWalk = null; }
    if (act === 'walk-start' || act === 'add-weight') { try { closeModal(); } catch (e2) {} }
    switch (act) {
      case 'h-poop-add': e.preventDefault(); window.__hBackWalk = null; poopModal('', null); break;
      case 'h-pee-add': e.preventDefault(); window.__hBackWalk = null; peeModal('', null); break;
      case 'h-utest-add': e.preventDefault(); utestModal(''); break;
      case 'h-poop-edit': poopModal(v, null); break;
      case 'h-pee-edit': peeModal(v, null); break;
      case 'h-utest-edit': utestModal(v); break;
      case 'h-poop-del': del('poop', v); break;
      case 'h-pee-del': del('pee', v); break;
      case 'h-walk-add': { e.preventDefault(); const w = (S.walks || []).find(x => x.id === v); if (!w) break; stashWalk(); window.__hBackWalk = v;
        const pre = { ts: w.end || w.start, walkId: v }; if (el.dataset.k === 'pee') peeModal('', pre); else poopModal('', pre); break; }
      case 'h-walk-rec': { e.preventDefault(); stashWalk(); window.__hBackWalk = el.dataset.walk; if (el.dataset.k === 'pee') peeModal(v, null); else poopModal(v, null); break; }
      case 'h-save-poop': e.preventDefault(); savePoop(v, el.dataset.walk || ''); break;
      case 'h-save-pee': e.preventDefault(); savePee(v, el.dataset.walk || ''); break;
      case 'h-save-utest': e.preventDefault(); saveUtest(v); break;
      case 'h-utest-del': del('utest', v); break;
      case 'h-pick-shape': document.querySelectorAll('#hpShapes .chip').forEach(b => b.classList.toggle('on', b === el)); const sd = ph('hpShapeDesc'); if (sd) sd.textContent = shapeOf(Number(el.dataset.v)).d; break;
      case 'h-period': PERIOD = Number(v); render(); break;
      case 'h-add-menu': e.preventDefault(); addMenuModal(); break;
      case 'h-sel': { if (el.dataset.kind) { const kk = el.dataset.kind + ':' + v; if (SEL[kk]) delete SEL[kk]; else SEL[kk] = 1; syncSelUi(); } break; }
      case 'h-sel-all': e.preventDefault(); toggleSelAll(); break;
      case 'h-clear-sel': e.preventDefault(); SEL = Object.create(null); syncSelUi(); break;
      case 'h-bulk-edit': e.preventDefault(); if (selCount()) bulkEditModal(); break;
      case 'h-bulk-del': e.preventDefault(); if (selCount()) bulkDelModal(); break;
      case 'h-bulk-del-go': e.preventDefault(); bulkDelGo(); break;
      case 'h-bulk-edit-save': e.preventDefault(); bulkEditGo(); break;
      case 'h-walk-end-save': {
        const w = (S.walks || []).find(x => x.id === v); if (!w) break;
        const src = applyWalkWeight(w, ((ph('hwKg') || {}).value || '').trim());
        w.note = ((ph('hwNote') || {}).value || '').trim() || w.note || '';
        closeModal(); save(); render();
        if (window.WalkParty && window.WalkParty.syncWalk) window.WalkParty.syncWalk(w, w.start);
        toast(`몸무게 ${w.weightKg ? (w.weightKg + 'kg' + (src === 'carried' ? ' (이전 값 재사용)' : ' (직접 측정)')) : '없이'} 저장했습니다`);
        break;
      }
      case 'h-live-poop':
      case 'h-live-pee': {   /* 산책하는 동안 바로 적기 — 지금 시각, 이 산책에 묶음 */
        const wa = S.walkActive; if (!wa) break;
        if (!wa.id) { wa.id = uid(); save(); }
        window.__hEndBack = null;
        (act === 'h-live-pee' ? peeModal : poopModal)('', { ts: new Date().toISOString(), walkId: wa.id });
        break;
      }
      case 'h-end-groom': {
        const w = (S.walks || []).find(x => x.id === v);
        window.__hEndKg = ((ph('hwKg') || {}).value || '');
        if (w) { w.note = ((ph('hwNote') || {}).value || '').trim() || w.note || ''; save(); }
        window.__hEndBack = w ? v : null;
        closeModal();
        DS_PET_GROOM.open(el.dataset.k, w ? v : '');
        break;
      }
      case 'h-end-poop':
      case 'h-end-pee': {
        const w = (S.walks || []).find(x => x.id === v);
        window.__hEndKg = ((ph('hwKg') || {}).value || '');
        if (w) { w.note = ((ph('hwNote') || {}).value || '').trim() || w.note || ''; save(); }
        window.__hEndBack = w ? v : null;
        closeModal();
        (act === 'h-end-pee' ? peeModal : poopModal)('', { ts: w ? w.end : new Date().toISOString(), walkId: w ? v : '' });
        break;
      }
    }
  });
  document.addEventListener('change', (e) => {
    if (e.target && (e.target.id === 'heTsOn' || e.target.id === 'heMemoOn')) {
      const inp = ph(e.target.id === 'heTsOn' ? 'heTs' : 'heMemo');
      if (inp) { inp.disabled = !e.target.checked; if (e.target.checked) inp.focus(); }
      return;
    }
    if (e.target && e.target.id === 'hpPhoto' && e.target.files && e.target.files[0] && typeof shrinkImage === 'function') {
      shrinkImage(e.target.files[0], (data) => {
        window.__hPhoto = data;
        const th = ph('hpThumb');
        if (th) th.innerHTML = `<img src="${data}" alt="첨부 사진" style="max-width:120px;border-radius:6px;border:1px solid var(--line);margin-top:6px">`;
      });
    }
  });

  const css = document.createElement('style');
  css.textContent = [
    '.h-card{background:transparent!important;border:0!important;box-shadow:none!important;padding:0!important}',
    '.alert.n{background:#fff;border-color:var(--line);color:var(--ink)}',
    '.h-card>.tiny{padding:0 4px}',
    '.h-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}',
    '.h-cell{background:#fff;border:1px solid var(--line);border-radius:12px;padding:12px 14px;min-width:0}',
    '.h-cell .k{font-size:11px;color:var(--ink-3);letter-spacing:.04em}',
    '.h-cell .v{font-size:14px;font-weight:600;margin-top:4px;word-break:keep-all;line-height:1.5}',
    '.h-cell .v small{font-size:11px;color:var(--ink-3);font-weight:400}',
    '.h-rows{display:flex;flex-direction:column;gap:2px}',
    '.h-empty{padding:18px 4px;font-size:12.5px;color:var(--ink-3);line-height:1.7}',
    '.h-check{display:inline-flex;align-items:center;gap:6px;font-size:12.5px;margin-right:12px}',
    '.h-bars{display:flex;align-items:flex-end;gap:6px;height:150px;padding:8px 4px 0}',
    '.h-bar{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:4px;height:100%}',
    '.h-bar i{display:block;width:100%;max-width:26px;background:#CFE3DC;border-radius:4px 4px 0 0;min-height:2px}',
    '.h-bar span{font-size:9.5px;color:var(--ink-3)}',
    '@media (max-width:900px){.h-grid{grid-template-columns:1fr 1fr}}',
    '.h-sel{width:17px;height:17px;flex:0 0 17px;accent-color:var(--green);margin-top:2px;cursor:pointer}',
    '.act-row.sel{background:#F4F8F4}',
    '#h-selbar{position:fixed;left:50%;transform:translateX(-50%);bottom:18px;z-index:85;display:flex;align-items:center;gap:14px;box-sizing:border-box;width:calc(100% - 24px);max-width:min(680px,calc(100vw - 24px));padding:10px 14px;background:#fff;border:1px solid var(--line);border-radius:10px;box-shadow:0 10px 30px rgba(20,20,20,.14)}',
    '#h-selbar[hidden]{display:none}',
    '#h-selbar .h-selbar-n{font-size:12.5px;font-weight:600;white-space:nowrap}',
    '#h-selbar .h-selbar-acts{display:flex;gap:6px;margin-left:auto;flex-wrap:wrap}',
    '@media (max-width:940px){#h-selbar{bottom:calc(76px + env(safe-area-inset-bottom))}}'
  ].join('');
  document.head.appendChild(css);

  H.homeCard = homeCard; H.viewReport = viewReport; H.viewExcreta = viewExcreta; H.walkEndModal = walkEndModal; H.applyWalkWeight = applyWalkWeight; H.walkLogHtml = walkLogHtml;
  H.__test = { bulkDelete: bulkDelete, bulkEditApply: bulkEditApply, partitionKeys: partitionKeys };
  watchView();
  return H;
})();
